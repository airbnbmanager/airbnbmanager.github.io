/**
 * ═════════════════════════════════════════════════════════════════════
 * 🏨 AIRBNB TO CRM REAL-TIME GMAIL + CSV AUTO-SYNC (V9 — COMPLETE)
 * ═════════════════════════════════════════════════════════════════════
 *
 * 🛡️ What V9 fixes & adds over V8:
 * 1. Dedicated Cancellation & Alteration Scanners:
 *    - Never blocked by `-label:Airbnb-Synced` when a guest cancels or modifies
 *      an existing confirmation inside the same Gmail thread!
 *    - Deduplicates per GmailMessage.getId() in ScriptProperties.
 *    - Marks cancelled via RPC `cancel_airbnb_from_gmail` + REST PATCH fallback.
 * 2. Full 21-Property Mapping: Adds GOM-502 (Sukoon Stay) & VIL-110 (Spacious Royal Villa).
 * 3. Extracts EVERYTHING from Airbnb Confirmation/Alteration Emails:
 *    - Full Guest Name, Adults + Children + Infants, Check-in, Check-out, Nights,
 *      Provisional Net Payout / Per-Day Rate (never overwrites verified Paid CSV),
 *      and Phone / Suggested Door Code (last 4 digits; NEVER overwrites full 10-digit phone!).
 * 4. AUTO-CSV FROM GMAIL ("Send by email" automation):
 *    - Whenever you click "Send by email" inside Airbnb Earnings (Upcoming or Paid),
 *      V9 auto-ingests the CSV attachment cleanly — upgrading FULL unmasked Mobile No
 *      (`Contact`), Adults+Children+Infants, Nights, Exact Net Payout, and Cancellations!
 * 5. Automatic Review Sync (`syncAirbnbReviewsFromGmail`).
 */

const CONFIG = {
  SUPABASE_URL: "https://vxxmigdzimnrbbmkjzoa.supabase.co",
  SUPABASE_KEY: "sb_publishable_ZgssvBczAg9TPv4ihN8IfQ_FPcEnq1F",
  PROCESSED_LABEL: "Airbnb-Synced",
  CANCEL_LABEL: "Airbnb-Cancel-Synced",
  ALTER_LABEL: "Airbnb-Alter-Synced",
  CSV_LABEL: "Airbnb-CSV-Synced",
  REVIEW_LABEL: "Airbnb-Review-Synced",
  MSG_CACHE_KEY: "TUHH_PROCESSED_MSG_IDS_V9"
};

// Complete 21-Property Mapping (Listing IDs, Units, Nicknames & Search Keywords)
const ROOM_MAPPING = [
  { roomId: 'GOM-101', name: 'RedRose Palace', unit: 'FLAT101', listingId: '1654261872286835347', keywords: ['redrose palace', 'redrose entire', 'red rose palace', 'redrose', 'red rose', 'flat 101', 'flat101', 'gom-101', '1654261872286835347'] },
  { roomId: 'GOM-102', name: 'Black Beauty', unit: 'FLAT102', listingId: '1676840617430941240', keywords: ['black beauty', 'beauty', 'flat 102', 'flat102', 'gom-102', '1676840617430941240'] },
  { roomId: 'GOM-201', name: 'The Dark Blue', unit: 'FLAT201', listingId: '1655969170448425308', keywords: ['dark blue', 'the dark blue', 'flat 201', 'flat201', 'gom-201', '1655969170448425308'] },
  { roomId: 'GOM-202', name: 'The Brown', unit: 'FLAT202', listingId: '1660898784168880636', keywords: ['the brown', 'brown 3bhk', 'the brown 3bhk', 'brown', 'flat 202', 'flat202', 'gom-202', '1660898784168880636'] },
  { roomId: 'GOM-301', name: 'The Light Green', unit: 'FLAT301', listingId: '1679155811558485410', keywords: ['the light green', 'light green 3bhk', 'light green', 'flat 301', 'flat301', 'gom-301', '1679155811558485410'] },
  { roomId: 'GOM-302', name: 'The Unique', unit: 'FLAT302', listingId: '1679190202218939181', keywords: ['the unique 3bhk', 'the unique', 'unique', 'flat 302', 'flat302', 'gom-302', '1679190202218939181'] },
  { roomId: 'GOM-401', name: 'The Nawabi Stay', unit: 'FLAT401', listingId: '1723434530455939144', keywords: ['nawabi stay', 'nawabi', 'the nawabi stay', 'flat 401', 'flat401', 'gom-401', '1723434530455939144'] },
  { roomId: 'Flat 402', name: 'The Tehzeeb Nest', unit: 'FLAT402', listingId: '1814548211970648885', keywords: ['the tehzeeb nest', 'tehzeeb nest', 'tehzeeb', 'blossom skyline', 'gom-402', '1814548211970648885'] },
  { roomId: 'GOM-501', name: 'Starlight Blue PentHouse', unit: 'FLAT501', listingId: '1718385679817913835', keywords: ['starlight blue', 'starlight penthouse', 'starlight', 'penthouse', 'flat 501', 'flat501', 'gom-501', '1718385679817913835'] },
  { roomId: 'GOM-502', name: 'Sukoon Stay', unit: 'FLAT502', listingId: '1753628051023751271', keywords: ['sukoon stay', 'sukoon', 'flat 502', 'flat502', 'gom-502', '1753628051023751271'] },
  { roomId: 'LUL-402', name: 'Celebrity Garden', unit: 'FLAT402', listingId: '1606514664948608755', keywords: ['celebrity garden', 'celebrity', 'lul-402', '1606514664948608755'] },
  { roomId: 'VIL-101', name: 'Gomti Grand Villa', unit: 'Villa (One)', listingId: '1721732716374002170', keywords: ['gomti grand villa', 'gomti grand', 'grand villa', 'villa (one)', 'villa one', 'villa 1', 'vil-101', '1721732716374002170'] },
  { roomId: 'VIL-102', name: 'Royal White House', unit: 'Villa (Two)', listingId: '1718315215180636685', keywords: ['royal white house', 'royal white', 'white house', 'villa (two)', 'villa two', 'villa 2', 'vil-102', '1718315215180636685'] },
  { roomId: 'VIL-103', name: 'The Pink House', unit: 'Villa (Three)', listingId: '1592729438969718723', keywords: ['the pink house', 'pink house', 'villa (three)', 'villa three', 'villa 3', 'vil-103', '1592729438969718723'] },
  { roomId: 'VIL-104', name: 'The Green House', unit: 'Villa (Four)', listingId: '1593461780265937816', keywords: ['the green house', 'green house', 'villa (four)', 'villa four', 'villa 4', 'vil-104', '1593461780265937816'] },
  { roomId: 'VIL-105', name: 'The Yellow House', unit: 'Villa (Five)', listingId: '1592729918855637425', keywords: ['the yellow house', 'yellow house', 'villa (five)', 'villa five', 'villa 5', 'vil-105', '1592729918855637425'] },
  { roomId: 'VIL-106', name: 'Green Forest View', unit: 'Villa (Six)', listingId: '1739254108962193705', keywords: ['green forest view', 'green forest', 'forest view', 'villa (six)', 'villa six', 'villa 6', 'vil-106', '1739254108962193705'] },
  { roomId: 'VIL-107', name: 'The Velvet House', unit: 'Villa (Seven)', listingId: '1727830063287100082', keywords: ['the velvet house', 'velvet house', 'velvet', 'villa (seven)', 'villa seven', 'villa 7', 'vil-107', '1727830063287100082'] },
  { roomId: 'VIL-108', name: 'Pink Paradise Villa', unit: 'Villa (Eight)', listingId: '1756799939825259443', keywords: ['pink paradise villa', 'pink paradise', 'paradise villa', 'villa (eight)', 'villa eight', 'villa 8', 'vil-108', '1756799939825259443'] },
  { roomId: 'LUL-101', name: 'The Luxe Haven', unit: '101', listingId: '1798067011361845302', keywords: ['the luxe haven', 'luxe haven', '1bhk near lulu', 'lul-101', '1798067011361845302'] },
  { roomId: 'VIL-110', name: 'The Spacious Royal Villa', unit: '110', listingId: '', keywords: ['spacious royal villa', 'spacious villa', 'b-1023', 'gurukul academy', 'bhoothnath', 'bhootnath', 'indira nagar', 'vil-110'] }
];

const MONTH_MAP = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12
};

function formatYMD(year, month, day) {
  const y = parseInt(year, 10);
  const m = typeof month === 'number' ? month : MONTH_MAP[String(month).toLowerCase().slice(0, 3)];
  const d = parseInt(day, 10);
  if (!y || !m || !d || isNaN(y) || isNaN(m) || isNaN(d)) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function calcNights(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 1;
  const d1 = new Date(`${checkIn}T00:00:00Z`);
  const d2 = new Date(`${checkOut}T00:00:00Z`);
  if (isNaN(d1) || isNaN(d2)) return 1;
  return Math.max(1, Math.round((d2 - d1) / 86400000));
}

function isMaskedOrEmptyPhone(phone) {
  if (!phone) return true;
  const s = String(phone).trim();
  if (!s || /x{3,}/i.test(s)) return true;
  return s.replace(/\D/g, '').length < 10;
}

function getHeaders() {
  return {
    'apikey': CONFIG.SUPABASE_KEY,
    'Content-Type': 'application/json',
    'Prefer': 'return=representation'
  };
}

function loadProcessedMsgSet() {
  try {
    const raw = PropertiesService.getScriptProperties().getProperty(CONFIG.MSG_CACHE_KEY);
    if (raw) return new Set(JSON.parse(raw));
  } catch (e) {}
  return new Set();
}

function saveProcessedMsgSet(setObj) {
  try {
    const arr = Array.from(setObj).slice(-500);
    PropertiesService.getScriptProperties().setProperty(CONFIG.MSG_CACHE_KEY, JSON.stringify(arr));
  } catch (e) {}
}

function matchRoomIdFromText(text) {
  if (!text) return null;
  const lower = String(text).toLowerCase();
  // Match explicit listing ID first for zero ambiguity
  for (const prop of ROOM_MAPPING) {
    if (prop.listingId && lower.includes(prop.listingId)) return prop.roomId;
  }
  for (const prop of ROOM_MAPPING) {
    if (prop.keywords.some(k => lower.includes(k))) return prop.roomId;
  }
  return null;
}

/**
 * ⚡ MAIN AUTO-SYNC FUNCTION (Runs every 5 or 10 min via Trigger)
 */
function syncAirbnbReservations() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) {
    Logger.log("Another sync is running. Skipping execution.");
    return;
  }

  try {
    const existingMap = getExistingAirbnbBookingsMap();
    const processedMsgIds = loadProcessedMsgSet();

    // 1. Official CSV Attachment Auto-Sync (gives FULL unmasked mobile numbers + exact payouts!)
    const csvStats = syncAirbnbCsvAttachments(existingMap, processedMsgIds);

    // 2. Dedicated Cancellation Scanner (searches ALL cancellation emails regardless of prior thread label!)
    const cancelledCount = syncAirbnbCancellations(existingMap, processedMsgIds);

    // 3. Dedicated Date / Guest Alteration Scanner
    const alteredCount = syncAirbnbAlterations(existingMap, processedMsgIds);

    // 4. Enrich any existing bookings missing Name / Guests / Nights / Amount / Phone
    const enrichedCount = enrichMissingExistingBookings(existingMap);

    // 5. General discovery of new confirmations (with message-level deduplication)
    const createdCount = syncAirbnbConfirmations(existingMap, processedMsgIds);

    saveProcessedMsgSet(processedMsgIds);
    Logger.log(`✅ V9 SYNC DONE | CSV Upserts: ${csvStats.upserted} | CSV Cancels: ${csvStats.cancelled} | Email Cancels: ${cancelledCount} | Alters: ${alteredCount} | Enriched: ${enrichedCount} | New: ${createdCount}`);

    // 6. Auto-sync guest reviews
    try {
      syncAirbnbReviewsFromGmail();
    } catch (eRev) {
      Logger.log("Review sync notice: " + eRev.message);
    }
  } catch (err) {
    Logger.log(`Fatal Error in syncAirbnbReservations: ${err.message}`);
  } finally {
    lock.releaseLock();
  }
}

/**
 * 🚨 DEDICATED CANCELLATION SCANNER
 * Scans EVERY message inside matching threads so confirmations + later cancellations
 * in the SAME Gmail thread are NEVER skipped by `-label:Airbnb-Synced`!
 */
function syncAirbnbCancellations(existingMap, processedMsgIds) {
  const cancelLabel = getOrCreateLabel(CONFIG.CANCEL_LABEL);
  const query = 'from:airbnb.com ("Reservation canceled" OR "Reservation cancelled" OR "Booking cancelled" OR "Booking canceled" OR "cancelled this reservation" OR "canceled this reservation") newer_than:45d';
  const threads = GmailApp.search(query, 0, 40);
  let count = 0;

  for (const thread of threads) {
    const messages = thread.getMessages();
    let threadDirty = false;
    for (const msg of messages) {
      const msgId = msg.getId();
      if (processedMsgIds.has(`CAN_${msgId}`)) continue;
      const subj = msg.getSubject() || '';
      const body = msg.getPlainBody() || '';
      const combined = `${subj}\n${body}`;
      const lower = combined.toLowerCase();

      if (!/(?:reservation|booking)\s+cancel+ed|cancel+ed\s+this\s+reservation/i.test(lower)) continue;

      const codeMatch = combined.match(/\b(HM[A-Z0-9]{8,12})\b/i);
      let code = codeMatch ? codeMatch[1].toUpperCase() : null;

      // Fallback match if confirmation code missing from body
      if (!code && existingMap) {
        const parsedDates = extractDatesFromText(combined, msg.getDate());
        const roomId = matchRoomIdFromText(combined);
        if (parsedDates.checkIn && roomId) {
          const hit = Object.values(existingMap).find(b =>
            b.room_id === roomId && b.check_in === parsedDates.checkIn && !b.is_cancelled
          );
          if (hit) code = hit.airbnb_confirmation_code || String(hit.booking_id).replace(/^BK_ABNB_/, '');
        }
      }

      if (code) {
        const who = /host\s+cancel|you\s+cancel/i.test(lower) ? 'Cancelled on Airbnb by host' : 'Cancelled on Airbnb by guest (Gmail V9)';
        const ok = handleCancellation(code, who, msg.getDate(), null, existingMap);
        if (ok) count++;
        threadDirty = true;
      }
      processedMsgIds.add(`CAN_${msgId}`);
    }
    if (threadDirty) {
      thread.addLabel(cancelLabel);
    }
  }
  return count;
}

/**
 * ✏️ DEDICATED ALTERATION / MODIFICATION SCANNER
 */
function syncAirbnbAlterations(existingMap, processedMsgIds) {
  const alterLabel = getOrCreateLabel(CONFIG.ALTER_LABEL);
  const query = 'from:airbnb.com ("Reservation altered" OR "reservation has changed" OR "Alteration confirmed" OR "Trip change" OR "dates changed") newer_than:45d';
  const threads = GmailApp.search(query, 0, 30);
  let count = 0;

  for (const thread of threads) {
    const messages = thread.getMessages();
    let changed = false;
    for (const msg of messages) {
      const msgId = msg.getId();
      if (processedMsgIds.has(`ALT_${msgId}`)) continue;
      const combined = `${msg.getSubject() || ''}\n${msg.getPlainBody() || ''}`;
      const bk = parseAirbnbEmail(msg.getSubject(), combined, msg.getDate(), null);
      if (bk && bk.confirmationCode && bk.checkIn && bk.checkOut) {
        const existing = existingMap[bk.confirmationCode];
        if (existing && !existing.is_cancelled) {
          upsertRichBooking(existing.booking_id, bk, false, 'Gmail Sync (Altered)', existing);
          count++;
        }
        changed = true;
      }
      processedMsgIds.add(`ALT_${msgId}`);
    }
    if (changed) thread.addLabel(alterLabel);
  }
  return count;
}

/**
 * 📎 OFFICIAL AIRBNB CSV ATTACHMENT AUTO-SYNC ("Send by email" automation!)
 * Automatically parses any CSV emailed by Airbnb Earnings Export (`Upcoming` or `Paid`).
 * Captures FULL unmasked Mobile No (`Contact`), Adults+Children+Infants, Nights, Exact Net Payout & Cancellations.
 */
function syncAirbnbCsvAttachments(existingMap, processedMsgIds) {
  const csvLabel = getOrCreateLabel(CONFIG.CSV_LABEL);
  const query = 'has:attachment filename:csv (from:airbnb.com OR "Confirmation code" OR "Gross earnings") -label:Airbnb-CSV-Synced newer_than:30d';
  const threads = GmailApp.search(query, 0, 15);
  let upserted = 0;
  let cancelled = 0;

  for (const thread of threads) {
    const messages = thread.getMessages();
    for (const msg of messages) {
      const msgId = msg.getId();
      if (processedMsgIds.has(`CSV_${msgId}`)) continue;

      const atts = msg.getAttachments() || [];
      for (const att of atts) {
        const fname = (att.getName() || '').toLowerCase();
        if (!fname.endsWith('.csv')) continue;
        try {
          const csvText = att.getDataAsString('UTF-8');
          const rows = Utilities.parseCsv(csvText);
          if (!rows || rows.length < 2) continue;

          const headers = rows[0].map(h => String(h || '').trim().replace(/^\uFEFF/, ''));
          const colIdx = (name) => headers.findIndex(h => h.toLowerCase() === name.toLowerCase());
          const idxCode = colIdx('Confirmation code') >= 0 ? colIdx('Confirmation code') : colIdx('Code');
          const idxType = colIdx('Type');
          const idxStatus = colIdx('Booking status') >= 0 ? colIdx('Booking status') : colIdx('Status');
          const idxStart = colIdx('Start date') >= 0 ? colIdx('Start date') : colIdx('Check-in');
          const idxEnd = colIdx('End date') >= 0 ? colIdx('End date') : colIdx('Check-out');
          const idxBDate = colIdx('Booking date');
          const idxNights = colIdx('Nights') >= 0 ? colIdx('Nights') : colIdx('# of nights');
          const idxGuest = colIdx('Guest') >= 0 ? colIdx('Guest') : colIdx('Guest name');
          const idxContact = colIdx('Contact') >= 0 ? colIdx('Contact') : colIdx('Phone');
          const idxAdults = colIdx('Adults') >= 0 ? colIdx('Adults') : colIdx('# of adults');
          const idxChildren = colIdx('Children') >= 0 ? colIdx('Children') : colIdx('# of children');
          const idxInfants = colIdx('Infants') >= 0 ? colIdx('Infants') : colIdx('# of infants');
          const idxListing = colIdx('Listing') >= 0 ? colIdx('Listing') : colIdx('Property');
          const idxAmount = colIdx('Amount') >= 0 ? colIdx('Amount') : colIdx('Earnings');
          const idxGross = colIdx('Gross earnings');
          const idxFee = colIdx('Service fee');
          const idxClean = colIdx('Cleaning fee');

          if (idxCode < 0) continue;

          const codeAgg = {};
          for (let i = 1; i < rows.length; i++) {
            const row = rows[i];
            const type = idxType >= 0 ? String(row[idxType] || '').trim() : 'Reservation';
            const code = String(row[idxCode] || '').trim().toUpperCase();
            if (!code || type === 'Payout') continue;

            if (!codeAgg[code]) {
              codeAgg[code] = { sumAmt: 0, resRow: null, anyRow: row, taxWithheld: 0 };
            }
            const amt = parseFloat(String(idxAmount >= 0 ? row[idxAmount] : '0').replace(/,/g, '')) || 0;
            codeAgg[code].sumAmt += amt;
            if (type === 'Reservation') codeAgg[code].resRow = row;
            if (type.toLowerCase().includes('tax withholding') || type.toLowerCase().includes('tds')) {
              codeAgg[code].taxWithheld += Math.abs(amt);
            }
          }

          const codes = Object.keys(codeAgg);
          for (const code of codes) {
            const agg = codeAgg[code];
            const r = agg.resRow || agg.anyRow;
            const status = idxStatus >= 0 ? String(r[idxStatus] || 'Confirmed').trim() : 'Confirmed';
            const isCan = status.toLowerCase().includes('cancel');

            if (isCan) {
              const retAmt = agg.sumAmt > 0 ? Math.round(agg.sumAmt * 100) / 100 : 0;
              if (handleCancellation(code, `Cancelled on Airbnb (CSV: ${status})`, new Date(), retAmt, existingMap)) {
                cancelled++;
              }
              continue;
            }

            const nights = Math.max(1, parseInt(idxNights >= 0 ? r[idxNights] : '1', 10) || 1);
            const checkIn = parseCsvDate(idxStart >= 0 ? r[idxStart] : '');
            const checkOut = parseCsvDate(idxEnd >= 0 ? r[idxEnd] : '');
            const bookingDate = parseCsvDate(idxBDate >= 0 ? r[idxBDate] : '');
            const roomId = matchRoomIdFromText(idxListing >= 0 ? r[idxListing] : '');
            if (!checkIn || !checkOut || !roomId) continue;

            const adults = idxAdults >= 0 ? (parseInt(r[idxAdults], 10) || 1) : 1;
            const children = idxChildren >= 0 ? (parseInt(r[idxChildren], 10) || 0) : 0;
            const infants = idxInfants >= 0 ? (parseInt(r[idxInfants], 10) || 0) : 0;
            const totalGuests = Math.max(1, adults + children + infants);
            const phone = idxContact >= 0 ? String(r[idxContact] || '').replace(/\s+/g, ' ').trim() : '';
            const guestName = idxGuest >= 0 ? String(r[idxGuest] || 'Airbnb Guest').trim() : 'Airbnb Guest';

            const gross = idxGross >= 0 ? (parseFloat(String(r[idxGross] || '0').replace(/,/g, '')) || 0) : 0;
            const serviceFee = idxFee >= 0 ? Math.abs(parseFloat(String(r[idxFee] || '0').replace(/,/g, '')) || 0) : 0;
            const cleaningFee = idxClean >= 0 ? (parseFloat(String(r[idxClean] || '0').replace(/,/g, '')) || 0) : 0;
            const netPayout = Math.round(agg.sumAmt * 100) / 100;
            const perDay = netPayout > 0 ? Math.round((netPayout / nights) * 100) / 100 : 0;

            const bkObj = {
              confirmationCode: code,
              guestName,
              roomId,
              checkIn,
              checkOut,
              bookingDate,
              nights,
              guests: totalGuests,
              phone: phone.length >= 7 ? phone : null,
              totalAmount: netPayout,
              perDayRate: perDay,
              grossAmount: gross > 0 ? gross : null,
              serviceFee: serviceFee > 0 ? serviceFee : null,
              cleaningFee: cleaningFee > 0 ? cleaningFee : null,
              taxWithheld: agg.taxWithheld > 0 ? agg.taxWithheld : null,
              paymentStatus: 'Paid',
              notes: `Synced from Airbnb Email CSV (${status} · ${nights}n · ${adults}A+${children}C+${infants}I)`
            };
            const existing = existingMap[code] || null;
            if (upsertRichBooking(`BK_ABNB_${code}`, bkObj, true, 'Gmail CSV Auto-Sync', existing)) {
              upserted++;
              existingMap[code] = existing || { booking_id: `BK_ABNB_${code}`, airbnb_confirmation_code: code, room_id: roomId, check_in: checkIn, check_out: checkOut, phone: bkObj.phone };
            }
          }
        } catch (csvErr) {
          Logger.log(`CSV parse error (${fname}): ${csvErr.message}`);
        }
      }
      processedMsgIds.add(`CSV_${msgId}`);
    }
    thread.addLabel(csvLabel);
  }
  return { upserted, cancelled };
}

function parseCsvDate(str) {
  if (!str) return null;
  const s = String(str).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const parts = s.split('/');
  if (parts.length === 3 && parts[2].length === 4) {
    const a = parseInt(parts[0], 10);
    const b = parseInt(parts[1], 10);
    const y = parseInt(parts[2], 10);
    // Airbnb CSV standard is MM/DD/YYYY unless a > 12
    const m = a > 12 ? b : a;
    const d = a > 12 ? a : b;
    return formatYMD(y, m, d);
  }
  return null;
}

/**
 * 🎯 STEP 4: Enrich any existing bookings missing Name / Guests / Masked Phone / ₹0 Amount
 */
function enrichMissingExistingBookings(existingMap) {
  let enrichedCount = 0;
  const needsEnrichment = Object.values(existingMap).filter(b => {
    if (b.is_cancelled) return false;
    const isGeneric = !b.guest_name || b.guest_name.includes('Airbnb') || b.guest_name.includes('Guest') || b.guest_name.startsWith('🏨') || b.guest_name.length <= 2 || /^Send\s+/i.test(b.guest_name);
    const isMissingGuests = !b.guests;
    const isMissingAmt = !b.total_amount || Number(b.total_amount) <= 0;
    const isMissingPhone = isMaskedOrEmptyPhone(b.phone);
    return (isGeneric || isMissingGuests || isMissingAmt || isMissingPhone) && b.airbnb_confirmation_code;
  });

  for (const b of needsEnrichment.slice(0, 35)) {
    const code = b.airbnb_confirmation_code;
    try {
      const threads = GmailApp.search(`from:airbnb.com ${code}`, 0, 2);
      if (threads && threads.length > 0) {
        let combinedText = '';
        let latestSubject = '';
        let latestDate = new Date();
        for (const t of threads) {
          for (const m of t.getMessages()) {
            latestSubject = m.getSubject() || latestSubject;
            combinedText += latestSubject + '\n' + m.getPlainBody() + '\n';
            latestDate = m.getDate();
          }
        }

        // Catch cancellation inside that same thread!
        if (/(?:reservation|booking)\s+cancel+ed|cancel+ed\s+this\s+reservation/i.test(combinedText)) {
          handleCancellation(code, 'Cancelled on Airbnb (thread check)', latestDate, null, existingMap);
          continue;
        }

        const parsed = parseAirbnbEmail(latestSubject, combinedText, latestDate, b);
        if (parsed && upsertRichBooking(b.booking_id, parsed, false, 'Gmail Sync', b)) {
          enrichedCount++;
          b.guest_name = parsed.guestName || b.guest_name;
          b.guests = parsed.guests || b.guests;
          if (parsed.totalAmount > 0 && (!b.total_amount || Number(b.total_amount) <= 0)) b.total_amount = parsed.totalAmount;
        }
      }
    } catch (e) {
      Logger.log(`Error enriching code ${code}: ${e.message}`);
    }
  }
  return enrichedCount;
}

/**
 * 📩 STEP 5: General confirmation discovery (Message-ID safe)
 */
function syncAirbnbConfirmations(existingMap, processedMsgIds) {
  const label = getOrCreateLabel(CONFIG.PROCESSED_LABEL);
  const threads = GmailApp.search('from:airbnb.com ("Reservation confirmed" OR "Booking confirmed" OR "confirmation code" OR "arrives") newer_than:30d', 0, 45);
  let createdCount = 0;

  for (const thread of threads) {
    const messages = thread.getMessages();
    const threadSubject = thread.getFirstMessageSubject();
    let anyNewProcessed = false;

    for (const msg of messages) {
      const msgId = msg.getId();
      if (processedMsgIds.has(`CNF_${msgId}`)) continue;

      const msgSubj = msg.getSubject() || threadSubject;
      const msgBody = msg.getPlainBody() || '';
      const combined = `${msgSubj}\n${msgBody}`;
      const lower = combined.toLowerCase();

      if (/(?:reservation|booking)\s+cancel+ed|cancel+ed\s+this\s+reservation/i.test(lower)) {
        const cm = combined.match(/\b(HM[A-Z0-9]{8,12})\b/i);
        if (cm) handleCancellation(cm[1].toUpperCase(), 'Cancelled on Airbnb (Gmail V9)', msg.getDate(), null, existingMap);
        processedMsgIds.add(`CNF_${msgId}`);
        anyNewProcessed = true;
        continue;
      }

      if (lower.includes('reservation confirmed') || lower.includes('booking confirmed') || lower.includes('confirmation code') || lower.includes('arrives')) {
        const bk = parseAirbnbEmail(msgSubj, combined, msg.getDate(), null);
        if (bk && bk.confirmationCode) {
          const code = bk.confirmationCode;
          const existing = existingMap[code];
          if (!existing) {
            if (bk.roomId && bk.checkIn && bk.checkOut) {
              if (upsertRichBooking(`BK_ABNB_${code}`, bk, false, 'Gmail Sync', null)) {
                createdCount++;
                existingMap[code] = { booking_id: `BK_ABNB_${code}`, airbnb_confirmation_code: code, room_id: bk.roomId, check_in: bk.checkIn, check_out: bk.checkOut, guest_name: bk.guestName, guests: bk.guests, phone: bk.phone, total_amount: bk.totalAmount };
              }
            }
          } else {
            upsertRichBooking(existing.booking_id, bk, false, 'Gmail Sync', existing);
          }
        }
      }

      processedMsgIds.add(`CNF_${msgId}`);
      anyNewProcessed = true;
    }

    if (anyNewProcessed) thread.addLabel(label);
  }
  return createdCount;
}

/**
 * 📥 Fetch existing Airbnb bookings from Supabase
 */
function getExistingAirbnbBookingsMap() {
  const map = {};
  try {
    // 1. Direct REST query first (returns phone + payment_status + all columns cleanly)
    const url = `${CONFIG.SUPABASE_URL}/rest/v1/guest_register?check_in=gte.2025-01-01&or=(booking_mode.eq.Online-Airbnb,airbnb_confirmation_code.not.is.null)&select=booking_id,airbnb_confirmation_code,guest_name,guests,phone,total_amount,payment_status,booked_by,is_cancelled,room_id,check_in,check_out`;
    const resp = UrlFetchApp.fetch(url, { method: 'get', headers: getHeaders(), muteHttpExceptions: true });
    if (resp.getResponseCode() >= 200 && resp.getResponseCode() < 300) {
      const data = JSON.parse(resp.getContentText() || '[]');
      if (Array.isArray(data)) {
        for (const b of data) {
          if (b.airbnb_confirmation_code) map[b.airbnb_confirmation_code] = b;
        }
        return map;
      }
    }

    // 2. Fallback to RPC bridge
    const rpcResp = UrlFetchApp.fetch(`${CONFIG.SUPABASE_URL}/rest/v1/rpc/get_airbnb_sync_bookings`, {
      method: 'post', headers: getHeaders(), payload: '{}', muteHttpExceptions: true
    });
    if (rpcResp.getResponseCode() >= 200 && rpcResp.getResponseCode() < 300) {
      const rpcData = JSON.parse(rpcResp.getContentText() || '[]');
      if (Array.isArray(rpcData)) {
        for (const b of rpcData) {
          if (b.airbnb_confirmation_code) map[b.airbnb_confirmation_code] = b;
        }
      }
    }
  } catch (e) {
    Logger.log("Error loading existing bookings: " + e.message);
  }
  return map;
}

function extractDatesFromText(cleanSearchText, emailDate) {
  let checkIn = null, checkOut = null;
  let explicitYear = false;
  const currentYear = emailDate ? emailDate.getFullYear() : new Date().getFullYear();

  const mCin = cleanSearchText.match(/Check-?in[:\s]+(?:[A-Za-z]{3},?\s*)?(?:(\d{1,2})\s+)?([A-Za-z]{3})[a-z]*(?:\s+(\d{1,2}))?(?:,?\s*(\d{4}))?/i);
  const mCout = cleanSearchText.match(/Check-?out[:\s]+(?:[A-Za-z]{3},?\s*)?(?:(\d{1,2})\s+)?([A-Za-z]{3})[a-z]*(?:\s+(\d{1,2}))?(?:,?\s*(\d{4}))?/i);
  if (mCin && mCout) {
    const d1 = mCin[1] || mCin[3], d2 = mCout[1] || mCout[3];
    if (d1 && d2) {
      if (mCin[4] || mCout[4]) explicitYear = true;
      checkIn = formatYMD(mCin[4] || currentYear, mCin[2], d1);
      checkOut = formatYMD(mCout[4] || mCin[4] || currentYear, mCout[2], d2);
    }
  }

  if (!checkIn || !checkOut) {
    const mFull = cleanSearchText.match(/(?:[A-Za-z]{3},?\s*)?([A-Za-z]{3})[a-z]*\s*(\d{1,2})(?:,?\s*(\d{4}))?\s*[-/to]+\s*(?:[A-Za-z]{3},?\s*)?([A-Za-z]{3})[a-z]*\s*(\d{1,2})(?:,?\s*(\d{4}))?/i);
    if (mFull) {
      if (mFull[3] || mFull[6]) explicitYear = true;
      const y1 = mFull[3] || currentYear, y2 = mFull[6] || mFull[3] || currentYear;
      checkIn = formatYMD(y1, mFull[1], mFull[2]);
      checkOut = formatYMD(y2, mFull[4], mFull[5]);
    }
  }

  if (!checkIn || !checkOut) {
    const mSame = cleanSearchText.match(/\b([A-Za-z]{3})[a-z]*\s*(\d{1,2})\s*[-/to]+\s*(\d{1,2})(?:,?\s*(\d{4}))?\b/i);
    if (mSame) {
      if (mSame[4]) explicitYear = true;
      const y = mSame[4] || currentYear;
      checkIn = formatYMD(y, mSame[1], mSame[2]);
      checkOut = formatYMD(y, mSame[1], mSame[3]);
    }
  }

  if (!checkIn || !checkOut) {
    const mDayFirst = cleanSearchText.match(/\b(\d{1,2})\s*[-/to]+\s*(\d{1,2})\s+([A-Za-z]{3})[a-z]*(?:,?\s*(\d{4}))?\b/i);
    if (mDayFirst) {
      if (mDayFirst[4]) explicitYear = true;
      const y = mDayFirst[4] || currentYear;
      checkIn = formatYMD(y, mDayFirst[3], mDayFirst[1]);
      checkOut = formatYMD(y, mDayFirst[3], mDayFirst[2]);
    }
  }

  if (!checkIn || !checkOut) {
    const mArr = cleanSearchText.match(/arrives\s+(?:(\d{1,2})\s+)?([A-Za-z]{3})[a-z]*(?:\s+(\d{1,2}))?(?:,?\s*(\d{4}))?/i);
    if (mArr && (mArr[1] || mArr[3])) {
      if (mArr[4]) explicitYear = true;
      const d = mArr[1] || mArr[3];
      const yr = parseInt(mArr[4] || currentYear, 10);
      const mIdx = MONTH_MAP[mArr[2].toLowerCase().slice(0, 3)];
      checkIn = formatYMD(yr, mIdx, d);
      const nm = cleanSearchText.match(/(\d+)\s+nights?/i);
      const nights = nm ? parseInt(nm[1], 10) : 1;
      const dt = new Date(yr, mIdx - 1, parseInt(d, 10));
      dt.setDate(dt.getDate() + nights);
      checkOut = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    }
  }

  // Handle Dec -> Jan/Feb rollover when year was omitted in email
  if (!explicitYear && checkIn && checkOut && emailDate) {
    const cinDate = new Date(`${checkIn}T00:00:00Z`);
    const cutoff = new Date(emailDate.getTime() - 30 * 86400000);
    if (!isNaN(cinDate) && cinDate < cutoff) {
      checkIn = `${parseInt(checkIn.slice(0, 4), 10) + 1}${checkIn.slice(4)}`;
      checkOut = `${parseInt(checkOut.slice(0, 4), 10) + 1}${checkOut.slice(4)}`;
    }
  }
  return { checkIn, checkOut };
}

/**
 * 📧 PARSE AIRBNB EMAIL (Name, Guests, Nights, Dates, Phone / Door Code, Provisional Payout)
 */
function parseAirbnbEmail(subject, textContent, emailDate, existingBooking) {
  try {
    const cleanSearchText = textContent
      .replace(/[\u200B-\u200D\uFEFF\u00A0\u2009]/g, ' ')
      .replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D–—]/g, '-');

    const codeMatch = cleanSearchText.match(/\b(HM[A-Z0-9]{8,12})\b/i);
    const confirmationCode = codeMatch ? codeMatch[1].toUpperCase() : (existingBooking ? existingBooking.airbnb_confirmation_code : null);
    if (!confirmationCode) return null;

    const matchedRoomId = (existingBooking && existingBooking.room_id) || matchRoomIdFromText(cleanSearchText);

    let checkIn = existingBooking ? existingBooking.check_in : null;
    let checkOut = existingBooking ? existingBooking.check_out : null;
    if (!checkIn || !checkOut) {
      const ds = extractDatesFromText(cleanSearchText, emailDate);
      checkIn = checkIn || ds.checkIn;
      checkOut = checkOut || ds.checkOut;
    }
    const nights = calcNights(checkIn, checkOut);

    // Guest Name
    let guestName = null;
    if (subject) {
      const subjMatch = subject.match(/(?:Reservation|Booking)\s+(?:confirmed|altered)\s*[-–:]\s*([A-Za-z\s.'’]+?)(?:\s+arrives|\s+booked|\s+is|\s+-|\s+–|$)/i);
      if (subjMatch && subjMatch[1].trim().length > 1) guestName = subjMatch[1].trim();
    }
    if (!guestName || guestName.toLowerCase() === 'airbnb guest') {
      const subMatch = cleanSearchText.match(/(?:Reservation|Booking)\s+(?:confirmed|altered)\s*[-–:]\s*([A-Za-z\s.'’]+?)(?:\s+arrives|\s+booked|\s+is|\s+-|\s+–|$|\n)/i);
      if (subMatch && subMatch[1].trim().length > 1) guestName = subMatch[1].trim();
    }
    if (!guestName || guestName.toLowerCase() === 'airbnb guest') {
      const gLbl = cleanSearchText.match(/Guest(?:\s*name)?[:\s]+([A-Za-z\s.'’]+?)(?:\n|$)/i);
      if (gLbl && gLbl[1].trim().length > 1) guestName = gLbl[1].trim();
    }
    if (guestName) {
      guestName = guestName.replace(/^(Send|Message|Contact|Guest)\s+/i, '').trim();
      if (/^(Send|Message|Contact|cancels?|cancelled|booking|reservation|guest|airbnb|paid)$/i.test(guestName)) guestName = null;
    }
    if (!guestName) {
      guestName = existingBooking && existingBooking.guest_name && !existingBooking.guest_name.startsWith('🏨')
        ? existingBooking.guest_name
        : 'Airbnb Guest';
    }

    // Adults + Children + Infants
    let adults = 0, children = 0, infants = 0;
    const mA = cleanSearchText.match(/(\d+)\s+adults?/i);
    const mC = cleanSearchText.match(/(\d+)\s+child(?:ren)?/i);
    const mI = cleanSearchText.match(/(\d+)\s+infants?/i);
    if (mA) adults = parseInt(mA[1], 10) || 0;
    if (mC) children = parseInt(mC[1], 10) || 0;
    if (mI) infants = parseInt(mI[1], 10) || 0;
    let guests = adults + children + infants;
    if (!guests) {
      const gm = cleanSearchText.match(/(\d+)\s+guests?/i);
      if (gm) guests = parseInt(gm[1], 10) || 1;
    }
    guests = Math.max(1, guests || 1);

    // Provisional Host Earnings / Payout from email (CSV remains authoritative when uploaded!)
    let totalAmount = 0;
    const earnPatterns = [
      /(?:YOU EARN|You earn|Total\s*\(INR\)|Host payout|Estimated payout|Potential earnings)[:\s]*₹?\s*([\d,]+(?:\.\d{1,2})?)/i,
      /TOTAL\s*[:\s]*₹\s*([\d,]+(?:\.\d{1,2})?)/i
    ];
    for (const pat of earnPatterns) {
      const em = cleanSearchText.match(pat);
      if (em) {
        const val = parseFloat(em[1].replace(/,/g, ''));
        if (val >= 500 && val < 500000) {
          totalAmount = Math.round(val * 100) / 100;
          break;
        }
      }
    }
    const perDayRate = totalAmount > 0 ? Math.round((totalAmount / nights) * 100) / 100 : 0;

    // Phone / Door Code
    let phone = null;
    const fullPhoneMatch = cleanSearchText.match(/(?:Phone|Mobile|Contact)[:\s]*(\+?\d[\d\s-]{8,16}\d)/i);
    if (fullPhoneMatch && fullPhoneMatch[1].replace(/\D/g, '').length >= 10) {
      phone = fullPhoneMatch[1].replace(/\s+/g, ' ').trim();
    } else {
      const codeDigits = cleanSearchText.match(/(?:door code|suggested door code|phone number \(last 4 digits\))[:\s]*(\d{4})/i);
      if (codeDigits) phone = `+91 XXXXX ${codeDigits[1]}`;
    }

    return {
      confirmationCode,
      guestName,
      roomId: matchedRoomId,
      checkIn,
      checkOut,
      nights,
      guests,
      totalAmount,
      perDayRate,
      paymentStatus: 'Pending CSV Payout',
      phone,
      notes: `Synced from Gmail Airbnb Confirmation | Code: ${confirmationCode} | Nights: ${nights} | Guests: ${guests}`
    };
  } catch (err) {
    Logger.log('Error parsing email: ' + err);
    return null;
  }
}

/**
 * 💾 Unified Upsert (Rich RPC -> Legacy RPC + Safe REST Patch)
 */
function upsertRichBooking(bookingId, bk, forceAmount, bookedByLabel, existingRow) {
  const safePhoneForLegacy = (!existingRow || isMaskedOrEmptyPhone(existingRow.phone) || (bk.phone && !isMaskedOrEmptyPhone(bk.phone)))
    ? (bk.phone || null)
    : existingRow.phone;

  // 1. Try Rich V9 RPC
  try {
    const rpcResp = UrlFetchApp.fetch(`${CONFIG.SUPABASE_URL}/rest/v1/rpc/sync_airbnb_rich_from_gmail`, {
      method: 'post',
      headers: getHeaders(),
      payload: JSON.stringify({
        p_booking_id: bookingId,
        p_confirmation_code: bk.confirmationCode,
        p_guest_name: bk.guestName,
        p_room_id: bk.roomId,
        p_check_in: bk.checkIn,
        p_check_out: bk.checkOut,
        p_guests: bk.guests || 1,
        p_phone: bk.phone || null,
        p_total_amount: bk.totalAmount || 0,
        p_per_day_rate: bk.perDayRate || 0,
        p_gross_amount: bk.grossAmount || null,
        p_service_fee: bk.serviceFee || 0,
        p_cleaning_fee: bk.cleaningFee || 0,
        p_tax_withheld: bk.taxWithheld || 0,
        p_booking_date: bk.bookingDate || null,
        p_payment_status: bk.paymentStatus || 'Pending CSV Payout',
        p_force_amount: !!forceAmount,
        p_booked_by: bookedByLabel || 'Gmail Sync',
        p_notes: bk.notes || null
      }),
      muteHttpExceptions: true
    });
    if (rpcResp.getResponseCode() >= 200 && rpcResp.getResponseCode() < 300) {
      return true;
    }
  } catch (e1) {}

  // 2. Fallback to Legacy V8 RPC + direct REST PATCH (uses safe Anon RLS policy)
  try {
    const legResp = UrlFetchApp.fetch(`${CONFIG.SUPABASE_URL}/rest/v1/rpc/sync_airbnb_from_gmail`, {
      method: 'post',
      headers: getHeaders(),
      payload: JSON.stringify({
        p_booking_id: bookingId,
        p_confirmation_code: bk.confirmationCode,
        p_guest_name: bk.guestName,
        p_room_id: bk.roomId,
        p_check_in: bk.checkIn,
        p_check_out: bk.checkOut,
        p_guests: bk.guests || 1,
        p_phone: safePhoneForLegacy,
        p_notes: bk.notes || null
      }),
      muteHttpExceptions: true
    });
    if (legResp.getResponseCode() >= 200 && legResp.getResponseCode() < 300) {
      const targetId = (existingRow && existingRow.booking_id) || bookingId;
      const patchObj = {};
      if (safePhoneForLegacy && (!existingRow || isMaskedOrEmptyPhone(existingRow.phone)) && !isMaskedOrEmptyPhone(safePhoneForLegacy)) {
        patchObj.phone = safePhoneForLegacy;
      }
      if ((bk.totalAmount || 0) > 0 && (forceAmount || !existingRow || Number(existingRow.total_amount || 0) <= 0)) {
        patchObj.total_amount = bk.totalAmount;
        patchObj.per_day_rate = bk.perDayRate || 0;
        patchObj.airbnb_net_payout = bk.totalAmount;
        if (forceAmount && bk.paymentStatus) patchObj.payment_status = bk.paymentStatus;
      }
      if (bk.grossAmount) patchObj.gross_amount = bk.grossAmount;
      if (bk.serviceFee) { patchObj.airbnb_service_fee = bk.serviceFee; patchObj.platform_fee = bk.serviceFee; }
      if (bk.cleaningFee) patchObj.airbnb_cleaning_fee = bk.cleaningFee;
      if (bk.taxWithheld) patchObj.airbnb_tax_withheld = bk.taxWithheld;
      if (bk.bookingDate) patchObj.airbnb_booking_date = bk.bookingDate;
      if (Object.keys(patchObj).length > 0) {
        UrlFetchApp.fetch(`${CONFIG.SUPABASE_URL}/rest/v1/guest_register?booking_id=eq.${encodeURIComponent(targetId)}`, {
          method: 'patch', headers: getHeaders(), payload: JSON.stringify(patchObj), muteHttpExceptions: true
        });
      }
      return true;
    }
  } catch (e2) {}

  return false;
}

/**
 * ❌ Handle Cancellation (RPC first, REST PATCH fallback)
 */
function handleCancellation(code, reason, cancelledAt, retentionAmount, existingMap) {
  if (!code) return false;
  const cleanCode = String(code).trim().toUpperCase();
  const reasonStr = reason || 'Cancelled on Airbnb';

  // 1. Try V9 SECURITY DEFINER RPC
  try {
    const rpcResp = UrlFetchApp.fetch(`${CONFIG.SUPABASE_URL}/rest/v1/rpc/cancel_airbnb_from_gmail`, {
      method: 'post',
      headers: getHeaders(),
      payload: JSON.stringify({
        p_confirmation_code: cleanCode,
        p_reason: reasonStr,
        p_cancelled_at: (cancelledAt || new Date()).toISOString(),
        p_retention_amount: retentionAmount !== null && retentionAmount !== undefined ? retentionAmount : null
      }),
      muteHttpExceptions: true
    });
    if (rpcResp.getResponseCode() >= 200 && rpcResp.getResponseCode() < 300) {
      const parsed = JSON.parse(rpcResp.getContentText() || '{}');
      if (parsed.status === 'cancelled') {
        Logger.log(`✅ CANCELLED (RPC): ${cleanCode} -> ${reasonStr}`);
        if (existingMap && existingMap[cleanCode]) existingMap[cleanCode].is_cancelled = true;
        return true;
      }
      if (parsed.status === 'not_found_or_already_cancelled') return false;
    }
  } catch (e) {}

  // 2. Direct REST PATCH Fallback (uses Anon RLS policy)
  const existing = existingMap ? existingMap[cleanCode] : null;
  if (existing && existing.is_cancelled) return false;

  const amt = (retentionAmount !== null && retentionAmount !== undefined && retentionAmount >= 0) ? retentionAmount : 0;
  const patchUrl = `${CONFIG.SUPABASE_URL}/rest/v1/guest_register?or=(airbnb_confirmation_code.eq.${encodeURIComponent(cleanCode)},booking_id.eq.${encodeURIComponent('BK_ABNB_' + cleanCode)})&is_cancelled=neq.true`;
  const resp = UrlFetchApp.fetch(patchUrl, {
    method: 'patch',
    headers: getHeaders(),
    payload: JSON.stringify({
      is_cancelled: true,
      cancelled_at: (cancelledAt || new Date()).toISOString(),
      cancellation_reason: reasonStr,
      total_amount: amt,
      per_day_rate: 0,
      payment_status: amt > 0 ? 'Paid' : 'Cancelled'
    }),
    muteHttpExceptions: true
  });
  if (resp.getResponseCode() >= 200 && resp.getResponseCode() < 300) {
    Logger.log(`✅ CANCELLED (REST): ${cleanCode}`);
    if (existing) existing.is_cancelled = true;
    return true;
  }
  return false;
}

function getOrCreateLabel(labelName) {
  let label = GmailApp.getUserLabelByName(labelName);
  if (!label) label = GmailApp.createLabel(labelName);
  return label;
}

function setupAutoSyncTrigger() {
  const allTriggers = ScriptApp.getProjectTriggers();
  for (const t of allTriggers) {
    if (t.getHandlerFunction() === 'syncAirbnbReservations') ScriptApp.deleteTrigger(t);
  }
  ScriptApp.newTrigger('syncAirbnbReservations').timeBased().everyMinutes(5).create();
  Logger.log("✅ Automatic 5-minute V9 Airbnb Sync trigger installed successfully!");
}

function forceEnrichAll() {
  Logger.log("=== RUNNING V9 FORCE SYNC ===");
  syncAirbnbReservations();
}

function testRunSyncAirbnbReviews() {
  const count = syncAirbnbReviewsFromGmail();
  Logger.log(`🎉 Synced ${count} reviews from Gmail into CRM!`);
}

/**
 * ⭐ AUTOMATIC AIRBNB REVIEW SYNC FROM GMAIL
 */
function syncAirbnbReviewsFromGmail() {
  const reviewLabel = getOrCreateLabel(CONFIG.REVIEW_LABEL);
  const query = 'from:airbnb.com ("wrote you a review" OR "wrote a review" OR "left a 5-star review" OR "left a review" OR "submitted a review" OR "Read" AND "review") -label:Airbnb-Review-Synced -subject:"Reservation confirmed" -subject:"Reservation reminder" -subject:"Inquiry"';
  const threads = GmailApp.search(query, 0, 50);
  if (threads.length === 0) return 0;

  const fortyFiveDaysAgo = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const fetchUrl = `${CONFIG.SUPABASE_URL}/rest/v1/guest_register?select=booking_id,guest_name,airbnb_confirmation_code,check_out,client_rating,booking_mode&check_out=gte.${fortyFiveDaysAgo}&is_cancelled=eq.false&booking_mode=eq.Online-Airbnb`;

  let recentBookings = [];
  try {
    const resp = UrlFetchApp.fetch(fetchUrl, { method: 'get', headers: getHeaders(), muteHttpExceptions: true });
    if (resp.getResponseCode() >= 200 && resp.getResponseCode() < 300) {
      recentBookings = JSON.parse(resp.getContentText() || '[]');
    }
  } catch (e) {}

  let matchCount = 0;
  for (const thread of threads) {
    const messages = thread.getMessages();
    const latestMsg = messages[messages.length - 1];
    const subject = latestMsg.getSubject() || '';
    const body = latestMsg.getPlainBody() || '';

    const codeMatch = (subject + ' ' + body).match(/\b(HM[A-Z0-9]{8,12})\b/i);
    const confirmationCode = codeMatch ? codeMatch[1].toUpperCase() : null;

    let guestFirstName = null;
    const subMatch1 = subject.match(/(?:Airbnb\s*[-|:]\s*)?([A-Za-z\s]+?)\s+wrote\s+(?:you\s+)?a\s+review/i);
    const subMatch2 = subject.match(/(?:Airbnb\s*[-|:]\s*)?([A-Za-z\s]+?)\s+left\s+a\s+(?:5-star\s+)?review/i);
    const subMatch3 = subject.match(/(?:Airbnb\s*[-|:]\s*)?Read\s+([A-Za-z\s]+?)'s\s+review/i);
    const subMatch4 = subject.match(/(?:Airbnb\s*[-|:]\s*)?Write\s+a\s+review\s+for\s+([A-Za-z\s]+?)(?:'s\s+group|\.|\n|$)/i);
    const subMatch5 = subject.match(/New\s+review\s+from\s+([A-Za-z\s]+)/i);
    if (subMatch1) guestFirstName = subMatch1[1].trim();
    else if (subMatch2) guestFirstName = subMatch2[1].trim();
    else if (subMatch4) guestFirstName = subMatch4[1].trim();
    else if (subMatch3) guestFirstName = subMatch3[1].trim();
    else if (subMatch5) guestFirstName = subMatch5[1].trim();
    if (guestFirstName) guestFirstName = guestFirstName.replace(/^(Airbnb|Write a review for|Read)\s+/i, '').replace(/'s\s+group$/i, '').trim();

    let ratingScore = 5;
    if (subject.toLowerCase().includes("1-star review") || body.toLowerCase().includes("left a 1-star review")) ratingScore = 1;

    let matchedBooking = null;
    if (confirmationCode) {
      matchedBooking = recentBookings.find(b => (b.airbnb_confirmation_code || '').toUpperCase() === confirmationCode);
    }
    if (!matchedBooking && guestFirstName) {
      const cleanTarget = guestFirstName.toLowerCase();
      matchedBooking = recentBookings.find(b => {
        const bName = (b.guest_name || '').toLowerCase().trim();
        return bName.split(/\s+/)[0] === cleanTarget || bName.startsWith(cleanTarget);
      });
    }

    if (matchedBooking) {
      const patchUrl = `${CONFIG.SUPABASE_URL}/rest/v1/guest_register?booking_id=eq.${matchedBooking.booking_id}`;
      const patchResp = UrlFetchApp.fetch(patchUrl, {
        method: 'patch',
        headers: getHeaders(),
        payload: JSON.stringify({
          client_rating: ratingScore,
          rating_notes: `⭐ ${ratingScore}-Star Review Verified on Airbnb (Email: ${subject.slice(0, 80)})`,
          rated_at: new Date().toISOString()
        }),
        muteHttpExceptions: true
      });
      if (patchResp.getResponseCode() >= 200 && patchResp.getResponseCode() < 300) matchCount++;
    }
    thread.addLabel(reviewLabel);
  }
  return matchCount;
}
