/**
 * ===================================
 * THE UNIQUE HAVEN HOMES PRIVATE LIMITED — Core Module
 * Developer: Praveen Singh
 * ===================================
 */

function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
window.escapeHtml = escapeHtml;

// ============ PROPERTY DISPLAY HELPER ============
// Shows: "The Red (101)" instead of just "The Red"
// Use everywhere: dashboards, filters, dropdowns, reports
function propLabel(r) {
  if (!r) return '-';
  const nick = (r.nickname || '').trim();
  const unit = (r.unit_no || '').trim();
  if (nick && unit) {
    return nick.toLowerCase().includes(unit.toLowerCase()) ? nick : (nick + ' (' + unit + ')');
  }
  return nick || unit || r.room_id || '-';
}
window.propLabel = propLabel;

function safeGuestInitials(name, singleChar = false) {
  const cleaned = String(name || '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim();
  if (!cleaned) return 'G';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (!words.length) return 'G';
  if (/^airbnb$/i.test(words[0])) return singleChar ? 'A' : 'AB';
  if (singleChar) return Array.from(words[0])[0].toUpperCase();
  if (words.length >= 2) {
    return (Array.from(words[0])[0] + Array.from(words[1])[0]).toUpperCase();
  }
  const chars = Array.from(words[0]);
  return (chars[0] + (chars[1] || '')).toUpperCase();
}
window.safeGuestInitials = safeGuestInitials;

// ============ CRM BEARER AUTH HEADERS (FOR VPS GATEWAY REQUESTS) ============
window.getCrmBearerHeaders = async function(extraHeaders = {}) {
  const out = Object.assign({}, extraHeaders || {});
  try {
    let token = '';
    if (window.sb && window.sb.auth && typeof window.sb.auth.getSession === 'function') {
      const sessRes = await Promise.race([
        window.sb.auth.getSession(),
        new Promise(r => setTimeout(() => r(null), 1200))
      ]).catch(() => null);
      token = sessRes?.data?.session?.access_token || '';
    }
    if (!token && typeof localStorage !== 'undefined') {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && /^sb-.*-auth-token$/i.test(k)) {
          const parsed = JSON.parse(localStorage.getItem(k) || 'null');
          token = parsed?.access_token || parsed?.currentSession?.access_token || '';
          if (token) break;
        }
      }
    }
    if (token && !out.Authorization && !out.authorization) {
      out.Authorization = `Bearer ${token}`;
    }
  } catch (e) {}
  return out;
};

// ============ GLOBAL "SHOW GUEST DUES" TOGGLE (DEFAULT OFF = IGNORE DUES WITHOUT MARKING PAID) ============
window.isGuestDuesVisible = function() {
  if (window.SESSION?.role === 'caretaker') return false;
  try {
    return localStorage.getItem('uhhs_show_guest_dues') === '1';
  } catch (e) {
    return false;
  }
};

window.toggleGuestDuesVisibility = function(forceVal) {
  const next = (typeof forceVal === 'boolean') ? forceVal : !window.isGuestDuesVisible();
  try {
    localStorage.setItem('uhhs_show_guest_dues', next ? '1' : '0');
  } catch (e) {}

  // Update all toggle pills immediately if present
  document.querySelectorAll('.guest-dues-toggle-btn').forEach(btn => {
    btn.style.background = next ? '#FEF2F2' : '#F1F5F9';
    btn.style.color = next ? '#B91C1C' : '#475569';
    btn.style.borderColor = next ? '#FECACA' : '#CBD5E1';
    btn.innerHTML = next ? '<span>👁️</span> <span>Guest Dues: ON</span>' : '<span>🙈</span> <span>Guest Dues: OFF</span>';
  });

  if (window.fsn?.info) {
    window.fsn.info('Guest Dues', next ? 'Showing guest due balances across CRM' : 'Guest due balances hidden (bookings not marked Paid)');
  }

  // Re-render open Caretaker Desk Sheet modal if active
  if (document.getElementById('caretakerDeskSheetModalOverlay') && typeof window.openCaretakerDeskSheetModal === 'function') {
    const dtInp = document.querySelector('#caretakerDeskSheetModalOverlay input[type="date"]');
    window.openCaretakerDeskSheetModal(dtInp?.value || undefined);
  }

  // Re-render active page seamlessly
  const curPage = window.SESSION?.currentPage;
  if (curPage && typeof window.navigate === 'function') {
    window.navigate(curPage);
  }
};

window.renderGuestDuesToggleButton = function(extraStyle = '') {
  const on = window.isGuestDuesVisible();
  return `<button type="button" class="guest-dues-toggle-btn" onclick="event.stopPropagation(); window.toggleGuestDuesVisibility();" title="Toggle Guest Due Balances Display (When OFF, pending dues are ignored cleanly without marking bookings Paid)" style="display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;font-size:11.5px;font-weight:800;cursor:pointer;border:1px solid ${on ? '#FECACA' : '#CBD5E1'};background:${on ? '#FEF2F2' : '#F1F5F9'};color:${on ? '#B91C1C' : '#475569'};transition:all 0.15s ease;white-space:nowrap;${extraStyle}">${on ? '<span>👁️</span> <span>Guest Dues: ON</span>' : '<span>🙈</span> <span>Guest Dues: OFF</span>'}</button>`;
};

// ============ HOTEL BUSINESS DATE (11:00 AM IST ROLLOVER) ============
// Standard hotel operational day: rolls over at 11:00 AM IST check-out time.
// Between 00:00 AM and 10:59 AM IST, default reporting/booking date remains the previous night's date.
window.HOTEL_ROLLOVER_HOUR = 11;

window.getHotelToday = function(cutoffHour) {
  const hr = (typeof cutoffHour === 'number' && !isNaN(cutoffHour)) ? cutoffHour : window.HOTEL_ROLLOVER_HOUR;
  const shifted = new Date(Date.now() - (hr * 3600 * 1000));
  return shifted.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
};

window.getISTToday = function() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
};

window.getHotelTodayLabel = function(cutoffHour) {
  const dStr = window.getHotelToday(cutoffHour);
  const [y, m, d] = dStr.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d} ${months[m - 1]} ${y}`;
};

window.isHotelRolloverWindow = function(cutoffHour) {
  return window.getHotelToday(cutoffHour) !== window.getISTToday();
};

// ═══════════════════════════════════════════════════════════
// 🎨 EXECUTIVE THEME SYSTEM (LIGHT FIRST / DEFAULT)
// ═══════════════════════════════════════════════════════════
window.initHorillaTheme = function() {
  let saved = localStorage.getItem('uhhs_theme');
  // Auto-migrate any stale forced dark setting to light mode
  if (!saved || saved === 'dark' || saved === 'midnight') {
    localStorage.setItem('uhhs_theme', 'light');
    localStorage.setItem('uh_theme', 'light');
    saved = 'light';
  }
  const isDark = (saved === 'dark' || saved === 'midnight');
  if (isDark) {
    document.documentElement.classList.add('horilla-dark');
    document.documentElement.setAttribute('data-theme', 'dark');
    if (document.body) {
      document.body.classList.add('horilla-dark');
      document.body.setAttribute('data-theme', 'dark');
    }
  } else {
    document.documentElement.classList.remove('horilla-dark');
    document.documentElement.setAttribute('data-theme', 'light');
    if (document.body) {
      document.body.classList.remove('horilla-dark');
      document.body.setAttribute('data-theme', 'light');
    }
  }
};

window.toggleHorillaTheme = function() {
  const cur = localStorage.getItem('uhhs_theme') || 'light';
  const isNowDark = (cur === 'light');
  const themeMode = isNowDark ? 'dark' : 'light';
  
  if (isNowDark) {
    document.documentElement.classList.add('horilla-dark');
    if (document.body) document.body.classList.add('horilla-dark');
  } else {
    document.documentElement.classList.remove('horilla-dark');
    if (document.body) document.body.classList.remove('horilla-dark');
  }

  document.documentElement.setAttribute('data-theme', themeMode);
  if (document.body) document.body.setAttribute('data-theme', themeMode);
  localStorage.setItem('uhhs_theme', themeMode);
  localStorage.setItem('uh_theme', themeMode);
  
  const btn = document.getElementById('topbarThemeToggleBtn');
  if (btn) btn.innerHTML = isNowDark ? '☀️' : '🌙';
  if (window.fsn?.info) {
    window.fsn.info('Theme', isNowDark ? '🌙 Dark Mode' : '☀️ Modern Light Mode');
  }
};

// Auto-run theme initializer
window.initHorillaTheme();

// ═══════════════════════════════════════════════════════════
// 🏛️ GLOBAL PROPERTY & CLUSTER SELECTOR (SALON ERP INSPIRED)
// ═══════════════════════════════════════════════════════════
window._globalRoomsList = window._globalRoomsList || [];

window.getGlobalSelectedProperty = function() {
  try {
    return localStorage.getItem('uhhs_global_prop_filter') || '';
  } catch(e) {
    return '';
  }
};

window.handleGlobalPropertyFilterChange = function(roomId) {
  const cleanId = (roomId || '').trim();
  try {
    localStorage.setItem('uhhs_global_prop_filter', cleanId);
  } catch(e) {}

  if (window.SESSION) {
    window.SESSION.bookingPropFilter = cleanId;
  }
  if (window._sbkState) {
    window._sbkState.propertyFilter = cleanId;
  }
  if (window._guestCRMState) {
    window._guestCRMState.propertyFilter = cleanId;
  }
  window._calRoom = cleanId || 'all';
  window._taskPropFilter = cleanId || 'All';
  window._maintProp = cleanId || 'All';
  window._laundryProp = cleanId || 'All';

  window.syncTopbarPropertySelect();

  // Refresh current view if applicable
  const curHash = (window.location.hash || '').replace('#', '').trim();
  const curPage = curHash || window.SESSION?.currentPage || 'dashboard';

  if (curPage === 'bookings' && typeof window.renderSmartManageBookings === 'function') {
    window.renderSmartManageBookings(false);
  } else if (curPage === 'guest-crm' && typeof window.renderGuestCRM === 'function') {
    window.renderGuestCRM(true);
  } else if (curPage === 'calendar' || curPage === 'reports') {
    if (typeof window.renderReports === 'function') window.renderReports();
  } else if (curPage === 'dashboard' && typeof window.renderDashboard === 'function') {
    window.renderDashboard();
  } else if ((curPage === 'daily-report' || curPage === 'dailyReport') && typeof window.renderDailyReport === 'function') {
    window.renderDailyReport(window._dailyReportDate);
  } else if (curPage === 'analytics' && typeof window.renderAnalytics === 'function') {
    window.renderAnalytics();
  } else if (curPage === 'flats' && typeof window.renderFlatsStatus === 'function') {
    window.renderFlatsStatus();
  } else if (curPage === 'rooms' && typeof window.renderManageRooms === 'function') {
    window.renderManageRooms();
  } else if (curPage === 'tasks' && typeof window.renderEmployeeTasks === 'function') {
    window.renderEmployeeTasks();
  } else if (curPage === 'investors' && typeof window.renderManageInvestors === 'function') {
    window.renderManageInvestors();
  } else if (curPage === 'expenses' && typeof window.renderExpenses === 'function') {
    window.renderExpenses();
  } else if (curPage === 'attendance' && typeof window.renderAttendance === 'function') {
    window.renderAttendance();
  } else if (curPage === 'advance' && typeof window.renderAdvanceTracker === 'function') {
    window.renderAdvanceTracker();
  } else if (curPage === 'maintenance' && typeof window.renderMaintenanceLog === 'function') {
    window.renderMaintenanceLog();
  } else if (curPage === 'laundry' && typeof window.renderLaundry === 'function') {
    window.renderLaundry();
  }

  const roomObj = (window._globalRoomsList || []).find(r => (r.room_id || '').toUpperCase() === cleanId.toUpperCase());
  const label = roomObj ? (roomObj.nickname || roomObj.room_id) : 'All Properties';
  if (window.fsn?.info) {
    window.fsn.info('Property Filter', cleanId ? `Filtered by ${label}` : 'Showing all properties');
  }
};

window.loadGlobalRoomsCache = async function() {
  if (window._globalRoomsList && window._globalRoomsList.length) {
    window.syncTopbarPropertySelect();
    return window._globalRoomsList;
  }
  try {
    if (typeof sb === 'undefined') return [];
    const { data } = await sb.from('rooms').select('room_id, unit_no, nickname, property_name').order('unit_no');
    if (data && data.length) {
      window._globalRoomsList = data;
      window.syncTopbarPropertySelect();
    }
    return data || [];
  } catch(e) {
    console.warn('Global rooms cache load failed:', e);
    return [];
  }
};

window.syncTopbarPropertySelect = function() {
  const sel = document.getElementById('topbarPropertySelect');
  if (!sel) return;
  let data = window._globalRoomsList || [];
  if (window.SESSION?.role === 'caretaker') {
    data = data.filter(r => typeof window.isRoomAssignedToCaretaker === 'function' ? window.isRoomAssignedToCaretaker(r.room_id) : (window._myAssignedRooms || []).includes(r.room_id));
  }
  const rawSelected = (window.getGlobalSelectedProperty() || '').trim();
  if (window.SESSION?.role === 'caretaker' && rawSelected && typeof window.isRoomAssignedToCaretaker === 'function' && !window.isRoomAssignedToCaretaker(rawSelected)) {
    try { localStorage.removeItem('uhhs_global_prop_filter'); } catch(e) {}
    window._calRoom = 'all';
  }
  const selected = (window.getGlobalSelectedProperty() || '').trim().toUpperCase();
  const allLabel = (window.SESSION?.role === 'caretaker') ? `My Assigned Properties (${data.length})` : `All Properties (${data.length || 21})`;
  sel.innerHTML = `<option value="">${allLabel}</option>` +
    data.map(r => {
      const isSel = (window.normalizeRoomKey ? window.normalizeRoomKey(r.room_id) : (r.room_id || '').trim().toUpperCase()) === (window.normalizeRoomKey ? window.normalizeRoomKey(selected) : selected);
      const label = typeof window.propLabel === 'function' ? window.propLabel(r) : `${r.nickname || r.room_id} (${r.unit_no || '-'})`;
      return `<option value="${escapeHtml(r.room_id || '')}" ${isSel ? 'selected' : ''}>${escapeHtml(label)}</option>`;
    }).join('');
  
  const selWrap = document.getElementById('topbarPropSelector');
  if (selWrap) {
    if (selected) {
      selWrap.classList.add('has-filter');
      if (!selWrap.querySelector('.topbar-prop-clear-btn')) {
        const clrBtn = document.createElement('button');
        clrBtn.type = 'button';
        clrBtn.className = 'topbar-prop-clear-btn';
        clrBtn.title = 'Clear property filter';
        clrBtn.style.cssText = 'background:transparent;border:none;color:#DC2626;font-weight:900;cursor:pointer;padding:0 4px;font-size:13px;line-height:1;display:inline-flex;align-items:center;';
        clrBtn.textContent = '✕';
        clrBtn.onclick = (e) => { e.stopPropagation(); window.handleGlobalPropertyFilterChange(''); };
        selWrap.appendChild(clrBtn);
      }
    } else {
      selWrap.classList.remove('has-filter');
      selWrap.querySelector('.topbar-prop-clear-btn')?.remove();
    }
  }
};

// ═══════════════════════════════════════════════════════════
// 🔐 ROLE PERMISSION HELPERS
// ═══════════════════════════════════════════════════════════
window.canDelete = function() {
  return SESSION.role === 'developer';
};

window.canEdit = function() {
  return ['developer', 'admin', 'moderator'].includes(SESSION.role);
};

window.canView = function() {
  return ['developer', 'owner', 'admin', 'moderator', 'subowner', 'booking_staff', 'viewer', 'caretaker'].includes(SESSION.role);
};

window.isReadOnly = function() {
  return ['subowner', 'viewer', 'caretaker'].includes(SESSION.role);
};

window.canModerate = function() {
  // Booking, ID upload, attendance, WhatsApp
  return ['developer', 'admin', 'moderator'].includes(SESSION.role);
};

window.canManageUsers = function() {
  return ['developer', 'admin'].includes(SESSION.role);
};

window.canManageFinance = function() {
  return ['developer', 'owner', 'admin'].includes(SESSION.role);
};

window.canManageStaff = function() {
  return ['developer', 'owner', 'admin'].includes(SESSION.role);
};

// ═══════════════════════════════════════════════════════════
// 🏠 CARETAKER PROPERTY GROUPS (MULTI-LOCATION ASSIGNMENT ENGINE)
// 1. Arman & Shuaib: Vikalp Khand (Chinhat 9 flats)
// 2. Sarvan: Madhav Kunj (4 properties) & Celebrity Garden (1 property) = 5 properties
// 3. Aniket: Vishesh Khand (3 properties: Pink House, Green House, Yellow House)
// 4. Omaxe City / Arjunganj: Gomti Grand Villa (1 property)
// 5. Khargapur / Airport: Royal White House (1 property)
// ═══════════════════════════════════════════════════════════
window.CARETAKER_PROPERTY_GROUPS = {
  vikalpkhand: {
    key: 'vikalpkhand',
    label: '📍 Vikalp Khand (Chinhat 10 Flats)',
    shortLabel: 'Vikalp Khand',
    staff: 'Arman & Shuaib',
    names: ['arman', 'shuaib', 'shoaib'],
    roomIds: ['GOM-101', 'GOM-102', 'GOM-201', 'GOM-202', 'GOM-301', 'GOM-302', 'GOM-401', 'GOM-402', 'GOM-501', 'GOM-502']
  },
  visheshkhand: {
    key: 'visheshkhand',
    label: '📍 Vishesh Khand (3 Properties)',
    shortLabel: 'Vishesh Khand',
    staff: 'Aniket',
    names: ['aniket'],
    roomIds: ['VIL-103', 'VIL-104', 'VIL-105'] // Pink House, Green House, Yellow House
  },
  madhavkunj: {
    key: 'madhavkunj',
    label: '📍 Madhav Kunj & Celebrity Garden (5 Properties)',
    shortLabel: 'Madhav Kunj & Celebrity',
    staff: 'Sarvan',
    names: ['sarvan', 'sharwan', 'shravan'],
    roomIds: ['VIL-107', 'VIL-106', 'VIL-108', 'LUL-101', 'LUL-402'] // Velvet House, Green Forest, Pink Paradise, Luxe Haven, Celebrity Garden
  },
  khargapur: {
    key: 'khargapur',
    label: '📍 Khargapur (Gomti Grand Villa)',
    shortLabel: 'Khargapur (Gomti Grand)',
    staff: 'Gomti Grand Villa',
    names: ['khargapur', 'gomti'],
    roomIds: ['VIL-101']
  },
  omaxecity: {
    key: 'omaxecity',
    label: '📍 Omaxe City / Arjunganj (Royal White House)',
    shortLabel: 'Omaxe City (White House)',
    staff: 'Royal White House',
    names: ['omaxe', 'whitehouse', 'royal', 'kanchan'],
    roomIds: ['VIL-102']
  },
  indiranagar: {
    key: 'indiranagar',
    label: '📍 Indira Nagar (Spacious Royal Villa)',
    shortLabel: 'Indira Nagar (VIL-110)',
    staff: 'Indira Nagar',
    names: ['indira', 'indiranagar', 'bhootnath', 'bhoothnath'],
    roomIds: ['VIL-110']
  }
};
// Backward compatibility alias for legacy keys
window.CARETAKER_PROPERTY_GROUPS.madhavkunj_celebrity = window.CARETAKER_PROPERTY_GROUPS.madhavkunj;

window.CARETAKER_STATIC_PROPERTIES = [
  { room_id: 'GOM-101', nickname: 'Starlight Blue', unit_no: 'FLAT101', group: 'vikalpkhand' },
  { room_id: 'GOM-102', nickname: 'Black Beauty', unit_no: 'FLAT102', group: 'vikalpkhand' },
  { room_id: 'GOM-201', nickname: 'Golden Glow', unit_no: 'FLAT201', group: 'vikalpkhand' },
  { room_id: 'GOM-202', nickname: 'The Brown', unit_no: 'FLAT202', group: 'vikalpkhand' },
  { room_id: 'GOM-301', nickname: 'Sky Blue', unit_no: 'FLAT301', group: 'vikalpkhand' },
  { room_id: 'GOM-302', nickname: 'The Peach', unit_no: 'FLAT302', group: 'vikalpkhand' },
  { room_id: 'GOM-401', nickname: 'The Nawabi Stay', unit_no: 'FLAT401', group: 'vikalpkhand' },
  { room_id: 'GOM-402', nickname: 'The Lavender', unit_no: 'FLAT402', group: 'vikalpkhand' },
  { room_id: 'GOM-501', nickname: 'White Penthouse', unit_no: 'FLAT501', group: 'vikalpkhand' },
  { room_id: 'GOM-502', nickname: 'RedRose Penthouse', unit_no: 'FLAT502', group: 'vikalpkhand' },
  { room_id: 'VIL-103', nickname: 'The Pink House', unit_no: 'VIL-103', group: 'visheshkhand' },
  { room_id: 'VIL-104', nickname: 'The Green House', unit_no: 'VIL-104', group: 'visheshkhand' },
  { room_id: 'VIL-105', nickname: 'The Yellow House', unit_no: 'VIL-105', group: 'visheshkhand' },
  { room_id: 'VIL-107', nickname: 'The Velvet House', unit_no: 'VIL-107', group: 'madhavkunj' },
  { room_id: 'VIL-106', nickname: 'The Green Forest', unit_no: 'VIL-106', group: 'madhavkunj' },
  { room_id: 'VIL-108', nickname: 'The Pink Paradise', unit_no: 'VIL-108', group: 'madhavkunj' },
  { room_id: 'LUL-101', nickname: 'The Luxe Haven', unit_no: 'LUL-101', group: 'madhavkunj' },
  { room_id: 'LUL-402', nickname: 'Celebrity Garden', unit_no: 'LUL-402', group: 'madhavkunj' },
  { room_id: 'VIL-101', nickname: 'Gomti Grand Villa', unit_no: 'VIL-101', group: 'khargapur' },
  { room_id: 'VIL-102', nickname: 'Royal White House', unit_no: 'VIL-102', group: 'omaxecity' },
  { room_id: 'VIL-110', nickname: 'Spacious Royal Villa', unit_no: 'VIL-110', group: 'indiranagar' }
];

window.normalizeRoomKey = function(rid) {
  const clean = String(rid || '').replace(/[\s\-_]/g, '').toUpperCase();
  if (!clean) return '';
  if (clean === 'FLAT402' || clean === 'GOM402' || clean === '402') return 'GOM402';
  if (clean === 'FLAT101' || clean === 'GOM101' || clean === '101') return 'GOM101';
  if (clean === 'FLAT102' || clean === 'GOM102' || clean === '102') return 'GOM102';
  if (clean === 'FLAT201' || clean === 'GOM201' || clean === '201') return 'GOM201';
  if (clean === 'FLAT202' || clean === 'GOM202' || clean === '202') return 'GOM202';
  if (clean === 'FLAT301' || clean === 'GOM301' || clean === '301') return 'GOM301';
  if (clean === 'FLAT302' || clean === 'GOM302' || clean === '302') return 'GOM302';
  if (clean === 'FLAT401' || clean === 'GOM401' || clean === '401') return 'GOM401';
  if (clean === 'FLAT501' || clean === 'GOM501' || clean === '501') return 'GOM501';
  if (clean === 'FLAT502' || clean === 'GOM502' || clean === '502') return 'GOM502';
  return clean;
};

window.isRoomAssignedToCaretaker = function(roomId) {
  if (!window.SESSION || window.SESSION.role !== 'caretaker') return true;
  const key = window.normalizeRoomKey(roomId);
  if (!key) return false;
  if (window._myAssignedRoomsSet instanceof Set && window._myAssignedRoomsSet.size > 0) {
    return window._myAssignedRoomsSet.has(key);
  }
  const arr = Array.isArray(window._myAssignedRooms) ? window._myAssignedRooms : [];
  if (!arr.length) return false;
  return arr.some(r => window.normalizeRoomKey(r) === key);
};

window.resolveCaretakerRooms = async function() {
  if (!window.SESSION || window.SESSION.role !== 'caretaker') return null;

  let rooms = [];

  // 1a. Individual property assignment from profiles.role (caretaker:rooms=ID1,ID2)
  if (Array.isArray(window.SESSION.caretakerRooms) && window.SESSION.caretakerRooms.length) {
    rooms.push(...window.SESSION.caretakerRooms);
  }

  // 1b. Resolve from SESSION.caretakerLocations (parsed directly from profiles.role composite string)
  if (Array.isArray(window.SESSION.caretakerLocations) && window.SESSION.caretakerLocations.length) {
    window.SESSION.caretakerLocations.forEach(locKey => {
      const grp = window.CARETAKER_PROPERTY_GROUPS[locKey];
      if (grp?.roomIds) {
        rooms.push(...grp.roomIds);
      }
    });
  }

  // 2. Try to fetch from employee profile assigned_rooms if linked
  if (!rooms.length && window.SESSION.empId && window.sb) {
    try {
      const { data: emp } = await window.sb.from('employees').select('assigned_rooms').eq('emp_id', window.SESSION.empId).single();
      if (emp?.assigned_rooms) {
        rooms = emp.assigned_rooms.split(',').map(r => r.trim()).filter(Boolean);
      }
    } catch(e) {}
  }

  // 3. Auto-detect by Caretaker name / email / display name if no explicit location key
  if (!rooms.length) {
    const uStr = `${window.SESSION.displayName || ''} ${window.SESSION.email || ''}`.toLowerCase();
    if (uStr.includes('sarvan') || uStr.includes('sharwan') || uStr.includes('shravan')) {
      rooms = [...window.CARETAKER_PROPERTY_GROUPS.madhavkunj.roomIds];
      window.SESSION.caretakerLocations = ['madhavkunj'];
    } else if (uStr.includes('aniket')) {
      rooms = [...window.CARETAKER_PROPERTY_GROUPS.visheshkhand.roomIds];
      window.SESSION.caretakerLocations = ['visheshkhand'];
    } else if (uStr.includes('kanchan')) {
      rooms = [...window.CARETAKER_PROPERTY_GROUPS.omaxecity.roomIds];
      window.SESSION.caretakerLocations = ['omaxecity'];
    } else if (uStr.includes('indira')) {
      rooms = [...window.CARETAKER_PROPERTY_GROUPS.indiranagar.roomIds];
      window.SESSION.caretakerLocations = ['indiranagar'];
    } else if (uStr.includes('arman') || uStr.includes('shuaib') || uStr.includes('shoaib')) {
      rooms = [...window.CARETAKER_PROPERTY_GROUPS.vikalpkhand.roomIds];
      window.SESSION.caretakerLocations = ['vikalpkhand'];
    }
  }

  // 4. Safe fallback if still empty: Vikalp Khand
  if (!rooms.length) {
    rooms = [...window.CARETAKER_PROPERTY_GROUPS.vikalpkhand.roomIds];
    window.SESSION.caretakerLocations = ['vikalpkhand'];
  }

  // Expand Flat 402 <-> GOM-402 so legacy exact includes checks also succeed
  const expanded = [];
  rooms.forEach(r => {
    const clean = String(r || '').trim();
    if (!clean) return;
    expanded.push(clean);
    if (window.normalizeRoomKey(clean) === 'GOM402') {
      expanded.push('GOM-402', 'Flat 402');
    }
  });
  rooms = [...new Set(expanded)];

  const canonicalUniqueKeys = [...new Set(rooms.map(r => window.normalizeRoomKey(r)).filter(Boolean))];
  window._myAssignedRooms = rooms;
  window._myAssignedRoomsSet = new Set(canonicalUniqueKeys);
  window.SESSION.assignedRooms = rooms;

  const locLabels = (window.SESSION.caretakerLocations || []).map(k => window.CARETAKER_PROPERTY_GROUPS[k]?.shortLabel || k).filter(Boolean);
  if (locLabels.length) {
    window._caretakerAssignedLabel = locLabels.join(' + ');
  } else {
    const propLookup = {};
    (window.CARETAKER_STATIC_PROPERTIES || []).forEach(p => { propLookup[window.normalizeRoomKey(p.room_id)] = p.nickname || p.room_id; });
    (window._globalRoomsList || []).forEach(p => { propLookup[window.normalizeRoomKey(p.room_id)] = p.nickname || p.room_id; });
    const pickedNames = canonicalUniqueKeys.map(k => propLookup[k] || k);
    window._caretakerAssignedLabel = pickedNames.length <= 2 ? pickedNames.join(', ') : `${pickedNames.slice(0, 2).join(', ')} +${pickedNames.length - 2} more`;
  }

  // Clear any stale non-assigned global property filter from prior owner/admin sessions
  try {
    const gp = localStorage.getItem('uhhs_global_prop_filter');
    if (gp && !window.isRoomAssignedToCaretaker(gp)) {
      localStorage.removeItem('uhhs_global_prop_filter');
      window._calRoom = 'all';
    }
    localStorage.setItem('uh_caretaker_rooms', JSON.stringify(rooms));
  } catch(e) {}
  return rooms;
};

// 👑 IDENTIFY DEVELOPER (Developer Group / Master System Recipient)
window.isDeveloperUser = function(userId, email, displayName, role) {
  const r = role || window.SESSION?.role;
  if (r === 'developer') return true;
  const uid = (userId || window.SESSION?.userId || '').toLowerCase();
  const em = (email || window.SESSION?.email || '').toLowerCase();
  const name = (displayName || window.SESSION?.displayName || '').toLowerCase();
  if (uid === 'c6343844-a307-4668-9b16-1947a0c0f8fa') return true;
  if (em === 'praveensinghaws@gmail.com' || em.includes('praveensingh')) return true;
  if (name.includes('praveen')) return true;
  return false;
};

window.isPraveenUser = window.isDeveloperUser;

window.isCurrentSessionPraveen = function() {
  if (!window.SESSION) return false;
  return window.isDeveloperUser(SESSION.userId, SESSION.email, SESSION.displayName, SESSION.role);
};

window.canAccessWhatsAppAutomation = function() {
  if (!window.SESSION || !window.SESSION.userId || !window.SESSION.role) return false;
  const r = String(window.SESSION.role || '').toLowerCase().trim();
  if (r === 'admin' || r === 'developer') return true;
  return typeof window.isPraveenUser === 'function' ? window.isPraveenUser() : false;
};



// ═══════════════════════════════════════════════════════════
// 📊 PAGE VISIT TRACKER — for smart bottom nav
// ═══════════════════════════════════════════════════════════
window.trackPageVisit = function(page) {
  if (!page) return;
  const skip = ['dashboard']; // don't track dashboard (always in nav)
  if (skip.includes(page)) return;
  try {
    const visits = JSON.parse(localStorage.getItem('uh_page_visits') || '{}');
    visits[page] = (visits[page] || 0) + 1;
    localStorage.setItem('uh_page_visits', JSON.stringify(visits));
  } catch(e) {}
};

window.getRecentPages = function(limit) {
  limit = limit || 3;
  try {
    const visits = JSON.parse(localStorage.getItem('uh_page_visits') || '{}');
    const sorted = Object.entries(visits)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([page]) => page);
    return sorted;
  } catch(e) { return []; }
};




const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
window.sb = sb;

// ============ SCHEMA-RESILIENT DATABASE AUTO-HEALING HELPERS ============
// Automatically catches and auto-heals any missing column / schema cache errors (with per-table cache)
window._missingDbColsByTable = window._missingDbColsByTable || {};

function _stripKnownMissingCols(table, row) {
  const known = window._missingDbColsByTable?.[table];
  if (known && row && typeof row === 'object') {
    known.forEach(c => { delete row[c]; });
  }
}

window.safeDbInsert = async function(table, payload) {
  if (!window.sb) throw new Error('Supabase client not initialized');
  let p = Array.isArray(payload) ? payload.map(x => ({ ...x })) : { ...payload };
  if (Array.isArray(p)) p.forEach(row => _stripKnownMissingCols(table, row));
  else _stripKnownMissingCols(table, p);
  let attempts = 0;
  while (attempts < 25) {
    attempts++;
    const res = await window.sb.from(table).insert(p);
    if (!res || !res.error) return res || { data: null, error: null };

    const errMsg = res.error.message || '';
    const match = errMsg.match(/Could not find the '([^']+)' column/i) ||
                  errMsg.match(/column '([^']+)' does not exist/i) ||
                  errMsg.match(/column "([^"]+)" does not exist/i) ||
                  errMsg.match(/column "([^"]+)" of relation/i);

    if (match && match[1]) {
      const badCol = match[1];
      window._missingDbColsByTable[table] = window._missingDbColsByTable[table] || new Set();
      window._missingDbColsByTable[table].add(badCol);
      console.warn(`[safeDbInsert] Auto-stripped missing column '${badCol}' from table '${table}':`, errMsg);
      if (Array.isArray(p)) {
        p.forEach(row => { if (row && typeof row === 'object') delete row[badCol]; });
      } else if (p && typeof p === 'object') {
        delete p[badCol];
      }
      continue;
    }
    return res;
  }
};

window.safeDbUpdate = async function(table, payload, matchCol, matchVal) {
  if (!window.sb) throw new Error('Supabase client not initialized');
  let p = { ...payload };
  _stripKnownMissingCols(table, p);
  let attempts = 0;
  while (attempts < 25) {
    attempts++;
    const res = await window.sb.from(table).update(p).eq(matchCol, matchVal);
    if (!res || !res.error) return res || { data: null, error: null };

    const errMsg = res.error.message || '';
    const match = errMsg.match(/Could not find the '([^']+)' column/i) ||
                  errMsg.match(/column '([^']+)' does not exist/i) ||
                  errMsg.match(/column "([^"]+)" does not exist/i) ||
                  errMsg.match(/column "([^"]+)" of relation/i);

    if (match && match[1]) {
      const badCol = match[1];
      window._missingDbColsByTable[table] = window._missingDbColsByTable[table] || new Set();
      window._missingDbColsByTable[table].add(badCol);
      console.warn(`[safeDbUpdate] Auto-stripped missing column '${badCol}' from table '${table}':`, errMsg);
      delete p[badCol];
      continue;
    }
    return res;
  }
};

const appEl = document.getElementById("app");
const BRAND = "The Unique Haven Homes";
const COMPANY_LEGAL_NAME = "THE UNIQUE HAVEN HOMES PRIVATE LIMITED";
const COMPANY_CIN = "U55101UP2026PTC244637";
const COMPANY_ROC = "ROC Kanpur";
const COMPANY_REG_ADDRESS = "P NO 39 & 40 RADHIKAPURI, INDIRA NAGAR TAKROHI, Lucknow, Uttar Pradesh, 226016 - India";
window.BRAND = BRAND;
window.COMPANY_LEGAL_NAME = COMPANY_LEGAL_NAME;
window.COMPANY_CIN = COMPANY_CIN;
window.COMPANY_ROC = COMPANY_ROC;
window.COMPANY_REG_ADDRESS = COMPANY_REG_ADDRESS;
const APP_VERSION = "v699";

// ============ OFFICIAL REPORT & EXPORT FOOTER HELPERS ============
window.getOfficialReportFooterHTML = function(dateStr) {
  const dt = dateStr || new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  return `
    <div class="report-official-footer" style="margin-top:28px;padding-top:14px;border-top:1.5px solid #CBD5E1;text-align:center;font-size:11px;color:#64748B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;page-break-inside:avoid;">
      <div style="font-weight:800;color:#1E293B;font-size:12px;letter-spacing:0.5px;">THE UNIQUE HAVEN HOMES PRIVATE LIMITED</div>
      <div style="font-size:10px;color:#64748B;margin-top:3px;line-height:1.4;">
        CIN: U55101UP2026PTC244637 &bull; Reg. Off: P NO 39 & 40 RADHIKAPURI, INDIRA NAGAR TAKROHI, Lucknow, UP - 226016
      </div>
      <div style="font-size:11px;color:#475569;margin-top:6px;font-weight:600;">
        Report Generated: ${dt} &bull; 🌐 uniquehavenhomesstay.com
      </div>
      <div style="font-size:11.5px;color:#0F172A;font-weight:800;margin-top:4px;letter-spacing:0.3px;">
        ⚡ Developed by Praveen Singh
      </div>
    </div>
  `;
};

window.getOfficialReportFooterText = function() {
  const NL = String.fromCharCode(10);
  return '━━━━━━━━━━━━━━━━━' + NL +
    'THE UNIQUE HAVEN HOMES PRIVATE LIMITED' + NL +
    '🌐 uniquehavenhomesstay.com' + NL +
    'Developed by Praveen Singh';
};

window.ROOM_SLUG_MAP = {
  'GOM-101': 'redrose-palace', 'GOM-102': 'black-beauty',
  'GOM-201': 'the-dark-blue',  'GOM-202': 'the-brown',
  'GOM-301': 'the-light-green','GOM-401': 'the-nawabi-stay',
  'GOM-501': 'starlight-blue', 'GOM-302': 'the-unique',
  'GOM-502': 'sukoon-stay',
  'GOM-402': 'the-tehzeeb-nest', 'Flat 402': 'the-tehzeeb-nest',
  'VIL-104': 'the-green-house','VIL-103': 'the-pink-house',
  'VIL-105': 'the-yellow-house','VIL-106': 'green-forest',
  'VIL-108': 'pink-paradise',  'LUL-402': 'celebrity-garden',
  'VIL-101': 'gomti-grand-villa','VIL-102': 'royal-white-house',
  'VIL-107': 'the-velvet-house', 'LUL-101': 'the-luxe-haven',
  'VIL-110': 'spacious-royal-villa'
};

window.getPropertyCoverUrl = function(roomOrId) {
  const r = (roomOrId && typeof roomOrId === 'object') ? roomOrId : { room_id: String(roomOrId || '') };
  const rid = String(r.room_id || '').trim();
  const noteCover = (String(r.notes || '').match(/\[COVER_IMG:\s*([^\]]+)\]/)?.[1]?.trim() || '').replace(/&amp;/g, '&');
  if (noteCover) return noteCover;
  if (r.cover_image) return String(r.cover_image).trim().replace(/&amp;/g, '&');
  if (window.ShowcaseData && typeof window.ShowcaseData.getProperty === 'function') {
    const sc = window.ShowcaseData.getProperty(rid) ||
               (r.nickname && window.ShowcaseData.getProperty(r.nickname)) ||
               (window.ShowcaseData.BASELINE && window.ShowcaseData.BASELINE[rid]);
    if (sc && sc.cover_image) return sc.cover_image;
  }
  try {
    const arr = JSON.parse(localStorage.getItem('tuhh_room_photos_' + rid) || '[]');
    if (Array.isArray(arr) && arr[0]) return arr[0];
  } catch (e) {}
  let slug = r.slug || (window.ROOM_SLUG_MAP && window.ROOM_SLUG_MAP[rid]) || '';
  if (!slug && r.nickname) {
    const nl = String(r.nickname).toLowerCase();
    for (const sVal of Object.values(window.ROOM_SLUG_MAP || {})) {
      if (nl.includes(sVal.replace(/-/g, ' '))) { slug = sVal; break; }
    }
  }
  if (!slug) return '';
  return slug === 'spacious-royal-villa'
    ? `assets/properties/${slug}/01_cover.jpg`
    : `assets/properties/${slug}/cover.jpg`;
};

let SESSION = {
  userId: null,
  role: null,
  empId: null,
  investorId: null,
  displayName: null,
  currentPage: 'dashboard',
  bookingFilter: 'All',
  bookingPropFilter: '',
  bookingDateFilter: '',
  bookingDateFrom: '',
  bookingDateTo: '',
  bookingSearch: ''
};
window.SESSION = SESSION;


// ============ INIT ============
async function init() {
  try {
    await swUpdateCheck();
    versionNotice();

    const { data: { session } } = await sb.auth.getSession();
    if (!session) { renderLogin(); return; }
    if (window.BiometricAuth && window.BiometricAuth.needsSessionUnlock(session.user.id)) {
      window.BiometricAuth.renderBiometricLockScreen(() => loadProfile(session.user.id));
      return;
    }
    await loadProfile(session.user.id);
  } catch (err) {
    showError("Setup incomplete. config.js check karo.", err);
  }
}

async function swUpdateCheck() {
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) await reg.update();
    }
  } catch (e) { console.warn('SW update failed', e); }
}

function versionNotice() {
  try {
    const old = localStorage.getItem('uh_ver');
    if (old && old !== APP_VERSION) window._showUpdate = true;
    localStorage.setItem('uh_ver', APP_VERSION);
  } catch (e) {}
}

function updateNoticeHTML() {
  if (!window._showUpdate) return '';
  return `
    <div class="card" style="border-left:4px solid var(--primary);">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div><strong>🔄 New update available</strong><br><small style="color:var(--muted);">Refresh for latest version</small></div>
        <button class="btn-sm" onclick="window._showUpdate=false;location.reload();">Refresh</button>
      </div>
    </div>`;
}

function syncInfoHTML() {
  const last = window._lastSync || '';
  return `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div><strong>🔄 Room Status Sync</strong>
          <div style="font-size:11px;color:var(--muted);">${last ? 'Last: ' + last : 'Sync after booking changes'}</div>
        </div>
        <button class="btn-sm" onclick="manualSync()">Run Sync</button>
      </div>
    </div>`;
}

async function manualSync() {
  if (!confirm('Room status sync karna hai?')) return;
  try {
    await autoCheckout();
    window._lastSync = new Date().toLocaleString('en-IN');
    fsn.success('Success', '✅ Synced!');
    if (SESSION.currentPage === 'dashboard') renderDashboard();
    else if (SESSION.currentPage === 'flats') renderFlatsStatus();
  } catch (e) { fsn.error('Error', '❌ Failed: ' + e.message); }
}

// ═══════════════════════════════════════════════════════════
// ⏱️ USER ACTIVITY & SCREEN TIME TRACKER
// ═══════════════════════════════════════════════════════════
window.UserActivityTracker = {
  _currentDateStr() {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  _formatDuration(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    const hrs = Math.floor(sec / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    const secs = sec % 60;
    if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
    if (mins > 0) return `${mins}m ${secs}s`;
    return `${secs}s`;
  },

  _formatTime(isoStr) {
    if (!isoStr) return '-';
    try {
      const d = new Date(isoStr);
      return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    } catch(e) { return '-'; }
  },

  _getLocalLogs() {
    try {
      return JSON.parse(localStorage.getItem('uh_user_activity_logs') || '{}');
    } catch(e) { return {}; }
  },

  _saveLocalLogs(logs) {
    try {
      localStorage.setItem('uh_user_activity_logs', JSON.stringify(logs));
    } catch(e) {}
  },

  async recordLogin(userId, displayName, role) {
    if (!userId) return;
    const today = this._currentDateStr();
    const sessKey = `uh_sess_logged_${today}_${userId}`;
    const isNewBrowserSession = !sessionStorage.getItem(sessKey);

    const allLogs = this._getLocalLogs();
    if (!allLogs[today]) allLogs[today] = {};
    if (!allLogs[today][userId]) {
      allLogs[today][userId] = {
        userId,
        displayName: displayName || 'User',
        role: role || 'staff',
        logDate: today,
        loginCount: 1,
        activeSeconds: 30,
        firstLoginAt: new Date().toISOString(),
        lastActiveAt: new Date().toISOString()
      };
      sessionStorage.setItem(sessKey, '1');
    } else {
      allLogs[today][userId].lastActiveAt = new Date().toISOString();
      if (displayName) allLogs[today][userId].displayName = displayName;
      if (role) allLogs[today][userId].role = role;
      if (isNewBrowserSession) {
        allLogs[today][userId].loginCount = (allLogs[today][userId].loginCount || 1) + 1;
        sessionStorage.setItem(sessKey, '1');
      }
    }
    this._saveLocalLogs(allLogs);
    this._syncRecord(allLogs[today][userId]);
  },

  async pulseActivity(userId, displayName, role) {
    if (!userId) return;
    if (document.visibilityState !== 'visible') return;

    const today = this._currentDateStr();
    const allLogs = this._getLocalLogs();
    if (!allLogs[today]) allLogs[today] = {};
    if (!allLogs[today][userId]) {
      allLogs[today][userId] = {
        userId,
        displayName: displayName || 'User',
        role: role || 'staff',
        logDate: today,
        loginCount: 1,
        activeSeconds: 30,
        firstLoginAt: new Date().toISOString(),
        lastActiveAt: new Date().toISOString()
      };
    } else {
      allLogs[today][userId].activeSeconds = (allLogs[today][userId].activeSeconds || 0) + 30;
      allLogs[today][userId].lastActiveAt = new Date().toISOString();
      if (displayName) allLogs[today][userId].displayName = displayName;
      if (role) allLogs[today][userId].role = role;
    }
    this._saveLocalLogs(allLogs);
    this._syncRecord(allLogs[today][userId]);
  },

  _tableAvailable: (typeof localStorage !== 'undefined' && localStorage.getItem('uh_user_act_tbl_avail') === 'false') ? false : null,
  _appSettingsAvailable: true,

  async _syncRecord(rec) {
    if (!rec || !rec.userId) return;

    try {
      if (window.sb) {
        const { error } = await sb.from('user_activity_logs').upsert({
          user_id: rec.userId,
          display_name: rec.displayName,
          role: rec.role,
          email: window.SESSION?.email || '',
          log_date: rec.logDate,
          login_count: rec.loginCount,
          active_seconds: rec.activeSeconds,
          first_login_at: rec.firstLoginAt,
          last_active_at: rec.lastActiveAt,
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_id,log_date' });

        if (!error) {
          this._tableAvailable = true;
          return;
        }
      }
    } catch(e) {}

    // Fallback sync to central app_settings
    this._syncToAppSettings(rec);
  },

  async _syncToAppSettings(rec) {
    try {
      if (!window.sb) return;
      const { data: setRows } = await sb.from('app_settings')
        .select('value')
        .eq('key', 'user_daily_activity_logs')
        .limit(1);

      const setRow = setRows && setRows[0];
      let remoteMap = {};
      try { remoteMap = JSON.parse(setRow?.value || '{}'); } catch(e) {}
      if (!remoteMap[rec.logDate]) remoteMap[rec.logDate] = {};
      remoteMap[rec.logDate][rec.userId] = {
        ...rec,
        email: window.SESSION?.email || remoteMap[rec.logDate][rec.userId]?.email || ''
      };

      const dates = Object.keys(remoteMap).sort().reverse();
      if (dates.length > 30) {
        dates.slice(30).forEach(d => delete remoteMap[d]);
      }

      await sb.from('app_settings').upsert({
        key: 'user_daily_activity_logs',
        value: JSON.stringify(remoteMap),
        updated_at: new Date().toISOString()
      }, { onConflict: 'key' });
    } catch(e) {}
  },

  async fetchLogsForDate(dateStr) {
    dateStr = dateStr || this._currentDateStr();
    const userMap = {}; // key: userId -> unified log record

    // 1. Fetch dedicated table user_activity_logs
    try {
      if (window.sb) {
        const { data, error } = await sb.from('user_activity_logs')
          .select('*')
          .eq('log_date', dateStr);
        if (!error && data && data.length > 0) {
          data.forEach(d => {
            const uid = d.user_id;
            userMap[uid] = {
              userId: uid,
              displayName: d.display_name,
              role: d.role,
              logDate: d.log_date,
              loginCount: d.login_count || 1,
              activeSeconds: d.active_seconds || 0,
              firstLoginAt: d.first_login_at,
              lastActiveAt: d.last_active_at
            };
          });
        }
      }
    } catch(e) {}

    // 2. MERGE app_settings central fallback (user_daily_activity_logs) — captures all remote users!
    try {
      if (window.sb) {
        const { data: setRows } = await sb.from('app_settings')
          .select('value')
          .eq('key', 'user_daily_activity_logs')
          .limit(1);
        if (setRows?.[0]?.value) {
          const remoteMap = JSON.parse(setRows[0].value);
          if (remoteMap[dateStr]) {
            Object.values(remoteMap[dateStr]).forEach(r => {
              const uid = r.userId || r.user_id;
              if (uid) {
                const prev = userMap[uid] || {};
                userMap[uid] = {
                  userId: uid,
                  displayName: r.displayName || r.display_name || prev.displayName || 'Staff',
                  role: r.role || prev.role || 'staff',
                  logDate: dateStr,
                  loginCount: Math.max(prev.loginCount || 0, r.loginCount || r.login_count || 1),
                  activeSeconds: Math.max(prev.activeSeconds || 0, r.activeSeconds || r.active_seconds || 0),
                  firstLoginAt: prev.firstLoginAt || r.firstLoginAt || r.first_login_at,
                  lastActiveAt: r.lastActiveAt || r.last_active_at || prev.lastActiveAt
                };
              }
            });
          }
        }
      }
    } catch(e) {}

    // 3. MERGE developer login alerts for today
    try {
      if (window.DevLoginAlert) {
        const alerts = await window.DevLoginAlert.fetchAlerts(80);
        alerts.forEach(a => {
          const aDate = a.timestamp ? a.timestamp.slice(0, 10) : '';
          if (aDate === dateStr && a.user_id) {
            const uid = a.user_id;
            const prev = userMap[uid] || {};
            userMap[uid] = {
              userId: uid,
              displayName: a.user_name || prev.displayName || 'Staff',
              role: a.user_role || prev.role || 'staff',
              logDate: dateStr,
              loginCount: Math.max(prev.loginCount || 0, 1),
              activeSeconds: Math.max(prev.activeSeconds || 0, 180),
              firstLoginAt: prev.firstLoginAt || a.timestamp,
              lastActiveAt: (a.timestamp && (!prev.lastActiveAt || new Date(a.timestamp) > new Date(prev.lastActiveAt))) ? a.timestamp : (prev.lastActiveAt || a.timestamp)
            };
          }
        });
      }
    } catch(e) {}

    // 4. MERGE active users from profiles table (who has last_seen today)
    try {
      if (window.sb) {
        const { data: profs } = await sb.from('profiles')
          .select('user_id, display_name, role, last_seen')
          .not('last_seen', 'is', null);

        if (profs && profs.length) {
          profs.forEach(p => {
            const seenDate = p.last_seen ? p.last_seen.slice(0, 10) : '';
            if (seenDate === dateStr) {
              const uid = p.user_id;
              const prev = userMap[uid] || {};
              userMap[uid] = {
                userId: uid,
                displayName: p.display_name || prev.displayName || 'Staff',
                role: p.role || prev.role || 'staff',
                logDate: dateStr,
                loginCount: Math.max(prev.loginCount || 0, 1),
                activeSeconds: Math.max(prev.activeSeconds || 0, 180),
                firstLoginAt: prev.firstLoginAt || p.last_seen,
                lastActiveAt: p.last_seen
              };
            }
          });
        }
      }
    } catch(e) {}

    // 5. MERGE localStorage
    try {
      const local = this._getLocalLogs();
      if (local[dateStr]) {
        Object.values(local[dateStr]).forEach(r => {
          const uid = r.userId || r.user_id;
          if (uid) {
            const prev = userMap[uid] || {};
            userMap[uid] = {
              userId: uid,
              displayName: r.displayName || prev.displayName || 'Staff',
              role: r.role || prev.role || 'staff',
              logDate: dateStr,
              loginCount: Math.max(prev.loginCount || 0, r.loginCount || 1),
              activeSeconds: Math.max(prev.activeSeconds || 0, r.activeSeconds || 0),
              firstLoginAt: prev.firstLoginAt || r.firstLoginAt,
              lastActiveAt: r.lastActiveAt || prev.lastActiveAt
            };
          }
        });
      }
    } catch(e) {}

    // Finalize duration based on true session span
    const records = Object.values(userMap);
    records.forEach(r => {
      let sec = r.activeSeconds || 0;
      if (r.firstLoginAt && r.lastActiveAt) {
        const diff = Math.round((new Date(r.lastActiveAt).getTime() - new Date(r.firstLoginAt).getTime()) / 1000);
        if (diff > 0 && diff < 86400) {
          sec = Math.max(sec, diff);
        }
      }
      r.activeSeconds = Math.max(sec, (r.loginCount || 1) * 120);
    });

    return records.sort((a, b) => new Date(b.lastActiveAt || 0) - new Date(a.lastActiveAt || 0));
  }
};

// ============ AUTH ============
async function loadProfile(userId) {
  const { data: { user } } = await sb.auth.getUser();
  const userEmail = user?.email || '';
  const userName = user?.user_metadata?.full_name || user?.user_metadata?.name || userEmail.split('@')[0] || 'User';
  const userAvatar = user?.user_metadata?.avatar_url || '';

  const { data: p, error } = await sb.from("profiles")
    .select("role, emp_id, investor_id, display_name, is_approved")
    .eq("user_id", userId).single();

  if (error || !p) {
    // Check if pending user (Google login first time)
    if (user) {
      await handleNewGoogleUser(user);
      return;
    }
    showError("Profile nahi mila. Admin se contact karo.");
    return;
  }

  // 🔒 STRICT SECURITY CHECK: User MUST be explicitly approved (is_approved === true)
  if (p.is_approved !== true) {
    window.BiometricAuth?.clearVault?.();
    const { data: pendingEntry } = await sb.from('pending_users').select('status').eq('user_id', userId).single();
    
    // If explicitly rejected or suspended
    if (pendingEntry?.status === 'Rejected') {
      renderAccessSuspendedScreen(p.display_name || userName, userEmail);
      return;
    }

    // Otherwise show Pending Approval screen
    renderPendingApprovalScreen(p.display_name || userName, userEmail, userAvatar);
    return;
  }

  // 🚫 DOUBLE LOCK: Even if is_approved=true, block suspended/banned/fired roles
  if (p.role === 'suspended' || p.role === 'banned' || p.role === 'fired' || p.role === 'terminated' || p.role === 'revoked') {
    window.BiometricAuth?.clearVault?.();
    renderAccessSuspendedScreen(p.display_name || userName, userEmail);
    return;
  }

  const prevRole = SESSION.role;
  SESSION.userId = userId;
  const rawRole = (p.role || 'viewer').trim();
  SESSION.rawRole = rawRole;
  if (rawRole.startsWith('caretaker')) {
    SESSION.role = 'caretaker';
    const paramPart = rawRole.includes(':') ? rawRole.slice(rawRole.indexOf(':') + 1) : (rawRole.includes('|') ? rawRole.slice(rawRole.indexOf('|') + 1) : '');
    const trimmedParam = (paramPart || '').trim();
    if (/^rooms=/i.test(trimmedParam)) {
      SESSION.caretakerLocations = [];
      SESSION.caretakerRooms = trimmedParam.replace(/^rooms=/i, '').split(',').map(s => s.trim()).filter(Boolean);
    } else {
      SESSION.caretakerLocations = trimmedParam ? trimmedParam.split(',').map(s => s.trim().toLowerCase()).filter(Boolean) : [];
      SESSION.caretakerRooms = [];
    }
  } else {
    SESSION.role = rawRole;
    SESSION.caretakerLocations = [];
    SESSION.caretakerRooms = [];
    window._myAssignedRooms = null;
    window._myAssignedRoomsSet = null;
    try { localStorage.removeItem('uh_caretaker_rooms'); } catch(e) {}
  }
  if (prevRole && prevRole !== SESSION.role) {
    window._calDataCache = null;
    window._caretakerDeskCache = null;
    try {
      localStorage.removeItem('uh_notif_history');
      localStorage.removeItem('uhhs_global_prop_filter');
    } catch(e) {}
  }
  SESSION.empId = p.emp_id;
  SESSION.investorId = p.investor_id;
  SESSION.loginTimestamp = parseInt(sessionStorage.getItem('uh_session_start_ts') || '0', 10);
  if (!SESSION.loginTimestamp) {
    SESSION.loginTimestamp = Date.now();
    try { sessionStorage.setItem('uh_session_start_ts', String(SESSION.loginTimestamp)); } catch(e) {}
  }

  // 🔓 Unlock Navigation & UI on successful verified session
  document.body.classList.remove('auth-logged-out');
  const botNav = document.getElementById('pwa-bottom-nav');
  if (botNav) {
    botNav.classList.remove('auth-nav-hidden');
    botNav.style.removeProperty('display');
    botNav.style.removeProperty('visibility');
    botNav.style.removeProperty('pointer-events');
  }

  try {
    const { data: { user } } = await sb.auth.getUser();
    if (user) {
      SESSION.email = user.email || '';
      const emailPrefix = user.email ? user.email.split('@')[0] : '';
      const metaName = user.user_metadata?.full_name || user.user_metadata?.name || '';
      SESSION.displayName = p.display_name || metaName || emailPrefix || p.role;
      SESSION.auditUser = p.display_name || emailPrefix || p.role;
    } else {
      SESSION.displayName = p.display_name || p.role;
      SESSION.auditUser = p.display_name || p.role;
    }
  } catch (e) {
    SESSION.displayName = p.display_name || p.role;
    SESSION.auditUser = p.display_name || p.role;
  }

  window._userNameCache = window._userNameCache || {};
  if (SESSION.userId) {
    window._userNameCache[SESSION.userId] = SESSION.displayName;
  }
  if (typeof window.preloadUserNames === 'function') {
    window.preloadUserNames();
  }

  startHeartbeat();
  window.BiometricAuth?.startIdleLockWatcher?.();

  if (window.UserActivityTracker) {
    window.UserActivityTracker.recordLogin(userId, SESSION.displayName, p.role);
  }
  // 🔔 DYNAMIC LOGIN NOTIFICATION: Send alert whenever ANY user logs in (ANY ROLE: admin, owner, manager, staff, etc.) who is not Praveen
  const isPraveenLoggingIn = window.isPraveenUser
    ? window.isPraveenUser(userId, SESSION.email, SESSION.displayName, p.role)
    : ((SESSION.displayName || '').toLowerCase().includes('praveen') || (SESSION.email || '').toLowerCase().includes('praveensingh'));
  if (!isPraveenLoggingIn) {
    if (window.DevLoginAlert && typeof window.DevLoginAlert.notifyDevOnLogin === 'function') {
      window.DevLoginAlert.notifyDevOnLogin(userId, SESSION.displayName, p.role, SESSION.email);
    } else {
      window._pendingLoginAlert = { userId, displayName: SESSION.displayName, role: p.role, email: SESSION.email };
    }
  }

  if (p.role === 'employee') {
    renderEmployeeView();
    try { window.UserPageAudit?.trackVisit(userId, SESSION.displayName, p.role, 'employee-portal'); } catch(e) {}
  } else if (p.role === 'investor' || (p.role === 'viewer' && p.investor_id)) {
    renderInvestorView();
    try { window.UserPageAudit?.trackVisit(userId, SESSION.displayName, p.role, 'investors'); } catch(e) {}
  } else if (p.role === 'ca') {
    renderFYSummary();
    try { window.UserPageAudit?.trackVisit(userId, SESSION.displayName, p.role, 'ca-audit'); } catch(e) {}
  } else if (SESSION.role === 'caretaker') {
    window._calDataCache = null;
    window._caretakerDeskCache = null;
    if (typeof window.resolveCaretakerRooms === 'function') await window.resolveCaretakerRooms();
    if (typeof window.syncTopbarPropertySelect === 'function') window.syncTopbarPropertySelect();
    try {
      const gp = localStorage.getItem('uhhs_global_prop_filter');
      if (gp && typeof window.isRoomAssignedToCaretaker === 'function' && !window.isRoomAssignedToCaretaker(gp)) {
        localStorage.removeItem('uhhs_global_prop_filter');
      }
      localStorage.setItem('uh_last_page', 'calendar');
      if (window.location.hash !== '#calendar') {
        history.replaceState({ page: 'calendar' }, '', '#calendar');
      }
    } catch(e) {}
    navigate('calendar');
    try { window.UserPageAudit?.trackVisit(userId, SESSION.displayName, SESSION.rawRole || SESSION.role, 'calendar'); } catch(e) {}
  } else if (p.role === 'checkin_manager') {
    renderCheckinManagerViewNew();
    try { window.UserPageAudit?.trackVisit(userId, SESSION.displayName, p.role, 'checkin'); } catch(e) {}
  } else {
    const hashPage = (window.location.hash || '').split('?')[0].replace('#', '').trim();
    const lastPage = localStorage.getItem('uh_last_page');
    const cleanHash = (hashPage && hashPage !== 'today') ? hashPage : '';
    const cleanLast = (lastPage && lastPage !== 'today') ? lastPage : '';
    const targetPage = cleanHash || cleanLast || 'bookings';
    navigate(targetPage);
    if (typeof window._handlePendingNotifDeepLink === 'function') {
      setTimeout(() => window._handlePendingNotifDeepLink(), 350);
    }
    try { window.UserPageAudit?.trackVisit(userId, SESSION.displayName, p.role, targetPage); } catch(e) {}
  }
}

function renderPendingApprovalScreen(name, email, avatar = '') {
  document.body.classList.add('auth-logged-out');
  const botNav = document.getElementById('pwa-bottom-nav');
  if (botNav) {
    botNav.classList.add('auth-nav-hidden');
    botNav.style.setProperty('display', 'none', 'important');
    botNav.style.setProperty('visibility', 'hidden', 'important');
    botNav.style.setProperty('pointer-events', 'none', 'important');
  }
  const installBar = document.getElementById('pwa-install-bar');
  if (installBar) {
    installBar.classList.add('auth-nav-hidden');
    installBar.style.setProperty('display', 'none', 'important');
  }
  appEl.innerHTML = `
    <div class="wrap">
      <div class="card" style="text-align:center;max-width:460px;margin:40px auto;padding:32px 24px;box-shadow:0 10px 25px rgba(0,0,0,0.08);border-radius:16px;">
        <img src="assets/logo.png" alt="" style="width:68px;height:68px;border-radius:16px;margin-bottom:12px;box-shadow:0 4px 12px rgba(0,0,0,0.08);" />
        <h2 style="margin:0 0 8px;font-size:20px;color:var(--dark);">${BRAND}</h2>
        ${avatar ? `<img src="${avatar}" style="width:52px;height:52px;border-radius:50%;margin:10px auto;border:2px solid #F59E0B;" />` : ''}
        <div style="margin:16px 0;padding:18px;background:#FFFBEB;border:1.5px solid #FCD34D;border-radius:12px;text-align:center;">
          <div style="font-size:32px;margin-bottom:8px;">⏳</div>
          <strong style="color:#92400E;font-size:16px;">Access Request Pending Approval</strong>
          <div style="color:#78350F;font-size:13px;margin-top:8px;line-height:1.5;">
            Hello <strong>${name}</strong>!<br>
            Aapka request admin approval ke liye queued hai.<br>
            Admin ke <strong>User Management ➔ Pending Access Requests</strong> se approve aur role assign hone ke baad hi CRM access activate hoga.
          </div>
        </div>
        <div class="sub" style="font-size:13px;color:var(--muted);margin-bottom:18px;">
          Account: <strong>${email}</strong>
        </div>
        <div style="display:flex;gap:10px;">
          <button onclick="location.reload()" style="flex:1;background:#3A071E;color:#fff;border:none;padding:11px;border-radius:8px;font-weight:700;font-size:13px;cursor:pointer;">
            🔄 Refresh Status
          </button>
          <button onclick="logout()" style="flex:1;background:#DC2626;color:#fff;border:none;padding:11px;border-radius:8px;font-weight:700;font-size:13px;cursor:pointer;">
            🚪 Logout
          </button>
        </div>
      </div>
    </div>`;
}

function renderAccessSuspendedScreen(name, email) {
  document.body.classList.add('auth-logged-out');
  const botNav = document.getElementById('pwa-bottom-nav');
  if (botNav) {
    botNav.classList.add('auth-nav-hidden');
    botNav.style.setProperty('display', 'none', 'important');
    botNav.style.setProperty('visibility', 'hidden', 'important');
    botNav.style.setProperty('pointer-events', 'none', 'important');
  }
  const installBar = document.getElementById('pwa-install-bar');
  if (installBar) {
    installBar.classList.add('auth-nav-hidden');
    installBar.style.setProperty('display', 'none', 'important');
  }
  appEl.innerHTML = `
    <div class="wrap">
      <div class="card" style="text-align:center;max-width:460px;margin:40px auto;padding:32px 24px;border-radius:16px;box-shadow:0 10px 25px rgba(0,0,0,0.08);">
        <img src="assets/logo.png" alt="" style="width:68px;height:68px;border-radius:16px;margin-bottom:12px;box-shadow:0 4px 12px rgba(0,0,0,0.08);" />
        <h2 style="margin:0 0 8px;font-size:20px;color:var(--dark);">${BRAND}</h2>
        <div style="margin:16px 0;padding:18px;background:#FEF2F2;border:1.5px solid #FCA5A5;border-radius:12px;">
          <div style="font-size:32px;margin-bottom:6px;">🚫</div>
          <strong style="color:#991B1B;font-size:16px;">Access Suspended / Terminated</strong><br>
          <small style="color:#7F1D1D;display:block;margin-top:6px;line-height:1.4;">
            Aapka CRM login access band kar diya gaya hai. Kripya Company Management se sampark karein.
          </small>
        </div>
        <div class="sub" style="font-size:13px;color:var(--muted);margin-bottom:18px;">Account: <strong>${name || email || 'User'}</strong></div>
        <button onclick="logout()" style="width:100%;background:#DC2626;color:#fff;border:none;padding:11px;border-radius:8px;font-weight:700;font-size:14px;cursor:pointer;">🚪 Logout</button>
      </div>
    </div>`;
}

async function handleNewGoogleUser(user) {
  const email = user.email || '';
  const name = user.user_metadata?.full_name || user.user_metadata?.name || email.split('@')[0] || 'New User';
  const avatar = user.user_metadata?.avatar_url || '';

  try {
    // Check if already in pending
    const { data: existing } = await sb.from('pending_users').select('id, status').eq('user_id', user.id).single();
    if (!existing) {
      await sb.from('pending_users').insert({
        user_id: user.id,
        email: email,
        full_name: name,
        auth_provider: 'google',
        status: 'Pending'
      });
    }

    // Also create profile with is_approved = false
    const { data: profExists } = await sb.from('profiles').select('user_id, is_approved').eq('user_id', user.id).single();
    if (!profExists) {
      await sb.from('profiles').insert({
        user_id: user.id,
        role: 'viewer',
        display_name: name,
        auth_provider: 'google',
        avatar_url: avatar,
        is_approved: false
      });
    } else if (profExists.is_approved !== true) {
      await sb.from('profiles').update({ is_approved: false }).eq('user_id', user.id);
    }
  } catch (err) {
    console.warn('handleNewGoogleUser DB sync error:', err);
  }

  renderPendingApprovalScreen(name, email, avatar);
}

function showError(msg, err = null) {
  document.body.classList.add('auth-logged-out');
  const botNav = document.getElementById('pwa-bottom-nav');
  if (botNav) {
    botNav.classList.add('auth-nav-hidden');
    botNav.style.setProperty('display', 'none', 'important');
  }
  appEl.innerHTML = `<div class="wrap"><div class="card">
    <h1>⚠️ Error</h1>
    <div class="error">${msg}${err ? '<br>' + err.message : ''}</div>
    <button onclick="logout()" style="margin-top:10px;">🚪 Logout</button>
  </div></div>`;
}

async function logout() {
  document.body.classList.add('auth-logged-out');
  const botNav = document.getElementById('pwa-bottom-nav');
  if (botNav) {
    botNav.classList.add('auth-nav-hidden');
    botNav.style.setProperty('display', 'none', 'important');
    botNav.style.setProperty('visibility', 'hidden', 'important');
    botNav.style.setProperty('pointer-events', 'none', 'important');
  }
  const installBar = document.getElementById('pwa-install-bar');
  if (installBar) {
    installBar.classList.add('auth-nav-hidden');
    installBar.style.setProperty('display', 'none', 'important');
  }
  await sb.auth.signOut();
  window._myAssignedRooms = null;
  window._myAssignedRoomsSet = null;
  window._caretakerAssignedLabel = null;
  window._calDataCache = null;
  window._caretakerDeskCache = null;
  try {
    localStorage.removeItem('uh_caretaker_rooms');
    localStorage.removeItem('uh_last_page');
    localStorage.removeItem('uhhs_global_prop_filter');
    localStorage.removeItem('uh_notif_history');
  } catch(e) {}
  SESSION = {
    userId: null, role: null, rawRole: null, caretakerLocations: [], caretakerRooms: [], assignedRooms: null,
    empId: null, investorId: null,
    displayName: null, currentPage: 'dashboard',
    bookingFilter: 'All', bookingPropFilter: '', bookingDateFilter: '',
    bookingDateFrom: '', bookingDateTo: '', bookingSearch: ''
  };
  renderLogin();
}

// ============ LOGIN ============
function renderLogin() {
  // 🔒 STRICT SECURITY: Hide mobile bottom nav, topbar, and install bar on login screen
  document.body.classList.add('auth-logged-out');
  const botNav = document.getElementById('pwa-bottom-nav');
  if (botNav) {
    botNav.classList.add('auth-nav-hidden');
    botNav.style.setProperty('display', 'none', 'important');
    botNav.style.setProperty('visibility', 'hidden', 'important');
    botNav.style.setProperty('pointer-events', 'none', 'important');
  }
  const installBar = document.getElementById('pwa-install-bar');
  if (installBar) {
    installBar.classList.add('auth-nav-hidden');
    installBar.style.setProperty('display', 'none', 'important');
  }

  appEl.innerHTML = `
    <style>
      .uhh-login-wrap {
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px 16px;
        position: relative;
        background: #FAF5EF;
        font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      }

      /* Clean subtle geometric backdrop */
      .uhh-grid {
        position: absolute;
        inset: 0;
        background-image:
          radial-gradient(#D9CCBD 1px, transparent 1px);
        background-size: 24px 24px;
        opacity: 0.55;
        pointer-events: none;
      }

      .uhh-card {
        position: relative;
        z-index: 10;
        width: 100%;
        max-width: 420px;
        animation: uhh-fadeup 0.5s cubic-bezier(.16, 1, .3, 1) both;
      }

      .uhh-card-inner {
        background: #FFFFFF;
        border: 1px solid #E8DFD3;
        border-radius: 24px;
        padding: 36px 30px 28px;
        box-shadow: 0 10px 30px -10px rgba(20, 11, 4, 0.08), 0 20px 40px -15px rgba(58, 7, 30, 0.09);
        text-align: center;
      }

      /* Logo ring matching Espresso-Burgundy & Champagne Gold theme */
      .uhh-logo-ring {
        width: 76px;
        height: 76px;
        margin: 0 auto 16px;
        border-radius: 20px;
        background: linear-gradient(135deg, #140B04 0%, #B5892D 100%);
        padding: 3px;
        box-shadow: 0 10px 26px rgba(58, 7, 30, 0.25);
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .uhh-logo-inner {
        width: 100%;
        height: 100%;
        border-radius: 18px;
        background: #FFFFFF;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }

      .uhh-logo-inner img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      /* Titles */
      .uhh-brand-name {
        font-size: 21px;
        font-weight: 800;
        letter-spacing: -0.4px;
        color: #0F172A;
        margin-bottom: 4px;
        line-height: 1.25;
      }

      .uhh-brand-sub {
        font-size: 13px;
        color: #64748B;
        margin-bottom: 18px;
        font-weight: 500;
      }

      /* Status badge */
      .uhh-badge-divider {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: #F0FDF4;
        border: 1px solid #BBF7D0;
        border-radius: 999px;
        padding: 4px 12px;
        font-size: 11px;
        font-weight: 700;
        color: #16A34A;
        letter-spacing: 0.4px;
      }

      /* Google Button */
      .uhh-google-btn {
        width: 100%;
        padding: 12px 18px;
        background: #FFFFFF;
        color: #1E293B;
        border: 1.5px solid #E2E8F0;
        font-size: 13.5px;
        font-weight: 700;
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        cursor: pointer;
        transition: all 0.2s ease;
        font-family: inherit;
        box-shadow: 0 1px 3px rgba(0,0,0,0.03);
      }
      .uhh-google-btn:hover {
        background: #F8FAFC;
        border-color: #CBD5E1;
        box-shadow: 0 4px 12px rgba(0,0,0,0.06);
        transform: translateY(-1px);
      }

      /* Separator */
      .uhh-sep {
        display: flex;
        align-items: center;
        gap: 12px;
        margin: 20px 0;
      }
      .uhh-sep-line {
        flex: 1;
        height: 1px;
        background: #E2E8F0;
      }
      .uhh-sep-text {
        font-size: 11px;
        font-weight: 600;
        color: #94A3B8;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }

      /* Input fields */
      .uhh-field {
        text-align: left;
        margin-bottom: 14px;
      }
      .uhh-label {
        font-size: 11.5px;
        font-weight: 700;
        color: #475569;
        display: block;
        margin-bottom: 6px;
        letter-spacing: 0.3px;
        text-transform: uppercase;
      }
      .uhh-input {
        width: 100%;
        padding: 12px 16px;
        background: #F8FAFC;
        border: 1.5px solid #E2E8F0;
        border-radius: 12px;
        color: #0F172A;
        font-size: 14px;
        font-weight: 600;
        font-family: inherit;
        outline: none;
        transition: all 0.2s ease;
        box-sizing: border-box;
      }
      .uhh-input::placeholder { color: #94A3B8; font-weight: 400; }
      .uhh-input:focus {
        border-color: #3A071E;
        background: #FFFFFF;
        box-shadow: 0 0 0 3px rgba(58,7,30, 0.15);
      }

      /* Sign In Button */
      .uhh-signin-btn {
        width: 100%;
        padding: 13px;
        border-radius: 12px;
        font-size: 14px;
        font-weight: 800;
        border: 1px solid rgba(181, 137, 45, 0.45);
        cursor: pointer;
        font-family: inherit;
        letter-spacing: 0.3px;
        background: linear-gradient(135deg, #140B04 0%, #3A071E 100%);
        color: #FDE68A;
        box-shadow: 0 6px 18px rgba(58, 7, 30, 0.3);
        transition: all 0.2s ease;
        margin-top: 6px;
      }
      .uhh-signin-btn:hover:not(:disabled) {
        transform: translateY(-1px);
        box-shadow: 0 6px 20px rgba(58,7,30, 0.45);
        background: linear-gradient(135deg, #5E1438 0%, #3A071E 100%);
      }
      .uhh-signin-btn:active:not(:disabled) { transform: translateY(0); }
      .uhh-signin-btn:disabled { opacity: 0.7; cursor: not-allowed; transform: none; }

      /* Footer */
      .uhh-footer {
        margin-top: 24px;
        padding-top: 18px;
        border-top: 1px solid #F1F5F9;
        font-size: 10.5px;
        color: #64748B;
        line-height: 1.6;
        text-align: center;
      }

      @keyframes uhh-fadeup {
        from { opacity: 0; transform: translateY(20px); }
        to { opacity: 1; transform: translateY(0); }
      }
    </style>

    <div class="uhh-login-wrap">
      <div class="uhh-grid"></div>

      <!-- Main card -->
      <div class="uhh-card">
        <div class="uhh-card-inner">

          <!-- Logo with Espresso-Burgundy & Gold Theme & Cache Buster -->
          <div class="uhh-logo-ring">
            <div class="uhh-logo-inner">
              <img src="assets/logo-emblem.png?v=628" onerror="this.onerror=null;this.src='assets/logo.png?v=628';" alt="The Unique Haven Homes Logo" />
            </div>
          </div>

          <!-- Brand -->
          <div class="uhh-brand-name">The Unique Haven Homes</div>
          <div class="uhh-brand-sub">Hospitality Management &amp; Booking CRM</div>

          <!-- Status badge -->
          <div style="margin-bottom:20px;">
            <span class="uhh-badge-divider">
              <span style="width:6px;height:6px;background:#16A34A;border-radius:50%;display:inline-block;box-shadow:0 0 6px rgba(22,163,74,0.4);"></span>
              SECURE STAFF PORTAL
            </span>
          </div>

          <!-- Google Button (Primary Login) -->
          <button class="uhh-google-btn" onclick="loginWithGoogle()">
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" style="width:18px;height:18px;" />
            Continue with Google
          </button>

          <!-- Separator -->
          <div class="uhh-sep">
            <div class="uhh-sep-line"></div>
            <span class="uhh-sep-text">or sign in with email</span>
            <div class="uhh-sep-line"></div>
          </div>

          <!-- Email -->
          <div class="uhh-field">
            <label class="uhh-label">Email Address</label>
            <input id="email" type="email" class="uhh-input" placeholder="admin@uniquehavenhomesstay.com" autocomplete="email" />
          </div>

          <!-- Password -->
          <div class="uhh-field" style="margin-bottom:14px;">
            <label class="uhh-label">Password</label>
            <input id="password" type="password" class="uhh-input" placeholder="••••••••" autocomplete="current-password"
              onkeydown="if(event.key==='Enter'){loginWithEmail();}" />
          </div>

          <!-- Sign In Button -->
          <button id="loginBtn" class="uhh-signin-btn" onclick="loginWithEmail()">
            ✦ &nbsp;Sign In to CRM
          </button>

          <div id="loginErr" style="margin-top:10px;font-size:13px;color:#EF4444;font-weight:600;"></div>

          <!-- Footer -->
          <div class="uhh-footer">
            <strong style="color:#0F172A;font-size:10px;">THE UNIQUE HAVEN HOMES PRIVATE LIMITED</strong><br>
            <span style="color:#64748B;font-size:9.5px;">CIN: U55101UP2026PTC244637</span>
          </div>

        </div>
      </div>
    </div>
  `;
}

async function loginWithGoogle() {
  // If direct Google Identity Services (GIS) Client ID is configured and authorized for this domain,
  // sign in directly via uniquehavenhomesstay.com without exposing the supabase.co callback URL.
  if (window.GOOGLE_CLIENT_ID && window.google?.accounts?.id) {
    try {
      window.google.accounts.id.initialize({
        client_id: window.GOOGLE_CLIENT_ID,
        callback: async (response) => {
          if (!response?.credential) return;
          const { error } = await sb.auth.signInWithIdToken({
            provider: 'google',
            token: response.credential
          });
          if (error) {
            const errEl = document.getElementById('loginErr');
            if (errEl) errEl.innerHTML = `<div class="error">${error.message}</div>`;
          }
        }
      });
      window.google.accounts.id.prompt();
      return;
    } catch (e) {
      console.warn('Direct GIS fallback to OAuth:', e);
    }
  }

  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin.startsWith('http'))
        ? `${window.location.origin}/admin.html`
        : 'https://uniquehavenhomesstay.com/admin.html'
    }
  });
  if (error) {
    document.getElementById('loginErr').innerHTML = `<div class="error">${error.message}</div>`;
  }
}

async function loginWithEmailOtp() {
  const emailInput = document.getElementById("email");
  const errEl = document.getElementById("loginErr");
  const email = (emailInput?.value || '').trim();
  if (errEl) errEl.innerHTML = '';

  if (!email || !email.includes('@')) {
    if (errEl) errEl.innerHTML = `<div class="error">Please enter your registered staff Email Address above first.</div>`;
    emailInput?.focus();
    return;
  }

  if (!window.GlassyOtp || typeof window.GlassyOtp.open !== 'function') {
    if (errEl) errEl.innerHTML = `<div class="error">OTP UI module loading — please refresh and retry.</div>`;
    return;
  }

  let verifiedUser = null;
  window.GlassyOtp.open({
    length: 6,
    titleHighlight: 'OTP',
    subtitle: `Enter the 6-digit security code sent to<br><strong style="color:#FDE68A;">${email.replace(/</g, '&lt;')}</strong>`,
    initialStatus: 'Sending 6-digit login code to your email...',
    statusTone: 'info',
    resendSeconds: 60,
    ctaLabel: 'Verify & Proceed →',
    onSend: async () => {
      const { error } = await sb.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false }
      });
      if (error) {
        return { ok: false, tone: 'err', message: error.message || 'Unable to send email OTP.' };
      }
      return { ok: true, tone: 'ok', message: '6-digit verification code sent! Check your email inbox.' };
    },
    onVerify: async (code) => {
      const { data, error } = await sb.auth.verifyOtp({
        email,
        token: code,
        type: 'email'
      });
      if (error || !data?.user) {
        return { success: false, error: error?.message || 'Invalid or expired OTP code.' };
      }
      verifiedUser = data.user;
      return { success: true };
    },
    onSuccess: async () => {
      if (verifiedUser?.id) {
        await loadProfile(verifiedUser.id);
      }
    }
  });
}
window.loginWithEmailOtp = loginWithEmailOtp;

async function loginWithBiometrics() {
  const btn = document.getElementById("bioLoginBtn");
  const errEl = document.getElementById("loginErr");
  if (errEl) errEl.innerHTML = '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="ti ti-loader" style="font-size:16px;"></i><span>Verifying Biometrics...</span>';
  }
  try {
    await window.BiometricAuth.loginWithBiometrics();
  } catch (err) {
    if (errEl) {
      const msg = (err && err.message) ? err.message : 'Biometric authentication failed.';
      errEl.innerHTML = `<div class="error">${msg}</div>`;
    }
    if (btn && window.BiometricAuth) {
      btn.disabled = false;
      btn.innerHTML = `<i class="ti ti-fingerprint" style="font-size:18px;"></i><span>${window.BiometricAuth.getButtonLabel()}</span>`;
    }
  }
}
window.loginWithBiometrics = loginWithBiometrics;

async function loginWithEmail() {
  const btn = document.getElementById("loginBtn");
  const wantBioEnroll = !!document.getElementById("enrollBioAfterEmail")?.checked;
  btn.disabled = true;
  btn.textContent = 'Logging in...';

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) {
    document.getElementById("loginErr").innerHTML = `<div class="error">${error.message}</div>`;
    btn.disabled = false;
    btn.textContent = 'Sign In to CRM';
    return;
  }
  await loadProfile(data.user.id);
  if (wantBioEnroll && window.SESSION?.userId && window.BiometricAuth) {
    try {
      await window.BiometricAuth.enrollPasskey({
        email,
        password,
        userId: data.user.id,
        displayName: window.SESSION.name,
        role: window.SESSION.role,
        appLockEnabled: true
      });
    } catch (e) {
      console.warn('Biometric post-login enrollment skipped:', e?.message || e);
    }
  }
}

// ============ SHELL ============
// ============ TABLER VECTOR ICONS HELPER ============
// Safe page runner: module missing/cached-old ho to lazy-load, error pe wahi page pe retry (return nahi)
const __PAGE_SCRIPTS = {
  renderManageInvestors:'js/investors.js', renderExpenses:'js/expenses.js', renderClaims:'js/claims.js',
  renderDashboard:'js/dashboard.js', renderFlatsStatus:'js/properties.js', renderEmployeeTasks:'js/employees.js',
  renderDailyReport:'js/daily-report.js', renderReminders:'js/reminders.js', renderManageEmployees:'js/employees.js',
  renderAttendance:'js/employees.js', renderAttendanceSummary:'js/employees.js', renderSalaryTracker:'js/employees.js',
  renderAdvanceTracker:'js/employees.js', renderEmpExpenses:'js/expenses.js', renderMonthlyExpenses:'js/expenses.js',
  renderStore:'js/store.js', renderCAAuditPack:'js/ca-audit-pack.js', renderPropertyReport:'js/properties.js',
  renderPropertyShifts:'js/properties.js', renderFinancialSheet:'js/analytics.js', renderAirbnbSync:'js/airbnb-sync.js',
  renderIcalSync:'js/ical-sync.js', renderLaundry:'js/laundry.js', renderPropertySetup:'js/property-setup.js',
  renderShowcaseAdmin:'js/showcase-admin.js', renderCompanyAdvances:'js/company-advances.js', renderMyLedger:'js/my-ledger.js',
  renderEmployeePayReport:'js/employees.js', renderWelcomeTVManager:'js/welcome-tv-admin.js', renderMaintenanceLog:'js/maintenance.js',
  renderReviewFollowupHub:'js/review-followup.js', renderSOPPage:'js/sop.js', renderHelpAndGuide:'js/help-guide.js',
  renderManageBookings:'js/bookings.js', renderAnalytics:'js/analytics.js'
};
const __runPage = (fnName, page, arg) => {
  const call = () => {
    const fn = window[fnName];
    if (typeof fn !== 'function') throw new Error(fnName + ' load nahi hua');
    const r = (arg === undefined) ? fn() : fn(arg);
    if (r && typeof r.catch === 'function') r.catch(err => __pageError(page, err));
    return r;
  };
  const __pageError = (pg, err) => {
    console.error('Page error', pg, err);
    try { renderShell('<div class="card" style="padding:28px;text-align:center"><h3>Page load nahi hua</h3><p style="color:#666">' + String(err && err.message || err) + '</p><button class="btn" onclick="navigate(\'' + pg + '\')">Dobara try karein</button></div>', pg); } catch(e) {}
  };
  if (typeof window[fnName] === 'function') {
    try { return call(); } catch (err) { __pageError(page, err); return; }
  }
  try { renderShell('<div class="loading">Load ho raha hai…</div>', page); } catch(e) {}
  const src = __PAGE_SCRIPTS[fnName];
  if (!src) { __pageError(page, new Error(fnName + ' missing')); return; }
  const sc = document.createElement('script');
  sc.src = src + '?v=712&retry=' + Date.now();
  sc.onload = () => { try { call(); } catch (err) { __pageError(page, err); } };
  sc.onerror = () => __pageError(page, new Error('Network se module load nahi hua'));
  document.body.appendChild(sc);
};

window.__runPage = __runPage;

function getTablerIcon(key) {

  const map = {
    dashboard: 'ti-calendar-event',
    bookings: 'ti-bed',
    reports: 'ti-calendar-event',
    calendar: 'ti-calendar',
    'guest-crm': 'ti-users',
    flats: 'ti-home',
    shifts: 'ti-arrows-left-right',
    pendingApprovals: 'ti-clock-check',
    cashbook: 'ti-cash',
    reimbursements: 'ti-receipt-2',
    expenses: 'ti-chart-pie',
    claims: 'ti-credit-card',
    finance: 'ti-wallet',
    investors: 'ti-briefcase',
    dailyReport: 'ti-chart-line',
    analytics: 'ti-chart-bar',
    reminders: 'ti-bell',
    employees: 'ti-id-badge-2',
    attendance: 'ti-calendar-check',
    advance: 'ti-wallet',
    'employee-ledger': 'ti-book',
    tasks: 'ti-checklist',
    maintenance: 'ti-tools',
    laundry: 'ti-wash-machine',
    store: 'ti-box',
    'airbnb-sync': 'ti-refresh',
    rooms: 'ti-building-community',
    'showcase-admin': 'ti-world',
    'property-setup': 'ti-home-cog',
    'whatsapp-hub': 'ti-brand-whatsapp',
    whatsapp: 'ti-brand-whatsapp',
    sop: 'ti-file-certificate',
    'user-mgmt': 'ti-user-circle',
    help: 'ti-help-circle',
    settings: 'ti-settings',
    menu: 'ti-menu-2'
  };
  return map[key] || 'ti-file-text';
}
window.getTablerIcon = getTablerIcon;

function renderShell(content, activePage = 'dashboard') {
  window.renderShell = renderShell;
  // 🔒 STRICT SECURITY: If session is missing or expired, redirect to Login
  if (!SESSION || !SESSION.userId || !SESSION.role) {
    if (typeof renderLogin === 'function') renderLogin();
    return;
  }
  if (SESSION.investorId) { appEl.innerHTML = content; return; }
  const show = ['developer', 'admin', 'owner', 'moderator', 'subowner', 'viewer', 'booking_staff', 'manager', 'checkin_manager', 'caretaker'].includes(SESSION.role);
  const isCheckinMgr = SESSION.role === 'checkin_manager' || SESSION.role === 'caretaker';
  if (!show) { appEl.innerHTML = content; return; }

  const isAdmin = SESSION.role === 'admin' || SESSION.role === 'developer';
  const canAccessWA = (typeof window.canAccessWhatsAppAutomation === 'function')
    ? window.canAccessWhatsAppAutomation()
    : (isAdmin || (typeof window.isPraveenUser === 'function' && window.isPraveenUser()));
  const isOwner = SESSION.role === 'owner' || isAdmin;
  if ((isOwner || SESSION.role === 'moderator') && !window._seededEmpTriggered && typeof window.ensureSeededEmployees === 'function') {
    window._seededEmpTriggered = true;
    window.ensureSeededEmployees().catch(() => {});
  }
  const isPureOwner = SESSION.role === 'owner'; // owner only — NOT admin/developer
  const isBookingStaff = SESSION.role === 'booking_staff';
  const isViewer = (SESSION.role === 'viewer' || SESSION.role === 'subowner') && !SESSION.investorId;
  const isCheckin = SESSION.role === 'checkin_manager';

  let nav;

  // Settings visible to admin and developer only (NOT plain owner)
  const showSettings = isAdmin;

  // ═══════════════════════════════════════════════════════════
  // 🏛️ UHHS CRM POWER HUBS CONFIGURATION (Hub & Tab Architecture)
  // ═══════════════════════════════════════════════════════════
  const UHHS_HUBS = [
    {
      id: 'dashboard',
      label: '🏠 Today · Operations',
      page: 'dashboard',
      pages: ['dashboard', 'dailyReport'],
      tabs: []
    },
    {
      id: 'bookings',
      label: '📅 Bookings / Calendar',
      page: 'bookings',
      pages: ['bookings', 'calendar', 'reports', 'pendingApprovals', 'shifts', 'guest-crm', 'missing-data'],
      tabs: [
        { id: 'bookings', label: '📅 Today' },
        { id: 'calendar', label: '🗓️ Calendar' },
        { id: 'pendingApprovals', label: '🟡 Approvals' },
        { id: 'missing-data', label: 'Missing Data' }
      ]
    },
    {
      id: 'rooms',
      label: '🏢 Properties',
      page: 'rooms',
      pages: ['rooms', 'flats', 'showcase-admin', 'airbnb-sync', 'property-setup', 'ical-sync', 'property-report', 'welcome-tv', 'tv-pair'],
      tabs: [
        { id: 'rooms', label: '🏢 Units & Pricing' },
        { id: 'flats', label: '🛏️ Flat Status' },
        { id: 'showcase-admin', label: '🌐 Website Showcase' },
        { id: 'airbnb-sync', label: '🔄 Airbnb Sync' },
        { id: 'welcome-tv', label: '📺 Welcome TV Studio' }
      ]
    },
    {
      id: 'expenses',
      label: '🧾 Expenses',
      page: 'expenses',
      pages: ['expenses', 'claims', 'reimbursements', 'laundry', 'maintenance', 'store', 'cashbook'],
      tabs: [
        { id: 'expenses', label: '📊 Expenses & P&L' },
        { id: 'claims', label: '🏦 TUHH-OD & Claims' },
        { id: 'laundry', label: '🧺 Laundry' },
        { id: 'maintenance', label: '🔧 Maintenance' }
      ]
    },
    {
      id: 'finances',
      label: '💰 Finances',
      page: 'analytics',
      pages: ['analytics', 'ca-audit', 'investors', 'financial', 'financial-sheet'],
      tabs: [
        { id: 'analytics', label: '📊 Executive Dashboard' },
        { id: 'ca-audit', label: '💼 CA & Tax Audit' },
        { id: 'investors', label: '🧑‍💼 Investors' }
      ]
    },
    {
      id: 'employees',
      label: '👥 HRMS & Tasks',
      page: 'employees',
      pages: ['employees', 'attendance', 'att-summary', 'tasks', 'employee-pay-report', 'cleaner-report', 'employee-ledger', 'advance', 'sop', 'company-advances', 'my-ledger', 'task-and-housekeeping', 'housekeeping'],
      tabs: [
        { id: 'employees', label: 'Staff Roster' },
        { id: 'attendance', label: 'Attendance' },
        { id: 'tasks', label: 'Tasks' },
        { id: 'employee-pay-report', label: 'Employee Pay Report' },
        { id: 'advance', label: 'Staff Advances' }
      ]
    },
    ...(canAccessWA ? [{
      id: 'whatsapp-hub',
      label: '📱 WhatsApp Hub',
      page: 'whatsapp-hub',
      pages: ['whatsapp-hub', 'whatsapp', 'reviews-followup'],
      tabs: []
    }] : []),
    {
      id: 'user-mgmt',
      label: '👤 User Management',
      page: 'user-mgmt',
      pages: ['user-mgmt'],
      tabs: []
    },
    {
      id: 'settings',
      label: '⚙️ Global Settings',
      page: 'settings',
      pages: ['settings'],
      tabs: []
    },
    {
      id: 'help',
      label: '❓ Help & Guide',
      page: 'help',
      pages: ['help'],
      tabs: []
    }
  ];
  window._UHHS_HUBS = UHHS_HUBS;

  // Single Source of Truth for mapping every page/sub-tab to its parent sidebar key
  const PAGE_TO_SIDEBAR_MAP = {
    dashboard: 'dashboard',
    dailyReport: 'dashboard',
    'daily-report': 'dashboard',

    bookings: 'bookings',
    calendar: 'bookings',
    reports: 'bookings',
    pendingApprovals: 'bookings',
    shifts: 'bookings',
    'guest-crm': 'bookings',
    'missing-data': 'bookings',

    rooms: 'rooms',
    flats: 'rooms',
    'showcase-admin': 'rooms',
    'airbnb-sync': 'rooms',
    'property-setup': 'rooms',
    'ical-sync': 'rooms',
    'property-report': 'rooms',
    'welcome-tv': 'rooms',
    'tv-pair': 'rooms',

    expenses: 'expenses',
    claims: 'expenses',
    reimbursements: 'expenses',
    laundry: 'expenses',
    maintenance: 'expenses',
    store: 'expenses',
    cashbook: 'expenses',

    analytics: 'analytics',
    'ca-audit': 'analytics',
    investors: 'analytics',
    financial: 'analytics',
    'financial-sheet': 'analytics',
    finances: 'analytics',

    employees: 'employees',
    attendance: 'employees',
    'att-summary': 'employees',
    tasks: 'employees',
    'employee-ledger': 'employees',
    'employee-pay-report': 'employees',
    'cleaner-report': 'employees',
    advance: 'employees',
    sop: 'employees',
    'company-advances': 'employees',
    'my-ledger': 'employees',
    'task-and-housekeeping': 'employees',
    'directory-manager': 'employees',
    'staff-directory': 'employees',
    'vendor-directory': 'employees',
    housekeeping: 'employees',

    'whatsapp-hub': 'whatsapp-hub',
    whatsapp: 'whatsapp-hub',
    'reviews-followup': 'whatsapp-hub',

    'user-mgmt': 'user-mgmt',
    settings: 'settings',
    help: 'help',
    menu: 'menu'
  };
  window.PAGE_TO_SIDEBAR_MAP = PAGE_TO_SIDEBAR_MAP;

  // 👑 OWNER ROLE: Filter out restricted tabs from hub definitions
  if (isPureOwner) {
    // Remove Laundry tab from Expenses hub
    const expHub = UHHS_HUBS.find(h => h.id === 'expenses');
    if (expHub) expHub.tabs = expHub.tabs.filter(t => t.id !== 'laundry');
  }

  // 🏠 CARETAKER ROLE: Strictly Calendar View Only (No create/edit/delete or Bookings tab)
  if (SESSION.role === 'caretaker') {
    const bkHub = UHHS_HUBS.find(h => h.id === 'bookings');
    if (bkHub) {
      bkHub.tabs = [
        { id: 'calendar', label: '🗓️ Calendar' }
      ];
    }
  }

  // Grouped commercial SaaS sidebar structure per role
  if (isPureOwner) {
    // OWNER ROLE — Executive operations & financials
    nav = [
      { section: 'Operations' },
      ['dashboard', 'Today · Operations'],
      ['bookings', 'Bookings / Calendar'],
      ['rooms', 'Properties'],
      { section: 'Finance & Audit' },
      ['expenses', 'Expenses'],
      ['analytics', 'Finances'],
    ];
  } else if (isAdmin) {
    // DEVELOPER / ADMIN — Full access
    nav = [
      { section: 'Operations' },
      ['dashboard', 'Today · Operations'],
      ['bookings', 'Bookings / Calendar'],
      ['rooms', 'Properties'],
      { section: 'Finance & Audit' },
      ['expenses', 'Expenses'],
      ['analytics', 'Finances'],
      { section: 'Team & Comms' },
      ['employees', 'HRMS & Tasks'],
      ...(canAccessWA ? [['whatsapp-hub', 'WhatsApp Hub']] : []),
      { section: 'Administration' },
      ['user-mgmt', 'User Management'],
      ['help', 'Help & Guide'],
    ];
  } else if (SESSION.role === 'moderator') {
    nav = [
      { section: 'Operations' },
      ['dashboard', 'Today · Operations'],
      ['bookings', 'Bookings / Calendar'],
      ['rooms', 'Properties'],
      { section: 'Team & Comms' },
      ['employees', 'HRMS & Tasks'],
      ...(canAccessWA ? [['whatsapp-hub', 'WhatsApp Hub']] : []),
      ['help', 'Help & Guide'],
    ];
  } else if (SESSION.role === 'caretaker') {
    nav = [
      { section: 'Operations' },
      ['calendar', 'Calendar'],
      ['menu', 'Notifications & Menu'],
    ];
  } else if (isCheckinMgr || isCheckin) {
    nav = [
      { section: 'Operations' },
      ['dashboard', 'Today · Operations'],
      ['bookings', 'Bookings / Calendar'],
      ['rooms', 'Properties'],
      ...(canAccessWA ? [['whatsapp-hub', 'WhatsApp Hub']] : []),
      ['help', 'Help & Guide'],
    ];
  } else if (isBookingStaff) {
    nav = [
      { section: 'Operations' },
      ['dashboard', 'Today · Operations'],
      ['bookings', 'Bookings / Calendar'],
      ['rooms', 'Properties'],
      ...(canAccessWA ? [['whatsapp-hub', 'WhatsApp Hub']] : []),
      ['help', 'Help & Guide'],
    ];
  } else if (isViewer) {
    nav = [
      { section: 'Operations' },
      ['dashboard', 'Today · Operations'],
      ['bookings', 'Bookings / Calendar'],
      ['rooms', 'Properties'],
      ['help', 'Help & Guide'],
    ];
  } else {
    nav = [
      { section: 'Operations' },
      ['dashboard', 'Today · Operations'],
      ['bookings', 'Bookings / Calendar'],
      ['rooms', 'Properties'],
      { section: 'Finance & Audit' },
      ['expenses', 'Expenses'],
      ['analytics', 'Finances'],
      { section: 'Team & Comms' },
      ['employees', 'HRMS & Tasks'],
      ...(canAccessWA ? [['whatsapp-hub', 'WhatsApp Hub']] : []),
      ['help', 'Help & Guide'],
    ];
  }

  const roleLabel = ({
    'developer': 'Developer',
    'admin': 'Admin',
    'owner': 'Owner',
    'moderator': 'Moderator',
    'viewer': 'Viewer',
    'subowner': 'Sub-owner',
    'booking_staff': 'Staff',
    'caretaker': 'Caretaker',
    'checkin_manager': 'Check-in Mgr',
    'investor': 'Investor',
    'employee': 'Employee',
    'ca': 'CA'
  })[SESSION.role] || SESSION.role;
  const shortName = (SESSION.displayName || '').split('(')[0].trim().split(' ')[0] || 'User';

  // Custom badge overrides (per user)
  const CUSTOM_BADGES = {
    'c6343844-a307-4668-9b16-1947a0c0f8fa': 'Manager',      // praveensinghaws@gmail.com
    'e3717cbd-da9a-495e-a940-2995021e8ca2': 'Developer',    // admin@uniquehavenhomesstay.com
  };
  const displayBadge = CUSTOM_BADGES[SESSION.userId] || roleLabel;

  // Strict Praveen-Only Authorization Guard for sensitive operations (Restore deleted bookings, master audit)
  window.isPraveenUser = function() {
    const s = window.SESSION || {};
    const email = (s.email || '').toLowerCase().trim();
    const uid = (s.userId || '').toLowerCase().trim();
    const name = (s.displayName || '').toLowerCase().trim();
    return email === 'praveensinghaws@gmail.com' ||
           uid === 'c6343844-a307-4668-9b16-1947a0c0f8fa' ||
           s.role === 'developer' ||
           name.includes('praveen');
  };

  const PAGE_TITLES = {
    dashboard: { title: "Today's Operations Hub", sub: 'Guest check-ins, check-outs & in-house stays', icon: '🏠' },
    reports: { title: 'Reservations Calendar', sub: 'Room availability & bookings calendar', icon: '📅' },
    calendar: { title: 'Reservations Calendar', sub: 'Room availability & bookings calendar', icon: '📅' },
    bookings: { title: 'Bookings Management', sub: 'Guest check-ins, check-outs & payments', icon: '🛎' },
    'missing-data': { title: 'Missing Data Bookings', sub: 'Aaj se future tak — mobile, naam, guests, amount, ID kya missing hai', icon: '⚠️' },
    'guest-crm': { title: 'Guest CRM & Client Profiles', sub: 'Lifetime stays, VIP loyalty tiers, spend analytics & guest khata', icon: '👤' },
    flats: { title: 'Flats & Housekeeping', sub: 'Room readiness, cleaning & maintenance', icon: '🛏️' },
    shifts: { title: 'Property Shifts', sub: 'Extended stays & room changeovers', icon: '🔄' },
    pendingApprovals: { title: 'Pending Approvals', sub: 'Verification queue for bookings & payments', icon: '🟡' },
    cashbook: { title: 'Cash Book', sub: 'Cash flow, handovers & safe balance', icon: '💰' },
    reimbursements: { title: 'Daily Expenses', sub: 'Staff reimbursements & operational spends', icon: '💸' },
    expenses: { title: 'Monthly Expenses & P&L', sub: 'Property-wise profit & loss reporting', icon: '📊' },
    claims: { title: 'TUHH-OD & Universal Claims', sub: 'TUHH-OD Overdraft balance, daily closing statement & vendor settlements', icon: '🏦' },
    'ca-audit': { title: 'CA Payout & Tax Audit (Section 194-O TDS)', sub: 'Audited Airbnb payouts, 1% Section 194-O TDS, gross earnings & 1-click CA export', icon: '💼' },
    investors: { title: 'Investors Ledger', sub: 'Property investor shares & payouts', icon: '🧑‍💼' },
    dailyReport: { title: 'Daily Operations Report', sub: 'End-of-day revenue, checkins & summaries', icon: '📈' },
    'daily-report': { title: 'Daily Operations Report', sub: 'End-of-day revenue, checkins & summaries', icon: '📈' },
    analytics: { title: 'Executive Financial Dashboard', sub: 'Net revenue, ADR, RevPAR, NOI & property performance', icon: '📊' },
    reminders: { title: 'Reminders & Follow-ups', sub: 'Checkout alarms & upcoming tasks', icon: '🔔' },
    employees: { title: 'Team & Staff', sub: 'Employee profiles, roles & contacts', icon: '👥' },
    attendance: { title: 'Staff Attendance', sub: 'Daily check-in logs & monthly summaries', icon: '📋' },
    advance: { title: 'Salary Advances', sub: 'Staff advance tracking & deductions', icon: '🎁' },
    'employee-ledger': { title: 'Employee Ledger', sub: 'Detailed salary & transaction history', icon: '📒' },
    tasks: { title: 'Tasks Management', sub: 'Maintenance & staff assignments', icon: '🧰' },
    maintenance: { title: 'Maintenance & Repairs', sub: 'Property repair tickets & status', icon: '🔧' },
    laundry: { title: 'Laundry Management', sub: 'Linen dispatches & vendor tracking', icon: '🧺' },
    store: { title: 'Inventory & Store', sub: 'Supplies, toiletries & stock levels', icon: '📦' },
    'airbnb-sync': { title: 'Airbnb Sync & Financial Audit', sub: 'Monthly payouts reconciliation, exact earnings & calendar sync', icon: '🔄' },
    rooms: { title: 'Properties & Units', sub: '19 homestays details & amenities', icon: '🏢' },
    'showcase-admin': { title: 'Website Showcase & Media CMS', sub: 'Airbnb-style room photos, videos, pricing & maps', icon: '🌐' },
    'property-setup': { title: 'Property Setup', sub: 'Configure rooms, units & pricing', icon: '🏗️' },
    'whatsapp-hub': { title: 'WhatsApp Communications', sub: 'Guest templates & automated messaging', icon: '📱' },
    sop: { title: 'SOP Operational Guide', sub: 'Standard operating procedures for staff', icon: '📘' },
    menu: { title: 'Account & Operations', sub: 'The Unique Haven Homes Pvt. Ltd.', icon: '☰' },
    'user-mgmt': { title: 'User Management', sub: 'System users, roles & permissions', icon: '👤' },
    help: { title: 'Help & Operating Guide', sub: 'Interactive software manual, daily workflows & fast shortcut keys', icon: '❓' },
    settings: { title: 'System Settings', sub: 'Global configuration & preferences', icon: '⚙️' },
  };

  const pageMeta = PAGE_TITLES[activePage] || { title: activePage, sub: 'The Unique Haven Homes CRM', icon: '📋' };

  // Find which Hub the activePage belongs to
  const currentHub = (UHHS_HUBS || []).find(h => h.pages.includes(activePage));

  let hubSubNavHtml = '';
  if (activePage !== 'dashboard' && currentHub && currentHub.tabs && currentHub.tabs.length > 1) {
    let visibleTabs = currentHub.tabs;
    if (isViewer) {
      visibleTabs = visibleTabs.filter(t => ['bookings', 'reports', 'calendar', 'flats'].includes(t.id));
    }
    if (visibleTabs.length > 1) {
      hubSubNavHtml = `
        <div class="hub-subnav-strip">
          <div class="hub-subnav-scroll">
            ${visibleTabs.map(tab => {
              const isTabActive = (activePage === tab.id) || (tab.id === 'calendar' && (activePage === 'calendar' || activePage === 'reports')) || (tab.id === 'reports' && (activePage === 'calendar' || activePage === 'reports'));
              let badgeHtml = '';
              if (tab.id === 'bookings' && window._sbkTodayCount != null) {
                badgeHtml = ` <span class="hub-tab-badge" style="background:${isTabActive ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.06)'};color:${isTabActive ? '#ffffff' : '#0F172A'};font-size:11px;padding:1px 6px;border-radius:10px;margin-left:4px;font-weight:700;">${window._sbkTodayCount}</span>`;
              } else if (tab.id === 'pendingApprovals') {
                const pCnt = (window._sbkPendingCount != null) ? window._sbkPendingCount : ((window._allBookings || []).filter(b => b.verification_status === 'pending').length);
                if (pCnt > 0) {
                  badgeHtml = ` <span class="hub-tab-badge" style="background:#F59E0B;color:#ffffff;font-size:11px;padding:1px 6px;border-radius:10px;margin-left:4px;font-weight:700;">${pCnt}</span>`;
                }
              }
              return `
              <button type="button" class="hub-subnav-tab ${isTabActive ? 'active' : ''}" onclick="${tab.externalUrl ? 'window.open(\'' + tab.externalUrl + '\',\'_blank\')' : 'navigate(\'' + tab.id + '\')'}">
                ${tab.label}${badgeHtml}
              </button>
            `;}).join('')}
          </div>
        </div>
      `;
    }
  }

  const footerHtml = (activePage === 'bookings' || activePage === 'reports' || activePage === 'calendar' || activePage === 'expenses' || activePage === 'laundry' || activePage === 'maintenance' || activePage === 'airbnb-sync' || activePage === 'rooms' || activePage === 'flats' || activePage === 'showcase-admin' || activePage === 'employees' || activePage === 'attendance' || activePage === 'tasks' || activePage === 'employee-ledger' || activePage === 'att-summary' || (typeof content === 'string' && (content.includes('Developed by Praveen Singh') || content.includes('report-doc') || content.includes('report-official-footer')))) ? '' : `
    <footer class="app-official-system-footer">
      <div class="footer-legal">THE UNIQUE HAVEN HOMES PRIVATE LIMITED</div>
      <div class="footer-meta">
        <span>CIN: U55101UP2026PTC244637</span> &bull; 
        <a href="https://uniquehavenhomesstay.com" target="_blank" rel="noopener">uniquehavenhomesstay.com</a>
      </div>
      <div class="footer-credit">⚡ Developed by <strong>Praveen Singh</strong></div>
    </footer>`;

  const existingMain = document.getElementById('mainContent');
  if (existingMain && document.getElementById('sidebarEl')) {
    if (typeof window.closeBookingDrawer === 'function') {
      window.closeBookingDrawer();
    }
    // 1. In-place content update (Instant SPA transition, ZERO flicker/reload)
    existingMain.innerHTML = `${hubSubNavHtml}${content}${footerHtml}`;

    // Silky smooth native page transition animation
    existingMain.classList.remove('page-entrance');
    void existingMain.offsetWidth;
    existingMain.classList.add('page-entrance');

    // 2. Update page header info in topbar
    const pageIconEl = document.querySelector('.page-icon');
    const pageTitleEl = document.querySelector('.page-title');
    const pageSubEl = document.querySelector('.page-sub');
    if (pageIconEl) pageIconEl.textContent = pageMeta.icon;
    if (pageTitleEl) pageTitleEl.textContent = pageMeta.title;
    if (pageSubEl) pageSubEl.textContent = pageMeta.sub;

    // 3. Update sidebar active links (Strict Single Selection - HomeyIndia Standard)
    const targetSidebarKey = PAGE_TO_SIDEBAR_MAP[activePage] || (activePage === 'reports' ? 'bookings' : activePage);

    // Auto-heal any stale legacy data-page attributes in cached DOM
    const staleClaimsLink = document.querySelector('.sidebar-nav a[data-page="claims"]');
    if (staleClaimsLink) {
      staleClaimsLink.dataset.page = 'analytics';
      staleClaimsLink.onclick = e => {
        e.preventDefault();
        closeMobileDrawer();
        navigate('analytics');
      };
    }

    const sidebarLinks = Array.from(document.querySelectorAll('.sidebar-nav a[data-page]'));
    sidebarLinks.forEach(a => {
      const k = a.dataset.page;
      const isItemActive = (k === targetSidebarKey);
      if (isItemActive) a.classList.add('active', 'active-hub');
      else a.classList.remove('active', 'active-hub');
    });

    const settingsFooterBtn = document.querySelector('.sidebar-footer .pref-btn');
    if (settingsFooterBtn) {
      if (targetSidebarKey === 'settings') settingsFooterBtn.classList.add('active');
      else settingsFooterBtn.classList.remove('active');
    }

    // 4. Update desktop topbar navigation links
    document.querySelectorAll('.topbar-desktop-nav a').forEach(a => {
      const onclickAttr = a.getAttribute('onclick') || '';
      const isAct = 
        (targetSidebarKey === 'dashboard' && onclickAttr.includes('dashboard')) ||
        (targetSidebarKey === 'bookings' && onclickAttr.includes('bookings')) ||
        (targetSidebarKey === 'rooms' && onclickAttr.includes('rooms')) ||
        (targetSidebarKey === 'expenses' && onclickAttr.includes('expenses')) ||
        (targetSidebarKey === 'analytics' && onclickAttr.includes('analytics')) ||
        (targetSidebarKey === 'employees' && onclickAttr.includes('employees'));
      if (isAct) a.classList.add('active');
      else a.classList.remove('active');
    });

    // 5. Update mobile bottom nav (HomeyHuts / Airbnb 5-tab capsule pill)
    const botNavEl = document.getElementById('pwa-bottom-nav');
    if (botNavEl) {
      botNavEl.classList.remove('auth-nav-hidden');
      botNavEl.style.removeProperty('display');
      botNavEl.style.removeProperty('visibility');
      botNavEl.style.removeProperty('pointer-events');
    }
    document.querySelectorAll('#pwa-bottom-nav .pwa-nav-item, .bottom-nav a').forEach(btn => {
      const p = btn.dataset.page;
      const isAct = (p === targetSidebarKey) ||
        (p === 'calendar' && targetSidebarKey === 'bookings') ||
        (p === 'flats' && targetSidebarKey === 'rooms') ||
        (p === 'rooms' && targetSidebarKey === 'rooms');
      if (isAct) btn.classList.add('active');
      else btn.classList.remove('active');
    });

    // 5. Update URL hash without causing page reload
    try {
      if (window.location.hash !== '#' + activePage) {
        history.replaceState(null, '', '#' + activePage);
      }
    } catch (e) {}

    // 6. Close mobile drawer if open
    const sidebarEl = document.getElementById('sidebarEl');
    const backdropEl = document.getElementById('sidebarBackdrop');
    if (sidebarEl) sidebarEl.classList.remove('mobile-drawer-open');
    if (backdropEl) backdropEl.classList.remove('active');

    return;
  }

  if (typeof window.closeBookingDrawer === 'function') {
    window.closeBookingDrawer();
  }

  appEl.innerHTML = `
    <div class="app-container">
      <div class="sidebar-backdrop" id="sidebarBackdrop"></div>

      <!-- ─── SIDEBAR ─── -->
      <aside class="sidebar" id="sidebarEl">
        <div class="sidebar-top">
          <div class="sidebar-brand" onclick="navigate('dashboard')" title="THE UNIQUE HAVEN HOMES PRIVATE LIMITED">
            <div class="brand-logo-wrap">
              <img src="assets/logo-emblem.png" onerror="this.onerror=null;this.src='assets/logo.png';" alt="THE UNIQUE HAVEN HOMES" class="brand-logo" />
            </div>
            <div class="brand-text">
              <span class="brand-name">THE UNIQUE HAVEN HOMES</span>
              <span class="brand-sub">PVT. LTD. · CRM</span>
            </div>
          </div>
          <button class="sidebar-close-btn" id="sidebarCloseBtn" aria-label="Close Sidebar"><i class="ti ti-chevron-left"></i></button>
        </div>

        <div class="sidebar-user-card" onclick="navigate('menu')" title="Open Profile, Quick Actions &amp; Settings" style="cursor:pointer;">
          <div class="user-avatar">${shortName.charAt(0).toUpperCase()}</div>
          <div class="user-info">
            <span class="user-name">${shortName}</span>
            <span class="user-role-badge">${displayBadge}</span>
          </div>
          <button class="user-notif-btn" id="notifBellBtn" onclick="event.stopPropagation();window.notifications&&window.notifications.openPanel();" title="Notifications">
            <i class="ti ti-bell"></i><span class="notif-bell-badge" style="display:none;"></span>
          </button>
        </div>

        

        <nav class="sidebar-nav">
          ${(() => {
            const targetSidebarKey = PAGE_TO_SIDEBAR_MAP[activePage] || (activePage === 'reports' ? 'bookings' : activePage);
            return nav.map(item => {
              if (item.section) {
                return `<div class="nav-section-heading">${item.section}</div>`;
              }
              const [k, l] = item;
              const isItemActive = (k === targetSidebarKey);
              const badgeHtml = (k === 'bookings' && (window._pendingCount || 0) > 0)
                ? `<span style="background:#F59E0B;color:#fff;border-radius:12px;padding:1px 7px;font-size:11px;font-weight:800;margin-left:auto;">${window._pendingCount}</span>`
                : '';
              const cleanLabel = l.replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, '').trim();
              const iconClass = getTablerIcon(k);
              return `<a href="javascript:void(0)" data-page="${k}" class="${isItemActive ? 'active active-hub' : ''}" style="display:flex;align-items:center;"><i class="ti ${iconClass} nav-icon"></i><span class="nav-label">${cleanLabel}</span>${badgeHtml}</a>`;
            }).join('');
          })()}
        </nav>

        <div class="sidebar-footer">
          ${SESSION.role === 'caretaker' ? `
            <button class="sidebar-action-btn pref-btn" onclick="window.notifSettings && window.notifSettings.openSettings();" title="Notification Preferences &amp; Push" style="display:flex;align-items:center;justify-content:center;gap:7px;width:100%;padding:8px 12px;">
              <i class="ti ti-bell-ringing" style="font-size:16px;"></i> Notification Settings
            </button>
            <button class="sidebar-action-btn logout-btn" id="logoutBtn"><i class="ti ti-logout"></i> Sign Out</button>
          ` : `
            ${showSettings ? `
              <button class="sidebar-action-btn pref-btn ${activePage === 'settings' ? 'active' : ''}" onclick="navigate('settings')" title="Global Settings &amp; Preferences" style="display:flex;align-items:center;justify-content:center;gap:7px;width:100%;padding:8px 12px;">
                <i class="ti ti-settings" style="font-size:16px;"></i> Global Settings
              </button>
            ` : ''}
            <button class="sidebar-action-btn logout-btn" id="logoutBtn"><i class="ti ti-logout" style="font-size:15px;"></i> Sign Out</button>
          `}
        </div>
      </aside>

      <!-- ─── MAIN WRAPPER ─── -->
      <div class="app-main-wrapper">
        <header class="app-topbar">
          <div class="topbar-left">
            <button type="button" class="sidebar-toggle-btn" id="hamburgerBtn" aria-label="Toggle Navigation" title="Toggle Navigation"><i class="ti ti-menu-2"></i></button>
            <div class="topbar-brand-group" onclick="${SESSION.role === 'caretaker' ? "navigate('calendar')" : "navigate('dashboard')"}" style="display:flex;align-items:center;gap:10px;cursor:pointer;flex-shrink:0;">
              <img src="assets/logo-emblem.png" onerror="this.onerror=null;this.src='assets/logo.png';" alt="TUHH" style="width:34px;height:34px;border-radius:10px;object-fit:cover;flex-shrink:0;" />
              <div class="topbar-brand-titles" style="display:flex;flex-direction:column;">
                <span class="topbar-brand-main" style="font-weight:800;font-size:13px;color:#111827;white-space:nowrap;line-height:1.2;">UNIQUE HAVEN</span>
                <span class="topbar-brand-sub" style="font-size:9px;color:var(--tuhh-brass);font-weight:700;letter-spacing:0.5px;white-space:nowrap;">HOMES OPS</span>
              </div>
            </div>
            <div class="topbar-page-context" title="${escapeHtml(pageMeta.sub)}">
              <span class="topbar-context-badge page-icon">${pageMeta.icon}</span>
              <span class="topbar-context-title page-title">${escapeHtml(pageMeta.title)}</span>
            </div>
          </div>

          <!-- Desktop Center Navigation Links -->
          <nav class="topbar-desktop-nav">
            ${(() => {
              if (SESSION.role === 'caretaker') {
                return `
                  <a href="javascript:void(0)" onclick="navigate('calendar')" class="${activePage==='calendar'?'active':''}"><i class="ti ti-calendar"></i> Calendar</a>
                `;
              }
              const topKey = PAGE_TO_SIDEBAR_MAP[activePage] || (activePage === 'reports' ? 'bookings' : activePage);
              return `
                <a href="javascript:void(0)" onclick="navigate('dashboard')" class="${topKey==='dashboard'?'active':''}"><i class="ti ti-calendar-event"></i> Today</a>
                <a href="javascript:void(0)" onclick="navigate('bookings')" class="${topKey==='bookings'?'active':''}"><i class="ti ti-calendar-check"></i> Bookings</a>
                <a href="javascript:void(0)" onclick="navigate('rooms')" class="${topKey==='rooms'?'active':''}"><i class="ti ti-building-community"></i> Properties</a>
                <a href="javascript:void(0)" onclick="navigate('expenses')" class="${topKey==='expenses'?'active':''}"><i class="ti ti-receipt-2"></i> Expenses</a>
                <a href="javascript:void(0)" onclick="navigate('analytics')" class="${topKey==='analytics'?'active':''}"><i class="ti ti-wallet"></i> Finances</a>
                ${!isPureOwner ? `<a href="javascript:void(0)" onclick="navigate('employees')" class="${topKey==='employees'?'active':''}"><i class="ti ti-id-badge-2"></i> Team</a>` : ''}
              `;
            })()}
          </nav>

          <div class="topbar-right">
            ${SESSION.role !== 'caretaker' ? `
              <button type="button" class="topbar-search-menu-btn" onclick="window.openCommandPalette ? window.openCommandPalette() : (window.openMobileSearch && window.openMobileSearch())" title="Quick Search (Ctrl+K or /)">
                <span class="search-btn-icon"><i class="ti ti-search"></i></span>
                <span class="search-btn-text">Search stays, guests...</span>
                <kbd class="search-btn-kbd">Ctrl+K</kbd>
              </button>
            ` : ''}

            <!-- Global Property Switcher -->
            ${(() => {
              const allTopbarRooms = window._globalRoomsList || [];
              const visibleTopbarRooms = (SESSION.role === 'caretaker')
                ? allTopbarRooms.filter(r => typeof window.isRoomAssignedToCaretaker === 'function' ? window.isRoomAssignedToCaretaker(r.room_id) : (window._myAssignedRooms || []).includes(r.room_id))
                : allTopbarRooms;
              const rawSelProp = window.getGlobalSelectedProperty ? (window.getGlobalSelectedProperty() || '') : '';
              const validSelProp = (SESSION.role === 'caretaker' && rawSelProp && typeof window.isRoomAssignedToCaretaker === 'function' && !window.isRoomAssignedToCaretaker(rawSelProp)) ? '' : rawSelProp;
              return `
            <div class="topbar-property-selector ${validSelProp ? 'has-filter' : ''}" id="topbarPropSelector" title="Filter workspace by property">
              <span class="topbar-prop-icon"><i class="ti ti-building" style="color:var(--tuhh-brand);font-size:1rem;"></i></span>
              <select id="topbarPropertySelect" onchange="window.handleGlobalPropertyFilterChange && window.handleGlobalPropertyFilterChange(this.value)">
                <option value="">${SESSION.role === 'caretaker' ? `My Assigned Properties (${visibleTopbarRooms.length})` : `All Properties (${visibleTopbarRooms.length || 21})`}</option>
                ${visibleTopbarRooms.map(r => {
                  const isSel = (window.normalizeRoomKey ? window.normalizeRoomKey(validSelProp) : validSelProp.trim().toUpperCase()) === (window.normalizeRoomKey ? window.normalizeRoomKey(r.room_id) : (r.room_id || '').trim().toUpperCase());
                  return `<option value="${r.room_id}" ${isSel ? 'selected' : ''}>
                    ${escapeHtml(propLabel(r))}
                  </option>`;
                }).join('')}
              </select>
              ${validSelProp ? `
                <button type="button" class="topbar-prop-clear-btn" onclick="event.stopPropagation(); window.handleGlobalPropertyFilterChange('');" title="Clear property filter" style="background:transparent;border:none;color:#DC2626;font-weight:800;cursor:pointer;padding:0 4px;font-size:13px;line-height:1;display:inline-flex;align-items:center;">✕</button>
              ` : ''}
            </div>
              `;
            })()}

            ${SESSION.role !== 'caretaker' ? `
              <!-- Primary Action Button -->
              <button type="button" class="topbar-new-booking-btn" onclick="if(window.renderAddBooking) renderAddBooking();" title="Create New Reservation">
                <span class="topbar-new-booking-icon"><i class="ti ti-plus"></i></span> <span class="topbar-new-booking-text">New Booking</span>
              </button>

              ${canAccessWA ? `
                <!-- Compact WhatsApp Control Quick-Open (Praveen / Admin Only) -->
                <button type="button" class="topbar-icon-btn topbar-wa-dot-btn" onclick="typeof window.openWhatsAppControlPanel === 'function' ? window.openWhatsAppControlPanel() : (window.navigate('whatsapp-hub'), setTimeout(() => window.openWhatsAppControlPanel?.(), 400))" title="WhatsApp Dispatch & Automation" aria-label="WhatsApp Panel">
                  <i class="ti ti-brand-whatsapp" style="font-size:1.15rem;"></i>
                </button>
              ` : ''}

              ${(window.canViewTeamLocations && window.canViewTeamLocations()) ? `
                <!-- Live Team Map (Admin/Owner Only) -->
                <button type="button" class="topbar-icon-btn" id="topbarLiveMapBtn" onclick="if(window.openLiveLocationsMapModal) openLiveLocationsMapModal();" title="Live Team & App Map" aria-label="Live Location Map">
                  <i class="ti ti-map-pin" style="font-size:1.1rem;color:#E11D48;"></i>
                </button>
              ` : ''}
            ` : ''}

            <!-- Notifications Bell (Visible for ALL roles including Caretaker) -->
            <button type="button" class="topbar-icon-btn" id="topbarNotifBtn" onclick="window.notifications&&window.notifications.openPanel();" title="Notifications & Alerts" aria-label="Notifications">
              <i class="ti ti-bell" style="font-size:1.1rem;"></i><span class="notif-bell-badge" style="display:none;"></span>
            </button>

            <!-- User Avatar Pill -->
            <div class="topbar-avatar-pill" onclick="navigate('menu')" title="${SESSION.role === 'caretaker' ? 'Account, Notifications & Menu' : 'Account, Role & Preferences'}" style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;">
              ${(shortName.toLowerCase().includes('praveen') || (SESSION.email || '').toLowerCase().includes('praveen')) ? `
                <img src="assets/founders/praveen-singh.jpg" alt="Praveen Singh" style="width:28px;height:28px;border-radius:50%;object-fit:cover;border:1.5px solid #4A1228;flex-shrink:0;" onerror="this.outerHTML='<div class=\\\'user-avatar-mini\\\' style=\\\'width:28px;height:28px;border-radius:50%;background:var(--tuhh-brand);color:#fff;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;\\\'>${shortName.charAt(0).toUpperCase()}</div>'" />
              ` : `
                <div class="user-avatar-mini" style="width:28px;height:28px;border-radius:50%;background:var(--tuhh-brand);color:#fff;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;">${shortName.charAt(0).toUpperCase()}</div>
              `}
              <div style="display:flex;flex-direction:column;line-height:1.15;text-align:left;">
                <span class="user-name-mini" style="font-size:12px;font-weight:700;color:#111827;">${escapeHtml(shortName)}</span>
                <span class="user-role-mini" style="font-size:9.5px;color:#6B7280;font-weight:700;text-transform:uppercase;letter-spacing:0.3px;">${escapeHtml(displayBadge || SESSION.role || 'Admin')}</span>
              </div>
              <span class="avatar-caret" style="font-size:11px;color:#9CA3AF;margin-left:2px;"><i class="ti ti-chevron-down"></i></span>
            </div>

            ${SESSION.role === 'caretaker' ? `
              <button type="button" class="btn-sm" onclick="if(window.shareMyCurrentLocation) shareMyCurrentLocation({silent:false, label:'Caretaker Topbar GPS'}).then(r=>{if(r && window.showToast) showToast('📍 Location updated on Admin Map','success');});" style="display:inline-flex;align-items:center;gap:5px;background:#FFFBEB;color:#4A1228;border:1px solid #E7D9B8;border-radius:8px;padding:6px 11px;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;" title="Share current location with Admin">
                <i class="ti ti-map-pin" style="font-size:14px;"></i> Share GPS
              </button>
              <button type="button" class="btn-sm" onclick="if(confirm('Aap sure hain logout karna chahte hain?')) logout();" style="display:inline-flex;align-items:center;gap:6px;background:#FEF2F2;color:#B91C1C;border:1px solid #FECACA;border-radius:8px;padding:6px 12px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;" title="Sign out from this device">
                <i class="ti ti-logout" style="font-size:14px;"></i> <span>Logout</span>
              </button>
            ` : ''}
          </div>
        </header>

        <!-- Main Content View -->
        <main class="main-content page-entrance" id="mainContent">
          ${hubSubNavHtml}
          ${content}
          ${footerHtml}
        </main>
      </div>
    </div>`;

  // Attach nav handlers
  document.querySelectorAll('.sidebar-nav a[data-page]').forEach(a => {
    a.onclick = e => {
      e.preventDefault();
      closeMobileDrawer();
      navigate(a.dataset.page);
    };
  });

  // Logout handler
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) logoutBtn.onclick = logout;

  // Drawer helpers
  const sidebarEl = document.getElementById('sidebarEl');
  const backdropEl = document.getElementById('sidebarBackdrop');

  function openMobileDrawer() {
    if (sidebarEl) sidebarEl.classList.add('mobile-drawer-open');
    if (backdropEl) backdropEl.classList.add('active');
    setTimeout(() => {
      if (typeof initDrawerSearch === 'function') initDrawerSearch();
      const inp = document.getElementById('drawerSearchInput');
      if (inp) {
        inp.value = '';
        inp.dispatchEvent(new Event('input'));
        inp.focus();
      }
    }, 100);
  }

  function closeMobileDrawer() {
    if (sidebarEl) sidebarEl.classList.remove('mobile-drawer-open');
    if (backdropEl) backdropEl.classList.remove('active');
  }

  const hamburgerBtn = document.getElementById('hamburgerBtn');
  if (hamburgerBtn) hamburgerBtn.onclick = openMobileDrawer;

  const sidebarCloseBtn = document.getElementById('sidebarCloseBtn');
  if (sidebarCloseBtn) sidebarCloseBtn.onclick = closeMobileDrawer;

  if (backdropEl) backdropEl.onclick = closeMobileDrawer;

  // Bottom Nav handlers (mobile)
  const botNavFull = document.getElementById('pwa-bottom-nav');
  if (botNavFull) {
    botNavFull.classList.remove('auth-nav-hidden');
    botNavFull.style.removeProperty('display');
    botNavFull.style.removeProperty('visibility');
    botNavFull.style.removeProperty('pointer-events');

    if (SESSION.role === 'caretaker') {
      botNavFull.innerHTML = `
        <button type="button" class="pwa-nav-item active" data-page="calendar" onclick="navigate('calendar')">
          <span class="pwa-nav-icon"><i class="ti ti-calendar"></i></span>
          <span class="pwa-nav-label">Calendar</span>
        </button>
        <button type="button" class="pwa-nav-item" onclick="window.notifications && window.notifications.openPanel()">
          <span class="pwa-nav-icon"><i class="ti ti-bell"></i></span>
          <span class="pwa-nav-label">Alerts</span>
          <span class="notif-bell-badge" style="display:none;position:absolute;top:4px;right:18px;"></span>
        </button>
        <button type="button" class="pwa-nav-item" data-page="menu" onclick="navigate('menu')">
          <span class="pwa-nav-icon"><i class="ti ti-menu-2"></i></span>
          <span class="pwa-nav-label">Menu</span>
        </button>
      `;
    } else {
      const fourthTab = isPureOwner
        ? `<button type="button" class="pwa-nav-item" data-page="analytics" onclick="navigate('analytics')"><span class="pwa-nav-icon"><i class="ti ti-chart-bar"></i></span><span class="pwa-nav-label">Finances</span></button>`
        : ((isBookingStaff || isViewer || isCheckinMgr || isCheckin)
            ? `<button type="button" class="pwa-nav-item" data-page="calendar" onclick="navigate('calendar')"><span class="pwa-nav-icon"><i class="ti ti-calendar"></i></span><span class="pwa-nav-label">Calendar</span></button>`
            : `<button type="button" class="pwa-nav-item" data-page="expenses" onclick="navigate('expenses')"><span class="pwa-nav-icon"><i class="ti ti-receipt-2"></i></span><span class="pwa-nav-label">Expenses</span></button>`);
      botNavFull.innerHTML = `
        <button type="button" class="pwa-nav-item" data-page="dashboard" onclick="navigate('dashboard')">
          <span class="pwa-nav-icon"><i class="ti ti-layout-dashboard"></i></span>
          <span class="pwa-nav-label">Today</span>
        </button>
        <button type="button" class="pwa-nav-item" data-page="bookings" onclick="navigate('bookings')">
          <span class="pwa-nav-icon"><i class="ti ti-calendar-check"></i></span>
          <span class="pwa-nav-label">Bookings</span>
          <span id="pwa-approvals-badge" style="display:none;" class="pwa-nav-badge">0</span>
        </button>
        <button type="button" class="pwa-nav-item" data-page="rooms" onclick="navigate('rooms')">
          <span class="pwa-nav-icon"><i class="ti ti-building-estate"></i></span>
          <span class="pwa-nav-label">Properties</span>
        </button>
        ${fourthTab}
        <button type="button" class="pwa-nav-item" data-page="menu" onclick="navigate('menu')">
          <span class="pwa-nav-icon"><i class="ti ti-menu-2"></i></span>
          <span class="pwa-nav-label">Menu</span>
        </button>
      `;
    }
  }
  document.querySelectorAll('.bottom-nav a[data-page]').forEach(a => {
    a.onclick = e => {
      e.preventDefault();
      closeMobileDrawer();
      navigate(a.dataset.page);
    };
  });

  const moreBtn = document.getElementById('bottomNavMore');
  if (moreBtn) {
    moreBtn.onclick = e => {
      e.preventDefault();
      if (sidebarEl && sidebarEl.classList.contains('mobile-drawer-open')) {
        closeMobileDrawer();
      } else {
        openMobileDrawer();
      }
    };
  }

  // Populate & sync Topbar Property Switcher
  if (typeof window.loadGlobalRoomsCache === 'function') {
    window.loadGlobalRoomsCache();
  }

  // ═══════════════════════════════════════════════════════════
  // 📞 ULTRA-ROBUST PHONE NORMALIZATION & LOOKUP ENGINE
  // ═══════════════════════════════════════════════════════════
  // 📱 INTERNATIONAL & INDIAN PHONE NORMALIZATION + COUNTRY CODE
  // Defaults to India (+91) for 10-digit numbers; preserves +1, +44, +971, etc.
  // ═══════════════════════════════════════════════════════════
  window.COUNTRY_CODE_OPTIONS = [
    { code: '91',  label: '🇮🇳 +91',  country: 'India (+91)' },
    { code: '1',   label: '🇺🇸 +1',   country: 'USA / Canada (+1)' },
    { code: '44',  label: '🇬🇧 +44',  country: 'UK (+44)' },
    { code: '971', label: '🇦🇪 +971', country: 'UAE (+971)' },
    { code: '65',  label: '🇸🇬 +65',  country: 'Singapore (+65)' },
    { code: '61',  label: '🇦🇺 +61',  country: 'Australia (+61)' },
    { code: '49',  label: '🇩🇪 +49',  country: 'Germany (+49)' },
    { code: '33',  label: '🇫🇷 +33',  country: 'France (+33)' },
    { code: '966', label: '🇸🇦 +966', country: 'Saudi Arabia (+966)' },
    { code: '974', label: '🇶🇦 +974', country: 'Qatar (+974)' },
    { code: '977', label: '🇳🇵 +977', country: 'Nepal (+977)' },
    { code: '880', label: '🇧🇩 +880', country: 'Bangladesh (+880)' },
    { code: '94',  label: '🇱🇰 +94',  country: 'Sri Lanka (+94)' },
    { code: '60',  label: '🇲🇾 +60',  country: 'Malaysia (+60)' },
    { code: '66',  label: '🇹🇭 +66',  country: 'Thailand (+66)' },
    { code: '81',  label: '🇯🇵 +81',  country: 'Japan (+81)' },
    { code: '31',  label: '🇳🇱 +31',  country: 'Netherlands (+31)' },
    { code: '39',  label: '🇮🇹 +39',  country: 'Italy (+39)' },
    { code: '34',  label: '🇪🇸 +34',  country: 'Spain (+34)' },
    { code: '41',  label: '🇨🇭 +41',  country: 'Switzerland (+41)' }
  ];

  const _KNOWN_CC_SORTED = window.COUNTRY_CODE_OPTIONS
    .map(o => o.code)
    .sort((a, b) => b.length - a.length);

  window.splitPhoneCountryAndLocal = function(raw, defaultCC = '91') {
    const defCC = String(defaultCC || '91').replace(/\D/g, '') || '91';
    if (!raw) return { countryCode: defCC, local: '', hasExplicitCC: false };
    const str = String(raw).trim();
    if (!str || /x/i.test(str)) {
      return { countryCode: defCC, local: '', hasExplicitCC: false };
    }
    const hadPlus = str.startsWith('+');
    let digits = str.replace(/\D/g, '');
    let had00 = false;
    if (!hadPlus && str.startsWith('00') && digits.length > 10) {
      digits = digits.slice(2);
      had00 = true;
    }

    if (!hadPlus && !had00) {
      // Indian local trunk 0 + 10 digits (e.g. 09876543210)
      if (digits.length === 11 && digits.startsWith('0')) {
        return { countryCode: defCC, local: digits.slice(1), hasExplicitCC: false };
      }
      if (digits.length <= 10) {
        return { countryCode: defCC, local: digits, hasExplicitCC: false };
      }
    }

    // Explicit + or >10 digits: match longest known country code first
    for (const cc of _KNOWN_CC_SORTED) {
      if (digits.startsWith(cc) && digits.length > cc.length) {
        const rest = digits.slice(cc.length);
        // For India 91, local is normally 10 digits (or partial while typing)
        if (cc === '91' && digits.length >= 12 && rest.length >= 10) {
          return { countryCode: '91', local: rest.replace(/^0+/, '') || rest, hasExplicitCC: true };
        }
        // For +1 US/CA (11 digits total) or other international codes
        if (cc !== '91' && rest.length >= 6 && (hadPlus || had00 || digits.length >= 11)) {
          return { countryCode: cc, local: rest, hasExplicitCC: true };
        }
        if (cc === '91' && hadPlus) {
          return { countryCode: '91', local: rest.replace(/^0+/, '') || rest, hasExplicitCC: true };
        }
      }
    }

    if ((hadPlus || had00) && digits.length >= 9) {
      // Fallback unknown 1-3 digit CC when user explicitly typed +
      const guessedLen = digits.length >= 13 ? 3 : (digits.length >= 12 ? 2 : 1);
      return {
        countryCode: digits.slice(0, guessedLen),
        local: digits.slice(guessedLen),
        hasExplicitCC: true
      };
    }

    if (digits.length >= 12 && digits.startsWith('91')) {
      return { countryCode: '91', local: digits.slice(2), hasExplicitCC: true };
    }
    return { countryCode: defCC, local: digits.length > 10 ? digits.slice(-10) : digits, hasExplicitCC: false };
  };

  window.normalizePhone = function(raw, defaultCC = '91') {
    if (!raw) return { raw: '', digits: '', core10: '', formatted: '', countryCode: '91', local: '', e164: '', waDigits: '', isInternational: false };
    const str = String(raw).trim();
    const digits = str.replace(/\D/g, '');
    const { countryCode, local } = window.splitPhoneCountryAndLocal(str, defaultCC);
    const waDigits = local.length >= 7 ? `${countryCode}${local}` : '';
    const e164 = waDigits ? `+${waDigits}` : '';
    const core10 = local.length >= 10 ? local.slice(-10) : local;
    const isInternational = Boolean(waDigits && countryCode !== '91');

    let formatted = str;
    if (countryCode === '91' && local.length === 10) {
      formatted = `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
    } else if (countryCode === '1' && local.length === 10) {
      formatted = `+1 ${local.slice(0, 3)}-${local.slice(3, 6)}-${local.slice(6)}`;
    } else if (waDigits) {
      formatted = `+${countryCode} ${local}`;
    }

    return {
      raw: str,
      digits,
      core10,
      local,
      countryCode,
      waDigits,
      e164,
      formatted,
      isInternational
    };
  };

  window.toWhatsAppPhone = function(raw, defaultCC = '91') {
    const str = String(raw || '').trim();
    if (!str || /x/i.test(str)) return '';
    const p = window.normalizePhone(str, defaultCC);
    return p.waDigits || (p.digits.length === 10 ? `${String(defaultCC || '91')}${p.digits}` : p.digits);
  };

  window.buildCountryCodeSelectHtml = function(selectId, selectedCC = '91', onChangeAttr = '') {
    const sel = String(selectedCC || '91').replace(/\D/g, '') || '91';
    const hasKnown = window.COUNTRY_CODE_OPTIONS.some(o => o.code === sel);
    const opts = hasKnown
      ? window.COUNTRY_CODE_OPTIONS
      : [{ code: sel, label: `🌐 +${sel}`, country: `Code +${sel}` }, ...window.COUNTRY_CODE_OPTIONS];
    const chg = onChangeAttr ? ` onchange="${onChangeAttr}"` : '';
    return `<select id="${selectId}" title="Country Code (Default +91 India)"${chg} style="width:106px;flex:0 0 106px;padding:8px 6px;font-weight:700;font-size:13px;background:#F8FAFC;border:1px solid var(--border);border-radius:8px;cursor:pointer;">${
      opts.map(o => `<option value="${o.code}" ${o.code === sel ? 'selected' : ''}>${o.label}</option>`).join('')
    }</select>`;
  };

  window.ensureCountryCodeOption = function(selectEl, cc) {
    if (!selectEl || !cc) return;
    const cleanCC = String(cc).replace(/\D/g, '');
    if (!cleanCC) return;
    if (!Array.from(selectEl.options).some(o => o.value === cleanCC)) {
      const opt = document.createElement('option');
      opt.value = cleanCC;
      opt.textContent = `🌐 +${cleanCC}`;
      selectEl.appendChild(opt);
    }
    selectEl.value = cleanCC;
  };

  window.syncPhoneCountryFromRaw = function(rawVal, selectId, inputEl) {
    const selEl = selectId ? document.getElementById(selectId) : null;
    const curCC = (selEl && selEl.value) ? selEl.value : '91';
    const parsed = window.splitPhoneCountryAndLocal(rawVal, curCC);
    if (parsed.hasExplicitCC && parsed.countryCode) {
      if (selEl) window.ensureCountryCodeOption(selEl, parsed.countryCode);
      if (inputEl && parsed.local) {
        inputEl.value = parsed.local;
      }
      return parsed;
    }
    return parsed;
  };

  window.getCombinedPhoneValue = function(selectId, inputId) {
    const raw = (document.getElementById(inputId)?.value || '').trim();
    if (!raw) return '';
    if (/x/i.test(raw)) return raw;
    const selCC = (document.getElementById(selectId)?.value || '91').replace(/\D/g, '') || '91';
    const parsed = window.normalizePhone(raw, selCC);
    if (!parsed.local) return raw;
    // Keep Indian numbers compatible (10 digits), and always store +CC prefix for international numbers
    if (parsed.countryCode === '91' && parsed.local.length === 10) {
      return parsed.local;
    }
    return `+${parsed.countryCode}${parsed.local}`;
  };

  window.matchPhoneSearch = function(query, targetPhone, altPhone) {
    if (!query) return false;
    if (typeof targetPhone === 'string' && (targetPhone.includes(',') || targetPhone.includes('/') || targetPhone.includes('[ALT_PHONE:'))) {
      const parts = targetPhone.replace(/\[ALT_PHONE:\s*([^\]]+)\]/gi, ',,').split(/[,/\s;]+/);
      for (const p of parts) {
        if (p && window.matchPhoneSearch(query, p)) return true;
      }
    }
    if (altPhone) {
      if (typeof altPhone === 'string' && (altPhone.includes(',') || altPhone.includes('/') || altPhone.includes('[ALT_PHONE:'))) {
        const parts = altPhone.replace(/\[ALT_PHONE:\s*([^\]]+)\]/gi, ',,').split(/[,/\s;]+/);
        for (const p of parts) {
          if (p && window.matchPhoneSearch(query, p)) return true;
        }
      } else if (window.matchPhoneSearch(query, altPhone)) {
        return true;
      }
    }
    if (!targetPhone) return false;
    const qStr = String(query).trim().toLowerCase();
    const tStr = String(targetPhone).trim().toLowerCase();
    if (tStr.includes(qStr)) return true;

    const qNorm = window.normalizePhone(query);
    const tNorm = window.normalizePhone(targetPhone);

    // Exact 10-digit match (with or without +91 / 91 / 0 prefix)
    if (qNorm.core10 && tNorm.core10 && qNorm.core10.length === 10 && tNorm.core10.length === 10) {
      if (qNorm.core10 === tNorm.core10) return true;
    }

    // Substring match on normalized 10 digits or cleaned digits
    if (qNorm.core10 && qNorm.core10.length >= 3) {
      if (tNorm.core10 && tNorm.core10.includes(qNorm.core10)) return true;
      if (tNorm.digits && tNorm.digits.includes(qNorm.core10)) return true;
    }
    if (qNorm.digits && qNorm.digits.length >= 3) {
      if (tNorm.digits && tNorm.digits.includes(qNorm.digits)) return true;
      if (tNorm.core10 && tNorm.core10.includes(qNorm.digits)) return true;
    }
    if (tNorm.core10 && tNorm.core10.length >= 4 && qNorm.digits && qNorm.digits.includes(tNorm.core10)) {
      return true;
    }

    return false;
  };

  // ═══════════════════════════════════════════════════════════
  // 🕒 USER AUDIT & TIMESTAMP FORMATTING ENGINE
  // Accurately logs & formats booking/payment creators & exact times
  // ═══════════════════════════════════════════════════════════
  window._userNameCache = window._userNameCache || {};

  window.getCurrentUserAuditName = function() {
    const s = window.SESSION || {};
    const dName = (s.displayName || '').trim();
    const email = (s.email || '').trim();
    const emailHandle = email ? email.split('@')[0] : '';
    const role = (s.role || '').trim();

    // If user has a valid display name
    if (dName && dName !== 'User' && dName !== 'Staff') {
      return dName;
    }
    // If user has email username (e.g. praveensinghaws)
    if (emailHandle) {
      return emailHandle;
    }
    // Fallback to role
    if (role) {
      return role.charAt(0).toUpperCase() + role.slice(1);
    }
    return 'Admin';
  };

  window.getBookingTimestamp = function(b) {
    if (!b) return '';
    if (typeof b === 'string') return b;
    if (b.created_at) return b.created_at;
    const bId = b.booking_id || b.id || '';
    const match = String(bId).match(/^B(\d{10,14})/);
    if (match) {
      const epoch = parseInt(match[1], 10);
      if (!isNaN(epoch) && epoch > 1500000000000 && epoch < 2500000000000) {
        return new Date(epoch).toISOString();
      }
    }
    return b.paid_at || b.payment_date || b.check_in || '';
  };

  window.formatDateTimeStamp = function(isoOrDate, opts = {}) {
    if (!isoOrDate) return '';
    try {
      const raw = (typeof isoOrDate === 'object' && isoOrDate !== null && !(isoOrDate instanceof Date))
        ? window.getBookingTimestamp(isoOrDate)
        : isoOrDate;
      if (!raw) return '';
      const d = new Date(raw);
      if (isNaN(d.getTime())) return String(isoOrDate);

      // Check if it's purely a date string without time component (e.g. '2026-10-16')
      const isDateOnly = (typeof isoOrDate === 'string' && isoOrDate.length === 10 && !isoOrDate.includes('T') && !isoOrDate.includes(' '));
      if (isDateOnly) {
        return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      }

      // Format date
      const datePart = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      // Format 12-hour time with AM/PM (e.g., 09:15 AM or 09:15:30 AM)
      const timePart = d.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: opts.withSeconds ? '2-digit' : undefined,
        hour12: true
      });

      if (opts.timeOnly) return timePart;
      if (opts.dateOnly) return datePart;
      return `${datePart}, ${timePart}`;
    } catch (e) {
      return String(isoOrDate);
    }
  };

  window.preloadUserNames = async function() {
    try {
      if (!window.sb) return;
      const { data } = await window.sb.from('profiles').select('user_id, display_name, role');
      if (data && data.length) {
        data.forEach(p => {
          if (p.user_id) {
            window._userNameCache[p.user_id] = p.display_name || (p.role ? p.role.charAt(0).toUpperCase() + p.role.slice(1) : 'User');
          }
        });
      }
    } catch (e) {
      console.warn('Preload user names warn:', e);
    }
  };

  // Global search input handling — manual trigger on Enter or 🔍 click
  window.triggerGlobalSearch = function(customQuery) {
    const q = (customQuery !== undefined) 
      ? customQuery 
      : (document.getElementById('topbarGlobalSearch')?.value || document.getElementById('mobileSearchInput')?.value || '');
    const query = (q || '').trim();
    SESSION.bookingSearch = query;
    if (window._sbkState) {
      window._sbkState.searchQuery = query;
    }
    const liveInput = document.getElementById('sbkLiveSearch');
    if (liveInput) liveInput.value = query;

    if (SESSION.currentPage !== 'bookings') {
      navigate('bookings');
    } else {
      if (typeof window.renderSmartBookingsResultsOnly === 'function' && document.getElementById('sbkReservationsContainer')) {
        window.renderSmartBookingsResultsOnly();
      } else if (typeof window.renderSmartManageBookings === 'function') {
        window.renderSmartManageBookings(false);
      } else if (typeof renderManageBookings === 'function') {
        renderManageBookings();
      }
    }
  };

  const globalSearch = document.getElementById('topbarGlobalSearch');
  if (globalSearch) {
    globalSearch.onkeydown = e => {
      if (e.key === 'Enter') {
        window.triggerGlobalSearch();
      }
    };
  }

  // 📱 Mobile Spotlight Search Overlay & Real-Time Lookup
  window.openMobileSearch = function() {
    let overlay = document.getElementById('mobileSearchOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'mobileSearchOverlay';
      overlay.className = 'mobile-search-overlay';
      overlay.innerHTML = `
        <div class="mobile-search-card">
          <div class="mobile-search-top">
            <span class="mobile-search-icon">🔍</span>
            <input type="text" id="mobileSearchInput" class="mobile-search-input" placeholder="Search guests, phone (+91/0), ID, room..." autocomplete="off" />
            <button type="button" class="mobile-search-close" onclick="window.closeMobileSearch()" title="Close (ESC)">✕</button>
          </div>
          <div id="mobileSearchResults" class="mobile-search-results">
            <div class="mobile-search-placeholder">Type guest name, phone number (+91/0), flat, or ID...</div>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      overlay.onclick = e => { if (e.target === overlay) window.closeMobileSearch(); };
    }
    overlay.classList.add('show');
    const inp = document.getElementById('mobileSearchInput');
    if (inp) {
      inp.value = SESSION.bookingSearch || '';
      setTimeout(() => { inp.focus(); inp.select(); }, 120);
      inp.oninput = () => window.handleMobileSearchQuery(inp.value);
      inp.onkeydown = e => {
        if (e.key === 'Enter') {
          window.triggerGlobalSearch(inp.value);
          window.closeMobileSearch();
        } else if (e.key === 'Escape') {
          window.closeMobileSearch();
        }
      };
    }
    window.handleMobileSearchQuery(inp ? inp.value : '');
  };

  window.closeMobileSearch = function() {
    const overlay = document.getElementById('mobileSearchOverlay');
    if (overlay) overlay.classList.remove('show');
  };

  let _mobileSearchDebounce = null;
  window.handleMobileSearchQuery = async function(query) {
    const q = (query || '').toLowerCase().trim();
    const resBox = document.getElementById('mobileSearchResults');
    if (!resBox) return;

    if (!q) {
      resBox.innerHTML = '<div class="mobile-search-placeholder">Type guest name, phone (+91/0), flat, or ID...</div>';
      return;
    }

    clearTimeout(_mobileSearchDebounce);
    _mobileSearchDebounce = setTimeout(async () => {
      let matches = [];
      const qNorm = window.normalizePhone(q);
      const cached = window._sbkState?.cachedBookings || [];
      if (cached.length) {
        matches = cached.filter(b => 
          (b.guest_name && b.guest_name.toLowerCase().includes(q)) ||
          window.matchPhoneSearch(q, b.phone) ||
          (b.booking_id && String(b.booking_id).toLowerCase().includes(q)) ||
          (b.rooms?.nickname && b.rooms.nickname.toLowerCase().includes(q)) ||
          (b.room_id && b.room_id.toLowerCase().includes(q))
        ).slice(0, 8);
      }

      // If no cached matches or not loaded yet, query Supabase directly
      if (!matches.length && window.sb) {
        try {
          const phoneSearchTerm = qNorm.core10 && qNorm.core10.length >= 3 ? qNorm.core10 : q;
          const { data } = await sb.from('guest_register')
            .select('booking_id, guest_name, phone, room_id, check_in, check_out, total_amount')
            .or(`guest_name.ilike.%${q}%,phone.ilike.%${phoneSearchTerm}%,booking_id.ilike.%${q}%`)
            .limit(8);
          if (data) matches = data;
        } catch(e) {}
      }

      if (!matches.length) {
        resBox.innerHTML = `
          <div class="mobile-search-empty">
            No matches found for "<strong>${escapeHtml(q)}</strong>"
            <div style="margin-top:10px;">
              <button type="button" class="btn-sm" onclick="window.triggerGlobalSearch('${escapeHtml(q)}');window.closeMobileSearch();" style="padding:6px 12px;background:#0F172A;color:#fff;border-radius:8px;font-size:12px;font-weight:700;border:none;cursor:pointer;">
                Search all Bookings Register ➔
              </button>
            </div>
          </div>`;
        return;
      }

      resBox.innerHTML = `
        <div style="padding:8px 12px;font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;letter-spacing:0.5px;display:flex;justify-content:space-between;align-items:center;">
          <span>Found ${matches.length} matching stays</span>
          <a href="#" onclick="event.preventDefault();window.triggerGlobalSearch('${escapeHtml(q)}');window.closeMobileSearch();" style="color:#4F46E5;font-weight:700;text-decoration:none;">View all ➔</a>
        </div>
        ${matches.map(b => `
          <div class="mobile-search-item" onclick="if(window.openBookingDrawer){window.openBookingDrawer('${b.booking_id}');window.closeMobileSearch();}else{window.triggerGlobalSearch('${b.booking_id}');window.closeMobileSearch();}">
            <div class="ms-avatar">${(b.guest_name || 'G').charAt(0).toUpperCase()}</div>
            <div class="ms-info">
              <div class="ms-name">${escapeHtml(b.guest_name || 'Guest')} <span class="ms-id">(${escapeHtml(b.booking_id)})</span></div>
              <div class="ms-sub">🛏️ ${escapeHtml(b.rooms?.nickname || b.room_id || 'Unit')} · 📅 ${escapeHtml(b.check_in || '-')} to ${escapeHtml(b.check_out || '-')}</div>
              ${b.phone ? `<div class="ms-phone">📞 ${escapeHtml(b.phone)}</div>` : ''}
            </div>
            <div class="ms-arrow">➔</div>
          </div>
        `).join('')}
      `;
    }, 200);
  };

  // Init drawer search if drawer input present
  if (typeof initDrawerSearch === 'function') {
    initDrawerSearch();
  }
}

function navigate(page) {
  // 🔒 STRICT SECURITY AUTH GUARD: Block unauthenticated users from accessing any internal page
  if (!window.SESSION || !window.SESSION.userId || !window.SESSION.role) {
    console.warn('[Security Guard] Blocked unauthenticated attempt to navigate to:', page);
    if (typeof renderLogin === 'function') renderLogin();
    return;
  }

  // 🔒 WHATSAPP AUTOMATION GUARD — Strictly Praveen / Admin role ONLY
  if (['whatsapp-hub', 'whatsapp', 'reviews-followup'].includes(page)) {
    const waAllowed = typeof window.canAccessWhatsAppAutomation === 'function' && window.canAccessWhatsAppAutomation();
    if (!waAllowed) {
      if (window.fsn) fsn.error('Access Restricted', 'WhatsApp Automation sirf Praveen / Admin ID ke liye hai.');
      else alert('🔒 Access Restricted: WhatsApp Automation sirf Praveen / Admin ID ke liye hai.');
      return;
    }
  }

  // 🔒 LAUNDRY PRIVACY — sirf Owner/Admin/Developer, staff ko laundry page hi nahi dikhega
  if (page === 'laundry' && !['owner','admin','developer'].includes(SESSION.role)) {
    if (window.fsn) fsn.error('Access Restricted', 'Laundry sirf Owner/Admin ke liye hai.');
    else alert('Access Restricted: Laundry sirf Owner/Admin ke liye hai.');
    return;
  }

  // 🔒 OWNER ROLE PAGE GUARD — block restricted pages for 'owner' role
  if (SESSION.role === 'owner') {
    const OWNER_BLOCKED = ['user-mgmt', 'employees', 'attendance', 'att-summary', 'tasks', 'employee-ledger', 'advance', 'sop', 'whatsapp-hub', 'whatsapp', 'help', 'laundry'];
    if (OWNER_BLOCKED.includes(page)) {
      if (window.fsn) fsn.error('Access Restricted', 'This page is not available for your role.');
      else alert('Access Restricted: This page is not available for your role.');
      return;
    }
  }

  // 🔒 CARETAKER ROLE PAGE GUARD — Caretakers can access Calendar & Menu (including Notification Settings)
  if (SESSION.role === 'caretaker') {
    const CARETAKER_ALLOWED = ['calendar', 'menu'];
    if (!CARETAKER_ALLOWED.includes(page)) {
      console.warn('[Caretaker Guard] Restricting caretaker strictly to calendar/menu view:', page);
      try { history.replaceState({ page: 'calendar' }, '', '#calendar'); } catch(e) {}
      if (SESSION.currentPage !== 'calendar') {
        navigate('calendar');
      }
      return;
    }
  }
  SESSION.currentPage = page;
  const botNavNav = document.getElementById('pwa-bottom-nav');
  if (botNavNav) {
    botNavNav.classList.remove('auth-nav-hidden');
    botNavNav.style.removeProperty('display');
    botNavNav.style.removeProperty('visibility');
    botNavNav.style.removeProperty('pointer-events');
  }
  try { localStorage.setItem('uh_last_page', page); } catch(e) {}
  if (window.trackPageVisit) window.trackPageVisit(page);
  // 🧭 USER AUDIT PAGE TRACKER — Instant per-user page visit recording
  try {
    if (window.SESSION?.userId) {
      if (window.UserPageAudit && typeof window.UserPageAudit.trackVisit === 'function') {
        window.UserPageAudit.trackVisit(window.SESSION.userId, window.SESSION.displayName, window.SESSION.rawRole || window.SESSION.role, page);
      }
      if (window.UserActivityTracker && typeof window.UserActivityTracker.pulseActivity === 'function') {
        window.UserActivityTracker.pulseActivity(window.SESSION.userId, window.SESSION.displayName, window.SESSION.rawRole || window.SESSION.role);
      }
    }
  } catch(e) {}
  try {
    const curHashBase = (window.location.hash || '').split('?')[0];
    if (curHashBase !== '#' + page) {
      window.location.hash = '#' + page;
    }
  } catch(e) {}

  // Auto-close mobile drawer, backdrop & any open modal overlays on navigation
  const sidebarEl = document.getElementById('sidebarEl');
  const backdropEl = document.getElementById('sidebarBackdrop');
  if (sidebarEl) sidebarEl.classList.remove('mobile-drawer-open');
  if (backdropEl) backdropEl.classList.remove('active');
  window._rateAuditReturnContext = null;
  document.getElementById('guest360ModalOverlay')?.remove();
  if (typeof window.closeBookingDrawer === 'function') window.closeBookingDrawer();
  document.querySelectorAll('.modal-overlay').forEach(m => {
    if (m.id !== 'authOverlay' && m.id !== 'lockModal') m.remove();
  });

  // Update active state on bottom navigation
  const targetBottomKey = (typeof PAGE_TO_SIDEBAR_MAP !== 'undefined' && PAGE_TO_SIDEBAR_MAP[page]) ? PAGE_TO_SIDEBAR_MAP[page] : page;
  document.querySelectorAll('.bottom-nav a[data-page], .pwa-bottom-nav .pwa-nav-item[data-page]').forEach(a => {
    const isAct = (a.dataset.page === targetBottomKey) ||
      (a.dataset.page === 'calendar' && targetBottomKey === 'bookings') ||
      (a.dataset.page === 'flats' && targetBottomKey === 'rooms');
    if (isAct) a.classList.add('active');
    else a.classList.remove('active');
  });

  // Scroll page to top
  try { window.scrollTo({ top: 0, behavior: 'instant' }); } catch(e) {}

  // ─── Force Global Property Filter onto target tab state ───
  let globalProp = (typeof window.getGlobalSelectedProperty === 'function') ? window.getGlobalSelectedProperty() : '';
  if (window.SESSION?.role === 'caretaker' && globalProp && typeof window.isRoomAssignedToCaretaker === 'function' && !window.isRoomAssignedToCaretaker(globalProp)) {
    try { localStorage.removeItem('uhhs_global_prop_filter'); } catch(e) {}
    globalProp = '';
  }
  if (window.SESSION) {
    window.SESSION.bookingPropFilter = globalProp || '';
  }
  if (window._sbkState) {
    window._sbkState.propertyFilter = globalProp || '';
  }
  if (window._guestCRMState) {
    window._guestCRMState.propertyFilter = globalProp || '';
  }
  window._calRoom = globalProp ? globalProp : 'all';
  window._taskPropFilter = globalProp ? globalProp : 'All';
  window._maintProp = globalProp ? globalProp : 'All';
  window._laundryProp = globalProp ? globalProp : 'All';

  const map = {
    menu: () => __runPage('renderAppMenu', 'menu'),
    investors: () => __runPage('renderManageInvestors', 'investors'),
    dashboard: () => __runPage('renderDashboard', 'dashboard'),
    reports: () => (window.renderReports || window.renderCalendar || (() => {}))(),
    calendar: () => (window.renderCalendar || window.renderReports || (() => {}))(),
    rooms: () => {
      const fn = window.renderManageRooms || (typeof renderManageRooms === 'function' ? renderManageRooms : null);
      if (typeof fn === 'function') return fn();
      renderShell(`<div class="loading">Loading Properties Module...</div>`, 'rooms');
      const s = document.createElement('script');
      s.src = 'js/properties.js?v=636';
      s.onload = () => {
        if (typeof window.renderManageRooms === 'function') window.renderManageRooms();
        else if (window.fsn) fsn.error('Page Error', 'Properties module failed to initialize. Please hard refresh.');
      };
      s.onerror = () => {
        if (window.fsn) fsn.error('Network Error', 'Could not load Properties module. Check internet and refresh.');
      };
      document.head.appendChild(s);
    },
    flats: () => __runPage('renderFlatsStatus', 'flats'),
    properties: () => __runPage('renderFlatsStatus', 'properties'),
    'task-and-housekeeping': () => __runPage('renderEmployeeTasks', 'task-and-housekeeping'),
    'tasks-and-housekeeping': () => __runPage('renderEmployeeTasks', 'tasks-and-housekeeping'),
    housekeeping: () => __runPage('renderEmployeeTasks', 'housekeeping'),
    'daily-report': () => __runPage('renderDailyReport', 'daily-report'),
    'desk-sheet': () => typeof window.openCaretakerDeskSheetModal === 'function' ? window.openCaretakerDeskSheetModal() : (window.navigate('daily-report'), setTimeout(() => window.openCaretakerDeskSheetModal?.(), 500)),
    'caretaker-sheet': () => typeof window.openCaretakerDeskSheetModal === 'function' ? window.openCaretakerDeskSheetModal() : (window.navigate('daily-report'), setTimeout(() => window.openCaretakerDeskSheetModal?.(), 500)),
    reminders: () => __runPage('renderReminders', 'reminders'),
    bookings: () => __runPage(window.renderSmartManageBookings ? 'renderSmartManageBookings' : 'renderManageBookings', 'bookings'),
    'missing-data': () => __runPage('renderMissingDataBookings', 'missing-data'),
    'guest-crm': () => navigate('bookings'),
    employees: () => __runPage('renderManageEmployees', 'employees'),
    'directory-manager': () => (window.renderDirectoryManager || (() => {}))(),
    'staff-directory': () => (window.renderDirectoryManager || (() => {}))('staff'),
    'vendor-directory': () => (window.renderDirectoryManager || (() => {}))('vendors'),
    tasks: () => {
      window._taskStatusFilter = 'ALL';
      window._taskStaffFilter = 'ALL';
      window._taskPropFilter = 'ALL';
      window._taskViewMode = 'list';
      return __runPage('renderEmployeeTasks', 'tasks', 'list');
    },
    attendance: () => __runPage('renderAttendance', 'attendance'),
    'att-summary': () => __runPage('renderAttendanceSummary', 'att-summary'),
    salary: () => __runPage('renderSalaryTracker', 'salary'),
    advance: () => __runPage('renderAdvanceTracker', 'advance'),
    'emp-expenses': () => __runPage('renderEmpExpenses', 'emp-expenses'),
    'monthly-expenses': () => __runPage('renderMonthlyExpenses', 'monthly-expenses'),
    store: () => __runPage('renderStore', 'store'),
    expenses: () => __runPage('renderExpenses', 'expenses'),
    'ca-audit': () => __runPage('renderCAAuditPack', 'ca-audit'),
    'property-report': () => __runPage('renderPropertyReport', 'property-report'),
    shifts: () => __runPage('renderPropertyShifts', 'shifts'),
    pendingApprovals: () => (window.renderPendingApprovals || window.renderApprovals || (() => {}))(),
    financial: () => (window.renderFYSummary ? window.renderFYSummary('Month') : (window.renderExpenses && window.renderExpenses())),
    'financial-sheet': () => __runPage('renderFinancialSheet', 'financial-sheet'),
    'airbnb-sync': () => __runPage('renderAirbnbSync', 'airbnb-sync'),
    'ical-sync': () => __runPage('renderIcalSync', 'ical-sync'),
    laundry: () => __runPage('renderLaundry', 'laundry'),
    dailyReport: () => __runPage('renderDailyReport', 'dailyReport'),
    finances: () => navigate('analytics'),
    claims: () => __runPage('renderClaims', 'claims'),
    reimbursements: () => __runPage('renderClaims', 'reimbursements'),
    'property-setup': () => __runPage('renderPropertySetup', 'property-setup'),
    'showcase-admin': () => __runPage('renderShowcaseAdmin', 'showcase-admin'),
    'company-advances': () => __runPage('renderCompanyAdvances', 'company-advances'),
    cashbook: () => navigate('claims'),
    'my-ledger': () => __runPage('renderMyLedger', 'my-ledger'),
    'employee-ledger': () => navigate('advance'),
    'employee-pay-report': () => __runPage('renderEmployeePayReport', 'employee-pay-report'),
    'cleaner-report': () => __runPage('renderEmployeePayReport', 'cleaner-report'),
    analytics: () => __runPage(window.renderExecutiveDashboard ? 'renderExecutiveDashboard' : 'renderAnalytics', 'analytics'),
    'whatsapp-hub': () => {
      if (typeof window.renderWhatsAppHub === 'function') return window.renderWhatsAppHub();
      const el = document.getElementById('page-content') || document.querySelector('main');
      if (el) el.innerHTML = '<div style="padding:24px;text-align:center">WhatsApp Hub load ho raha hai…</div>';
      const sc = document.createElement('script');
      sc.src = 'js/whatsapp-hub.js?v=709&retry=' + Date.now();
      sc.onload = () => { if (typeof window.renderWhatsAppHub === 'function') window.renderWhatsAppHub(); };
      sc.onerror = () => { if (el) el.innerHTML = '<div style="padding:24px;text-align:center">WhatsApp Hub load nahi hua. Page refresh karein.</div>'; };
      document.body.appendChild(sc);
    },
    'welcome-tv': () => __runPage('renderWelcomeTVManager', 'welcome-tv'),
    'tv-pair': () => __runPage('renderWelcomeTVManager', 'tv-pair'),
    settings: () => __runPage('renderSettings', 'settings'),
    maintenance: () => __runPage('renderMaintenanceLog', 'maintenance'),
    'user-mgmt': () => __runPage('renderUserManagement', 'user-mgmt'),
    'reviews-followup': () => __runPage('renderReviewFollowupHub', 'reviews-followup'),
    sop: () => __runPage('renderSOPPage', 'sop'),
    help: () => __runPage('renderHelpAndGuide', 'help'),
  };

  const runner = map[page] || map['bookings'] || map['dashboard'];
  try {
    runner();
  } catch (err) {
    console.error('Navigation error for page:', page, err);
    if (window.fsn) {
      fsn.error('Page Error', 'Error loading ' + page + ': ' + err.message);
    }
  }
}

// Single Page App Hash Router
window.addEventListener('hashchange', () => {
  const hashPage = (window.location.hash || '').split('?')[0].replace('#', '').trim();
  if (window.SESSION?.role === 'caretaker' && !['calendar', 'menu'].includes(hashPage)) {
    try { history.replaceState({ page: 'calendar' }, '', '#calendar'); } catch(e) {}
    if (SESSION.currentPage !== 'calendar') navigate('calendar');
    return;
  }
  if (hashPage && hashPage !== SESSION.currentPage) {
    navigate(hashPage);
  }
});

// 🔄 Manual Universal Refresh Function (Zero Browser Reload)
window.manualRefreshCurrentPage = function() {
  const btn = document.getElementById('globalRefreshBtn');
  if (btn) {
    btn.classList.add('spinning');
    btn.disabled = true;
  }
  const cur = SESSION.currentPage || 'dashboard';
  console.log('🔄 Manually refreshing page data:', cur);
  try {
    navigate(cur);
  } catch(e) {
    console.error('Manual refresh error:', e);
  }
  setTimeout(() => {
    if (btn) {
      btn.classList.remove('spinning');
      btn.disabled = false;
    }
    if (window.fsn) fsn.info('Refreshed', '✅ Current view data updated');
  }, 450);
};

// ============ BOOKING CHANNELS & COLOR CODING ============
window.getBookingSource = function(b) {
  if (!b) return {
    type: 'unknown',
    key: 'direct',
    label: 'Direct Booking',
    badge: '🏠 Direct',
    badgeClass: 'channel-direct',
    chipClass: 'direct',
    color: '#3A071E',
    bgColor: '#FFFBEB',
    borderColor: '#FDE68A',
    pillGradient: 'linear-gradient(145deg, #140B04 0%, #3A071E 100%)',
    isOnline: false
  };

  const mode = String(b.booking_mode || '').trim().toLowerCase();
  const code = String(b.airbnb_confirmation_code || '').trim();
  const name = String(b.guest_name || '').toLowerCase();
  const idStr = String(b.booking_id || '');


  if (idStr.startsWith('BLK_') || name.includes('blocked') || mode === 'offline-blocked') {
    return {
      type: 'blocked',
      key: 'blocked',
      label: 'Blocked Slot',
      badge: '🔒 Blocked',
      badgeClass: 'channel-blocked',
      chipClass: 'blocked',
      color: '#475569',
      bgColor: '#F1F5F9',
      borderColor: '#CBD5E1',
      pillGradient: 'linear-gradient(135deg, #475569 0%, #334155 100%)',
      isOnline: false
    };
  }

  // 2. Booking.com
  if (mode.includes('booking.com') || mode === 'online-booking.com' || (b.notes && String(b.notes).toLowerCase().includes('booking.com'))) {
    return {
      type: 'booking_com',
      key: 'booking_com',
      label: 'Booking.com',
      badge: '🏨 Booking.com',
      badgeClass: 'channel-bookingcom',
      chipClass: 'bookingcom',
      color: '#003580',
      bgColor: '#EFF6FF',
      borderColor: '#BFDBFE',
      pillGradient: 'linear-gradient(135deg, #003580 0%, #002244 100%)',
      isOnline: true
    };
  }

  // 2b. Agoda
  if (mode.includes('agoda') || (b.notes && String(b.notes).toLowerCase().includes('agoda'))) {
    return {
      type: 'agoda',
      key: 'agoda',
      label: 'Agoda',
      badge: '🟣 Agoda',
      badgeClass: 'channel-agoda',
      chipClass: 'agoda',
      color: '#7C3AED',
      bgColor: '#F5F3FF',
      borderColor: '#DDD6FE',
      pillGradient: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)',
      isOnline: true
    };
  }

  // 3. Airbnb (Online-Airbnb or has Airbnb confirmation code or mentions airbnb)
  if (mode.includes('airbnb') || mode === 'online-airbnb' || code.length > 0) {
    return {
      type: 'airbnb',
      key: 'airbnb',
      label: 'Airbnb',
      badge: code ? `🌐 Airbnb · ${code}` : '🌐 Airbnb',
      badgeClass: 'channel-airbnb',
      chipClass: 'airbnb',
      color: '#FF385C',
      bgColor: '#FFF1F2',
      borderColor: '#FECDD3',
      pillGradient: 'linear-gradient(135deg, #FF385C 0%, #E00B41 100%)',
      isOnline: true
    };
  }

  // 4. Other Online OTA
  if (mode.startsWith('online')) {
    return {
      type: 'online_other',
      key: 'online_other',
      label: 'Online OTA',
      badge: '🌐 Online',
      badgeClass: 'channel-airbnb',
      chipClass: 'airbnb',
      color: '#3A071E',
      bgColor: '#FFFBEB',
      borderColor: '#FDE68A',
      pillGradient: 'linear-gradient(135deg, #3A071E 0%, #3A071E 100%)',
      isOnline: true
    };
  }

  // 5. Direct / Offline
  return {
    type: 'direct',
    key: 'direct',
    label: 'Direct Booking',
    badge: '🏠 Direct',
    badgeClass: 'channel-direct',
    chipClass: 'direct',
    color: '#3A071E',
    bgColor: '#FFFBEB',
    borderColor: '#FDE68A',
    pillGradient: 'linear-gradient(145deg, #140B04 0%, #3A071E 100%)',
    isOnline: false
  };
};

// ============ HELPERS ============
async function getPaidMap(ids) {
  if (!ids || !ids.length) return {};
  const m = {};
  try {
    const uniqueIds = [...new Set(ids.filter(Boolean))];
    const chunkSize = 150;
    const chunks = [];
    for (let i = 0; i < uniqueIds.length; i += chunkSize) {
      chunks.push(uniqueIds.slice(i, i + chunkSize));
    }
    const results = await Promise.all(chunks.map(chunk =>
      sb.from('payment_history').select('booking_id, amount').in('booking_id', chunk)
        .then(res => res)
        .catch(err => ({ error: err }))
    ));
    results.forEach(({ data, error }) => {
      if (error) { console.warn('getPaidMap chunk error:', error); return; }
      (data || []).forEach(p => { m[p.booking_id] = (m[p.booking_id] || 0) + (Number(p.amount) || 0); });
    });
  } catch (err) {
    console.error('getPaidMap error:', err);
  }
  return m;
}

function dateAdd(s, n) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function calcNights(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  return Math.max(Math.round((new Date(checkOut) - new Date(checkIn)) / 864e5), 0);
}

function compressImage(file, maxDim = 800, quality = 0.5) {
  return new Promise(resolve => {
    const img = new Image();
    const reader = new FileReader();
    reader.onload = e => { img.src = e.target.result; };
    img.onload = () => {
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width > height) { height = Math.round(height * (maxDim / width)); width = maxDim; }
        else { width = Math.round(width * (maxDim / height)); height = maxDim; }
      }
      const c = document.createElement('canvas');
      c.width = width; c.height = height;
      c.getContext('2d').drawImage(img, 0, 0, width, height);
      c.toBlob(blob => resolve(blob || file), 'image/jpeg', quality);
    };
    img.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}

function parseLocalDateTime(dateStr, hour = 0, minute = 0) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, hour, minute, 0, 0);
}

function getBookingWindow(booking) {
  if (!booking?.check_in || !booking?.check_out) return null;
  const inTime = booking.check_in_time || '14:00';
  const outTime = booking.check_out_time || '11:00';
  const [inH, inM] = inTime.split(':').map(Number);
  const [outH, outM] = outTime.split(':').map(Number);
  return {
    start: parseLocalDateTime(booking.check_in, inH || 14, inM || 0),
    end: parseLocalDateTime(booking.check_out, outH || 11, outM || 0),
  };
}

function isBookingActiveNow(booking, now = new Date()) {
  const w = getBookingWindow(booking);
  if (!w) return false;
  return now >= w.start && now < w.end;
}

function hasBookingEnded(booking, now = new Date()) {
  const w = getBookingWindow(booking);
  if (!w) return false;
  return now >= w.end;
}

function findOverlappingBookings(bookings) {
  const grouped = {};
  (bookings || []).forEach(b => {
    if (!b.room_id || !b.check_in || !b.check_out) return;
    const vst = String(b.verification_status || '').trim().toLowerCase();
    if (b.is_review_booking || b.is_cancelled || vst === 'rejected' || vst === 'pending' || vst === 'phone_verified' || /^cancel(l)?ed$/i.test((b.payment_status || '').trim())) return; // Skip ghost, cancelled, rejected & pending approvals
    if (!grouped[b.room_id]) grouped[b.room_id] = [];
    grouped[b.room_id].push(b);
  });
  const overlaps = [];
  Object.keys(grouped).forEach(roomId => {
    const list = grouped[roomId].sort((a, b) => (a.check_in || '').localeCompare(b.check_in || ''));
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b2 = list[j];
        const aS = parseLocalDateTime(a.check_in, 14, 0);
        const aE = parseLocalDateTime(a.check_out, 11, 0);
        const bS = parseLocalDateTime(b2.check_in, 14, 0);
        const bE = parseLocalDateTime(b2.check_out, 11, 0);
        if (aS < bE && aE > bS) overlaps.push({ roomId, a, b: b2 });
      }
    }
  });
  return overlaps;
}

// ============ AUTO ROOM STATUS ============
async function autoCheckout() {
  const now = new Date();
  const [{ data: allRooms }, { data: flats }, { data: bookings }] = await Promise.all([
    sb.from('rooms').select('room_id'),
    sb.from('flats_status').select('room_id, status, cleaning_status, last_cleaned'),
    sb.from('guest_register').select('booking_id, room_id, guest_name, check_in, check_out, check_in_time, check_out_time, is_cancelled, verification_status, payment_status, is_review_booking')
  ]);
  const flatMap = {};
  (flats || []).forEach(f => { flatMap[f.room_id] = f; });
  const roomIds = (allRooms || []).map(r => r.room_id);

  for (const roomId of roomIds) {
    const cf = flatMap[roomId] || {};
    const rb = (bookings || []).filter(b => {
      const vst = String(b.verification_status || '').trim().toLowerCase();
      return (
        b.room_id === roomId &&
        b.is_cancelled !== true &&
        vst !== 'rejected' &&
        vst !== 'pending' &&
        vst !== 'phone_verified' &&
        !/^cancel(l)?ed$/i.test((b.payment_status || '').trim()) &&
        !b.is_review_booking &&
        !String(b.booking_id || '').startsWith('BLK_')
      );
    });
    if (cf.status === 'Blocked-Maintenance' || cf.status === 'Maintenance' || cf.status === 'Blocked') continue;

    const activeNow = rb.some(b => isBookingActiveNow(b, now));
    const ended = rb.filter(b => hasBookingEnded(b, now)).sort((a, b) => (b.check_out || '').localeCompare(a.check_out || ''));
    const latest = ended[0] || null;

    let newS = cf.status || 'Free';
    let newC = cf.cleaning_status || 'Clean';

    if (activeNow) {
      newS = 'Booked';
      // Don't change cleaning if it's already Dirty (guest may have complained)
      if (newC !== 'Dirty' && newC !== 'In Progress') newC = 'Clean';
    } else {
      newS = 'Free';
      if (latest) {
        const lc = cf.last_cleaned || null;
        const co = latest.check_out || null;
        // Mark dirty if cleaned before last checkout
        if (!(lc && co && lc >= co) && newC !== 'In Progress') {
          newC = 'Dirty';
        }
      }
    }

    const needsInsert = !flatMap[roomId];
    const changed = cf.status !== newS || cf.cleaning_status !== newC;

    if (needsInsert) {
      await sb.from('flats_status').insert({ room_id: roomId, status: newS, cleaning_status: newC });
    } else if (changed) {
      await sb.from('flats_status').update({ status: newS, cleaning_status: newC }).eq('room_id', roomId);
    }
  }
}

// ============ PHOTO VIEWER ============
async function dlIdPhoto(path) {
  const { data } = await sb.storage.from('id-proofs').createSignedUrl(path, 600);
  if (!data?.signedUrl) { fsn.error('Error', '⚠️ Photo load failed'); return; }
  showPhotoViewer(data.signedUrl, path);
}

function showPhotoViewer(url, path) {
  document.querySelectorAll('.photo-viewer-overlay').forEach(el => el.remove());
  const fileName = path ? path.split('/').pop() : 'Photo';
  const overlay = document.createElement('div');
  overlay.className = 'photo-viewer-overlay';
  overlay.style.zIndex = '2147483647';
  overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };
  
  const escHandler = (e) => {
    if (e.key === 'Escape') {
      overlay.remove();
      window.removeEventListener('keydown', escHandler);
    }
  };
  window.addEventListener('keydown', escHandler);

  overlay.innerHTML = `
    <button class="photo-viewer-close" onclick="this.closest('.photo-viewer-overlay').remove()">✕</button>
    <img src="${url}" alt="Photo" onerror="this.style.display='none';" />
    <div class="photo-viewer-info">📄 ${fileName}</div>
    <div class="photo-viewer-nav">
      <button onclick="const a=document.createElement('a');a.href='${url}';a.download='${fileName}';document.body.appendChild(a);a.click();a.remove();">📥 Download</button>
      <button onclick="this.closest('.photo-viewer-overlay').remove()">✕ Close</button>
    </div>`;
  document.body.appendChild(overlay);
}

// ============ USER MANAGEMENT (Admin Only) ============
window.getRoleBadgeHTML = function(role) {
  const rawRole = (role || '').trim();

  // 🏠 Specialized badge for Caretakers with assigned locations or individual properties
  if (rawRole.startsWith('caretaker')) {
    const paramPart = rawRole.includes(':') ? rawRole.slice(rawRole.indexOf(':') + 1) : (rawRole.includes('|') ? rawRole.slice(rawRole.indexOf('|') + 1) : '');
    const trimmedParam = (paramPart || '').trim();
    let desc = 'Assigned Units';

    if (/^rooms=/i.test(trimmedParam)) {
      const rids = trimmedParam.replace(/^rooms=/i, '').split(',').map(s => s.trim()).filter(Boolean);
      const lookup = {};
      (window.CARETAKER_STATIC_PROPERTIES || []).forEach(p => { lookup[window.normalizeRoomKey ? window.normalizeRoomKey(p.room_id) : p.room_id] = p.nickname || p.room_id; });
      (window._globalRoomsList || []).forEach(p => { lookup[window.normalizeRoomKey ? window.normalizeRoomKey(p.room_id) : p.room_id] = p.nickname || p.room_id; });
      const labels = rids.map(r => lookup[window.normalizeRoomKey ? window.normalizeRoomKey(r) : r] || r);
      desc = labels.length <= 2 ? `${labels.join(' + ')} (${rids.length} ${rids.length === 1 ? 'Unit' : 'Units'})` : `${labels.slice(0, 2).join(', ')} +${labels.length - 2} (${rids.length} Units)`;
    } else {
      const locKeys = trimmedParam ? trimmedParam.split(',').map(s => s.trim().toLowerCase()).filter(Boolean) : [];
      let totalProps = 0;
      const names = [];
      locKeys.forEach(k => {
        const g = window.CARETAKER_PROPERTY_GROUPS ? window.CARETAKER_PROPERTY_GROUPS[k] : null;
        if (g) {
          names.push(g.shortLabel || g.label);
          totalProps += (g.roomIds || []).length;
        }
      });
      if (names.length) desc = `${names.join(' + ')} (${totalProps} Units)`;
    }

    return `<span class="um-role-badge" title="Caretaker: ${escapeHtml(desc)}">Caretaker · ${escapeHtml(desc)}</span>`;
  }

  const map = {
    developer: { label: 'Developer' },
    admin: { label: 'Admin' },
    owner: { label: 'Owner' },
    manager: { label: 'Manager' },
    moderator: { label: 'Moderator' },
    booking_staff: { label: 'Booking Staff' },
    caretaker: { label: 'Caretaker' },
    checkin_manager: { label: 'Caretaker' },
    investor: { label: 'Investor' },
    employee: { label: 'Employee' },
    ca: { label: 'CA / Audit' },
    viewer: { label: 'Viewer' }
  };
  const r = map[role] || { label: role || 'Unknown' };
  return `<span class="um-role-badge">${escapeHtml(r.label)}</span>`;
};

window.setUserViewMode = function(mode) {
  window._userViewMode = mode;
  localStorage.setItem('user_mgmt_view_mode', mode);
  renderUserManagement();
};

window.setUserFilter = function(filter) {
  window._userFilter = filter;
  renderUserManagement();
};

window.setUserMgmtTab = function(tab) {
  window._userMgmtTab = tab;
  renderUserManagement();
};

window.setActivityLogDate = function(dateStr) {
  window._activityLogDate = dateStr;
  renderUserManagement();
};

// ============ USER MANAGEMENT & ACTIVITY LOGS ============
async function renderUserManagement() {
  renderShell(`<div class="loading">Loading users & staff activity...</div>`, 'user-mgmt');

  const currentTab = window._userMgmtTab || 'users';

  const [{ data: profiles }, { data: allPending }, { data: allEmployees }] = await Promise.all([
    sb.from('profiles').select('*').order('display_name'),
    sb.from('pending_users').select('*').order('requested_at', { ascending: false }),
    sb.from('employees').select('emp_id, name, phone, role, is_active')
  ]);

  const userList = profiles || [];
  const pendingRequests = (allPending || []).filter(p => p.status === 'Pending');
  const employees = allEmployees || [];

  // Build user email map from pending_users and auth metadata
  const emailMap = {};
  (allPending || []).forEach(p => {
    if (p.user_id && p.email) emailMap[p.user_id] = p.email;
  });

  // Cross-reference with HRMS Employees to identify former/fired staff
  const inactiveEmployees = employees.filter(e => e.is_active === false);
  const inactiveNameSet = new Set(inactiveEmployees.map(e => (e.name || '').trim().toLowerCase()));
  const inactiveEmpIdSet = new Set(inactiveEmployees.map(e => e.emp_id).filter(Boolean));

  // Explicit known fired former employees
  const knownFiredUids = new Set([
    '75c2d099-adcd-4441-b66b-7604540d949a', // Amit Kumar
    '9fb4e445-6651-45d0-bc70-34e59f258a1f'  // Mohammad Iesa
  ]);

  userList.forEach(u => {
    const uName = (u.display_name || '').toLowerCase();
    const isMatchName = inactiveEmployees.some(e => {
      const eName = (e.name || '').trim().toLowerCase();
      if (!eName) return false;
      return uName.includes(eName) || 
        (eName.includes('iesa') && uName.includes('iesa')) || 
        (eName.includes('esha') && (uName.includes('iesa') || uName.includes('esha'))) ||
        (eName.includes('amit') && uName.includes('amit'));
    });
    const isMatchEmpId = u.emp_id && inactiveEmpIdSet.has(u.emp_id);
    const isKnown = knownFiredUids.has(u.user_id);

    if (isMatchName || isMatchEmpId || isKnown) {
      u.isFiredStaff = true;
      if (u.is_approved) {
        u.needsRevocation = true;
      }
    }
  });

  const firedStaffNeedingRevocation = userList.filter(u => u.needsRevocation);
  window._firedStaffNeedsRevocationIds = firedStaffNeedingRevocation.map(u => u.user_id);

  // Auto-surface any unapproved profiles in Pending Requests queue so admin never misses them
  const pendingUids = new Set(pendingRequests.map(p => p.user_id));
  userList.forEach(u => {
    if (u.is_approved !== true && !u.isFiredStaff && !pendingUids.has(u.user_id)) {
      pendingRequests.push({
        user_id: u.user_id,
        full_name: u.display_name || 'New User',
        email: emailMap[u.user_id] || u.email || 'Google User',
        auth_provider: u.auth_provider || 'google',
        requested_at: u.created_at || new Date().toISOString(),
        status: 'Pending'
      });
      pendingUids.add(u.user_id);
    }
  });

  // Calculate metrics
  const totalUsers = userList.length;
  const activeCount = userList.filter(u => u.is_approved).length;
  const suspendedCount = userList.filter(u => !u.is_approved).length;
  const pendingCount = pendingRequests.length;
  const adminCount = userList.filter(u => ['developer', 'admin'].includes(u.role)).length;
  const managerCount = userList.filter(u => ['manager', 'owner'].includes(u.role)).length;
  const firedCount = userList.filter(u => u.isFiredStaff).length;

  const viewMode = window._userViewMode || localStorage.getItem('user_mgmt_view_mode') || (window.innerWidth <= 768 ? 'cards' : 'table');
  const activeFilter = window._userFilter || 'all';
  const sq = (window._userSearchQuery || '').toLowerCase().trim();

  // If in Activity tab, prepare activity records
  const selectedDate = window._activityLogDate || (window.UserActivityTracker ? window.UserActivityTracker._currentDateStr() : new Date().toISOString().slice(0, 10));
  let activityLogs = [];
  if (currentTab === 'activity') {
    activityLogs = await (window.UserActivityTracker ? window.UserActivityTracker.fetchLogsForDate(selectedDate) : []);
  }

  renderShell(`
    <!-- HEADER -->
    <div class="card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:12px;">
      <div>
        <h1 style="margin:0;font-size:22px;display:flex;align-items:center;gap:8px;">
          <span>User Management & Staff Activity</span>
        </h1>
        <div class="sub" style="margin:4px 0 0;">
          System users, permissions, former staff access termination & daily screen time tracking.
        </div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <button class="btn-sm outline" onclick="renderUserManagement()">
          Refresh
        </button>
        ${currentTab === 'users' ? `
          <div style="display:inline-flex;background:var(--border);padding:2px;border-radius:8px;">
            <button type="button" class="btn-sm" onclick="setUserViewMode('cards')"
              style="min-height:28px;padding:4px 10px;font-size:12px;border-radius:6px;${viewMode === 'cards' ? 'background:#fff;color:var(--dark);box-shadow:0 1px 3px rgba(0,0,0,0.1);font-weight:700;' : 'background:transparent;color:var(--muted);border:none;'}">
              Cards
            </button>
            <button type="button" class="btn-sm" onclick="setUserViewMode('table')"
              style="min-height:28px;padding:4px 10px;font-size:12px;border-radius:6px;${viewMode === 'table' ? 'background:#fff;color:var(--dark);box-shadow:0 1px 3px rgba(0,0,0,0.1);font-weight:700;' : 'background:transparent;color:var(--muted);border:none;'}">
              Table
            </button>
          </div>
        ` : `
          <button class="btn-sm" onclick="exportActivityLogsCSV('${selectedDate}')" style="background:#4A1228;color:#fff;font-weight:700;">
            Export Log CSV
          </button>
        `}
        ${window.canDelete && window.canDelete() ? `
          <button class="btn-sm danger" onclick="forceLogoutAll()" style="background:#fff;color:#991B1B;border:1px solid #FCA5A5;" title="Force logout all other users">
            Logout All
          </button>
        ` : ''}
      </div>
    </div>

    <!-- PRIMARY TAB SWITCHER -->
    <div class="user-mgmt-tabs-wrap">
      <button type="button" class="btn-sm user-mgmt-tab-btn ${currentTab === 'users' ? 'active' : ''}" onclick="setUserMgmtTab('users')">
        System Users &amp; Roles (${totalUsers})
      </button>
      <button type="button" class="btn-sm user-mgmt-tab-btn ${currentTab === 'activity' ? 'active' : ''}" onclick="setUserMgmtTab('activity')">
        Daily Logins &amp; Screen Time Logs
      </button>
      ${(window.isDeveloperUser && window.isDeveloperUser()) ? `
        <button type="button" class="btn-sm user-mgmt-tab-btn tab-alerts ${currentTab === 'alerts' ? 'active' : ''}" onclick="setUserMgmtTab('alerts')">
          Developer Login Alerts
        </button>
        <button type="button" class="btn-sm user-mgmt-tab-btn tab-work ${currentTab === 'work' ? 'active' : ''}" onclick="setUserMgmtTab('work')">
          Staff Daily Work &amp; Actions
        </button>
      ` : ''}
    </div>

    ${currentTab === 'users' ? renderUsersTabContent() : currentTab === 'activity' ? renderActivityTabContent() : currentTab === 'work' ? ((window.isDeveloperUser && window.isDeveloperUser()) ? '<div id="workAuditTabContainer" style="margin-top:8px;"><div style="text-align:center;padding:24px;color:#64748B;">⏳ Loading staff work actions...</div></div>' : renderUsersTabContent()) : ((window.isDeveloperUser && window.isDeveloperUser()) ? '<div id="alertsTabContainer" style="margin-top:8px;"><div style="text-align:center;padding:24px;color:#64748B;">⏳ Loading login alerts...</div></div>' : renderUsersTabContent())}
  `, 'user-mgmt');

  if (currentTab === 'alerts' && typeof window.renderAlertsTabContent === 'function') {
    window.renderAlertsTabContent();
  }
  if (currentTab === 'work' && typeof window.renderWorkAuditTabContent === 'function') {
    window.renderWorkAuditTabContent();
  }

  // -------------------------------------------------------------
  // TAB 1: USERS & ROLES CONTENT
  // -------------------------------------------------------------
  function renderUsersTabContent() {
    // Apply filters
    let filtered = userList.filter(u => {
      if (activeFilter === 'active') return u.is_approved && !u.isFiredStaff;
      if (activeFilter === 'fired') return u.isFiredStaff;
      if (activeFilter === 'suspended') return !u.is_approved;
      if (activeFilter === 'admin') return ['developer', 'admin'].includes(u.role);
      if (activeFilter === 'manager') return ['manager', 'owner'].includes(u.role);
      if (activeFilter === 'staff') return ['booking_staff', 'caretaker', 'checkin_manager', 'moderator'].includes(u.role) || (u.role || '').startsWith('caretaker');
      if (activeFilter === 'viewer') return u.role === 'viewer';
      return true;
    });

    if (sq) {
      filtered = filtered.filter(u => {
        const name = (u.display_name || '').toLowerCase();
        const email = (emailMap[u.user_id] || '').toLowerCase();
        const role = (u.role || '').toLowerCase();
        return name.includes(sq) || email.includes(sq) || role.includes(sq);
      });
    }

    return `
      <!-- FIRED STAFF REVOCATION WARNING BANNER -->
      ${firedStaffNeedingRevocation.length > 0 ? `
        <div class="card" style="border-left:5px solid #EF4444;background:#FEF2F2;margin-bottom:14px;padding:16px;border-radius:12px;box-shadow:0 2px 6px rgba(239,68,68,0.1);">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
            <div>
              <div style="font-weight:800;font-size:15px;color:#991B1B;display:flex;align-items:center;gap:6px;">
                <span>⚠️</span> <span>Action Needed: Former / Fired Staff with Active Login (${firedStaffNeedingRevocation.length})</span>
              </div>
              <div style="font-size:13px;color:#7F1D1D;margin-top:4px;line-height:1.4;">
                Ye staff HRMS me inactive hain par unka login access active tha: <strong>${firedStaffNeedingRevocation.map(u => u.display_name).join(', ')}</strong>.<br>
                <span style="color:#B91C1C;">Inka login band karein. <strong>Unka pura purana data (advances, expenses, bookings) 100% PRESERVE rahega.</strong></span>
              </div>
            </div>
            <button class="btn-sm" onclick="window.revokeAllFiredStaffAccess()"
              style="background:#DC2626;color:#fff;border:none;font-weight:700;padding:9px 18px;border-radius:8px;cursor:pointer;box-shadow:0 2px 6px rgba(220,38,38,0.25);">
              🛡️ Revoke Fired Staff Access (Keep Data Safe)
            </button>
          </div>
        </div>
      ` : ''}

      <!-- Quick Filter KPI Ribbon -->
      <div class="user-mgmt-kpi-grid">
        <div class="stat-card" onclick="setUserFilter('all')" style="cursor:pointer;border-left:4px solid #B5892D;${activeFilter === 'all' ? 'background:#FFFBEB;box-shadow:0 0 0 2px #B5892D;' : ''}">
          <div class="stat-num" style="color:#3A071E;">${totalUsers}</div>
          <div class="stat-label">Total Users</div>
        </div>
        <div class="stat-card" onclick="setUserFilter('active')" style="cursor:pointer;border-left:4px solid #B5892D;${activeFilter === 'active' ? 'background:#FFFBEB;box-shadow:0 0 0 2px #B5892D;' : ''}">
          <div class="stat-num" style="color:#4A1228;">${activeCount}</div>
          <div class="stat-label">Active Access</div>
        </div>
        ${firedCount > 0 ? `
          <div class="stat-card" onclick="setUserFilter('fired')" style="cursor:pointer;border-left:4px solid #DC2626;${activeFilter === 'fired' ? 'background:#FEF2F2;box-shadow:0 0 0 2px #DC2626;' : ''}">
            <div class="stat-num" style="color:#B91C1C;">${firedCount}</div>
            <div class="stat-label">Former Staff</div>
          </div>
        ` : ''}
        ${pendingCount > 0 ? `
          <div class="stat-card" onclick="setUserFilter('pending')" style="cursor:pointer;border-left:4px solid #B5892D;background:#FFFBEB;box-shadow:0 0 0 2px #B5892D;animation:pulse 2s infinite;">
            <div class="stat-num" style="color:#92400E;">${pendingCount}</div>
            <div class="stat-label">Pending Approvals</div>
          </div>
        ` : ''}
        <div class="stat-card" onclick="setUserFilter('admin')" style="cursor:pointer;border-left:4px solid #4A1228;${activeFilter === 'admin' ? 'background:#FFFBEB;box-shadow:0 0 0 2px #4A1228;' : ''}">
          <div class="stat-num" style="color:#4A1228;">${adminCount}</div>
          <div class="stat-label">Admins & Devs</div>
        </div>
        <div class="stat-card" onclick="setUserFilter('manager')" style="cursor:pointer;border-left:4px solid #3A071E;${activeFilter === 'manager' ? 'background:#FFFBEB;box-shadow:0 0 0 2px #3A071E;' : ''}">
          <div class="stat-num" style="color:#5E1438;">${managerCount}</div>
          <div class="stat-label">Owners & Mgrs</div>
        </div>
        <div class="stat-card" onclick="setUserFilter('suspended')" style="cursor:pointer;border-left:4px solid #EF4444;${activeFilter === 'suspended' ? 'background:#FEF2F2;box-shadow:0 0 0 2px #EF4444;' : ''}">
          <div class="stat-num" style="color:#B91C1C;">${suspendedCount}</div>
          <div class="stat-label">Suspended</div>
        </div>
      </div>

      <!-- PENDING APPROVAL SECTION -->
      ${pendingRequests.length ? `
        <div class="card" style="border-left:4px solid #B5892D;background:#FFFDF7;margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <div style="font-weight:800;font-size:16px;color:#92400E;display:flex;align-items:center;gap:6px;">
              <span></span> <span>Pending Access Requests (${pendingRequests.length})</span>
            </div>
            <span style="font-size:12px;color:#B45309;font-weight:600;">Assign role to grant access</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(280px, 1fr));gap:10px;">
            ${pendingRequests.map(p => `
              <div style="background:#fff;border:1px solid #E7D9B8;border-radius:10px;padding:12px;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 1px 3px rgba(0,0,0,0.05);">
                <div>
                  <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
                    <div style="width:38px;height:38px;border-radius:50%;background:#F3F4F6;color:#4B5563;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px;border:1px solid #E5E7EB;">
                      ${(p.full_name || 'U').charAt(0).toUpperCase()}
                    </div>
                    <div style="min-width:0;">
                      <div style="font-weight:700;font-size:14px;color:#111827;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                        ${p.full_name || 'New User'}
                      </div>
                      <div style="font-size:12px;color:#6B7280;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                        ${p.email || 'No email'}
                      </div>
                    </div>
                  </div>
                  <div style="font-size:11px;color:#9CA3AF;margin-bottom:10px;">
                    Provider: <strong>${p.auth_provider || 'google'}</strong> · Requested: ${p.requested_at ? new Date(p.requested_at).toLocaleDateString('en-IN') : 'Recent'}
                  </div>
                </div>
                <div style="display:flex;gap:8px;">
                  <button class="btn-sm" onclick="approveUser('${p.user_id}','${(p.full_name || '').replace(/'/g, "\\'")}')" style="flex:1;background:#4A1228;color:#fff;border:none;font-weight:700;">
                    Approve & Role
                  </button>
                  <button class="btn-sm danger" onclick="rejectUser('${p.user_id}')" style="flex:1;">
                    Reject
                  </button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      <!-- SEARCH & FILTER CONTROLS -->
      <div class="card" style="margin-bottom:14px;padding:12px 14px;">
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
          <div style="position:relative;flex:1;min-width:220px;">
            <input type="text" id="userSearchInput" value="${sq}" placeholder="Search user by name, email or role..."
              oninput="window._userSearchQuery = this.value; renderUserManagement();"
              style="width:100%;padding:8px 12px;border:1px solid #D1D5DB;border-radius:8px;font-size:14px;box-sizing:border-box;" />
            ${sq ? `<span onclick="window._userSearchQuery='';renderUserManagement();" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);cursor:pointer;color:#999;font-weight:bold;">✕</span>` : ''}
          </div>
          <div style="display:flex;gap:6px;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;flex-wrap:nowrap;padding-bottom:2px;">
            <button type="button" class="btn-sm" onclick="setUserFilter('all')" style="flex-shrink:0;white-space:nowrap;${activeFilter === 'all' ? 'background:var(--primary);color:#fff;' : 'background:#F3F4F6;color:#374151;border:none;'}">All</button>
            <button type="button" class="btn-sm" onclick="setUserFilter('active')" style="flex-shrink:0;white-space:nowrap;${activeFilter === 'active' ? 'background:var(--primary);color:#fff;' : 'background:#F3F4F6;color:#374151;border:none;'}">Active</button>
            ${firedCount > 0 ? `<button type="button" class="btn-sm" onclick="setUserFilter('fired')" style="flex-shrink:0;white-space:nowrap;${activeFilter === 'fired' ? 'background:#DC2626;color:#fff;' : 'background:#FEE2E2;color:#991B1B;border:1px solid #FCA5A5;'}">Former Staff (${firedCount})</button>` : ''}
            <button type="button" class="btn-sm" onclick="setUserFilter('admin')" style="flex-shrink:0;white-space:nowrap;${activeFilter === 'admin' ? 'background:var(--primary);color:#fff;' : 'background:#F3F4F6;color:#374151;border:none;'}">Admin/Dev</button>
            <button type="button" class="btn-sm" onclick="setUserFilter('manager')" style="flex-shrink:0;white-space:nowrap;${activeFilter === 'manager' ? 'background:var(--primary);color:#fff;' : 'background:#F3F4F6;color:#374151;border:none;'}">Owner/Mgr</button>
            <button type="button" class="btn-sm" onclick="setUserFilter('staff')" style="flex-shrink:0;white-space:nowrap;${activeFilter === 'staff' ? 'background:var(--primary);color:#fff;' : 'background:#F3F4F6;color:#374151;border:none;'}">Staff</button>
            <button type="button" class="btn-sm" onclick="setUserFilter('suspended')" style="flex-shrink:0;white-space:nowrap;${activeFilter === 'suspended' ? 'background:var(--primary);color:#fff;' : 'background:#F3F4F6;color:#374151;border:none;'}">Suspended</button>
          </div>
        </div>
      </div>

      <!-- USERS CONTENT: CARDS OR TABLE -->
      ${filtered.length === 0 ? `
        <div class="card" style="text-align:center;padding:40px 20px;color:var(--muted);">
          <div style="font-size:36px;margin-bottom:8px;">🔍</div>
          <div style="font-size:16px;font-weight:700;color:#374151;">No users match your criteria</div>
          <div style="font-size:13px;margin-top:4px;">Try clearing search or changing the filter chip.</div>
          <button class="btn-sm" onclick="window._userSearchQuery='';window._userFilter='all';renderUserManagement();" style="margin-top:12px;">Reset Filters</button>
        </div>
      ` : viewMode === 'cards' ? `
        <div class="user-mgmt-card-grid um-users-card">
          ${filtered.map(u => {
            const userEmail = emailMap[u.user_id] || (u.auth_provider === 'google' ? 'Google Account' : 'Direct Email');
            const isCurrentUser = u.user_id === SESSION.userId;
            return `
              <div class="card" style="margin-bottom:0;display:flex;flex-direction:column;justify-content:space-between;gap:12px;border:1px solid ${u.isFiredStaff ? '#FCA5A5' : u.is_approved ? '#E5E7EB' : '#FCA5A5'};background:${u.isFiredStaff ? '#FEF2F2' : u.is_approved ? '#fff' : '#FFFDF7'};border-radius:12px;box-shadow:0 1px 3px rgba(0,0,0,0.04);">
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                    <div style="display:flex;align-items:center;gap:10px;">
                      ${u.avatar_url ? `
                        <img src="${u.avatar_url}" style="width:42px;height:42px;border-radius:50%;object-fit:cover;border:2px solid #E5E7EB;" />
                      ` : `
                        <div style="width:42px;height:42px;border-radius:50%;background:#F7E8EC;color:#4A1228;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:16px;border:1px solid #E7C9D2;">
                          ${(u.display_name || 'U').charAt(0).toUpperCase()}
                        </div>
                      `}
                      <div>
                        <div style="font-weight:700;font-size:15px;color:#111827;display:flex;align-items:center;gap:6px;flex-wrap:nowrap;min-width:0;">
                          <span class="um-user-name">${escapeHtml(u.display_name || 'User')}</span>
                          ${isCurrentUser ? `<span class="um-mini-badge">YOU</span>` : ''}
                          ${u.isFiredStaff ? `<span class="um-mini-badge is-former">FORMER</span>` : ''}
                        </div>
                        <div class="um-user-email" title="${userEmail}">${userEmail}</div>
                      </div>
                    </div>
                    <div>
                      ${window.getRoleBadgeHTML(u.role)}
                    </div>
                  </div>

                  <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;padding-top:10px;border-top:1px solid #F3F4F6;font-size:12px;">
                    <div style="color:#6B7280;">
                      Provider: <strong>${u.auth_provider || 'google'}</strong>
                    </div>
                    <div>
                      ${u.isFiredStaff ? `
                        <span class="um-status ${u.is_approved ? 'is-blocked' : 'is-blocked'}">${u.is_approved ? 'Access Active' : 'Access Blocked'}</span>
                      ` : `
                        <span class="um-status ${u.is_approved ? 'is-active' : 'is-blocked'}">${u.is_approved ? 'Active' : 'Suspended'}</span>
                      `}
                    </div>
                  </div>
                </div>

                <!-- ACTIONS -->
                <div style="display:flex;gap:6px;align-items:center;padding-top:10px;border-top:1px solid #F3F4F6;flex-wrap:wrap;">
                  <button type="button" class="user-act-btn" onclick="changeUserRole('${u.user_id}','${(u.display_name || '').replace(/'/g, "\\'")}')" style="flex:1 1 auto;min-width:65px;height:32px !important;">
                    Role
                  </button>
                  ${(window.isDeveloperUser && window.isDeveloperUser()) ? `
                    <button type="button" class="user-act-btn btn-audit" onclick="window.openUserAuditModal('${u.user_id}','${(u.display_name || '').replace(/'/g, "\\'")}', '${u.role}', '${(emailMap[u.user_id] || u.email || '').replace(/'/g, "\\'")}')" style="flex:1 1 auto;min-width:70px;height:32px !important;" title="View Monthly Audit & Pages Visited">
                      Audit
                    </button>
                  ` : ''}
                  ${!isCurrentUser ? `
                    ${u.isFiredStaff && u.is_approved ? `
                      <button type="button" class="user-act-btn btn-block" onclick="window.terminateStaffAccess('${u.user_id}','${(u.display_name || '').replace(/'/g, "\\'")}')"
                        style="flex:1.4 1 auto;min-width:100px;height:32px !important;" title="Terminate login access while preserving all records">
                        Block Access
                      </button>
                    ` : `
                      <button type="button" class="user-act-btn ${u.is_approved ? 'btn-suspend' : 'btn-activate'}" onclick="toggleUserActive('${u.user_id}', ${u.is_approved ? 'true' : 'false'}, '${(u.display_name || '').replace(/'/g, "\\'")}')"
                        style="flex:1 1 auto;min-width:85px;height:32px !important;"
                        title="${u.is_approved ? 'Suspend User' : 'Activate User'}">
                        ${u.is_approved ? 'Suspend' : 'Activate'}
                      </button>
                    `}
                    ${window.canDelete && window.canDelete() ? `
                      <button type="button" class="user-act-btn btn-logout" style="height:32px !important;padding:0 10px !important;" onclick="forceLogoutUser('${u.user_id}','${(u.display_name || '').replace(/'/g, "\\'")}')" title="Force Logout">
                        🚪
                      </button>
                      <button type="button" class="user-act-btn btn-delete" style="height:32px !important;padding:0 10px !important;" onclick="deleteUser('${u.user_id}','${(u.display_name || '').replace(/'/g, "\\'")}')" title="Delete User">
                        🗑️
                      </button>
                    ` : ''}
                  ` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      ` : `
        <div class="card um-users-card" style="padding:0;overflow:hidden;">
          <div class="table-wrap" style="width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;">
            <table class="um-users-table" style="width:100%;min-width:880px;">
              <thead>
                <tr>
                  <th>User / Name</th>
                  <th>Role</th>
                  <th>Email / Provider</th>
                  <th>Access Status</th>
                  <th style="text-align:right;">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map(u => {
                  const userEmail = emailMap[u.user_id] || (u.auth_provider === 'google' ? 'Google Account' : 'Direct Email');
                  const isCurrentUser = u.user_id === SESSION.userId;
                  return `
                    <tr style="${u.isFiredStaff ? 'background:#FEF2F2;' : ''}">
                      <td>
                        <div style="display:flex;align-items:center;gap:10px;">
                          ${u.avatar_url ? `
                            <img src="${u.avatar_url}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;" />
                          ` : `
                            <div style="width:32px;height:32px;border-radius:50%;background:#F7E8EC;color:#4A1228;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;">
                              ${(u.display_name || 'U').charAt(0).toUpperCase()}
                            </div>
                          `}
                          <div>
                            <div style="font-weight:700;display:flex;align-items:center;gap:6px;flex-wrap:nowrap;min-width:0;">
                              <span class="um-user-name">${escapeHtml(u.display_name || 'User')}</span>
                              ${isCurrentUser ? ` <span class="um-mini-badge">YOU</span>` : ''}
                              ${u.isFiredStaff ? ` <span class="um-mini-badge is-former">FORMER</span>` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>${window.getRoleBadgeHTML(u.role)}</td>
                      <td>
                        <div class="um-user-email" title="${userEmail}">${userEmail}</div>
                        <div class="um-provider" style="font-size:11px;color:#9CA3AF;">${u.auth_provider || 'google'}</div>
                      </td>
                      <td>
                        ${u.isFiredStaff ? `
                          <span class="um-status is-blocked">${u.is_approved ? 'Access Active' : 'Access Blocked'}</span>
                        ` : `
                          <span class="um-status ${u.is_approved ? 'is-active' : 'is-blocked'}" style="cursor:pointer;" onclick="toggleUserActive('${u.user_id}', ${u.is_approved ? 'true' : 'false'}, '${(u.display_name || '').replace(/'/g, "\\'")}')" title="Click to toggle status">
                            ${u.is_approved ? 'Active' : 'Suspended'}
                          </span>
                        `}
                      </td>
                      <td style="text-align:right;white-space:nowrap;">
                        <div class="user-act-group">
                          <button type="button" class="user-act-btn" onclick="changeUserRole('${u.user_id}','${(u.display_name || '').replace(/'/g, "\\'")}')">Role</button>
                          ${(window.isDeveloperUser && window.isDeveloperUser()) ? `
                            <button type="button" class="user-act-btn btn-audit" onclick="window.openUserAuditModal('${u.user_id}','${(u.display_name || '').replace(/'/g, "\\'")}', '${u.role}', '${(emailMap[u.user_id] || u.email || '').replace(/'/g, "\\'")}')" title="View Monthly Audit & Pages Visited">Audit</button>
                          ` : ''}
                          ${!isCurrentUser ? `
                            ${u.isFiredStaff && u.is_approved ? `
                              <button type="button" class="user-act-btn btn-block" onclick="window.terminateStaffAccess('${u.user_id}','${(u.display_name || '').replace(/'/g, "\\'")}')" title="Terminate login access while preserving historical data">
                                Block
                              </button>
                            ` : `
                              <button type="button" class="user-act-btn ${u.is_approved ? 'btn-suspend' : 'btn-activate'}" onclick="toggleUserActive('${u.user_id}', ${u.is_approved ? 'true' : 'false'}, '${(u.display_name || '').replace(/'/g, "\\'")}')" title="${u.is_approved ? 'Suspend Access' : 'Restore Access'}">
                                ${u.is_approved ? 'Suspend' : 'Activate'}
                              </button>
                            `}
                            ${window.canDelete && window.canDelete() ? `
                              <button type="button" class="user-act-btn btn-icon-only btn-logout" onclick="forceLogoutUser('${u.user_id}','${(u.display_name || '').replace(/'/g, "\\'")}')" title="Force Logout">🚪</button>
                              <button type="button" class="user-act-btn btn-icon-only btn-delete" onclick="deleteUser('${u.user_id}','${(u.display_name || '').replace(/'/g, "\\'")}')" title="Delete User Profile">🗑️</button>
                            ` : ''}
                          ` : ''}
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `}
    `;
  }

  // -------------------------------------------------------------
  // TAB 2: DAILY LOGINS & SCREEN TIME LOGS CONTENT
  // -------------------------------------------------------------
  function renderActivityTabContent() {
    const todayStr = window.UserActivityTracker ? window.UserActivityTracker._currentDateStr() : new Date().toISOString().slice(0, 10);
    const yesterdayStr = (() => {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      return d.toISOString().slice(0, 10);
    })();

    // Metrics for the selected date
    const totalActiveUsersOnDate = activityLogs.length;
    const totalLoginsRecorded = activityLogs.reduce((sum, r) => sum + (r.loginCount || 1), 0);
    const totalScreenSeconds = activityLogs.reduce((sum, r) => sum + (r.activeSeconds || 0), 0);
    const totalFormattedScreenTime = window.UserActivityTracker ? window.UserActivityTracker._formatDuration(totalScreenSeconds) : `${Math.floor(totalScreenSeconds/60)}m`;

    const twoMinAgo = Date.now() - 2 * 60 * 1000;
    const currentlyLiveCount = activityLogs.filter(r => r.lastActiveAt && new Date(r.lastActiveAt).getTime() > twoMinAgo).length;

    let displayLogs = [...activityLogs];
    if (sq) {
      displayLogs = displayLogs.filter(r => {
        const name = (r.displayName || '').toLowerCase();
        const role = (r.role || '').toLowerCase();
        return name.includes(sq) || role.includes(sq);
      });
    }

    return `
      <!-- DATE & CONTROLS BAR -->
      <div class="card" style="margin-bottom:14px;padding:12px 14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <label style="font-weight:700;font-size:13px;color:#374151;">📅 Select Date:</label>
            <input type="date" value="${selectedDate}"
              onchange="setActivityLogDate(this.value)"
              style="padding:6px 10px;border:1px solid #D1D5DB;border-radius:8px;font-size:13px;font-weight:700;" />
            <div style="display:inline-flex;gap:4px;">
              <button class="btn-sm" onclick="setActivityLogDate('${todayStr}')"
                style="${selectedDate === todayStr ? 'background:var(--primary);color:#fff;font-weight:700;' : 'background:#F3F4F6;color:#374151;border:none;'}padding:5px 10px;font-size:12px;">
                Today
              </button>
              <button class="btn-sm" onclick="setActivityLogDate('${yesterdayStr}')"
                style="${selectedDate === yesterdayStr ? 'background:var(--primary);color:#fff;font-weight:700;' : 'background:#F3F4F6;color:#374151;border:none;'}padding:5px 10px;font-size:12px;">
                Yesterday
              </button>
            </div>
          </div>
          <div style="position:relative;min-width:200px;flex:1;max-width:320px;">
            <input type="text" value="${sq}" placeholder="🔍 Search staff..."
              oninput="window._userSearchQuery = this.value; renderUserManagement();"
              style="width:100%;padding:6px 10px;border:1px solid #D1D5DB;border-radius:8px;font-size:13px;box-sizing:border-box;" />
            ${sq ? `<span onclick="window._userSearchQuery='';renderUserManagement();" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);cursor:pointer;color:#999;font-weight:bold;">✕</span>` : ''}
          </div>
        </div>
      </div>

      <!-- KPI METRICS -->
      <div class="user-mgmt-kpi-grid user-mgmt-kpi-4">
        <div class="stat-card" style="border-left:4px solid #B5892D;">
          <div class="stat-num" style="color:#3A071E;">${totalActiveUsersOnDate}</div>
          <div class="stat-label">👥 Staff Logged In</div>
        </div>
        <div class="stat-card" style="border-left:4px solid #8B5CF6;">
          <div class="stat-num" style="color:#4A1228;">${totalLoginsRecorded}</div>
          <div class="stat-label">🔑 Total Logins Recorded</div>
        </div>
        <div class="stat-card" style="border-left:4px solid #10B981;">
          <div class="stat-num" style="color:#047857;font-size:20px;">${totalFormattedScreenTime}</div>
          <div class="stat-label">⏳ Total CRM Screen Time</div>
        </div>
        <div class="stat-card" style="border-left:4px solid #059669;background:#ECFDF5;">
          <div class="stat-num" style="color:#059669;display:flex;align-items:center;gap:6px;">
            <span>${currentlyLiveCount}</span>
            ${currentlyLiveCount > 0 ? '<span style="width:8px;height:8px;border-radius:50%;background:#10B981;animation:pulse 1.5s infinite;"></span>' : ''}
          </div>
          <div class="stat-label">🟢 Online Live Now</div>
        </div>
      </div>

      <!-- ACTIVITY LOGS TABLE / CARDS -->
      ${displayLogs.length === 0 ? `
        <div class="card" style="text-align:center;padding:48px 20px;color:var(--muted);">
          <div style="font-size:42px;margin-bottom:8px;">⏱️</div>
          <div style="font-size:17px;font-weight:700;color:#374151;">No Activity Recorded for ${selectedDate}</div>
          <div style="font-size:13px;margin-top:6px;max-width:440px;margin-left:auto;margin-right:auto;">
            Team members will automatically appear here as they log into the CRM and perform tasks. Active screen duration is measured live every 30 seconds.
          </div>
        </div>
      ` : `
        <div class="card" style="padding:0;overflow:hidden;">
          <div class="table-wrap" style="width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;">
            <table style="width:100%;min-width:680px;">
              <thead>
                <tr>
                  <th>User / Staff</th>
                  <th>Role</th>
                  <th>First Login</th>
                  <th>Last Active</th>
                  <th>Total Logins</th>
                  <th>Screen Time (Active Duration)</th>
                  <th style="text-align:right;">Status</th>
                </tr>
              </thead>
              <tbody>
                ${displayLogs.map(r => {
                  const isOnline = r.lastActiveAt && (new Date(r.lastActiveAt).getTime() > twoMinAgo);
                  const durationStr = window.UserActivityTracker ? window.UserActivityTracker._formatDuration(r.activeSeconds) : `${Math.floor((r.activeSeconds || 0)/60)}m`;
                  const firstTime = window.UserActivityTracker ? window.UserActivityTracker._formatTime(r.firstLoginAt) : (r.firstLoginAt || '-');
                  const lastTime = isOnline ? '🟢 Live Now' : (window.UserActivityTracker ? window.UserActivityTracker._formatTime(r.lastActiveAt) : (r.lastActiveAt || '-'));
                  const pct = Math.min(100, Math.round(((r.activeSeconds || 0) / (8 * 3600)) * 100)); // % of standard 8hr shift

                  return `
                    <tr>
                      <td>
                        <div style="display:flex;align-items:center;gap:10px;">
                          <div style="width:34px;height:34px;border-radius:50%;background:#F7E8EC;color:#4A1228;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;">
                            ${(r.displayName || 'U').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div style="font-weight:700;font-size:14px;color:#111827;">
                              ${escapeHtml(r.displayName || 'Staff')}
                            </div>
                            <div style="font-size:11px;color:#6B7280;">ID: ${r.userId.slice(0, 8)}...</div>
                          </div>
                        </div>
                      </td>
                      <td>${window.getRoleBadgeHTML(r.role)}</td>
                      <td>
                        <div style="font-weight:600;font-size:13px;color:#374151;">${firstTime}</div>
                      </td>
                      <td>
                        <div style="font-weight:700;font-size:13px;color:${isOnline ? '#059669' : '#4B5563'};">
                          ${lastTime}
                        </div>
                      </td>
                      <td>
                        <span style="display:inline-block;padding:2px 8px;border-radius:12px;background:#FFFBEB;color:#3A071E;font-weight:700;font-size:12px;">
                          ${r.loginCount || 1} ${(r.loginCount || 1) === 1 ? 'login' : 'logins'}
                        </span>
                      </td>
                      <td style="min-width:180px;">
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;font-size:13px;">
                          <strong style="color:#111827;">${durationStr}</strong>
                          <span style="font-size:11px;color:#6B7280;">${pct}% shift</span>
                        </div>
                        <div style="width:100%;height:6px;background:#E5E7EB;border-radius:3px;overflow:hidden;">
                          <div style="width:${pct}%;height:100%;background:#10B981;border-radius:3px;"></div>
                        </div>
                      </td>
                      <td style="text-align:right;">
                        <span class="badge ${isOnline ? 'green' : 'gray'}" style="font-size:11px;font-weight:700;">
                          ${isOnline ? '● Online' : '⚪ Offline'}
                        </span>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `}
    `;
  }
}

// ============ TERMINATE STAFF ACCESS (SAFE PRESERVE) ============
window.terminateStaffAccess = async function(userId, name) {
  if (!confirm(`Are you sure you want to terminate login access for "${name}"?\n\n• Wo CRM me dubara login nahi kar payenge.\n• Unka sabhi past data (bookings, expenses, advances, salaries) 100% PRESERVE rahega.`)) return;

  try {
    const { error } = await sb.from('profiles').update({ is_approved: false }).eq('user_id', userId);
    if (error) throw error;
    if (window.fsn) fsn.success('Access Blocked', `✅ ${name} ka login access block ho gaya. Data safe hai.`);
    renderUserManagement();
  } catch(e) {
    if (window.fsn) fsn.error('Error', e.message);
  }
};

// ============ BULK REVOKE ALL FIRED STAFF ACCESS ============
window.revokeAllFiredStaffAccess = async function() {
  const ids = window._firedStaffNeedsRevocationIds || [
    '75c2d099-adcd-4441-b66b-7604540d949a', // Amit Kumar
    '9fb4e445-6651-45d0-bc70-34e59f258a1f'  // Mohammad Iesa
  ];

  if (!ids.length) {
    if (window.fsn) fsn.info('Clean', 'Koi bhi fired staff active nahi hai.');
    return;
  }

  if (!confirm(`Kya aap sabhi fired/inactive staff (${ids.length}) ka login access block karna chahte hain?\n\n• Unka login band ho jayega.\n• Unka saara purana data (advances, expenses, bookings) 100% safe rahega.`)) return;

  try {
    for (const uid of ids) {
      await sb.from('profiles').update({ is_approved: false, role: 'suspended' }).eq('user_id', uid);
    }
    if (window.fsn) fsn.success('Success', `✅ Fired staff access block kar diya gaya hai.`);
    renderUserManagement();
  } catch(e) {
    if (window.fsn) fsn.error('Error', e.message);
  }
};

// ============ EXPORT ACTIVITY LOGS CSV ============
window.exportActivityLogsCSV = async function(dateStr) {
  try {
    const logs = await (window.UserActivityTracker ? window.UserActivityTracker.fetchLogsForDate(dateStr) : []);
    if (!logs.length) {
      if (window.fsn) fsn.warning('No Data', 'Is date ke liye koi activity log nahi hai.');
      return;
    }

    let csv = 'Staff Name,Role,Date,Total Logins,Active Screen Time,Screen Seconds,First Login,Last Active\n';
    logs.forEach(r => {
      const duration = window.UserActivityTracker ? window.UserActivityTracker._formatDuration(r.activeSeconds) : `${Math.floor((r.activeSeconds||0)/60)}m`;
      const firstT = window.UserActivityTracker ? window.UserActivityTracker._formatTime(r.firstLoginAt) : (r.firstLoginAt || '');
      const lastT = window.UserActivityTracker ? window.UserActivityTracker._formatTime(r.lastActiveAt) : (r.lastActiveAt || '');
      csv += `"${(r.displayName || '').replace(/"/g, '""')}","${r.role || ''}","${r.logDate || dateStr}","${r.loginCount || 1}","${duration}","${r.activeSeconds || 0}","${firstT}","${lastT}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TUHH_User_Activity_Logs_${dateStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    if (window.fsn) fsn.success('Exported', `✅ Activity logs downloaded: ${dateStr}`);
  } catch(e) {
    if (window.fsn) fsn.error('Export Error', e.message);
  }
};

// ============ ROLE PICKER MODAL (3 CORE ROLES & MULTI-LOCATION CARETAKER) ============
async function showRolePickerModal(userId, name, callback) {
  let currentRole = '';
  try {
    const { data: prof } = await sb.from('profiles').select('role').eq('user_id', userId).single();
    if (prof) currentRole = prof.role || '';
  } catch(e) {}

  const normKey = r => (typeof window.normalizeRoomKey === 'function' ? window.normalizeRoomKey(r) : String(r || '').trim().toUpperCase());
  const isCtRole = currentRole.startsWith('caretaker');
  let selectedLocs = [];
  let selectedRoomKeys = new Set();

  if (isCtRole) {
    const paramPart = currentRole.includes(':') ? currentRole.slice(currentRole.indexOf(':') + 1) : (currentRole.includes('|') ? currentRole.slice(currentRole.indexOf('|') + 1) : '');
    const trimmedParam = (paramPart || '').trim();
    if (/^rooms=/i.test(trimmedParam)) {
      trimmedParam.replace(/^rooms=/i, '').split(',').map(s => s.trim()).filter(Boolean).forEach(r => selectedRoomKeys.add(normKey(r)));
    } else if (trimmedParam) {
      selectedLocs = trimmedParam.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
      selectedLocs.forEach(k => {
        const g = window.CARETAKER_PROPERTY_GROUPS?.[k];
        if (g?.roomIds) g.roomIds.forEach(r => selectedRoomKeys.add(normKey(r)));
      });
    } else if (dbAssignedRooms) {
      dbAssignedRooms.split(',').map(s => s.trim()).filter(Boolean).forEach(r => selectedRoomKeys.add(normKey(r)));
    }
  }

  // Only auto-default if no explicit rooms or locations were previously configured
  if (isCtRole && !selectedLocs.length && selectedRoomKeys.size === 0) {
    const n = (name || '').toLowerCase();
    if (n.includes('sarvan') || n.includes('sharwan') || n.includes('shravan')) selectedLocs = ['madhavkunj'];
    else if (n.includes('aniket')) selectedLocs = ['visheshkhand'];
    else if (n.includes('kanchan')) selectedLocs = ['omaxecity'];
    else if (n.includes('indira')) selectedLocs = ['indiranagar'];
    else selectedLocs = ['vikalpkhand'];
    selectedLocs.forEach(k => {
      const g = window.CARETAKER_PROPERTY_GROUPS?.[k];
      if (g?.roomIds) g.roomIds.forEach(r => selectedRoomKeys.add(normKey(r)));
    });
  }

  // Gather live property catalog (live rooms table merged with canonical static catalog)
  let catalogRooms = [];
  try {
    if (Array.isArray(window._globalRoomsList) && window._globalRoomsList.length) {
      catalogRooms = window._globalRoomsList;
    } else if (window.sb) {
      const { data: liveRooms } = await sb.from('rooms').select('room_id, unit_no, nickname, property_name').order('unit_no');
      if (Array.isArray(liveRooms) && liveRooms.length) catalogRooms = liveRooms;
    }
  } catch(e) {}
  const mergedPropsMap = new Map();
  (window.CARETAKER_STATIC_PROPERTIES || []).forEach(p => mergedPropsMap.set(normKey(p.room_id), { ...p }));
  (catalogRooms || []).forEach(p => {
    const k = normKey(p.room_id);
    const prev = mergedPropsMap.get(k) || {};
    mergedPropsMap.set(k, {
      room_id: p.room_id,
      nickname: p.nickname || p.property_name || prev.nickname || p.room_id,
      unit_no: p.unit_no || prev.unit_no || '',
      group: prev.group || 'other'
    });
  });
  const allCatalogProps = Array.from(mergedPropsMap.values());

  const selectedBaseRole = isCtRole ? 'caretaker' : (currentRole === 'developer' ? 'developer' : (currentRole === 'owner' || currentRole === 'admin' ? 'owner' : ''));

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };
  modal.innerHTML = `
    <div class="modal-box" style="max-width:520px;max-height:90vh;overflow-y:auto;border-radius:16px;">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <h2 style="margin:0 0 4px;font-size:18px;font-weight:800;color:#0F172A;">🔧 Assign System Role</h2>
      <div class="sub" style="font-size:13px;color:var(--muted);">${escapeHtml(name)}</div>
      
      <div class="form-group" style="margin-top:14px;">
        <label style="font-weight:700;font-size:13px;display:block;margin-bottom:6px;color:#1E293B;">Select System Role *</label>
        <select id="rolePickerSel" style="width:100%;font-size:14px;padding:10px;border:1.5px solid #CBD5E1;border-radius:10px;background:#fff;font-weight:700;color:#0F172A;">
          <option value="">-- Choose Access Level (3 Core Roles) --</option>
          <option value="developer" ${selectedBaseRole === 'developer' ? 'selected' : ''}>🔴 1. Developer (Praveen Singh — Master System Access &amp; Database Delete)</option>
          <option value="owner" ${selectedBaseRole === 'owner' ? 'selected' : ''}>👑 2. Owner (Mr. Firoz Khan &amp; Mr. Shahanshah — Executive Oversight, Financials &amp; Reports)</option>
          <option value="caretaker" ${selectedBaseRole === 'caretaker' ? 'selected' : ''}>🏠 3. Caretaker (Assigned Homestays &amp; Properties Only)</option>
        </select>
      </div>

      <!-- Caretaker Multi-Location & Individual Property Assignment Block -->
      <div id="ctLocGroup" style="display:${selectedBaseRole === 'caretaker' ? 'block' : 'none'};margin-top:12px;padding:12px;background:#F0FDF4;border:1.5px solid #86EFAC;border-radius:12px;">
        <div style="font-weight:800;font-size:13px;color:#166534;margin-bottom:4px;display:flex;align-items:center;gap:6px;">
          <span>📍 Assign Location Group OR Specific Property</span>
        </div>
        <div style="font-size:11.5px;color:#15803D;margin-bottom:10px;line-height:1.4;">
          Poore location group select karein ya neeche se sirf 1 ya specific property tick karein. Caretaker ko bas unhi selected properties ki Calendar, Desk Sheet, Notifications aur Guest ID proof details dikhengi.
        </div>

        <div style="display:flex;flex-direction:column;gap:6px;">
          ${['vikalpkhand', 'visheshkhand', 'madhavkunj', 'khargapur', 'omaxecity', 'indiranagar'].map(locKey => {
            const g = window.CARETAKER_PROPERTY_GROUPS[locKey];
            const isChecked = selectedLocs.includes(locKey) || (locKey === 'madhavkunj' && selectedLocs.includes('madhavkunj_celebrity'));
            return `
              <label style="display:flex;align-items:flex-start;gap:10px;padding:7px 10px;background:#fff;border:1px solid #BBF7D0;border-radius:8px;cursor:pointer;">
                <input type="checkbox" class="ct-loc-cb" value="${locKey}" ${isChecked ? 'checked' : ''} onchange="window.onCaretakerLocationToggle('${locKey}', this.checked)" style="margin-top:3px;transform:scale(1.15);">
                <div>
                  <div style="font-weight:700;font-size:12.5px;color:#0F172A;">${escapeHtml(g.label)}</div>
                  <div style="font-size:11px;color:#64748B;">${(g.roomIds || []).join(', ')} (${(g.roomIds || []).length} ${(g.roomIds || []).length === 1 ? 'Unit' : 'Units'})</div>
                </div>
              </label>
            `;
          }).join('')}
        </div>

        <div style="margin-top:10px;background:#fff;border:1px solid #BBF7D0;border-radius:10px;padding:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;flex-wrap:wrap;">
            <span style="font-weight:800;font-size:12px;color:#166534;">🏠 Individual Property Selection (1 or more)</span>
            <div style="display:flex;gap:6px;">
              <button type="button" onclick="window.toggleAllCaretakerRooms(true)" style="font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:6px;border:1px solid #86EFAC;background:#ECFDF5;color:#065F46;cursor:pointer;">All</button>
              <button type="button" onclick="window.toggleAllCaretakerRooms(false)" style="font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:6px;border:1px solid #FCA5A5;background:#FEF2F2;color:#DC2626;cursor:pointer;">Clear</button>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;max-height:175px;overflow-y:auto;padding-right:2px;">
            ${allCatalogProps.map(r => {
              const isRoomChecked = selectedRoomKeys.has(normKey(r.room_id));
              return `
                <label style="display:flex;align-items:center;gap:6px;padding:5px 7px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:6px;cursor:pointer;font-size:11px;min-width:0;">
                  <input type="checkbox" class="ct-room-cb" value="${escapeHtml(r.room_id)}" data-room-key="${normKey(r.room_id)}" ${isRoomChecked ? 'checked' : ''} onchange="window.syncLocCheckboxesFromRooms()" style="flex-shrink:0;">
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700;color:#0F172A;" title="${escapeHtml(r.nickname)} (${escapeHtml(r.room_id)})">${escapeHtml(r.nickname || r.room_id)} <span style="color:#64748B;font-weight:600;">(${escapeHtml(r.unit_no || r.room_id)})</span></span>
                </label>
              `;
            }).join('')}
          </div>
        </div>

        <div id="ctSummaryBox" style="margin-top:10px;padding:8px 12px;background:#ECFDF5;border:1.5px dashed #059669;border-radius:8px;font-size:12px;font-weight:700;color:#065F46;line-height:1.4;">
          Calculating selected properties...
        </div>
      </div>

      <div style="font-size:12px;color:#4B5563;margin-top:10px;padding:10px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;line-height:1.4;" id="roleDesc">
        Role select karein to see exact permissions and accessible pages.
      </div>

      <button onclick="confirmRolePicker('${userId}','${name.replace(/'/g,"\\'")}',callback_${userId.replace(/-/g,'_')})" style="width:100%;margin-top:14px;background:#10B981;color:#fff;border:none;padding:11px;font-weight:800;border-radius:10px;font-size:14px;cursor:pointer;box-shadow:0 2px 8px rgba(16,185,129,0.3);">
        ✅ Confirm &amp; Apply Role
      </button>
      <div id="rolePickerErr" style="margin-top:8px;"></div>
    </div>`;
  document.body.appendChild(modal);

  window[`callback_${userId.replace(/-/g,'_')}`] = callback;

  window.onCaretakerLocationToggle = function(locKey, isChecked) {
    const grp = window.CARETAKER_PROPERTY_GROUPS?.[locKey];
    if (grp?.roomIds) {
      const grpKeys = new Set(grp.roomIds.map(normKey));
      document.querySelectorAll('.ct-room-cb').forEach(cb => {
        if (grpKeys.has(cb.dataset.roomKey)) cb.checked = isChecked;
      });
    }
    window.syncLocCheckboxesFromRooms();
  };

  window.toggleAllCaretakerRooms = function(checked) {
    document.querySelectorAll('.ct-room-cb').forEach(cb => { cb.checked = checked; });
    window.syncLocCheckboxesFromRooms();
  };

  window.syncLocCheckboxesFromRooms = function() {
    const checkedKeys = new Set(Array.from(document.querySelectorAll('.ct-room-cb:checked')).map(cb => cb.dataset.roomKey));
    document.querySelectorAll('.ct-loc-cb').forEach(locCb => {
      const grp = window.CARETAKER_PROPERTY_GROUPS?.[locCb.value];
      if (!grp?.roomIds?.length) return;
      const allInGroup = grp.roomIds.every(r => checkedKeys.has(normKey(r)));
      locCb.checked = allInGroup;
    });
    window.updateCaretakerSelectionSummary();
  };

  window.updateCaretakerSelectionSummary = function() {
    const checkedRooms = Array.from(document.querySelectorAll('.ct-room-cb:checked'));
    const checkedLocs = Array.from(document.querySelectorAll('.ct-loc-cb:checked')).map(cb => cb.value);
    const summaryBox = document.getElementById('ctSummaryBox');
    if (!summaryBox) return;

    if (!checkedRooms.length) {
      summaryBox.innerHTML = '⚠️ Koi property select nahi hui (Please select at least 1 property or location)';
      summaryBox.style.color = '#DC2626';
      summaryBox.style.borderColor = '#FCA5A5';
      summaryBox.style.background = '#FEF2F2';
      return;
    }

    const roomIds = checkedRooms.map(cb => cb.value);
    const names = checkedLocs.map(k => window.CARETAKER_PROPERTY_GROUPS?.[k]?.shortLabel).filter(Boolean);
    const matchedClusterKeys = new Set();
    checkedLocs.forEach(k => (window.CARETAKER_PROPERTY_GROUPS?.[k]?.roomIds || []).forEach(r => matchedClusterKeys.add(normKey(r))));
    const isExactCluster = checkedLocs.length > 0 && roomIds.length === matchedClusterKeys.size && roomIds.every(r => matchedClusterKeys.has(normKey(r)));

    summaryBox.style.color = '#065F46';
    summaryBox.style.borderColor = '#059669';
    summaryBox.style.background = '#ECFDF5';
    if (isExactCluster) {
      summaryBox.innerHTML = `✅ Selected Location: <strong>${escapeHtml(names.join(' + '))}</strong> (<strong>${roomIds.length} ${roomIds.length === 1 ? 'Property' : 'Properties'}</strong>)`;
    } else {
      summaryBox.innerHTML = `✅ Specific ${roomIds.length === 1 ? 'Property' : 'Properties'} Selected (<strong>${roomIds.length}</strong>): <strong>${escapeHtml(roomIds.join(', '))}</strong>`;
    }
  };

  window.syncLocCheckboxesFromRooms();

  document.getElementById('rolePickerSel').onchange = function() {
    const isCt = this.value === 'caretaker';
    const ctBox = document.getElementById('ctLocGroup');
    if (ctBox) ctBox.style.display = isCt ? 'block' : 'none';
    if (isCt && window.updateCaretakerSelectionSummary) {
      window.updateCaretakerSelectionSummary();
    }

    const desc = {
      developer: '🔴 Developer: Master super-admin privileges (Praveen Singh) including database record deletion, raw queries, user management, and core architecture.',
      owner: '👑 Owner: High-level business oversight (Mr. Firoz Khan & Mr. Shahanshah) with full access to Bookings, Calendar, Properties, Expenses, Financials & Reports.',
      caretaker: '🏠 Caretaker: Assigned properties ONLY. View Calendar, Desk Sheet, Notifications & Guest ID Proofs strictly for assigned homestay(s). Zero access to other properties, revenue, expenses, or admin tools.'
    };
    document.getElementById('roleDesc').textContent = desc[this.value] || 'Role select karein to see permissions.';
  };
}

async function confirmRolePicker(userId, name, callbackFn) {
  const role = document.getElementById('rolePickerSel').value;
  if (!role) {
    document.getElementById('rolePickerErr').innerHTML = '<div class="error" style="color:#DC2626;font-size:12px;font-weight:700;margin-top:4px;">⚠️ Please select a role</div>';
    return;
  }

  let finalRole = role;
  let assignedRoomsStr = '';

  if (role === 'caretaker') {
    const normKey = r => (typeof window.normalizeRoomKey === 'function' ? window.normalizeRoomKey(r) : String(r || '').trim().toUpperCase());
    const checkedRooms = Array.from(document.querySelectorAll('.ct-room-cb:checked')).map(cb => cb.value).filter(Boolean);
    if (!checkedRooms.length) {
      document.getElementById('rolePickerErr').innerHTML = '<div class="error" style="color:#DC2626;font-size:12px;font-weight:700;margin-top:4px;">⚠️ Kam se kam 1 property ya location select karein</div>';
      return;
    }

    const checkedLocs = Array.from(document.querySelectorAll('.ct-loc-cb:checked')).map(cb => cb.value).filter(Boolean);
    const clusterRoomKeys = new Set();
    checkedLocs.forEach(k => (window.CARETAKER_PROPERTY_GROUPS?.[k]?.roomIds || []).forEach(r => clusterRoomKeys.add(normKey(r))));
    const uniqueSelectedKeys = [...new Set(checkedRooms.map(normKey))];
    const isExactClusterMatch = checkedLocs.length > 0 &&
      uniqueSelectedKeys.length === clusterRoomKeys.size &&
      uniqueSelectedKeys.every(k => clusterRoomKeys.has(k));

    if (isExactClusterMatch) {
      finalRole = 'caretaker:' + checkedLocs.join(',');
    } else {
      finalRole = 'caretaker:rooms=' + [...new Set(checkedRooms)].join(',');
    }
    assignedRoomsStr = [...new Set(checkedRooms)].join(',');

    try { await sb.from('profiles').update({ role: finalRole }).eq('user_id', userId); } catch(e) {}

    try {
      const { data: prof } = await sb.from('profiles').select('emp_id').eq('user_id', userId).single();
      if (prof?.emp_id) {
        await sb.from('employees').update({ assigned_rooms: assignedRoomsStr }).eq('emp_id', prof.emp_id);
      }
    } catch(e) {}
  } else {
    try {
      await sb.from('profiles').update({ role: finalRole }).eq('user_id', userId);
    } catch(e) {}
  }

  document.querySelector('.modal-overlay')?.remove();
  if (typeof callbackFn === 'function') callbackFn(finalRole);
}

// ============ APPROVE USER ============
async function approveUser(userId, name) {
  showRolePickerModal(userId, name, async (role) => {
    try {
      const { data: pending } = await sb.from('pending_users').select('*').eq('user_id', userId).single();
      const displayName = name || pending?.full_name || 'User';
      const authProvider = pending?.auth_provider || 'google';

      const { data: existing } = await sb.from('profiles').select('user_id').eq('user_id', userId).single();

      if (existing) {
        await sb.from('profiles').update({ role, display_name: displayName, is_approved: true, auth_provider: authProvider }).eq('user_id', userId);
      } else {
        await sb.from('profiles').insert({ user_id: userId, role, display_name: displayName, is_approved: true, auth_provider: authProvider });
      }

      await sb.from('pending_users').update({ status: 'Approved' }).eq('user_id', userId);
      fsn.success('Success', `✅ ${displayName} approved as ${role}`);
      renderUserManagement();
    } catch (err) {
      fsn.error('Error', '❌ Approve failed: ' + (err.message || err));
    }
  });
}

// ============ CHANGE USER ROLE ============
async function changeUserRole(userId, name) {
  showRolePickerModal(userId, name, async (role) => {
    try {
      const { error: updErr } = await sb.from('profiles').update({ role }).eq('user_id', userId);
      if (updErr) { fsn.error('Role Change Failed', updErr.message); return; }
      fsn.success('Success', `✅ Role updated to ${role}`);
      renderUserManagement();
    } catch (err) {
      fsn.error('Error', '❌ Role change failed: ' + (err.message || err));
    }
  });
}

// ============ TOGGLE ACTIVE / SUSPEND ============
window.toggleUserActive = async function(userId, isCurrentlyApproved, name) {
  if (userId === SESSION.userId) {
    if (window.fsn) fsn.warning('Cannot Suspend', 'You cannot suspend your own account.');
    else alert('You cannot suspend your own account.');
    return;
  }
  const newStatus = !isCurrentlyApproved;
  const actionText = newStatus ? 'Activate & restore access for' : 'Suspend login access for';
  if (!confirm(`${actionText} "${name}"?`)) return;

  try {
    // When suspending: also set role to 'suspended' as double-lock security
    // When activating: restore role only if it was 'suspended' (don't override a real role)
    let updatePayload = { is_approved: newStatus };
    if (!newStatus) {
      // Suspending — force role to 'suspended' so double-lock in auth blocks them
      updatePayload.role = 'suspended';
    } else {
      // Re-activating — clear suspended role back to 'staff' (admin can then set proper role)
      const { data: curProfile } = await sb.from('profiles').select('role').eq('user_id', userId).single();
      if (curProfile?.role === 'suspended') updatePayload.role = 'staff';
    }
    const { error } = await sb.from('profiles').update(updatePayload).eq('user_id', userId);
    if (error) throw error;
    if (window.fsn) fsn.success('Status Updated', `✅ ${name} is now ${newStatus ? 'Active' : 'Suspended'}`);
    renderUserManagement();
  } catch(err) {
    if (window.fsn) fsn.error('Error', err.message);
  }
};

async function rejectUser(userId) {
  if (!confirm('Reject this access request?')) return;
  await sb.from('pending_users').update({ status: 'Rejected' }).eq('user_id', userId);
  await sb.from('profiles').update({ is_approved: false }).eq('user_id', userId);
  renderUserManagement();
}

async function deleteUser(userId, name) {
  if (window.canDelete && !window.canDelete()) { fsn.error('Denied', 'Only Super Admin / Developer can delete users'); return; }
  if (!confirm(`Delete user "${name}"?\n\nProfile + pending entry delete hogi. Auth user remain karega.`)) return;
  try {
    const { error: delErr } = await sb.from('profiles').delete().eq('user_id', userId);
    if (delErr) { fsn.error('Delete Failed', delErr.message); return; }
    await sb.from('pending_users').delete().eq('user_id', userId);
    fsn.success('Success', `✅ ${name} deleted`);
    renderUserManagement();
  } catch (err) {
    fsn.error('Error', '❌ Delete failed: ' + (err.message || err));
  }
}


// ============ FINANCIAL GOOGLE SHEET ============
function renderFinancialSheet() {
  const sheetUrl = 'https://docs.google.com/spreadsheets/d/1eOwfIghwul5W-JObh7SRkA1_xFy97CxUJmsO8b6K3K8/edit?usp=sharing';
  const embedUrl = 'https://docs.google.com/spreadsheets/d/1eOwfIghwul5W-JObh7SRkA1_xFy97CxUJmsO8b6K3K8/preview';

  renderShell(`
    <div class="card">
      <h1>📈 Financial Sheet</h1>
      <div class="sub">Live Google Sheet — internal financial records</div>
      <div class="btn-row" style="margin-top:8px;">
        <a href="${sheetUrl}" target="_blank" class="btn-sm">🔗 Open in Google Sheets</a>
      </div>
    </div>

    <div class="card" style="padding:0;overflow:hidden;">
      <iframe
        src="${embedUrl}"
        style="width:100%;height:80vh;border:none;display:block;"
        allowfullscreen>
      </iframe>
    </div>
  `, 'financial-sheet');
}
// ============ START ============
init();

// ============ APP SETTINGS ============
// ============ APP SETTINGS ============
window._settingsActiveTab = window._settingsActiveTab || 'brand';

window.setSettingsTab = function(tabId) {
  window._settingsActiveTab = tabId;
  document.querySelectorAll('.settings-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-tab') === tabId);
  });
  document.querySelectorAll('.settings-tab-content').forEach(panel => {
    panel.style.display = panel.getAttribute('data-tab') === tabId ? 'block' : 'none';
  });
};

window.handleSettingsNotifToggle = async function(key, checked) {
  const statusEl = document.getElementById('notifSaveSyncBadge');
  if (statusEl) {
    statusEl.className = 'tuhh-status-pill tuhh-status-pill--warn';
    statusEl.textContent = 'Saving preference...';
  }
  try {
    if (window.notifSettings && typeof window.notifSettings.get === 'function') {
      const next = { ...window.notifSettings.get(), [key]: !!checked, updatedAt: new Date().toISOString() };
      await window.notifSettings.save(next);
      if (key === 'master' || key === 'push') {
        const disabledAll = (next.master === false || next.push === false);
        document.querySelectorAll('[data-notif-cat-toggle]').forEach(el => {
          el.style.opacity = next.master === false ? '0.5' : '1';
        });
        if (disabledAll && window.notifSettings.syncServiceWorkerSubscription) {
          await window.notifSettings.syncServiceWorkerSubscription(next);
        } else if (!disabledAll && window.notifications?.syncWebPush && Notification?.permission === 'granted') {
          window.notifications.syncWebPush(false);
        }
      }
    }
    if (statusEl) {
      statusEl.className = 'tuhh-status-pill tuhh-status-pill--ok';
      statusEl.textContent = window.sb ? '✓ Saved & Cloud Synced' : '✓ Saved Locally';
    }
  } catch (err) {
    if (statusEl) {
      statusEl.className = 'tuhh-status-pill tuhh-status-pill--danger';
      statusEl.textContent = 'Error saving preference';
    }
  }
};

window.saveAllSettingsNotifsNow = async function() {
  const cur = window.notifSettings ? window.notifSettings.get() : {};
  await window.handleSettingsNotifToggle('master', cur.master !== false);
  if (window.fsn) fsn.success('Preferences Synced', 'Notification preferences saved across your account.');
};


// Airbnb date-block toggle: owner/admin only. Default OFF.
// Dates go to Airbnb only when global AND that property toggle are ON.
window._airbnbBlockCfg = { global: false, rooms: {} };
window.handleAirbnbBlockCalendarToggle = async function(roomId, checked) {
  const cfg = window._airbnbBlockCfg || { global:false, rooms:{} };
  cfg.rooms = cfg.rooms || {};
  if (checked) { cfg.global = true; cfg.rooms[roomId] = true; window._airbnbBlockCfg = cfg; }
  return window.handleAirbnbBlockToggle('room', roomId, checked);
};
window.handleAirbnbBlockToggle = async function(scope, roomId, checked) {
  const role = (window.SESSION && SESSION.role) || '';
  if (!['owner','admin','developer'].includes(role)) {
    if (window.fsn) fsn.error('Sirf Owner/Admin', 'Ye toggle sirf owner/admin badal sakta hai.');
    renderSettings(); return;
  }
  const cfg = window._airbnbBlockCfg || { global:false, rooms:{} };
  cfg.rooms = cfg.rooms || {};
  if (scope === 'global') cfg.global = !!checked; else cfg.rooms[roomId] = !!checked;
  window._airbnbBlockCfg = cfg;
  document.querySelectorAll('[data-airbnb-block-wrap] input[data-airbnb-block-room]').forEach(el => { el.checked = !!(cfg.global && cfg.rooms[el.getAttribute('data-airbnb-block-room')]); });
  document.querySelectorAll('[data-airbnb-block-wrap]').forEach(el => { el.classList.toggle('is-on', !!(cfg.global && cfg.rooms[el.getAttribute('data-airbnb-block-wrap')])); });
  document.querySelectorAll('[data-airbnb-settings-wrap]').forEach(el => { const k = el.getAttribute('data-airbnb-settings-wrap'); el.classList.toggle('is-on', k === 'global' ? !!cfg.global : !!(cfg.global && cfg.rooms[k])); });
  const badge = document.getElementById('airbnbBlockSaveBadge');
  if (badge) badge.textContent = 'Saving...';
  try {
    const { error } = await sb.from('app_settings').upsert({
      key: 'airbnb_date_block_toggle',
      value: JSON.stringify(cfg),
      description: 'Airbnb date block toggle (global + per property). Default OFF.'
    }, { onConflict: 'key' });
    if (error) throw error;
    if (badge) badge.textContent = '✓ Saved';
    if (window.fsn) fsn.success('Airbnb Date Block', checked ? 'ON ho gaya — Airbnb sync ke baad date block hogi.' : 'OFF ho gaya — Airbnb sync ke baad block dates hat jayengi.');
  } catch (e) {
    if (badge) badge.textContent = 'Error saving';
    if (window.fsn) fsn.error('Save nahi hua', String(e.message || e));
  }
};

// Push notification master toggle: owner/admin only. Default ON.
// OFF karne par kisi staff ko push notification nahi jayegi (server check karta hai).
window._pushMasterOn = true;
window.handlePushMasterToggle = async function(checked) {
  const role = (window.SESSION && SESSION.role) || '';
  if (!['owner','admin','developer'].includes(role)) {
    if (window.fsn) fsn.error('Sirf Owner/Admin', 'Ye toggle sirf owner/admin badal sakta hai.');
    renderSettings(); return;
  }
  window._pushMasterOn = !!checked;
  document.querySelectorAll('[data-push-master-wrap]').forEach(el => el.classList.toggle('is-on', !!checked));
  const badge = document.getElementById('pushMasterSaveBadge');
  if (badge) badge.textContent = 'Saving...';
  try {
    const { error } = await sb.from('app_settings').upsert({
      key: 'push_master_toggle',
      value: JSON.stringify({ enabled: !!checked }),
      description: 'Push notification master toggle (sab staff). Default ON. OFF par kisi ko push nahi jayegi.'
    }, { onConflict: 'key' });
    if (error) throw error;
    if (badge) badge.textContent = '✓ Saved';
    if (window.fsn) fsn.success('Notification Toggle', checked ? 'ON ho gaya — sab staff ko notification jayegi.' : 'OFF ho gaya — ab kisi staff ko notification nahi jayegi.');
  } catch (e) {
    if (badge) badge.textContent = 'Error saving';
    if (window.fsn) fsn.error('Save nahi hua', String(e.message || e));
  }
};

async function renderSettings() {
  renderShell(`<div class="loading">Loading settings...</div>`, 'settings');

  // Non-blocking background sync from cloud so Settings opens instantaneously offline or online
  if (window.notifSettings && typeof window.notifSettings.syncFromServer === 'function') {
    window.notifSettings.syncFromServer().catch(() => {});
  }

  let rawSettings = [];
  try {
    const res = await sb.from('app_settings').select('*').order('key');
    rawSettings = res?.data || [];
  } catch (e) { rawSettings = []; }
  const settings = rawSettings;
  const setMap = {};
  // Airbnb date-block toggle state + rooms (default OFF)
  let airbnbBlockCfg = { global: false, rooms: {} };
  try {
    const row = (rawSettings || []).find(x => x.key === 'airbnb_date_block_toggle');
    if (row && row.value) { const parsed = typeof row.value === 'string' ? JSON.parse(row.value) : row.value; if (parsed) airbnbBlockCfg = { global: parsed.global === true, rooms: parsed.rooms || {} }; }
  } catch (e) {}
  window._airbnbBlockCfg = airbnbBlockCfg;
  let airbnbBlockRooms = [];
  try {
    const rr = await sb.from('rooms').select('room_id, unit_no, nickname, property_name').order('unit_no');
    airbnbBlockRooms = rr?.data || [];
  } catch (e) { airbnbBlockRooms = window._allRoomsCache || []; }
  const canAirbnbToggle = ['owner','admin','developer'].includes((window.SESSION && SESSION.role) || '');
  // Push master toggle state (default ON)
  let pushMasterOn = true;
  try {
    const prow = (rawSettings || []).find(x => x.key === 'push_master_toggle');
    if (prow && prow.value) { const pp = typeof prow.value === 'string' ? JSON.parse(prow.value) : prow.value; if (pp && pp.enabled === false) pushMasterOn = false; }
  } catch (e) {}
  window._pushMasterOn = pushMasterOn;


  // Non-destructive normalization (no auto-writes during read)
  settings.forEach(s => {
    let val = s.value;
    if (s.key === 'brand_name' && (!val || val.toUpperCase().includes('HOME STAY') || val.trim().toLowerCase() === 'the unique haven')) {
      val = 'The Unique Haven Homes';
    }
    if (s.key === 'website_url' && (!val || val.includes('theuniquehaven.com'))) {
      val = 'https://uniquehavenhomesstay.com';
    }
    if (s.key === 'google_review_link' && val && val.includes('YOUR_GOOGLE_ID')) {
      val = '';
    }
    if (s.key === 'checkin_time' && (val === '2:00 PM' || !val)) {
      val = '1:00 PM';
    }
    if (s.key === 'checkout_time' && !val) {
      val = '11:00 AM';
    }
    if (s.key === 'registered_office_map_link' && (!val || val.includes('26.897965'))) {
      val = 'https://maps.app.goo.gl/8KWwtV4m2SuKoK7Y9';
    }
    setMap[s.key] = val;
  });

  if (!setMap['brand_name']) setMap['brand_name'] = 'The Unique Haven Homes';
  if (!setMap['website_url']) setMap['website_url'] = 'https://uniquehavenhomesstay.com';
  if (!setMap['owner_phone_1']) setMap['owner_phone_1'] = '9450055554';
  if (!setMap['owner_phone_2']) setMap['owner_phone_2'] = '8299600709';
  if (!setMap['manager_phone']) setMap['manager_phone'] = '9194109911';
  if (!setMap['checkin_time']) setMap['checkin_time'] = '1:00 PM';
  if (!setMap['checkout_time']) setMap['checkout_time'] = '11:00 AM';
  if (!setMap['registered_office_map_link']) setMap['registered_office_map_link'] = 'https://maps.app.goo.gl/8KWwtV4m2SuKoK7Y9';
  if (!setMap['google_review_link']) setMap['google_review_link'] = 'https://g.page/r/CULu3L6UlTelEBM/review';

  const activeTab = window._settingsActiveTab || 'brand';
  const permState = (typeof Notification !== 'undefined') ? Notification.permission : 'unsupported';
  const permPill = permState === 'granted'
    ? '<span class="tuhh-status-pill tuhh-status-pill--ok">● Browser Push Allowed</span>'
    : (permState === 'denied'
        ? '<span class="tuhh-status-pill tuhh-status-pill--danger">✕ Blocked in Browser Settings</span>'
        : (permState === 'default'
            ? '<span class="tuhh-status-pill tuhh-status-pill--warn">○ Permission Not Enabled</span>'
            : '<span class="tuhh-status-pill tuhh-status-pill--warn">Browser Unsupported</span>'));
  const curPrefs = (window.notifSettings && typeof window.notifSettings.get === 'function')
    ? window.notifSettings.get()
    : { master: true, push: true, inApp: true, booking: true, payment: true, checkin: true, checkout: true, task: true, hr: true, maintenance: true, whatsapp: true, system: true, sound: true, vibrate: true };
  const roleCategories = (window.notifSettings && typeof window.notifSettings.getCategoriesForRole === 'function')
    ? window.notifSettings.getCategoriesForRole(SESSION.role)
    : [
        { key: 'booking', label: 'Bookings & Website Approvals', desc: 'New stays, website booking requests & cancellations' },
        { key: 'payment', label: 'Payments & Settlements', desc: 'Direct UPI receipts, advance collections & dues' },
        { key: 'checkin', label: 'Guest Check-ins', desc: 'Live check-in confirmations & arrival updates' },
        { key: 'checkout', label: 'Guest Check-outs', desc: 'Departure alerts & housekeeping turnover signals' },
        { key: 'task', label: 'Tasks & Housekeeping', desc: 'Assigned property tasks, cleaning & room turnovers' },
        { key: 'hr', label: 'Staff Attendance & HR', desc: 'Shift attendance, advances, petrol & payroll alerts' },
        { key: 'maintenance', label: 'Property Maintenance', desc: 'Repair tickets, AC/plumbing issues & vendor assignments' },
        { key: 'whatsapp', label: 'WhatsApp Leads & Messages', desc: 'Incoming WhatsApp inquiries, calls & concierge escalations' },
        { key: 'system', label: 'System & Overdue Reminders', desc: 'Payment reminders, iCal sync alerts & shift handovers' }
      ];

  const compactOn = typeof window.isCompactListMode === 'function' ? window.isCompactListMode() : false;

  renderShell(`
    <div class="tuhh-app-page-topbar">
      <button type="button" class="tuhh-back-circle-btn" onclick="window.crmGoBack ? window.crmGoBack() : navigate('menu')" title="Go Back" aria-label="Back">
        <i class="ti ti-chevron-left"></i>
      </button>
      <div class="tuhh-app-topbar-title">Settings</div>
      <button type="button" class="tuhh-topbar-pill-btn" onclick="navigate('menu')">
        <i class="ti ti-user-circle"></i> Profile
      </button>
    </div>

    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div>
          <h1 style="margin:0;font-size:21px;">⚙️ Settings &amp; Workspace Preferences</h1>
          <div class="sub">Brand identity, notification rules, display density &amp; system configuration</div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <button class="btn-sm outline" onclick="renderSettings()">🔄 Refresh</button>
        </div>
      </div>

      <!-- Settings Navigation Tabs -->
      <div class="settings-nav" style="margin-top:16px;">
        <button type="button" class="settings-tab-btn ${activeTab === 'brand' ? 'active' : ''}" data-tab="brand" onclick="window.setSettingsTab('brand')">
          🏢 Brand &amp; Contacts
        </button>
        <button type="button" class="settings-tab-btn ${activeTab === 'alerts' ? 'active' : ''}" data-tab="alerts" onclick="window.setSettingsTab('alerts')">
          🔔 Notifications &amp; Push
        </button>
        <button type="button" class="settings-tab-btn ${activeTab === 'themes' ? 'active' : ''}" data-tab="themes" onclick="window.setSettingsTab('themes')">
          ✨ Display &amp; Layout
        </button>
        <button type="button" class="settings-tab-btn ${activeTab === 'all' ? 'active' : ''}" data-tab="all" onclick="window.setSettingsTab('all')">
          🔧 System Keys (${(settings||[]).filter(x => !String(x.key).startsWith('notif_prefs_')).length})
        </button>
        <button type="button" class="settings-tab-btn ${activeTab === 'airbnb-block' ? 'active' : ''}" data-tab="airbnb-block" onclick="window.setSettingsTab('airbnb-block')">
          📅 Airbnb Date Block
        </button>
        <button type="button" class="settings-tab-btn ${activeTab === 'cache' ? 'active' : ''}" data-tab="cache" onclick="window.setSettingsTab('cache')">
          💾 System &amp; Cache
        </button>
      </div>
    </div>

    <!-- TAB 1: DISPLAY & LAYOUT -->
    <div class="settings-tab-content" data-tab="themes" style="display:${activeTab === 'themes' ? 'block' : 'none'};">
      <div class="card">
        <div class="section-title">✨ Workspace Theme &amp; Density</div>
        <div style="font-size:13px;color:var(--tuhh-muted);margin:6px 0 16px;line-height:1.5;">
          TUHH Operations System B uses a unified high-contrast light surface paired with Royal Burgundy primary actions for crisp legibility across desktop and mobile.
        </div>
        <div class="tuhh-notif-panel-card">
          <div class="tuhh-notif-row" onclick="const next=!window.isCompactListMode?.();window.toggleCompactListMode?.();document.getElementById('settingsCompactToggle').checked=next;">
            <div>
              <div class="tuhh-notif-row-title">Compact List Density</div>
              <div class="tuhh-notif-row-desc">Reduces row height across Bookings, Properties, and Ledger tables for higher information density.</div>
            </div>
            <input type="checkbox" id="settingsCompactToggle" class="tuhh-switch-input" ${compactOn ? 'checked' : ''} onclick="event.stopPropagation();window.toggleCompactListMode?.();" />
          </div>
        </div>
      </div>
    </div>

    <!-- TAB 2: BRAND & CONTACTS -->
    <div class="settings-tab-content" data-tab="brand" style="display:${activeTab === 'brand' ? 'block' : 'none'};">
      <div class="card">
        <div class="section-title">🏢 Brand Identity & WhatsApp Fallbacks</div>
        <div style="font-size:12px;color:var(--muted);margin-bottom:16px;">
          These details are automatically placed in booking confirmation vouchers, invoices, and guest WhatsApp messages.
        </div>

        <div class="form-grid">
          <div class="form-group">
            <label>Brand Name</label>
            <input type="text" id="brand_brand_name" value="${(setMap['brand_name'] || 'The Unique Haven Homes').replace(/"/g, '&quot;')}" placeholder="e.g. The Unique Haven Homes" />
            <small style="color:var(--muted);">Official brand name used in vouchers, receipts &amp; WhatsApp</small>
          </div>
          <div class="form-group">
            <label>Website URL</label>
            <input type="text" id="brand_website_url" value="${(setMap['website_url'] || 'https://uniquehavenhomesstay.com').replace(/"/g, '&quot;')}" placeholder="https://uniquehavenhomesstay.com" />
            <small style="color:var(--muted);">Public live website address included in messages</small>
          </div>
        </div>

        <div class="form-grid" style="margin-top:10px;">
          <div class="form-group">
            <label>Co-Founder &amp; Owner Phone (Mr. Shahanshah)</label>
            <input type="text" id="brand_owner_phone_1" value="${(setMap['owner_phone_1'] || '9450055554').replace(/"/g, '&quot;')}" placeholder="9450055554" />
            <small style="color:var(--muted);">Director escalation &amp; primary owner contact</small>
          </div>
          <div class="form-group">
            <label>Co-Founder &amp; Owner Phone (Mr. Firoz Khan)</label>
            <input type="text" id="brand_owner_phone_2" value="${(setMap['owner_phone_2'] || '8299600709').replace(/"/g, '&quot;')}" placeholder="8299600709" />
            <small style="color:var(--muted);">Director escalation &amp; secondary owner contact</small>
          </div>
        </div>

        <div class="form-grid" style="margin-top:10px;">
          <div class="form-group">
            <label>Manager Phone (Praveen Singh)</label>
            <input type="text" id="brand_manager_phone" value="${(setMap['manager_phone'] || '9194109911').replace(/"/g, '&quot;')}" placeholder="9194109911" />
            <small style="color:var(--muted);">24/7 on-ground guest assistance, caretaking supervisor &amp; bookings</small>
          </div>
          <div class="form-group">
            <label>Default Check-in / Check-out Times</label>
            <div style="display:flex;gap:8px;">
              <input type="text" id="brand_checkin_time" value="${(setMap['checkin_time'] || '1:00 PM').replace(/"/g, '&quot;')}" placeholder="1:00 PM" style="flex:1;" />
              <input type="text" id="brand_checkout_time" value="${(setMap['checkout_time'] || '11:00 AM').replace(/"/g, '&quot;')}" placeholder="11:00 AM" style="flex:1;" />
            </div>
            <small style="color:var(--muted);">Check-in from 1:00 PM &bull; Check-out strictly by 11:00 AM</small>
          </div>
        </div>

        <!-- Registered Company Profile & Address Card -->
        <div style="background:var(--bg-tertiary);border:1px solid var(--border);border-radius:10px;padding:14px;margin-bottom:16px;">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;flex-wrap:wrap;gap:6px;">
            <div style="font-weight:800;font-size:13px;color:var(--text);display:flex;align-items:center;gap:6px;">
              <span>🏛️</span> Registered Corporate Profile &amp; Verified Google Listing
            </div>
            <div style="display:flex;gap:6px;align-items:center;">
              <span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:10px;background:#10B981;color:#fff;">Verified ROC</span>
              <span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:10px;background:#1A73E8;color:#fff;">Google Verified ✓</span>
            </div>
          </div>
          <div style="font-size:12px;color:var(--text);font-weight:700;">THE UNIQUE HAVEN HOMES PRIVATE LIMITED</div>
          <div style="font-size:11.5px;color:var(--muted);margin-top:2px;line-height:1.45;">
            <strong>CIN:</strong> U55101UP2026PTC244637 &bull; <strong>ROC:</strong> Kanpur &bull; <strong>GMB Shop Code:</strong> 09686472802751271859<br>
            <strong>Registered Office:</strong> Plot No. 39 &amp; 40, Radhikapuri Colony, Takrohi, Indira Nagar, Lucknow, UP - 226016
          </div>
          <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
            <button type="button" class="btn-sm" style="background:#3A071E;color:#fff;font-weight:700;display:inline-flex;align-items:center;gap:6px;" onclick="if(window.openTUHHBrandKitModal) window.openTUHHBrandKitModal('logos');">
              <i class="ti ti-download"></i> Logos, Letterhead &amp; Visiting Card
            </button>
            <a href="review.html" target="_blank" class="btn-sm" style="background:#F59E0B;color:#fff;text-decoration:none;display:inline-flex;align-items:center;gap:4px;font-weight:700;">
              ⭐ Open Public Review Portal
            </a>
            <a href="https://maps.app.goo.gl/8KWwtV4m2SuKoK7Y9" target="_blank" rel="noopener" class="btn-sm" style="background:#1A73E8;color:#fff;text-decoration:none;display:inline-flex;align-items:center;gap:4px;font-weight:700;">
              📍 Verified Google Maps
            </a>
            <a href="https://business.google.com/locations" target="_blank" rel="noopener" class="btn-sm outline" style="text-decoration:none;display:inline-flex;align-items:center;gap:4px;">
              🏢 Manage Google Business
            </a>
            <button type="button" class="btn-sm" style="background:#D97706;color:#fff;font-weight:700;display:inline-flex;align-items:center;gap:5px;" onclick="if(window.openTUHHBrandKitModal) window.openTUHHBrandKitModal('gmb');">
              📋 GMB Profile Copy-Paste &amp; QR Standee
            </button>
          </div>
        </div>

        <div class="form-group" style="margin-top:10px;">
          <label>⭐ Airbnb Review Link</label>
          <input type="text" id="brand_airbnb_review_link" value="${(setMap['airbnb_review_link'] || '').replace(/"/g, '&quot;')}" placeholder="https://airbnb.com/..." />
          <small style="color:var(--muted);">Auto sent in checkout WhatsApp message for Online-Airbnb guests</small>
        </div>

        <div class="form-group" style="margin-top:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <label style="margin:0;">📍 Verified Google Business Profile Maps Link</label>
            <button type="button" class="btn-sm" style="background:#3A071E;color:#fff;padding:3px 10px;font-size:11px;font-weight:700;" onclick="captureCurrentLocationForOffice()">
              📍 Capture My GPS Location
            </button>
          </div>
          <input type="text" id="brand_registered_office_map_link" value="${(setMap['registered_office_map_link'] || 'https://maps.app.goo.gl/8KWwtV4m2SuKoK7Y9').replace(/"/g, '&quot;')}" placeholder="https://maps.app.goo.gl/8KWwtV4m2SuKoK7Y9" />
          <small style="color:var(--muted);">Verified GMB Place Link (CID: 11905148606067043906 · Plot 39 &amp; 40 Radhikapuri Takrohi, Lucknow).</small>
        </div>

        <div class="form-group">
          <label>🌟 Google Business Review Short Link</label>
          <input type="text" id="brand_google_review_link" value="${(setMap['google_review_link'] || 'https://g.page/r/CULu3L6UlTelEBM/review').replace(/"/g, '&quot;')}" placeholder="https://g.page/r/CULu3L6UlTelEBM/review" />
          <small style="color:var(--muted);">Verified Google Business Profile Ask for reviews link (defaults to <code>https://g.page/r/CULu3L6UlTelEBM/review</code>).</small>
        </div>

        <button onclick="saveBrandSettingsGroup()" class="green-btn" style="padding:12px 24px;font-weight:700;margin-top:12px;">
          💾 Save Brand Details
        </button>
      </div>
    </div>

    <!-- TAB 3: ALERTS & PUSH NOTIFICATION CENTER (Phase 4 Enforced) -->
    <div class="settings-tab-content" data-tab="alerts" style="display:${activeTab === 'alerts' ? 'block' : 'none'};">
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;margin-bottom:14px;">
          <div>
            <div class="section-title" style="margin:0;">🔔 Centralized Notification Management</div>
            <div style="font-size:12.5px;color:var(--tuhh-muted);margin-top:4px;">
              Enforces real-time toasts, harmonic audio chimes, vibration, and background push alerts across signed-in devices.
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${permPill}
            <span id="notifSaveSyncBadge" class="tuhh-status-pill tuhh-status-pill--ok">✓ Cloud Sync Ready</span>
          </div>
        </div>

        ${canAirbnbToggle ? `
        <!-- Owner Push Master Toggle (sab staff) -->
        <div class="tuhh-notif-panel-card" style="margin-bottom:14px;">
          <div class="tuhh-notif-row">
            <div>
              <div class="tuhh-notif-row-title">🔔 Notification ON/OFF — Sab Staff Ke Liye (Sirf Owner/Admin)</div>
              <div class="tuhh-notif-row-desc">OFF karne par kisi staff ko push notification nahi jayegi. Kaam ho jaye to wapas ON kar dena, phir proper sab notification jayegi. <span id="pushMasterSaveBadge" style="font-weight:700;"></span></div>
            </div>
            <label class="airbnb-block-toggle ${pushMasterOn ? 'is-on' : ''}" data-push-master-wrap="1"><span class="abt-text">Notification</span><span class="abt-side abt-side-off">OFF</span><input type="checkbox" ${pushMasterOn ? 'checked' : ''} onchange="window.handlePushMasterToggle(this.checked)" /><span class="abt-side abt-side-on">ON</span></label>
          </div>
        </div>` : ''}

        <!-- Master Toggle & Permission Bar -->
        <div class="tuhh-notif-panel-card" style="background:var(--tuhh-surface-subtle);margin-bottom:14px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <label style="display:flex;align-items:center;gap:12px;cursor:pointer;flex:1 1 200px;min-width:0;">
              <input type="checkbox" class="tuhh-switch-input" id="notifMasterSwitch" ${curPrefs.master !== false ? 'checked' : ''} onchange="window.handleSettingsNotifToggle('master', this.checked)" />
              <div>
                <div class="tuhh-notif-row-title">Enable All CRM Notifications</div>
                <div class="tuhh-notif-row-desc">Master control for in-app alerts, sounds, haptics, and background Web Push.</div>
              </div>
            </label>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn-sm" style="background:var(--tuhh-brand);color:#fff;border:none;" onclick="window.notifications && window.notifications.requestPushPermission()">
                ${permState === 'granted' ? '↻ Refresh This Device' : '🔔 Enable Notifications'}
              </button>
              <button type="button" class="btn-sm outline" onclick="window.notifications && window.notifications.testSound('booking')">
                🔊 Alert Sound
              </button>
              <button type="button" class="btn-sm outline" onclick="window.notifications && window.notifications.testBgPush()">
                📲 Sample Notification
              </button>
            </div>
          </div>
          ${permState === 'denied' ? `
            <div style="margin-top:12px;padding:10px 12px;background:#FEF2F2;border:1px solid #FECACA;border-radius:8px;font-size:12px;color:#991B1B;line-height:1.45;">
              <strong>Browser Notifications Blocked:</strong> Chrome / Safari cannot show system push notifications until you click the Lock / Site Settings icon in your address bar and change <em>Notifications → Allow</em>, then reload.
            </div>
          ` : ''}
        </div>

        <div class="tuhh-notif-center-grid">
          <!-- Delivery Channels & Feedback -->
          <div class="tuhh-notif-panel-card">
            <h3>Delivery Channels &amp; Feedback</h3>
            <div style="font-size:12px;color:var(--tuhh-muted);margin-bottom:8px;">Control how alerts reach this browser and mobile PWA.</div>
            <label class="tuhh-notif-row">
              <div>
                <div class="tuhh-notif-row-title">In-App Toasts &amp; Bell Feed</div>
                <div class="tuhh-notif-row-desc">Floating alerts and unread badge while CRM is open</div>
              </div>
              <input type="checkbox" class="tuhh-switch-input" ${curPrefs.inApp !== false ? 'checked' : ''} onchange="window.handleSettingsNotifToggle('inApp', this.checked)" />
            </label>
            <label class="tuhh-notif-row">
              <div>
                <div class="tuhh-notif-row-title">Background Web Push</div>
                <div class="tuhh-notif-row-desc">System alerts when app or tab is minimized or closed</div>
              </div>
              <input type="checkbox" class="tuhh-switch-input" ${curPrefs.push !== false ? 'checked' : ''} onchange="window.handleSettingsNotifToggle('push', this.checked)" />
            </label>
            <label class="tuhh-notif-row">
              <div>
                <div class="tuhh-notif-row-title">Harmonic Alert Sound</div>
                <div class="tuhh-notif-row-desc">Chime tones for bookings, payments &amp; arrivals</div>
              </div>
              <input type="checkbox" class="tuhh-switch-input" ${curPrefs.sound !== false ? 'checked' : ''} onchange="window.handleSettingsNotifToggle('sound', this.checked)" />
            </label>
            <label class="tuhh-notif-row">
              <div>
                <div class="tuhh-notif-row-title">Mobile Vibration</div>
                <div class="tuhh-notif-row-desc">Haptic feedback pulse on supported phones</div>
              </div>
              <input type="checkbox" class="tuhh-switch-input" ${curPrefs.vibrate !== false ? 'checked' : ''} onchange="window.handleSettingsNotifToggle('vibrate', this.checked)" />
            </label>
          </div>

          <!-- Category-Level Controls (Role-Scoped) -->
          <div class="tuhh-notif-panel-card" data-notif-cat-toggle style="opacity:${curPrefs.master === false ? '0.55' : '1'};">
            <h3>Notification Categories (${escapeHtml(String(SESSION.role || '').toUpperCase())})</h3>
            <div style="font-size:12px;color:var(--tuhh-muted);margin-bottom:8px;">Enable or mute specific operational event types.</div>
            ${roleCategories.map(cat => `
              <label class="tuhh-notif-row">
                <div>
                  <div class="tuhh-notif-row-title">${escapeHtml(cat.label)}</div>
                  <div class="tuhh-notif-row-desc">${escapeHtml(cat.desc)}</div>
                </div>
                <input type="checkbox" class="tuhh-switch-input" ${curPrefs[cat.key] !== false ? 'checked' : ''} onchange="window.handleSettingsNotifToggle('${cat.key}', this.checked)" />
              </label>
            `).join('')}
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-top:16px;padding-top:14px;border-top:1px solid var(--tuhh-border);">
          <div style="font-size:12px;color:var(--tuhh-muted);">Changes auto-save immediately to local storage, Service Worker cache, and your Supabase user settings key.</div>
          <button type="button" class="btn-sm" style="background:var(--tuhh-brand);color:#fff;border:none;" onclick="window.saveAllSettingsNotifsNow()">💾 Save &amp; Sync Across Devices</button>
        </div>
      </div>
    </div>

    <!-- TAB 4: ALL SYSTEM KEYS -->
    <div class="settings-tab-content" data-tab="all" style="display:${activeTab === 'all' ? 'block' : 'none'};">
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <div class="section-title" style="margin:0;">🔧 All Key-Value Settings</div>
          <input type="text" id="settingsSearchInput" placeholder="🔍 Search key..." onkeyup="filterSettingsTable()" style="max-width:240px;padding:6px 10px;font-size:12px;" />
        </div>

        <div class="table-wrap"><table>
          <thead><tr>
            <th style="width:200px;">Key</th>
            <th>Value</th>
            <th>Description</th>
            <th style="width:100px;text-align:center;">Action</th>
          </tr></thead>
          <tbody id="settingsTableBody">
            ${(settings || []).filter(s => !String(s.key).startsWith('notif_prefs_')).map(s => `
              <tr class="setting-row" data-key="${s.key.toLowerCase()}">
                <td><strong style="color:var(--text);">${s.key}</strong></td>
                <td>
                  <input type="text" id="set_${s.key}" value="${(s.value || '').replace(/"/g, '&quot;')}"
                    style="width:100%;font-size:12px;padding:6px 8px;" />
                </td>
                <td style="font-size:12px;color:var(--muted);">${s.description || '-'}</td>
                <td style="text-align:center;">
                  <button class="btn-sm green-btn" onclick="saveSetting('${s.key}')">💾 Save</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table></div>
      </div>

      <div class="card">
        <div class="section-title">➕ Add New Setting</div>
        <div class="form-grid">
          <div class="form-group"><label>Key</label><input id="newSetKey" placeholder="e.g. instagram_url" /></div>
          <div class="form-group"><label>Value</label><input id="newSetValue" placeholder="e.g. https://..." /></div>
        </div>
        <div class="form-group"><label>Description</label><input id="newSetDesc" placeholder="Optional brief description" /></div>
        <button onclick="addSetting()" style="width:100%;margin-top:10px;padding:12px;font-weight:700;">💾 Add Setting</button>
        <div id="settingErr"></div>
      </div>
    </div>

    <!-- TAB: AIRBNB DATE BLOCK TOGGLE -->
    <div class="settings-tab-content" data-tab="airbnb-block" style="display:${activeTab === 'airbnb-block' ? 'block' : 'none'};">
      <div class="card">
        <div class="section-title">📅 Airbnb Date Block Toggle</div>
        <div style="font-size:13px;color:var(--muted);margin:6px 0 14px;line-height:1.6;">
          Toggle <strong>ON</strong> karne par hi CRM booking ki date Airbnb par block hogi. Default <strong>OFF</strong> hai — OFF par koi date block nahi hogi.
          Sirf date jati hai, guest ka naam/number/amount Airbnb ke saath share nahi hota.
          Toggle OFF karne par pehle se block dates Airbnb ke agle sync (lagbhag 3 ghante) ke baad hat jayengi.
          <span id="airbnbBlockSaveBadge" style="font-weight:700;"></span>
        </div>
        ${canAirbnbToggle ? `
        <div class="tuhh-notif-panel-card">
          <div class="tuhh-notif-row">
            <div>
              <div class="tuhh-notif-row-title">Global Toggle (sab properties ke liye master switch)</div>
              <div class="tuhh-notif-row-desc">Ye OFF hai to kisi bhi property ki date Airbnb par block nahi hogi, chahe property toggle ON ho.</div>
            </div>
            <label class="airbnb-block-toggle ${airbnbBlockCfg.global ? 'is-on' : ''}" data-airbnb-settings-wrap="global"><span class="abt-text">Airbnb Block</span><span class="abt-side abt-side-off">OFF</span><input type="checkbox" ${airbnbBlockCfg.global ? 'checked' : ''} onchange="window.handleAirbnbBlockToggle('global', null, this.checked)" /><span class="abt-side abt-side-on">ON</span></label>
          </div>
          ${airbnbBlockRooms.map(r => `
          <div class="tuhh-notif-row">
            <div>
              <div class="tuhh-notif-row-title">${escapeHtml(r.nickname || r.property_name || r.unit_no || r.room_id)}</div>
              <div class="tuhh-notif-row-desc">${escapeHtml(r.unit_no || '')} ${airbnbBlockCfg.global && airbnbBlockCfg.rooms[r.room_id] ? '— date block ON' : '— date block OFF'}</div>
            </div>
            <label class="airbnb-block-toggle ${airbnbBlockCfg.global && airbnbBlockCfg.rooms[r.room_id] ? 'is-on' : ''}" data-airbnb-settings-wrap="${r.room_id}"><span class="abt-text">Airbnb Block</span><span class="abt-side abt-side-off">OFF</span><input type="checkbox" data-airbnb-block-room="${r.room_id}" ${airbnbBlockCfg.rooms[r.room_id] ? 'checked' : ''} onchange="window.handleAirbnbBlockToggle('room', '${r.room_id}', this.checked)" /><span class="abt-side abt-side-on">ON</span></label>
          </div>`).join('')}
        </div>` : `<div style="font-size:13px;color:var(--muted);">Ye toggle sirf Owner/Admin badal sakta hai.</div>`}
      </div>
    </div>

    <!-- TAB 5: SYSTEM & CACHE -->
    <div class="settings-tab-content" data-tab="cache" style="display:${activeTab === 'cache' ? 'block' : 'none'};">
      <div class="card">
        <div class="section-title">💾 Local Cache & Performance</div>
        <div style="font-size:13px;color:var(--muted);margin-bottom:14px;line-height:1.6;">
          Cached properties, app settings, and booking history are stored locally for ultra-fast instant loading. If you updated database entries or iCal links, you can force refresh here.
        </div>

        <div style="display:flex;gap:12px;flex-wrap:wrap;">
          <button type="button" id="clearCacheReloadBtn" onclick="window.clearAppCacheAndReload(this)" style="background:#EF4444;color:#fff;padding:12px 20px;font-weight:700;border:none;border-radius:8px;cursor:pointer;">
            🧹 Clear Cache & Hard Reload
          </button>
          <button type="button" onclick="if(window.hybridSync){window.hybridSync.syncAll();fsn.info('iCal Sync', 'Syncing all calendars...');}" class="btn-sm outline" style="padding:12px 20px;">
            🔄 Force iCal Resync
          </button>
        </div>
      </div>
    </div>
  `, 'settings');
}

window.filterSettingsTable = function() {
  const query = (document.getElementById('settingsSearchInput')?.value || '').toLowerCase().trim();
  document.querySelectorAll('.setting-row').forEach(row => {
    const key = row.getAttribute('data-key') || '';
    row.style.display = key.includes(query) ? '' : 'none';
  });
};

window.saveBrandSettingsGroup = async function() {
  const keys = ['brand_name', 'website_url', 'owner_phone_1', 'owner_phone_2', 'manager_phone', 'checkin_time', 'checkout_time', 'airbnb_review_link', 'google_review_link', 'registered_office_map_link'];
  let savedCount = 0;
  const failedKeys = [];
  let lastErrorMsg = '';
  const nowIso = new Date().toISOString();
  for (const key of keys) {
    const el = document.getElementById('brand_' + key);
    if (!el) continue;
    let value = el.value.trim();
    if (key === 'brand_name' && (!value || value.toUpperCase().includes('HOME STAY'))) {
      value = 'The Unique Haven Homes';
      el.value = value;
    }
    if (key === 'registered_office_map_link' && !value) {
      value = 'https://maps.app.goo.gl/8KWwtV4m2SuKoK7Y9';
      el.value = value;
    }
    if (key === 'google_review_link' && !value) {
      value = 'https://g.page/r/CULu3L6UlTelEBM/review';
      el.value = value;
    }
    let { error } = await sb.from('app_settings').upsert({
      key, value, updated_at: nowIso
    }, { onConflict: 'key' });
    // Fallback to UPDATE when PostgREST upsert INSERT check fails under strict RLS
    if (error) {
      const upd = await sb.from('app_settings')
        .update({ value, updated_at: nowIso })
        .eq('key', key)
        .select('key');
      if (!upd.error && Array.isArray(upd.data) && upd.data.length > 0) {
        error = null;
      } else if (upd.error) {
        error = upd.error;
      }
    }
    if (!error) {
      savedCount++;
    } else {
      failedKeys.push(key);
      lastErrorMsg = error.message || String(error.code || 'Permission denied');
    }
  }
  window._appSettings = null;
  if (failedKeys.length === 0) {
    fsn.success('Brand Details Saved', `✅ Updated ${savedCount} settings successfully!`);
  } else if (savedCount > 0) {
    fsn.error('Partial Save (RLS Policy)', `Updated ${savedCount} keys; blocked on ${failedKeys.join(', ')}: ${lastErrorMsg}`);
  } else {
    fsn.error('Save Blocked by Supabase RLS', `Could not write app_settings (${lastErrorMsg}). Run sql/fix-app-settings-rls.sql in Supabase SQL Editor.`);
  }
};

window.captureCurrentLocationForOffice = function() {
  if (!navigator.geolocation) {
    alert('Aapke browser/phone mein Geolocation support nahi hai.');
    return;
  }
  if (window.fsn) fsn.info('Locating...', 'Fetching exact GPS coordinates from your device...');
  navigator.geolocation.getCurrentPosition(
    pos => {
      const lat = pos.coords.latitude.toFixed(6);
      const lng = pos.coords.longitude.toFixed(6);
      const acc = Math.round(pos.coords.accuracy);
      const mapUrl = `https://maps.google.com/?q=${lat},${lng}`;
      const input = document.getElementById('brand_registered_office_map_link');
      if (input) input.value = mapUrl;
      if (window.fsn) fsn.success('Pin Captured! (Accuracy: ±' + acc + 'm)', 'Lat: ' + lat + ', Lng: ' + lng);
      const openConfirm = confirm(`✅ Exact GPS Coordinates Captured!\n\nLatitude: ${lat}\nLongitude: ${lng}\nAccuracy: ±${acc} meters\n\nKya aap ise Google Maps mein open karke check karna chahte hain?`);
      if (openConfirm) window.open(mapUrl, '_blank');
    },
    err => {
      console.error('Geolocation error:', err);
      alert('Location access denied ya GPS unavailable: ' + err.message + '\n\nKripya device settings se Location permission allow karein.');
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
  );
};

window.clearAppCacheAndReload = async function(btnEl) {
  const btn = btnEl || document.getElementById('clearCacheReloadBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ Clearing & Reloading...';
  }
  try {
    if (window.fsn?.info) window.fsn.info('Refreshing', 'Clearing cached bundles & reloading fresh data...');
    window._appSettings = null;
    window._roomCache = null;
    if (typeof window.clearAllAppCaches === 'function') {
      await Promise.race([
        window.clearAllAppCaches({ reload: false, clearDbStatus: false, silent: true }),
        new Promise(r => setTimeout(r, 1500))
      ]);
    }
    if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
      const regs = await navigator.serviceWorker.getRegistrations().catch(() => []);
      await Promise.all((regs || []).map(r => r.unregister().catch(() => {})));
    }
    if (typeof caches !== 'undefined' && caches.keys) {
      const keys = await caches.keys().catch(() => []);
      await Promise.all((keys || []).filter(k => k !== 'tuhh-prefs-v1').map(k => caches.delete(k).catch(() => {})));
    }
    localStorage.removeItem('uh_cache_rooms');
    localStorage.removeItem('uh_cache_bks');
    try { sessionStorage.clear(); } catch (e) {}
  } catch (e) {
    console.warn('clearAppCacheAndReload notice:', e);
  }
  const target = window.location.pathname + '?fresh=' + Date.now() + (window.location.hash || '#settings');
  window.location.replace(target);
};

async function saveSetting(key) {
  let value = document.getElementById(`set_${key}`)?.value?.trim() || '';
  if (key === 'brand_name' && (!value || value.toUpperCase().includes('HOME STAY') || value.trim().toLowerCase() === 'the unique haven')) {
    value = 'The Unique Haven Homes';
    const el = document.getElementById(`set_${key}`);
    if (el) el.value = value;
  }
  const { error } = await sb.from('app_settings')
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });

  if (error) {
    fsn.error('Error', '❌ ' + error.message);
    return;
  }
  fsn.success(`Success`, `✅ Updated: ${key}`);
  window._appSettings = null;
}

async function addSetting() {
  const key = document.getElementById('newSetKey').value.trim();
  const value = document.getElementById('newSetValue').value.trim();
  const desc = document.getElementById('newSetDesc').value.trim();

  if (!key || !value) {
    document.getElementById('settingErr').innerHTML = '<div class="error">Key and value required</div>';
    return;
  }

  const { error } = await sb.from('app_settings').insert({
    key, value, description: desc || null
  });

  if (error) {
    document.getElementById('settingErr').innerHTML = `<div class="error">${error.message}</div>`;
    return;
  }

  fsn.success(`Success`, `✅ Added: ${key}`);
  window._appSettings = null;
  renderSettings();
}

// Helper: Get setting value (cached)
async function getSetting(key, fallback = '') {
  if (!window._appSettings) {
    const { data } = await sb.from('app_settings').select('key, value');
    window._appSettings = {};
    (data || []).forEach(s => { window._appSettings[s.key] = s.value; });
  }
  return window._appSettings[key] || fallback;
}


async function startHeartbeat() {
  if (!SESSION.userId) return;
  if (window._heartbeatTimer) {
    clearInterval(window._heartbeatTimer);
    window._heartbeatTimer = null;
  }
  // Update immediately
  await sb.from('profiles').update({ last_seen: new Date().toISOString() }).eq('user_id', SESSION.userId);
  if (window.UserActivityTracker) {
    window.UserActivityTracker.pulseActivity(SESSION.userId, SESSION.displayName, SESSION.rawRole || SESSION.role);
  }
  if (window.isCurrentSessionPraveen && window.isCurrentSessionPraveen() && window.DevLoginAlert?.pollNewAlertsForDev) {
    window.DevLoginAlert.pollNewAlertsForDev();
  }
  // Then every 30 seconds (+ live role-change sync across open PWA/desktop tabs)
  window._heartbeatTimer = setInterval(async () => {
    if (!SESSION.userId) return;
    await sb.from('profiles').update({ last_seen: new Date().toISOString() }).eq('user_id', SESSION.userId);
    try {
      const { data: liveProf } = await sb.from('profiles').select('role, is_approved').eq('user_id', SESSION.userId).single();
      if (liveProf) {
        if (liveProf.is_approved !== true || ['suspended','banned','fired','terminated','revoked'].includes(liveProf.role)) {
          await logout();
          return;
        }
        const liveRawRole = (liveProf.role || 'viewer').trim();
        if (liveRawRole !== (SESSION.rawRole || SESSION.role)) {
          console.log('[Live Role Sync] Role changed remotely:', SESSION.rawRole, '->', liveRawRole);
          await loadProfile(SESSION.userId);
          return;
        }
      }
    } catch(e) {}
    if (window.UserActivityTracker) {
      window.UserActivityTracker.pulseActivity(SESSION.userId, SESSION.displayName, SESSION.rawRole || SESSION.role);
    }
    if (window.isCurrentSessionPraveen && window.isCurrentSessionPraveen() && window.DevLoginAlert?.pollNewAlertsForDev) {
      window.DevLoginAlert.pollNewAlertsForDev();
    }
  }, 30000);
}

async function getActiveUsers() {
  const twoMinAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
  const { data } = await sb.from('profiles')
    .select('display_name, role, last_seen')
    .gte('last_seen', twoMinAgo)
    .order('last_seen', { ascending: false });
  return data || [];
}

// ═══════════════════════════════════════════════════════════
// 🎯 FULL SCREEN NOTIFICATION (fsn)
// Use: fsn.success('Saved!', 'Booking confirmed'); fsn.error('Failed'); etc.
// ═══════════════════════════════════════════════════════════
(function(){
  function show(type, title, message, autoClose) {
    // Remove any existing
    const existing = document.querySelector('.fsn-overlay');
    if (existing) existing.remove();

    const icons = { success: '✓', error: '✕', info: 'ℹ', warning: '!' };
    const overlay = document.createElement('div');
    overlay.className = 'fsn-overlay';
    overlay.innerHTML = `
      <div class="fsn-card">
        <div class="fsn-icon ${type}">${icons[type] || 'ℹ'}</div>
        <div class="fsn-title">${title || ''}</div>
        ${message ? `<div class="fsn-message">${message}</div>` : ''}
        <button class="fsn-btn" data-fsn-close>OK</button>
      </div>`;
    document.body.appendChild(overlay);

    const close = () => {
      overlay.classList.add('closing');
      setTimeout(() => overlay.remove(), 200);
      document.removeEventListener('keydown', onKey);
    };

    const onKey = (e) => {
      if (e.key === 'Enter' || e.key === 'Escape' || e.key === 'Esc') {
        e.preventDefault();
        close();
      }
    };
    document.addEventListener('keydown', onKey);

    const closeBtn = overlay.querySelector('[data-fsn-close]');
    if (closeBtn) {
      closeBtn.onclick = close;
      setTimeout(() => closeBtn.focus(), 50);
    }
    overlay.onclick = e => { if (e.target === overlay) close(); };

    // Haptic feedback on notification
    try {
      if (type === 'success') window.haptic && window.haptic.success();
      else if (type === 'error') window.haptic && window.haptic.error();
      else window.haptic && window.haptic.light();
    } catch(e) {}

    if (autoClose) setTimeout(close, autoClose);
    return close;
  }

  window.fsn = {
    success: (title, msg, auto) => show('success', title, msg, auto || 2500),
    error:   (title, msg, auto) => show('error',   title, msg, auto),
    info:    (title, msg, auto) => show('info',    title, msg, auto),
    warning: (title, msg, auto) => show('warning', title, msg, auto)
  };
})();

// ═══════════════════════════════════════════════════════════
/* DISABLED - causing refresh issues
// 🎯 PULL TO REFRESH — Mobile only
// ═══════════════════════════════════════════════════════════
(function(){
  if (window.matchMedia('(min-width: 769px)').matches) return;

  let startY = 0, currentY = 0, isPulling = false, isRefreshing = false;
  const THRESHOLD = 70;

  // Create indicator
  const indicator = document.createElement('div');
  indicator.className = 'ptr-indicator';
  indicator.innerHTML = '<div class="ptr-spinner"></div>';
  document.body.appendChild(indicator);

  function getScrollableParent() {
    const main = document.getElementById('mainContent');
    return main || document.scrollingElement || document.documentElement;
  }

  document.addEventListener('touchstart', e => {
    if (isRefreshing) return;
    const scroller = getScrollableParent();
    if (scroller.scrollTop > 5) return;
    startY = e.touches[0].clientY;
    isPulling = true;
  }, { passive: true });

  document.addEventListener('touchmove', e => {
    if (!isPulling || isRefreshing) return;
    currentY = e.touches[0].clientY;
    const diff = currentY - startY;
    if (diff > 0 && diff < 150) {
      indicator.style.top = Math.min(20, -60 + diff * 0.6) + 'px';
      indicator.querySelector('.ptr-spinner').style.transform = `rotate(${diff * 3}deg)`;
      if (diff > THRESHOLD) indicator.classList.add('ptr-pulling');
      else indicator.classList.remove('ptr-pulling');
    }
  }, { passive: true });

  document.addEventListener('touchend', () => {
    if (!isPulling) return;
    isPulling = false;
    const diff = currentY - startY;
    if (diff > THRESHOLD && !isRefreshing) {
      isRefreshing = true;
      indicator.classList.remove('ptr-pulling');
      indicator.classList.add('ptr-refreshing');
      // Re-render current page
      setTimeout(() => {
        try {
          const currentPage = SESSION.currentPage || 'dashboard';
          if (typeof navigate === 'function') navigate(currentPage);
        } catch(e) { console.warn('PTR refresh failed', e); }
        setTimeout(() => {
          indicator.classList.remove('ptr-refreshing');
          indicator.style.top = '-60px';
          isRefreshing = false;
        }, 500);
      }, 300);
    } else {
      indicator.style.top = '-60px';
      indicator.classList.remove('ptr-pulling');
    }
  }, { passive: true });
})();
*/

// ═══════════════════════════════════════════════════════════
// 🎯 SPLASH SCREEN — Hide after app boots
// ═══════════════════════════════════════════════════════════
(function(){
  function hideSplash() {
    const splash = document.getElementById('splashScreen');
    if (!splash) return;
    splash.classList.add('hide');
    setTimeout(() => splash.remove(), 500);
  }
  // Hide after DOM ready + minimum 800ms for branding
  if (document.readyState === 'complete') {
    setTimeout(hideSplash, 800);
  } else {
    window.addEventListener('load', () => setTimeout(hideSplash, 800));
  }
  // Failsafe — hide after 5s no matter what
  setTimeout(hideSplash, 5000);
})();

// ═══════════════════════════════════════════════════════════
// 🎯 HAPTIC FEEDBACK — Vibrate on tap (Android)
// ═══════════════════════════════════════════════════════════
window.haptic = {
  light:  () => { try { navigator.vibrate && navigator.vibrate(10); } catch(e) {} },
  medium: () => { try { navigator.vibrate && navigator.vibrate(20); } catch(e) {} },
  heavy:  () => { try { navigator.vibrate && navigator.vibrate([30, 10, 30]); } catch(e) {} },
  success:() => { try { navigator.vibrate && navigator.vibrate([15, 30, 15]); } catch(e) {} },
  error:  () => { try { navigator.vibrate && navigator.vibrate([50, 30, 50]); } catch(e) {} }
};

// Auto-trigger haptic on nav clicks (mobile only)
document.addEventListener('click', (e) => {
  if (!window.matchMedia('(max-width: 768px)').matches) return;
  const t = e.target.closest('.bottom-nav a, .sidebar-nav a, .btn-sm, button.btn');
  if (t) window.haptic.light();
}, true);

// ═══════════════════════════════════════════════════════════
// 🎯 DRAWER SEARCH — Filter menu items & sub-tabs live
// ═══════════════════════════════════════════════════════════
function initDrawerSearch() {
  const input = document.getElementById('drawerSearchInput');
  if (!input) return;
  const resultsContainer = document.getElementById('drawerSearchResults');
  const clearBtn = document.getElementById('drawerSearchClear');
  const nav = document.querySelector('.sidebar .sidebar-nav');

  const filterMenu = () => {
    const q = input.value.toLowerCase().trim();
    if (clearBtn) clearBtn.style.display = q ? 'block' : 'none';

    if (!q) {
      if (resultsContainer) {
        resultsContainer.style.display = 'none';
        resultsContainer.innerHTML = '';
      }
      if (nav) nav.style.display = '';
      return;
    }

    // Hide standard nav while actively searching
    if (nav) nav.style.display = 'none';

    // Collect all hubs and sub-tabs from UHHS_HUBS and PAGE_TITLES
    const hubs = window._UHHS_HUBS || [];
    const matchedTabs = [];
    const seen = new Set();

    hubs.forEach(hub => {
      (hub.tabs || []).forEach(tab => {
        if (seen.has(tab.id)) return;
        const pageMeta = (typeof PAGE_TITLES !== 'undefined' && PAGE_TITLES[tab.id]) || {};
        const titleStr = (pageMeta.title || '').toLowerCase();
        const subStr = (pageMeta.sub || '').toLowerCase();
        const tabLabel = (tab.label || '').toLowerCase();
        const tabId = (tab.id || '').toLowerCase();

        if (tabLabel.includes(q) || tabId.includes(q) || titleStr.includes(q) || subStr.includes(q)) {
          seen.add(tab.id);
          matchedTabs.push({
            id: tab.id,
            label: tab.label || pageMeta.title || tab.id,
            icon: pageMeta.icon || '📋',
            hub: (hub.label || '').replace(/^[^\w\s]+/, '').trim() || 'Menu',
            sub: pageMeta.sub || ''
          });
        }
      });

      if (!seen.has(hub.id) && (hub.label.toLowerCase().includes(q) || hub.id.toLowerCase().includes(q))) {
        seen.add(hub.id);
        const pageMeta = (typeof PAGE_TITLES !== 'undefined' && PAGE_TITLES[hub.id]) || {};
        matchedTabs.push({
          id: hub.id,
          label: hub.label,
          icon: pageMeta.icon || '🏠',
          hub: 'Hub',
          sub: pageMeta.sub || ''
        });
      }
    });

    if (typeof PAGE_TITLES !== 'undefined') {
      const waAllowed = typeof window.canAccessWhatsAppAutomation === 'function' && window.canAccessWhatsAppAutomation();
      Object.keys(PAGE_TITLES).forEach(key => {
        if (!waAllowed && ['whatsapp-hub', 'whatsapp', 'reviews-followup'].includes(key)) return;
        if (seen.has(key)) return;
        const meta = PAGE_TITLES[key];
        const t = (meta.title || '').toLowerCase();
        const s = (meta.sub || '').toLowerCase();
        if (key.toLowerCase().includes(q) || t.includes(q) || s.includes(q)) {
          seen.add(key);
          matchedTabs.push({
            id: key,
            label: meta.title || key,
            icon: meta.icon || '📋',
            hub: 'Feature',
            sub: meta.sub || ''
          });
        }
      });
    }

    if (resultsContainer) {
      resultsContainer.style.display = 'block';
      if (matchedTabs.length === 0) {
        resultsContainer.innerHTML = `
          <div style="padding:16px 10px;text-align:center;background:#F8FAFC;border:1px dashed #CBD5E1;border-radius:8px;color:#64748B;font-size:12px;">
            <div style="font-size:18px;margin-bottom:4px;">🔍</div>
            No menu tabs match "<strong>${escapeHtml(q)}</strong>"
          </div>
        `;
      } else {
        resultsContainer.innerHTML = `
          <div style="padding:4px 4px 6px;font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;letter-spacing:0.5px;display:flex;align-items:center;justify-content:space-between;">
            <span>Matching Pages</span>
            <span style="background:#E2E8F0;color:#475569;font-size:10px;padding:1px 6px;border-radius:999px;">${matchedTabs.length}</span>
          </div>
          <div class="drawer-results-list" style="display:flex;flex-direction:column;gap:5px;max-height:360px;overflow-y:auto;padding-bottom:10px;">
            ${matchedTabs.map(item => {
              const cleanLabel = (item.label || item.id).replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, '').trim();
              const iconClass = (typeof getTablerIcon === 'function') ? getTablerIcon(item.id) : 'ti-circle-dot';
              return `
                <a href="javascript:void(0)" class="drawer-search-item" onclick="navigate('${item.id}');const d=document.getElementById('drawerSearchInput');if(d){d.value='';d.dispatchEvent(new Event('input'));}const s=document.getElementById('sidebarEl');if(s){s.classList.remove('mobile-drawer-open');}const b=document.getElementById('sidebarBackdrop');if(b){b.classList.remove('active');}" 
                  style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;border-radius:8px;background:#F8FAFC;color:#0F172A;text-decoration:none;font-size:12.5px;font-weight:600;border:1px solid #E2E8F0;transition:all 0.15s ease;">
                  <div style="display:flex;align-items:center;gap:8px;min-width:0;overflow:hidden;">
                    <i class="ti ${iconClass}" style="color:#3A071E;font-size:15px;flex-shrink:0;"></i>
                    <div style="display:flex;flex-direction:column;min-width:0;">
                      <span style="color:#0F172A;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${cleanLabel}</span>
                      ${item.sub ? `<span style="font-size:10.5px;color:#64748B;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${item.sub}</span>` : ''}
                    </div>
                  </div>
                  <span style="font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;background:#FEF3C7;color:#3A071E;border:1px solid #E7D9B8;white-space:nowrap;margin-left:6px;flex-shrink:0;">
                    ${item.hub}
                  </span>
                </a>
              `;
            }).join('')}
          </div>
        `;
      }
    }
  };

  input.oninput = filterMenu;
  input.onsearch = filterMenu;
  input.onkeydown = e => {
    if (e.key === 'Escape') {
      input.value = '';
      filterMenu();
      input.blur();
    }
  };
}
window.initDrawerSearch = initDrawerSearch;

// ═══════════════════════════════════════════════════════════
// 🎯 SKELETON LOADER HELPER
// Usage: showSkeleton(elementId, 'cards' | 'table' | 'list')
// ═══════════════════════════════════════════════════════════
window.showSkeleton = function(target, type = 'cards', count = 5) {
  const el = typeof target === 'string' ? document.getElementById(target) : target;
  if (!el) return;
  let html = '<div class="skeleton-loading">';
  if (type === 'cards') {
    for (let i = 0; i < count; i++) {
      html += `
        <div class="skeleton-card">
          <div class="skeleton skeleton-line title"></div>
          <div class="skeleton skeleton-line lg"></div>
          <div class="skeleton skeleton-line md"></div>
          <div style="display:flex;gap:8px;margin-top:10px;">
            <div class="skeleton skeleton-badge"></div>
            <div class="skeleton skeleton-btn"></div>
          </div>
        </div>`;
    }
  } else if (type === 'table') {
    html += '<div class="skeleton-card">';
    for (let i = 0; i < count; i++) {
      html += `<div style="display:flex;gap:12px;padding:10px 0;border-bottom:1px solid #f0f0f0;">
        <div class="skeleton skeleton-avatar"></div>
        <div style="flex:1;">
          <div class="skeleton skeleton-line md"></div>
          <div class="skeleton skeleton-line sm"></div>
        </div>
        <div class="skeleton skeleton-badge"></div>
      </div>`;
    }
    html += '</div>';
  } else { // list
    html += '<div class="skeleton-card">';
    for (let i = 0; i < count; i++) {
      html += `<div class="skeleton skeleton-line lg"></div>`;
    }
    html += '</div>';
  }
  html += '</div>';
  el.innerHTML = html;
};

// ═══════════════════════════════════════════════════════════
// 🎨 EMPTY STATE HELPER
// ═══════════════════════════════════════════════════════════
window.emptyState = function(config) {
  const c = config || {};
  const onclick = c.btnAction ? `onclick="${c.btnAction}"` : '';
  return `
    <div class="empty-state">
      <div class="empty-state-icon">${c.icon || '📭'}</div>
      <div class="empty-state-title">${c.title || 'Nothing here yet'}</div>
      ${c.message ? `<div class="empty-state-message">${c.message}</div>` : ''}
      ${c.btnText ? `<button class="empty-state-btn" ${onclick}>${c.btnText}</button>` : ''}
    </div>`;
};

// ═══════════════════════════════════════════════════════════
// 💀 IMPROVED SKELETON HELPERS
// ═══════════════════════════════════════════════════════════
window.skeletonMetrics = function(count) {
  count = count || 4;
  let html = '<div class="skeleton-page-header"><div class="skeleton skeleton-line title" style="width:200px;"></div><div class="skeleton skeleton-line sm" style="margin-top:8px;"></div></div>';
  html += '<div class="skeleton-metrics">';
  for (let i = 0; i < count; i++) {
    html += `
      <div class="skeleton-metric-card">
        <div class="skeleton skeleton-line sm" style="margin-bottom:8px;"></div>
        <div class="skeleton skeleton-line" style="height:28px;width:70%;"></div>
        <div class="skeleton skeleton-line sm" style="margin-top:6px;"></div>
      </div>`;
  }
  html += '</div>';
  return html;
};

window.skeletonList = function(count) {
  count = count || 5;
  let html = '<div class="skeleton-page-header"><div class="skeleton skeleton-line title" style="width:180px;"></div></div>';
  html += '<div class="skeleton-card" style="background:#fff;border-radius:12px;padding:12px;">';
  for (let i = 0; i < count; i++) {
    html += `<div style="display:flex;gap:12px;padding:12px 0;border-bottom:1px solid #f5f5f5;">
      <div class="skeleton skeleton-avatar"></div>
      <div style="flex:1;">
        <div class="skeleton skeleton-line md"></div>
        <div class="skeleton skeleton-line sm" style="margin-top:6px;"></div>
      </div>
      <div class="skeleton skeleton-badge"></div>
    </div>`;
  }
  html += '</div>';
  return html;
};

// Show skeleton in main area (auto-detects)
window.showLoadingSkeleton = function(type) {
  const target = document.getElementById('mainContent') || document.getElementById('app');
  if (!target) return;
  const wrapper = '<div class="wrap">' +
    (type === 'metrics' ? window.skeletonMetrics(6) : window.skeletonList(6)) +
    '</div>';
  target.innerHTML = wrapper;
};

// ═══════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════
// 🌙 MULTI-THEME ENGINE (VS Code, Dracula, Nord, Monokai, etc.)
// ═══════════════════════════════════════════════════════════
window.THEMES_LIST = [
  { id: 'light', name: 'Clean Light', type: 'light', icon: '☀️', desc: 'Modern high-contrast clean light', bg: '#F8FAFC', card: '#FFFFFF', sidebar: '#0F172A', accent: '#4F46E5', tag: 'Active' }
];

window.themeManager = (function() {
  const KEY = 'uh_theme';
  const VALID_THEMES = window.THEMES_LIST.map(t => t.id);

  function get() {
    const saved = localStorage.getItem(KEY);
    return VALID_THEMES.includes(saved) ? saved : 'light';
  }

  function isDark() {
    return false; // Only Clean Light theme is supported
  }

  function apply(theme) {
    if (!VALID_THEMES.includes(theme)) theme = 'light';
    localStorage.setItem(KEY, theme);
    document.documentElement.setAttribute('data-theme', theme);

    // Update theme-color meta for status bar
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', '#FFFFFF');
    }

    // Update all toggle UIs
    document.querySelectorAll('.theme-toggle').forEach(el => {
      if (isDark()) el.classList.add('active');
      else el.classList.remove('active');
    });

    // Update any active state on theme picker cards
    document.querySelectorAll('.theme-card').forEach(card => {
      const cardTheme = card.getAttribute('data-theme-id');
      if (cardTheme === theme) {
        card.classList.add('active');
        const badge = card.querySelector('.theme-badge');
        if (badge) badge.textContent = 'Active ✅';
      } else {
        card.classList.remove('active');
        const badge = card.querySelector('.theme-badge');
        if (badge) {
          const originalTag = card.getAttribute('data-theme-tag') || '';
          badge.textContent = originalTag;
        }
      }
    });

    window.dispatchEvent(new CustomEvent('themechanged', { detail: { theme, isDark: isDark() } }));
  }

  function toggle() {
    const current = get();
    const next = isDark() ? 'light' : 'dark';
    apply(next);
    if (window.haptic) window.haptic.medium();
    return next;
  }

  function set(theme) {
    apply(theme);
    if (window.haptic) window.haptic.medium();
  }

  function init() {
    apply(get());
  }

  init();

  return { get, apply, toggle, init, set, isDark, list: window.THEMES_LIST };
})();

// ═══════════════════════════════════════════════════════════
// ⚙️ PREFERENCES PANEL — Theme + Notifications settings
// ═══════════════════════════════════════════════════════════
window.openPreferences = function() {
  const overlay = document.createElement('div');
  overlay.className = 'notif-panel-overlay show';
  const currentTheme = window.themeManager?.get() || 'light';

  const themeOptionsHTML = window.THEMES_LIST.map(t => {
    const isActive = t.id === currentTheme;
    return `
      <div class="theme-card ${isActive ? 'active' : ''}" data-theme-id="${t.id}" data-theme-tag="${t.tag}" onclick="window.themeManager.set('${t.id}')" style="cursor:pointer;">
        <div class="theme-preview-box" style="background:${t.bg};">
          <div class="theme-preview-sidebar" style="background:${t.sidebar};border-right:1px solid rgba(255,255,255,0.08);"></div>
          <div class="theme-preview-content" style="background:${t.card};">
            <div style="height:6px;width:60%;background:${t.accent};border-radius:3px;"></div>
            <div style="height:4px;width:90%;background:rgba(128,128,128,0.25);border-radius:2px;"></div>
            <div style="height:4px;width:40%;background:rgba(128,128,128,0.2);border-radius:2px;"></div>
          </div>
        </div>
        <div class="theme-card-title">
          <span>${t.icon} ${t.name}</span>
          <span class="theme-badge">${isActive ? 'Active ✅' : t.tag}</span>
        </div>
        <div style="font-size:11px;color:var(--muted);margin-top:4px;">${t.desc}</div>
      </div>
    `;
  }).join('');

  overlay.innerHTML = `
    <div class="notif-panel" style="max-width:680px;max-height:90dvh;display:flex;flex-direction:column;">
      <div class="notif-panel-header">
        <div style="display:flex;align-items:center;gap:8px;">
          <button type="button" class="notif-panel-back-btn" onclick="this.closest('.notif-panel-overlay').querySelector('.notif-panel-close')?.click()" title="Back" aria-label="Back">‹</button>
          <h3>⚙️ Display & Themes Preferences</h3>
        </div>
        <button class="notif-panel-close" aria-label="Close">×</button>
      </div>
      <div style="padding:20px;flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-bottom:calc(28px + env(safe-area-inset-bottom,0px));">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <div>
            <div style="font-weight:700;font-size:15px;color:var(--text);">🎨 App Theme</div>
            <div style="font-size:12px;color:var(--muted);">Clean Light — modern, high-contrast professional design</div>
          </div>
        </div>

        <div class="theme-grid" style="grid-template-columns:repeat(auto-fill, minmax(150px, 1fr));gap:12px;">
          ${themeOptionsHTML}
        </div>

        <div style="font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:1.5px;font-weight:700;margin:24px 0 12px;">System & Alerts</div>

        <div style="margin-bottom:12px;">
          <button onclick="document.querySelector('.modal-overlay')?.remove();window.BiometricAuth?.openSettingsModal?.();" style="width:100%;display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-radius:12px;border:1px solid rgba(181,137,45,0.32);background:linear-gradient(135deg,#FFFBEB,#FEF3C7);color:#451A03;font-size:13px;font-weight:700;cursor:pointer;">
            <span style="display:flex;align-items:center;gap:10px;"><i class="ti ti-fingerprint" style="font-size:18px;color:#3A071E;"></i> Biometric Passkey (Touch ID / Face ID)</span>
            <i class="ti ti-chevron-right"></i>
          </button>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(200px, 1fr));gap:10px;">
          <button onclick="if(window.notifSettings){window.notifSettings.openSettings();document.querySelector('.notif-panel-overlay')?.remove();}" style="padding:14px;background:var(--bg-tertiary);border:1px solid var(--border);border-radius:10px;text-align:left;cursor:pointer;display:flex;align-items:center;gap:12px;color:var(--text);">
            <span style="font-size:24px;">🔔</span>
            <span>
              <div style="font-weight:600;font-size:13px;">Notification Alerts</div>
              <div style="font-size:11px;color:var(--muted);">Sound, bell & overdue alarms</div>
            </span>
          </button>

          <button onclick="navigate('settings');document.querySelector('.notif-panel-overlay')?.remove();" style="padding:14px;background:var(--bg-tertiary);border:1px solid var(--border);border-radius:10px;text-align:left;cursor:pointer;display:flex;align-items:center;gap:12px;color:var(--text);">
            <span style="font-size:24px;">🏢</span>
            <span>
              <div style="font-weight:600;font-size:13px;">Full App Settings</div>
              <div style="font-size:11px;color:var(--muted);">Brand info, numbers & rules</div>
            </span>
          </button>
        </div>
      </div>
    </div>`;

  document.body.appendChild(overlay);
  const close = () => { overlay.classList.remove('show'); setTimeout(() => overlay.remove(), 250); };
  overlay.onclick = e => { if (e.target === overlay) close(); };
  overlay.querySelector('.notif-panel-close').onclick = close;
};


// ═══════════════════════════════════════════════════════════
// 📴 OFFLINE MODE MANAGER
// ═══════════════════════════════════════════════════════════
window.offlineManager = (function() {
  let banner = null;

  function createBanner() {
    if (banner) return banner;
    banner = document.createElement('div');
    banner.className = 'offline-banner';
    banner.innerHTML = '<span class="dot"></span><span class="msg">Offline — Showing cached data</span>';
    document.body.appendChild(banner);
    return banner;
  }

  function showOffline() {
    createBanner();
    banner.classList.remove('online');
    banner.querySelector('.msg').textContent = 'Offline — Showing cached data';
    banner.classList.add('show');
    document.body.classList.add('has-offline-banner');
    if (window.haptic) window.haptic.error();
  }

  function showOnline() {
    if (!banner) return;
    banner.classList.add('online');
    banner.querySelector('.msg').textContent = '✓ Back online';
    banner.classList.add('show');
    if (window.haptic) window.haptic.success();
    setTimeout(() => {
      banner.classList.remove('show');
      document.body.classList.remove('has-offline-banner');
    }, 2500);
  }

  let _pollTimer = null;
  function hideBanner() {
    if (!banner) return;
    banner.classList.remove('show');
    document.body.classList.remove('has-offline-banner');
  }
  // v708: navigator.onLine / 'online' event can get stuck (banner never
  // cleared while data was live). Poll + real network probe every 5s.
  async function verifyOnline() {
    if (navigator.onLine) { hideBanner(); return; }
    try {
      const r = await fetch('/config.js?ping=' + Date.now(), { method: 'HEAD', cache: 'no-store' });
      if (r && (r.ok || r.status < 500)) hideBanner();
    } catch (e) { /* truly offline, keep banner */ }
  }
  function init() {
    if (!navigator.onLine) { showOffline(); verifyOnline(); }
    if (!_pollTimer) _pollTimer = setInterval(() => {
      if (banner && banner.classList.contains('show') && !banner.classList.contains('online')) verifyOnline();
      else if (!navigator.onLine) { showOffline(); verifyOnline(); }
    }, 5000);

    window.addEventListener('online', () => {
      console.log('📶 Back online');
      showOnline();
      setTimeout(() => {
        try {
          if (typeof navigate === 'function' && SESSION.currentPage) {
            navigate(SESSION.currentPage);
          }
        } catch(e) {}
      }, 500);
    });

    window.addEventListener('offline', () => {
      console.log('📴 Gone offline');
      showOffline();
    });
  }

  return { init, showOffline, showOnline };
})();

// Init offline manager on load
if (document.readyState === 'complete') {
  window.offlineManager.init();
} else {
  window.addEventListener('load', () => window.offlineManager.init());
}

// ═══════════════════════════════════════════════════════════
// 📊 CHARTS HELPER (Chart.js)
// ═══════════════════════════════════════════════════════════
window.renderChart = function(canvasId, type, data, options) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || !window.Chart) return null;

  const existing = Chart.getChart(canvas);
  if (existing) existing.destroy();

  const isDark = window.themeManager?.isDark() || false;
  const textColor = isDark ? '#E0E0E0' : '#334155';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';

  const defaultColors = ['#4F46E5', '#10B981', '#3A071E', '#F59E0B', '#8B5CF6', '#EC4899', '#14B8A6'];

  const config = {
    type: type,
    data: {
      labels: data.labels || [],
      datasets: [{
        label: data.label || '',
        data: data.values || [],
        backgroundColor: type === 'line' ? 'rgba(79,70,229,0.15)' :
                          type === 'doughnut' || type === 'pie' ? defaultColors :
                          '#4F46E5',
        borderColor: type === 'line' ? '#4F46E5' : (type === 'doughnut' || type === 'pie' ? defaultColors : '#4F46E5'),
        borderWidth: type === 'line' ? 3 : 1,
        fill: type === 'line',
        tension: 0.35,
        borderRadius: type === 'bar' ? 6 : 0
      }]
    },
    options: Object.assign({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: type === 'doughnut' || type === 'pie',
          labels: { color: textColor, font: { family: 'Plus Jakarta Sans, Inter', size: 12 } }
        },
        tooltip: {
          backgroundColor: isDark ? '#1E293B' : '#0F172A',
          titleColor: '#FFFFFF',
          bodyColor: '#F1F5F9',
          titleFont: { family: 'Plus Jakarta Sans, Inter', weight: 600 },
          bodyFont: { family: 'Plus Jakarta Sans, Inter' },
          padding: 10,
          cornerRadius: 8
        }
      },
      scales: (type === 'doughnut' || type === 'pie') ? {} : {
        y: {
          beginAtZero: true,
          ticks: { color: textColor, font: { family: 'Plus Jakarta Sans, Inter' } },
          grid: { color: gridColor }
        },
        x: {
          ticks: { color: textColor, font: { family: 'Plus Jakarta Sans, Inter' } },
          grid: { display: false }
        }
      }
    }, options || {})
  };

  return new Chart(canvas, config);
};

// Quick chart HTML wrapper
window.chartCard = function(canvasId, title, height) {
  return `
    <div class="card" style="padding:16px;margin:12px 0;">
      <h3 style="margin:0 0 12px;font-size:15px;">${title}</h3>
      <div style="position:relative;height:${height || 260}px;">
        <canvas id="${canvasId}"></canvas>
      </div>
    </div>`;
};

// ═══════════════════════════════════════════════════════════
// 🔙 BACK BUTTON HANDLER (PWA)
// Prevents app close on back press — closes top modal first, then navigates back
// ═══════════════════════════════════════════════════════════
(function() {
  const NAV_HISTORY = [];
  window._navHistory = NAV_HISTORY;

  // Wrap navigate() to track history
  if (typeof navigate === 'function' && !window._navigateWrapped) {
    const _origNavigate = window.navigate || navigate;
    window.navigate = function(page) {
      const targetAllowed = !(window.SESSION?.role === 'caretaker' && !['calendar', 'menu'].includes(page));
      const effectivePage = targetAllowed ? page : 'calendar';
      const current = SESSION.currentPage || (window.SESSION?.role === 'caretaker' ? 'calendar' : 'dashboard');
      if (current !== effectivePage) {
        NAV_HISTORY.push(current);
        if (NAV_HISTORY.length > 30) NAV_HISTORY.shift();
        try {
          history.pushState({ page: effectivePage, prev: current }, '', '#' + effectivePage);
        } catch(e) {}
      }
      return _origNavigate.call(this, effectivePage);
    };
    window._navigateWrapped = true;
  }

  window.crmGoBack = function() {
    if (typeof window.closeTopModal === 'function' && window.closeTopModal()) {
      return;
    }
    const isCt = window.SESSION?.role === 'caretaker';
    const fallbackPage = isCt ? 'calendar' : 'dashboard';
    const current = SESSION?.currentPage;
    while (NAV_HISTORY.length > 0) {
      const prevPage = NAV_HISTORY.pop();
      if (!prevPage || prevPage === current) continue;
      if (isCt && !['calendar', 'menu'].includes(prevPage)) continue;
      if (typeof window.navigate === 'function') {
        const _cur = SESSION.currentPage;
        // Navigate without duplicating onto NAV_HISTORY
        if (NAV_HISTORY[NAV_HISTORY.length - 1] !== _cur) {
          window.navigate(prevPage);
          NAV_HISTORY.pop();
        } else {
          window.navigate(prevPage);
        }
        return;
      }
    }
    if (typeof window.navigate === 'function' && SESSION?.currentPage !== fallbackPage) {
      window.navigate(fallbackPage);
    } else if (typeof window.navigate === 'function') {
      window.navigate(fallbackPage);
    }
  };

  // Handle hardware / browser back button cleanly (closes active popup BEFORE navigating)
  window.addEventListener('popstate', function() {
    if (typeof window.closeTopModal === 'function' && window.closeTopModal()) {
      const curPage = SESSION?.currentPage || (window.SESSION?.role === 'caretaker' ? 'calendar' : 'dashboard');
      try { history.pushState({ page: curPage }, '', '#' + curPage); } catch(e) {}
      return;
    }
    const isCt = window.SESSION?.role === 'caretaker';
    const fallbackPage = isCt ? 'calendar' : 'dashboard';
    while (NAV_HISTORY.length > 0) {
      const prevPage = NAV_HISTORY.pop();
      if (isCt && !['calendar', 'menu'].includes(prevPage)) continue;
      if (typeof window.navigate === 'function') {
        window.navigate(prevPage);
      }
      return;
    }
    try { history.pushState({ page: fallbackPage }, '', '#' + fallbackPage); } catch(e) {}
    if (typeof window.navigate === 'function' && SESSION.currentPage !== fallbackPage) {
      window.navigate(fallbackPage);
    }
  });

  // Push initial state only if not already having a valid hash
  try {
    const curHash = (window.location.hash || '').replace('#', '').trim();
    const lastSavedPage = localStorage.getItem('uh_last_page');
    const cleanH = (curHash && curHash !== 'dashboard' && curHash !== 'today') ? curHash : '';
    const cleanS = (lastSavedPage && lastSavedPage !== 'dashboard' && lastSavedPage !== 'today') ? lastSavedPage : '';
    const startPage = cleanH || cleanS || 'bookings';
    history.replaceState({ page: startPage }, '', '#' + startPage);
  } catch(e) {}

  console.log('🔙 Back button handler ready');
})();



// ═══════════════════════════════════════════════════════════
// 📱 AUTO CARD LABELS — Add data-label from <th> to <td> for mobile card view
// ═══════════════════════════════════════════════════════════
(function() {
  function addTableLabels() {
    document.querySelectorAll('table').forEach(table => {
      const headers = Array.from(table.querySelectorAll('thead th')).map(th =>
        th.textContent.trim()
      );
      if (headers.length === 0) return;
      table.querySelectorAll('tbody tr').forEach(tr => {
        tr.querySelectorAll('td').forEach((td, i) => {
          if (headers[i] && !td.hasAttribute('data-label')) {
            td.setAttribute('data-label', headers[i]);
          }
        });
      });
    });
  }

  // Run on any DOM change (SPA)
  const observer = new MutationObserver(addTableLabels);
  observer.observe(document.body, { childList: true, subtree: true });

  // Initial
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', addTableLabels);
  } else {
    addTableLabels();
  }
})();


// ═══════════════════════════════════════════════════════════
// 🔒 REAL-TIME MULTI-TAB & CROSS-DEVICE FORCE LOGOUT SYSTEM
// ═══════════════════════════════════════════════════════════
window.forceLogoutUser = async function(userId, name) {
  if (!window.canDelete || !window.canDelete()) {
    if (window.fsn) fsn.error('Denied', 'Only Developer can force logout users');
    return;
  }
  if (userId === SESSION.userId) {
    if (window.fsn) fsn.warning('Cannot', 'You cannot force-logout yourself');
    return;
  }
  if (!confirm(`Force logout "${name}"?\n\nThey will be immediately logged out across all tabs and devices.`)) return;

  const now = Date.now();
  const issuerId = SESSION.userId;
  const signal = { target: userId, issuer: issuerId, issuedAt: now };

  // 1. Broadcast immediately to any other tab in this browser (0ms instant logout!)
  try {
    if (window.BroadcastChannel) {
      const bc = new BroadcastChannel('tuhh_session_channel');
      bc.postMessage({ type: 'FORCE_LOGOUT', ...signal });
    }
  } catch(e) {}

  // 2. LocalStorage storage event (instant fallback across same browser tabs)
  try {
    localStorage.setItem('uh_force_logout_signal', JSON.stringify(signal));
  } catch(e) {}

  // 3. Central Supabase app_settings (realtime sync to all other devices/browsers)
  try {
    if (window.sb) {
      await window.sb.from('app_settings').upsert({
        key: 'force_logout_signal',
        value: JSON.stringify(signal),
        updated_at: new Date().toISOString()
      }, { onConflict: 'key' });
    }
    if (window.fsn) fsn.success('Logged Out', `✅ ${name} has been immediately logged out on all devices.`);
    if (typeof renderUserManagement === 'function') renderUserManagement();
  } catch (e) {
    if (window.fsn) fsn.error('Failed', e.message);
  }
};

window.forceLogoutAll = async function() {
  if (!window.canDelete || !window.canDelete()) {
    if (window.fsn) fsn.error('Denied', 'Only Developer can force logout users');
    return;
  }
  if (!confirm('Force logout ALL users (except yourself)?\n\nAll other devices and tabs will be logged out immediately.')) return;

  const now = Date.now();
  const issuerId = SESSION.userId;
  const signal = { target: 'ALL', issuer: issuerId, issuedAt: now };

  // 1. Broadcast immediately to any other open tab in this browser (0ms instant logout!)
  try {
    if (window.BroadcastChannel) {
      const bc = new BroadcastChannel('tuhh_session_channel');
      bc.postMessage({ type: 'FORCE_LOGOUT', ...signal });
    }
  } catch(e) {}

  // 2. LocalStorage storage event (instant fallback across same browser tabs)
  try {
    localStorage.setItem('uh_force_logout_signal', JSON.stringify(signal));
  } catch(e) {}

  // 3. Central Supabase app_settings (syncs to all phones, iPads, other PCs within 2-3s)
  try {
    if (window.sb) {
      await window.sb.from('app_settings').upsert({
        key: 'force_logout_signal',
        value: JSON.stringify(signal),
        updated_at: new Date().toISOString()
      }, { onConflict: 'key' });
    }
    if (window.fsn) fsn.success('Success', '✅ All other users force-logged out across all devices and tabs.');
    if (typeof renderUserManagement === 'function') renderUserManagement();
  } catch (e) {
    if (window.fsn) fsn.error('Failed', e.message);
  }
};

// ═══════════════════════════════════════════════════════════
// 🔒 AUTO LOGOUT WATCHER — Real-Time Multi-Tab & Device Listener
// ═══════════════════════════════════════════════════════════
(function() {
  let logoutCheckTimer = null;
  let _forceLoggingOut = false;

  async function executeImmediateTermination(customMsg) {
    if (_forceLoggingOut) return;
    _forceLoggingOut = true;
    if (logoutCheckTimer) clearInterval(logoutCheckTimer);

    console.warn('🚨 Force logout signal executed:', customMsg || 'Session terminated by Developer');
    const msg = customMsg || 'Aapka login session Developer dwara terminate / logout kar diya gaya hai.';

    if (window.fsn) {
      window.fsn.warning('Logged Out', msg);
    } else {
      alert(msg);
    }

    try { sessionStorage.clear(); } catch(e) {}
    try {
      if (window.sb) await window.sb.auth.signOut();
    } catch(e) {}

    setTimeout(() => {
      window.location.hash = '';
      window.location.reload();
    }, 1000);
  }

  // 1. Listen via BroadcastChannel (Instant 0ms across same-browser tabs)
  try {
    if (window.BroadcastChannel) {
      const bc = new BroadcastChannel('tuhh_session_channel');
      bc.onmessage = function(ev) {
        const data = ev.data;
        if (!data || data.type !== 'FORCE_LOGOUT') return;
        if (!SESSION.userId) return;
        // Do not logout the issuer (Praveen)
        if (SESSION.userId === data.issuer) return;

        if (data.target === 'ALL' || data.target === SESSION.userId) {
          executeImmediateTermination();
        }
      };
    }
  } catch(e) {}

  // 2. Listen via localStorage storage event (Instant across same-browser tabs)
  window.addEventListener('storage', (e) => {
    if (e.key === 'uh_force_logout_signal' && e.newValue) {
      try {
        const sig = JSON.parse(e.newValue);
        if (!SESSION.userId || SESSION.userId === sig.issuer) return;
        if (sig.target === 'ALL' || sig.target === SESSION.userId) {
          executeImmediateTermination();
        }
      } catch(err) {}
    }
  });

  // 3. Poller for external devices & window focus watcher
  async function checkRemoteSignal() {
    if (!SESSION.userId || !window.sb || _forceLoggingOut) return;
    try {
      // Check force_logout_signal in app_settings
      const { data: rows } = await sb.from('app_settings')
        .select('value')
        .eq('key', 'force_logout_signal')
        .limit(1);

      if (rows?.[0]?.value) {
        const sig = JSON.parse(rows[0].value);
        if (sig && sig.issuedAt && SESSION.userId !== sig.issuer) {
          if (sig.target === 'ALL' || sig.target === SESSION.userId) {
            const mySessionStart = SESSION.loginTimestamp || parseInt(sessionStorage.getItem('uh_session_start_ts') || '0', 10);
            if (sig.issuedAt > mySessionStart) {
              executeImmediateTermination();
              return;
            }
          }
        }
      }

      // Also double-check if user was suspended/banned in profiles
      const { data: p } = await sb.from('profiles').select('is_approved, role').eq('user_id', SESSION.userId).single();
      if (p && (p.is_approved !== true || p.role === 'suspended' || p.role === 'banned')) {
        executeImmediateTermination('Aapka account access suspend kar diya gaya hai.');
      }
    } catch(e) {}
  }

  function startLogoutWatch() {
    if (logoutCheckTimer) clearInterval(logoutCheckTimer);
    if (!SESSION.userId) return;

    // Check immediately, then every 3.5 seconds
    checkRemoteSignal();
    logoutCheckTimer = setInterval(checkRemoteSignal, 3500);

    // Also check immediately when tab becomes visible or gains focus
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkRemoteSignal();
    });
    window.addEventListener('focus', checkRemoteSignal);
  }

  // Start when SESSION ready
  const checkTimer = setInterval(() => {
    if (window.SESSION && window.SESSION.userId && window.sb) {
      clearInterval(checkTimer);
      startLogoutWatch();
      console.log('🔒 Ultra-fast Multi-tab & Remote Logout watcher active');
    }
  }, 500);

  window.addEventListener('beforeunload', () => {
    if (logoutCheckTimer) clearInterval(logoutCheckTimer);
  });
})();


// Expose autoCheckout globally for auto-sync after checkout
if (typeof autoCheckout === 'function') {
  window.autoCheckout = autoCheckout;
}

// ═══════════════════════════════════════════════════════════
// 🧹 GLOBAL DATABASE & BROWSER MEMORY CACHE CLEANER
// ═══════════════════════════════════════════════════════════
window.clearAllAppCaches = async function({ reload = false, clearDbStatus = true, silent = false } = {}) {
  try {
    // 1. Clear in-memory JS caches
    window._caretakerDeskCache = null;
    window._blossomStatusCache = null;
    window._allBookings = null;
    window._rawBookingsList = null;
    window._bkPaidMap = null;
    window._cashHoldersCache = null;
    window._lastSync = '';
    if (window._sbkState) {
      window._sbkState.cachedBookings = [];
      window._sbkState.cachedPaidMap = {};
    }
    if (window.HYBRID_SYNC) {
      window.HYBRID_SYNC.mergedBookings = [];
    }

    // 2. Clear stale data caches from localStorage & sessionStorage (preserve auth, API keys, iCal URLs & preferences)
    const staleKeys = [
      'uh_caretaker_rooms',
      'uh_deleted_bookings_vault',
      'uh_user_activity_logs',
      'uh_notif_history',
      'uh_last_page',
      'ical_last_sync',
      'uhhs_my_bookings',
      'uh_page_visits',
      'uh_latest_login_alert'
    ];
    try {
      staleKeys.forEach(k => localStorage.removeItem(k));
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('uhhs_cache_') || k.startsWith('uh_cache_'))) {
          localStorage.removeItem(k);
        }
      }
    } catch (e) {}
    try { sessionStorage.clear(); } catch (e) {}

    // 3. Clear Service Worker CacheStorage (API runtime cache & old bundles; preserve notification prefs)
    if (typeof caches !== 'undefined') {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.filter(k => k !== 'tuhh-prefs-v1').map(k => caches.delete(k)));
      } catch (e) {}
    }
    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          if (reg.active) reg.active.postMessage({ type: 'CLEAR_ALL_CACHES' });
          await reg.update();
        }
      } catch (e) {}
    }

    // 4. Sync live flats_status in Supabase database so no stale 'Booked' rows persist
    if (clearDbStatus && typeof autoCheckout === 'function') {
      try {
        await autoCheckout();
      } catch (e) { console.warn('DB flats_status sync warning:', e); }
    }

    if (!silent && window.fsn?.success) {
      window.fsn.success('Cache Cleared', '✅ Database & browser cache cleared cleanly.');
    }
    if (reload) {
      window.location.reload();
    }
    return true;
  } catch (err) {
    console.warn('clearAllAppCaches warning:', err);
    return false;
  }
};

// ═══════════════════════════════════════════════════════════
// 💰 UNIVERSAL CASH HOLDERS DROPDOWN
// ═══════════════════════════════════════════════════════════

window._cashHoldersCache = null;

async function loadCashHolders(forceRefresh = false) {
  if (!forceRefresh && window._cashHoldersCache) return window._cashHoldersCache;
  const { data } = await sb.from('cash_holders').select('*').eq('is_active', true).order('type').order('name');
  window._cashHoldersCache = data || [];
  return window._cashHoldersCache;
}

/**
 * Universal dropdown for cash holders
 * @param {string} selectId - HTML id for select element
 * @param {string} currentValue - Current selected name
 * @param {object} opts - { filterType: 'final'|'manager'|'receiver'|null (all), allowCustom: true, addNew: true }
 * @returns {string} - HTML string
 */
// Master Universal 3-Option Payment Source Dropdown (Company, TUHH-OD, Firoz)
window.renderCashHolderDropdown = async function(elementId, selectedVal) {
  const s = String(selectedVal || 'COMPANY').toUpperCase();
  const isOD = s.includes('OD') || s.includes('UHHS') || s.includes('TUHH');
  const isFiroz = s.includes('FIROZ');
  
  return `
    <select id="${elementId}" name="${elementId}" class="form-select form-control" style="border: 1.5px solid #0d6efd; font-weight: 600; padding: 10px; border-radius: 8px; width: 100%; background: #ffffff; color: #0f172a;">
      <option value="COMPANY" ${(!isOD && !isFiroz) ? 'selected' : ''}>🏢 COMPANY (Guest Rent / Cash in Hand)</option>
      <option value="UHHS-OD" ${isOD ? 'selected' : ''}>🏦 TUHH-OD (Overdraft Account)</option>
      <option value="FIROZ" ${isFiroz ? 'selected' : ''}>👤 FIROZ (Direct Personal)</option>
    </select>
  `;
};

/** Get final value from dropdown (handles custom + add new) */
window.getCashHolderValue = async function(selectId) {
  const sel = document.getElementById(selectId);
  if (!sel) return '';
  let val = sel.value;
  if (val === '__custom__') {
    return document.getElementById(selectId + 'Custom')?.value?.trim() || '';
  }
  if (val === '__addnew__') {
    const name = prompt('New cash holder name:');
    if (!name || !name.trim()) return '';
    const type = prompt('Type? (final / manager / receiver)', 'receiver');
    if (!['final', 'manager', 'receiver'].includes(type)) { alert('Invalid type'); return ''; }
    const { error } = await sb.from('cash_holders').insert({ name: name.trim(), type, is_active: true, spending_limit: type === 'final' ? 999999 : (type === 'manager' ? 50000 : 0) });
    if (error) { alert('Error: ' + error.message); return ''; }
    fsn.success('Added', `✅ ${name} added as ${type}`);
    await loadCashHolders(true);  // Refresh cache
    return name.trim();
  }
  return val;
};

/** Auto-init: handle __custom__ + __addnew__ toggle */
document.addEventListener('change', async (e) => {
  if (e.target?.tagName === 'SELECT' && e.target.id) {
    const val = e.target.value;
    const customInput = document.getElementById(e.target.id + 'Custom');
    if (customInput) {
      customInput.style.display = val === '__custom__' ? 'block' : 'none';
      if (val === '__custom__') setTimeout(() => customInput.focus(), 50);
    }
    if (val === '__addnew__') {
      const name = prompt('New cash holder name:');
      if (name && name.trim()) {
        const type = prompt('Type? (final / manager / receiver)', 'receiver');
        if (['final', 'manager', 'receiver'].includes(type)) {
          const { error } = await sb.from('cash_holders').insert({ name: name.trim(), type, is_active: true, spending_limit: type === 'final' ? 999999 : (type === 'manager' ? 50000 : 0) });
          if (!error) {
            fsn.success('Added', `✅ ${name} added`);
            window._cashHoldersCache = null;
            // Re-render dropdown
            const newHtml = await window.renderCashHolderDropdown(e.target.id, name.trim());
            const wrapper = document.createElement('div');
            wrapper.innerHTML = newHtml;
            e.target.parentElement.innerHTML = wrapper.innerHTML;
          }
        }
      } else {
        e.target.value = '';
      }
    }
  }
});


/** Manage cash holders — list + deactivate + delete */
window.manageCashHolders = async function() {
  const { data: holders } = await sb.from('cash_holders').select('*').order('type').order('name');
  const modal = document.createElement('div');
  modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.7);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
  const groups = { final: [], manager: [], receiver: [] };
  (holders || []).forEach(h => { if (groups[h.type]) groups[h.type].push(h); });
  const labels = { final: '💼 Final Holders', manager: '👔 Manager', receiver: '👤 Receivers' };

  modal.innerHTML = `
    <div style="background:#fff;border-radius:12px;max-width:500px;width:100%;max-height:85vh;overflow-y:auto;padding:20px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
        <h2 style="margin:0;">💰 Manage Cash Holders</h2>
        <button onclick="this.closest('[style*=fixed]').remove()" style="background:none;border:none;font-size:20px;cursor:pointer;">✕</button>
      </div>
      <button onclick="addNewHolderPrompt()" style="width:100%;background:#7C3AED;color:#fff;padding:10px;margin-bottom:16px;border:none;border-radius:6px;cursor:pointer;">➕ Add New Holder</button>
      ${Object.entries(groups).map(([type, list]) => list.length === 0 ? '' : `
        <div style="margin-bottom:16px;">
          <div style="font-weight:700;margin-bottom:8px;color:#374151;">${labels[type]} (${list.length})</div>
          ${list.map(h => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:10px;background:${h.is_active?'#F9FAFB':'#FEE2E2'};border-radius:6px;margin-bottom:6px;">
              <div>
                <div style="font-weight:600;">${h.name} ${!h.is_active?'<span style="color:#DC2626;font-size:11px;">(inactive)</span>':''}</div>
                <div style="font-size:11px;color:#666;">Limit: ₹${Number(h.spending_limit||0).toLocaleString('en-IN')}</div>
              </div>
              <div style="display:flex;gap:6px;">
                ${h.is_active 
                  ? `<button onclick="toggleHolder(${h.id},false)" style="background:#F59E0B;color:#fff;padding:5px 10px;border:none;border-radius:4px;font-size:11px;cursor:pointer;">Deactivate</button>`
                  : `<button onclick="toggleHolder(${h.id},true)" style="background:#10B981;color:#fff;padding:5px 10px;border:none;border-radius:4px;font-size:11px;cursor:pointer;">Activate</button>`}
                <button onclick="deleteHolder(${h.id},'${h.name.replace(/'/g,"\\'")}')" style="background:#DC2626;color:#fff;padding:5px 10px;border:none;border-radius:4px;font-size:11px;cursor:pointer;">🗑️</button>
              </div>
            </div>`).join('')}
        </div>`).join('')}
    </div>`;
  document.body.appendChild(modal);
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
};

window.toggleHolder = async function(id, active) {
  await sb.from('cash_holders').update({ is_active: active }).eq('id', id);
  window._cashHoldersCache = null;
  fsn.success('Done', active ? '✅ Activated' : '⏸️ Deactivated');
  document.querySelector('[style*="z-index:9999"]')?.remove();
  window.manageCashHolders();
};

window.deleteHolder = async function(id, name) {
  // Check if used anywhere
  const [{ count: c1 }, { count: c2 }] = await Promise.all([
    sb.from('payment_history').select('*', { count: 'exact', head: true }).eq('received_by', name),
    sb.from('reimbursements').select('*', { count: 'exact', head: true }).eq('paid_by', name)
  ]);
  const totalUsed = (c1 || 0) + (c2 || 0);
  const msg = totalUsed > 0
    ? `⚠️ "${name}" ${totalUsed} records me use ho raha hai!\n\nDelete karne se data corrupt ho sakta hai.\n\nBetter: "Deactivate" karo.\n\nFir bhi delete karna hai?`
    : `Delete "${name}"? (Not used anywhere)`;
  if (!confirm(msg)) return;
  const { error } = await sb.from('cash_holders').delete().eq('id', id);
  if (error) { fsn.error('Error', error.message); return; }
  window._cashHoldersCache = null;
  fsn.success('Deleted', `🗑️ ${name} removed`);
  document.querySelector('[style*="z-index:9999"]')?.remove();
  window.manageCashHolders();
};

window.addNewHolderPrompt = async function() {
  const name = prompt('Holder name:');
  if (!name || !name.trim()) return;
  const type = prompt('Type? (final / manager / receiver)', 'receiver');
  if (!['final','manager','receiver'].includes(type)) { alert('Invalid type'); return; }
  const limit = type === 'final' ? 999999 : (type === 'manager' ? 50000 : 0);
  const { error } = await sb.from('cash_holders').insert({ name: name.trim(), type, is_active: true, spending_limit: limit });
  if (error) { fsn.error('Error', error.message); return; }
  window._cashHoldersCache = null;
  fsn.success('Added', `✅ ${name} added`);
  document.querySelector('[style*="z-index:9999"]')?.remove();
  window.manageCashHolders();
};

console.log('✅ Universal cash holder dropdown loaded');



// Client-side Storage restore helper
window.restoreStoragePhoto = async function(path, fileBlob) {
  if (!path || !fileBlob) return;
  try {
    const { error } = await sb.storage.from('id-proofs').upload(path, fileBlob, { upsert: true });
    if (!error) console.log('✅ Uploaded to Storage:', path);
  } catch(e) {}
};

// ═══════════════════════════════════════════════════════════
// 🛡️ UNIVERSAL MODAL STACKING & Z-INDEX SENTINEL
// Prevents modals from ever opening behind drawers or other overlays.
// ═══════════════════════════════════════════════════════════
(function() {
  const BASE_MODAL_ZINDEX = 100000;
  function updateModalZIndices() {
    const overlays = document.querySelectorAll('.modal-overlay, .photo-viewer-overlay, .od-deposit-modal-overlay, .od-edit-modal-overlay, .upi-modal-overlay, .luxe-voucher-modal');
    overlays.forEach((el, idx) => {
      const targetZ = BASE_MODAL_ZINDEX + (idx * 100);
      el.style.setProperty('z-index', String(targetZ), 'important');
    });
  }

  const observer = new MutationObserver((mutations) => {
    let shouldUpdate = false;
    for (const m of mutations) {
      if (m.addedNodes.length > 0) {
        for (const n of m.addedNodes) {
          if (n.nodeType === 1 && (n.classList?.contains('modal-overlay') || n.querySelector?.('.modal-overlay'))) {
            shouldUpdate = true;
            break;
          }
        }
      }
    }
    if (shouldUpdate) updateModalZIndices();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => observer.observe(document.body || document.documentElement, { childList: true, subtree: true }));
  } else {
    observer.observe(document.body || document.documentElement, { childList: true, subtree: true });
  }

  window.syncModalZIndex = updateModalZIndices;
})();

// ═══════════════════════════════════════════════════════════
// 🎯 UNIVERSAL CRM SMART CURSOR POSITIONING ENGINE
// Ensures that clicking, tapping, or focusing any input/textarea
// (amounts, rates, guest names, phones, notes, modals)
// places the cursor at the proper position (end of existing text)
// rather than being stranded at position 0 (start).
// ═══════════════════════════════════════════════════════════
(function initGlobalCursorPlacement() {
  function placeCursorAtProperPosition(el) {
    if (!el || (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA')) return;
    const type = (el.type || 'text').toLowerCase();
    const nonTextTypes = ['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'image', 'color', 'range', 'hidden'];
    if (nonTextTypes.includes(type)) return;

    const val = el.value;
    if (val === undefined || val === null) return;
    const len = String(val).length;
    if (len === 0) return;

    try {
      el.setSelectionRange(len, len);
      return;
    } catch (err) {
      if (type === 'number') {
        try {
          el.type = 'text';
          el.setSelectionRange(len, len);
          el.type = 'number';
          return;
        } catch (_) {
          try { el.select(); } catch (__) {}
        }
      }
    }
  }

  // Handle focus, clicks, and touches across all CRM inputs and dynamic modals
  ['focusin', 'click', 'touchend'].forEach(evtType => {
    document.addEventListener(evtType, (e) => {
      const el = e.target;
      if (!el || (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA')) return;
      const type = (el.type || 'text').toLowerCase();
      if (['checkbox', 'radio', 'button', 'submit', 'reset', 'file'].includes(type)) return;

      setTimeout(() => {
        if (!el.value || el.value.length === 0) return;

        // Is it a numeric/amount/currency field?
        const isNumericOrAmount = type === 'number' || 
          el.inputMode === 'numeric' || 
          el.inputMode === 'decimal' ||
          /(amount|amt|rate|price|cost|salary|advance|paid|due|total|fee|phone|qty|balance)/i.test(el.id || el.name || el.className || '');

        let isCaretAtStart = false;
        try {
          isCaretAtStart = (el.selectionStart === 0 && el.selectionEnd === 0);
        } catch (_) {
          isCaretAtStart = true;
        }

        // If amount field, or caret defaulted to position 0 (start), move to proper place (end)
        if (isNumericOrAmount || isCaretAtStart) {
          placeCursorAtProperPosition(el);
        }
      }, 20);
    }, true);
  });

  // Handle programmatic autofocus on dynamically loaded modals/popups
  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.addedNodes.length > 0) {
        for (const n of m.addedNodes) {
          if (n.nodeType === 1) {
            const autoEl = n.matches?.('[autofocus]') ? n : n.querySelector?.('[autofocus]');
            if (autoEl && autoEl.value) {
              setTimeout(() => placeCursorAtProperPosition(autoEl), 80);
            }
          }
        }
      }
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      observer.observe(document.body || document.documentElement, { childList: true, subtree: true });
    });
  } else {
    observer.observe(document.body || document.documentElement, { childList: true, subtree: true });
  }

  window.placeCursorAtProperPosition = placeCursorAtProperPosition;
})();

window.renderCalendar = function() {
  if (typeof window.renderReports === 'function') {
    window.renderReports();
  } else if (typeof renderReports === 'function') {
    renderReports();
  } else {
    navigate('reports');
  }
};

// ═══════════════════════════════════════════════════════════
// 🌐 UNIVERSAL DEVICE-COMPATIBLE EXPORT & PRINT ENGINE
// Supports iPad, iPadOS 13+, iPhone, Android, Safari, Tablets, & Desktop
// ═══════════════════════════════════════════════════════════

/**
 * Universal File Download & Share for all devices (iPad, iPhone, Android, Desktop)
 */

// ============ IN-APP PDF VIEWER (v760) ============
// PDF/report/slip app ke andar hi khulta hai, bahar browser me nahi jata.
window.openPdfInApp = function(blobOrUrl, fileName = 'Document.pdf') {
  const isBlob = (typeof Blob !== 'undefined' && blobOrUrl instanceof Blob);
  const url = isBlob ? URL.createObjectURL(blobOrUrl) : String(blobOrUrl || '');
  if (!url) return false;
  document.getElementById('uhhPdfOverlay')?.remove();
  const safeName = String(fileName || 'Document.pdf').replace(/[\\/:*?"<>|]/g, '_');
  const overlay = document.createElement('div');
  overlay.id = 'uhhPdfOverlay';
  overlay.className = 'no-print';
  overlay.style.cssText = 'position:fixed;inset:0;width:100vw;height:100dvh;background:#3A071E;z-index:99999999;display:flex;flex-direction:column;box-sizing:border-box;';
  const esc = t => String(t).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  overlay.innerHTML = `
    <div style="display:flex;align-items:center;gap:8px;padding:max(8px,env(safe-area-inset-top,8px)) 10px 8px;background:#3A071E;color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.3);">
      <button type="button" id="uhhPdfBack" style="background:#fff;color:#3A071E;border:none;padding:8px 14px;border-radius:8px;font-weight:800;font-size:13px;cursor:pointer;white-space:nowrap;">← Back</button>
      <div style="flex:1;min-width:0;font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(safeName)}</div>
      <button type="button" id="uhhPdfShare" style="background:#B5892D;color:#fff;border:none;padding:8px 14px;border-radius:8px;font-weight:800;font-size:13px;cursor:pointer;white-space:nowrap;">Share</button>
      <button type="button" id="uhhPdfDownload" style="background:#fff;color:#3A071E;border:none;padding:8px 14px;border-radius:8px;font-weight:800;font-size:13px;cursor:pointer;white-space:nowrap;">⬇ Download</button>
    </div>
    <object title="${esc(safeName)}" data="${url}" type="application/pdf" style="flex:1;width:100%;border:none;background:#fff;">
      <div style="padding:28px;text-align:center;color:#3A071E;font-family:sans-serif;">
        <p style="font-weight:800;">PDF yaha preview nahi ho raha is device par.</p>
        <p>Upar <b>Download</b> ya <b>Share</b> dabao — file wahi se milegi, app band nahi hoga.</p>
      </div>
    </object>`;
  document.body.appendChild(overlay);
  const close = () => { overlay.remove(); if (isBlob) setTimeout(() => URL.revokeObjectURL(url), 500); window.removeEventListener('keydown', onEsc); };
  const onEsc = e => { if (e.key === 'Escape') close(); };
  window.addEventListener('keydown', onEsc);
  overlay.querySelector('#uhhPdfBack').onclick = close;
  overlay.querySelector('#uhhPdfDownload').onclick = () => {
    const a = document.createElement('a');
    a.href = url; a.download = safeName;
    document.body.appendChild(a); a.click(); a.remove();
    if (window.fsn) fsn.success('Downloaded', safeName);
  };
  overlay.querySelector('#uhhPdfShare').onclick = async () => {
    try {
      const blob = isBlob ? blobOrUrl : await (await fetch(url)).blob();
      const file = new File([blob], safeName, { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: safeName });
        return;
      }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    if (window.fsn) fsn.info('Share', 'Download karke share kar lo, is device par direct share nahi hai.');
  };
  return true;
};

window.downloadExportFile = async function(content, fileName, mimeType = 'text/csv;charset=utf-8', opts = {}) {
  if (!content) {
    if (window.fsn) fsn.error('Export Error', 'No data to export.');
    return false;
  }

  // Prepend UTF-8 BOM for CSV/Excel compatibility (shows Rupee ₹ and Hindi properly)
  let blobData = content;
  if (mimeType.includes('csv') && typeof content === 'string' && !content.startsWith('\uFEFF')) {
    blobData = '\uFEFF' + content;
  }

  const blob = (blobData instanceof Blob) ? blobData : new Blob([blobData], { type: mimeType });

  // v760: PDF bahar browser me nahi, app ke andar viewer me khulega (Download/Share andar hi)
  if (!opts.direct && (String(mimeType).includes('pdf') || /\.pdf$/i.test(String(fileName || '')))) {
    return window.openPdfInApp(blob, fileName);
  }
  const isAppleTouch = /iPad|iPhone|iPod/i.test(navigator.userAgent) || 
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  // 1. On iPad / iPhone / Android: Try Web Share API (native "Save to Files", Numbers, AirDrop)
  if (isAppleTouch && navigator.canShare && window.File) {
    try {
      const file = new File([blob], fileName, { type: mimeType });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: fileName,
          text: `TUHH CRM Export: ${fileName}`
        });
        if (window.fsn) fsn.success('Export Ready', `Opened share options for ${fileName}`);
        return true;
      }
    } catch(err) {
      if (err.name === 'AbortError') return true; // User tapped Cancel in share sheet
      console.warn('Web Share failed, falling back to direct download:', err);
    }
  }

  // 2. Direct Blob anchor download
  try {
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = fileName;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();

    // Keep URL alive for 60s for Safari iOS/iPadOS
    setTimeout(() => {
      try { a.remove(); } catch(e) {}
      try { URL.revokeObjectURL(objectUrl); } catch(e) {}
    }, 60000);

    if (window.fsn) fsn.success('Export Ready', `Downloaded ${fileName}`);
    return true;
  } catch(err) {
    console.error('Download error:', err);
    if (window.fsn) fsn.error('Download Failed', err.message || 'Could not save file.');
    return false;
  }
};

/**
 * Universal CSV Export shortcut
 */
window.exportCSV = function(csvContent, fileName) {
  const safeName = (fileName && fileName.endsWith('.csv')) ? fileName : `${fileName || 'Export'}.csv`;
  return window.downloadExportFile(csvContent, safeName, 'text/csv;charset=utf-8');
};

/**
 * Universal Document Print for iPad, iPhone, Android, and Desktop
 * Eliminates "Popup blocked!" alerts and iOS iframe blank printing issues
 */
window.printDocumentHTML = function(htmlContent, title = 'Document', options = {}) {
  const cleanTitle = String(title || 'Document').replace(/[\/\\:*?"<>|]/g, '_');
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || 
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || 
    (window.innerWidth <= 768);

  // Extract body content and preserve all styles if full HTML document was passed
  let cleanHtml = String(htmlContent || '');
  let extractedStyles = '';
  const styleMatches = cleanHtml.match(/<style[^>]*>[\s\S]*?<\/style>/gi);
  if (styleMatches) {
    extractedStyles = styleMatches
      .join('\n')
      .replace(/@page\s*\{[^}]*\}/gi, '');
  }
  const pageSizeRule = options.orientation === 'landscape'
    ? 'A4 landscape'
    : (options.orientation === 'portrait' ? 'A4 portrait' : 'auto');
  const bodyPrintPadding = options.compactPage ? '4mm 5mm' : '8mm 10mm';

  const bodyMatch = cleanHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch) {
    cleanHtml = bodyMatch[1];
  }
  cleanHtml = cleanHtml
    .replace(/<!DOCTYPE[^>]*>/gi, '')
    .replace(/<\/?html[^>]*>/gi, '')
    .replace(/<head[\s\S]*?<\/head>/gi, '')
    .replace(/<title[\s\S]*?<\/title>/gi, '')
    .replace(/<\/?body[^>]*>/gi, '')
    .replace(/@page\s*\{[^}]*\}/gi, '')
    .replace(/<script[\s\S]*?window\.print\(\)[\s\S]*?<\/script>/gi, '');

  // Helper to extract clean text for WhatsApp / Clipboard
  function extractReportText(htmlStr) {
    const tmp = document.createElement('div');
    tmp.innerHTML = htmlStr;
    const txt = tmp.innerText || tmp.textContent || '';
    return txt.replace(/\n\s*\n\s*\n/g, '\n\n').trim();
  }

  // In-App Print Modal for iPad/Mobile and popup-blocked browsers
  function showInAppPrintModal(html, docTitle) {
    const existing = document.getElementById('uhhPrintOverlay');
    if (existing) existing.remove();

    // Clean html: strip any redundant inner toolbars or duplicate print/close buttons
    let sanitizedContent = String(html || '')
      .replace(/<div[^>]*class=["'][^"']*toolbar[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, '')
      .replace(/<div[^>]*class=["'][^"']*mobile-action-bar[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, '')
      .replace(/<button[^>]*onclick=["'][^"']*(?:window\.print|window\.close|triggerPrint)[^"']*["'][^>]*>[\s\S]*?<\/button>/gi, '');

    const isInvDoc = options.isInvestorReport || /investor/i.test(docTitle);

    const overlay = document.createElement('div');
    overlay.id = 'uhhPrintOverlay';
    overlay.className = 'uhh-print-overlay';
    overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;width:100vw;height:100vh;background:rgba(15,23,42,0.92);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);z-index:9999999;display:flex;flex-direction:column;overflow:hidden;box-sizing:border-box;';

    overlay.innerHTML = `
      <style>
        /* Base overlay styles */
        .uhh-print-topbar {
          position: sticky;
          top: 0;
          background: #0F172A;
          color: #FFFFFF;
          padding: 10px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          z-index: 999999;
          box-shadow: 0 2px 10px rgba(0,0,0,0.25);
          box-sizing: border-box;
        }
        .uhh-desktop-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }
        .uhh-mobile-title {
          display: none;
        }
        .uhh-mobile-bottom-bar {
          display: none;
        }
        .uhh-print-body {
          padding: 16px 14px calc(30px + env(safe-area-inset-bottom, 16px));
          background: #F1F5F9;
          flex: 1;
          overflow-y: auto;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }
        #uhhPrintCardInner {
          max-width: 960px;
          margin: 0 auto;
          background: #FFFFFF;
          border-radius: 12px;
          padding: 24px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.08);
          box-sizing: border-box;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }

        /* 📱 Mobile & PWA App Viewport (< 768px) */
        @media (max-width: 768px) {
          .uhh-print-topbar {
            padding: max(8px, env(safe-area-inset-top, 8px)) 12px 8px 12px !important;
            display: flex !important;
            flex-direction: row !important;
            flex-wrap: nowrap !important;
            align-items: center !important;
            justify-content: space-between !important;
            gap: 8px !important;
            min-height: 52px !important;
            background: rgba(15, 23, 42, 0.98) !important;
            backdrop-filter: blur(12px) !important;
            -webkit-backdrop-filter: blur(12px) !important;
          }
          .uhh-desktop-actions {
            display: none !important;
          }
          .uhh-mobile-title {
            display: block !important;
            font-size: 13.5px !important;
            font-weight: 700 !important;
            color: #F8FAFC !important;
            white-space: nowrap !important;
            overflow: hidden !important;
            text-overflow: ellipsis !important;
            max-width: 170px !important;
            text-align: center !important;
            flex: 1 !important;
          }
          .uhh-print-body {
            padding: 12px 10px calc(86px + env(safe-area-inset-bottom, 16px)) 10px !important;
          }
          #uhhPrintCardInner {
            padding: 16px 12px !important;
            border-radius: 12px !important;
            max-width: 100% !important;
            width: 100% !important;
          }

          /* Responsive KPI Grid on Mobile */
          .kpi-row, [class*="kpi-row"] {
            display: grid !important;
            grid-template-columns: repeat(2, 1fr) !important;
            gap: 8px !important;
            margin-bottom: 14px !important;
          }
          .kpi-box:last-child {
            grid-column: span 2 !important;
          }
          .kpi-box {
            padding: 8px !important;
          }
          .kpi-val {
            font-size: 15px !important;
          }

          /* Responsive Header on Mobile */
          .header, [class*="voucher-header"] {
            flex-direction: column !important;
            align-items: flex-start !important;
            gap: 10px !important;
          }
          .company-title {
            font-size: 17px !important;
          }
          .doc-badge {
            align-self: flex-start !important;
            font-size: 10px !important;
            padding: 4px 8px !important;
          }

          /* Table horizontal scroll & sticky employee */
          table {
            min-width: min(620px, 100%) !important;
            width: 100% !important;
            font-size: 11px !important;
          }
          th, td { word-break: break-word; }
          th, td {
            padding: 8px 6px !important;
          }

          /* Native Mobile Floating Action Bar */
          .uhh-mobile-bottom-bar {
            display: flex !important;
            position: fixed !important;
            bottom: 0 !important;
            left: 0 !important;
            right: 0 !important;
            z-index: 9999999 !important;
            background: rgba(15, 23, 42, 0.96) !important;
            backdrop-filter: blur(16px) !important;
            -webkit-backdrop-filter: blur(16px) !important;
            border-top: 1px solid rgba(255, 255, 255, 0.12) !important;
            padding: 10px 12px calc(10px + env(safe-area-inset-bottom, 12px)) 12px !important;
            gap: 8px !important;
            align-items: center !important;
            justify-content: space-around !important;
            box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.35) !important;
          }
          .uhh-mobile-bottom-bar button {
            flex: 1 !important;
            padding: 10px 8px !important;
            border-radius: 10px !important;
            border: none !important;
            font-weight: 700 !important;
            font-size: 12px !important;
            cursor: pointer !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            gap: 5px !important;
            color: #FFFFFF !important;
          }
        }

        /* Print media styles */
        @media print {
          body > *:not(#uhhPrintOverlay) {
            display: none !important;
          }
          #uhhPrintOverlay {
            position: static !important;
            background: #fff !important;
            width: 100% !important;
            height: auto !important;
            display: block !important;
          }
          .no-print, .uhh-print-topbar, .uhh-mobile-bottom-bar, .modal-overlay:not(#uhhPrintOverlay),
          #pwa-bottom-nav, body:not(.auth-logged-out) #pwa-bottom-nav, body:not(.auth-logged-out) #pwa-bottom-nav:not(.auth-nav-hidden),
          .pwa-bottom-nav, .pwa-more-sheet, #pwa-more-sheet, .mobile-header, .mobile-topbar, .topbar, .sidebar, .sidebar-overlay, nav {
            display: none !important;
            visibility: hidden !important;
          }
          .uhh-print-body {
            padding: 0 !important;
            background: #fff !important;
            overflow: visible !important;
          }
          #uhhPrintCardInner {
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
            max-width: 100% !important;
            width: 100% !important;
          }
        }
      </style>

      <!-- Top Action Bar -->
      <div class="uhh-print-topbar no-print">
        <!-- Close Button (Left) -->
        <button type="button" class="uhh-print-close-btn" onclick="document.getElementById('uhhPrintOverlay')?.remove()" style="background:#EF4444;color:#fff;border:none;padding:7px 16px;border-radius:8px;font-weight:800;font-size:12.5px;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:4px;">
          ← Back
        </button>

        ${isInvDoc ? `
          <!-- Investor Document Header: Title in Center, 2 Action Buttons on Right -->
          <div style="font-weight:700;font-size:12.5px;color:#F8FAFC;max-width:320px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            📄 ${escapeHtml(docTitle)}
          </div>

          <div style="display:flex;align-items:center;gap:8px;">
            <button type="button" class="uhh-print-btn" onclick="document.title='${escapeHtml(docTitle).replace(/'/g, "\\'")}';window.print();" style="background:#3A071E;color:#FDE68A;border:none;padding:7px 16px;border-radius:8px;font-weight:700;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;box-shadow:0 1px 3px rgba(58,7,30,0.28);">
              <span>📥</span> Download PDF
            </button>
            <button type="button" class="uhh-print-btn primary" onclick="document.title='${escapeHtml(docTitle).replace(/'/g, "\\'")}';window.print();" style="background:#0F172A;color:#fff;border:1px solid #334155;padding:7px 16px;border-radius:8px;font-weight:700;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
              <span>🖨️</span> Print Report
            </button>
          </div>
        ` : `
          <!-- Mobile Center Title -->
          <div class="uhh-mobile-title">${escapeHtml(docTitle)}</div>

          <!-- Desktop Action Buttons -->
          <div class="uhh-desktop-actions">
            <button type="button" class="uhh-print-btn primary" onclick="window.print()" style="background:#10B981;color:#fff;border:none;padding:7px 14px;border-radius:6px;font-weight:700;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
              🖨️ Print / AirPrint
            </button>
            <button type="button" class="uhh-print-btn" onclick="window.downloadPrintDocAsImage('${escapeHtml(docTitle).replace(/'/g, "\\'")}')" style="background:#3A071E;color:#FDE68A;border:none;padding:7px 12px;border-radius:6px;font-weight:700;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
              📸 Save Image (PNG)
            </button>
            <button type="button" class="uhh-print-btn secondary" onclick="window.downloadExportFile(document.getElementById('uhhPrintCardInner').innerHTML, '${escapeHtml(docTitle).replace(/'/g, "\\'")}.html', 'text/html;charset=utf-8')" style="background:#5E1438;color:#fff;border:none;padding:7px 12px;border-radius:6px;font-weight:700;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
              📥 Save HTML
            </button>
            <button type="button" class="uhh-print-btn" onclick="const t=document.getElementById('uhhPrintCardInner')?.innerText||'';window.open('https://wa.me/?text=' + encodeURIComponent('*' + '${escapeHtml(docTitle)}' + '*\\n\\n' + t.slice(0, 1500)), '_blank')" style="background:#25D366;color:#fff;border:none;padding:7px 12px;border-radius:6px;font-weight:700;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;" title="Share summary on WhatsApp">
              💬 WhatsApp
            </button>
            <button type="button" class="uhh-print-btn" onclick="const t=document.getElementById('uhhPrintCardInner')?.innerText||'';if(navigator.share){navigator.share({title:'${escapeHtml(docTitle).replace(/'/g, "\\'")}',text:t.slice(0,3000)}).catch(()=>{});}else{navigator.clipboard.writeText(t);if(window.fsn?.success)fsn.success('Copied','Share ke liye text copy ho gaya');}" style="background:#B5892D;color:#fff;border:none;padding:7px 12px;border-radius:6px;font-weight:700;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">Share</button>
            <button type="button" class="uhh-print-btn" onclick="const t=document.getElementById('uhhPrintCardInner')?.innerText||'';navigator.clipboard.writeText(t);if(window.fsn?.success) fsn.success('Copied','Report text copied!'); else alert('Report text copied!');" style="background:#475569;color:#fff;border:none;padding:7px 10px;border-radius:6px;font-weight:700;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;" title="Copy report text to clipboard">
              📋 Copy
            </button>
            <span style="font-weight:700;font-size:12px;color:#94A3B8;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-left:6px;">
              ${escapeHtml(docTitle)}
            </span>
          </div>

          <!-- Mobile Print/PDF Button (Right) -->
          <button type="button" class="uhh-print-btn primary" onclick="window.print()" style="background:#10B981;color:#fff;border:none;padding:7px 14px;border-radius:8px;font-weight:800;font-size:12.5px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;">
            🖨️ PDF / Print
          </button>
        `}
      </div>

      <!-- Document Content Canvas (with Subtle TUHH Crest Watermark) -->
      <div class="uhh-print-body">
        <div id="uhhPrintCardInner" class="uhh-report-card" style="position:relative;overflow:hidden;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
          <img src="assets/logo-transparent.png?v=626" alt="" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:260px;opacity:0.045;pointer-events:none;z-index:0;" />
          <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-30deg);font-family:'Fraunces',Georgia,serif;font-size:18px;font-weight:700;letter-spacing:3px;color:rgba(140,98,24,0.04);white-space:nowrap;pointer-events:none;z-index:0;text-transform:uppercase;">THE UNIQUE HAVEN HOMES PVT. LTD.</div>
          ${extractedStyles}
          <div style="position:relative;z-index:1;">${sanitizedContent}</div>
        </div>
      </div>

      ${!isInvDoc ? `
        <!-- 📱 Native Mobile Floating Bottom Sheet Toolbar -->
        <div class="uhh-mobile-bottom-bar no-print">
          <button type="button" onclick="document.title='${escapeHtml(docTitle).replace(/'/g, "\\'")}';window.print()" style="background:#3A071E;">
            ⬇ PDF
          </button>
          <button type="button" onclick="const t=document.getElementById('uhhPrintCardInner')?.innerText||'';window.open('https://wa.me/?text=' + encodeURIComponent('*' + '${escapeHtml(docTitle)}' + '*\\n\\n' + t.slice(0, 1500)), '_blank')" style="background:#25D366;">
            💬 WhatsApp
          </button>
          <button type="button" onclick="window.downloadPrintDocAsImage('${escapeHtml(docTitle).replace(/'/g, "\\'")}')" style="background:#3A071E;color:#FDE68A;">
            📸 Save PNG
          </button>
          <button type="button" onclick="const t=document.getElementById('uhhPrintCardInner')?.innerText||'';navigator.clipboard.writeText(t);if(window.fsn?.success) fsn.success('Copied','Report text copied!'); else alert('Report text copied!');" style="background:#334155;">
            📋 Copy
          </button>
        </div>
      ` : ''}
    `;

    document.body.appendChild(overlay);

    const onEsc = (e) => {
      if (e.key === 'Escape') {
        overlay.remove();
        window.removeEventListener('keydown', onEsc);
      }
    };
    window.addEventListener('keydown', onEsc);

    // Auto-trigger print dialog after short render delay on desktop or when requested
    if (options.autoPrint === true) {
      setTimeout(() => {
        try { window.print(); } catch(e) { console.warn('Auto print failed:', e); }
      }, 450);
    }
  }

  window.injectPngDpiMetadata = async function(pngBlob, dpi = 500) {
    try {
      const buf = await pngBlob.arrayBuffer();
      const src = new Uint8Array(buf);
      // Verify PNG signature (8 bytes) + IHDR chunk (25 bytes -> ends at offset 33)
      if (src.length < 34 || src[0] !== 137 || src[1] !== 80 || src[2] !== 78 || src[3] !== 71) {
        return pngBlob;
      }
      const ppm = Math.round(dpi / 0.0254); // pixels per meter
      const physChunk = new Uint8Array(21); // 4 len + 4 type + 9 data + 4 crc
      const view = new DataView(physChunk.buffer);
      view.setUint32(0, 9, false); // chunk data length = 9
      physChunk[4] = 112; physChunk[5] = 72; physChunk[6] = 89; physChunk[7] = 115; // 'pHYs'
      view.setUint32(8, ppm, false);  // X pixels per unit
      view.setUint32(12, ppm, false); // Y pixels per unit
      physChunk[16] = 1; // unit = meter

      // CRC32 over type + data (bytes 4..16)
      let crc = 0xffffffff;
      for (let i = 4; i < 17; i++) {
        crc ^= physChunk[i];
        for (let b = 0; b < 8; b++) {
          crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
        }
      }
      view.setUint32(17, (crc ^ 0xffffffff) >>> 0, false);

      const out = new Uint8Array(src.length + physChunk.length);
      out.set(src.subarray(0, 33), 0);
      out.set(physChunk, 33);
      out.set(src.subarray(33), 33 + physChunk.length);
      return new Blob([out], { type: 'image/png' });
    } catch (e) {
      return pngBlob;
    }
  };

  window.downloadPrintDocAsImage = async function(title, targetDpi = 500) {
    const el = document.getElementById('uhhPrintCardInner');
    if (!el) return;
    if (typeof html2canvas === 'undefined') {
      alert('Please wait, image renderer is preparing...');
      return;
    }
    try {
      const dpiList = [targetDpi, 500, 300].filter((v, i, a) => a.indexOf(v) === i);
      let canvas = null;
      let usedDpi = 300;
      for (const dpi of dpiList) {
        const sc = Number((dpi / 96).toFixed(4));
        try {
          const c = await html2canvas(el, {
            scale: sc,
            useCORS: true,
            allowTaint: true,
            backgroundColor: '#ffffff'
          });
          if (c && c.width > 0 && c.height > 0) {
            canvas = c;
            usedDpi = dpi;
            break;
          }
        } catch (err) {}
      }
      if (!canvas) throw new Error('Canvas limit exceeded');
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        const hdBlob = await window.injectPngDpiMetadata(blob, usedDpi);
        const filename = `${String(title || 'TUHH_Document').replace(/[\s\/:*?"<>|]/g, '_')}_${usedDpi}DPI.png`;
        const file = new File([hdBlob], filename, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({
            files: [file],
            title: title || 'TUHH Document'
          }).catch(() => {});
          return;
        }
        const url = URL.createObjectURL(hdBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        if (window.fsn?.success) fsn.success('Saved', `Document saved at ${usedDpi} DPI!`);
      }, 'image/png', 1.0);
    } catch(err) {
      console.error('Image capture error:', err);
      alert('Could not generate image: ' + err.message);
    }
  };

  // Provide public alias for in-app preview
  window.previewReportModal = function(h, t) {
    showInAppPrintModal(h, t);
  };

  // v760: Har device par app ke andar hi khulega — bill/receipt/invoice/report/slip
  // bahar new browser/tab me nahi jayega. Back/Download/Share andar hi hai.
  showInAppPrintModal(cleanHtml, cleanTitle);
};

// ═══════════════════════════════════════════════════════════
// 🛡️ UNIVERSAL MODAL, POPUP, REPORT & ESCAPE SAFETY SYSTEM
// Ensures EVERY modal, popup, preview, or report in whole CRM
// has a working close button, backdrop dismissal, and ESC key listener
// ═══════════════════════════════════════════════════════════
(function initUniversalModalManager() {
  'use strict';

  const MODAL_ROOT_SELECTOR = [
    '.modal-overlay',
    '.modal-backdrop',
    '.notif-panel-overlay',
    '.upi-modal-overlay',
    '.luxe-rev-modal-overlay',
    '.sbk-drawer-overlay',
    '.pos-modal-overlay',
    '.photo-viewer-overlay',
    '.od-deposit-modal-overlay',
    '.od-return-modal-overlay',
    '.od-edit-modal-overlay',
    '#waControlPanelModal',
    '#propAutoSyncModalOverlay',
    '#pdfCreatorModalOverlay',
    '#caretakerDeskSheetModalOverlay',
    '#invPreviewModal',
    '#guestSchedulePreviewModal',
    '#staySupportGroupsModal',
    '#guestPassModalOverlay',
    '#tuhhLiveMapOverlay',
    '#tuhhPricingRulesOverlay',
    '#deletedVaultModalOverlay',
    '#uhhPrintOverlay',
    '#uhhCmdPaletteOverlay',
    '#voiceBookingBackdrop',
    '#dirModalBackdrop',
    '[data-tuhh-modal-overlay="1"]'
  ].join(', ');

  window.cleanupBodyScrollLock = function() {
    const activeOverlays = Array.from(document.querySelectorAll(MODAL_ROOT_SELECTOR)).filter(el => {
      if (!el.isConnected) return false;
      if (el.id === 'guestPassModalOverlay' && !el.innerHTML.trim()) return false;
      if (el.id === 'dirModalBackdrop' && getComputedStyle(el).display === 'none') return false;
      return getComputedStyle(el).display !== 'none';
    });
    if (activeOverlays.length > 0) return;

    document.documentElement.classList.remove('tuhh-modal-open');
    document.body.classList.remove('tuhh-modal-open');
    if (document.body.style.position === 'fixed') {
      const topOffset = Math.abs(parseInt(document.body.style.top || '0', 10)) || 0;
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.left = '';
      document.body.style.right = '';
      document.body.style.width = '';
      if (topOffset > 0) {
        try { window.scrollTo(0, topOffset); } catch (e) {}
      }
    }
    window._tuhhWaScrollY = undefined;
  };

  function closeModalElement(node) {
    if (!node) return;
    if (node.id === 'waControlPanelModal' && typeof window._closeWaControlPanel === 'function') {
      window._closeWaControlPanel();
      window.cleanupBodyScrollLock();
      return;
    }
    if (node.id === 'voiceBookingBackdrop' && typeof window.closeVoiceBookingModal === 'function') {
      window.closeVoiceBookingModal();
      window.cleanupBodyScrollLock();
      return;
    }
    if (node.id === 'guestPassModalOverlay') {
      node.innerHTML = '';
      window.cleanupBodyScrollLock();
      return;
    }
    if (node.id === 'dirModalBackdrop') {
      node.style.display = 'none';
      window.cleanupBodyScrollLock();
      return;
    }
    if (node.classList.contains('sbk-drawer-overlay')) {
      if (typeof window.closeBookingDrawer === 'function') window.closeBookingDrawer();
      else node.closest('#sbkDrawerContainer')?.remove();
      window.cleanupBodyScrollLock();
      return;
    }
    if (node.classList.contains('notif-panel-overlay')) {
      node.classList.remove('show');
      setTimeout(() => { node.remove(); window.cleanupBodyScrollLock(); }, 180);
      return;
    }
    node.remove();
    setTimeout(window.cleanupBodyScrollLock, 20);
  }

  window.closeTopModal = function() {
    // 1. In-app print/report overlay
    const printOverlay = document.getElementById('uhhPrintOverlay');
    if (printOverlay) {
      printOverlay.remove();
      window.cleanupBodyScrollLock();
      return true;
    }

    // 2. Booking details drawer
    const drawerOverlay = document.querySelector('.sbk-drawer-overlay');
    if (drawerOverlay) {
      closeModalElement(drawerOverlay);
      return true;
    }

    // 3. Mobile spotlight search overlay
    const mobileSearch = document.getElementById('mobileSearchOverlay');
    if (mobileSearch && mobileSearch.classList.contains('show')) {
      if (typeof window.closeMobileSearch === 'function') window.closeMobileSearch();
      else mobileSearch.classList.remove('show');
      window.cleanupBodyScrollLock();
      return true;
    }

    // 4. Command Palette
    const cmdPalette = document.getElementById('uhhCmdPaletteOverlay');
    if (cmdPalette) {
      cmdPalette.remove();
      window.cleanupBodyScrollLock();
      return true;
    }

    // 5. All visible standard & custom modal overlays
    const modals = Array.from(document.querySelectorAll(MODAL_ROOT_SELECTOR)).filter(el => {
      if (!el.isConnected) return false;
      if (el.id === 'guestPassModalOverlay' && !el.innerHTML.trim()) return false;
      if (el.id === 'dirModalBackdrop' && getComputedStyle(el).display === 'none') return false;
      if (el.id === 'authOverlay' || el.id === 'lockModal') return false;
      return getComputedStyle(el).display !== 'none';
    });
    if (modals.length) {
      const topModal = modals[modals.length - 1];
      closeModalElement(topModal);
      return true;
    }

    // 6. Mobile sidebar drawer
    const sidebar = document.querySelector('.sidebar.mobile-open, .sidebar.mobile-drawer-open');
    if (sidebar) {
      sidebar.classList.remove('mobile-open', 'mobile-drawer-open');
      document.getElementById('sidebarBackdrop')?.classList.remove('active');
      document.getElementById('mobileDrawerBackdrop')?.remove();
      window.cleanupBodyScrollLock();
      return true;
    }

    return false;
  };

  // Global Capture-Phase Escape key handler
  window.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' || e.key === 'Esc') {
      const didClose = window.closeTopModal();
      if (didClose) {
        e.stopPropagation();
        e.preventDefault();
      }
    }
  }, true);

  // Protected Form-Sheet & Dirty Modal Guard (Capture Phase)
  const OVERLAY_SELECTORS = '.modal-overlay, .modal-backdrop, .upi-modal-overlay, .luxe-rev-modal-overlay, .sbk-drawer-overlay, .pos-modal-overlay, .od-deposit-modal-overlay, .od-return-modal-overlay, .od-edit-modal-overlay, #invPreviewModal, #guestSchedulePreviewModal, #staySupportGroupsModal, #waControlPanelModal, #tuhhLiveMapOverlay, #tuhhPricingRulesOverlay, #deletedVaultModalOverlay, #quickGuestPetModal, [data-tuhh-modal-overlay="1"]';

  function findBackdropTarget(el) {
    if (!el || !(el instanceof HTMLElement)) return null;
    if (el.matches(OVERLAY_SELECTORS)) return el;
    return null;
  }

  function isProtectedFormOverlay(overlay) {
    if (!overlay) return false;
    if (overlay.getAttribute('data-sheet-lock') === 'true') return true;
    if (overlay.dataset.uhDirty === '1') return true;
    const hasEditableFields = !!overlay.querySelector('input:not([type="checkbox"]):not([type="radio"]):not([type="search"]):not([id*="Search" i]), textarea:not([readonly])');
    if (!hasEditableFields) return false;
    const actionBtns = Array.from(overlay.querySelectorAll('button'));
    return actionBtns.some(b => /\b(save|submit|add|create|record|update|extend|convert|confirm|apply|recharge|handover)\b/i.test((b.textContent || '').trim()));
  }

  function showSheetProtectedNudge(overlay) {
    const box = overlay.querySelector('.modal-box, .sbk-drawer, .modal-content, [class*="modal-box"], .card') || overlay.firstElementChild;
    if (!box) return;
    box.classList.remove('modal-sheet-nudge');
    void box.offsetWidth;
    box.classList.add('modal-sheet-nudge');
    setTimeout(() => box.classList.remove('modal-sheet-nudge'), 360);

    let toast = box.querySelector('.modal-sheet-guard-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'modal-sheet-guard-toast';
      toast.innerHTML = '<span>🔒 Finish editing or tap <strong>✕ Close</strong></span>';
      box.insertBefore(toast, box.firstChild);
    }
    clearTimeout(overlay._guardToastTimer);
    overlay._guardToastTimer = setTimeout(() => {
      toast?.remove();
    }, 2200);
  }

  // Mark modal dirty when user types or selects inside form inputs
  ['input', 'change'].forEach(evtName => {
    document.addEventListener(evtName, function(e) {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.matches('input[type="search"], [id*="Search" i]')) return;
      const overlay = target.closest(OVERLAY_SELECTORS);
      if (overlay) overlay.dataset.uhDirty = '1';
    }, true);
  });

  // Intercept backdrop click in capture phase BEFORE inline onclick / bubble listeners fire
  document.addEventListener('click', function(e) {
    const backdrop = findBackdropTarget(e.target);
    if (!backdrop) return;
    if (isProtectedFormOverlay(backdrop)) {
      e.stopImmediatePropagation();
      e.preventDefault();
      showSheetProtectedNudge(backdrop);
      return;
    }
    closeModalElement(backdrop);
  }, true);

  // Compact List Density Preference
  window.isCompactListMode = function() {
    try { return localStorage.getItem('tuhh_compact_mode') === '1'; } catch (e) { return false; }
  };
  window.applyCompactListMode = function() {
    document.body?.classList.toggle('uh-compact-mode', window.isCompactListMode());
  };
  window.toggleCompactListMode = function() {
    const next = !window.isCompactListMode();
    try { localStorage.setItem('tuhh_compact_mode', next ? '1' : '0'); } catch (e) {}
    window.applyCompactListMode();
    if (window.fsn?.info) window.fsn.info('Display Density', next ? 'Compact List View ON' : 'Standard Spacing ON');
    if (typeof window.renderAppMenu === 'function' && document.querySelector('.tuhh-menu-wrap')) window.renderAppMenu();
  };
  window.applyCompactListMode();

  function detectFullScreenFixedOverlay(el) {
    if (!el || !(el instanceof HTMLElement) || el.nodeType !== 1) return false;
    if (el.id === 'pwa-bottom-nav' || el.id === 'splashScreen' || el.id === 'notifToastContainer' || el.id === 'app' || el.classList.contains('offline-banner') || el.classList.contains('notif-toast')) {
      return false;
    }
    if (el.matches(MODAL_ROOT_SELECTOR)) return true;
    try {
      const cs = getComputedStyle(el);
      if (cs.position !== 'fixed') return false;
      const rect = el.getBoundingClientRect();
      return rect.width >= window.innerWidth * 0.78 && rect.height >= window.innerHeight * 0.7;
    } catch (e) {
      return false;
    }
  }

  // Universal Scrollability & Sticky Close/Back Enforcer
  function enforceModalAccessibility(modalNode) {
    if (!modalNode || !(modalNode instanceof HTMLElement)) return;
    if (modalNode.id === 'guestPassModalOverlay' && modalNode.firstElementChild) {
      enforceModalAccessibility(modalNode.firstElementChild);
      return;
    }
    if (!detectFullScreenFixedOverlay(modalNode)) return;
    if (modalNode.id === 'uhhPrintOverlay' || modalNode.id === 'uhhCmdPaletteOverlay' || modalNode.id === 'authOverlay' || modalNode.id === 'lockModal') return;

    modalNode.setAttribute('data-tuhh-modal-overlay', '1');

    if (modalNode.style.touchAction === 'none') {
      modalNode.style.touchAction = 'auto';
    }
    modalNode.style.overscrollBehavior = 'contain';

    const isSideDrawer = modalNode.classList.contains('notif-panel-overlay') || modalNode.classList.contains('sbk-drawer-overlay');
    if (!isSideDrawer) {
      modalNode.style.overflowY = 'auto';
      modalNode.style.webkitOverflowScrolling = 'touch';
    }

    const box = modalNode.querySelector('.modal-box, .sbk-drawer, .notif-panel, .modal-content, [class*="modal-box"], .voice-booking-card, .card') || modalNode.firstElementChild;
    if (!box || !(box instanceof HTMLElement)) return;

    box.setAttribute('data-tuhh-modal-card', '1');
    if (box.style.touchAction === 'none') {
      box.style.touchAction = 'pan-y';
    }

    const boxCs = getComputedStyle(box);
    const isFlexColumnCard = boxCs.display === 'flex' && boxCs.flexDirection === 'column';
    if (!isSideDrawer) {
      box.style.maxHeight = 'min(90dvh, calc(100dvh - 20px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)))';
      if (!box.style.marginTop && !box.style.margin) {
        box.style.margin = 'auto';
      }
      if (isFlexColumnCard) {
        const children = Array.from(box.children).filter(c => c instanceof HTMLElement && !c.classList.contains('tuhh-auto-modal-bar'));
        const bodyCandidate = children.find(c => {
          const cs = getComputedStyle(c);
          return cs.overflowY === 'auto' || cs.overflowY === 'scroll' || c.id.toLowerCase().includes('body') || cs.flexGrow !== '0';
        }) || (children.length > 1 ? children[1] : null);
        if (bodyCandidate) {
          bodyCandidate.style.flex = bodyCandidate.style.flex || '1 1 auto';
          bodyCandidate.style.minHeight = '0';
          bodyCandidate.style.overflowY = 'auto';
          bodyCandidate.style.webkitOverflowScrolling = 'touch';
          bodyCandidate.style.overscrollBehavior = 'contain';
          bodyCandidate.style.touchAction = 'pan-y';
        } else {
          box.style.overflowY = 'auto';
          box.style.webkitOverflowScrolling = 'touch';
          box.style.overscrollBehavior = 'contain';
        }
      } else {
        box.style.overflowY = 'auto';
        box.style.webkitOverflowScrolling = 'touch';
        box.style.overscrollBehavior = 'contain';
      }
    }

    const existingClose = box.querySelector('.modal-close, .modal-close-prominent, .notif-panel-close, [class*="close"], button[aria-label*="close" i], button[aria-label*="dismiss" i], button[aria-label*="back" i]') ||
      Array.from(box.querySelectorAll('button')).find(b => {
        const txt = (b.textContent || '').trim();
        const oc = (b.getAttribute('onclick') || '');
        return txt === '✕' || txt === '×' || txt === 'X' || /^close$/i.test(txt) || oc.includes('.remove()') || oc.includes("innerHTML=''") || oc.includes('_closeWaControlPanel');
      });

    if (!existingClose && !box.querySelector('.tuhh-auto-modal-bar')) {
      const bar = document.createElement('div');
      bar.className = 'tuhh-auto-modal-bar';
      const rawTitle = box.querySelector('h1, h2, h3, h4')?.textContent?.trim() || 'Details';
      const shortTitle = rawTitle.length > 34 ? rawTitle.slice(0, 32) + '…' : rawTitle;
      bar.innerHTML = `
        <button type="button" class="tuhh-auto-modal-back" title="Back" aria-label="Back">
          <i class="ti ti-chevron-left"></i> <span>Back</span>
        </button>
        <span class="tuhh-auto-modal-title">${escapeHtml(shortTitle)}</span>
        <button type="button" class="tuhh-auto-modal-close" title="Close (ESC)" aria-label="Close">✕</button>
      `;
      const doClose = () => closeModalElement(modalNode);
      bar.querySelector('.tuhh-auto-modal-back').onclick = doClose;
      bar.querySelector('.tuhh-auto-modal-close').onclick = doClose;
      box.insertBefore(bar, box.firstChild);
    } else if (existingClose && !existingClose.classList.contains('tuhh-close-upgraded')) {
      existingClose.classList.add('tuhh-close-upgraded');
      if (!box.querySelector('.tuhh-modal-sticky-back-row') && !isSideDrawer && !isFlexColumnCard) {
        const parentRow = existingClose.parentElement;
        if (parentRow && parentRow.parentElement === box && box.firstElementChild === parentRow) {
          parentRow.classList.add('tuhh-sticky-modal-head');
        }
      }
    }
  }

  if (typeof MutationObserver !== 'undefined') {
    const observer = new MutationObserver(function(mutations) {
      let removedAny = false;
      for (const mutation of mutations) {
        if (mutation.removedNodes && mutation.removedNodes.length) {
          removedAny = true;
        }
        if (mutation.target && mutation.target instanceof HTMLElement && mutation.target.id === 'guestPassModalOverlay') {
          enforceModalAccessibility(mutation.target);
        }
        for (const node of mutation.addedNodes) {
          if (node.nodeType === 1) {
            enforceModalAccessibility(node);
            node.querySelectorAll?.(MODAL_ROOT_SELECTOR).forEach(enforceModalAccessibility);
          }
        }
      }
      if (removedAny) {
        setTimeout(window.cleanupBodyScrollLock, 30);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  document.querySelectorAll(MODAL_ROOT_SELECTOR).forEach(enforceModalAccessibility);
})();

// ═══════════════════════════════════════════════════════════
// 📱 ZEPTO & MYJIO-STYLE PROFILE, SETTINGS & APP MENU RENDERER
// ═══════════════════════════════════════════════════════════
function renderAppMenu() {
  const versionStr = (typeof APP_VERSION !== 'undefined' && APP_VERSION)
    ? (String(APP_VERSION).startsWith('v') ? APP_VERSION : `v${APP_VERSION}`)
    : 'v696';
  const shortName = (SESSION.displayName || 'Praveen Singh').split('(')[0].trim();
  const initial = shortName.charAt(0).toUpperCase() || 'U';
  const isPraveenAvatar = shortName.toLowerCase().includes('praveen') || (SESSION.email || '').toLowerCase().includes('praveen');
  const avatarHtml = isPraveenAvatar
    ? `<img src="assets/founders/praveen-singh.jpg" alt="${escapeHtml(shortName)}" class="tuhh-avatar-img" onerror="this.outerHTML='<div class=\\'tuhh-avatar-circle\\'>${initial}</div>'" />`
    : `<div class="tuhh-avatar-circle">${initial}</div>`;
  const contactSub = SESSION.phone || SESSION.email || 'The Unique Haven Homes';

  // 🏠 SPECIALIZED CLEAN PROFILE MENU FOR CARETAKERS (Zepto / MyJio App Layout)
  if (SESSION.role === 'caretaker') {
    const assignedRooms = window._myAssignedRooms || [];
    const canonicalCount = (window._myAssignedRoomsSet instanceof Set && window._myAssignedRoomsSet.size) ? window._myAssignedRoomsSet.size : assignedRooms.length;
    const locNames = (SESSION.caretakerLocations || []).map(k => window.CARETAKER_PROPERTY_GROUPS[k]?.shortLabel || k).filter(Boolean);
    const locStr = window._caretakerAssignedLabel || (locNames.length ? locNames.join(' + ') : 'Assigned Homestays');
    const ctNotifCount = window.notifications && window.notifications.getUnreadCount ? window.notifications.getUnreadCount() : 0;
    const ctPerm = (typeof Notification !== 'undefined') ? Notification.permission : 'unsupported';

    const ctHtml = `
      <div class="tuhh-menu-wrap tuhh-profile-page">
        <!-- Sticky Circular Back Header Bar -->
        <div class="tuhh-app-page-topbar">
          <button type="button" class="tuhh-back-circle-btn" onclick="window.crmGoBack ? window.crmGoBack() : navigate('calendar')" title="Go Back" aria-label="Back">
            <i class="ti ti-chevron-left"></i>
          </button>
          <div class="tuhh-app-topbar-title">Profile</div>
          <button type="button" class="tuhh-topbar-pill-btn" onclick="window.notifications && window.notifications.openPanel()">
            <i class="ti ti-bell"></i> ${ctNotifCount > 0 ? `<span class="tuhh-pill-dot">${ctNotifCount}</span>` : 'Alerts'}
          </button>
        </div>

        <!-- Identity Header -->
        <div class="tuhh-identity-hero">
          ${avatarHtml}
          <div class="tuhh-identity-text">
            <div class="tuhh-identity-name">${escapeHtml(shortName)}</div>
            <div class="tuhh-identity-sub">${escapeHtml(contactSub)}</div>
            <div class="tuhh-identity-chip"><span class="tuhh-online-dot"></span> Caretaker · ${escapeHtml(locStr)}</div>
          </div>
        </div>

        <!-- 3-Column Quick Action Tiles -->
        <div class="tuhh-quick-tiles">
          <button type="button" class="tuhh-quick-tile" onclick="navigate('calendar')">
            <span class="tuhh-tile-icon"><i class="ti ti-calendar-event"></i></span>
            <span class="tuhh-tile-label">My Calendar</span>
          </button>
          <button type="button" class="tuhh-quick-tile" onclick="window.notifications && window.notifications.openPanel()">
            <span class="tuhh-tile-icon"><i class="ti ti-bell"></i>${ctNotifCount > 0 ? `<span class="tuhh-tile-badge">${ctNotifCount}</span>` : ''}</span>
            <span class="tuhh-tile-label">Alerts &amp; Feed</span>
          </button>
          <button type="button" class="tuhh-quick-tile" onclick="if(window.shareMyCurrentLocation) shareMyCurrentLocation({silent:false, label:'Caretaker Profile GPS'}).then(r=>{if(r && window.showToast) showToast('📍 Location updated on Admin Map','success');});">
            <span class="tuhh-tile-icon"><i class="ti ti-map-pin"></i></span>
            <span class="tuhh-tile-label">Share GPS</span>
          </button>
        </div>

        <!-- Highlight Strip: Assigned Properties Scope -->
        <div class="tuhh-menu-section">
          <div class="tuhh-section-header">Assigned Property Scope</div>
          <div class="tuhh-menu-group">
            <div class="tuhh-menu-row" onclick="navigate('missing-data')">
            <div class="tuhh-row-icon"><i class="ti ti-alert-triangle"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">Missing Data Bookings</div>
              <div class="tuhh-row-sub">Mobile, naam, guests, amount, ID — kya missing hai</div>
            </div>
            <i class="ti ti-chevron-right tuhh-chevron"></i>
          </div>

          <div class="tuhh-menu-row" onclick="navigate('calendar')">
              <div class="tuhh-row-icon"><i class="ti ti-building-estate"></i></div>
              <div class="tuhh-row-content">
                <div class="tuhh-row-title">${escapeHtml(locStr)}</div>
                <div class="tuhh-row-sub">Tap to view check-ins &amp; room desk sheet</div>
              </div>
              <span class="tuhh-row-value-badge">${canonicalCount} ${canonicalCount === 1 ? 'Property' : 'Properties'}</span>
              <i class="ti ti-chevron-right tuhh-chevron"></i>
            </div>
          </div>
        </div>

        <!-- Section 2: Notifications & Preferences -->
        <div class="tuhh-menu-section">
          <div class="tuhh-section-header">Preferences &amp; Alerts</div>
          <div class="tuhh-menu-group">
            <div class="tuhh-menu-row" onclick="window.notifications && window.notifications.openPanel()">
              <div class="tuhh-row-icon"><i class="ti ti-bell-ringing"></i></div>
              <div class="tuhh-row-content">
                <div class="tuhh-row-title">Notifications &amp; Task Feed</div>
                <div class="tuhh-row-sub">Check-in alerts, room readiness &amp; reminders</div>
              </div>
              ${ctNotifCount > 0 ? `<span class="homeyhuts-badge-pill">${ctNotifCount} NEW</span>` : ''}
              <i class="ti ti-chevron-right tuhh-chevron"></i>
            </div>
            <div class="tuhh-menu-row" onclick="window.notifSettings && window.notifSettings.openSettings()">
              <div class="tuhh-row-icon"><i class="ti ti-bell-cog"></i></div>
              <div class="tuhh-row-content">
                <div class="tuhh-row-title">Notification Settings &amp; Web Push</div>
                <div class="tuhh-row-sub">${ctPerm === 'granted' ? 'Background Push Active · Sound &amp; Vibrate' : 'Tap to enable alerts when app is closed'}</div>
              </div>
              <span class="tuhh-row-tag ${ctPerm === 'granted' ? 'is-ok' : 'is-muted'}">${ctPerm === 'granted' ? 'ACTIVE' : 'SETUP'}</span>
              <i class="ti ti-chevron-right tuhh-chevron"></i>
            </div>
            <div class="tuhh-menu-row" onclick="window.BiometricAuth?.openSettingsModal?.()">
              <div class="tuhh-row-icon"><i class="ti ti-fingerprint"></i></div>
              <div class="tuhh-row-content">
                <div class="tuhh-row-title">Biometric Passkey (Touch ID / Face ID)</div>
                <div class="tuhh-row-sub">Quick device unlock security</div>
              </div>
              <i class="ti ti-chevron-right tuhh-chevron"></i>
            </div>
          </div>
        </div>

        <!-- Section 3: App & Device -->
        <div class="tuhh-menu-section">
          <div class="tuhh-section-header">Help &amp; App</div>
          <div class="tuhh-menu-group">
            <div class="tuhh-menu-row" onclick="if(typeof manualSync === 'function') manualSync(); else window.location.reload();">
              <div class="tuhh-row-icon"><i class="ti ti-refresh"></i></div>
              <div class="tuhh-row-content">
                <div class="tuhh-row-title">Sync Live Bookings &amp; Refresh</div>
                <div class="tuhh-row-sub">Reload latest check-ins &amp; housekeeping tasks</div>
              </div>
              <i class="ti ti-chevron-right tuhh-chevron"></i>
            </div>
          </div>
        </div>

        <!-- Full-Width Log Out Button & App Version (Zepto / MyJio Style) -->
        <button type="button" class="tuhh-logout-pill-btn" onclick="if(confirm('Aap sure hain logout karna chahte hain?')) logout();">
          <i class="ti ti-logout"></i> Log Out
        </button>
        <div class="tuhh-app-version-foot">
          <div>App version ${versionStr}</div>
          <div class="tuhh-app-legal-sub">THE UNIQUE HAVEN HOMES PRIVATE LIMITED</div>
        </div>
      </div>
    `;
    renderShell(ctHtml, 'menu');
    return;
  }

  const roleLabel = ({
    'developer': 'Developer',
    'admin': 'Admin',
    'owner': 'Owner',
    'manager': 'Manager'
  })[SESSION.role] || SESSION.role || 'Host & Administrator';

  const isPureOwner = SESSION.role === 'owner';
  const isAdminRole = SESSION.role === 'admin' || SESSION.role === 'developer';
  const canSeeOpsFinance = isAdminRole || isPureOwner || SESSION.role === 'manager' || SESSION.role === 'moderator';
  const canSeeTeam = !isPureOwner && SESSION.role !== 'viewer' && SESSION.role !== 'subowner';

  const unreadBellCount = window.notifications && window.notifications.getUnreadCount ? window.notifications.getUnreadCount() : 0;
  const pendingApprovalCount = window._pendingCount || 0;
  const totalProps = (window._globalRoomsList || []).length || 21;
  const permStatus = (typeof Notification !== 'undefined') ? Notification.permission : 'unsupported';
  const compactOn = !!(window.isCompactListMode && window.isCompactListMode());

  const html = `
    <div class="tuhh-menu-wrap tuhh-profile-page">
      <!-- Sticky Circular Back Header Bar (Matching Reference Screenshots) -->
      <div class="tuhh-app-page-topbar">
        <button type="button" class="tuhh-back-circle-btn" onclick="window.crmGoBack ? window.crmGoBack() : navigate('dashboard')" title="Go Back" aria-label="Back">
          <i class="ti ti-chevron-left"></i>
        </button>
        <div class="tuhh-app-topbar-title">Profile &amp; Menu</div>
        <button type="button" class="tuhh-topbar-pill-btn" onclick="navigate('settings')">
          <i class="ti ti-settings"></i> Settings
        </button>
      </div>

      <!-- Identity Header (Clean Avatar + Bold Name + Role/Contact) -->
      <div class="tuhh-identity-hero" onclick="navigate('settings')" style="cursor:pointer;" title="Open Global Settings">
        ${avatarHtml}
        <div class="tuhh-identity-text">
          <div class="tuhh-identity-name">${escapeHtml(shortName)}</div>
          <div class="tuhh-identity-sub">${escapeHtml(contactSub)}</div>
          <div class="tuhh-identity-chip"><span class="tuhh-online-dot"></span> ${escapeHtml(roleLabel)} · ${totalProps} Properties</div>
        </div>
        <i class="ti ti-chevron-right tuhh-chevron"></i>
      </div>

      <!-- 3-Column Quick Action Tiles (Matches Screenshot #4) -->
      <div class="tuhh-quick-tiles">
        <button type="button" class="tuhh-quick-tile" onclick="navigate('${isPureOwner ? 'analytics' : 'dashboard'}')">
          <span class="tuhh-tile-icon"><i class="ti ${isPureOwner ? 'ti-chart-bar' : 'ti-layout-dashboard'}"></i></span>
          <span class="tuhh-tile-label">${isPureOwner ? 'Finances' : "Today's Ops"}</span>
        </button>
        <button type="button" class="tuhh-quick-tile" onclick="window.notifications && window.notifications.openPanel()">
          <span class="tuhh-tile-icon"><i class="ti ti-bell"></i>${unreadBellCount > 0 ? `<span class="tuhh-tile-badge">${unreadBellCount}</span>` : ''}</span>
          <span class="tuhh-tile-label">Notifications</span>
        </button>
        <button type="button" class="tuhh-quick-tile" onclick="navigate('${isPureOwner ? 'bookings' : 'settings'}')">
          <span class="tuhh-tile-icon"><i class="ti ${isPureOwner ? 'ti-calendar-check' : 'ti-settings'}"></i></span>
          <span class="tuhh-tile-label">${isPureOwner ? 'Bookings' : 'Settings'}</span>
        </button>
      </div>

      <!-- Highlight Card (Approvals / Finance Hub) -->
      ${(pendingApprovalCount > 0 && !isPureOwner) ? `
      <div class="tuhh-highlight-banner" onclick="navigate('pendingApprovals')">
        <div class="tuhh-highlight-left">
          <span class="tuhh-highlight-pill">${pendingApprovalCount} PENDING</span>
          <div class="tuhh-highlight-title">Website Booking Approvals</div>
          <div class="tuhh-highlight-sub">Approve guest reservations before WhatsApp dispatch</div>
        </div>
        <i class="ti ti-chevron-right tuhh-chevron" style="color:#4A1228;"></i>
      </div>` : ''}

      <!-- Quick Menu Filter Bar -->
      <div class="tuhh-menu-search-bar">
        <i class="ti ti-search tuhh-search-icon"></i>
        <input type="text" id="menuLiveSearch" placeholder="Search pages, settings, actions..." oninput="window.filterAppMenuRows(this.value)" autocomplete="off" />
        <kbd class="tuhh-kbd-pill" onclick="window.openCommandPalette && window.openCommandPalette()" title="Press Ctrl+K">⌘K</kbd>
      </div>

      <!-- SECTION 1: HOSPITALITY OPERATIONS -->
      <div class="tuhh-menu-section">
        <div class="tuhh-section-header">Hospitality Operations</div>
        <div class="tuhh-menu-group">
          <div class="tuhh-menu-row" onclick="navigate('dashboard')">
            <div class="tuhh-row-icon"><i class="ti ti-layout-dashboard"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">Today · Operations Hub</div>
              <div class="tuhh-row-sub">Check-ins, check-outs &amp; live room status</div>
            </div>
            <i class="ti ti-chevron-right tuhh-chevron"></i>
          </div>

          <div class="tuhh-menu-row" onclick="navigate('bookings')">
            <div class="tuhh-row-icon"><i class="ti ti-calendar-check"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">Bookings &amp; Reservations</div>
              <div class="tuhh-row-sub">Direct, Airbnb, payments &amp; guest passes</div>
            </div>
            <i class="ti ti-chevron-right tuhh-chevron"></i>
          </div>

          <div class="tuhh-menu-row" onclick="navigate('calendar')">
            <div class="tuhh-row-icon"><i class="ti ti-calendar"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">Calendar &amp; Availability</div>
            </div>
            <i class="ti ti-chevron-right tuhh-chevron"></i>
          </div>

          <div class="tuhh-menu-row" onclick="navigate('rooms')">
            <div class="tuhh-row-icon"><i class="ti ti-building"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">Properties &amp; Units</div>
              <div class="tuhh-row-sub">${totalProps} properties across Lucknow</div>
            </div>
            <span class="tuhh-row-value-badge">${totalProps}</span>
            <i class="ti ti-chevron-right tuhh-chevron"></i>
          </div>

          <div class="tuhh-menu-row" onclick="navigate('welcome-tv')">
            <div class="tuhh-row-icon"><i class="ti ti-device-tv"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">Welcome TV Studio &amp; Wi-Fi QR</div>
            </div>
            <i class="ti ti-chevron-right tuhh-chevron"></i>
          </div>

          ${(typeof window.canAccessWhatsAppAutomation === 'function' && window.canAccessWhatsAppAutomation()) ? `
            <div class="tuhh-menu-row" onclick="navigate('whatsapp-hub')">
              <div class="tuhh-row-icon" style="color:#059669;"><i class="ti ti-brand-whatsapp"></i></div>
              <div class="tuhh-row-content">
                <div class="tuhh-row-title">WhatsApp Communications</div>
                <div class="tuhh-row-sub">AI bot, Stay Support Groups &amp; schedules</div>
              </div>
              <i class="ti ti-chevron-right tuhh-chevron"></i>
            </div>
          ` : ''}
        </div>
      </div>

      ${canSeeOpsFinance ? `
      <!-- SECTION 2: FINANCE, CLAIMS & AUDIT -->
      <div class="tuhh-menu-section">
        <div class="tuhh-section-header">Money &amp; Finance</div>
        <div class="tuhh-menu-group">
          <div class="tuhh-menu-row" onclick="navigate('claims')">
            <div class="tuhh-row-icon"><i class="ti ti-building-bank"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">TUHH-OD &amp; Claims Hub</div>
            </div>
            <i class="ti ti-chevron-right tuhh-chevron"></i>
          </div>

          <div class="tuhh-menu-row" onclick="navigate('investors')">
            <div class="tuhh-row-icon"><i class="ti ti-chart-pie"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">Investor Reports &amp; P&amp;L</div>
            </div>
            <i class="ti ti-chevron-right tuhh-chevron"></i>
          </div>

          <div class="tuhh-menu-row" onclick="navigate('expenses')">
            <div class="tuhh-row-icon"><i class="ti ti-receipt-2"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">Company Expenses &amp; Outflows</div>
            </div>
            <i class="ti ti-chevron-right tuhh-chevron"></i>
          </div>

          ${!isPureOwner ? `
            <div class="tuhh-menu-row" onclick="navigate('laundry')">
              <div class="tuhh-row-icon"><i class="ti ti-wash-machine"></i></div>
              <div class="tuhh-row-content">
                <div class="tuhh-row-title">Laundry &amp; Linen Tracker</div>
              </div>
              <i class="ti ti-chevron-right tuhh-chevron"></i>
            </div>
          ` : ''}

          <div class="tuhh-menu-row" onclick="navigate('ca-audit')">
            <div class="tuhh-row-icon"><i class="ti ti-briefcase"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">CA Audit Pack &amp; GST</div>
            </div>
            <i class="ti ti-chevron-right tuhh-chevron"></i>
          </div>
        </div>
      </div>` : ''}

      ${canSeeTeam ? `
      <!-- SECTION 3: TEAM & FIELD OPERATIONS -->
      <div class="tuhh-menu-section">
        <div class="tuhh-section-header">Team &amp; Field</div>
        <div class="tuhh-menu-group">



          <div class="tuhh-menu-row" onclick="navigate('attendance')">
            <div class="tuhh-row-icon"><i class="ti ti-clipboard-check"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">Staff Attendance &amp; Shifts</div>
            </div>
            <i class="ti ti-chevron-right tuhh-chevron"></i>
          </div>

          <div class="tuhh-menu-row" onclick="navigate('tasks')">
            <div class="tuhh-row-icon"><i class="ti ti-checklist"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">Tasks &amp; Housekeeping</div>
            </div>
            <i class="ti ti-chevron-right tuhh-chevron"></i>
          </div>

          <div class="tuhh-menu-row" onclick="navigate('advance')">
            <div class="tuhh-row-icon"><i class="ti ti-gift"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">Staff Advances &amp; Petrol Claims</div>
            </div>
            <i class="ti ti-chevron-right tuhh-chevron"></i>
          </div>
        </div>
      </div>` : ''}

      <!-- SECTION 4: ACCOUNT & SYSTEM PREFERENCES -->
      <div class="tuhh-menu-section">
        <div class="tuhh-section-header">Other Information &amp; Settings</div>
        <div class="tuhh-menu-group">
          <div class="tuhh-menu-row" onclick="window.openPreferences ? window.openPreferences() : navigate('settings')">
            <div class="tuhh-row-icon"><i class="ti ti-palette"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">Display &amp; Themes</div>
              <div class="tuhh-row-sub">Theme presets &amp; visual appearance</div>
            </div>
            <i class="ti ti-chevron-right tuhh-chevron"></i>
          </div>

          <div class="tuhh-menu-row" onclick="window.toggleCompactListMode()">
            <div class="tuhh-row-icon"><i class="ti ti-layout-list"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">Compact List View</div>
              <div class="tuhh-row-sub">${compactOn ? 'Tighter table &amp; card spacing ON' : 'Standard comfortable spacing'}</div>
            </div>
            <span class="tuhh-row-tag ${compactOn ? 'is-ok' : 'is-muted'}">${compactOn ? 'ON' : 'OFF'}</span>
          </div>

          <div class="tuhh-menu-row" onclick="window.notifications && window.notifications.openPanel()">
            <div class="tuhh-row-icon"><i class="ti ti-bell"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">Notifications</div>
              <div class="tuhh-row-sub">Activity feed, overdue reminders &amp; updates</div>
            </div>
            ${unreadBellCount > 0 ? `<span class="homeyhuts-badge-pill">${unreadBellCount}</span>` : ''}
            <i class="ti ti-chevron-right tuhh-chevron"></i>
          </div>

          <div class="tuhh-menu-row" onclick="${isAdminRole ? "window._settingsActiveTab='alerts';navigate('settings');" : "window.notifSettings && window.notifSettings.openSettings();"}">
            <div class="tuhh-row-icon"><i class="ti ti-bell-cog"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">Notifications &amp; Sound</div>
              <div class="tuhh-row-sub">${permStatus === 'granted' ? 'Background Push Active' : 'Enable Push &amp; sound alerts'}</div>
            </div>
            <span class="tuhh-row-tag ${permStatus === 'granted' ? 'is-ok' : 'is-muted'}">${permStatus === 'granted' ? 'ON' : 'SETUP'}</span>
            <i class="ti ti-chevron-right tuhh-chevron"></i>
          </div>

          <div class="tuhh-menu-row" onclick="if(typeof closeMoreDrawer==='function')closeMoreDrawer();window.BiometricAuth?.openSettingsModal?.();">
            <div class="tuhh-row-icon"><i class="ti ti-fingerprint"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">Biometric Passkey (Touch ID / Face ID)</div>
            </div>
            <i class="ti ti-chevron-right tuhh-chevron"></i>
          </div>

          ${isAdminRole ? `
            <div class="tuhh-menu-row" onclick="navigate('user-mgmt')">
              <div class="tuhh-row-icon"><i class="ti ti-user-shield"></i></div>
              <div class="tuhh-row-content">
                <div class="tuhh-row-title">User Management &amp; Permissions</div>
              </div>
              <i class="ti ti-chevron-right tuhh-chevron"></i>
            </div>
          ` : ''}

          <div class="tuhh-menu-row" onclick="navigate('settings')">
            <div class="tuhh-row-icon"><i class="ti ti-settings"></i></div>
            <div class="tuhh-row-content">
              <div class="tuhh-row-title">Global Settings &amp; Brand</div>
              <div class="tuhh-row-sub">Check-in times, contacts &amp; system config</div>
            </div>
            <i class="ti ti-chevron-right tuhh-chevron"></i>
          </div>

          ${!isPureOwner ? `
            <div class="tuhh-menu-row" onclick="navigate('help')">
              <div class="tuhh-row-icon"><i class="ti ti-help-circle"></i></div>
              <div class="tuhh-row-content">
                <div class="tuhh-row-title">Help Center &amp; Operating Guide</div>
              </div>
              <i class="ti ti-chevron-right tuhh-chevron"></i>
            </div>
          ` : ''}
        </div>
      </div>

      <!-- Full-Width Rounded Log Out Button + App Version (Matching Zepto & MyJio Screenshots) -->
      <button type="button" class="tuhh-logout-pill-btn" onclick="if(confirm('Aap sure hain logout karna chahte hain?')) document.getElementById('logoutBtn')?.click();">
        <i class="ti ti-logout"></i> Log Out
      </button>
      <div class="tuhh-app-version-foot">
        <div>App version ${versionStr}</div>
        <div class="tuhh-app-legal-sub">THE UNIQUE HAVEN HOMES PRIVATE LIMITED &middot; CIN U55101UP2026PTC244637</div>
      </div>
    </div>
  `;
  renderShell(html, 'menu');
}
window.renderAppMenu = renderAppMenu;

window.filterAppMenuRows = function(query) {
  const q = (query || '').toLowerCase().trim();
  const rows = document.querySelectorAll('.tuhh-menu-row, .homeyhuts-menu-row');
  const sections = document.querySelectorAll('.tuhh-menu-section');
  let visibleCount = 0;
  
  rows.forEach(row => {
    const text = (row.textContent || '').toLowerCase();
    const match = !q || text.includes(q);
    row.style.display = match ? 'flex' : 'none';
    if (match) visibleCount++;
  });

  sections.forEach(sec => {
    const visibleInSec = sec.querySelectorAll('.tuhh-menu-row:not([style*="display: none"]), .homeyhuts-menu-row:not([style*="display: none"])').length;
    sec.style.display = visibleInSec > 0 ? 'block' : 'none';
  });

  let emptyState = document.getElementById('menuEmptySearchNotice');
  if (q && visibleCount === 0) {
    if (!emptyState) {
      emptyState = document.createElement('div');
      emptyState.id = 'menuEmptySearchNotice';
      emptyState.className = 'homeyhuts-menu-empty-notice';
      const container = document.querySelector('.tuhh-menu-wrap') || document.querySelector('.homeyhuts-menu-list');
      if (container) container.appendChild(emptyState);
    }
    emptyState.style.display = 'block';
    emptyState.innerHTML = `
      <div style="text-align:center;padding:24px 16px;color:#64748B;">
        <div style="font-size:28px;margin-bottom:8px;">🔍</div>
        <div style="font-size:14px;font-weight:700;color:#1E293B;">No direct menu item matched "${escapeHtml(q)}"</div>
        <div style="font-size:12px;margin-top:4px;margin-bottom:12px;color:#64748B;">Try global search across bookings, tasks, and PMS pages</div>
        <button type="button" onclick="window.openCommandPalette && window.openCommandPalette('${escapeHtml(q)}')" style="background:var(--primary);color:#fff;border:none;border-radius:20px;padding:8px 18px;font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(58,7,30,0.25);">
          Open in Command Palette (⌘K) ➔
        </button>
      </div>
    `;
  } else if (emptyState) {
    emptyState.style.display = 'none';
  }
};

// ─── VIL-103 (The Pink House) 2-Floor Offline Split Helpers ───
window.getPinkSplitPart = function(bOrNotes) {
  const n = typeof bOrNotes === 'string' ? bOrNotes : (bOrNotes?.notes || '');
  const m = String(n).match(/\[PINK_UNIT:\s*([^\]]+)\]/i);
  if (!m) return null;
  const raw = m[1].trim();
  if (/white\s*house|2\s*bhk|3rd/i.test(raw)) return 'Whitehouse 2 BHK (3rd Floor)';
  if (/pink|3\s*bhk|2nd/i.test(raw)) return 'Pink 3 BHK (2nd Floor)';
  return raw;
};

window.doPinkSplitsConflict = function(bA, bB) {
  const ridA = String(bA?.room_id || '').trim().toUpperCase();
  const ridB = String(bB?.room_id || '').trim().toUpperCase();
  if (ridA !== 'VIL-103' || ridB !== 'VIL-103') return true;
  const pA = window.getPinkSplitPart(bA);
  const pB = window.getPinkSplitPart(bB);
  // Distinct split units (Pink 3 BHK 2nd Fl vs Whitehouse 2 BHK 3rd Fl) NEVER conflict
  if (pA && pB && pA !== pB) return false;
  return true;
};

window.syncPinkSplitSelectorVisibility = function() {
  const wrap = document.getElementById('pinkSplitPartWrap');
  const sel = document.getElementById('pinkSplitPart');
  if (!wrap) return;
  const rid = String(document.getElementById('roomId')?.value || '').trim().toUpperCase();
  const modeEl = document.getElementById('bookingMode');
  const isOnline = modeEl ? modeEl.value === 'Online-Airbnb' : false;
  const show = (rid === 'VIL-103' && !isOnline);
  wrap.style.display = show ? 'block' : 'none';
  if (!show && sel) sel.value = '';
};





