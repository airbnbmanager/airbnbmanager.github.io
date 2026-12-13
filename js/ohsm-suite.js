/**
 * =====================================================================
 * THE UNIQUE HAVEN HOMES (TUHH) — OHSM HOSPITALITY SUITE
 * Inspired by OHSM Operations Flow:
 * 1. 1-Minute Rate Quotation PDF & WhatsApp Quote + Enquiry Tracker
 * 2. Consolidated Guest Folio (Stay + Extras/Food + Discount + GST + UPI QR)
 * =====================================================================
 */

(function() {
  'use strict';

  const QUOTE_STORE_KEY = 'uhh_ohsm_quotations_v1';
  const EXTRAS_STORE_PREFIX = 'uhh_folio_extras_';
  const UPI_ID = '9450055554@okbizaxis';
  const UPI_NAME = 'THE UNIQUE HAVEN HOMES PRIVATE LIMITED';

  const EXTRA_PRESETS = [
    { id: 'ext_mattress', label: 'Extra Mattress', icon: '🛏️', price: 800 },
    { id: 'ext_breakfast', label: 'Breakfast Hamper (4 Pax)', icon: '☕', price: 1200 },
    { id: 'ext_bonfire', label: 'Evening Bonfire & Music', icon: '🔥', price: 2000 },
    { id: 'ext_decor', label: 'Celebration / Birthday Decor', icon: '🎈', price: 2500 },
    { id: 'ext_cab', label: 'Airport / Station Cab', icon: '🚗', price: 1200 },
    { id: 'ext_linen', label: 'Extra Towel / Linen Set', icon: '🧺', price: 500 }
  ];

  function esc(v) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(v);
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function todayStr() {
    if (typeof window.getHotelToday === 'function') return window.getHotelToday();
    return new Date().toISOString().slice(0, 10);
  }

  function addDays(dateStr, days) {
    const d = new Date((dateStr || todayStr()) + 'T00:00:00');
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function diffNights(ci, co) {
    if (!ci || !co) return 1;
    const ms = new Date(co + 'T00:00:00') - new Date(ci + 'T00:00:00');
    return Math.max(1, Math.round(ms / 86400000));
  }

  function fmtDateShort(iso) {
    if (!iso) return '-';
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function loadQuotes() {
    try { return JSON.parse(localStorage.getItem(QUOTE_STORE_KEY) || '[]'); } catch (e) { return []; }
  }

  function saveQuotes(list) {
    try { localStorage.setItem(QUOTE_STORE_KEY, JSON.stringify(list)); } catch (e) {}
  }

  function loadExtras(bookingId) {
    try { return JSON.parse(localStorage.getItem(EXTRAS_STORE_PREFIX + bookingId) || '[]'); } catch (e) { return []; }
  }

  function saveExtras(bookingId, list) {
    try { localStorage.setItem(EXTRAS_STORE_PREFIX + bookingId, JSON.stringify(list)); } catch (e) {}
  }

  function buildUpiQrUrl(amount, note) {
    const amt = Math.max(1, Math.round(Number(amount || 0)));
    const upiUri = `upi://pay?pa=${encodeURIComponent(UPI_ID)}&pn=${encodeURIComponent(UPI_NAME)}&am=${amt}&cu=INR&tn=${encodeURIComponent(note || 'TUHH Stay Settlement')}`;
    return `https://api.qrserver.com/v1/create-qr-code/?size=190x190&data=${encodeURIComponent(upiUri)}`;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. OHSM 1-MINUTE QUOTATION & ENQUIRY MODAL
  // ═══════════════════════════════════════════════════════════════════════════
  window.openOHSMQuotationModal = async function(prefill) {
    if ((!window._globalRoomsList || !window._globalRoomsList.length) && typeof window.loadGlobalRoomsCache === 'function') {
      await window.loadGlobalRoomsCache();
    }
    const rooms = (window._globalRoomsList || []).filter(r => !r.is_hidden);
    const defaultCi = (prefill && prefill.check_in) || todayStr();
    const defaultCo = (prefill && prefill.check_out) || addDays(defaultCi, 1);
    const defaultRoom = rooms.find(r => r.room_id === (prefill && prefill.room_id)) || rooms[0] || { room_id: 'VIL-101', nickname: 'Gomti Grand Villa', rent_per_night: 9200 };

    const state = {
      id: (prefill && prefill.id) || ('QT_' + Date.now()),
      tab: (prefill && prefill.tab) || 'create',
      guest_name: (prefill && prefill.guest_name) || '',
      phone: (prefill && prefill.phone) || '',
      room_id: defaultRoom.room_id || '',
      check_in: defaultCi,
      check_out: defaultCo,
      guests: (prefill && prefill.guests) || 4,
      meal_plan: (prefill && prefill.meal_plan) || 'EP - Stay Only',
      rate_per_night: Number((prefill && prefill.rate_per_night) || defaultRoom.rent_per_night || 5500),
      discount: Number((prefill && prefill.discount) || 0),
      gst_mode: (prefill && prefill.gst_mode) || 'direct', // 'direct' | 'exclusive' | 'inclusive'
      gst_rate: Number((prefill && prefill.gst_rate) || 5),
      advance_pct: Number((prefill && prefill.advance_pct) || 30),
      notes: (prefill && prefill.notes) || 'Check-in: 2:00 PM | Check-out: 11:00 AM. Valid Govt. ID mandatory at check-in.'
    };

    const existingModal = document.getElementById('ohsmQuotationModal');
    if (existingModal) existingModal.remove();

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.id = 'ohsmQuotationModal';
    overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };

    function computeQuote() {
      const n = diffNights(state.check_in, state.check_out);
      const roomSub = Math.max(0, Math.round(state.rate_per_night * n));
      const afterDisc = Math.max(0, roomSub - (state.discount || 0));
      let taxable = afterDisc;
      let gstAmt = 0;
      let grand = afterDisc;
      const rate = state.gst_mode === 'direct' ? 0 : (Number(state.gst_rate) || (state.rate_per_night <= 7500 ? 5 : 18));

      if (state.gst_mode === 'exclusive' && rate > 0) {
        gstAmt = Math.round(afterDisc * rate / 100);
        grand = afterDisc + gstAmt;
      } else if (state.gst_mode === 'inclusive' && rate > 0) {
        taxable = Math.round(afterDisc / (1 + rate / 100));
        gstAmt = afterDisc - taxable;
        grand = afterDisc;
      }
      const advanceAmt = Math.round(grand * (state.advance_pct / 100));
      const roomObj = rooms.find(r => r.room_id === state.room_id) || defaultRoom;
      return { nights: n, roomSub, afterDisc, taxable, gstAmt, grand, rate, advanceAmt, roomName: roomObj.nickname || roomObj.property_name || state.room_id };
    }

    function buildWhatsAppText(q) {
      const taxLine = state.gst_mode === 'direct'
        ? `All-Inclusive Direct Tariff (Zero Platform Fee)`
        : `Taxable: ₹${q.taxable.toLocaleString('en-IN')} + GST (${q.rate}%): ₹${q.gstAmt.toLocaleString('en-IN')}`;
      return [
        `🏡 *RATE QUOTATION — THE UNIQUE HAVEN HOMES*`,
        state.guest_name ? `Dear *${state.guest_name}*,` : `Namaste,`,
        `Here are your direct booking details (Save ~15% vs OTAs):`,
        ``,
        `🏠 *Property:* ${q.roomName}`,
        `📅 *Check-in:* ${fmtDateShort(state.check_in)} (2:00 PM)`,
        `📅 *Check-out:* ${fmtDateShort(state.check_out)} (11:00 AM)`,
        `🌙 *Duration:* ${q.nights} Night(s) · ${state.guests} Guests · ${state.meal_plan}`,
        ``,
        `💰 *Tariff:* ₹${Number(state.rate_per_night).toLocaleString('en-IN')}/night × ${q.nights} = ₹${q.roomSub.toLocaleString('en-IN')}`,
        state.discount > 0 ? `🎁 *Direct Discount:* -₹${Number(state.discount).toLocaleString('en-IN')}` : null,
        `🧾 *Billing:* ${taxLine}`,
        `✅ *Total Payable:* *₹${q.grand.toLocaleString('en-IN')}*`,
        `💳 *Confirm with ${state.advance_pct}% Advance:* ₹${q.advanceAmt.toLocaleString('en-IN')} (Balance at check-in)`,
        ``,
        `📌 *Note:* ${state.notes}`,
        `Direct Booking Line: +91 94500 55554 / +91 82996 00709`
      ].filter(Boolean).join('\n');
    }

    function render() {
      const q = computeQuote();
      const quotes = loadQuotes();

      overlay.innerHTML = `
        <div class="modal-box" style="max-width:780px;width:96%;padding:0;overflow:hidden;border-radius:22px;">
          <!-- OHSM Burgundy Top Header -->
          <div style="background:linear-gradient(135deg,#5E1138 0%,#7C1D4B 100%);color:#fff;padding:18px 22px 14px;position:relative;">
            <button type="button" onclick="this.closest('.modal-overlay').remove()" style="position:absolute;top:14px;right:14px;width:32px;height:32px;border-radius:50%;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.14);color:#fff;font-weight:900;cursor:pointer;">✕</button>
            <div style="font-size:10.5px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:rgba(255,255,255,0.75);">OHSM · 1-MINUTE RATE QUOTATION</div>
            <h2 style="margin:4px 0 12px;color:#fff;font-size:19px;font-weight:800;">Guest Rate Quote &amp; Enquiry Manager</h2>
            <div style="display:inline-flex;background:rgba(0,0,0,0.24);padding:3px;border-radius:999px;gap:4px;">
              <button type="button" onclick="window._qtSetTab('create')" style="border:none;border-radius:999px;padding:6px 16px;font-size:12px;font-weight:800;cursor:pointer;background:${state.tab==='create'?'#fff':'transparent'};color:${state.tab==='create'?'#5E1138':'rgba(255,255,255,0.85)'};">📝 Create Quote PDF</button>
              <button type="button" onclick="window._qtSetTab('list')" style="border:none;border-radius:999px;padding:6px 16px;font-size:12px;font-weight:800;cursor:pointer;background:${state.tab==='list'?'#fff':'transparent'};color:${state.tab==='list'?'#5E1138':'rgba(255,255,255,0.85)'};">📋 Saved Enquiries (${quotes.length})</button>
            </div>
          </div>

          <div style="padding:18px 22px;max-height:74vh;overflow-y:auto;">
            ${state.tab === 'create' ? `
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin-bottom:12px;">
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;color:#64748B;margin-bottom:4px;">Guest Name</label>
                  <input type="text" id="qtGuestName" value="${esc(state.guest_name)}" placeholder="e.g. Rahul Verma" oninput="window._qtUpdate('guest_name', this.value)" style="width:100%;padding:9px 11px;border:1.5px solid #E2E8F0;border-radius:10px;font-size:13px;font-weight:700;"/>
                </div>
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;color:#64748B;margin-bottom:4px;">WhatsApp Mobile</label>
                  <input type="tel" id="qtGuestPhone" value="${esc(state.phone)}" placeholder="e.g. 9876543210" oninput="window._qtUpdate('phone', this.value)" style="width:100%;padding:9px 11px;border:1.5px solid #E2E8F0;border-radius:10px;font-size:13px;font-weight:700;"/>
                </div>
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;color:#64748B;margin-bottom:4px;">Property / Villa</label>
                  <select onchange="window._qtChangeRoom(this.value)" style="width:100%;padding:9px 11px;border:1.5px solid #E2E8F0;border-radius:10px;font-size:12.5px;font-weight:700;">
                    ${rooms.map(r => `<option value="${esc(r.room_id)}" ${r.room_id===state.room_id?'selected':''}>${esc(r.nickname || r.room_id)} (₹${Number(r.rent_per_night||0).toLocaleString('en-IN')})</option>`).join('')}
                  </select>
                </div>
              </div>

              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:12px;">
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;color:#64748B;margin-bottom:4px;">Check-in</label>
                  <input type="date" value="${state.check_in}" onchange="window._qtChangeDates(this.value, null)" style="width:100%;padding:8px 10px;border:1.5px solid #E2E8F0;border-radius:10px;font-size:12.5px;font-weight:700;"/>
                </div>
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;color:#64748B;margin-bottom:4px;">Check-out (${q.nights}N)</label>
                  <input type="date" value="${state.check_out}" onchange="window._qtChangeDates(null, this.value)" style="width:100%;padding:8px 10px;border:1.5px solid #E2E8F0;border-radius:10px;font-size:12.5px;font-weight:700;"/>
                </div>
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;color:#64748B;margin-bottom:4px;">Guests</label>
                  <input type="number" min="1" value="${state.guests}" oninput="window._qtUpdateNum('guests', this.value)" style="width:100%;padding:8px 10px;border:1.5px solid #E2E8F0;border-radius:10px;font-size:13px;font-weight:700;"/>
                </div>
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;color:#64748B;margin-bottom:4px;">Meal Plan</label>
                  <select onchange="window._qtUpdate('meal_plan', this.value)" style="width:100%;padding:8px 10px;border:1.5px solid #E2E8F0;border-radius:10px;font-size:12px;font-weight:700;">
                    <option ${state.meal_plan==='EP - Stay Only'?'selected':''}>EP - Stay Only</option>
                    <option ${state.meal_plan==='CP - Breakfast Included'?'selected':''}>CP - Breakfast Included</option>
                    <option ${state.meal_plan==='MAP - Breakfast + Dinner'?'selected':''}>MAP - Breakfast + Dinner</option>
                  </select>
                </div>
              </div>

              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;margin-bottom:14px;">
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;color:#64748B;margin-bottom:4px;">Rate / Night (₹)</label>
                  <input type="number" value="${state.rate_per_night}" oninput="window._qtUpdateNum('rate_per_night', this.value)" style="width:100%;padding:8px 10px;border:1.5px solid #E2E8F0;border-radius:10px;font-size:13.5px;font-weight:800;color:#059669;"/>
                </div>
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;color:#64748B;margin-bottom:4px;">Discount (₹)</label>
                  <input type="number" value="${state.discount}" oninput="window._qtUpdateNum('discount', this.value)" style="width:100%;padding:8px 10px;border:1.5px solid #E2E8F0;border-radius:10px;font-size:13px;font-weight:700;color:#DC2626;"/>
                </div>
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;color:#64748B;margin-bottom:4px;">GST Option</label>
                  <select onchange="window._qtChangeGstMode(this.value)" style="width:100%;padding:8px 10px;border:1.5px solid #E2E8F0;border-radius:10px;font-size:12px;font-weight:700;">
                    <option value="direct" ${state.gst_mode==='direct'?'selected':''}>Direct All-In (No GST)</option>
                    <option value="exclusive" ${state.gst_mode==='exclusive'?'selected':''}>+ GST Extra (${state.rate_per_night<=7500?'5%':'18%'})</option>
                    <option value="inclusive" ${state.gst_mode==='inclusive'?'selected':''}>GST Inclusive (${state.rate_per_night<=7500?'5%':'18%'})</option>
                  </select>
                </div>
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;color:#64748B;margin-bottom:4px;">Advance Lock (%)</label>
                  <input type="number" min="0" max="100" value="${state.advance_pct}" oninput="window._qtUpdateNum('advance_pct', this.value)" style="width:100%;padding:8px 10px;border:1.5px solid #E2E8F0;border-radius:10px;font-size:13px;font-weight:700;"/>
                </div>
              </div>

              <!-- Live Quotation Summary Card -->
              <div style="background:#FAF8F9;border:1.5px solid rgba(94,17,56,0.16);border-radius:16px;padding:14px 16px;margin-bottom:14px;">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
                  <div>
                    <div style="font-size:11px;font-weight:800;color:#5E1138;text-transform:uppercase;letter-spacing:0.06em;">LIVE QUOTATION SUMMARY</div>
                    <div style="font-size:14px;font-weight:800;color:#0F172A;">${esc(q.roomName)} &middot; ${q.nights}N &middot; ${esc(state.meal_plan)}</div>
                  </div>
                  <div style="text-align:right;">
                    <div style="font-size:10.5px;color:#64748B;font-weight:700;">GRAND QUOTE TOTAL</div>
                    <div style="font-size:22px;font-weight:900;color:#16A34A;" class="ac-tabular">₹${q.grand.toLocaleString('en-IN')}</div>
                  </div>
                </div>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;font-size:12px;">
                  <div style="background:#fff;padding:8px 10px;border-radius:10px;border:1px solid #E2E8F0;">Base: <strong>₹${q.afterDisc.toLocaleString('en-IN')}</strong></div>
                  <div style="background:#fff;padding:8px 10px;border-radius:10px;border:1px solid #E2E8F0;">GST (${q.rate}%): <strong>₹${q.gstAmt.toLocaleString('en-IN')}</strong></div>
                  <div style="background:#fff;padding:8px 10px;border-radius:10px;border:1px solid #E2E8F0;">Token (${state.advance_pct}%): <strong style="color:#5E1138;">₹${q.advanceAmt.toLocaleString('en-IN')}</strong></div>
                </div>
              </div>

              <div style="display:flex;flex-wrap:wrap;gap:8px;">
                <button type="button" onclick="window._qtSendWhatsApp()" style="flex:1;min-width:170px;background:#16A34A;color:#fff;border:none;border-radius:12px;padding:11px 16px;font-size:13px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:7px;">
                  <i class="ti ti-brand-whatsapp" style="font-size:16px;"></i> Send Quote on WhatsApp
                </button>
                <button type="button" onclick="window._qtPrintPDF()" style="background:#18202B;color:#fff;border:none;border-radius:12px;padding:11px 16px;font-size:13px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">
                  <i class="ti ti-printer"></i> Quote PDF / Print
                </button>
                <button type="button" onclick="window._qtSaveEnquiry()" style="background:#5E1138;color:#fff;border:none;border-radius:12px;padding:11px 16px;font-size:13px;font-weight:800;cursor:pointer;">
                  💾 Save Enquiry
                </button>
                <button type="button" onclick="window._qtConvertToBooking()" style="background:#0284C7;color:#fff;border:none;border-radius:12px;padding:11px 16px;font-size:13px;font-weight:800;cursor:pointer;">
                  ✅ Confirm Booking
                </button>
              </div>
            ` : `
              ${quotes.length === 0 ? `
                <div style="text-align:center;padding:34px 16px;color:#64748B;">
                  <div style="font-size:32px;margin-bottom:6px;">📝</div>
                  <div style="font-weight:800;color:#0F172A;">No saved enquiries yet</div>
                  <div style="font-size:12.5px;margin-top:4px;">Create a 1-minute quotation and save it to follow up or convert to booking anytime.</div>
                </div>
              ` : `
                <div style="display:flex;flex-direction:column;gap:10px;">
                  ${quotes.map((item, idx) => `
                    <div style="background:#fff;border:1px solid #E2E8F0;border-radius:14px;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
                      <div>
                        <div style="font-size:14px;font-weight:800;color:#0F172A;">${esc(item.guest_name || 'Walk-in Enquiry')} &bull; <span style="color:#5E1138;">₹${Number(item.grand || 0).toLocaleString('en-IN')}</span></div>
                        <div style="font-size:12px;color:#64748B;margin-top:2px;">${esc(item.roomName)} &middot; ${fmtDateShort(item.check_in)} &rarr; ${fmtDateShort(item.check_out)} (${item.nights}N) &middot; ${esc(item.phone || 'No Phone')}</div>
                      </div>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        <button type="button" onclick="window._qtLoadItem(${idx})" style="padding:6px 11px;border-radius:8px;border:1px solid #CBD5E1;background:#F8FAFC;font-size:11.5px;font-weight:700;cursor:pointer;">Edit / WA</button>
                        <button type="button" onclick="window._qtConfirmItem(${idx})" style="padding:6px 11px;border-radius:8px;border:none;background:#16A34A;color:#fff;font-size:11.5px;font-weight:700;cursor:pointer;">Confirm</button>
                        <button type="button" onclick="window._qtDeleteItem(${idx})" style="padding:6px 10px;border-radius:8px;border:none;background:#FEE2E2;color:#DC2626;font-size:11.5px;font-weight:700;cursor:pointer;">Delete</button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              `}
            `}
          </div>
        </div>
      `;
    }

    window._qtSetTab = t => { state.tab = t; render(); };
    window._qtUpdate = (k, v) => { state[k] = v; };
    window._qtUpdateNum = (k, v) => { state[k] = parseFloat(v) || 0; render(); };
    window._qtChangeRoom = rid => {
      state.room_id = rid;
      const r = rooms.find(x => x.room_id === rid);
      if (r && r.rent_per_night) state.rate_per_night = Number(r.rent_per_night);
      render();
    };
    window._qtChangeDates = (ci, co) => {
      if (ci) state.check_in = ci;
      if (co) state.check_out = co;
      if (state.check_out <= state.check_in) state.check_out = addDays(state.check_in, 1);
      render();
    };
    window._qtChangeGstMode = m => {
      state.gst_mode = m;
      state.gst_rate = state.rate_per_night <= 7500 ? 5 : 18;
      render();
    };
    window._qtSaveEnquiry = () => {
      const q = computeQuote();
      const quotes = loadQuotes().filter(x => x.id !== state.id);
      quotes.unshift({ ...state, ...q, savedAt: new Date().toISOString() });
      saveQuotes(quotes.slice(0, 50));
      if (window.showToast) window.showToast('Quotation saved to Enquiries!', 'success');
      else alert('Quotation saved to Enquiries!');
      render();
    };
    window._qtSendWhatsApp = () => {
      const q = computeQuote();
      const text = buildWhatsAppText(q);
      const quotes = loadQuotes().filter(x => x.id !== state.id);
      quotes.unshift({ ...state, ...q, savedAt: new Date().toISOString() });
      saveQuotes(quotes.slice(0, 50));
      const cleanPhone = String(state.phone || '').replace(/\D/g, '').slice(-10);
      const waTarget = cleanPhone.length === 10 ? `91${cleanPhone}` : '';
      window.open(`https://wa.me/${waTarget}?text=${encodeURIComponent(text)}`, '_blank');
    };
    window._qtPrintPDF = () => {
      const q = computeQuote();
      const w = window.open('', '_blank', 'width=860,height=920');
      if (!w) return alert('Popup blocked — please allow popups to print quotation PDF.');
      w.document.write(`
        <!doctype html><html><head><title>Quotation - ${esc(q.roomName)}</title>
        <style>
          body{font-family:Inter,Arial,sans-serif;padding:28px;color:#0F172A;max-width:760px;margin:0 auto;}
          .hdr{background:#5E1138;color:#fff;padding:20px 24px;border-radius:14px;display:flex;justify-content:space-between;align-items:center;}
          .box{border:1px solid #E2E8F0;border-radius:12px;padding:16px;margin-top:16px;}
          table{width:100%;border-collapse:collapse;margin-top:10px;}
          th,td{padding:10px;border-bottom:1px solid #E2E8F0;text-align:left;font-size:13px;}
          .tot{font-size:18px;font-weight:900;color:#16A34A;}
          @media print{.no-print{display:none;}}
        </style></head><body>
        <div class="no-print" style="text-align:right;margin-bottom:10px;"><button onclick="window.print()" style="background:#5E1138;color:#fff;border:none;padding:9px 18px;border-radius:8px;font-weight:700;cursor:pointer;">🖨️ Save PDF / Print</button></div>
        <div class="hdr">
          <div><div style="font-size:11px;letter-spacing:1.4px;opacity:0.8;">OFFICIAL STAY QUOTATION</div><h1 style="margin:4px 0 0;font-size:20px;">THE UNIQUE HAVEN HOMES PVT. LTD.</h1><div style="font-size:12px;opacity:0.85;">CIN: U55101UP2026PTC244637 &bull; GSTIN: 09AAMCT8448C1ZX</div></div>
          <div style="text-align:right;font-size:12px;"><div>Quote Date: ${fmtDateShort(todayStr())}</div><div>+91 94500 55554</div></div>
        </div>
        <div class="box">
          <strong>Prepared For:</strong> ${esc(state.guest_name || 'Valued Guest')} ${state.phone ? `(${esc(state.phone)})` : ''}<br/>
          <strong>Selected Stay:</strong> ${esc(q.roomName)}<br/>
          <strong>Dates:</strong> ${fmtDateShort(state.check_in)} to ${fmtDateShort(state.check_out)} (${q.nights} Nights · ${state.guests} Guests · ${esc(state.meal_plan)})
        </div>
        <div class="box">
          <table>
            <thead><tr><th>Description</th><th>Qty</th><th>Amount</th></tr></thead>
            <tbody>
              <tr><td>Accommodation Tariff (₹${Number(state.rate_per_night).toLocaleString('en-IN')}/night)</td><td>${q.nights} N</td><td>₹${q.roomSub.toLocaleString('en-IN')}</td></tr>
              ${state.discount > 0 ? `<tr><td>Direct Booking Privilege Discount</td><td>-</td><td>-₹${Number(state.discount).toLocaleString('en-IN')}</td></tr>` : ''}
              <tr><td>GST (${q.rate}%) ${state.gst_mode==='direct'?'(Direct Non-GST Quote)':state.gst_mode==='inclusive'?'(Included)':'(Added)'}</td><td>SAC 996311</td><td>₹${q.gstAmt.toLocaleString('en-IN')}</td></tr>
              <tr><td><strong>Grand Total Payable</strong></td><td></td><td class="tot">₹${q.grand.toLocaleString('en-IN')}</td></tr>
            </tbody>
          </table>
          <div style="margin-top:12px;font-size:12.5px;"><strong>Advance to Confirm (${state.advance_pct}%):</strong> ₹${q.advanceAmt.toLocaleString('en-IN')} &nbsp;|&nbsp; <strong>UPI:</strong> ${UPI_ID}</div>
        </div>
        <div class="box" style="font-size:12px;color:#475569;"><strong>House Rules &amp; Notes:</strong><br/>${esc(state.notes)}</div>
        </body></html>
      `);
      w.document.close();
    };
    window._qtConvertToBooking = () => {
      const q = computeQuote();
      overlay.remove();
      if (typeof window.renderAddBooking === 'function') {
        window.renderAddBooking({
          room_id: state.room_id,
          guest_name: state.guest_name,
          phone: state.phone,
          check_in: state.check_in,
          check_out: state.check_out,
          guests: state.guests,
          total_amount: q.grand
        });
      }
    };
    window._qtLoadItem = idx => {
      const item = loadQuotes()[idx];
      if (!item) return;
      Object.assign(state, item, { tab: 'create' });
      render();
    };
    window._qtConfirmItem = idx => {
      const item = loadQuotes()[idx];
      if (!item) return;
      overlay.remove();
      if (typeof window.renderAddBooking === 'function') {
        window.renderAddBooking({
          room_id: item.room_id,
          guest_name: item.guest_name,
          phone: item.phone,
          check_in: item.check_in,
          check_out: item.check_out,
          guests: item.guests,
          total_amount: item.grand
        });
      }
    };
    window._qtDeleteItem = idx => {
      const quotes = loadQuotes();
      quotes.splice(idx, 1);
      saveQuotes(quotes);
      render();
    };

    document.body.appendChild(overlay);
    render();
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. OHSM CONSOLIDATED FOLIO & CHECK-OUT SETTLEMENT MODAL
  // ═══════════════════════════════════════════════════════════════════════════
  window.openOHSMFolioModal = function(bookingId) {
    const b = (window._allBookings || []).find(x => String(x.booking_id) === String(bookingId));
    if (!b) return alert('Booking record not found in memory.');

    const nights = diffNights(b.check_in, b.check_out);
    const roomPaid = Number((window._dashboardPaidMap && window._dashboardPaidMap[b.booking_id]) || b.paid_amount || 0);
    const state = {
      folioTab: 'extras', // 'extras' | 'settlement'
      extras: loadExtras(b.booking_id),
      discount: Number(b.discount_amount || 0),
      paid: roomPaid,
      gstMode: 'no_gst', // 'no_gst' | 'inclusive' | 'exclusive'
      gstRate: (Number(b.total_amount || 0) / nights) <= 7500 ? 5 : 18,
      guestGstin: ''
    };

    const existingModal = document.getElementById('ohsmFolioModal');
    if (existingModal) existingModal.remove();

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.id = 'ohsmFolioModal';
    overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };

    function calcFolio() {
      const stayAmt = Number(b.total_amount || 0);
      const extrasAmt = state.extras.reduce((s, it) => s + (Number(it.price || 0) * Number(it.qty || 1)), 0);
      const subTotal = Math.max(0, stayAmt + extrasAmt - state.discount);
      let gstAmt = 0;
      let netTotal = subTotal;
      if (state.gstMode === 'exclusive') {
        gstAmt = Math.round(subTotal * state.gstRate / 100);
        netTotal = subTotal + gstAmt;
      } else if (state.gstMode === 'inclusive') {
        const base = Math.round(subTotal / (1 + state.gstRate / 100));
        gstAmt = subTotal - base;
        netTotal = subTotal;
      }
      const balance = Math.max(0, netTotal - state.paid);
      return { stayAmt, extrasAmt, subTotal, gstAmt, netTotal, balance };
    }

    function render() {
      const f = calcFolio();
      const propTitle = (b.rooms && (b.rooms.nickname || b.rooms.property_name)) || b.room_id || 'Stay';

      overlay.innerHTML = `
        <div class="modal-box" style="max-width:740px;width:96%;padding:0;overflow:hidden;border-radius:22px;">
          <div style="background:linear-gradient(135deg,#18202B 0%,#5E1138 100%);color:#fff;padding:18px 22px 14px;position:relative;">
            <button type="button" onclick="this.closest('.modal-overlay').remove()" style="position:absolute;top:14px;right:14px;width:32px;height:32px;border-radius:50%;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.14);color:#fff;font-weight:900;cursor:pointer;">✕</button>
            <div style="font-size:10.5px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:rgba(255,255,255,0.75);">OHSM CONSOLIDATED GUEST FOLIO</div>
            <h2 style="margin:4px 0 4px;color:#fff;font-size:18px;font-weight:800;">${esc(b.guest_name || 'Guest')} &bull; ${esc(propTitle)}</h2>
            <div style="font-size:12px;color:rgba(255,255,255,0.78);margin-bottom:12px;">${fmtDateShort(b.check_in)} &rarr; ${fmtDateShort(b.check_out)} (${nights}N) &bull; Paid: ₹${state.paid.toLocaleString('en-IN')}</div>
            <div style="display:inline-flex;background:rgba(0,0,0,0.28);padding:3px;border-radius:999px;gap:4px;">
              <button type="button" onclick="window._flTab('extras')" style="border:none;border-radius:999px;padding:6px 14px;font-size:12px;font-weight:800;cursor:pointer;background:${state.folioTab==='extras'?'#fff':'transparent'};color:${state.folioTab==='extras'?'#18202B':'rgba(255,255,255,0.85)'};">🔥 Stay + F&amp;B / Extras</button>
              <button type="button" onclick="window._flTab('settlement')" style="border:none;border-radius:999px;padding:6px 14px;font-size:12px;font-weight:800;cursor:pointer;background:${state.folioTab==='settlement'?'#fff':'transparent'};color:${state.folioTab==='settlement'?'#18202B':'rgba(255,255,255,0.85)'};">🧾 GST, Discount &amp; UPI QR</button>
            </div>
          </div>

          <div style="padding:18px 22px;max-height:72vh;overflow-y:auto;">
            ${state.folioTab === 'extras' ? `
              <div style="font-size:11.5px;font-weight:800;color:#64748B;text-transform:uppercase;margin-bottom:8px;">Quick Add Room Service / Extras</div>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin-bottom:14px;">
                ${EXTRA_PRESETS.map(p => `
                  <button type="button" onclick="window._flAddPreset('${p.id}')" style="display:flex;align-items:center;justify-content:space-between;padding:9px 11px;border-radius:12px;border:1px solid #E2E8F0;background:#fff;cursor:pointer;text-align:left;font-size:12px;font-weight:700;">
                    <span>${p.icon} ${esc(p.label)}</span>
                    <span style="color:#059669;">+₹${p.price}</span>
                  </button>
                `).join('')}
              </div>

              <div style="display:flex;gap:8px;margin-bottom:14px;">
                <input type="text" id="flCustomName" placeholder="Custom item (e.g. Tea / Water / Dinner)" style="flex:2;padding:8px 10px;border:1.5px solid #E2E8F0;border-radius:10px;font-size:12.5px;"/>
                <input type="number" id="flCustomPrice" placeholder="₹ Amount" style="flex:1;padding:8px 10px;border:1.5px solid #E2E8F0;border-radius:10px;font-size:12.5px;font-weight:700;"/>
                <button type="button" onclick="window._flAddCustom()" style="background:#18202B;color:#fff;border:none;border-radius:10px;padding:8px 14px;font-weight:800;font-size:12px;cursor:pointer;">+ Add</button>
              </div>

              <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:14px;padding:12px 14px;">
                <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;padding-bottom:6px;border-bottom:1px solid #E2E8F0;">
                  <span>🏠 Room Stay (${nights}N)</span><span>₹${f.stayAmt.toLocaleString('en-IN')}</span>
                </div>
                ${state.extras.map((ex, i) => `
                  <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;padding:6px 0;border-bottom:1px dashed #E2E8F0;">
                    <span>${esc(ex.label)} (×${ex.qty || 1})</span>
                    <span style="display:inline-flex;align-items:center;gap:8px;">
                      <strong>₹${(Number(ex.price) * Number(ex.qty || 1)).toLocaleString('en-IN')}</strong>
                      <button type="button" onclick="window._flRemExtra(${i})" style="border:none;background:#FEE2E2;color:#DC2626;border-radius:6px;padding:2px 7px;font-size:11px;font-weight:800;cursor:pointer;">✕</button>
                    </span>
                  </div>
                `).join('')}
                <div style="display:flex;justify-content:space-between;font-size:15px;font-weight:900;padding-top:8px;color:#0F172A;">
                  <span>Consolidated Subtotal</span><span>₹${f.subTotal.toLocaleString('en-IN')}</span>
                </div>
              </div>
            ` : `
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:14px;">
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;color:#64748B;margin-bottom:4px;">Extra Discount (₹)</label>
                  <input type="number" value="${state.discount}" oninput="window._flSetDisc(this.value)" style="width:100%;padding:8px 10px;border:1.5px solid #E2E8F0;border-radius:10px;font-size:13px;font-weight:700;color:#DC2626;"/>
                </div>
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;color:#64748B;margin-bottom:4px;">Tax &amp; GST Mode</label>
                  <select onchange="window._flSetGstMode(this.value)" style="width:100%;padding:8px 10px;border:1.5px solid #E2E8F0;border-radius:10px;font-size:12.5px;font-weight:700;">
                    <option value="no_gst" ${state.gstMode==='no_gst'?'selected':''}>Without GST (Direct Clean Bill)</option>
                    <option value="inclusive" ${state.gstMode==='inclusive'?'selected':''}>With GST Inclusive (${state.gstRate}%)</option>
                    <option value="exclusive" ${state.gstMode==='exclusive'?'selected':''}>With GST Exclusive (+${state.gstRate}%)</option>
                  </select>
                </div>
              </div>

              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;align-items:center;background:#FAF8F9;border:1.5px solid rgba(94,17,56,0.16);border-radius:16px;padding:14px;">
                <div>
                  <div style="font-size:12px;color:#64748B;font-weight:700;">Consolidated Total: <strong style="color:#0F172A;">₹${f.netTotal.toLocaleString('en-IN')}</strong></div>
                  <div style="font-size:12px;color:#64748B;font-weight:700;margin-top:3px;">GST (${state.gstMode==='no_gst'?0:state.gstRate}%): <strong>₹${f.gstAmt.toLocaleString('en-IN')}</strong></div>
                  <div style="font-size:12px;color:#059669;font-weight:700;margin-top:3px;">Paid So Far: <strong>₹${state.paid.toLocaleString('en-IN')}</strong></div>
                  <div style="font-size:20px;font-weight:900;color:${f.balance>0?'#DC2626':'#16A34A'};margin-top:8px;">
                    ${f.balance > 0 ? `Balance Due: ₹${f.balance.toLocaleString('en-IN')}` : '✅ Fully Settled'}
                  </div>
                </div>
                ${f.balance > 0 ? `
                  <div style="text-align:center;background:#fff;border:1px solid #E2E8F0;border-radius:12px;padding:10px;">
                    <img src="${buildUpiQrUrl(f.balance, propTitle + ' ' + b.booking_id)}" alt="UPI QR" style="width:136px;height:136px;display:block;margin:0 auto;"/>
                    <div style="font-size:11px;font-weight:800;color:#5E1138;margin-top:4px;">Scan UPI to Pay ₹${f.balance.toLocaleString('en-IN')}</div>
                  </div>
                ` : ''}
              </div>
            `}

            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:16px;">
              <button type="button" onclick="window._flOpenGST()" style="flex:1;min-width:170px;background:#B45309;color:#fff;border:none;border-radius:12px;padding:11px 14px;font-size:12.5px;font-weight:800;cursor:pointer;">
                🧾 Generate GST / Clean Invoice
              </button>
              <button type="button" onclick="window._flSendWA()" style="flex:1;min-width:170px;background:#16A34A;color:#fff;border:none;border-radius:12px;padding:11px 14px;font-size:12.5px;font-weight:800;cursor:pointer;">
                💬 Send Consolidated WA Bill
              </button>
            </div>
          </div>
        </div>
      `;
    }

    window._flTab = t => { state.folioTab = t; render(); };
    window._flAddPreset = id => {
      const p = EXTRA_PRESETS.find(x => x.id === id);
      if (!p) return;
      state.extras.push({ label: p.label, price: p.price, qty: 1 });
      saveExtras(b.booking_id, state.extras);
      render();
    };
    window._flAddCustom = () => {
      const name = (document.getElementById('flCustomName')?.value || '').trim();
      const price = parseFloat(document.getElementById('flCustomPrice')?.value || '0');
      if (!name || price <= 0) return alert('Item name aur amount dono enter karein.');
      state.extras.push({ label: name, price, qty: 1 });
      saveExtras(b.booking_id, state.extras);
      render();
    };
    window._flRemExtra = i => {
      state.extras.splice(i, 1);
      saveExtras(b.booking_id, state.extras);
      render();
    };
    window._flSetDisc = v => { state.discount = parseFloat(v) || 0; render(); };
    window._flSetGstMode = m => { state.gstMode = m; render(); };
    window._flOpenGST = () => {
      const f = calcFolio();
      overlay.remove();
      if (typeof window.openGSTInvoiceModal === 'function') {
        const mode = state.gstMode === 'no_gst' ? 'without_gst' : 'gst';
        window.openGSTInvoiceModal(b.booking_id, mode, {
          overrideTotal: f.subTotal,
          discount: 0,
          taxMode: state.gstMode === 'exclusive' ? 'exclusive' : 'inclusive'
        });
      }
    };
    window._flSendWA = () => {
      const f = calcFolio();
      const propTitle = (b.rooms && (b.rooms.nickname || b.rooms.property_name)) || b.room_id || 'Stay';
      const lines = [
        `🧾 *CONSOLIDATED STAY BILL — THE UNIQUE HAVEN HOMES*`,
        `Guest: *${b.guest_name || 'Guest'}*`,
        `Property: ${propTitle} (${nights} Nights)`,
        ``,
        `• Room Stay: ₹${f.stayAmt.toLocaleString('en-IN')}`,
        ...state.extras.map(ex => `• ${ex.label}: ₹${(Number(ex.price) * Number(ex.qty || 1)).toLocaleString('en-IN')}`),
        state.discount > 0 ? `• Discount: -₹${state.discount.toLocaleString('en-IN')}` : null,
        f.gstAmt > 0 ? `• GST (${state.gstRate}%): ₹${f.gstAmt.toLocaleString('en-IN')}` : null,
        ``,
        `💰 *Total Bill:* ₹${f.netTotal.toLocaleString('en-IN')}`,
        `✅ *Paid:* ₹${state.paid.toLocaleString('en-IN')}`,
        f.balance > 0 ? `⚠️ *Balance Due:* ₹${f.balance.toLocaleString('en-IN')}` : `🎉 *Status:* Fully Settled`
      ].filter(Boolean).join('\n');
      const ph = String(b.phone || '').replace(/\D/g, '').slice(-10);
      window.open(`https://wa.me/${ph.length === 10 ? '91' + ph : ''}?text=${encodeURIComponent(lines)}`, '_blank');
    };

    document.body.appendChild(overlay);
    render();
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. OHSM 2-TAP ROOM AVAILABILITY FINDER (Free Properties vs Booked Today)
  // ═══════════════════════════════════════════════════════════════════════════
  window.openOHSMAvailabilityModal = async function(targetDate) {
    if ((!window._globalRoomsList || !window._globalRoomsList.length) && typeof window.loadGlobalRoomsCache === 'function') {
      await window.loadGlobalRoomsCache();
    }
    const rooms = (window._globalRoomsList || []).filter(r => !r.is_hidden);
    const bookings = window._allBookings || [];
    const state = {
      date: targetDate || todayStr(),
      tab: 'free' // 'free' | 'booked'
    };

    const existingModal = document.getElementById('ohsmAvailModal');
    if (existingModal) existingModal.remove();

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.id = 'ohsmAvailModal';
    overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };

    function render() {
      const d = state.date;
      const activeOnDate = bookings.filter(b => {
        if (!b || b.is_cancelled) return false;
        const vs = String(b.verification_status || '').toLowerCase();
        if (vs === 'rejected' || vs === 'pending') return false;
        return b.check_in <= d && (b.check_out > d || (b.check_in === d && b.check_out === d));
      });
      const bookedMap = {};
      activeOnDate.forEach(b => {
        const rid = String(b.room_id || '').toUpperCase();
        if (!bookedMap[rid]) bookedMap[rid] = [];
        bookedMap[rid].push(b);
      });

      const freeRooms = rooms.filter(r => !bookedMap[String(r.room_id || '').toUpperCase()]);
      const bookedRooms = rooms.filter(r => !!bookedMap[String(r.room_id || '').toUpperCase()]);

      overlay.innerHTML = `
        <div class="modal-box" style="max-width:740px;width:96%;padding:0;overflow:hidden;border-radius:22px;">
          <div style="background:linear-gradient(135deg,#18202B 0%,#5E1138 100%);color:#fff;padding:18px 22px 14px;position:relative;">
            <button type="button" onclick="this.closest('.modal-overlay').remove()" style="position:absolute;top:14px;right:14px;width:32px;height:32px;border-radius:50%;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.14);color:#fff;font-weight:900;cursor:pointer;">✕</button>
            <div style="font-size:10.5px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:rgba(255,255,255,0.75);">OHSM · 2-TAP ROOM AVAILABILITY</div>
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin:6px 0 12px;">
              <h2 style="margin:0;color:#fff;font-size:18px;font-weight:800;">Khaali vs Booked Units &bull; ${fmtDateShort(d)}</h2>
              <input type="date" value="${d}" onchange="window._avChangeDate(this.value)" style="padding:6px 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.25);background:rgba(255,255,255,0.14);color:#fff;font-size:12.5px;font-weight:700;"/>
            </div>
            <div style="display:inline-flex;background:rgba(0,0,0,0.28);padding:3px;border-radius:999px;gap:4px;">
              <button type="button" onclick="window._avSetTab('free')" style="border:none;border-radius:999px;padding:6px 15px;font-size:12px;font-weight:800;cursor:pointer;background:${state.tab==='free'?'#16A34A':'transparent'};color:#fff;">🟢 Free Units (${freeRooms.length})</button>
              <button type="button" onclick="window._avSetTab('booked')" style="border:none;border-radius:999px;padding:6px 15px;font-size:12px;font-weight:800;cursor:pointer;background:${state.tab==='booked'?'#E13C2D':'transparent'};color:#fff;">🔒 Booked (${bookedRooms.length})</button>
            </div>
          </div>

          <div style="padding:16px 20px;max-height:70vh;overflow-y:auto;">
            ${state.tab === 'free' ? `
              ${freeRooms.length === 0 ? `
                <div style="text-align:center;padding:32px 16px;color:#64748B;font-weight:700;">All properties are sold out on ${fmtDateShort(d)}! 🎉</div>
              ` : `
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;">
                  ${freeRooms.map(r => `
                    <div style="background:#fff;border:1px solid #E2E8F0;border-radius:14px;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
                      <div>
                        <div style="font-size:14px;font-weight:800;color:#0F172A;">${esc(r.nickname || r.property_name || r.room_id)}</div>
                        <div style="font-size:11.5px;color:#059669;font-weight:700;margin-top:2px;">Vacant &bull; ₹${Number(r.rent_per_night || 0).toLocaleString('en-IN')}/night</div>
                      </div>
                      <div style="display:flex;gap:6px;">
                        <button type="button" onclick="window._avQuote('${esc(r.room_id)}')" style="padding:6px 10px;border-radius:8px;border:1px solid #E2E8F0;background:#FAF8F9;color:#5E1138;font-size:11.5px;font-weight:800;cursor:pointer;">Quote</button>
                        <button type="button" onclick="window._avBook('${esc(r.room_id)}')" style="padding:6px 10px;border-radius:8px;border:none;background:#16A34A;color:#fff;font-size:11.5px;font-weight:800;cursor:pointer;">+ Book</button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              `}
            ` : `
              <div style="display:flex;flex-direction:column;gap:9px;">
                ${bookedRooms.map(r => {
                  const list = bookedMap[String(r.room_id || '').toUpperCase()] || [];
                  return list.map(b => `
                    <div onclick="document.getElementById('ohsmAvailModal')?.remove(); window.openBookingDrawer && window.openBookingDrawer('${b.booking_id}')" style="background:#fff;border:1px solid #FECACA;border-radius:14px;padding:11px 14px;display:flex;justify-content:space-between;align-items:center;cursor:pointer;">
                      <div>
                        <div style="font-size:13.5px;font-weight:800;color:#0F172A;">${esc(r.nickname || r.room_id)} &bull; <span style="color:#5E1138;">${esc(b.guest_name || 'Blocked')}</span></div>
                        <div style="font-size:11.5px;color:#64748B;">${fmtDateShort(b.check_in)} &rarr; ${fmtDateShort(b.check_out)} &bull; ${esc(b.booking_mode || 'Direct')}</div>
                      </div>
                      <span style="font-size:11px;font-weight:800;color:#DC2626;background:#FEF2F2;padding:4px 9px;border-radius:999px;">View &rarr;</span>
                    </div>
                  `).join('');
                }).join('')}
              </div>
            `}
          </div>
        </div>
      `;
    }

    window._avSetTab = t => { state.tab = t; render(); };
    window._avChangeDate = d => { if (d) { state.date = d; render(); } };
    window._avQuote = rid => {
      overlay.remove();
      window.openOHSMQuotationModal({ room_id: rid, check_in: state.date, check_out: addDays(state.date, 1) });
    };
    window._avBook = rid => {
      overlay.remove();
      if (typeof window.renderAddBooking === 'function') {
        window.renderAddBooking({ room_id: rid, check_in: state.date, check_out: addDays(state.date, 1) });
      }
    };

    document.body.appendChild(overlay);
    render();
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. OHSM PRE CHECK-IN CHECKLIST (ID Proof · Unit Split · OTA Block · Early Fee)
  // ═══════════════════════════════════════════════════════════════════════════
  window.openOHSMPreCheckinModal = function(bookingId) {
    const b = (window._allBookings || []).find(x => String(x.booking_id) === String(bookingId));
    if (!b) return alert('Booking not found.');

    const propTitle = (b.rooms && (b.rooms.nickname || b.rooms.property_name)) || b.room_id || 'Stay';
    const hasId = !!(b.id_proof_photo_paths || b.id_proof_photo_path || b.id_proof_front_paths);
    const otaKey = 'uhh_pre_ota_' + b.booking_id;
    const earlyKey = 'uhh_pre_early_' + b.booking_id;
    const otaBlocked = localStorage.getItem(otaKey) === '1' || String(b.booking_mode || '').toLowerCase().includes('airbnb');
    const earlyFee = Number(localStorage.getItem(earlyKey) || 0);

    const existingModal = document.getElementById('ohsmPreCheckinModal');
    if (existingModal) existingModal.remove();

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.id = 'ohsmPreCheckinModal';
    overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };

    overlay.innerHTML = `
      <div class="modal-box" style="max-width:520px;width:95%;padding:0;overflow:hidden;border-radius:22px;">
        <div style="background:linear-gradient(135deg,#5E1138 0%,#18202B 100%);color:#fff;padding:18px 20px;position:relative;">
          <button type="button" onclick="this.closest('.modal-overlay').remove()" style="position:absolute;top:14px;right:14px;width:30px;height:30px;border-radius:50%;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.14);color:#fff;font-weight:900;cursor:pointer;">✕</button>
          <div style="font-size:10px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:rgba(255,255,255,0.75);">OHSM PRE CHECK-IN FLOW</div>
          <h2 style="margin:4px 0 0;color:#fff;font-size:17.5px;font-weight:800;">${esc(b.guest_name || 'Guest')} &bull; ${esc(propTitle)}</h2>
        </div>
        <div style="padding:18px 20px;display:flex;flex-direction:column;gap:11px;">
          <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border:1.5px solid ${hasId ? '#BBF7D0' : '#FECACA'};background:${hasId ? '#F0FDF4' : '#FEF2F2'};border-radius:14px;">
            <div>
              <div style="font-size:13.5px;font-weight:800;color:#0F172A;">1. Upload ID Proofs &amp; Guest Details *</div>
              <div style="font-size:11.5px;color:${hasId ? '#15803D' : '#DC2626'};font-weight:700;">${hasId ? '✅ ID Attached' : '⚠️ ID Proof Pending'}</div>
            </div>
            <button type="button" onclick="document.getElementById('ohsmPreCheckinModal')?.remove(); if(window.openBookingDrawer) window.openBookingDrawer('${b.booking_id}');" style="padding:6px 12px;border-radius:8px;border:none;background:#18202B;color:#fff;font-size:11.5px;font-weight:800;cursor:pointer;">Upload / View</button>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border:1px solid #E2E8F0;background:#fff;border-radius:14px;">
            <div>
              <div style="font-size:13.5px;font-weight:800;color:#0F172A;">2. Assigned Property / Split Unit *</div>
              <div style="font-size:11.5px;color:#0284C7;font-weight:700;">${esc(propTitle)} (${esc(b.room_id || '')})</div>
            </div>
            <button type="button" onclick="document.getElementById('ohsmPreCheckinModal')?.remove(); if(window.openEditBookingModal) window.openEditBookingModal('${b.booking_id}');" style="padding:6px 12px;border-radius:8px;border:1px solid #CBD5E1;background:#F8FAFC;font-size:11.5px;font-weight:700;cursor:pointer;">Change</button>
          </div>

          <label style="display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border:1px solid #E2E8F0;background:#fff;border-radius:14px;cursor:pointer;">
            <div>
              <div style="font-size:13.5px;font-weight:800;color:#0F172A;">3. Blocked on Airbnb / OTA Channels?</div>
              <div style="font-size:11.5px;color:#64748B;">Double booking prevention confirmation</div>
            </div>
            <input type="checkbox" ${otaBlocked ? 'checked' : ''} onchange="localStorage.setItem('${otaKey}', this.checked ? '1' : '0')" style="width:20px;height:20px;accent-color:#16A34A;cursor:pointer;"/>
          </label>

          <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border:1px solid #E2E8F0;background:#fff;border-radius:14px;gap:10px;">
            <div>
              <div style="font-size:13.5px;font-weight:800;color:#0F172A;">4. Early Check-in Charges (Optional)</div>
              <div style="font-size:11.5px;color:#64748B;">Add directly in Folio Extras if applicable</div>
            </div>
            <input type="number" value="${earlyFee}" onchange="localStorage.setItem('${earlyKey}', this.value)" style="width:96px;padding:6px 8px;border:1.5px solid #E2E8F0;border-radius:8px;font-size:13px;font-weight:800;text-align:right;" placeholder="₹ 0"/>
          </div>

          <button type="button" onclick="document.getElementById('ohsmPreCheckinModal')?.remove(); window.openOHSMFolioModal('${b.booking_id}');" style="margin-top:4px;background:#16A34A;color:#fff;border:none;border-radius:12px;padding:12px;font-size:13.5px;font-weight:800;cursor:pointer;">
            ✅ Proceed to Folio &amp; Collect Payment &rarr;
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
  };
})();
