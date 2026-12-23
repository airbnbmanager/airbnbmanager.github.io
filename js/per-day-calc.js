// ═══════════════════════════════════════════════════════════
// 📅 PER-DAY AUTO-CALC MODULE (v2 - SAFE)
// Auto-recalculates total_amount for open-ended bookings
// 🚨 NEVER modifies check_out date (learned from v1 bug)
// ═══════════════════════════════════════════════════════════

(function() {
  'use strict';

  // Preview mode: See what WOULD change, without updating DB
  window.previewOpenBookingUpdates = async function() {
    const today = new Date().toISOString().slice(0, 10);
    
    const { data: openBookings, error } = await sb.from('guest_register')
      .select('booking_id, guest_name, check_in, check_out, per_day_rate, total_amount, checkout_confirmed, is_cancelled')
      .eq('checkout_confirmed', false)
      .neq('is_cancelled', true)
      .lte('check_in', today);
    
    if (error) {
      console.error('❌ Query failed:', error);
      return { updated: 0, list: [] };
    }
    
    if (!openBookings || openBookings.length === 0) {
      console.log('ℹ️ No open-ended bookings found');
      return { updated: 0, list: [] };
    }
    
    const changes = [];
    for (const bk of openBookings) {
      if (!bk.per_day_rate || bk.per_day_rate <= 0) continue;
      
      const checkInDate = new Date(bk.check_in);
      const todayDate = new Date(today);
      const nights = Math.max(Math.ceil((todayDate - checkInDate) / 86400000), 1);
      const newTotal = nights * bk.per_day_rate;
      
      if (newTotal !== bk.total_amount) {
        changes.push({
          booking_id: bk.booking_id,
          guest: bk.guest_name,
          check_in: bk.check_in,
          nights_till_today: nights,
          per_day: bk.per_day_rate,
          old_total: bk.total_amount,
          new_total: newTotal,
          diff: newTotal - bk.total_amount
        });
      }
    }
    
    console.log('📊 PREVIEW: ' + changes.length + ' bookings would be updated');
    console.table(changes);
    return { updated: changes.length, list: changes };
  };

  // Apply mode: Actually update DB (with confirmation)
  window.applyOpenBookingUpdates = async function(skipConfirm) {
    const preview = await window.previewOpenBookingUpdates();
    
    if (preview.updated === 0) {
      console.log('✅ Nothing to update');
      return { updated: 0 };
    }
    
    if (!skipConfirm) {
      const ok = confirm('Update ' + preview.updated + ' bookings?\n\nOnly total_amount will change.\ncheck_out will NOT be modified.');
      if (!ok) {
        console.log('❌ Cancelled by user');
        return { updated: 0 };
      }
    }
    
    let success = 0, failed = 0;
    for (const change of preview.list) {
      const { error } = await sb.from('guest_register')
        .update({ total_amount: change.new_total })  // ✅ ONLY total_amount
        .eq('booking_id', change.booking_id);
      
      if (error) {
        console.error('❌ Failed:', change.booking_id, error.message);
        failed++;
      } else {
        success++;
      }
    }
    
    console.log('✅ Updated: ' + success + ' | ❌ Failed: ' + failed);
    return { updated: success, failed };
  };

  // Expose Audit trigger cleanly
  const escHtml = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function calcStayNightsSafe(ci, co) {
    if (!ci || !co) return 1;
    const ms = new Date(co) - new Date(ci);
    return isNaN(ms) ? 1 : Math.max(1, Math.round(ms / 86400000));
  }

  function addDaysIso(iso, days) {
    const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
  }

  function evaluateBookingAudit(b, roomMap, paidMap) {
    const isBlocked = (window.isBkBlocked && window.isBkBlocked(b)) || String(b.booking_id || '').startsWith('BLK_') || b.booking_mode === 'Offline-Blocked';
    if (b.is_cancelled || isBlocked || b.verification_status === 'rejected') return null;

    const ci = (b.check_in || '').slice(0, 10);
    const co = (b.check_out || ci).slice(0, 10);
    const nights = calcStayNightsSafe(ci, co);
    const r = roomMap[b.room_id] || b.rooms || {};
    const stdRate = Number(r.rent_per_night || 5200);
    const tot = Number(b.total_amount || 0);
    const pdr = Number(b.per_day_rate || 0);
    const paid = Number(paidMap[b.booking_id] || 0);
    const calcPerDay = Math.round(tot / nights);
    const notesStr = String(b.notes || '');
    const isVerified = notesStr.includes('[RATE_VERIFIED]');

    const flags = [];
    let severity = 0; // 3 = Critical glitch, 2 = Red Flag, 1 = Warning
    let suggestedFix = null;

    // 1. Missing decimal point glitch (e.g. ₹17,767.89 imported as 1776789)
    const div100 = Math.round((tot / 100) * 100) / 100;
    const div100PerDay = div100 / nights;
    if (tot >= 100000 && div100PerDay >= stdRate * 0.4 && div100PerDay <= stdRate * 2.2) {
      flags.push({ code: 'DECIMAL_GLITCH', label: '100x Decimal Glitch', color: '#DC2626', bg: '#FEE2E2' });
      severity = 3;
      suggestedFix = {
        label: `🔧 Fix Decimal: ₹${tot.toLocaleString('en-IN')} → ₹${div100.toLocaleString('en-IN')}`,
        total_amount: div100,
        per_day_rate: Math.round(div100PerDay),
        alsoFixPayment: paid === tot
      };
    }

    // 2. Open-ended / checkout mismatch vs per_day_rate
    if (pdr > 100 && Math.abs(pdr * nights - tot) > 250) {
      flags.push({ code: 'PDR_MISMATCH', label: `Per-Day Mismatch (₹${pdr.toLocaleString('en-IN')} × ${nights}N ≠ ₹${tot.toLocaleString('en-IN')})`, color: '#B45309', bg: '#FEF3C7' });
      severity = Math.max(severity, tot > pdr * nights * 2 ? 3 : 2);
      if (!suggestedFix && tot > pdr * nights * 2 && pdr >= 1000 && tot % pdr === 0 && Math.round(tot / pdr) <= 90) {
        const calcDays = Math.round(tot / pdr);
        suggestedFix = {
          label: `📅 Extend Out to ${addDaysIso(ci, calcDays)} (${calcDays}N @ ₹${pdr.toLocaleString('en-IN')}/d)`,
          check_out: addDaysIso(ci, calcDays),
          total_amount: tot,
          per_day_rate: pdr
        };
      } else if (!suggestedFix) {
        suggestedFix = {
          label: `💰 Recalc Total: ${nights}N × ₹${pdr.toLocaleString('en-IN')} = ₹${(pdr * nights).toLocaleString('en-IN')}`,
          total_amount: pdr * nights,
          per_day_rate: pdr
        };
      }
    }

    // 3. Extreme or High per-day rate compared to property rent_per_night
    const mult = stdRate > 0 ? (calcPerDay / stdRate) : 1;
    if (calcPerDay > Math.max(stdRate * 2.2, 20000)) {
      flags.push({ code: 'EXTREME_RATE', label: `Extreme Rate: ₹${calcPerDay.toLocaleString('en-IN')}/N (${mult.toFixed(1)}x Std ₹${stdRate.toLocaleString('en-IN')})`, color: '#991B1B', bg: '#FEE2E2' });
      severity = Math.max(severity, 3);
      if (!suggestedFix) {
        const recRate = pdr >= 1000 ? pdr : stdRate;
        suggestedFix = {
          label: `💰 Set ${nights}N × ₹${recRate.toLocaleString('en-IN')} = ₹${(nights * recRate).toLocaleString('en-IN')}`,
          total_amount: nights * recRate,
          per_day_rate: recRate
        };
      }
    } else if (calcPerDay > stdRate * 1.45 && tot > 10000) {
      flags.push({ code: 'HIGH_RATE', label: `High Rate: ₹${calcPerDay.toLocaleString('en-IN')}/N (${mult.toFixed(1)}x Std)`, color: '#C2410C', bg: '#FFEDD5' });
      severity = Math.max(severity, 1);
    }

    if (flags.length === 0) return null;

    return {
      booking: b,
      month: ci.slice(0, 7) || 'Unknown',
      unitName: (r.nickname || r.property_name || b.room_id || 'Unit') + (r.unit_no ? ` (${r.unit_no})` : ''),
      ci, co, nights, stdRate, tot, pdr, paid, calcPerDay, flags, severity, suggestedFix, isVerified
    };
  }

  function captureRateAuditContext(bookingId) {
    const st = window._rateAuditState;
    const body = document.getElementById('rateAuditModalBody');
    return {
      selectedMonth: st?.selectedMonth || 'all',
      hideVerified: st ? !!st.hideVerified : true,
      sourcePage: window.SESSION?.currentPage || 'bookings',
      scrollTop: body ? body.scrollTop : 0,
      bookingId: bookingId || null
    };
  }

  window.captureRateAuditReturnContext = function(bookingId) {
    if (!document.getElementById('rateAuditModalOverlay') && !window._rateAuditState) return null;
    window._rateAuditReturnContext = captureRateAuditContext(bookingId);
    return window._rateAuditReturnContext;
  };

  window.openRateAuditBookingDrawer = function(bookingId) {
    if (!bookingId) return;
    if (typeof window.openBookingDrawer === 'function') {
      const ov = document.getElementById('rateAuditModalOverlay');
      if (ov) {
        ov.dataset.hiddenByDrawer = '1';
        ov.style.display = 'none';
      }
      window.openBookingDrawer(bookingId);
      return;
    }
    window.openRateAuditEditBooking(bookingId);
  };

  window.openRateAuditEditBooking = function(bookingId) {
    if (!bookingId) return;
    if (window.SESSION?.role === 'caretaker') {
      if (window.fsn?.error) window.fsn.error('View Only', 'Caretakers booking edit nahi kar sakte.');
      else alert('Read-Only Access: Caretakers booking edit nahi kar sakte.');
      return;
    }
    window._rateAuditReturnContext = captureRateAuditContext(bookingId);
    document.getElementById('rateAuditModalOverlay')?.remove();
    if (typeof window.editBooking === 'function') {
      window.editBooking(bookingId);
    } else if (typeof editBooking === 'function') {
      editBooking(bookingId);
    } else if (typeof window.openBookingDrawer === 'function') {
      window._rateAuditReturnContext = null;
      window.openBookingDrawer(bookingId);
    } else {
      window._rateAuditReturnContext = null;
      alert('Edit booking function is unavailable.');
    }
  };

  window.returnToRateAuditFromEdit = async function() {
    const ctx = window._rateAuditReturnContext;
    window._rateAuditReturnContext = null;
    if (!ctx) {
      if (typeof window.renderSmartManageBookings === 'function') await window.renderSmartManageBookings();
      else if (typeof renderManageBookings === 'function') renderManageBookings();
      return;
    }
    const targetPage = ctx.sourcePage || 'bookings';
    if (targetPage && targetPage !== 'bookings' && typeof window.navigate === 'function') {
      window.navigate(targetPage);
    } else if (typeof window.renderSmartManageBookings === 'function') {
      await window.renderSmartManageBookings();
    } else if (typeof renderManageBookings === 'function') {
      renderManageBookings();
    }
    await window.openBookingRateAuditModal(ctx.selectedMonth || 'all', {
      hideVerified: typeof ctx.hideVerified === 'boolean' ? ctx.hideVerified : true,
      scrollTop: ctx.scrollTop || 0
    });
  };

  window.refreshRateAuditModalIfOpen = async function() {
    const ov = document.getElementById('rateAuditModalOverlay');
    const st = window._rateAuditState;
    if (!ov || !st) return;
    const body = document.getElementById('rateAuditModalBody');
    const prevScroll = body ? body.scrollTop : 0;
    window._rateAuditDirtyWhileOpen = false;
    await window.openBookingRateAuditModal(st.selectedMonth || 'all', {
      hideVerified: typeof st.hideVerified === 'boolean' ? st.hideVerified : true,
      scrollTop: prevScroll
    });
  };

  if (!window._rateAuditDataChangedHooked) {
    window._rateAuditDataChangedHooked = true;
    window.addEventListener('uhhs:dataChanged', function() {
      if (window._rateAuditSelfSaving) return;
      if (document.getElementById('rateAuditModalOverlay')) {
        window._rateAuditDirtyWhileOpen = true;
      }
    });
  }

  window.openBookingRateAuditModal = async function(initialMonth = 'all', opts = {}) {
    document.getElementById('rateAuditModalOverlay')?.remove();
    window._rateAuditDirtyWhileOpen = false;
    const hideVerifiedOpt = typeof opts.hideVerified === 'boolean' ? opts.hideVerified : true;
    const overlay = document.createElement('div');
    overlay.id = 'rateAuditModalOverlay';
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.72);z-index:999999;display:flex;align-items:center;justify-content:center;padding:12px;backdrop-filter:blur(3px);box-sizing:border-box;';
    overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };
    overlay.innerHTML = `
      <div class="modal-box" style="background:#fff;border-radius:16px;width:100%;max-width:1040px;max-height:92vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.35);" onclick="event.stopPropagation()">
        <div style="background:linear-gradient(135deg,#9F1239 0%,#3A071E 100%);color:#fff;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:16.5px;font-weight:900;line-height:1.25;">🚩 Month-Wise Booking Amount &amp; Per-Day Rate Audit</div>
            <div style="font-size:11.5px;opacity:0.9;margin-top:2px;line-height:1.35;">Detects abnormal Check-in/Check-out totals, missing decimals, open-ended per-day overbilling &amp; lets you open or edit any booking directly</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
            <button type="button" onclick="window.refreshRateAuditModalIfOpen()" title="Refresh Rate Audit" style="background:rgba(255,255,255,0.16);border:1px solid rgba(255,255,255,0.28);color:#fff;height:32px;padding:0 10px;border-radius:999px;cursor:pointer;font-size:11.5px;font-weight:800;">🔄 Refresh</button>
            <button type="button" onclick="document.getElementById('rateAuditModalOverlay')?.remove()" style="background:rgba(255,255,255,0.2);border:none;color:#fff;width:32px;height:32px;border-radius:50%;cursor:pointer;font-size:16px;font-weight:800;">✕</button>
          </div>
        </div>
        <div id="rateAuditModalBody" style="padding:24px;overflow-y:auto;flex:1;text-align:center;color:#64748B;">
          ⏳ Scanning all bookings month-by-month...
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    try {
      const client = window.sb || window.supabase;
      const roomsRes = await client.from('rooms').select('room_id, unit_no, nickname, property_name, rent_per_night');
      const roomMap = {};
      (roomsRes.data || []).forEach(r => { roomMap[r.room_id] = r; });

      const allBookings = [];
      for (let from = 0; from < 12000; from += 1000) {
        const { data, error } = await client.from('guest_register')
          .select('booking_id, room_id, guest_name, phone, check_in, check_out, total_amount, per_day_rate, booking_mode, payment_status, verification_status, is_cancelled, notes, rooms(room_id, unit_no, nickname, rent_per_night)')
          .order('check_in', { ascending: false })
          .range(from, from + 999);
        if (error || !data || !data.length) break;
        allBookings.push(...data);
        if (data.length < 1000) break;
      }

      const paidMap = typeof window.getPaidMap === 'function'
        ? await window.getPaidMap(allBookings.map(b => b.booking_id))
        : {};

      const findings = [];
      allBookings.forEach(b => {
        const item = evaluateBookingAudit(b, roomMap, paidMap);
        if (item) findings.push(item);
      });

      window._rateAuditState = {
        findings,
        selectedMonth: initialMonth || 'all',
        hideVerified: hideVerifiedOpt,
        roomMap,
        paidMap
      };

      window.renderRateAuditModalContent();
      if (opts.scrollTop) {
        const bEl = document.getElementById('rateAuditModalBody');
        if (bEl) bEl.scrollTop = opts.scrollTop;
      }
    } catch (err) {
      const body = document.getElementById('rateAuditModalBody');
      if (body) body.innerHTML = `<div style="color:#DC2626;padding:24px;">❌ Failed to load bookings audit: ${escHtml(err.message)}</div>`;
    }
  };

  window.renderRateAuditModalContent = function() {
    const body = document.getElementById('rateAuditModalBody');
    const st = window._rateAuditState;
    if (!body || !st) return;

    const visiblePool = st.hideVerified ? st.findings.filter(f => !f.isVerified) : st.findings;
    const monthsMap = {};
    visiblePool.forEach(f => {
      monthsMap[f.month] = monthsMap[f.month] || { count: 0, crit: 0, totalAmt: 0 };
      monthsMap[f.month].count++;
      if (f.severity >= 2) monthsMap[f.month].crit++;
      monthsMap[f.month].totalAmt += f.tot;
    });
    const monthKeys = Object.keys(monthsMap).sort().reverse();
    const selMo = (st.selectedMonth !== 'all' && monthsMap[st.selectedMonth]) ? st.selectedMonth : 'all';
    const items = selMo === 'all' ? visiblePool : visiblePool.filter(f => f.month === selMo);
    items.sort((a, b) => (b.severity - a.severity) || (b.calcPerDay - a.calcPerDay));

    const criticalCount = visiblePool.filter(f => f.severity >= 2).length;
    const augJulCount = visiblePool.filter(f => f.month === '2026-07' || f.month === '2026-08').length;
    const canEditBooking = window.SESSION?.role !== 'caretaker';

    body.style.textAlign = 'left';
    body.style.padding = '16px 18px';
    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;background:#FFF5F5;border:1px solid #FECDD3;border-radius:10px;padding:10px 14px;">
        <div style="font-size:12.5px;color:#0F172A;">
          Found <strong style="color:#DC2626;">${visiblePool.length}</strong> Red-Flagged bookings
          (<strong style="color:#991B1B;">${criticalCount} High/Critical</strong> · Jul–Aug: <strong>${augJulCount}</strong>)
        </div>
        <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:#475569;cursor:pointer;">
          <input type="checkbox" ${st.hideVerified ? 'checked' : ''} onchange="window._rateAuditState.hideVerified=this.checked;window.renderRateAuditModalContent();" />
          Hide Reviewed/Verified ([RATE_VERIFIED])
        </label>
      </div>

      <!-- Month-Wise Tabs -->
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">
        <button type="button" onclick="window._rateAuditState.selectedMonth='all';window.renderRateAuditModalContent();" style="padding:5px 11px;border-radius:999px;font-size:11.5px;font-weight:800;cursor:pointer;border:1px solid ${selMo==='all'?'#9F1239':'#CBD5E1'};background:${selMo==='all'?'#9F1239':'#F8FAFC'};color:${selMo==='all'?'#fff':'#334155'};">
          🚩 All Months (${visiblePool.length})
        </button>
        ${monthKeys.map(mk => {
          const mInfo = monthsMap[mk];
          const active = selMo === mk;
          return `<button type="button" onclick="window._rateAuditState.selectedMonth='${mk}';window.renderRateAuditModalContent();" style="padding:5px 11px;border-radius:999px;font-size:11.5px;font-weight:800;cursor:pointer;border:1px solid ${active?'#9F1239':'#CBD5E1'};background:${active?'#9F1239':'#FFFFFF'};color:${active?'#fff':'#334155'};">
            ${escHtml(mk)} (${mInfo.count}${mInfo.crit > 0 ? ' · ' + mInfo.crit + ' ⚠️' : ''})
          </button>`;
        }).join('')}
      </div>

      ${items.length === 0 ? `<div style="text-align:center;padding:36px;color:#059669;font-weight:800;background:#F0FDF4;border:1px solid #BBF7D0;border-radius:12px;">✅ No unreviewed booking rate anomalies in this filter!</div>` : `
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${items.map(it => {
            const bk = it.booking;
            const bid = bk.booking_id;
            const safeBid = escHtml(bid);
            const recomTotalFromStd = it.nights * it.stdRate;
            const recomTotalFromPdr = it.pdr >= 1000 ? (it.nights * it.pdr) : recomTotalFromStd;
            return `
              <div id="auditRow_${safeBid}" style="border:1.5px solid ${it.severity>=3?'#EF4444':(it.severity===2?'#F59E0B':'#FED7AA')};background:${it.isVerified?'#F8FAFC':'#FFFFFF'};border-radius:12px;padding:12px 14px;box-shadow:0 2px 6px rgba(0,0,0,0.03);box-sizing:border-box;">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
                  <div style="min-width:0;flex:1 1 260px;">
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                      <strong onclick="window.openRateAuditBookingDrawer('${safeBid}')" title="Open Booking Details" style="font-size:14px;color:#0F172A;cursor:pointer;text-decoration:underline dotted #94A3B8;text-underline-offset:3px;">${escHtml(bk.guest_name || 'Guest')}</strong>
                      <span style="font-size:11px;font-weight:700;color:#3A071E;background:#FFFBEB;border:1px solid #FDE68A;padding:1px 7px;border-radius:6px;">${escHtml(it.unitName)}</span>
                      <span onclick="window.openRateAuditBookingDrawer('${safeBid}')" title="Open Booking Details" style="font-size:10.5px;color:#475569;font-family:monospace;cursor:pointer;">#${safeBid}</span>
                      ${it.isVerified ? '<span style="font-size:10px;background:#DCFCE7;color:#166534;padding:1px 6px;border-radius:999px;font-weight:800;">✓ Verified Safe</span>' : ''}
                    </div>
                    <div style="font-size:12px;color:#475569;margin-top:4px;line-height:1.45;">
                      📅 <strong>${escHtml(it.ci)} → ${escHtml(it.co)}</strong> (<strong>${it.nights}N</strong>) ·
                      Std Rate: <strong>₹${it.stdRate.toLocaleString('en-IN')}/N</strong> ·
                      DB Per-Day: <strong>₹${it.pdr.toLocaleString('en-IN')}/N</strong> ·
                      Paid: <strong style="color:#059669;">₹${it.paid.toLocaleString('en-IN')}</strong>
                    </div>
                    ${bk.notes ? `<div style="font-size:11px;color:#64748B;margin-top:3px;word-break:break-word;">📝 ${escHtml(bk.notes.slice(0, 140))}</div>` : ''}
                  </div>
                  <div style="text-align:right;flex-shrink:0;">
                    <div style="font-size:18px;font-weight:900;color:#DC2626;">₹${it.tot.toLocaleString('en-IN')}</div>
                    <div style="font-size:11.5px;font-weight:800;color:#991B1B;">Calc Rate: ₹${it.calcPerDay.toLocaleString('en-IN')}/night</div>
                  </div>
                </div>

                <!-- Red Flags -->
                <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
                  ${it.flags.map(f => `<span style="background:${f.bg};color:${f.color};border:1px solid ${f.color}44;font-size:10.5px;font-weight:800;padding:2px 8px;border-radius:6px;">🚩 ${escHtml(f.label)}</span>`).join('')}
                </div>

                <!-- Quick Fix Controls -->
                <div style="display:flex;flex-wrap:wrap;align-items:center;gap:7px;border-top:1px dashed #E2E8F0;background:#F8FAFC;margin:4px 0 0 0;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
                  ${it.suggestedFix ? `
                    <button type="button" onclick="window.applyBookingRateAuditFix('${safeBid}', { total_amount: ${it.suggestedFix.total_amount}, check_out: ${it.suggestedFix.check_out ? `'${it.suggestedFix.check_out}'` : 'null'}, per_day_rate: ${it.suggestedFix.per_day_rate || 0}, alsoFixPayment: ${!!it.suggestedFix.alsoFixPayment} })" style="background:#059669;color:#fff;border:none;padding:6px 11px;border-radius:7px;font-size:11.5px;font-weight:800;cursor:pointer;max-width:100%;text-align:left;">
                      ${escHtml(it.suggestedFix.label)}
                    </button>
                  ` : ''}
                  <div style="display:inline-flex;flex-wrap:wrap;align-items:center;gap:5px;background:#fff;border:1px solid #CBD5E1;border-radius:7px;padding:4px 7px;max-width:100%;box-sizing:border-box;">
                    <span style="font-size:10.5px;color:#64748B;font-weight:700;">Total ₹:</span>
                    <input type="number" id="auditTotInp_${safeBid}" value="${it.pdr >= 1000 && it.pdr * it.nights < it.tot ? recomTotalFromPdr : it.tot}" style="width:84px;border:none;font-size:12px;font-weight:800;color:#0F172A;outline:none;background:transparent;" />
                    <span style="font-size:10.5px;color:#64748B;font-weight:700;">Out:</span>
                    <input type="date" id="auditCoInp_${safeBid}" value="${escHtml(it.co)}" style="border:none;font-size:11px;font-weight:700;color:#0F172A;outline:none;background:transparent;" />
                    <button type="button" onclick="window.saveCustomAuditFix('${safeBid}', '${escHtml(it.ci)}')" style="background:#3A071E;color:#fff;border:none;padding:4px 9px;border-radius:5px;font-size:11px;font-weight:800;cursor:pointer;">💾 Save</button>
                  </div>
                  <div style="margin-left:auto;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <button type="button" onclick="window.openRateAuditBookingDrawer('${safeBid}')" style="background:#EFF6FF;color:#1D4ED8;border:1px solid #BFDBFE;padding:5px 9px;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;" title="Open Booking Drawer (Details, Payments, Receipts)">📋 Open</button>
                    ${canEditBooking ? `
                      <button type="button" onclick="window.openRateAuditEditBooking('${safeBid}')" style="background:#FFF1F2;color:#9F1239;border:1px solid #FECDD3;padding:5px 9px;border-radius:7px;font-size:11px;font-weight:800;cursor:pointer;white-space:nowrap;" title="Open &amp; Edit Full Booking Directly">✏️ Edit Booking</button>
                    ` : ''}
                    ${!it.isVerified ? `
                      <button type="button" onclick="window.markAuditRateVerified('${safeBid}')" style="background:#F1F5F9;color:#475569;border:1px solid #CBD5E1;padding:5px 9px;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;">✓ Mark Valid</button>
                    ` : ''}
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    `;
  };

  window.applyBookingRateAuditFix = async function(bookingId, fixCfg) {
    try {
      const client = window.sb || window.supabase;
      const st = window._rateAuditState;
      const target = st?.findings?.find(f => f.booking.booking_id === bookingId);
      const bk = target?.booking;
      if (!bk) return;

      const nextCi = bk.check_in;
      const nextCo = fixCfg.check_out || bk.check_out || nextCi;
      const nights = calcStayNightsSafe(nextCi, nextCo);
      const nextTot = Number(fixCfg.total_amount);
      const nextPdr = fixCfg.per_day_rate || Math.round(nextTot / nights);
      const oldNotes = String(bk.notes || '').replace(/\[RATE_VERIFIED\]/g, '').trim();
      const updNotes = (oldNotes ? oldNotes + ' | ' : '') + '[RATE_VERIFIED]';

      const payload = {
        total_amount: nextTot,
        per_day_rate: nextPdr,
        notes: updNotes
      };
      if (fixCfg.check_out) payload.check_out = fixCfg.check_out;

      const { error } = await client.from('guest_register').update(payload).eq('booking_id', bookingId);
      if (error) throw error;

      // If missing-decimal glitch also created a matching payment_history row with the exact 100x inflated amount, fix it too!
      if (fixCfg.alsoFixPayment && nextTot > 0) {
        const { data: pays } = await client.from('payment_history').select('id, amount').eq('booking_id', bookingId);
        for (const p of (pays || [])) {
          if (Math.round(Number(p.amount)) === Math.round(target.tot)) {
            await client.from('payment_history').update({ amount: nextTot }).eq('id', p.id);
          }
        }
      }

      bk.total_amount = nextTot;
      bk.per_day_rate = nextPdr;
      if (fixCfg.check_out) bk.check_out = fixCfg.check_out;
      bk.notes = updNotes;
      target.tot = nextTot;
      target.pdr = nextPdr;
      target.co = nextCo;
      target.nights = nights;
      target.isVerified = true;

      if (window.fsn?.success) fsn.success('Fixed Booking', `✅ Updated ${bk.guest_name}: ₹${nextTot.toLocaleString('en-IN')} (${nights}N @ ₹${Math.round(nextTot/nights).toLocaleString('en-IN')}/N)`);
      window.renderRateAuditModalContent();

      window._rateAuditSelfSaving = true;
      try {
        if (typeof window.syncBookingEditRealtime === 'function') {
          await window.syncBookingEditRealtime(bookingId, payload, bk, ['Rate / Dates updated'], { resendGroupUpdate: Boolean(fixCfg.check_out) });
        } else if (typeof window.notifyDataChanged === 'function') {
          window.notifyDataChanged();
        }
      } finally {
        window._rateAuditSelfSaving = false;
      }
      if (window.SESSION?.currentPage === 'analytics' && typeof window.renderExecutiveDashboard === 'function') window.renderExecutiveDashboard();
      if (['calendar', 'reports'].includes(window.SESSION?.currentPage) && typeof window.renderReports === 'function') window.renderReports();
    } catch (err) {
      alert('❌ Failed to update booking: ' + err.message);
    }
  };

  window.saveCustomAuditFix = async function(bookingId, ciDate) {
    const totVal = parseFloat(document.getElementById('auditTotInp_' + bookingId)?.value || 0);
    const coVal = document.getElementById('auditCoInp_' + bookingId)?.value || '';
    if (isNaN(totVal) || totVal < 0) return alert('Enter a valid amount');
    if (coVal && ciDate && coVal < ciDate) return alert('Check-out cannot be before Check-in');
    const nights = calcStayNightsSafe(ciDate, coVal || ciDate);
    await window.applyBookingRateAuditFix(bookingId, {
      total_amount: totVal,
      check_out: coVal || null,
      per_day_rate: Math.round(totVal / nights)
    });
  };

  window.markAuditRateVerified = async function(bookingId) {
    try {
      const client = window.sb || window.supabase;
      const st = window._rateAuditState;
      const target = st?.findings?.find(f => f.booking.booking_id === bookingId);
      const bk = target?.booking;
      if (!bk) return;
      const oldNotes = String(bk.notes || '').replace(/\[RATE_VERIFIED\]/g, '').trim();
      const updNotes = (oldNotes ? oldNotes + ' | ' : '') + '[RATE_VERIFIED]';
      const { error } = await client.from('guest_register').update({ notes: updNotes }).eq('booking_id', bookingId);
      if (error) throw error;
      bk.notes = updNotes;
      target.isVerified = true;
      window.renderRateAuditModalContent();
      if (window.fsn?.success) fsn.success('Marked Valid', `✓ ${bk.guest_name} marked as reviewed`);
    } catch (err) {
      alert('❌ Error: ' + err.message);
    }
  };

  console.log('✅ Per-day calc & Rate Audit module (v3) loaded');
})();
