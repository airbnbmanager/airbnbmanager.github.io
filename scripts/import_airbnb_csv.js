// ═══════════════════════════════════════════════════════════
// 📥 AIRBNB CSV GUEST & BOOKINGS IMPORTER / ENRICHER
// THE UNIQUE HAVEN HOMES PRIVATE LIMITED (TUHH)
// ═══════════════════════════════════════════════════════════

const fs = require('fs');
const path = require('path');

// Read Supabase config
const configPath = path.join(__dirname, '..', 'config.js');
const configText = fs.readFileSync(configPath, 'utf8');
const SUPABASE_URL = configText.match(/SUPABASE_URL\s*=\s*['"]([^'"]+)['"]/)[1];
const SUPABASE_ANON_KEY = configText.match(/SUPABASE_ANON_KEY\s*=\s*['"]([^'"]+)['"]/)[1];

const CSV_PATH = path.join(__dirname, '..', 'data', 'airbnb_earnings_2026.csv');

function parseDate(str) {
  if (!str) return null;
  str = String(str).trim();
  const parts = str.split('/');
  if (parts.length === 3) {
    const [m, d, y] = parts.map(p => p.trim());
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  return str;
}

function cleanNum(val) {
  if (!val) return 0.0;
  const num = String(val).replace(/,/g, '').replace(/₹/g, '').trim();
  const parsed = parseFloat(num);
  return isNaN(parsed) ? 0.0 : parsed;
}

function normalizePhone(raw) {
  if (!raw) return null;
  let p = String(raw).trim();
  // Strip extra spaces: e.g. "+91 78950 54532" -> "+91 78950 54532" or "+917895054532"
  p = p.replace(/\s+/g, ' ');
  return p.length >= 7 ? p : null;
}

const LISTING_MAP = [
  { match: 'royal white', roomId: 'VIL-102' },
  { match: 'redrose', roomId: 'GOM-101' },
  { match: 'black beauty', roomId: 'GOM-102' },
  { match: 'dark blue', roomId: 'GOM-201' },
  { match: 'pink house', roomId: 'VIL-103' },
  { match: 'green house', roomId: 'VIL-104' },
  { match: 'gomti grand', roomId: 'VIL-101' },
  { match: 'pink paradise', roomId: 'VIL-108' },
  { match: 'celebrity', roomId: 'LUL-402' },
  { match: 'the brown', roomId: 'GOM-202' },
  { match: 'light green', roomId: 'GOM-301' },
  { match: 'velvet house', roomId: 'VIL-107' },
  { match: 'tehzeeb', roomId: 'Flat 402' },
  { match: 'nawabi', roomId: 'GOM-401' },
  { match: 'sukoon', roomId: 'GOM-502' },
  { match: 'starlight', roomId: 'GOM-501' },
  { match: 'luxe haven', roomId: 'LUL-101' },
  { match: 'green forest', roomId: 'VIL-106' },
  { match: 'the unique', roomId: 'GOM-302' },
  { match: 'yellow house', roomId: 'VIL-105' }
];

function listingToRoomId(listing) {
  if (!listing) return null;
  const low = listing.toLowerCase();
  for (const item of LISTING_MAP) {
    if (low.includes(item.match)) return item.roomId;
  }
  return null;
}

// Simple RFC 4180 CSV parser
function parseCSV(text) {
  const lines = [];
  let row = [];
  let inQuotes = false;
  let field = '';

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (c === '"' && next === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        field += c;
      }
    } else {
      if (c === '"') {
        inQuotes = true;
      } else if (c === ',') {
        row.push(field);
        field = '';
      } else if (c === '\r' && next === '\n') {
        row.push(field);
        lines.push(row);
        row = [];
        field = '';
        i++;
      } else if (c === '\n' || c === '\r') {
        row.push(field);
        lines.push(row);
        row = [];
        field = '';
      } else {
        field += c;
      }
    }
  }
  if (field || row.length > 0) {
    row.push(field);
    lines.push(row);
  }

  if (lines.length === 0) return [];
  const headers = lines[0].map(h => h.trim().replace(/^\uFEFF/, ''));
  const data = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.length <= 1 && !line[0]) continue;
    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      obj[headers[j]] = (line[j] || '').trim();
    }
    data.push(obj);
  }
  return data;
}

async function fetchAllDBBookings() {
  const all = [];
  const limit = 1000;
  let offset = 0;

  while (true) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/guest_register?select=*&offset=${offset}&limit=${limit}`, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
      }
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch bookings: ${res.statusText}`);
    }
    const data = await res.json();
    all.push(...data);
    if (data.length < limit) break;
    offset += limit;
  }
  return all;
}

async function main() {
  console.log('🚀 Starting Airbnb CSV Import & Guest CRM Enrichment...');
  const csvContent = fs.readFileSync(CSV_PATH, 'utf8');
  const rows = parseCSV(csvContent);
  console.log(`📄 Total raw CSV rows: ${rows.length}`);

  // 1. Group by Confirmation Code
  const codeAgg = {};
  for (const r of rows) {
    const code = (r['Confirmation Code'] || '').trim().toUpperCase();
    if (!code) continue;

    if (!codeAgg[code]) {
      codeAgg[code] = {
        code,
        reservation: null,
        taxWithheld: 0.0,
        hostRemittedTax: 0.0,
        resolutions: 0.0,
        netAmountSum: 0.0
      };
    }

    const t = (r['Type'] || '').trim();
    const tLow = t.toLowerCase();
    const amt = cleanNum(r['Amount']);
    codeAgg[code].netAmountSum += amt;

    if (t === 'Reservation') {
      codeAgg[code].reservation = r;
    } else if (tLow.includes('host-remitted') || tLow.includes('remitted tax')) {
      codeAgg[code].hostRemittedTax += amt;
    } else if (tLow.includes('tax withholding') || tLow.includes('withheld') || tLow.includes('tds')) {
      codeAgg[code].taxWithheld += Math.abs(amt);
    } else if (tLow.includes('resolution')) {
      codeAgg[code].resolutions += amt;
    }
  }

  const validReservations = Object.values(codeAgg).filter(agg => agg.reservation);
  console.log(`✅ Unique Airbnb Reservations to process: ${validReservations.length}`);

  // 2. Fetch existing bookings from Supabase
  console.log('📥 Fetching current bookings from Supabase guest_register...');
  const dbBookings = await fetchAllDBBookings();
  console.log(`📊 Found ${dbBookings.length} existing bookings in database.`);

  const dbByCode = new Map();
  for (const b of dbBookings) {
    if (b.airbnb_confirmation_code) {
      dbByCode.set(b.airbnb_confirmation_code.trim().toUpperCase(), b);
    }
  }

  let updatedCount = 0;
  let insertedCount = 0;
  let errorCount = 0;

  for (let i = 0; i < validReservations.length; i++) {
    const agg = validReservations[i];
    const r = agg.reservation;
    const code = agg.code;

    const guestName = (r['Guest'] || 'Airbnb Guest').trim();
    const phone = normalizePhone(r['Contact']);
    const checkIn = parseDate(r['Start date']);
    const checkOut = parseDate(r['End date']);
    const bookingDate = parseDate(r['Booking date']);
    const nights = parseInt(r['Nights'] || '1', 10) || 1;
    const adults = parseInt(r['Adults'] || '1', 10) || 1;
    const children = parseInt(r['Children'] || '0', 10) || 0;
    const totalGuests = Math.max(adults + children, 1);

    const listing = r['Listing'] || '';
    const roomId = listingToRoomId(listing);

    const gross = cleanNum(r['Gross earnings']);
    const resAmount = cleanNum(r['Amount']);
    const hostFee = cleanNum(r['Service fee']);
    const cleaningFee = cleanNum(r['Cleaning fee']);
    
    // Net host payout
    let finalNetPayout = Math.round(agg.netAmountSum * 100) / 100;
    if (finalNetPayout <= 0) {
      if (resAmount > 0) finalNetPayout = resAmount;
      else if (gross > 0) finalNetPayout = hostFee > 0 ? (gross - hostFee) : gross;
    }

    const perDayRate = nights > 0 ? Math.round((finalNetPayout / nights) * 100) / 100 : finalNetPayout;

    const existing = dbByCode.get(code);

    if (existing) {
      // UPDATE existing booking
      const updates = {
        airbnb_confirmation_code: code,
        guest_name: (existing.guest_name && existing.guest_name !== 'Airbnb Guest' && existing.guest_name !== 'Reserved') ? existing.guest_name : guestName,
        check_in: checkIn || existing.check_in,
        check_out: checkOut || existing.check_out,
        guests: totalGuests || existing.guests || 1,
        total_amount: finalNetPayout > 0 ? finalNetPayout : existing.total_amount,
        per_day_rate: perDayRate > 0 ? perDayRate : existing.per_day_rate,
        gross_amount: gross > 0 ? gross : (existing.gross_amount || finalNetPayout),
        platform_fee: hostFee > 0 ? hostFee : existing.platform_fee,
        airbnb_booking_date: bookingDate || existing.airbnb_booking_date,
        airbnb_cleaning_fee: cleaningFee || existing.airbnb_cleaning_fee,
        airbnb_service_fee: hostFee || existing.airbnb_service_fee,
        airbnb_tax_withheld: agg.taxWithheld || existing.airbnb_tax_withheld,
        airbnb_net_payout: finalNetPayout || existing.airbnb_net_payout,
        payment_status: 'Paid',
        booking_mode: 'Online-Airbnb'
      };

      // Only update phone if CSV has phone
      if (phone) {
        updates.phone = phone;
      }

      const res = await fetch(`${SUPABASE_URL}/rest/v1/guest_register?booking_id=eq.${existing.booking_id}`, {
        method: 'PATCH',
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updates)
      });

      if (res.ok) {
        updatedCount++;
      } else {
        const errText = await res.text();
        console.error(`❌ Error updating ${code}:`, errText);
        errorCount++;
      }
    } else {
      // INSERT new booking
      const newBookingId = 'B' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
      const newRecord = {
        booking_id: newBookingId,
        guest_name: guestName,
        phone: phone || null,
        room_id: roomId || 'VIL-101',
        source_room_id: roomId || 'VIL-101',
        check_in: checkIn,
        check_out: checkOut,
        check_in_time: '14:00',
        check_out_time: '11:00',
        checkout_confirmed: true,
        guests: totalGuests,
        total_amount: finalNetPayout,
        per_day_rate: perDayRate,
        gross_amount: gross > 0 ? gross : finalNetPayout,
        platform_fee: hostFee,
        airbnb_confirmation_code: code,
        airbnb_booking_date: bookingDate,
        airbnb_cleaning_fee: cleaningFee,
        airbnb_service_fee: hostFee,
        airbnb_tax_withheld: agg.taxWithheld,
        airbnb_net_payout: finalNetPayout,
        booking_mode: 'Online-Airbnb',
        payment_status: 'Paid',
        verification_status: 'verified',
        is_cancelled: false,
        notes: `Imported from Airbnb Earnings CSV (${r['Booking status'] || 'Confirmed'})`
      };

      const res = await fetch(`${SUPABASE_URL}/rest/v1/guest_register`, {
        method: 'POST',
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(newRecord)
      });

      if (res.ok) {
        insertedCount++;
        dbByCode.set(code, newRecord); // prevent duplicate within same run
      } else {
        const errText = await res.text();
        console.error(`❌ Error inserting ${code}:`, errText);
        errorCount++;
      }
    }

    if ((i + 1) % 50 === 0 || i === validReservations.length - 1) {
      console.log(`⏳ Progress: ${i + 1}/${validReservations.length} processed (Updated: ${updatedCount}, Inserted: ${insertedCount}, Errors: ${errorCount})`);
    }
  }

  console.log('\n🎉 CSV IMPORT COMPLETED!');
  console.log(`========================================`);
  console.log(`Total reservations processed: ${validReservations.length}`);
  console.log(`Updated existing bookings:   ${updatedCount}`);
  console.log(`Inserted new bookings:       ${insertedCount}`);
  console.log(`Errors encountered:          ${errorCount}`);
  console.log(`========================================`);
}

main().catch(err => {
  console.error('Fatal import error:', err);
  process.exit(1);
});
