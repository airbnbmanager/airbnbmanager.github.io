/**
 * =====================================================================
 * THE UNIQUE HAVEN HOMES (UHHS) — GST INVOICE & BILLING ENGINE
 * Integrated into Bookings & Guest Ledger with CA Return Management
 * =====================================================================
 */

window.GST_ENGINE = (function() {
  'use strict';

  // 1. COMPANY MASTER CONFIG
  const CO = {
    name:       'THE UNIQUE HAVEN HOMES PRIVATE LIMITED',
    tradeName:  'The Unique Haven Homes Homestays',
    gstin:      '09AAMCT8448C1ZX',
    pan:        'AAMCT8448C',
    cin:        'U55101UP2026PTC244637',
    sac:        '996311', // Accommodation services in homestays / guest houses
    address:    'Plot No.: 39 & 40, Radhikapuri Colony, Takrohi, Indira Nagar, Lucknow - 226016',
    state:      'Uttar Pradesh',
    stateCode:  '09',
    phone:      '+91 94500 55554 / +91 82996 00709',
    managerPhone: '+91 9194109911',
    email:      'theuniquehavenhomes@gmail.com',
    web:        'uniquehavenhomesstay.com'
  };

  // Signature & Stamp Source Helper
  function getSignatureStampSrc() {
    return localStorage.getItem('uhh_custom_signature_stamp') || 'assets/signature-stamp.svg';
  }

  function handleSignatureUpload(input) {
    if (!input.files || !input.files[0]) return;
    const file = input.files[0];
    const reader = new FileReader();
    reader.onload = function(e) {
      localStorage.setItem('uhh_custom_signature_stamp', e.target.result);
      alert('✅ Real Signature & Stamp uploaded! Ab se yeh aapke sabhi bills aur print par automatically aayega.');
      if (typeof window._gstRecompute === 'function') window._gstRecompute();
    };
    reader.readAsDataURL(file);
  }

  function resetSignatureStamp() {
    if (confirm('Kya aap default digital signature stamp par reset karna chahte hain?')) {
      localStorage.removeItem('uhh_custom_signature_stamp');
      alert('Default digital seal & signature restored.');
      if (typeof window._gstRecompute === 'function') window._gstRecompute();
    }
  }

  // 2. HELPER: FINANCIAL YEAR
  function getFY(d) {
    const date = d ? new Date(d) : new Date();
    const m = date.getMonth() + 1;
    const y = date.getFullYear();
    return m >= 4
      ? String(y).slice(2) + String(y + 1).slice(2)
      : String(y - 1).slice(2) + String(y).slice(2);
  }

  // 3. HELPER: NEXT INVOICE NUMBER
  function getNextInvoiceNo(dateStr, isGST = true) {
    const fy = getFY(dateStr);
    const prefix = isGST ? `UHH/${fy}/` : `UHH/NG/${fy}/`;
    const key = isGST ? ('uhh_inv_seq_' + fy) : ('uhh_inv_seq_ng_' + fy);
    const fallbackKey = isGST ? 'uhh_inv_seq' : 'uhh_inv_seq_ng';
    let seq = parseInt(localStorage.getItem(key) || localStorage.getItem(fallbackKey) || '0', 10) + 1;
    return `${prefix}${String(seq).padStart(4, '0')}`;
  }

  function commitNextInvoiceSeq(dateStr, isGST = true) {
    const fy = getFY(dateStr);
    const key = isGST ? ('uhh_inv_seq_' + fy) : ('uhh_inv_seq_ng_' + fy);
    const fallbackKey = isGST ? 'uhh_inv_seq' : 'uhh_inv_seq_ng';
    let seq = parseInt(localStorage.getItem(key) || localStorage.getItem(fallbackKey) || '0', 10) + 1;
    localStorage.setItem(key, String(seq));
    localStorage.setItem(fallbackKey, String(seq));
    return seq;
  }

  // 4. NUMBER TO WORDS (INDIAN RUPEES)
  function numToWords(n) {
    if (!n || n === 0) return 'Zero Rupees';
    const o = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const t = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    function c(x) {
      if (x < 20) return o[x];
      if (x < 100) return t[Math.floor(x / 10)] + (x % 10 ? ' ' + o[x % 10] : '');
      if (x < 1000) return o[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' + c(x % 100) : '');
      if (x < 100000) return c(Math.floor(x / 1000)) + ' Thousand' + (x % 1000 ? ' ' + c(x % 1000) : '');
      if (x < 10000000) return c(Math.floor(x / 100000)) + ' Lakh' + (x % 100000 ? ' ' + c(x % 100000) : '');
      return c(Math.floor(x / 10000000)) + ' Crore' + (x % 10000000 ? ' ' + c(x % 10000000) : '');
    }
    const r = Math.floor(n);
    const p = Math.round((n - r) * 100);
    return 'Rupees ' + c(r) + (p ? ' and ' + c(p) + ' Paise' : '') + ' Only';
  }

  // 5. LOCAL STORAGE CACHE HELPERS
  const LS_INVOICES_KEY = 'uhh_gst_invoices_registry';

  function getLocalInvoices() {
    try {
      return JSON.parse(localStorage.getItem(LS_INVOICES_KEY) || '[]');
    } catch (e) {
      return [];
    }
  }

  function saveLocalInvoice(inv) {
    const list = getLocalInvoices();
    const idx = list.findIndex(x => x.booking_id === inv.booking_id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...inv, updated_at: new Date().toISOString() };
    } else {
      list.unshift({ ...inv, created_at: new Date().toISOString() });
    }
    localStorage.setItem(LS_INVOICES_KEY, JSON.stringify(list));
  }

  // 6. FETCH INVOICE FOR A BOOKING
  async function getInvoice(bookingId) {
    // 1. Try Supabase
    if (typeof sb !== 'undefined' && sb) {
      try {
        const { data, error } = await sb.from('gst_invoices')
          .select('*')
          .eq('booking_id', bookingId)
          .maybeSingle();
        if (!error && data) {
          saveLocalInvoice(data); // Sync local
          return data;
        }
      } catch (err) {
        console.warn('Supabase gst_invoices fetch issue:', err);
      }
    }
    // 2. Fallback to LocalStorage
    const list = getLocalInvoices();
    return list.find(x => x.booking_id === bookingId) || null;
  }

  // 7. PERSIST INVOICE (SUPABASE + LOCAL STORAGE)
  async function persistInvoice(inv) {
    saveLocalInvoice(inv);

    let dbSuccess = false;
    let dbMsg = '';

    if (typeof sb !== 'undefined' && sb) {
      try {
        const payload = {
          booking_id:     inv.booking_id,
          invoice_no:     inv.invoice_no,
          invoice_date:   inv.invoice_date,
          is_gst_invoice: inv.is_gst_invoice === true,
          guest_name:     inv.guest_name,
          guest_phone:    inv.guest_phone || null,
          guest_gstin:    inv.guest_gstin || null,
          guest_company:  inv.guest_company || null,
          guest_address:  inv.guest_address || null,
          room_id:        inv.room_id || null,
          room_name:      inv.room_name || null,
          check_in:       inv.check_in || null,
          check_out:      inv.check_out || null,
          nights:         inv.nights || 1,
          total_amount:   Number(inv.total_amount || 0),
          taxable_value:  Number(inv.taxable_value || 0),
          cgst:           Number(inv.cgst || 0),
          sgst:           Number(inv.sgst || 0),
          gst_rate:       Number(inv.gst_rate || 0),
          sac_code:       CO.sac,
          booking_mode:   inv.booking_mode || 'Direct',
          status:         inv.is_gst_invoice ? 'Recorded for CA' : 'Draft / Non-GST Receipt',
          airbnb_code:    inv.airbnb_code || null,
          updated_at:     new Date().toISOString()
        };

        const { error } = await sb.from('gst_invoices')
          .upsert(payload, { onConflict: 'booking_id' });

        if (error) {
          console.warn('gst_invoices upsert error:', error);
          dbMsg = error.message;
        } else {
          dbSuccess = true;
        }
      } catch (e) {
        console.warn('gst_invoices DB error:', e);
        dbMsg = e.message;
      }
    }

    return { success: true, dbSaved: dbSuccess, dbMsg };
  }

  // 8. CALCULATIONS (Supports Inclusive & Exclusive GST + Optional Discount)
  function calculateGST(totalAmount, nights, rateOverride, options) {
    const n = Math.max(1, parseInt(nights || 1, 10));
    const discount = Math.max(0, parseFloat((options && options.discount) || 0));
    const taxMode = (options && options.taxMode === 'exclusive') ? 'exclusive' : 'inclusive';
    const rawAmt = Math.max(0, parseFloat(totalAmount || 0) - discount);
    const perNight = rawAmt / n;

    // Rate: 56th GST Council rule: <= 7500 -> 5%, > 7500 -> 18%
    let rate = 5;
    if (rateOverride !== undefined && rateOverride !== null && rateOverride !== '') {
      rate = parseFloat(rateOverride);
    } else {
      rate = perNight <= 7500 ? 5 : 18;
    }

    const halfRate = rate / 2;
    let base = rawAmt;
    let gstAmt = 0;
    let tot = rawAmt;

    if (rate > 0) {
      if (taxMode === 'exclusive') {
        base = Math.round(rawAmt);
        gstAmt = Math.round(base * (rate / 100));
        tot = base + gstAmt;
      } else {
        base = Math.round(rawAmt / (1 + rate / 100));
        gstAmt = Math.round(rawAmt - base);
        tot = Math.round(rawAmt);
      }
    }

    const cgst = Math.round(gstAmt / 2);
    const sgst = gstAmt - cgst;

    return {
      nights: n,
      discount: discount,
      taxMode: taxMode,
      total: tot,
      perNight: Math.round(perNight),
      rate: rate,
      halfRate: halfRate,
      base: base,
      gstAmt: gstAmt,
      cgst: cgst,
      sgst: sgst,
      itcAllowed: rate > 5
    };
  }

  // 9. BUILD FULL A4 PRINTABLE INVOICE HTML (Supports Both GST Tax Invoice & Without GST Invoice)
  function buildPrintableInvoiceHTML(inv) {
    const isGST = inv.is_gst_invoice === true;
    
    // Format dates as DD/MM/YYYY
    function fmtDate(dStr) {
      if (!dStr) return '-';
      try {
        const parts = String(dStr).split('T')[0].split('-');
        if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
        const d = new Date(dStr);
        return isNaN(d.getTime()) ? dStr : d.toLocaleDateString('en-GB');
      } catch (e) { return dStr; }
    }

    const invDateFmt = fmtDate(inv.invoice_date);
    const checkInFmt = fmtDate(inv.check_in);
    const checkOutFmt = fmtDate(inv.check_out);

    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

    const totalNum = Number(inv.total_amount || 0);
    const taxableNum = isGST ? Number(inv.taxable_value || 0) : totalNum;
    const gstRateNum = isGST ? Number(inv.gst_rate || 5) : 0;
    const cgstNum = isGST ? Number(inv.cgst || (totalNum - taxableNum) / 2) : 0;
    const sgstNum = isGST ? Number(inv.sgst || (totalNum - taxableNum) / 2) : 0;
    const taxAmtNum = isGST ? (cgstNum + sgstNum) : 0;
    const halfRate = (gstRateNum / 2).toFixed(1).replace('.0', '');
    const ratePerNight = inv.nights ? ((isGST ? taxableNum : totalNum) / inv.nights) : (isGST ? taxableNum : totalNum);
    const words = numToWords(totalNum);

    const serviceDesc = inv.room_name || inv.room_id || 'Premium Luxury Homestay Room';
    const stampSrc = getSignatureStampSrc();

    return `
  <div style="width:100%;max-width:210mm;margin:0 auto;padding:4mm;font-family:Arial,Helvetica,sans-serif;color:#000;background:#fff;box-sizing:border-box;">
    
    <!-- Top Header Bar outside box (Sample match) -->
    <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:4px;font-size:11px;font-weight:700;">
      <div>
        <span style="font-size:13.5px;font-weight:900;letter-spacing:0.5px;color:#000;">
          ${isGST ? 'TAX INVOICE' : 'INVOICE (WITHOUT GST)'}
        </span>
        <span style="border:1px solid #000;padding:1px 6px;margin-left:6px;font-size:9.5px;font-weight:700;border-radius:2px;background:${isGST ? '#fff' : '#f8fafc'};">
          ${isGST ? 'ORIGINAL FOR RECIPIENT' : 'ORIGINAL FOR RECIPIENT · DIRECT STAY BILL'}
        </span>
      </div>
      <div style="font-size:10px;color:#222;font-weight:700;">
        Homestay || Luxury Suites || Villa
      </div>
    </div>

    <!-- MAIN BORDERED CONTAINER (with Subtle Brand Crest Watermark) -->
    <div style="border:1.5px solid #000;border-bottom:1.5px solid #000;background:#fff;position:relative;overflow:hidden;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
      <img src="https://uniquehavenhomesstay.com/assets/logo-transparent.png?v=626" onerror="this.src='assets/logo-transparent.png?v=626';" alt="" style="position:absolute;left:50%;top:55%;transform:translate(-50%,-50%);width:255px;opacity:0.06;pointer-events:none;z-index:0;"/>
      <div style="position:absolute;left:50%;top:55%;transform:translate(-50%,-50%) rotate(-30deg);font-family:Georgia,serif;font-size:17px;font-weight:700;letter-spacing:3px;color:rgba(140,98,24,0.05);white-space:nowrap;pointer-events:none;z-index:0;text-transform:uppercase;">THE UNIQUE HAVEN HOMES · OFFICIAL INVOICE</div>

      <!-- 1. Header Grid: Company Left | 2x2 Meta Grid Right -->
      <div style="display:flex;border-bottom:1.5px solid #000;position:relative;z-index:1;">
        
        <!-- Left: Company Info -->
        <div style="flex:1.25;padding:8px 10px;border-right:1.5px solid #000;display:flex;gap:10px;align-items:flex-start;">
          <img src="https://uniquehavenhomesstay.com/assets/logo.png?v=626" alt="Logo" style="width:58px;height:58px;object-fit:contain;flex-shrink:0;" onerror="this.onerror=null;this.src='assets/logo.png?v=626';"/>
          <div style="font-size:10px;line-height:1.45;">
            <div style="font-size:13.5px;font-weight:900;color:#000;margin-bottom:2px;letter-spacing:0.2px;">
              ${CO.name}
            </div>
            <div style="color:#222;font-weight:600;font-size:9.5px;">
              ${CO.address}
            </div>
            <div style="margin-top:3px;color:#000;">
              <strong>Mobile:</strong> ${CO.phone} | <strong>Email:</strong> ${CO.email}
            </div>
            <div style="color:#000;margin-top:2px;">
              ${isGST 
                ? `<strong>GSTIN (18%):</strong> ${CO.gstin} &nbsp;|&nbsp; <strong>GSTIN (5%):</strong> ${CO.gstin}`
                : `<strong>Billing Mode:</strong> Direct Accommodation / Non-GST Supply`}
            </div>
            <div style="color:#444;font-size:9px;">
              <strong>CIN:</strong> ${CO.cin} &nbsp;|&nbsp; <strong>PAN:</strong> ${CO.pan}
            </div>
          </div>
        </div>

        <!-- Right: 2x2 Metadata Box -->
        <div style="flex:0.85;display:flex;flex-direction:column;font-size:10px;">
          <!-- Top Row -->
          <div style="display:flex;border-bottom:1px solid #000;flex:1;">
            <div style="flex:1;padding:6px 8px;border-right:1px solid #000;">
              <div style="color:#444;font-size:9px;">Invoice No.</div>
              <div style="font-weight:900;color:#000;font-size:11px;margin-top:2px;">${escapeHtml(inv.invoice_no)}</div>
            </div>
            <div style="flex:1;padding:6px 8px;">
              <div style="color:#444;font-size:9px;">Invoice Date</div>
              <div style="font-weight:900;color:#000;font-size:11px;margin-top:2px;">${invDateFmt}</div>
            </div>
          </div>
          <!-- Bottom Row -->
          <div style="display:flex;flex:1;">
            <div style="flex:1;padding:6px 8px;border-right:1px solid #000;">
              <div style="color:#444;font-size:9px;">Guest Name:</div>
              <div style="font-weight:800;color:#000;font-size:11px;margin-top:2px;">${escapeHtml(inv.guest_name || 'Guest')}</div>
            </div>
            <div style="flex:1;padding:6px 8px;">
              <div style="color:#444;font-size:9px;">Time:</div>
              <div style="font-weight:800;color:#000;font-size:11px;margin-top:2px;">${timeStr}</div>
            </div>
          </div>
        </div>

      </div>

      <!-- 2. BILL TO SECTION -->
      <div style="padding:6px 10px;border-bottom:1.5px solid #000;font-size:10px;line-height:1.45;background:#fff;">
        <div style="font-weight:900;font-size:10px;color:#000;letter-spacing:0.5px;">BILL TO</div>
        <div style="font-weight:900;font-size:12px;color:#000;margin-top:1px;">
          ${escapeHtml(inv.guest_company || inv.guest_name || 'Guest')}
        </div>
        <div style="color:#222;font-size:9.5px;margin-top:1px;">
          <strong>Address:</strong> ${escapeHtml(inv.guest_address || 'Lucknow, Uttar Pradesh, India')}
        </div>
        <div style="display:flex;gap:18px;margin-top:2px;font-size:9.5px;">
          <div><strong>GSTIN:</strong> ${isGST ? (inv.guest_gstin ? escapeHtml(inv.guest_gstin) : 'URP / Consumer (Unregistered)') : 'Not Applicable (Non-GST Consumer Bill)'}</div>
          <div><strong>Mobile:</strong> ${escapeHtml(inv.guest_phone || '-')}</div>
          <div><strong>PAN Number:</strong> ${inv.guest_gstin ? escapeHtml(inv.guest_gstin.substring(2, 12)) : CO.pan}</div>
        </div>
      </div>

      <!-- 3. SERVICES TABLE (8 Columns with fixed percentage/nowrap alignment) -->
      <table style="width:100%;table-layout:fixed;border-collapse:collapse;font-size:10px;text-align:left;">
        <colgroup>
          <col style="width:36px;">
          <col style="width:auto;">
          <col style="width:84px;">
          <col style="width:84px;">
          <col style="width:48px;">
          <col style="width:80px;">
          <col style="width:72px;">
          <col style="width:88px;">
        </colgroup>
        <thead>
          <tr style="border-bottom:1.5px solid #000;background:#f5f5f5;font-weight:800;font-size:9.5px;text-align:center;">
            <th style="padding:5px 2px;border-right:1px solid #000;white-space:nowrap;">S.NO.</th>
            <th style="padding:5px 6px;border-right:1px solid #000;text-align:left;">SERVICES &amp; DETAILS</th>
            <th style="padding:5px 2px;border-right:1px solid #000;white-space:nowrap;">CHECK IN</th>
            <th style="padding:5px 2px;border-right:1px solid #000;white-space:nowrap;">CHECK OUT</th>
            <th style="padding:5px 2px;border-right:1px solid #000;white-space:nowrap;">QTY.</th>
            <th style="padding:5px 4px;border-right:1px solid #000;text-align:right;white-space:nowrap;">RATE</th>
            <th style="padding:5px 4px;border-right:1px solid #000;text-align:right;white-space:nowrap;">${isGST ? 'TAX' : 'TAX / GST'}</th>
            <th style="padding:5px 6px;text-align:right;white-space:nowrap;">AMOUNT</th>
          </tr>
        </thead>
        <tbody>
          <!-- Item Row 1 -->
          <tr style="vertical-align:top;font-size:10px;">
            <td style="padding:6px 2px;border-right:1px solid #000;text-align:center;font-weight:700;">1</td>
            <td style="padding:6px 6px;border-right:1px solid #000;word-wrap:break-word;">
              <div style="font-weight:700;color:#000;">Room Type</div>
              <div style="color:#222;font-size:9.5px;margin-top:1px;">${escapeHtml(serviceDesc)}</div>
              <div style="color:#555;font-size:8.5px;margin-top:2px;">Booking Ref: ${escapeHtml(inv.booking_id || '-')}</div>
            </td>
            <td style="padding:6px 2px;border-right:1px solid #000;text-align:center;white-space:nowrap;font-size:9.5px;">${checkInFmt}</td>
            <td style="padding:6px 2px;border-right:1px solid #000;text-align:center;white-space:nowrap;font-size:9.5px;">${checkOutFmt}</td>
            <td style="padding:6px 2px;border-right:1px solid #000;text-align:center;font-weight:700;white-space:nowrap;font-size:9.5px;">${inv.nights || 1} DAY</td>
            <td style="padding:6px 4px;border-right:1px solid #000;text-align:right;white-space:nowrap;font-size:9.5px;">${ratePerNight.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
            <td style="padding:6px 4px;border-right:1px solid #000;text-align:right;white-space:nowrap;">
              ${isGST 
                ? `<span style="font-size:9.5px;">${taxAmtNum.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2})}</span><br/><span style="font-size:8.5px;color:#555;">(${gstRateNum}%)</span>`
                : `<span style="color:#059669;font-weight:700;font-size:9.5px;">₹ 0.00</span><br/><span style="font-size:8.5px;color:#64748B;">(0% Non-GST)</span>`}
            </td>
            <td style="padding:6px 6px;text-align:right;font-weight:800;white-space:nowrap;font-size:9.5px;">
              ${totalNum.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2})}
            </td>
          </tr>

          <!-- Spacer Row to replicate physical pre-printed form height -->
          <tr style="height:100px;">
            <td style="border-right:1px solid #000;"></td>
            <td style="border-right:1px solid #000;"></td>
            <td style="border-right:1px solid #000;"></td>
            <td style="border-right:1px solid #000;"></td>
            <td style="border-right:1px solid #000;"></td>
            <td style="border-right:1px solid #000;"></td>
            <td style="border-right:1px solid #000;"></td>
            <td></td>
          </tr>

          <!-- TOTAL ROW -->
          <tr style="border-top:1px solid #000;border-bottom:1px solid #000;font-weight:800;font-size:10px;background:#fafafa;">
            <td colspan="4" style="padding:5px 8px;border-right:1px solid #000;text-align:right;letter-spacing:0.5px;">TOTAL</td>
            <td style="padding:5px 2px;border-right:1px solid #000;text-align:center;white-space:nowrap;">${inv.nights || 1}</td>
            <td style="padding:5px 4px;border-right:1px solid #000;"></td>
            <td style="padding:5px 4px;border-right:1px solid #000;text-align:right;white-space:nowrap;">
              ${isGST ? '₹ ' + taxAmtNum.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2}) : '₹ 0.00'}
            </td>
            <td style="padding:5px 6px;text-align:right;font-weight:900;white-space:nowrap;">₹ ${totalNum.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
          </tr>

          <!-- RECEIVED AMOUNT ROW -->
          <tr style="border-bottom:1px solid #000;font-weight:800;font-size:10px;">
            <td colspan="4" style="padding:5px 8px;border-right:1px solid #000;text-align:right;letter-spacing:0.5px;">RECEIVED AMOUNT</td>
            <td style="border-right:1px solid #000;"></td>
            <td style="border-right:1px solid #000;"></td>
            <td style="border-right:1px solid #000;"></td>
            <td style="padding:5px 6px;text-align:right;font-weight:900;white-space:nowrap;">₹ ${totalNum.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
          </tr>

          <!-- BALANCE AMOUNT ROW -->
          <tr style="border-bottom:1.5px solid #000;font-weight:800;font-size:10px;">
            <td colspan="4" style="padding:5px 8px;border-right:1px solid #000;text-align:right;letter-spacing:0.5px;">BALANCE AMOUNT</td>
            <td style="border-right:1px solid #000;"></td>
            <td style="border-right:1px solid #000;"></td>
            <td style="border-right:1px solid #000;"></td>
            <td style="padding:5px 6px;text-align:right;font-weight:900;white-space:nowrap;">₹ 0</td>
          </tr>
        </tbody>
      </table>

      <!-- 4. TAX BREAKDOWN (IF GST) OR SETTLEMENT SUMMARY (IF WITHOUT GST) -->
      ${isGST ? `
        <table style="width:100%;table-layout:fixed;border-collapse:collapse;font-size:9.5px;text-align:center;">
          <colgroup>
            <col style="width:18%;">
            <col style="width:22%;">
            <col style="width:10%;">
            <col style="width:15%;">
            <col style="width:10%;">
            <col style="width:15%;">
            <col style="width:10%;">
          </colgroup>
          <thead>
            <tr style="border-bottom:1px solid #000;background:#f5f5f5;font-weight:800;">
              <th rowspan="2" style="padding:4px 3px;border-right:1px solid #000;white-space:nowrap;">HSN/SAC</th>
              <th rowspan="2" style="padding:4px 5px;border-right:1px solid #000;text-align:right;white-space:nowrap;">Taxable Value</th>
              <th colspan="2" style="padding:3px 3px;border-right:1px solid #000;white-space:nowrap;">CGST</th>
              <th colspan="2" style="padding:3px 3px;border-right:1px solid #000;white-space:nowrap;">SGST</th>
              <th rowspan="2" style="padding:4px 5px;text-align:right;white-space:nowrap;">Total Tax</th>
            </tr>
            <tr style="border-bottom:1.5px solid #000;background:#f5f5f5;font-weight:800;">
              <th style="padding:2px 3px;border-right:1px solid #000;white-space:nowrap;">Rate</th>
              <th style="padding:2px 3px;border-right:1px solid #000;text-align:right;white-space:nowrap;">Amount</th>
              <th style="padding:2px 3px;border-right:1px solid #000;white-space:nowrap;">Rate</th>
              <th style="padding:2px 3px;border-right:1px solid #000;text-align:right;white-space:nowrap;">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="padding:6px 3px;border-right:1px solid #000;white-space:nowrap;">${CO.sac}</td>
              <td style="padding:6px 5px;border-right:1px solid #000;text-align:right;white-space:nowrap;">${taxableNum.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
              <td style="padding:6px 3px;border-right:1px solid #000;white-space:nowrap;">${halfRate}%</td>
              <td style="padding:6px 5px;border-right:1px solid #000;text-align:right;white-space:nowrap;">${cgstNum.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
              <td style="padding:6px 3px;border-right:1px solid #000;white-space:nowrap;">${halfRate}%</td>
              <td style="padding:6px 5px;border-right:1px solid #000;text-align:right;white-space:nowrap;">${sgstNum.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
              <td style="padding:6px 5px;text-align:right;font-weight:800;white-space:nowrap;">₹ ${taxAmtNum.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
            </tr>
          </tbody>
        </table>
      ` : `
        <table style="width:100%;table-layout:fixed;border-collapse:collapse;font-size:9.5px;text-align:left;">
          <colgroup>
            <col style="width:34%;">
            <col style="width:17%;">
            <col style="width:16%;">
            <col style="width:17%;">
            <col style="width:16%;">
          </colgroup>
          <thead>
            <tr style="border-bottom:1px solid #000;background:#f5f5f5;font-weight:800;">
              <th style="padding:5px 6px;border-right:1px solid #000;white-space:nowrap;">TARIFF / STAY CLASSIFICATION</th>
              <th style="padding:5px 6px;border-right:1px solid #000;text-align:right;white-space:nowrap;">STAY CHARGES</th>
              <th style="padding:5px 6px;border-right:1px solid #000;text-align:right;white-space:nowrap;">TAXES / GST</th>
              <th style="padding:5px 6px;border-right:1px solid #000;text-align:center;white-space:nowrap;">STATUS</th>
              <th style="padding:5px 6px;text-align:right;white-space:nowrap;">NET PAID</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="padding:6px 6px;border-right:1px solid #000;font-weight:700;">Direct Guest Accommodation (Non-GST)</td>
              <td style="padding:6px 6px;border-right:1px solid #000;text-align:right;white-space:nowrap;">₹ ${totalNum.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
              <td style="padding:6px 6px;border-right:1px solid #000;text-align:right;color:#059669;font-weight:700;white-space:nowrap;">₹ 0.00 (0%)</td>
              <td style="padding:6px 6px;border-right:1px solid #000;text-align:center;font-weight:800;color:#059669;white-space:nowrap;">✔ PAID IN FULL</td>
              <td style="padding:6px 6px;text-align:right;font-weight:900;white-space:nowrap;">₹ ${totalNum.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
            </tr>
          </tbody>
        </table>
      `}

      <!-- 5. Total Amount (in words) -->
      <div style="padding:6px 10px;border-bottom:1.5px solid #000;background:#fff;font-size:10px;">
        <div style="font-weight:800;color:#444;font-size:9.5px;">Total Amount (in words)</div>
        <div style="font-weight:900;color:#000;font-size:11.5px;margin-top:2px;">${words}</div>
      </div>

      <!-- 6. Bottom Footer Grid (Bank Details Left | Signature & Stamp Right) -->
      <div style="display:flex;">
        
        <!-- Left: Bank Details -->
        <div style="flex:1.2;padding:8px 10px;border-right:1.5px solid #000;font-size:10px;line-height:1.6;">
          <div style="font-weight:900;font-size:11px;color:#000;margin-bottom:4px;letter-spacing:0.3px;">Bank Details</div>
          <table style="font-size:10px;border-collapse:collapse;width:100%;">
            <tr><td style="color:#444;width:95px;padding:1px 0;">Name:</td><td style="font-weight:800;color:#000;">${CO.name}</td></tr>
            <tr><td style="color:#444;padding:1px 0;">IFSC Code:</td><td style="font-weight:800;color:#000;font-family:monospace;letter-spacing:0.5px;">SBIN0018189</td></tr>
            <tr><td style="color:#444;padding:1px 0;">Account No:</td><td style="font-weight:800;color:#000;font-family:monospace;letter-spacing:0.5px;">20292764916</td></tr>
            <tr><td style="color:#444;padding:1px 0;">Bank:</td><td style="font-weight:700;color:#000;">State Bank of India, Takrohi, Lucknow</td></tr>
            <tr><td style="color:#444;padding:1px 0;">UPI / PhonePe:</td><td style="font-weight:700;color:#000;">8299600709</td></tr>
          </table>
        </div>

        <!-- Right: Authorised Signatory with Official Seal/Stamp -->
        <div style="flex:1;padding:8px 10px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;text-align:center;position:relative;min-height:90px;">
          <img src="${stampSrc}" alt="Company Stamp" style="position:absolute;top:6px;right:25px;width:115px;height:58px;object-fit:contain;pointer-events:none;opacity:0.9;" onerror="this.style.display='none';"/>
          <div style="position:relative;z-index:2;margin-top:auto;">
            <div style="font-size:10.5px;font-weight:800;color:#000;">Authorised Signatory For</div>
            <div style="font-size:9.5px;font-weight:700;color:#222;margin-top:1px;">${CO.name}</div>
          </div>
        </div>
      </div>

    </div> <!-- End of Bordered Frame -->

    <div style="font-size:9px;color:#666;text-align:center;margin-top:4px;">
      ${isGST 
        ? 'This is a computer-generated tax invoice under GST Act. All disputes subject to Lucknow jurisdiction only.' 
        : 'This is an official computer-generated invoice for accommodation services provided without GST. Not valid for claiming GST Input Tax Credit (ITC). All disputes subject to Lucknow jurisdiction only.'}
    </div>

  </div>`;
  }

  // 10. PRINT / PDF TRIGGER
  function printInvoiceDocument(inv) {
    const html = buildPrintableInvoiceHTML(inv);
    const cleanInvNo = String(inv.invoice_no || '').replace(/[\/\\:*?"<>|]/g, '-');
    const isGST = inv.is_gst_invoice === true;
    const docTitle = `TUHH ${isGST ? 'GST Tax Invoice' : 'Without GST Invoice'} — ${cleanInvNo} — ${inv.guest_name || 'Guest'}`;

    window.printDocumentHTML(html, docTitle);
  }

  // 11. ESCAPE HTML HELPER
  function escapeHtml(s) {
    if (!s) return '';
    return String(s).replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  // 12. WHATSAPP SHARE GENERATOR
  function shareInvoiceWhatsApp(inv) {
    const isGST = inv.is_gst_invoice;
    const phone = (inv.guest_phone || '').replace(/\D/g, '');
    const cleanPhone = phone.length === 10 ? '91' + phone : phone;

    const text = `*THE UNIQUE HAVEN HOMES PVT. LTD.*%0A` +
      `🧾 *${isGST ? 'TAX INVOICE' : 'BOOKING RECEIPT'}*%0A` +
      `──────────────────────────%0A` +
      `*Invoice No:* ${encodeURIComponent(inv.invoice_no)}%0A` +
      `*Date:* ${encodeURIComponent(inv.invoice_date || '')}%0A` +
      `*Guest:* ${encodeURIComponent(inv.guest_name || 'Guest')}%0A` +
      `*Stay:* ${encodeURIComponent(inv.room_name || inv.room_id || 'Property')}%0A` +
      `*Dates:* ${encodeURIComponent(inv.check_in || '')} to ${encodeURIComponent(inv.check_out || '')} (${inv.nights} Night${inv.nights > 1 ? 's' : ''})%0A` +
      `──────────────────────────%0A` +
      `*Taxable Value:* ₹${Number(inv.taxable_value || 0).toLocaleString('en-IN')}%0A` +
      (isGST ? `*GST Rate:* ${inv.gst_rate}% (CGST ₹${Number(inv.cgst || 0).toLocaleString('en-IN')} + SGST ₹${Number(inv.sgst || 0).toLocaleString('en-IN')})%0A` : '') +
      `*Total Paid:* ₹${Number(inv.total_amount || 0).toLocaleString('en-IN')}%0A` +
      `*Status:* ✅ FULLY PAID%0A` +
      `──────────────────────────%0A` +
      (isGST ? `*GSTIN:* ${CO.gstin}%0A*SAC:* ${CO.sac}%0A` : '') +
      `Thank you for choosing The Unique Haven Homes!`;

    const url = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${text}`
      : `https://wa.me/?text=${text}`;

    window.open(url, '_blank');
  }

  // 13. CA EXPORT CSV (GSTR-1 READY)
  function exportCAGSTReportCSV(filteredList) {
    const list = filteredList || getLocalInvoices().filter(x => x.is_gst_invoice === true);
    if (!list.length) {
      alert('No official GST invoices found to export for CA.');
      return;
    }

    const headers = [
      'Invoice Number',
      'Invoice Date',
      'Booking ID',
      'Customer Name',
      'Customer Phone',
      'Customer GSTIN',
      'Place of Supply',
      'Reverse Charge',
      'Invoice Type',
      'SAC Code',
      'Nights',
      'Rate %',
      'Taxable Value (₹)',
      'CGST (₹)',
      'SGST (₹)',
      'Total Invoice Value (₹)',
      'Payment Status',
      'CA Record Status'
    ];

    const rows = list.map(i => [
      `"${i.invoice_no || ''}"`,
      `"${i.invoice_date || ''}"`,
      `"${i.booking_id || ''}"`,
      `"${(i.guest_name || '').replace(/"/g, '""')}"`,
      `"${i.guest_phone || ''}"`,
      `"${i.guest_gstin || 'B2C'}"`,
      `"Uttar Pradesh (09)"`,
      `"N"`,
      `"${i.guest_gstin ? 'B2B' : 'B2C (Small)'}"`,
      `"${i.sac_code || CO.sac}"`,
      i.nights || 1,
      `${i.gst_rate || 5}%`,
      Number(i.taxable_value || 0).toFixed(2),
      Number(i.cgst || 0).toFixed(2),
      Number(i.sgst || 0).toFixed(2),
      Number(i.total_amount || 0).toFixed(2),
      `"Paid"`,
      `"${i.status || 'Recorded for CA'}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const today = new Date().toISOString().slice(0, 10);
    window.exportCSV(csvContent, `UHH_GST_Register_CA_${today}.csv`);
  }

  // 14. CA SUMMARY MODAL
  function openCARegisterModal() {
    const allInvs = getLocalInvoices();
    const gstOnly = allInvs.filter(x => x.is_gst_invoice === true);

    const totalTurnover = gstOnly.reduce((s, x) => s + Number(x.total_amount || 0), 0);
    const totalTaxable = gstOnly.reduce((s, x) => s + Number(x.taxable_value || 0), 0);
    const totalCGST = gstOnly.reduce((s, x) => s + Number(x.cgst || 0), 0);
    const totalSGST = gstOnly.reduce((s, x) => s + Number(x.sgst || 0), 0);
    const totalTax = totalCGST + totalSGST;

    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.style.zIndex = '99999';
    modal.onclick = e => { if (e.target === modal) modal.remove(); };

    modal.innerHTML = `
      <div class="modal-box" style="max-width:850px;width:95%;max-height:90vh;display:flex;flex-direction:column;padding:24px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1px solid var(--border);padding-bottom:14px;margin-bottom:16px;">
          <div>
            <div style="font-size:11px;font-weight:800;color:#B45309;text-transform:uppercase;letter-spacing:1px;">
              CA &amp; Accounts Compliance
            </div>
            <h2 style="margin:2px 0 0;font-size:20px;font-weight:900;color:var(--dark);">
              📊 GST Sales Register &amp; CA Return Summary
            </h2>
            <div style="font-size:12px;color:var(--muted);margin-top:2px;">
              ${CO.name} · GSTIN: <strong>${CO.gstin}</strong>
            </div>
          </div>
          <button class="modal-close" onclick="this.closest('.modal-overlay').remove()" style="font-size:20px;background:none;border:none;cursor:pointer;">✕</button>
        </div>

        <!-- Summary Metric Cards -->
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:16px;">
          <div style="background:#F8FAFC;border:1px solid var(--border);border-radius:10px;padding:12px;">
            <div style="font-size:11px;color:var(--muted);font-weight:700;">TOTAL GST BILLS</div>
            <div style="font-size:22px;font-weight:900;color:var(--dark);margin-top:2px;">${gstOnly.length}</div>
            <div style="font-size:10px;color:var(--muted);">${allInvs.length - gstOnly.length} non-GST receipts</div>
          </div>
          <div style="background:#F8FAFC;border:1px solid var(--border);border-radius:10px;padding:12px;">
            <div style="font-size:11px;color:var(--muted);font-weight:700;">TOTAL TURNOVER</div>
            <div style="font-size:20px;font-weight:900;color:#059669;margin-top:2px;">₹${totalTurnover.toLocaleString('en-IN')}</div>
            <div style="font-size:10px;color:var(--muted);">Gross value billed</div>
          </div>
          <div style="background:#F8FAFC;border:1px solid var(--border);border-radius:10px;padding:12px;">
            <div style="font-size:11px;color:var(--muted);font-weight:700;">TAXABLE VALUE</div>
            <div style="font-size:20px;font-weight:900;color:#3A071E;margin-top:2px;">₹${totalTaxable.toLocaleString('en-IN')}</div>
            <div style="font-size:10px;color:var(--muted);">GSTR-1 Table 7/8 Base</div>
          </div>
          <div style="background:linear-gradient(135deg,#B45309,#D97706);color:#fff;border-radius:10px;padding:12px;">
            <div style="font-size:11px;opacity:0.85;font-weight:700;">TOTAL GST LIABILITY</div>
            <div style="font-size:20px;font-weight:900;margin-top:2px;">₹${totalTax.toLocaleString('en-IN')}</div>
            <div style="font-size:10px;opacity:0.9;">CGST ₹${totalCGST.toLocaleString('en-IN')} + SGST ₹${totalSGST.toLocaleString('en-IN')}</div>
          </div>
        </div>

        <!-- Action bar -->
        <div style="display:flex;gap:10px;margin-bottom:14px;align-items:center;">
          <button class="btn-sm" style="background:#059669;color:#fff;padding:8px 14px;font-weight:700;display:inline-flex;align-items:center;gap:6px;" onclick="window.GST_ENGINE.exportCAGSTReportCSV()">
            📥 Download GSTR-1 CSV for CA
          </button>
          <button class="btn-sm outline" style="padding:8px 14px;font-weight:700;" onclick="window.GST_ENGINE.copyCASummaryText()">
            📋 Copy CA WhatsApp Summary
          </button>
          <span style="margin-left:auto;font-size:11.5px;color:var(--muted);">
            Showing all finalized invoices
          </span>
        </div>

        <!-- Table Wrap -->
        <div style="flex:1;overflow-y:auto;border:1px solid var(--border);border-radius:8px;">
          <table style="width:100%;border-collapse:collapse;font-size:12px;text-align:left;">
            <thead>
              <tr style="background:#F1F5F9;color:var(--dark);position:sticky;top:0;">
                <th style="padding:10px 12px;font-weight:800;">Invoice No</th>
                <th style="padding:10px 12px;font-weight:800;">Date</th>
                <th style="padding:10px 12px;font-weight:800;">Guest Name</th>
                <th style="padding:10px 12px;font-weight:800;">Type</th>
                <th style="padding:10px 12px;font-weight:800;text-align:right;">Taxable</th>
                <th style="padding:10px 12px;font-weight:800;text-align:right;">GST</th>
                <th style="padding:10px 12px;font-weight:800;text-align:right;">Total</th>
                <th style="padding:10px 12px;font-weight:800;text-align:center;">Action</th>
              </tr>
            </thead>
            <tbody>
              ${allInvs.length ? allInvs.map(i => {
                const isG = i.is_gst_invoice;
                return `
                  <tr style="border-bottom:1px solid var(--border);background:${isG ? '#fff' : '#F8FAFC'};">
                    <td style="padding:9px 12px;font-weight:800;">${escapeHtml(i.invoice_no)}</td>
                    <td style="padding:9px 12px;color:var(--muted);">${i.invoice_date || '-'}</td>
                    <td style="padding:9px 12px;">
                      <div style="font-weight:700;">${escapeHtml(i.guest_name || 'Guest')}</div>
                      ${i.guest_gstin ? `<span style="font-size:10px;color:#059669;font-weight:700;">GSTIN: ${escapeHtml(i.guest_gstin)}</span>` : ''}
                    </td>
                    <td style="padding:9px 12px;">
                      ${isG ? '<span class="badge" style="background:#DCFCE7;color:#15803D;font-size:10px;font-weight:800;">✅ GST Bill</span>' : '<span class="badge" style="background:#E2E8F0;color:#475569;font-size:10px;">📄 Receipt</span>'}
                    </td>
                    <td style="padding:9px 12px;text-align:right;font-weight:700;">₹${Number(i.taxable_value || 0).toLocaleString('en-IN')}</td>
                    <td style="padding:9px 12px;text-align:right;color:#B45309;font-weight:700;">₹${(Number(i.cgst || 0) + Number(i.sgst || 0)).toLocaleString('en-IN')}</td>
                    <td style="padding:9px 12px;text-align:right;font-weight:800;color:var(--dark);">₹${Number(i.total_amount || 0).toLocaleString('en-IN')}</td>
                    <td style="padding:9px 12px;text-align:center;">
                      <div style="display:flex;gap:4px;justify-content:center;align-items:center;">
                        <button class="btn-sm outline" style="padding:4px 8px;font-size:11px;" onclick="window.GST_ENGINE.printStoredInvoice('${i.booking_id}')">🖨️ PDF</button>
                        <button class="btn-sm outline" style="padding:4px 8px;font-size:11px;color:#DC2626;border-color:#FCA5A5;" onclick="window.GST_ENGINE.deleteInvoice('${i.booking_id}', '${escapeHtml(i.invoice_no)}')">🗑️ Delete</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('') : `
                <tr>
                  <td colspan="8" style="text-align:center;padding:30px;color:var(--muted);">
                    No GST Invoices recorded yet. Open any direct booking to generate its first invoice!
                  </td>
                </tr>
              `}
            </tbody>
          </table>
        </div>

        <div style="margin-top:14px;display:flex;justify-content:flex-end;">
          <button class="btn-sm outline" onclick="this.closest('.modal-overlay').remove()">Close</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
  }

  // DELETE INVOICE (CA REGISTRY + SUPABASE + LOCALSTORAGE)
  async function deleteInvoice(bookingId, invoiceNo) {
    const invLabel = invoiceNo || bookingId;
    if (!confirm(`⚠️ Kya aap Invoice "${invLabel}" ko delete karna chahte hain?\n\nYeh invoice CA Register aur database se permanently remove ho jayega.`)) {
      return;
    }

    // 1. Remove from LocalStorage
    const list = getLocalInvoices().filter(x => x.booking_id !== bookingId && x.invoice_no !== invoiceNo);
    localStorage.setItem(LS_INVOICES_KEY, JSON.stringify(list));

    // 2. Remove from Supabase
    if (typeof sb !== 'undefined' && sb) {
      try {
        await sb.from('gst_invoices').delete().eq('booking_id', bookingId);
      } catch (e) {
        console.warn('DB delete error:', e);
      }
    }

    alert(`✅ Invoice "${invLabel}" delete kar diya gaya.`);

    // 3. Refresh CA Modal if open
    const openModals = document.querySelectorAll('.modal-overlay');
    openModals.forEach(m => {
      if (m.innerText.includes('GST Sales Register')) {
        m.remove();
        openCARegisterModal();
      }
    });

    // 4. Refresh booking drawer if open
    if (window._sbkState && window._sbkState.drawerBookingId === bookingId && typeof window.openBookingDrawer === 'function') {
      window.openBookingDrawer(bookingId);
    }
  }

  function copyCASummaryText() {
    const list = getLocalInvoices().filter(x => x.is_gst_invoice === true);
    const totalTurnover = list.reduce((s, x) => s + Number(x.total_amount || 0), 0);
    const totalTaxable = list.reduce((s, x) => s + Number(x.taxable_value || 0), 0);
    const totalCGST = list.reduce((s, x) => s + Number(x.cgst || 0), 0);
    const totalSGST = list.reduce((s, x) => s + Number(x.sgst || 0), 0);

    const text = `📊 *THE UNIQUE HAVEN HOMES PVT LTD — GST SUMMARY FOR CA*
GSTIN: ${CO.gstin}
SAC Code: ${CO.sac} (Short-stay accommodation)

Summary of Finalized Tax Invoices:
• Total Invoices: ${list.length}
• Total Turnover (Gross): ₹${totalTurnover.toLocaleString('en-IN')}
• Taxable Value (Base): ₹${totalTaxable.toLocaleString('en-IN')}
• CGST: ₹${totalCGST.toLocaleString('en-IN')}
• SGST: ₹${totalSGST.toLocaleString('en-IN')}
• Total GST Output Tax: ₹${(totalCGST + totalSGST).toLocaleString('en-IN')}

Generated automatically via TUHH Management Portal.`;

    navigator.clipboard.writeText(text).then(() => {
      alert('✅ CA Summary copied to clipboard! You can paste and send directly to your CA.');
    });
  }

  function printStoredInvoice(bookingId) {
    const list = getLocalInvoices();
    const inv = list.find(x => x.booking_id === bookingId);
    if (!inv) {
      alert('Invoice details not found.');
      return;
    }
    printInvoiceDocument(inv);
  }

  // 15. MAIN INTERACTIVE MODAL: OPEN GST / WITHOUT GST INVOICE MODAL
  async function openGSTInvoiceModal(bookingId, preferredMode, overrides) {
    if (!bookingId) {
      alert('Please provide a valid Booking ID.');
      return;
    }

    // 1. Find booking from memory or fetch
    let booking = null;
    if (window._sbkState && window._sbkState.cachedBookings) {
      booking = window._sbkState.cachedBookings.find(x => x.booking_id === bookingId);
    }
    if (!booking && typeof sb !== 'undefined' && sb) {
      try {
        const { data, error } = await sb.from('guest_register')
          .select('*, rooms(nickname, unit_no, property_name)')
          .eq('booking_id', bookingId)
          .maybeSingle();
        if (error) throw error;
        booking = data;
      } catch (e) {
        console.warn('Booking fetch with rooms join error, retrying without join:', e);
        try {
          const { data } = await sb.from('guest_register').select('*').eq('booking_id', bookingId).maybeSingle();
          booking = data;
        } catch (err2) {
          console.error('Direct booking fetch failed:', err2);
        }
      }
    }

    // Attach rooms metadata if missing
    if (booking && !booking.rooms && booking.room_id && typeof sb !== 'undefined' && sb) {
      try {
        const { data: rm } = await sb.from('rooms').select('room_id, nickname, unit_no, property_name').eq('room_id', booking.room_id).maybeSingle();
        if (rm) booking.rooms = rm;
      } catch (e) {}
    }

    if (!booking) {
      alert('Booking record not found for ID: ' + bookingId);
      return;
    }

    // 2. Check if already invoiced
    const existing = await getInvoice(bookingId);

    // 3. Compute defaults
    const today = new Date().toISOString().slice(0, 10);
    const n = Math.max(1, (booking.check_in && booking.check_out)
      ? Math.max(1, Math.round((new Date(booking.check_out) - new Date(booking.check_in)) / 86400000))
      : 1);

    const totalAmt = (overrides && overrides.overrideTotal != null)
      ? Number(overrides.overrideTotal)
      : (existing ? existing.total_amount : (booking.total_amount || 0));

    // Determine initial mode: preferredMode can be 'without_gst' / 'gst'
    let defaultIsGST = true;
    if (preferredMode === 'without_gst' || preferredMode === 'non_gst' || preferredMode === false) {
      defaultIsGST = false;
    } else if (preferredMode === 'gst' || preferredMode === true) {
      defaultIsGST = true;
    } else if (existing && typeof existing.is_gst_invoice === 'boolean') {
      defaultIsGST = existing.is_gst_invoice;
    }

    const defaultInvNo = existing ? existing.invoice_no : getNextInvoiceNo(today, defaultIsGST);
    const defaultInvDate = existing ? existing.invoice_date : today;
    const defaultRate = existing 
      ? (defaultIsGST ? (existing.gst_rate ?? 5) : 0) 
      : (defaultIsGST ? (totalAmt / n <= 7500 ? 5 : 18) : 0);

    // Form state holder
    const state = {
      booking_id: bookingId,
      booking: booking,
      existing: existing,
      is_gst_invoice: defaultIsGST,
      invoice_no: defaultInvNo,
      invoice_date: defaultInvDate,
      guest_name: existing?.guest_name || booking.guest_name || '',
      guest_phone: existing?.guest_phone || booking.phone || '',
      guest_gstin: existing?.guest_gstin || '',
      guest_company: existing?.guest_company || '',
      guest_address: existing?.guest_address || '',
      room_id: booking.room_id || '',
      room_name: booking.rooms?.nickname || booking.rooms?.property_name || booking.room_id || 'Homestay Property',
      check_in: booking.check_in || '',
      check_out: booking.check_out || '',
      nights: n,
      total_amount: totalAmt,
      discount_amount: (overrides && overrides.discount != null) ? Number(overrides.discount) : Number(existing?.discount_amount || 0),
      tax_mode: (overrides && overrides.taxMode) || existing?.tax_mode || localStorage.getItem('uhh_default_tax_mode') || 'inclusive',
      gst_rate: defaultRate,
      booking_mode: booking.booking_mode || (booking.airbnb_confirmation_code ? 'Online-Airbnb' : 'Direct'),
      payment_mode: 'Direct Payment (Cash / UPI / Bank)',
      activeTab: 'edit' // 'edit' or 'preview'
    };

    // Modal DOM
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.id = 'uhhGSTInvoiceModal';
    modal.style.zIndex = '99998';
    modal.onclick = e => { if (e.target === modal) modal.remove(); };

    function renderModalContent() {
      const calc = calculateGST(state.total_amount, state.nights, state.is_gst_invoice ? state.gst_rate : 0, {
        discount: state.discount_amount,
        taxMode: state.tax_mode
      });
      state.taxable_value = state.is_gst_invoice ? calc.base : calc.total;
      state.cgst = state.is_gst_invoice ? calc.cgst : 0;
      state.sgst = state.is_gst_invoice ? calc.sgst : 0;
      state.grand_total = calc.total;

      const isAirbnb = state.booking_mode === 'Online-Airbnb' || !!booking.airbnb_confirmation_code;

      modal.innerHTML = `
        <div class="modal-box" style="max-width:820px;width:95%;max-height:92vh;display:flex;flex-direction:column;padding:22px;border-radius:14px;background:#fff;box-shadow:0 20px 40px rgba(0,0,0,0.2);position:relative;">
          
          <!-- Sticky Prominent Floating Close Button -->
          <button type="button" class="modal-close-prominent" onclick="this.closest('.modal-overlay').remove()" title="Close (ESC)" style="position:absolute;top:14px;right:14px;background:#EF4444;color:#fff;border:none;border-radius:50%;width:34px;height:34px;font-size:16px;font-weight:900;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(239,68,68,0.35);z-index:10000;">✕</button>

          <!-- Top Header -->
          <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1px solid var(--border);padding-bottom:12px;margin-bottom:14px;padding-right:40px;">
            <div>
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="font-size:18px;">${state.is_gst_invoice ? '🧾' : '📄'}</span>
                <h2 style="margin:0;font-size:19px;font-weight:900;color:var(--dark);">
                  ${state.is_gst_invoice ? 'GST Tax Invoice &amp; Tax Bill Manager' : 'Without GST Invoice (Non-GST Clean Bill)'}
                </h2>
                ${state.existing ? '<span class="badge" style="background:#DCFCE7;color:#15803D;font-size:11px;font-weight:800;">✔ Already Saved</span>' : '<span class="badge" style="background:#FEF3C7;color:#B45309;font-size:11px;font-weight:700;">Draft</span>'}
              </div>
              <div style="font-size:12px;color:var(--muted);margin-top:2px;">
                Ref: <strong>${escapeHtml(booking.booking_id)}</strong> · Guest: <strong>${escapeHtml(state.guest_name)}</strong> · Room: <strong>${escapeHtml(state.room_name)}</strong>
              </div>
            </div>
            <div style="display:flex;gap:6px;align-items:center;">
              <button class="btn-sm outline" style="padding:6px 10px;font-size:11.5px;font-weight:700;" onclick="window.GST_ENGINE.openCARegisterModal()">
                📊 View All CA Records
              </button>
            </div>
          </div>

          <!-- Tab Navigation & Fast Mode Switch -->
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;border-bottom:1px solid var(--border);padding-bottom:10px;margin-bottom:14px;flex-wrap:wrap;">
            <div style="display:flex;gap:8px;">
              <button class="btn-sm ${state.activeTab === 'edit' ? 'primary' : 'outline'}" style="padding:7px 16px;font-weight:700;border-radius:8px;background:${state.activeTab === 'edit' ? 'var(--dark)' : '#fff'};color:${state.activeTab === 'edit' ? '#fff' : 'var(--dark)'};" onclick="window._gstSetTab('edit')">
                📝 Configure Details
              </button>
              <button class="btn-sm ${state.activeTab === 'preview' ? 'primary' : 'outline'}" style="padding:7px 16px;font-weight:700;border-radius:8px;background:${state.activeTab === 'preview' ? 'var(--dark)' : '#fff'};color:${state.activeTab === 'preview' ? '#fff' : 'var(--dark)'};" onclick="window._gstSetTab('preview')">
                👁️ A4 Print Preview (${state.is_gst_invoice ? 'With GST' : 'Without GST'})
              </button>
            </div>

            <!-- Fast Quick Mode Toggle Pill -->
            <div style="display:flex;gap:6px;align-items:center;background:#F1F5F9;padding:3px;border-radius:8px;">
              <button type="button" onclick="window._gstSetIsGST(false)" style="border:none;padding:5px 12px;border-radius:6px;font-size:11.5px;font-weight:800;cursor:pointer;background:${!state.is_gst_invoice ? '#0F172A' : 'transparent'};color:${!state.is_gst_invoice ? '#fff' : '#64748B'};transition:all 0.15s;">
                📄 Without GST
              </button>
              <button type="button" onclick="window._gstSetIsGST(true)" style="border:none;padding:5px 12px;border-radius:6px;font-size:11.5px;font-weight:800;cursor:pointer;background:${state.is_gst_invoice ? '#B45309' : 'transparent'};color:${state.is_gst_invoice ? '#fff' : '#64748B'};transition:all 0.15s;">
                🧾 With GST (Tax)
              </button>
            </div>
          </div>

          <!-- Body Container -->
          <div style="flex:1;overflow-y:auto;padding-right:4px;">
            ${state.activeTab === 'edit' ? `

              ${isAirbnb ? `
                <div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:10px;padding:10px 14px;margin-bottom:14px;display:flex;gap:10px;align-items:center;">
                  <span style="font-size:22px;">ℹ️</span>
                  <div style="font-size:12px;color:#92400E;line-height:1.5;">
                    <strong>Airbnb Booking Detected:</strong> Under GST Section 9(5), Airbnb collects and remits GST directly on accommodation bookings. For CA filings, only <strong>Direct Bookings</strong> typically need host GST output billing. For direct/leisure guests, choose <strong>Without GST Invoice</strong>.
                  </div>
                </div>
              ` : ''}

              <!-- ⭐️ CORE FEATURE: INVOICE TYPE SELECTION (WITH GST vs WITHOUT GST) -->
              <div style="background:#FFFBF7;border:2px solid ${state.is_gst_invoice ? '#B5892D' : '#3A071E'};border-radius:12px;padding:16px;margin-bottom:16px;transition:all 0.15s;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                  <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.8px;color:${state.is_gst_invoice ? '#8C6218' : '#3A071E'};">
                    📌 Invoice Classification Option
                  </div>
                  <span class="badge" style="background:#FEF3C7;color:${state.is_gst_invoice ? '#8C6218' : '#3A071E'};font-size:11px;font-weight:800;">
                    Selected: ${state.is_gst_invoice ? '🧾 With GST (Tax Invoice)' : '📄 Without GST (Clean Bill)'}
                  </span>
                </div>

                <div style="font-size:14px;font-weight:800;color:var(--dark);margin-bottom:10px;">
                  Aapko kaunsa invoice create karna hai?
                </div>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                  
                  <!-- Option A: Without GST Invoice -->
                  <label style="border:2px solid ${!state.is_gst_invoice ? '#3A071E' : 'var(--border)'};background:${!state.is_gst_invoice ? '#FFFBEB' : '#fff'};border-radius:10px;padding:12px;cursor:pointer;display:flex;align-items:flex-start;gap:10px;transition:all 0.15s;box-shadow:${!state.is_gst_invoice ? '0 4px 12px rgba(58,7,30,0.12)' : 'none'};">
                    <input type="radio" name="is_gst_choice" value="no" ${!state.is_gst_invoice ? 'checked' : ''} onchange="window._gstSetIsGST(false)" style="margin-top:3px;cursor:pointer;"/>
                    <div>
                      <div style="font-weight:800;font-size:13.5px;color:${!state.is_gst_invoice ? '#3A071E' : 'var(--dark)'};">
                        📄 Without GST Invoice (Clean Bill)
                      </div>
                      <div style="font-size:11px;color:var(--muted);margin-top:3px;line-height:1.4;">
                        <strong>0% Tax</strong> · Clean accommodation bill · No CGST/SGST lines · For direct, leisure, walk-in guests · Excluded from CA GSTR-1 output tax liability.
                      </div>
                    </div>
                  </label>

                  <!-- Option B: Official GST Tax Invoice -->
                  <label style="border:2px solid ${state.is_gst_invoice ? '#B45309' : 'var(--border)'};background:${state.is_gst_invoice ? '#FFFBEB' : '#fff'};border-radius:10px;padding:12px;cursor:pointer;display:flex;align-items:flex-start;gap:10px;transition:all 0.15s;box-shadow:${state.is_gst_invoice ? '0 4px 12px rgba(180,83,9,0.15)' : 'none'};">
                    <input type="radio" name="is_gst_choice" value="yes" ${state.is_gst_invoice ? 'checked' : ''} onchange="window._gstSetIsGST(true)" style="margin-top:3px;cursor:pointer;"/>
                    <div>
                      <div style="font-weight:800;font-size:13.5px;color:${state.is_gst_invoice ? '#B45309' : 'var(--dark)'};">
                        🧾 Official GST Tax Invoice (With GST)
                      </div>
                      <div style="font-size:11px;color:var(--muted);margin-top:3px;line-height:1.4;">
                        <strong>5% / 18% GST</strong> · Full CGST/SGST breakdown · Recorded for CA GSTR-1 &amp; GSTR-3B filings · For corporate guests claiming Input Tax Credit (ITC).
                      </div>
                    </div>
                  </label>

                </div>
              </div>

              <!-- Invoice Metadata Grid -->
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;margin-bottom:14px;">
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;color:var(--muted);margin-bottom:4px;">Invoice Number</label>
                  <input type="text" id="gstInpInvNo" value="${escapeHtml(state.invoice_no)}" class="input-sm" style="width:100%;padding:8px 10px;border:1.5px solid var(--border);border-radius:8px;font-weight:800;font-size:13px;" onchange="state.invoice_no=this.value"/>
                </div>
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;color:var(--muted);margin-bottom:4px;">Invoice Date</label>
                  <input type="date" id="gstInpInvDate" value="${state.invoice_date}" class="input-sm" style="width:100%;padding:8px 10px;border:1.5px solid var(--border);border-radius:8px;font-weight:700;font-size:12.5px;" onchange="state.invoice_date=this.value"/>
                </div>
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;color:var(--muted);margin-bottom:4px;">Place of Supply</label>
                  <input type="text" value="Uttar Pradesh (09)" readonly class="input-sm" style="width:100%;padding:8px 10px;border:1.5px solid var(--border);border-radius:8px;background:#F8FAFC;color:var(--muted);font-weight:700;font-size:12.5px;"/>
                </div>
              </div>

              <!-- Guest / Customer Details -->
              <div style="border:1px solid var(--border);border-radius:10px;padding:14px;margin-bottom:14px;">
                <div style="font-size:12px;font-weight:800;color:var(--dark);margin-bottom:8px;display:flex;align-items:center;gap:6px;">
                  <span>👤 Guest / Customer Billed To</span>
                  <span style="font-size:10px;color:var(--muted);font-weight:normal;">${state.is_gst_invoice ? '(Corporate guests can provide GSTIN for Input Tax Credit)' : '(Direct Guest Details)'}</span>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:8px;">
                  <div>
                    <label style="display:block;font-size:10.5px;color:var(--muted);margin-bottom:2px;">Guest Full Name</label>
                    <input type="text" id="gstInpName" value="${escapeHtml(state.guest_name)}" style="width:100%;padding:7px 10px;border:1.5px solid var(--border);border-radius:6px;font-size:12px;font-weight:700;" onchange="state.guest_name=this.value"/>
                  </div>
                  <div>
                    <label style="display:block;font-size:10.5px;color:var(--muted);margin-bottom:2px;">Guest Phone</label>
                    <input type="text" id="gstInpPhone" value="${escapeHtml(state.guest_phone)}" style="width:100%;padding:7px 10px;border:1.5px solid var(--border);border-radius:6px;font-size:12px;font-weight:700;" onchange="state.guest_phone=this.value"/>
                  </div>
                </div>
                ${state.is_gst_invoice ? `
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                    <div>
                      <label style="display:block;font-size:10.5px;color:var(--muted);margin-bottom:2px;">Guest GSTIN (Optional B2B)</label>
                      <input type="text" id="gstInpGSTIN" value="${escapeHtml(state.guest_gstin)}" placeholder="e.g. 09AAMCT8448C1ZX" style="width:100%;padding:7px 10px;border:1.5px solid var(--border);border-radius:6px;font-size:12px;text-transform:uppercase;" onchange="state.guest_gstin=this.value.trim().toUpperCase()"/>
                    </div>
                    <div>
                      <label style="display:block;font-size:10.5px;color:var(--muted);margin-bottom:2px;">Company / Entity Name (Optional)</label>
                      <input type="text" id="gstInpCompany" value="${escapeHtml(state.guest_company)}" placeholder="e.g. Acme Tech Pvt Ltd" style="width:100%;padding:7px 10px;border:1.5px solid var(--border);border-radius:6px;font-size:12px;" onchange="state.guest_company=this.value"/>
                    </div>
                  </div>
                ` : `
                  <div style="font-size:11.5px;color:#059669;background:#F0FDF4;padding:8px 12px;border-radius:6px;font-weight:600;">
                    ✓ Without GST Invoice: No GSTIN required. Clean guest accommodation bill will be generated.
                  </div>
                `}
              </div>

              <!-- Financial & Stay Computation Card -->
              <div style="border:1px solid var(--border);border-radius:10px;padding:14px;margin-bottom:14px;">
                <div style="font-size:12px;font-weight:800;color:var(--dark);margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;">
                  <span>💰 Stay Value Computation ${state.is_gst_invoice ? '(SAC: 996311)' : '(Non-GST Direct Bill)'}</span>
                  <span style="font-size:11px;color:${state.is_gst_invoice ? '#8C6218' : '#3A071E'};font-weight:700;">Rate per night: ₹${calc.perNight.toLocaleString('en-IN')}</span>
                </div>

                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:12px;">
                  <div>
                    <label style="display:block;font-size:10.5px;color:var(--muted);margin-bottom:2px;">${state.tax_mode === 'exclusive' && state.is_gst_invoice ? 'Base Room Amount (₹)' : 'Total Stay Amount (₹)'}</label>
                    <input type="number" id="gstInpTotal" value="${state.total_amount}" style="width:100%;padding:7px 10px;border:1.5px solid var(--border);border-radius:6px;font-size:13px;font-weight:800;color:#059669;" oninput="state.total_amount=parseFloat(this.value)||0;window._gstRecompute();"/>
                  </div>
                  <div>
                    <label style="display:block;font-size:10.5px;color:var(--muted);margin-bottom:2px;">Discount (₹)</label>
                    <input type="number" id="gstInpDiscount" value="${state.discount_amount || 0}" style="width:100%;padding:7px 10px;border:1.5px solid var(--border);border-radius:6px;font-size:13px;font-weight:700;color:#DC2626;" oninput="state.discount_amount=parseFloat(this.value)||0;window._gstRecompute();"/>
                  </div>
                  <div>
                    <label style="display:block;font-size:10.5px;color:var(--muted);margin-bottom:2px;">Total Nights</label>
                    <input type="number" id="gstInpNights" value="${state.nights}" style="width:100%;padding:7px 10px;border:1.5px solid var(--border);border-radius:6px;font-size:13px;font-weight:700;" oninput="state.nights=parseInt(this.value,10)||1;window._gstRecompute();"/>
                  </div>
                  <div>
                    <label style="display:block;font-size:10.5px;color:var(--muted);margin-bottom:2px;">GST Rate</label>
                    ${state.is_gst_invoice ? `
                      <select id="gstInpRate" style="width:100%;padding:7px 10px;border:1.5px solid var(--border);border-radius:6px;font-size:12px;font-weight:700;" onchange="state.gst_rate=parseFloat(this.value);window._gstRecompute();">
                        <option value="5" ${state.gst_rate === 5 ? 'selected' : ''}>5% (Per night ≤ ₹7,500)</option>
                        <option value="18" ${state.gst_rate === 18 ? 'selected' : ''}>18% (Per night &gt; ₹7,500)</option>
                        <option value="12" ${state.gst_rate === 12 ? 'selected' : ''}>12% (Custom slab)</option>
                        <option value="0" ${state.gst_rate === 0 ? 'selected' : ''}>0% (Exempt)</option>
                      </select>
                    ` : `
                      <input type="text" value="0% (Non-GST Supply)" readonly style="width:100%;padding:7px 10px;border:1.5px solid var(--border);border-radius:6px;font-size:12px;font-weight:700;background:#F1F5F9;color:#059669;"/>
                    `}
                  </div>
                </div>
                ${state.is_gst_invoice ? `
                  <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px;padding:7px 10px;background:#FFF7ED;border:1px solid #FED7AA;border-radius:8px;font-size:11.5px;">
                    <span style="font-weight:700;color:#9A3412;">OHSM Tax Mode:</span>
                    <div style="display:inline-flex;gap:4px;background:#fff;padding:2px;border-radius:999px;border:1px solid #FED7AA;">
                      <button type="button" onclick="window._gstSetTaxMode('inclusive')" style="border:none;border-radius:999px;padding:4px 12px;font-size:11px;font-weight:800;cursor:pointer;background:${state.tax_mode !== 'exclusive' ? '#18202B' : 'transparent'};color:${state.tax_mode !== 'exclusive' ? '#fff' : '#64748B'};">Inclusive (All-In)</button>
                      <button type="button" onclick="window._gstSetTaxMode('exclusive')" style="border:none;border-radius:999px;padding:4px 12px;font-size:11px;font-weight:800;cursor:pointer;background:${state.tax_mode === 'exclusive' ? '#B45309' : 'transparent'};color:${state.tax_mode === 'exclusive' ? '#fff' : '#64748B'};">Exclusive (+ GST Extra)</button>
                    </div>
                  </div>
                ` : ''}

                <!-- Breakdown summary preview -->
                ${state.is_gst_invoice ? `
                  <div style="background:#F8FAFC;border:1px solid var(--border);border-radius:8px;padding:12px;display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:8px;text-align:center;">
                    <div>
                      <div style="font-size:10px;color:var(--muted);font-weight:700;">TAXABLE VALUE</div>
                      <div style="font-size:15px;font-weight:800;color:var(--dark);margin-top:2px;">₹${calc.base.toLocaleString('en-IN')}</div>
                    </div>
                    <div>
                      <div style="font-size:10px;color:var(--muted);font-weight:700;">CGST (${calc.halfRate}%)</div>
                      <div style="font-size:15px;font-weight:800;color:#B45309;margin-top:2px;">₹${calc.cgst.toLocaleString('en-IN')}</div>
                    </div>
                    <div>
                      <div style="font-size:10px;color:var(--muted);font-weight:700;">SGST (${calc.halfRate}%)</div>
                      <div style="font-size:15px;font-weight:800;color:#B45309;margin-top:2px;">₹${calc.sgst.toLocaleString('en-IN')}</div>
                    </div>
                    <div style="background:#0F172A;color:#fff;border-radius:6px;padding:6px;">
                      <div style="font-size:10px;color:rgba(255,255,255,0.7);font-weight:700;">GRAND TOTAL</div>
                      <div style="font-size:15px;font-weight:900;color:#F59E0B;margin-top:2px;">₹${calc.total.toLocaleString('en-IN')}</div>
                    </div>
                  </div>
                ` : `
                  <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:8px;padding:12px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center;">
                    <div>
                      <div style="font-size:10px;color:#166534;font-weight:700;">TOTAL STAY AMOUNT</div>
                      <div style="font-size:15px;font-weight:800;color:var(--dark);margin-top:2px;">₹${calc.total.toLocaleString('en-IN')}</div>
                    </div>
                    <div>
                      <div style="font-size:10px;color:#166534;font-weight:700;">GST / TAXES CHARGED</div>
                      <div style="font-size:15px;font-weight:800;color:#059669;margin-top:2px;">₹ 0.00 (0% - None)</div>
                    </div>
                    <div style="background:#0F172A;color:#fff;border-radius:6px;padding:6px;">
                      <div style="font-size:10px;color:rgba(255,255,255,0.7);font-weight:700;">NET SETTLED</div>
                      <div style="font-size:15px;font-weight:900;color:#10B981;margin-top:2px;">₹${calc.total.toLocaleString('en-IN')}</div>
                    </div>
                  </div>
                `}
              </div>

              <!-- Digital Signature & Company Seal Bar -->
              <div style="margin-top:14px;padding:12px 14px;background:#F8FAFC;border:1px dashed var(--border);border-radius:10px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
                <div style="display:flex;align-items:center;gap:12px;">
                  <img src="${getSignatureStampSrc()}" style="height:36px;max-width:110px;object-fit:contain;background:#fff;border:1px solid #E2E8F0;border-radius:6px;padding:2px;" alt="Stamp & Signature"/>
                  <div>
                    <div style="font-size:12px;font-weight:800;color:var(--dark);">🖋️ Digital Seal &amp; Authorised Signature</div>
                    <div style="font-size:11px;color:var(--muted);">Currently attached on invoice. You can upload real scanned image anytime.</div>
                  </div>
                </div>
                <div style="display:flex;gap:6px;align-items:center;">
                  <label class="btn-sm" style="background:#0F172A;color:#fff;padding:6px 12px;font-size:11.5px;font-weight:700;cursor:pointer;border-radius:6px;display:inline-flex;align-items:center;gap:6px;">
                    📷 Upload Real Stamp / Sign
                    <input type="file" accept="image/*" style="display:none;" onchange="window.GST_ENGINE.handleSignatureUpload(this)"/>
                  </label>
                  ${localStorage.getItem('uhh_custom_signature_stamp') ? `
                    <button class="btn-sm outline" style="padding:6px 10px;font-size:11.5px;color:#DC2626;" onclick="window.GST_ENGINE.resetSignatureStamp()">Reset</button>
                  ` : ''}
                </div>
              </div>

            ` : `
              <!-- A4 PREVIEW TAB -->
              <div id="uhhInvoicePrintArea" class="uhh-invoice-document invoice-doc" style="padding:10px 0;background:#fff;overflow-x:auto;-webkit-overflow-scrolling:touch;width:100%;">
                <div style="min-width:640px;background:#fff;margin:0 auto;">
                  ${buildPrintableInvoiceHTML({
                    ...state,
                    total_amount: calc.total,
                    taxable_value: state.is_gst_invoice ? calc.base : calc.total,
                    cgst: state.is_gst_invoice ? calc.cgst : 0,
                    sgst: state.is_gst_invoice ? calc.sgst : 0
                  })}
                </div>
              </div>
            `}
          </div>

          <!-- Bottom Action Buttons -->
          <div style="display:flex;gap:10px;align-items:center;border-top:1px solid var(--border);padding-top:14px;margin-top:12px;flex-wrap:wrap;">
            <button class="btn-sm" style="background:${state.is_gst_invoice ? '#8C6218' : '#3A071E'};color:#FDE68A;padding:10px 18px;font-weight:800;display:inline-flex;align-items:center;gap:6px;" onclick="window._gstSaveAndPrint()">
              🖨️ Print / Save PDF (${state.is_gst_invoice ? 'With GST' : 'Without GST'})
            </button>
            <button type="button" class="btn-sm" style="background:#0F766E;color:#fff;padding:10px 16px;font-weight:800;display:inline-flex;align-items:center;gap:6px;" onclick="window._gstDownloadImage()">
              📸 Save Bill Image (PNG)
            </button>
            <button class="btn-sm" style="background:#059669;color:#fff;padding:10px 18px;font-weight:800;display:inline-flex;align-items:center;gap:6px;" onclick="window._gstSaveOnly()">
              💾 Save ${state.is_gst_invoice ? 'GST Invoice' : 'Without GST Bill'}
            </button>
            <button class="btn-sm" style="background:#25D366;color:#fff;padding:10px 14px;font-weight:700;display:inline-flex;align-items:center;gap:6px;" onclick="window._gstWhatsApp(this)">
              💬 Send on WhatsApp
            </button>
            ${state.existing ? `
              <button class="btn-sm outline" style="padding:10px 14px;color:#DC2626;border-color:#FCA5A5;font-weight:700;display:inline-flex;align-items:center;gap:4px;" onclick="window._gstDeleteCurrent()">
                🗑️ Delete Invoice
              </button>
            ` : ''}
            <button class="btn-sm outline" style="margin-left:auto;padding:10px 14px;" onclick="this.closest('.modal-overlay').remove()">
              Close
            </button>
          </div>

        </div>
      `;
    }

    // Interactive Callbacks
    window._gstSetTab = function(tab) {
      state.activeTab = tab;
      renderModalContent();
    };

    window._gstSetIsGST = function(isG) {
      state.is_gst_invoice = isG;
      if (!isG) {
        state.gst_rate = 0;
        if (!state.existing || !state.existing.invoice_no) {
          state.invoice_no = getNextInvoiceNo(state.invoice_date, false);
        }
      } else {
        if (state.gst_rate === 0) {
          state.gst_rate = (state.total_amount / state.nights <= 7500) ? 5 : 18;
        }
        if (!state.existing || !state.existing.invoice_no) {
          state.invoice_no = getNextInvoiceNo(state.invoice_date, true);
        }
      }
      renderModalContent();
    };

    window._gstSetTaxMode = function(mode) {
      state.tax_mode = mode === 'exclusive' ? 'exclusive' : 'inclusive';
      try { localStorage.setItem('uhh_default_tax_mode', state.tax_mode); } catch (e) {}
      renderModalContent();
    };

    window._gstRecompute = function() {
      // Re-read inputs safely
      const totInp = document.getElementById('gstInpTotal');
      const discInp = document.getElementById('gstInpDiscount');
      const nInp = document.getElementById('gstInpNights');
      const rInp = document.getElementById('gstInpRate');
      if (totInp) state.total_amount = parseFloat(totInp.value) || 0;
      if (discInp) state.discount_amount = parseFloat(discInp.value) || 0;
      if (nInp) state.nights = parseInt(nInp.value, 10) || 1;
      if (rInp && state.is_gst_invoice) state.gst_rate = parseFloat(rInp.value) || 5;
      renderModalContent();
    };

    window._gstSaveOnly = async function() {
      // Sync input fields
      const noInp = document.getElementById('gstInpInvNo');
      const dtInp = document.getElementById('gstInpInvDate');
      const nameInp = document.getElementById('gstInpName');
      const phInp = document.getElementById('gstInpPhone');
      const gstinInp = document.getElementById('gstInpGSTIN');
      const compInp = document.getElementById('gstInpCompany');

      if (noInp) state.invoice_no = noInp.value.trim();
      if (dtInp) state.invoice_date = dtInp.value;
      if (nameInp) state.guest_name = nameInp.value.trim();
      if (phInp) state.guest_phone = phInp.value.trim();
      if (gstinInp && state.is_gst_invoice) state.guest_gstin = gstinInp.value.trim();
      if (compInp && state.is_gst_invoice) state.guest_company = compInp.value.trim();

      const calc = calculateGST(state.total_amount, state.nights, state.is_gst_invoice ? state.gst_rate : 0, {
        discount: state.discount_amount,
        taxMode: state.tax_mode
      });
      state.total_amount = calc.total;
      state.taxable_value = state.is_gst_invoice ? calc.base : calc.total;
      state.cgst = state.is_gst_invoice ? calc.cgst : 0;
      state.sgst = state.is_gst_invoice ? calc.sgst : 0;

      const res = await persistInvoice(state);
      commitNextInvoiceSeq(state.invoice_date, state.is_gst_invoice);

      alert(`✅ Invoice ${state.invoice_no} saved successfully!\n${state.is_gst_invoice ? 'Recorded for CA GST Return.' : 'Saved as Without GST Invoice (Non-GST Clean Bill).'}`);
      state.existing = state;
      renderModalContent();
    };

    window._gstSaveAndPrint = async function() {
      await window._gstSaveOnly();
      modal.remove(); // Safely dismiss modal so mobile print overlay has 100% focus and zero backdrop interference
      printInvoiceDocument(state);
    };

    window._gstDownloadImage = async function() {
      await window._gstSaveOnly();
      const cleanInvNo = String(state.invoice_no || state.booking_id || 'Bill').replace(/[\/\\:*?"<>|]/g, '-');
      const isGST = state.is_gst_invoice === true;
      const title = `TUHH_${isGST ? 'GST_Tax_Invoice' : 'Without_GST_Bill'}_${cleanInvNo}`;

      const tempWrapper = document.createElement('div');
      tempWrapper.style.cssText = 'position:fixed;left:-9999px;top:0;width:794px;background:#ffffff;padding:16px;box-sizing:border-box;z-index:-9999;';
      tempWrapper.innerHTML = buildPrintableInvoiceHTML({
        ...state,
        taxable_value: state.is_gst_invoice ? state.taxable_value : state.total_amount,
        cgst: state.is_gst_invoice ? state.cgst : 0,
        sgst: state.is_gst_invoice ? state.sgst : 0
      });
      document.body.appendChild(tempWrapper);

      try {
        if (typeof html2canvas === 'undefined') {
          alert('Image renderer loading... Please retry in a moment.');
          tempWrapper.remove();
          return;
        }
        const canvas = await html2canvas(tempWrapper, {
          scale: 2.5,
          useCORS: true,
          allowTaint: true,
          backgroundColor: '#ffffff'
        });
        tempWrapper.remove();

        canvas.toBlob((blob) => {
          if (!blob) return;
          const file = new File([blob], `${title}.png`, { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            navigator.share({
              files: [file],
              title: title
            }).catch(() => {});
            return;
          }
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${title}.png`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          if (window.fsn?.success) fsn.success('Saved', 'Bill image saved successfully!');
        }, 'image/png');
      } catch(err) {
        if (tempWrapper.parentNode) tempWrapper.remove();
        console.error('Bill capture error:', err);
        alert('Could not generate bill image: ' + err.message);
      }
    };

    window._gstWhatsApp = function(triggerBtn) {
      // 1. Sync all active form inputs from the modal DOM into state immediately
      const noInp = document.getElementById('gstInpInvNo');
      const dtInp = document.getElementById('gstInpInvDate');
      const nameInp = document.getElementById('gstInpName');
      const phInp = document.getElementById('gstInpPhone');
      const gstinInp = document.getElementById('gstInpGSTIN');
      const compInp = document.getElementById('gstInpCompany');
      const totInp = document.getElementById('gstInpTotal');
      const nInp = document.getElementById('gstInpNights');
      const rInp = document.getElementById('gstInpRate');
      const posInp = document.getElementById('gstInpPOS');

      if (noInp && noInp.value.trim()) state.invoice_no = noInp.value.trim();
      if (dtInp && dtInp.value) state.invoice_date = dtInp.value;
      if (nameInp && nameInp.value.trim()) state.guest_name = nameInp.value.trim();
      if (phInp && phInp.value.trim()) state.guest_phone = phInp.value.trim();
      if (gstinInp && state.is_gst_invoice) state.guest_gstin = gstinInp.value.trim();
      if (compInp && state.is_gst_invoice) state.guest_company = compInp.value.trim();
      if (totInp && parseFloat(totInp.value)) state.total_amount = parseFloat(totInp.value);
      if (nInp && parseInt(nInp.value, 10)) state.nights = parseInt(nInp.value, 10);
      if (rInp && state.is_gst_invoice && parseFloat(rInp.value) !== undefined) state.gst_rate = parseFloat(rInp.value);
      if (posInp && posInp.value.trim()) state.place_of_supply = posInp.value.trim();

      const calc = calculateGST(state.total_amount, state.nights, state.is_gst_invoice ? state.gst_rate : 0);
      state.taxable_value = state.is_gst_invoice ? calc.base : state.total_amount;
      state.cgst = state.is_gst_invoice ? calc.cgst : 0;
      state.sgst = state.is_gst_invoice ? calc.sgst : 0;

      // Auto-save the invoice record silently in background (non-blocking)
      persistInvoice(state).then(() => {
        commitNextInvoiceSeq(state.invoice_date, state.is_gst_invoice);
        state.existing = state;
      }).catch(e => console.warn('Auto-save notice:', e));

      const isGST = state.is_gst_invoice;
      const cleanPhone = (state.guest_phone || '').replace(/\D/g, '');
      const fullPhone = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;

      const shortMsg = `🧾 *THE UNIQUE HAVEN HOMES PVT. LTD.*
${isGST ? '*OFFICIAL GST TAX INVOICE*' : '*ACCOMMODATION INVOICE (WITHOUT GST)*'}
Namaste *${state.guest_name || 'Guest'}* ji,

📄 *Invoice No:* ${state.invoice_no}
📅 *Date:* ${state.invoice_date}
🏠 *Property:* ${state.room_name || state.room_id || 'Luxury Stay'}
📅 *Stay Dates:* ${state.check_in || '-'} to ${state.check_out || '-'} (${state.nights || 1} Night${(state.nights || 1) > 1 ? 's' : ''})
💰 *Total Amount:* ₹${Number(state.total_amount || 0).toLocaleString('en-IN')}
${isGST ? `📊 *Taxable Base:* ₹${Number(calc.base).toLocaleString('en-IN')} | *GST (${state.gst_rate}%):* ₹${Number(calc.cgst + calc.sgst).toLocaleString('en-IN')}
🏢 *GSTIN:* ${CO.gstin} | *SAC:* ${CO.sac}
` : `📋 *Billing Mode:* Direct Accommodation (Without GST / 0% Tax)
`}✅ *Payment Status:* FULLY PAID

*The Unique Haven Homes Property Management*`;

      const waUrl = fullPhone 
        ? `https://wa.me/${fullPhone}?text=${encodeURIComponent(shortMsg)}`
        : `https://wa.me/?text=${encodeURIComponent(shortMsg)}`;

      // Open WhatsApp synchronously on user click to prevent about:blank or popup block
      window.open(waUrl, '_blank');
      if (window.fsn?.success) {
        fsn.success('WhatsApp Opened', 'Bill ready to send on WhatsApp!');
      }
    };

    window._gstDeleteCurrent = async function() {
      if (!confirm(`⚠️ Kya aap is booking (${state.booking_id}) ka invoice delete karna chahte hain?`)) {
        return;
      }
      await deleteInvoice(state.booking_id, state.invoice_no);
      modal.remove();
    };

    // Close on Escape key press
    const escListener = (e) => {
      if (e.key === 'Escape' || e.keyCode === 27) {
        modal.remove();
        window.removeEventListener('keydown', escListener);
      }
    };
    window.addEventListener('keydown', escListener);

    renderModalContent();
    document.body.appendChild(modal);
  }

  // Global functions exposed
  return {
    CO: CO,
    openGSTInvoiceModal: openGSTInvoiceModal,
    openWithoutGSTInvoiceModal: function(bookingId) {
      return openGSTInvoiceModal(bookingId, 'without_gst');
    },
    openCARegisterModal: openCARegisterModal,
    exportCAGSTReportCSV: exportCAGSTReportCSV,
    copyCASummaryText: copyCASummaryText,
    printStoredInvoice: printStoredInvoice,
    deleteInvoice: deleteInvoice,
    getInvoice: getInvoice,
    getLocalInvoices: getLocalInvoices,
    calculateGST: calculateGST,
    getSignatureStampSrc: getSignatureStampSrc,
    handleSignatureUpload: handleSignatureUpload,
    resetSignatureStamp: resetSignatureStamp
  };
})();

// Window level bridges
window.openGSTInvoiceModal = window.GST_ENGINE.openGSTInvoiceModal;
window.openWithoutGSTInvoiceModal = function(bookingId) {
  return window.GST_ENGINE.openWithoutGSTInvoiceModal(bookingId);
};
window.openCARegisterModal = window.GST_ENGINE.openCARegisterModal;
window.exportCAGSTReportCSV = window.GST_ENGINE.exportCAGSTReportCSV;
window.deleteGSTInvoice = window.GST_ENGINE.deleteInvoice;
