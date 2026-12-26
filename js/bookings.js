/**
 * Bookings Module
 * THE UNIQUE HAVEN HOMES PRIVATE LIMITED
 */

// ═══ APPROVAL WORKFLOW HELPERS ═══
function isTrustedUser() {
  return ['developer', 'owner'].includes(SESSION.role);
}
// ═══ LOYALTY TIER SYSTEM ═══
window._guestStaysCache = window._guestStaysCache || {};

function getLoyaltyTier(stays) {
  if (stays >= 7) return { tier: 'Platinum', icon: '💎', color: '#8B5CF6', discount: 20 };
  if (stays >= 4) return { tier: 'Gold', icon: '🥇', color: '#F59E0B', discount: 15 };
  if (stays >= 2) return { tier: 'Silver', icon: '🥈', color: '#6B7280', discount: 10 };
  return { tier: 'Bronze', icon: '🥉', color: '#B45309', discount: 0 };
}

async function preloadGuestStays() {
  try {
    const { data } = await sb.from('guest_register')
      .select('phone, guest_name, is_cancelled')
      .neq('is_cancelled', true);
    window._guestStaysCache = {};
    (data || []).forEach(b => {
      const key = (b.phone || b.guest_name || '').trim();
      if (!key) return;
      window._guestStaysCache[key] = (window._guestStaysCache[key] || 0) + 1;
    });
  } catch(e) { console.warn('Loyalty preload failed:', e); }
}

function getGuestTierBadge(guest) {
  const key = (guest.phone || guest.guest_name || '').trim();
  const stays = window._guestStaysCache[key] || 0;
  if (stays < 2) return '';
  const t = getLoyaltyTier(stays);
  return ' <span style="background:' + t.color + ';color:#fff;padding:1px 6px;border-radius:8px;font-size:9px;font-weight:700;" title="' + t.tier + ' member — ' + stays + ' stays, ' + t.discount + '% loyalty discount">' + t.icon + ' ' + t.tier + '</span>';
}

function approvalMeta() {
  const trusted = isTrustedUser();
  return {
    created_by: SESSION.userId,
    verification_status: trusted ? 'verified' : 'pending',
    verified_by: trusted ? SESSION.userId : null,
    verified_at: trusted ? new Date().toISOString() : null
  };
}

function approvalUpdateMeta() {
  const trusted = isTrustedUser();
  return {
    verification_status: trusted ? 'verified' : 'pending',
    verified_by: trusted ? SESSION.userId : null,
    verified_at: trusted ? new Date().toISOString() : null,
    rejection_reason: null
  };
}

// Get user display name for a user_id (cached)
window._userNameCache = window._userNameCache || {};
async function getUserName(userId) {
  if (!userId) return 'Unknown';
  if (window._userNameCache[userId]) return window._userNameCache[userId];
  try {
    const { data } = await sb.from('profiles').select('display_name').eq('user_id', userId).single();
    const name = data?.display_name || 'User';
    window._userNameCache[userId] = name;
    return name;
  } catch(e) { return 'User'; }
}

// Preload all user names once
async function preloadUserNames() {
  try {
    const { data } = await sb.from('profiles').select('user_id, display_name');
    (data || []).forEach(p => { window._userNameCache[p.user_id] = p.display_name || 'User'; });
  } catch(e) {}
}

// ═══ PENDING APPROVAL HELPER ═══
window.isPendingBookingApproval = function(b) {
  if (!b) return false;
  const vs = String(b.verification_status || '').trim().toLowerCase();
  return vs === 'pending' || vs === 'phone_verified';
};

// Shared post-approval WhatsApp & flats_status dispatcher (only fires AFTER booking becomes verified)
window.dispatchWhatsAppAfterBookingApproval = async function(bkIds) {
  const ids = (Array.isArray(bkIds) ? bkIds : [bkIds]).map(x => String(x || '').trim()).filter(Boolean);
  if (!ids.length || typeof sb === 'undefined') return;
  try {
    const { data: rows, error } = await sb.from('guest_register').select('*').in('booking_id', ids);
    if (error || !rows || !rows.length) return;
    const today = typeof todayStr === 'function' ? todayStr() : new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    for (const b of rows) {
      const vst = String(b.verification_status || '').trim().toLowerCase();
      if (b.is_cancelled || vst === 'rejected' || vst === 'pending' || vst === 'phone_verified') continue;
      if (!b.is_review_booking && b.room_id && b.check_in && b.check_out && b.check_in <= today && b.check_out > today) {
        try {
          await sb.from('flats_status').upsert({
            room_id: b.room_id,
            status: 'Booked',
            active_booking_id: b.booking_id,
            guest_name: b.guest_name,
            updated_at: new Date().toISOString()
          });
        } catch (fsErr) { console.warn('flats_status post-approve sync error:', fsErr); }
      }
      if (b.phone && typeof window.triggerGuestBookingPass === 'function') {
        await window.triggerGuestBookingPass(b).catch(err => console.warn('Post-approve pass error:', err));
      }
      if (typeof window.triggerBookingGroupAlert === 'function') {
        await window.triggerBookingGroupAlert(b).catch(err => console.warn('Post-approve group alert error:', err));
      }
      if (typeof window.triggerInvestorBookingAlert === 'function') {
        await window.triggerInvestorBookingAlert(b).catch(err => console.warn('Post-approve investor alert error:', err));
      }
    }
  } catch (e) {
    console.warn('dispatchWhatsAppAfterBookingApproval error:', e);
  }
};

// ═══ APPROVE / REJECT BOOKING ═══
window.approveBooking = async function(bkId) {
  if (!isTrustedUser()) { fsn.error('Denied', 'Only owner/developer can approve'); return; }
  const { error } = await sb.from('guest_register').update({
    verification_status: 'verified',
    verified_by: SESSION.userId,
    verified_at: new Date().toISOString(),
    rejection_reason: null
  }).eq('booking_id', bkId);
  if (error) { fsn.error('Error', error.message); return; }
  fsn.success('Approved', '✅ Booking approved & added to confirmed bookings!');
  if (typeof window.dispatchWhatsAppAfterBookingApproval === 'function') {
    window.dispatchWhatsAppAfterBookingApproval([bkId]);
  }
  try {
    const bkRef = (window._allBookings || window._sbkState?.cachedBookings || []).find(x => x.booking_id === bkId);
    window.notifications?.sendEventPush?.({
      title: `✅ Booking Approved: ${bkRef?.guest_name || bkId}`,
      body: `${bkRef?.room_id || 'Stay'} • ${bkRef?.check_in || ''} to ${bkRef?.check_out || ''}`,
      category: 'booking',
      roomId: bkRef?.room_id || null,
      page: 'bookings',
      entityId: bkId,
      entityType: 'booking',
      tag: `approve-${bkId}`
    });
  } catch (e) {}
  
  // Update cached state & clear stale desk caches so approved booking appears everywhere immediately
  if (window._sbkState && window._sbkState.cachedBookings) {
    const c = window._sbkState.cachedBookings.find(x => x.booking_id === bkId);
    if (c) c.verification_status = 'verified';
  }
  if (window._allBookings) {
    const c = window._allBookings.find(x => x.booking_id === bkId);
    if (c) c.verification_status = 'verified';
  }
  window._caretakerDeskCache = null;
  window._blossomStatusCache = null;
  if (window.fetchPendingCount) window.fetchPendingCount();
  if (window.renderManageBookings && document.getElementById('bkTable')) renderManageBookings();
  if (window.renderSmartManageBookings) renderSmartManageBookings(true);
  if (window.renderPendingApprovals && document.getElementById('sectionBookings')) renderPendingApprovals();
  if (window.renderCalendar && document.getElementById('calGrid')) renderCalendar();
  if (window.openBookingDrawer && document.getElementById('sbkDrawerContainer')) {
    openBookingDrawer(bkId);
  }
};

window.rejectBooking = async function(bkId) {
  if (!isTrustedUser()) { fsn.error('Denied', 'Only owner/developer can reject'); return; }
  const reason = prompt('Reason for rejection? (e.g. Dates already blocked, Pricing mismatch)');
  if (!reason || !reason.trim()) return;
  const { data: bk } = await sb.from('guest_register').select('room_id').eq('booking_id', bkId).single();
  const { error } = await sb.from('guest_register').update({
    verification_status: 'rejected',
    verified_by: SESSION.userId,
    verified_at: new Date().toISOString(),
    rejection_reason: reason.trim()
  }).eq('booking_id', bkId);
  if (error) { fsn.error('Error', error.message); return; }

  if (bk?.room_id) {
    const today = new Date().toISOString().slice(0, 10);
    const { data: active } = await sb.from('guest_register')
      .select('booking_id')
      .eq('room_id', bk.room_id)
      .lte('check_in', today)
      .gt('check_out', today)
      .neq('is_cancelled', true)
      .neq('verification_status', 'rejected');
    if (!active || !active.length) {
      await sb.from('flats_status').upsert({
        room_id: bk.room_id,
        status: 'Free',
        cleaning_status: 'Dirty'
      }, { onConflict: 'room_id' });
    }
  }

  fsn.warning('Rejected', 'Booking marked rejected');
  try {
    window.notifications?.sendEventPush?.({
      title: `❌ Booking Rejected: ${bkId}`,
      body: `${bk?.room_id || 'Stay'} • ${reason.trim().slice(0, 90)}`,
      category: 'booking',
      roomId: bk?.room_id || null,
      page: 'bookings',
      entityId: bkId,
      entityType: 'booking',
      tag: `reject-${bkId}`
    });
  } catch (e) {}
  
  if (window._sbkState && window._sbkState.cachedBookings) {
    const c = window._sbkState.cachedBookings.find(x => x.booking_id === bkId);
    if (c) c.verification_status = 'rejected';
  }
  if (window._allBookings) {
    const c = window._allBookings.find(x => x.booking_id === bkId);
    if (c) c.verification_status = 'rejected';
  }
  window._caretakerDeskCache = null;
  window._blossomStatusCache = null;
  if (typeof window.clearAllAppCaches === 'function') {
    window.clearAllAppCaches({ reload: false, clearDbStatus: false, silent: true });
  }
  if (window.renderManageBookings) renderManageBookings();
  if (window.renderSmartManageBookings) renderSmartManageBookings(true);
  if (window.renderPendingApprovals) renderPendingApprovals();
  if (window.renderCalendar && document.getElementById('calGrid')) renderCalendar();
  if (document.getElementById('caretakerDeskSheetModalOverlay') && window.openCaretakerDeskSheetModal) openCaretakerDeskSheetModal();
  if (window.closeBookingDrawer) closeBookingDrawer();
};

// ─── FOUNDER SPECIAL DISCOUNT MODAL (Mr. Firoz Khan & Mr. Shahanshah) ───
window.openFounderDiscountModal = async function(bkId) {
  if (!isTrustedUser()) { fsn.error('Denied', 'Only founders/owners can apply special discounts'); return; }
  
  let b = null;
  if (window._sbkState && window._sbkState.cachedBookings) {
    b = window._sbkState.cachedBookings.find(x => x.booking_id === bkId);
  }
  if (!b) {
    const { data, error } = await sb.from('guest_register').select('*, rooms(unit_no, nickname, property_name)').eq('booking_id', bkId).single();
    if (error || !data) { fsn.error('Error', 'Booking not found'); return; }
    b = data;
  }

  const origTotal = Number(b.total_amount || 0);
  const roomName = (b.rooms && (b.rooms.nickname || b.rooms.property_name)) || b.room_id || 'Room';
  const guestName = b.guest_name || 'Guest';
  const phone = b.phone || '';
  const dates = `${b.check_in || ''} → ${b.check_out || ''}`;

  document.getElementById('founderDiscountModalOverlay')?.remove();

  const modalHtml = `
  <div id="founderDiscountModalOverlay" class="modal-overlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.65);backdrop-filter:blur(4px);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;">
    <div style="background:#ffffff;border-radius:18px;max-width:500px;width:100%;box-shadow:0 25px 50px -12px rgba(0,0,0,0.25);overflow:hidden;animation:modalFadeIn 0.2s ease-out;border:1px solid #e2e8f0;font-family:'Plus Jakarta Sans',Inter,sans-serif;">
      
      <!-- Header -->
      <div style="background:linear-gradient(135deg,#7c3aed 0%,#4f46e5 100%);padding:18px 22px;color:#ffffff;display:flex;align-items:center;justify-content:space-between;">
        <div style="display:flex;align-items:center;gap:10px;">
          <div style="font-size:24px;">👑</div>
          <div>
            <div style="font-size:16px;font-weight:800;letter-spacing:-0.02em;">Founder Special Discount</div>
            <div style="font-size:11.5px;opacity:0.9;">Mr. Firoz Khan &amp; Mr. Shahanshah Exclusive Host Authority</div>
          </div>
        </div>
        <button onclick="document.getElementById('founderDiscountModalOverlay').remove()" style="background:rgba(255,255,255,0.2);border:none;color:#fff;width:28px;height:28px;border-radius:50%;cursor:pointer;font-size:14px;font-weight:700;">✕</button>
      </div>

      <!-- Body -->
      <div style="padding:20px 22px;display:flex;flex-direction:column;gap:15px;max-height:80vh;overflow-y:auto;">
        
        <!-- Booking snapshot -->
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12.5px;">
          <div><span style="color:#64748b;">Guest:</span> <strong style="color:#0f172a;">${escapeHtml(guestName)}</strong></div>
          <div><span style="color:#64748b;">Phone:</span> <strong style="color:#0f172a;">${escapeHtml(phone || '—')}</strong></div>
          <div><span style="color:#64748b;">Property:</span> <strong style="color:#7c3aed;">${escapeHtml(roomName)}</strong></div>
          <div><span style="color:#64748b;">Dates:</span> <strong style="color:#0f172a;">${dates}</strong></div>
          <div style="grid-column:1 / -1;padding-top:6px;border-top:1px dashed #cbd5e1;display:flex;justify-content:space-between;align-items:center;">
            <span style="color:#64748b;font-weight:600;">Current Billed Total:</span>
            <strong style="color:#0f172a;font-size:16px;">₹${origTotal.toLocaleString('en-IN')}</strong>
          </div>
        </div>

        <!-- Authorized By -->
        <div>
          <label style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:6px;">Discount Granted By:</label>
          <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:6px;">
            <button type="button" class="fd-auth-btn" data-auth="Mr. Shahanshah" onclick="window.selectFdAuth(this)" style="background:#f1f5f9;border:1.5px solid #cbd5e1;border-radius:8px;padding:8px 6px;font-size:11.5px;font-weight:700;color:#334155;cursor:pointer;">Shahanshah</button>
            <button type="button" class="fd-auth-btn" data-auth="Mr. Firoz Khan" onclick="window.selectFdAuth(this)" style="background:#f1f5f9;border:1.5px solid #cbd5e1;border-radius:8px;padding:8px 6px;font-size:11.5px;font-weight:700;color:#334155;cursor:pointer;">Firoz Khan</button>
            <button type="button" class="fd-auth-btn active" data-auth="Founders Shahanshah &amp; Firoz" onclick="window.selectFdAuth(this)" style="background:#e0e7ff;border:1.5px solid #6366f1;border-radius:8px;padding:8px 6px;font-size:11.5px;font-weight:700;color:#4338ca;cursor:pointer;">Both Founders</button>
          </div>
        </div>

        <!-- Quick Preset Chips -->
        <div>
          <label style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:6px;">Quick Discount Preset:</label>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            <button type="button" onclick="window.applyFdPreset('pct', 10)" style="background:#f8fafc;border:1px solid #cbd5e1;padding:5px 10px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;color:#475569;">10% OFF</button>
            <button type="button" onclick="window.applyFdPreset('pct', 15)" style="background:#f8fafc;border:1px solid #cbd5e1;padding:5px 10px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;color:#475569;">15% OFF</button>
            <button type="button" onclick="window.applyFdPreset('pct', 20)" style="background:#f8fafc;border:1px solid #cbd5e1;padding:5px 10px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;color:#475569;">20% OFF</button>
            <button type="button" onclick="window.applyFdPreset('pct', 25)" style="background:#f8fafc;border:1px solid #cbd5e1;padding:5px 10px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;color:#475569;">25% OFF</button>
            <button type="button" onclick="window.applyFdPreset('flat', 500)" style="background:#f8fafc;border:1px solid #cbd5e1;padding:5px 10px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;color:#475569;">-₹500</button>
            <button type="button" onclick="window.applyFdPreset('flat', 1000)" style="background:#f8fafc;border:1px solid #cbd5e1;padding:5px 10px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;color:#475569;">-₹1,000</button>
            <button type="button" onclick="window.applyFdPreset('flat', 1500)" style="background:#f8fafc;border:1px solid #cbd5e1;padding:5px 10px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;color:#475569;">-₹1,500</button>
          </div>
        </div>

        <!-- Custom Discount Input -->
        <div style="display:grid;grid-template-columns:130px 1fr;gap:8px;">
          <div>
            <label style="display:block;font-size:11px;font-weight:700;color:#64748b;margin-bottom:4px;">Type</label>
            <select id="fdType" onchange="window.recalcFd()" style="width:100%;padding:8px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;font-weight:700;background:#fff;">
              <option value="pct">Percentage (%)</option>
              <option value="flat">Flat Cash (₹)</option>
            </select>
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:700;color:#64748b;margin-bottom:4px;">Discount Value</label>
            <input type="number" id="fdValue" value="10" min="0" oninput="window.recalcFd()" style="width:100%;padding:8px 12px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:14px;font-weight:700;color:#0f172a;box-sizing:border-box;" />
          </div>
        </div>

        <!-- Live Price Calculation Card -->
        <div style="background:#f0fdf4;border:1.5px solid #86efac;border-radius:12px;padding:12px 16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#166534;margin-bottom:4px;">
            <span>Discount Deduction:</span>
            <strong id="fdDiscountText" style="font-size:13.5px;color:#dc2626;">-₹0</strong>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:15px;color:#14532d;font-weight:800;border-top:1px dashed #bbf7d0;padding-top:6px;">
            <span>New Final Payable:</span>
            <span id="fdFinalTotal" style="font-size:19px;color:#059669;font-weight:800;">₹${origTotal.toLocaleString('en-IN')}</span>
          </div>
        </div>

        <!-- Founder Notes -->
        <div>
          <label style="display:block;font-size:11.5px;font-weight:700;color:#64748b;margin-bottom:4px;">Booking Note / Special Privilege Reason</label>
          <input type="text" id="fdNote" value="Special Founder Discount approved by Shahanshah &amp; Firoz Khan" style="width:100%;padding:8px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px;box-sizing:border-box;" />
        </div>

      </div>

      <!-- Footer Buttons -->
      <div style="background:#f8fafc;padding:14px 22px;border-top:1px solid #e2e8f0;display:flex;flex-direction:column;gap:8px;">
        <button type="button" onclick="window.submitFounderDiscount('${bkId}', ${origTotal}, true)" style="width:100%;background:#059669;color:#ffffff;border:none;padding:11px 16px;border-radius:10px;font-size:13.5px;font-weight:800;cursor:pointer;box-shadow:0 4px 12px rgba(5,150,105,0.3);display:flex;align-items:center;justify-content:center;gap:6px;">
          <span>✅ Apply Discount &amp; Approve Booking</span>
        </button>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" onclick="window.submitFounderDiscount('${bkId}', ${origTotal}, false)" style="background:#ffffff;border:1.5px solid #cbd5e1;color:#475569;padding:9px;border-radius:10px;font-size:12px;font-weight:700;cursor:pointer;">
            💾 Update Price Only
          </button>
          <button type="button" onclick="document.getElementById('founderDiscountModalOverlay').remove()" style="background:#f1f5f9;border:none;color:#64748b;padding:9px;border-radius:10px;font-size:12px;font-weight:700;cursor:pointer;">
            ✕ Cancel
          </button>
        </div>
      </div>

    </div>
  </div>`;

  document.body.insertAdjacentHTML('beforeend', modalHtml);
  window._fdOrigTotal = origTotal;
  window._fdSelectedAuth = 'Founders Shahanshah & Firoz';
  window.recalcFd();
};

window.selectFdAuth = function(btn) {
  document.querySelectorAll('.fd-auth-btn').forEach(b => {
    b.classList.remove('active');
    b.style.background = '#f1f5f9';
    b.style.borderColor = '#cbd5e1';
    b.style.color = '#334155';
  });
  btn.classList.add('active');
  btn.style.background = '#e0e7ff';
  btn.style.borderColor = '#6366f1';
  btn.style.color = '#4338ca';
  window._fdSelectedAuth = btn.getAttribute('data-auth') || 'Founders Shahanshah & Firoz';
  const noteEl = document.getElementById('fdNote');
  if (noteEl) {
    noteEl.value = `Special Founder Discount approved by ${window._fdSelectedAuth}`;
  }
};

window.applyFdPreset = function(type, val) {
  const typeEl = document.getElementById('fdType');
  const valEl = document.getElementById('fdValue');
  if (typeEl) typeEl.value = type;
  if (valEl) valEl.value = val;
  window.recalcFd();
};

window.recalcFd = function() {
  const orig = window._fdOrigTotal || 0;
  const type = document.getElementById('fdType')?.value || 'pct';
  const val = Number(document.getElementById('fdValue')?.value || 0);

  let discountAmt = 0;
  if (type === 'pct') {
    discountAmt = Math.round(orig * (val / 100));
  } else {
    discountAmt = Math.min(orig, Math.round(val));
  }
  discountAmt = Math.max(0, discountAmt);
  const finalTotal = Math.max(0, orig - discountAmt);

  const discTextEl = document.getElementById('fdDiscountText');
  const finalTotalEl = document.getElementById('fdFinalTotal');
  if (discTextEl) {
    discTextEl.textContent = `-₹${discountAmt.toLocaleString('en-IN')} ${type === 'pct' ? `(${val}%)` : ''}`;
  }
  if (finalTotalEl) {
    finalTotalEl.textContent = `₹${finalTotal.toLocaleString('en-IN')}`;
  }
  window._fdCalculatedDiscount = discountAmt;
  window._fdCalculatedFinal = finalTotal;
};

window.submitFounderDiscount = async function(bkId, origTotal, andApprove) {
  if (!isTrustedUser()) { fsn.error('Denied', 'Only owner/developer can modify discount'); return; }
  const discountAmt = window._fdCalculatedDiscount !== undefined ? window._fdCalculatedDiscount : 0;
  const finalTotal = window._fdCalculatedFinal !== undefined ? window._fdCalculatedFinal : origTotal;
  const auth = window._fdSelectedAuth || 'Founders Shahanshah & Firoz';
  const customNote = document.getElementById('fdNote')?.value?.trim() || `Special Founder Discount approved by ${auth}`;

  const updatePayload = {
    total_amount: finalTotal,
    discount_amount: discountAmt
  };

  if (andApprove) {
    updatePayload.verification_status = 'verified';
    updatePayload.verified_by = SESSION.userId;
    updatePayload.verified_at = new Date().toISOString();
    updatePayload.rejection_reason = null;
  }

  // Fetch current notes to append
  const { data: cur } = await sb.from('guest_register').select('notes').eq('booking_id', bkId).single();
  const existingNotes = cur?.notes || '';
  const discountStamp = `[🏷️ ${auth}: -₹${discountAmt.toLocaleString('en-IN')} | Final ₹${finalTotal.toLocaleString('en-IN')} | Note: ${customNote}]`;
  updatePayload.notes = existingNotes ? `${existingNotes} | ${discountStamp}` : discountStamp;

  const { error } = await sb.from('guest_register').update(updatePayload).eq('booking_id', bkId);
  if (error) {
    fsn.error('Update Error', error.message);
    return;
  }

  fsn.success(
    andApprove ? 'Discount Applied & Approved' : 'Discount Saved',
    `✅ Total updated to ₹${finalTotal.toLocaleString('en-IN')} (-₹${discountAmt.toLocaleString('en-IN')} by ${auth})`
  );

  document.getElementById('founderDiscountModalOverlay')?.remove();

  // Update cached state if exists
  if (window._sbkState && window._sbkState.cachedBookings) {
    const c = window._sbkState.cachedBookings.find(x => x.booking_id === bkId);
    if (c) {
      c.total_amount = finalTotal;
      if (andApprove) c.verification_status = 'verified';
    }
  }

  if (andApprove && typeof window.dispatchWhatsAppAfterBookingApproval === 'function') {
    window.dispatchWhatsAppAfterBookingApproval([bkId]);
  }
  if (window.fetchPendingCount) window.fetchPendingCount();
  if (window.renderPendingApprovals) renderPendingApprovals();
  if (window.renderManageBookings && document.getElementById('bkTable')) renderManageBookings();
  if (window.renderSmartManageBookings) renderSmartManageBookings(true);
  if (window.renderCalendar && document.getElementById('calGrid')) renderCalendar();
  if (window.renderCalendar && document.getElementById('calGrid')) renderCalendar();
  if (window.openBookingDrawer && document.getElementById('sbkDrawerContainer')) {
    openBookingDrawer(bkId);
  }
};

window.approvePayment = async function(payId) {
  if (!isTrustedUser()) { fsn.error('Denied', 'Only owner/developer can approve'); return; }
  const { error } = await sb.from('payment_history').update({
    verification_status: 'verified',
    verified_by: SESSION.userId,
    verified_at: new Date().toISOString(),
    rejection_reason: null
  }).eq('id', payId);
  if (error) { fsn.error('Error', error.message); return; }
  fsn.success('Approved', '✅ Payment verified');
  if (window.renderPendingApprovals) renderPendingApprovals();
  if (window.renderManageBookings) renderManageBookings();
};

window.rejectPayment = async function(payId) {
  if (!isTrustedUser()) { fsn.error('Denied', 'Only owner/developer can reject'); return; }
  const reason = prompt('Reason for rejection?');
  if (!reason || !reason.trim()) return;
  const { error } = await sb.from('payment_history').update({
    verification_status: 'rejected',
    verified_by: SESSION.userId,
    verified_at: new Date().toISOString(),
    rejection_reason: reason.trim()
  }).eq('id', payId);
  if (error) { fsn.error('Error', error.message); return; }
  fsn.warning('Rejected', 'Payment marked rejected');
  if (window.renderPendingApprovals) renderPendingApprovals();
};

// Helper to catch missing native columns / PostgREST schema cache errors
function isMissingColumnError(err) {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  const code = String(err.code || '').toUpperCase();
  return code === '42703' || 
         code === 'PGRST204' || 
         msg.includes('security_deposit') || 
         (msg.includes('column') && msg.includes('schema cache')) ||
         (msg.includes('could not find') && msg.includes('column'));
}
window.isMissingColumnError = isMissingColumnError;

// ═══════════════════════════════════════════════════════════
// 🛡️ SECURITY DEPOSIT HELPERS (सुरक्षा जमा राशि)
// Isolated from stay revenue: not added to total_amount or payment_history
// ═══════════════════════════════════════════════════════════
function getSecurityDeposit(b) {
  if (!b) return null;
  // 1. Check native columns first
  if (b.security_deposit_amount != null || b.security_deposit_status) {
    const amt = parseFloat(b.security_deposit_amount) || 0;
    const st = b.security_deposit_status || (amt > 0 ? 'collected' : 'none');
    if (amt > 0 || (st && st !== 'none')) {
      return {
        amount: amt,
        status: st, // 'none' | 'pending' | 'collected' | 'refunded' | 'partially_refunded' | 'retained'
        mode: b.security_deposit_mode || 'UPI',
        receivedBy: b.security_deposit_received_by || '',
        receivedDate: b.security_deposit_received_date || '',
        refundDate: b.security_deposit_refund_date || '',
        refundAmount: parseFloat(b.security_deposit_refund_amount) || 0,
        refundMode: b.security_deposit_refund_mode || 'UPI',
        refundedBy: b.security_deposit_refunded_by || '',
        deductedAmount: parseFloat(b.security_deposit_deducted_amount) || 0,
        deductionReason: b.security_deposit_deduction_reason || '',
        notes: b.security_deposit_notes || ''
      };
    }
  }

  // 2. Fallback: Parse embedded tag in notes [SECURITY_DEPOSIT:{...}]
  if (b.notes && b.notes.includes('[SECURITY_DEPOSIT:')) {
    try {
      const match = b.notes.match(/\[SECURITY_DEPOSIT:(.*?)\]/);
      if (match && match[1]) {
        const p = JSON.parse(match[1]);
        return {
          amount: parseFloat(p.amount) || 0,
          status: p.status || (parseFloat(p.amount) > 0 ? 'collected' : 'none'),
          mode: p.mode || 'UPI',
          receivedBy: p.receivedBy || '',
          receivedDate: p.receivedDate || '',
          refundDate: p.refundDate || '',
          refundAmount: parseFloat(p.refundAmount) || 0,
          refundMode: p.refundMode || 'UPI',
          refundedBy: p.refundedBy || '',
          deductedAmount: parseFloat(p.deductedAmount) || 0,
          deductionReason: p.deductionReason || '',
          notes: p.notes || ''
        };
      }
    } catch(e) {
      console.warn('Error parsing security deposit from notes:', e);
    }
  }

  return {
    amount: 0,
    status: 'none',
    mode: 'UPI',
    receivedBy: '',
    receivedDate: '',
    refundDate: '',
    refundAmount: 0,
    refundMode: 'UPI',
    refundedBy: '',
    deductedAmount: 0,
    deductionReason: '',
    notes: ''
  };
}
window.getSecurityDeposit = getSecurityDeposit;

function cleanNotesForDisplay(notes) {
  if (!notes) return '';
  let str = String(notes);
  str = str
    .replace(/<!--[\s\S]*?-->/gi, '')
    .replace(/\[SECURITY_DEPOSIT:[\s\S]*?\]/gi, '')
    .replace(/\[SEC_DEP:[\s\S]*?\]/gi, '')
    .replace(/\[DEPOSIT:[\s\S]*?\]/gi, '')
    .replace(/\s*\|\s*\|\s*/g, ' | ')
    .replace(/^\s*\|\s*/, '')
    .replace(/\s*\|\s*$/, '')
    .trim();
  if (str === 'null' || str === 'undefined' || str === '""' || str === "''") return '';
  return str;
}
window.cleanNotesForDisplay = cleanNotesForDisplay;

function encodeSecurityDepositInNotes(existingNotes, secData) {
  const base = cleanNotesForDisplay(existingNotes);
  if (!secData || secData.status === 'none' || (!secData.amount && secData.status !== 'pending')) {
    return base;
  }
  const tag = `[SECURITY_DEPOSIT:${JSON.stringify(secData)}]`;
  return base ? `${base} | ${tag}` : tag;
}
window.encodeSecurityDepositInNotes = encodeSecurityDepositInNotes;

function getSecurityDepositBadge(b) {
  const sec = getSecurityDeposit(b);
  if (!sec || sec.status === 'none' || (!sec.amount && sec.status !== 'pending')) return '';

  const amtStr = '₹' + (sec.amount || 0).toLocaleString('en-IN');
  if (sec.status === 'collected') {
    return ` <span class="badge" style="background:#3A071E;color:#fff;font-size:9.5px;font-weight:700;cursor:pointer;padding:2px 6px;border-radius:6px;display:inline-flex;align-items:center;gap:3px;" onclick="event.stopPropagation();showSecurityDepositModal('${b.booking_id}')" title="Security Deposit Held: ₹${sec.amount} — Click to manage/refund">🛡️ Sec: ${amtStr} (Held)</span>`;
  } else if (sec.status === 'pending') {
    return ` <span class="badge yellow" style="font-size:9.5px;font-weight:700;cursor:pointer;padding:2px 6px;border-radius:6px;display:inline-flex;align-items:center;gap:3px;" onclick="event.stopPropagation();showSecurityDepositModal('${b.booking_id}')" title="Security Deposit Pending Collection">🛡️ Sec: ${amtStr} (Pending)</span>`;
  } else if (sec.status === 'refunded') {
    return ` <span class="badge" style="background:#059669;color:#fff;font-size:9.5px;font-weight:700;cursor:pointer;padding:2px 6px;border-radius:6px;display:inline-flex;align-items:center;gap:3px;" onclick="event.stopPropagation();showSecurityDepositModal('${b.booking_id}')" title="Security Deposit Fully Refunded">🛡️ Sec: ${amtStr} (Refunded)</span>`;
  } else if (sec.status === 'partially_refunded') {
    const ded = (sec.deductedAmount || 0).toLocaleString('en-IN');
    const ref = (sec.refundAmount || 0).toLocaleString('en-IN');
    return ` <span class="badge" style="background:#7C3AED;color:#fff;font-size:9.5px;font-weight:700;cursor:pointer;padding:2px 6px;border-radius:6px;display:inline-flex;align-items:center;gap:3px;" onclick="event.stopPropagation();showSecurityDepositModal('${b.booking_id}')" title="Damage Deducted: ₹${ded}, Refunded: ₹${ref}">🛡️ Sec: ${amtStr} (-₹${ded})</span>`;
  } else if (sec.status === 'retained') {
    return ` <span class="badge red" style="font-size:9.5px;font-weight:700;cursor:pointer;padding:2px 6px;border-radius:6px;display:inline-flex;align-items:center;gap:3px;" onclick="event.stopPropagation();showSecurityDepositModal('${b.booking_id}')" title="Security Deposit Fully Retained for Damage">🛡️ Sec: ${amtStr} (Retained)</span>`;
  }
  return '';
}
window.getSecurityDepositBadge = getSecurityDepositBadge;


// ============ GUEST LEDGER & DATE-WISE STATEMENT ============
function formatDateDisplay(dStr) {
  if (!dStr) return '-';
  const clean = String(dStr).split('T')[0];
  const parts = clean.split('-');
  if (parts.length === 3) {
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    const dateObj = new Date(y, m, d);
    if (!isNaN(dateObj)) {
      return dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }
  }
  return clean;
}

async function showGuestLedger(guestName, bookingId, phone, airbnbCode, initialFromDate, initialToDate) {
  let cleanPhone = phone ? String(phone).replace(/\D/g, '').replace(/^91/, '').replace(/^0/, '') : '';
  
  let q = sb.from('guest_register')
    .select('*, rooms(nickname, unit_no, property_name)')
    .order('check_in', { ascending: true }); // chronological order for statement

  if (cleanPhone.length >= 10 && guestName) {
    q = q.or(`phone.eq.${cleanPhone},phone.eq.91${cleanPhone},phone.eq.+91${cleanPhone},guest_name.eq.${guestName}`);
  } else if (cleanPhone.length >= 10) {
    q = q.or(`phone.eq.${cleanPhone},phone.eq.91${cleanPhone},phone.eq.+91${cleanPhone}`);
  } else if (bookingId && !guestName) {
    q = q.eq('booking_id', bookingId);
  } else if (airbnbCode) {
    q = q.eq('airbnb_confirmation_code', airbnbCode);
  } else if (guestName) {
    q = q.eq('guest_name', guestName);
  }

  const { data: rawBookings } = await q;
  let allBookings = rawBookings || [];

  // Fallback: If no exact match and guestName exists, try ilike
  if (!allBookings.length && guestName) {
    const { data: fallbackBookings } = await sb.from('guest_register')
      .select('*, rooms(nickname, unit_no, property_name)')
      .ilike('guest_name', `%${guestName.trim()}%`)
      .order('check_in', { ascending: true });
    allBookings = fallbackBookings || [];
  }

  // Extra safety guard: If online booking or no verified phone, strictly isolate to this booking if explicitly specified
  if (bookingId && cleanPhone.length < 10 && !guestName) {
    allBookings = allBookings.filter(b => b.booking_id === bookingId);
  }

  if (!allBookings.length) {
    fsn.info('Info', 'No bookings found for: ' + (guestName || phone || bookingId));
    return;
  }

  // Derive resolved guest name and clean phone
  const resolvedGuestName = allBookings[0]?.guest_name || guestName || 'Guest';
  if (!cleanPhone) {
    const foundWithPhone = allBookings.find(b => b.phone && String(b.phone).replace(/\D/g, '').length >= 10);
    if (foundWithPhone) {
      cleanPhone = String(foundWithPhone.phone).replace(/\D/g, '').replace(/^91/, '').replace(/^0/, '');
    }
  }
  const displayPhone = cleanPhone || (allBookings[0]?.phone || '');

  // Fetch all payments for these bookings
  const bkIds = allBookings.map(b => b.booking_id);
  const { data: rawPayments } = await sb.from('payment_history')
    .select('booking_id, amount, payment_mode, payment_date, verification_status, notes')
    .in('booking_id', bkIds)
    .neq('verification_status', 'rejected');
  const allPayments = rawPayments || [];

  const payMap = {};
  allPayments.forEach(p => {
    payMap[p.booking_id] = (payMap[p.booking_id] || 0) + (p.amount || 0);
  });

  // Calculate distinct months present in guest stays for quick filter chips
  const distinctMonths = [];
  allBookings.forEach(b => {
    if (b.check_in && b.check_in.length >= 7) {
      const ym = b.check_in.slice(0, 7);
      if (!distinctMonths.includes(ym)) distinctMonths.push(ym);
    }
    if (b.check_out && b.check_out.length >= 7) {
      const ym = b.check_out.slice(0, 7);
      if (!distinctMonths.includes(ym)) distinctMonths.push(ym);
    }
  });
  distinctMonths.sort();

  // Create Modal
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.id = 'guestLedgerModal';

  // Robust close handler (cleans up keydown listener and removes modal)
  function closeGuestLedgerHandler() {
    document.removeEventListener('keydown', handleGlEsc);
    const existing = document.getElementById('guestLedgerModal');
    if (existing) existing.remove();
  }
  window.closeGuestLedger = closeGuestLedgerHandler;

  function handleGlEsc(e) {
    if (e.key === 'Escape' || e.keyCode === 27) {
      closeGuestLedgerHandler();
    }
  }
  document.addEventListener('keydown', handleGlEsc);

  modal.onclick = e => { if (e.target === modal) closeGuestLedgerHandler(); };

  modal.innerHTML = `
    <!-- Persistent Floating Close Button (Always pinned in viewport top-right for phone/tablet) -->
    <button type="button" class="gl-floating-close-btn" onclick="window.closeGuestLedger()" aria-label="Close Guest Ledger" title="Close Ledger (ESC)">✕</button>

    <div class="modal-box" style="max-width:960px;width:95vw;max-height:92vh;overflow-y:auto;padding:24px;border-radius:14px;box-shadow:0 25px 50px -12px rgba(0,0,0,0.25);position:relative;">
      
      <!-- Sticky Top Header Bar (Stays pinned when scrolling through ledger records) -->
      <div class="gl-sticky-header">
        <div style="display:flex;align-items:center;gap:10px;flex:1;min-width:0;">
          <button type="button" class="gl-header-back-btn" onclick="window.closeGuestLedger()" title="Close Ledger">
            ✕ Close
          </button>
          <div style="min-width:0;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <h2 style="margin:0;font-size:18px;color:var(--dark);display:flex;align-items:center;gap:6px;">
                <span>👤</span> <span>Guest Ledger & Statement</span>
              </h2>
              <span style="font-size:16px;font-weight:700;color:#1E293B;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">— ${escapeHtml(resolvedGuestName)}</span>
            </div>
            <div style="margin-top:3px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:12px;color:#64748B;">
              ${displayPhone ? `
                <span style="display:inline-flex;align-items:center;gap:4px;background:#F1F5F9;padding:2px 7px;border-radius:5px;font-weight:600;color:#334155;">
                  📞 ${displayPhone}
                </span>
                <a href="https://wa.me/${window.toWhatsAppPhone ? window.toWhatsAppPhone(displayPhone) : (displayPhone.length === 10 ? '91' + displayPhone : displayPhone)}" target="_blank" style="color:#16A34A;text-decoration:none;font-weight:700;">
                  💬 WhatsApp
                </a>
                <a href="tel:${displayPhone}" style="color:#3A071E;text-decoration:none;font-weight:600;">
                  📱 Call
                </a>
              ` : '<span style="color:#94A3B8;">No phone recorded</span>'}
              <span style="color:#CBD5E1;">•</span>
              <span>Total Stays: <strong>${allBookings.length}</strong></span>
            </div>
          </div>
        </div>

        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
          ${(() => {
            const t = getLoyaltyTier(allBookings.length);
            return `<div class="gl-tier-badge" style="display:inline-flex;align-items:center;gap:5px;padding:5px 12px;background:linear-gradient(135deg, ${t.color}, #334155);color:#fff;border-radius:20px;font-size:11.5px;font-weight:700;">
              <span>${t.icon}</span> <span>${t.tier} Member</span>
            </div>`;
          })()}
          <button type="button" class="gl-top-close-btn" onclick="window.closeGuestLedger()" title="Close Ledger (ESC)">
            ✕ Close
          </button>
        </div>
      </div>

      <!-- Date Range Filter Card -->
      <div style="background:#F8FAFC;border:1.5px solid #E2E8F0;border-radius:12px;padding:14px 16px;margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <div style="font-weight:700;font-size:13px;color:#1E293B;display:flex;align-items:center;gap:6px;">
            <span>📅</span> <span>Filter Statement by Date (किसी भी तारीख से तारीख तक विवरण):</span>
          </div>
          <div id="glActiveFilterBanner" style="font-size:12px;color:#475569;font-weight:600;"></div>
        </div>

        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:6px;">
            <label style="font-size:12px;font-weight:600;color:#64748B;">From Date:</label>
            <input type="date" id="glFromDate" value="${initialFromDate || ''}" style="padding:6px 10px;border:1px solid #CBD5E1;border-radius:6px;font-size:13px;">
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <label style="font-size:12px;font-weight:600;color:#64748B;">To Date:</label>
            <input type="date" id="glToDate" value="${initialToDate || ''}" style="padding:6px 10px;border:1px solid #CBD5E1;border-radius:6px;font-size:13px;">
          </div>
          <button type="button" class="btn-sm" style="background:#4F46E5;color:#fff;font-weight:700;padding:6px 14px;" onclick="window._glApplyFilter()">
            🔍 Filter Period
          </button>
          <button type="button" class="btn-sm outline" style="padding:6px 12px;" onclick="window._glResetFilter()">
            All Time
          </button>
        </div>

        <!-- Quick Preset Pills -->
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:10px;padding-top:10px;border-top:1px dashed #E2E8F0;">
          <span style="font-size:11px;color:#64748B;font-weight:600;text-transform:uppercase;">Quick Presets:</span>
          <button type="button" class="gl-preset-pill" onclick="window._glSetPreset('this-month')">This Month</button>
          <button type="button" class="gl-preset-pill" onclick="window._glSetPreset('last-month')">Last Month</button>
          <button type="button" class="gl-preset-pill" onclick="window._glSetPreset('last-30')">Last 30 Days</button>
          <button type="button" class="gl-preset-pill" onclick="window._glSetPreset('all')">All Stays</button>
          ${distinctMonths.map(ym => {
            const [y, m] = ym.split('-');
            const mName = new Date(parseInt(y), parseInt(m) - 1, 1).toLocaleString('en-US', { month: 'short' });
            return `<button type="button" class="gl-preset-pill" onclick="window._glSetMonth('${ym}')">${mName} ${y}</button>`;
          }).join('')}
        </div>
      </div>

      <!-- Dynamic Content Wrapper -->
      <div id="glDynamicContent"></div>

      <!-- Bottom Action Row (Sticky at bottom so always accessible) -->
      <div id="glActionButtons" class="btn-row gl-sticky-footer"></div>
    </div>
  `;

  // Attach quick pill and mobile-friendly sticky styling
  const styleEl = document.createElement('style');
  styleEl.textContent = `
    .gl-floating-close-btn {
      position: fixed;
      top: 12px;
      right: 12px;
      z-index: 1000005;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: #EF4444;
      color: #FFFFFF;
      border: 2.5px solid #FFFFFF;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45);
      font-size: 20px;
      font-weight: 900;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.15s ease;
      touch-action: manipulation;
    }
    .gl-floating-close-btn:hover, .gl-floating-close-btn:active {
      background: #DC2626;
      transform: scale(1.08);
    }
    .gl-sticky-header {
      position: sticky;
      top: -24px;
      margin: -24px -24px 16px -24px;
      padding: 14px 20px;
      background: #FFFFFF;
      border-bottom: 2px solid #E2E8F0;
      border-top-left-radius: 14px;
      border-top-right-radius: 14px;
      z-index: 99;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.05);
    }
    .gl-top-close-btn {
      background: #EF4444;
      color: #FFFFFF;
      border: none;
      padding: 8px 16px;
      border-radius: 8px;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      box-shadow: 0 2px 6px rgba(239,68,68,0.25);
      white-space: nowrap;
      min-height: 38px;
      transition: background 0.15s ease;
    }
    .gl-top-close-btn:hover, .gl-top-close-btn:active {
      background: #DC2626;
    }
    .gl-header-back-btn {
      background: #FEE2E2;
      color: #DC2626;
      border: 1px solid #FCA5A5;
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 12.5px;
      font-weight: 700;
      cursor: pointer;
      display: none;
      align-items: center;
      gap: 4px;
      white-space: nowrap;
      min-height: 36px;
    }
    .gl-header-back-btn:hover, .gl-header-back-btn:active {
      background: #FCA5A5;
      color: #991B1B;
    }
    .gl-sticky-footer {
      position: sticky;
      bottom: -24px;
      margin: 16px -24px -24px -24px;
      padding: 12px 20px;
      background: #FFFFFF;
      border-top: 2px solid #E2E8F0;
      border-bottom-left-radius: 14px;
      border-bottom-right-radius: 14px;
      z-index: 90;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      box-shadow: 0 -4px 12px rgba(0,0,0,0.06);
    }
    .gl-preset-pill {
      background: #FFFFFF;
      border: 1px solid #CBD5E1;
      color: #334155;
      font-size: 11.5px;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: 14px;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .gl-preset-pill:hover {
      background: #EEF2FF;
      border-color: #6366F1;
      color: #4338CA;
    }
    .gl-preset-pill.active {
      background: #4F46E5;
      border-color: #4F46E5;
      color: #FFFFFF;
    }
    @media (max-width: 768px) {
      #guestLedgerModal .modal-box {
        width: 98vw !important;
        max-width: 98vw !important;
        max-height: 94vh !important;
        padding: 14px 12px !important;
        border-radius: 12px !important;
      }
      .gl-sticky-header {
        top: -14px !important;
        margin: -14px -12px 12px -12px !important;
        padding: 10px 12px !important;
        border-top-left-radius: 12px !important;
        border-top-right-radius: 12px !important;
      }
      .gl-header-back-btn {
        display: inline-flex !important;
      }
      .gl-tier-badge {
        display: none !important;
      }
      .gl-sticky-footer {
        bottom: -14px !important;
        margin: 14px -12px -14px -12px !important;
        padding: 10px 12px !important;
        border-bottom-left-radius: 12px !important;
        border-bottom-right-radius: 12px !important;
      }
      .gl-floating-close-btn {
        top: 8px !important;
        right: 8px !important;
        width: 42px !important;
        height: 42px !important;
        font-size: 20px !important;
      }
    }
  `;
  modal.appendChild(styleEl);

  // Active filter state
  let currentFrom = initialFromDate || '';
  let currentTo = initialToDate || '';
  const excludedBkIds = new Set(); // Stays the owner chooses not to send for payment recovery (without deleting)

  // Function to render statement content based on date window
  function renderStatement(fromDate, toDate) {
    currentFrom = fromDate || '';
    currentTo = toDate || '';

    // Filter bookings: stay overlaps [fromDate, toDate]
    let filteredBookings = allBookings;
    if (fromDate || toDate) {
      filteredBookings = allBookings.filter(b => {
        const ci = b.check_in || '';
        const co = b.check_out || b.check_in || '';
        if (fromDate && toDate) return ci <= toDate && co >= fromDate;
        if (fromDate) return co >= fromDate;
        if (toDate) return ci <= toDate;
        return true;
      });
    }

    // Active stays included in statement (excluding any stays unticked by owner for recovery)
    const activeBookings = filteredBookings.filter(b => !excludedBkIds.has(b.booking_id));

    // Filter payments: belongs to active stays or payment_date in range
    const activeBkIds = new Set(activeBookings.map(b => b.booking_id));
    let filteredPayments = allPayments.filter(p => activeBkIds.has(p.booking_id));
    if (fromDate || toDate) {
      allPayments.forEach(p => {
        if (p.payment_date) {
          const inWindow = (!fromDate || p.payment_date >= fromDate) && (!toDate || p.payment_date <= toDate);
          if (inWindow && !filteredPayments.includes(p)) filteredPayments.push(p);
        }
      });
    }

    // Totals for active (included) window
    const totalAmount = activeBookings.reduce((s, b) => s + (b.total_amount || 0), 0);
    const totalPaid = activeBookings.reduce((s, b) => s + (payMap[b.booking_id] || 0), 0);
    const totalDue = Math.max(0, totalAmount - totalPaid);
    const totalNights = activeBookings.reduce((s, b) => {
      if (b.check_in && b.check_out) return s + calcNights(b.check_in, b.check_out);
      return s;
    }, 0);

    const modalUpiQrString = totalDue > 0
      ? `upi://pay?pa=8299600709@ybl&pn=Firoz%20Khan%20TUHH&am=${totalDue}&cu=INR&tn=${encodeURIComponent('TUHH Stay Statement ' + (resolvedGuestName || 'Guest'))}`
      : `upi://pay?pa=8299600709@ybl&pn=Firoz%20Khan%20TUHH&cu=INR&tn=${encodeURIComponent('The Unique Haven Homes')}`;
    const modalQrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=2&color=0F172A&bgcolor=FFFFFF&data=${encodeURIComponent(modalUpiQrString)}`;

    // Filter Banner Text
    const bannerEl = modal.querySelector('#glActiveFilterBanner');
    if (bannerEl) {
      if (fromDate || toDate) {
        const fTxt = fromDate ? formatDateDisplay(fromDate) : 'Start';
        const tTxt = toDate ? formatDateDisplay(toDate) : 'Present';
        bannerEl.innerHTML = `<span style="background:#EEF2FF;color:#4338CA;padding:3px 8px;border-radius:4px;border:1px solid #C7D2FE;">📌 Showing: <strong>${fTxt}</strong> to <strong>${tTxt}</strong> (${activeBookings.length} of ${allBookings.length} stays included)</span>`;
      } else {
        bannerEl.innerHTML = `<span style="color:#64748B;">Showing ${activeBookings.length} active stay(s) of ${allBookings.length} total</span>`;
      }
    }

    // Dynamic Content HTML
    const contentEl = modal.querySelector('#glDynamicContent');
    if (!contentEl) return;

    contentEl.innerHTML = `
      <!-- Exclusion alert banner if any booking is excluded -->
      ${excludedBkIds.size > 0 ? `
        <div style="background:#FFFBEB;border:1.5px solid #FCD34D;color:#92400E;padding:8px 14px;border-radius:8px;font-size:12px;font-weight:600;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <div>
            ⚠️ <strong>${excludedBkIds.size} booking(s) excluded from recovery statement</strong>. Unselected stays are skipped from totals and WhatsApp/PDF statement, but remain 100% saved in the system.
          </div>
          <button type="button" class="btn-sm" style="background:#D97706;color:#fff;padding:2px 10px;font-size:11px;font-weight:700;border:none;border-radius:4px;cursor:pointer;" onclick="window._glResetExcluded()">
            🔄 Include All Stays
          </button>
        </div>
      ` : ''}

      <!-- Stat Cards -->
      <div class="stat-grid" style="grid-template-columns:repeat(auto-fit, minmax(140px, 1fr));gap:10px;margin-bottom:14px;">
        <div class="stat-card" style="border-left:4px solid #B5892D;padding:10px 14px;">
          <div class="stat-num" style="font-size:22px;color:#1E293B;">${activeBookings.length}${excludedBkIds.size > 0 ? ` <span style="font-size:12px;color:#94A3B8;">(${allBookings.length})</span>` : ''}</div>
          <div class="stat-label" style="font-size:11px;color:#64748B;font-weight:700;text-transform:uppercase;">Stays for Recovery</div>
        </div>
        <div class="stat-card" style="border-left:4px solid #06B6D4;padding:10px 14px;">
          <div class="stat-num" style="font-size:22px;color:#1E293B;">${totalNights}</div>
          <div class="stat-label" style="font-size:11px;color:#64748B;font-weight:700;text-transform:uppercase;">Nights</div>
        </div>
        <div class="stat-card" style="border-left:4px solid #8B5CF6;padding:10px 14px;">
          <div class="stat-num" style="font-size:22px;color:#1E293B;">₹${totalAmount.toLocaleString('en-IN')}</div>
          <div class="stat-label" style="font-size:11px;color:#64748B;font-weight:700;text-transform:uppercase;">Statement Billed</div>
        </div>
        <div class="stat-card" style="border-left:4px solid #10B981;padding:10px 14px;">
          <div class="stat-num" style="font-size:22px;color:#059669;">₹${totalPaid.toLocaleString('en-IN')}</div>
          <div class="stat-label" style="font-size:11px;color:#64748B;font-weight:700;text-transform:uppercase;">Total Paid</div>
        </div>
        <div class="stat-card" style="border-left:4px solid ${totalDue > 0 ? '#EF4444' : '#10B981'};padding:10px 14px;background:${totalDue > 0 ? '#FEF2F2' : '#F0FDF4'};">
          <div class="stat-num" style="font-size:22px;color:${totalDue > 0 ? '#DC2626' : '#059669'};font-weight:800;">₹${totalDue.toLocaleString('en-IN')}</div>
          <div class="stat-label" style="font-size:11px;color:${totalDue > 0 ? '#DC2626' : '#059669'};font-weight:700;text-transform:uppercase;">Balance Due</div>
        </div>
      </div>

      <!-- Colorful Quick UPI QR & Instant Settlement Card -->
      ${totalDue > 0 ? `
        <div style="background:linear-gradient(135deg, #FFF1F2 0%, #FEF2F2 60%, #F5F3FF 100%);border:1.5px solid #FCA5A5;border-radius:12px;padding:14px 18px;margin-bottom:16px;box-shadow:0 4px 12px rgba(239,68,68,0.08);">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
            <div>
              <div style="font-size:15px;font-weight:800;color:#991B1B;display:flex;align-items:center;gap:6px;">
                <span>⚠️</span> <span>Outstanding Balance Due: <span style="color:#DC2626;">₹${totalDue.toLocaleString('en-IN')}</span></span>
              </div>
              <div style="font-size:11.5px;color:#7F1D1D;margin-top:2px;">
                Instant UPI Settlement for <strong>${resolvedGuestName}</strong> · PhonePe / GPay / Paytm / BHIM
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <span style="display:inline-block;padding:2px 8px;border-radius:12px;background:#5F259F;color:#FFFFFF;font-size:10px;font-weight:700;">PhonePe</span>
              <span style="display:inline-block;padding:2px 8px;border-radius:12px;background:#1A73E8;color:#FFFFFF;font-size:10px;font-weight:700;">Google Pay</span>
              <span style="display:inline-block;padding:2px 8px;border-radius:12px;background:#00B9F1;color:#FFFFFF;font-size:10px;font-weight:700;">Paytm</span>
              <span style="display:inline-block;padding:2px 8px;border-radius:12px;background:#00796B;color:#FFFFFF;font-size:10px;font-weight:700;">BHIM UPI</span>
            </div>
          </div>

          <!-- Dual Column: QR Code + Details + Actions -->
          <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;background:#FFFFFF;border:1px solid #FECACA;border-radius:10px;padding:12px 16px;">
            <div style="flex-shrink:0;text-align:center;">
              <div style="padding:4px;background:#FFFFFF;border-radius:10px;border:2px solid #818CF8;box-shadow:0 2px 8px rgba(67,56,202,0.15);display:inline-block;">
                <img src="${modalQrImgUrl}" alt="UPI QR Code" style="width:112px;height:112px;display:block;border-radius:6px;" />
              </div>
              <div style="font-size:9.5px;font-weight:800;color:#4338CA;margin-top:4px;">SCAN & PAY ₹${totalDue.toLocaleString('en-IN')}</div>
            </div>
            <div style="flex:1;min-width:230px;">
              <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(130px, 1fr));gap:6px;font-size:12px;margin-bottom:10px;">
                <div><span style="color:#64748B;font-size:11px;">Beneficiary:</span> <strong style="color:#0F172A;">Mr. Firoz Khan</strong></div>
                <div><span style="color:#64748B;font-size:11px;">Official UPI ID:</span> <strong style="color:#4338CA;font-family:monospace;font-size:12.5px;">8299600709@ybl</strong></div>
                <div><span style="color:#64748B;font-size:11px;">PhonePe / Mobile:</span> <strong style="color:#0F172A;">8299600709</strong></div>
                <div><span style="color:#64748B;font-size:11px;">Auto-coded Due:</span> <strong style="color:#DC2626;">₹${totalDue.toLocaleString('en-IN')}</strong></div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn-sm" style="background:#4338CA;color:#FFFFFF;padding:6px 14px;border-radius:6px;font-size:11.5px;font-weight:700;border:none;cursor:pointer;display:inline-flex;align-items:center;gap:5px;" onclick="navigator.clipboard.writeText('8299600709@ybl'); if (window.fsn?.success) { fsn.success('Copied', 'UPI ID 8299600709@ybl copied!'); } else { alert('Copied 8299600709@ybl'); }">
                  📋 Copy UPI ID
                </button>
                <a href="${modalUpiQrString}" style="background:linear-gradient(135deg, #059669, #10B981);color:#FFFFFF;padding:6px 14px;border-radius:6px;font-size:11.5px;font-weight:700;text-decoration:none;display:inline-flex;align-items:center;gap:5px;box-shadow:0 2px 6px rgba(5,150,105,0.25);">
                  📲 Pay ₹${totalDue.toLocaleString('en-IN')} via UPI App
                </a>
              </div>
            </div>
          </div>
        </div>
      ` : `
        <div style="background:#DCFCE7;border:1px solid #86EFAC;color:#166534;padding:10px 14px;border-radius:8px;font-size:12.5px;font-weight:700;margin-bottom:14px;display:flex;align-items:center;gap:8px;">
          <span>✅</span> <span>All included stay records are 100% reconciled and settled. Nil outstanding balance.</span>
        </div>
      `}

      <!-- Date-wise Stays Table -->
      <div style="display:flex;justify-content:space-between;align-items:center;margin:12px 0 6px;">
        <div class="section-title" style="margin:0;font-size:14px;font-weight:700;color:#1E293B;">
          🗓️ Date-wise Stay Records (${filteredBookings.length})
        </div>
        <div style="font-size:11.5px;color:#64748B;">
          💡 <em>Untick checkbox on any row to exclude from statement without deleting booking</em>
        </div>
      </div>

      <div class="table-wrap" style="border:1px solid #E2E8F0;border-radius:8px;overflow-x:auto;">
        <table style="width:100%;font-size:12.5px;">
          <thead style="background:#F1F5F9;">
            <tr>
              <th style="padding:8px 6px;text-align:center;width:75px;" title="Include in Statement & Payment Recovery?">Recovery</th>
              <th style="padding:8px 8px;text-align:center;width:25px;">#</th>
              <th style="padding:8px 10px;">Check-In</th>
              <th style="padding:8px 10px;">Check-Out</th>
              <th style="padding:8px 10px;">Property / Unit</th>
              <th style="padding:8px 10px;text-align:center;">Mode</th>
              <th style="padding:8px 10px;text-align:center;">Nights</th>
              <th style="padding:8px 10px;text-align:right;">Billed</th>
              <th style="padding:8px 10px;text-align:right;">Paid</th>
              <th style="padding:8px 10px;text-align:right;">Balance Due</th>
              <th style="padding:8px 10px;text-align:center;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${filteredBookings.length ? filteredBookings.map((b, idx) => {
              const isExcluded = excludedBkIds.has(b.booking_id);
              const pd = payMap[b.booking_id] || 0;
              const isAirbnb = b.booking_mode === 'Online-Airbnb' || !!b.airbnb_confirmation_code;
              const isPendingCsv = isAirbnb && (b.total_amount === 0 || b.payment_status === 'Pending CSV Payout');
              const due = isPendingCsv ? 0 : Math.max(0, (b.total_amount || 0) - pd);
              const nights = (b.check_in && b.check_out) ? calcNights(b.check_in, b.check_out) : 1;
              const unitTitle = propLabel(b.rooms) || b.room_id || '-';

              const rowStyle = isExcluded
                ? 'background:#F8FAFC;opacity:0.6;border-bottom:1px solid #E2E8F0;'
                : `border-bottom:1px solid #F1F5F9;${due > 0 ? 'background:#FFFDFD;' : ''}`;

              return `
                <tr style="${rowStyle}">
                  <td style="text-align:center;">
                    <label style="cursor:pointer;display:inline-flex;align-items:center;gap:3px;font-size:10.5px;font-weight:700;">
                      <input type="checkbox" ${isExcluded ? '' : 'checked'}
                        onchange="window._glToggleExclude('${b.booking_id}', this.checked)"
                        style="width:16px;height:16px;cursor:pointer;accent-color:#4F46E5;">
                      <span style="color:${isExcluded ? '#DC2626' : '#16A34A'};">${isExcluded ? '🚫 Skip' : '✅ Send'}</span>
                    </label>
                  </td>
                  <td style="text-align:center;color:#64748B;font-size:11px;">${idx + 1}</td>
                  <td style="font-weight:600;white-space:nowrap;color:#1E293B;">${formatDateDisplay(b.check_in)}</td>
                  <td style="white-space:nowrap;color:#475569;">${formatDateDisplay(b.check_out)}</td>
                  <td><strong>${unitTitle}</strong></td>
                  <td style="text-align:center;"><span class="channel-badge ${isAirbnb ? 'channel-airbnb' : 'channel-direct'}" style="font-size:10px;">${isAirbnb ? 'Airbnb' : 'Direct'}</span></td>
                  <td style="text-align:center;color:#475569;">${nights}N</td>
                  <td style="text-align:right;font-weight:600;${isExcluded ? 'text-decoration:line-through;color:#94A3B8;' : ''}">${isPendingCsv ? ((b.total_amount || 0) > 0 ? `₹${(b.total_amount || 0).toLocaleString('en-IN')} <span class="badge yellow" style="font-size:9px;">⏳ Verify CSV</span>` : '<span class="badge yellow" style="font-size:10px;">⏳ Pending CSV</span>') : '₹' + (b.total_amount || 0).toLocaleString('en-IN')}</td>
                  <td style="text-align:right;color:#059669;font-weight:600;${isExcluded ? 'text-decoration:line-through;' : ''}">${isPendingCsv ? '-' : '₹' + pd.toLocaleString('en-IN')}</td>
                  <td style="text-align:right;font-weight:700;">
                    ${isPendingCsv ? '-' : (isExcluded
                      ? `<span style="color:#94A3B8;text-decoration:line-through;font-size:11px;">₹${due.toLocaleString('en-IN')}</span> <span class="badge" style="font-size:9px;background:#F1F5F9;color:#64748B;">🚫 Skipped</span>`
                      : (due > 0 ? `<span style="color:#DC2626;">₹${due.toLocaleString('en-IN')}</span>` : '<span style="color:#059669;">₹0</span>')
                    )}
                  </td>
                  <td style="text-align:center;white-space:nowrap;">
                    <button class="btn-sm" style="background:#0F172A;color:#fff;padding:2px 7px;font-size:10.5px;font-weight:700;border:none;border-radius:4px;cursor:pointer;margin-right:2px;" onclick="window.openBookingReceiptModal('${b.booking_id}')" title="Receipt">📄 Receipt</button>
                    <button class="btn-sm" style="background:#3A071E;color:#fff;padding:2px 7px;font-size:10.5px;font-weight:700;border:none;border-radius:4px;cursor:pointer;margin-right:2px;" onclick="window.openWithoutGSTInvoiceModal('${b.booking_id}')" title="Without GST Bill">📄 Bill (No-GST)</button>
                    <button class="btn-sm" style="background:#B45309;color:#fff;padding:2px 7px;font-size:10.5px;font-weight:700;border:none;border-radius:4px;cursor:pointer;" onclick="window.openGSTInvoiceModal('${b.booking_id}')" title="GST Tax Invoice">🧾 GST Bill</button>
                  </td>
                </tr>
              `;
            }).join('') : '<tr><td colspan="11" style="text-align:center;padding:16px;color:#94A3B8;">No stays found in the selected date range.</td></tr>'}
          </tbody>
          ${activeBookings.length ? `
            <tfoot style="background:#F8FAFC;font-weight:700;border-top:2px solid #CBD5E1;">
              <tr>
                <td colspan="6" style="padding:9px 10px;text-align:right;color:#475569;">Active Statement Totals (${activeBookings.length} stays):</td>
                <td style="padding:9px 10px;text-align:center;color:#1E293B;">${totalNights}N</td>
                <td style="padding:9px 10px;text-align:right;color:#1E293B;">₹${totalAmount.toLocaleString('en-IN')}</td>
                <td style="padding:9px 10px;text-align:right;color:#059669;">₹${totalPaid.toLocaleString('en-IN')}</td>
                <td style="padding:9px 10px;text-align:right;color:${totalDue > 0 ? '#DC2626' : '#059669'};">₹${totalDue.toLocaleString('en-IN')}</td>
                <td></td>
              </tr>
            </tfoot>
          ` : ''}
        </table>
      </div>

      <!-- Payment Log -->
      <div class="section-title" style="margin:16px 0 6px;font-size:13px;font-weight:700;color:#1E293B;">
        💳 Payment Receipts Log (${filteredPayments.length})
      </div>
      <div class="table-wrap" style="border:1px solid #E2E8F0;border-radius:8px;overflow-x:auto;">
        <table style="width:100%;font-size:12px;">
          <thead style="background:#F1F5F9;">
            <tr>
              <th style="padding:6px 10px;">Date</th>
              <th style="padding:6px 10px;text-align:right;">Amount</th>
              <th style="padding:6px 10px;">Mode</th>
              <th style="padding:6px 10px;">Related Stay Unit</th>
              <th style="padding:6px 10px;">Notes / Remarks</th>
            </tr>
          </thead>
          <tbody>
            ${filteredPayments.length ? filteredPayments.sort((a, b) => (b.payment_date || '').localeCompare(a.payment_date || '')).map(p => {
              const matchedBk = allBookings.find(b => b.booking_id === p.booking_id);
              const roomName = matchedBk ? (propLabel(matchedBk.rooms) || matchedBk.room_id) : '-';
              return `
                <tr style="border-bottom:1px solid #F1F5F9;">
                  <td style="font-weight:600;color:#334155;">${formatDateDisplay(p.payment_date)}</td>
                  <td style="text-align:right;color:#059669;font-weight:700;">₹${(p.amount || 0).toLocaleString('en-IN')}</td>
                  <td><span class="badge" style="background:#F1F5F9;color:#334155;font-size:10.5px;">${p.payment_mode || '-'}</span></td>
                  <td>${roomName}</td>
                  <td style="color:#64748B;">${p.notes || '-'}</td>
                </tr>
              `;
            }).join('') : '<tr><td colspan="5" style="text-align:center;padding:12px;color:#94A3B8;">No payments recorded in this period</td></tr>'}
          </tbody>
        </table>
      </div>
    `;

    // Render Action Buttons
    const actionEl = modal.querySelector('#glActionButtons');
    if (actionEl) {
      actionEl.innerHTML = `
        <button type="button" onclick="window._glPrintStatement()" style="background:#00A699;color:#fff;font-weight:700;padding:8px 16px;border:none;border-radius:8px;cursor:pointer;">
          🖨️ Print / PDF Statement (${activeBookings.length})
        </button>
        <button type="button" onclick="window._glExportCSV()" style="background:#059669;color:#fff;font-weight:700;padding:8px 16px;border:none;border-radius:8px;cursor:pointer;">
          📥 Export CSV (${activeBookings.length})
        </button>
        <button type="button" onclick="window._glWhatsAppStatement()" style="background:#25D366;color:#fff;font-weight:700;padding:8px 16px;border:none;border-radius:8px;cursor:pointer;">
          📱 WhatsApp Statement (${activeBookings.length})
        </button>
        <button type="button" onclick="window._glCopyStatement()" style="background:#B5892D;color:#fff;font-weight:700;padding:8px 16px;border:none;border-radius:8px;cursor:pointer;">
          📋 Copy Statement
        </button>
        <button type="button" onclick="window.openCustomPaymentQRModal({ guestName: '${escapeHtml(resolvedGuestName)}', phone: '${escapeHtml(displayPhone)}', amount: ${totalDue > 0 ? totalDue : 0} })" style="background:linear-gradient(135deg, #4F46E5, #6366F1);color:#fff;font-weight:700;padding:8px 16px;border:none;border-radius:8px;cursor:pointer;">
          💳 Send Custom QR
        </button>
        ${activeBookings.length ? `
          <button type="button" onclick="window.openBookingReceiptModal('${activeBookings[activeBookings.length - 1]?.booking_id}')" style="background:#0F172A;color:#fff;font-weight:700;padding:8px 14px;border:none;border-radius:8px;cursor:pointer;">
            📄 Latest Receipt
          </button>
        ` : ''}
        <button type="button" onclick="window.closeGuestLedger()" style="background:#FEF2F2;color:#DC2626;border:1.5px solid #FCA5A5;font-weight:700;padding:8px 18px;border-radius:8px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;min-height:38px;margin-left:auto;font-size:13px;">
          ✕ Close Ledger / बंद करें
        </button>
      `;
    }
  }

  // Window bridge functions for modal interactions
  window._glApplyFilter = () => {
    const f = modal.querySelector('#glFromDate')?.value || '';
    const t = modal.querySelector('#glToDate')?.value || '';
    renderStatement(f, t);
  };

  window._glResetFilter = () => {
    const fIn = modal.querySelector('#glFromDate');
    const tIn = modal.querySelector('#glToDate');
    if (fIn) fIn.value = '';
    if (tIn) tIn.value = '';
    renderStatement('', '');
  };

  window._glToggleExclude = (bkId, isIncluded) => {
    if (!isIncluded) {
      excludedBkIds.add(bkId);
    } else {
      excludedBkIds.delete(bkId);
    }
    renderStatement(currentFrom, currentTo);
  };

  window._glResetExcluded = () => {
    excludedBkIds.clear();
    renderStatement(currentFrom, currentTo);
  };

  window._glSetMonth = (ym) => {
    const [y, m] = ym.split('-').map(Number);
    const startDate = `${ym}-01`;
    const lastDay = new Date(y, m, 0).getDate();
    const endDate = `${ym}-${String(lastDay).padStart(2, '0')}`;
    const fIn = modal.querySelector('#glFromDate');
    const tIn = modal.querySelector('#glToDate');
    if (fIn) fIn.value = startDate;
    if (tIn) tIn.value = endDate;
    renderStatement(startDate, endDate);
  };

  window._glSetPreset = (preset) => {
    const today = new Date();
    const curYear = today.getFullYear();
    const curMonth = today.getMonth(); // 0-indexed

    let s = '', e = '';
    if (preset === 'this-month') {
      s = `${curYear}-${String(curMonth + 1).padStart(2, '0')}-01`;
      const lastDay = new Date(curYear, curMonth + 1, 0).getDate();
      e = `${curYear}-${String(curMonth + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    } else if (preset === 'last-month') {
      const prevDate = new Date(curYear, curMonth - 1, 1);
      const py = prevDate.getFullYear();
      const pm = prevDate.getMonth();
      s = `${py}-${String(pm + 1).padStart(2, '0')}-01`;
      const lastDay = new Date(py, pm + 1, 0).getDate();
      e = `${py}-${String(pm + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    } else if (preset === 'last-30') {
      const past = new Date(today);
      past.setDate(past.getDate() - 30);
      s = past.toISOString().slice(0, 10);
      e = today.toISOString().slice(0, 10);
    } else if (preset === 'all') {
      s = '';
      e = '';
    }

    const fIn = modal.querySelector('#glFromDate');
    const tIn = modal.querySelector('#glToDate');
    if (fIn) fIn.value = s;
    if (tIn) tIn.value = e;
    renderStatement(s, e);
  };

  window._glPrintStatement = () => {
    const curBookings = allBookings.filter(b => {
      if (excludedBkIds.has(b.booking_id)) return false;
      const ci = b.check_in || '';
      const co = b.check_out || b.check_in || '';
      if (currentFrom && currentTo) return ci <= currentTo && co >= currentFrom;
      if (currentFrom) return co >= currentFrom;
      if (currentTo) return ci <= currentTo;
      return true;
    });
    const fBkIds = new Set(curBookings.map(b => b.booking_id));
    const curPays = allPayments.filter(p => fBkIds.has(p.booking_id));
    printGuestLedger(resolvedGuestName, displayPhone, curBookings, curPays, currentFrom, currentTo);
  };

  window._glWhatsAppStatement = () => {
    const curBookings = allBookings.filter(b => {
      if (excludedBkIds.has(b.booking_id)) return false;
      const ci = b.check_in || '';
      const co = b.check_out || b.check_in || '';
      if (currentFrom && currentTo) return ci <= currentTo && co >= currentFrom;
      if (currentFrom) return co >= currentFrom;
      if (currentTo) return ci <= currentTo;
      return true;
    });
    const fBkIds = new Set(curBookings.map(b => b.booking_id));
    const curPays = allPayments.filter(p => fBkIds.has(p.booking_id));
    whatsappGuestLedger(resolvedGuestName, displayPhone, curBookings, curPays, currentFrom, currentTo);
  };

  window._glCopyStatement = () => {
    const curBookings = allBookings.filter(b => {
      if (excludedBkIds.has(b.booking_id)) return false;
      const ci = b.check_in || '';
      const co = b.check_out || b.check_in || '';
      if (currentFrom && currentTo) return ci <= currentTo && co >= currentFrom;
      if (currentFrom) return co >= currentFrom;
      if (currentTo) return ci <= currentTo;
      return true;
    });
    const totAmt = curBookings.reduce((s, b) => s + (b.total_amount || 0), 0);
    const totPd = curBookings.reduce((s, b) => s + (payMap[b.booking_id] || 0), 0);
    const totDue = Math.max(0, totAmt - totPd);
    const periodStr = (currentFrom && currentTo) ? `${formatDateDisplay(currentFrom)} to ${formatDateDisplay(currentTo)}` : 'All Time';

    let txt = `THE UNIQUE HAVEN HOMES - GUEST STATEMENT\n`;
    txt += `Guest: ${resolvedGuestName} | Phone: ${displayPhone || '-'}\n`;
    txt += `Period: ${periodStr}\n`;
    txt += `Stays: ${curBookings.length} | Billed: Rs.${totAmt.toLocaleString('en-IN')} | Paid: Rs.${totPd.toLocaleString('en-IN')} | Due: Rs.${totDue.toLocaleString('en-IN')}\n\n`;
    txt += `Stay Breakdown:\n`;
    curBookings.forEach((b, i) => {
      const pd = payMap[b.booking_id] || 0;
      const d = Math.max(0, (b.total_amount || 0) - pd);
      txt += `${i + 1}. ${formatDateDisplay(b.check_in)} -> ${formatDateDisplay(b.check_out)} (${propLabel(b.rooms) || b.room_id}) | Billed: Rs.${(b.total_amount || 0).toLocaleString('en-IN')} | Paid: Rs.${pd.toLocaleString('en-IN')} | Due: Rs.${d.toLocaleString('en-IN')}\n`;
    });
    txt += `\nNet Balance Due: Rs.${totDue.toLocaleString('en-IN')}\n`;
    txt += `UPI: 8299600709@ybl (Mr. Firoz Khan) | Contact: 8299600709\n`;

    navigator.clipboard.writeText(txt).then(() => {
      fsn.success('Copied', 'Guest statement copied to clipboard!');
    }).catch(() => {
      fsn.info('Copy', 'Could not access clipboard.');
    });
  };

  window._glExportCSV = () => {
    const curBookings = allBookings.filter(b => {
      if (excludedBkIds.has(b.booking_id)) return false;
      const ci = b.check_in || '';
      const co = b.check_out || b.check_in || '';
      if (currentFrom && currentTo) return ci <= currentTo && co >= currentFrom;
      if (currentFrom) return co >= currentFrom;
      if (currentTo) return ci <= currentTo;
      return true;
    });
    const fBkIds = new Set(curBookings.map(b => b.booking_id));
    const curPays = allPayments.filter(p => fBkIds.has(p.booking_id));

    const totAmt = curBookings.reduce((s, b) => s + (b.total_amount || 0), 0);
    const totPd = curBookings.reduce((s, b) => s + (payMap[b.booking_id] || 0), 0);
    const totDue = Math.max(0, totAmt - totPd);
    const periodStr = (currentFrom && currentTo) ? `${currentFrom} to ${currentTo}` : 'All Time';

    let csv = `THE UNIQUE HAVEN HOMES PRIVATE LIMITED - GUEST STATEMENT\n`;
    csv += `Guest Name,"${(resolvedGuestName || '').replace(/"/g, '""')}"\n`;
    csv += `Phone,"${(displayPhone || '').replace(/"/g, '""')}"\n`;
    csv += `Period,"${periodStr}"\n`;
    csv += `Generated On,"${new Date().toLocaleString('en-IN')}"\n`;
    csv += `Total Billed,${totAmt}\n`;
    csv += `Total Paid,${totPd}\n`;
    csv += `Balance Due,${totDue}\n\n`;

    csv += `SECTION 1: STAY RECORDS\n`;
    csv += `#,Check-In,Check-Out,Property / Unit,Booking ID,Mode,Nights,Billed (INR),Paid (INR),Balance Due (INR)\n`;
    curBookings.forEach((b, idx) => {
      const pd = payMap[b.booking_id] || 0;
      const d = Math.max(0, (b.total_amount || 0) - pd);
      const n = (b.check_in && b.check_out) ? calcNights(b.check_in, b.check_out) : 1;
      const unit = (propLabel(b.rooms) || b.room_id || '-').replace(/"/g, '""');
      const isAirbnb = b.booking_mode === 'Online-Airbnb' || !!b.airbnb_confirmation_code;
      csv += `${idx + 1},"${b.check_in || '-'}","${b.check_out || '-'}","${unit}","${b.booking_id || ''}","${isAirbnb ? 'Airbnb' : 'Direct'}",${n},${b.total_amount || 0},${pd},${d}\n`;
    });
    csv += `Total Stays (${curBookings.length}),,,,,,"${totAmt}","${totPd}","${totDue}"\n\n`;

    csv += `SECTION 2: PAYMENT LOG\n`;
    csv += `Payment Date,Amount (INR),Mode,Related Stay,Notes\n`;
    curPays.forEach(p => {
      const matchedBk = allBookings.find(b => b.booking_id === p.booking_id);
      const roomName = (matchedBk ? (propLabel(matchedBk.rooms) || matchedBk.room_id) : '-').replace(/"/g, '""');
      const notes = (p.notes || '-').replace(/"/g, '""');
      csv += `"${p.payment_date || '-'}","${p.amount || 0}","${p.payment_mode || '-'}","${roomName}","${notes}"\n`;
    });
    csv += `\n"THE UNIQUE HAVEN HOMES PRIVATE LIMITED"\n"CIN: U55101UP2024PTC202863 · uniquehavenhomesstay.com"\n`;

    const cleanName = String(resolvedGuestName || 'Guest').replace(/[^a-zA-Z0-9_-]/g, '_');
    window.exportCSV(csv, `Guest_Statement_${cleanName}_${new Date().toISOString().slice(0, 10)}.csv`);
  };

  // Initial render
  renderStatement(initialFromDate || '', initialToDate || '');
  document.body.appendChild(modal);
}

// ============ PRINT GUEST LEDGER / STATEMENT ============
async function printGuestLedger(guestName, phone, passedBookings, passedPayments, fromDate, toDate) {
  let bookings = passedBookings;
  let payments = passedPayments;
  const cleanPhone = phone ? String(phone).replace(/\D/g, '').replace(/^91/, '').replace(/^0/, '') : '';

  if (!bookings || !bookings.length) {
    let q = sb.from('guest_register')
      .select('*, rooms(nickname, unit_no, property_name)')
      .order('check_in', { ascending: true });
    if (cleanPhone.length >= 10 && guestName) {
      q = q.or(`phone.eq.${cleanPhone},phone.eq.91${cleanPhone},phone.eq.+91${cleanPhone},guest_name.eq.${guestName}`);
    } else if (cleanPhone.length >= 10) {
      q = q.or(`phone.eq.${cleanPhone},phone.eq.91${cleanPhone},phone.eq.+91${cleanPhone}`);
    } else {
      q = q.eq('guest_name', guestName);
    }
    const { data: dbBks } = await q;
    bookings = dbBks || [];

    if (!bookings.length) {
      fsn.info('Info', 'No bookings found to print statement.');
      return;
    }

    if (fromDate || toDate) {
      bookings = bookings.filter(b => {
        const ci = b.check_in || '';
        const co = b.check_out || b.check_in || '';
        if (fromDate && toDate) return ci <= toDate && co >= fromDate;
        if (fromDate) return co >= fromDate;
        if (toDate) return ci <= toDate;
        return true;
      });
    }

    const bkIds = bookings.map(b => b.booking_id);
    const { data: dbPays } = await sb.from('payment_history').select('*').in('booking_id', bkIds);
    payments = dbPays || [];
  }

  const payMap = {};
  (payments || []).forEach(p => {
    payMap[p.booking_id] = (payMap[p.booking_id] || 0) + (p.amount || 0);
  });

  const totalAmount = bookings.reduce((s, b) => s + (b.total_amount || 0), 0);
  const totalPaid = bookings.reduce((s, b) => s + (payMap[b.booking_id] || 0), 0);
  const totalDue = Math.max(0, totalAmount - totalPaid);
  const totalNights = bookings.reduce((s, b) => (b.check_in && b.check_out ? s + calcNights(b.check_in, b.check_out) : s), 0);

  const displayGuestPhone = phone || bookings[0]?.phone || '-';
  const periodLabel = (fromDate && toDate)
    ? `${formatDateDisplay(fromDate)} to ${formatDateDisplay(toDate)}`
    : (fromDate ? `From ${formatDateDisplay(fromDate)}` : (toDate ? `Up to ${formatDateDisplay(toDate)}` : 'Complete Stay History (All Time)'));
  const todayDateStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });



  const cleanGuestName = String(guestName || 'Guest').trim().replace(/[\/\\:*?"<>|]/g, '-').replace(/\s+/g, '_');
  const pdfTitle = `TUHH_Statement_${cleanGuestName}_${new Date().toISOString().slice(0, 10)}`;

  // Filter actual external payment receipts (exclude internal reallocation bookkeeping pairs)
  const actualReceipts = (payments || []).filter(p => p.amount > 0 && p.payment_mode !== 'Adjustment');
  const displayPays = actualReceipts.length ? actualReceipts : (payments || []).filter(p => p.amount > 0);
  const sortedDisplayPays = displayPays.slice().sort((a, b) => (b.payment_date || '').localeCompare(a.payment_date || ''));

  let payRows = '';
  if (!sortedDisplayPays.length) {
    payRows = '<tr><td colspan="5" style="text-align:center;color:#64748B;padding:12px;font-style:italic;">No payment receipts recorded in this period</td></tr>';
  } else {
    sortedDisplayPays.forEach(p => {
      const relatedStay = bookings.find(b => b.booking_id === p.booking_id);
      const stayRoom = relatedStay ? (propLabel(relatedStay.rooms) || relatedStay.room_id) : '-';
      payRows += `
        <tr style="border-bottom:1px solid #E2E8F0;page-break-inside:avoid;">
          <td style="padding:6px 10px;white-space:nowrap;font-weight:700;color:#0F172A;font-size:11px;">${formatDateDisplay(p.payment_date)}</td>
          <td style="padding:6px 10px;text-align:right;font-weight:800;color:#059669;white-space:nowrap;font-size:11.5px;">₹${Number(p.amount || 0).toLocaleString('en-IN')}</td>
          <td style="padding:6px 10px;text-align:center;"><span style="background:#EEF2FF;color:#4338CA;padding:2px 8px;border-radius:4px;font-weight:700;font-size:10px;">${escapeHtml(p.payment_mode || 'UPI')}</span></td>
          <td style="padding:6px 10px;color:#334155;font-size:11px;">${escapeHtml(stayRoom)}</td>
          <td style="padding:6px 10px;color:#64748B;font-size:11px;">${escapeHtml(p.notes || 'Payment Received')}</td>
        </tr>
      `;
    });
  }

  let bkRows = '';
  bookings.forEach((b, idx) => {
    const pd = payMap[b.booking_id] || 0;
    const isAirbnb = b.booking_mode === 'Online-Airbnb' || !!b.airbnb_confirmation_code;
    const isPendingCsv = isAirbnb && (b.total_amount === 0 || b.payment_status === 'Pending CSV Payout');
    const due = isPendingCsv ? 0 : Math.max(0, (b.total_amount || 0) - pd);
    const nights = (b.check_in && b.check_out) ? calcNights(b.check_in, b.check_out) : 1;
    const roomName = propLabel(b.rooms) || b.room_id || '-';
    const ratePerDay = b.per_day_rate || (nights > 0 ? Math.round((b.total_amount || 0) / nights) : 2500);
    const isEven = idx % 2 === 1;

    bkRows += `
      <tr style="border-bottom:1px solid #E2E8F0;background:${isEven ? '#F8FAFC' : '#FFFFFF'};page-break-inside:avoid;">
        <td style="padding:5px 6px;text-align:center;color:#64748B;font-size:10.5px;font-weight:600;">${idx + 1}</td>
        <td style="padding:5px 8px;white-space:nowrap;font-weight:700;color:#0F172A;font-size:11px;">${formatDateDisplay(b.check_in)}</td>
        <td style="padding:5px 8px;white-space:nowrap;color:#475569;font-size:11px;">${formatDateDisplay(b.check_out)}</td>
        <td style="padding:5px 8px;color:#1E293B;font-weight:600;font-size:11px;">${escapeHtml(roomName)}</td>
        <td style="padding:5px 6px;text-align:center;">
          <span style="font-size:10px;padding:2px 6px;border-radius:4px;font-weight:700;background:${isAirbnb ? '#FEE2E2;color:#DC2626' : '#F1F5F9;color:#334155'};">
            ${isAirbnb ? 'Airbnb' : 'Direct'}
          </span>
        </td>
        <td style="padding:5px 6px;text-align:center;">
          <span style="font-size:10.5px;font-weight:700;color:#1E293B;background:#E2E8F0;padding:2px 6px;border-radius:4px;">${nights}N</span>
        </td>
        <td style="padding:5px 8px;text-align:right;color:#475569;font-size:11px;white-space:nowrap;">
          ₹${Number(ratePerDay).toLocaleString('en-IN')}
        </td>
        <td style="padding:5px 8px;text-align:right;font-weight:700;color:#0F172A;font-size:11px;white-space:nowrap;">
          ${isPendingCsv ? ((b.total_amount || 0) > 0 ? `₹${Number(b.total_amount || 0).toLocaleString('en-IN')} <span style="color:#D97706;font-size:9.5px;">(Est.)</span>` : '<span style="color:#D97706;font-size:10px;">Pending</span>') : '₹' + Number(b.total_amount || 0).toLocaleString('en-IN')}
        </td>
        <td style="padding:5px 8px;text-align:right;font-weight:700;white-space:nowrap;font-size:11px;color:${pd > 0 ? '#059669' : '#94A3B8'};">
          ${isPendingCsv ? '-' : (pd > 0 ? '₹' + Number(pd).toLocaleString('en-IN') : '₹0')}
        </td>
        <td style="padding:5px 8px;text-align:right;font-weight:800;white-space:nowrap;font-size:11px;color:${due > 0 ? '#DC2626' : '#059669'};">
          ${isPendingCsv ? '-' : (due > 0 ? '₹' + Number(due).toLocaleString('en-IN') : '₹0 ✓')}
        </td>
      </tr>
    `;
  });

  const upiQrString = totalDue > 0
    ? `upi://pay?pa=8299600709@ybl&pn=Firoz%20Khan%20TUHH&am=${totalDue}&cu=INR&tn=${encodeURIComponent('TUHH Stay Statement ' + (guestName || 'Guest'))}`
    : `upi://pay?pa=8299600709@ybl&pn=Firoz%20Khan%20TUHH&cu=INR&tn=${encodeURIComponent('The Unique Haven Homes')}`;
  const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=2&color=0F172A&bgcolor=FFFFFF&data=${encodeURIComponent(upiQrString)}`;

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(pdfTitle)}</title>
    <style>
      @page { size: A4 portrait; margin: 8mm 10mm !important; }
      * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      html, body { margin: 0; padding: 0; background: #FFFFFF; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #0F172A; }
      body { padding: 4mm 6mm; }
      .header-card { background: #0F172A !important; color: #FFFFFF !important; padding: 16px 20px; border-radius: 8px; margin-bottom: 14px; }
      .summary-cards-row { display: flex !important; flex-direction: row !important; gap: 8px !important; width: 100% !important; margin-bottom: 16px !important; }
      .summary-kpi-card { flex: 1 !important; background: #FFFFFF; border: 1.5px solid #CBD5E1; padding: 10px 12px; border-radius: 8px; text-align: center; }
      .meta-box-row { display: flex !important; flex-direction: row !important; gap: 8px !important; width: 100% !important; background: #F8FAFC; border: 1.5px solid #E2E8F0; padding: 10px 14px; border-radius: 8px; margin-bottom: 14px; }
      .meta-box-item { flex: 1 !important; font-size: 11.5px; }
      table { width: 100%; border-collapse: collapse; font-size: 11px; }
      th { background: #0F172A !important; color: #FFFFFF !important; padding: 7px 8px; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; }
      td { padding: 5.5px 8px; }
      tr { page-break-inside: avoid; }
      .section-badge { font-size: 13px; font-weight: 800; color: #0F172A; border-bottom: 2px solid #0F172A; padding-bottom: 4px; margin: 18px 0 8px; display: flex; align-items: center; justify-content: space-between; }
      @media print {
        body { padding: 0; }
        .no-print { display: none !important; }
        .header-card { background: #0F172A !important; -webkit-print-color-adjust: exact !important; }
        th { background: #0F172A !important; color: #FFFFFF !important; -webkit-print-color-adjust: exact !important; }
      }
    </style>
  </head><body>
    <div style="max-width:210mm;margin:0 auto;box-sizing:border-box;">
      
      <!-- Top Luxury Header Letterhead -->
      <div class="header-card" style="background:#0F172A;color:#FFFFFF;padding:16px 20px;border-radius:8px;margin-bottom:14px;border:1px solid #1E293B;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
          <div style="display:flex;align-items:center;gap:14px;">
            <img src="assets/apple-touch-icon.png" alt="TUHH Logo" style="width:52px;height:52px;border-radius:8px;object-fit:cover;border:1.5px solid rgba(255,255,255,0.25);" onerror="this.onerror=null;this.src='https://uniquehavenhomesstay.com/assets/logo.png';" />
            <div>
              <div style="font-size:18px;font-weight:900;letter-spacing:0.5px;color:#FFFFFF;">THE UNIQUE HAVEN HOMES PRIVATE LIMITED</div>
              <div style="font-size:12.5px;font-weight:700;color:#FCD34D;margin-top:2px;letter-spacing:0.3px;">OFFICIAL GUEST STATEMENT OF ACCOUNT & LEDGER (अतिथि खाता विवरण)</div>
              <div style="font-size:9.5px;color:#94A3B8;margin-top:3px;">Govt. Registered Homestay (Dept. of Tourism, UP) · CIN: U55101UP2024PTC202863 · Lucknow, Uttar Pradesh</div>
            </div>
          </div>
          <div style="text-align:right;font-size:10px;color:#94A3B8;line-height:1.45;flex-shrink:0;">
            <div>STATEMENT REF: <strong style="color:#FFFFFF;">#TUHH-STMT-${escapeHtml(cleanGuestName)}</strong></div>
            <div style="margin-top:2px;">GENERATED: <strong style="color:#FFFFFF;">${todayDateStr}</strong></div>
            <div style="margin-top:6px;">
              <span style="background:${totalDue > 0 ? '#DC2626' : '#166534'};color:#FFFFFF;padding:3px 10px;border-radius:4px;font-weight:800;font-size:11px;letter-spacing:0.3px;">
                ${totalDue > 0 ? '⚠️ BALANCE DUE: ₹' + totalDue.toLocaleString('en-IN') : '✅ FULLY SETTLED'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Guest Metadata Strip -->
      <div class="meta-box-row" style="display:flex;gap:8px;width:100%;background:#F8FAFC;border:1.5px solid #E2E8F0;padding:10px 14px;border-radius:8px;margin-bottom:14px;box-sizing:border-box;">
        <div class="meta-box-item" style="flex:1.2;font-size:11.5px;">
          <div style="color:#64748B;font-size:9.5px;font-weight:700;text-transform:uppercase;">Guest Name (अतिथि का नाम)</div>
          <div style="font-size:14px;font-weight:800;color:#0F172A;margin-top:2px;">${escapeHtml(guestName)}</div>
        </div>
        <div class="meta-box-item" style="flex:1;font-size:11.5px;">
          <div style="color:#64748B;font-size:9.5px;font-weight:700;text-transform:uppercase;">Contact Number (मोबाइल)</div>
          <div style="font-size:13px;font-weight:700;color:#0F172A;margin-top:2px;">+91 ${escapeHtml(displayGuestPhone)}</div>
        </div>
        <div class="meta-box-item" style="flex:1.4;font-size:11.5px;">
          <div style="color:#64748B;font-size:9.5px;font-weight:700;text-transform:uppercase;">Statement Period (अवधि)</div>
          <div style="font-size:13px;font-weight:700;color:#3A071E;margin-top:2px;">${periodLabel}</div>
        </div>
        <div class="meta-box-item" style="flex:1.2;font-size:11.5px;text-align:right;">
          <div style="color:#64748B;font-size:9.5px;font-weight:700;text-transform:uppercase;">Tariff Agreement (दर)</div>
          <div style="font-size:13px;font-weight:800;color:#0F172A;margin-top:2px;">₹2,500 / Night Flat</div>
        </div>
      </div>

      <!-- 5 Executive KPI Summary Cards -->
      <div class="summary-cards-row" style="display:flex;gap:8px;width:100%;margin-bottom:16px;box-sizing:border-box;">
        <div class="summary-kpi-card" style="flex:1;background:#FFFFFF;border:1.5px solid #CBD5E1;padding:8px 10px;border-radius:8px;text-align:center;">
          <div style="font-size:9.5px;text-transform:uppercase;color:#64748B;font-weight:700;letter-spacing:0.5px;">Stays</div>
          <div style="font-size:18px;font-weight:900;color:#0F172A;margin-top:2px;">${bookings.length}</div>
        </div>
        <div class="summary-kpi-card" style="flex:1;background:#FFFFFF;border:1.5px solid #CBD5E1;padding:8px 10px;border-radius:8px;text-align:center;">
          <div style="font-size:9.5px;text-transform:uppercase;color:#64748B;font-weight:700;letter-spacing:0.5px;">Total Nights</div>
          <div style="font-size:18px;font-weight:900;color:#0F172A;margin-top:2px;">${totalNights}N</div>
        </div>
        <div class="summary-kpi-card" style="flex:1.2;background:#FFFFFF;border:1.5px solid #CBD5E1;padding:8px 10px;border-radius:8px;text-align:center;">
          <div style="font-size:9.5px;text-transform:uppercase;color:#64748B;font-weight:700;letter-spacing:0.5px;">Total Billed</div>
          <div style="font-size:18px;font-weight:900;color:#0F172A;margin-top:2px;">₹${totalAmount.toLocaleString('en-IN')}</div>
        </div>
        <div class="summary-kpi-card" style="flex:1.2;background:#F0FDF4;border:1.5px solid #86EFAC;padding:8px 10px;border-radius:8px;text-align:center;">
          <div style="font-size:9.5px;text-transform:uppercase;color:#166534;font-weight:700;letter-spacing:0.5px;">Total Paid</div>
          <div style="font-size:18px;font-weight:900;color:#059669;margin-top:2px;">₹${totalPaid.toLocaleString('en-IN')}</div>
        </div>
        <div class="summary-kpi-card" style="flex:1.3;background:${totalDue > 0 ? '#FEF2F2' : '#F0FDF4'};border:1.5px solid ${totalDue > 0 ? '#FCA5A5' : '#86EFAC'};padding:8px 10px;border-radius:8px;text-align:center;">
          <div style="font-size:9.5px;text-transform:uppercase;color:${totalDue > 0 ? '#991B1B' : '#166534'};font-weight:700;letter-spacing:0.5px;">Balance Due</div>
          <div style="font-size:18px;font-weight:900;color:${totalDue > 0 ? '#DC2626' : '#059669'};margin-top:2px;">₹${totalDue.toLocaleString('en-IN')}</div>
        </div>
      </div>

      <!-- Section 1: Stays Breakdown -->
      <div class="section-badge">
        <span>🗓️ Stay & Tariff Ledger Breakdown (${bookings.length} Stays · ${totalNights} Nights)</span>
        <span style="font-size:11px;font-weight:600;color:#64748B;">All rates @ ₹2,500 / night</span>
      </div>

      <div style="border:1.5px solid #CBD5E1;border-radius:8px;overflow:hidden;margin-bottom:16px;">
        <table style="width:100%;border-collapse:collapse;font-size:11px;">
          <thead>
            <tr>
              <th style="width:26px;text-align:center;">#</th>
              <th style="width:80px;text-align:left;">Check-In</th>
              <th style="width:80px;text-align:left;">Check-Out</th>
              <th style="text-align:left;">Property / Suite</th>
              <th style="width:55px;text-align:center;">Channel</th>
              <th style="width:40px;text-align:center;">Nights</th>
              <th style="width:68px;text-align:right;">Rate/Day</th>
              <th style="width:75px;text-align:right;">Billed (₹)</th>
              <th style="width:72px;text-align:right;">Paid (₹)</th>
              <th style="width:78px;text-align:right;">Balance (₹)</th>
            </tr>
          </thead>
          <tbody>
            ${bkRows}
          </tbody>
          <tfoot>
            <tr style="background:#0F172A;color:#FFFFFF;font-weight:800;font-size:11.5px;">
              <td colspan="5" style="padding:8px 10px;text-align:right;color:#FFFFFF;">TOTALS FOR STATEMENT PERIOD:</td>
              <td style="padding:8px 4px;text-align:center;color:#FCD34D;">${totalNights}N</td>
              <td style="padding:8px 8px;text-align:right;color:#94A3B8;">-</td>
              <td style="padding:8px 8px;text-align:right;color:#FFFFFF;">₹${totalAmount.toLocaleString('en-IN')}</td>
              <td style="padding:8px 8px;text-align:right;color:#34D399;">₹${totalPaid.toLocaleString('en-IN')}</td>
              <td style="padding:8px 8px;text-align:right;color:${totalDue > 0 ? '#F87171' : '#34D399'};">₹${totalDue.toLocaleString('en-IN')}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- Section 2: Payments Receipts Log -->
      <div class="section-badge">
        <span>💳 Official Payment Receipts Log (${sortedDisplayPays.length} Transactions Recorded)</span>
        <span style="font-size:11px;font-weight:600;color:#059669;">Total Paid: ₹${totalPaid.toLocaleString('en-IN')}</span>
      </div>

      <div style="border:1.5px solid #CBD5E1;border-radius:8px;overflow:hidden;margin-bottom:16px;">
        <table style="width:100%;border-collapse:collapse;font-size:11px;">
          <thead>
            <tr>
              <th style="width:90px;text-align:left;">Payment Date</th>
              <th style="width:100px;text-align:right;">Amount (₹)</th>
              <th style="width:80px;text-align:center;">Mode</th>
              <th style="width:140px;text-align:left;">Related Stay Unit</th>
              <th style="text-align:left;">Transaction Notes / Remarks</th>
            </tr>
          </thead>
          <tbody>
            ${payRows}
          </tbody>
        </table>
      </div>

      <!-- Settlement Banner -->
      <div style="padding:12px 16px;border-radius:8px;margin-bottom:16px;page-break-inside:avoid;background:${totalDue > 0 ? '#FEF2F2' : '#F0FDF4'};border:1.5px solid ${totalDue > 0 ? '#F87171' : '#86EFAC'};">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div>
            <div style="font-size:13.5px;font-weight:800;color:${totalDue > 0 ? '#991B1B' : '#166534'};">
              ${totalDue > 0 ? '⚠️ Outstanding Account Balance: ₹' + totalDue.toLocaleString('en-IN') : '✅ Account Fully Settled & Reconciled'}
            </div>
            <div style="font-size:11px;color:${totalDue > 0 ? '#B91C1C' : '#15803D'};margin-top:2px;">
              ${totalDue > 0 ? 'Kindly clear the remaining balance at your earliest convenience.' : 'Thank you for your valuable patronage with The Unique Haven Homes!'}
            </div>
          </div>
          <div style="text-align:right;">
            <span style="font-size:15px;font-weight:900;color:${totalDue > 0 ? '#DC2626' : '#059669'};">
              ${totalDue > 0 ? 'Due: ₹' + totalDue.toLocaleString('en-IN') : 'NIL BALANCE'}
            </span>
          </div>
        </div>
      </div>

      <!-- Colorful Executive UPI QR & Settlement Card -->
      <div style="margin-bottom:16px;border-radius:10px;overflow:hidden;border:1.5px solid #CBD5E1;page-break-inside:avoid;background:#FFFFFF;">
        <!-- Vibrant Header Strip -->
        <div style="background:linear-gradient(135deg, #0F172A 0%, #1E1B4B 50%, #4338CA 100%) !important;color:#FFFFFF !important;padding:8px 14px;display:flex;justify-content:space-between;align-items:center;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="font-size:14px;">💳</span>
            <div>
              <div style="font-size:11.5px;font-weight:800;letter-spacing:0.5px;text-transform:uppercase;">OFFICIAL UPI SETTLEMENT & INSTANT QR</div>
              <div style="font-size:9.5px;color:#CBD5E1;">Scan with any UPI application · Auto-coded Due Amount: ₹${totalDue.toLocaleString('en-IN')}</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:5px;">
            <span style="display:inline-block;padding:2px 7px;border-radius:10px;background:#5F259F !important;color:#FFFFFF !important;font-size:9px;font-weight:800;">PhonePe</span>
            <span style="display:inline-block;padding:2px 7px;border-radius:10px;background:#1A73E8 !important;color:#FFFFFF !important;font-size:9px;font-weight:800;">Google Pay</span>
            <span style="display:inline-block;padding:2px 7px;border-radius:10px;background:#00B9F1 !important;color:#FFFFFF !important;font-size:9px;font-weight:800;">Paytm</span>
            <span style="display:inline-block;padding:2px 7px;border-radius:10px;background:#00796B !important;color:#FFFFFF !important;font-size:9px;font-weight:800;">BHIM UPI</span>
          </div>
        </div>
        
        <!-- Inner content with QR on left and Official Info on right -->
        <div style="padding:12px 14px;display:flex;flex-direction:row;align-items:center;gap:16px;background:#F8FAFC;">
          <!-- Left: High Res QR Frame -->
          <div style="flex-shrink:0;text-align:center;">
            <div style="padding:6px;background:#FFFFFF;border-radius:10px;border:2px solid #818CF8;display:inline-block;box-shadow:0 3px 10px rgba(99,102,241,0.15);">
              <img src="${qrImgUrl}" alt="UPI QR Code" style="width:130px;height:130px;display:block;border-radius:6px;" />
            </div>
            <div style="margin-top:4px;font-size:10px;font-weight:800;color:#4338CA;letter-spacing:0.4px;">
              📷 SCAN TO PAY
            </div>
          </div>

          <!-- Right Column: Settlement Details -->
          <div style="flex:1;">
            <div style="display:grid;grid-template-columns:repeat(2, 1fr);gap:6px;font-size:11px;">
              <div style="background:#FFFFFF;padding:6px 10px;border-radius:6px;border:1px solid #E2E8F0;">
                <div style="font-size:9px;text-transform:uppercase;font-weight:700;color:#64748B;">Beneficiary / Receiver</div>
                <div style="font-size:12px;font-weight:800;color:#0F172A;margin-top:1px;">Mr. Firoz Khan</div>
              </div>
              <div style="background:#FFFFFF;padding:6px 10px;border-radius:6px;border:1px solid #E2E8F0;">
                <div style="font-size:9px;text-transform:uppercase;font-weight:700;color:#64748B;">Official UPI ID</div>
                <div style="font-size:12.5px;font-weight:800;color:#4338CA;font-family:monospace;margin-top:1px;">8299600709@ybl</div>
              </div>
              <div style="background:#FFFFFF;padding:6px 10px;border-radius:6px;border:1px solid #E2E8F0;">
                <div style="font-size:9px;text-transform:uppercase;font-weight:700;color:#64748B;">PhonePe / GPay / Mobile</div>
                <div style="font-size:12px;font-weight:700;color:#0F172A;margin-top:1px;">+91 82996 00709</div>
              </div>
              <div style="background:#FFFFFF;padding:6px 10px;border-radius:6px;border:1px solid #E2E8F0;">
                <div style="font-size:9px;text-transform:uppercase;font-weight:700;color:#64748B;">Auto-coded Due Amount</div>
                <div style="font-size:12.5px;font-weight:800;color:${totalDue > 0 ? '#DC2626' : '#059669'};margin-top:1px;">
                  ${totalDue > 0 ? '₹' + totalDue.toLocaleString('en-IN') : 'Settled (₹0)'}
                </div>
              </div>
            </div>

            <div style="margin-top:7px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;">
              <div style="font-size:10px;color:#64748B;line-height:1.4;">
                💡 <em>Open any UPI app, scan the QR code to clear dues instantly. Reference & Amount are pre-configured.</em>
              </div>
              <a href="${upiQrString}" class="no-print" style="display:inline-flex;align-items:center;gap:5px;background:linear-gradient(135deg, #4338CA, #6366F1);color:#FFFFFF;padding:5px 12px;border-radius:6px;font-size:10.5px;font-weight:700;text-decoration:none;">
                📲 Tap to Pay via UPI App
              </a>
            </div>
          </div>
        </div>
      </div>

      <!-- Legal Footer & Digital Seal -->
      <div style="margin-top:20px;text-align:center;font-size:10px;color:#64748B;border-top:1px solid #E2E8F0;padding-top:10px;page-break-inside:avoid;">
        <div style="font-weight:700;color:#0F172A;font-size:11px;">THE UNIQUE HAVEN HOMES PRIVATE LIMITED</div>
        <div>CIN: U55101UP2024PTC202863 · Govt. Registered Homestay · Computer-Generated Official Ledger</div>
        <div style="margin-top:3px;color:#94A3B8;">Developed by Praveen Singh · Authenticated CRM Statement Record</div>
      </div>

      <!-- Screen-only Print Trigger Button -->
      <div class="no-print" style="text-align:center;margin:24px 0 16px;">
        <button onclick="window.print()" style="padding:12px 36px;background:#0F172A;color:#FFFFFF;border:none;border-radius:8px;font-weight:700;cursor:pointer;font-size:14px;box-shadow:0 4px 12px rgba(15,23,42,0.25);">
          🖨️ Print / Save as PDF
        </button>
      </div>

    </div>
    <script>
      function doPrint() {
        if (window._didPrint) return;
        window._didPrint = true;
        window.print();
      }
      window.addEventListener('load', function() { setTimeout(doPrint, 350); });
      setTimeout(doPrint, 1200);
    <\/script>
  </body></html>`;

  window.printDocumentHTML(html, pdfTitle);
}

// ============ WHATSAPP GUEST STATEMENT ============
async function whatsappGuestLedger(guestName, phone, passedBookings, passedPayments, fromDate, toDate) {
  let bookings = passedBookings;
  let payments = passedPayments;
  const cleanPhone = phone ? String(phone).replace(/\D/g, '').replace(/^91/, '').replace(/^0/, '') : '';

  if (!bookings || !bookings.length) {
    let q = sb.from('guest_register')
      .select('*, rooms(nickname, unit_no, property_name)')
      .order('check_in', { ascending: true });
    if (cleanPhone.length >= 10 && guestName) {
      q = q.or(`phone.eq.${cleanPhone},phone.eq.91${cleanPhone},phone.eq.+91${cleanPhone},guest_name.eq.${guestName}`);
    } else if (cleanPhone.length >= 10) {
      q = q.or(`phone.eq.${cleanPhone},phone.eq.91${cleanPhone},phone.eq.+91${cleanPhone}`);
    } else {
      q = q.eq('guest_name', guestName);
    }
    const { data: dbBks } = await q;
    bookings = dbBks || [];

    if (!bookings.length) {
      fsn.info('Info', 'No bookings found.');
      return;
    }

    if (fromDate || toDate) {
      bookings = bookings.filter(b => {
        const ci = b.check_in || '';
        const co = b.check_out || b.check_in || '';
        if (fromDate && toDate) return ci <= toDate && co >= fromDate;
        if (fromDate) return co >= fromDate;
        if (toDate) return ci <= toDate;
        return true;
      });
    }

    const bkIds = bookings.map(b => b.booking_id);
    const { data: dbPays } = await sb.from('payment_history').select('*').in('booking_id', bkIds);
    payments = dbPays || [];
  }

  const payMap = {};
  (payments || []).forEach(p => {
    payMap[p.booking_id] = (payMap[p.booking_id] || 0) + (p.amount || 0);
  });

  const totalAmount = bookings.reduce((s, b) => s + (b.total_amount || 0), 0);
  const totalPaid = bookings.reduce((s, b) => s + (payMap[b.booking_id] || 0), 0);
  const totalDue = Math.max(0, totalAmount - totalPaid);
  const totalNights = bookings.reduce((s, b) => (b.check_in && b.check_out ? s + calcNights(b.check_in, b.check_out) : s), 0);

  const displayGuestPhone = cleanPhone || (bookings.find(b => b.phone)?.phone || '').replace(/\D/g, '');
  const periodLabel = (fromDate && toDate)
    ? `${formatDateDisplay(fromDate)} to ${formatDateDisplay(toDate)}`
    : (fromDate ? `From ${formatDateDisplay(fromDate)}` : (toDate ? `Up to ${formatDateDisplay(toDate)}` : 'Complete Stay History (All Time)'));

  const NL = '\n';
  let bkList = '';
  bookings.forEach((b, i) => {
    const pd = payMap[b.booking_id] || 0;
    const due = Math.max(0, (b.total_amount || 0) - pd);
    const prop = propLabel(b.rooms) || b.room_id || 'Room';
    const nights = (b.check_in && b.check_out) ? calcNights(b.check_in, b.check_out) : 1;
    bkList += `${i + 1}. *${formatDateDisplay(b.check_in)}* ➔ *${formatDateDisplay(b.check_out)}* (${nights}N)${NL}` +
      `   Unit: ${prop} | Billed: ₹${(b.total_amount || 0).toLocaleString('en-IN')}${NL}` +
      `   Paid: ₹${pd.toLocaleString('en-IN')} | *Due: ₹${due.toLocaleString('en-IN')}*${NL}${NL}`;
  });

  let payList = '';
  const sortedPays = (payments || []).slice().sort((a, b) => (b.payment_date || '').localeCompare(a.payment_date || ''));
  if (!sortedPays.length) {
    payList = `• No payment receipts recorded in this period${NL}`;
  } else {
    sortedPays.forEach(p => {
      payList += `• ${formatDateDisplay(p.payment_date)}: ₹${(p.amount || 0).toLocaleString('en-IN')} (${p.payment_mode || 'UPI'})${NL}`;
    });
  }

  const dueLine = totalDue > 0
    ? `⚠️ *TOTAL BALANCE DUE: ₹${totalDue.toLocaleString('en-IN')}*${NL}Kindly clear the outstanding dues at your earliest convenience.${NL}`
    : `✅ *Account Status: Fully Settled - Thank You!*${NL}`;

  const msg = `*THE UNIQUE HAVEN HOMES PRIVATE LIMITED*${NL}` +
    `*GUEST STATEMENT / KHATA (खाता विवरण)*${NL}` +
    `━━━━━━━━━━━━━━━━━━━━━━━━━━${NL}` +
    `👤 *Guest:* ${guestName}${NL}` +
    (displayGuestPhone ? `📱 *Phone:* ${displayGuestPhone}${NL}` : '') +
    `📅 *Period:* ${periodLabel}${NL}${NL}` +
    `📊 *SUMMARY:*${NL}` +
    `• Total Stays: ${bookings.length}${NL}` +
    `• Total Nights: ${totalNights}${NL}` +
    `• Total Billed: ₹${totalAmount.toLocaleString('en-IN')}${NL}` +
    `• Total Paid: ₹${totalPaid.toLocaleString('en-IN')}${NL}` +
    `• *Net Balance Due: ₹${totalDue.toLocaleString('en-IN')}*${NL}` +
    `━━━━━━━━━━━━━━━━━━━━━━━━━━${NL}` +
    `🗓️ *DATE-WISE STAYS:*${NL}${NL}` +
    bkList +
    `━━━━━━━━━━━━━━━━━━━━━━━━━━${NL}` +
    `💳 *PAYMENT RECEIPTS:*${NL}` +
    payList +
    `━━━━━━━━━━━━━━━━━━━━━━━━━━${NL}` +
    dueLine + `${NL}` +
    `*Payment Account (UPI):*${NL}` +
    `• UPI ID: 8299600709@ybl${NL}` +
    `• Receiver: Mr. Firoz Khan (PhonePe / GPay: 8299600709)${NL}` +
    (totalDue > 0 ? `• Instant UPI Pay Link: upi://pay?pa=8299600709@ybl&pn=Firoz%20Khan%20TUHH&am=${totalDue}&cu=INR${NL}` : '') +
    `${NL}` +
    `*Helpline:*${NL}` +
    `• Mr. Firoz Khan: 8299600709${NL}${NL}` +
    `THE UNIQUE HAVEN HOMES PRIVATE LIMITED\nDeveloped by Praveen Singh`;

  const shareModal = document.createElement('div');
  shareModal.className = 'modal-overlay';
  shareModal.onclick = e => { if (e.target === shareModal) shareModal.remove(); };

  const waTargetPhone = window.toWhatsAppPhone ? window.toWhatsAppPhone(displayGuestPhone) : (displayGuestPhone.length === 10 ? '91' + displayGuestPhone : displayGuestPhone);
  const sendBtn = waTargetPhone
    ? `<button style="background:#25D366;color:#fff;font-weight:700;padding:8px 16px;border:none;border-radius:8px;cursor:pointer;" onclick="window.open('https://wa.me/${waTargetPhone}?text=' + encodeURIComponent(document.getElementById('waLedgerMsg').value), '_blank')">📲 Send to ${displayGuestPhone}</button>`
    : '';
  const shareBtn = `<button style="background:#128C7E;color:#fff;font-weight:700;padding:8px 16px;border:none;border-radius:8px;cursor:pointer;" onclick="window.open('https://wa.me/?text=' + encodeURIComponent(document.getElementById('waLedgerMsg').value), '_blank')">Share via WhatsApp</button>`;
  const copyBtn = `<button class="outline" style="padding:8px 16px;" onclick="navigator.clipboard.writeText(document.getElementById('waLedgerMsg').value);fsn.success('Copied', 'WhatsApp statement message copied!');">📋 Copy</button>`;
  const closeBtn = `<button class="outline" style="padding:8px 16px;" onclick="this.closest('.modal-overlay').remove()">Close</button>`;

  shareModal.innerHTML = `
    <div class="modal-box" style="max-width:680px;width:95vw;padding:24px;border-radius:14px;">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <h2 style="margin:0 0 12px;font-size:18px;">📱 WhatsApp Statement — ${guestName}</h2>
      <div style="font-size:12px;color:#64748B;margin-bottom:8px;">You can review, edit, or copy the date-wise statement message below:</div>
      <textarea id="waLedgerMsg" style="width:100%;height:380px;font-family:monospace;font-size:12px;padding:12px;border:1px solid #CBD5E1;border-radius:8px;line-height:1.45;"></textarea>
      <div class="btn-row" style="margin-top:14px;flex-wrap:wrap;gap:8px;">
        ${sendBtn} ${shareBtn} ${copyBtn} ${closeBtn}
      </div>
    </div>
  `;
  document.body.appendChild(shareModal);
  const ta = shareModal.querySelector('#waLedgerMsg');
  if (ta) ta.value = msg;
}

// ============ GUEST STATEMENT QUICK LAUNCHER MODAL ============
async function openGuestStatementModal(prefillGuestName, prefillPhone) {
  const allBks = window._allBookings || [];
  let pendingGuests = [];

  // Group by guest to calculate pending amounts
  const guestSummary = {};
  allBks.forEach(b => {
    const key = (b.phone ? String(b.phone).replace(/\D/g, '') : '') || b.guest_name;
    if (!key) return;
    if (!guestSummary[key]) {
      guestSummary[key] = {
        name: b.guest_name || 'Guest',
        phone: b.phone ? String(b.phone).replace(/\D/g, '') : '',
        total: 0,
        paid: 0,
        count: 0
      };
    }
    const pm = (window._bkPaidMap && window._bkPaidMap[b.booking_id]) || 0;
    guestSummary[key].total += (b.total_amount || 0);
    guestSummary[key].paid += pm;
    guestSummary[key].count++;
  });

  pendingGuests = Object.values(guestSummary)
    .filter(g => (g.total - g.paid) > 0)
    .sort((a, b) => (b.total - b.paid) - (a.total - a.paid))
    .slice(0, 8);

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };

  modal.innerHTML = `
    <div class="modal-box" style="max-width:580px;width:95vw;padding:24px;border-radius:14px;box-shadow:0 25px 50px -12px rgba(0,0,0,0.25);">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
        <span style="font-size:24px;">📑</span>
        <h2 style="margin:0;font-size:20px;color:#0F172A;">Guest Statement / Khata (खाता विवरण)</h2>
      </div>
      <div style="font-size:13px;color:#64748B;margin-bottom:16px;">
        Search any guest to view, print, or WhatsApp date-wise stay and payment statements.
      </div>

      <!-- Guest Input -->
      <div style="margin-bottom:14px;">
        <label style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:5px;">
          Guest Name or Phone Number:
        </label>
        <div style="position:relative;">
          <input type="text" id="gsmGuestInput" placeholder="e.g. Rohit Singh or 9415973110..."
            value="${prefillPhone || prefillGuestName || ''}"
            style="width:100%;padding:10px 14px;border:1.5px solid #CBD5E1;border-radius:8px;font-size:14px;font-weight:600;"
            onkeydown="if(event.key==='Enter') window._gsmSubmit();">
        </div>
      </div>

      <!-- Quick Chips for Pending Guests -->
      ${pendingGuests.length ? `
        <div style="margin-bottom:16px;">
          <div style="font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;margin-bottom:6px;">
            ⚠️ Guests with Pending Balance (Click to Select):
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${pendingGuests.map(pg => {
              const due = pg.total - pg.paid;
              return `<button type="button" class="btn-sm" style="background:#FEF2F2;border:1px solid #FECACA;color:#991B1B;font-size:11.5px;padding:4px 9px;border-radius:6px;cursor:pointer;font-weight:600;"
                onclick="document.getElementById('gsmGuestInput').value='${(pg.phone || pg.name).replace(/'/g, "\\'")}';window._gsmSubmit();">
                ${pg.name} (₹${due.toLocaleString('en-IN')})
              </button>`;
            }).join('')}
          </div>
        </div>
      ` : ''}

      <!-- Date Range Inputs -->
      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px 14px;margin-bottom:18px;">
        <div style="font-size:12px;font-weight:700;color:#334155;margin-bottom:8px;">
          📅 Statement Date Range (Optional — Leave blank for all-time):
        </div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:10px;">
          <div style="flex:1;min-width:130px;">
            <label style="display:block;font-size:11px;color:#64748B;font-weight:600;margin-bottom:3px;">From Date:</label>
            <input type="date" id="gsmFromDate" style="width:100%;padding:7px 10px;border:1px solid #CBD5E1;border-radius:6px;font-size:13px;">
          </div>
          <div style="flex:1;min-width:130px;">
            <label style="display:block;font-size:11px;color:#64748B;font-weight:600;margin-bottom:3px;">To Date:</label>
            <input type="date" id="gsmToDate" style="width:100%;padding:7px 10px;border:1px solid #CBD5E1;border-radius:6px;font-size:13px;">
          </div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <span style="font-size:10.5px;color:#64748B;font-weight:700;text-transform:uppercase;">Quick Presets:</span>
          <button type="button" class="gl-preset-pill" onclick="window._gsmSetPreset('this-month')">This Month</button>
          <button type="button" class="gl-preset-pill" onclick="window._gsmSetPreset('last-month')">Last Month</button>
          <button type="button" class="gl-preset-pill" onclick="window._gsmSetPreset('last-30')">Last 30 Days</button>
          <button type="button" class="gl-preset-pill" onclick="window._gsmSetPreset('all')">All Time</button>
        </div>
      </div>

      <!-- Action Button -->
      <div style="display:flex;gap:10px;justify-content:flex-end;">
        <button type="button" class="outline" onclick="this.closest('.modal-overlay').remove()" style="padding:10px 18px;">
          Cancel
        </button>
        <button type="button" onclick="window._gsmSubmit()" style="background:#4F46E5;color:#fff;font-weight:700;padding:10px 22px;border:none;border-radius:8px;cursor:pointer;font-size:14px;">
          📊 Open Date-wise Statement
        </button>
      </div>
    </div>
  `;

  window._gsmSetPreset = (preset) => {
    const today = new Date();
    const curYear = today.getFullYear();
    const curMonth = today.getMonth();
    let s = '', e = '';
    if (preset === 'this-month') {
      s = `${curYear}-${String(curMonth + 1).padStart(2, '0')}-01`;
      const lastDay = new Date(curYear, curMonth + 1, 0).getDate();
      e = `${curYear}-${String(curMonth + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    } else if (preset === 'last-month') {
      const prevDate = new Date(curYear, curMonth - 1, 1);
      const py = prevDate.getFullYear();
      const pm = prevDate.getMonth();
      s = `${py}-${String(pm + 1).padStart(2, '0')}-01`;
      const lastDay = new Date(py, pm + 1, 0).getDate();
      e = `${py}-${String(pm + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    } else if (preset === 'last-30') {
      const past = new Date(today);
      past.setDate(past.getDate() - 30);
      s = past.toISOString().slice(0, 10);
      e = today.toISOString().slice(0, 10);
    }
    const fIn = modal.querySelector('#gsmFromDate');
    const tIn = modal.querySelector('#gsmToDate');
    if (fIn) fIn.value = s;
    if (tIn) tIn.value = e;
  };

  window._gsmSubmit = () => {
    const val = (modal.querySelector('#gsmGuestInput')?.value || '').trim();
    const fromDate = modal.querySelector('#gsmFromDate')?.value || '';
    const toDate = modal.querySelector('#gsmToDate')?.value || '';

    if (!val) {
      fsn.info('Input required', 'Please enter a guest name or phone number.');
      return;
    }

    modal.remove();

    const isNum = /^[0-9+ -]{7,}$/.test(val);
    if (isNum) {
      const clean = val.replace(/\D/g, '');
      showGuestLedger(null, null, clean, null, fromDate, toDate);
    } else {
      showGuestLedger(val, null, null, null, fromDate, toDate);
    }
  };

  document.body.appendChild(modal);
  setTimeout(() => { modal.querySelector('#gsmGuestInput')?.focus(); }, 100);
}
window.openGuestStatementModal = openGuestStatementModal;

// ============ ID BUTTON BUILDER ============
function buildIdButtons(b) {
  const fp = parseIdPathArray(b.id_proof_front_paths).filter(Boolean);
  const bp = parseIdPathArray(b.id_proof_back_paths).filter(Boolean);
  const ap = [...new Set((b.id_proof_photo_paths || b.id_proof_photo_path || '').split(',').filter(Boolean))];
  const seen = new Set();
  const allPhotos = [...fp, ...bp, ...ap].filter(p => { if (seen.has(p)) return false; seen.add(p); return true; });

  if (!allPhotos.length) {
    return `<button type="button" class="btn-sm" style="background:#EF4444;color:#fff;font-size:10px;padding:3px 8px;border-radius:5px;cursor:pointer;white-space:nowrap;font-weight:700;border:none;display:inline-flex;align-items:center;gap:3px;" onclick="window.openBookingIdUploadModal('${b.booking_id}')" title="Upload Guest ID Proof">❌ + Add ID</button>`;
  }

  const count = allPhotos.length;
  return `<span style="font-size:10px;color:var(--green);font-weight:600;">✅ ${count}</span> ` +
    allPhotos.map((p, i) => {
      let label;
      if (fp.includes(p)) {
        const idx = fp.indexOf(p) + 1;
        label = 'F' + idx;
      } else if (bp.includes(p)) {
        const idx = bp.indexOf(p) + 1;
        label = 'B' + idx;
      } else {
        label = 'ID' + (i + 1);
      }
      return `<button type="button" class="btn-sm outline" style="padding:1px 5px;font-size:9px;min-height:20px;margin:1px;" onclick="dlIdPhoto('${p}')">${label}</button>`;
    }).join('') +
    ` <button type="button" class="btn-sm" style="background:#10B981;color:#fff;font-size:9.5px;padding:2px 6px;min-height:20px;margin-left:2px;border-radius:4px;border:none;cursor:pointer;font-weight:700;" onclick="window.openBookingIdUploadModal('${b.booking_id}')" title="Add another ID Proof">➕ ID</button>`;
}

// ============ MODAL: 1-CLICK GUEST ID UPLOAD & MANAGEMENT ============
window.openBookingIdUploadModal = async function(bkId) {
  const oldModal = document.getElementById('bookingIdUploadOverlay');
  if (oldModal) oldModal.remove();

  try {
    const { data: b, error } = await sb.from('guest_register')
      .select('booking_id, guest_name, phone, room_id, check_in, check_out, id_proof_type, id_proof_no, id_proof_front_paths, id_proof_back_paths, id_proof_photo_paths, rooms(nickname, unit_no)')
      .eq('booking_id', bkId).single();

    if (error || !b) {
      alert('❌ Booking not found!');
      return;
    }

    const fp = parseIdPathArray(b.id_proof_front_paths).filter(Boolean);
    const bp = parseIdPathArray(b.id_proof_back_paths).filter(Boolean);
    const ap = [...new Set((b.id_proof_photo_paths || '').split(',').filter(Boolean))];
    const seen = new Set();
    const allPhotos = [...fp, ...bp, ...ap].filter(p => { if (seen.has(p)) return false; seen.add(p); return true; });

    const modal = document.createElement('div');
    modal.id = 'bookingIdUploadOverlay';
    modal.className = 'modal-overlay';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.7);display:flex;align-items:center;justify-content:center;z-index:9999999;padding:14px;box-sizing:border-box;backdrop-filter:blur(3px);';
    modal.onclick = e => { if (e.target === modal) modal.remove(); };

    modal.innerHTML = `
      <div class="modal-box" style="background:#fff;border-radius:14px;padding:22px;max-width:520px;width:100%;box-shadow:0 12px 35px rgba(0,0,0,0.3);max-height:92vh;overflow-y:auto;" onclick="event.stopPropagation()">
        <!-- HEADER -->
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;border-bottom:1.5px solid #F1F5F9;padding-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:17px;color:#0F766E;font-weight:800;display:flex;align-items:center;gap:6px;">
              🪪 Upload / Manage Guest ID
            </h3>
            <div style="font-size:12px;color:#64748B;margin-top:2px;">
              Guest: <strong style="color:#0F172A;">${b.guest_name || 'Guest'}</strong> · Room: <strong>${b.rooms?.nickname || b.rooms?.unit_no || b.room_id}</strong>
            </div>
          </div>
          <button onclick="document.getElementById('bookingIdUploadOverlay')?.remove()" style="background:none;border:none;font-size:24px;cursor:pointer;color:#94A3B8;line-height:1;">✕</button>
        </div>

        <div style="font-size:11.5px;color:#475569;background:#F8FAFC;padding:8px 12px;border-radius:8px;border:1px solid #E2E8F0;margin-bottom:14px;">
          📅 Stay: <strong>${b.check_in}</strong> → <strong>${b.check_out}</strong> | 🆔 Booking: <code>${b.booking_id}</code>
        </div>

        <!-- EXISTING ATTACHED IDS -->
        ${allPhotos.length > 0 ? `
          <div style="margin-bottom:16px;">
            <div style="font-size:12px;font-weight:700;color:#1E293B;margin-bottom:8px;display:flex;align-items:center;gap:4px;">
              ✅ Attached ID Documents (${allPhotos.length}):
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;">
              ${allPhotos.map((p, idx) => {
                let tag = 'ID ' + (idx + 1);
                if (fp.includes(p)) tag = 'Front #' + (fp.indexOf(p) + 1);
                else if (bp.includes(p)) tag = 'Back #' + (bp.indexOf(p) + 1);
                return `
                  <div style="display:inline-flex;align-items:center;gap:6px;background:#F1F5F9;border:1px solid #CBD5E1;border-radius:6px;padding:4px 8px;font-size:11px;">
                    <span style="font-weight:600;">${tag}</span>
                    <button type="button" class="btn-sm" style="background:#B5892D;color:#fff;padding:2px 6px;font-size:10px;border:none;border-radius:3px;cursor:pointer;" onclick="dlIdPhoto('${p}')">👁️ View</button>
                    <button type="button" class="btn-sm" style="background:#EF4444;color:#fff;padding:2px 6px;font-size:10px;border:none;border-radius:3px;cursor:pointer;" onclick="window.deleteBookingIdPhotoDirect('${b.booking_id}','${p}')">🗑️</button>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : `
          <div style="margin-bottom:14px;padding:10px;background:#FEF2F2;border:1px solid #FECDD3;border-radius:8px;color:#991B1B;font-size:12px;font-weight:600;">
            ⚠️ No ID proof uploaded yet for this booking.
          </div>
        `}

        <!-- UPLOAD NEW ID FORM -->
        <div style="background:#F0FDF4;border:1.5px solid #BBF7D0;border-radius:10px;padding:14px;margin-bottom:14px;">
          <div style="font-size:13px;font-weight:800;color:#166534;margin-bottom:10px;display:flex;align-items:center;gap:5px;">
            📥 Add / Upload ID Document
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
            <div>
              <label style="font-weight:600;font-size:11.5px;color:#334155;display:block;margin-bottom:3px;">Guest #</label>
              <select id="bIdGuestIdx" style="width:100%;padding:7px;border:1px solid #CBD5E1;border-radius:6px;font-size:12px;box-sizing:border-box;">
                <option value="1">Guest 1 (Primary)</option>
                <option value="2">Guest 2</option>
                <option value="3">Guest 3</option>
                <option value="4">Guest 4</option>
                <option value="5">Guest 5</option>
              </select>
            </div>
            <div>
              <label style="font-weight:600;font-size:11.5px;color:#334155;display:block;margin-bottom:3px;">ID Type *</label>
              <select id="bIdType" style="width:100%;padding:7px;border:1px solid #CBD5E1;border-radius:6px;font-size:12px;box-sizing:border-box;">
                <option value="Aadhaar Card" ${b.id_proof_type==='Aadhaar Card'?'selected':''}>Aadhaar Card</option>
                <option value="Driving License" ${b.id_proof_type==='Driving License'?'selected':''}>Driving License</option>
                <option value="Passport" ${b.id_proof_type==='Passport'?'selected':''}>Passport</option>
                <option value="PAN Card" ${b.id_proof_type==='PAN Card'?'selected':''}>PAN Card</option>
                <option value="Voter ID" ${b.id_proof_type==='Voter ID'?'selected':''}>Voter ID</option>
                <option value="Other Govt ID">Other Govt ID</option>
              </select>
            </div>
          </div>

          <div style="margin-bottom:12px;">
            <label style="font-weight:600;font-size:11.5px;color:#334155;display:block;margin-bottom:3px;">ID Number / Last 4 Digits (Optional)</label>
            <input id="bIdNo" type="text" value="${(b.id_proof_no || '').replace(/"/g, '&quot;')}" placeholder="e.g. 1234 5678 9012 or last 4 digits" style="width:100%;padding:7px 10px;border:1px solid #CBD5E1;border-radius:6px;font-size:12.5px;box-sizing:border-box;">
          </div>

          <!-- FRONT SIDE -->
          <div style="margin-bottom:12px;background:#fff;padding:10px;border-radius:8px;border:1px solid #E2E8F0;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <label style="font-weight:700;font-size:12px;color:#0F172A;">📷 Front Side Photo *</label>
              <span id="bIdFrontStatus" style="font-size:11px;color:#64748B;">No file chosen</span>
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn-sm" style="flex:1;background:#3A071E;color:#fff;padding:7px 10px;font-size:12px;border:none;border-radius:6px;cursor:pointer;font-weight:600;" onclick="document.getElementById('bIdFrontCam').click()">📷 Camera</button>
              <button type="button" class="btn-sm" style="flex:1;background:#475569;color:#fff;padding:7px 10px;font-size:12px;border:none;border-radius:6px;cursor:pointer;font-weight:600;" onclick="document.getElementById('bIdFrontGal').click()">🖼️ Gallery</button>
            </div>
            <input id="bIdFrontCam" type="file" accept="image/*" capture="environment" style="display:none;" onchange="window.previewBookingIdFile(this, 'bIdFrontPreview', 'bIdFrontStatus')">
            <input id="bIdFrontGal" type="file" accept="image/*,image/heic,image/heif,.heic,.heif" style="display:none;" onchange="window.previewBookingIdFile(this, 'bIdFrontPreview', 'bIdFrontStatus')">
            <div id="bIdFrontPreview" style="margin-top:6px;"></div>
          </div>

          <!-- BACK SIDE -->
          <div style="margin-bottom:14px;background:#fff;padding:10px;border-radius:8px;border:1px solid #E2E8F0;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <label style="font-weight:700;font-size:12px;color:#0F172A;">📷 Back Side Photo (Optional)</label>
              <span id="bIdBackStatus" style="font-size:11px;color:#64748B;">No file chosen</span>
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn-sm" style="flex:1;background:#3A071E;color:#fff;padding:7px 10px;font-size:12px;border:none;border-radius:6px;cursor:pointer;font-weight:600;" onclick="document.getElementById('bIdBackCam').click()">📷 Camera</button>
              <button type="button" class="btn-sm" style="flex:1;background:#475569;color:#fff;padding:7px 10px;font-size:12px;border:none;border-radius:6px;cursor:pointer;font-weight:600;" onclick="document.getElementById('bIdBackGal').click()">🖼️ Gallery</button>
            </div>
            <input id="bIdBackCam" type="file" accept="image/*" capture="environment" style="display:none;" onchange="window.previewBookingIdFile(this, 'bIdBackPreview', 'bIdBackStatus')">
            <input id="bIdBackGal" type="file" accept="image/*,image/heic,image/heif,.heic,.heif" style="display:none;" onchange="window.previewBookingIdFile(this, 'bIdBackPreview', 'bIdBackStatus')">
            <div id="bIdBackPreview" style="margin-top:6px;"></div>
          </div>

          <button id="btnSaveBookingId" type="button" onclick="window.saveBookingIdDirect('${b.booking_id}')" style="width:100%;padding:12px;background:#10B981;color:#fff;border:none;border-radius:8px;font-weight:800;font-size:14px;cursor:pointer;box-shadow:0 2px 8px rgba(16,185,129,0.35);">
            💾 Upload & Save ID Proof
          </button>
          <div id="bookingIdUploadErr" style="margin-top:8px;color:#DC2626;font-size:12px;font-weight:600;text-align:center;"></div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
  } catch (err) {
    alert('❌ Error loading ID modal: ' + err.message);
  }
};

window.previewBookingIdFile = function(input, previewId, statusId) {
  const file = input.files?.[0];
  if (!file) return;
  const statusEl = document.getElementById(statusId);
  const previewEl = document.getElementById(previewId);
  if (statusEl) statusEl.innerHTML = `<b style="color:#059669;">✓ Selected (${(file.size/1024).toFixed(0)} KB)</b>`;
  if (previewEl) {
    const reader = new FileReader();
    reader.onload = e => {
      previewEl.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px;margin-top:4px;">
          <img src="${e.target.result}" style="width:60px;height:45px;object-fit:cover;border-radius:4px;border:1px solid #CBD5E1;">
          <span style="font-size:11px;color:#059669;font-weight:600;">Image ready to upload</span>
        </div>
      `;
    };
    reader.readAsDataURL(file);
  }
};

window.saveBookingIdDirect = async function(bkId) {
  const btn = document.getElementById('btnSaveBookingId');
  const errEl = document.getElementById('bookingIdUploadErr');
  const frontFile = document.getElementById('bIdFrontCam')?.files?.[0] || document.getElementById('bIdFrontGal')?.files?.[0];
  const backFile = document.getElementById('bIdBackCam')?.files?.[0] || document.getElementById('bIdBackGal')?.files?.[0];
  const guestIdx = parseInt(document.getElementById('bIdGuestIdx')?.value || '1', 10);
  const idType = document.getElementById('bIdType')?.value || 'Aadhaar Card';
  const idNo = document.getElementById('bIdNo')?.value?.trim() || null;

  if (!frontFile && !backFile) {
    if (errEl) errEl.innerText = '⚠️ Please select at least one photo (Front side photo required)!';
    return;
  }

  if (btn) { btn.disabled = true; btn.innerText = '⏳ Compressing & Uploading...'; }

  try {
    const { data: b } = await sb.from('guest_register')
      .select('id_proof_front_paths, id_proof_back_paths, id_proof_photo_paths')
      .eq('booking_id', bkId).single();

    const fArr = parseIdPathArray(b?.id_proof_front_paths);
    const bArr = parseIdPathArray(b?.id_proof_back_paths);
    const aArr = [...new Set((b?.id_proof_photo_paths || '').split(',').filter(Boolean))];

    // Upload front photo
    if (frontFile) {
      const cFront = await smartCompress(frontFile);
      const pFront = `${bkId}/${Date.now()}_g${guestIdx}_front.jpg`;
      const upRes = await robustUpload(pFront, cFront, 3);
      if (!upRes.success) throw new Error('Front upload failed: ' + (upRes.error || 'Network error'));
      while (fArr.length < guestIdx) fArr.push(null);
      fArr[guestIdx - 1] = pFront;
      aArr.push(pFront);
    }

    // Upload back photo if present
    if (backFile) {
      const cBack = await smartCompress(backFile);
      const pBack = `${bkId}/${Date.now()}_g${guestIdx}_back.jpg`;
      const upRes = await robustUpload(pBack, cBack, 3);
      if (!upRes.success) throw new Error('Back upload failed: ' + (upRes.error || 'Network error'));
      while (bArr.length < guestIdx) bArr.push(null);
      bArr[guestIdx - 1] = pBack;
      aArr.push(pBack);
    }

    const uniqueAll = [...new Set(aArr.filter(Boolean))];
    const updateObj = {
      id_proof_front_paths: stringifyIdPathArray(fArr),
      id_proof_back_paths: stringifyIdPathArray(bArr),
      id_proof_photo_paths: uniqueAll.join(',') || null,
      id_proof_photo_path: uniqueAll[0] || null,
      verification_status: 'verified'
    };
    if (idType) updateObj.id_proof_type = idType;
    if (idNo) updateObj.id_proof_no = idNo;

    const { error: upErr } = await sb.from('guest_register').update(updateObj).eq('booking_id', bkId);
    if (upErr) throw upErr;

    document.getElementById('bookingIdUploadOverlay')?.remove();
    if (window.fsn?.success) fsn.success('Uploaded', '✅ ID proof uploaded and attached!');
    else alert('✅ ID proof uploaded and attached!');

    // Refresh bookings UI
    if (typeof renderManageBookings === 'function') renderManageBookings();
    else if (typeof renderBookings === 'function') renderBookings();
    if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
  } catch (err) {
    if (errEl) errEl.innerText = '❌ ' + err.message;
    if (btn) { btn.disabled = false; btn.innerText = '💾 Upload & Save ID Proof'; }
  }
};

window.deleteBookingIdPhotoDirect = async function(bkId, path) {
  if (!confirm('🗑️ Delete this ID photo permanently?')) return;
  try {
    await sb.storage.from('id-proofs').remove([path]);
    const { data: b } = await sb.from('guest_register')
      .select('id_proof_front_paths, id_proof_back_paths, id_proof_photo_paths')
      .eq('booking_id', bkId).single();

    if (b) {
      const fArr = parseIdPathArray(b.id_proof_front_paths).map(p => p === path ? null : p);
      const bArr = parseIdPathArray(b.id_proof_back_paths).map(p => p === path ? null : p);
      const aArr = (b.id_proof_photo_paths || '').split(',').filter(p => p && p !== path);
      await sb.from('guest_register').update({
        id_proof_front_paths: stringifyIdPathArray(fArr),
        id_proof_back_paths: stringifyIdPathArray(bArr),
        id_proof_photo_paths: aArr.join(',') || null,
        id_proof_photo_path: aArr[0] || null
      }).eq('booking_id', bkId);
    }

    if (window.fsn?.success) fsn.success('Deleted', '🗑️ Photo removed');
    // Refresh modal to show updated IDs
    window.openBookingIdUploadModal(bkId);
    if (typeof renderManageBookings === 'function') renderManageBookings();
  } catch (err) {
    alert('❌ Error deleting photo: ' + err.message);
  }
};

// ============ MANAGE BOOKINGS ============
async function renderManageBookings() {
  if (window.showLoadingSkeleton) window.showLoadingSkeleton('list');
  if (typeof preloadUserNames === 'function') await preloadUserNames();
  if (typeof preloadGuestStays === 'function') await preloadGuestStays();

  // For caretaker/checkin_manager - filter to only their properties
  if (['caretaker', 'checkin_manager'].includes(SESSION.role)) {
    if (!window._myAssignedRooms || !window._myAssignedRooms.length) {
      if (typeof window.resolveCaretakerRooms === 'function') {
        await window.resolveCaretakerRooms();
      }
    }
    if ((!window._myAssignedRooms || !window._myAssignedRooms.length) && SESSION.empId) {
      try {
        const { data: emp } = await sb.from('employees').select('assigned_rooms').eq('emp_id', SESSION.empId).single();
        if (emp?.assigned_rooms) {
          window._myAssignedRooms = emp.assigned_rooms.split(',').map(r => r.trim()).filter(Boolean);
        }
      } catch(e) {}
    }
  }

  // Fetch payments for filter (exclude REJECTED + cancelled bookings)
  const { data: allPays } = await sb.from('payment_history')
    .select('booking_id, amount, payment_date, verification_status')
    .neq('verification_status', 'rejected');
  // Get cancelled booking IDs to exclude their payments from revenue calc
  const { data: cancelledBks } = await sb.from('guest_register')
    .select('booking_id').eq('is_cancelled', true);
  const cancelledSet = new Set((cancelledBks || []).map(b => b.booking_id));
  const paidMap = {};
  (allPays || []).forEach(p => {
    paidMap[p.booking_id] = (paidMap[p.booking_id] || 0) + (p.amount || 0);
  });
  window._bkPaidMap = paidMap;

  renderShell(`<div class="loading">Loading...</div>`, 'bookings');

  const {data:all, error} = await sb.from("guest_register")
    .select("*, rooms(unit_no, nickname, property_name)").order("check_in", {ascending:false});
  if (error) { renderShell(`<div class="error">${error.message}</div>`, 'bookings'); return; }
  window._allBookings = all || []; // ✅ Store globally for prev-due calculation

  const {data:rooms} = await sb.from('rooms').select('room_id, unit_no, nickname, property_name').order('unit_no');
  const roomMap = {};
  (rooms || []).forEach(r => { roomMap[r.room_id] = r; });

  const mf = SESSION.bookingFilter || 'All';
  const pf = SESSION.bookingPropFilter || '';
  const df = SESSION.bookingDateFilter || '';
  const d1 = SESSION.bookingDateFrom || '';
  const d2 = SESSION.bookingDateTo || '';
  const sq = SESSION.bookingSearch || '';

  window._rawBookingsList = all || []; // for dupe check

  // Disabled auto-sync of per-day booking amounts to prevent unwanted automatic changes
  // if (typeof window.applyOpenBookingUpdates === 'function') {
  //   window.applyOpenBookingUpdates(true).catch(e => console.warn('Per-day auto update:', e));
  // }

  let f = (all || []).filter(b => !window.isPendingBookingApproval(b));
  window._allBookings = all || f; // Keep full list for duplicate detection
  // Filter for caretaker - only their properties
  if (window._myAssignedRooms && window._myAssignedRooms.length) {
    f = f.filter(b => window._myAssignedRooms.includes(b.room_id));
  }

  if (mf !== 'All') f = f.filter(b => b.booking_mode === mf);
  if (pf) f = f.filter(b => b.room_id === pf);
  if (df) f = f.filter(b => b.check_in === df);
  if (d1) f = f.filter(b => b.check_in >= d1);
  if (d2) f = f.filter(b => b.check_in <= d2);
  if (sq) {
    const sLow = sq.toLowerCase();
    f = f.filter(b => 
      (b.guest_name || '').toLowerCase().includes(sLow) || 
      window.matchPhoneSearch(sq, b.phone) || 
      (b.booking_id && String(b.booking_id).toLowerCase().includes(sLow)) ||
      (b.airbnb_confirmation_code && b.airbnb_confirmation_code.toLowerCase().includes(sLow)) ||
      (b.notes && b.notes.toLowerCase().includes(sLow))
    );
  }

  // Period filter
  const period = SESSION.bookingPeriod;
  if (period) {
    const now = new Date();
    let ps, pe;
    if (period === 'thisMonth') {
      ps = new Date(now.getFullYear(), now.getMonth(), 1);
      pe = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    } else if (period === 'lastMonth') {
      ps = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      pe = new Date(now.getFullYear(), now.getMonth(), 0);
    } else if (period === 'thisQtr') {
      const q = Math.floor(now.getMonth() / 3);
      ps = new Date(now.getFullYear(), q * 3, 1);
      pe = new Date(now.getFullYear(), q * 3 + 3, 0);
    } else if (period === 'lastQtr') {
      const q = Math.floor(now.getMonth() / 3) - 1;
      const y = q < 0 ? now.getFullYear() - 1 : now.getFullYear();
      const qq = q < 0 ? 3 : q;
      ps = new Date(y, qq * 3, 1);
      pe = new Date(y, qq * 3 + 3, 0);
    } else if (period === 'thisYear') {
      ps = new Date(now.getFullYear(), 0, 1);
      pe = new Date(now.getFullYear(), 11, 31);
    } else if (period === 'lastYear') {
      ps = new Date(now.getFullYear() - 1, 0, 1);
      pe = new Date(now.getFullYear() - 1, 11, 31);
    }
    if (ps && pe) {
      const psStr = ps.toISOString().slice(0, 10);
      const peStr = pe.toISOString().slice(0, 10);
      f = f.filter(b => b.check_in >= psStr && b.check_in <= peStr);
    }
  }

  // Payment date filter (from dashboard KPI click)
  if (SESSION._filterByPaymentDate) {
    const payDate = SESSION._filterByPaymentDate;
    const paidMap2 = window._bkPaidMap || {};
    // Get booking IDs that received payment on this date
    const paymentDateBkIds = new Set();
    (allPays || []).forEach(p => {
      if (p.payment_date === payDate) paymentDateBkIds.add(p.booking_id);
    });
    f = f.filter(b => paymentDateBkIds.has(b.booking_id));
    SESSION._filterByPaymentDate = null; // Clear after use
  }

  // Payment filter (also handles 'duplicates' special case)
  const payFilter = SESSION.bookingPayFilter;
  if (payFilter === 'duplicates') {
    // Use the raw fetched list (before any filtering) for accurate duplicate detection
    const rawAll = window._rawBookingsList || f;
    f = f.filter(b => {
      // Explicit skips — these are legitimate, not duplicates
      if (b.linked_booking_id) return false;
      if (b.show_to_investor === false) return false;
      if (b.is_cancelled) return false;
      if (b.parent_booking_id) return false;
      if (b.stay_group_id) return false;
      
      // Check against ALL raw bookings, not filtered subset
      if (!window.checkDuplicate) return false;
      return window.checkDuplicate(b, rawAll);
    });
  }
  // No ID filter (from dashboard KPI)
  // 🟢 Currently Staying filter
  if (SESSION._filterCurrentStay) {
    const today = window.getHotelToday ? window.getHotelToday() : new Date(Date.now() - 11 * 3600 * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    f = f.filter(b => 
      b.check_in && b.check_in <= today && 
      (!b.check_out || b.check_out > today) &&
      !b.is_cancelled &&
      b.verification_status !== 'rejected'
    );
    SESSION._filterCurrentStay = null;
  }

  // ⭐ Review Bookings filter
  if (SESSION._filterReviewOnly) {
    f = f.filter(b => b.is_review_booking === true);
    SESSION._filterReviewOnly = null;
  }

  if (SESSION._filterNoId) {
    f = f.filter(b => {
      const hasId = (b.id_proof_photo_paths || b.id_proof_photo_path || '').split(',').filter(Boolean).length > 0;
      return !hasId;
    });
    SESSION._filterNoId = null;
  }

  if (payFilter) {
    // Get all payments for these bookings
    const bookingIds = f.map(b => b.booking_id);
    const paidMap = window._bkPaidMap || {};

    if (payFilter === 'zero') {
      f = f.filter(b => (b.total_amount || 0) === 0);
    } else if (payFilter === 'unpaid') {
      f = f.filter(b => (paidMap[b.booking_id] || 0) === 0 && (b.total_amount || 0) > 0);
    } else if (payFilter === 'partial') {
      f = f.filter(b => {
        const paid = paidMap[b.booking_id] || 0;
        const total = b.total_amount || 0;
        return paid > 0 && paid < total;
      });
    } else if (payFilter === 'paid') {
      f = f.filter(b => {
        const paid = paidMap[b.booking_id] || 0;
        const total = b.total_amount || 0;
        return total > 0 && paid >= total;
      });
    } else if (payFilter === 'due') {
      f = f.filter(b => {
        const paid = paidMap[b.booking_id] || 0;
        const total = b.total_amount || 0;
        return total > 0 && (total - paid) > 0;
      });
    } else if (payFilter === 'security_held') {
      f = f.filter(b => {
        const sec = typeof getSecurityDeposit === 'function' ? getSecurityDeposit(b) : null;
        return sec && sec.status === 'collected';
      });
    } else if (payFilter === 'security_all') {
      f = f.filter(b => {
        const sec = typeof getSecurityDeposit === 'function' ? getSecurityDeposit(b) : null;
        return sec && sec.status !== 'none' && (sec.amount > 0 || sec.status === 'pending');
      });
    }
  }


  const today = window.getHotelToday ? window.getHotelToday() : new Date(Date.now() - 11 * 3600 * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

  f.sort((a, b2) => {
    const aA = a.check_in <= today && a.check_out > today;
    const bA = b2.check_in <= today && b2.check_out > today;
    const aT = a.check_out === today, bT = b2.check_out === today;
    const aF = a.check_in > today, bF = b2.check_in > today;
    if (aA && !bA) return -1; if (!aA && bA) return 1;
    if (aT && !bT) return -1; if (!aT && bT) return 1;
    if (aF && !bF) return -1; if (!aF && bF) return 1;
    return (b2.check_in || '').localeCompare(a.check_in || '');
  });

  const overlaps = findOverlappingBookings(all || []);
  const pm = await getPaidMap(f.map(b => b.booking_id));
  const canM = ['owner','admin','manager','moderator','developer','caretaker'].includes(SESSION.role);
  const canD = ['developer','owner','admin','manager'].includes(SESSION.role);

  renderShell(`
    <div class="card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
      <div>
        <div style="font-size:16px;font-weight:700;color:var(--dark);">${f.length} Bookings</div>
        <div class="sub" style="margin-bottom:0;">
          ${sq ? `Filtered by search query: "<strong>${sq}</strong>"` : 'Real-time reservation records, payments, and guest management.'}
        </div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <button class="btn-sm" onclick="openGuestStatementModal()" style="background:#4F46E5;color:#fff;border:none;font-weight:700;">📑 Guest Statement / Khata</button>
        ${(window.canAccessWhatsAppAutomation && window.canAccessWhatsAppAutomation()) ? `<button class="btn-sm" onclick="navigate('whatsapp-hub')" style="background:#15803D;color:#fff;border:none;font-weight:700;">📱 WhatsApp Hub</button>` : ''}
        ${canM ? `<button class="btn-sm" onclick="renderAddBooking()">➕ New Booking</button>` : ''}
        <button class="btn-sm outline" onclick="exportBookingsPDF()">📄 Export PDF</button>
        <button class="btn-sm" onclick="exportBookingsCSV()" style="background:#059669;color:#fff;border:none;font-weight:700;">📥 Export CSV</button>
        ${(window.isPraveenUser && window.isPraveenUser()) ? `
          <button type="button" class="btn-sm" onclick="window.openDeletedBookingsVaultModal()" style="background:#0F172A;color:#F8FAFC;border:1px solid #334155;font-weight:700;display:inline-flex;align-items:center;gap:6px;" title="Deleted Bookings Trash Vault (Praveen Only)">
            <span>🗑️ Deleted Vault</span>
          </button>
        ` : ''}
      </div>
    </div>

    ${overlaps.length ? `<div class="card"><div class="error"><strong>⚠️ Overlapping (${overlaps.length})</strong><br>
      ${overlaps.slice(0, 5).map(o => `<div style="margin:4px 0;font-size:12px;"><strong>${o.roomId}</strong> — ${o.a.guest_name || '-'} ↔ ${o.b.guest_name || '-'}</div>`).join('')}
    </div></div>` : ''}

    <div class="card">
      <div class="search-bar">
        <span class="search-icon">🔍</span>
        <input type="text" id="bkSearch" placeholder="Search guest name or phone..." value="${sq}"
          onkeydown="if(event.key==='Enter'){event.preventDefault();SESSION.bookingSearch=this.value.trim();renderManageBookings();}" />
        <button class="btn-sm" onclick="SESSION.bookingSearch=(document.getElementById('bkSearch')?.value||'').trim();renderManageBookings();" style="min-height:30px;padding:4px 10px;">🔍 Search</button>
        ${sq ? `<button class="outline btn-sm" onclick="SESSION.bookingSearch='';renderManageBookings();" style="min-height:30px;padding:4px 8px;">✕</button>` : ''}
      </div>
      <div class="section-title">Filters</div>
      <div class="filter-bar">
        <div class="filter-item"><label>Period</label>
          <select id="fPeriod" onchange="onPeriodChg()">
            <option value="">Custom</option>
            <option value="thisMonth" ${SESSION.bookingPeriod === 'thisMonth' ? 'selected' : ''}>This Month</option>
            <option value="lastMonth" ${SESSION.bookingPeriod === 'lastMonth' ? 'selected' : ''}>Last Month</option>
            <option value="thisQtr" ${SESSION.bookingPeriod === 'thisQtr' ? 'selected' : ''}>This Quarter</option>
            <option value="lastQtr" ${SESSION.bookingPeriod === 'lastQtr' ? 'selected' : ''}>Last Quarter</option>
            <option value="thisYear" ${SESSION.bookingPeriod === 'thisYear' ? 'selected' : ''}>This Year</option>
            <option value="lastYear" ${SESSION.bookingPeriod === 'lastYear' ? 'selected' : ''}>Last Year</option>
          </select>
        </div>
        <div class="filter-item"><label>Payment</label>
          <select id="fPayStatus">
            <option value="">All Payments</option>
            <option value="unpaid" ${SESSION.bookingPayFilter === 'unpaid' ? 'selected' : ''}>❌ Unpaid</option>
            <option value="partial" ${SESSION.bookingPayFilter === 'partial' ? 'selected' : ''}>⚠️ Partial</option>
            <option value="paid" ${SESSION.bookingPayFilter === 'paid' ? 'selected' : ''}>✅ Fully Paid</option>
            <option value="zero" ${SESSION.bookingPayFilter === 'zero' ? 'selected' : ''}>🔴 ₹0 Amount</option>
            <option value="due" ${SESSION.bookingPayFilter === 'due' ? 'selected' : ''}>💰 Has Balance Due</option>
            <option value="security_held" ${SESSION.bookingPayFilter === 'security_held' ? 'selected' : ''}>🛡️ Security Held (Active)</option>
            <option value="security_all" ${SESSION.bookingPayFilter === 'security_all' ? 'selected' : ''}>🛡️ All with Security</option>
            <option value="duplicates" ${SESSION.bookingPayFilter === 'duplicates' ? 'selected' : ''}>⚠️ Duplicates Only</option>
          </select>

        </div>
        <div class="filter-item"><label>Mode</label><select id="fMode">
          <option value="All" ${mf === 'All' ? 'selected' : ''}>All</option>
          <option value="Online-Airbnb" ${mf === 'Online-Airbnb' ? 'selected' : ''}>Online</option>
          <option value="Offline" ${mf === 'Offline' ? 'selected' : ''}>Offline</option>
        </select></div>
        <div class="filter-item"><label>Property</label><select id="fProp">
          <option value="">${SESSION.role === 'caretaker' ? 'All Assigned' : 'All'}</option>
          ${(rooms || []).filter(r => (SESSION.role !== 'caretaker' || !window._myAssignedRooms?.length || window._myAssignedRooms.includes(r.room_id))).map(r => `<option value="${r.room_id}" ${pf === r.room_id ? 'selected' : ''}>${propLabel(r)}</option>`).join('')}
        </select></div>
        <div class="filter-item"><label>Date</label><input type="date" id="fDate" value="${df}" /></div>
        <div class="filter-item"><label>From</label><input type="date" id="fFrom" value="${d1}" /></div>
        <div class="filter-item"><label>To</label><input type="date" id="fTo" value="${d2}" /></div>
        <div class="filter-item" style="flex-direction:row;gap:4px;align-items:flex-end;">
          <button class="btn-sm" onclick="applyBkFilters()">Apply</button>
          <button class="btn-sm" style="background:#00A699;" onclick="exportBookingsPDF()">📄 Export PDF</button>
          <button class="btn-sm" style="background:#059669;" onclick="exportBookingsCSV()">📥 Export CSV</button>
          <button class="btn-sm outline" onclick="clearBkFilters()">Clear</button>
        </div>
      </div>
    </div>

    <div class="card"><div class="table-wrap"><table>
      <thead><tr>
        <th>Status</th><th>Guest</th><th>Property</th><th>Mode</th>
        <th>In</th><th>Out</th><th>ID</th><th>Total</th><th>Paid</th><th>Due</th>
        ${canM ? '<th>Actions</th>' : ''}
      </tr></thead>
      <tbody>${f.map(b => {
        const pd = pm[b.booking_id] || 0;
        const isOpenEnded = b.checkout_confirmed === false;
        const cin = b.check_in || today;
        const elapsedDays = Math.max(1, Math.ceil((new Date(today) - new Date(cin)) / 86400000));
        const dailyRate = b.per_day_rate || 0;
        const dynamicTotal = (isOpenEnded && dailyRate > 0) ? (elapsedDays * dailyRate) : (b.total_amount || 0);
        const bal = dynamicTotal - pd;

        const isActive = b.check_in <= today && (isOpenEnded || b.check_out > today);
        const isCheckoutToday = !isOpenEnded && b.check_out === today;
        const isPast = !isOpenEnded && b.check_out < today;

        const statusBadge = isActive
          ? (isOpenEnded ? `<span class="badge yellow" style="font-weight:700;"><i class="fas fa-sync-alt fa-fw"></i> Open (Day ${elapsedDays})</span>` : '<span class="badge green">🟢 Active</span>')
          : isCheckoutToday ? '<span class="badge yellow">📤 Today</span>'
          : isPast ? '<span class="badge" style="background:#F3F4F6;color:#6B7280;">Done</span>'
          : (isOpenEnded ? `<span class="badge yellow" style="font-weight:700;"><i class="fas fa-sync-alt fa-fw"></i> Open (Day ${elapsedDays})</span>` : '<span class="badge blue">Upcoming</span>');

        const rowBg = isActive ? 'background:#f0fff4;' : isCheckoutToday ? 'background:#fffbeb;' : '';

        return `<tr data-booking-id="${b.booking_id}" style="${rowBg}">
          <td>${statusBadge}</td>
          <td>
            <strong style="cursor:pointer;text-decoration:underline;color:var(--blue);"
              onclick="showGuestLedger('${(b.guest_name || '').replace(/'/g, "\\'")}', '${b.booking_id}', '${(b.phone || '').replace(/'/g, "\\'")}', '${(b.airbnb_confirmation_code || '').replace(/'/g, "\\'")}')">${b.guest_name || '-'}</strong>${typeof window.getRatingBadge === 'function' ? window.getRatingBadge(b.client_rating) : ''}${typeof getGuestTierBadge === 'function' ? getGuestTierBadge(b) : ''}${typeof getSecurityDepositBadge === 'function' ? getSecurityDepositBadge(b) : ''}${b.is_cancelled ? ' <span class="badge red" style="font-size:9px;" title="' + (b.cancellation_reason || '').replace(/"/g,'&quot;') + '">🚫 CANCELLED</span>' : ''}${b.verification_status === 'pending' ? ' <span class="badge yellow" style="font-size:9px;">🟡 Pending</span>' : ''}${b.is_review_booking ? ' <span class="badge" style="font-size:9px;background:#8B5CF6;color:#fff;">👻 Review</span>' : ''}${b.show_to_investor === false ? ' <span class="badge" style="font-size:9px;background:#DC2626;color:#fff;" title="' + (b.hide_reason || 'Hidden from investor reports').replace(/"/g,'&quot;') + '">🚫 Hidden</span>' : ''}${b.verification_status === 'rejected' ? ' <span class="badge red" style="font-size:9px;" title="' + (b.rejection_reason || '').replace(/"/g,'&quot;') + '">❌ Rejected</span>' : ''}<br>
            <small style="color:var(--muted);">${b.phone || ''}</small>
            ${(() => {
              const creator = b.booked_by || window._userNameCache?.[b.created_by] || (b.created_by ? 'Admin' : '');
              const timeStr = window.formatDateTimeStamp ? window.formatDateTimeStamp(window.getBookingTimestamp ? window.getBookingTimestamp(b) : (b.created_at || '')) : '';
              if (!creator && !timeStr) return '';
              return `<div style="margin-top:3px;font-size:10px;color:#64748B;display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;">
                ${creator ? `<span style="background:#F1F5F9;color:#334155;padding:1px 5px;border-radius:4px;font-weight:600;">👤 ${escapeHtml(creator)}</span>` : ''}
                ${timeStr ? `<span style="color:#64748B;font-size:9.5px;" title="Booking Timestamp: ${timeStr}">🕒 ${timeStr}</span>` : ''}
              </div>`;
            })()}
            ${b.verification_status === 'pending' && isTrustedUser() ? '<br><button class="btn-sm green-btn" style="padding:2px 8px;font-size:10px;margin-top:2px;" onclick="event.stopPropagation();approveBooking(\'' + b.booking_id + '\')">✅ Approve</button> <button class="btn-sm" style="background:#7c3aed;color:#fff;border:none;padding:2px 8px;font-size:10px;margin-top:2px;font-weight:700;border-radius:4px;cursor:pointer;" onclick="event.stopPropagation();openFounderDiscountModal(\'' + b.booking_id + '\')">🏷️ Discount</button> <button class="btn-sm danger" style="padding:2px 8px;font-size:10px;" onclick="event.stopPropagation();rejectBooking(\'' + b.booking_id + '\')">❌ Reject</button>' : ''}
            ${(() => {
              const allBks = window._allBookings || [];
              const pm = window._bkPaidMap || {};
              const isOnline = b.booking_mode === 'Online-Airbnb' || !!b.airbnb_confirmation_code;
              const sameGuest = allBks.filter(x => {
                if (x.booking_id === b.booking_id) return false;
                if (b.phone && b.phone.length > 5) return x.phone === b.phone;
                if (isOnline) {
                  return b.airbnb_confirmation_code && x.airbnb_confirmation_code === b.airbnb_confirmation_code;
                }
                return x.booking_mode !== 'Online-Airbnb' && !x.airbnb_confirmation_code && x.guest_name === b.guest_name;
              });
              const prevDue = sameGuest.reduce((s, x) => {
                const due = (x.total_amount || 0) - (pm[x.booking_id] || 0);
                return s + (due > 0 ? due : 0);
              }, 0);
              return prevDue > 0
                ? `<br><small style="color:#FF385C;font-weight:700;font-size:10px;">⚠️ Prev Due ₹${prevDue.toLocaleString('en-IN')}</small>`
                : '';
            })()}
            ${b.has_vehicle ? `<br><small>🚗 ${b.vehicle_name || ''} ${b.vehicle_number || ''}${b.vehicle_photo_path ? ` <button class="btn-sm green-btn" style="padding:1px 6px;font-size:9px;min-height:18px;" onclick="dlIdPhoto('${b.vehicle_photo_path}')">📷</button>` : ''}</small>` : ''}
          </td>
          <td>
            <strong>${propLabel(b.rooms) || '-'}</strong><br>
            <small style="color:var(--muted);">${b.rooms?.unit_no || b.room_id}</small>
            ${b.source_room_id && b.source_room_id !== b.room_id
              ? `<br><small style="color:var(--blue);font-size:10px;">📍 ${propLabel(roomMap[b.source_room_id]) || b.source_room_id}</small>`
              : ''}
          </td>
          <td>
              <span class="channel-badge ${b.booking_mode === 'Online-Airbnb' ? 'channel-airbnb' : 'channel-direct'}">${b.booking_mode === 'Online-Airbnb' ? 'Airbnb' : 'Direct'}</span>
              ${b.airbnb_confirmation_code ? `<br><code style="font-size:10px;font-weight:700;background:rgba(255,56,92,0.1);color:#FF385C;padding:2px 5px;border-radius:4px;display:inline-block;margin-top:3px;letter-spacing:0.5px;cursor:pointer;" title="Click to copy confirmation code" onclick="navigator.clipboard.writeText('${b.airbnb_confirmation_code}');if(window.fsn)fsn.toast('Copied: ${b.airbnb_confirmation_code}');">${b.airbnb_confirmation_code}</code>` : ''}
              ${b.is_review_booking ? '<span class="badge" style="background:#722ED1;color:#fff;font-size:9px;">⭐ REVIEW</span>' : ''}
              ${b.linked_booking_id ? `<span class="badge" style="background:#3A071E;color:#fff;font-size:9px;cursor:pointer;" title="Linked to booking ${b.linked_booking_id}" onclick="showLinkedBooking('${b.linked_booking_id}')">🔗 LINKED</span>` : ''}
              ${(!b.linked_booking_id && !b.is_review_booking && !b.is_cancelled && !b.parent_booking_id && !b.stay_group_id && window.checkDuplicate && window.checkDuplicate(b, window._rawBookingsList || window._allBookings || [])) ? `<span class="badge" style="background:#F59E0B;color:#fff;font-size:9px;cursor:pointer;" title="Same room + date overlap detected" onclick="showDuplicateOptions('${b.booking_id}')">⚠️ DUPE</span>` : ''}
            </td>
          <td><small>${b.check_in || '-'}</small></td>
          <td>${isOpenEnded
            ? `<div><span class="badge yellow" style="font-size:10px;font-weight:700;"><i class="fas fa-clock"></i> Open Stay</span><br><small style="color:var(--muted);font-size:10px;">Day ${elapsedDays} so far</small></div>`
            : `<small>${b.check_out || '-'}</small>`}</td>
          <td>${buildIdButtons(b)}</td>
          <td>${isOpenEnded && dailyRate > 0
            ? `<strong>₹${dynamicTotal.toLocaleString('en-IN')}</strong><br><small style="color:var(--muted);font-size:10px;">₹${dailyRate}/d · ${elapsedDays}d</small>`
            : ((b.booking_mode === 'Online-Airbnb' || b.airbnb_confirmation_code) && (b.total_amount === 0 || b.payment_status === 'Pending CSV Payout')
                ? ((b.total_amount || 0) > 0 ? `<strong>₹${(b.total_amount || 0).toLocaleString('en-IN')}</strong><br><span class="badge yellow" style="font-size:9.5px;font-weight:700;display:inline-block;padding:1px 6px;">⏳ Email / Verify CSV</span>` : `<span class="badge yellow" style="font-size:10.5px;font-weight:700;display:inline-block;padding:2px 7px;">⏳ Pending CSV</span>`)
                : `<strong>₹${(b.total_amount || 0).toLocaleString('en-IN')}</strong>`)}</td>
          <td style="color:var(--green);">${((b.booking_mode === 'Online-Airbnb' || b.airbnb_confirmation_code) && (b.total_amount === 0 || b.payment_status === 'Pending CSV Payout')) ? '<span style="color:#94A3B8;">—</span>' : '₹' + pd.toLocaleString('en-IN')}</td>
          <td>${((b.booking_mode === 'Online-Airbnb' || b.airbnb_confirmation_code) && (b.total_amount === 0 || b.payment_status === 'Pending CSV Payout')) ? '<span style="color:#94A3B8;">—</span>' : (bal > 0.99 && !window.isGuestDuesVisible?.() ? '<span style="color:#94A3B8;font-size:11px;">Hidden</span>' : `<strong class="${bal > 0.99 ? 'metric-value warn' : ''}">₹${Math.abs(bal) < 1 ? '0' : bal.toLocaleString('en-IN')}</strong>`)}</td>
          ${canM ? `<td class="table-actions">
            <button class="btn-sm" style="background:#0F172A;color:#fff;" onclick="window.openBookingReceiptModal('${b.booking_id}')" title="Booking Receipt & Advance Voucher (No GST)">📄</button>
            <button class="btn-sm" onclick="editBooking('${b.booking_id}')" title="Edit">✏️</button>
            <button class="btn-sm" style="background:#0D9488;color:#fff;" onclick="window.openBookingIdUploadModal('${b.booking_id}')" title="Upload / Manage Guest ID">🪪 ID</button>
            <button class="btn-sm" style="background:#8B5CF6;color:#fff;" onclick="duplicateBooking('${b.booking_id}')" title="Duplicate this booking">📋</button>
            <button class="btn-sm secondary" onclick="showPaymentModal('${b.booking_id}')" title="Pay">💰</button>
            <button class="btn-sm" style="background:#3A071E;color:#fff;" onclick="showSecurityDepositModal('${b.booking_id}')" title="Security Deposit (सुरक्षा जमा)">🛡️</button>
            <button class="btn-sm" style="background:var(--primary);color:#fff;" onclick="quickExtend('${b.booking_id}')" title="Extend">⏭️</button>
            <button class="btn-sm outline" onclick="createOfflineExtension('${b.booking_id}')" title="New Ext">➕</button>
            <button class="btn-sm" style="background:#8B5CF6;color:#fff;" onclick="showGroupBookingModal('${b.booking_id}')" title="Group">🎊</button>
            ${isActive ? `<button class="btn-sm secondary" onclick="quickCheckout('${b.booking_id}','${b.room_id}')" title="Checkout">📤</button>` : ''}
            ${(() => {
              const waStat = (typeof window.getBookingWhatsAppStatus === 'function') ? window.getBookingWhatsAppStatus(b.booking_id) : null;
              const waDot = waStat?.status === 'sent'
                ? `<span style="position:absolute;top:-4px;right:-4px;background:#15803D;color:#fff;border-radius:50%;width:12px;height:12px;font-size:8px;font-weight:900;display:flex;align-items:center;justify-content:center;border:1.5px solid #fff;" title="WhatsApp sent">✓</span>`
                : (waStat?.status === 'failed'
                  ? `<span style="position:absolute;top:-4px;right:-4px;background:#DC2626;color:#fff;border-radius:50%;width:12px;height:12px;font-size:8px;font-weight:900;display:flex;align-items:center;justify-content:center;border:1.5px solid #fff;" title="WhatsApp delivery failed">✕</span>`
                  : '');
              return `<button class="btn-sm" style="background:#25D366;color:#fff;display:inline-flex;align-items:center;justify-content:center;position:relative;" onclick="showWATemplatesMenu('${b.booking_id}',this)" title="WhatsApp Messages & Delivery Status"><svg viewBox="0 0 24 24" width="15" height="15" fill="#fff"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.79.47 3.55 1.36 5.09L2 22l5.25-1.38c1.48.8 3.13 1.23 4.79 1.23h.01c5.46 0 9.9-4.45 9.9-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2m.01 1.67c2.2 0 4.26.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23-1.48 0-2.93-.39-4.19-1.15l-.3-.17-3.12.82.83-3.04-.2-.32a8.2 8.2 0 0 1-1.26-4.37c.01-4.54 3.7-8.23 8.25-8.23M8.53 6.98c-.16 0-.43.06-.65.31s-.85.83-.85 2.02.87 2.35.99 2.51c.12.17 1.71 2.75 4.28 3.72 2.12.8 2.55.64 3.01.6.46-.05 1.5-.61 1.71-1.2.21-.59.21-1.09.15-1.19s-.23-.16-.48-.28-1.5-.74-1.73-.82c-.23-.08-.4-.12-.57.13s-.65.82-.8.99c-.15.17-.29.19-.55.06-.26-.13-1.09-.4-2.08-1.29-.77-.68-1.29-1.53-1.44-1.79-.15-.26-.02-.4.11-.53.12-.12.26-.31.4-.47.13-.16.17-.27.26-.45.09-.18.04-.34-.02-.47-.06-.13-.57-1.37-.78-1.87s-.42-.42-.57-.43z"/></svg>${waDot}</button>`;
            })()}
            <button class="btn-sm" style="background:var(--primary);color:#fff;" onclick="showReminderModal('${b.booking_id}')" title="Set Reminder">🔔</button>
            ${!b.is_cancelled && canM ? `<button class="btn-sm" style="background:var(--yellow);color:#fff;" onclick="cancelBooking('${b.booking_id}','${(b.guest_name || '').replace(/'/g, "\\'")}')" title="Cancel">🚫</button>` : ''}
            ${b.is_cancelled && canM ? `<button class="btn-sm outline" onclick="uncancelBooking('${b.booking_id}')" title="Restore">↩️</button>` : ''}
            ${canD ? `<button class="btn-sm danger" onclick="delBooking('${b.booking_id}','${(b.guest_name || '').replace(/'/g, "\\'")}','${b.room_id}')">🗑️</button>` : ''}
          </td>` : ''}
        </tr>`;
      }).join('')}</tbody>
    </table></div></div>
  `, 'bookings');
}

function applyBkFilters() {
  SESSION.bookingPeriod = document.getElementById('fPeriod')?.value || '';
  SESSION.bookingPayFilter = document.getElementById('fPayStatus')?.value || '';
  SESSION.bookingFilter = document.getElementById('fMode').value;
  SESSION.bookingPropFilter = document.getElementById('fProp').value;
  SESSION.bookingDateFilter = document.getElementById('fDate').value;
  SESSION.bookingDateFrom = document.getElementById('fFrom').value;
  SESSION.bookingDateTo = document.getElementById('fTo').value;
  renderManageBookings();
}

function clearBkFilters() {
  SESSION.bookingFilter = 'All'; SESSION.bookingPropFilter = '';
  SESSION.bookingPeriod = ''; SESSION.bookingPayFilter = '';
  SESSION.bookingDateFilter = ''; SESSION.bookingDateFrom = ''; SESSION.bookingDateTo = '';
  SESSION.bookingSearch = '';
  renderManageBookings();
}

// ============ ADD BOOKING ============
// ═══════════════════════════════════════════════════════════
// 🔍 REPEAT GUEST SEARCH
// ═══════════════════════════════════════════════════════════

let _repeatSearchTimer = null;

window.searchRepeatGuests = function(query) {
  clearTimeout(_repeatSearchTimer);
  const resultsEl = document.getElementById('repeatGuestResults');
  
  if (!query || query.trim().length < 3) {
    resultsEl.innerHTML = '';
    return;
  }
  
  resultsEl.innerHTML = '<div style="color:#666;font-size:12px;">Searching...</div>';
  
  _repeatSearchTimer = setTimeout(async () => {
    const q = query.trim();
    // Search by name OR phone
    const { data } = await sb.from('guest_register')
      .select('booking_id, guest_name, phone, room_id, check_in, check_out, booking_mode, id_proof_type, id_proof_no, id_proof_front_paths, id_proof_back_paths, id_proof_photo_paths, has_vehicle, vehicle_name, vehicle_number, guests, rooms(nickname, unit_no)')
      .or(`guest_name.ilike.%${q}%,phone.ilike.%${q}%`)
      .neq('is_cancelled', true)
      .order('check_in', { ascending: false })
      .limit(10);
    
    if (!data || data.length === 0) {
      resultsEl.innerHTML = '<div style="color:#999;font-size:12px;padding:8px;">No past guests found. Continue with new entry below.</div>';
      return;
    }
    
    // Group by unique guest (name+phone)
    const uniqueGuests = {};
    data.forEach(b => {
      const key = (b.guest_name || '') + '|' + (b.phone || '');
      if (!uniqueGuests[key]) uniqueGuests[key] = { guest: b, bookings: [] };
      uniqueGuests[key].bookings.push(b);
    });
    
    resultsEl.innerHTML = Object.values(uniqueGuests).map(({ guest, bookings }) => {
      const propName = guest.rooms?.nickname || guest.rooms?.unit_no || guest.room_id || '-';
      const hasId = guest.id_proof_no || guest.id_proof_front_paths || guest.id_proof_photo_paths;
      return `
        <div style="padding:10px;background:#fff;border:1px solid #ddd;border-radius:8px;margin-bottom:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div>
              <strong style="color:#3A071E;">${guest.guest_name}</strong>
              ${guest.phone ? `<span style="color:#666;font-size:12px;"> · 📱 ${guest.phone}</span>` : ''}
              ${hasId ? '<span style="background:#059669;color:#fff;font-size:10px;padding:2px 6px;border-radius:8px;margin-left:4px;">✓ ID Saved</span>' : ''}
            </div>
            <button onclick="rebookGuest('${guest.booking_id}')" style="background:#B5892D;color:#fff;border:none;padding:6px 12px;border-radius:6px;cursor:pointer;font-weight:600;font-size:12px;">🔄 Rebook</button>
          </div>
          <div style="font-size:11px;color:#666;margin-top:4px;">
            Last: ${propName} · ${guest.check_in} → ${guest.check_out} · ${bookings.length} total booking${bookings.length>1?'s':''}
          </div>
        </div>
      `;
    }).join('');
  }, 300);
};

window.rebookGuest = async function(bookingId) {
  const { data: b } = await sb.from('guest_register').select('*').eq('booking_id', bookingId).single();
  if (!b) { fsn.error('Error', 'Booking not found'); return; }
  
  // Pre-fill all fields (except dates, property, amount)
  const setVal = (id, val) => { const el = document.getElementById(id); if (el && val != null) el.value = val; };
  const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = !!val; };
  
  setVal('guestName', b.guest_name || '');
  setVal('guestPhone', b.phone || '');
  setVal('idType', b.id_proof_type || '');
  setVal('idNo', b.id_proof_no || '');
  setVal('guests', b.guests || 1);
  if (typeof showIdSlots === 'function') showIdSlots();
  
  // Vehicle (hasVehicle is a SELECT with Yes/No)
  if (b.has_vehicle) {
    setVal('hasVehicle', 'Yes');
    if (typeof toggleVehicle === 'function') toggleVehicle();
    setTimeout(() => {
      setVal('vehicleName', b.vehicle_name || '');
      setVal('vehicleNumber', b.vehicle_number || '');
    }, 100);
  }
  
  // Show existing ID photos (reuse info)
  const hasPhotos = b.id_proof_front_paths || b.id_proof_back_paths || b.id_proof_photo_paths;
  if (hasPhotos) {
    window._rebookedGuestData = {
      id_proof_front_paths: b.id_proof_front_paths,
      id_proof_back_paths: b.id_proof_back_paths,
      id_proof_photo_paths: b.id_proof_photo_paths,
      vehicle_photo_path: b.vehicle_photo_path
    };
    
    const resultsEl = document.getElementById('repeatGuestResults');
    resultsEl.innerHTML = `
      <div style="padding:10px;background:#F0FDF4;border:2px solid #059669;border-radius:8px;">
        <div style="color:#059669;font-weight:700;">✅ Guest data loaded! Photos will be reused.</div>
        <div style="font-size:11px;color:#666;margin-top:4px;">Just enter new: Property + Dates + Amount</div>
        <button onclick="clearRebookData()" style="margin-top:8px;background:#DC2626;color:#fff;border:none;padding:4px 10px;border-radius:4px;font-size:11px;cursor:pointer;">✕ Clear (Start Fresh)</button>
      </div>
    `;
    document.getElementById('repeatGuestSearch').value = '✓ ' + b.guest_name + ' (rebook)';
  }
  
  fsn.success('Loaded', '✅ ' + b.guest_name + ' - data pre-filled');
  
  // Scroll to property field
  document.getElementById('roomId')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
};

window.clearRebookData = function() {
  window._rebookedGuestData = null;
  document.getElementById('repeatGuestSearch').value = '';
  document.getElementById('repeatGuestResults').innerHTML = '';
  ['guestName', 'guestPhone', 'idProofNo', 'vehicleName', 'vehicleNumber'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  fsn.info('Cleared', 'Start fresh entry');
};

// ═══════════════════════════════════════════════════════════
// 🔄 DUPLICATE BOOKING (One-Click Clone)
// ═══════════════════════════════════════════════════════════

window.duplicateBooking = async function(bookingId) {
  if (window.SESSION?.role === 'caretaker') {
    if (window.fsn) fsn.error('View Only', 'Caretakers booking duplicate/create nahi kar sakte.');
    return;
  }
  const { data: b } = await sb.from('guest_register').select('*').eq('booking_id', bookingId).single();
  if (!b) { fsn.error('Error', 'Booking not found'); return; }
  
  const today = new Date().toISOString().slice(0, 10);
  
  // Calculate same nights as original
  const origIn = new Date(b.check_in);
  const origOut = new Date(b.check_out);
  const nights = Math.max(1, Math.round((origOut - origIn) / (1000*60*60*24)));
  
  const newOut = new Date();
  newOut.setDate(newOut.getDate() + nights);
  const newOutStr = newOut.toISOString().slice(0, 10);
  
  // Set prefill data (reuses existing renderAddBooking pre-fill mechanism)
  window._bookingPrefill = {
    guestName: b.guest_name || '',
    guestPhone: b.phone || '',
    roomId: b.room_id || '',
    bookingMode: b.booking_mode || 'Offline',
    checkIn: today,
    checkOut: newOutStr,
    checkInTime: b.check_in_time || '14:00',
    checkOutTime: b.check_out_time || '11:00',
    guests: b.guests || 1,
    idType: b.id_proof_type || '',
    idNo: b.id_proof_no || '',
    checkoutConfirmed: b.checkout_confirmed === false ? 'no' : 'yes',
    hasVehicle: b.has_vehicle ? 'Yes' : 'No',
    vehicleName: b.vehicle_name || '',
    vehicleNumber: b.vehicle_number || '',
    sourceRoomId: b.source_room_id || ''
  };
  
  // Reuse photos from original
  window._rebookedGuestData = {
    id_proof_front_paths: b.id_proof_front_paths,
    id_proof_back_paths: b.id_proof_back_paths,
    id_proof_photo_paths: b.id_proof_photo_paths,
    vehicle_photo_path: b.vehicle_photo_path
  };
  
  fsn.success('Duplicated', '✅ ' + b.guest_name + ' - just change property/dates if needed');
  renderAddBooking();
  
  // Scroll top after render
  setTimeout(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    // Highlight duplicated notification
    const wrap = document.querySelector('.card');
    if (wrap) {
      const notice = document.createElement('div');
      notice.style.cssText = 'padding:12px;background:#F0FDF4;border:2px solid #059669;border-radius:8px;margin-bottom:12px;';
      notice.innerHTML = '<strong style="color:#059669;">🔄 Duplicated from: ' + (b.guest_name || 'previous booking') + '</strong>' +
        '<div style="font-size:12px;color:#666;margin-top:4px;">✅ All data + photos reused. Check-in set to today. Adjust property/dates/amount as needed.</div>' +
        '<button onclick="window._bookingPrefill=null;window._rebookedGuestData=null;renderAddBooking();" style="margin-top:8px;background:#DC2626;color:#fff;border:none;padding:4px 10px;border-radius:4px;font-size:11px;cursor:pointer;">✕ Clear (Start Fresh)</button>';
      wrap.parentNode.insertBefore(notice, wrap.nextSibling);
    }
  }, 200);
};

async function renderAddBooking(prefillOpts) {
  window.renderAddBooking = renderAddBooking;
  if (window.SESSION?.role === 'caretaker') {
    if (window.fsn) fsn.error('View Only', 'Caretakers booking create nahi kar sakte — sirf Calendar view allowed hai.');
    else alert('Read-Only Access: Caretakers booking create nahi kar sakte.');
    return;
  }
  if (prefillOpts && typeof prefillOpts === 'object') {
    const pIn = prefillOpts.check_in || prefillOpts.checkIn || window._bookingPrefill?.checkIn;
    const pOut = prefillOpts.check_out || prefillOpts.checkOut || (pIn && typeof dateAdd === 'function' ? dateAdd(pIn, 1) : window._bookingPrefill?.checkOut);
    window._bookingPrefill = Object.assign({}, window._bookingPrefill || {}, {
      roomId: prefillOpts.room_id || prefillOpts.roomId || window._bookingPrefill?.roomId,
      checkIn: pIn,
      checkOut: pOut,
      guestName: prefillOpts.guest_name || prefillOpts.guestName || window._bookingPrefill?.guestName,
      guestPhone: prefillOpts.phone || prefillOpts.guestPhone || window._bookingPrefill?.guestPhone
    });
  }
  const today_iso = new Date().toISOString().slice(0,10);
  const { data: recentBookings } = await sb.from('guest_register').select('booking_id, guest_name, room_id, check_in, check_out, rooms(nickname)').gte('check_out', today_iso).eq('is_review_booking', false).order('check_in', {ascending: true}).limit(100);
  const pre = window._bookingPrefill || {};
  let {data:rooms} = await sb.from('rooms')
    .select('room_id, unit_no, nickname, property_name, bookable, checkin_manager, caretaker_phone, map_link, rent_per_night')
    .order('room_id');
  if (SESSION.role === 'caretaker') {
    if (!window._myAssignedRooms || !window._myAssignedRooms.length) {
      if (typeof window.resolveCaretakerRooms === 'function') await window.resolveCaretakerRooms();
    }
    if (window._myAssignedRooms?.length) {
      rooms = (rooms || []).filter(r => window._myAssignedRooms.includes(r.room_id));
    }
  }
  window._roomsCache = rooms || [];

  let idSlots = '';
  for (let i = 1; i <= 8; i++) {
    idSlots += `
      <div id="idSlot${i}" style="display:${i === 1 ? 'block' : 'none'};padding:12px;margin-bottom:10px;background:var(--bg);border:1px solid var(--border);border-radius:10px;transition:all 0.2s ease;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <div style="font-weight:700;font-size:13px;color:var(--dark);">
            👤 Guest ${i} ${i === 1 ? '<span style="font-size:11px;color:var(--primary);font-weight:600;">(Primary)</span>' : ''}
          </div>
          ${i > 1 ? `<button type="button" class="btn-sm danger" style="padding:2px 8px;font-size:10px;min-height:22px;" onclick="hideGuestIdSlot(${i})" title="Remove this guest slot">✕ Hide</button>` : ''}
        </div>
        <input type="text" id="gN${i}" placeholder="Guest ${i} name / naam"
          value="${i === 1 ? (pre.guestName || '') : ''}"
          style="font-size:13px;min-height:36px;margin-bottom:8px;width:100%;" />
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div>
            <div style="font-size:11px;color:var(--muted);font-weight:600;margin-bottom:4px;">📄 Front</div>
            <div class="id-card-btns">
              <button type="button" class="outline" onclick="document.getElementById('idFrontCam${i}').click()">📷 Camera</button>
              <button type="button" class="outline" onclick="document.getElementById('idFrontGal${i}').click()">🖼️ Gallery</button>
            </div>
            <input type="file" id="idFrontCam${i}" accept="image/*" capture="environment" style="display:none;" onchange="onIdFileSelect(this,${i},'front')" />
            <input type="file" id="idFrontGal${i}" accept="image/*" style="display:none;" onchange="onIdFileSelect(this,${i},'front')" />
            <div id="previewFront${i}" style="margin-top:4px;"></div>
          </div>
          <div>
            <div style="font-size:11px;color:var(--muted);font-weight:600;margin-bottom:4px;">📄 Back</div>
            <div class="id-card-btns">
              <button type="button" class="outline" onclick="document.getElementById('idBackCam${i}').click()">📷 Camera</button>
              <button type="button" class="outline" onclick="document.getElementById('idBackGal${i}').click()">🖼️ Gallery</button>
            </div>
            <input type="file" id="idBackCam${i}" accept="image/*" capture="environment" style="display:none;" onchange="onIdFileSelect(this,${i},'back')" />
            <input type="file" id="idBackGal${i}" accept="image/*" style="display:none;" onchange="onIdFileSelect(this,${i},'back')" />
            <div id="previewBack${i}" style="margin-top:4px;"></div>
          </div>
        </div>
      </div>`;
  }

  const idSummaryHtml = '<div id="idUploadSummary"></div>';

  renderShell(`
    <div class="card">
      <h1>➕ New Booking</h1>
      <button class="secondary btn-sm" onclick="window._bookingPrefill=null;renderManageBookings()">← Back</button>
    </div>
    <div class="card">
      <input type="hidden" id="parentBookingId" value="${pre.parentBookingId || ''}" />
      <input type="hidden" id="stayGroupId" value="${pre.stayGroupId || ''}" />
      ${pre.parentBookingId ? `<div class="success-msg" style="margin-bottom:10px;">Extension of <strong>${pre.parentBookingId}</strong></div>` : ''}

<div class="form-grid">
        <div class="form-group" style="position:relative;">
          <label>Guest Name *</label>
          <input id="guestName" placeholder="Guest ka naam" value="${pre.guestName || ''}" oninput="window.handleGuestNameInput(this.value)" autocomplete="off" />
          <div id="guestNameSuggestions" class="guest-name-suggestions" style="display:none;"></div>
        </div>
        <div class="form-group">
          <label>Primary Phone (Country Code default +91)</label>
          ${(() => {
            const pSp = window.splitPhoneCountryAndLocal ? window.splitPhoneCountryAndLocal(pre.guestPhone || '') : { countryCode: '91', local: pre.guestPhone || '' };
            const ccHtml = window.buildCountryCodeSelectHtml
              ? window.buildCountryCodeSelectHtml('guestPhoneCC', pSp.countryCode, "window.handleGuestPhoneInput(document.getElementById('guestPhone')?.value || '')")
              : '';
            return `<div style="display:flex;gap:6px;align-items:stretch;">
              ${ccHtml}
              <input id="guestPhone" type="tel" placeholder="Mobile (e.g. 9876543210)" value="${escapeHtml(pSp.local || pre.guestPhone || '')}" style="flex:1;min-width:0;"
                oninput="window.handleGuestPhoneInput(this.value, 'guestPhoneCC', this)"
                onblur="window.handleGuestPhoneInput(this.value, 'guestPhoneCC', this)"
                onpaste="window.handleGuestPhonePaste(event, this, 'guestPhoneCC')" />
            </div>`;
          })()}
        </div>
      </div>

      <div class="form-grid" style="margin-top:-6px;">
        <div class="form-group">
          <label>📱 Alternate / Second Mobile No (Optional)</label>
          ${(() => {
            const aSp = window.splitPhoneCountryAndLocal ? window.splitPhoneCountryAndLocal(pre.guestAltPhone || '') : { countryCode: '91', local: pre.guestAltPhone || '' };
            const ccHtml = window.buildCountryCodeSelectHtml
              ? window.buildCountryCodeSelectHtml('guestAltPhoneCC', aSp.countryCode, "window.handleGuestAltPhoneInput(document.getElementById('guestAltPhone')?.value || '')")
              : '';
            return `<div style="display:flex;gap:6px;align-items:stretch;">
              ${ccHtml}
              <input id="guestAltPhone" type="tel" placeholder="Second mobile / WhatsApp (optional)" value="${escapeHtml(aSp.local || pre.guestAltPhone || '')}" style="flex:1;min-width:0;"
                oninput="window.handleGuestAltPhoneInput && window.handleGuestAltPhoneInput(this.value, 'guestAltPhoneCC', this)"
                onblur="window.handleGuestAltPhoneInput && window.handleGuestAltPhoneInput(this.value, 'guestAltPhoneCC', this)"
                onpaste="window.handleGuestPhonePaste && window.handleGuestPhonePaste(event, this, 'guestAltPhoneCC')" />
            </div>`;
          })()}
          <div style="font-size:11px;color:var(--muted);margin-top:2px;">Guest can be looked up &amp; contacted via either phone number.</div>
        </div>
        <div class="form-group" style="display:flex;align-items:flex-end;">
          <div id="guestRatingWarning" style="width:100%;margin-bottom:2px;"></div>
        </div>
      </div>

      <div class="form-grid">
        <div class="form-group">
          <label>Property *</label>
          <select id="roomId" onchange="onRoomChg()">
            <option value="">Select</option>
            ${(rooms || []).map(r => `<option value="${r.room_id}" ${pre.roomId === r.room_id ? 'selected' : ''}>${propLabel(r)}</option>`).join('')}
          </select>
          <div id="roomInfo" style="font-size:11px;color:var(--muted);margin-top:2px;"></div>
        </div>
        <div class="form-group">
          <label>Mode</label>
          <select id="bookingMode" onchange="onModeChg()">
            <option value="Offline" ${(pre.bookingMode || 'Offline') === 'Offline' ? 'selected' : ''}>Offline</option>
            <option value="Online-Airbnb" ${(pre.bookingMode || '') === 'Online-Airbnb' ? 'selected' : ''}>Online (Airbnb)</option>
          </select>
        </div>
      </div>

      <div id="pinkSplitPartWrap" style="display:${(String(pre.roomId || '').toUpperCase() === 'VIL-103' && (pre.bookingMode || 'Offline') !== 'Online-Airbnb') ? 'block' : 'none'};background:#FDF2F8;border:1.5px solid #FBCFE8;border-radius:10px;padding:10px 12px;margin:8px 0;">
        <label style="display:block;font-weight:800;font-size:12.5px;color:#9D174D;margin-bottom:5px;">
          🌸 The Pink House — Offline Floor Split (2nd &amp; 3rd Floor)
        </label>
        <select id="pinkSplitPart" style="width:100%;font-weight:700;font-size:13px;border:1.5px solid #F472B6;border-radius:8px;padding:7px 10px;background:#fff;">
          <option value="">🏠 Full Pink House (5BR Duplex — 2nd &amp; 3rd Floor)</option>
          <option value="Pink 3 BHK (2nd Floor)" ${pre.pinkSplitPart === 'Pink 3 BHK (2nd Floor)' ? 'selected' : ''}>🌸 Pink 3 BHK (2nd Floor Only — Offline Split)</option>
          <option value="Whitehouse 2 BHK (3rd Floor)" ${pre.pinkSplitPart === 'Whitehouse 2 BHK (3rd Floor)' ? 'selected' : ''}>🤍 Whitehouse 2 BHK (3rd Floor Only — Offline Split)</option>
        </select>
      </div>

      <div class="form-group" style="padding:12px;background:#FFFBEB;border-radius:8px;border:1.5px solid #FCD34D;">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:700;color:#92400E;">
          <input type="checkbox" id="isReviewBooking" style="width:18px;height:18px;" />
          <span>⭐ Review Booking (Verified Rating Stay)</span>
        </label>
        <div style="font-size:11.5px;color:#B45309;margin-top:4px;margin-left:26px;">
          Property upar already select ho chuki hai (neeche dobara select karne ki zaroorat nahi). Checked karne par booking par ⭐ Review Booking ka tag lag jayega aur normal revenue me count hoga.
        </div>
      </div>

      ${['developer','admin','manager'].includes(SESSION.role) ? `
      <div class="form-group" style="padding:12px;background:#F0F7FF;border-radius:8px;border:1px solid #B5892D;">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:600;">
          <input type="checkbox" id="showToInvestor" checked onchange="toggleHideReason()" style="width:18px;height:18px;" />
          <span>👁️ Show this booking to Investor</span>
        </label>
        <div style="font-size:11px;color:#666;margin-top:4px;margin-left:26px;">
          ✅ Checked (default): Booking will appear in investor reports<br>
          🚫 Unchecked: Booking hidden from investor reports (admin-only)
        </div>
        <div id="hideReasonWrap" style="display:none;margin-top:8px;">
          <label style="font-size:12px;color:#666;">📝 Reason for hiding (optional):</label>
          <input id="hideReason" placeholder="e.g. Complimentary stay, renovation team, personal use" style="width:100%;padding:8px;margin-top:4px;font-size:13px;" />
        </div>
      </div>` : ''}


      <div id="onlineBox" style="display:none;background:#f0f7ff;padding:12px;border-radius:8px;margin:6px 0;">
        <div class="section-title">🌐 Source Listing</div>
        <div class="form-group">
          <label>Original Listing (agar shift hua)</label>
          <select id="sourceRoomId">
            <option value="">Same as actual</option>
            ${(rooms || []).map(r => `<option value="${r.room_id}" ${(pre.sourceRoomId || '') === r.room_id ? 'selected' : ''}>${propLabel(r)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="form-grid">
        <div class="form-group"><label>Check-in Date</label><input id="checkIn" type="date" onchange="onRoomChg()" value="${pre.checkIn || ''}" /></div>
        <div class="form-group"><label>Check-in Time</label><input id="checkInTime" type="time" value="${pre.checkInTime || '14:00'}" /></div>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Check-out Date</label><input id="checkOut" type="date" onchange="onRoomChg()" value="${pre.checkOut || ''}" /></div>
        <div class="form-group"><label>Check-out Time</label><input id="checkOutTime" type="time" value="${pre.checkOutTime || '11:00'}" /></div>
      </div>
      <div id="nightsInfo" style="font-size:12px;color:var(--muted);margin-bottom:6px;"></div>

      <div class="form-grid">
        <div class="form-group">
          <label>Checkout Type</label>
          <select id="checkoutConfirmed" onchange="onCheckoutTypeChg()">
            <option value="yes" ${(pre.checkoutConfirmed || 'yes') === 'yes' ? 'selected' : ''}>Fixed Date</option>
            <option value="no" ${pre.checkoutConfirmed === 'no' ? 'selected' : ''}>Open — Per Day</option>
          </select>
        </div>
        <div class="form-group"><label>Guests</label>
          <input id="guests" type="number" inputmode="numeric" onfocus="this.select()" onwheel="this.blur()" value="${pre.guests || 1}" min="1" max="50"
            onchange="showIdSlots()" oninput="showIdSlots()" />
        </div>
      </div>
      <div id="openStayNotice" style="display:${pre.checkoutConfirmed === 'no' ? 'flex' : 'none'};background:#FFF8E1;border:1px solid #FFC107;padding:10px 12px;border-radius:8px;font-size:12px;color:#856404;margin:4px 0 10px;align-items:center;gap:8px;">
        <span style="font-size:16px;">🔄</span>
        <div><strong>Open Stay (Per Day basis):</strong> Daily rate entered will automatically calculate nights and total bill day-by-day.</div>
      </div>

      <!-- OFFLINE: Total Amount + per day auto calc -->
      <div id="offlineAmtBox">
        <div class="form-grid">
          <div class="form-group">
            <label>Total Amount ₹ *</label>
            <input id="totalAmount" type="number" inputmode="numeric" onfocus="this.select()" onwheel="this.blur()" placeholder="Total kitne me book hua"
              oninput="delete this.dataset.autofilled; onAmtChg()" value="${pre.totalAmount || ''}" />
            <div id="sugInfo" style="font-size:11px;color:var(--muted);margin-top:4px;"></div>
          </div>
          <div class="form-group">
            <label>Per Day Rate ₹ (auto)</label>
            <input id="perDayRate" type="number" inputmode="numeric" onfocus="this.select()" onwheel="this.blur()" placeholder="Auto from total ÷ nights" readonly
              style="background:#f5f5f5;color:var(--muted);" value="${pre.perDayRate || ''}" />
          </div>
        </div>
      </div>

      <!-- ONLINE: Total Amount + per day auto calc -->
      <div id="onlineAmtBox" style="display:none;">
        <div class="form-grid">
          <div class="form-group">
            <label>Total Amount ₹ * (Net Payout)</label>
            <input id="totalAmountOnline" type="number" inputmode="numeric" onfocus="this.select()" onwheel="this.blur()" placeholder="Jo bank me aaya"
              oninput="onAmtChg()" value="${pre.totalAmount || ''}" />
          </div>
          <div class="form-group">
            <label>Per Day Rate ₹ (auto)</label>
            <input id="perDayRateOnline" type="number" inputmode="numeric" onfocus="this.select()" onwheel="this.blur()" placeholder="Auto calc" readonly
              style="background:#f5f5f5;color:var(--muted);" value="${pre.perDayRate || ''}" />
          </div>
        </div>
      </div>

      <div class="form-grid">
        <div class="form-group"><label>Advance ₹</label>
          <input id="advanceAmt" type="number" inputmode="numeric" onfocus="this.select()" onwheel="this.blur()" value="${pre.advanceAmt || 0}" oninput="onAmtChg()" />
        </div>
        <div class="form-group"><label>Advance Mode</label>
          <select id="advMode" onchange="onAdvanceModeChange()">
            <option value="">--</option>
            <option value="Cash" ${pre.advMode === 'Cash' ? 'selected' : ''}>Cash</option>
            <option value="UPI" ${pre.advMode === 'UPI' ? 'selected' : ''}>UPI</option>
            <option value="Bank" ${pre.advMode === 'Bank' ? 'selected' : ''}>Bank</option>
            <option value="Airbnb Payout" ${pre.advMode === 'Airbnb Payout' ? 'selected' : ''}>Airbnb Payout</option>
          </select>
        </div>
      </div>
      <div class="form-grid" id="advReceivedByRow" style="display:${pre.advMode ? 'grid' : 'none'};">
        <div class="form-group">
          <label id="advReceivedByLabel">💰 Received By *</label>
          <select id="advReceivedBy" onchange="onAdvReceivedByChange()">
            <option value="">-- Select --</option>
          </select>
          <input id="advReceivedByCustom" type="text" placeholder="Enter new name..." 
                 style="display:none;margin-top:6px;" />
        </div>
        <div class="form-group">
          <label>&nbsp;</label>
          <button type="button" onclick="quickAddCashHolder()" 
                  style="padding:10px;background:#f0f0f0;border:1px dashed #999;border-radius:8px;cursor:pointer;width:100%;font-size:13px;">
            ➕ Add New Receiver
          </button>
        </div>
      </div>
      <div class="form-group"><label>Advance Date</label>
        <input id="advDate" type="date" value="${new Date().toISOString().slice(0, 10)}" />
      </div>
      <div id="balInfo" style="font-size:13px;font-weight:600;margin:2px 0 8px;"></div>

      <!-- 🛡️ SECURITY DEPOSIT -->
      <div class="form-group" style="padding:14px;background:#FFFBEB;border-radius:10px;border:1.5px solid #3A071E;margin:12px 0;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;flex-wrap:wrap;gap:8px;">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:700;font-size:14px;color:#5E1438;margin:0;">
            <input type="checkbox" id="hasSecurityDeposit" onchange="toggleSecurityDepositBox()" style="width:18px;height:18px;" />
            <span>🛡️ Collect Security Deposit? (सुरक्षा जमा राशि)</span>
          </label>
          <span style="font-size:11px;background:#FEF3C7;color:#5E1438;font-weight:700;padding:2px 8px;border-radius:12px;">Refundable Liability · Not Revenue</span>
        </div>
        <div style="font-size:11.5px;color:#5E1438;margin-bottom:6px;line-height:1.4;">
          Offline / Direct guests se property damage security lene ke liye. <strong>⚠️ Stay revenue me add nahi hoga.</strong>
        </div>

        <div id="securityDepositBox" style="display:none;margin-top:10px;background:#ffffff;padding:12px;border-radius:8px;border:1px solid #FDE68A;">
          <div class="form-grid">
            <div class="form-group">
              <label>Security Amount ₹ *</label>
              <input id="secAmount" type="number" placeholder="e.g. 2000" value="${pre.secAmount || 2000}" />
            </div>
            <div class="form-group">
              <label>Deposit Status</label>
              <select id="secStatus">
                <option value="collected" selected>✅ Received & Held (जमा हो गया)</option>
                <option value="pending">⏳ Pending Collection (लेना बाकी है)</option>
                <option value="refunded">💸 Already Refunded (वापस किया)</option>
              </select>
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label>Received Date (कब मिला)</label>
              <input id="secReceivedDate" type="date" value="${new Date().toISOString().slice(0, 10)}" />
            </div>
            <div class="form-group">
              <label>Received Mode (कैसे मिला)</label>
              <select id="secMode" onchange="if(window.onSecModeChange) onSecModeChange()">
                <option value="UPI" selected>UPI</option>
                <option value="Cash">Cash</option>
                <option value="Bank">Bank Transfer</option>
              </select>
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label id="secReceivedByLabel">Received By (किसने लिया)</label>
              <select id="secReceivedBy" onchange="if(window.onReceiverDropdownChange) onReceiverDropdownChange(this, 'secReceivedByCustom')" style="width:100%;padding:8px;border-radius:6px;border:1px solid #CBD5E1;">
                <option value="">-- Select Receiver --</option>
              </select>
              <input id="secReceivedByCustom" type="text" placeholder="Enter receiver name..." style="display:none;margin-top:6px;width:100%;padding:8px;border-radius:6px;border:1px solid #CBD5E1;" />
            </div>
            <div class="form-group">
              <label>Note / UTR Reference</label>
              <input id="secNotes" placeholder="e.g. UPI Ref / Cash in safe" />
            </div>
          </div>
        </div>
      </div>

      <!-- VEHICLE -->
      <div class="form-grid">
        <div class="form-group">
          <label>Vehicle?</label>
          <select id="hasVehicle" onchange="toggleVehicle()">
            <option value="false" ${pre.hasVehicle ? '' : 'selected'}>No</option>
            <option value="true" ${pre.hasVehicle ? 'selected' : ''}>Yes</option>
          </select>
        </div>
      </div>
      <div id="vehicleBox" style="display:${pre.hasVehicle ? 'block' : 'none'};">
        <div class="form-grid">
          <div class="form-group"><label>Vehicle Name</label>
            <input id="vehicleName" placeholder="e.g. Swift Dzire" value="${pre.vehicleName || ''}" />
          </div>
          <div class="form-group"><label>Registration No.</label>
            <input id="vehicleNumber" placeholder="e.g. UP32 XX 1234" value="${pre.vehicleNumber || ''}" />
          </div>
        </div>
        <div class="form-group">
          <label>Vehicle Photo (Optional)</label>
          <input type="file" id="vehiclePhoto" accept="image/*" capture="environment"
            style="font-size:12px;" onchange="onVehiclePhotoSelect(this)" />
          <div id="vehiclePhotoPreview" style="margin:4px 0;"></div>
        </div>
      </div>

      <!-- ID PROOF -->
      <div style="background:var(--bg);border:1px solid var(--border);border-radius:10px;padding:14px;margin-top:6px;">
        <div class="section-title">🪪 ID Proof (Front & Back)</div>
        <div class="form-grid">
          <div class="form-group"><label>ID Type</label>
            <select id="idType">
              <option value="Aadhar" selected>Aadhar</option>
              <option value="PAN">PAN</option>
              <option value="DL">DL</option>
              <option value="Passport">Passport</option>
            </select>
          </div>
          <div class="form-group"><label>ID Number</label>
            <input id="idNo" placeholder="e.g. 1234 5678 9012" value="${pre.idNo || ''}" />
          </div>
        </div>
        <div class="id-grid">${idSlots}</div>
        <div id="addGuestIdBtnWrap" style="margin-top:10px;">
          <button type="button" id="btnAddGuestId" class="outline btn-sm" onclick="addNextGuestIdSlot()"
            style="width:100%;padding:10px 14px;border:1.5px dashed var(--primary);color:var(--primary);background:#fff5f6;border-radius:10px;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;">
            <span style="font-size:16px;">➕</span> <span>Add Another Guest ID (Guest 2)</span>
          </button>
        </div>
      </div>

      <div class="form-group" style="margin-top:10px;">
        <label>Notes</label>
        <textarea id="bkNotes" placeholder="Special notes...">${pre.bkNotes || ''}</textarea>
      </div>
      <button id="saveBtn" onclick="saveBooking()" style="width:100%;padding:14px;font-size:15px;margin-top:10px;">
        💾 Save Booking
      </button>
      <div id="addBkErr"></div>
    </div>
  `, 'bookings');

  onModeChg(); onRoomChg(); showIdSlots(); onCheckoutTypeChg();
}

// ============ BOOKING DYNAMIC ID & PER-DAY HELPERS ============
window.addNextGuestIdSlot = function() {
  for (let i = 2; i <= 8; i++) {
    const el = document.getElementById(`idSlot${i}`);
    if (el && (el.style.display === 'none' || getComputedStyle(el).display === 'none')) {
      el.style.display = 'block';
      const gInput = document.getElementById('guests');
      if (gInput && parseInt(gInput.value || 1) < i) {
        gInput.value = i;
      }
      window.updateAddGuestIdBtnState();
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }
  }
  window.updateAddGuestIdBtnState();
};

window.hideGuestIdSlot = function(slotIdx) {
  const el = document.getElementById(`idSlot${slotIdx}`);
  if (el) {
    el.style.display = 'none';
    const nameEl = document.getElementById(`gN${slotIdx}`);
    if (nameEl) nameEl.value = '';
    ['idFrontCam', 'idFrontGal', 'idBackCam', 'idBackGal'].forEach(id => {
      const inp = document.getElementById(`${id}${slotIdx}`);
      if (inp) inp.value = '';
    });
    const pf = document.getElementById(`previewFront${slotIdx}`);
    if (pf) pf.innerHTML = '';
    const pb = document.getElementById(`previewBack${slotIdx}`);
    if (pb) pb.innerHTML = '';
  }
  window.updateAddGuestIdBtnState();
};

window.updateAddGuestIdBtnState = function() {
  const btn = document.getElementById('btnAddGuestId');
  if (!btn) return;
  let nextSlot = null;
  for (let i = 2; i <= 8; i++) {
    const el = document.getElementById(`idSlot${i}`);
    if (el && (el.style.display === 'none' || getComputedStyle(el).display === 'none')) {
      nextSlot = i;
      break;
    }
  }
  if (nextSlot) {
    btn.style.display = 'flex';
    btn.innerHTML = `<span style="font-size:16px;">➕</span> <span>Add Another Guest ID (Guest ${nextSlot})</span>`;
  } else {
    btn.style.display = 'none';
  }
};

function showIdSlots() {
  const n = Math.min(Math.max(parseInt(document.getElementById('guests')?.value) || 1, 1), 8);
  for (let i = 1; i <= 8; i++) {
    const el = document.getElementById(`idSlot${i}`);
    if (el) {
      const hasContent = (document.getElementById(`gN${i}`)?.value?.trim()) ||
        document.getElementById(`idFrontCam${i}`)?.files?.length ||
        document.getElementById(`idFrontGal${i}`)?.files?.length ||
        document.getElementById(`idBackCam${i}`)?.files?.length ||
        document.getElementById(`idBackGal${i}`)?.files?.length;
      if (i <= n || hasContent) {
        el.style.display = 'block';
      } else {
        el.style.display = 'none';
      }
    }
  }
  window.updateAddGuestIdBtnState();
}

function onCheckoutTypeChg() {
  const isConfirmed = document.getElementById('checkoutConfirmed')?.value === 'yes';
  const notice = document.getElementById('openStayNotice');
  if (notice) notice.style.display = isConfirmed ? 'none' : 'flex';
  const rateInput = document.getElementById('perDayRate');
  if (rateInput) {
    if (!isConfirmed) {
      rateInput.removeAttribute('readonly');
      rateInput.style.background = '#fff';
      rateInput.style.color = 'inherit';
      rateInput.placeholder = 'Daily rate ₹ (e.g. 2000)';
      rateInput.oninput = function() {
        const rate = parseFloat(this.value) || 0;
        const ci = document.getElementById('checkIn')?.value;
        const co = document.getElementById('checkOut')?.value;
        const nights = Math.max(calcNights(ci, co), 1);
        if (rate > 0) {
          const totInput = document.getElementById('totalAmount');
          if (totInput) totInput.value = rate * nights;
          onAmtChg();
        }
      };
    } else {
      rateInput.setAttribute('readonly', 'readonly');
      rateInput.style.background = '#f5f5f5';
      rateInput.style.color = 'var(--muted)';
      rateInput.placeholder = 'Auto from total ÷ nights';
    }
  }
  onAmtChg();
}

window.addNextEditGuestIdSlot = function() {
  for (let i = 2; i <= 8; i++) {
    const el = document.getElementById(`editIdSlot${i}`);
    if (el && (el.style.display === 'none' || getComputedStyle(el).display === 'none')) {
      el.style.display = 'block';
      const gInput = document.getElementById('guests');
      if (gInput && parseInt(gInput.value || 1) < i) {
        gInput.value = i;
      }
      window.updateEditAddGuestIdBtnState();
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }
  }
  window.updateEditAddGuestIdBtnState();
};

window.hideEditGuestIdSlot = function(slotIdx) {
  const el = document.getElementById(`editIdSlot${slotIdx}`);
  if (el) {
    el.style.display = 'none';
    ['eFrontCam', 'eFrontGal', 'eBackCam', 'eBackGal'].forEach(id => {
      const inp = document.getElementById(`${id}${slotIdx}`);
      if (inp) inp.value = '';
    });
    const pf = document.getElementById(`ePreviewFront${slotIdx}`);
    if (pf) pf.innerHTML = '';
    const pb = document.getElementById(`ePreviewBack${slotIdx}`);
    if (pb) pb.innerHTML = '';
  }
  window.updateEditAddGuestIdBtnState();
};

window.updateEditAddGuestIdBtnState = function() {
  const btn = document.getElementById('btnEditAddGuestId');
  if (!btn) return;
  let nextSlot = null;
  for (let i = 2; i <= 8; i++) {
    const el = document.getElementById(`editIdSlot${i}`);
    if (el && (el.style.display === 'none' || getComputedStyle(el).display === 'none')) {
      nextSlot = i;
      break;
    }
  }
  if (nextSlot) {
    btn.style.display = 'flex';
    btn.innerHTML = `<span style="font-size:16px;">➕</span> <span>Add Another Guest ID (Guest ${nextSlot})</span>`;
  } else {
    btn.style.display = 'none';
  }
};

function showEditIdSlots() {
  const n = Math.min(Math.max(parseInt(document.getElementById('guests')?.value) || 1, 1), 8);
  for (let i = 1; i <= 8; i++) {
    const el = document.getElementById(`editIdSlot${i}`);
    if (el) {
      const hasUploaded = el.querySelector('.green-btn') !== null;
      const hasSelectedFile = document.getElementById(`eFrontCam${i}`)?.files?.length ||
        document.getElementById(`eFrontGal${i}`)?.files?.length ||
        document.getElementById(`eBackCam${i}`)?.files?.length ||
        document.getElementById(`eBackGal${i}`)?.files?.length;
      if (i <= n || hasUploaded || hasSelectedFile) {
        el.style.display = 'block';
      } else {
        el.style.display = 'none';
      }
    }
  }
  window.updateEditAddGuestIdBtnState();
}

function onCheckoutTypeChgEdit() {
  const isConfirmed = document.getElementById('checkoutConfirmed')?.value === 'yes';
  const notice = document.getElementById('editOpenStayNotice');
  if (notice) notice.style.display = isConfirmed ? 'none' : 'flex';
  const rateInput = document.getElementById('perDayRate');
  if (rateInput) {
    rateInput.oninput = function() {
      if (document.getElementById('checkoutConfirmed')?.value === 'no') {
        const rate = parseFloat(this.value) || 0;
        const ci = document.getElementById('checkIn')?.value;
        const co = document.getElementById('checkOut')?.value;
        const nights = Math.max(calcNights(ci, co), 1);
        if (rate > 0) {
          const totInput = document.getElementById('totalAmount');
          if (totInput) totInput.value = rate * nights;
        }
      }
    };
  }
}


// ============ VEHICLE PHOTO HANDLER ============
function onVehiclePhotoPick(src, mode = 'new') {
  const prefix = mode === 'edit' ? 'editVehicle' : 'vehicle';
  const inp = document.getElementById(src === 'cam' ? `${prefix}PhotoCam` : `${prefix}PhotoGal`);
  const preview = document.getElementById('vehiclePhotoPreview');
  if (!inp?.files?.[0] || !preview) return;

  openCropModal(inp.files[0], (croppedFile) => {
    const dt = new DataTransfer();
    dt.items.add(croppedFile);
    inp.files = dt.files;
    const url = URL.createObjectURL(croppedFile);
    const sizeMB = (croppedFile.size / 1024 / 1024).toFixed(1);
    preview.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;padding:8px;background:#f0fff4;border-radius:8px;border:1.5px solid var(--green);margin:6px 0;">
        <img src="${url}" style="width:70px;height:50px;object-fit:cover;border-radius:6px;" />
        <div style="flex:1;">
          <div style="font-size:12px;color:var(--green);font-weight:700;">✅ Ready</div>
          <div style="font-size:10px;color:var(--muted);">${sizeMB} MB</div>
        </div>
        <button type="button" class="btn-sm outline" style="padding:4px 10px;font-size:11px;"
          onclick="onVehiclePhotoPick('gal','${mode}')">✂️ Re-crop</button>
        <button type="button" class="btn-sm danger" style="padding:4px 10px;font-size:11px;"
          onclick="document.getElementById('${prefix}PhotoCam').value='';document.getElementById('${prefix}PhotoGal').value='';document.getElementById('vehiclePhotoPreview').innerHTML='';">🗑️</button>
      </div>`;
  });
}

function toggleVehicle() {
  const hasV = document.getElementById('hasVehicle')?.value === 'true';
  const box = document.getElementById('vehicleBox');
  if (box) box.style.display = hasV ? 'block' : 'none';
}

function onModeChg() {
  const m = document.getElementById('bookingMode')?.value;
  const isOnline = m === 'Online-Airbnb';

  // Toggle source listing box
  const onlineBox = document.getElementById('onlineBox');
  if (onlineBox) onlineBox.style.display = isOnline ? 'block' : 'none';

  // Toggle amount boxes
  const offBox = document.getElementById('offlineAmtBox');
  const onBox = document.getElementById('onlineAmtBox');
  if (offBox) offBox.style.display = isOnline ? 'none' : 'block';
  if (onBox) onBox.style.display = isOnline ? 'block' : 'none';

  if (isOnline) {
    const rid = document.getElementById('roomId')?.value;
    const src = document.getElementById('sourceRoomId');
    if (src && !src.value && rid) src.value = rid;
    // Online: auto fill advance = total
    const tot = parseFloat(document.getElementById('totalAmountOnline')?.value) || 0;
    if (tot > 0) {
      const advEl = document.getElementById('advanceAmt');
      if (advEl) advEl.value = tot;
    }
  }
  if (typeof window.syncPinkSplitSelectorVisibility === 'function') window.syncPinkSplitSelectorVisibility();
  onAmtChg();
}

function onRoomChg() {
  if (typeof window.syncPinkSplitSelectorVisibility === 'function') window.syncPinkSplitSelectorVisibility();
  const rid = document.getElementById('roomId')?.value;
  const ci = document.getElementById('checkIn')?.value;
  const co = document.getElementById('checkOut')?.value;
  const room = (window._roomsCache || []).find(r => r.room_id === rid);
  const rInfo = document.getElementById('roomInfo');
  if (room) {
    const rateText = room.rent_per_night ? ` · 🏷️ <strong>₹${Number(room.rent_per_night).toLocaleString('en-IN')}/night</strong>` : '';
    rInfo.innerHTML = `${room.bookable ? '✅' : '⚠️'} · ${room.checkin_manager || 'No manager'}${rateText}`;
  } else if (rInfo) {
    rInfo.innerHTML = '';
  }

  const mode = document.getElementById('bookingMode')?.value;
  const src = document.getElementById('sourceRoomId');
  if (mode === 'Online-Airbnb' && src && !src.value && rid) src.value = rid;

  const nInfo = document.getElementById('nightsInfo');
  let nights = 0;
  if (ci && co) {
    nights = calcNights(ci, co);
    if (nInfo) {
      if (nights > 0) {
        nInfo.innerHTML = `🌙 <strong>${nights} night(s)</strong>`;
      } else if (ci === co) {
        const cit = document.getElementById('checkInTime')?.value || '09:30';
        const cot = document.getElementById('checkOutTime')?.value || '16:30';
        nInfo.innerHTML = `<span style="color:#6D28D9;font-weight:700;">⚡ Same-Day / Day Use (${cit} → ${cot}) &bull; 1 Day Rate</span>`;
      } else {
        nInfo.innerHTML = `<span style="color:var(--red);">Invalid dates (check-out must be on or after check-in)</span>`;
      }
    }
  } else if (nInfo) {
    nInfo.innerHTML = '';
  }

  if (room && room.rent_per_night && mode !== 'Online-Airbnb') {
    const totInp = document.getElementById('totalAmount');
    const perDayInp = document.getElementById('perDayRate');
    const sugInfo = document.getElementById('sugInfo');
    const effNights = nights > 0 ? nights : 1;
    const rate = Number(room.rent_per_night);
    const standardTotal = rate * effNights;

    // Auto-fill total if not manually entered by user, or if previously auto-filled, or if empty/0
    if (totInp && (!totInp.value || parseFloat(totInp.value) === 0 || totInp.dataset.autofilled === 'true')) {
      totInp.value = standardTotal;
      totInp.dataset.autofilled = 'true';
    }
    if (perDayInp && (!perDayInp.value || parseFloat(perDayInp.value) === 0 || perDayInp.dataset.autofilled === 'true')) {
      perDayInp.value = rate;
      perDayInp.dataset.autofilled = 'true';
    }
    if (sugInfo) {
      sugInfo.innerHTML = `💡 Official Rate: <strong>₹${rate.toLocaleString('en-IN')}/night</strong> (${effNights} night${effNights > 1 ? 's' : ''} = ₹${standardTotal.toLocaleString('en-IN')})`;
    }
  }

  onAmtChg();
}

function onRateChg() {
  // Not used directly — kept for compatibility
}

function onAmtChg() {
  const mode = document.getElementById('bookingMode')?.value;
  const isOnline = mode === 'Online-Airbnb';

  const ci = document.getElementById('checkIn')?.value;
  const co = document.getElementById('checkOut')?.value;
  const nights = calcNights(ci, co);

  let total = 0;

  if (isOnline) {
    // Online: user enters total (net payout) → per day auto calc → advance = total
    total = parseFloat(document.getElementById('totalAmountOnline')?.value) || 0;
    const rateEl = document.getElementById('perDayRateOnline');
    if (rateEl && total > 0 && nights > 0) {
      rateEl.value = Math.round(total / nights);
    }
    const advEl = document.getElementById('advanceAmt');
    if (advEl && total > 0) advEl.value = total;

  } else {
    // Offline: user enters total → per day auto calc
    total = parseFloat(document.getElementById('totalAmount')?.value) || 0;
    const rateEl = document.getElementById('perDayRate');
    if (rateEl && total > 0 && nights > 0) {
      rateEl.value = Math.round(total / nights);
    }
  }

  const adv = parseFloat(document.getElementById('advanceAmt')?.value) || 0;
  const bal = total - adv;
  const el = document.getElementById('balInfo');
  if (el) {
    if (total > 0) el.innerHTML = bal > 0
      ? `<span style="color:var(--red);">💳 Balance: ₹${bal.toLocaleString('en-IN')}</span>`
      : `<span style="color:var(--green);">✅ Fully Paid</span>`;
    else el.innerHTML = '';
  }

  // Update sugInfo for offline
  if (!isOnline && total > 0 && nights > 0) {
    const rate = Math.round(total / nights);
    const sugInfo = document.getElementById('sugInfo');
    if (sugInfo) sugInfo.innerHTML = `💡 ₹${rate.toLocaleString('en-IN')}/night × ${nights} nights = ₹${total.toLocaleString('en-IN')}`;
  }
}

// ============ ROBUST FILE UPLOAD HELPERS ============


// ═══════════════════════════════════════════════════════════
// 🔒 STABLE - DO NOT MODIFY (ID Upload Fixed 2026-07-26)
// Uses window._editIdFiles map + maxGuestWithFile loop
// Works for all 8 guests, mobile crop, DataTransfer fallback
// ═══════════════════════════════════════════════════════════
function onEditIdFileSelect(input, guestNum, side) {
  if (!input.files || !input.files[0]) return;
  const originalFile = input.files[0];

  openCropModal(originalFile, (croppedFile) => {
    if (!window._editIdFiles) window._editIdFiles = {};
    const key = `${side}_${guestNum}`;
    window._editIdFiles[key] = croppedFile;

    try {
      const dt = new DataTransfer();
      dt.items.add(croppedFile);
      input.files = dt.files;
    } catch(e) {}

    showEditPreview(input, guestNum, side);
  });
}

function showEditPreview(input, guestNum, side) {
  if (!input.files || !input.files[0]) return;
  const file = input.files[0];
  const sizeMB = (file.size / 1024 / 1024).toFixed(1);
  const sideLabel = side === 'front' ? 'Front' : 'Back';
  const previewEl = document.getElementById(`ePreview${sideLabel}${guestNum}`);
  const reader = new FileReader();
  reader.onload = function(e) {
    if (previewEl) {
      previewEl.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px;padding:6px 8px;background:#f0fff4;border-radius:8px;border:1.5px solid var(--green);margin:4px 0;">
          <img src="${e.target.result}" style="width:56px;height:40px;object-fit:cover;border-radius:6px;border:1px solid var(--border);" />
          <div style="flex:1;">
            <div style="font-size:11px;color:var(--green);font-weight:700;">✅ New ${sideLabel} Ready</div>
            <div style="font-size:10px;color:var(--muted);">${sizeMB} MB · Save to upload</div>
          </div>
        </div>`;
    }
  };
  reader.readAsDataURL(file);
}

function onIdFileSelect(input, guestNum, side) {
  const previewEl = document.getElementById(`preview${side === 'front' ? 'Front' : 'Back'}${guestNum}`);
  const slot = document.getElementById(`idSlot${guestNum}`);

  if (!input.files || !input.files[0]) {
    if (previewEl) previewEl.innerHTML = '';
    return;
  }

  // Open crop modal
  openCropModal(input.files[0], (croppedFile) => {
    // Replace input's file with cropped version
    const dt = new DataTransfer();
    dt.items.add(croppedFile);
    input.files = dt.files;
    showIdPreview(input, guestNum, side);
  });
}

function showIdPreview(input, guestNum, side) {
  const previewEl = document.getElementById(`preview${side === 'front' ? 'Front' : 'Back'}${guestNum}`);
  const slot = document.getElementById(`idSlot${guestNum}`);
  if (!input.files || !input.files[0]) return;

  const file = input.files[0];
  const sizeMB = (file.size / 1024 / 1024).toFixed(1);
  const sideLabel = side === 'front' ? 'Front' : 'Back';

  const reader = new FileReader();
  reader.onload = function(e) {
    if (previewEl) {
      previewEl.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px;padding:6px 8px;background:#f0fff4;border-radius:8px;border:1.5px solid var(--green);margin:4px 0;">
          <img src="${e.target.result}" style="width:56px;height:40px;object-fit:cover;border-radius:6px;border:1px solid var(--border);" />
          <div style="flex:1;">
            <div style="font-size:11px;color:var(--green);font-weight:700;">✅ ${sideLabel} Ready</div>
            <div style="font-size:10px;color:var(--muted);">${sizeMB} MB · Will compress on upload</div>
          </div>
          <button type="button" class="btn-sm danger" style="min-height:24px;padding:2px 8px;font-size:10px;"
            onclick="clearIdFile(${guestNum},'${side}')">✕</button>
        </div>`;
    }
    if (slot) {
      slot.classList.add('done');
      slot.style.borderColor = 'var(--green)';
    }
    updateIdUploadSummary();
  };
  reader.readAsDataURL(file);
}

function clearIdFile(guestNum, side) {
  const prefix = side === 'front' ? 'idFront' : 'idBack';
  const cam = document.getElementById(`${prefix}Cam${guestNum}`);
  const gal = document.getElementById(`${prefix}Gal${guestNum}`);
  const previewId = `preview${side === 'front' ? 'Front' : 'Back'}${guestNum}`;
  if (cam) cam.value = '';
  if (gal) gal.value = '';
  const preview = document.getElementById(previewId);
  if (preview) preview.innerHTML = '';
  updateIdUploadSummary();
}

function updateIdUploadSummary() {
  const el = document.getElementById('idUploadSummary');
  if (!el) return;
  const cnt = Math.min(parseInt(document.getElementById('guests')?.value) || 1, 8);
  let ready = 0, total = 0;
  for (let i = 1; i <= 8; i++) {
    const fc = document.getElementById(`idFrontCam${i}`);
    const fg = document.getElementById(`idFrontGal${i}`);
    const bc = document.getElementById(`idBackCam${i}`);
    const bg = document.getElementById(`idBackGal${i}`);
    total += 2;
    if (fc?.files?.length || fg?.files?.length) ready++;
    if (bc?.files?.length || bg?.files?.length) ready++;
  }
  const pct = total > 0 ? Math.round(ready / total * 100) : 0;
  const color = pct === 100 ? 'var(--green)' : pct > 0 ? 'var(--yellow)' : 'var(--red)';
  el.innerHTML = `
    <div style="display:flex;align-items:center;gap:8px;padding:8px;background:var(--bg);border-radius:8px;margin:8px 0;">
      <div style="flex:1;">
        <div style="height:6px;background:var(--border);border-radius:3px;overflow:hidden;">
          <div style="height:100%;width:${pct}%;background:${color};border-radius:3px;transition:width 0.3s;"></div>
        </div>
      </div>
      <span style="font-size:11px;font-weight:700;color:${color};">${ready}/${total} photos · ${pct}%</span>
    </div>`;
}

function onVehiclePhotoSelect(input) {
  const previewEl = document.getElementById('vehiclePhotoPreview');
  if (!input.files || !input.files[0]) {
    if (previewEl) previewEl.innerHTML = '';
    return;
  }

  openCropModal(input.files[0], (croppedFile) => {
    const dt = new DataTransfer();
    dt.items.add(croppedFile);
    input.files = dt.files;
    showVehiclePreview(input);
  });
}

function showVehiclePreview(input) {
  const previewEl = document.getElementById('vehiclePhotoPreview');
  if (!input.files || !input.files[0]) return;
  const file = input.files[0];
  const sizeMB = (file.size / 1024 / 1024).toFixed(1);
  const reader = new FileReader();
  reader.onload = function(e) {
    if (previewEl) {
      previewEl.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px;padding:8px;background:#f0fff4;border-radius:8px;border:1.5px solid var(--green);margin:6px 0;">
          <img src="${e.target.result}" style="width:70px;height:50px;object-fit:cover;border-radius:6px;border:1px solid var(--border);" />
          <div style="flex:1;">
            <div style="font-size:12px;color:var(--green);font-weight:700;">✅ Vehicle Photo Ready</div>
            <div style="font-size:10px;color:var(--muted);">${sizeMB} MB</div>
          </div>
          <button type="button" class="btn-sm outline" style="padding:4px 10px;font-size:11px;"
            onclick="reCropVehicle()">✂️ Re-crop</button>
          <button type="button" class="btn-sm danger" style="padding:4px 10px;font-size:11px;"
            onclick="clearVehiclePhoto()">🗑️ Delete</button>
        </div>`;
    }
  };
  reader.readAsDataURL(file);
}

function clearVehiclePhoto() {
  const inp = document.getElementById('vehiclePhoto');
  const preview = document.getElementById('vehiclePhotoPreview');
  if (inp) inp.value = '';
  if (preview) preview.innerHTML = '';
}

function reCropVehicle() {
  const inp = document.getElementById('vehiclePhoto');
  if (!inp?.files?.[0]) return;
  openCropModal(inp.files[0], (croppedFile) => {
    const dt = new DataTransfer();
    dt.items.add(croppedFile);
    inp.files = dt.files;
    showVehiclePreview(inp);
  });
}

function parseIdPathArray(val) {
  if (!val) return [];
  const txt = String(val).trim();
  if (!txt) return [];
  if (txt.startsWith('[')) {
    try {
      const arr = JSON.parse(txt);
      return Array.isArray(arr) ? arr : [];
    } catch (e) {}
  }
  return txt.split(',').filter(Boolean);
}

function stringifyIdPathArray(arr) {
  return JSON.stringify((arr || []).map(x => x || null));
}

// ============ ROBUST UPLOAD WITH RETRY & PROGRESS ============

async function robustUpload(path, blob, maxRetries = 3) {
  let lastError = null;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const { error } = await sb.storage.from('id-proofs').upload(path, blob, {
        contentType: 'image/jpeg',
        upsert: true,
        cacheControl: '3600'
      });
      if (!error) return { success: true, path };
      lastError = error;
      // Wait before retry (exponential backoff)
      if (attempt < maxRetries) await new Promise(r => setTimeout(r, attempt * 800));
    } catch (e) {
      lastError = e;
      if (attempt < maxRetries) await new Promise(r => setTimeout(r, attempt * 800));
    }
  }
  return { success: false, error: lastError?.message || 'Upload failed after 3 attempts' };
}

async function smartCompress(file, targetSizeKB = 300) {
  // Progressive compression - reduces quality until under target size
  let quality = 0.8;
  let maxDim = 1200;

  // Large files get more aggressive compression
  const sizeMB = file.size / 1024 / 1024;
  if (sizeMB > 5) { quality = 0.6; maxDim = 1000; }
  if (sizeMB > 10) { quality = 0.5; maxDim = 800; }

  try {
    return await compressImage(file, maxDim, quality);
  } catch (e) {
    console.warn('Compression failed, using original:', e);
    return file;
  }
}

async function uploadIdPhotos(bkId) {
  let maxSlot = Math.min(Math.max(parseInt(document.getElementById('guests')?.value) || 1, 1), 8);
  for (let i = 1; i <= 8; i++) {
    const fF = document.getElementById(`idFrontCam${i}`)?.files?.[0] || document.getElementById(`idFrontGal${i}`)?.files?.[0];
    const bF = document.getElementById(`idBackCam${i}`)?.files?.[0] || document.getElementById(`idBackGal${i}`)?.files?.[0];
    if (fF || bF) {
      if (i > maxSlot) maxSlot = i;
    }
  }
  const frontPaths = Array(maxSlot).fill(null);
  const backPaths = Array(maxSlot).fill(null);
  const allPaths = [];
  const failedUploads = [];

  // Collect all files to upload
  const uploadQueue = [];
  for (let i = 1; i <= maxSlot; i++) {
    const guestName = (document.getElementById(`gN${i}`)?.value?.trim() || `Guest${i}`)
      .replace(/[^a-zA-Z0-9]/g, '_').substring(0, 20);

    const frontFile = document.getElementById(`idFrontCam${i}`)?.files?.[0]
      || document.getElementById(`idFrontGal${i}`)?.files?.[0];
    if (frontFile) uploadQueue.push({ file: frontFile, side: 'front', guestNum: i, guestName });

    const backFile = document.getElementById(`idBackCam${i}`)?.files?.[0]
      || document.getElementById(`idBackGal${i}`)?.files?.[0];
    if (backFile) uploadQueue.push({ file: backFile, side: 'back', guestNum: i, guestName });
  }

  const totalFiles = uploadQueue.length;
  if (totalFiles === 0) {
    return { frontPaths: null, backPaths: null, allPaths: null, firstPath: null };
  }

  const progressEl = document.getElementById('idUploadSummary') || document.getElementById('addBkErr');

  const renderProgress = (currentIdx, currentFile, status) => {
    if (!progressEl) return;
    const pct = totalFiles > 0 ? Math.round((currentIdx / totalFiles) * 100) : 0;

    let queueList = '';
    uploadQueue.forEach((item, i) => {
      let icon = '⏳';
      let color = '#B0B0B0';
      if (i < currentIdx) { icon = '✅'; color = '#00A699'; }
      if (i === currentIdx) { icon = status || '📤'; color = '#FF385C'; }
      queueList += `
        <div style="display:flex;align-items:center;gap:6px;padding:4px 8px;background:${i === currentIdx ? '#FFF0F3' : 'transparent'};border-radius:4px;font-size:11px;">
          <span style="color:${color};font-weight:700;">${icon}</span>
          <span style="color:${color};">Guest ${item.guestNum} ${item.side === 'front' ? 'Front' : 'Back'}</span>
          <span style="color:var(--muted);font-size:10px;margin-left:auto;">${(item.file.size/1024/1024).toFixed(1)}MB</span>
        </div>`;
    });

    progressEl.innerHTML = `
      <div style="padding:14px;background:#fff;border:2px solid #FF385C;border-radius:12px;margin:8px 0;box-shadow:0 4px 12px rgba(255,56,92,0.15);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <div style="font-size:14px;font-weight:700;color:var(--dark);">
            📤 Uploading ID Photos...
          </div>
          <div style="font-size:13px;font-weight:700;color:#FF385C;">${currentIdx}/${totalFiles}</div>
        </div>
        <div style="height:8px;background:#EBEBEB;border-radius:4px;overflow:hidden;margin-bottom:12px;">
          <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#FF385C,#E00B41);border-radius:4px;transition:width 0.3s;"></div>
        </div>
        <div style="max-height:200px;overflow-y:auto;">
          ${queueList}
        </div>
        <div style="font-size:11px;color:var(--muted);margin-top:8px;text-align:center;">
          ${pct}% complete · Please don't close this window
        </div>
      </div>`;
  };

  for (let i = 0; i < uploadQueue.length; i++) {
    const item = uploadQueue[i];
    renderProgress(i, item, '📤');

    try {
      // Compress
      const compressed = await smartCompress(item.file);

      // Upload with retry
      const timestamp = Date.now();
      const path = `${bkId}/${timestamp}_${item.guestName}_${item.side}.jpg`;
      const result = await robustUpload(path, compressed, 3);

      if (result.success) {
        if (item.side === 'front') {
          frontPaths[item.guestNum - 1] = path;
        } else {
          backPaths[item.guestNum - 1] = path;
        }
        allPaths.push(path);
        renderProgress(i + 1, item, '✅');
      } else {
        failedUploads.push({ ...item, error: result.error });
        renderProgress(i + 1, item, '❌');
        console.warn(`Failed: Guest ${item.guestNum} ${item.side}:`, result.error);
      }
    } catch (e) {
      failedUploads.push({ ...item, error: e.message });
      console.error(`Error uploading Guest ${item.guestNum} ${item.side}:`, e);
    }
  }

  // Final summary
  if (progressEl) {
    const successCount = allPaths.length;
    const isPerfect = failedUploads.length === 0;

    progressEl.innerHTML = `
      <div style="padding:14px;background:${isPerfect ? '#f0fff4' : '#FFF5F5'};border:2px solid ${isPerfect ? '#00A699' : '#FF385C'};border-radius:12px;margin:8px 0;">
        <div style="font-size:15px;font-weight:800;color:${isPerfect ? '#00A699' : '#FF385C'};margin-bottom:6px;">
          ${isPerfect ? '✅ All Photos Uploaded Successfully!' : '⚠️ Upload Completed with Errors'}
        </div>
        <div style="font-size:13px;color:var(--dark);">
          <strong>${successCount}</strong> of <strong>${totalFiles}</strong> photos uploaded
          ${failedUploads.length > 0 ? `<br><span style="color:var(--red);">❌ ${failedUploads.length} failed - please retry</span>` : ''}
        </div>
        <div style="height:8px;background:#EBEBEB;border-radius:4px;overflow:hidden;margin-top:8px;">
          <div style="height:100%;width:100%;background:${isPerfect ? '#00A699' : '#FF385C'};border-radius:4px;"></div>
        </div>
      </div>`;
  }

  return {
    frontPaths: stringifyIdPathArray(frontPaths),
    backPaths: stringifyIdPathArray(backPaths),
    allPaths: allPaths.length ? allPaths.join(',') : null,
    firstPath: allPaths[0] || null,
    failedCount: failedUploads.length
  };
}

async function uploadVehiclePhoto(bkId) {
  const input = document.getElementById('vehiclePhoto');
  if (!input?.files?.[0]) return null;

  try {
    const compressed = await smartCompress(input.files[0]);
    const path = `${bkId}/${Date.now()}_vehicle.jpg`;
    const result = await robustUpload(path, compressed, 3);
    if (result.success) return path;
    console.warn('Vehicle photo failed:', result.error);
  } catch (e) {
    console.warn('Vehicle photo failed:', e);
  }
  return null;
}
// ============ SAVE BOOKING ============
function toggleHideReason() {
  const cb = document.getElementById('showToInvestor');
  const wrap = document.getElementById('hideReasonWrap');
  if (!cb || !wrap) return;
  wrap.style.display = cb.checked ? 'none' : 'block';
}

function toggleEditHideReason() {
  const cb = document.getElementById('editShowToInvestor');
  const wrap = document.getElementById('editHideReasonWrap');
  if (!cb || !wrap) return;
  wrap.style.display = cb.checked ? 'none' : 'block';
}

async function saveBooking() {
  const btn = document.getElementById('saveBtn');
  if (btn.disabled) return;
  btn.disabled = true; btn.textContent = '⏳ Saving...';

  try {
    const gn = document.getElementById('guestName').value.trim();
    const ph = (typeof window.getCombinedPhoneValue === 'function')
      ? window.getCombinedPhoneValue('guestPhoneCC', 'guestPhone')
      : document.getElementById('guestPhone').value.trim();
    const rid = document.getElementById('roomId').value;
    const mode = document.getElementById('bookingMode').value;
    const isOnline = mode === 'Online-Airbnb';
    const sourceRoomId = isOnline ? (document.getElementById('sourceRoomId')?.value || rid) : null;
    const ci = document.getElementById('checkIn').value;
    const co = document.getElementById('checkOut').value;
    const checkInTime = document.getElementById('checkInTime')?.value || '14:00';
    const checkOutTime = document.getElementById('checkOutTime')?.value || '11:00';
    const checkoutConfirmed = document.getElementById('checkoutConfirmed')?.value === 'yes';
    const gs = Math.min(Math.max(parseInt(document.getElementById('guests').value) || 1, 1), 8);
    const nights = calcNights(ci, co);

    // Get total from correct field
    let tot = isOnline
      ? parseFloat(document.getElementById('totalAmountOnline')?.value) || 0
      : parseFloat(document.getElementById('totalAmount')?.value) || 0;

    // Per day rate
    let perDayRate = parseFloat(document.getElementById(isOnline ? 'perDayRateOnline' : 'perDayRate')?.value) || 0;
    if (!checkoutConfirmed && perDayRate > 0 && tot === 0) {
      tot = Math.max(nights, 1) * perDayRate;
    } else if (nights > 0 && tot > 0 && !perDayRate) {
      perDayRate = Math.round(tot / nights);
    }

    // Advance: online = tot, offline = whatever entered
    let adv = isOnline ? tot : (parseFloat(document.getElementById('advanceAmt').value) || 0);

    const advMode = document.getElementById('advMode').value;
    const receivedBy = (window.getAdvReceivedBy && window.getAdvReceivedBy()) || null;
    const handoverStatus = (advMode === 'Cash' && !['Firoz','Shahenshah'].includes(receivedBy)) ? 'in_hand' : 'handed_over';
    
    // ✅ VALIDATION: If advance > 0, must select who received
    if (adv > 0 && !receivedBy) {
      alert('⚠️ Please select who received the advance payment!');
      document.getElementById('advReceivedBy')?.focus();
      btn.disabled = false; btn.textContent = '💾 Save Booking';
      return;
    }
    const advDate = document.getElementById('advDate')?.value || new Date().toISOString().slice(0, 10);
    const idType = document.getElementById('idType').value;
    const idNo = document.getElementById('idNo').value.trim();
    const parentBookingId = document.getElementById('parentBookingId')?.value || null;
    const stayGroupId = document.getElementById('stayGroupId')?.value || null;
    const hasVehicle = document.getElementById('hasVehicle')?.value === 'true';
    const vehicleName = hasVehicle ? (document.getElementById('vehicleName')?.value.trim() || null) : null;
    const vehicleNumber = hasVehicle ? (document.getElementById('vehicleNumber')?.value.trim() || null) : null;
    let notes = document.getElementById('bkNotes').value.trim();
    const altPh = (typeof window.getCombinedPhoneValue === 'function')
      ? window.getCombinedPhoneValue('guestAltPhoneCC', 'guestAltPhone')
      : (document.getElementById('guestAltPhone')?.value?.trim() || '');
    if (altPh) {
      notes = notes ? `${notes} | [ALT_PHONE: ${altPh}]` : `[ALT_PHONE: ${altPh}]`;
    }

    // NEW: Read show_to_investor + hide_reason (admin toggle)
    const showToInvEl = document.getElementById('showToInvestor');
    const showToInvestor = showToInvEl ? showToInvEl.checked : true;  // default true
    const hideReasonEl = document.getElementById('hideReason');
    const hideReason = (!showToInvestor && hideReasonEl) ? hideReasonEl.value.trim() || null : null;

    if (!gn || !rid) {
      document.getElementById('addBkErr').innerHTML = '<div class="error">Guest name & property required</div>';
      btn.disabled = false; btn.textContent = '💾 Save Booking'; return;
    }

    if (tot === 0) {
      const proceed = confirm('⚠️ Total amount ₹0 hai. Save karna hai?');
      if (!proceed) { btn.disabled = false; btn.textContent = '💾 Save Booking'; return; }
    }

    const pinkPartToSave = (!isOnline && rid === 'VIL-103') ? (document.getElementById('pinkSplitPart')?.value || '') : '';
    const draftSplitCheck = { room_id: rid, notes: pinkPartToSave ? `[PINK_UNIT: ${pinkPartToSave}]` : '' };

    // 🚨 EXACT DUPLICATE BOOKING CHECK (same guest, same property, same check-in)
    if (gn && rid && ci) {
      const { data: exactDupesRaw } = await sb.from('guest_register')
        .select('booking_id, guest_name, check_in, check_out, room_id, notes')
        .eq('room_id', rid)
        .ilike('guest_name', gn)
        .eq('check_in', ci)
        .neq('is_cancelled', true);

      const exactDupes = (exactDupesRaw || []).filter(exb => {
        if (rid === 'VIL-103' && typeof window.doPinkSplitsConflict === 'function') {
          return window.doPinkSplitsConflict(draftSplitCheck, exb);
        }
        return true;
      });

      if (exactDupes && exactDupes.length > 0) {
        const ok = confirm(
          `⚠️ DUPLICATE BOOKING WARNING!\n\n` +
          `Guest: "${gn}"\n` +
          `Property: ${rid}\n` +
          `Check-in: ${ci}\n\n` +
          `Is guest ke liye is property me check-in date (${ci}) par already booking (${exactDupes[0].booking_id}) exist karti hai.\n\n` +
          `Kya aap sach me duplicate booking add karna chahte hain?`
        );
        if (!ok) {
          btn.disabled = false;
          btn.textContent = '💾 Save Booking';
          return;
        }
      }
    }

    // Clash check — WARN but allow (Phase 2 upgrade)
    let doubleBookingNote = null;
    if (ci && co) {
      const { data: ex } = await sb.from('guest_register')
        .select('booking_id,guest_name,check_in,check_out,booking_mode,total_amount,notes,is_cancelled,verification_status')
        .eq('room_id', rid);
      const isReviewBk = document.getElementById('isReviewBooking')?.checked;
      const allClashes = isReviewBk ? [] : (ex || []).filter(b => {
        const vst = String(b.verification_status || '').trim().toLowerCase();
        if (vst === 'rejected' || vst === 'pending' || vst === 'phone_verified') return false;
        if (!(!b.is_cancelled && b.check_in && b.check_out && b.check_in < co && b.check_out > ci)) return false;
        if (rid === 'VIL-103' && typeof window.doPinkSplitsConflict === 'function') {
          return window.doPinkSplitsConflict(draftSplitCheck, b);
        }
        return true;
      });

      // Distinguish real revenue bookings from auto-synced dummy 0-amount blocks
      const dummyBlocksToClean = allClashes.filter(c => 
        (c.total_amount === 0 || c.total_amount === null) &&
        (c.booking_id.startsWith('BLK_') || c.booking_mode === 'Offline-Blocked' || (c.guest_name && c.guest_name.includes('Blocked')))
      );
      const clashes = allClashes.filter(c => !dummyBlocksToClean.some(d => d.booking_id === c.booking_id));

      if (clashes.length > 0) {
        const clashList = clashes.map(c => {
          const modeLabel = c.booking_mode === 'Online-Airbnb' ? '🌐 Airbnb' : '🏠 Direct';
          return `• ${c.guest_name} (${c.check_in} → ${c.check_out}) — ${modeLabel} — ₹${(c.total_amount || 0).toLocaleString('en-IN')}`;
        }).join('\n');

        const warningMsg = `⚠️ DOUBLE BOOKING WARNING\n\n` +
          `Ye slot pe pehle se ${clashes.length} real booking hai:\n\n${clashList}\n\n` +
          `Kya fir bhi save karna hai?\n\n` +
          `✅ OK = Save Anyway (audit note add hoga)\n` +
          `❌ Cancel = Booking cancel karo`;

        const proceed = confirm(warningMsg);
        if (!proceed) {
          document.getElementById('addBkErr').innerHTML =
            `<div class="error">❌ Booking cancelled — clash with ${clashes[0].guest_name}</div>`;
          btn.disabled = false;
          btn.textContent = '💾 Save Booking';
          return;
        }

        // User approved — add audit note
        const userName = SESSION.displayName || SESSION.role || 'Unknown';
        const clashNames = clashes.map(c => c.guest_name).join(', ');
        doubleBookingNote = `⚠️ Double booking approved by ${userName} on ${new Date().toISOString().slice(0,10)} — clashes with: ${clashNames}`;
      }

      // Auto-purge any dummy blocks on this slot so they never duplicate with the new real booking
      if (dummyBlocksToClean.length > 0) {
        for (const db of dummyBlocksToClean) {
          await sb.from('guest_register').delete().eq('booking_id', db.booking_id);
          console.log(`🧹 Auto-purged obsolete dummy block ${db.booking_id} in favor of new booking`);
        }
      }
    }

    const bkId = 'B' + Date.now();
    const finalStayGroupId = stayGroupId || bkId;
    // 🔄 REUSE photos from rebook if available
    let photos;
    if (window._rebookedGuestData) {
      photos = {
        front: window._rebookedGuestData.id_proof_front_paths,
        back: window._rebookedGuestData.id_proof_back_paths,
        combined: window._rebookedGuestData.id_proof_photo_paths
      };
      console.log('♻️ Reusing photos from rebook');
    } else {
      photos = await uploadIdPhotos(bkId);
    }
    const vehiclePhotoPath = hasVehicle 
      ? (window._rebookedGuestData?.vehicle_photo_path || await uploadVehiclePhoto(bkId))
      : null;
    

    const noteParts = [];
    if (notes) noteParts.push(notes);
    if (pinkPartToSave) noteParts.push(`[PINK_UNIT: ${pinkPartToSave}]`);
    if (doubleBookingNote) noteParts.push(doubleBookingNote);
    if (isOnline && sourceRoomId && sourceRoomId !== rid) noteParts.push(`Airbnb booked on ${sourceRoomId}, shifted to ${rid}`);
    if (parentBookingId) noteParts.push(`Extension after previous stay (${parentBookingId})`);
    if (!checkoutConfirmed) noteParts.push('Open-ended stay — per day basis');

    // Extract Security Deposit (isolated from stay revenue)
    const hasSec = document.getElementById('hasSecurityDeposit')?.checked;
    const secAmt = hasSec ? (parseFloat(document.getElementById('secAmount')?.value) || 0) : 0;
    const secStatus = hasSec ? (document.getElementById('secStatus')?.value || (secAmt > 0 ? 'collected' : 'none')) : 'none';
    const secMode = hasSec ? (document.getElementById('secMode')?.value || 'UPI') : null;
    const secReceivedBy = hasSec ? (typeof getReceiverValue === 'function' ? getReceiverValue('secReceivedBy', 'secReceivedByCustom') : (document.getElementById('secReceivedBy')?.value || null)) : null;
    const secReceivedDate = hasSec ? (document.getElementById('secReceivedDate')?.value || new Date().toISOString().slice(0, 10)) : null;
    const secNotes = hasSec ? (document.getElementById('secNotes')?.value?.trim() || null) : null;

    const secData = hasSec && (secAmt > 0 || secStatus !== 'none') ? {
      amount: secAmt,
      status: secStatus,
      mode: secMode,
      receivedBy: secReceivedBy,
      receivedDate: secReceivedDate,
      refundDate: null,
      refundAmount: 0,
      refundMode: null,
      refundedBy: null,
      deductedAmount: 0,
      deductionReason: null,
      notes: secNotes
    } : null;

    let finalNotes = noteParts.join(' | ');
    if (secData && typeof encodeSecurityDepositInNotes === 'function') {
      finalNotes = encodeSecurityDepositInNotes(finalNotes, secData);
    }

    const payStatus = isOnline ? 'Paid' : (adv >= tot && tot > 0 ? 'Paid' : (adv > 0 ? 'Partial' : 'Unpaid'));

    const insertObj = {
      ...approvalMeta(),
      booking_id: bkId, guest_name: gn, phone: ph || null,
      is_review_booking: document.getElementById('isReviewBooking')?.checked || false,
      linked_booking_id: document.getElementById('linkedBookingId')?.value || null,
      id_proof_type: idType || null, id_proof_no: idNo || null,
      id_proof_photo_path: photos.firstPath, id_proof_photo_paths: photos.allPaths,
      id_proof_front_paths: photos.frontPaths, id_proof_back_paths: photos.backPaths,
      room_id: rid, source_room_id: sourceRoomId,
      parent_booking_id: parentBookingId, stay_group_id: finalStayGroupId,
      booking_mode: mode, check_in: ci || null, check_out: co || null,
      check_in_time: checkInTime, check_out_time: checkOutTime,
      checkout_confirmed: checkoutConfirmed,
      guests: gs, per_day_rate: perDayRate, total_amount: tot,
      has_vehicle: hasVehicle, vehicle_name: vehicleName, vehicle_number: vehicleNumber,
      vehicle_photo_path: vehiclePhotoPath,
      payment_status: payStatus, notes: finalNotes || null,
      booked_by: (window.getCurrentUserAuditName ? window.getCurrentUserAuditName() : (SESSION.displayName || SESSION.role)),
      show_to_investor: showToInvestor,
      hide_reason: hideReason
    };

    if (secData && secData.status !== 'none') {
      insertObj.security_deposit_amount = secData.amount || 0;
      insertObj.security_deposit_status = secData.status;
      insertObj.security_deposit_mode = secData.mode;
      insertObj.security_deposit_received_by = secData.receivedBy;
      insertObj.security_deposit_received_date = secData.receivedDate;
      insertObj.security_deposit_notes = secData.notes;
    }

    window._localBookingSavingIds = window._localBookingSavingIds || new Set();
    window._localBookingSavingIds.add(bkId);

    let { error } = await sb.from('guest_register').insert(insertObj);
    if (isMissingColumnError(error)) {
      console.warn('Native security deposit columns not yet migrated in Supabase, falling back to notes tag:', error.message);
      delete insertObj.security_deposit_amount;
      delete insertObj.security_deposit_status;
      delete insertObj.security_deposit_mode;
      delete insertObj.security_deposit_received_by;
      delete insertObj.security_deposit_received_date;
      delete insertObj.security_deposit_notes;
      const retry = await sb.from('guest_register').insert(insertObj);
      error = retry.error;
    }


    if (error) {
      document.getElementById('addBkErr').innerHTML = `<div class="error">${error.message}</div>`;
      btn.disabled = false; btn.textContent = '💾 Save Booking'; return;
    }

    // 📋 Audit log for Developer
    if (window.UserActionAudit && typeof window.UserActionAudit.recordAction === 'function') {
      window.UserActionAudit.recordAction('booking_add', {
        bookingId: bkId,
        guestName: gn,
        phone: ph,
        roomId: rid,
        checkIn: ci,
        checkOut: co,
        totalAmount: tot,
        bookingMode: mode,
        advance: adv
      });
    }

    // Immediate Bell, Sound, Native OS Alert & Background Web Push
    if (window.notifications) {
      const amtFmt = Number(tot || 0).toLocaleString('en-IN');
      window.notifications.notify?.({
        type: 'booking', icon: '📅',
        title: `📅 New Booking: ${rid} (₹${amtFmt})`,
        message: `${gn || 'Guest'} — ${rid}`,
        sub: `Check-in: ${ci || '-'} • ₹${amtFmt}`,
        page: 'bookings', sound: 'booking',
        entityId: bkId, entityType: 'booking'
      });
      window.notifications.sendEventPush?.({
        title: `📅 New Booking: ${gn || 'Guest'}`,
        body: `${rid} · Check-in ${ci || '-'} to ${co || '-'} · ₹${amtFmt}`,
        category: 'booking',
        roomId: rid,
        page: 'bookings', entityId: bkId, entityType: 'booking', tag: `bk-add-${bkId}`
      });
    }

    if (adv > 0) {
      // Compute current booking's remaining due (total - already-paid, though for new booking paid=0)
      const currTotal = tot || 0;
      const currRemaining = currTotal; // new booking, no prior payments
      let payForCurrent = adv;
      let overflow = 0;
      if (adv > currRemaining && currRemaining >= 0) {
        payForCurrent = currRemaining;
        overflow = adv - currRemaining;
      }

      // Insert current booking payment (capped at remaining)
      if (payForCurrent > 0) {
        await sb.from('payment_history').insert({
          booking_id: bkId, amount: payForCurrent, payment_mode: advMode || null,
          payment_date: advDate, notes: isOnline ? 'Airbnb Payout' : 'Advance',
          received_by: receivedBy, handover_status: handoverStatus,
          created_by: SESSION.userId,
          paid_at: new Date().toISOString(),
          ...approvalMeta()
        });
      }

      // Distribute overflow to same guest's other unpaid bookings (oldest first)
      let remainingOverflow = overflow;
      const distributedAdv = [];
      if (overflow > 0) {
        const { data: otherBks } = await sb.from('guest_register')
          .select('booking_id, total_amount, check_in, guest_name, phone, rooms(unit_no,nickname)')
          .neq('booking_id', bkId)
          .or(`phone.eq.${ph || 'xxx'},guest_name.eq.${gn}`)
          .order('check_in', { ascending: true });

        for (const ob of (otherBks || [])) {
          if (remainingOverflow <= 0) break;
          const { data: obPays } = await sb.from('payment_history')
            .select('amount, verification_status').eq('booking_id', ob.booking_id)
            .neq('verification_status', 'rejected');
          const obPaid = (obPays || []).reduce((s, p) => s + (p.amount || 0), 0);
          const obDue = Math.max((ob.total_amount || 0) - obPaid, 0);
          if (obDue <= 0) continue;
          const toApply = Math.min(remainingOverflow, obDue);
          const { error: distErr } = await sb.from('payment_history').insert({
            booking_id: ob.booking_id, amount: toApply, payment_mode: advMode || null,
            payment_date: advDate,
            received_by: receivedBy, handover_status: handoverStatus,
            notes: `Auto-adjusted from booking ${bkId}`,
            created_by: SESSION.userId,
            ...approvalMeta()
          });
          if (!distErr) {
            await recalcPaymentStatus(ob.booking_id);
            distributedAdv.push({ bkId: ob.booking_id, amount: toApply, room: propLabel(ob.rooms) || ob.booking_id });
            remainingOverflow -= toApply;
          }
        }
      }

      // Any leftover overflow → save as advance/extra on current booking
      if (remainingOverflow > 0) {
        await sb.from('payment_history').insert({
          booking_id: bkId, amount: remainingOverflow, payment_mode: advMode || null,
          payment_date: advDate, notes: 'Advance / extra payment',
          received_by: receivedBy, handover_status: handoverStatus,
          created_by: SESSION.userId,
          ...approvalMeta()
        });
      }

      await recalcPaymentStatus(bkId);

    // 📋 Audit log for Developer
    if (window.UserActionAudit && typeof window.UserActionAudit.recordAction === 'function') {
      window.UserActionAudit.recordAction('payment_add', {
        bookingId: bkId,
        guestName: currBk2?.guest_name || currBk?.guest_name || 'Guest',
        amount: amt,
        mode: mode,
        receivedBy: receivedBy,
        paymentDate: payDate,
        notes: userNotes
      });
    }

      // Log distribution to console for verification
      if (distributedAdv.length > 0) {
        console.log('💰 Auto-distributed advance payment:', distributedAdv);
      }
    }
    await sb.from('flats_status').upsert({ room_id: rid, status: 'Booked' });

    window._bookingPrefill = null;

    // Success feedback
    fsn.success('Success', '✅ Booking saved successfully!\n\nGuest: ' + gn + '\nProperty: ' + (document.getElementById('roomId').selectedOptions[0]?.text || rid));

    // Automated WhatsApp Operations: Direct Guest Booking Pass & Booking Group Alert
    try {
      const bkPayload = {
        booking_id: bkId,
        guest_name: gn,
        phone: ph,
        room_id: rid,
        room_name: document.getElementById('roomId').selectedOptions[0]?.text || rid,
        booking_mode: mode,
        check_in: ci,
        check_out: co,
        check_in_time: insertObj.check_in_time || '14:00',
        check_out_time: insertObj.check_out_time || '11:00',
        total_amount: tot,
        advance: adv,
        payment_status: payStatus
      };
      const pList = [];
      if (typeof window.triggerGuestBookingPass === 'function') {
        pList.push(window.triggerGuestBookingPass(bkPayload).catch(err => console.warn('Guest booking pass error:', err)));
      }
      if (typeof window.triggerBookingGroupAlert === 'function') {
        pList.push(window.triggerBookingGroupAlert(bkPayload).catch(err => console.warn('Booking group alert error:', err)));
      }
      if (typeof window.triggerInvestorBookingAlert === 'function') {
        pList.push(window.triggerInvestorBookingAlert(bkPayload).catch(err => console.warn('Investor booking alert error:', err)));
      }
      if (pList.length > 0) {
        await Promise.race([Promise.allSettled(pList), new Promise(r => setTimeout(r, 6000))]);
      }
    } catch(e) { console.warn('Trigger error:', e); } finally {
      window._localBookingSavingIds?.delete(bkId);
    }

    // WhatsApp share option
    setTimeout(() => {
      if (confirm('📱 WhatsApp message share karna hai?')) {
        shareBookingWhatsApp(bkId);
      }
    }, 50);

    window._rebookedGuestData = null;
    renderManageBookings();
    if (window.UHHSODManager && window.UHHSODManager.calculateBalance) window.UHHSODManager.calculateBalance();
    if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();

  } catch (err) {
    document.getElementById('addBkErr').innerHTML = `<div class="error">${err.message || err}</div>`;
    btn.disabled = false; btn.textContent = '💾 Save Booking';
  }
}

// ============ EXTENSION ============
async function createOfflineExtension(parentBookingId) {
  const { data: b } = await sb.from('guest_register').select('*').eq('booking_id', parentBookingId).single();
  if (!b) { fsn.error('Error', 'Not found'); return; }
  const today = new Date().toISOString().slice(0, 10);
  if (b.check_out >= today) {
    await sb.from('guest_register').update({
      check_out: today,
      notes: (b.notes ? b.notes + ' | ' : '') + 'Auto-closed: extended on ' + today
    }).eq('booking_id', parentBookingId);
  }
  if (b.room_id) {
    await sb.from('flats_status').update({ 
      status: 'Free', 
      cleaning_status: 'Dirty',
      last_checkout: today
    }).eq('room_id', b.room_id);

      // Auto-sync room statuses after checkout
      try {
        if (typeof window.autoCheckout === 'function') {
          await window.autoCheckout();
          console.log('🔄 Auto-sync done after checkout');
        }
      } catch(e) { console.warn('Auto-sync failed:', e); }
  }
  window._bookingPrefill = {
    guestName: b.guest_name || '', guestPhone: b.phone || '',
    roomId: b.room_id || '', sourceRoomId: b.source_room_id || b.room_id || '',
    bookingMode: 'Offline', checkIn: today, checkOut: '',
    checkInTime: '14:00', checkOutTime: '11:00', checkoutConfirmed: 'no',
    guests: b.guests || 1, totalAmount: '', advanceAmt: 0, advMode: '',
    perDayRate: b.per_day_rate || '',
    hasVehicle: b.has_vehicle || false, vehicleName: b.vehicle_name || '',
    vehicleNumber: b.vehicle_number || '',
    idType: b.id_proof_type || 'Aadhar', idNo: b.id_proof_no || '',
    bkNotes: `Extension after previous stay (${parentBookingId})`,
    parentBookingId: parentBookingId, stayGroupId: b.stay_group_id || b.booking_id
  };
  renderAddBooking();
}

// ═══ QUICK EXTEND (one-click N days extension) ═══
window.quickExtend = async function(bkId) {
  const { data: b } = await sb.from('guest_register').select('*').eq('booking_id', bkId).single();
  if (!b) { fsn.error('Error', 'Not found'); return; }

  const days = prompt('Extend for how many days?\n\nGuest: ' + b.guest_name + '\nCurrent check-out: ' + b.check_out + '\nPer day rate: ₹' + (b.per_day_rate || 0), '3');
  if (!days) return;
  const n = parseInt(days);
  if (isNaN(n) || n < 1) { fsn.error('Error', 'Invalid days'); return; }

  const perDay = b.per_day_rate || 0;
  if (perDay <= 0) {
    fsn.error('Error', 'Per day rate not set on original booking');
    return;
  }

  const extraAmount = perDay * n;
  if (!confirm('Extend ' + b.guest_name + ' for ' + n + ' more days?\n\nExtra: ₹' + extraAmount.toLocaleString('en-IN') + ' (₹' + perDay + ' × ' + n + ' days)\n\nProceed?')) return;

  // Calculate new check-out date
  const oldCheckout = new Date(b.check_out);
  const newCheckout = new Date(oldCheckout);
  newCheckout.setDate(newCheckout.getDate() + n);
  const newCheckoutStr = newCheckout.toISOString().slice(0, 10);
  const newTotal = (b.total_amount || 0) + extraAmount;

  // Check room availability for extension period
  const today = new Date().toISOString().slice(0, 10);
  const { data: rawConflicts } = await sb.from('guest_register')
    .select('booking_id, guest_name, check_in, verification_status')
    .eq('room_id', b.room_id)
    .neq('booking_id', bkId)
    .neq('is_cancelled', true)
    .gte('check_in', b.check_out)
    .lt('check_in', newCheckoutStr);

  const conflicts = (rawConflicts || []).filter(c => {
    const vst = String(c.verification_status || '').trim().toLowerCase();
    return vst !== 'rejected' && vst !== 'pending' && vst !== 'phone_verified';
  });
  if (conflicts && conflicts.length > 0) {
    fsn.error('Conflict', 'Room booked by ' + conflicts[0].guest_name + ' on ' + conflicts[0].check_in);
    return;
  }

  // Update booking
  const { error } = await sb.from('guest_register').update({
    check_out: newCheckoutStr,
    total_amount: newTotal,
    notes: (b.notes ? b.notes + ' | ' : '') + 'Quick-extended ' + n + ' days on ' + today + ' (+₹' + extraAmount + ')'
  }).eq('booking_id', bkId);

  if (error) { fsn.error('Error', error.message); return; }

  fsn.success('Extended', '✅ ' + b.guest_name + ' extended ' + n + ' days\nNew checkout: ' + newCheckoutStr + '\nNew total: ₹' + newTotal.toLocaleString('en-IN'));
  renderManageBookings();
};

// ============ QUICK CHECKOUT ============
async function quickCheckout(bkId, roomId) {
  const today = new Date().toISOString().slice(0, 10);
  const nowTime = new Date().toTimeString().slice(0, 5);
  const { data: bk } = await sb.from('guest_register')
    .select('*, rooms(nickname, unit_no)').eq('booking_id', bkId).single();
  if (!bk) { fsn.error('Error', 'Not found'); return; }
  const nights = Math.max(calcNights(bk.check_in, today), 1);
  const calcTotal = bk.per_day_rate ? bk.per_day_rate * nights : bk.total_amount;
  
  // Show rating modal instead of simple confirm
  showCheckoutRatingModal(bkId, roomId, bk, nights, calcTotal, today, nowTime);
}
window.quickCheckout = quickCheckout;

// Rating modal for checkout
window.showCheckoutRatingModal = function(bkId, roomId, bk, nights, calcTotal, today, nowTime) {
  const sec = typeof getSecurityDeposit === 'function' ? getSecurityDeposit(bk) : null;
  const hasHeldSec = sec && sec.status === 'collected' && sec.amount > 0;
  const secAlertHtml = hasHeldSec ? `
    <div style="background:#FFFBEB;border:1.5px solid #F59E0B;border-radius:8px;padding:10px 12px;margin-bottom:12px;font-size:12.5px;">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <strong style="color:#B45309;">🛡️ Security Deposit Held: ₹${sec.amount.toLocaleString('en-IN')}</strong>
        <button type="button" class="btn-sm" style="background:#3A071E;color:#fff;font-size:11px;padding:3px 8px;" onclick="showSecurityDepositModal('${bkId}')">Settle / Refund</button>
      </div>
      <div style="color:#78350F;margin-top:4px;font-size:11.5px;">
        Guest is checking out. Check flat for any damages. If damage occurred, enter deduction and refund the balance.
      </div>
    </div>
  ` : '';

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };
  modal.innerHTML = `
    <div class="modal-box" style="max-width:500px;">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <h2>✅ Checkout: ${bk.guest_name}</h2>
      
      ${secAlertHtml}

      <div style="margin-bottom:14px;padding:12px;background:#F0F7FF;border-radius:8px;">
        <div style="font-size:12px;color:#3A071E;">Nights: <strong>${nights}</strong> · Total: <strong>₹${calcTotal.toLocaleString('en-IN')}</strong></div>
      </div>
      
      <div style="margin-bottom:12px;">
        <label style="font-weight:600;font-size:14px;margin-bottom:8px;display:block;">⭐ How was this guest?</label>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
          <label style="cursor:pointer;padding:14px 8px;background:#DCFCE7;border:2px solid #DCFCE7;border-radius:8px;text-align:center;transition:all 0.2s;" onclick="selectRating(this,'good')">
            <input type="radio" name="rating" value="good" style="display:none;" />
            <div style="font-size:28px;">😊</div>
            <div style="font-size:11px;font-weight:700;color:#166534;margin-top:4px;">GOOD</div>
            <div style="font-size:9px;color:#166534;">Mark VIP</div>
          </label>
          <label style="cursor:pointer;padding:14px 8px;background:#F3F4F6;border:2px solid #F3F4F6;border-radius:8px;text-align:center;transition:all 0.2s;" onclick="selectRating(this,'normal')">
            <input type="radio" name="rating" value="normal" checked style="display:none;" />
            <div style="font-size:28px;">😐</div>
            <div style="font-size:11px;font-weight:700;color:#6B7280;margin-top:4px;">NORMAL</div>
            <div style="font-size:9px;color:#6B7280;">Default</div>
          </label>
          <label style="cursor:pointer;padding:14px 8px;background:#FEE2E2;border:2px solid #FEE2E2;border-radius:8px;text-align:center;transition:all 0.2s;" onclick="selectRating(this,'bad')">
            <input type="radio" name="rating" value="bad" style="display:none;" />
            <div style="font-size:28px;">⚠️</div>
            <div style="font-size:11px;font-weight:700;color:#991B1B;margin-top:4px;">BAD</div>
            <div style="font-size:9px;color:#991B1B;">Warning</div>
          </label>
        </div>
      </div>
      
      <div class="form-group">
        <label>Notes (optional)</label>
        <textarea id="ratingNotes" rows="3" placeholder="e.g. Great manners, kept flat clean / Was noisy, damaged towel"></textarea>
      </div>
      
      <div style="display:flex;gap:8px;margin-top:14px;">
        <button onclick="this.closest('.modal-overlay').remove()" style="flex:1;padding:12px;background:#E5E7EB;color:#374151;border:none;border-radius:8px;font-weight:700;cursor:pointer;">Cancel</button>
        <button onclick="saveCheckoutWithRating('${bkId}','${roomId||''}','${today}','${nowTime}',${nights},${calcTotal})" style="flex:2;padding:12px;background:#059669;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;">✅ Save & Checkout</button>
      </div>
    </div>
  `;
  
  // Set default (normal selected)
  document.body.appendChild(modal);
  setTimeout(() => {
    const normalLabel = modal.querySelectorAll('label')[1];
    if (normalLabel) selectRating(normalLabel, 'normal');
  }, 50);
};

window.selectRating = function(el, rating) {
  // Reset all
  el.closest('.modal-box').querySelectorAll('label[onclick*="selectRating"]').forEach(l => {
    const bg = l.style.background;
    l.style.border = '2px solid ' + bg;
  });
  // Highlight selected
  const border = rating === 'good' ? '#059669' : rating === 'bad' ? '#DC2626' : '#6B7280';
  el.style.border = '2px solid ' + border;
  el.querySelector('input').checked = true;
};

window.saveCheckoutWithRating = async function(bkId, roomId, today, nowTime, nights, calcTotal) {
  const rating = document.querySelector('input[name="rating"]:checked')?.value || 'normal';
  const notes = document.getElementById('ratingNotes')?.value?.trim() || null;
  
  const { data: bk } = await sb.from('guest_register').select('guest_name,notes').eq('booking_id', bkId).single();
  
  // Update booking with checkout + rating
  await sb.from('guest_register').update({
    check_out: today, 
    check_out_time: nowTime, 
    total_amount: calcTotal,
    checkout_confirmed: true,
    client_rating: rating,
    rating_notes: notes,
    rated_at: new Date().toISOString(),
    rated_by: SESSION.userId,
    notes: (bk?.notes ? bk.notes + ' | ' : '') + `Quick checkout ${today} ${nowTime}. ${nights} nights. Rating: ${rating}`
  }).eq('booking_id', bkId);
  if (roomId) await sb.from('flats_status').update({ 
    status: 'Free', 
    cleaning_status: 'Dirty',
    last_checkout: today
  }).eq('room_id', roomId);

      // Auto-sync room statuses after checkout
      try {
        if (typeof window.autoCheckout === 'function') {
          await window.autoCheckout();
          console.log('🔄 Auto-sync done after checkout');
        }
      } catch(e) { console.warn('Auto-sync failed:', e); }
  fsn.success(`Success`, `✅ ${bk.guest_name} checked out! Total: ₹${calcTotal.toLocaleString('en-IN')}`);
  try {
    window.notifications?.sendEventPush?.({
      title: `📤 Guest Checked-out: ${bk?.guest_name || 'Guest'} (${roomId || 'Stay'})`,
      body: `Total: ₹${Number(calcTotal || 0).toLocaleString('en-IN')} • Ready for turnover`,
      category: 'checkout',
      roomId: roomId || null,
      page: 'bookings',
      entityId: bkId,
      entityType: 'booking',
      tag: `checkout-${bkId}`
    });
  } catch (e) {}
  renderManageBookings();
}

// ============ EDIT BOOKING ============
async function editBooking(bkId) {
  if (window.SESSION?.role === 'caretaker') {
    if (window.fsn) fsn.error('View Only', 'Caretakers booking edit nahi kar sakte — sirf Calendar view allowed hai.');
    else alert('Read-Only Access: Caretakers booking edit nahi kar sakte.');
    return;
  }
  document.getElementById('guest360ModalOverlay')?.remove();
  if (document.getElementById('rateAuditModalOverlay')) {
    if (!window._rateAuditReturnContext && typeof window.captureRateAuditReturnContext === 'function') {
      window.captureRateAuditReturnContext(bkId);
    }
    document.getElementById('rateAuditModalOverlay')?.remove();
  }
  if (typeof window.closeBookingDrawer === 'function') {
    window.closeBookingDrawer();
  }
  window._origBooking = null; // reset
  const { data: b } = await sb.from('guest_register').select('*').eq('booking_id', bkId).single();
  if (!b) { fsn.error('Error', 'Not found'); return; }
  window._origBooking = b; // ✅ Store original for auto-dirty check
  const today_iso = new Date().toISOString().slice(0,10);
  const { data: recentBookings } = await sb.from('guest_register').select('booking_id, guest_name, room_id, check_in, check_out, rooms(nickname)').gte('check_out', today_iso).eq('is_review_booking', false).order('check_in', {ascending: true}).limit(100);
  const { data: rooms } = await sb.from('rooms').select('room_id,unit_no,nickname,property_name').order('room_id');
  const { data: pays } = await sb.from('payment_history').select('*').eq('booking_id', bkId).order('paid_at', { ascending: false });
  const tp = (pays || []).reduce((s, p) => s + (p.amount || 0), 0);
  const bal = Math.round(((b.total_amount || 0) - tp) * 100) / 100;
  const sec = typeof getSecurityDeposit === 'function' ? getSecurityDeposit(b) : null;

  const frontPaths = parseIdPathArray(b.id_proof_front_paths);
  const backPaths = parseIdPathArray(b.id_proof_back_paths);
  const guestCountForUI = Math.max(parseInt(b.guests || 1) || 1, 1);
  let maxSlotWithPhoto = 1;
  for (let i = 1; i <= 8; i++) {
    if (frontPaths[i - 1] || backPaths[i - 1]) maxSlotWithPhoto = Math.max(maxSlotWithPhoto, i);
  }
  const initialVisibleEditSlots = Math.max(guestCountForUI, maxSlotWithPhoto);

  let idSlots = '';
  for (let i = 1; i <= 8; i++) {
    const fp = frontPaths[i - 1] || null;
    const bp = backPaths[i - 1] || null;
    const isVisible = i <= initialVisibleEditSlots;
    idSlots += `
      <div id="editIdSlot${i}" style="display:${isVisible ? 'block' : 'none'};padding:12px;margin-bottom:10px;background:var(--bg);border:1px solid var(--border);border-radius:10px;transition:all 0.2s ease;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <div style="font-weight:700;font-size:13px;color:var(--dark);">
            👤 Guest ${i} ${i === 1 ? '<span style="font-size:11px;color:var(--primary);font-weight:600;">(Primary)</span>' : ''}
          </div>
          ${i > 1 && !fp && !bp ? `<button type="button" class="btn-sm danger" style="padding:2px 8px;font-size:10px;min-height:22px;" onclick="hideEditGuestIdSlot(${i})" title="Hide this slot">✕ Hide</button>` : ''}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div>
            <div style="font-size:11px;color:var(--muted);font-weight:600;margin-bottom:4px;">📄 Front</div>
            ${fp ? `<div style="padding:6px;background:#f0fff4;border:1.5px solid var(--green);border-radius:8px;margin-bottom:6px;">
              <div style="font-size:11px;color:var(--green);font-weight:700;">✅ Uploaded</div>
              <div class="btn-row" style="margin-top:4px;">
                <button class="btn-sm green-btn" onclick="dlIdPhoto('${fp}')">📥 View</button>
                ${window.canDelete && window.canDelete() ? `<button class="btn-sm danger" onclick="deleteIdPhoto('${bkId}','${fp}','front',${i - 1})">🗑️</button>` : ''}
              </div>
            </div>` : '<div style="font-size:11px;color:var(--red);margin-bottom:4px;">⚠️ No photo</div>'}
            <div class="id-card-btns">
              <button type="button" class="outline" onclick="document.getElementById('eFrontCam${i}').click()">📷 Camera</button>
              <button type="button" class="outline" onclick="document.getElementById('eFrontGal${i}').click()">🖼️ Gallery</button>
            </div>
            <input type="file" id="eFrontCam${i}" accept="image/*" capture="environment" style="display:none;" onchange="onEditIdFileSelect(this,${i},'front')" />
            <input type="file" id="eFrontGal${i}" accept="image/*" style="display:none;" onchange="onEditIdFileSelect(this,${i},'front')" />
            <div id="ePreviewFront${i}" style="margin-top:4px;"></div>
          </div>
          <div>
            <div style="font-size:11px;color:var(--muted);font-weight:600;margin-bottom:4px;">📄 Back</div>
            ${bp ? `<div style="padding:6px;background:#f0fff4;border:1.5px solid var(--green);border-radius:8px;margin-bottom:6px;">
              <div style="font-size:11px;color:var(--green);font-weight:700;">✅ Uploaded</div>
              <div class="btn-row" style="margin-top:4px;">
                <button class="btn-sm green-btn" onclick="dlIdPhoto('${bp}')">📥 View</button>
                ${window.canDelete && window.canDelete() ? `<button class="btn-sm danger" onclick="deleteIdPhoto('${bkId}','${bp}','back',${i - 1})">🗑️</button>` : ''}
              </div>
            </div>` : '<div style="font-size:11px;color:var(--red);margin-bottom:4px;">⚠️ No photo</div>'}
            <div class="id-card-btns">
              <button type="button" class="outline" onclick="document.getElementById('eBackCam${i}').click()">📷 Camera</button>
              <button type="button" class="outline" onclick="document.getElementById('eBackGal${i}').click()">🖼️ Gallery</button>
            </div>
            <input type="file" id="eBackCam${i}" accept="image/*" capture="environment" style="display:none;" onchange="onEditIdFileSelect(this,${i},'back')" />
            <input type="file" id="eBackGal${i}" accept="image/*" style="display:none;" onchange="onEditIdFileSelect(this,${i},'back')" />
            <div id="ePreviewBack${i}" style="margin-top:4px;"></div>
          </div>
        </div>
      </div>`;
  }

  renderShell(`
    <div class="card">
      <h1>✏️ Edit Booking</h1>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        ${window._rateAuditReturnContext ? `<button type="button" class="btn-sm" style="background:#9F1239;color:#fff;border:none;font-weight:800;cursor:pointer;" onclick="if(window.returnToRateAuditFromEdit) window.returnToRateAuditFromEdit(); else if(window.renderSmartManageBookings) window.renderSmartManageBookings(); else renderManageBookings();">← Back to Rate Audit</button>` : ''}
        <button class="secondary btn-sm" onclick="window._rateAuditReturnContext=null; if(window.renderSmartManageBookings) window.renderSmartManageBookings(); else renderManageBookings();">${window._rateAuditReturnContext ? '← All Bookings' : '← Back'}</button>
      </div>
      <div style="margin-top:10px;padding:8px 12px;background:#F8FAFC;border:1px solid var(--border);border-radius:8px;font-size:12px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
        <div>👤 Booked By: <strong>${escapeHtml(b.booked_by || window._userNameCache?.[b.created_by] || 'Admin')}</strong></div>
        <div>🕒 Booking Timestamp: <strong>${window.formatDateTimeStamp ? window.formatDateTimeStamp(window.getBookingTimestamp ? window.getBookingTimestamp(b) : (b.created_at || '')) : 'N/A'}</strong></div>
      </div>
    </div>
    <div class="card">
      <div class="form-grid">
        <div class="form-group" style="position:relative;">
          <label>Guest Name</label>
          <input id="guestName" value="${b.guest_name || ''}" onfocus="this.select()" oninput="window.handleGuestNameInput(this.value)" autocomplete="off" />
          <div id="guestNameSuggestions" class="guest-name-suggestions" style="display:none;"></div>
        </div>
        <div class="form-group">
          <label>Primary Phone (Country Code default +91)</label>
          ${(() => {
            const rawPh = b.phone || '';
            const isMasked = /x/i.test(rawPh);
            const pSp = (!isMasked && window.splitPhoneCountryAndLocal) ? window.splitPhoneCountryAndLocal(rawPh) : { countryCode: '91', local: rawPh };
            const ccHtml = window.buildCountryCodeSelectHtml
              ? window.buildCountryCodeSelectHtml('guestPhoneCC', pSp.countryCode, "window.handleGuestPhoneInput(document.getElementById('guestPhone')?.value || '', 'guestPhoneCC')")
              : '';
            const dispVal = isMasked ? rawPh : (pSp.local || rawPh);
            return `<div style="display:flex;gap:6px;align-items:stretch;">
              ${ccHtml}
              <input id="guestPhone" type="tel" inputmode="numeric" placeholder="Mobile number" value="${escapeHtml(dispVal)}" style="flex:1;min-width:0;"
                onfocus="this.select()"
                oninput="window.handleGuestPhoneInput(this.value, 'guestPhoneCC', this)"
                onblur="window.handleGuestPhoneInput(this.value, 'guestPhoneCC', this)"
                onpaste="window.handleGuestPhonePaste(event, this, 'guestPhoneCC')" />
            </div>`;
          })()}
        </div>
      </div>

      <div class="form-grid" style="margin-top:-6px;">
        <div class="form-group">
          <label>📱 Alternate / Second Mobile No (Optional)</label>
          ${(() => {
            const altRaw = (() => { const m = (b.notes || '').match(/\[ALT_PHONE:\s*([^\]]+)\]/i); return m ? m[1].trim() : ''; })();
            const aSp = window.splitPhoneCountryAndLocal ? window.splitPhoneCountryAndLocal(altRaw) : { countryCode: '91', local: altRaw };
            const ccHtml = window.buildCountryCodeSelectHtml
              ? window.buildCountryCodeSelectHtml('guestAltPhoneCC', aSp.countryCode, "window.handleGuestAltPhoneInput(document.getElementById('guestAltPhone')?.value || '', 'guestAltPhoneCC')")
              : '';
            return `<div style="display:flex;gap:6px;align-items:stretch;">
              ${ccHtml}
              <input id="guestAltPhone" type="tel" inputmode="numeric" placeholder="Second mobile (optional)" value="${escapeHtml(aSp.local || altRaw)}" style="flex:1;min-width:0;"
                onfocus="this.select()"
                oninput="window.handleGuestAltPhoneInput && window.handleGuestAltPhoneInput(this.value, 'guestAltPhoneCC', this)"
                onblur="window.handleGuestAltPhoneInput && window.handleGuestAltPhoneInput(this.value, 'guestAltPhoneCC', this)"
                onpaste="window.handleGuestPhonePaste && window.handleGuestPhonePaste(event, this, 'guestAltPhoneCC')" />
            </div>`;
          })()}
          <div style="font-size:11px;color:var(--muted);margin-top:2px;">Saved in notes as [ALT_PHONE: ...] for multi-phone lookup.</div>
        </div>
        <div class="form-group" style="display:flex;align-items:flex-end;">
          <div id="guestRatingWarning" style="width:100%;margin-bottom:2px;"></div>
        </div>
      </div>
      <div class="form-group" style="padding:12px;background:#FFFBEB;border-radius:8px;border:1.5px solid #FCD34D;">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:700;color:#92400E;">
          <input type="checkbox" id="isReviewBooking" ${b.is_review_booking ? 'checked' : ''} style="width:18px;height:18px;" />
          <span>⭐ Review Booking (Verified Rating Stay)</span>
        </label>
        <div style="font-size:11.5px;color:#B45309;margin-top:4px;margin-left:26px;">
          Property upar already select ho chuki hai (neeche dobara select karne ki zaroorat nahi). Checked karne par booking par ⭐ Review Booking ka tag lag jayega aur normal revenue me count hoga.
        </div>
      </div>

      <div class="form-grid">
        <div class="form-group"><label>ID Type</label>
          <select id="idType">
            <option value="Aadhar" ${b.id_proof_type === 'Aadhar' ? 'selected' : ''}>Aadhar</option>
            <option value="PAN" ${b.id_proof_type === 'PAN' ? 'selected' : ''}>PAN</option>
            <option value="DL" ${b.id_proof_type === 'DL' ? 'selected' : ''}>DL</option>
            <option value="Passport" ${b.id_proof_type === 'Passport' ? 'selected' : ''}>Passport</option>
          </select>
        </div>
        <div class="form-group"><label>ID Number</label><input id="idNo" value="${b.id_proof_no || ''}" /></div>
      </div>

      <div style="background:var(--bg);border:1px solid var(--border);border-radius:10px;padding:14px;margin:8px 0;">
        <div class="section-title">🪪 ID Photos (Front & Back)</div>
        <div class="id-grid">${idSlots}</div>
        <div id="addEditGuestIdBtnWrap" style="margin-top:10px;">
          <button type="button" id="btnEditAddGuestId" class="outline btn-sm" onclick="addNextEditGuestIdSlot()"
            style="width:100%;padding:10px 14px;border:1.5px dashed var(--primary);color:var(--primary);background:#fff5f6;border-radius:10px;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;">
            <span style="font-size:16px;">➕</span> <span>Add Another Guest ID (Guest ${Math.min(initialVisibleEditSlots + 1, 8)})</span>
          </button>
        </div>
      </div>

      <div class="form-grid">
        <div class="form-group"><label>Property</label>
          <select id="roomId" onchange="window.syncPinkSplitSelectorVisibility && window.syncPinkSplitSelectorVisibility()">
            ${(rooms || []).map(r => `<option value="${r.room_id}" ${r.room_id === b.room_id ? 'selected' : ''}>${propLabel(r)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label>Mode</label>
          <select id="bookingMode" onchange="toggleEditSourceBox()">
            <option value="Offline" ${b.booking_mode !== 'Online-Airbnb' ? 'selected' : ''}>Offline</option>
            <option value="Online-Airbnb" ${b.booking_mode === 'Online-Airbnb' ? 'selected' : ''}>Online</option>
          </select>
        </div>
      </div>

      ${(() => {
        const curPinkPart = (typeof window.getPinkSplitPart === 'function') ? (window.getPinkSplitPart(b) || '') : '';
        const showPink = (String(b.room_id || '').toUpperCase() === 'VIL-103' && b.booking_mode !== 'Online-Airbnb');
        return `
        <div id="pinkSplitPartWrap" style="display:${showPink ? 'block' : 'none'};background:#FDF2F8;border:1.5px solid #FBCFE8;border-radius:10px;padding:10px 12px;margin:8px 0;">
          <label style="display:block;font-weight:800;font-size:12.5px;color:#9D174D;margin-bottom:5px;">
            🌸 The Pink House — Offline Floor Split (2nd &amp; 3rd Floor)
          </label>
          <select id="pinkSplitPart" style="width:100%;font-weight:700;font-size:13px;border:1.5px solid #F472B6;border-radius:8px;padding:7px 10px;background:#fff;">
            <option value="">🏠 Full Pink House (5BR Duplex — 2nd &amp; 3rd Floor)</option>
            <option value="Pink 3 BHK (2nd Floor)" ${curPinkPart === 'Pink 3 BHK (2nd Floor)' ? 'selected' : ''}>🌸 Pink 3 BHK (2nd Floor Only — Offline Split)</option>
            <option value="Whitehouse 2 BHK (3rd Floor)" ${curPinkPart === 'Whitehouse 2 BHK (3rd Floor)' ? 'selected' : ''}>🤍 Whitehouse 2 BHK (3rd Floor Only — Offline Split)</option>
          </select>
        </div>`;
      })()}

      <div id="editSourceBox" style="display:${b.booking_mode === 'Online-Airbnb' ? 'block' : 'none'};background:#f0f7ff;padding:12px;border-radius:8px;margin:6px 0;">
        <div class="form-group"><label>Source Listing</label>
          <select id="sourceRoomId"><option value="">Same</option>
            ${(rooms || []).map(r => `<option value="${r.room_id}" ${(b.source_room_id || b.room_id) === r.room_id ? 'selected' : ''}>${propLabel(r)}</option>`).join('')}
          </select>
        </div>
      </div>
      ${b.parent_booking_id ? `<div class="sub">Extension of: <code>${b.parent_booking_id}</code></div>` : ''}

      <div class="form-grid">
        <div class="form-group"><label>Check-in Date</label><input id="checkIn" type="date" value="${b.check_in || ''}" onchange="window.onEditBookingDateOrRateChange && window.onEditBookingDateOrRateChange('date')" oninput="window.onEditBookingDateOrRateChange && window.onEditBookingDateOrRateChange('date')" /></div>
        <div class="form-group">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">
            <label style="margin:0;">Check-in Time</label>
            <div style="display:flex;gap:4px;">
              <button type="button" class="btn-sm" style="padding:1px 6px;font-size:10px;font-weight:700;background:#FFFBEB;color:#3A071E;border:1px solid #FDE68A;border-radius:4px;" onclick="document.getElementById('checkInTime').value='09:30'; window.onEditBookingDateOrRateChange && window.onEditBookingDateOrRateChange('time');">🌅 09:30 AM</button>
              <button type="button" class="btn-sm" style="padding:1px 6px;font-size:10px;background:#F1F5F9;color:#334155;border:1px solid #CBD5E1;border-radius:4px;" onclick="document.getElementById('checkInTime').value='13:00'; window.onEditBookingDateOrRateChange && window.onEditBookingDateOrRateChange('time');">🕛 01:00 PM</button>
            </div>
          </div>
          <input id="checkInTime" type="time" value="${b.check_in_time || '14:00'}" onchange="window.onEditBookingDateOrRateChange && window.onEditBookingDateOrRateChange('time')" />
        </div>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Check-out Date</label><input id="checkOut" type="date" value="${b.check_out || ''}" onchange="window.onEditBookingDateOrRateChange && window.onEditBookingDateOrRateChange('date')" oninput="window.onEditBookingDateOrRateChange && window.onEditBookingDateOrRateChange('date')" /></div>
        <div class="form-group">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">
            <label style="margin:0;">Check-out Time</label>
            <div style="display:flex;gap:4px;">
              <button type="button" class="btn-sm" style="padding:1px 6px;font-size:10px;background:#F1F5F9;color:#334155;border:1px solid #CBD5E1;border-radius:4px;" onclick="document.getElementById('checkOutTime').value='11:00'; window.onEditBookingDateOrRateChange && window.onEditBookingDateOrRateChange('time');">🕚 11:00 AM</button>
              <button type="button" class="btn-sm" style="padding:1px 6px;font-size:10px;font-weight:700;background:#FEF3C7;color:#92400E;border:1px solid #FDE68A;border-radius:4px;" onclick="document.getElementById('checkOutTime').value='16:30'; window.onEditBookingDateOrRateChange && window.onEditBookingDateOrRateChange('time');">🌇 04:30 PM</button>
              <button type="button" class="btn-sm" style="padding:1px 6px;font-size:10px;font-weight:700;background:#FEF3C7;color:#92400E;border:1px solid #FDE68A;border-radius:4px;" onclick="document.getElementById('checkOutTime').value='18:00'; window.onEditBookingDateOrRateChange && window.onEditBookingDateOrRateChange('time');">🕕 06:00 PM</button>
            </div>
          </div>
          <input id="checkOutTime" type="time" value="${b.check_out_time || '11:00'}" onchange="window.onEditBookingDateOrRateChange && window.onEditBookingDateOrRateChange('time')" />
        </div>
      </div>
      <div style="margin:-2px 0 10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:space-between;">
        <button type="button" class="btn-sm" style="padding:3px 10px;font-size:11px;font-weight:700;background:#F5F3FF;color:#6D28D9;border:1px dashed #A78BFA;border-radius:6px;cursor:pointer;" onclick="const ci=document.getElementById('checkIn').value;if(ci){document.getElementById('checkOut').value=ci;document.getElementById('checkInTime').value='09:30';document.getElementById('checkOutTime').value='16:30'; window.onEditBookingDateOrRateChange && window.onEditBookingDateOrRateChange('date');}">
          ⚡ Set as Same-Day Stay (09:30 AM → 04:30 PM)
        </button>
        <div id="editStaySummaryBadge" style="font-size:11.5px;font-weight:800;padding:4px 10px;border-radius:6px;background:#EEF2FF;color:#3730A3;"></div>
      </div>
      ${(() => {
        const origN = calcNights(b.check_in, b.check_out);
        const origRate = Number(b.per_day_rate || 0);
        const origTot = Number(b.total_amount || 0);
        const autoSyncChecked = origRate > 0 && origN >= 1 && Math.abs(origTot - origRate * origN) <= 15;
        return `
          <div style="margin:-2px 0 10px;">
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;color:#475569;cursor:pointer;">
              <input type="checkbox" id="editAutoSyncTotal" ${autoSyncChecked ? 'checked' : ''} style="width:15px;height:15px;" onchange="window.onEditBookingDateOrRateChange && window.onEditBookingDateOrRateChange('date')" />
              <span>Auto-calculate Total ₹ (Per Day × Nights) when Check-in / Check-out dates change</span>
            </label>
          </div>
        `;
      })()}
      <div class="form-grid">
        <div class="form-group"><label>Checkout Type</label>
          <select id="checkoutConfirmed" onchange="onCheckoutTypeChgEdit()">
            <option value="yes" ${(b.checkout_confirmed !== false || b.check_out) ? 'selected' : ''}>Fixed Date</option>
            <option value="no" ${(b.checkout_confirmed === false && !b.check_out) ? 'selected' : ''}>Open — Per Day</option>
          </select>
        </div>
        <div class="form-group"><label>Booking Status</label>
          <select id="editIsCancelled">
            <option value="false" ${b.is_cancelled !== true ? 'selected' : ''}>✅ Confirmed / Active</option>
            <option value="true" ${b.is_cancelled === true ? 'selected' : ''}>🚫 Cancelled</option>
          </select>
        </div>
      </div>
      <div id="editOpenStayNotice" style="display:${(b.checkout_confirmed === false && !b.check_out) ? 'flex' : 'none'};background:#FFF8E1;border:1px solid #FFC107;padding:10px 12px;border-radius:8px;font-size:12px;color:#856404;margin:4px 0 10px;align-items:center;gap:8px;">
        <span style="font-size:16px;">🔄</span>
        <div><strong>Open Stay (Per Day basis):</strong> Total calculates dynamically day-by-day based on the daily rate.</div>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Guests</label><input id="guests" type="number" inputmode="numeric" onfocus="this.select()" onwheel="this.blur()" value="${guestCountForUI}" min="1" max="50" onchange="showEditIdSlots()" oninput="showEditIdSlots()" /></div>
        <div class="form-group"><label>Per Day Rate ₹</label><input id="perDayRate" type="number" inputmode="numeric" onfocus="this.select()" onwheel="this.blur()" value="${b.per_day_rate || ''}" oninput="window.onEditBookingDateOrRateChange && window.onEditBookingDateOrRateChange('rate')" /></div>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Total ₹</label><input id="totalAmount" type="number" inputmode="numeric" onfocus="this.select()" onwheel="this.blur()" value="${b.total_amount || 0}" oninput="window.onEditBookingDateOrRateChange && window.onEditBookingDateOrRateChange('total')" /></div>
        <div class="form-group"><label>Payment Status</label>
          <select id="paySt">
            <option value="Unpaid" ${b.payment_status === 'Unpaid' ? 'selected' : ''}>Unpaid</option>
            <option value="Partial" ${b.payment_status === 'Partial' ? 'selected' : ''}>Partial</option>
            <option value="Paid" ${b.payment_status === 'Paid' ? 'selected' : ''}>Paid</option>
          </select>
        </div>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Vehicle?</label>
          <select id="hasVehicle" onchange="toggleVehicle()">
            <option value="false" ${b.has_vehicle ? '' : 'selected'}>No</option>
            <option value="true" ${b.has_vehicle ? 'selected' : ''}>Yes</option>
          </select>
        </div>
      </div>
      <div id="vehicleBox" style="display:${b.has_vehicle ? 'block' : 'none'};">
        <div class="form-grid">
          <div class="form-group"><label>Vehicle Name</label><input id="vehicleName" value="${b.vehicle_name || ''}" /></div>
          <div class="form-group"><label>Registration No.</label><input id="vehicleNumber" value="${b.vehicle_number || ''}" /></div>
        </div>
        <div class="form-group">
          <label>Vehicle Photo</label>
          ${b.vehicle_photo_path
            ? `<div class="btn-row" style="margin:4px 0;">
                <button class="btn-sm green-btn" onclick="dlIdPhoto('${b.vehicle_photo_path}')">📥 View Photo</button>
                ${window.canDelete && window.canDelete() ? `<button class="btn-sm danger" onclick="deleteVehiclePhoto('${bkId}','${b.vehicle_photo_path}')">🗑️ Delete</button>` : ''}
                <span style="font-size:10px;color:var(--green);">✅ Uploaded</span>
              </div>`
            : '<div style="font-size:11px;color:var(--muted);margin-bottom:6px;">No photo yet</div>'}
          <div class="id-card-btns">
            <button type="button" class="outline" onclick="document.getElementById('vehiclePhotoCam').click()">📷 Camera</button>
            <button type="button" class="outline" onclick="document.getElementById('vehiclePhotoGal').click()">🖼️ Gallery</button>
          </div>
          <input type="file" id="vehiclePhotoCam" accept="image/*" capture="environment" style="display:none;" onchange="onEditVehiclePick(this)" />
          <input type="file" id="vehiclePhotoGal" accept="image/*" style="display:none;" onchange="onEditVehiclePick(this)" />
          <div id="vehiclePhotoPreview"></div>
        </div>
      </div>

      ${['developer','admin','manager'].includes(SESSION.role) ? `
      <div class="form-group" style="padding:12px;background:#F0F7FF;border-radius:8px;border:1px solid #B5892D;">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:600;">
          <input type="checkbox" id="editShowToInvestor" ${b.show_to_investor !== false ? 'checked' : ''} onchange="toggleEditHideReason()" style="width:18px;height:18px;" />
          <span>👁️ Show this booking to Investor</span>
        </label>
        <div style="font-size:11px;color:#666;margin-top:4px;margin-left:26px;">
          ✅ Checked: Booking appears in investor reports<br>
          🚫 Unchecked: Booking hidden from investor reports (admin-only)
        </div>
        <div id="editHideReasonWrap" style="display:${b.show_to_investor === false ? 'block' : 'none'};margin-top:8px;">
          <label style="font-size:12px;color:#666;">📝 Reason for hiding (optional):</label>
          <input id="editHideReason" placeholder="e.g. Complimentary stay, personal use" value="${b.hide_reason || ''}" style="width:100%;padding:8px;margin-top:4px;font-size:13px;" />
        </div>
      </div>` : ''}

      <!-- 🛡️ SECURITY DEPOSIT IN EDIT FORM -->
      <div class="form-group" style="padding:14px;background:#FFFBEB;border-radius:10px;border:1.5px solid #3A071E;margin:14px 0;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:8px;">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:700;font-size:14px;color:#5E1438;margin:0;">
            <input type="checkbox" id="eHasSecDeposit" onchange="toggleEditSecBox()" style="width:18px;height:18px;" ${sec && sec.status !== 'none' && (sec.amount > 0 || sec.status === 'pending') ? 'checked' : ''} />
            <span>🛡️ Security Deposit (सुरक्षा जमा राशि)</span>
          </label>
          <div style="display:flex;gap:6px;align-items:center;">
            <span style="font-size:11px;background:#FEF3C7;color:#5E1438;font-weight:700;padding:2px 8px;border-radius:12px;">Not in Revenue</span>
            <button type="button" class="btn-sm" style="background:#3A071E;color:#fff;font-size:11px;padding:3px 8px;" onclick="showSecurityDepositModal('${bkId}')">Open Settle Modal</button>
          </div>
        </div>

        <div id="eSecBox" style="display:${sec && sec.status !== 'none' && (sec.amount > 0 || sec.status === 'pending') ? 'block' : 'none'};margin-top:10px;background:#fff;padding:12px;border-radius:8px;border:1px solid #FDE68A;">
          <div class="form-grid">
            <div class="form-group">
              <label>Security Amount ₹</label>
              <input id="eSecAmount" type="number" value="${sec ? (sec.amount || 0) : 0}" oninput="calcEditSecRefund()" />
            </div>
            <div class="form-group">
              <label>Status</label>
              <select id="eSecStatus" onchange="onEditSecStatusChange()">
                <option value="none" ${!sec || sec.status === 'none' ? 'selected' : ''}>None / Not Applicable</option>
                <option value="pending" ${sec && sec.status === 'pending' ? 'selected' : ''}>⏳ Pending Collection</option>
                <option value="collected" ${sec && sec.status === 'collected' ? 'selected' : ''}>✅ Collected & Held (सुरक्षा जमा प्राप्त)</option>
                <option value="refunded" ${sec && sec.status === 'refunded' ? 'selected' : ''}>💸 Fully Refunded (पूरा वापस किया)</option>
                <option value="partially_refunded" ${sec && sec.status === 'partially_refunded' ? 'selected' : ''}>✂️ Partially Refunded (डैमेज काटकर वापस)</option>
                <option value="retained" ${sec && sec.status === 'retained' ? 'selected' : ''}>🚫 Retained / Forfeited (पूरा डैमेज में जब्त)</option>
              </select>
            </div>
          </div>

          <div style="border-top:1px dashed #CBD5E1;margin:10px 0;padding-top:8px;">
            <div style="font-size:12px;font-weight:700;color:#5E1438;margin-bottom:6px;">📥 Collection Details (कब मिला, कैसे मिला)</div>
            <div class="form-grid">
              <div class="form-group">
                <label>Received Date</label>
                <input id="eSecReceivedDate" type="date" value="${sec ? (sec.receivedDate || '') : ''}" />
              </div>
              <div class="form-group">
                <label>Received Mode</label>
                <select id="eSecMode" onchange="if(window.onEditSecModeChange) onEditSecModeChange()">
                  <option value="UPI" ${!sec || sec.mode === 'UPI' ? 'selected' : ''}>UPI</option>
                  <option value="Cash" ${sec && sec.mode === 'Cash' ? 'selected' : ''}>Cash</option>
                  <option value="Bank" ${sec && sec.mode === 'Bank' ? 'selected' : ''}>Bank Transfer</option>
                </select>
              </div>
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label id="eSecReceivedByLabel">Received By (किसने लिया)</label>
                <select id="eSecReceivedBy" onchange="if(window.onReceiverDropdownChange) onReceiverDropdownChange(this, 'eSecReceivedByCustom')" style="width:100%;padding:8px;border-radius:6px;border:1px solid #CBD5E1;">
                  <option value="">Loading receivers...</option>
                </select>
                <input id="eSecReceivedByCustom" type="text" placeholder="Enter custom name..." style="display:none;margin-top:6px;width:100%;padding:8px;border-radius:6px;border:1px solid #CBD5E1;" />
              </div>
              <div class="form-group">
                <label>Deposit Notes / UTR</label>
                <input id="eSecNotes" value="${sec ? escapeHtml(sec.notes || '') : ''}" placeholder="UTR / Cash safe reference" />
              </div>
            </div>
          </div>

          <div id="eSecRefundSection" style="border-top:1px dashed #CBD5E1;margin:10px 0;padding-top:8px;">
            <div style="font-size:12px;font-weight:700;color:#7C3AED;margin-bottom:6px;">📤 Settlement / Refund Details (डैमेज वसूली & रिफंड)</div>
            <div class="form-grid">
              <div class="form-group">
                <label>Damage / Deduction Amount ₹</label>
                <input id="eSecDeductedAmt" type="number" value="${sec ? (sec.deductedAmount || 0) : 0}" oninput="calcEditSecRefund()" placeholder="₹0 if no damage" />
              </div>
              <div class="form-group">
                <label>Deduction Reason (डैमेज का कारण)</label>
                <input id="eSecDeductionReason" value="${sec ? escapeHtml(sec.deductionReason || '') : ''}" placeholder="e.g. Broken wine glass, stained linen, late checkout penalty" />
              </div>
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label>Net Refund Amount ₹</label>
                <input id="eSecRefundAmt" type="number" value="${sec ? (sec.refundAmount || 0) : 0}" placeholder="Auto calc: Deposit - Deduction" />
              </div>
              <div class="form-group">
                <label>Refund Date (कब वापस किया)</label>
                <input id="eSecRefundDate" type="date" value="${sec ? (sec.refundDate || '') : ''}" />
              </div>
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label>Refund Mode (कैसे वापस किया)</label>
                <select id="eSecRefundMode" onchange="if(window.onEditSecRefModeChange) onEditSecRefModeChange()">
                  <option value="UPI" ${!sec || sec.refundMode === 'UPI' ? 'selected' : ''}>UPI</option>
                  <option value="Cash" ${sec && sec.refundMode === 'Cash' ? 'selected' : ''}>Cash</option>
                  <option value="Bank" ${sec && sec.refundMode === 'Bank' ? 'selected' : ''}>Bank Transfer</option>
                </select>
              </div>
              <div class="form-group">
                <label id="eSecRefundedByLabel">Refunded By (किसने वापस किया)</label>
                <select id="eSecRefundedBy" onchange="if(window.onReceiverDropdownChange) onReceiverDropdownChange(this, 'eSecRefundedByCustom')" style="width:100%;padding:8px;border-radius:6px;border:1px solid #CBD5E1;">
                  <option value="">Loading receivers...</option>
                </select>
                <input id="eSecRefundedByCustom" type="text" placeholder="Enter custom name..." style="display:none;margin-top:6px;width:100%;padding:8px;border-radius:6px;border:1px solid #CBD5E1;" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="form-group"><label>Notes</label><textarea id="bkNotes">${(typeof cleanNotesForDisplay === 'function' ? cleanNotesForDisplay(b.notes) : (b.notes || '')).replace(/\[PINK_UNIT:\s*([^\]]+)\]/gi, '').replace(/\s*\|\s*$/,'').trim()}</textarea></div>
      <div style="background:#F0FDF4;border:1px solid #86EFAC;border-radius:10px;padding:10px 12px;margin:8px 0;display:flex;flex-direction:column;gap:6px;">
        <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;color:#166534;cursor:pointer;">
          <input type="checkbox" id="editSyncWaGroup" checked style="width:16px;height:16px;" />
          <span>📲 Real-time WhatsApp &amp; Bot Sync (Booking Data group ko updated details bhejein agar pehle message ja chuka hai + AI calendar refresh karein)</span>
        </label>
        <label style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:600;color:#15803D;cursor:pointer;">
          <input type="checkbox" id="editSyncWaGuest" style="width:15px;height:15px;" />
          <span>💬 Also send updated Booking Confirmation message to Guest on WhatsApp</span>
        </label>
      </div>
      <button id="updateBtn" onclick="updateBooking('${bkId}','${b.parent_booking_id || ''}','${b.stay_group_id || b.booking_id}')" style="width:100%;padding:14px;font-size:15px;margin-top:6px;">💾 Update Booking</button>

      <div id="editBkErr"></div>
    </div>

    <div class="card">
      <div class="section-title">💳 Payment History</div>
      <div class="metric-row"><span class="metric-label">Total</span><span class="metric-value">₹${(b.total_amount || 0).toLocaleString('en-IN')}</span></div>
      <div class="metric-row"><span class="metric-label">Paid</span><span class="metric-value" style="color:var(--green);">₹${tp.toLocaleString('en-IN')}</span></div>
      <div class="metric-row"><span class="metric-label">Balance</span><span class="metric-value${bal > 0 ? ' warn' : ''}">₹${bal.toLocaleString('en-IN')}</span></div>
      ${(pays || []).length ? `<div class="table-wrap" style="margin-top:8px;"><table>
        <thead><tr><th>Date &amp; Time</th><th>Amount</th><th>Mode</th><th>Received By</th><th>Logged By</th><th>Notes</th><th>Actions</th></tr></thead>
        <tbody>${pays.map(p => {
          const timeStr = window.formatDateTimeStamp ? window.formatDateTimeStamp(p.paid_at || p.created_at || p.payment_date) : (p.payment_date || '');
          const loggedBy = window._userNameCache?.[p.created_by] || (p.created_by ? 'Staff' : '-');
          return `<tr>
            <td style="white-space:nowrap;">🕒 ${timeStr}</td>
            <td style="font-weight:700;color:var(--green);">₹${(p.amount || 0).toLocaleString('en-IN')}</td>
            <td>${escapeHtml(p.payment_mode || '-')}</td>
            <td>${escapeHtml(p.received_by || '-')}</td>
            <td><span style="background:#F1F5F9;padding:2px 6px;border-radius:4px;font-size:11px;font-weight:600;">👤 ${escapeHtml(loggedBy)}</span></td>
            <td>${escapeHtml(p.notes || '-')}</td>
            <td class="table-actions">
              <button class="btn-sm" onclick="editPayment(${p.id},'${bkId}')">✏️</button>
              ${window.canDelete && window.canDelete() ? `<button class="btn-sm danger" onclick="delPayment(${p.id},'${bkId}')">🗑️</button>` : ''}
            </td>
          </tr>`;
        }).join('')}</tbody>
      </table></div>` : '<div class="sub">No payments</div>'}
      <div class="btn-row" style="margin-top:8px;">
        <button class="btn-sm" onclick="showPaymentModal('${bkId}')">➕ Payment</button>
        <button class="btn-sm outline" onclick="createOfflineExtension('${bkId}')">➕ Extension</button>
        <button class="btn-sm outline" onclick="shareBookingWhatsApp('${bkId}')">📱 Share</button>
        ${bal > 0 ? `<button class="btn-sm secondary" onclick="markFullyPaid('${bkId}')">✅ Paid</button>` : ''}
      </div>
    </div>
  `, 'bookings');

  showEditIdSlots();
  toggleEditSourceBox();
  onCheckoutTypeChgEdit();
  if (typeof window.onEditBookingDateOrRateChange === 'function') window.onEditBookingDateOrRateChange('init');
  if (typeof initEditSecDropdowns === 'function') initEditSecDropdowns(sec);
}
window.editBooking = editBooking;

window.onEditBookingDateOrRateChange = function(source = 'date') {
  const ciEl = document.getElementById('checkIn');
  const coEl = document.getElementById('checkOut');
  const ciTimeEl = document.getElementById('checkInTime');
  const coTimeEl = document.getElementById('checkOutTime');
  const pdrEl = document.getElementById('perDayRate');
  const totEl = document.getElementById('totalAmount');
  const badgeEl = document.getElementById('editStaySummaryBadge');
  const autoSyncEl = document.getElementById('editAutoSyncTotal');
  if (!ciEl || !coEl || !badgeEl) return;

  const ci = ciEl.value;
  const co = coEl.value;
  const ciTime = ciTimeEl?.value || '14:00';
  const coTime = coTimeEl?.value || '11:00';

  if (ci && co && co < ci) {
    badgeEl.style.background = '#FEE2E2';
    badgeEl.style.color = '#991B1B';
    badgeEl.textContent = '⚠️ Check-out date check-in se pehle nahi ho sakti!';
    return;
  }

  const isSameDay = Boolean(ci && co && ci === co);
  const nights = (ci && co) ? calcNights(ci, co) : 0;
  const effUnits = Math.max(nights, 1);

  if (source === 'rate' && pdrEl && totEl) {
    const r = parseFloat(pdrEl.value) || 0;
    if (r >= 0) totEl.value = Math.round(r * effUnits);
  } else if (source === 'total' && pdrEl && totEl) {
    const t = parseFloat(totEl.value) || 0;
    if (t >= 0) pdrEl.value = Math.round(t / effUnits);
  } else if ((source === 'date' || source === 'time') && pdrEl && totEl) {
    const r = parseFloat(pdrEl.value) || 0;
    const t = parseFloat(totEl.value) || 0;
    if (autoSyncEl?.checked && r > 0) {
      totEl.value = Math.round(r * effUnits);
    } else if (t > 0) {
      pdrEl.value = Math.round(t / effUnits);
    }
  }

  const curTot = parseFloat(totEl?.value) || 0;
  const curRate = Math.round(curTot / effUnits);

  if (isSameDay) {
    badgeEl.style.background = '#FEF3C7';
    badgeEl.style.color = '#92400E';
    badgeEl.textContent = `☀️ Same-Day Stay (${ciTime} → ${coTime}) · ₹${curTot.toLocaleString('en-IN')}`;
  } else if (nights >= 1) {
    badgeEl.style.background = '#ECFDF5';
    badgeEl.style.color = '#065F46';
    badgeEl.textContent = `🌙 ${nights} Night${nights > 1 ? 's' : ''} · ₹${curRate.toLocaleString('en-IN')}/night`;
  } else {
    badgeEl.style.background = '#F1F5F9';
    badgeEl.style.color = '#475569';
    badgeEl.textContent = '📅 Select dates to calculate nights';
  }
};

window.syncBookingEditRealtime = async function(bkId, updatedObj = {}, origObj = {}, changes = [], opts = {}) {
  try {
    const today = typeof todayStr === 'function' ? todayStr() : new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const roomsToSync = new Set([origObj?.room_id, updatedObj?.room_id].filter(Boolean));
    for (const rId of roomsToSync) {
      try {
        const { data: activeRows } = await sb.from('guest_register')
          .select('booking_id,guest_name,check_in,check_out,is_cancelled,is_review_booking,verification_status')
          .eq('room_id', rId)
          .lte('check_in', today)
          .gt('check_out', today)
          .neq('is_cancelled', true);
        const realActive = (activeRows || []).find(r =>
          !r.is_review_booking && !['pending', 'rejected', 'phone_verified'].includes(String(r.verification_status || '').toLowerCase())
        );
        if (realActive) {
          await sb.from('flats_status').upsert({
            room_id: rId,
            status: 'Booked',
            active_booking_id: realActive.booking_id,
            guest_name: realActive.guest_name,
            updated_at: new Date().toISOString()
          });
        } else {
          await sb.from('flats_status').update({
            status: 'Free',
            active_booking_id: null,
            updated_at: new Date().toISOString()
          }).eq('room_id', rId);
        }
      } catch (fsErr) { console.warn('flats_status real-time sync warning:', fsErr); }
    }

    // Patch all in-memory CRM lists & drawer immediately
    const patchArr = (arr) => {
      if (!Array.isArray(arr)) return;
      const idx = arr.findIndex(x => x && x.booking_id === bkId);
      if (idx !== -1) Object.assign(arr[idx], updatedObj);
    };
    patchArr(window._sbkState?.cachedBookings);
    patchArr(window._cachedBookings);
    patchArr(window._allBookings);
    patchArr(window.bookings);
    if (window._currentDrawerBooking && window._currentDrawerBooking.booking_id === bkId) {
      Object.assign(window._currentDrawerBooking, updatedObj);
    }

    if (window.UHHSODManager && typeof window.UHHSODManager.calculateBalance === 'function') {
      try { window.UHHSODManager.calculateBalance(); } catch (e) {}
    }
    if (typeof window.notifyDataChanged === 'function') {
      try { window.notifyDataChanged(); } catch (e) {}
    }

    // Real-time ping to Cloud WhatsApp Bot so AI live availability, reminders & Booking Data group update instantaneously
    const gwUrls = [];
    try {
      const savedHub = JSON.parse(localStorage.getItem('uh_whatsapp_hub_config') || '{}');
      if (savedHub.gateway_url) gwUrls.push(String(savedHub.gateway_url).replace(/\/$/, ''));
    } catch (e) {}
    if (!gwUrls.includes('https://tuhh-gw.103-169-176-42.sslip.io')) gwUrls.push('https://tuhh-gw.103-169-176-42.sslip.io');

    for (const gw of gwUrls) {
      try {
        const resp = await fetch(`${gw}/api/booking-updated`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            booking_id: bkId,
            changes: Array.isArray(changes) ? changes : [],
            resendGroupUpdate: opts.resendGroupUpdate !== false,
            resendGuestUpdate: opts.resendGuestUpdate === true
          }),
          signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined
        });
        if (resp.ok) break;
      } catch (gwErr) { console.warn('WhatsApp booking-updated notify notice:', gwErr.message); }
    }
  } catch (err) {
    console.warn('syncBookingEditRealtime warning:', err);
  }
};

function toggleEditSourceBox() {
  const mode = document.getElementById('bookingMode')?.value;
  const box = document.getElementById('editSourceBox');
  if (box) box.style.display = mode === 'Online-Airbnb' ? 'block' : 'none';
  if (typeof window.syncPinkSplitSelectorVisibility === 'function') window.syncPinkSplitSelectorVisibility();
}

// ============ DELETE ID PHOTO ============
async function deleteIdPhoto(bkId, path, side, index) {
  if (!confirm('Delete this photo?')) return;
  try {
    await sb.storage.from('id-proofs').remove([path]);

    const { data: bk } = await sb.from('guest_register')
      .select('id_proof_front_paths, id_proof_back_paths, id_proof_photo_paths, id_proof_photo_path')
      .eq('booking_id', bkId).single();
    if (!bk) return;

    const updateObj = {};
    const frontArr = parseIdPathArray(bk.id_proof_front_paths);
    const backArr = parseIdPathArray(bk.id_proof_back_paths);

    if (side === 'front') {
      while (frontArr.length <= index) frontArr.push(null);
      frontArr[index] = null;
      updateObj.id_proof_front_paths = stringifyIdPathArray(frontArr);
    } else {
      while (backArr.length <= index) backArr.push(null);
      backArr[index] = null;
      updateObj.id_proof_back_paths = stringifyIdPathArray(backArr);
    }

    const allArr = (bk.id_proof_photo_paths || '')
      .split(',')
      .filter(Boolean)
      .filter(x => x !== path);

    updateObj.id_proof_photo_paths = allArr.join(',') || null;
    updateObj.id_proof_photo_path = allArr[0] || null;

    // NEW: Add show_to_investor + hide_reason to update
    const editShowToInvEl = document.getElementById('editShowToInvestor');
    if (editShowToInvEl) {
      updateObj.show_to_investor = editShowToInvEl.checked;
      const editHideReasonEl = document.getElementById('editHideReason');
      updateObj.hide_reason = (!editShowToInvEl.checked && editHideReasonEl) 
        ? editHideReasonEl.value.trim() || null 
        : null;
    }
    
    await sb.from('guest_register').update(updateObj).eq('booking_id', bkId);

    fsn.success('Success', '✅ Photo deleted');
    editBooking(bkId);
  } catch (e) {
    fsn.error('Error', '❌ Delete failed: ' + e.message);
  }
}

// ============ UPDATE BOOKING ============
async function updateBooking(bkId, parentBookingId = '', stayGroupId = '') {
  const gn = document.getElementById('guestName').value.trim();
  const rid = document.getElementById('roomId').value;
  if (!gn || !rid) { document.getElementById('editBkErr').innerHTML = '<div class="error">Name & property required</div>'; return; }

  const mode = document.getElementById('bookingMode').value;
  const sourceRoomId = mode === 'Online-Airbnb' ? (document.getElementById('sourceRoomId')?.value || rid) : null;
  const ci = document.getElementById('checkIn').value;
  const co = document.getElementById('checkOut').value;
  if (ci && co && co < ci) {
    document.getElementById('editBkErr').innerHTML = '<div class="error">❌ Check-out date cannot be before Check-in date.</div>';
    return;
  }
  const hasVehicle = document.getElementById('hasVehicle')?.value === 'true';

  const updateBtnEl = document.getElementById('updateBtn');
  if (updateBtnEl) { updateBtnEl.disabled = true; updateBtnEl.textContent = '⏳ Saving updates...'; }
  try {

  const editPinkPart = (mode !== 'Online-Airbnb' && rid === 'VIL-103') ? (document.getElementById('pinkSplitPart')?.value || '') : '';
  const editDraftSplit = { room_id: rid, notes: editPinkPart ? `[PINK_UNIT: ${editPinkPart}]` : '' };

  if (ci && co) {
    const { data: ex } = await sb.from('guest_register')
      .select('booking_id,guest_name,check_in,check_out,booking_mode,total_amount,notes,is_cancelled')
      .eq('room_id', rid).neq('booking_id', bkId);
    const isReviewBk = document.getElementById('isReviewBooking')?.checked;
    const clashes = isReviewBk ? [] : (ex || []).filter(b => {
      if (!(!b.is_cancelled && b.check_in && b.check_out && b.check_in < co && b.check_out > ci)) return false;
      if (rid === 'VIL-103' && typeof window.doPinkSplitsConflict === 'function') {
        return window.doPinkSplitsConflict(editDraftSplit, b);
      }
      return true;
    });
    if (clashes.length > 0) {
      const clashList = clashes.map(c =>
        `• ${c.guest_name} (${c.check_in} → ${c.check_out}) — ₹${(c.total_amount || 0).toLocaleString('en-IN')}`
      ).join('\n');
      const proceed = confirm(`⚠️ DOUBLE BOOKING WARNING\n\nYe slot pe pehle se ${clashes.length} booking hai:\n\n${clashList}\n\nFir bhi update karna hai?`);
      if (!proceed) {
        document.getElementById('editBkErr').innerHTML = `<div class="error">❌ Update cancelled — clash with ${clashes[0].guest_name}</div>`;
        return;
      }
    }
  }
  const gc = Math.max(parseInt(document.getElementById('guests')?.value) || 1, 1);
  const { data: oldBk } = await sb.from('guest_register')
    .select('id_proof_front_paths, id_proof_back_paths, id_proof_photo_paths')
    .eq('booking_id', bkId).single();

  const existFront = parseIdPathArray(oldBk?.id_proof_front_paths);
  const existBack  = parseIdPathArray(oldBk?.id_proof_back_paths);
  const fArr = existFront.length ? existFront.slice() : Array(gc).fill(null);
  const bArr = existBack.length  ? existBack.slice()  : Array(gc).fill(null);
  const aArr = [...new Set((oldBk?.id_proof_photo_paths || '').split(',').filter(Boolean))];
  // Find max guest index with pending files
  let maxGuestWithFile = gc;
  if (window._editIdFiles) {
    Object.keys(window._editIdFiles).forEach(key => {
      const num = parseInt(key.split('_')[1]);
      if (num > maxGuestWithFile) maxGuestWithFile = num;
    });
  }
  // Also check DOM inputs
  for (let i = 1; i <= 8; i++) {
    if (document.getElementById(`eFrontCam${i}`)?.files?.[0] ||
        document.getElementById(`eFrontGal${i}`)?.files?.[0] ||
        document.getElementById(`eBackCam${i}`)?.files?.[0] ||
        document.getElementById(`eBackGal${i}`)?.files?.[0]) {
      if (i > maxGuestWithFile) maxGuestWithFile = i;
    }
  }
  for (let i = 1; i <= maxGuestWithFile; i++) {
    const fFile = (window._editIdFiles && window._editIdFiles[`front_${i}`]) 
      || document.getElementById(`eFrontCam${i}`)?.files?.[0] 
      || document.getElementById(`eFrontGal${i}`)?.files?.[0];
    if (fFile) {
      try {
        const c = await smartCompress(fFile);
        const p = `${bkId}/${Date.now()}_g${i}_front.jpg`;
        const result = await robustUpload(p, c, 3);
        if (result.success) { while(fArr.length < i) fArr.push(null); fArr[i-1] = p; aArr.push(p); }
        else console.warn('Front upload failed:', result.error);
      } catch (e) { console.warn('Front upload error:', e); }
    }
    const bFile = (window._editIdFiles && window._editIdFiles[`back_${i}`])
      || document.getElementById(`eBackCam${i}`)?.files?.[0] 
      || document.getElementById(`eBackGal${i}`)?.files?.[0];
    if (bFile) {
      try {
        const c = await smartCompress(bFile);
        const p = `${bkId}/${Date.now()}_g${i}_back.jpg`;
        const result = await robustUpload(p, c, 3);
        if (result.success) { while(bArr.length < i) bArr.push(null); bArr[i-1] = p; aArr.push(p); }
        else console.warn('Back upload failed:', result.error);
      } catch (e) { console.warn('Back upload error:', e); }
    }
  }


  let totVal = parseFloat(document.getElementById('totalAmount')?.value) || 0;
  const nights = calcNights(ci, co);
  const effUnits = Math.max(nights, 1);
  const isConfirmed = document.getElementById('checkoutConfirmed')?.value === 'yes';
  let perDay = parseFloat(document.getElementById('perDayRate')?.value) || 0;
  if (!isConfirmed && perDay > 0 && totVal === 0) {
    totVal = effUnits * perDay;
  } else if (totVal > 0) {
    perDay = Math.round(totVal / effUnits);
  }

  const combinedPhone = (typeof window.getCombinedPhoneValue === 'function')
    ? window.getCombinedPhoneValue('guestPhoneCC', 'guestPhone')
    : document.getElementById('guestPhone').value.trim();
  const obj = {
    guest_name: gn, phone: combinedPhone || null,
    is_review_booking: document.getElementById('isReviewBooking')?.checked || false,
    linked_booking_id: document.getElementById('linkedBookingId')?.value || null,
    id_proof_type: document.getElementById('idType').value || null,
    id_proof_no: document.getElementById('idNo').value.trim() || null,
    room_id: rid, source_room_id: sourceRoomId,
    parent_booking_id: parentBookingId || null, stay_group_id: stayGroupId || bkId,
    booking_mode: mode, check_in: ci || null, check_out: co || null,
    check_in_time: document.getElementById('checkInTime')?.value || '14:00',
    check_out_time: document.getElementById('checkOutTime')?.value || '11:00',
    checkout_confirmed: document.getElementById('checkoutConfirmed')?.value === 'yes',
    is_cancelled: document.getElementById('editIsCancelled')?.value === 'true',
    guests: gc, per_day_rate: perDay, total_amount: totVal,
    payment_status: document.getElementById('paySt').value,
    has_vehicle: hasVehicle,
    vehicle_name: hasVehicle ? (document.getElementById('vehicleName')?.value.trim() || null) : null,
    vehicle_number: hasVehicle ? (document.getElementById('vehicleNumber')?.value.trim() || null) : null,
    notes: (() => {
      let n = document.getElementById('bkNotes')?.value?.trim() || '';
      const alt = (typeof window.getCombinedPhoneValue === 'function')
        ? window.getCombinedPhoneValue('guestAltPhoneCC', 'guestAltPhone')
        : document.getElementById('guestAltPhone')?.value?.trim();
      n = n.replace(/\[ALT_PHONE:\s*([^\]]+)\]/gi, '').replace(/\[PINK_UNIT:\s*([^\]]+)\]/gi, '').trim();
      if (alt) n = n ? `${n} | [ALT_PHONE: ${alt}]` : `[ALT_PHONE: ${alt}]`;
      if (editPinkPart) n = n ? `${n} | [PINK_UNIT: ${editPinkPart}]` : `[PINK_UNIT: ${editPinkPart}]`;
      return n || null;
    })(),
  };

  // Extract Security Deposit fields from edit form
  const eHasSec = document.getElementById('eHasSecDeposit')?.checked;
  let secData = null;
  if (eHasSec) {
    const secAmt = parseFloat(document.getElementById('eSecAmount')?.value) || 0;
    const secStatus = document.getElementById('eSecStatus')?.value || (secAmt > 0 ? 'collected' : 'none');
    secData = {
      amount: secAmt,
      status: secStatus,
      mode: document.getElementById('eSecMode')?.value || 'UPI',
      receivedBy: (typeof getReceiverValue === 'function' ? getReceiverValue('eSecReceivedBy', 'eSecReceivedByCustom') : (document.getElementById('eSecReceivedBy')?.value?.trim() || null)) || null,
      receivedDate: document.getElementById('eSecReceivedDate')?.value || null,
      refundDate: document.getElementById('eSecRefundDate')?.value || null,
      refundAmount: parseFloat(document.getElementById('eSecRefundAmt')?.value) || 0,
      refundMode: document.getElementById('eSecRefundMode')?.value || 'UPI',
      refundedBy: (typeof getReceiverValue === 'function' ? getReceiverValue('eSecRefundedBy', 'eSecRefundedByCustom') : (document.getElementById('eSecRefundedBy')?.value?.trim() || null)) || null,
      deductedAmount: parseFloat(document.getElementById('eSecDeductedAmt')?.value) || 0,
      deductionReason: document.getElementById('eSecDeductionReason')?.value?.trim() || null,
      notes: document.getElementById('eSecNotes')?.value?.trim() || null
    };
  } else {
    secData = { status: 'none', amount: 0 };
  }

  // Encode reliably inside notes (supported across all CRM views & Supabase schema without missing column errors)
  if (typeof encodeSecurityDepositInNotes === 'function') {
    obj.notes = encodeSecurityDepositInNotes(obj.notes, secData) || null;
  }

  obj.id_proof_front_paths = stringifyIdPathArray(fArr);
  obj.id_proof_back_paths  = stringifyIdPathArray(bArr);
  const uniqA = [...new Set(aArr.filter(Boolean))];
  if (uniqA.length) { obj.id_proof_photo_paths = uniqA.join(','); obj.id_proof_photo_path = uniqA[0]; }

  // Vehicle photo upload
  if (obj.has_vehicle) {
    const vFile = document.getElementById('vehiclePhotoCam')?.files?.[0]
      || document.getElementById('vehiclePhotoGal')?.files?.[0] || document.getElementById('vehiclePhoto')?.files?.[0];
    if (vFile) {
      try {
        const vc = await smartCompress(vFile);
        const vp = `${bkId}/vehicle_${Date.now()}.jpg`;
        const result = await robustUpload(vp, vc, 3);
        if (result.success) obj.vehicle_photo_path = vp;
        else console.warn('Vehicle upload failed:', result.error);
      } catch (e) { console.warn('Vehicle photo update failed', e); }
    }
  }

  Object.assign(obj, approvalUpdateMeta());


  // ═══ DETECT CHANGES for notification ═══


  const orig = window._origBooking || {};


  const trackFields = {
    guest_name: 'Guest Name',
    phone: 'Phone',
    check_in: 'Check-in',
    check_out: 'Check-out',
    check_in_time: 'Check-in Time',
    check_out_time: 'Check-out Time',
    room_id: 'Property',
    total_amount: 'Amount',
    per_day_rate: 'Rate/Night',
    booking_mode: 'Mode',
    guests: 'Guest Count',
    is_cancelled: 'Status'
  };


  const changes = [];


  Object.keys(trackFields).forEach(f => {


    const oldVal = orig[f];


    const newVal = obj[f];


    if (oldVal !== undefined && newVal !== undefined && String(oldVal || '') !== String(newVal || '')) {


      changes.push(trackFields[f] + ': ' + (oldVal || '-') + ' -> ' + (newVal || '-'));


    }


  });


  let res = window.safeDbUpdate
    ? await window.safeDbUpdate('guest_register', obj, 'booking_id', bkId)
    : await sb.from('guest_register').update(obj).eq('booking_id', bkId);
  let error = res ? res.error : null;

  if (isMissingColumnError(error)) {
    console.warn('Column missing in Supabase, auto-stripping non-native fields:', error.message);
    const badCol = error.message.match(/Could not find the '([^']+)' column/i)?.[1]
                || error.message.match(/column '([^']+)' does not exist/i)
                || error.message.match(/column "([^"]+)" does not exist/i);
    if (badCol) delete obj[badCol];
    delete obj.adults;
    delete obj.created_at;
    delete obj.security_deposit_amount;
    delete obj.security_deposit_status;
    delete obj.security_deposit_mode;
    delete obj.security_deposit_received_by;
    delete obj.security_deposit_received_date;
    delete obj.security_deposit_refund_date;
    delete obj.security_deposit_refund_amount;
    delete obj.security_deposit_refund_mode;
    delete obj.security_deposit_refunded_by;
    delete obj.security_deposit_deducted_amount;
    delete obj.security_deposit_deduction_reason;
    delete obj.security_deposit_notes;
    const retry = await sb.from('guest_register').update(obj).eq('booking_id', bkId);
    error = retry.error;
  }

  // 📋 Audit log for Developer
  if (!error && window.UserActionAudit && typeof window.UserActionAudit.recordAction === 'function') {
    window.UserActionAudit.recordAction('booking_modify', {
      bookingId: bkId,
      guestName: obj.guest_name || orig.guest_name,
      roomId: obj.room_id || orig.room_id,
      totalAmount: obj.total_amount || orig.total_amount,
      changes: changes.length ? changes.join(', ') : 'Details updated'
    });
  }



  // ═══ SEND NOTIFICATION if changes detected & non-trusted user ═══


  if (!error && changes.length > 0 && !isTrustedUser()) {


    try {


      const userName = (SESSION.displayName || 'Someone').split(' ')[0];


      // Fetch developer/owner users to notify
      const { data: notifTargets } = await sb.from('profiles')
        .select('user_id').in('role', ['developer', 'owner']);
      if (notifTargets && notifTargets.length > 0) {
        const notifRows = notifTargets.map(u => ({
          user_id: u.user_id,
          type: 'booking',
          icon: '✏️',
          title: 'Booking Edited: ' + (obj.guest_name || bkId),
          message: userName + ' changed ' + changes.join(' | '),
          page: 'bookings',
          data: { booking_id: bkId, changes: changes },
          is_read: false
        }));
        await sb.from('notifications').insert(notifRows);
      }


    } catch(e) { console.warn('Notify failed:', e); }


  }
  if (error) { document.getElementById('editBkErr').innerHTML = `<div class="error">${error.message}</div>`; return; }
  window._editIdFiles = {}; // Clear cache

  // ✅ AUTO-DIRTY: If checkout_confirmed newly set to true → mark flat dirty
  try {
    const isNowConfirmed  = obj.checkout_confirmed === true;
    const today           = new Date().toISOString().slice(0, 10);
    const coDate          = obj.check_out || '';
    const isPastOrToday   = coDate && coDate <= today;

    if (isNowConfirmed && isPastOrToday && rid) {
      await sb.from('flats_status').update({
        status: 'Free',
        cleaning_status: 'Dirty',
        last_checkout: today
      }).eq('room_id', rid);

      try {
        if (typeof window.autoCheckout === 'function') {
          await window.autoCheckout();
        }
      } catch(e) { console.warn('Auto-sync failed:', e); }
      fsn.success('Checked Out', '✅ Flat marked Dirty');
    }
  } catch(e) { console.warn('Auto-dirty error:', e); }

  const resendGroupUpdate = document.getElementById('editSyncWaGroup')?.checked !== false;
  const resendGuestUpdate = document.getElementById('editSyncWaGuest')?.checked === true;
  if (typeof window.syncBookingEditRealtime === 'function') {
    await window.syncBookingEditRealtime(bkId, obj, orig, changes, { resendGroupUpdate, resendGuestUpdate });
  }

  if (typeof fsn !== 'undefined' && fsn.success) {
    fsn.success('Booking Updated', '✅ All changes saved & synced in real time!');
  }

  if (window._rateAuditReturnContext && typeof window.returnToRateAuditFromEdit === 'function') {
    await window.returnToRateAuditFromEdit();
    return;
  }

  if (typeof window.renderSmartManageBookings === 'function') {
    await window.renderSmartManageBookings();
  } else {
    renderManageBookings();
  }
  } finally {
    const btnReset = document.getElementById('updateBtn');
    if (btnReset) { btnReset.disabled = false; btnReset.textContent = '💾 Update Booking'; }
  }
}

// ============ SECURE ARCHIVE & SOFT DELETE BOOKING ============
async function delBooking(bkId, guestName, roomId) {
  // 🔒 STRICT ROLE PROTECTION: Caretakers CANNOT delete bookings under any circumstance
  if (window.SESSION?.role === 'caretaker') {
    if (window.fsn) fsn.error('Permission Denied', '⚠️ Caretakers are not allowed to delete bookings.');
    else alert('Permission Denied: Caretakers are not allowed to delete bookings.');
    return false;
  }

  if (!confirm(`Delete "${guestName || 'this'}" booking?\n(Booking will be safely archived to Praveen's recovery vault)`)) return false;
  try {
    // 1. Fetch entire active booking row
    const { data: bk } = await sb.from('guest_register').select('*').eq('booking_id', bkId).single();
    
    // 2. Fetch all payment history for this booking
    const { data: pays } = await sb.from('payment_history').select('*').eq('booking_id', bkId);

    // 3. Create secure Vault envelope (Preserving all details + photos for restoration)
    const deletedEnvelope = {
      id: `del_${bkId}_${Date.now()}`,
      booking_id: bkId,
      booking_data: bk,
      payment_data: pays || [],
      deleted_at: new Date().toISOString(),
      deleted_by_name: window.SESSION?.displayName || window.SESSION?.email || 'Staff',
      deleted_by_id: window.SESSION?.userId || '',
      deleted_by_email: window.SESSION?.email || '',
      deleted_by_role: window.SESSION?.role || 'staff',
      guest_name: bk?.guest_name || guestName || 'Guest',
      room_id: bk?.room_id || roomId || '',
      total_amount: bk?.total_amount || 0,
      check_in: bk?.check_in || '',
      check_out: bk?.check_out || ''
    };

    // 4. Save into Central Supabase Vault (uh_deleted_bookings_vault in app_settings)
    try {
      const { data: vaultRow } = await sb.from('app_settings').select('value').eq('key', 'uh_deleted_bookings_vault').limit(1);
      let vault = [];
      if (vaultRow?.[0]?.value) {
        try { vault = JSON.parse(vaultRow[0].value); } catch(e) {}
      }
      vault = vault.filter(x => x.booking_id !== bkId);
      vault.unshift(deletedEnvelope);
      if (vault.length > 500) vault = vault.slice(0, 500);

      await sb.from('app_settings').upsert({
        key: 'uh_deleted_bookings_vault',
        value: JSON.stringify(vault),
        updated_at: new Date().toISOString()
      }, { onConflict: 'key' });

      try { localStorage.setItem('uh_deleted_bookings_vault', JSON.stringify(vault)); } catch(e) {}
    } catch (vErr) {
      console.warn('Vault backup warning:', vErr);
    }

    // 5. Delete from active payment_history & guest_register (Photos kept safe so Praveen can restore)
    await sb.from('payment_history').delete().eq('booking_id', bkId);
    const { error: delErr } = await sb.from('guest_register').delete().eq('booking_id', bkId);
    if (delErr) {
      if (window.fsn) fsn.error('Error', '❌ Delete failed: ' + delErr.message);
      else alert('❌ Delete failed: ' + delErr.message);
      return false;
    }

    // 6. Audit log for real-time Developer audit streaming
    if (window.UserActionAudit && typeof window.UserActionAudit.recordAction === 'function') {
      window.UserActionAudit.recordAction('booking_delete', {
        bookingId: bkId,
        guestName: bk?.guest_name || guestName || 'Guest',
        roomId: bk?.room_id || roomId,
        totalAmount: bk?.total_amount
      });
    }

    // Immediate Bell, Sound, Native OS Alert & Background Web Push on Delete
    if (window.notifications) {
      const delGuest = bk?.guest_name || guestName || 'Guest';
      const delRoom = bk?.room_id || roomId || 'Stay';
      window.notifications.notify?.({
        type: 'booking', icon: '🗑️',
        title: `🗑️ Booking Deleted: ${delGuest}`,
        message: `${delGuest} — ${delRoom}`,
        sub: `${bk?.check_in || '-'} to ${bk?.check_out || '-'} • Removed & vaulted`,
        page: 'bookings', sound: 'booking',
        entityId: `del_${bkId}`, entityType: 'booking'
      });
      window.notifications.sendEventPush?.({
        title: `🗑️ Booking Deleted: ${delGuest}`,
        body: `${delRoom} · ${bk?.check_in || ''} to ${bk?.check_out || ''} removed from CRM`,
        category: 'booking',
        roomId: delRoom,
        page: 'bookings', entityId: bkId, entityType: 'booking', tag: `del-${bkId}`
      });
    }

    // 7. Instant purge from all in-memory caches
    if (window._sbkState) {
      if (window._sbkState.cachedBookings) {
        window._sbkState.cachedBookings = window._sbkState.cachedBookings.filter(x => x.booking_id !== bkId);
      }
      if (window._sbkState.cachedPaidMap) {
        delete window._sbkState.cachedPaidMap[bkId];
      }
    }
    if (window._allBookings) {
      window._allBookings = window._allBookings.filter(x => x.booking_id !== bkId);
    }
    if (window._bkPaidMap) {
      delete window._bkPaidMap[bkId];
    }
    window._caretakerDeskCache = null;
    window._blossomStatusCache = null;

    // Instantly remove card from DOM if present
    const cardEl = document.getElementById('abCard_' + bkId);
    if (cardEl) {
      cardEl.style.transition = 'all 0.25s ease-out';
      cardEl.style.opacity = '0';
      cardEl.style.transform = 'scale(0.95)';
      setTimeout(() => cardEl.remove(), 250);
    }

    const rid = roomId || bk?.room_id;
    if (rid) {
      const today = new Date().toISOString().slice(0, 10);
      const { data: active } = await sb.from('guest_register')
        .select('booking_id')
        .eq('room_id', rid)
        .lte('check_in', today)
        .gt('check_out', today)
        .neq('is_cancelled', true)
        .neq('verification_status', 'rejected');

      if (!active || !active.length) {
        await sb.from('flats_status').update({
          status: 'Free',
          cleaning_status: 'Dirty'
        }).eq('room_id', rid);
      }
    }

    if (window.fsn?.success) fsn.success('Deleted', `🗑️ Booking for "${guestName || 'Guest'}" removed & vaulted.`);
    else alert(`🗑️ Booking for "${guestName || 'Guest'}" removed & vaulted.`);

    if (window.UHHSODManager && window.UHHSODManager.calculateBalance) window.UHHSODManager.calculateBalance();
    if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
    if (typeof window.renderSmartManageBookings === 'function') {
      await window.renderSmartManageBookings(true);
    } else if (typeof renderManageBookings === 'function') {
      renderManageBookings();
    }
    return true;
  } catch (err) {
    console.error('Delete error:', err);
    if (window.fsn) fsn.error('Error', '❌ Error: ' + (err.message || err));
    else alert('❌ Error: ' + (err.message || err));
    return false;
  }
}
window.delBooking = delBooking;
window.deleteBooking = delBooking;
window.archiveAndSoftDeleteBooking = delBooking;

// ============ PRAVEEN-EXCLUSIVE RESTORE FROM VAULT ============
window.restoreDeletedBooking = async function(bkId) {
  if (!window.isPraveenUser || !window.isPraveenUser()) {
    const msg = '🔒 Access Denied: Only Praveen has permission to view or restore deleted bookings.';
    if (window.fsn) fsn.error('Access Denied', msg);
    else alert(msg);
    return false;
  }

  try {
    // 1. Fetch vault from app_settings
    const { data: vaultRow } = await sb.from('app_settings').select('value').eq('key', 'uh_deleted_bookings_vault').limit(1);
    let vault = [];
    if (vaultRow?.[0]?.value) {
      try { vault = JSON.parse(vaultRow[0].value); } catch(e) {}
    }
    if (!vault.length) {
      try { vault = JSON.parse(localStorage.getItem('uh_deleted_bookings_vault') || '[]'); } catch(e) {}
    }

    const envelope = vault.find(x => x.booking_id === bkId || x.id === bkId);
    if (!envelope || !envelope.booking_data) {
      alert('❌ Deleted booking record not found in recovery vault.');
      return false;
    }

    const gName = envelope.guest_name || envelope.booking_data.guest_name || 'Guest';
    const rId = envelope.room_id || envelope.booking_data.room_id || '';
    if (!confirm(`🔄 Restore booking for "${gName}" (${envelope.booking_id}) at ${rId}?\n\nThis will re-activate the booking on the calendar and all active registers.`)) {
      return false;
    }

    // 2. Check if booking_id already exists in active register
    const { data: existing } = await sb.from('guest_register').select('booking_id').eq('booking_id', envelope.booking_id).limit(1);
    if (existing && existing.length > 0) {
      alert(`⚠️ A booking with ID "${envelope.booking_id}" is already active in the register.`);
      return false;
    }

    // 3. Re-insert booking row
    const { error: insErr } = await sb.from('guest_register').insert(envelope.booking_data);
    if (insErr) throw insErr;

    // 4. Re-insert payments if any
    if (Array.isArray(envelope.payment_data) && envelope.payment_data.length > 0) {
      try {
        await sb.from('payment_history').insert(envelope.payment_data);
      } catch (pErr) {
        console.warn('Payment restore warning:', pErr);
      }
    }

    // 5. Remove restored item from vault and update app_settings
    vault = vault.filter(x => x.booking_id !== envelope.booking_id && x.id !== envelope.id);
    await sb.from('app_settings').upsert({
      key: 'uh_deleted_bookings_vault',
      value: JSON.stringify(vault),
      updated_at: new Date().toISOString()
    }, { onConflict: 'key' });
    try { localStorage.setItem('uh_deleted_bookings_vault', JSON.stringify(vault)); } catch(e) {}

    // 6. Record restore audit action
    if (window.UserActionAudit && typeof window.UserActionAudit.recordAction === 'function') {
      window.UserActionAudit.recordAction('booking_add', {
        bookingId: envelope.booking_id,
        guestName: gName,
        roomId: rId,
        totalAmount: envelope.total_amount,
        notes: 'Restored from Deleted Vault by Praveen'
      });
    }

    // 7. Success toast & UI refresh
    if (window.fsn?.success) fsn.success('Restored!', `✅ "${gName}" booking restored successfully!`);
    else alert(`✅ "${gName}" booking restored successfully!`);

    if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
    if (typeof renderManageBookings === 'function') renderManageBookings();
    if (typeof renderCalendar === 'function') renderCalendar();
    if (typeof window.renderWorkAuditTabContent === 'function') window.renderWorkAuditTabContent();

    // Close vault modal if open
    document.getElementById('deletedVaultModalOverlay')?.remove();
    return true;
  } catch (err) {
    console.error('Restore error:', err);
    alert('❌ Restore failed: ' + err.message);
    return false;
  }
};

// ============ PRAVEEN-EXCLUSIVE TRASH VAULT MODAL ============
window.openDeletedBookingsVaultModal = async function() {
  if (!window.isPraveenUser || !window.isPraveenUser()) {
    alert('🔒 Access Denied: Only Praveen has permission to view the Deleted Bookings Vault.');
    return;
  }

  document.getElementById('deletedVaultModalOverlay')?.remove();

  const overlay = document.createElement('div');
  overlay.id = 'deletedVaultModalOverlay';
  overlay.className = 'modal-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.7);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;z-index:999999;padding:16px;';

  overlay.innerHTML = `
    <div style="background:#FFFFFF;border-radius:16px;box-shadow:0 25px 50px -12px rgba(0,0,0,0.25);width:100%;max-width:850px;max-height:90vh;display:flex;flex-direction:column;overflow:hidden;border:1px solid #E2E8F0;">
      <!-- MODAL HEADER -->
      <div style="padding:16px 20px;background:#0F172A;color:#FFFFFF;display:flex;align-items:center;justify-content:space-between;">
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="font-size:22px;">🗑️</span>
          <div>
            <div style="font-size:16px;font-weight:900;letter-spacing:0.3px;color:#F8FAFC;">Deleted Bookings Recovery Vault</div>
            <div style="font-size:11px;color:#94A3B8;">Praveen Exclusive Recovery Vault · Zero Permanent Data Loss</div>
          </div>
        </div>
        <button type="button" onclick="document.getElementById('deletedVaultModalOverlay')?.remove();" style="background:rgba(255,255,255,0.1);border:none;color:#fff;font-size:18px;width:32px;height:32px;border-radius:8px;cursor:pointer;display:flex;align-items:center;justify-content:center;">✕</button>
      </div>

      <!-- MODAL BODY -->
      <div id="deletedVaultBody" style="padding:20px;overflow-y:auto;flex:1;">
        <div style="text-align:center;padding:30px;color:#64748B;">⏳ Loading vaulted deleted bookings...</div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  try {
    const { data: vaultRow } = await sb.from('app_settings').select('value').eq('key', 'uh_deleted_bookings_vault').limit(1);
    let vault = [];
    if (vaultRow?.[0]?.value) {
      try { vault = JSON.parse(vaultRow[0].value); } catch(e) {}
    }
    if (!vault.length) {
      try { vault = JSON.parse(localStorage.getItem('uh_deleted_bookings_vault') || '[]'); } catch(e) {}
    }

    const bodyEl = document.getElementById('deletedVaultBody');
    if (!bodyEl) return;

    if (!vault.length) {
      bodyEl.innerHTML = `
        <div style="background:#F8FAFC;border:1.5px dashed #CBD5E1;border-radius:14px;padding:48px 20px;text-align:center;">
          <div style="font-size:36px;margin-bottom:10px;">🛡️</div>
          <div style="font-size:16px;font-weight:800;color:#0F172A;">Trash Vault is Clean & Empty</div>
          <div style="font-size:12.5px;color:#64748B;margin-top:6px;max-width:420px;margin-left:auto;margin-right:auto;">
            Whenever any staff or manager deletes a booking, it is instantly vaulted here. You can restore it with 1 click.
          </div>
        </div>
      `;
      return;
    }

    bodyEl.innerHTML = `
      <div style="font-size:12.5px;color:#475569;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;">
        <span>Found <strong>${vault.length}</strong> deleted booking(s) available for restoration:</span>
        <span style="font-size:11px;background:#ECFDF5;color:#047857;border:1px solid #A7F3D0;padding:4px 8px;border-radius:6px;font-weight:700;">Restorable by Praveen</span>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${vault.map(item => {
          const dTime = item.deleted_at ? new Date(item.deleted_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : '-';
          const amt = Number(item.total_amount || 0).toLocaleString('en-IN');
          return `
            <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:14px 16px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
              <div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <strong style="font-size:14.5px;color:#0F172A;">${escapeHtml(item.guest_name || 'Guest')}</strong>
                  <span style="font-family:monospace;font-size:11px;background:#E2E8F0;padding:2px 6px;border-radius:4px;color:#475569;">${item.booking_id}</span>
                  <span style="font-size:11.5px;font-weight:800;color:#059669;">₹${amt}</span>
                </div>
                <div style="font-size:12px;color:#64748B;margin-top:4px;">
                  🏢 Room: <strong>${escapeHtml(item.room_id || '-')}</strong> &middot; 📅 ${item.check_in || '-'} → ${item.check_out || '-'}
                </div>
                <div style="font-size:11px;color:#DC2626;margin-top:4px;">
                  🗑️ Deleted on: <strong>${dTime}</strong> by <strong>${escapeHtml(item.deleted_by_name || 'Staff')}</strong> (${item.deleted_by_role || 'staff'})
                </div>
              </div>
              <div>
                <button type="button" class="btn-sm" onclick="window.restoreDeletedBooking('${item.booking_id}')" style="background:#10B981;color:#fff;border:none;padding:8px 16px;border-radius:8px;font-weight:800;font-size:12.5px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;box-shadow:0 2px 6px rgba(16,185,129,0.3);">
                  🔄 Restore Booking
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  } catch (err) {
    console.error('Vault load error:', err);
    const bodyEl = document.getElementById('deletedVaultBody');
    if (bodyEl) bodyEl.innerHTML = `<div style="color:#DC2626;padding:20px;text-align:center;">Error loading vault: ${err.message}</div>`;
  }
};

// ============ PAYMENT MODAL ============


// ═══ Cash Book: Payment Received By helpers (uses cash_holders + employees) ═══
async function loadReceiveByHolders() {
  if (window._receiveHoldersCache) return window._receiveHoldersCache;
  
  const [{ data: holders }, { data: emps }] = await Promise.all([
    sb.from('cash_holders').select('name, type').eq('is_active', true),
    sb.from('employees').select('name, role').eq('status', 'Active')
  ]);
  
  // Roles that CANNOT receive cash
  const excludeRoles = ['Cleaning Staff', 'Maid', 'Dusting & Bedding'];
  const cashReceivers = (emps || [])
    .filter(e => !excludeRoles.includes(e.role))
    .map(e => e.name);
  
  const owners = (holders || []).filter(h => h.type === 'final').map(h => h.name);
  if (!owners.includes('UHHS-OD')) {
    owners.unshift('UHHS-OD');
  }
  if (!owners.some(o => (o || '').toLowerCase() === 'firoz')) {
    owners.unshift('Firoz');
  }

  window._receiveHoldersCache = {
    owners: owners,
    manager: (holders || []).filter(h => h.type === 'manager').map(h => h.name),
    employees: cashReceivers
  };
  return window._receiveHoldersCache;
}

// ═══ Unified Received By Dropdown (Identical to New Booking time) ═══
window.populateReceivedByDropdown = async function(selectEl, mode, currentVal, customEl) {
  if (!selectEl) return;
  const data = await loadReceiveByHolders();
  const finalHolders = data.owners || [];
  const managers = data.manager || [];
  const receivers = data.employees || [];

  let html = '<option value="">-- Select Receiver --</option>';

  const isOD = (currentVal || '').toUpperCase().includes('OD') || (currentVal || '').toUpperCase().includes('UHHS') || (currentVal || '').toUpperCase().includes('TUHH');
  html += '<optgroup label="🏦 Overdraft Account">';
  html += `<option value="UHHS-OD" ${isOD ? 'selected' : ''}>🏦 TUHH-OD (Direct App / Overdraft)</option>`;
  html += '</optgroup>';

  if (mode === 'Cash') {
    // CASH: Final (Company) + Manager + Staff / Receiver
    if (finalHolders.length) {
      html += '<optgroup label="🏢 Final (Company)">';
      finalHolders.forEach(n => {
        html += `<option value="${n}" ${currentVal === n ? 'selected' : ''}>${n}</option>`;
      });
      html += '</optgroup>';
    }
    if (managers.length) {
      html += '<optgroup label="👨‍💼 Manager">';
      managers.forEach(n => {
        html += `<option value="${n}" ${currentVal === n ? 'selected' : ''}>${n}</option>`;
      });
      html += '</optgroup>';
    }
    if (receivers.length) {
      html += '<optgroup label="👥 Staff / Receiver">';
      receivers.forEach(n => {
        html += `<option value="${n}" ${currentVal === n ? 'selected' : ''}>${n}</option>`;
      });
      html += '</optgroup>';
    }
  } else {
    // UPI / Bank / Airbnb Payout: Company accounts
    if (finalHolders.length) {
      html += '<optgroup label="🏢 Company Accounts">';
      finalHolders.forEach(n => {
        html += `<option value="${n}" ${currentVal === n ? 'selected' : ''}>${n}</option>`;
      });
      html += '</optgroup>';
    }
    if (managers.length || receivers.length) {
      html += '<optgroup label="👥 Staff / Other Accounts">';
      [...managers, ...receivers].forEach(n => {
        html += `<option value="${n}" ${currentVal === n ? 'selected' : ''}>${n}</option>`;
      });
      html += '</optgroup>';
    }
  }

  // Preserve existing value if not in list
  const allKnown = ['UHHS-OD', ...finalHolders, ...managers, ...receivers];
  if (currentVal && !allKnown.includes(currentVal) && currentVal !== '__custom__' && !isOD) {
    html += '<optgroup label="Existing / Other">';
    html += `<option value="${currentVal}" selected>${currentVal}</option>`;
    html += '</optgroup>';
  }

  html += '<option value="__custom__">➕ Add New / Custom Name...</option>';
  selectEl.innerHTML = html;

  if (currentVal) {
    if (isOD) {
      selectEl.value = 'UHHS-OD';
      if (customEl) customEl.style.display = 'none';
    } else {
      selectEl.value = currentVal;
      if (selectEl.value !== currentVal) {
        selectEl.value = '__custom__';
        if (customEl) { customEl.value = currentVal; customEl.style.display = 'block'; }
      } else if (customEl) {
        customEl.style.display = 'none';
      }
    }
  } else if (mode === 'UPI' || mode === 'Bank') {
    if (finalHolders.includes('Firoz')) selectEl.value = 'Firoz';
    else if (finalHolders.length > 0) selectEl.value = finalHolders[0];
    if (customEl) customEl.style.display = 'none';
  } else if (customEl) {
    customEl.style.display = 'none';
  }
};

window.onReceiverDropdownChange = function(selectEl, customInputId) {
  const customEl = document.getElementById(customInputId);
  if (!customEl) return;
  if (selectEl.value === '__custom__') {
    customEl.style.display = 'block';
    customEl.value = '';
    customEl.focus();
  } else {
    customEl.style.display = 'none';
    customEl.value = '';
  }
};

window.getReceiverValue = function(selectId, customInputId) {
  const sel = document.getElementById(selectId);
  if (!sel) return '';
  if (sel.value === '__custom__') {
    return document.getElementById(customInputId)?.value?.trim() || '';
  }
  return sel.value || '';
};

// ═══ Cash Book / Payment Modal helper ═══
window.onPayModeChange = async function() {
  const mode = document.getElementById('payMode')?.value || 'Cash';
  const receivedByEl = document.getElementById('payReceivedBy');
  const custom = document.getElementById('payReceivedByCustom');
  if (!receivedByEl) return;
  let curr = typeof getReceiverValue === 'function' ? getReceiverValue('payReceivedBy', 'payReceivedByCustom') : receivedByEl.value;
  if (mode === 'UPI') {
    // When UPI is selected, auto-default to Firoz
    if (!curr || curr === 'Cash' || curr === 'Shahenshah' || curr === 'Praveen') {
      curr = 'Firoz';
    }
  }
  await window.populateReceivedByDropdown(receivedByEl, mode, curr, custom);
  if (mode === 'UPI' && (!receivedByEl.value || receivedByEl.value === '')) {
    receivedByEl.value = 'Firoz';
  }
};

// ═══ Security Deposit Dropdown Handlers (New & Edit Booking) ═══
window.onSecModeChange = async function() {
  const mode = document.getElementById('secMode')?.value || 'UPI';
  const sel = document.getElementById('secReceivedBy');
  const custom = document.getElementById('secReceivedByCustom');
  const curr = typeof getReceiverValue === 'function' ? getReceiverValue('secReceivedBy', 'secReceivedByCustom') : sel?.value;
  await window.populateReceivedByDropdown(sel, mode, curr, custom);
};

window.onEditSecModeChange = async function() {
  const mode = document.getElementById('eSecMode')?.value || 'UPI';
  const sel = document.getElementById('eSecReceivedBy');
  const custom = document.getElementById('eSecReceivedByCustom');
  const curr = typeof getReceiverValue === 'function' ? getReceiverValue('eSecReceivedBy', 'eSecReceivedByCustom') : sel?.value;
  await window.populateReceivedByDropdown(sel, mode, curr, custom);
};

window.onEditSecRefModeChange = async function() {
  const mode = document.getElementById('eSecRefundMode')?.value || 'UPI';
  const sel = document.getElementById('eSecRefundedBy');
  const custom = document.getElementById('eSecRefundedByCustom');
  const curr = typeof getReceiverValue === 'function' ? getReceiverValue('eSecRefundedBy', 'eSecRefundedByCustom') : sel?.value;
  await window.populateReceivedByDropdown(sel, mode, curr, custom);
};

window.initEditSecDropdowns = function(sec) {
  setTimeout(async () => {
    const mode = document.getElementById('eSecMode')?.value || (sec && sec.mode) || 'Cash';
    await window.populateReceivedByDropdown(document.getElementById('eSecReceivedBy'), mode, sec?.receivedBy || '', document.getElementById('eSecReceivedByCustom'));
    const refMode = document.getElementById('eSecRefundMode')?.value || (sec && sec.refundMode) || 'UPI';
    await window.populateReceivedByDropdown(document.getElementById('eSecRefundedBy'), refMode, sec?.refundedBy || '', document.getElementById('eSecRefundedByCustom'));
  }, 30);
};

function showPaymentModal(bkId) {
  if (window.SESSION?.role === 'caretaker') {
    if (window.fsn) fsn.error('View Only', 'Caretakers payment add/edit nahi kar sakte.');
    return;
  }
  // Build previous due warning for this guest
  const allBks = window._allBookings || [];
  const pm = window._bkPaidMap || {};
  const thisBk = allBks.find(x => x.booking_id === bkId) || {};
  const sameGuest = allBks.filter(x =>
    x.booking_id !== bkId &&
    ((thisBk.phone && x.phone === thisBk.phone) || x.guest_name === thisBk.guest_name)
  );
  const prevDue = sameGuest.reduce((s, x) => {
    const due = (x.total_amount || 0) - (pm[x.booking_id] || 0);
    return s + (due > 0 ? due : 0);
  }, 0);
  const currentDue = (thisBk.total_amount || 0) - (pm[bkId] || 0);
  const totalCollectible = Math.max(currentDue, 0) + prevDue;

  const prevDueHtml = prevDue > 0 ? `
    <div style="background:#FDE8E8;border:1px solid #FCA5A5;border-radius:8px;padding:10px;margin-bottom:12px;font-size:13px;">
      <div style="font-weight:700;color:#DC2626;margin-bottom:4px;">⚠️ Guest has Previous Due!</div>
      <div style="color:#374151;">Current Booking Due: <strong>₹${Math.max(currentDue,0).toLocaleString('en-IN')}</strong></div>
      <div style="color:#DC2626;">Previous Bookings Due: <strong>₹${prevDue.toLocaleString('en-IN')}</strong></div>
      <div style="border-top:1px solid #FCA5A5;margin-top:6px;padding-top:6px;font-weight:700;color:#DC2626;">
        Total Collectible: ₹${totalCollectible.toLocaleString('en-IN')}
      </div>
    </div>` : '';

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };
  modal.innerHTML = `
    <div class="modal-box">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <h2>💰 Add Payment</h2>
      ${prevDueHtml}
      <div class="form-group">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <label style="margin:0;">Amount ₹ *</label>
          ${totalCollectible > 0 ? `<span style="font-size:11px;color:#DC2626;font-weight:700;">Due: ₹${totalCollectible.toLocaleString('en-IN')}</span>` : ''}
        </div>
        <input id="payAmt" type="number" inputmode="numeric" onfocus="this.select()" onwheel="this.blur()" placeholder="Amount" value="${totalCollectible > 0 ? totalCollectible : ''}" />
        ${totalCollectible > 0 ? `
          <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:6px;">
            <button type="button" class="btn-sm" onclick="document.getElementById('payAmt').value=${totalCollectible}" style="padding:2px 7px;font-size:10.5px;font-weight:700;background:#DCFCE7;color:#15803D;border:1px solid #86EFAC;border-radius:4px;cursor:pointer;">✓ Full Due (₹${totalCollectible.toLocaleString('en-IN')})</button>
            <button type="button" class="btn-sm" onclick="document.getElementById('payAmt').value=${Math.round(totalCollectible / 2)}" style="padding:2px 7px;font-size:10.5px;font-weight:700;background:#FFFBEB;color:#3A071E;border:1px solid #FDE68A;border-radius:4px;cursor:pointer;">50% (₹${Math.round(totalCollectible / 2).toLocaleString('en-IN')})</button>
            <button type="button" class="btn-sm" onclick="document.getElementById('payAmt').value=1000" style="padding:2px 7px;font-size:10.5px;font-weight:700;background:#F1F5F9;color:#334155;border:1px solid #CBD5E1;border-radius:4px;cursor:pointer;">₹1,000</button>
            <button type="button" class="btn-sm" onclick="document.getElementById('payAmt').value=2000" style="padding:2px 7px;font-size:10.5px;font-weight:700;background:#F1F5F9;color:#334155;border:1px solid #CBD5E1;border-radius:4px;cursor:pointer;">₹2,000</button>
          </div>
        ` : ''}
      </div>
      <div class="form-group"><label>Mode</label>
        <select id="payMode" onchange="onPayModeChange()">
          <option value="Cash">Cash</option>
          <option value="UPI">UPI</option>
          <option value="Bank">Bank Transfer</option>
          <option value="Airbnb Payout">Airbnb Payout</option>
        </select>
      </div>
      
      <div class="form-group"><label>💰 Received By *</label>
        <select id="payReceivedBy" onchange="if(window.onReceiverDropdownChange) onReceiverDropdownChange(this, 'payReceivedByCustom')" style="width:100%;padding:8px;border-radius:6px;border:1px solid #CBD5E1;">
          <option value="">-- Select who received --</option>
        </select>
        <input id="payReceivedByCustom" type="text" placeholder="Type name..." style="display:none;margin-top:6px;width:100%;padding:8px;border-radius:6px;border:1px solid #CBD5E1;">
      </div>
      
      <div class="form-group"><label>Date</label><input id="payDate" type="date" value="${new Date().toISOString().slice(0, 10)}" /></div>
      <div class="form-group"><label>Notes</label><input id="payNotes" placeholder="Optional" /></div>
      <button onclick="savePaymentModal('${bkId}')" style="width:100%;margin-top:10px;">💾 Save Payment</button>
      <div id="payErr"></div>
    </div>`;
  document.body.appendChild(modal);
  setTimeout(() => window.onPayModeChange(), 100);
}

async function savePaymentModal(bkId) {
  if (window._isSavingPayment) return;
  window._isSavingPayment = true;

  const saveBtn = document.querySelector('button[onclick*="savePaymentModal"]');
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = '⏳ Saving Payment...';
  }

  const receivedByEl = document.getElementById('payReceivedBy');
  let receivedBy = receivedByEl?.value || '';
  if (receivedBy === '__custom__') {
    receivedBy = document.getElementById('payReceivedByCustom')?.value?.trim() || '';
  }
  if (!receivedBy) {
    document.getElementById('payErr').innerHTML = '<div class="error">Please select who received the payment</div>';
    if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = '💾 Save Payment'; }
    window._isSavingPayment = false;
    return;
  }
  
  const amt = parseFloat(document.getElementById('payAmt')?.value) || 0;
  if (amt <= 0) {
    document.getElementById('payErr').innerHTML = '<div class="error">Amount required</div>';
    if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = '💾 Save Payment'; }
    window._isSavingPayment = false;
    return;
  }

  const mode = document.getElementById('payMode')?.value;
  if (mode === "Airbnb Payout") receivedBy = "Firoz";
  if (!receivedBy || receivedBy.trim() === "") receivedBy = "Firoz";
  const payDate = document.getElementById('payDate')?.value;
  const userNotes = document.getElementById('payNotes')?.value?.trim() || null;

  try {
    // 🚨 DUPLICATE PAYMENT CHECK (Check if same amount was already recorded on same date/mode)
    if (!window._paymentConfirmedForDupe) {
      const { data: existingPays } = await sb.from('payment_history')
        .select('id, amount, payment_mode, payment_date')
        .eq('booking_id', bkId)
        .eq('amount', amt)
        .neq('verification_status', 'rejected');

      const sameDayPay = (existingPays || []).find(p => p.payment_date === payDate || p.payment_mode === mode);
      if (sameDayPay) {
        const ok = confirm(
          `⚠️ DUPLICATE PAYMENT WARNING!\n\n` +
          `Booking ID: ${bkId}\n` +
          `Amount: ₹${amt.toLocaleString('en-IN')}\n` +
          `Date: ${payDate}\n` +
          `Mode: ${mode}\n\n` +
          `Is booking ke liye pehle se ₹${amt.toLocaleString('en-IN')} ka payment (${sameDayPay.payment_mode || mode}, ${sameDayPay.payment_date || payDate}) recorded hai!\n\n` +
          `Kya aap sach me duplicate payment add karna chahte hain?`
        );
        if (!ok) {
          if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.textContent = '💾 Save Payment';
          }
          window._isSavingPayment = false;
          return;
        }
      }
    }

    // Get current booking + guest info for auto-distribution
    const { data: currBk } = await sb.from('guest_register')
      .select('total_amount, guest_name, phone, room_id, check_in, check_out, booking_mode, is_review_booking, linked_booking_id').eq('booking_id', bkId).single();

  // 🚨 DUPLICATE BOOKING CHECK — Same room + overlapping dates
  if (currBk && !window._paymentConfirmedForDupe) {
    const { data: sameRoomBks } = await sb.from('guest_register')
      .select('booking_id, guest_name, booking_mode, check_in, check_out, total_amount, is_review_booking, linked_booking_id')
      .eq('room_id', currBk.room_id)
      .neq('booking_id', bkId)
      .lte('check_in', currBk.check_out || currBk.check_in)
      .gte('check_out', currBk.check_in);

    // 🎯 SMART FILTER: Skip warning if same guest (extension/duplicate) or linked booking
    const currGuestNorm = (currBk.guest_name || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const filteredSameRoomBks = (sameRoomBks || []).filter(b => {
      const otherGuestNorm = (b.guest_name || '').trim().toLowerCase().replace(/\s+/g, ' ');
      // Same guest name → obviously same person, no warning needed
      if (otherGuestNorm === currGuestNorm) return false;
      // Linked bookings (review/extension) → no warning
      if (b.linked_booking_id === bkId || currBk.linked_booking_id === b.booking_id) return false;
      // Both marked as review → no warning
      if (b.is_review_booking && currBk.is_review_booking) return false;
      return true; // Different guest → real conflict, show warning
    });

    if (filteredSameRoomBks.length > 0) {
      // Fetch payments for other bookings
      const otherBkIds = filteredSameRoomBks.map(b => b.booking_id);
      const { data: otherPays } = await sb.from('payment_history')
        .select('booking_id, amount').in('booking_id', otherBkIds).neq('verification_status', 'rejected');
      
      const payMap = {};
      (otherPays || []).forEach(p => {
        payMap[p.booking_id] = (payMap[p.booking_id] || 0) + (p.amount || 0);
      });

      // Also current booking's paid amount
      const { data: currPays2 } = await sb.from('payment_history')
        .select('amount').eq('booking_id', bkId).neq('verification_status', 'rejected');
      const currPaidTotal = (currPays2 || []).reduce((s, p) => s + (p.amount || 0), 0);

      const currDue = Math.max((currBk.total_amount || 0) - currPaidTotal, 0);

      // Build warning UI
      const bookingsList = [
        {
          bookingId: bkId,
          name: currBk.guest_name,
          mode: currBk.booking_mode,
          isReview: currBk.is_review_booking,
          total: currBk.total_amount || 0,
          paid: currPaidTotal,
          due: currDue,
          isCurrent: true
        },
        ...filteredSameRoomBks.map(b => {
          const paid = payMap[b.booking_id] || 0;
          return {
            bookingId: b.booking_id,
            name: b.guest_name,
            mode: b.booking_mode,
            isReview: b.is_review_booking,
            total: b.total_amount || 0,
            paid: paid,
            due: Math.max((b.total_amount || 0) - paid, 0),
            isCurrent: false
          };
        })
      ];

      const warningHtml = 
        '<div style="background:#FFF9E6;border:2px solid #FFB800;padding:14px;border-radius:8px;margin-bottom:12px;">' +
          '<div style="font-weight:800;color:#B45309;margin-bottom:8px;font-size:14px;">⚠️ Multiple Bookings for ' + currBk.room_id + '</div>' +
          '<div style="font-size:12px;color:#666;margin-bottom:10px;">Same room mein overlapping dates hain. Confirm karo payment kaunse booking mein add karna hai:</div>' +
          bookingsList.map(b => 
            '<div style="padding:8px;background:' + (b.isCurrent ? '#E6F7FF' : '#fff') + ';border:1px solid ' + (b.isCurrent ? '#1E429F' : '#ddd') + ';border-radius:6px;margin-bottom:6px;cursor:pointer;" onclick="switchPaymentBooking(\'' + b.bookingId + '\',\'' + bkId + '\')">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;">' +
                '<div>' +
                  '<strong>' + b.name + '</strong>' +
                  (b.isReview ? ' <span style="background:#722ED1;color:#fff;padding:2px 6px;border-radius:10px;font-size:10px;">⭐ REVIEW</span>' : '') +
                  ' <span style="background:' + (b.mode === 'Online-Airbnb' ? '#FF385C' : '#6C5CE0') + ';color:#fff;padding:2px 8px;border-radius:10px;font-size:10px;font-weight:700;">' + (b.mode === 'Online-Airbnb' ? '🌐 Airbnb' : '🏠 Direct') + '</span>' +
                  (b.isCurrent ? ' <span style="color:#1E429F;font-weight:700;font-size:11px;">← Selected</span>' : '') +
                '</div>' +
              '</div>' +
              '<div style="font-size:11px;color:#666;margin-top:4px;">' +
                'Total: ₹' + b.total.toLocaleString('en-IN') + 
                ' · Paid: ₹' + b.paid.toLocaleString('en-IN') + 
                ' · <strong style="color:' + (b.due > 0 ? '#DC2626' : '#059669') + ';">Due: ₹' + b.due.toLocaleString('en-IN') + '</strong>' +
              '</div>' +
            '</div>'
          ).join('') +
          '<div style="display:flex;gap:8px;margin-top:10px;">' +
            '<button onclick="proceedPaymentAnyway(\'' + bkId + '\')" style="flex:1;background:#059669;color:#fff;padding:8px;border:none;border-radius:6px;cursor:pointer;font-weight:700;">✅ Confirm & Save Payment</button>' +
            '<button onclick="cancelPayment()" style="flex:1;background:#DC2626;color:#fff;padding:8px;border:none;border-radius:6px;cursor:pointer;">❌ Cancel</button>' +
          '</div>' +
        '</div>';

      document.getElementById('payErr').innerHTML = warningHtml;
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = '💾 Save Payment';
      }
      window._isSavingPayment = false;
      return;
    }
  }

  // Reset flag
  window._paymentConfirmedForDupe = false;

  const { data: currBk2 } = await sb.from('guest_register')
    .select('total_amount, guest_name, phone').eq('booking_id', bkId).single();
  const { data: currPays } = await sb.from('payment_history').select('amount, verification_status').eq('booking_id', bkId).neq('verification_status', 'rejected');
  const currPaid = (currPays || []).reduce((s, p) => s + (p.amount || 0), 0);
  const currTotal = currBk2?.total_amount || currBk?.total_amount || 0;
  const currRemaining = Math.max(currTotal - currPaid, 0); // how much still due on current

  let paymentForCurrent = amt;
  let overflow = 0;

  // If payment exceeds current due -> auto-distribute overflow to oldest unpaid booking
  if (amt > currRemaining && currRemaining >= 0) {
    paymentForCurrent = currRemaining;
    overflow = amt - currRemaining;
  }

  // Step 1: Insert current booking payment (only up to remaining)
  if (paymentForCurrent > 0) {
    const payPayload = {
      booking_id: bkId, amount: paymentForCurrent,
      payment_mode: mode,
      received_by: receivedBy,
      handover_status: (mode === "Cash" && !["Firoz","Shahenshah"].includes(receivedBy)) ? "in_hand" : "handed_over",
      payment_date: payDate,
      paid_at: new Date().toISOString(),
      notes: userNotes,
      created_by: SESSION.userId,
      ...approvalMeta()
    };
    const res = window.safeDbInsert ? await window.safeDbInsert('payment_history', payPayload) : await sb.from('payment_history').insert(payPayload);
    if (res.error) {
      document.getElementById('payErr').innerHTML = `<div class="error">${res.error.message}</div>`;
      if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = '💾 Save Payment'; }
      window._isSavingPayment = false;
      return;
    }
    await recalcPaymentStatus(bkId);

    // 📋 Audit log for Developer
    if (window.UserActionAudit && typeof window.UserActionAudit.recordAction === 'function') {
      window.UserActionAudit.recordAction('payment_add', {
        bookingId: bkId,
        guestName: currBk2?.guest_name || currBk?.guest_name || 'Guest',
        amount: amt,
        mode: mode,
        receivedBy: receivedBy,
        paymentDate: payDate,
        notes: userNotes
      });
    }
  }

  // Step 2: Distribute overflow to previous unpaid bookings (oldest first)
  let distributed = [];
  let remainingOverflow = overflow;

  if (overflow > 0 && currBk) {
    // Find same guest's other bookings with due > 0, oldest first
    const { data: otherBks } = await sb.from('guest_register')
      .select('booking_id, total_amount, check_in, guest_name, phone, rooms(unit_no,nickname)')
      .neq('booking_id', bkId)
      .or(`phone.eq.${currBk.phone || 'xxx'},guest_name.eq.${currBk.guest_name}`)
      .order('check_in', { ascending: true });

    for (const ob of (otherBks || [])) {
      if (remainingOverflow <= 0) break;
      const { data: obPays } = await sb.from('payment_history').select('amount, verification_status').eq('booking_id', ob.booking_id).neq('verification_status', 'rejected');
      const obPaid = (obPays || []).reduce((s, p) => s + (p.amount || 0), 0);
      const obDue = Math.max((ob.total_amount || 0) - obPaid, 0);
      if (obDue <= 0) continue;

      const toApply = Math.min(remainingOverflow, obDue);
      const distPayload = {
        booking_id: ob.booking_id,
        amount: toApply,
        payment_mode: mode,
        payment_date: payDate,
        paid_at: new Date().toISOString(),
        received_by: receivedBy || "Firoz", handover_status: (mode === "Cash" && !["Firoz","Shahenshah"].includes(receivedBy)) ? "in_hand" : "handed_over",
        notes: (userNotes ? userNotes + ' | ' : '') + `Auto-adjusted from booking ${bkId}`,
        created_by: SESSION.userId,
        ...approvalMeta()
      };
      const distRes = window.safeDbInsert ? await window.safeDbInsert('payment_history', distPayload) : await sb.from('payment_history').insert(distPayload);
      if (!distRes.error) {
        await recalcPaymentStatus(ob.booking_id);
        distributed.push({
          bkId: ob.booking_id,
          amount: toApply,
          room: propLabel(ob.rooms) || ob.booking_id,
          date: ob.check_in
        });
        remainingOverflow -= toApply;
      }
    }
  }

  // If any overflow left uncovered, add as advance/extra on current
  if (remainingOverflow > 0) {
    const extraPayload = {
      booking_id: bkId, amount: remainingOverflow,
      payment_mode: mode,
      payment_date: payDate,
      paid_at: new Date().toISOString(),
      notes: (userNotes ? userNotes + ' | ' : '') + 'Advance / extra payment',
      received_by: receivedBy || "Firoz", handover_status: (mode === "Cash" && !["Firoz","Shahenshah"].includes(receivedBy)) ? "in_hand" : "handed_over",
      created_by: SESSION.userId,
      ...approvalMeta()
    };
    const extraRes = window.safeDbInsert ? await window.safeDbInsert('payment_history', extraPayload) : await sb.from('payment_history').insert(extraPayload);
    if (!extraRes.error) await recalcPaymentStatus(bkId);
  }

  window._isSavingPayment = false;
  document.querySelector('.modal-overlay')?.remove();

  // Show distribution summary
  if (distributed.length > 0) {
    const distMsg = distributed.map(d =>
      `• ₹${d.amount.toLocaleString('en-IN')} → ${d.room} (${d.date})`
    ).join('\n');
    if (window.fsn) {
      fsn.success('Payment Auto-Distributed',
        `₹${paymentForCurrent.toLocaleString('en-IN')} on current booking\n` +
        `${distMsg}` +
        (remainingOverflow > 0 ? `\n• ₹${remainingOverflow.toLocaleString('en-IN')} → Advance` : '')
      );
    }
  }

  if (window.UHHSODManager && window.UHHSODManager.calculateBalance) window.UHHSODManager.calculateBalance();
  try {
    window.notifications?.sendEventPush?.({
      title: `💰 Payment Received: ₹${Number(totalPaying || 0).toLocaleString('en-IN')}`,
      body: `${mode || 'Payment'} • ${receivedBy || 'Firoz'} • Booking ${bkId}`,
      category: 'payment',
      ownerOnly: true,
      page: 'bookings',
      entityId: bkId,
      entityType: 'payment',
      tag: `pay-${bkId}-${Math.round(totalPaying || 0)}`
    });
  } catch (e) {}
  if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
  if (document.getElementById('editBkErr')) editBooking(bkId);
  else renderManageBookings();
  } catch (err) {
    if (window.fsn) fsn.error('Error', err.message);
    else alert('Error: ' + err.message);
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = '💾 Save Payment';
    }
  } finally {
    window._isSavingPayment = false;
  }
}

async function addPaymentWithDate(bkId) { showPaymentModal(bkId); }

async function editPayment(payId, bkId) {
  const { data: pay } = await sb.from('payment_history').select('*').eq('id', payId).single();
  if (!pay) { fsn.error('Error', 'Not found'); return; }

  let cleanNotes = (pay.notes || '')
    .replace(/\s*\([^\)]*Received by:[^\)]*\)/gi, '')
    .replace(/\s*\[[^\]]*Received By:[^\]]*\]/gi, '')
    .trim();

  let existingReceiver = pay.received_by || '';
  if (!existingReceiver) {
    const m = (pay.notes || '').match(/\(Received by:\s*([^\)]+)\)/i);
    if (m) existingReceiver = m[1].trim();
  }

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };
  modal.innerHTML = `
    <div class="modal-box">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <h2>✏️ Edit Payment</h2>
      <div class="form-group"><label>Amount ₹</label><input id="editPayAmt" type="number" inputmode="numeric" onfocus="this.select()" onwheel="this.blur()" value="${pay.amount}" /></div>
      <div class="form-group"><label>Mode</label>
        <select id="editPayMode" onchange="onEditPayModeChange()">
          <option value="Cash" ${pay.payment_mode === 'Cash' ? 'selected' : ''}>Cash</option>
          <option value="UPI" ${pay.payment_mode === 'UPI' ? 'selected' : ''}>UPI</option>
          <option value="Bank" ${pay.payment_mode === 'Bank' ? 'selected' : ''}>Bank</option>
          <option value="Airbnb Payout" ${pay.payment_mode === 'Airbnb Payout' ? 'selected' : ''}>Airbnb Payout</option>
        </select>
      </div>
      <div class="form-group">
        <label id="editReceivedByLabel">💰 Received By *</label>
        <select id="editPayReceivedBy" onchange="onEditReceivedByChange()">
          <option value="">-- Select --</option>
        </select>
        <input id="editPayReceivedByCustom" type="text" placeholder="Enter new name..." 
               style="display:none;margin-top:6px;" />
        <button type="button" onclick="quickAddCashHolder().then(()=>onEditPayModeChange())" 
                style="margin-top:6px;padding:8px;background:#f0f0f0;border:1px dashed #999;border-radius:8px;cursor:pointer;width:100%;font-size:12px;">
          ➕ Add New Receiver
        </button>
      </div>
      <div class="form-group"><label>Date</label><input id="editPayDate" type="date" value="${pay.payment_date || ''}" /></div>
      <div class="form-group"><label>Notes</label><input id="editPayNotes" value="${cleanNotes}" /></div>
      <button onclick="saveEditPayment(${payId},'${bkId}')" style="width:100%;margin-top:10px;">💾 Update</button>
    </div>`;
  document.body.appendChild(modal);
  // Pre-populate received_by dropdown
  setTimeout(async () => {
    await window.onEditPayModeChange(existingReceiver);
  }, 100);
}

async function saveEditPayment(payId, bkId) {
  // Get received_by (dropdown or custom)
  const dropdown = document.getElementById('editPayReceivedBy');
  let receivedBy = dropdown?.value || '';
  if (receivedBy === '__custom__') {
    receivedBy = document.getElementById('editPayReceivedByCustom')?.value?.trim() || '';
  }
  
  const amount = parseFloat(document.getElementById('editPayAmt')?.value) || 0;
  const mode = document.getElementById('editPayMode')?.value;
  
  // Validation
  if (amount > 0 && !receivedBy) {
    alert('⚠️ Please select who received the payment!');
    document.getElementById('editPayReceivedBy')?.focus();
    return;
  }
  
  const handoverStatus = (mode === 'Cash' && !['Firoz','Shahenshah'].includes(receivedBy)) ? 'in_hand' : 'handed_over';
  let rawNotes = (document.getElementById('editPayNotes')?.value || '').trim();
  rawNotes = rawNotes.replace(/\s*\([^\)]*Received by:[^\)]*\)/gi, '').replace(/\s*\[[^\]]*Received By:[^\]]*\]/gi, '').trim();
  const finalNotes = (receivedBy && receivedBy !== 'UHHS-OD')
    ? (rawNotes ? `${rawNotes} (Received by: ${receivedBy})` : `(Received by: ${receivedBy})`)
    : (rawNotes || null);
  
  const payPatch = {
    amount: amount,
    payment_mode: mode,
    payment_date: document.getElementById('editPayDate')?.value || null,
    notes: finalNotes,
    received_by: receivedBy || null,
    handover_status: handoverStatus
  };
  Object.assign(payPatch, approvalUpdateMeta());
  await sb.from('payment_history').update(payPatch).eq('id', payId);
  await recalcPaymentStatus(bkId);
  document.querySelector('.modal-overlay')?.remove();
  if (window._sbkState && window._sbkState.cachedPaidMap) {
    delete window._sbkState.cachedPaidMap[bkId];
  }
  if (typeof window.openBookingDrawer === 'function' && (window._currentDrawerBookingId === bkId || document.getElementById('sbkDrawerContainer'))) {
    await window.openBookingDrawer(bkId);
  } else if (document.getElementById('editBkErr')) {
    editBooking(bkId);
  } else if (typeof renderManageBookings === 'function') {
    renderManageBookings();
  }
}

async function delPayment(payId, bkId) {
  if (!confirm('⚠️ Are you sure you want to delete this payment record?\n\nThis will remove the payment, update the balance due, and remove it from any UHHS-OD accounts.')) return;
  await sb.from('payment_history').delete().eq('id', payId);
  await recalcPaymentStatus(bkId);
  if (window.UHHSODManager && window.UHHSODManager.calculateBalance) window.UHHSODManager.calculateBalance();
  try {
    window.notifications?.sendEventPush?.({
      title: `💰 Payment Received: ₹${Number(totalPaying || 0).toLocaleString('en-IN')}`,
      body: `${mode || 'Payment'} • ${receivedBy || 'Firoz'} • Booking ${bkId}`,
      category: 'payment',
      ownerOnly: true,
      page: 'bookings',
      entityId: bkId,
      entityType: 'payment',
      tag: `pay-${bkId}-${Math.round(totalPaying || 0)}`
    });
  } catch (e) {}
  if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
  if (window._sbkState && window._sbkState.cachedPaidMap) {
    delete window._sbkState.cachedPaidMap[bkId];
  }
  if (typeof window.openBookingDrawer === 'function' && (window._currentDrawerBookingId === bkId || document.getElementById('sbkDrawerContainer'))) {
    await window.openBookingDrawer(bkId);
  } else if (document.getElementById('editBkErr')) {
    editBooking(bkId);
  } else if (typeof renderManageBookings === 'function') {
    renderManageBookings();
  }
}
window.editPayment = editPayment;
window.delPayment = delPayment;

async function markFullyPaid(bkId) {
  const { data: b } = await sb.from('guest_register').select('total_amount').eq('booking_id', bkId).single();
  const { data: p } = await sb.from('payment_history').select('amount, verification_status').eq('booking_id', bkId).neq('verification_status', 'rejected');
  const paid = (p || []).reduce((s, x) => s + (x.amount || 0), 0);
  const bal = (b?.total_amount || 0) - paid;
  if (bal <= 0) { fsn.info('Info', 'Already paid'); return; }
  showPaymentModal(bkId);
}

async function recalcPaymentStatus(bkId) {
  const { data: b } = await sb.from('guest_register').select('total_amount').eq('booking_id', bkId).single();
  const { data: p } = await sb.from('payment_history').select('amount, verification_status').eq('booking_id', bkId).neq('verification_status', 'rejected');
  const paid = (p || []).reduce((s, x) => s + (x.amount || 0), 0);
  const st = paid >= (b?.total_amount || 0) && b?.total_amount > 0 ? 'Paid' : (paid > 0 ? 'Partial' : 'Unpaid');
  await sb.from('guest_register').update({ payment_status: st }).eq('booking_id', bkId);
}

function onPeriodChg() {
  SESSION.bookingPeriod = document.getElementById('fPeriod')?.value || '';
  renderManageBookings();
}


// ============ EXPORT FILTERED BOOKINGS TO PDF ============
async function exportBookingsPDF() {
  // Get current filtered bookings from displayed table
  const rows = document.querySelectorAll('.table-wrap table tbody tr');
  if (!rows.length) { fsn.info('Info', 'No bookings to export'); return; }

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-IN');
  const filterInfo = [];

  const period = SESSION.bookingPeriod || '';
  const payFilter = SESSION.bookingPayFilter || '';
  const mode = SESSION.bookingFilter || '';
  const prop = SESSION.bookingPropFilter || '';
  const search = SESSION.bookingSearch || '';

  if (period) filterInfo.push(`Period: ${period}`);
  if (payFilter) filterInfo.push(`Payment: ${payFilter}`);
  if (mode && mode !== 'All') filterInfo.push(`Mode: ${mode}`);
  if (prop) filterInfo.push(`Property: ${prop}`);
  if (search) filterInfo.push(`Search: ${search}`);

  // Build print HTML
  let tableRows = '';
  let totalDue = 0, totalAmount = 0, totalPaid = 0;

  rows.forEach(tr => {
    const cells = tr.querySelectorAll('td');
    if (cells.length < 8) return;

    const guest = cells[1]?.innerText?.trim() || '';
    const property = cells[2]?.innerText?.trim() || '';
    const mode2 = cells[3]?.innerText?.trim() || '';
    const checkIn = cells[4]?.innerText?.trim() || '';
    const checkOut = cells[5]?.innerText?.trim() || '';
    const total = cells[7]?.innerText?.trim() || '';
    const paid = cells[8]?.innerText?.trim() || '';
    const due = cells[9]?.innerText?.trim() || '';

    // Parse amounts
    const totalNum = parseFloat(total.replace(/[₹,]/g, '')) || 0;
    const paidNum = parseFloat(paid.replace(/[₹,]/g, '')) || 0;
    const dueNum = parseFloat(due.replace(/[₹,]/g, '')) || 0;

    totalAmount += totalNum;
    totalPaid += paidNum;
    totalDue += dueNum;

    tableRows += `
      <tr>
        <td>${guest}</td>
        <td>${property}</td>
        <td>${mode2}</td>
        <td>${checkIn}</td>
        <td>${checkOut}</td>
        <td style="text-align:right;">${total}</td>
        <td style="text-align:right;color:#0A7D1A;">${paid}</td>
        <td style="text-align:right;color:#FF385C;font-weight:700;">${due}</td>
      </tr>`;
  });

  const todayIso = new Date().toISOString().slice(0, 10);
  const propClean = prop ? '_' + String(prop).replace(/[\/\\:*?"<>|]/g, '-').replace(/\s+/g, '_') : '';
  const periodClean = (!propClean && period) ? '_' + String(period).replace(/[\/\\:*?"<>|]/g, '-').replace(/\s+/g, '_') : '';
  const pdfDocTitle = `TUHH_Bookings_Report${propClean || periodClean}_${todayIso}`;

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${pdfDocTitle}</title>
  <style>
    @page { size: A4; margin: 0; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #222; margin: 0; padding: 12mm 15mm; }
    .header { background: linear-gradient(135deg,#FF385C,#E00B41); color: #fff; padding: 20px; border-radius: 12px; margin-bottom: 20px; }
    .header h1 { margin: 0 0 6px 0; font-size: 22px; }
    .header .meta { font-size: 13px; opacity: 0.9; }
    .filters { background: #FEF3C7; padding: 12px 16px; border-radius: 8px; margin-bottom: 16px; font-size: 12px; }
    .filters strong { color: #B45309; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { background: #222; color: #fff; padding: 10px 8px; text-align: left; font-weight: 700; }
    td { padding: 8px; border-bottom: 1px solid #EBEBEB; }
    tr:nth-child(even) { background: #FAFAFA; }
    .totals { margin-top: 20px; background: #F7F7F7; padding: 16px; border-radius: 8px; display: flex; justify-content: space-around; }
    .totals div { text-align: center; }
    .totals .label { font-size: 11px; color: #717171; text-transform: uppercase; letter-spacing: 1px; }
    .totals .value { font-size: 20px; font-weight: 800; margin-top: 4px; }
    @media print {
      body { padding: 8mm 10mm; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>📅 Bookings Report</h1>
    <div class="meta">${BRAND} · Generated ${dateStr}</div>
  </div>

  ${filterInfo.length ? `
  <div class="filters">
    <strong>🔍 Filters Applied:</strong> ${filterInfo.join(' | ')}
  </div>
  ` : ''}

  <table>
    <thead>
      <tr>
        <th>Guest</th>
        <th>Property</th>
        <th>Mode</th>
        <th>Check-in</th>
        <th>Check-out</th>
        <th style="text-align:right;">Total</th>
        <th style="text-align:right;">Paid</th>
        <th style="text-align:right;">Due</th>
      </tr>
    </thead>
    <tbody>
      ${tableRows}
    </tbody>
  </table>

  <div class="totals">
    <div>
      <div class="label">Total Bookings</div>
      <div class="value">${rows.length}</div>
    </div>
    <div>
      <div class="label">Total Amount</div>
      <div class="value">₹${totalAmount.toLocaleString('en-IN')}</div>
    </div>
    <div>
      <div class="label">Total Paid</div>
      <div class="value" style="color:#0A7D1A;">₹${totalPaid.toLocaleString('en-IN')}</div>
    </div>
    <div>
      <div class="label">Total Due</div>
      <div class="value" style="color:#FF385C;">₹${totalDue.toLocaleString('en-IN')}</div>
    </div>
  </div>

  ${window.getOfficialReportFooterHTML ? window.getOfficialReportFooterHTML(dateStr) : `
    <div class="footer" style="margin-top:28px;text-align:center;font-size:11px;color:#717171;border-top:1px solid #EBEBEB;padding-top:12px;">
      <strong>${window.COMPANY_LEGAL_NAME || BRAND}</strong><br>
      Developed by Praveen Singh
    </div>
  `}

  <div class="no-print" style="text-align:center;margin-top:20px;">
    <button onclick="window.print()" style="padding:12px 32px;background:#FF385C;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;font-size:15px;">🖨️ Print / Save as PDF</button>
  </div>

  <script>
    setTimeout(() => window.print(), 500);
  </script>
</body>
</html>`;

  if (typeof window.printDocumentHTML === 'function') {
    window.printDocumentHTML(html, pdfDocTitle);
  } else {
    const win = window.open('', '_blank');
    if (win) {
      win.document.title = pdfDocTitle;
      win.document.write(html);
      win.document.close();
    }
  }
}

// ============ EXPORT FILTERED BOOKINGS TO CSV / EXCEL ============
async function exportBookingsCSV() {
  const rows = document.querySelectorAll('.table-wrap table tbody tr');
  if (!rows.length) { 
    if (window.fsn) fsn.info('Info', 'No bookings to export'); 
    else alert('No bookings to export');
    return; 
  }

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-IN');
  const todayIso = now.toISOString().slice(0, 10);
  const period = SESSION.bookingPeriod || '';
  const payFilter = SESSION.bookingPayFilter || '';
  const mode = SESSION.bookingFilter || '';
  const prop = SESSION.bookingPropFilter || '';
  const search = SESSION.bookingSearch || '';

  let csv = `THE UNIQUE HAVEN HOMES PRIVATE LIMITED - BOOKINGS REPORT\n`;
  csv += `Generated On,"${dateStr} ${now.toLocaleTimeString('en-IN')}"\n`;
  if (prop) csv += `Property Filter,"${prop}"\n`;
  if (period) csv += `Period Filter,"${period}"\n`;
  if (payFilter) csv += `Payment Filter,"${payFilter}"\n`;
  if (mode && mode !== 'All') csv += `Mode Filter,"${mode}"\n`;
  if (search) csv += `Search Query,"${search.replace(/"/g, '""')}"\n`;
  csv += `\n`;

  csv += `#,Guest Name,Property / Room,Booking Mode,Check-In,Check-Out,Booking ID / Code,Total Amount (INR),Paid Amount (INR),Balance Due (INR)\n`;

  let totalDue = 0, totalAmount = 0, totalPaid = 0;
  let count = 0;

  rows.forEach(tr => {
    const cells = tr.querySelectorAll('td');
    if (cells.length < 8) return;

    count++;
    const guest = (cells[1]?.innerText?.trim() || '').replace(/\n+/g, ' ').replace(/"/g, '""');
    const property = (cells[2]?.innerText?.trim() || '').replace(/\n+/g, ' ').replace(/"/g, '""');
    const modeVal = (cells[3]?.innerText?.trim() || '').replace(/\n+/g, ' ').replace(/"/g, '""');
    const checkIn = (cells[4]?.innerText?.trim() || '').replace(/\n+/g, ' ');
    const checkOut = (cells[5]?.innerText?.trim() || '').replace(/\n+/g, ' ');
    const idVal = (cells[6]?.innerText?.trim() || '').replace(/\n+/g, ' ').replace(/"/g, '""');
    const total = cells[7]?.innerText?.trim() || '';
    const paid = cells[8]?.innerText?.trim() || '';
    const due = cells[9]?.innerText?.trim() || '';

    const totalNum = parseFloat(total.replace(/[₹,]/g, '')) || 0;
    const paidNum = parseFloat(paid.replace(/[₹,]/g, '')) || 0;
    const dueNum = parseFloat(due.replace(/[₹,]/g, '')) || 0;

    totalAmount += totalNum;
    totalPaid += paidNum;
    totalDue += dueNum;

    csv += `${count},"${guest}","${property}","${modeVal}","${checkIn}","${checkOut}","${idVal}",${totalNum},${paidNum},${dueNum}\n`;
  });

  csv += `\nTotal (${count} Bookings),,,,,,"Totals:",${totalAmount},${totalPaid},${totalDue}\n`;
  csv += `\n"THE UNIQUE HAVEN HOMES PRIVATE LIMITED"\n"CIN: U55101UP2024PTC202863 · uniquehavenhomesstay.com"\n`;

  const fileName = `Bookings_Report_${prop ? String(prop).replace(/[\/\\:*?"<>|]/g, '-') + '_' : ''}${todayIso}.csv`;
  if (typeof window.exportCSV === 'function') {
    window.exportCSV(csv, fileName);
  } else if (typeof window.downloadExportFile === 'function') {
    window.downloadExportFile(csv, fileName, 'text/csv;charset=utf-8');
  }
}
window.exportBookingsCSV = exportBookingsCSV;


// ============ CROP MODAL ============
function openCropModal(file, callback) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.style.zIndex = '10000';

  modal.innerHTML = `
    <div class="modal-box" style="max-width:700px;padding:16px;">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <h2>✂️ Crop Image</h2>
      <div style="font-size:12px;color:var(--muted);margin-bottom:8px;">
        Drag corners to select area. Click Save when done.
      </div>

      <div style="position:relative;overflow:hidden;background:#000;border-radius:8px;">
        <canvas id="cropCanvas" style="display:block;max-width:100%;cursor:crosshair;"></canvas>
        <div id="cropOverlay" style="position:absolute;border:2px dashed #FF385C;background:rgba(255,56,92,0.15);pointer-events:none;display:none;"></div>
      </div>

      <div class="btn-row" style="margin-top:12px;justify-content:center;">
        <button class="btn-sm" onclick="applyCrop()" style="background:#00A699;">✂️ Apply Crop</button>
        <button class="btn-sm outline" onclick="resetCrop()">↻ Reset</button>
        <button class="btn-sm" onclick="saveCroppedImage()" style="background:#FF385C;">💾 Save</button>
        <button class="btn-sm secondary" onclick="skipCrop()">⏭️ Use Original</button>
      </div>

      <div id="cropInfo" style="font-size:11px;color:var(--muted);margin-top:6px;text-align:center;"></div>
    </div>
  `;
  document.body.appendChild(modal);

  const canvas = document.getElementById('cropCanvas');
  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('cropOverlay');
  const info = document.getElementById('cropInfo');

  const img = new Image();
  img.onload = () => {
    // Fit image to max 600px width
    const maxW = 600;
    const scale = Math.min(1, maxW / img.width);
    canvas.width = img.width * scale;
    canvas.height = img.height * scale;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    info.innerHTML = `Original: ${img.width}×${img.height} · Displayed: ${Math.round(canvas.width)}×${Math.round(canvas.height)}`;

    window._cropData = {
      img, canvas, ctx, scale,
      originalFile: file,
      callback,
      selection: null,
      startX: 0, startY: 0,
      isDragging: false
    };

    // Mouse events
    canvas.onmousedown = startCropSelect;
    canvas.onmousemove = updateCropSelect;
    canvas.onmouseup = endCropSelect;
    canvas.ontouchstart = e => { e.preventDefault(); startCropSelect(e.touches[0]); };
    canvas.ontouchmove = e => { e.preventDefault(); updateCropSelect(e.touches[0]); };
    canvas.ontouchend = e => { e.preventDefault(); endCropSelect(); };
  };
  img.src = URL.createObjectURL(file);
}

function startCropSelect(e) {
  const cd = window._cropData;
  if (!cd) return;
  const rect = cd.canvas.getBoundingClientRect();
  // Scale from displayed size to canvas actual size
  const scaleX = cd.canvas.width / rect.width;
  const scaleY = cd.canvas.height / rect.height;
  cd.startX = (e.clientX - rect.left) * scaleX;
  cd.startY = (e.clientY - rect.top) * scaleY;
  cd.dispScaleX = scaleX;
  cd.dispScaleY = scaleY;
  cd.isDragging = true;
}

function updateCropSelect(e) {
  const cd = window._cropData;
  if (!cd || !cd.isDragging) return;
  const rect = cd.canvas.getBoundingClientRect();
  const scaleX = cd.canvas.width / rect.width;
  const scaleY = cd.canvas.height / rect.height;

  // Coordinates in canvas natural space
  const x = (e.clientX - rect.left) * scaleX;
  const y = (e.clientY - rect.top) * scaleY;

  const overlay = document.getElementById('cropOverlay');
  const canvas = cd.canvas;

  const left = Math.min(cd.startX, x);
  const top = Math.min(cd.startY, y);
  const width = Math.abs(x - cd.startX);
  const height = Math.abs(y - cd.startY);

  cd.selection = { x: left, y: top, w: width, h: height };

  // Overlay in DISPLAYED coordinates (divide by scale)
  overlay.style.display = 'block';
  overlay.style.left = (canvas.offsetLeft + left / scaleX) + 'px';
  overlay.style.top = (canvas.offsetTop + top / scaleY) + 'px';
  overlay.style.width = (width / scaleX) + 'px';
  overlay.style.height = (height / scaleY) + 'px';

  document.getElementById('cropInfo').innerHTML =
    `Selection: ${Math.round(width)}×${Math.round(height)}px`;
}

function endCropSelect() {
  const cd = window._cropData;
  if (cd) cd.isDragging = false;
}

function applyCrop() {
  const cd = window._cropData;
  if (!cd || !cd.selection || cd.selection.w < 10 || cd.selection.h < 10) {
    fsn.info('Info', 'Please select an area first (drag on image)');
    return;
  }
  const { canvas, ctx, img, scale, selection } = cd;
  // Get cropped area
  const sx = selection.x / scale;
  const sy = selection.y / scale;
  const sw = selection.w / scale;
  const sh = selection.h / scale;

  // Draw cropped image
  canvas.width = selection.w;
  canvas.height = selection.h;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, selection.w, selection.h);

  cd.selection = null;
  document.getElementById('cropOverlay').style.display = 'none';
  document.getElementById('cropInfo').innerHTML = `✅ Cropped to ${Math.round(canvas.width)}×${Math.round(canvas.height)}`;
}

function resetCrop() {
  const cd = window._cropData;
  if (!cd) return;
  const { img } = cd;
  const maxW = 600;
  const scale = Math.min(1, maxW / img.width);
  cd.canvas.width = img.width * scale;
  cd.canvas.height = img.height * scale;
  cd.scale = scale;
  cd.ctx.drawImage(img, 0, 0, cd.canvas.width, cd.canvas.height);
  cd.selection = null;
  document.getElementById('cropOverlay').style.display = 'none';
  document.getElementById('cropInfo').innerHTML = `Reset · ${img.width}×${img.height}`;
}

function saveCroppedImage() {
  const cd = window._cropData;
  if (!cd) return;
  cd.canvas.toBlob(blob => {
    const croppedFile = new File([blob], cd.originalFile.name, {
      type: 'image/jpeg',
      lastModified: Date.now()
    });
    cd.callback(croppedFile);
    document.querySelector('.modal-overlay').remove();
    window._cropData = null;
  }, 'image/jpeg', 0.9);
}

function skipCrop() {
  const cd = window._cropData;
  if (!cd) return;
  cd.callback(cd.originalFile);
  document.querySelector('.modal-overlay').remove();
  window._cropData = null;
}


async function deleteVehiclePhoto(bkId, path) {
  if (!confirm('Delete vehicle photo?')) return;
  try {
    await sb.storage.from('id-proofs').remove([path]);
    await sb.from('guest_register').update({ vehicle_photo_path: null }).eq('booking_id', bkId);
    fsn.success('Success', '✅ Vehicle photo deleted');
    editBooking(bkId);
  } catch (e) {
    fsn.error('Error', '❌ ' + e.message);
  }
}

function onEditVehiclePick(input) {
  if (!input.files || !input.files[0]) return;
  openCropModal(input.files[0], (croppedFile) => {
    const dt = new DataTransfer();
    dt.items.add(croppedFile);
    input.files = dt.files;
    const url = URL.createObjectURL(croppedFile);
    const sizeMB = (croppedFile.size / 1024 / 1024).toFixed(1);
    document.getElementById('vehiclePhotoPreview').innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;padding:8px;background:#f0fff4;border-radius:8px;border:1.5px solid var(--green);margin:6px 0;">
        <img src="${url}" style="width:70px;height:50px;object-fit:cover;border-radius:6px;" />
        <div style="flex:1;">
          <div style="font-size:12px;color:var(--green);font-weight:700;">✅ New Photo Ready</div>
          <div style="font-size:10px;color:var(--muted);">${sizeMB} MB · Save to upload</div>
        </div>
        <button type="button" class="btn-sm danger" style="padding:4px 10px;font-size:11px;"
          onclick="document.getElementById('vehiclePhotoCam').value='';document.getElementById('vehiclePhotoGal').value='';document.getElementById('vehiclePhotoPreview').innerHTML='';">🗑️</button>
      </div>`;
  });
}

// Fix updateBooking to use new input IDs


// WhatsApp menu now lives in whatsapp.js (window.showWATemplatesMenu) — single source of truth


// ═══ CANCEL BOOKING ═══
window.cancelBooking = async function(bkId, guestName) {
  const { data: bk } = await sb.from('guest_register')
    .select('total_amount, is_cancelled').eq('booking_id', bkId).single();
  if (!bk) { fsn.error('Error', 'Not found'); return; }
  if (bk.is_cancelled) { fsn.info('Info', 'Already cancelled'); return; }

  const { data: pays } = await sb.from('payment_history')
    .select('amount').eq('booking_id', bkId).neq('verification_status', 'rejected');
  const totalPaid = (pays || []).reduce((s, p) => s + (p.amount || 0), 0);

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };
  modal.innerHTML =
    '<div class="modal-box" style="max-width:450px;">' +
      '<button class="modal-close" onclick="this.closest(\'.modal-overlay\').remove()">✕</button>' +
      '<h2>❌ Cancel Booking</h2>' +
      '<p style="color:var(--muted);margin:0 0 12px;">Guest: <strong>' + (guestName || bkId) + '</strong></p>' +
      '<div style="background:#FEF3C7;padding:10px;border-radius:8px;margin-bottom:12px;font-size:12px;">' +
        '💰 Total Amount: <strong>₹' + (bk.total_amount || 0).toLocaleString('en-IN') + '</strong><br>' +
        '💵 Already Paid: <strong>₹' + totalPaid.toLocaleString('en-IN') + '</strong>' +
      '</div>' +
      '<div class="form-group">' +
        '<label>Cancellation Reason *</label>' +
        '<select id="cancelReason">' +
          '<option value="">— Select —</option>' +
          '<option value="Guest cancelled - Change of plans">Guest cancelled — Change of plans</option>' +
          '<option value="Guest cancelled - Emergency">Guest cancelled — Emergency</option>' +
          '<option value="No show">Guest No-show</option>' +
          '<option value="Property unavailable">Property unavailable</option>' +
          '<option value="Payment issue">Payment issue</option>' +
          '<option value="Duplicate booking">Duplicate booking</option>' +
          '<option value="Airbnb cancelled">Airbnb cancelled</option>' +
          '<option value="Other">Other</option>' +
        '</select>' +
      '</div>' +
      '<div class="form-group">' +
        '<label>Additional Notes</label>' +
        '<textarea id="cancelNotes" rows="2" placeholder="Optional details..." style="width:100%;padding:8px;border:1px solid var(--border);border-radius:6px;"></textarea>' +
      '</div>' +
      '<div class="form-group">' +
        '<label>Refund Amount ₹ (of ₹' + totalPaid.toLocaleString('en-IN') + ' paid)</label>' +
        '<input id="cancelRefund" type="number" value="' + totalPaid + '" min="0" max="' + totalPaid + '" />' +
      '</div>' +
      '<button onclick="saveCancelBooking(\'' + bkId + '\')" style="width:100%;background:#DC2626;color:#fff;margin-top:10px;">🚫 Confirm Cancellation</button>' +
      '<div id="cancelErr"></div>' +
    '</div>';
  document.body.appendChild(modal);
};

window.saveCancelBooking = async function(bkId) {
  const reason = document.getElementById('cancelReason')?.value;
  const notes = document.getElementById('cancelNotes')?.value?.trim() || '';
  const refund = parseFloat(document.getElementById('cancelRefund')?.value) || 0;

  if (!reason) {
    document.getElementById('cancelErr').innerHTML = '<div class="error">Please select a reason</div>';
    return;
  }

  const fullReason = notes ? reason + ' — ' + notes : reason;

  const { error } = await sb.from('guest_register').update({
    is_cancelled: true,
    cancelled_at: new Date().toISOString(),
    cancelled_by: SESSION.userId,
    cancellation_reason: fullReason,
    refund_amount: refund,
    payment_status: 'Cancelled'
  }).eq('booking_id', bkId);

  if (error) {
    document.getElementById('cancelErr').innerHTML = '<div class="error">' + error.message + '</div>';
    return;
  }

  // Free up the room if no other active stay today
  const { data: bk } = await sb.from('guest_register').select('room_id').eq('booking_id', bkId).single();
  if (bk?.room_id) {
    const today = new Date().toISOString().slice(0, 10);
    const { data: otherActive } = await sb.from('guest_register')
      .select('booking_id')
      .eq('room_id', bk.room_id)
      .lte('check_in', today)
      .gt('check_out', today)
      .neq('is_cancelled', true)
      .neq('verification_status', 'rejected');
    if (!otherActive || !otherActive.length) {
      await sb.from('flats_status').upsert({
        room_id: bk.room_id,
        status: 'Free',
        cleaning_status: 'Dirty',
        last_checkout: today
      }, { onConflict: 'room_id' });
    }
  }

  // Purge in-memory & SW runtime caches immediately
  if (window._sbkState && window._sbkState.cachedBookings) {
    const c = window._sbkState.cachedBookings.find(x => x.booking_id === bkId);
    if (c) { c.is_cancelled = true; c.cancellation_reason = fullReason; c.payment_status = 'Cancelled'; }
  }
  if (window._allBookings) {
    const c = window._allBookings.find(x => x.booking_id === bkId);
    if (c) { c.is_cancelled = true; c.cancellation_reason = fullReason; c.payment_status = 'Cancelled'; }
  }
  window._caretakerDeskCache = null;
  window._blossomStatusCache = null;
  if (typeof window.clearAllAppCaches === 'function') {
    window.clearAllAppCaches({ reload: false, clearDbStatus: false, silent: true });
  }

  fsn.warning('Cancelled', '❌ Booking cancelled\n💰 Refund: ₹' + refund.toLocaleString('en-IN'));
  try {
    window.notifications?.sendEventPush?.({
      title: `🚫 Booking Cancelled: ${bkId}`,
      body: `${bk?.room_id || 'Stay'} • ${fullReason}${refund > 0 ? ' • Refund ₹' + refund.toLocaleString('en-IN') : ''}`,
      category: 'booking',
      roomId: bk?.room_id || null,
      page: 'bookings',
      entityId: bkId,
      entityType: 'booking',
      tag: `cancel-${bkId}`
    });
  } catch (e) {}
  document.querySelector('.modal-overlay')?.remove();
  if (typeof window.renderSmartManageBookings === 'function') {
    await window.renderSmartManageBookings(true);
  } else {
    renderManageBookings();
  }
  if (window.renderCalendar && document.getElementById('calGrid')) renderCalendar();
  if (document.getElementById('caretakerDeskSheetModalOverlay') && window.openCaretakerDeskSheetModal) {
    openCaretakerDeskSheetModal();
  }
};

window.uncancelBooking = async function(bkId) {
  if (!confirm('Restore this cancelled booking?')) return;
  const { error } = await sb.from('guest_register').update({
    is_cancelled: false,
    cancelled_at: null,
    cancelled_by: null,
    cancellation_reason: null,
    refund_amount: 0
  }).eq('booking_id', bkId);
  if (error) { fsn.error('Error', error.message); return; }
  fsn.success('Restored', '✅ Booking restored');
  renderManageBookings();
};

// ═══ PENDING APPROVALS PAGE ═══
window.renderPendingApprovals = async function() {
  if (!isTrustedUser()) {
    renderShell('<div class="card"><div class="error">❌ Access denied — Only Owner/Developer</div></div>', 'pendingApprovals');
    return;
  }

  renderShell('<div class="loading">Loading pending approvals...</div>', 'pendingApprovals');

  const [bkResult, payResult] = await Promise.all([
    sb.from('guest_register')
      .select('*, rooms(unit_no, nickname, property_name)')
      .in('verification_status', ['pending', 'phone_verified'])
      .neq('is_cancelled', true)
      .order('booking_id', { ascending: false }),
    sb.from('payment_history')
      .select('*, guest:guest_register(guest_name, room_id, rooms(unit_no, nickname))')
      .eq('verification_status', 'pending')
      .order('id', { ascending: false })
  ]);

  if (bkResult.error) console.warn('Pending bookings fetch error:', bkResult.error);
  if (payResult.error) console.warn('Pending payments fetch error:', payResult.error);

  const bkList = bkResult.data || [];
  const payList = payResult.data || [];
  const totalPending = bkList.length + payList.length;

  let bkRows = '';
  bkList.forEach(b => {
    const creator = b.booked_by || 'Unknown';
    const isWeb = b.booking_mode === 'Direct-Website' || creator.toLowerCase().includes('website');
    const sourceTag = isWeb
      ? `<span class="badge blue" style="font-size:10px;">🌐 ${creator}</span>`
      : `<small style="color:#F59E0B;font-weight:600;">👤 ${creator}</small>`;
    bkRows += `<tr class="approval-row" data-type="booking" data-search="${(b.guest_name||'') + ' ' + (b.phone||'') + ' ' + (propLabel(b.rooms)||b.room_id) + ' ' + (b.booking_id||'')}">
      <td style="width:40px;text-align:center;"><input type="checkbox" class="bk-approval-cb" value="${b.booking_id}" onchange="updateBulkApprovalToolbar('booking')" style="width:17px;height:17px;cursor:pointer;" /></td>
      <td><strong style="color:var(--text);">${b.guest_name || '-'}</strong><br><small style="color:var(--muted);">${b.phone || ''}${b.booking_id ? ' · ' + b.booking_id : ''}</small></td>
      <td><span class="badge blue">${propLabel(b.rooms) || b.room_id}</span></td>
      <td><small style="color:var(--text);">${b.check_in || ''} → ${b.check_out || ''}</small></td>
      <td><strong style="color:var(--text);font-size:15px;">₹${(b.total_amount || 0).toLocaleString('en-IN')}</strong></td>
      <td>${sourceTag}</td>
      <td>
        <div style="display:flex;gap:4px;flex-wrap:wrap;">
          <button class="btn-sm green-btn" onclick="approveBooking('${b.booking_id}')">✅ Approve</button>
          <button class="btn-sm" style="background:#7c3aed;color:#ffffff;border:none;padding:4px 9px;font-size:11.5px;font-weight:700;border-radius:6px;cursor:pointer;" onclick="openFounderDiscountModal('${b.booking_id}')">🏷️ Special Discount</button>
          <button class="btn-sm danger" onclick="rejectBooking('${b.booking_id}')">❌ Reject</button>
          <button class="btn-sm outline" onclick="if(window.openBookingDrawer) window.openBookingDrawer('${b.booking_id}'); else editBooking('${b.booking_id}');">📋 View Details</button>
        </div>
      </td>
    </tr>`;
  });

  let payRows = '';
  payList.forEach(p => {
    const guestName = p.guest?.guest_name || '-';
    const roomLabel = p.guest?.rooms ? (propLabel(p.guest.rooms) || p.guest.room_id) : (p.booking_id || '');
    payRows += `<tr class="approval-row" data-type="payment" data-search="${guestName + ' ' + (p.booking_id||'') + ' ' + roomLabel}">
      <td style="width:40px;text-align:center;"><input type="checkbox" class="pay-approval-cb" value="${p.id}" onchange="updateBulkApprovalToolbar('payment')" style="width:17px;height:17px;cursor:pointer;" /></td>
      <td><strong style="color:var(--text);">${guestName}</strong><br><small style="color:var(--muted);">${p.booking_id || ''}</small></td>
      <td><span class="badge blue">${roomLabel}</span></td>
      <td><strong style="color:#10B981;font-size:15px;">₹${(p.amount || 0).toLocaleString('en-IN')}</strong><br><small style="color:var(--muted);">${p.payment_mode || '-'}</small></td>
      <td><small style="color:var(--text);">${p.payment_date || '-'}</small><br><small style="color:var(--muted);">${p.notes || ''}</small></td>
      <td>
        <div style="display:flex;gap:4px;flex-wrap:wrap;">
          <button class="btn-sm green-btn" onclick="approvePayment(${p.id})">✅ Approve</button>
          <button class="btn-sm danger" onclick="rejectPayment(${p.id})">❌ Reject</button>
        </div>
      </td>
    </tr>`;
  });

  const html = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div>
          <h1 style="margin:0;font-size:24px;">
            🟡 Pending Approvals 
            <span style="background:#F59E0B;color:#fff;padding:2px 10px;border-radius:20px;font-size:13px;margin-left:6px;vertical-align:middle;">${totalPending}</span>
          </h1>
          <div class="sub">Items created by staff and moderators awaiting owner verification</div>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn-sm outline" onclick="renderPendingApprovals()">🔄 Refresh</button>
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-top:16px;">
        <div class="segmented-control">
          <button class="segmented-item active" id="filterTabAll" onclick="filterApprovals('all', this)">All (${totalPending})</button>
          <button class="segmented-item" id="filterTabBk" onclick="filterApprovals('booking', this)">📅 Bookings (${bkList.length})</button>
          <button class="segmented-item" id="filterTabPay" onclick="filterApprovals('payment', this)">💰 Payments (${payList.length})</button>
        </div>
        <input type="text" id="approvalSearch" placeholder="🔍 Search guest, phone, room..." onkeyup="searchApprovals(this.value)" style="max-width:240px;padding:6px 10px;font-size:12px;" />
      </div>
    </div>

    <div class="card approval-section" id="sectionBookings" style="margin-top:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:10px;">
        <div class="section-title" style="margin:0;">📅 Pending Bookings (${bkList.length})</div>
        <div id="bulkBookingToolbar" style="display:none;align-items:center;gap:8px;background:#F1F5F9;padding:6px 12px;border-radius:10px;border:1px solid #CBD5E1;">
          <span style="font-size:13px;font-weight:700;color:#0F172A;">Selected: <strong id="selectedBkCount" style="color:#3A071E;">0</strong></span>
          <button class="btn-sm green-btn" style="padding:4px 10px;font-size:12px;font-weight:700;" onclick="bulkApproveBookings()">✅ Approve Selected</button>
          <button class="btn-sm danger" style="padding:4px 10px;font-size:12px;font-weight:700;" onclick="bulkRejectBookings()">❌ Reject Selected</button>
          <button class="btn-sm outline" style="padding:4px 8px;font-size:11px;" onclick="clearBulkApprovals('booking')">✕ Clear</button>
        </div>
      </div>
      ${bkList.length === 0
        ? '<div style="text-align:center;padding:30px;color:var(--muted);">No pending bookings to approve</div>'
        : `<div class="table-wrap"><table>
            <thead><tr>
              <th style="width:40px;text-align:center;"><input type="checkbox" id="selectAllBkApprovals" onchange="toggleSelectAllApprovals('booking', this.checked)" title="Select All" style="width:17px;height:17px;cursor:pointer;" /></th>
              <th>Guest</th><th>Property</th><th>Dates</th><th>Amount</th><th>Created By</th><th>Actions</th>
            </tr></thead>
            <tbody>${bkRows}</tbody>
          </table></div>`
      }
    </div>

    <div class="card approval-section" id="sectionPayments" style="margin-top:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:10px;">
        <div class="section-title" style="margin:0;">💰 Pending Payments (${payList.length})</div>
        <div id="bulkPaymentToolbar" style="display:none;align-items:center;gap:8px;background:#F1F5F9;padding:6px 12px;border-radius:10px;border:1px solid #CBD5E1;">
          <span style="font-size:13px;font-weight:700;color:#0F172A;">Selected: <strong id="selectedPayCount" style="color:#3A071E;">0</strong></span>
          <button class="btn-sm green-btn" style="padding:4px 10px;font-size:12px;font-weight:700;" onclick="bulkApprovePayments()">✅ Approve Selected</button>
          <button class="btn-sm danger" style="padding:4px 10px;font-size:12px;font-weight:700;" onclick="bulkRejectPayments()">❌ Reject Selected</button>
          <button class="btn-sm outline" style="padding:4px 8px;font-size:11px;" onclick="clearBulkApprovals('payment')">✕ Clear</button>
        </div>
      </div>
      ${payList.length === 0
        ? '<div style="text-align:center;padding:30px;color:var(--muted);">No pending payments to approve</div>'
        : `<div class="table-wrap"><table>
            <thead><tr>
              <th style="width:40px;text-align:center;"><input type="checkbox" id="selectAllPayApprovals" onchange="toggleSelectAllApprovals('payment', this.checked)" title="Select All" style="width:17px;height:17px;cursor:pointer;" /></th>
              <th>Guest</th><th>Property</th><th>Amount</th><th>Date / Mode</th><th>Actions</th>
            </tr></thead>
            <tbody>${payRows}</tbody>
          </table></div>`
      }
    </div>
  `;

  renderShell(html, 'pendingApprovals');
  window._pendingCount = totalPending;
};

window.toggleSelectAllApprovals = function(type, isChecked) {
  const cls = type === 'booking' ? '.bk-approval-cb' : '.pay-approval-cb';
  document.querySelectorAll(cls).forEach(cb => {
    const row = cb.closest('tr');
    if (row && row.style.display !== 'none') {
      cb.checked = isChecked;
    }
  });
  window.updateBulkApprovalToolbar(type);
};

window.updateBulkApprovalToolbar = function(type) {
  const cls = type === 'booking' ? '.bk-approval-cb' : '.pay-approval-cb';
  const cbs = Array.from(document.querySelectorAll(cls));
  const checked = cbs.filter(c => c.checked);
  const toolbar = document.getElementById(type === 'booking' ? 'bulkBookingToolbar' : 'bulkPaymentToolbar');
  const countEl = document.getElementById(type === 'booking' ? 'selectedBkCount' : 'selectedPayCount');
  const selectAll = document.getElementById(type === 'booking' ? 'selectAllBkApprovals' : 'selectAllPayApprovals');

  if (countEl) countEl.textContent = checked.length;
  if (toolbar) toolbar.style.display = checked.length > 0 ? 'inline-flex' : 'none';
  if (selectAll) selectAll.checked = cbs.length > 0 && checked.length === cbs.length;
};

window.clearBulkApprovals = function(type) {
  const cls = type === 'booking' ? '.bk-approval-cb' : '.pay-approval-cb';
  document.querySelectorAll(cls).forEach(c => c.checked = false);
  const selectAll = document.getElementById(type === 'booking' ? 'selectAllBkApprovals' : 'selectAllPayApprovals');
  if (selectAll) selectAll.checked = false;
  window.updateBulkApprovalToolbar(type);
};

window.bulkApproveBookings = async function() {
  if (!isTrustedUser()) { fsn.error('Denied', 'Only owner/developer can approve'); return; }
  const selectedIds = Array.from(document.querySelectorAll('.bk-approval-cb:checked')).map(c => c.value);
  if (selectedIds.length === 0) { alert('Please select at least one booking to approve.'); return; }

  if (!confirm(`Are you sure you want to approve ${selectedIds.length} booking(s)?`)) return;

  const { error } = await sb.from('guest_register').update({
    verification_status: 'verified',
    verified_by: SESSION.userId,
    verified_at: new Date().toISOString(),
    rejection_reason: null
  }).in('booking_id', selectedIds);

  if (error) { fsn.error('Error', error.message); return; }
  fsn.success('Approved', `✅ ${selectedIds.length} booking(s) approved`);
  if (typeof window.dispatchWhatsAppAfterBookingApproval === 'function') {
    window.dispatchWhatsAppAfterBookingApproval(selectedIds);
  }
  if (window.fetchPendingCount) window.fetchPendingCount();
  if (window.renderPendingApprovals) renderPendingApprovals();
  if (window.renderManageBookings && document.getElementById('bkTable')) renderManageBookings();
  if (window.renderSmartManageBookings) renderSmartManageBookings(true);
  if (window.renderCalendar && document.getElementById('calGrid')) renderCalendar();
};

window.bulkRejectBookings = async function() {
  if (!isTrustedUser()) { fsn.error('Denied', 'Only owner/developer can reject'); return; }
  const selectedIds = Array.from(document.querySelectorAll('.bk-approval-cb:checked')).map(c => c.value);
  if (selectedIds.length === 0) { alert('Please select at least one booking to reject.'); return; }

  const reason = prompt(`Enter rejection reason for ${selectedIds.length} booking(s):`);
  if (!reason || !reason.trim()) return;

  const { error } = await sb.from('guest_register').update({
    verification_status: 'rejected',
    verified_by: SESSION.userId,
    verified_at: new Date().toISOString(),
    rejection_reason: reason.trim()
  }).in('booking_id', selectedIds);

  if (error) { fsn.error('Error', error.message); return; }
  fsn.warning('Rejected', `${selectedIds.length} booking(s) marked rejected`);
  if (window.fetchPendingCount) window.fetchPendingCount();
  if (window.renderPendingApprovals) renderPendingApprovals();
  if (window.renderManageBookings && document.getElementById('bkTable')) renderManageBookings();
  if (window.renderSmartManageBookings) renderSmartManageBookings(true);
  if (window.renderCalendar && document.getElementById('calGrid')) renderCalendar();
};

window.bulkApprovePayments = async function() {
  if (!isTrustedUser()) { fsn.error('Denied', 'Only owner/developer can approve'); return; }
  const selectedIds = Array.from(document.querySelectorAll('.pay-approval-cb:checked')).map(c => parseInt(c.value, 10));
  if (selectedIds.length === 0) { alert('Please select at least one payment to approve.'); return; }

  if (!confirm(`Are you sure you want to approve ${selectedIds.length} payment(s)?`)) return;

  const { error } = await sb.from('payment_history').update({
    verification_status: 'verified',
    verified_by: SESSION.userId,
    verified_at: new Date().toISOString(),
    rejection_reason: null
  }).in('id', selectedIds);

  if (error) { fsn.error('Error', error.message); return; }
  fsn.success('Approved', `✅ ${selectedIds.length} payment(s) approved`);
  if (window.renderPendingApprovals) renderPendingApprovals();
  if (window.renderManageBookings) renderManageBookings();
};

window.bulkRejectPayments = async function() {
  if (!isTrustedUser()) { fsn.error('Denied', 'Only owner/developer can reject'); return; }
  const selectedIds = Array.from(document.querySelectorAll('.pay-approval-cb:checked')).map(c => parseInt(c.value, 10));
  if (selectedIds.length === 0) { alert('Please select at least one payment to reject.'); return; }

  const reason = prompt(`Enter rejection reason for ${selectedIds.length} payment(s):`);
  if (!reason || !reason.trim()) return;

  const { error } = await sb.from('payment_history').update({
    verification_status: 'rejected',
    verified_by: SESSION.userId,
    verified_at: new Date().toISOString(),
    rejection_reason: reason.trim()
  }).in('id', selectedIds);

  if (error) { fsn.error('Error', error.message); return; }
  fsn.warning('Rejected', `${selectedIds.length} payment(s) marked rejected`);
  if (window.renderPendingApprovals) renderPendingApprovals();
  if (window.renderManageBookings) renderManageBookings();
};

window.filterApprovals = function(type, btn) {
  document.querySelectorAll('.segmented-item').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const bkSec = document.getElementById('sectionBookings');
  const paySec = document.getElementById('sectionPayments');
  if (type === 'all') {
    if (bkSec) bkSec.style.display = 'block';
    if (paySec) paySec.style.display = 'block';
  } else if (type === 'booking') {
    if (bkSec) bkSec.style.display = 'block';
    if (paySec) paySec.style.display = 'none';
  } else if (type === 'payment') {
    if (bkSec) bkSec.style.display = 'none';
    if (paySec) paySec.style.display = 'block';
  }
};

window.searchApprovals = function(query) {
  query = (query || '').toLowerCase().trim();
  document.querySelectorAll('.approval-row').forEach(row => {
    const s = (row.getAttribute('data-search') || '').toLowerCase();
    row.style.display = s.includes(query) ? '' : 'none';
  });
};

// ═══ Fetch pending count for menu badge ═══
window.fetchPendingCount = async function() {
  if (!isTrustedUser()) { window._pendingCount = 0; return 0; }
  try {
    const [bkRes, payRes] = await Promise.all([
      sb.from('guest_register').select('booking_id', { count: 'exact', head: true }).in('verification_status', ['pending', 'phone_verified']).neq('is_cancelled', true),
      sb.from('payment_history').select('id', { count: 'exact', head: true }).eq('verification_status', 'pending')
    ]);
    const total = (bkRes.count || 0) + (payRes.count || 0);
    window._pendingCount = total;
    document.querySelectorAll('.pending-approvals-badge').forEach(el => {
      if (total > 0) {
        el.textContent = total > 99 ? '99+' : total;
        el.style.display = 'inline-flex';
      } else {
        el.style.display = 'none';
      }
    });
    const aprSubTab = document.querySelector('.hub-subnav-tab[onclick*="pendingApprovals"]');
    if (aprSubTab) {
      let aBadge = aprSubTab.querySelector('.hub-tab-badge');
      if (total > 0) {
        if (!aBadge) {
          aBadge = document.createElement('span');
          aBadge.className = 'hub-tab-badge';
          aBadge.style.cssText = 'background:#F59E0B;color:#ffffff;font-size:11px;padding:1px 6px;border-radius:10px;margin-left:4px;font-weight:700;';
          aprSubTab.appendChild(aBadge);
        }
        aBadge.textContent = total;
      } else if (aBadge) {
        aBadge.remove();
      }
    }
    return total;
  } catch(e) { console.warn('Pending count fetch failed:', e); return 0; }
};

setInterval(function() { if (window.sb && window.SESSION?.userId && isTrustedUser()) window.fetchPendingCount(); }, 60000);
setTimeout(function() { if (window.sb && window.SESSION?.userId && isTrustedUser()) window.fetchPendingCount(); }, 3000);




// Toggle review booking dropdown visibility
window.toggleReviewBooking = function() {
  const wrap = document.getElementById('linkedBookingWrap');
  const cb = document.getElementById('isReviewBooking');
  if (wrap && cb) wrap.style.display = cb.checked ? 'block' : 'none';
};


// ═══ PAYMENT DUPLICATE WARNING HELPERS ═══
window.proceedPaymentAnyway = function(bkId) {
  window._paymentConfirmedForDupe = true;
  document.getElementById('payErr').innerHTML = '';
  savePaymentModal(bkId);
};

window.cancelPayment = function() {
  document.querySelector('.modal-overlay')?.remove();
  window._paymentConfirmedForDupe = false;
};

window.switchPaymentBooking = function(newBkId, oldBkId) {
  if (newBkId === oldBkId) return;
  if (!confirm('Payment ko is booking mein switch karein?')) return;
  document.querySelector('.modal-overlay')?.remove();
  window._paymentConfirmedForDupe = false;
  showPaymentModal(newBkId);
};


// ═══ SHOW LINKED BOOKING DETAILS ═══
window.showLinkedBooking = async function(linkedBookingId) {
  const { data: bk } = await sb.from('guest_register')
    .select('booking_id, guest_name, phone, room_id, booking_mode, check_in, check_out, total_amount, is_review_booking')
    .eq('booking_id', linkedBookingId).single();
  
  if (!bk) {
    fsn.error('Not Found', 'Linked booking not found');
    return;
  }

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };

  modal.innerHTML = `
    <div class="modal-box" style="max-width:450px;">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <h2>🔗 Linked Booking</h2>
      <div style="background:#FFFBEB;padding:14px;border-radius:8px;margin-top:12px;border:1px solid #3A071E;">
        <div style="font-size:16px;font-weight:700;">${bk.guest_name}</div>
        <div style="font-size:12px;color:#666;margin-top:4px;">
          📞 ${bk.phone || '-'} · 🏠 ${bk.room_id}<br>
          📅 ${bk.check_in} → ${bk.check_out || 'Open'}<br>
          💰 ₹${(bk.total_amount || 0).toLocaleString('en-IN')}<br>
          <span class="badge ${bk.booking_mode === 'Online-Airbnb' ? 'blue' : 'yellow'}">${bk.booking_mode}</span>
          ${bk.is_review_booking ? '<span class="badge" style="background:#722ED1;color:#fff;">⭐ REVIEW</span>' : ''}
        </div>
      </div>
      <div style="margin-top:14px;font-size:12px;color:#666;font-style:italic;">
        💡 Dono bookings same guest ka hai — offline stay + online review booking
      </div>
    </div>
  `;
  document.body.appendChild(modal);
};

// ═══ AUTO-DETECT DUPLICATE ═══
window.detectDuplicateBookings = function(bookings) {
  const groups = {};
  bookings.forEach(b => {
    if (b.is_cancelled) return;
    const key = `${b.room_id}_${b.check_in}`;
    if (!groups[key]) groups[key] = [];
    groups[key].push(b);
  });
  
  const dupes = {};
  Object.entries(groups).forEach(([key, bks]) => {
    if (bks.length > 1) {
      bks.forEach(b => dupes[b.booking_id] = bks.length);
    }
  });
  return dupes;
};


// ═══ DUPLICATE DETECTION ═══
window.checkDuplicate = function(booking, allBookings) {
  if (!allBookings) return false;
  const dupes = allBookings.filter(b => {
    // Basic filters
    if (b.booking_id === booking.booking_id) return false;
    if (b.is_cancelled) return false;
    if (b.room_id !== booking.room_id) return false;
    
    // Skip if same group (family/wedding/multi-room booking)
    if (booking.stay_group_id && b.stay_group_id === booking.stay_group_id) return false;
    
    // Skip if parent-child (extended stay)
    if (b.parent_booking_id === booking.booking_id) return false;
    if (booking.parent_booking_id === b.booking_id) return false;
    if (b.parent_booking_id && b.parent_booking_id === booking.parent_booking_id) return false;
    
    // Skip if already linked to each other
    if (b.linked_booking_id === booking.booking_id) return false;
    if (booking.linked_booking_id === b.booking_id) return false;
    
    // Skip review bookings (fake Airbnb entries)
    if (b.is_review_booking || booking.is_review_booking) return false;
    
    // Check for date overlap (standard turnover: check-out at 11:00, check-in at 14:00 is not a clash)
    const bCheckOut = b.check_out || b.check_in;
    const bookCheckOut = booking.check_out || booking.check_in;
    if (b.check_in >= bookCheckOut) return false;
    if (bCheckOut <= booking.check_in) return false;

    // VIL-103 offline 2-floor split (Pink 3 BHK vs Whitehouse 2 BHK) does not clash
    if (String(booking.room_id || '').toUpperCase() === 'VIL-103' && typeof window.doPinkSplitsConflict === 'function' && !window.doPinkSplitsConflict(booking, b)) {
      return false;
    }

    // In the same room with overlapping dates: this is a duplicate / clash!
    return true;
  });
  return dupes.length > 0;
};

// ═══ SHOW DUPLICATE OPTIONS MODAL ═══
window.showDuplicateOptions = async function(bookingId) {
  const { data: currBk } = await sb.from('guest_register')
    .select('*')
    .eq('booking_id', bookingId).single();
  
  if (!currBk) return;
  
  // Find overlapping bookings (excluding cancelled)
  const { data: overlapsRaw } = await sb.from('guest_register')
    .select('booking_id, guest_name, room_id, booking_mode, check_in, check_out, total_amount, is_review_booking, linked_booking_id, is_cancelled')
    .eq('room_id', currBk.room_id)
    .neq('booking_id', bookingId)
    .neq('is_cancelled', true);

  const currOut = currBk.check_out || currBk.check_in;
  const currIn = currBk.check_in;
  const overlaps = (overlapsRaw || []).filter(b => {
    const bOut = b.check_out || b.check_in;
    return b.check_in < currOut && bOut > currIn;
  });
  
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };
  
  modal.innerHTML = `
    <div class="modal-box" style="max-width:600px;">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <h2>⚠️ Duplicate Bookings Detected</h2>
      
      <div style="background:#FEF3C7;padding:12px;border-radius:8px;margin:12px 0;border:1px solid #F59E0B;">
        <div style="font-weight:700;color:#78350F;margin-bottom:6px;">Current Booking:</div>
        <div><strong>${currBk.guest_name}</strong> — ${currBk.room_id}</div>
        <div style="font-size:12px;color:#666;">${currBk.check_in} → ${currBk.check_out || 'Open'} · ${currBk.booking_mode}</div>
      </div>
      
      <div style="font-weight:700;margin:14px 0 8px;">Overlapping Bookings (${(overlaps || []).length}):</div>
      
      ${(overlaps || []).map(b => `
        <div style="background:#F9FAFB;padding:12px;border-radius:8px;margin-bottom:8px;border:1px solid #E5E7EB;">
          <div><strong>${b.guest_name}</strong>
            ${b.is_review_booking ? '<span class="badge" style="background:#722ED1;color:#fff;font-size:9px;">⭐ REVIEW</span>' : ''}
            ${b.linked_booking_id === bookingId ? '<span class="badge" style="background:#3A071E;color:#fff;font-size:9px;">🔗 LINKED</span>' : ''}
          </div>
          <div style="font-size:12px;color:#666;margin:4px 0;">
            ${b.check_in} → ${b.check_out || 'Open'} · ${b.booking_mode} · ₹${(b.total_amount || 0).toLocaleString('en-IN')}
          </div>
          ${!b.linked_booking_id ? `
            <button onclick="linkBookings('${bookingId}', '${b.booking_id}')" 
                    style="background:#3A071E;color:#fff;border:none;padding:6px 12px;border-radius:6px;cursor:pointer;font-size:12px;margin-top:6px;">
              🔗 Link These Bookings
            </button>
          ` : `<span style="font-size:11px;color:#059669;">✓ Already linked</span>`}
        </div>
      `).join('') || '<div style="color:#999;">No overlaps found</div>'}
      
      <div style="margin-top:14px;padding:10px;background:#FFFBEB;border-radius:6px;font-size:12px;color:#5E1438;">
        💡 <strong>Tip:</strong> Link karo agar dono same guest ki bookings hain (e.g., offline stay + online review booking)
      </div>
    </div>
  `;
  document.body.appendChild(modal);
};

// ═══ LINK TWO BOOKINGS ═══
window.linkBookings = async function(bookingA, bookingB) {
  if (!confirm('Ye dono bookings ko link karna hai? Same guest hone ki confirmation.')) return;
  
  // Link A → B (A is the review booking, B is the original)
  // Set linked_booking_id on the newer one
  const { data: bkA } = await sb.from('guest_register').select('booking_id, check_in, is_review_booking').eq('booking_id', bookingA).single();
  const { data: bkB } = await sb.from('guest_register').select('booking_id, check_in, is_review_booking').eq('booking_id', bookingB).single();
  
  // The review one should link to the offline (original)
  let sourceId, targetId;
  if (bkA?.is_review_booking) {
    sourceId = bookingA;
    targetId = bookingB;
  } else if (bkB?.is_review_booking) {
    sourceId = bookingB;
    targetId = bookingA;
  } else {
    // Neither is review, link newer to older using robust booking timestamps
    const timeA = window.getBookingTimestamp ? new Date(window.getBookingTimestamp(bkA)).getTime() : 0;
    const timeB = window.getBookingTimestamp ? new Date(window.getBookingTimestamp(bkB)).getTime() : 0;
    if (timeA > timeB) {
      sourceId = bookingA;
      targetId = bookingB;
    } else {
      sourceId = bookingB;
      targetId = bookingA;
    }
  }
  
  const { error } = await sb.from('guest_register')
    .update({ linked_booking_id: targetId })
    .eq('booking_id', sourceId);
  
  if (error) {
    fsn.error('Error', error.message);
    return;
  }
  
  fsn.success('Linked!', '✅ Bookings linked successfully');
  document.querySelector('.modal-overlay')?.remove();
  if (typeof renderManageBookings === 'function') renderManageBookings();
};

// ═══ UNLINK BOOKING ═══
window.unlinkBooking = async function(bookingId) {
  if (!confirm('Remove the link from this booking?')) return;
  
  const { error } = await sb.from('guest_register')
    .update({ linked_booking_id: null })
    .eq('booking_id', bookingId);
  
  if (error) { fsn.error('Error', error.message); return; }
  fsn.success('Unlinked', '✅ Link removed');
  if (typeof renderManageBookings === 'function') renderManageBookings();
};


// ═══════════════════════════════════════════════
// 🎊 GROUP BOOKING MODAL — Wedding/Family/Corporate
// ═══════════════════════════════════════════════
window.showGroupBookingModal = async function(bookingId) {
  const { data: currBk } = await sb.from('guest_register')
    .select('*, rooms(unit_no, nickname)')
    .eq('booking_id', bookingId).single();
  
  if (!currBk) {
    if (window.fsn) fsn.error('Not found', 'Booking not found');
    return;
  }
  
  const { data: candidates } = await sb.from('guest_register')
    .select('booking_id, guest_name, room_id, phone, check_in, check_out, total_amount, booking_mode, stay_group_id, rooms(unit_no, nickname)')
    .neq('booking_id', bookingId)
    .or('is_cancelled.is.null,is_cancelled.eq.false');
  
  const nameNorm = (currBk.guest_name || '').trim().toLowerCase();
  const relatedBookings = (candidates || []).filter(b => {
    const nameMatch = b.guest_name && b.guest_name.trim().toLowerCase() === nameNorm;
    const phoneMatch = b.phone && currBk.phone && b.phone === currBk.phone;
    if (!nameMatch && !phoneMatch) return false;
    const daysDiff = Math.abs(new Date(b.check_in) - new Date(currBk.check_in)) / (1000*60*60*24);
    return daysDiff <= 3;
  });
  
  const existingGroupId = currBk.stay_group_id;
  const groupBookings = existingGroupId ? (candidates || []).filter(b => b.stay_group_id === existingGroupId) : [];
  
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };
  
  modal.innerHTML = `
    <div class="modal-box" style="max-width:600px;">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <h2>🎊 Group Booking Manager</h2>
      <div class="sub">Weddings, family trips, corporate — link related bookings together</div>
      
      <div style="background:#F5F3FF;border:1px solid #8B5CF6;border-radius:10px;padding:12px;margin:12px 0;">
        <div style="font-size:12px;color:#6D28D9;font-weight:700;margin-bottom:4px;">CURRENT BOOKING</div>
        <div><strong>${currBk.guest_name}</strong> — ${propLabel(currBk.rooms) || currBk.room_id}</div>
        <div style="font-size:12px;color:var(--muted);">📅 ${currBk.check_in} → ${currBk.check_out || 'Open'} · 📞 ${currBk.phone || '-'} · ₹${(currBk.total_amount || 0).toLocaleString('en-IN')}</div>
        ${existingGroupId ? `<div style="margin-top:6px;font-size:11px;color:#059669;">✅ Already in group: <code>${existingGroupId}</code></div>` : ''}
      </div>
      
      ${groupBookings.length > 0 ? `
        <div style="margin:14px 0 8px;font-weight:700;color:#059669;">✅ Bookings already in this group (${groupBookings.length}):</div>
        ${groupBookings.map(b => `
          <div style="background:#F0FDF4;border:1px solid #86EFAC;border-radius:8px;padding:10px;margin-bottom:6px;">
            <div><strong>${b.guest_name}</strong> — ${propLabel(b.rooms) || b.room_id}</div>
            <div style="font-size:12px;color:var(--muted);">${b.check_in} → ${b.check_out || 'Open'} · ₹${(b.total_amount || 0).toLocaleString('en-IN')}</div>
          </div>
        `).join('')}
      ` : ''}
      
      ${relatedBookings.filter(b => b.stay_group_id !== existingGroupId).length > 0 ? `
        <div style="margin:14px 0 8px;font-weight:700;">Related bookings found (${relatedBookings.filter(b => b.stay_group_id !== existingGroupId).length}):</div>
        <div style="font-size:12px;color:var(--muted);margin-bottom:8px;">Check the ones that belong to this group:</div>
        ${relatedBookings.filter(b => b.stay_group_id !== existingGroupId).map(b => `
          <label style="display:flex;align-items:flex-start;gap:10px;background:#fafafa;border:1px solid var(--border);border-radius:8px;padding:10px;margin-bottom:6px;cursor:pointer;">
            <input type="checkbox" class="grp-check" data-bid="${b.booking_id}" style="margin-top:3px;width:18px;height:18px;">
            <div style="flex:1;">
              <div><strong>${b.guest_name}</strong> — ${propLabel(b.rooms) || b.room_id}</div>
              <div style="font-size:12px;color:var(--muted);">${b.check_in} → ${b.check_out || 'Open'} · 📞 ${b.phone || '-'} · ${b.booking_mode} · ₹${(b.total_amount || 0).toLocaleString('en-IN')}</div>
              ${b.stay_group_id ? `<div style="font-size:10px;color:#F59E0B;">⚠️ Already in group: ${b.stay_group_id}</div>` : ''}
            </div>
          </label>
        `).join('')}
      ` : (groupBookings.length === 0 ? '<div class="sub" style="padding:10px;">No related bookings found within ±3 days of check-in.</div>' : '')}
      
      <div style="margin:14px 0 8px;">
        <label style="font-size:12px;font-weight:600;color:#484848;">Group Type</label>
        <select id="grpType" style="width:100%;padding:10px;border-radius:8px;border:1.5px solid var(--border);margin-top:4px;">
          <option value="WEDDING">💒 Wedding</option>
          <option value="FAMILY">👨‍👩‍👧 Family Trip</option>
          <option value="CORPORATE">💼 Corporate Event</option>
          <option value="FRIENDS">👥 Friends Group</option>
          <option value="OTHER">📌 Other</option>
        </select>
      </div>
      
      <div style="margin:10px 0;">
        <label style="font-size:12px;font-weight:600;color:#484848;">Notes (optional)</label>
        <textarea id="grpNotes" placeholder="e.g. Wedding - 35 guests - Full building" style="width:100%;padding:10px;border-radius:8px;border:1.5px solid var(--border);margin-top:4px;min-height:60px;">${currBk.notes || ''}</textarea>
      </div>
      
      <div class="btn-row" style="margin-top:16px;flex-wrap:wrap;gap:8px;">
        <button onclick="this.closest('.modal-overlay').remove()" class="outline">Cancel</button>
        ${existingGroupId ? `
          <button type="button" style="background:#4F46E5;color:#fff;font-weight:700;" onclick="this.closest('.modal-overlay').remove(); window.openMultiPropertyReceiptModal('${existingGroupId}')">
            🏢 Combined Group Receipt
          </button>
        ` : ''}
        <button style="background:#8B5CF6;color:#fff;" onclick="saveGroupBooking('${bookingId}')">
          🎊 ${existingGroupId ? 'Update Group' : 'Create Group'}
        </button>
        ${existingGroupId ? `<button class="danger" onclick="removeFromGroup('${bookingId}')">🚫 Remove from Group</button>` : ''}
      </div>
    </div>
  `;
  document.body.appendChild(modal);
};

window.saveGroupBooking = async function(bookingId) {
  const checkedIds = Array.from(document.querySelectorAll('.grp-check:checked')).map(cb => cb.dataset.bid);
  const grpType = document.getElementById('grpType').value;
  const notes = document.getElementById('grpNotes').value.trim();
  
  const { data: currBk } = await sb.from('guest_register')
    .select('stay_group_id, guest_name, check_in')
    .eq('booking_id', bookingId).single();
  
  let groupId = currBk.stay_group_id;
  if (!groupId) {
    const guestSlug = (currBk.guest_name || 'GUEST').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
    const dateSlug = (currBk.check_in || '').replace(/-/g, '');
    groupId = `GRP-${guestSlug}-${grpType}-${dateSlug}`;
  }
  
  const allBookingIds = [bookingId, ...checkedIds];
  
  const { error } = await sb.from('guest_register')
    .update({ 
      stay_group_id: groupId,
      notes: notes || null
    })
    .in('booking_id', allBookingIds);
  
  if (error) {
    if (window.fsn) fsn.error('Error', error.message);
    else alert('Error: ' + error.message);
    return;
  }
  
  document.querySelector('.modal-overlay')?.remove();
  if (window.fsn) fsn.success('Group Created', `${allBookingIds.length} bookings grouped as ${groupId}`);
  renderManageBookings();
};

window.removeFromGroup = async function(bookingId) {
  if (!confirm('Remove this booking from its group?')) return;
  
  const { error } = await sb.from('guest_register')
    .update({ stay_group_id: null })
    .eq('booking_id', bookingId);
  
  if (error) {
    if (window.fsn) fsn.error('Error', error.message);
    else alert('Error: ' + error.message);
    return;
  }
  
  document.querySelector('.modal-overlay')?.remove();
  if (window.fsn) fsn.success('Removed', 'Booking removed from group');
  renderManageBookings();
};



// ═══════════════════════════════════════════════════════════
// AUTO-FIX OVERFLOW: Detects bookings with negative due and
// redistributes extra payment to same guest's unpaid bookings
// ═══════════════════════════════════════════════════════════
async function autoFixOverflowPayments(silent = false) {
  // STRICT SAFETY: Never execute automatically or silently without direct user click
  if (silent) {
    console.warn('⚠️ autoFixOverflowPayments called with silent=true. Suppressed to prevent unauthorized data mutation.');
    return;
  }
  const btn = event?.target;
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Scanning...'; }

  try {
    // Fetch all active bookings
    const { data: allBks } = await sb.from('guest_register')
      .select('booking_id, guest_name, phone, total_amount, room_id, check_in, is_cancelled, rooms(nickname, unit_no)')
      .neq('is_cancelled', true);

    const { data: allPays } = await sb.from('payment_history')
      .select('booking_id, amount, verification_status')
      .neq('verification_status', 'rejected');

    // Calculate paid per booking
    const paidMap = {};
    (allPays || []).forEach(p => {
      paidMap[p.booking_id] = (paidMap[p.booking_id] || 0) + (p.amount || 0);
    });

    // Find bookings with negative due (overpaid)
    const overpaid = (allBks || []).filter(b => {
      const paid = paidMap[b.booking_id] || 0;
      return paid > (b.total_amount || 0);
    }).map(b => ({
      ...b,
      paid: paidMap[b.booking_id] || 0,
      overflow: (paidMap[b.booking_id] || 0) - (b.total_amount || 0)
    }));

    if (overpaid.length === 0) {
      if (!silent) alert('✅ No overpaid bookings found. Everything is balanced!');
      if (btn) { btn.disabled = false; btn.textContent = '🔧 Fix Overflow Payments'; }
      return;
    }

    // Build preview of adjustments
    const adjustments = [];

    for (const ob of overpaid) {
      let remaining = ob.overflow;
      // Find same guest's unpaid bookings
      const sameGuest = (allBks || []).filter(b => {
        if (b.booking_id === ob.booking_id) return false;
        if (b.phone && ob.phone && b.phone === ob.phone) return true;
        if (b.guest_name === ob.guest_name) return true;
        return false;
      }).sort((a, b) => (a.check_in || '').localeCompare(b.check_in || ''));

      for (const target of sameGuest) {
        if (remaining <= 0) break;
        const tPaid = paidMap[target.booking_id] || 0;
        const tDue = Math.max((target.total_amount || 0) - tPaid, 0);
        if (tDue <= 0) continue;
        const toMove = Math.min(remaining, tDue);
        adjustments.push({
          fromBk: ob.booking_id,
          fromRoom: ob.rooms?.nickname || ob.room_id,
          toBk: target.booking_id,
          toRoom: target.rooms?.nickname || target.room_id,
          guestName: ob.guest_name,
          amount: toMove
        });
        remaining -= toMove;
        // Update local paidMap so subsequent iterations know
        paidMap[target.booking_id] = tPaid + toMove;
        paidMap[ob.booking_id] = (paidMap[ob.booking_id] || 0) - toMove;
      }
    }

    if (adjustments.length === 0) {
      if (!silent) alert('⚠️ Found ' + overpaid.length + ' overpaid booking(s) but no matching unpaid bookings from same guest to adjust to.');
      if (btn) { btn.disabled = false; btn.textContent = '🔧 Fix Overflow Payments'; }
      return;
    }

    // Show preview modal
    const previewText = adjustments.map((a, i) =>
      (i + 1) + '. ' + a.guestName + ': Move ₹' + a.amount.toLocaleString('en-IN') +
      '\n   FROM: ' + a.fromRoom + ' (' + a.fromBk + ')' +
      '\n   TO:   ' + a.toRoom + ' (' + a.toBk + ')'
    ).join('\n\n');

    const confirmed = silent ? true : confirm(
      '🔧 OVERFLOW AUTO-FIX PREVIEW\n' +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n' +
      previewText +
      '\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      'Total adjustments: ' + adjustments.length + '\n' +
      'Apply these changes?'
    );

    if (!confirmed) {
      if (btn) { btn.disabled = false; btn.textContent = '🔧 Fix Overflow Payments'; }
      return;
    }

    if (btn) btn.textContent = '⏳ Applying...';

    // Apply adjustments
    let successCount = 0;
    for (const a of adjustments) {
      // 1. Add negative correction to source (reduces its paid amount)
      const { error: e1 } = await sb.from('payment_history').insert({
        booking_id: a.fromBk,
        amount: -a.amount,
        payment_mode: 'Adjustment',
        payment_date: new Date().toISOString().slice(0, 10),
        notes: 'Overflow auto-adjusted → ' + a.toBk + ' (' + a.toRoom + ')',
        received_by: "Firoz", handover_status: "handed_over",
        created_by: SESSION.userId,
        verification_status: 'verified'
      });

      // 2. Add positive payment to target
      const { error: e2 } = await sb.from('payment_history').insert({
        booking_id: a.toBk,
        amount: a.amount,
        payment_mode: 'Adjustment',
        payment_date: new Date().toISOString().slice(0, 10),
        notes: 'Overflow received from ' + a.fromBk + ' (' + a.fromRoom + ')',
        received_by: "Firoz", handover_status: "handed_over",
        created_by: SESSION.userId,
        verification_status: 'verified'
      });

      if (!e1 && !e2) {
        await recalcPaymentStatus(a.fromBk);
        await recalcPaymentStatus(a.toBk);
        successCount++;
      } else {
        console.error('Adjustment failed:', a, e1, e2);
      }
    }

    if (!silent) alert('✅ Done! ' + successCount + '/' + adjustments.length + ' adjustments applied successfully.');
    if (btn) { btn.disabled = false; btn.textContent = '🔧 Fix Overflow Payments'; }

    // Refresh bookings if visible
    if (typeof renderManageBookings === 'function' && location.hash.includes('bookings')) {
      renderManageBookings();
    }
  } catch (err) {
    if (!silent) alert('❌ Error: ' + err.message);
    if (btn) { btn.disabled = false; btn.textContent = '🔧 Fix Overflow Payments'; }
  }
}

window.autoFixOverflowPayments = autoFixOverflowPayments;

window.revertAutoAdjustmentsToday = async function () {
  if (!confirm('Kya aap auto-generated "Overflow auto-adjusted" adjustment records ko delete karke bookings ka balance restore karna chahte hain?')) return;
  try {
    const { data: list, error } = await sb.from('payment_history')
      .select('id, booking_id, amount, notes')
      .eq('payment_mode', 'Adjustment')
      .ilike('notes', '%Overflow%');

    if (error) throw error;
    if (!list || list.length === 0) {
      alert('Koi auto-adjusted record nahi mila.');
      return;
    }

    let count = 0;
    const affectedBks = new Set();
    for (const r of list) {
      const { error: delErr } = await sb.from('payment_history').delete().eq('id', r.id);
      if (!delErr) {
        count++;
        affectedBks.add(r.booking_id);
      }
    }
    for (const bId of affectedBks) {
      await recalcPaymentStatus(bId);
    }
    alert(`✅ Total ${count} auto-adjustment records successfully delete ho gaye aur ${affectedBks.size} bookings ka payment balance restore ho gaya!`);
    if (typeof renderDashboard === 'function' && location.hash.includes('dashboard')) renderDashboard();
    else if (typeof renderManageBookings === 'function') renderManageBookings();
  } catch (e) {
    alert('Error: ' + e.message);
  }
};

// ═══════════════════════════════════════════════════════════
// 💰 ADVANCE "RECEIVED BY" DROPDOWN (Cash Holder Integration)
// ═══════════════════════════════════════════════════════════
window.onAdvanceModeChange = async function() {
  const mode = document.getElementById('advMode')?.value;
  const row = document.getElementById('advReceivedByRow');
  const dropdown = document.getElementById('advReceivedBy');
  const label = document.getElementById('advReceivedByLabel');
  const custom = document.getElementById('advReceivedByCustom');
  
  if (!row || !dropdown) return;
  
  // Hide if no mode
  if (!mode) { 
    row.style.display = 'none'; 
    return; 
  }
  row.style.display = 'grid';
  
  // Update label based on mode
  if (mode === 'Cash') {
    label.innerHTML = '💵 Cash Received By *';
  } else if (mode === 'UPI') {
    label.innerHTML = '📱 UPI Received In *';
  } else if (mode === 'Bank') {
    label.innerHTML = '🏦 Bank Account *';
  } else {
    label.innerHTML = '💰 Received By *';
  }
  
  // Load holders + employees (cached)
  const data = await loadReceiveByHolders();
  const finalHolders = data.owners;
  const managers = data.manager;
  const receivers = data.employees;
  
  let html = '<option value="">-- Select --</option>';
  html += '<optgroup label="🏦 Overdraft Account">';
  html += '<option value="UHHS-OD">🏦 TUHH-OD (Direct App / Overdraft)</option>';
  html += '</optgroup>';
  
  if (mode === 'Cash') {
    // Cash: sabhi le sakte hain
    if (finalHolders.length) {
      html += '<optgroup label="🏢 Final (Company)">';
      finalHolders.forEach(n => html += `<option value="${n}">${n}</option>`);
      html += '</optgroup>';
    }
    if (managers.length) {
      html += '<optgroup label="👨‍💼 Manager">';
      managers.forEach(n => html += `<option value="${n}">${n}</option>`);
      html += '</optgroup>';
    }
    if (receivers.length) {
      html += '<optgroup label="👥 Staff / Receiver">';
      receivers.forEach(n => html += `<option value="${n}">${n}</option>`);
      html += '</optgroup>';
    }
  } else {
    // UPI/Bank/Airbnb: only company accounts (final)
    if (!finalHolders.some(o => (o || '').toLowerCase() === 'firoz')) {
      finalHolders.unshift('Firoz');
    }
    if (finalHolders.length) {
      html += '<optgroup label="🏢 Company Accounts">';
      finalHolders.forEach(n => html += `<option value="${n}">${n}</option>`);
      html += '</optgroup>';
    }
  }
  
  html += '<option value="__custom__">➕ Add New / Custom Name...</option>';
  dropdown.innerHTML = html;
  
  // Auto-select for online modes
  if (mode === 'UPI') {
    // UPI hamesha Firoz ke account me
    dropdown.value = 'Firoz';
    if (!dropdown.value && finalHolders.length > 0) {
      dropdown.value = finalHolders[0];
    }
  } else if (mode === 'Bank' || mode === 'Airbnb Payout') {
    // Bank/Airbnb → company account (Firoz default)
    if (finalHolders.includes('Firoz')) {
      dropdown.value = 'Firoz';
    } else if (finalHolders.length === 1) {
      dropdown.value = finalHolders[0];
    }
  }
  
  if (custom) { custom.style.display = 'none'; custom.value = ''; }
};

// Handle custom name toggle
window.onAdvReceivedByChange = function() {
  const dropdown = document.getElementById('advReceivedBy');
  const custom = document.getElementById('advReceivedByCustom');
  if (!custom) return;
  if (dropdown.value === '__custom__') {
    custom.style.display = 'block';
    setTimeout(() => custom.focus(), 50);
  } else {
    custom.style.display = 'none';
    custom.value = '';
  }
};

// Quick add new cash holder (inline)
window.quickAddCashHolder = async function() {
  const name = prompt('New receiver name:\n(e.g. Employee name, or "Company Bank")');
  if (!name || !name.trim()) return;
  
  const type = prompt('Type?\n\n• final  = Owner/Company (can hold big cash + online)\n• manager  = Manager (medium cash)\n• receiver = Staff (small cash only)\n\nEnter one:', 'receiver');
  if (!['final','manager','receiver'].includes(type)) { 
    alert('Invalid type. Use: final, manager, or receiver'); 
    return; 
  }
  
  const limit = type === 'final' ? 999999 : (type === 'manager' ? 50000 : 5000);
  const { error } = await sb.from('cash_holders').insert({ 
    name: name.trim(), type, is_active: true, spending_limit: limit 
  });
  
  if (error) { 
    alert('Error: ' + error.message); 
    return; 
  }
  
  // Refresh cache
  window._cashHoldersCache = null;
  
  // Reload dropdown & auto-select new one
  await window.onAdvanceModeChange();
  const dropdown = document.getElementById('advReceivedBy');
  if (dropdown) dropdown.value = name.trim();
  
  if (window.fsn?.success) fsn.success('Added', `✅ ${name} added as ${type}`);
};

// Get advance received_by value (for save)
window.getAdvReceivedBy = function() {
  const dropdown = document.getElementById('advReceivedBy');
  if (!dropdown) return null;
  if (dropdown.value === '__custom__') {
    return document.getElementById('advReceivedByCustom')?.value?.trim() || null;
  }
  return dropdown.value || null;
};

console.log('✅ Advance Received-By dropdown module loaded');

// ═══════════════════════════════════════════════════════════
// 💰 ADVANCE "RECEIVED BY" DROPDOWN (Cash Holder Integration)
// ═══════════════════════════════════════════════════════════
window.onAdvanceModeChange = async function() {
  const mode = document.getElementById('advMode')?.value;
  const row = document.getElementById('advReceivedByRow');
  const dropdown = document.getElementById('advReceivedBy');
  const label = document.getElementById('advReceivedByLabel');
  const custom = document.getElementById('advReceivedByCustom');
  
  if (!row || !dropdown) return;
  
  // Hide if no mode
  if (!mode) { 
    row.style.display = 'none'; 
    return; 
  }
  row.style.display = 'grid';
  
  // Update label based on mode
  if (mode === 'Cash') {
    label.innerHTML = '💵 Cash Received By *';
  } else if (mode === 'UPI') {
    label.innerHTML = '📱 UPI Received In *';
  } else if (mode === 'Bank') {
    label.innerHTML = '🏦 Bank Account *';
  } else {
    label.innerHTML = '💰 Received By *';
  }
  
  // Load holders + employees (cached)
  const data = await loadReceiveByHolders();
  const finalHolders = data.owners;
  const managers = data.manager;
  const receivers = data.employees;
  
  let html = '<option value="">-- Select --</option>';
  html += '<optgroup label="🏦 Overdraft Account">';
  html += '<option value="UHHS-OD">🏦 TUHH-OD (Direct App / Overdraft)</option>';
  html += '</optgroup>';
  
  if (mode === 'Cash') {
    // Cash: sabhi le sakte hain
    if (finalHolders.length) {
      html += '<optgroup label="🏢 Final (Company)">';
      finalHolders.forEach(n => html += `<option value="${n}">${n}</option>`);
      html += '</optgroup>';
    }
    if (managers.length) {
      html += '<optgroup label="👨‍💼 Manager">';
      managers.forEach(n => html += `<option value="${n}">${n}</option>`);
      html += '</optgroup>';
    }
    if (receivers.length) {
      html += '<optgroup label="👥 Staff / Receiver">';
      receivers.forEach(n => html += `<option value="${n}">${n}</option>`);
      html += '</optgroup>';
    }
  } else {
    // UPI/Bank/Airbnb: only company accounts (final)
    if (finalHolders.length) {
      html += '<optgroup label="🏢 Company Accounts">';
      finalHolders.forEach(n => html += `<option value="${n}">${n}</option>`);
      html += '</optgroup>';
    }
  }
  
  html += '<option value="__custom__">➕ Add New / Custom Name...</option>';
  dropdown.innerHTML = html;
  
  // Auto-select for online modes
  if (mode === 'UPI') {
    // UPI hamesha Firoz ke account me
    if (finalHolders.includes('Firoz')) {
      dropdown.value = 'Firoz';
    } else if (finalHolders.length > 0) {
      dropdown.value = finalHolders[0];
    }
  } else if (mode === 'Bank' || mode === 'Airbnb Payout') {
    // Bank/Airbnb → company account (Firoz default)
    if (finalHolders.includes('Firoz')) {
      dropdown.value = 'Firoz';
    } else if (finalHolders.length === 1) {
      dropdown.value = finalHolders[0];
    }
  }
  
  if (custom) { custom.style.display = 'none'; custom.value = ''; }
};

// Handle custom name toggle
window.onAdvReceivedByChange = function() {
  const dropdown = document.getElementById('advReceivedBy');
  const custom = document.getElementById('advReceivedByCustom');
  if (!custom) return;
  if (dropdown.value === '__custom__') {
    custom.style.display = 'block';
    setTimeout(() => custom.focus(), 50);
  } else {
    custom.style.display = 'none';
    custom.value = '';
  }
};

// Quick add new cash holder (inline)
window.quickAddCashHolder = async function() {
  const name = prompt('New receiver name:\n(e.g. Employee name, or "Company Bank")');
  if (!name || !name.trim()) return;
  
  const type = prompt('Type?\n\n• final  = Owner/Company (can hold big cash + online)\n• manager  = Manager (medium cash)\n• receiver = Staff (small cash only)\n\nEnter one:', 'receiver');
  if (!['final','manager','receiver'].includes(type)) { 
    alert('Invalid type. Use: final, manager, or receiver'); 
    return; 
  }
  
  const limit = type === 'final' ? 999999 : (type === 'manager' ? 50000 : 5000);
  const { error } = await sb.from('cash_holders').insert({ 
    name: name.trim(), type, is_active: true, spending_limit: limit 
  });
  
  if (error) { 
    alert('Error: ' + error.message); 
    return; 
  }
  
  // Refresh cache
  window._cashHoldersCache = null;
  
  // Reload dropdown & auto-select new one
  await window.onAdvanceModeChange();
  const dropdown = document.getElementById('advReceivedBy');
  if (dropdown) dropdown.value = name.trim();
  
  if (window.fsn?.success) fsn.success('Added', `✅ ${name} added as ${type}`);
};

// Get advance received_by value (for save)
window.getAdvReceivedBy = function() {
  const dropdown = document.getElementById('advReceivedBy');
  if (!dropdown) return null;
  if (dropdown.value === '__custom__') {
    return document.getElementById('advReceivedByCustom')?.value?.trim() || null;
  }
  return dropdown.value || null;
};

console.log('✅ Advance Received-By dropdown module loaded');

// ═══════════════════════════════════════════════════════════
// 💰 ADVANCE "RECEIVED BY" DROPDOWN (Cash Holder Integration)
// ═══════════════════════════════════════════════════════════
window.onAdvanceModeChange = async function() {
  const mode = document.getElementById('advMode')?.value;
  const row = document.getElementById('advReceivedByRow');
  const dropdown = document.getElementById('advReceivedBy');
  const label = document.getElementById('advReceivedByLabel');
  const custom = document.getElementById('advReceivedByCustom');
  
  if (!row || !dropdown) return;
  
  // Hide if no mode
  if (!mode) { 
    row.style.display = 'none'; 
    return; 
  }
  row.style.display = 'grid';
  
  // Update label based on mode
  if (mode === 'Cash') {
    label.innerHTML = '💵 Cash Received By *';
  } else if (mode === 'UPI') {
    label.innerHTML = '📱 UPI Received In *';
  } else if (mode === 'Bank') {
    label.innerHTML = '🏦 Bank Account *';
  } else {
    label.innerHTML = '💰 Received By *';
  }
  
  // Load holders + employees (cached)
  const data = await loadReceiveByHolders();
  const finalHolders = data.owners;
  const managers = data.manager;
  const receivers = data.employees;
  
  let html = '<option value="">-- Select --</option>';
  html += '<optgroup label="🏦 Overdraft Account">';
  html += '<option value="UHHS-OD">🏦 TUHH-OD (Direct App / Overdraft)</option>';
  html += '</optgroup>';
  
  if (mode === 'Cash') {
    // Cash: sabhi le sakte hain
    if (finalHolders.length) {
      html += '<optgroup label="🏢 Final (Company)">';
      finalHolders.forEach(n => html += `<option value="${n}">${n}</option>`);
      html += '</optgroup>';
    }
    if (managers.length) {
      html += '<optgroup label="👨‍💼 Manager">';
      managers.forEach(n => html += `<option value="${n}">${n}</option>`);
      html += '</optgroup>';
    }
    if (receivers.length) {
      html += '<optgroup label="👥 Staff / Receiver">';
      receivers.forEach(n => html += `<option value="${n}">${n}</option>`);
      html += '</optgroup>';
    }
  } else {
    // UPI/Bank/Airbnb: only company accounts (final)
    if (finalHolders.length) {
      html += '<optgroup label="🏢 Company Accounts">';
      finalHolders.forEach(n => html += `<option value="${n}">${n}</option>`);
      html += '</optgroup>';
    }
  }
  
  html += '<option value="__custom__">➕ Add New / Custom Name...</option>';
  dropdown.innerHTML = html;
  
  // Auto-select for online modes
  if (mode === 'UPI') {
    // UPI hamesha Firoz ke account me
    if (finalHolders.includes('Firoz')) {
      dropdown.value = 'Firoz';
    } else if (finalHolders.length > 0) {
      dropdown.value = finalHolders[0];
    }
  } else if (mode === 'Bank' || mode === 'Airbnb Payout') {
    // Bank/Airbnb → company account (Firoz default)
    if (finalHolders.includes('Firoz')) {
      dropdown.value = 'Firoz';
    } else if (finalHolders.length === 1) {
      dropdown.value = finalHolders[0];
    }
  }
  
  if (custom) { custom.style.display = 'none'; custom.value = ''; }
};

// Handle custom name toggle
window.onAdvReceivedByChange = function() {
  const dropdown = document.getElementById('advReceivedBy');
  const custom = document.getElementById('advReceivedByCustom');
  if (!custom) return;
  if (dropdown.value === '__custom__') {
    custom.style.display = 'block';
    setTimeout(() => custom.focus(), 50);
  } else {
    custom.style.display = 'none';
    custom.value = '';
  }
};

// Quick add new cash holder (inline)
window.quickAddCashHolder = async function() {
  const name = prompt('New receiver name:\n(e.g. Employee name, or "Company Bank")');
  if (!name || !name.trim()) return;
  
  const type = prompt('Type?\n\n• final  = Owner/Company (can hold big cash + online)\n• manager  = Manager (medium cash)\n• receiver = Staff (small cash only)\n\nEnter one:', 'receiver');
  if (!['final','manager','receiver'].includes(type)) { 
    alert('Invalid type. Use: final, manager, or receiver'); 
    return; 
  }
  
  const limit = type === 'final' ? 999999 : (type === 'manager' ? 50000 : 5000);
  const { error } = await sb.from('cash_holders').insert({ 
    name: name.trim(), type, is_active: true, spending_limit: limit 
  });
  
  if (error) { 
    alert('Error: ' + error.message); 
    return; 
  }
  
  // Refresh cache
  window._cashHoldersCache = null;
  
  // Reload dropdown & auto-select new one
  await window.onAdvanceModeChange();
  const dropdown = document.getElementById('advReceivedBy');
  if (dropdown) dropdown.value = name.trim();
  
  if (window.fsn?.success) fsn.success('Added', `✅ ${name} added as ${type}`);
};

// Get advance received_by value (for save)
window.getAdvReceivedBy = function() {
  const dropdown = document.getElementById('advReceivedBy');
  if (!dropdown) return null;
  if (dropdown.value === '__custom__') {
    return document.getElementById('advReceivedByCustom')?.value?.trim() || null;
  }
  return dropdown.value || null;
};

console.log('✅ Advance Received-By dropdown module loaded');

// ═══════════════════════════════════════════════════════════
// 💰 EDIT PAYMENT — Received By dropdown handler
// ═══════════════════════════════════════════════════════════
window.onEditPayModeChange = async function(initialReceiver) {
  const mode = document.getElementById('editPayMode')?.value || 'Cash';
  const dropdown = document.getElementById('editPayReceivedBy');
  const label = document.getElementById('editReceivedByLabel');
  const custom = document.getElementById('editPayReceivedByCustom');
  
  if (!dropdown) return;
  
  // Update label based on mode
  if (label) {
    if (mode === 'Cash') label.innerHTML = '💵 Cash Received By *';
    else if (mode === 'UPI') label.innerHTML = '📱 UPI Received In *';
    else if (mode === 'Bank') label.innerHTML = '🏦 Bank Account *';
    else label.innerHTML = '💰 Received By *';
  }
  
  let curr = initialReceiver;
  if (!curr) {
    curr = dropdown.value === '__custom__' ? (custom?.value?.trim() || '') : (dropdown.value || '');
  }

  if (typeof window.populateReceivedByDropdown === 'function') {
    await window.populateReceivedByDropdown(dropdown, mode, curr, custom);
    return;
  }
  
  // Load holders + employees (cached)
  const dataE = await loadReceiveByHolders();
  const finalH = dataE.owners;
  const mgrH = dataE.manager;
  const recvH = dataE.employees;
  
  let html = '<option value="">-- Select --</option>';
  html += '<optgroup label="🏦 Overdraft Account">';
  html += '<option value="UHHS-OD">🏦 TUHH-OD (Direct App / Overdraft)</option>';
  html += '</optgroup>';
  
  if (mode === 'Cash') {
    if (finalH.length) {
      html += '<optgroup label="🏢 Final (Company)">';
      finalH.forEach(n => html += `<option value="${n}">${n}</option>`);
      html += '</optgroup>';
    }
    if (mgrH.length) {
      html += '<optgroup label="👨‍💼 Manager">';
      mgrH.forEach(n => html += `<option value="${n}">${n}</option>`);
      html += '</optgroup>';
    }
    if (recvH.length) {
      html += '<optgroup label="👥 Staff / Receiver">';
      recvH.forEach(n => html += `<option value="${n}">${n}</option>`);
      html += '</optgroup>';
    }
  } else {
    // UPI/Bank/Airbnb → only company (final) accounts
    if (finalH.length) {
      html += '<optgroup label="🏢 Company Accounts">';
      finalH.forEach(n => html += `<option value="${n}">${n}</option>`);
      html += '</optgroup>';
    }
  }
  
  html += '<option value="__custom__">➕ Custom Name...</option>';
  dropdown.innerHTML = html;
  
  if (curr) {
    dropdown.value = curr;
    if (dropdown.value !== curr && custom) {
      dropdown.value = '__custom__';
      custom.value = curr;
      custom.style.display = 'block';
    }
  } else if (mode === 'UPI' || mode === 'Bank' || mode === 'Airbnb Payout') {
    if (finalH.includes('Firoz')) dropdown.value = 'Firoz';
    else if (finalH.length === 1) dropdown.value = finalH[0];
  }
  
  if (!curr && custom) { custom.style.display = 'none'; custom.value = ''; }
};

window.onEditReceivedByChange = function() {
  const dropdown = document.getElementById('editPayReceivedBy');
  const custom = document.getElementById('editPayReceivedByCustom');
  if (!custom) return;
  if (dropdown.value === '__custom__') {
    custom.style.display = 'block';
    setTimeout(() => custom.focus(), 50);
  } else {
    custom.style.display = 'none';
    custom.value = '';
  }
};

console.log('✅ Edit Payment Received-By module loaded');

// ═══════════════════════════════════════════════════════════
// 🌟 RETURNING GUEST AUTO-DETECTION & 1-CLICK AUTO-FILL ENGINE
// Instantly detects if guest stayed before (with or without +91 / 0)
// Auto-populates guest name, verifies VIP status & reuses past IDs
// ═══════════════════════════════════════════════════════════
window.checkReturningGuest = async function(rawPhone, selectId = 'guestPhoneCC') {
  const warnEl = document.getElementById('guestRatingWarning');
  if (!warnEl) return;

  if (!rawPhone || /x/i.test(String(rawPhone))) {
    warnEl.innerHTML = '';
    return;
  }

  const selCC = (document.getElementById(selectId)?.value || '91').replace(/\D/g, '') || '91';
  const pNorm = window.normalizePhone ? window.normalizePhone(rawPhone, selCC) : { core10: String(rawPhone).replace(/\D/g, '').slice(-10) };
  const corePhone = pNorm.core10 || '';

  if (corePhone.length < 7) {
    warnEl.innerHTML = '';
    return;
  }

  warnEl.innerHTML = `
    <div style="padding:10px 14px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;font-size:12px;color:#64748B;display:flex;align-items:center;gap:8px;">
      <span class="spinner-sm" style="width:14px;height:14px;border:2px solid #CBD5E1;border-top-color:#0F172A;border-radius:50%;display:inline-block;animation:spin 0.6s linear infinite;"></span>
      <span>Checking guest stay history for <strong>${escapeHtml(pNorm.formatted || corePhone)}</strong>...</span>
    </div>`;

  try {
    const { data: previous, error } = await sb.from('guest_register')
      .select('booking_id, guest_name, phone, room_id, check_in, check_out, total_amount, client_rating, rating_notes, id_proof_type, id_proof_no, id_proof_photo_path, id_proof_photo_paths, id_proof_front_paths, id_proof_back_paths, vehicle_name, vehicle_number, rooms(nickname, property_name)')
      .or(`phone.ilike.%${corePhone}%,notes.ilike.%${corePhone}%`)
      .neq('is_cancelled', true)
      .order('check_in', { ascending: false })
      .limit(15);

    if (error) throw error;

    if (!previous || previous.length === 0) {
      warnEl.innerHTML = `
        <div style="padding:10px 14px;background:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;font-size:12px;color:#166534;display:flex;align-items:center;gap:8px;">
          <span>✓</span>
          <div>
            <strong>New Guest</strong> — No previous stays recorded with ${escapeHtml(pNorm.formatted || corePhone)}.
          </div>
        </div>`;
      return;
    }

    // Save stays in memory for 1-click auto-fill
    window._allReturningGuestStays = previous;
    const mostRecent = previous[0];

    // Auto-fill guest name if field is empty
    const gNameInput = document.getElementById('guestName');
    if (gNameInput && !gNameInput.value.trim() && mostRecent.guest_name) {
      gNameInput.value = mostRecent.guest_name;
      gNameInput.style.backgroundColor = '#F0FDF4';
      setTimeout(() => { gNameInput.style.backgroundColor = ''; }, 1200);
    }

    // Calculate stay metrics
    const totalStays = previous.length;
    const totalSpent = previous.reduce((acc, curr) => acc + (Number(curr.total_amount) || 0), 0);
    const goodRatings = previous.filter(p => p.client_rating === 'good' || Number(p.client_rating) >= 4).length;
    const badRatings = previous.filter(p => p.client_rating === 'bad' || (p.client_rating && Number(p.client_rating) <= 2)).length;
    
    let ratingTagClass = 'normal';
    let ratingTagLabel = '⭐ Returning Guest';
    if (badRatings > 0) {
      ratingTagClass = 'warning';
      ratingTagLabel = `⚠️ Caution (${badRatings} Bad Flag)`;
    } else if (goodRatings > 0 || totalStays >= 2) {
      ratingTagClass = 'trusted';
      ratingTagLabel = '🌟 5-Star VIP Guest';
    }

    const lastProperty = mostRecent.rooms?.nickname || mostRecent.rooms?.property_name || mostRecent.room_id || 'UHH Stay';
    const lastDates = (mostRecent.check_in && mostRecent.check_out) ? `${formatDate(mostRecent.check_in)} to ${formatDate(mostRecent.check_out)}` : (mostRecent.check_in || 'Recent');

    // Build notes preview if any notes exist
    const notesWithContent = previous.filter(p => p.rating_notes && p.rating_notes.trim());
    let notesPreviewHtml = '';
    if (notesWithContent.length) {
      notesPreviewHtml = `
        <div style="margin-top:6px;font-size:11px;color:#CBD5E1;background:rgba(0,0,0,0.25);padding:6px 10px;border-radius:6px;border-left:3px solid #F59E0B;">
          <strong>Manager Note (${notesWithContent[0].check_in || 'Last Stay'}):</strong> "${escapeHtml(notesWithContent[0].rating_notes.slice(0, 110))}"
        </div>`;
    }

    warnEl.innerHTML = `
      <div class="repeat-guest-card">
        <div class="rg-header">
          <span class="rg-badge">🌟 RETURNING GUEST DETECTED</span>
          <span class="rg-stays">📅 Stayed ${totalStays} time${totalStays > 1 ? 's' : ''} previously</span>
        </div>
        <div class="rg-body">
          <div class="rg-name">
            <span>${escapeHtml(mostRecent.guest_name || 'Guest')}</span>
            <span class="rg-rating-tag ${ratingTagClass}">${ratingTagLabel}</span>
          </div>
          <div class="rg-meta">
            💰 Lifetime Revenue: <strong>₹${totalSpent.toLocaleString('en-IN')}</strong> · 
            🏡 Last Stay: <strong>${escapeHtml(lastProperty)}</strong> (${escapeHtml(lastDates)})
          </div>
          ${notesPreviewHtml}
          <div style="margin-top:10px;padding:8px 10px;background:rgba(255,255,255,0.08);border-radius:8px;border:1px dashed rgba(255,255,255,0.2);">
            <div style="font-size:11px;font-weight:800;color:#F8FAFC;margin-bottom:6px;display:flex;align-items:center;gap:5px;">
              <span>🏠 Previous Properties Stayed (${totalStays}):</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:5px;">
              ${previous.slice(0, 4).map(p => {
                const rNick = p.rooms?.nickname || p.rooms?.property_name || p.room_id || 'Homestay';
                const dates = (p.check_in && p.check_out) ? `${formatDate(p.check_in)} → ${formatDate(p.check_out)}` : (p.check_in || '-');
                return `
                  <div style="display:flex;justify-content:space-between;align-items:center;background:rgba(0,0,0,0.25);padding:5px 8px;border-radius:6px;font-size:11.5px;color:#F1F5F9;">
                    <span>🏠 <strong>${escapeHtml(rNick)}</strong> (${escapeHtml(dates)})</span>
                    <span style="font-weight:800;color:#34D399;">₹${(Number(p.total_amount) || 0).toLocaleString('en-IN')}</span>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
        <div class="rg-actions">
          <button type="button" class="rg-btn primary" onclick="window.autoFillReturningGuestDetails('${corePhone}')" title="Fill name, IDs, and link saved documents">
            ⚡ 1-Click Auto-Fill (Name &amp; Saved IDs)
          </button>
          <button type="button" class="rg-btn outline" onclick="window.viewGuestStayHistory('${corePhone}')" title="View all past bookings">
            📜 View Stay History (${totalStays})
          </button>
        </div>
      </div>`;
  } catch (err) {
    console.warn('Error fetching guest history:', err);
    warnEl.innerHTML = '';
  }
};

window.checkGuestRating = window.checkReturningGuest; // Backward compatibility alias

// 1-Click Auto-fill guest details from previous stay
window.autoFillReturningGuestDetails = function(corePhone) {
  const stays = window._allReturningGuestStays || [];
  const mostRecent = stays[0];
  if (!mostRecent) return;

  // 1. Guest Name
  const gn = document.getElementById('guestName');
  if (gn && mostRecent.guest_name) gn.value = mostRecent.guest_name;

  // 2. ID Proof Type & Number
  const idType = document.getElementById('idType');
  const idNo = document.getElementById('idNo');
  if (idType && mostRecent.id_proof_type) idType.value = mostRecent.id_proof_type;
  if (idNo && mostRecent.id_proof_no) idNo.value = mostRecent.id_proof_no;

  // 3. Vehicles
  const vName = document.getElementById('vehicleName');
  const vNo = document.getElementById('vehicleNumber');
  if (vName && mostRecent.vehicle_name) vName.value = mostRecent.vehicle_name;
  if (vNo && mostRecent.vehicle_number) vNo.value = mostRecent.vehicle_number;

  // 4. Reuse Saved ID Proof Photos
  if (mostRecent.id_proof_photo_path || mostRecent.id_proof_photo_paths || mostRecent.id_proof_front_paths) {
    window._rebookedGuestData = {
      id_proof_type: mostRecent.id_proof_type,
      id_proof_no: mostRecent.id_proof_no,
      id_proof_photo_path: mostRecent.id_proof_photo_path,
      id_proof_photo_paths: mostRecent.id_proof_photo_paths,
      id_proof_front_paths: mostRecent.id_proof_front_paths,
      id_proof_back_paths: mostRecent.id_proof_back_paths
    };

    const idSummary = document.getElementById('idUploadSummary') || document.getElementById('idSlot1');
    if (idSummary) {
      const banner = document.createElement('div');
      banner.id = 'reusedIdsNotification';
      banner.style.cssText = 'padding:10px 14px;background:#ECFDF5;border:1.5px solid #10B981;border-radius:8px;font-size:12.5px;color:#065F46;margin-bottom:10px;font-weight:700;display:flex;align-items:center;justify-content:space-between;';
      banner.innerHTML = `
        <span>✅ Verified ID Proof documents linked from stay (${mostRecent.check_in || 'previous'}). No re-upload required!</span>
        <button type="button" onclick="window._rebookedGuestData=null;this.parentElement.remove()" style="background:none;border:none;color:#EF4444;font-size:11px;font-weight:800;cursor:pointer;">Clear</button>
      `;
      document.getElementById('reusedIdsNotification')?.remove();
      idSummary.parentElement.insertBefore(banner, idSummary);
    }
  }

  if (window.fsn?.success) {
    fsn.success('Auto-filled', `Returning guest details for ${mostRecent.guest_name} loaded!`);
  } else {
    alert(`✅ Auto-filled details for returning guest ${mostRecent.guest_name}!`);
  }
};

// View Stay History Modal
window.viewGuestStayHistory = function(corePhone) {
  const stays = window._allReturningGuestStays || [];
  if (!stays.length) return;

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.innerHTML = `
    <div class="modal-box" style="max-width:700px;position:relative;">
      <button type="button" class="modal-close-prominent" onclick="this.closest('.modal-overlay').remove()" title="Close (ESC)" aria-label="Close">✕</button>
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;padding-right:40px;">
        <span style="font-size:24px;">📜</span>
        <div>
          <h2 style="margin:0;font-size:18px;font-weight:800;color:#0F172A;">Past Stay History — ${escapeHtml(stays[0].guest_name || 'Guest')}</h2>
          <div style="font-size:12px;color:#64748B;">Phone: <strong>${escapeHtml(stays[0].phone || corePhone)}</strong> · ${stays.length} total stays</div>
        </div>
      </div>
      <div style="max-height:60vh;overflow-y:auto;display:flex;flex-direction:column;gap:10px;">
        ${stays.map(s => `
          <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px 14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
              <strong style="color:#0F172A;font-size:13.5px;">🏡 ${escapeHtml(s.rooms?.nickname || s.rooms?.property_name || s.room_id || 'Unit')}</strong>
              <span style="font-weight:800;color:#10B981;font-size:13px;">₹${(Number(s.total_amount) || 0).toLocaleString('en-IN')}</span>
            </div>
            <div style="font-size:11.5px;color:#64748B;">
              📅 Dates: <strong>${formatDate(s.check_in)} → ${formatDate(s.check_out)}</strong> · ID: <code>${escapeHtml(s.booking_id)}</code>
            </div>
            ${s.client_rating ? `
              <div style="margin-top:5px;font-size:11.5px;font-weight:700;color:${s.client_rating === 'good' ? '#059669' : (s.client_rating === 'bad' ? '#DC2626' : '#D97706')};">
                Rating: ${s.client_rating === 'good' ? '⭐ Good' : (s.client_rating === 'bad' ? '⚠️ Bad' : 'ℹ️ Normal')}
                ${s.rating_notes ? `· "${escapeHtml(s.rating_notes)}"` : ''}
              </div>
            ` : ''}
          </div>
        `).join('')}
      </div>
      <div style="margin-top:16px;display:flex;justify-content:flex-end;">
        <button type="button" class="btn-sm outline" onclick="this.closest('.modal-overlay').remove()" style="padding:8px 18px;font-weight:700;">
          Close
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
};

// Real-time debounce on typing guest phone or alternate phone (auto-detects +CC cleanly)
let _guestPhoneInputDebounce = null;
window.handleGuestAltPhoneInput = function(val, selectId = 'guestAltPhoneCC', inputEl = null) {
  if (inputEl && typeof window.syncPhoneCountryFromRaw === 'function') {
    const parsed = window.syncPhoneCountryFromRaw(val, selectId, inputEl);
    val = inputEl.value || parsed?.local || val;
  }
  clearTimeout(_guestPhoneInputDebounce);
  _guestPhoneInputDebounce = setTimeout(() => {
    window.checkReturningGuest(val, selectId);
  }, 250);
};
window.handleGuestPhoneInput = function(val, selectId = 'guestPhoneCC', inputEl = null) {
  if (inputEl && typeof window.syncPhoneCountryFromRaw === 'function') {
    const parsed = window.syncPhoneCountryFromRaw(val, selectId, inputEl);
    val = inputEl.value || parsed?.local || val;
  }
  clearTimeout(_guestPhoneInputDebounce);
  _guestPhoneInputDebounce = setTimeout(() => {
    window.checkReturningGuest(val, selectId);
  }, 250);
};

// Handle pasting phone number (preserves +1 / +44 / +971 country codes and defaults to +91 for 10 digits)
window.handleGuestPhonePaste = function(event, inputEl, selectId = 'guestPhoneCC') {
  event.preventDefault();
  const raw = (event.clipboardData || window.clipboardData).getData('text');
  const selCC = (document.getElementById(selectId)?.value || '91').replace(/\D/g, '') || '91';
  if (typeof window.syncPhoneCountryFromRaw === 'function') {
    const parsed = window.syncPhoneCountryFromRaw(raw, selectId, inputEl);
    const cleanVal = parsed?.local || raw.replace(/\D/g, '');
    if (inputEl) inputEl.value = cleanVal;
    window.checkReturningGuest(cleanVal, selectId);
    return;
  }
  const pNorm = window.normalizePhone ? window.normalizePhone(raw, selCC) : { core10: raw.replace(/\D/g, '').slice(-10) };
  const cleaned = pNorm.local || pNorm.core10 || raw.replace(/\D/g, '');
  if (inputEl) {
    inputEl.value = cleaned;
    window.checkReturningGuest(cleaned, selectId);
  }
};

// Real-time suggestions when typing guest name
let _guestNameDebounce = null;
window.handleGuestNameInput = function(val) {
  const sugBox = document.getElementById('guestNameSuggestions');
  if (!sugBox) return;

  const name = (val || '').trim();
  if (name.length < 3) {
    sugBox.style.display = 'none';
    sugBox.innerHTML = '';
    return;
  }

  clearTimeout(_guestNameDebounce);
  _guestNameDebounce = setTimeout(async () => {
    let pool = window._allBookings || window._sbkState?.cachedBookings || [];
    let matches = pool.filter(b => b.guest_name && b.guest_name.toLowerCase().includes(name.toLowerCase()));

    if (!matches.length && window.sb) {
      try {
        const { data } = await sb.from('guest_register')
          .select('booking_id, guest_name, phone, room_id, total_amount')
          .ilike('guest_name', `%${name}%`)
          .order('check_in', { ascending: false })
          .limit(5);
        if (data) matches = data;
      } catch(e) {}
    }

    // Deduplicate by normalized phone or name
    const uniqueMap = new Map();
    matches.forEach(m => {
      const key = (m.phone ? m.phone.slice(-10) : '') || m.guest_name;
      if (!uniqueMap.has(key)) uniqueMap.set(key, m);
    });
    const uniqueMatches = Array.from(uniqueMap.values()).slice(0, 4);

    if (!uniqueMatches.length) {
      sugBox.style.display = 'none';
      return;
    }

    sugBox.innerHTML = uniqueMatches.map(m => `
      <div class="guest-suggest-item" onclick="document.getElementById('guestName').value='${escapeHtml(m.guest_name)}';if(document.getElementById('guestPhone')){document.getElementById('guestPhone').value='${escapeHtml(m.phone||'')}';window.checkReturningGuest('${escapeHtml(m.phone||'')}');}this.parentElement.style.display='none';">
        <div>
          <strong>${escapeHtml(m.guest_name)}</strong>
          <div class="sub">📱 ${escapeHtml(m.phone || 'No phone')} · Unit ${escapeHtml(m.room_id || '')}</div>
        </div>
        <span style="color:#059669;font-weight:700;font-size:11px;">Select ➔</span>
      </div>
    `).join('');
    sugBox.style.display = 'block';
  }, 280);
};


console.log('✅ Guest Rating lookup module loaded');


window.delBooking = delBooking;
window.deleteBooking = delBooking;

// ═══════════════════════════════════════════════════════════
// 🛡️ SECURITY DEPOSIT MANAGEMENT MODAL & HELPERS
// ═══════════════════════════════════════════════════════════

window.toggleSecurityDepositBox = function() {
  const chk = document.getElementById('hasSecurityDeposit');
  const box = document.getElementById('securityDepositBox');
  if (box) box.style.display = chk && chk.checked ? 'block' : 'none';
  if (chk && chk.checked && typeof loadReceiveByHolders === 'function') {
    loadReceiveByHolders().then(data => {
      const el = document.getElementById('secReceivedBy');
      if (!el) return;
      const curr = el.value || 'Firoz';
      const allHolders = [...(data.owners || []), ...(data.manager || []), ...(data.employees || [])];
      el.innerHTML = '<option value="">-- Select Receiver --</option>' +
        allHolders.map(h => `<option value="${escapeHtml(h)}" ${h === curr ? 'selected' : ''}>${escapeHtml(h)}</option>`).join('');
    });
  }
};

window.toggleEditSecBox = function() {
  const chk = document.getElementById('eHasSecDeposit');
  const box = document.getElementById('eSecBox');
  if (box) box.style.display = chk && chk.checked ? 'block' : 'none';
};

window.calcEditSecRefund = function() {
  const deposit = parseFloat(document.getElementById('eSecAmount')?.value) || 0;
  const ded = parseFloat(document.getElementById('eSecDeductedAmt')?.value) || 0;
  const refundEl = document.getElementById('eSecRefundAmt');
  if (refundEl) {
    refundEl.value = Math.max(0, deposit - ded);
  }
};

window.onEditSecStatusChange = function() {
  const st = document.getElementById('eSecStatus')?.value;
  const deposit = parseFloat(document.getElementById('eSecAmount')?.value) || 0;
  const dedEl = document.getElementById('eSecDeductedAmt');
  const refEl = document.getElementById('eSecRefundAmt');
  const dateEl = document.getElementById('eSecRefundDate');
  const today = new Date().toISOString().slice(0, 10);

  if (st === 'refunded') {
    if (dedEl) dedEl.value = 0;
    if (refEl) refEl.value = deposit;
    if (dateEl && !dateEl.value) dateEl.value = today;
  } else if (st === 'retained') {
    if (dedEl) dedEl.value = deposit;
    if (refEl) refEl.value = 0;
    if (dateEl && !dateEl.value) dateEl.value = today;
  } else if (st === 'partially_refunded') {
    if (dateEl && !dateEl.value) dateEl.value = today;
    window.calcEditSecRefund();
  }
};

// Main Security Deposit Modal (Quick Action)
window.showSecurityDepositModal = async function(bkId) {
  if (window.SESSION?.role === 'caretaker') {
    if (window.fsn) fsn.error('View Only', 'Caretakers security deposit modify nahi kar sakte.');
    return;
  }
  let b = (window._allBookings || []).find(x => x.booking_id === bkId);
  if (!b) {
    const { data } = await sb.from('guest_register').select('*, rooms(*)').eq('booking_id', bkId).single();
    b = data;
  }
  if (!b) {
    if (window.fsn) fsn.error('Error', 'Booking not found');
    else alert('Booking not found');
    return;
  }

  const sec = getSecurityDeposit(b);
  const rooms = b.rooms || {};
  const propName = propLabel(rooms) || b.room_id;

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };

  modal.innerHTML = `
    <div class="modal-box" style="max-width:550px;max-height:90vh;overflow-y:auto;">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
        <span style="font-size:24px;">🛡️</span>
        <div>
          <h2 style="margin:0;font-size:18px;">Security Deposit (सुरक्षा जमा)</h2>
          <div style="font-size:12px;color:var(--muted);">${escapeHtml(b.guest_name || 'Guest')} · ${escapeHtml(propName)}</div>
        </div>
      </div>

      <div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:8px;padding:10px 12px;margin-bottom:14px;font-size:12px;color:#5E1438;display:flex;justify-content:space-between;align-items:center;">
        <div>
          <strong>Stay Dates:</strong> ${b.check_in || '-'} ➔ ${b.check_out || '-'}<br>
          <strong>Total Stay Bill:</strong> ₹${(b.total_amount || 0).toLocaleString('en-IN')} (Stay Revenue se alag)
        </div>
        <div style="text-align:right;">
          <span style="font-size:11px;background:#FEF3C7;color:#5E1438;font-weight:700;padding:3px 8px;border-radius:12px;display:inline-block;">Not In Revenue</span>
        </div>
      </div>

      <!-- Current Status Summary Card -->
      <div id="secModalCurrentStatus" style="background:${sec.status === 'collected' ? '#FFFBEB' : (sec.status === 'refunded' ? '#F0FDF4' : (sec.status === 'partially_refunded' ? '#FAF5FF' : (sec.status === 'retained' ? '#FEF2F2' : '#FFFBEB')))};border:1.5px solid ${sec.status === 'collected' ? '#B5892D' : (sec.status === 'refunded' ? '#22C55E' : (sec.status === 'partially_refunded' ? '#A855F7' : (sec.status === 'retained' ? '#EF4444' : '#F59E0B')))};border-radius:10px;padding:14px;margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;">
          <div>
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#64748B;">Current Status</div>
            <div style="font-size:17px;font-weight:800;color:#1E293B;margin-top:2px;">
              ${sec.status === 'collected' ? '🔵 Deposit Held (जमा है)' : (sec.status === 'refunded' ? '🟢 Fully Refunded (पूरा वापस किया)' : (sec.status === 'partially_refunded' ? '🟣 Partially Refunded (डैमेज काटकर वापस)' : (sec.status === 'retained' ? '🔴 Retained for Damage (पूरा जब्त)' : '🟡 Pending Collection (लेना बाकी)')))}
            </div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:11px;color:#64748B;">Security Amount</div>
            <div style="font-size:18px;font-weight:800;color:#3A071E;">₹${(sec.amount || 0).toLocaleString('en-IN')}</div>
          </div>
        </div>

        ${sec.receivedDate || sec.receivedBy ? `
          <div style="margin-top:8px;padding-top:8px;border-top:1px dashed rgba(0,0,0,0.1);font-size:12px;color:#475569;">
            📥 <strong>Received:</strong> ${sec.receivedDate || '-'} via <strong>${sec.mode || 'UPI'}</strong>${sec.receivedBy ? ' by <strong>' + escapeHtml(sec.receivedBy) + '</strong>' : ''}${sec.notes ? ' · Note: ' + escapeHtml(sec.notes) : ''}
          </div>
        ` : ''}

        ${sec.status === 'partially_refunded' || sec.status === 'retained' || sec.status === 'refunded' ? `
          <div style="margin-top:8px;padding-top:8px;border-top:1px dashed rgba(0,0,0,0.1);font-size:12px;color:#475569;">
            ${(sec.deductedAmount || 0) > 0 ? `⚠️ <strong>Damage Deducted:</strong> <span style="color:#DC2626;font-weight:700;">₹${sec.deductedAmount.toLocaleString('en-IN')}</span> (Reason: ${escapeHtml(sec.deductionReason || 'Damage')})<br>` : ''}
            💸 <strong>Refund Processed:</strong> <span style="color:#16A34A;font-weight:700;">₹${(sec.refundAmount || 0).toLocaleString('en-IN')}</span> on ${sec.refundDate || '-'} via ${sec.refundMode || 'UPI'}${sec.refundedBy ? ' by ' + escapeHtml(sec.refundedBy) : ''}
          </div>
        ` : ''}
      </div>

      <!-- Action Tabs / Form -->
      <div style="display:flex;gap:6px;border-bottom:2px solid var(--border);margin-bottom:12px;">
        <button type="button" id="secTabCollect" class="dash-pill-btn active" style="border-radius:6px 6px 0 0;font-weight:700;padding:6px 14px;" onclick="switchSecTab('collect')">📥 1. Collection (कब/कैसे मिला)</button>
        <button type="button" id="secTabRefund" class="dash-pill-btn" style="border-radius:6px 6px 0 0;font-weight:700;padding:6px 14px;" onclick="switchSecTab('refund')">📤 2. Refund & Damage (कटौती & वापसी)</button>
      </div>

      <!-- TAB 1: Collection Form -->
      <div id="secViewCollect">
        <div class="form-grid">
          <div class="form-group">
            <label>Deposit Amount ₹ *</label>
            <input id="mSecAmt" type="number" value="${sec.amount || 2000}" />
          </div>
          <div class="form-group">
            <label>Collection Status</label>
            <select id="mSecStatus">
              <option value="collected" ${sec.status === 'collected' || sec.status === 'none' ? 'selected' : ''}>✅ Received & Held (जमा हो गया)</option>
              <option value="pending" ${sec.status === 'pending' ? 'selected' : ''}>⏳ Pending (लेना बाकी है)</option>
            </select>
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Date Received (कब मिला) *</label>
            <input id="mSecDate" type="date" value="${sec.receivedDate || new Date().toISOString().slice(0, 10)}" />
          </div>
          <div class="form-group">
            <label>Mode (कैसे मिला)</label>
            <select id="mSecMode" onchange="if(window.onModalSecModeChange) onModalSecModeChange()">
              <option value="UPI" ${sec.mode === 'UPI' ? 'selected' : ''}>UPI</option>
              <option value="Cash" ${sec.mode === 'Cash' ? 'selected' : ''}>Cash</option>
              <option value="Bank" ${sec.mode === 'Bank' ? 'selected' : ''}>Bank Transfer</option>
            </select>
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label id="mSecReceivedByLabel">Received By (किसने लिया) *</label>
            <select id="mSecReceivedBy" onchange="if(window.onReceiverDropdownChange) onReceiverDropdownChange(this, 'mSecReceivedByCustom')" style="width:100%;padding:8px;border-radius:6px;border:1px solid #CBD5E1;">
              <option value="">Loading receivers...</option>
            </select>
            <input id="mSecReceivedByCustom" type="text" placeholder="Enter custom name..." style="display:none;margin-top:6px;width:100%;padding:8px;border-radius:6px;border:1px solid #CBD5E1;" />
          </div>
          <div class="form-group">
            <label>Note / Transaction Ref</label>
            <input id="mSecNotes" value="${escapeHtml(sec.notes || '')}" placeholder="e.g. UTR 4209... / In cash drawer" />
          </div>
        </div>
        <div style="display:flex;gap:8px;margin-top:14px;">
          <button type="button" class="outline" onclick="this.closest('.modal-overlay').remove()" style="flex:1;">Close</button>
          <button type="button" style="background:#3A071E;color:#fff;font-weight:700;flex:2;" onclick="submitSecurityCollection('${bkId}')">💾 Save Collection Details</button>
        </div>
      </div>

      <!-- TAB 2: Settlement / Damage & Refund Form -->
      <div id="secViewRefund" style="display:none;">
        <div style="background:#FAF5FF;border:1px solid #E9D5FF;border-radius:8px;padding:10px 12px;margin-bottom:12px;font-size:12px;color:#6B21A8;">
          💡 <strong>Property Inspection & Damage Settlement:</strong><br>
          Agar flat me koi nuksan ya damage hua hai to deduction amount enter karein. Net refund amount automatically calculate ho jayega (<code>Deposit - Damage</code>).
        </div>

        <div class="form-grid">
          <div class="form-group">
            <label>Deposit Held ₹</label>
            <input id="mSecHeldAmt" type="number" readonly value="${sec.amount || 0}" style="background:#F1F5F9;font-weight:700;color:#0F172A;" />
          </div>
          <div class="form-group">
            <label>Damage / Penalty Deduction ₹</label>
            <input id="mSecDedAmt" type="number" value="${sec.deductedAmount || 0}" oninput="calcModalSecRefund()" placeholder="₹0 agar koi nuksan nahi" />
          </div>
        </div>

        <div class="form-group">
          <label>Deduction Reason (डैमेज / नुक़सान का कारण)</label>
          <input id="mSecDedReason" value="${escapeHtml(sec.deductionReason || '')}" placeholder="e.g. Broken bedside lamp, glass tabletop crack, sofa deep stain" />
        </div>

        <div class="form-grid">
          <div class="form-group">
            <label>Net Refund Amount ₹ (auto-calculated)</label>
            <input id="mSecNetRefund" type="number" value="${sec.refundAmount || sec.amount || 0}" style="background:#F0FDF4;font-weight:800;color:#166534;font-size:15px;" />
          </div>
          <div class="form-group">
            <label>Refund Date (कब वापस किया) *</label>
            <input id="mSecRefDate" type="date" value="${sec.refundDate || new Date().toISOString().slice(0, 10)}" />
          </div>
        </div>

        <div class="form-grid">
          <div class="form-group">
            <label>Refund Mode (कैसे वापस किया) *</label>
            <select id="mSecRefMode" onchange="if(window.onModalSecRefModeChange) onModalSecRefModeChange()">
              <option value="UPI" ${sec.refundMode === 'UPI' ? 'selected' : ''}>UPI (GPay / PhonePe / Paytm)</option>
              <option value="Cash" ${sec.refundMode === 'Cash' ? 'selected' : ''}>Cash in Hand</option>
              <option value="Bank" ${sec.refundMode === 'Bank' ? 'selected' : ''}>Bank IMPS / NEFT</option>
            </select>
          </div>
          <div class="form-group">
            <label id="mSecRefByLabel">Refunded By (किसने वापस किया)</label>
            <select id="mSecRefBy" onchange="if(window.onReceiverDropdownChange) onReceiverDropdownChange(this, 'mSecRefByCustom')" style="width:100%;padding:8px;border-radius:6px;border:1px solid #CBD5E1;">
              <option value="">Loading receivers...</option>
            </select>
            <input id="mSecRefByCustom" type="text" placeholder="Enter custom name..." style="display:none;margin-top:6px;width:100%;padding:8px;border-radius:6px;border:1px solid #CBD5E1;" />
          </div>
        </div>

        <div class="form-group">
          <label>Refund Transaction Reference / UTR</label>
          <input id="mSecRefNotes" value="${escapeHtml(sec.notes || '')}" placeholder="e.g. UPI Ref: 421098234 / Cash returned at checkout" />
        </div>

        <div style="display:flex;gap:8px;margin-top:14px;">
          <button type="button" class="outline" onclick="this.closest('.modal-overlay').remove()" style="flex:1;">Close</button>
          <button type="button" style="background:#059669;color:#fff;font-weight:700;flex:2;" onclick="submitSecurityRefund('${bkId}')">✅ Save & Process Refund</button>
        </div>
      </div>

      <!-- Quick WhatsApp Actions -->
      <div style="border-top:1px solid var(--border);margin-top:16px;padding-top:12px;">
        <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;margin-bottom:8px;">📱 WhatsApp Notifications to Guest</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" class="btn-sm" style="background:#FFFBEB;color:#3A071E;border:1px solid #FDE68A;font-weight:600;display:flex;align-items:center;justify-content:center;gap:6px;" onclick="if(window.sendSecurityDepositReceipt) sendSecurityDepositReceipt('${bkId}')">
            <span>🛡️</span> Send Deposit Receipt
          </button>
          <button type="button" class="btn-sm" style="background:#FAF5FF;color:#7C3AED;border:1px solid #DDD6FE;font-weight:600;display:flex;align-items:center;justify-content:center;gap:6px;" onclick="if(window.sendSecurityDepositRefund) sendSecurityDepositRefund('${bkId}')">
            <span>💸</span> Send Refund Slip
          </button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  // Auto populate receivers into dropdowns using unified helper
  setTimeout(async () => {
    if (window.populateReceivedByDropdown) {
      await window.populateReceivedByDropdown(document.getElementById('mSecReceivedBy'), sec.mode || 'UPI', sec.receivedBy || '', document.getElementById('mSecReceivedByCustom'));
      const isSecOD = (sec.receivedBy || '').toUpperCase().includes('OD') || (sec.receivedBy || '').toUpperCase().includes('UHHS') || (sec.receivedBy || '').toUpperCase().includes('TUHH');
      const defaultRefBy = sec.refundedBy || (isSecOD ? 'UHHS-OD' : '');
      await window.populateReceivedByDropdown(document.getElementById('mSecRefBy'), sec.refundMode || 'UPI', defaultRefBy, document.getElementById('mSecRefByCustom'));
    }
  }, 30);
};

window.onModalSecModeChange = async function() {
  const mode = document.getElementById('mSecMode')?.value || 'UPI';
  const sel = document.getElementById('mSecReceivedBy');
  const custom = document.getElementById('mSecReceivedByCustom');
  const curr = typeof getReceiverValue === 'function' ? getReceiverValue('mSecReceivedBy', 'mSecReceivedByCustom') : sel?.value;
  await window.populateReceivedByDropdown(sel, mode, curr, custom);
};

window.onModalSecRefModeChange = async function() {
  const mode = document.getElementById('mSecRefMode')?.value || 'UPI';
  const sel = document.getElementById('mSecRefBy');
  const custom = document.getElementById('mSecRefByCustom');
  const curr = typeof getReceiverValue === 'function' ? getReceiverValue('mSecRefBy', 'mSecRefByCustom') : sel?.value;
  await window.populateReceivedByDropdown(sel, mode, curr, custom);
};

window.switchSecTab = function(tab) {
  const tCol = document.getElementById('secTabCollect');
  const tRef = document.getElementById('secTabRefund');
  const vCol = document.getElementById('secViewCollect');
  const vRef = document.getElementById('secViewRefund');
  if (!tCol || !tRef || !vCol || !vRef) return;
  if (tab === 'collect') {
    tCol.classList.add('active');
    tRef.classList.remove('active');
    vCol.style.display = 'block';
    vRef.style.display = 'none';
  } else {
    tRef.classList.add('active');
    tCol.classList.remove('active');
    vRef.style.display = 'block';
    vCol.style.display = 'none';
    window.calcModalSecRefund();
  }
};

window.calcModalSecRefund = function() {
  const held = parseFloat(document.getElementById('mSecHeldAmt')?.value) || 0;
  const ded = parseFloat(document.getElementById('mSecDedAmt')?.value) || 0;
  const net = Math.max(0, held - ded);
  const netEl = document.getElementById('mSecNetRefund');
  if (netEl) netEl.value = net;
};

window.saveSecurityDeposit = async function(bkId, secData) {
  const updatePayload = {
    security_deposit_amount: secData.amount || 0,
    security_deposit_status: secData.status || 'none',
    security_deposit_mode: secData.mode || null,
    security_deposit_received_by: secData.receivedBy || null,
    security_deposit_received_date: secData.receivedDate || null,
    security_deposit_refund_date: secData.refundDate || null,
    security_deposit_refund_amount: secData.refundAmount || 0,
    security_deposit_refund_mode: secData.refundMode || null,
    security_deposit_refunded_by: secData.refundedBy || null,
    security_deposit_deducted_amount: secData.deductedAmount || 0,
    security_deposit_deduction_reason: secData.deductionReason || null,
    security_deposit_notes: secData.notes || null
  };

  const { data: currBk } = await sb.from('guest_register').select('notes').eq('booking_id', bkId).single();
  const updatedNotes = encodeSecurityDepositInNotes(currBk?.notes || '', secData);
  updatePayload.notes = updatedNotes;

  let { error } = await sb.from('guest_register').update(updatePayload).eq('booking_id', bkId);
  if (isMissingColumnError(error)) {
    console.warn('Native security deposit columns missing, updating notes fallback:', error.message);
    const retry = await sb.from('guest_register').update({ notes: updatedNotes }).eq('booking_id', bkId);
    error = retry.error;
  }
  return error;
};

window.submitSecurityCollection = async function(bkId) {
  const amt = parseFloat(document.getElementById('mSecAmt')?.value) || 0;
  const st = document.getElementById('mSecStatus')?.value || (amt > 0 ? 'collected' : 'none');
  const date = document.getElementById('mSecDate')?.value || new Date().toISOString().slice(0, 10);
  const mode = document.getElementById('mSecMode')?.value || 'UPI';
  const by = typeof getReceiverValue === 'function' ? getReceiverValue('mSecReceivedBy', 'mSecReceivedByCustom') : (document.getElementById('mSecReceivedBy')?.value || '');
  const notes = document.getElementById('mSecNotes')?.value?.trim() || '';

  const secData = {
    amount: amt,
    status: st,
    mode: mode,
    receivedBy: by,
    receivedDate: date,
    notes: notes
  };

  const err = await window.saveSecurityDeposit(bkId, secData);
  if (err) {
    if (window.fsn) fsn.error('Error', err.message);
    else alert('Error: ' + err.message);
    return;
  }
  if (window.fsn) fsn.success('Saved', '✅ Security Deposit details updated');
  document.querySelector('.modal-overlay')?.remove();
  if (window.renderManageBookings) renderManageBookings();
  if (window.UHHSODManager && window.UHHSODManager.calculateBalance) window.UHHSODManager.calculateBalance();
  try {
    window.notifications?.sendEventPush?.({
      title: `💰 Payment Received: ₹${Number(totalPaying || 0).toLocaleString('en-IN')}`,
      body: `${mode || 'Payment'} • ${receivedBy || 'Firoz'} • Booking ${bkId}`,
      category: 'payment',
      ownerOnly: true,
      page: 'bookings',
      entityId: bkId,
      entityType: 'payment',
      tag: `pay-${bkId}-${Math.round(totalPaying || 0)}`
    });
  } catch (e) {}
  if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
};

window.submitSecurityRefund = async function(bkId) {
  const held = parseFloat(document.getElementById('mSecHeldAmt')?.value) || 0;
  const ded = parseFloat(document.getElementById('mSecDedAmt')?.value) || 0;
  const reason = document.getElementById('mSecDedReason')?.value?.trim() || '';
  const net = parseFloat(document.getElementById('mSecNetRefund')?.value) || 0;
  const refDate = document.getElementById('mSecRefDate')?.value || new Date().toISOString().slice(0, 10);
  const refMode = document.getElementById('mSecRefMode')?.value || 'UPI';
  const refBy = typeof getReceiverValue === 'function' ? getReceiverValue('mSecRefBy', 'mSecRefByCustom') : (document.getElementById('mSecRefBy')?.value || '');
  const refNotes = document.getElementById('mSecRefNotes')?.value?.trim() || '';

  let st = 'refunded';
  if (net === 0 && ded >= held) {
    st = 'retained';
  } else if (ded > 0) {
    st = 'partially_refunded';
  }

  const b = (window._allBookings || []).find(x => x.booking_id === bkId) || {};
  const currentSec = getSecurityDeposit(b);

  const secData = {
    amount: held || currentSec.amount || 0,
    status: st,
    mode: currentSec.mode || 'UPI',
    receivedBy: currentSec.receivedBy || '',
    receivedDate: currentSec.receivedDate || '',
    refundDate: refDate,
    refundAmount: net,
    refundMode: refMode,
    refundedBy: refBy || (((currentSec.receivedBy || '').toUpperCase().includes('OD') || (currentSec.receivedBy || '').toUpperCase().includes('UHHS') || (currentSec.receivedBy || '').toUpperCase().includes('TUHH')) ? 'UHHS-OD' : ''),
    deductedAmount: ded,
    deductionReason: reason,
    notes: refNotes || currentSec.notes || ''
  };

  const err = await window.saveSecurityDeposit(bkId, secData);
  if (err) {
    if (window.fsn) fsn.error('Error', err.message);
    else alert('Error: ' + err.message);
    return;
  }
  if (window.fsn) fsn.success('Refunded', '✅ Security Deposit refund & settlement saved');
  document.querySelector('.modal-overlay')?.remove();
  if (window.renderManageBookings) renderManageBookings();
  if (window.UHHSODManager && window.UHHSODManager.calculateBalance) window.UHHSODManager.calculateBalance();
  try {
    window.notifications?.sendEventPush?.({
      title: `💰 Payment Received: ₹${Number(totalPaying || 0).toLocaleString('en-IN')}`,
      body: `${mode || 'Payment'} • ${receivedBy || 'Firoz'} • Booking ${bkId}`,
      category: 'payment',
      ownerOnly: true,
      page: 'bookings',
      entityId: bkId,
      entityType: 'payment',
      tag: `pay-${bkId}-${Math.round(totalPaying || 0)}`
    });
  } catch (e) {}
  if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
};

// ═══════════════════════════════════════════════════════════
// ⚡ CUSTOM PAYMENT QR GENERATOR & INSTANT GUEST SETTLEMENT
// ═══════════════════════════════════════════════════════════
window.openCustomPaymentQRModal = async function(prefill = {}) {
  // If no or partial prefill passed, check if a booking is currently selected/active in drawer
  const curBooking = window._currentDrawerBooking || 
    (window._currentDrawerBookingId && window._sbkState?.cachedBookings?.find(x => x.booking_id === window._currentDrawerBookingId)) ||
    (window._sbkState?.drawerBookingId && window._sbkState?.cachedBookings?.find(x => x.booking_id === window._sbkState.drawerBookingId));

  if (curBooking) {
    if (!prefill.guestName && curBooking.guest_name) prefill.guestName = curBooking.guest_name;
    if (!prefill.phone && curBooking.phone) prefill.phone = curBooking.phone;
    if (!prefill.roomId && (curBooking.room_id || curBooking.rooms?.room_id)) prefill.roomId = curBooking.room_id || curBooking.rooms?.room_id;
    if (prefill.amount === undefined || prefill.amount === null) {
      const pd = (window._sbkState?.cachedPaidMap || {})[curBooking.booking_id] || 0;
      const tot = curBooking.total_amount || 0;
      const bal = tot - pd;
      prefill.amount = bal > 0 ? Math.round(bal) : (tot > 0 ? Math.round(tot) : 2500);
    }
  }

  // 1. Fetch available rooms with complete property details
  let rooms = (window._globalRoomsList && window._globalRoomsList.length) 
    ? window._globalRoomsList 
    : (window._cachedRooms || []);

  if (!rooms.length || !rooms[0]?.property_name) {
    try {
      if (typeof window.loadGlobalRoomsCache === 'function') {
        const cached = await window.loadGlobalRoomsCache();
        if (cached && cached.length) rooms = cached;
      }
      if (!rooms.length && typeof sb !== 'undefined') {
        const { data, error } = await sb.from('rooms').select('room_id, unit_no, nickname, property_name').order('unit_no');
        if (data && data.length) {
          rooms = data;
          window._cachedRooms = rooms;
          window._globalRoomsList = rooms;
        } else if (error) {
          console.warn('Supabase rooms query warning:', error);
        }
      }
    } catch (e) {
      console.warn('Could not load rooms:', e);
    }
  }

  // Payees Definition
  const PAYEES = {
    firoz: {
      id: 'firoz',
      name: 'Mr. Firoz Khan',
      upiId: '8299600709@ybl',
      phone: '+91 82996 00709',
      label: 'Mr. Firoz Khan (Default)'
    },
    shahenshah: {
      id: 'shahenshah',
      name: 'Mr. Shahanshah Khan',
      upiId: '9450055554@okbizaxis',
      phone: '+91 94500 55554',
      label: 'Mr. Shahanshah Khan'
    }
  };
  let currentPayee = 'firoz';

  // 2. Remove existing overlay if any
  document.getElementById('customPaymentQrOverlay')?.remove();

  const overlay = document.createElement('div');
  overlay.id = 'customPaymentQrOverlay';
  overlay.className = 'modal-overlay';
  overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:999999;background:rgba(15,23,42,0.8);backdrop-filter:blur(8px);padding:8px;width:100vw;height:100vh;position:fixed;inset:0;box-sizing:border-box;overflow-y:auto;';
  overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };

  // Initial values
  const initGuest = prefill.guestName || '';
  const initPhone = prefill.phone ? String(prefill.phone).replace(/\D/g, '') : '';
  const globalProp = (typeof window.getGlobalSelectedProperty === 'function') 
    ? window.getGlobalSelectedProperty() 
    : (localStorage.getItem('uhhs_global_prop_filter') || '');
  let initRoomId = (prefill.roomId || globalProp || '').trim();

  // If roomId given as name/unit or not exact room_id match, attempt fuzzy match against rooms
  if (initRoomId && rooms && rooms.length) {
    const exact = rooms.find(r => r.room_id === initRoomId);
    if (!exact) {
      const cleanTarget = initRoomId.toLowerCase();
      const match = rooms.find(r => 
        (r.room_id && r.room_id.toLowerCase() === cleanTarget) ||
        (r.unit_no && r.unit_no.toLowerCase() === cleanTarget) ||
        (r.nickname && r.nickname.toLowerCase().includes(cleanTarget)) ||
        (r.property_name && r.property_name.toLowerCase().includes(cleanTarget))
      );
      if (match) initRoomId = match.room_id;
    }
  }

  const initAmount = prefill.amount ? Number(prefill.amount) : 2500;

  overlay.innerHTML = `
    <div class="modal-box" style="max-width:410px;width:100%;max-height:96vh;overflow-y:auto;overflow-x:hidden;background:#FFFFFF;border-radius:16px;box-shadow:0 15px 40px rgba(0,0,0,0.35);border:1px solid #E2E8F0;padding:0 !important;position:relative;margin:auto;">
      
      <!-- Sleek Compact Header -->
      <div style="background:linear-gradient(135deg, #0F172A 0%, #1E1B4B 60%, #4338CA 100%);color:#FFFFFF;padding:10px 14px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
          <div style="width:28px;height:28px;border-radius:8px;background:rgba(255,255,255,0.15);display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;">
            💳
          </div>
          <div style="min-width:0;">
            <h3 style="margin:0;font-size:14px;font-weight:800;letter-spacing:0.3px;color:#FFFFFF;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Send Payment QR</h3>
            <div style="font-size:10px;color:#C7D2FE;margin-top:1px;">Auto-locks amount & note for verification</div>
          </div>
        </div>
        <button type="button" onclick="document.getElementById('customPaymentQrOverlay')?.remove()" style="background:rgba(255,255,255,0.15);border:none;color:#FFFFFF;width:26px;height:26px;border-radius:6px;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;" title="Close">✕</button>
      </div>

      <!-- Clean Form Body -->
      <div style="padding:11px 13px;display:flex;flex-direction:column;gap:8px;background:#F8FAFC;">
        
        <!-- 1. Amount to Request (FIRST) -->
        <div>
          <label style="display:block;font-size:11.5px;font-weight:800;color:#1E1B4B;margin-bottom:3px;">1. Amount to Request (₹) *</label>
          <div style="position:relative;">
            <span style="position:absolute;left:12px;top:50%;transform:translateY(-50%);font-size:18px;font-weight:900;color:#4F46E5;pointer-events:none;user-select:none;">₹</span>
            <input type="text" inputmode="numeric" pattern="[0-9]*" id="cpqrAmount" value="${initAmount}" placeholder="Enter amount" autofocus autocomplete="off" style="width:100%;padding:8px 10px 8px 30px;border:2px solid #4F46E5;border-radius:9px;font-size:16px;font-weight:900;color:#0F172A;background:#FFFFFF;box-sizing:border-box;outline:none;" />
          </div>
        </div>

        <!-- 2. Property / Unit (SECOND) -->
        <div>
          <label for="cpqrRoomSelect" style="display:block;font-size:11.5px;font-weight:800;color:#1E1B4B;margin-bottom:3px;">2. Select Property / Unit *</label>
          <div style="position:relative;">
            <select id="cpqrRoomSelect" style="width:100%;height:38px;padding:8px 30px 8px 10px;border:1.5px solid #CBD5E1;border-radius:8px;font-size:13px;font-weight:700;color:#0F172A;background:#FFFFFF;box-sizing:border-box;cursor:pointer;-webkit-appearance:menulist;appearance:menulist;pointer-events:auto;position:relative;z-index:2;">
              <option value="">-- General Homestay --</option>
              ${rooms.map(r => {
                const isSel = String(r.room_id) === String(initRoomId);
                const label = (typeof window.propLabel === 'function')
                  ? window.propLabel(r)
                  : ((r.nickname || r.property_name || r.room_id) + (r.unit_no ? ` (${r.unit_no})` : ''));
                return `<option value="${escapeHtml(String(r.room_id))}" ${isSel ? 'selected' : ''}>${escapeHtml(label)}</option>`;
              }).join('')}
            </select>
          </div>
        </div>

        <!-- 3. Receiving Account (Default: Firoz Khan) -->
        <div>
          <label style="display:block;font-size:10.5px;font-weight:700;color:#64748B;margin-bottom:3px;">Receiving Account (Default: Firoz Khan)</label>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            <button type="button" id="cpqrPayeeFiroz" style="padding:6px 8px;border-radius:8px;border:2px solid #4F46E5;background:#EEF2FF;cursor:pointer;text-align:left;box-shadow:0 2px 6px rgba(79,70,229,0.15);transition:all 0.2s;">
              <div style="font-size:11px;font-weight:800;color:#312E81;">👑 Firoz (Default)</div>
              <div style="font-size:9.5px;color:#4338CA;font-family:monospace;margin-top:1px;font-weight:700;">8299600709@ybl</div>
            </button>
            <button type="button" id="cpqrPayeeShahenshah" style="padding:6px 8px;border-radius:8px;border:1.5px solid #CBD5E1;background:#FFFFFF;cursor:pointer;text-align:left;transition:all 0.2s;">
              <div style="font-size:11px;font-weight:800;color:#0F172A;">Shahanshah</div>
              <div style="font-size:9.5px;color:#64748B;font-family:monospace;margin-top:1px;">9450055554@okbizaxis</div>
            </button>
          </div>
        </div>

        <!-- 4. Optional Guest Details (2-col compact) -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          <div>
            <label style="display:block;font-size:10.5px;font-weight:700;color:#64748B;margin-bottom:2px;">Guest Name (Optional)</label>
            <input type="text" id="cpqrGuestName" value="${escapeHtml(initGuest)}" placeholder="e.g. Rohit" style="width:100%;padding:7px 8px;border:1.5px solid #CBD5E1;border-radius:7px;font-size:12px;font-weight:600;color:#0F172A;background:#FFFFFF;box-sizing:border-box;" />
          </div>
          <div>
            <label style="display:block;font-size:10.5px;font-weight:700;color:#64748B;margin-bottom:2px;">WhatsApp (Optional)</label>
            <input type="tel" id="cpqrGuestPhone" value="${escapeHtml(initPhone)}" placeholder="10-digit mobile" style="width:100%;padding:7px 8px;border:1.5px solid #CBD5E1;border-radius:7px;font-size:12px;font-weight:600;color:#0F172A;background:#FFFFFF;box-sizing:border-box;" />
          </div>
        </div>

        <!-- Live QR Code Card with Locked Parameters -->
        <div style="background:#FFFFFF;border-radius:12px;border:1.5px solid #CBD5E1;overflow:hidden;box-shadow:0 2px 8px rgba(15,23,42,0.05);margin-top:1px;box-sizing:border-box;">
          
          <!-- Card Header Banner -->
          <div style="background:linear-gradient(135deg, #0F172A 0%, #1E1B4B 60%, #4338CA 100%);color:#FFFFFF;padding:6px 10px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <div style="font-size:9.5px;font-weight:800;letter-spacing:0.5px;color:#FCD34D;">THE UNIQUE HAVEN HOMES</div>
            <div style="display:flex;gap:3px;">
              <span style="background:#5F259F;color:#fff;font-size:8px;font-weight:800;padding:1px 4px;border-radius:3px;">PhonePe</span>
              <span style="background:#1A73E8;color:#fff;font-size:8px;font-weight:800;padding:1px 4px;border-radius:3px;">GPay</span>
              <span style="background:#00B9F1;color:#fff;font-size:8px;font-weight:800;padding:1px 4px;border-radius:3px;">Paytm</span>
            </div>
          </div>

          <!-- Guest & Property Tag Strip -->
          <div style="background:#EEF2FF;padding:5px 10px;border-bottom:1px solid #E0E7FF;display:flex;justify-content:space-between;align-items:center;font-size:10px;gap:6px;">
            <div style="font-weight:800;color:#1E1B4B;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" id="cpqrPreviewGuest">👤 Guest: (Not specified)</div>
            <div style="font-weight:700;color:#4338CA;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" id="cpqrPreviewRoom">🏡 -</div>
          </div>

          <div style="padding:8px 10px 4px;text-align:center;">
            <div style="padding:5px;background:#FFFFFF;border-radius:10px;border:2px solid #818CF8;display:inline-block;box-shadow:0 2px 8px rgba(99,102,241,0.15);">
              <img id="cpqrImg" src="" alt="UPI QR Code" style="width:130px;height:130px;display:block;border-radius:6px;" />
            </div>
            <div style="margin-top:4px;font-size:9.5px;font-weight:800;color:#4338CA;letter-spacing:0.5px;">
              SCAN WITH ANY UPI APP
            </div>
          </div>

          <!-- Locked Details Badge Strip -->
          <div style="background:#F8FAFC;border-top:1px solid #E2E8F0;padding:6px 10px;display:flex;flex-direction:column;gap:3px;font-size:10.5px;color:#1E293B;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="color:#64748B;font-weight:600;">Amount:</span>
              <span id="cpqrCardAmount" style="font-weight:900;color:#059669;font-size:13px;">₹2,500</span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <span style="color:#64748B;font-weight:600;flex-shrink:0;">📝 Note in Screenshot:</span>
              <span id="cpqrCardNote" style="font-weight:800;color:#4338CA;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">-</span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="color:#64748B;font-weight:600;">👤 Payee (UPI):</span>
              <span id="cpqrCardPayee" style="font-weight:700;color:#0F172A;">Mr. Firoz Khan (8299600709@ybl)</span>
            </div>
          </div>
        </div>

        <!-- Action Buttons -->
        <div style="display:flex;flex-direction:column;gap:6px;margin-top:2px;">
          <!-- 1. Send on WhatsApp -->
          <button type="button" id="cpqrSendWaBtn" style="width:100%;padding:10px 14px;background:#25D366;color:#FFFFFF;border:none;border-radius:9px;font-size:13px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 2px 8px rgba(37,211,102,0.3);">
            <span>📲</span> <span>Send QR on WhatsApp</span>
          </button>

          <!-- 2. Download Image & Copy Link -->
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            <button type="button" id="cpqrDownloadBtn" style="padding:8px 10px;background:#0F172A;color:#FFFFFF;border:none;border-radius:8px;font-size:11.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;">
              <span>📥</span> <span>Download QR</span>
            </button>
            <button type="button" id="cpqrCopyBtn" style="padding:8px 10px;background:#EEF2FF;color:#4338CA;border:1.5px solid #C7D2FE;border-radius:8px;font-size:11.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;">
              <span>📋</span> <span>Copy UPI Link</span>
            </button>
          </div>

          <!-- 3. Public Employee QR Generator Link -->
          <div style="background:#F1F5F9;border:1px dashed #94A3B8;border-radius:8px;padding:6px 10px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <div style="min-width:0;">
              <div style="font-size:10.5px;font-weight:800;color:#0F172A;">🌐 Public Staff QR Link</div>
              <div style="font-size:9.5px;color:#64748B;">Staff phone se bina login ke QR bana sakte hain</div>
            </div>
            <button type="button" id="cpqrCopyPublicLinkBtn" style="padding:5px 8px;background:#0F172A;color:#FFFFFF;border:none;border-radius:6px;font-size:10px;font-weight:700;cursor:pointer;white-space:nowrap;flex-shrink:0;">
              🔗 Copy Link
            </button>
          </div>
        </div>

      </div>

    </div>
  `;

  document.body.appendChild(overlay);

  const guestIn = overlay.querySelector('#cpqrGuestName');
  const phoneIn = overlay.querySelector('#cpqrGuestPhone');
  const roomSel = overlay.querySelector('#cpqrRoomSelect');
  const amtIn = overlay.querySelector('#cpqrAmount');
  const cardAmt = overlay.querySelector('#cpqrCardAmount');
  const cardNote = overlay.querySelector('#cpqrCardNote');
  const cardPayee = overlay.querySelector('#cpqrCardPayee');
  const previewGuest = overlay.querySelector('#cpqrPreviewGuest');
  const previewRoom = overlay.querySelector('#cpqrPreviewRoom');
  const qrImg = overlay.querySelector('#cpqrImg');
  const sendWaBtn = overlay.querySelector('#cpqrSendWaBtn');
  const downloadBtn = overlay.querySelector('#cpqrDownloadBtn');
  const copyBtn = overlay.querySelector('#cpqrCopyBtn');
  const payeeFirozBtn = overlay.querySelector('#cpqrPayeeFiroz');
  const payeeShahenshahBtn = overlay.querySelector('#cpqrPayeeShahenshah');
  const copyPublicLinkBtn = overlay.querySelector('#cpqrCopyPublicLinkBtn');

  if (initRoomId && roomSel) {
    roomSel.value = initRoomId;
  }

  function setPayee(key) {
    currentPayee = key;
    if (key === 'firoz') {
      payeeFirozBtn.style.border = '2px solid #4F46E5';
      payeeFirozBtn.style.background = '#EEF2FF';
      payeeFirozBtn.style.boxShadow = '0 2px 8px rgba(79,70,229,0.15)';
      payeeFirozBtn.children[0].style.color = '#312E81';
      payeeFirozBtn.children[1].style.color = '#4338CA';
      payeeFirozBtn.children[1].style.fontWeight = '700';

      payeeShahenshahBtn.style.border = '1.5px solid #CBD5E1';
      payeeShahenshahBtn.style.background = '#FFFFFF';
      payeeShahenshahBtn.style.boxShadow = 'none';
      payeeShahenshahBtn.children[0].style.color = '#0F172A';
      payeeShahenshahBtn.children[1].style.color = '#64748B';
      payeeShahenshahBtn.children[1].style.fontWeight = 'normal';
    } else {
      payeeShahenshahBtn.style.border = '2px solid #4F46E5';
      payeeShahenshahBtn.style.background = '#EEF2FF';
      payeeShahenshahBtn.style.boxShadow = '0 2px 8px rgba(79,70,229,0.15)';
      payeeShahenshahBtn.children[0].style.color = '#312E81';
      payeeShahenshahBtn.children[1].style.color = '#4338CA';
      payeeShahenshahBtn.children[1].style.fontWeight = '700';

      payeeFirozBtn.style.border = '1.5px solid #CBD5E1';
      payeeFirozBtn.style.background = '#FFFFFF';
      payeeFirozBtn.style.boxShadow = 'none';
      payeeFirozBtn.children[0].style.color = '#0F172A';
      payeeFirozBtn.children[1].style.color = '#64748B';
      payeeFirozBtn.children[1].style.fontWeight = 'normal';
    }
    updateLivePreview();
  }

  payeeFirozBtn.addEventListener('click', () => setPayee('firoz'));
  payeeShahenshahBtn.addEventListener('click', () => setPayee('shahenshah'));

  if (copyPublicLinkBtn) {
    copyPublicLinkBtn.addEventListener('click', () => {
      const pubUrl = window.location.origin + '/upi.html';
      navigator.clipboard.writeText(pubUrl).then(() => {
        if (window.fsn) fsn.success('Copied', 'Public Staff QR Link copied: ' + pubUrl);
        else alert('Public Staff QR Link copied: ' + pubUrl);
      });
    });
  }

  function getSelectedRoomLabel() {
    const val = roomSel.value;
    if (!val) return 'The Unique Haven Homes';
    const r = rooms.find(x => x.room_id === val);
    if (!r) return val;
    // Prefer clean property name / nickname like website: "The Dark Blue (FLAT201)" or "Celebrity Garden (FLAT402)"
    if (r.nickname && r.unit_no) return `${r.nickname} (${r.unit_no})`;
    if (r.property_name) return r.property_name.split('|')[0].split('/')[0].trim();
    return r.nickname || r.unit_no || val;
  }

  function getSelectedRoomShort() {
    const val = roomSel.value;
    if (!val) return 'Stay';
    const r = rooms.find(x => x.room_id === val);
    if (!r) return val;
    return r.unit_no || r.nickname || val;
  }

  function getUpiDetails() {
    const rawGuest = guestIn.value.trim();
    const guest = rawGuest || '';
    const amt = Math.max(0, parseInt(amtIn.value) || 0);
    const roomFull = getSelectedRoomLabel();
    const roomShort = getSelectedRoomShort();
    const payee = PAYEES[currentPayee] || PAYEES.firoz;

    // Clean alphanumeric note for UPI transaction (max 40 chars, e.g. "Rohit Singh - FLAT501" or "FLAT501 Stay")
    const cleanGuest = rawGuest.replace(/[^a-zA-Z0-9 ]/g, '').trim().slice(0, 20);
    const cleanUnit = roomShort.replace(/[^a-zA-Z0-9 ]/g, '').trim().slice(0, 20);
    const cleanNote = cleanGuest ? `${cleanGuest} - ${cleanUnit}`.slice(0, 42) : `${cleanUnit} Stay`.slice(0, 42);
    const cleanPayeeName = (payee.name || '').replace(/^Mr\.?\s*/i, '').trim();

    // NPCI UPI URI: VPA (pa) must NOT have @ encoded to %40, or UPI scanners (GPay/PhonePe) fail with Invalid VPA
    const upiString = amt > 0
      ? `upi://pay?pa=${payee.upiId.trim()}&pn=${encodeURIComponent(cleanPayeeName)}&am=${amt}&cu=INR&tn=${encodeURIComponent(cleanNote)}`
      : `upi://pay?pa=${payee.upiId.trim()}&pn=${encodeURIComponent(cleanPayeeName)}&cu=INR&tn=${encodeURIComponent(cleanNote)}`;

    // Dark indigo/navy colored QR dots for luxury look
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=350x350&margin=2&color=1E1B4B&bgcolor=FFFFFF&data=${encodeURIComponent(upiString)}`;

    return { guest, amt, roomFull, roomShort, cleanNote, payee, upiString, qrUrl };
  }

  // 🎨 Build high-resolution colored branded payment card canvas
  async function buildBrandedPaymentCardBlob(details) {
    const { guest, amt, roomFull, cleanNote, payee, qrUrl } = details;
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 1060;
    const ctx = canvas.getContext('2d');

    function roundRect(x, y, w, h, r, fill, stroke, strokeColor) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.lineWidth = stroke; ctx.strokeStyle = strokeColor; ctx.stroke(); }
    }

    // 1. Pristine card background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 800, 1060);

    // Outer border
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#E2E8F0';
    ctx.strokeRect(0, 0, 800, 1060);

    // 2. Header gradient
    const grad = ctx.createLinearGradient(0, 0, 800, 170);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(0.5, '#1E1B4B');
    grad.addColorStop(1, '#3730A3');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 800, 170);

    // Gold top bar
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, 0, 800, 6);

    // Header Title
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('THE UNIQUE HAVEN HOMES', 400, 62);

    ctx.fillStyle = '#FCD34D';
    ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('LUXURY BOUTIQUE HOMESTAYS · OFFICIAL PAYMENT QR', 400, 94);

    ctx.fillStyle = '#C7D2FE';
    ctx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('Govt. Registered Homestays', 400, 124);

    // 3. Guest & Property Info Box
    roundRect(40, 190, 720, 95, 14, '#F8FAFC', 1.5, '#CBD5E1');

    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('GUEST NAME', 65, 222);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    const displayGuest = guest ? (guest.length > 25 ? guest.slice(0, 25) + '...' : guest) : 'Valued Guest';
    ctx.fillText(displayGuest, 65, 256);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('PROPERTY / UNIT', 735, 222);
    ctx.fillStyle = '#4338CA';
    ctx.font = 'bold 19px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    const displayRoom = roomFull.length > 28 ? roomFull.slice(0, 28) + '...' : roomFull;
    ctx.fillText(displayRoom, 735, 256);

    // 4. Amount Highlight Box
    roundRect(40, 300, 720, 85, 14, '#ECFDF5', 2, '#10B981');
    
    ctx.textAlign = 'center';
    ctx.fillStyle = '#065F46';
    ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('AMOUNT TO PAY', 400, 328);

    ctx.fillStyle = '#047857';
    ctx.font = '900 38px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`₹${amt.toLocaleString('en-IN')}`, 400, 368);

    // 5. QR Code Frame
    roundRect(235, 405, 330, 330, 16, '#FFFFFF', 3, '#818CF8');

    // Load and draw QR
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise((res) => {
        img.onload = res;
        img.onerror = res;
        img.src = qrUrl;
      });
      if (img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, 250, 420, 300, 300);
      }
    } catch (e) {
      console.warn('QR draw error:', e);
    }

    // 6. UPI App Badges
    const badges = [
      { name: 'PhonePe', color: '#5F259F' },
      { name: 'Google Pay', color: '#1A73E8' },
      { name: 'Paytm', color: '#00B9F1' },
      { name: 'BHIM UPI', color: '#00796B' }
    ];
    let bx = 165;
    badges.forEach(b => {
      roundRect(bx, 750, 105, 28, 7, b.color, 0);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.name, bx + 52, 769);
      bx += 120;
    });

    // 7. Payee Information Box
    roundRect(40, 795, 720, 140, 14, '#F1F5F9', 1.5, '#CBD5E1');

    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('BENEFICIARY ACCOUNT (SETTLEMENT UPI)', 400, 820);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(payee.name, 400, 848);

    ctx.fillStyle = '#4338CA';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(payee.upiId, 400, 882);

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`Auto Receipt Note: ${cleanNote}`, 400, 915);

    // 8. Bottom Footer Bar
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 955, 800, 105);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('Scan with any UPI app · Please share screenshot after payment', 400, 988);

    ctx.fillStyle = '#FCD34D';
    ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`Helpline: ${payee.phone}`, 400, 1018);

    return new Promise(resolve => {
      canvas.toBlob(blob => resolve(blob), 'image/png');
    });
  }

  function updateLivePreview() {
    const { guest, amt, roomFull, cleanNote, payee, qrUrl } = getUpiDetails();
    cardAmt.textContent = `₹${amt.toLocaleString('en-IN')}`;
    cardNote.textContent = cleanNote;
    cardPayee.textContent = `${payee.name} (${payee.upiId})`;
    previewGuest.textContent = guest ? `👤 Guest: ${guest}` : `👤 Guest: (Not specified)`;
    previewRoom.textContent = `🏡 ${roomFull}`;
    qrImg.src = qrUrl;
  }

  guestIn.addEventListener('input', updateLivePreview);
  phoneIn.addEventListener('input', updateLivePreview);
  roomSel.addEventListener('change', async () => {
    const selRoomId = roomSel.value;
    if (selRoomId) {
      try {
        const todayStr = new Date().toISOString().slice(0, 10);
        const { data: activeBks } = await sb.from('guest_register')
          .select('guest_name, phone')
          .eq('room_id', selRoomId)
          .lte('check_in', todayStr)
          .gte('check_out', todayStr)
          .eq('is_cancelled', false)
          .limit(1);
        if (activeBks && activeBks.length && (!guestIn.value || guestIn.dataset.autofilled === 'true')) {
          guestIn.value = activeBks[0].guest_name || '';
          guestIn.dataset.autofilled = 'true';
          if (activeBks[0].phone && (!phoneIn.value || phoneIn.dataset.autofilled === 'true')) {
            phoneIn.value = String(activeBks[0].phone).replace(/\D/g, '');
            phoneIn.dataset.autofilled = 'true';
          }
        }
      } catch(e) {}
    } else if (guestIn.dataset.autofilled === 'true') {
      guestIn.value = '';
      delete guestIn.dataset.autofilled;
      if (phoneIn.dataset.autofilled === 'true') {
        phoneIn.value = '';
        delete phoneIn.dataset.autofilled;
      }
    }
    updateLivePreview();
  });
  
  amtIn.addEventListener('input', () => {
    const clean = amtIn.value.replace(/[^0-9]/g, '');
    if (amtIn.value !== clean) amtIn.value = clean;
    updateLivePreview();
  });

  ['focusin', 'click', 'touchend'].forEach(evt => {
    amtIn.addEventListener(evt, () => {
      setTimeout(() => {
        if (amtIn.value) {
          try { amtIn.setSelectionRange(amtIn.value.length, amtIn.value.length); } catch(e){}
        }
      }, 20);
    });
  });

  setTimeout(() => {
    if (amtIn.value) {
      try {
        amtIn.focus();
        amtIn.setSelectionRange(amtIn.value.length, amtIn.value.length);
      } catch(e){}
    }
  }, 100);

  updateLivePreview();
  if (initRoomId && !initGuest && roomSel) {
    roomSel.dispatchEvent(new Event('change'));
  }

  // 1. WhatsApp Button
  sendWaBtn.addEventListener('click', async () => {
    const details = getUpiDetails();
    const { guest, amt, roomFull, roomShort, cleanNote, payee, upiString, qrUrl } = details;
    const rawPhone = phoneIn.value.replace(/\D/g, '');

    if (amt <= 0) {
      if (window.fsn) fsn.error('Amount Required', 'Please enter an amount to request.');
      else alert('Please enter an amount to request.');
      amtIn.focus();
      return;
    }

    const cleanDigits = (payee.phone || '').replace(/[^0-9]/g, '').slice(-10);
    const NL = '\n';
    const greeting = guest ? `Namaste *${guest}*,` : `Namaste Guest,`;
    const waMsg = `${greeting}${NL}` +
      `Please pay *₹${amt.toLocaleString('en-IN')}* for *${roomFull}*.${NL}${NL}` +
      `📲 *Instant 1-Click Payment Details:*${NL}` +
      `• *PhonePe / GPay / Paytm:* \`${cleanDigits}\`${NL}` +
      `• *UPI ID:* \`${payee.upiId}\`${NL}` +
      `• *Payee Name:* ${payee.name}${NL}` +
      `• *Amount:* ₹${amt.toLocaleString('en-IN')}${NL}` +
      (cleanNote ? `• *Note:* ${cleanNote}${NL}` : '') +
      `${NL}` +
      `📷 *QR Code Link:*${NL}` +
      `${qrUrl}${NL}${NL}` +
      `Aap direct apne PhonePe / GPay / Paytm me mobile number \`${cleanDigits}\` ya UPI ID \`${payee.upiId}\` daal kar payment kar sakte hain, ya upar link se QR scan kar sakte hain.${NL}${NL}` +
      `Payment ke baad screenshot yahan zaroor share kar dijiye. Dhanyawad!`;

    // Mobile Web Share with Branded Card Image
    if (navigator.canShare && navigator.userAgent.match(/Android|iPhone|iPad/i)) {
      try {
        const blob = await buildBrandedPaymentCardBlob(details);
        if (blob) {
          const safeName = (guest || roomShort || 'Stay').replace(/\s+/g, '_');
          const file = new File([blob], `Payment_QR_${safeName}_Rs${amt}.png`, { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `Payment QR - ₹${amt}`,
              text: waMsg,
              files: [file]
            });
            return;
          }
        }
      } catch (err) {
        console.log('Native share bypassed, opening wa.me:', err);
      }
    }

    if (rawPhone.replace(/\D/g, '').length >= 10) {
      const targetWa = window.toWhatsAppPhone ? window.toWhatsAppPhone(rawPhone) : (rawPhone.length === 10 ? '91' + rawPhone : rawPhone);
      window.open(`https://wa.me/${targetWa}?text=${encodeURIComponent(waMsg)}`, '_blank');
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(waMsg)}`, '_blank');
    }
  });

  // 2. Download QR Image (Beautiful Branded Card)
  downloadBtn.addEventListener('click', async () => {
    const details = getUpiDetails();
    const { guest, roomShort, amt } = details;
    downloadBtn.disabled = true;
    downloadBtn.innerHTML = '<span>⏳</span> <span>Generating...</span>';
    try {
      const blob = await buildBrandedPaymentCardBlob(details);
      if (blob) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        const safeName = (guest || roomShort || 'Stay').replace(/\s+/g, '_');
        a.download = `TUHH_QR_${safeName}_Rs${amt}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        if (window.fsn) fsn.success('Downloaded', 'Beautiful branded payment QR card downloaded!');
      } else {
        window.open(details.qrUrl, '_blank');
      }
    } catch (e) {
      console.error(e);
      window.open(details.qrUrl, '_blank');
    } finally {
      downloadBtn.disabled = false;
      downloadBtn.innerHTML = '<span>📥</span> <span>Download QR</span>';
    }
  });

  // 3. Copy UPI Link
  copyBtn.addEventListener('click', () => {
    const { amt, upiString } = getUpiDetails();
    navigator.clipboard.writeText(upiString).then(() => {
      if (window.fsn) fsn.success('Copied', `UPI pay link copied for ₹${amt.toLocaleString('en-IN')}`);
      else alert('Copied UPI pay link!');
    });
  });
};

