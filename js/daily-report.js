/**
 * Daily Report Generator - UPGRADED
 * THE UNIQUE HAVEN HOMES PRIVATE LIMITED
 */

async function renderDailyReport(selectedDate) {
  const today = new Date().toISOString().slice(0, 10);
  const repDate = selectedDate || today;
  window._dailyReportDate = repDate;
  const endDate = repDate;
  
  renderShell(`<div class="loading">Generating report for ${repDate}...</div>`, 'daily-report');

  const [
    { data: allBks },
    { data: allPays },
    { data: rooms },
    { data: cfg }
  ] = await Promise.all([
    sb.from('guest_register').select('*, rooms(nickname, unit_no)'),
    sb.from('payment_history').select('*').gte('payment_date', repDate).lte('payment_date', endDate).neq('verification_status', 'rejected'),
    sb.from('rooms').select('room_id, nickname, unit_no'),
    sb.from('company_config').select('*').eq('id', 1).single()
  ]);

  const globalProp = (typeof window.getGlobalSelectedProperty === 'function') ? window.getGlobalSelectedProperty() : '';
  const activeBks = (allBks || []).filter(b => !globalProp || b.room_id === globalProp);
  const activeRooms = (rooms || []).filter(r => !globalProp || r.room_id === globalProp);
  const validBkIds = new Set(activeBks.map(b => b.booking_id));
  const activePays = (allPays || []).filter(p => !globalProp || validBkIds.has(p.booking_id));

  const checkins = activeBks.filter(b => (b.check_in >= repDate && b.check_in <= endDate) && !b.is_cancelled);
  const checkouts = activeBks.filter(b => (b.check_out >= repDate && b.check_out <= endDate) && !b.is_cancelled);
  const newBookings = checkins;
  
  const staying = activeBks.filter(b => 
    b.check_in && b.check_in <= repDate && 
    (!b.check_out || b.check_out > repDate) &&
    !b.is_cancelled &&
    b.verification_status !== 'rejected'
  );

  const totalPayments = activePays.reduce((s, p) => s + (p.amount || 0), 0);
  const paymentByMode = {};
  activePays.forEach(p => {
    const mode = p.payment_mode || 'Unknown';
    paymentByMode[mode] = (paymentByMode[mode] || 0) + (p.amount || 0);
  });

  const newBookingTotal = newBookings.reduce((s, b) => s + (b.total_amount || 0), 0);
  const onlineBks = newBookings.filter(b => b.booking_mode === 'Online-Airbnb');
  const offlineBks = newBookings.filter(b => b.booking_mode !== 'Online-Airbnb');
  const reviewBks = newBookings.filter(b => b.is_review_booking === true);

  const { data: allPaysFull } = await sb.from('payment_history')
    .select('booking_id, amount').neq('verification_status', 'rejected');
  
  const paidMapFull = {};
  (allPaysFull || []).forEach(p => {
    paidMapFull[p.booking_id] = (paidMapFull[p.booking_id] || 0) + (p.amount || 0);
  });

  // PENDING DUES FIXED: Only calculate for currently active guests (Staying + Today Check-ins/outs)
  const activeBookingIds = new Set([
    ...(staying || []).map(b => b.booking_id),
    ...(checkouts || []).map(b => b.booking_id),
    ...(checkins || []).map(b => b.booking_id)
  ]);

  const totalDueOverall = (allBks || []).reduce((s, b) => {
    if (b.is_cancelled || b.verification_status === 'rejected') return s;
    if (!activeBookingIds.has(b.booking_id)) return s;
    const paid = paidMapFull[b.booking_id] || 0;
    const due = Math.max((b.total_amount || 0) - paid, 0);
    return s + (due > 1 ? due : 0);
  }, 0);

  const todayPaymentTransactions = (allPays || []).length;

  const totalRooms = (rooms || []).length;
  const occupancyPct = totalRooms > 0 ? Math.round(staying.length / totalRooms * 100) : 0;

  const dates = [];
  for (let i = 0; i <= 30; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    dates.push(d.toISOString().slice(0, 10));
  }

  const brand = cfg?.company_name || window.COMPANY_LEGAL_NAME || 'THE UNIQUE HAVEN HOMES PRIVATE LIMITED';
  const dateFormatted = new Date(repDate).toLocaleDateString('en-IN', { 
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
  });

  const checkoutsDue = checkouts.filter(b => Math.max((b.total_amount||0) - (paidMapFull[b.booking_id]||0), 0) > 0);

  renderShell(`
    <div class="card no-print" style="margin-bottom:20px;padding:16px 22px;border:1px solid var(--border);box-shadow:var(--shadow-sm);border-radius:12px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <div style="width:40px;height:40px;border-radius:10px;background:#EEF2FF;color:#4F46E5;display:flex;align-items:center;justify-content:center;font-size:20px;">
            📊
          </div>
          <div>
            <h1 style="font-size:18px;font-weight:800;color:var(--text);margin:0;line-height:1.2;">Daily Operations Report</h1>
            <div style="font-size:12px;color:var(--muted);margin-top:2px;">Real-time check-ins, check-outs, collections & dues overview</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;">
            <label style="font-size:12px;font-weight:600;color:var(--muted);">Select Date:</label>
            <select onchange="renderDailyReport(this.value)" style="padding:7px 12px;font-size:13px;border-radius:8px;border:1px solid var(--border);background:#fff;min-width:180px;height:38px;font-weight:600;color:var(--text);">
              ${dates.map(d => `<option value="${d}" ${d === repDate ? 'selected' : ''}>${new Date(d).toLocaleDateString('en-IN', {day:'2-digit', month:'short', year:'numeric'})}${d === today ? ' (Today)' : ''}</option>`).join('')}
            </select>
          </div>
          <button onclick="printDailyReportWindow()" class="btn-sm" style="background:#0F172A;color:#fff;border:none;padding:8px 16px;border-radius:8px;font-size:12px;font-weight:700;display:inline-flex;align-items:center;gap:6px;cursor:pointer;height:38px;box-shadow:0 1px 3px rgba(15,23,42,0.15);">
            🖨️ Print / PDF
          </button>
          <button onclick="exportDailyReportCSV('${repDate}')" class="btn-sm" style="background:#0284C7;color:#fff;border:none;padding:8px 16px;border-radius:8px;font-size:12px;font-weight:700;display:inline-flex;align-items:center;gap:6px;cursor:pointer;height:38px;box-shadow:0 1px 3px rgba(2,132,199,0.2);">
            📥 Export CSV
          </button>
          <button onclick="whatsappDailyReport('${repDate}')" class="btn-sm" style="background:#059669;color:#fff;border:none;padding:8px 16px;border-radius:8px;font-size:12px;font-weight:700;display:inline-flex;align-items:center;gap:6px;cursor:pointer;height:38px;box-shadow:0 1px 3px rgba(5,150,105,0.2);">
            📱 Summary WA
          </button>
          <button onclick="openBlossomSkylineDailyStatusModal('${repDate}')" class="btn-sm" style="background:#25D366;color:#fff;border:none;padding:8px 16px;border-radius:8px;font-size:12.5px;font-weight:800;display:inline-flex;align-items:center;gap:6px;cursor:pointer;height:38px;box-shadow:0 2px 8px rgba(37,211,102,0.35);" title="Auto-generate 1-Click Status for WhatsApp Booking Data Group">
            📋 Group Status
          </button>
          <button onclick="openCaretakerDeskSheetModal('${repDate}')" class="btn-sm" style="background:linear-gradient(135deg, #D97706 0%, #B45309 100%);color:#fff;border:none;padding:8px 16px;border-radius:8px;font-size:12.5px;font-weight:800;display:inline-flex;align-items:center;gap:6px;cursor:pointer;height:38px;box-shadow:0 2px 8px rgba(217,119,6,0.35);" title="1-Click Caretaker Desk Sheet (A4 Single-Page Print)">
            🖨️ Caretaker Desk Sheet (A4)
          </button>
          <button onclick="navigate('dashboard')" class="btn-sm" style="background:#EF4444;color:#fff;border:none;padding:8px 16px;border-radius:8px;font-size:12px;font-weight:800;display:inline-flex;align-items:center;gap:6px;cursor:pointer;height:38px;box-shadow:0 2px 6px rgba(239,68,68,0.35);" title="Close Report (ESC)">
            ✕ Close
          </button>
        </div>
      </div>
    </div>

    <div class="card report-doc" style="max-width:920px;margin:0 auto;padding:32px;background:#fff;border:1px solid var(--border);border-radius:14px;box-shadow:var(--shadow-md);">
      
      <!-- Executive Letterhead Header -->
      <div style="background:linear-gradient(135deg, #0F172A 0%, #1E293B 100%);color:#fff;padding:26px 28px;border-radius:12px;text-align:center;margin:-32px -32px 24px -32px;border-bottom:3px solid #4F46E5;box-shadow:0 4px 15px rgba(15,23,42,0.08);">
        <div style="display:inline-block;padding:3px 12px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.15);border-radius:20px;font-size:10.5px;letter-spacing:1.8px;font-weight:700;color:#94A3B8;margin-bottom:8px;text-transform:uppercase;">
          ${brand.toUpperCase()}
        </div>
        <h1 style="margin:2px 0 6px;font-size:23px;font-weight:800;letter-spacing:0.5px;color:#FFFFFF;">
          📊 DAILY OPERATIONS REPORT
        </h1>
        <div style="font-size:13px;color:#CBD5E1;font-weight:500;">
          🗓️ ${dateFormatted}
        </div>
      </div>

      <!-- Primary Operational Highlights -->
      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(170px, 1fr));gap:12px;margin-bottom:12px;">
        <div style="background:#fff;border:1px solid #E2E8F0;border-left:4px solid #4F46E5;padding:14px 16px;border-radius:8px;box-shadow:0 1px 3px rgba(0,0,0,0.03);">
          <div style="font-size:10.5px;color:#64748B;text-transform:uppercase;font-weight:700;letter-spacing:0.5px;">📥 Check-ins</div>
          <div style="font-size:24px;font-weight:800;color:#0F172A;margin-top:2px;">${checkins.length}</div>
          <div style="font-size:11.5px;color:#64748B;margin-top:2px;">₹${newBookingTotal.toLocaleString('en-IN')} value</div>
        </div>
        <div style="background:#fff;border:1px solid #E2E8F0;border-left:4px solid #64748B;padding:14px 16px;border-radius:8px;box-shadow:0 1px 3px rgba(0,0,0,0.03);">
          <div style="font-size:10.5px;color:#64748B;text-transform:uppercase;font-weight:700;letter-spacing:0.5px;">📤 Check-outs</div>
          <div style="font-size:24px;font-weight:800;color:#0F172A;margin-top:2px;">${checkouts.length}</div>
          <div style="font-size:11.5px;color:#64748B;margin-top:2px;">Rooms freeing up</div>
        </div>
        <div style="background:#fff;border:1px solid #E2E8F0;border-left:4px solid #059669;padding:14px 16px;border-radius:8px;box-shadow:0 1px 3px rgba(0,0,0,0.03);">
          <div style="font-size:10.5px;color:#64748B;text-transform:uppercase;font-weight:700;letter-spacing:0.5px;">💰 Collections</div>
          <div style="font-size:24px;font-weight:800;color:#059669;margin-top:2px;">₹${totalPayments.toLocaleString('en-IN')}</div>
          <div style="font-size:11.5px;color:#64748B;margin-top:2px;">${todayPaymentTransactions} transaction${todayPaymentTransactions===1?'':'s'}</div>
        </div>
        <div style="background:#fff;border:1px solid #E2E8F0;border-left:4px solid #7C3AED;padding:14px 16px;border-radius:8px;box-shadow:0 1px 3px rgba(0,0,0,0.03);">
          <div style="font-size:10.5px;color:#64748B;text-transform:uppercase;font-weight:700;letter-spacing:0.5px;">📈 Occupancy</div>
          <div style="font-size:24px;font-weight:800;color:#0F172A;margin-top:2px;">${staying.length}/${totalRooms}</div>
          <div style="font-size:11.5px;color:#7C3AED;font-weight:600;margin-top:2px;">${occupancyPct}% occupied</div>
        </div>
      </div>

      <!-- Secondary Status Overview -->
      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(170px, 1fr));gap:12px;margin-bottom:22px;">
        <div style="background:#fff;border:1px solid #E2E8F0;border-left:4px solid ${totalDueOverall > 0 ? '#DC2626' : '#059669'};padding:14px 16px;border-radius:8px;box-shadow:0 1px 3px rgba(0,0,0,0.03);">
          <div style="font-size:10.5px;color:#64748B;text-transform:uppercase;font-weight:700;letter-spacing:0.5px;">⚠️ Total Pending Dues</div>
          <div style="font-size:24px;font-weight:800;color:${totalDueOverall > 0 ? '#DC2626' : '#059669'};margin-top:2px;">₹${totalDueOverall.toLocaleString('en-IN')}</div>
          <div style="font-size:11.5px;color:#64748B;margin-top:2px;">Active guest accounts</div>
        </div>
        <div style="background:#fff;border:1px solid #E2E8F0;border-left:4px solid #0284C7;padding:14px 16px;border-radius:8px;box-shadow:0 1px 3px rgba(0,0,0,0.03);">
          <div style="font-size:10.5px;color:#64748B;text-transform:uppercase;font-weight:700;letter-spacing:0.5px;">🏠 Currently Staying</div>
          <div style="font-size:24px;font-weight:800;color:#0F172A;margin-top:2px;">${staying.length} guests</div>
          <div style="font-size:11.5px;color:#64748B;margin-top:2px;">In-house right now</div>
        </div>
        <div style="background:#fff;border:1px solid #E2E8F0;border-left:4px solid #0D9488;padding:14px 16px;border-radius:8px;box-shadow:0 1px 3px rgba(0,0,0,0.03);">
          <div style="font-size:10.5px;color:#64748B;text-transform:uppercase;font-weight:700;letter-spacing:0.5px;">✨ Available Rooms</div>
          <div style="font-size:24px;font-weight:800;color:#0F172A;margin-top:2px;">${totalRooms - staying.length}</div>
          <div style="font-size:11.5px;color:#0D9488;font-weight:600;margin-top:2px;">Ready to book</div>
        </div>
      </div>

      ${checkoutsDue.length > 0 || totalDueOverall > 0 ? `
      <div style="margin-bottom:22px;background:#FFFDF7;border:1px solid #FDE68A;border-left:4px solid #D97706;border-radius:8px;padding:14px 18px;box-shadow:0 1px 2px rgba(0,0,0,0.02);">
        <div style="font-size:13px;font-weight:700;color:#92400E;display:flex;align-items:center;gap:6px;margin-bottom:8px;">
          <span>⚠️</span> Priority Actions Required (Pending Settlements)
        </div>
        <ul style="margin:0;padding-left:18px;font-size:12.5px;line-height:1.8;color:#78350F;">
          ${checkoutsDue.map(b => {
            const due = Math.max((b.total_amount||0) - (paidMapFull[b.booking_id]||0), 0);
            return `<li><strong style="color:#DC2626;">Collect ₹${due.toLocaleString('en-IN')}</strong> from <strong>${b.guest_name}</strong> (${b.rooms?.nickname || b.room_id}) — checking out today ${b.guest_phone ? '📞 '+b.guest_phone : ''}</li>`;
          }).join('')}
          ${totalDueOverall > 0 ? `<li>Total pending balance across active guests: <strong style="color:#B45309;">₹${totalDueOverall.toLocaleString('en-IN')}</strong></li>` : ''}
        </ul>
      </div>` : ''}

      <!-- Section: Check-ins Today -->
      <div style="margin-bottom:22px;border:1px solid #E2E8F0;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.02);">
        <div style="background:#0F172A;color:#fff;padding:10px 16px;font-weight:700;font-size:13px;display:flex;justify-content:space-between;align-items:center;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span>📥</span> Check-ins Today
          </div>
          <span style="background:rgba(255,255,255,0.16);padding:2px 10px;border-radius:12px;font-size:11px;font-weight:700;">${checkins.length}</span>
        </div>
        <div>
          ${checkins.length === 0 ? '<div style="color:var(--muted);text-align:center;padding:24px;font-size:13px;">No check-ins scheduled for this date</div>' :
            `<table style="width:100%;font-size:12.5px;border-collapse:collapse;">
              <thead style="background:#F8FAFC;color:#475569;border-bottom:1px solid #E2E8F0;">
                <tr>
                  <th style="padding:9px 12px;text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Guest</th>
                  <th style="padding:9px 12px;text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Property</th>
                  <th style="padding:9px 12px;text-align:center;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Nights</th>
                  <th style="padding:9px 12px;text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Contact</th>
                  <th style="padding:9px 12px;text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Time</th>
                  <th style="padding:9px 12px;text-align:right;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Total</th>
                  <th style="padding:9px 12px;text-align:right;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Paid</th>
                  <th style="padding:9px 12px;text-align:right;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Due</th>
                </tr>
              </thead>
              <tbody>
                ${checkins.map(b => {
                  const paid = paidMapFull[b.booking_id] || 0;
                  const due = Math.max((b.total_amount || 0) - paid, 0);
                  const nights = b.check_in && b.check_out ? Math.max(1, Math.ceil((new Date(b.check_out) - new Date(b.check_in))/86400000)) : '-';
                  return `<tr style="border-bottom:1px solid #F1F5F9;">
                    <td style="padding:10px 12px;"><strong>${b.guest_name}</strong>${b.is_review_booking ? ' <span style="background:#7C3AED;color:#fff;padding:2px 7px;border-radius:10px;font-size:9.5px;font-weight:700;">REVIEW</span>' : ''}</td>
                    <td style="padding:10px 12px;color:#334155;">${b.rooms?.nickname || b.room_id}</td>
                    <td style="padding:10px 12px;text-align:center;color:#64748B;">${nights}</td>
                    <td style="padding:10px 12px;font-size:11.5px;color:#64748B;">${b.guest_phone || '-'}</td>
                    <td style="padding:10px 12px;color:#64748B;">${b.check_in_time || '2 PM'}</td>
                    <td style="padding:10px 12px;text-align:right;font-weight:600;">₹${(b.total_amount || 0).toLocaleString('en-IN')}</td>
                    <td style="padding:10px 12px;text-align:right;color:#059669;font-weight:600;">₹${paid.toLocaleString('en-IN')}</td>
                    <td style="padding:10px 12px;text-align:right;color:${due > 0 ? '#DC2626' : '#059669'};font-weight:700;">₹${due.toLocaleString('en-IN')}</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>`
          }
        </div>
      </div>

      <!-- Section: Check-outs Today -->
      <div style="margin-bottom:22px;border:1px solid #E2E8F0;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.02);">
        <div style="background:#0F172A;color:#fff;padding:10px 16px;font-weight:700;font-size:13px;display:flex;justify-content:space-between;align-items:center;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span>📤</span> Check-outs Today
          </div>
          <span style="background:rgba(255,255,255,0.16);padding:2px 10px;border-radius:12px;font-size:11px;font-weight:700;">${checkouts.length}</span>
        </div>
        <div>
          ${checkouts.length === 0 ? '<div style="color:var(--muted);text-align:center;padding:24px;font-size:13px;">No check-outs scheduled for this date</div>' :
            `<table style="width:100%;font-size:12.5px;border-collapse:collapse;">
              <thead style="background:#F8FAFC;color:#475569;border-bottom:1px solid #E2E8F0;">
                <tr>
                  <th style="padding:9px 12px;text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Guest</th>
                  <th style="padding:9px 12px;text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Property</th>
                  <th style="padding:9px 12px;text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Contact</th>
                  <th style="padding:9px 12px;text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Time</th>
                  <th style="padding:9px 12px;text-align:right;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Total</th>
                  <th style="padding:9px 12px;text-align:right;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Paid</th>
                  <th style="padding:9px 12px;text-align:right;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Due</th>
                </tr>
              </thead>
              <tbody>
                ${checkouts.map(b => {
                  const paid = paidMapFull[b.booking_id] || 0;
                  const due = Math.max((b.total_amount || 0) - paid, 0);
                  return `<tr style="border-bottom:1px solid #F1F5F9;${due > 0 ? 'background:#FEF2F2;' : ''}">
                    <td style="padding:10px 12px;"><strong>${b.guest_name}</strong></td>
                    <td style="padding:10px 12px;color:#334155;">${b.rooms?.nickname || b.room_id}</td>
                    <td style="padding:10px 12px;font-size:11.5px;color:#64748B;">${b.guest_phone || '-'}</td>
                    <td style="padding:10px 12px;color:#64748B;">${b.check_out_time || '11 AM'}</td>
                    <td style="padding:10px 12px;text-align:right;font-weight:600;">₹${(b.total_amount || 0).toLocaleString('en-IN')}</td>
                    <td style="padding:10px 12px;text-align:right;color:#059669;font-weight:600;">₹${paid.toLocaleString('en-IN')}</td>
                    <td style="padding:10px 12px;text-align:right;color:${due > 0 ? '#DC2626' : '#059669'};font-weight:700;">₹${due.toLocaleString('en-IN')}${due>0?' ⚠️':''}</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>`
          }
        </div>
      </div>

      <!-- Section: Currently In-House -->
      <div style="margin-bottom:22px;border:1px solid #E2E8F0;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.02);">
        <div style="background:#0F172A;color:#fff;padding:10px 16px;font-weight:700;font-size:13px;display:flex;justify-content:space-between;align-items:center;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span>🏠</span> Currently In-House
          </div>
          <span style="background:rgba(255,255,255,0.16);padding:2px 10px;border-radius:12px;font-size:11px;font-weight:700;">${staying.length}</span>
        </div>
        <div>
          ${staying.length === 0 ? '<div style="color:var(--muted);text-align:center;padding:24px;font-size:13px;">No guests currently in-house</div>' :
            `<table style="width:100%;font-size:12.5px;border-collapse:collapse;">
              <thead style="background:#F8FAFC;color:#475569;border-bottom:1px solid #E2E8F0;">
                <tr>
                  <th style="padding:9px 12px;text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Guest</th>
                  <th style="padding:9px 12px;text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Property</th>
                  <th style="padding:9px 12px;text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Check-in</th>
                  <th style="padding:9px 12px;text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Check-out</th>
                  <th style="padding:9px 12px;text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Contact</th>
                  <th style="padding:9px 12px;text-align:right;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Due</th>
                </tr>
              </thead>
              <tbody>
                ${staying.map(b => {
                  const paid = paidMapFull[b.booking_id] || 0;
                  const due = Math.max((b.total_amount || 0) - paid, 0);
                  return `<tr style="border-bottom:1px solid #F1F5F9;">
                    <td style="padding:10px 12px;"><strong>${b.guest_name}</strong></td>
                    <td style="padding:10px 12px;color:#334155;">${b.rooms?.nickname || b.room_id}</td>
                    <td style="padding:10px 12px;font-size:11.5px;color:#64748B;">${b.check_in || '-'}</td>
                    <td style="padding:10px 12px;font-size:11.5px;color:#64748B;">${b.check_out || '-'}</td>
                    <td style="padding:10px 12px;font-size:11.5px;color:#64748B;">${b.guest_phone || '-'}</td>
                    <td style="padding:10px 12px;text-align:right;color:${due > 0 ? '#DC2626' : '#059669'};font-weight:700;">₹${due.toLocaleString('en-IN')}</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>`
          }
        </div>
      </div>

      <!-- Section: Payments Received -->
      <div style="margin-bottom:22px;border:1px solid #E2E8F0;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.02);">
        <div style="background:#0F172A;color:#fff;padding:10px 16px;font-weight:700;font-size:13px;display:flex;justify-content:space-between;align-items:center;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span>💰</span> Payments Received Today
          </div>
          <span style="background:rgba(255,255,255,0.16);padding:2px 10px;border-radius:12px;font-size:11px;font-weight:700;">₹${totalPayments.toLocaleString('en-IN')} (${(allPays || []).length} txn)</span>
        </div>
        <div style="padding:14px;">
          ${(allPays || []).length === 0 ? '<div style="color:var(--muted);text-align:center;padding:16px;font-size:13px;">No payments recorded for this date</div>' :
            `<div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
                ${Object.entries(paymentByMode).map(([mode, amt]) => 
                  `<span style="display:inline-block;background:#ECFDF5;border:1px solid #A7F3D0;color:#065F46;padding:4px 10px;border-radius:16px;font-size:11.5px;font-weight:600;">${mode}: ₹${amt.toLocaleString('en-IN')}</span>`
                ).join('')}
              </div>
              <table style="width:100%;font-size:12.5px;border-collapse:collapse;">
                <thead style="background:#F8FAFC;color:#475569;border-bottom:1px solid #E2E8F0;">
                  <tr>
                    <th style="padding:9px 12px;text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Guest</th>
                    <th style="padding:9px 12px;text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Property</th>
                    <th style="padding:9px 12px;text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Mode</th>
                    <th style="padding:9px 12px;text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Ref / Notes</th>
                    <th style="padding:9px 12px;text-align:right;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  ${(allPays || []).map(p => {
                    const bk = (allBks || []).find(b => b.booking_id === p.booking_id);
                    return `<tr style="border-bottom:1px solid #F1F5F9;">
                      <td style="padding:10px 12px;"><strong>${bk?.guest_name || 'Unknown'}</strong></td>
                      <td style="padding:10px 12px;color:#334155;">${bk?.rooms?.nickname || bk?.room_id || '-'}</td>
                      <td style="padding:10px 12px;"><span style="background:#F1F5F9;padding:2px 8px;border-radius:4px;font-size:11.5px;font-weight:600;color:#334155;">${p.payment_mode || '-'}</span></td>
                      <td style="padding:10px 12px;font-size:11.5px;color:#64748B;">${p.reference_no || p.notes || '-'}</td>
                      <td style="padding:10px 12px;text-align:right;color:#059669;font-weight:700;">₹${(p.amount || 0).toLocaleString('en-IN')}</td>
                    </tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>`
          }
        </div>
      </div>

      ${checkins.length > 0 ? `
      <!-- Section: Channel Source Breakdown -->
      <div style="margin-bottom:22px;border:1px solid #E2E8F0;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.02);">
        <div style="background:#0F172A;color:#fff;padding:10px 16px;font-weight:700;font-size:13px;display:flex;justify-content:space-between;align-items:center;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span>📊</span> Check-in Channel Breakdown
          </div>
          <span style="background:rgba(255,255,255,0.16);padding:2px 10px;border-radius:12px;font-size:11px;font-weight:700;">${checkins.length} Total</span>
        </div>
        <div>
          <table style="width:100%;font-size:13px;border-collapse:collapse;">
            <tr style="border-bottom:1px solid #F1F5F9;">
              <td style="padding:10px 14px;"><strong>🌐 Online (Airbnb)</strong></td>
              <td style="padding:10px 14px;text-align:center;color:#64748B;">${onlineBks.length} bookings</td>
              <td style="padding:10px 14px;text-align:right;font-weight:700;color:#0F172A;">₹${onlineBks.reduce((s,b) => s+(b.total_amount||0), 0).toLocaleString('en-IN')}</td>
            </tr>
            <tr style="border-bottom:1px solid #F1F5F9;">
              <td style="padding:10px 14px;"><strong>🏠 Offline (Direct / Phone)</strong></td>
              <td style="padding:10px 14px;text-align:center;color:#64748B;">${offlineBks.length} bookings</td>
              <td style="padding:10px 14px;text-align:right;font-weight:700;color:#0F172A;">₹${offlineBks.reduce((s,b) => s+(b.total_amount||0), 0).toLocaleString('en-IN')}</td>
            </tr>
            ${reviewBks.length > 0 ? `<tr style="background:#F5F3FF;">
              <td style="padding:10px 14px;"><strong style="color:#6D28D9;">⭐ Review Bookings</strong></td>
              <td style="padding:10px 14px;text-align:center;color:#6D28D9;">${reviewBks.length} bookings</td>
              <td style="padding:10px 14px;text-align:right;color:#6D28D9;font-weight:700;">₹${reviewBks.reduce((s,b) => s+(b.total_amount||0), 0).toLocaleString('en-IN')} (own money)</td>
            </tr>` : ''}
          </table>
        </div>
      </div>` : ''}

      <!-- Executive Footer -->
      <div style="background:#0F172A;color:#94A3B8;padding:22px 24px;margin:24px -32px -32px -32px;border-radius:0 0 12px 12px;text-align:center;border-top:1px solid #1E293B;">
        <div style="font-size:11px;letter-spacing:1.8px;color:#E2E8F0;font-weight:800;margin-bottom:4px;text-transform:uppercase;">${brand.toUpperCase()}</div>
        <div style="font-size:11.5px;color:#94A3B8;">CIN: U55101UP2026PTC244637 &bull; GSTIN: 09ABECT9843K1Z7 &bull; Lucknow, Uttar Pradesh</div>
        <div style="font-size:11px;color:#64748B;margin-top:4px;">Report Generated: ${new Date().toLocaleString('en-IN', {dateStyle:'medium', timeStyle:'short'})} &bull; 🌐 uniquehavenhomesstay.com</div>
        <div style="font-size:11px;font-weight:600;margin-top:6px;color:#94A3B8;">⚡ Hospitality Operations Management System</div>
      </div>
    </div>

    <style>
      @media print {
        @page { size: A4; margin: 0; }
        body { padding: 8mm 10mm !important; }
      }
    </style>
  `, 'daily-report');
}

function printDailyReportWindow() {
  const reportEl = document.querySelector('.report-doc');
  if (!reportEl) {
    if (window.fsn) fsn.info('Info', 'Report not loaded');
    else alert('Report not loaded');
    return;
  }
  const html = reportEl.outerHTML;
  const repDate = window._dailyReportDate || new Date().toISOString().slice(0, 10);
  const pdfTitle = `TUHH_Daily_Operations_Report_${repDate}`;
  window.printDocumentHTML(html, pdfTitle);
}
window.printDailyReportWindow = printDailyReportWindow;

async function exportDailyReportCSV(date) {
  const repDate = date || window._dailyReportDate || new Date().toISOString().slice(0, 10);
  const [
    { data: allBks },
    { data: allPays }
  ] = await Promise.all([
    sb.from('guest_register').select('*, rooms(nickname, unit_no)'),
    sb.from('payment_history').select('*').eq('payment_date', repDate).neq('verification_status', 'rejected')
  ]);

  const [
    { data: allPaysFull }
  ] = await Promise.all([
    sb.from('payment_history').select('booking_id, amount').neq('verification_status', 'rejected')
  ]);

  const paidMapFull = {};
  (allPaysFull || []).forEach(p => {
    paidMapFull[p.booking_id] = (paidMapFull[p.booking_id] || 0) + (p.amount || 0);
  });

  const checkins = (allBks || []).filter(b => b.check_in === repDate && !b.is_cancelled);
  const checkouts = (allBks || []).filter(b => b.check_out === repDate && !b.is_cancelled);
  const staying = (allBks || []).filter(b => b.check_in <= repDate && b.check_out >= repDate && !b.is_cancelled);

  let csv = `THE UNIQUE HAVEN HOMES PRIVATE LIMITED - DAILY OPERATIONS REPORT\n`;
  csv += `Date,${repDate}\n`;
  csv += `Generated On,${new Date().toLocaleString('en-IN')}\n\n`;

  csv += `SECTION 1: TODAY CHECK-INS (${checkins.length})\n`;
  csv += `Guest Name,Room / Unit,Phone,Booking ID,Mode,Check-Out,Total Amount,Paid,Balance Due\n`;
  checkins.forEach(b => {
    const pd = paidMapFull[b.booking_id] || 0;
    const due = Math.max((b.total_amount || 0) - pd, 0);
    const rName = (propLabel(b.rooms) || b.room_id || '-').replace(/"/g, '""');
    csv += `"${(b.guest_name || '').replace(/"/g, '""')}","${rName}","${b.phone || '-'}","${b.booking_id || ''}","${b.booking_mode || ''}","${b.check_out || ''}",${b.total_amount || 0},${pd},${due}\n`;
  });

  csv += `\nSECTION 2: TODAY CHECK-OUTS (${checkouts.length})\n`;
  csv += `Guest Name,Room / Unit,Phone,Booking ID,Mode,Check-In,Total Amount,Paid,Balance Due\n`;
  checkouts.forEach(b => {
    const pd = paidMapFull[b.booking_id] || 0;
    const due = Math.max((b.total_amount || 0) - pd, 0);
    const rName = (propLabel(b.rooms) || b.room_id || '-').replace(/"/g, '""');
    csv += `"${(b.guest_name || '').replace(/"/g, '""')}","${rName}","${b.phone || '-'}","${b.booking_id || ''}","${b.booking_mode || ''}","${b.check_in || ''}",${b.total_amount || 0},${pd},${due}\n`;
  });

  csv += `\nSECTION 3: TODAY PAYMENTS RECEIVED (${(allPays || []).length})\n`;
  csv += `Payment Date,Amount (INR),Mode,Booking ID,Notes\n`;
  (allPays || []).forEach(p => {
    csv += `"${p.payment_date || ''}",${p.amount || 0},"${p.payment_mode || ''}","${p.booking_id || ''}","${(p.notes || '').replace(/"/g, '""')}"\n`;
  });

  csv += `\n"THE UNIQUE HAVEN HOMES PRIVATE LIMITED"\n"CIN: U55101UP2024PTC202863 · uniquehavenhomesstay.com"\n`;

  window.exportCSV(csv, `TUHH_Daily_Report_${repDate}.csv`);
}
window.exportDailyReportCSV = exportDailyReportCSV;

async function whatsappDailyReport(date) {
  const [
    { data: allBks },
    { data: allPays }
  ] = await Promise.all([
    sb.from('guest_register').select('*, rooms(nickname)'),
    sb.from('payment_history').select('*').eq('payment_date', date).neq('verification_status', 'rejected')
  ]);

  const { data: allPaysFull } = await sb.from('payment_history')
    .select('booking_id, amount').neq('verification_status', 'rejected');
  
  const paidMap = {};
  (allPaysFull || []).forEach(p => {
    paidMap[p.booking_id] = (paidMap[p.booking_id] || 0) + (p.amount || 0);
  });

  const checkins = (allBks || []).filter(b => b.check_in === date && !b.is_cancelled);
  const checkouts = (allBks || []).filter(b => b.check_out === date && !b.is_cancelled);
  const totalPay = (allPays || []).reduce((s,p) => s + (p.amount||0), 0);
  const totalDue = (allBks || []).reduce((s, b) => {
    if (b.is_cancelled || b.check_in > date) return s;
    const paid = paidMap[b.booking_id] || 0;
    const due = Math.max((b.total_amount || 0) - paid, 0);
    return s + (due > 1 ? due : 0);
  }, 0);

  const NL = String.fromCharCode(10);
  const dateStr = new Date(date).toLocaleDateString('en-IN', {day:'2-digit', month:'short', year:'numeric'});
  
  let msg = '*📊 DAILY REPORT*' + NL + '*' + dateStr + '*' + NL + NL;
  msg += '━━━━━━━━━━━━━━━━━' + NL;
  msg += '*📥 Check-ins:* ' + checkins.length + NL;
  msg += '*📤 Check-outs:* ' + checkouts.length + NL;
  msg += '*💰 Payments:* Rs.' + totalPay.toLocaleString('en-IN') + NL;
  msg += '*⚠️ Total Due:* Rs.' + totalDue.toLocaleString('en-IN') + NL;
  msg += '━━━━━━━━━━━━━━━━━' + NL + NL;

  if (checkins.length > 0) {
    msg += '*📥 CHECK-INS:*' + NL;
    checkins.forEach((b, i) => {
      const paid = paidMap[b.booking_id] || 0;
      const due = Math.max((b.total_amount||0) - paid, 0);
      msg += (i+1) + '. ' + b.guest_name + NL;
      msg += '   ' + (b.rooms?.nickname || b.room_id) + NL;
      msg += '   Total: Rs.' + (b.total_amount||0).toLocaleString('en-IN');
      if (due > 0) msg += ' (Due: Rs.' + due.toLocaleString('en-IN') + ')';
      msg += NL + NL;
    });
  }

  if (checkouts.length > 0) {
    msg += '*📤 CHECK-OUTS:*' + NL;
    checkouts.forEach((b, i) => {
      msg += (i+1) + '. ' + b.guest_name + ' — ' + (b.rooms?.nickname || b.room_id) + NL;
    });
    msg += NL;
  }

  msg += '━━━━━━━━━━━━━━━━━' + NL;
  msg += '_THE UNIQUE HAVEN HOMES PRIVATE LIMITED_' + NL;
  msg += '🌐 uniquehavenhomesstay.com' + NL;
  msg += '⚡ Developed by Praveen Singh';

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };
  const q = String.fromCharCode(39);
  modal.innerHTML = 
    '<div class="modal-box" style="max-width:600px;">' +
      '<button class="modal-close" onclick="this.closest(' + q + '.modal-overlay' + q + ').remove()">✕</button>' +
      '<h2>📱 Daily Report — WhatsApp</h2>' +
      '<textarea id="dailyMsg" style="width:100%;height:400px;font-family:monospace;font-size:12px;padding:10px;border:1px solid #ddd;border-radius:8px;">' + msg + '</textarea>' +
      '<div class="btn-row" style="margin-top:12px;">' +
        '<button style="background:#128C7E;color:#fff;" onclick="window.open(' + q + 'https://wa.me/?text=' + q + '+encodeURIComponent(document.getElementById(' + q + 'dailyMsg' + q + ').value),' + q + '_blank' + q + ')">📤 Share on WhatsApp</button>' +
        '<button class="outline" onclick="navigator.clipboard.writeText(document.getElementById(' + q + 'dailyMsg' + q + ').value);fsn.success(' + q + 'Copied' + q + ',' + q + 'Message copied' + q + ')">📋 Copy</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(modal);
}

window.renderDailyReport = renderDailyReport;
window.whatsappDailyReport = whatsappDailyReport;

// ══════════════════════════════════════════════════════════════════════
// 📋 AUTOMATED DAILY WHATSAPP STATUS GENERATOR (Blossom Skyline 101–501)
// Tailored specifically for the "📑 Booking Data" WhatsApp Group
// ══════════════════════════════════════════════════════════════════════
window._blossomStatusSettings = {
  includeTags: false,
  vacantLabel: 'Khali',
  includeVillas: true,
  useRedEmoji: true
};

async function openBlossomSkylineDailyStatusModal(targetDate) {
  const today = new Date().toISOString().slice(0, 10);
  const repDate = targetDate || window._dailyReportDate || today;

  let modal = document.getElementById('blossomStatusModalOverlay');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'blossomStatusModalOverlay';
    modal.className = 'modal-overlay';
    document.body.appendChild(modal);
  }
  modal.onclick = e => { if (e.target === modal) modal.remove(); };
  modal.style.display = 'flex';
  modal.innerHTML = `
    <div class="modal-box" style="max-width:680px;width:94%;padding:26px;border-radius:18px;box-shadow:0 20px 45px rgba(0,0,0,0.25);background:var(--card,#ffffff);">
      <div style="display:flex;align-items:center;gap:12px;">
        <div style="width:24px;height:24px;border:3px solid #CBD5E1;border-top-color:#EF4444;border-radius:50%;animation:spin 0.8s linear infinite;"></div>
        <div>
          <div style="font-size:15px;font-weight:800;color:var(--text,#0F172A);">Generating WhatsApp Booking Status...</div>
          <div style="font-size:12px;color:var(--muted,#64748B);margin-top:2px;">Analyzing live bookings, dues & payments for ${repDate}</div>
        </div>
      </div>
    </div>
  `;

  try {
    const [
      { data: bks, error: bksErr },
      { data: pays, error: paysErr },
      { data: flats, error: flatsErr }
    ] = await Promise.all([
      sb.from('guest_register')
        .select('*')
        .lte('check_in', repDate)
        .gte('check_out', repDate)
        .eq('is_cancelled', false),
      sb.from('payment_history')
        .select('booking_id, amount')
        .neq('verification_status', 'rejected'),
      sb.from('flats_status')
        .select('*')
    ]);

    if (bksErr) console.warn('guest_register error:', bksErr);

    const paidMap = {};
    (pays || []).forEach(p => {
      paidMap[p.booking_id] = (paidMap[p.booking_id] || 0) + (p.amount || 0);
    });

    const flatStatusMap = {};
    (flats || []).forEach(f => {
      flatStatusMap[f.room_id] = f;
    });

    const units = [
      { num: '101', roomIds: ['GOM-101'], name: 'RedRose Palace' },
      { num: '102', roomIds: ['GOM-102'], name: 'Black Beauty' },
      { num: '201', roomIds: ['GOM-201'], name: 'The Dark Blue' },
      { num: '202', roomIds: ['GOM-202'], name: 'The Brown' },
      { num: '301', roomIds: ['GOM-301'], name: 'The Light Green' },
      { num: '302', roomIds: ['GOM-302'], name: 'The Unique' },
      { num: '401', roomIds: ['GOM-401'], name: 'The Nawabi Stay' },
      { num: '402', roomIds: ['Flat 402', 'GOM-402'], name: 'The Tehzeeb Nest' },
      { num: '501', roomIds: ['GOM-501'], name: 'Starlight Blue PentHouse' }
    ];

    window._blossomStatusCache = {
      repDate,
      bks: bks || [],
      paidMap,
      flatStatusMap,
      units
    };

    renderBlossomStatusModalUI(repDate);

  } catch (err) {
    console.error('Error fetching Blossom status data:', err);
    modal.innerHTML = `
      <div class="modal-box" style="max-width:520px;padding:24px;border-radius:16px;">
        <button class="modal-close" onclick="document.getElementById('blossomStatusModalOverlay').remove()">✕</button>
        <h3 style="color:#DC2626;margin:0 0 8px;">⚠️ Could not load status</h3>
        <p style="font-size:13px;color:#64748B;line-height:1.5;">${escapeHtml(err.message || String(err))}</p>
      </div>
    `;
  }
}

function computeBlossomUnitDetails() {
  const cache = window._blossomStatusCache;
  if (!cache) return { items: [], totalPending: 0, totalPaid: 0, pendingCount: 0, paidCount: 0, vacantCount: 0 };
  const { repDate, bks, paidMap, units } = cache;

  const items = [];
  let totalPending = 0;
  let totalPaid = 0;
  let pendingCount = 0;
  let paidCount = 0;
  let vacantCount = 0;

  units.forEach(u => {
    // Only bookings that are ACTUALLY ACTIVE on repDate:
    // 1) Guest check_in is on repDate (whether multi-day stay or day-stay where check_in === check_out === repDate)
    // 2) OR Guest checked in before repDate AND check_out is strictly after repDate (overnight staying guest)
    // Guests where check_in < repDate AND check_out <= repDate have ALREADY CHECKED OUT today morning/earlier,
    // so the flat is VACANT today!
    const roomBks = bks.filter(b => {
      if (!u.roomIds.includes(b.room_id)) return false;
      if (b.check_in === repDate) return true;
      if (b.check_in < repDate && b.check_out > repDate) return true;
      return false;
    });

    roomBks.sort((a, b) => {
      const aPri = a.check_in === repDate ? 2 : (a.check_out > repDate ? 1 : 0);
      const bPri = b.check_in === repDate ? 2 : (b.check_out > repDate ? 1 : 0);
      return bPri - aPri;
    });

    const activeBk = roomBks[0];
    if (!activeBk) {
      vacantCount++;
      items.push({
        num: u.num,
        isVacant: true,
        guestName: '',
        total: 0,
        paid: 0,
        pending: 0,
        isInfluencer: false
      });
      return;
    }

    let gName = (activeBk.guest_name || '').trim();
    const isInfluencer = activeBk.is_review_booking || /\binfluencer\b/i.test(gName) || /\binfluencer\b/i.test(activeBk.notes || '');
    if (isInfluencer && !/\(influencer\)/i.test(gName)) {
      const cleanBase = gName.replace(/\s*\(?\s*influencer\s*\)?/i, '').trim();
      gName = cleanBase ? `${cleanBase} (Influencer)` : 'Influencer';
    }

    const total = activeBk.total_amount || 0;
    let paid = paidMap[activeBk.booking_id] || 0;

    if (activeBk.payment_status === 'Paid' && paid < total) {
      paid = total;
    } else if (activeBk.payment_status === 'Unpaid' && paid === 0) {
      paid = 0;
    }

    const pending = Math.max(0, total - paid);

    if (pending > 0) {
      pendingCount++;
      totalPending += pending;
    } else if (total > 0) {
      paidCount++;
      totalPaid += total;
    }

    items.push({
      num: u.num,
      isVacant: false,
      guestName: gName,
      total,
      paid,
      pending,
      isInfluencer
    });
  });

  return { items, totalPending, totalPaid, pendingCount, paidCount, vacantCount };
}

function generateBlossomStatusText(includeTags, vacantLabel, includeVillas, useRedEmoji = true) {
  const cache = window._blossomStatusCache;
  if (!cache) return '';
  const { repDate, bks, paidMap } = cache;
  const { items } = computeBlossomUnitDetails();

  const lines = [];
  lines.push('📋 UPDATED BOOKING STATUS\n');

  items.forEach(item => {
    if (item.isVacant) {
      lines.push(`${item.num} – ${vacantLabel || 'Khali'}`);
      return;
    }

    const fmtTotal = '₹' + item.total.toLocaleString('en-IN');
    const fmtPending = '₹' + item.pending.toLocaleString('en-IN');

    if (item.pending === 0 && item.total > 0) {
      // 0 pending means fully paid -> marked with ✅
      lines.push(`${item.num} – ${item.guestName} | ${fmtTotal} / ₹0 ✅`);
    } else {
      // Pending money to collect -> marked with 🔴 (Red dot highlights who owes money)
      const redMarker = useRedEmoji ? ' 🔴' : '';
      lines.push(`${item.num} – ${item.guestName} | ${fmtTotal} / ${fmtPending}${redMarker}`);
    }
  });

  if (includeVillas) {
    lines.push('\n🏡 VILLAS & ESTATES');
    const villaUnits = [
      { num: 'VIL-101', name: 'Gomti Grand Villa' },
      { num: 'VIL-102', name: 'Royal White House' },
      { num: 'VIL-103', name: 'The Pink House' },
      { num: 'VIL-104', name: 'The Green House' },
      { num: 'VIL-105', name: 'The Yellow House' },
      { num: 'VIL-106', name: 'Green Forest' },
      { num: 'VIL-107', name: 'The Velvet House' },
      { num: 'VIL-108', name: 'Pink Paradise' },
      { num: 'LUL-101', name: 'The Luxe Haven' }
    ];
    villaUnits.forEach(v => {
      const vbk = bks.find(b => {
        if (b.room_id !== v.num) return false;
        if (b.check_in === repDate) return true;
        if (b.check_in < repDate && b.check_out > repDate) return true;
        return false;
      });
      if (!vbk) {
        lines.push(`${v.num} – ${vacantLabel || 'Khali'}`);
      } else {
        const vTot = vbk.total_amount || 0;
        let vPaid = paidMap[vbk.booking_id] || 0;
        if (vbk.payment_status === 'Paid' && vPaid < vTot) vPaid = vTot;
        const vPending = Math.max(0, vTot - vPaid);
        if (vPending === 0 && vTot > 0) {
          lines.push(`${v.num} – ${vbk.guest_name} | ₹${vTot.toLocaleString('en-IN')} / ₹0 ✅`);
        } else {
          const redMarker = useRedEmoji ? ' 🔴' : '';
          lines.push(`${v.num} – ${vbk.guest_name} | ₹${vTot.toLocaleString('en-IN')} / ₹${vPending.toLocaleString('en-IN')}${redMarker}`);
        }
      }
    });
  }

  return lines.join('\n');
}

function renderBlossomStatusModalUI(repDate) {
  const modal = document.getElementById('blossomStatusModalOverlay');
  if (!modal) return;

  const s = window._blossomStatusSettings;
  const initialText = generateBlossomStatusText(s.includeTags, s.vacantLabel, s.includeVillas, s.useRedEmoji);
  const { items, totalPending, totalPaid, pendingCount, paidCount } = computeBlossomUnitDetails();

  const dateFormatted = new Date(repDate).toLocaleDateString('en-IN', {
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric'
  });

  // Generate visual cards: RED for pending payments, GREEN for paid, GRAY for Khali
  const visualCardsHtml = items.map(it => {
    if (it.isVacant) {
      return `
        <div style="background:#F8FAFC;border:1.5px dashed #CBD5E1;border-radius:10px;padding:8px 12px;display:flex;align-items:center;justify-content:space-between;">
          <div style="font-weight:800;font-size:12.5px;color:#64748B;">Flat ${it.num}</div>
          <span style="background:#E2E8F0;color:#475569;font-size:11px;font-weight:800;padding:2px 8px;border-radius:8px;">${s.vacantLabel || 'Khali'}</span>
        </div>
      `;
    }
    if (it.pending > 0) {
      // 🔴 RED HIGHLIGHT: GUEST SE PAISA LENA HAI
      return `
        <div style="background:#FEF2F2;border:2px solid #EF4444;border-radius:10px;padding:8px 12px;display:flex;align-items:center;justify-content:space-between;box-shadow:0 1px 4px rgba(239,68,68,0.12);">
          <div>
            <div style="font-weight:900;font-size:13px;color:#991B1B;display:flex;align-items:center;gap:6px;">
              <span>Flat ${it.num} – ${escapeHtml(it.guestName)}</span>
              ${it.isInfluencer ? '<span style="background:#6366F1;color:#fff;font-size:9.5px;font-weight:800;padding:1px 6px;border-radius:6px;">Influencer</span>' : ''}
            </div>
            <div style="font-size:11px;color:#B91C1C;font-weight:600;margin-top:1px;">
              Total: ₹${it.total.toLocaleString('en-IN')} • Paid: ₹${it.paid.toLocaleString('en-IN')}
            </div>
          </div>
          <div style="text-align:right;">
            <span style="background:#EF4444;color:#FFFFFF;font-size:11.5px;font-weight:900;padding:3px 9px;border-radius:8px;display:inline-block;letter-spacing:0.3px;">
              ₹${it.pending.toLocaleString('en-IN')} LENA HAI 🔴
            </span>
          </div>
        </div>
      `;
    } else {
      // 🟢 GREEN HIGHLIGHT: FULLY PAID
      return `
        <div style="background:#F0FDF4;border:1.5px solid #22C55E;border-radius:10px;padding:8px 12px;display:flex;align-items:center;justify-content:space-between;">
          <div>
            <div style="font-weight:800;font-size:12.5px;color:#166534;display:flex;align-items:center;gap:6px;">
              <span>Flat ${it.num} – ${escapeHtml(it.guestName)}</span>
              ${it.isInfluencer ? '<span style="background:#6366F1;color:#fff;font-size:9.5px;font-weight:800;padding:1px 6px;border-radius:6px;">Influencer</span>' : ''}
            </div>
            <div style="font-size:11px;color:#15803D;font-weight:500;margin-top:1px;">
              Total: ₹${it.total.toLocaleString('en-IN')} • Full Paid
            </div>
          </div>
          <span style="background:#16A34A;color:#FFFFFF;font-size:11px;font-weight:800;padding:2px 8px;border-radius:8px;">
            ₹0 DUE ✅
          </span>
        </div>
      `;
    }
  }).join('');

  modal.innerHTML = `
    <div class="modal-box" style="max-width:720px;width:95%;max-height:92vh;overflow-y:auto;padding:24px 26px;border-radius:20px;box-shadow:0 24px 50px rgba(0,0,0,0.3);background:var(--card,#ffffff);border:1px solid var(--border,#E2E8F0);">
      
      <!-- Top Header -->
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:8px;position:relative;">
        <div style="display:flex;align-items:center;gap:10px;flex:1;min-width:0;">
          <div style="width:40px;height:40px;border-radius:12px;background:#25D366;color:#ffffff;display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0;box-shadow:0 3px 10px rgba(37,211,102,0.35);">
            📋
          </div>
          <div style="min-width:0;flex:1;">
            <h2 style="margin:0;font-size:16px;font-weight:900;color:var(--text,#0F172A);letter-spacing:-0.2px;line-height:1.2;">
              WhatsApp Booking Status
            </h2>
            <div style="font-size:11.5px;color:var(--muted,#64748B);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              Blossom Skyline (101–501) • ${dateFormatted}
            </div>
          </div>
        </div>

        <!-- Action / Close area: Clear separated layout so X never overlaps! -->
        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
          <button type="button" onclick="window.copyBlossomStatusText()" style="background:#25D366;color:#ffffff;border:none;padding:6px 12px;border-radius:10px;font-size:11.5px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:4px;box-shadow:0 2px 6px rgba(37,211,102,0.3);white-space:nowrap;letter-spacing:0.3px;">
            📋 1-Click Copy
          </button>
          <button type="button" onclick="document.getElementById('blossomStatusModalOverlay').remove()" style="width:30px;height:30px;border-radius:50%;background:#F1F5F9;color:#64748B;border:1px solid #E2E8F0;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:bold;flex-shrink:0;padding:0;line-height:1;" title="Close">✕</button>
        </div>
      </div>

      <!-- 🔴 EXECUTIVE HIGHLIGHT BANNER: RED FOR PENDING DUES -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">
        <div style="background:#FEF2F2;border:2px solid #EF4444;border-radius:12px;padding:12px 14px;box-shadow:0 2px 6px rgba(239,68,68,0.12);">
          <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:#991B1B;letter-spacing:0.5px;display:flex;align-items:center;gap:5px;">
            <span>🔴</span> <span>Total Paisa Lena Hai (Pending):</span>
          </div>
          <div style="font-size:20px;font-weight:900;color:#DC2626;margin-top:3px;">
            ₹${totalPending.toLocaleString('en-IN')}
          </div>
          <div style="font-size:11px;font-weight:700;color:#B91C1C;margin-top:1px;">
            ${pendingCount} Guests se payment lena baaki hai
          </div>
        </div>

        <div style="background:#F0FDF4;border:1.5px solid #22C55E;border-radius:12px;padding:12px 14px;">
          <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:#166534;letter-spacing:0.5px;display:flex;align-items:center;gap:5px;">
            <span>🟢</span> <span>Total Fully Paid:</span>
          </div>
          <div style="font-size:20px;font-weight:900;color:#16A34A;margin-top:3px;">
            ₹${totalPaid.toLocaleString('en-IN')}
          </div>
          <div style="font-size:11px;font-weight:700;color:#15803D;margin-top:1px;">
            ${paidCount} Guests poora pay kar chuke hain ✅
          </div>
        </div>
      </div>

      <!-- 🔴 VISUAL LIST OF FLATS: RED HIGHLIGHT FOR WHO OWES MONEY -->
      <div style="margin-bottom:14px;">
        <div style="font-size:11.5px;font-weight:800;color:var(--text,#334155);text-transform:uppercase;margin-bottom:8px;letter-spacing:0.5px;display:flex;justify-content:space-between;align-items:center;">
          <span>Flat-by-Flat Payment Status:</span>
          <span style="font-size:11px;color:#DC2626;font-weight:800;">🔴 Red = Paisa Lena Hai</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(280px, 1fr));gap:8px;">
          ${visualCardsHtml}
        </div>
      </div>

      <!-- Controls bar: Date & Filters -->
      <div style="background:var(--bg,#F8FAFC);border:1px solid var(--border,#E2E8F0);padding:10px 14px;border-radius:12px;margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <div style="display:flex;align-items:center;gap:8px;">
          <label style="font-size:12px;font-weight:700;color:var(--text,#334155);">📅 Date:</label>
          <input type="date" value="${repDate}" onchange="openBlossomSkylineDailyStatusModal(this.value)" style="padding:4px 10px;font-size:12.5px;border-radius:8px;border:1px solid #CBD5E1;background:#fff;font-weight:600;color:var(--text,#0F172A);">
        </div>
        <div style="display:flex;align-items:center;gap:14px;font-size:11.5px;font-weight:600;color:var(--text,#334155);flex-wrap:wrap;">
          <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;" title="Include 🔴 Red circle emoji on pending lines">
            <input type="checkbox" id="chkBlossomRedEmoji" ${s.useRedEmoji ? 'checked' : ''} onchange="window.updateBlossomStatusText()">
            <span>🔴 Red Marker</span>
          </label>
          <div style="display:inline-flex;align-items:center;gap:4px;">
            <span style="font-size:11px;color:var(--muted,#64748B);">Vacant text:</span>
            <select id="selBlossomVacant" onchange="window.updateBlossomStatusText()" style="padding:3px 8px;font-size:11.5px;font-weight:700;border-radius:6px;border:1px solid #CBD5E1;background:#fff;color:var(--text,#0F172A);">
              <option value="Khali" ${s.vacantLabel === 'Khali' ? 'selected' : ''}>Khali</option>
              <option value="Not Booked" ${s.vacantLabel === 'Not Booked' ? 'selected' : ''}>Not Booked</option>
            </select>
          </div>
          <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
            <input type="checkbox" id="chkBlossomVillas" ${s.includeVillas ? 'checked' : ''} onchange="window.updateBlossomStatusText()">
            <span>+ Villas</span>
          </label>
        </div>
      </div>

      <!-- Textarea with Live WhatsApp Message -->
      <div style="position:relative;margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
          <label style="font-size:11px;font-weight:800;color:var(--muted,#64748B);text-transform:uppercase;">
            WhatsApp Formatted Message (Editable):
          </label>
        </div>
        <textarea id="blossomStatusText" rows="11" style="width:100%;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:13px;line-height:1.55;padding:12px 14px;border-radius:12px;border:1.5px solid var(--border,#CBD5E1);background:#FFFFFF;color:#0F172A;resize:vertical;box-sizing:border-box;box-shadow:inset 0 1px 3px rgba(0,0,0,0.05);">${initialText}</textarea>
      </div>

      <!-- Quick Text helper chips -->
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:16px;">
        <span style="font-size:11px;font-weight:700;color:var(--muted,#64748B);margin-right:2px;">Quick Insert:</span>
        <button type="button" class="btn-sm" onclick="window.insertBlossomSnippet(' 🔴')" style="background:#FEF2F2;border:1px solid #FECACA;color:#DC2626;padding:3px 10px;border-radius:14px;font-size:11px;font-weight:800;cursor:pointer;" title="Mark pending red">
          + 🔴 Paisa Lena Hai
        </button>
        <button type="button" class="btn-sm" onclick="window.insertBlossomSnippet(' | ₹0 ✅')" style="background:#ECFDF5;border:1px solid #A7F3D0;color:#047857;padding:3px 10px;border-radius:14px;font-size:11px;font-weight:700;cursor:pointer;">
          + ₹0 ✅ (Fully Paid)
        </button>
        <button type="button" class="btn-sm" onclick="window.insertBlossomSnippet(' – Khali')" style="background:#F1F5F9;border:1px solid #CBD5E1;color:#475569;padding:3px 10px;border-radius:14px;font-size:11px;font-weight:700;cursor:pointer;">
          + Khali
        </button>
        <button type="button" class="btn-sm" onclick="window.insertBlossomSnippet(' (Influencer)')" style="background:#EEF2FF;border:1px solid #C7D2FE;color:#4338CA;padding:3px 10px;border-radius:14px;font-size:11px;font-weight:700;cursor:pointer;">
          + (Influencer)
        </button>
      </div>

      <!-- Action Footer -->
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;padding-top:12px;border-top:1px solid var(--border,#E2E8F0);">
        <div style="font-size:11.5px;color:var(--muted,#64748B);">
          💡 Single-click: <strong>Copy Message</strong> karke direct WhatsApp mein paste karein
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <button type="button" onclick="window.copyBlossomStatusText()" id="btnCopyBlossomStatus" style="background:linear-gradient(135deg, #25D366 0%, #128C7E 100%);color:#ffffff;border:none;padding:10px 24px;border-radius:10px;font-size:13.5px;font-weight:800;display:inline-flex;align-items:center;gap:8px;cursor:pointer;box-shadow:0 3px 12px rgba(37,211,102,0.4);transition:all 0.15s ease;">
            📋 Copy Message
          </button>
          <button type="button" onclick="window.openWhatsAppWebBlossom()" style="background:#0F172A;color:#ffffff;border:none;padding:10px 18px;border-radius:10px;font-size:13px;font-weight:700;display:inline-flex;align-items:center;gap:6px;cursor:pointer;box-shadow:0 2px 6px rgba(15,23,42,0.2);">
            💬 WhatsApp Web ➔
          </button>
          <button type="button" class="outline" onclick="document.getElementById('blossomStatusModalOverlay').remove()" style="padding:10px 16px;border-radius:10px;font-size:12.5px;font-weight:600;border:1px solid #CBD5E1;background:#fff;color:#475569;cursor:pointer;">
            Close
          </button>
        </div>
      </div>
    </div>
  `;
}

window.updateBlossomStatusText = function() {
  const chkRed = document.getElementById('chkBlossomRedEmoji');
  const selVacant = document.getElementById('selBlossomVacant');
  const chkVillas = document.getElementById('chkBlossomVillas');
  const txt = document.getElementById('blossomStatusText');
  if (!txt) return;

  const s = window._blossomStatusSettings;
  s.includeTags = false;
  s.useRedEmoji = chkRed ? chkRed.checked : true;
  s.vacantLabel = selVacant ? selVacant.value : 'Khali';
  s.includeVillas = chkVillas ? chkVillas.checked : true;

  txt.value = generateBlossomStatusText(false, s.vacantLabel, s.includeVillas, s.useRedEmoji);
};

window.insertBlossomSnippet = function(snippet) {
  const txt = document.getElementById('blossomStatusText');
  if (!txt) return;
  const start = txt.selectionStart || txt.value.length;
  const end = txt.selectionEnd || txt.value.length;
  const val = txt.value;
  txt.value = val.substring(0, start) + snippet + val.substring(end);
  txt.focus();
  txt.setSelectionRange(start + snippet.length, start + snippet.length);
};

window.copyBlossomStatusText = async function() {
  const txt = document.getElementById('blossomStatusText');
  const btn = document.getElementById('btnCopyBlossomStatus');
  if (!txt) return;

  try {
    await navigator.clipboard.writeText(txt.value);
    if (navigator.vibrate) navigator.vibrate(50);
    if (btn) {
      const oldHtml = btn.innerHTML;
      btn.innerHTML = '✅ Copied to Clipboard!';
      btn.style.background = '#059669';
      setTimeout(() => {
        btn.innerHTML = oldHtml;
        btn.style.background = '#25D366';
      }, 2500);
    }
    if (window.fsn && typeof window.fsn.success === 'function') {
      window.fsn.success('Copied!', 'WhatsApp Booking Status copied. Paste into Booking Data group!');
    }
  } catch (e) {
    txt.select();
    document.execCommand('copy');
    if (window.fsn) window.fsn.info('Copied', 'Text selected & copied.');
  }
};

window.openWhatsAppWebBlossom = function() {
  const txt = document.getElementById('blossomStatusText');
  const text = txt ? txt.value : '';
  window.copyBlossomStatusText();
  // Open WhatsApp Web
  window.open('https://web.whatsapp.com', '_blank');
};

window.openBlossomSkylineDailyStatusModal = openBlossomSkylineDailyStatusModal;

// ═══════════════════════════════════════════════════════════════════════════════
// 🖨️ CARETAKER DAILY A4 DESK SHEET & ROOM OCCUPANCY REPORT (SHRINK-TO-FIT A4)
// ═══════════════════════════════════════════════════════════════════════════════
// Designed specifically for reception & caretaker desk pinning:
// Fits ALL 20 properties onto EXACTLY 1 single A4 sheet without page-2 overflow.
// Required columns: Flat Name | Guest Name | Mobile No | Total Booking Amt | Paid Amt | Pending Payment | Total Guest
// ═══════════════════════════════════════════════════════════════════════════════

window._caretakerDeskCache = null;
window._caretakerDeskFilter = 'all';

function formatDeskFlatName(r) {
  if (!r) return 'Unknown Flat';
  const nick = (r.nickname || r.property_name || r.room_id || '').trim();
  const unit = (r.unit_no || '').trim();
  if (!unit || nick.toLowerCase().includes(unit.toLowerCase())) return nick;
  return `${nick} (${unit})`;
}

async function openCaretakerDeskSheetModal(targetDate) {
  const today = new Date().toISOString().slice(0, 10);
  const repDate = targetDate || window._dailyReportDate || today;

  let modal = document.getElementById('caretakerDeskSheetModalOverlay');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'caretakerDeskSheetModalOverlay';
    modal.className = 'modal-overlay';
    document.body.appendChild(modal);
  }
  modal.onclick = e => { if (e.target === modal) modal.remove(); };
  modal.style.display = 'flex';
  modal.innerHTML = `
    <div class="modal-box" style="max-width:960px;width:95%;padding:28px;border-radius:18px;box-shadow:0 25px 60px rgba(0,0,0,0.3);background:var(--card,#ffffff);">
      <div style="display:flex;align-items:center;gap:14px;">
        <div style="width:28px;height:28px;border:3px solid #CBD5E1;border-top-color:#D97706;border-radius:50%;animation:spin 0.8s linear infinite;"></div>
        <div>
          <div style="font-size:16px;font-weight:800;color:var(--text,#0F172A);">Loading Caretaker Desk Sheet...</div>
          <div style="font-size:12px;color:var(--muted,#64748B);margin-top:2px;">Analyzing live room occupancy, guests, dues & payments for ${repDate}</div>
        </div>
      </div>
    </div>
  `;

  try {
    const [
      { data: bks, error: bksErr },
      { data: pays, error: paysErr },
      { data: rooms, error: roomsErr },
      { data: flatsStatus, error: statusErr }
    ] = await Promise.all([
      sb.from('guest_register')
        .select('*')
        .lte('check_in', repDate)
        .gte('check_out', repDate)
        .eq('is_cancelled', false),
      sb.from('payment_history')
        .select('booking_id, amount')
        .neq('verification_status', 'rejected'),
      sb.from('rooms')
        .select('room_id, unit_no, nickname, property_name, building_name, rent_per_night, caretaker_name, caretaker_phone, bookable')
        .order('room_id'),
      sb.from('flats_status')
        .select('*')
    ]);

    if (bksErr) console.warn('guest_register error:', bksErr);
    if (paysErr) console.warn('payment_history error:', paysErr);
    if (roomsErr) console.warn('rooms error:', roomsErr);

    const paidMap = {};
    (pays || []).forEach(p => {
      paidMap[p.booking_id] = (paidMap[p.booking_id] || 0) + (Number(p.amount) || 0);
    });

    const statusMap = {};
    (flatsStatus || []).forEach(f => {
      statusMap[f.room_id] = f;
    });

    // Custom logical ordering: Blossom Skyline 101–502, then Golf City, then Villas
    const allRooms = (rooms || []).slice();
    allRooms.sort((a, b) => {
      const getPriority = r => {
        const id = (r.room_id || '').toUpperCase();
        if (id.startsWith('GOM-') || id === 'FLAT 402') return 10;
        if (id.startsWith('LUL-')) return 20;
        if (id.startsWith('VIL-')) return 30;
        return 40;
      };
      const priA = getPriority(a);
      const priB = getPriority(b);
      if (priA !== priB) return priA - priB;
      return (a.room_id || '').localeCompare(b.room_id || '');
    });

    window._caretakerDeskCache = {
      repDate,
      rooms: allRooms,
      bks: bks || [],
      paidMap,
      statusMap
    };

    renderCaretakerDeskModalUI(repDate);

  } catch (err) {
    console.error('Error fetching Caretaker desk sheet data:', err);
    modal.innerHTML = `
      <div class="modal-box" style="max-width:540px;padding:24px;border-radius:16px;">
        <button class="modal-close" onclick="document.getElementById('caretakerDeskSheetModalOverlay').remove()">✕</button>
        <h3 style="color:#DC2626;margin:0 0 8px;">⚠️ Could not load desk sheet</h3>
        <p style="font-size:13px;color:#64748B;line-height:1.5;">${escapeHtml(err.message || String(err))}</p>
        <button class="btn-sm" onclick="openCaretakerDeskSheetModal('${repDate}')" style="margin-top:14px;background:#0F172A;color:#fff;">🔄 Retry</button>
      </div>
    `;
  }
}
window.openCaretakerDeskSheetModal = openCaretakerDeskSheetModal;

function computeCaretakerDeskItems() {
  const cache = window._caretakerDeskCache;
  if (!cache) return { items: [], totalPending: 0, totalPaid: 0, totalBookingAmt: 0, bookedCount: 0, vacantCount: 0, blockedCount: 0, checkoutTodayCount: 0 };

  const { repDate, rooms, bks, paidMap, statusMap } = cache;
  const items = [];
  let totalPending = 0;
  let totalPaid = 0;
  let totalBookingAmt = 0;
  let bookedCount = 0;
  let vacantCount = 0;
  let blockedCount = 0;
  let checkoutTodayCount = 0;

  rooms.forEach((r, idx) => {
    // Match bookings for this room (handles GOM-402 / Flat 402 aliases)
    const roomBks = bks.filter(b => {
      if (b.is_cancelled) return false;
      if (b.room_id === r.room_id) return true;
      if ((r.room_id === 'Flat 402' || r.room_id === 'GOM-402') && (b.room_id === 'Flat 402' || b.room_id === 'GOM-402')) return true;
      if (r.unit_no && b.room_id === r.unit_no) return true;
      return false;
    });

    // Check active stay vs checkout
    const inStay = roomBks.filter(b => b.check_in === repDate || (b.check_in < repDate && b.check_out > repDate));
    const outToday = roomBks.filter(b => b.check_in < repDate && b.check_out === repDate);

    // Prioritize real guest bookings over 'Blocked Slot' if multiple exist
    inStay.sort((a, b) => {
      const aBlocked = /blocked/i.test(a.guest_name || '');
      const bBlocked = /blocked/i.test(b.guest_name || '');
      if (aBlocked !== bBlocked) return aBlocked ? 1 : -1;
      return (b.total_amount || 0) - (a.total_amount || 0);
    });

    let activeBk = inStay[0];
    let isOutTodayOnly = false;
    let turnoverNote = '';

    if (activeBk && outToday.length > 0) {
      turnoverNote = `Turnover: Prev (${outToday[0].guest_name || 'Guest'}) checkout today`;
    } else if (!activeBk && outToday.length > 0) {
      activeBk = outToday[0];
      isOutTodayOnly = true;
      checkoutTodayCount++;
    }

    const flatSt = statusMap[r.room_id];
    const isMaintenance = flatSt && (flatSt.status === 'Maintenance' || flatSt.status === 'Blocked');
    const flatTitle = formatDeskFlatName(r);

    if (!activeBk) {
      if (isMaintenance) {
        blockedCount++;
        items.push({
          idx: idx + 1,
          roomId: r.room_id,
          flatName: flatTitle,
          status: 'Blocked',
          statusBadge: '🔒 Blocked',
          guestName: '🔒 Maintenance / Blocked',
          mobile: '—',
          totalAmt: 0,
          paidAmt: 0,
          pendingAmt: 0,
          totalGuest: '—',
          dates: 'Under Maintenance',
          isVacant: false,
          isBlocked: true,
          caretaker: r.caretaker_name || 'Staff'
        });
      } else {
        vacantCount++;
        items.push({
          idx: idx + 1,
          roomId: r.room_id,
          flatName: flatTitle,
          status: 'Khali',
          statusBadge: '🟢 KHALI (Available)',
          guestName: '— KHALI —',
          mobile: '—',
          totalAmt: 0,
          paidAmt: 0,
          pendingAmt: 0,
          totalGuest: '—',
          dates: 'Ready for Guest',
          isVacant: true,
          isBlocked: false,
          caretaker: r.caretaker_name || 'Staff'
        });
      }
      return;
    }

    const isBlocked = /blocked/i.test(activeBk.guest_name || '');
    if (isBlocked) {
      blockedCount++;
    } else {
      bookedCount++;
    }

    let gName = (activeBk.guest_name || 'Guest').trim();
    const isInfluencer = activeBk.is_review_booking || /\binfluencer\b/i.test(gName) || /\binfluencer\b/i.test(activeBk.notes || '');
    if (isInfluencer && !/\(influencer\)/i.test(gName)) {
      const cleanBase = gName.replace(/\s*\(?\s*influencer\s*\)?/i, '').trim();
      gName = cleanBase ? `${cleanBase} (Influencer)` : 'Influencer';
    }

    const total = Number(activeBk.total_amount) || 0;
    let paid = paidMap[activeBk.booking_id];
    if (paid === undefined) {
      paid = activeBk.payment_status === 'Paid' ? total : 0;
    }
    if (activeBk.payment_status === 'Paid' && paid < total) {
      paid = total;
    } else if (activeBk.payment_status === 'Unpaid' && paid === 0) {
      paid = 0;
    }

    const pending = Math.max(0, total - paid);

    if (pending > 0) totalPending += pending;
    totalPaid += paid;
    totalBookingAmt += total;

    let statusText = 'Booked';
    let statusBadge = '🔴 Booked';

    if (isBlocked) {
      statusText = 'Blocked';
      statusBadge = '🔒 Blocked Slot';
    } else if (isOutTodayOnly) {
      statusText = 'Out Today';
      statusBadge = '🟡 Out Today (11:00 AM)';
    } else if (activeBk.check_in === repDate) {
      statusText = 'In Today';
      statusBadge = '🔵 Check-in Today';
    }

    const phoneRaw = (activeBk.phone || activeBk.guest_phone || '').trim();
    const cleanPhone = phoneRaw && phoneRaw !== '—' ? phoneRaw : '—';
    const guestCount = activeBk.guests || activeBk.adults || activeBk.num_guests || 2;

    const inDate = activeBk.check_in ? new Date(activeBk.check_in).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '—';
    const outDate = activeBk.check_out ? new Date(activeBk.check_out).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '—';
    const stayDates = `${inDate} – ${outDate}${turnoverNote ? ` (${turnoverNote})` : ''}`;

    items.push({
      idx: idx + 1,
      bookingId: activeBk.booking_id,
      roomId: r.room_id,
      flatName: flatTitle,
      status: statusText,
      statusBadge,
      guestName: gName,
      mobile: cleanPhone,
      totalAmt: total,
      paidAmt: paid,
      pendingAmt: pending,
      totalGuest: guestCount,
      dates: stayDates,
      isVacant: false,
      isBlocked,
      isOutTodayOnly,
      isInToday: activeBk.check_in === repDate,
      caretaker: r.caretaker_name || 'Staff'
    });
  });

  return {
    items,
    totalPending,
    totalPaid,
    totalBookingAmt,
    bookedCount,
    vacantCount,
    blockedCount,
    checkoutTodayCount
  };
}

function renderCaretakerDeskModalUI(repDate) {
  const modal = document.getElementById('caretakerDeskSheetModalOverlay');
  if (!modal) return;

  const {
    items,
    totalPending,
    totalPaid,
    totalBookingAmt,
    bookedCount,
    vacantCount,
    blockedCount,
    checkoutTodayCount
  } = computeCaretakerDeskItems();

  const dObj = new Date(repDate);
  const dateFormatted = dObj.toLocaleDateString('en-IN', {
    weekday: 'long', day: '2-digit', month: 'short', year: 'numeric'
  });

  const prevDate = new Date(dObj.getTime() - 86400000).toISOString().slice(0, 10);
  const nextDate = new Date(dObj.getTime() + 86400000).toISOString().slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);

  modal.innerHTML = `
    <div class="modal-box" style="max-width:1120px;width:96%;max-height:92vh;display:flex;flex-direction:column;padding:0;border-radius:18px;box-shadow:0 25px 60px rgba(0,0,0,0.35);background:var(--card,#ffffff);overflow:hidden;">
      
      <!-- Top Executive Header -->
      <div style="background:linear-gradient(135deg, #0F172A 0%, #1E293B 100%);color:#FFFFFF;padding:18px 24px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;border-bottom:3px solid #D97706;">
        <div style="display:flex;align-items:center;gap:12px;">
          <div style="width:42px;height:42px;border-radius:12px;background:rgba(217,119,6,0.18);border:1.5px solid #D97706;display:flex;align-items:center;justify-content:center;font-size:22px;">
            🖨️
          </div>
          <div>
            <div style="display:flex;align-items:center;gap:8px;">
              <h2 style="font-size:17px;font-weight:800;color:#FFFFFF;margin:0;letter-spacing:-0.2px;">Caretaker Daily Desk Sheet (A4 Single-Page Print)</h2>
              <span style="background:#D97706;color:#FFF;font-size:10px;font-weight:800;padding:2px 8px;border-radius:12px;text-transform:uppercase;letter-spacing:0.8px;">20 Homestays</span>
            </div>
            <div style="font-size:12px;color:#94A3B8;margin-top:2px;">
              Front desk room occupancy, guest contacts, booking amount & pending collection dues for <strong>${dateFormatted}</strong>
            </div>
          </div>
        </div>

        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <!-- Date Navigator -->
          <div style="display:flex;align-items:center;background:rgba(255,255,255,0.08);padding:3px 5px;border-radius:10px;border:1px solid rgba(255,255,255,0.12);">
            <button onclick="openCaretakerDeskSheetModal('${prevDate}')" class="btn-sm" style="background:transparent;border:none;color:#FFF;padding:5px 9px;cursor:pointer;font-size:12px;" title="Previous Day">◀</button>
            <input type="date" value="${repDate}" onchange="openCaretakerDeskSheetModal(this.value)" style="background:#FFFFFF;color:#0F172A;border:none;border-radius:6px;padding:4px 8px;font-size:12px;font-weight:700;cursor:pointer;">
            <button onclick="openCaretakerDeskSheetModal('${today}')" class="btn-sm" style="background:rgba(255,255,255,0.15);border:none;color:#FFF;padding:4px 8px;margin:0 4px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;" title="Go to Today">Today</button>
            <button onclick="openCaretakerDeskSheetModal('${nextDate}')" class="btn-sm" style="background:transparent;border:none;color:#FFF;padding:5px 9px;cursor:pointer;font-size:12px;" title="Next Day">▶</button>
          </div>

          <!-- Print Buttons -->
          <button onclick="printCaretakerDeskSheet('portrait')" class="btn-sm" style="background:linear-gradient(135deg, #10B981 0%, #059669 100%);color:#FFF;border:none;padding:8px 14px;border-radius:9px;font-weight:800;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;box-shadow:0 2px 6px rgba(16,185,129,0.35);" title="Print exactly on 1 single A4 page (Zero overflow)">
            🖨️ Print 1-Page A4 (Portrait)
          </button>
          <button onclick="printCaretakerDeskSheet('landscape')" class="btn-sm" style="background:#334155;color:#FFF;border:none;padding:8px 12px;border-radius:9px;font-weight:700;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;" title="Print Wide View on A4 Landscape">
            📑 Landscape
          </button>
          <button onclick="copyCaretakerDeskWhatsApp('${repDate}')" id="caretakerWaCopyBtn" class="btn-sm" style="background:#25D366;color:#FFF;border:none;padding:8px 12px;border-radius:9px;font-weight:700;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;" title="Copy clean WhatsApp summary for Caretakers group">
            📋 Copy WA
          </button>
          <button onclick="exportCaretakerDeskCSV('${repDate}')" class="btn-sm" style="background:#0284C7;color:#FFF;border:none;padding:8px 12px;border-radius:9px;font-weight:700;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;" title="Export CSV for Excel">
            📥 CSV
          </button>
          <button onclick="document.getElementById('caretakerDeskSheetModalOverlay').remove()" class="btn-sm" style="background:#EF4444;color:#FFF;border:none;padding:8px 12px;border-radius:9px;font-weight:800;font-size:12px;cursor:pointer;" title="Close Modal (ESC)">
            ✕
          </button>
        </div>
      </div>

      <!-- KPI Summary Banner -->
      <div style="background:#F8FAFC;padding:12px 24px;border-bottom:1px solid #E2E8F0;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
          <div style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:8px;padding:6px 12px;display:flex;align-items:center;gap:8px;">
            <span style="font-size:11px;color:#64748B;font-weight:700;text-transform:uppercase;">Total Flats:</span>
            <span style="font-size:13px;font-weight:800;color:#0F172A;">${items.length}</span>
          </div>
          <div style="background:#FEF2F2;border:1px solid #FECACA;border-radius:8px;padding:6px 12px;display:flex;align-items:center;gap:8px;">
            <span style="font-size:11px;color:#991B1B;font-weight:700;text-transform:uppercase;">🔴 Booked:</span>
            <span style="font-size:13px;font-weight:800;color:#DC2626;">${bookedCount}</span>
          </div>
          <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:8px;padding:6px 12px;display:flex;align-items:center;gap:8px;">
            <span style="font-size:11px;color:#166534;font-weight:700;text-transform:uppercase;">🟢 Khali / Available:</span>
            <span style="font-size:13px;font-weight:800;color:#15803D;">${vacantCount}</span>
          </div>
          ${checkoutTodayCount > 0 ? `
            <div style="background:#FEFCE8;border:1px solid #FEF08A;border-radius:8px;padding:6px 12px;display:flex;align-items:center;gap:8px;">
              <span style="font-size:11px;color:#854D0E;font-weight:700;text-transform:uppercase;">🟡 Out Today:</span>
              <span style="font-size:13px;font-weight:800;color:#A16207;">${checkoutTodayCount}</span>
            </div>
          ` : ''}
          ${blockedCount > 0 ? `
            <div style="background:#F1F5F9;border:1px solid #CBD5E1;border-radius:8px;padding:6px 12px;display:flex;align-items:center;gap:8px;">
              <span style="font-size:11px;color:#475569;font-weight:700;text-transform:uppercase;">🔒 Blocked:</span>
              <span style="font-size:13px;font-weight:800;color:#334155;">${blockedCount}</span>
            </div>
          ` : ''}
        </div>

        <!-- Collection Alert Badge -->
        <div style="background:${totalPending > 0 ? '#FEF2F2' : '#F0FDF4'};border:1.5px solid ${totalPending > 0 ? '#DC2626' : '#16A34A'};border-radius:9px;padding:6px 14px;display:flex;align-items:center;gap:10px;">
          <span style="font-size:11.5px;font-weight:800;color:${totalPending > 0 ? '#991B1B' : '#166534'};">
            ${totalPending > 0 ? '⚠️ PENDING COLLECTION DUE:' : '✅ ALL PAYMENTS CLEARED:'}
          </span>
          <span style="font-size:15px;font-weight:900;color:${totalPending > 0 ? '#B91C1C' : '#15803D'};">
            ₹${totalPending.toLocaleString('en-IN')}
          </span>
          <span style="font-size:11px;color:#64748B;">(Total Bookings: ₹${totalBookingAmt.toLocaleString('en-IN')})</span>
        </div>
      </div>

      <!-- Live Search & Filter Bar -->
      <div style="padding:10px 24px;background:#FFFFFF;border-bottom:1px solid #E2E8F0;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:6px;flex:1;max-width:360px;">
          <span style="font-size:14px;color:#94A3B8;">🔍</span>
          <input type="text" id="deskSheetSearchInput" placeholder="Quick search flat, guest name, or mobile..." oninput="filterCaretakerDeskTable(this.value, window._caretakerDeskFilter)" style="width:100%;padding:6px 10px;font-size:12.5px;border:1px solid #CBD5E1;border-radius:7px;background:#F8FAFC;">
        </div>

        <div style="display:flex;align-items:center;gap:6px;" id="deskSheetFilterPills">
          <button onclick="setDeskSheetFilter('all')" class="desk-filter-btn active" data-filter="all" style="padding:5px 12px;font-size:11.5px;font-weight:700;border-radius:6px;border:1px solid #0F172A;background:#0F172A;color:#FFF;cursor:pointer;">All (20)</button>
          <button onclick="setDeskSheetFilter('booked')" class="desk-filter-btn" data-filter="booked" style="padding:5px 12px;font-size:11.5px;font-weight:700;border-radius:6px;border:1px solid #CBD5E1;background:#FFF;color:#0F172A;cursor:pointer;">🔴 Booked (${bookedCount})</button>
          <button onclick="setDeskSheetFilter('khali')" class="desk-filter-btn" data-filter="khali" style="padding:5px 12px;font-size:11.5px;font-weight:700;border-radius:6px;border:1px solid #CBD5E1;background:#FFF;color:#0F172A;cursor:pointer;">🟢 Khali (${vacantCount})</button>
          <button onclick="setDeskSheetFilter('pending')" class="desk-filter-btn" data-filter="pending" style="padding:5px 12px;font-size:11.5px;font-weight:700;border-radius:6px;border:1px solid #CBD5E1;background:#FFF;color:#0F172A;cursor:pointer;">⚠️ Dues > 0</button>
        </div>
      </div>

      <!-- Scrollable Preview Table Container -->
      <div style="flex:1;overflow-y:auto;padding:16px 24px;background:#F8FAFC;" id="caretakerDeskTableContainer">
        <table style="width:100%;border-collapse:collapse;font-size:12px;background:#FFFFFF;border-radius:10px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.06);border:1px solid #E2E8F0;" id="caretakerDeskLiveTable">
          <thead>
            <tr style="background:#0F172A;color:#FFFFFF;text-align:left;">
              <th style="padding:8px 10px;font-size:11px;font-weight:800;width:40px;text-align:center;">#</th>
              <th style="padding:8px 10px;font-size:11px;font-weight:800;min-width:180px;">Flat Name</th>
              <th style="padding:8px 10px;font-size:11px;font-weight:800;width:110px;">Status</th>
              <th style="padding:8px 10px;font-size:11px;font-weight:800;min-width:160px;">Guest Name</th>
              <th style="padding:8px 10px;font-size:11px;font-weight:800;width:120px;">Mobile No</th>
              <th style="padding:8px 10px;font-size:11px;font-weight:800;width:110px;text-align:right;">Total Booking Amt</th>
              <th style="padding:8px 10px;font-size:11px;font-weight:800;width:95px;text-align:right;">Paid Amt</th>
              <th style="padding:8px 10px;font-size:11px;font-weight:800;width:115px;text-align:right;">Pending Payment</th>
              <th style="padding:8px 10px;font-size:11px;font-weight:800;width:80px;text-align:center;">Total Guest</th>
              <th style="padding:8px 10px;font-size:11px;font-weight:800;min-width:130px;">Stay Dates</th>
            </tr>
          </thead>
          <tbody id="caretakerDeskTableBody">
            ${items.map(it => {
              const isKhali = it.isVacant;
              const hasPending = it.pendingAmt > 0;
              const rowBg = isKhali ? '#F0FDF4' : (it.isBlocked ? '#F1F5F9' : '#FFFFFF');
              const statusPillBg = isKhali ? '#DCFCE7' : (it.isBlocked ? '#E2E8F0' : (it.isOutTodayOnly ? '#FEF9C3' : (it.isInToday ? '#DBEAFE' : '#FEE2E2')));
              const statusPillCol = isKhali ? '#15803D' : (it.isBlocked ? '#475569' : (it.isOutTodayOnly ? '#854D0E' : (it.isInToday ? '#1D4ED8' : '#991B1B')));

              return `
                <tr class="desk-row" data-khali="${isKhali}" data-pending="${hasPending}" data-status="${it.status.toLowerCase()}" style="background:${rowBg};border-bottom:1px solid #E2E8F0;transition:background 0.1s;">
                  <td style="padding:7px 10px;text-align:center;font-weight:700;color:#64748B;">${it.idx}</td>
                  <td style="padding:7px 10px;font-weight:800;color:#0F172A;">
                    ${escapeHtml(it.flatName)}
                  </td>
                  <td style="padding:7px 10px;">
                    <span style="display:inline-block;padding:2px 7px;border-radius:6px;font-size:10.5px;font-weight:800;background:${statusPillBg};color:${statusPillCol};white-space:nowrap;">
                      ${it.statusBadge}
                    </span>
                  </td>
                  <td style="padding:7px 10px;">
                    ${isKhali 
                      ? `<strong style="color:#15803D;letter-spacing:0.4px;">— KHALI —</strong>` 
                      : (it.isBlocked 
                        ? `<span style="color:#64748B;font-weight:700;">🔒 Blocked Slot</span>` 
                        : `<strong style="color:#0F172A;">${escapeHtml(it.guestName)}</strong>`)}
                  </td>
                  <td style="padding:7px 10px;white-space:nowrap;">
                    ${it.mobile && it.mobile !== '—' 
                      ? `<a href="tel:${it.mobile.replace(/[^0-9+]/g,'')}" style="color:#0284C7;text-decoration:none;font-weight:700;" title="Call Guest">${escapeHtml(it.mobile)}</a>`
                      : '<span style="color:#94A3B8;">—</span>'}
                  </td>
                  <td style="padding:7px 10px;text-align:right;font-weight:700;color:#0F172A;">
                    ${isKhali ? '<span style="color:#94A3B8;">—</span>' : `₹${it.totalAmt.toLocaleString('en-IN')}`}
                  </td>
                  <td style="padding:7px 10px;text-align:right;font-weight:700;color:#15803D;">
                    ${isKhali ? '<span style="color:#94A3B8;">—</span>' : `₹${it.paidAmt.toLocaleString('en-IN')}`}
                  </td>
                  <td style="padding:7px 10px;text-align:right;">
                    ${isKhali ? '<span style="color:#94A3B8;">—</span>' : (
                      hasPending 
                        ? `<span style="display:inline-block;padding:2px 6px;border-radius:5px;font-size:11px;font-weight:900;background:#FEF2F2;color:#B91C1C;border:1px solid #FECACA;">₹${it.pendingAmt.toLocaleString('en-IN')} ⚠️</span>`
                        : `<span style="color:#15803D;font-weight:700;">₹0 (Paid)</span>`
                    )}
                  </td>
                  <td style="padding:7px 10px;text-align:center;font-weight:700;color:#0F172A;">
                    ${isKhali ? '<span style="color:#94A3B8;">—</span>' : it.totalGuest}
                  </td>
                  <td style="padding:7px 10px;font-size:11px;color:#475569;white-space:nowrap;">
                    ${it.dates}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>

      <!-- Desk Footer Checklist & Instructions -->
      <div style="background:#0F172A;color:#94A3B8;padding:12px 24px;border-top:1px solid rgba(255,255,255,0.1);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;font-size:11.5px;">
        <div style="display:flex;align-items:center;gap:16px;">
          <span>📌 <strong>Caretaker Rules</strong>: 1. Mandatory Govt ID & Register Entry</span>
          <span>2. Collect Pending Cash/UPI before handing key</span>
          <span>3. Inspect Linen & AC prior to Check-in</span>
        </div>
        <div>
          <button onclick="printCaretakerDeskSheet('portrait')" class="btn-sm" style="background:#D97706;color:#FFF;border:none;padding:5px 12px;border-radius:6px;font-weight:800;font-size:11.5px;cursor:pointer;">
            🖨️ Quick Print A4 Desk Sheet
          </button>
        </div>
      </div>

    </div>
  `;
}
window.renderCaretakerDeskModalUI = renderCaretakerDeskModalUI;

function filterCaretakerDeskTable(query, filterType) {
  const q = (query || '').toLowerCase().trim();
  const f = filterType || window._caretakerDeskFilter || 'all';
  const rows = document.querySelectorAll('#caretakerDeskTableBody tr.desk-row');

  rows.forEach(r => {
    const isKhali = r.getAttribute('data-khali') === 'true';
    const isPending = r.getAttribute('data-pending') === 'true';
    const text = r.innerText.toLowerCase();

    let matchesFilter = true;
    if (f === 'booked') matchesFilter = !isKhali;
    else if (f === 'khali') matchesFilter = isKhali;
    else if (f === 'pending') matchesFilter = isPending;

    const matchesQuery = !q || text.includes(q);

    r.style.display = (matchesFilter && matchesQuery) ? '' : 'none';
  });
}
window.filterCaretakerDeskTable = filterCaretakerDeskTable;

function setDeskSheetFilter(filter) {
  window._caretakerDeskFilter = filter;
  const btns = document.querySelectorAll('#deskSheetFilterPills button');
  btns.forEach(b => {
    if (b.getAttribute('data-filter') === filter) {
      b.style.background = '#0F172A';
      b.style.color = '#FFFFFF';
      b.style.borderColor = '#0F172A';
    } else {
      b.style.background = '#FFFFFF';
      b.style.color = '#0F172A';
      b.style.borderColor = '#CBD5E1';
    }
  });
  const searchInput = document.getElementById('deskSheetSearchInput');
  filterCaretakerDeskTable(searchInput ? searchInput.value : '', filter);
}
window.setDeskSheetFilter = setDeskSheetFilter;

// ═══════════════════════════════════════════════════════════════════════════════
// 🖨️ ULTRA-COMPACT 1-PAGE A4 PRINT TEMPLATE GENERATOR ("SHRINK TO FIT A4")
// ═══════════════════════════════════════════════════════════════════════════════
function generateCaretakerDeskSheetHTML(targetDate, orientation = 'portrait') {
  const cache = window._caretakerDeskCache;
  const repDate = targetDate || cache?.repDate || new Date().toISOString().slice(0, 10);
  const {
    items,
    totalPending,
    totalPaid,
    totalBookingAmt,
    bookedCount,
    vacantCount,
    blockedCount,
    checkoutTodayCount
  } = computeCaretakerDeskItems();

  const dObj = new Date(repDate);
  const dateFormatted = dObj.toLocaleDateString('en-IN', {
    weekday: 'long', day: '2-digit', month: 'short', year: 'numeric'
  });
  const nowTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  // Explicit print CSS guaranteeing EXACT 1-PAGE A4 fit:
  // Compact typography (9.5px), 3px vertical cell padding, avoid all page breaks.
  return `
    <style>
      @page {
        size: A4 ${orientation};
        margin: 3.5mm 5mm !important;
      }
      * {
        box-sizing: border-box;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif !important;
        background: #FFFFFF !important;
        color: #0F172A !important;
        width: 100% !important;
        height: auto !important;
      }
      .caretaker-a4-wrapper {
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 auto !important;
        padding: 0 !important;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      .caretaker-table {
        width: 100% !important;
        border-collapse: collapse !important;
        font-size: 9.5px !important;
        line-height: 1.15 !important;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      .caretaker-table th {
        background: #0F172A !important;
        color: #FFFFFF !important;
        font-weight: 800 !important;
        font-size: 8.8px !important;
        padding: 3.5px 5px !important;
        text-transform: uppercase !important;
        letter-spacing: 0.3px !important;
        border: 1px solid #0F172A !important;
      }
      .caretaker-table td {
        padding: 3px 5px !important;
        border: 1px solid #CBD5E1 !important;
        vertical-align: middle !important;
      }
      .caretaker-table tr {
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      .caretaker-table tr:nth-child(even) {
        background: #F8FAFC !important;
      }
      .row-khali {
        background: #F0FDF4 !important;
      }
      .row-blocked {
        background: #F1F5F9 !important;
      }
      .badge-khali {
        color: #15803D !important;
        font-weight: 900 !important;
        letter-spacing: 0.3px !important;
      }
      .badge-pending {
        background: #FEF2F2 !important;
        color: #B91C1C !important;
        border: 1px solid #FECACA !important;
        padding: 1px 4px !important;
        border-radius: 3px !important;
        font-weight: 900 !important;
      }
    </style>

    <div class="caretaker-a4-wrapper">
      
      <!-- Letterhead Header -->
      <div style="border-bottom:2px solid #D97706;padding-bottom:5px;margin-bottom:5px;display:flex;align-items:center;justify-content:space-between;">
        <div style="display:flex;align-items:center;gap:8px;">
          <div style="width:30px;height:30px;border-radius:6px;background:#0F172A;color:#FFFFFF;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:15px;">
            H
          </div>
          <div>
            <div style="font-size:13.5px;font-weight:900;color:#0F172A;letter-spacing:0.5px;text-transform:uppercase;line-height:1.1;">
              THE UNIQUE HAVEN HOMES &amp; LUXURY SUITES
            </div>
            <div style="font-size:9.5px;font-weight:800;color:#D97706;letter-spacing:0.3px;margin-top:1px;">
              DAILY CARETAKER DESK OCCUPANCY &amp; PAYMENT DUES REGISTER
            </div>
          </div>
        </div>

        <div style="text-align:right;">
          <div style="font-size:11.5px;font-weight:900;color:#0F172A;">
            📅 ${dateFormatted}
          </div>
          <div style="font-size:8.5px;color:#64748B;margin-top:1px;">
            Desk Print &bull; Generated: ${nowTime} &bull; Total: 20 Homestays
          </div>
        </div>
      </div>

      <!-- Quick KPI Chips Strip -->
      <div style="background:#0F172A;color:#FFFFFF;border-radius:4px;padding:3px 8px;margin-bottom:5px;display:flex;align-items:center;justify-content:space-between;font-size:9px;font-weight:800;">
        <div style="display:flex;gap:12px;">
          <span>🏢 ALL FLATS: <strong>20</strong></span>
          <span>🔴 OCCUPIED: <strong>${bookedCount}</strong></span>
          <span style="color:#4ADE80;">🟢 KHALI (FREE): <strong>${vacantCount}</strong></span>
          ${checkoutTodayCount > 0 ? `<span style="color:#FDE047;">🟡 OUT TODAY: <strong>${checkoutTodayCount}</strong></span>` : ''}
          ${blockedCount > 0 ? `<span style="color:#94A3B8;">🔒 BLOCKED: <strong>${blockedCount}</strong></span>` : ''}
        </div>
        <div>
          <span style="color:#FCA5A5;background:rgba(239,68,68,0.25);padding:1px 6px;border-radius:3px;">
            ⚠️ TOTAL DUES TO COLLECT: <strong>₹${totalPending.toLocaleString('en-IN')}</strong>
          </span>
        </div>
      </div>

      <!-- Main Desk Table (20 Properties) -->
      <table class="caretaker-table">
        <thead>
          <tr>
            <th style="width:24px;text-align:center;">#</th>
            <th style="min-width:145px;text-align:left;">Flat Name</th>
            <th style="width:85px;text-align:center;">Status</th>
            <th style="min-width:125px;text-align:left;">Guest Name</th>
            <th style="width:90px;text-align:center;">Mobile No</th>
            <th style="width:75px;text-align:right;">Total Amt</th>
            <th style="width:65px;text-align:right;">Paid Amt</th>
            <th style="width:85px;text-align:right;">Pending Dues</th>
            <th style="width:45px;text-align:center;">Guests</th>
            <th style="width:95px;text-align:center;">Stay Dates</th>
          </tr>
        </thead>
        <tbody>
          ${items.map(it => {
            const isKhali = it.isVacant;
            const hasPending = it.pendingAmt > 0;
            const rowClass = isKhali ? 'row-khali' : (it.isBlocked ? 'row-blocked' : '');

            return `
              <tr class="${rowClass}">
                <td style="text-align:center;font-weight:700;color:#64748B;">${it.idx}</td>
                <td style="font-weight:800;color:#0F172A;">${escapeHtml(it.flatName)}</td>
                <td style="text-align:center;font-weight:800;font-size:8.5px;">
                  ${isKhali 
                    ? '<span style="color:#15803D;">🟢 KHALI</span>' 
                    : (it.isBlocked 
                      ? '<span style="color:#64748B;">🔒 BLOCKED</span>' 
                      : (it.isOutTodayOnly 
                        ? '<span style="color:#A16207;">🟡 OUT TODAY</span>' 
                        : (it.isInToday 
                          ? '<span style="color:#1D4ED8;">🔵 IN TODAY</span>' 
                          : '<span style="color:#DC2626;">🔴 BOOKED</span>')))}
                </td>
                <td>
                  ${isKhali 
                    ? '<strong class="badge-khali">🟢 — KHALI —</strong>' 
                    : (it.isBlocked 
                      ? '<span style="color:#64748B;font-weight:700;">🔒 Blocked Slot</span>' 
                      : `<strong style="color:#0F172A;">${escapeHtml(it.guestName)}</strong>`)}
                </td>
                <td style="text-align:center;font-weight:700;letter-spacing:0.2px;">
                  ${escapeHtml(it.mobile)}
                </td>
                <td style="text-align:right;font-weight:700;">
                  ${isKhali ? '—' : `₹${it.totalAmt.toLocaleString('en-IN')}`}
                </td>
                <td style="text-align:right;font-weight:700;color:#15803D;">
                  ${isKhali ? '—' : `₹${it.paidAmt.toLocaleString('en-IN')}`}
                </td>
                <td style="text-align:right;">
                  ${isKhali ? '—' : (
                    hasPending 
                      ? `<strong class="badge-pending">₹${it.pendingAmt.toLocaleString('en-IN')} ⚠️</strong>` 
                      : '<span style="color:#16A34A;font-weight:700;">₹0 (Paid)</span>'
                  )}
                </td>
                <td style="text-align:center;font-weight:800;">
                  ${isKhali ? '—' : it.totalGuest}
                </td>
                <td style="text-align:center;font-size:8.5px;color:#475569;">
                  ${it.dates}
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>

      <!-- Caretaker Desk Rules & Sign-Off Footer -->
      <div style="margin-top:5px;border-top:1.5px solid #0F172A;padding-top:4px;display:flex;align-items:flex-end;justify-content:space-between;font-size:8.5px;color:#334155;">
        <div style="flex:1.8;padding-right:12px;">
          <strong style="color:#0F172A;text-transform:uppercase;font-size:9px;">Caretaker Front Desk Instructions:</strong>
          <div style="margin-top:2px;line-height:1.25;">
            1. <strong>Govt ID Proof</strong> &amp; Guest Register entry is mandatory before handing flat keys.<br>
            2. <strong>Pending Payments</strong>: Check highlighted ⚠️ pending dues column above. Collect remaining payment at check-in.<br>
            3. Ensure fresh linen, towels, toiletries, functioning AC &amp; Wi-Fi prior to guest entrance.
          </div>
        </div>

        <div style="flex:1;display:flex;gap:18px;justify-content:flex-end;text-align:center;">
          <div>
            <div style="border-bottom:1px solid #64748B;width:120px;height:18px;margin-bottom:2px;"></div>
            <span style="font-weight:800;color:#0F172A;">Duty Caretaker Sign</span>
          </div>
          <div>
            <div style="border-bottom:1px solid #64748B;width:120px;height:18px;margin-bottom:2px;"></div>
            <span style="font-weight:800;color:#0F172A;">Manager / Supervisor Sign</span>
          </div>
        </div>
      </div>

    </div>
  `;
}
window.generateCaretakerDeskSheetHTML = generateCaretakerDeskSheetHTML;

function printCaretakerDeskSheet(orientation = 'portrait') {
  const cache = window._caretakerDeskCache;
  const repDate = cache?.repDate || new Date().toISOString().slice(0, 10);
  const html = generateCaretakerDeskSheetHTML(repDate, orientation);
  const title = `TUHH_Caretaker_Desk_Sheet_${repDate}`;
  window.printDocumentHTML(html, title, { orientation });
}
window.printCaretakerDeskSheet = printCaretakerDeskSheet;

async function copyCaretakerDeskWhatsApp(targetDate) {
  const cache = window._caretakerDeskCache;
  const repDate = targetDate || cache?.repDate || new Date().toISOString().slice(0, 10);
  const {
    items,
    totalPending,
    bookedCount,
    vacantCount,
    checkoutTodayCount
  } = computeCaretakerDeskItems();

  const dObj = new Date(repDate);
  const dateStr = dObj.toLocaleDateString('en-IN', {
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric'
  });

  const lines = [
    `🏨 *THE UNIQUE HAVEN HOMES — CARETAKER DESK REPORT*`,
    `📅 *Date*: ${dateStr}`,
    `📊 *Status*: ${bookedCount} Booked | ${vacantCount} Khali | ${checkoutTodayCount} Out Today`,
    `⚠️ *Total Dues to Collect*: ₹${totalPending.toLocaleString('en-IN')}`,
    `──────────────────────────`
  ];

  items.forEach(it => {
    if (it.isVacant) {
      lines.push(`${it.idx}. *${it.flatName}*: 🟢 KHALI (Available)`);
    } else if (it.isBlocked) {
      lines.push(`${it.idx}. *${it.flatName}*: 🔒 Blocked Slot`);
    } else {
      const pendingMarker = it.pendingAmt > 0 ? ` | *Pending: ₹${it.pendingAmt.toLocaleString('en-IN')}* 🔴 COLLECT` : ` | Paid: ₹0 ✅`;
      lines.push(`${it.idx}. *${it.flatName}*: ${it.guestName} (${it.mobile}) | ₹${it.totalAmt.toLocaleString('en-IN')}${pendingMarker} [${it.totalGuest} G]`);
    }
  });

  lines.push(`──────────────────────────`);
  lines.push(`📌 *Care-taker Note*: Check ID proof & collect pending dues before handing keys.`);

  const fullText = lines.join('\n');

  try {
    await navigator.clipboard.writeText(fullText);
    const btn = document.getElementById('caretakerWaCopyBtn');
    if (btn) {
      const oldHtml = btn.innerHTML;
      btn.innerHTML = '✔ Copied!';
      btn.style.background = '#059669';
      setTimeout(() => {
        btn.innerHTML = oldHtml;
        btn.style.background = '#25D366';
      }, 2500);
    }
    if (window.fsn && typeof window.fsn.success === 'function') {
      window.fsn.success('Copied!', 'Caretaker Desk WhatsApp summary copied to clipboard!');
    }
  } catch (e) {
    alert('Summary copied:\n\n' + fullText);
  }
}
window.copyCaretakerDeskWhatsApp = copyCaretakerDeskWhatsApp;

function exportCaretakerDeskCSV(targetDate) {
  const cache = window._caretakerDeskCache;
  const repDate = targetDate || cache?.repDate || new Date().toISOString().slice(0, 10);
  const { items } = computeCaretakerDeskItems();

  const headers = ['#', 'Flat Name', 'Status', 'Guest Name', 'Mobile No', 'Total Booking Amt', 'Paid Amt', 'Pending Payment', 'Total Guest', 'Stay Dates', 'Caretaker'];
  const rows = items.map(it => [
    it.idx,
    `"${(it.flatName || '').replace(/"/g, '""')}"`,
    `"${it.status}"`,
    `"${(it.guestName || '').replace(/"/g, '""')}"`,
    `"${it.mobile}"`,
    it.totalAmt,
    it.paidAmt,
    it.pendingAmt,
    it.totalGuest,
    `"${(it.dates || '').replace(/"/g, '""')}"`,
    `"${(it.caretaker || '').replace(/"/g, '""')}"`
  ]);

  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  if (typeof window.exportCSV === 'function') {
    window.exportCSV(csvContent, `TUHH_Caretaker_Desk_Sheet_${repDate}.csv`);
  } else {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `TUHH_Caretaker_Desk_Sheet_${repDate}.csv`;
    link.click();
  }
}
window.exportCaretakerDeskCSV = exportCaretakerDeskCSV;

