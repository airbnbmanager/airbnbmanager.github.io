/**
 * Calendar Module — Classic Airbnb-Style Month Grid
 * THE UNIQUE HAVEN HOMES PRIVATE LIMITED
 */

async function renderReports(forceRefresh = false) {
  const currentKey = (window.SESSION && SESSION.currentPage === 'calendar') ? 'calendar' : 'reports';
  const nowTs = Date.now();
  const calCache = window._calDataCache;
  const cacheValid = !forceRefresh && calCache && (nowTs - calCache.ts < 45000) && Array.isArray(calCache.roomsData) && Array.isArray(calCache.allBks);

  if (!cacheValid) {
    renderShell(`<div class="loading">📅 Loading calendar...</div>`, currentKey);
  }

  try {
    // Background Auto-Sync iCal from Airbnb & OTAs (skip for Caretaker read-only view)
  if (window.SESSION?.role !== 'caretaker' && window.ICAL_SYNC && typeof window.ICAL_SYNC.syncAll === 'function') {
    const lastSync = window._lastCalAutoSync || 0;
    if (Date.now() - lastSync > 3 * 60 * 1000) {
      window._lastCalAutoSync = Date.now();
      window.ICAL_SYNC.syncAll().then(res => {
        if (res && res.created > 0) {
          console.log('[Calendar AutoSync] Created new items, re-rendering:', res.created);
          window._calDataCache = null;
          if (typeof window.renderReports === 'function') window.renderReports(true);
        }
      }).catch(console.warn);
    }
  }

  let roomsData = [];
  let allActiveBookings = [];

  if (cacheValid) {
    roomsData = calCache.roomsData;
    allActiveBookings = calCache.allBks;
  } else {
    // Fetch rooms & first 1000 active bookings in parallel (wrap Postgrest builders with Promise.resolve before .catch)
    const [roomsRes, bksFirstRes] = await Promise.all([
      Promise.resolve(sb.from('rooms').select('*').order('unit_no')).catch(e => ({ error: e })),
      Promise.resolve(
        sb.from('guest_register')
          .select('booking_id, room_id, check_in, check_out, check_in_time, check_out_time, guest_name, phone, booking_mode, total_amount, is_cancelled, verification_status, notes, has_vehicle, vehicle_name, vehicle_number, client_rating')
          .neq('is_cancelled', true)
          .neq('verification_status', 'rejected')
          .order('check_in', { ascending: true })
          .range(0, 999)
      ).catch(e => ({ error: e }))
    ]);

    if (!roomsRes.error && roomsRes.data && roomsRes.data.length > 0) {
      roomsData = roomsRes.data;
    } else {
      try {
        const fallback = await sb.from('rooms').select('room_id, unit_no, nickname, property_name');
        roomsData = fallback.data || [];
      } catch (e) {}
    }

    // Fallback to cached or UHHS_PROPERTIES if query ever fails
    if (!roomsData || roomsData.length === 0) {
      if (window._allRoomsCache && window._allRoomsCache.length > 0) {
        roomsData = window._allRoomsCache;
      } else if (window.UHHS_PROPERTIES && window.UHHS_PROPERTIES.length > 0) {
        const UNIT_TO_ROOM = {
          '101': 'VIL-108', '102': 'VIL-105', '103': 'VIL-106', '104': 'LUL-402',
          '105': 'GOM-302', '106': 'GOM-301', '107': 'GOM-501', '108': 'GOM-102',
          '109': 'GOM-401', '110': 'VIL-101', '111': 'GOM-202', '112': 'VIL-103',
          '114': 'VIL-102', '115': 'GOM-201', '116': 'VIL-107', '117': 'GOM-101'
        };
        roomsData = window.UHHS_PROPERTIES.map(p => ({
          room_id: p.room_id || UNIT_TO_ROOM[p.unit_no] || ('UHHS-' + p.unit_no),
          unit_no: p.unit_no,
          nickname: p.nickname || p.property_name,
          property_name: p.property_name
        }));
      }
    }

    const firstChunk = (!bksFirstRes.error && Array.isArray(bksFirstRes.data)) ? bksFirstRes.data : [];
    allActiveBookings.push(...firstChunk.filter(b => b.verification_status !== 'pending' && b.verification_status !== 'phone_verified'));

    // Fetch remaining chunks in parallel batches if first chunk hit the 1000-row cap
    if (firstChunk.length === 1000) {
      let offset = 1000;
      while (offset < 8000) {
        const batchOffsets = [offset, offset + 1000, offset + 2000];
        const batchRes = await Promise.all(batchOffsets.map(off =>
          Promise.resolve(
            sb.from('guest_register')
              .select('booking_id, room_id, check_in, check_out, check_in_time, check_out_time, guest_name, phone, booking_mode, total_amount, is_cancelled, verification_status, notes, has_vehicle, vehicle_name, vehicle_number, client_rating')
              .neq('is_cancelled', true)
              .neq('verification_status', 'rejected')
              .order('check_in', { ascending: true })
              .range(off, off + 999)
          ).catch(e => ({ error: e }))
        ));
        let done = false;
        for (const r of batchRes) {
          const ch = (!r.error && Array.isArray(r.data)) ? r.data : [];
          allActiveBookings.push(...ch.filter(b => b.verification_status !== 'pending' && b.verification_status !== 'phone_verified'));
          if (ch.length < 1000) { done = true; break; }
        }
        if (done) break;
        offset += 3000;
      }
    }

    window._calDataCache = {
      ts: Date.now(),
      roomsData,
      allBks: allActiveBookings,
      paidByMonth: {}
    };
  }
  const bookings = { data: allActiveBookings };

  // 🏠 CARETAKER PROPERTY ENFORCEMENT: Filter rooms and bookings strictly to assigned properties
  if (window.SESSION?.role === 'caretaker') {
    if ((!window._myAssignedRooms || !window._myAssignedRooms.length) && typeof window.resolveCaretakerRooms === 'function') {
      await window.resolveCaretakerRooms();
    }
    const isAllowed = rid => typeof window.isRoomAssignedToCaretaker === 'function'
      ? window.isRoomAssignedToCaretaker(rid)
      : (window._myAssignedRooms || []).includes(rid);
    roomsData = (roomsData || []).filter(r => isAllowed(r.room_id));
    if (bookings && bookings.data) {
      bookings.data = bookings.data.filter(b => isAllowed(b.room_id));
    }
    if (!roomsData.length) {
      renderShell(`
        <div class="card" style="max-width:460px;margin:40px auto;padding:28px;text-align:center;border-radius:16px;border:1.5px solid #FECACA;background:#FEF2F2;">
          <div style="font-size:34px;margin-bottom:8px;">🏠</div>
          <h3 style="margin:0 0 8px;color:#991B1B;">No Property Assigned Yet</h3>
          <p style="font-size:13px;color:#7F1D1D;margin:0 0 16px;">Aapke caretaker account ke liye abhi koi property assign nahi hui hai. Admin / Praveen se property assign karwayein.</p>
          <button type="button" onclick="navigate('menu')" class="btn-sm" style="background:#065F46;color:#fff;border:none;padding:9px 16px;border-radius:8px;font-weight:800;cursor:pointer;">☰ Open Menu</button>
        </div>
      `, currentKey);
      return;
    }
  }

  const LOCATION_ORDER = [
    // 1. 10 properties Vikalp Khand (Chinhat 10 Flats)
    'GOM-101', 'GOM-102', 'GOM-201', 'GOM-202', 'GOM-301', 'GOM-302', 'GOM-401', 'GOM-402', 'Flat 402', 'GOM-501', 'GOM-502',
    // 2. 3 properties Vishesh Khand
    'VIL-103', 'VIL-104', 'VIL-105',
    // 3. Gomti Grand Villa
    'VIL-101',
    // 4. Whitehouse
    'VIL-102',
    // 5. Celebrity Garden
    'LUL-402',
    // 6. Madhav Kunj (4 properties)
    'VIL-107', 'VIL-106', 'VIL-108', 'LUL-101',
    // 7. Indira Nagar / Bhoothnath
    'VIL-110'
  ];
  if (Array.isArray(roomsData)) {
    roomsData.sort((a, b) => {
      const ia = LOCATION_ORDER.indexOf(a.room_id);
      const ib = LOCATION_ORDER.indexOf(b.room_id);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });
  }

  const allRooms = roomsData;
  const allBks = bookings.data || [];

  window._allRoomsCache = allRooms;
  // Airbnb Block toggle state (default OFF), shared with Settings
  try {
    const cfgRes = await sb.from('app_settings').select('value').eq('key','airbnb_date_block_toggle').limit(1);
    const row = cfgRes?.data?.[0];
    const parsed = row ? (typeof row.value === 'string' ? JSON.parse(row.value) : row.value) : null;
    window._airbnbBlockCfg = { global: parsed?.global === true, rooms: parsed?.rooms || {} };
  } catch(e) { window._airbnbBlockCfg = window._airbnbBlockCfg || { global:false, rooms:{} }; }
  const airbnbBlockToggleHtml = (r, compact) => {
    if (!['owner','admin','developer'].includes(window.SESSION?.role || '')) return '';
    const cfg = window._airbnbBlockCfg || {global:false,rooms:{}};
    const on = !!(cfg.global && cfg.rooms[r.room_id]);
    return `<label title="ON karne par hi is property ki date Airbnb par Maintenance block hogi" style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;flex-shrink:0;background:${on?'#3A071E':'#F1F5F9'};color:${on?'#FDE68A':'#64748B'};border:1px solid ${on?'#3A071E':'#CBD5E1'};border-radius:999px;padding:${compact?'2px 7px':'4px 9px'};font-size:${compact?'9px':'10.5px'};font-weight:800;white-space:nowrap;" onclick="event.stopPropagation()"><span data-airbnb-block-label="${r.room_id}">Airbnb Block ${on?'ON':'OFF'}</span><input type="checkbox" data-airbnb-block-room="${r.room_id}" ${on?'checked':''} style="width:13px;height:13px;accent-color:#3A071E;cursor:pointer;margin:0;" onchange="window.handleAirbnbBlockCalendarToggle && window.handleAirbnbBlockCalendarToggle(,'${r.room_id}', this.checked)" /></label>`;
  };

  const yr = window._calY ?? new Date().getFullYear();
  const mo = window._calM ?? new Date().getMonth();
  let globalProp = (typeof window.getGlobalSelectedProperty === 'function') ? window.getGlobalSelectedProperty() : '';
  if (window.SESSION?.role === 'caretaker' && globalProp && !allRooms.some(r => (window.normalizeRoomKey ? window.normalizeRoomKey(r.room_id) === window.normalizeRoomKey(globalProp) : r.room_id === globalProp))) {
    try { localStorage.removeItem('uhhs_global_prop_filter'); } catch(e) {}
    globalProp = '';
    window._calRoom = 'all';
  }
  let selRoom = (globalProp && globalProp !== 'all') ? globalProp : (window._calRoom || 'all');
  if (window.SESSION?.role === 'caretaker' && selRoom !== 'all' && !allRooms.some(r => (window.normalizeRoomKey ? window.normalizeRoomKey(r.room_id) === window.normalizeRoomKey(selRoom) : r.room_id === selRoom))) {
    selRoom = 'all';
    window._calRoom = 'all';
  }

  const mName = new Date(yr, mo, 1).toLocaleString('default', { month: 'long' });
  const dim = new Date(yr, mo + 1, 0).getDate();
  const mp = `${yr}-${String(mo + 1).padStart(2, '0')}`;
  const todayStr = window.getHotelToday ? window.getHotelToday() : new Date(Date.now() - 11 * 3600 * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

  // ─── Monthly stats (Scoped to selected room if filtered) ───
  const isBkBlocked = b => (b.booking_id && String(b.booking_id).startsWith('BLK_')) ||
                           (b.guest_name || '').toLowerCase().includes('blocked') ||
                           b.booking_mode === 'Offline-Blocked';

  const displayRooms = (selRoom && selRoom !== 'all') ? allRooms.filter(r => r.room_id === selRoom) : allRooms;
  const targetRoomIds = new Set(displayRooms.map(r => r.room_id));
  const mb = allBks.filter(b => b.check_in?.startsWith(mp) && (selRoom === 'all' || targetRoomIds.has(b.room_id)));
  const paidCache = window._calDataCache?.paidByMonth || {};
  let pm = (!forceRefresh && paidCache[mp]) ? paidCache[mp] : null;
  if (!pm) {
    // Only fetch payments for the current month's bookings + active timeline bookings (instead of 2000+ historical rows)
    const activeIds = new Set(mb.map(b => b.booking_id));
    allBks.forEach(b => {
      if (b.check_out >= `${mp}-01` && b.check_in <= `${mp}-31`) activeIds.add(b.booking_id);
    });
    pm = await getPaidMap(Array.from(activeIds));
    if (window._calDataCache) {
      window._calDataCache.paidByMonth = window._calDataCache.paidByMonth || {};
      window._calDataCache.paidByMonth[mp] = pm;
    }
  }
  const rev = mb.reduce((s, b) => s + (pm[b.booking_id] || 0), 0);
  const realMb = mb.filter(b => !isBkBlocked(b));
  const blockedMbCount = mb.length - realMb.length;
  const onCount = realMb.filter(b => (window.getBookingSource ? window.getBookingSource(b).type === 'airbnb' : b.booking_mode === 'Online-Airbnb')).length;
  const bcomCount = realMb.filter(b => (window.getBookingSource ? window.getBookingSource(b).type === 'booking_com' : (b.booking_mode || '').toLowerCase().includes('booking.com'))).length;
  const offCount = Math.max(0, realMb.length - onCount - bcomCount);

  let reviewFollowupsMap = {};
  try {
    reviewFollowupsMap = JSON.parse(localStorage.getItem('uh_airbnb_review_followups') || '{}');
  } catch(e) {}

  const isReviewedBooking = (b) => {
    if (!b) return false;
    const bSrc = (typeof window.getBookingSource === 'function') ? window.getBookingSource(b) : null;
    const isOnlineAirbnb = bSrc ? (bSrc.type === 'airbnb') : (b.booking_mode === 'Online-Airbnb' || !!b.airbnb_confirmation_code);
    if (!isOnlineAirbnb) return false;
    if (Number(b.client_rating || 0) >= 4) return true;
    if (reviewFollowupsMap[b.booking_id] && reviewFollowupsMap[b.booking_id].status === 'review_received') return true;
    return false;
  };

  const reviewCount = realMb.filter(isReviewedBooking).length;

  // Helper to map aliases (FLAT101, 101, GOM101) to canonical room_id
  function getCanonicalRoomId(rid) {
    if (!rid) return '';
    const clean = String(rid).replace(/[\s\-_]/g, '').toUpperCase();
    for (const r of displayRooms) {
      const rClean = String(r.room_id || '').replace(/[\s\-_]/g, '').toUpperCase();
      const uClean = String(r.unit_no || '').replace(/[\s\-_]/g, '').toUpperCase();
      if (clean === rClean || (uClean && clean === uClean)) {
        return r.room_id;
      }
    }
    if (clean.endsWith('101') && !clean.startsWith('VIL') && !clean.startsWith('LUL')) return 'GOM-101';
    if (clean.endsWith('102') && !clean.startsWith('VIL')) return 'GOM-102';
    if (clean.endsWith('201')) return 'GOM-201';
    if (clean.endsWith('202')) return 'GOM-202';
    if (clean.endsWith('301')) return 'GOM-301';
    if (clean.endsWith('302')) return 'GOM-302';
    if (clean.endsWith('401')) return 'GOM-401';
    if (clean.endsWith('402')) {
      const f402 = displayRooms.find(r => r.room_id === 'Flat 402' || r.room_id === 'GOM-402');
      return f402 ? f402.room_id : 'Flat 402';
    }
    if (clean.endsWith('501')) return 'GOM-501';
    if (clean.endsWith('502')) return 'GOM-502';
    return rid;
  }

  // Occupancy for filtered rooms
  const bMap = {};
  allBks.forEach(b => {
    if (!b.check_in || !b.check_out || !b.room_id) return;
    const canRid = getCanonicalRoomId(b.room_id);
    if (b.check_in === b.check_out) {
      // Same-day / Day-use booking (0 nights / 1 day)
      const _bkey = `${canRid}_${b.check_in}`;
      if (!bMap[_bkey]) bMap[_bkey] = [];
      bMap[_bkey].push(b);
    } else {
      let c = b.check_in;
      while (c < b.check_out) {
        const _bkey = `${canRid}_${c}`;
        if (!bMap[_bkey]) bMap[_bkey] = [];
        bMap[_bkey].push(b);
        c = dateAdd(c, 1);
      }
    }
  });

  // Prioritize real guest bookings over placeholder blocked slots & deduplicate
  Object.keys(bMap).forEach(k => {
    const list = bMap[k];
    const realBks = list.filter(x => !isBkBlocked(x));
    if (realBks.length > 0) {
      // Real bookings always supersede dummy blocks on that cell
      bMap[k] = realBks;
    } else {
      // Deduplicate dummy blocked slots so multiple iCal syncs don't stack duplicates
      const uniqueBlks = [];
      const seenIds = new Set();
      list.forEach(blk => {
        const idKey = blk.booking_id || `${blk.check_in}_${blk.check_out}`;
        if (!seenIds.has(idKey)) {
          seenIds.add(idKey);
          uniqueBlks.push(blk);
        }
      });
      bMap[k] = uniqueBlks.slice(0, 1);
    }
  });

  const totalRoomNights = displayRooms.length * dim;
  let bookedNights = 0;
  let realGuestBookedNights = 0;
  displayRooms.forEach(r => {
    for (let d = 1; d <= dim; d++) {
      const ds = `${yr}-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const slot = bMap[`${r.room_id}_${ds}`];
      if (slot) {
        bookedNights++;
        if (slot.some(x => !isBkBlocked(x))) realGuestBookedNights++;
      }
    }
  });
  const occ = totalRoomNights > 0 ? Math.round(bookedNights / totalRoomNights * 100) : 0;
  const realGuestOcc = totalRoomNights > 0 ? Math.round(realGuestBookedNights / totalRoomNights * 100) : 0;
  window._calKpiDetails = {
    occ, realGuestOcc, bookedNights, realGuestBookedNights, totalRoomNights, rev,
    bookingsCount: realMb.length, blockedCount: blockedMbCount, mName, yr, roomsCount: displayRooms.length, dim
  };

  // ─── Property selector (Grouped strictly location-wise) ───
  const CAL_LOCATION_GROUPS = [
    { label: '📍 Vikalp Khand (10 Properties)', ids: ['GOM-101', 'GOM-102', 'GOM-201', 'GOM-202', 'GOM-301', 'GOM-302', 'GOM-401', 'GOM-402', 'Flat 402', 'GOM-501', 'GOM-502'] },
    { label: '📍 Vishesh Khand (3 Properties)', ids: ['VIL-103', 'VIL-104', 'VIL-105'] },
    { label: '📍 Gomti Grand Villa', ids: ['VIL-101'] },
    { label: '📍 Whitehouse', ids: ['VIL-102'] },
    { label: '📍 Celebrity Garden', ids: ['LUL-402'] },
    { label: '📍 Madhav Kunj (4 Properties)', ids: ['VIL-107', 'VIL-106', 'VIL-108', 'LUL-101'] },
    { label: '📍 Indira Nagar / Bhoothnath', ids: ['VIL-110'] }
  ];

  const allLabel = (window.SESSION?.role === 'caretaker') ? '🏘️ My Assigned Properties (' + allRooms.length + ')' : '🏘️ All Properties (' + allRooms.length + ')';
  let propOptions = '<option value="all">' + allLabel + '</option>';
  const groupedIds = new Set();
  CAL_LOCATION_GROUPS.forEach(grp => {
    grp.ids.forEach(id => groupedIds.add(id));
    let grpRooms = allRooms.filter(r => grp.ids.includes(r.room_id));
    if (window.SESSION?.role === 'caretaker' && window._myAssignedRooms?.length) {
      grpRooms = grpRooms.filter(r => window._myAssignedRooms.includes(r.room_id));
    }
    if (grpRooms.length > 0) {
      propOptions += `<optgroup label="${grp.label}">`;
      grpRooms.forEach(r => {
        propOptions += `<option value="${r.room_id}"${r.room_id === selRoom ? ' selected' : ''}>${r.unit_no} — ${r.nickname || r.property_name || ''}</option>`;
      });
      propOptions += '</optgroup>';
    }
  });
  const ungroupedRooms = allRooms.filter(r => !groupedIds.has(r.room_id));
  if (ungroupedRooms.length > 0) {
    propOptions += '<optgroup label="📍 Other Properties">';
    ungroupedRooms.forEach(r => {
      propOptions += `<option value="${r.room_id}"${r.room_id === selRoom ? ' selected' : ''}>${r.unit_no} — ${r.nickname || r.property_name || ''}</option>`;
    });
    propOptions += '</optgroup>';
  }

  // ─── Upcoming + Open stays ───
  const upcoming7 = allBks.filter(b => !isBkBlocked(b) && b.check_in > todayStr && b.check_in <= dateAdd(todayStr, 7))
    .sort((a, b) => (a.check_in || '').localeCompare(b.check_in || ''));
  const openStays = allBks.filter(b => !isBkBlocked(b) && b.check_in <= todayStr && (b.check_out >= todayStr || !b.check_out));

  const bName = b => {
    const room = allRooms.find(r => r.room_id === b.room_id);
    return propLabel(room) || b.room_id || '-';
  };

  // =========================================================================
  // HOMEYHUTS UNIFIED TIMELINE MULTI-CALENDAR (GANTT VIEW) vs CLASSIC MONTH GRID
  // =========================================================================
  const isMobileScreen = window.innerWidth <= 768;
  // By default, Month Grid view is active across ALL devices (desktop, tablet, mobile)
  window._calViewMode = window._calViewMode || 'grid';
  window.setCalViewMode = function(mode) {
    window._calViewMode = mode;
    renderReports();
  };

  window._calTimelineDays = window._calTimelineDays || 14;
  window.calSetTimelineSpan = function(days) {
    window._calTimelineDays = parseInt(days, 10) || 14;
    renderReports();
  };

  window.calShiftTimeline = function(deltaDays) {
    if (!window._calTimelineStart) {
      window._calTimelineStart = typeof dateAdd === 'function' ? dateAdd(todayStr, -2) : todayStr;
    }
    window._calTimelineStart = typeof dateAdd === 'function' ? dateAdd(window._calTimelineStart, deltaDays) : window._calTimelineStart;
    renderReports();
  };

  window.calTimelineToday = function() {
    const tStr = window.getHotelToday ? window.getHotelToday() : new Date(Date.now() - 11 * 3600 * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    window._calTimelineStart = typeof dateAdd === 'function' ? dateAdd(tStr, -2) : tStr;
    renderReports();
  };

  const getPropThumb = (r, sizePx) => {
    const src = (typeof window.getPropertyCoverUrl === 'function') ? window.getPropertyCoverUrl(r) : '';
    const styleStr = sizePx ? `width:${sizePx}px;height:${sizePx}px;border-radius:8px;object-fit:cover;flex-shrink:0;border:1px solid #E5E7EB;` : '';
    const fbStyle = sizePx
      ? `width:${sizePx}px;height:${sizePx}px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:#4A1228;color:#FFFFFF;font-weight:800;font-size:12px;flex-shrink:0;`
      : 'display:flex;align-items:center;justify-content:center;background:#4A1228;color:#FFFFFF;font-weight:800;font-size:12px;';
    if (src) {
      return `<img src="${src}" alt="${escapeHtml(r.nickname || r.room_id)}" ${styleStr ? `style="${styleStr}"` : 'class="hh-prop-thumb"'} onerror="this.onerror=null;this.src='assets/logo-emblem.png';">`;
    }
    return `<div ${styleStr ? `style="${fbStyle}"` : `class="hh-prop-thumb" style="${fbStyle}"`}>${escapeHtml((r.unit_no || 'UH').slice(0, 4))}</div>`;
  };

  if (window._calViewMode === 'timeline') {
    if (!window._calTimelineStart) {
      window._calTimelineStart = typeof dateAdd === 'function' ? dateAdd(todayStr, -2) : todayStr;
    }
    const tStart = window._calTimelineStart;
    const tDaysCount = window._calTimelineDays || 14;
    const tDates = [];
    for (let i = 0; i < tDaysCount; i++) {
      tDates.push(typeof dateAdd === 'function' ? dateAdd(tStart, i) : tStart);
    }
    const tEnd = tDates[tDates.length - 1];

    // Format range label
    const dStartObj = new Date(tStart);
    const dEndObj = new Date(tEnd);
    const rangeLabel = `${dStartObj.getDate()} ${dStartObj.toLocaleString('en-IN', { month: 'short' })} – ${dEndObj.getDate()} ${dEndObj.toLocaleString('en-IN', { month: 'short' })} ${dEndObj.getFullYear()}`;

    const isMob = (typeof window !== 'undefined' && window.innerWidth <= 768);
    const colWidth = isMob ? 80 : 94;
    const propColWidth = isMob ? 110 : 240;
    const totalMatrixWidth = propColWidth + (tDates.length * colWidth);
    const todayIndex = tDates.indexOf(todayStr);

    let timelineHtml = `
      <style>
        /* ════════════════════════════════════════════════════════════
           HOMEYHUTS FREEZE-PANES 2D STICKY ENGINE (ZERO SCROLL GLITCH)
           ════════════════════════════════════════════════════════════ */
        .hh-timeline-viewport {
          overflow: auto !important;
          height: min(760px, calc(100dvh - 330px)) !important;
          min-height: 380px !important;
          max-height: min(760px, calc(100dvh - 330px)) !important;
          position: relative !important;
          overscroll-behavior: contain !important;
          -webkit-overflow-scrolling: touch !important;
          background: #FFFFFF !important;
        }

        .hh-timeline-table {
          position: static !important;
          border-collapse: separate !important;
          border-spacing: 0 !important;
          overflow: visible !important;
        }

        /* 1. TOP-LEFT CORNER (Frozen Both Top & Left) */
        .hh-timeline-table thead th.hh-prop-header-cell {
          position: sticky !important;
          left: 0 !important;
          top: 0 !important;
          z-index: 100 !important;
          background: #F8FAFC !important;
          border-right: 2px solid #CBD5E1 !important;
          border-bottom: 2px solid #CBD5E1 !important;
          box-shadow: 4px 4px 10px rgba(15, 23, 42, 0.08) !important;
          box-sizing: border-box !important;
        }

        /* 2. TOP DATE HEADERS (Frozen Vertically at Top) */
        .hh-timeline-table thead th.hh-date-col-header {
          position: sticky !important;
          top: 0 !important;
          z-index: 80 !important;
          background: #F8FAFC !important;
          border-bottom: 2px solid #CBD5E1 !important;
          box-shadow: 0 4px 8px rgba(15, 23, 42, 0.04) !important;
          box-sizing: border-box !important;
        }
        .hh-timeline-table thead th.hh-date-col-header.is-weekend {
          background: #F1F5F9 !important;
        }
        .hh-timeline-table thead th.hh-date-col-header.is-today {
          background: #FEF2F2 !important;
          border-bottom: 2px solid #EF4444 !important;
        }

        /* 3. LEFT PROPERTY COLUMN (Frozen Horizontally at Left) */
        .hh-timeline-table tbody td.hh-prop-cell {
          position: sticky !important;
          left: 0 !important;
          z-index: 60 !important;
          background: #FFFFFF !important;
          border-right: 2px solid #CBD5E1 !important;
          border-bottom: 1px solid #E2E8F0 !important;
          box-shadow: 4px 0 10px rgba(15, 23, 42, 0.06) !important;
          padding: 0 !important;
          margin: 0 !important;
          box-sizing: border-box !important;
        }
        .hh-prop-card {
          background: #FFFFFF !important;
        }

        /* Row Crosshair Highlight */
        .hh-timeline-row:hover td.hh-prop-cell {
          background: #FFFBF7 !important;
        }
        .hh-timeline-row:hover .hh-prop-card {
          background: #FFFBF7 !important;
          border-left: 3px solid #3A071E;
        }
        .hh-timeline-row:hover .hh-timeline-track {
          background: rgba(58, 7, 30, 0.02) !important;
        }

        /* Gantt Bars Layering */
        .hh-gantt-bar {
          z-index: 15 !important;
        }
        .hh-gantt-bar:hover {
          z-index: 25 !important;
        }
        .hh-today-vertical-line {
          z-index: 10 !important;
        }
        @media (max-width: 768px) {
          .hh-timeline-viewport {
            height: calc(100dvh - 300px) !important;
            min-height: 340px !important;
            max-height: calc(100dvh - 300px) !important;
          }
        }
      </style>

      <!-- HOMEYHUTS UNIFIED MULTI-CALENDAR CONTAINER -->
      <div class="hh-cal-container">
        <!-- TOP TOOLBAR -->
        <div class="hh-cal-toolbar">
          <div class="hh-cal-toolbar-left">
            <h1 class="hh-cal-title">
              <span><i class="ti ti-calendar" style="color:#3A071E;"></i></span>
              <span>Unified Calendar</span>
            </h1>
            <div class="hh-cal-range-selector">
              <button type="button" class="hh-cal-nav-btn" onclick="calShiftTimeline(-7)" title="Previous 7 Days">‹</button>
              <button type="button" class="hh-cal-nav-btn" style="width:auto;padding:0 8px;font-size:11px;" onclick="calTimelineToday()" title="Jump to Today">Today</button>
              <span class="hh-cal-range-label">${rangeLabel}</span>
              <button type="button" class="hh-cal-nav-btn" onclick="calShiftTimeline(7)" title="Next 7 Days">›</button>
            </div>
            <!-- Window Span Switcher -->
            <div class="hh-cal-toggle-group">
              <button type="button" class="hh-cal-toggle-btn ${tDaysCount === 14 ? 'active' : ''}" onclick="calSetTimelineSpan(14)">14 Days</button>
              <button type="button" class="hh-cal-toggle-btn ${tDaysCount === 21 ? 'active' : ''}" onclick="calSetTimelineSpan(21)">21 Days</button>
              <button type="button" class="hh-cal-toggle-btn ${tDaysCount === 30 ? 'active' : ''}" onclick="calSetTimelineSpan(30)">30 Days</button>
            </div>
          </div>

          <div class="hh-cal-toolbar-right">
            <!-- View Mode Switcher -->
            <div class="hh-cal-toggle-group">
              <button type="button" class="hh-cal-toggle-btn active" onclick="setCalViewMode('timeline')" title="TUHH Multi-Property Gantt Timeline">
                <i class="ti ti-layout-kanban"></i> <span>Unified Timeline</span>
              </button>
              <button type="button" class="hh-cal-toggle-btn" onclick="setCalViewMode('grid')" title="Classic Month Grid View">
                <i class="ti ti-calendar-month"></i> <span>Month Grid</span>
              </button>
            </div>

            <!-- Property Filter Select -->
            <select onchange="window._calRoom = this.value; renderReports();" style="padding:7px 12px;border-radius:10px;border:1px solid #CBD5E1;background:#F8FAFC;font-size:12.5px;font-weight:700;color:#0F172A;cursor:pointer;">
              ${propOptions}
            </select>

            ${window.SESSION?.role !== 'caretaker' ? `
              <!-- New Booking Button in HomeyIndia Sky Blue -->
              <button type="button" class="hh-btn-offline-booking" onclick="if(window.renderAddBooking) renderAddBooking();">
                <i class="ti ti-plus"></i> <span>Create Booking</span>
              </button>
            ` : `
              <button type="button" class="btn-sm" onclick="if(window.openCaretakerDeskSheetModal) openCaretakerDeskSheetModal();" style="background:linear-gradient(135deg,#065F46,#047857);color:#fff;border:none;padding:7px 14px;border-radius:10px;font-size:12px;font-weight:800;display:inline-flex;align-items:center;gap:6px;cursor:pointer;box-shadow:0 2px 6px rgba(6,95,70,0.25);">
                <span>📋</span> <span>My Desk Sheet</span>
              </button>
              <span style="display:inline-flex;align-items:center;gap:5px;padding:6px 12px;border-radius:999px;background:#ECFDF5;color:#065F46;border:1px solid #A7F3D0;font-size:11.5px;font-weight:800;">
                🏠 ${escapeHtml(window._caretakerAssignedLabel || 'Assigned Properties Only')}
              </span>
            `}
          </div>
        </div>

        <!-- CHANNEL & PAYMENT STATUS LEGEND -->
        <div class="hh-cal-legend-bar">
          <span style="font-weight:800;color:#0F172A;font-size:11.5px;text-transform:uppercase;letter-spacing:0.4px;">Channels:</span>
          <span class="hh-cal-legend-item"><span class="hh-legend-dot" style="background:#3A071E;"></span> Direct / Offline</span>
          <span class="hh-cal-legend-item"><span class="hh-legend-dot" style="background:#FF385C;"></span> Airbnb</span>
          ${bcomCount > 0 ? `<span class="hh-cal-legend-item"><span class="hh-legend-dot" style="background:#003580;"></span> Booking.com</span>` : ''}
          <span class="hh-cal-legend-item"><span class="hh-legend-dot" style="background:#475569;"></span> Blocked</span>
          ${window.SESSION?.role !== 'caretaker' ? `
            <span style="height:14px;width:1px;background:#CBD5E1;display:inline-block;margin:0 4px;"></span>
            <span style="font-weight:800;color:#0F172A;font-size:11.5px;text-transform:uppercase;letter-spacing:0.4px;">Payment Status:</span>
            <span class="hh-cal-legend-item"><span class="hh-gantt-status-tag paid" style="font-size:10px;">✓ Paid</span> Full Balance Settled</span>
            <span class="hh-cal-legend-item"><span class="hh-gantt-status-tag due" style="font-size:10px;">⚠️ Due</span> Payment Outstanding</span>
            <span class="hh-cal-legend-item">${window.renderGuestDuesToggleButton ? window.renderGuestDuesToggleButton() : ''}</span>
            <span style="height:14px;width:1px;background:#CBD5E1;display:inline-block;margin:0 4px;"></span>
            <span class="hh-cal-legend-item" style="color:#5E1438;font-weight:700;"><i class="ti ti-hand-click"></i> Click empty date to book instantly</span>
          ` : `
            <span style="height:14px;width:1px;background:#CBD5E1;display:inline-block;margin:0 4px;"></span>
            <span class="hh-cal-legend-item" style="color:#065F46;font-weight:700;">👆 Tap booking bar to view guest details &amp; ID proof</span>
          `}
        </div>

        <!-- KPI SUMMARY BAR -->
        <div style="padding:12px 20px;background:#FFFFFF;border-bottom:1px solid #E2E8F0;display:flex;align-items:center;gap:18px;flex-wrap:wrap;font-size:13px;">
          <div><span style="color:#64748B;">Properties:</span> <strong style="color:#0F172A;">${displayRooms.length}</strong></div>
          <div><span style="color:#64748B;">Total Bookings:</span> <strong style="color:#0F172A;">${realMb.length}</strong></div>
          ${window.SESSION?.role !== 'caretaker' ? `<div><span style="color:#64748B;">Revenue:</span> <strong style="color:#10B981;">₹${(rev/1000).toFixed(0)}K</strong></div>` : ''}
          <div style="display:inline-flex;align-items:center;gap:6px;"><span style="color:#6B7280;">Occupancy:</span> <strong style="color:#4A1228;">${occ}%</strong> <span class="crm-info-wrap"><button type="button" class="crm-info-btn" onclick="window.showCalKpiInfoModal && window.showCalKpiInfoModal()" aria-label="Occupancy breakdown"><span class="crm-info-circle">i</span></button><span class="crm-info-tip">Active property occupancy % across this calendar window.</span></span></div>
          <div><span style="color:#64748B;">Direct:</span> <strong style="color:#3A071E;">${offCount}</strong></div>
          <div><span style="color:#64748B;">Airbnb:</span> <strong style="color:#FF385C;">${onCount}</strong></div>
          ${bcomCount > 0 ? `<div><span style="color:#64748B;">Booking.com:</span> <strong style="color:#003580;">${bcomCount}</strong></div>` : ''}
        </div>

        <!-- SCROLLABLE TIMELINE VIEWPORT -->
        <div class="hh-timeline-viewport">
          <table class="hh-timeline-table" style="width:${totalMatrixWidth}px;">
            <!-- HEADER ROW -->
            <thead>
              <tr>
                <th class="hh-prop-header-cell" style="position:sticky;left:0;top:0;z-index:100;background:#F8FAFC;">
                  <div class="hh-prop-header-title">
                    <span>Properties (${displayRooms.length})</span>
                    <span style="font-size:11px;font-weight:600;color:#64748B;">Nightly Rate</span>
                  </div>
                </th>
                ${tDates.map((ds, idx) => {
                  const dObj = new Date(ds);
                  const dayOfWeek = dObj.getDay();
                  const isWeekend = (dayOfWeek === 0 || dayOfWeek === 6);
                  const isToday = (ds === todayStr);
                  const dayShort = dObj.toLocaleString('en-IN', { weekday: 'short' });
                  const dayNum = dObj.getDate();
                  const monthShort = dObj.toLocaleString('en-IN', { month: 'short' });
                  const thBg = isToday ? '#FEF2F2' : (isWeekend ? '#F1F5F9' : '#F8FAFC');

                  return `
                    <th class="hh-date-col-header ${isWeekend ? 'is-weekend' : ''} ${isToday ? 'is-today' : ''}" style="position:sticky;top:0;z-index:80;background:${thBg};width:${colWidth}px;min-width:${colWidth}px;max-width:${colWidth}px;">
                      <div class="hh-day-name">${dayShort}</div>
                      <div class="hh-day-num">${dayNum}</div>
                      ${dayNum === 1 || idx === 0 ? `<div style="font-size:9.5px;font-weight:700;color:#8C6218;text-transform:uppercase;">${monthShort}</div>` : ''}
                      ${isToday ? `<div class="hh-today-pin-badge"><span>${dayNum}</span><small>Today</small></div>` : ''}
                    </th>
                  `;
                }).join('')}
              </tr>
            </thead>

            <!-- PROPERTY ROWS BODY -->
            <tbody>
              ${displayRooms.map(r => {
                const rent = r.rent_per_night || 5200;
                const propLabel = (r.unit_no ? r.unit_no + ' — ' : '') + (r.nickname || r.property_name || r.unit_no);
                const thumbHtml = getPropThumb(r);
                const rawPropBookings = allBks.filter(b => getCanonicalRoomId(b.room_id) === r.room_id && b.check_out > tDates[0] && b.check_in <= tDates[tDates.length - 1]);
                const propRealBookings = rawPropBookings.filter(b => !isBkBlocked(b));
                // Proactive shield: Filter out any dummy block that collides with an active real guest booking
                const propBookings = rawPropBookings.filter(b => {
                  if (!isBkBlocked(b)) return true;
                  return !propRealBookings.some(rb => rb.check_in < b.check_out && rb.check_out > b.check_in);
                });
                // Sort so blocked slots render first and real guest bookings render on top
                propBookings.sort((a, b) => (isBkBlocked(a) ? -1 : 1) - (isBkBlocked(b) ? -1 : 1));

                return `
                  <tr class="hh-timeline-row">
                    <!-- Sticky Property Column -->
                    <td class="hh-prop-cell" style="position:sticky;left:0;z-index:60;background:#FFFFFF;padding:0;margin:0;">
                      <div class="hh-prop-card">
                        ${thumbHtml}
                        <div class="hh-prop-info">
                          <div class="hh-prop-name" title="${propLabel}">${propLabel}</div>
                          <div class="hh-prop-sub">
                            <span>${r.unit_no}</span>
                            <span>•</span>
                            <span class="hh-prop-rate-tag">₹${(rent/1000).toFixed(1)}k/n</span>
                          </div>
                        </div>
                        ${airbnbBlockToggleHtml(r, true)}
                      </div>
                    </td>

                    <!-- Timeline Track Cells -->
                    <td colspan="${tDates.length}" style="padding:0;margin:0;">
                      <div class="hh-timeline-track" style="width:${tDates.length * colWidth}px;">
                        <!-- Background Day Cells -->
                        ${tDates.map((ds, idx) => {
                          const dObj = new Date(ds);
                          const dayOfWeek = dObj.getDay();
                          const isWeekend = (dayOfWeek === 0 || dayOfWeek === 6);
                          const isToday = (ds === todayStr);
                          const dayShort = dObj.toLocaleString('en-IN', { weekday: 'short' });
                          const dayNum = dObj.getDate();
                          const monthShort = dObj.toLocaleString('en-IN', { month: 'short' });

                          const isCaretakerRO = window.SESSION?.role === 'caretaker';
                          return `
                            <div class="hh-day-cell ${isWeekend ? 'is-weekend' : ''} ${isToday ? 'is-today' : ''}"
                                 style="left:${idx * colWidth}px;width:${colWidth}px;${isCaretakerRO ? 'cursor:default;' : ''}"
                                 ${isCaretakerRO ? '' : `onclick="calCreateBooking('${r.room_id}', '${ds}')"`}
                                 title="🏢 ${propLabel} (${r.unit_no})&#10;📅 ${dayShort}, ${dayNum} ${monthShort}&#10;💰 ₹${Number(rent).toLocaleString('en-IN')}/night (${isCaretakerRO ? 'Available' : 'Available — Click to book'})">
                              <span class="hh-day-rate-hint">₹${(rent/1000).toFixed(1)}k</span>
                            </div>
                          `;
                        }).join('')}

                        <!-- Reservation Gantt Bars -->
                        ${propBookings.map(b => {
                          const isBlocked = isBkBlocked(b);
                          let channel = 'direct';
                          if (isBlocked) {
                            channel = 'blocked';
                          } else if (b.booking_mode?.includes('Airbnb') || (window.getBookingSource && window.getBookingSource(b).type === 'airbnb')) {
                            channel = 'airbnb';
                          } else if (b.booking_mode?.includes('Booking.com') || (window.getBookingSource && window.getBookingSource(b).type === 'booking_com')) {
                            channel = 'bookingcom';
                          }

                          const ciIdx = tDates.indexOf(b.check_in);
                          const isCutStart = (ciIdx === -1);
                          const startIdx = isCutStart ? 0 : ciIdx;

                          const coIdx = tDates.indexOf(b.check_out);
                          const isCutEnd = (coIdx === -1);
                          const endIdx = isCutEnd ? tDates.length : coIdx;

                          const span = Math.max(1, endIdx - startIdx);
                          const leftPx = startIdx * colWidth + (isCutStart ? 0 : 3);
                          const widthPx = Math.max(76, (span * colWidth) - (isCutStart ? 0 : 3) - (isCutEnd ? 0 : 3));

                          const nights = Math.max(1, Math.round((new Date(b.check_out) - new Date(b.check_in)) / 86400000));
                          const totalAmt = b.total_amount || 0;
                          const paidAmt = pm[b.booking_id] || 0;
                          const dueAmt = Math.max(0, totalAmt - paidAmt);
                          const isPaid = (dueAmt <= 0);

                          const showGuestDues = window.isGuestDuesVisible ? window.isGuestDuesVisible() : false;
                          let payBadge = '';
                          if (isBlocked) {
                            payBadge = '<span class="hh-gantt-status-tag" style="background:#334155;color:#fff;font-size:8px;padding:1px 3px;">LOCK</span>';
                          } else if (!isPaid && !showGuestDues) {
                            payBadge = '';
                          } else if (span === 1 || widthPx < 115) {
                            payBadge = isPaid
                              ? '<span class="hh-gantt-status-tag paid mini" title="✓ Paid">✓</span>'
                              : '<span class="hh-gantt-status-tag due mini" title="⚠️ ₹' + Math.round(dueAmt).toLocaleString('en-IN') + ' Due">⚠️</span>';
                          } else if (span === 2 || widthPx < 195) {
                            payBadge = isPaid
                              ? '<span class="hh-gantt-status-tag paid">✓ Paid</span>'
                              : '<span class="hh-gantt-status-tag due">⚠️ Due</span>';
                          } else {
                            payBadge = isPaid
                              ? '<span class="hh-gantt-status-tag paid">✓ Paid</span>'
                              : '<span class="hh-gantt-status-tag due">⚠️ ₹' + Math.round(dueAmt).toLocaleString('en-IN') + ' Due</span>';
                          }

                          const chIcon = isBlocked
                            ? '<i class="ti ti-lock"></i>'
                            : (channel === 'airbnb'
                                ? '<i class="ti ti-brand-airbnb"></i>'
                                : (channel === 'bookingcom'
                                    ? '<i class="ti ti-building"></i>'
                                    : '<i class="ti ti-phone-call"></i>'));

                          const guestTitle = isBlocked ? (b.guest_name || 'Maintenance Block') : (b.guest_name || 'Direct Guest');

                          let bottomRowHtml = '';
                          if (isBlocked) {
                            bottomRowHtml = `<span>${nights}n Block</span>`;
                          } else if (span === 1 || widthPx < 115) {
                            const shortAmtStr = totalAmt >= 1000 ? '₹' + (totalAmt / 1000).toFixed(1) + 'k' : '₹' + totalAmt;
                            bottomRowHtml = `<span>1n</span><span>•</span><span class="hh-gantt-amount">${shortAmtStr}</span>`;
                          } else if (span === 2 || widthPx < 195) {
                            bottomRowHtml = `<span>${nights}n</span><span>•</span><span class="hh-gantt-amount">₹${Number(totalAmt).toLocaleString('en-IN')}</span>`;
                          } else {
                            bottomRowHtml = `<span>${nights}n ${b.num_guests ? '· ' + b.num_guests + 'g' : ''}</span><span>•</span><span class="hh-gantt-amount">₹${Number(totalAmt).toLocaleString('en-IN')}</span>`;
                          }

                          return `
                            <div class="hh-gantt-bar ${channel}"
                                 style="left:${leftPx}px;width:${widthPx}px;z-index:${isBlocked ? 8 : 18};border-radius:${isCutStart ? '0 8px 8px 0' : (isCutEnd ? '8px 0 0 8px' : '8px')};"
                                 onclick="window.openBookingDetails('${b.booking_id}')">
                              <div class="hh-gantt-top-row">
                                <span class="hh-gantt-guest">
                                  <span>${chIcon}</span>
                                  <span>${guestTitle}</span>
                                </span>
                                ${payBadge}
                              </div>
                              <div class="hh-gantt-bottom-row">
                                ${bottomRowHtml}
                              </div>
                              <!-- Rich hover tooltip -->
                              <div class="hh-gantt-tooltip">
                                <div style="font-weight:900;font-size:12px;margin-bottom:4px;color:#FDE68A;display:flex;align-items:center;gap:4px;">
                                  <span>🏢</span> <span>${propLabel} (${r.unit_no})</span>
                                </div>
                                <div style="font-weight:800;font-size:12px;margin-bottom:3px;color:#FFFFFF;">👤 ${guestTitle}</div>
                                <div>📅 ${b.check_in} → ${b.check_out} (${nights} Nights)</div>
                                <div>💰 Total: ₹${Number(totalAmt).toLocaleString('en-IN')} · Paid: ₹${Number(paidAmt).toLocaleString('en-IN')}</div>
                                ${dueAmt > 0 ? (showGuestDues ? `<div style="color:#FBBF24;font-weight:700;">⚠️ Balance Due: ₹${Math.round(dueAmt).toLocaleString('en-IN')}</div>` : '<div style="color:#CBD5E1;font-weight:600;">Dues Hidden (Toggle ON to view)</div>') : '<div style="color:#4ADE80;font-weight:700;">✓ Fully Paid</div>'}
                                ${b.phone ? `<div>📞 ${b.phone}</div>` : ''}
                              </div>
                            </div>
                          `;
                        }).join('')}

                        ${todayIndex !== -1 ? `
                          <!-- Vertical Red Today Indicator Line -->
                          <div class="hh-today-vertical-line" style="left:${todayIndex * colWidth + (colWidth / 2)}px;"></div>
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
    `;

    renderShell(timelineHtml, currentKey);
    window._calM = mo;
    window._calY = yr;
    setTimeout(() => {
      try {
        const vp = document.querySelector('.hh-timeline-viewport');
        if (vp && todayIndex > 0) {
          const scrollTarget = Math.max(0, (todayIndex * colWidth) - 40);
          vp.scrollTo({ left: scrollTarget, behavior: 'smooth' });
        }
      } catch(e) {}
    }, 150);
    return;
  }



  // ═══ HEADER ═══
  let html = `
    <div class="card cal-main-header-card" style="padding:14px;border-radius:14px;margin-bottom:12px;">
      <!-- Row 1: Month Title & Unified Navigation Pill (Never wraps apart) -->
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap;">
        <div>
          <h1 style="margin:0;font-size:20px;font-weight:900;color:var(--dark);letter-spacing:-0.3px;display:flex;align-items:center;gap:6px;">
            <span>📆</span> ${mName} ${yr}
          </h1>
          <div class="sub" style="margin-top:2px;font-size:12px;color:#6B7280;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span>${selRoom === 'all' ? (window.SESSION?.role === 'caretaker' ? 'My Assigned (' + allRooms.length + ')' : 'All Properties (' + allRooms.length + ')') : allRooms.find(r => r.room_id === selRoom)?.nickname || selRoom} &bull; <strong style="color:#4A1228;">${occ}% Occupancy</strong> <span style="font-size:11px;color:#6B7280;">(${realGuestOcc}% guests)</span></span>
            <span class="crm-info-wrap"><button type="button" class="crm-info-btn" onclick="window.showCalKpiInfoModal && window.showCalKpiInfoModal()" aria-label="Occupancy breakdown"><span class="crm-info-circle">i</span></button><span class="crm-info-tip">Active property occupancy % across this month.</span></span>
            ${window.SESSION?.role === 'caretaker' ? `<button type="button" class="btn-sm" onclick="if(window.openCaretakerDeskSheetModal) openCaretakerDeskSheetModal();" style="background:#065F46;color:#fff;border:none;padding:3px 10px;border-radius:8px;font-size:11px;font-weight:800;cursor:pointer;">📋 Desk Sheet</button>` : ''}
          </div>
        </div>

        <!-- Single unified month navigation group -->
        <div style="display:inline-flex;align-items:center;background:#F1F5F9;border:1px solid #CBD5E1;border-radius:8px;padding:2px;flex-shrink:0;">
          <button type="button" class="btn-cal-nav" onclick="chMo(-1)" title="Previous Month" style="border:none;background:transparent;padding:6px 12px;font-size:13px;font-weight:800;color:#0F172A;cursor:pointer;border-radius:6px;">‹</button>
          <button type="button" class="btn-cal-nav" onclick="calGoToday()" title="Current Month" style="border:none;background:#FFFFFF;padding:6px 14px;font-size:11.5px;font-weight:800;color:#3A071E;cursor:pointer;border-radius:6px;box-shadow:0 1px 3px rgba(0,0,0,0.08);">Today</button>
          <button type="button" class="btn-cal-nav" onclick="chMo(1)" title="Next Month" style="border:none;background:transparent;padding:6px 12px;font-size:13px;font-weight:800;color:#0F172A;cursor:pointer;border-radius:6px;">›</button>
          <button type="button" class="btn-cal-nav" onclick="calTriggerManualSync(this)" title="Refresh live data & sync Airbnb/OTA calendar" style="border:none;background:transparent;padding:6px 8px;font-size:12px;color:#475569;cursor:pointer;border-radius:6px;border-left:1px solid #E2E8F0;margin-left:2px;">🔄</button>
        </div>
      </div>

      <!-- Row 2: View Switcher & Property Filter -->
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div class="hh-cal-toggle-group" style="margin:0;">
          <button type="button" class="hh-cal-toggle-btn" onclick="setCalViewMode('timeline')" title="TUHH Multi-Property Gantt Timeline">
            <i class="ti ti-layout-kanban"></i> <span>Unified Timeline</span>
          </button>
          <button type="button" class="hh-cal-toggle-btn active" onclick="setCalViewMode('grid')" title="Classic Month Grid View">
            <i class="ti ti-calendar-month"></i> <span>Month Grid</span>
          </button>
        </div>

        <div style="flex:1 1 200px;min-width:180px;max-width:100%;">
          <select onchange="window._calRoom = this.value; renderReports();" style="width:100%;padding:7px 12px;border-radius:10px;border:1.5px solid #CBD5E1;background:#FFFFFF;font-size:12px;font-weight:800;color:#0F172A;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,0.06);height:36px;">
            ${allRooms.length > 0 ? `<option value="all" ${selRoom==='all'?'selected':''}>🏘️ All Properties (${allRooms.length})</option>` : ''}
            ${allRooms.map(r => `<option value="${r.room_id}" ${selRoom===r.room_id?'selected':''}>${escapeHtml((r.unit_no ? r.unit_no + ' — ' : '') + (r.nickname || r.property_name || r.unit_no))}</option>`).join('')}
          </select>
        </div>
      </div>

      <!-- PLATFORMS / CHANNELS COLOR LEGEND -->
      <div style="margin-top:10px;padding-top:10px;border-top:1px solid #E2E8F0;display:flex;align-items:center;gap:12px;flex-wrap:wrap;font-size:11px;color:#475569;">
        <span style="font-weight:800;color:#0F172A;text-transform:uppercase;letter-spacing:0.4px;font-size:10.5px;">Platforms:</span>
        <span style="display:inline-flex;align-items:center;gap:5px;"><span style="width:10px;height:10px;border-radius:3px;background:#3A071E;display:inline-block;"></span> <strong>Direct</strong></span>
        <span style="display:inline-flex;align-items:center;gap:5px;"><span style="width:10px;height:10px;border-radius:3px;background:#FF385C;display:inline-block;"></span> <strong>Airbnb</strong></span>
        ${bcomCount > 0 ? `<span style="display:inline-flex;align-items:center;gap:5px;"><span style="width:10px;height:10px;border-radius:3px;background:#003580;display:inline-block;"></span> <strong>Booking.com</strong></span>` : ''}
        <span style="display:inline-flex;align-items:center;gap:5px;"><span style="width:10px;height:10px;border-radius:3px;background:#475569;display:inline-block;"></span> <strong>Blocked</strong></span>
        <span style="height:14px;width:1px;background:#CBD5E1;display:inline-block;margin:0 2px;"></span>
        ${window.SESSION?.role !== 'caretaker' ? `
          <span style="display:inline-flex;align-items:center;gap:4px;"><span style="background:#D1FAE5;color:#065F46;border:1px solid #86EFAC;border-radius:4px;padding:1px 5px;font-size:9.5px;font-weight:800;">✓</span> Paid Full</span>
          <span style="display:inline-flex;align-items:center;gap:4px;"><span style="background:#FEE2E2;color:#991B1B;border:1px solid #FECACA;border-radius:4px;padding:1px 5px;font-size:9.5px;font-weight:800;">!</span> Due</span>
          <span style="margin-left:auto;">${window.renderGuestDuesToggleButton ? window.renderGuestDuesToggleButton() : ''}</span>
        ` : `<span style="color:#065F46;font-weight:700;">🏠 Assigned Properties (${allRooms.length})</span>`}
      </div>
    </div>

    <!-- KPI STAT CARDS (Clean Single-Row Strip — Unwanted & 0 Items Removed) -->
    <div class="cal-kpi-strip" style="display:grid;grid-template-columns:repeat(auto-fit, minmax(130px, 1fr));gap:10px;margin-bottom:14px;">
      <div class="stat-card" style="border-left:4px solid #0F172A;border-radius:12px;padding:12px 14px;">
        <div class="stat-num" style="font-size:20px;font-weight:900;color:#0F172A;">${realMb.length}</div>
        <div class="stat-label" style="font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;">Bookings</div>
      </div>
      ${window.SESSION?.role !== 'caretaker' ? `
      <div class="stat-card" style="border-left:4px solid #10B981;border-radius:12px;padding:12px 14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
          <div class="stat-num" style="font-size:20px;font-weight:900;color:#15803D;">₹${(rev/1000).toFixed(0)}K</div>
          <span class="crm-info-wrap"><button type="button" class="crm-info-btn" onclick="window.showCalKpiInfoModal && window.showCalKpiInfoModal()" aria-label="Revenue Paid & Occupancy details"><span class="crm-info-circle">i</span></button><span class="crm-info-tip">Total collected payment across non-cancelled bookings in this month.</span></span>
        </div>
        <div class="stat-label" style="font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;">Revenue Paid</div>
      </div>` : ''}
      <div class="stat-card" style="border-left:4px solid #3A071E;border-radius:12px;padding:12px 14px;">
        <div class="stat-num" style="font-size:20px;font-weight:900;color:#3A071E;">${offCount}</div>
        <div class="stat-label" style="font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;">Direct Stays</div>
      </div>
      <div class="stat-card" style="border-left:4px solid #FF385C;border-radius:12px;padding:12px 14px;">
        <div class="stat-num" style="font-size:20px;font-weight:900;color:#FF385C;">${onCount}</div>
        <div class="stat-label" style="font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;">Airbnb</div>
      </div>
      ${blockedMbCount > 0 ? `
        <div class="stat-card" style="border-left:4px solid #475569;border-radius:12px;padding:12px 14px;">
          <div class="stat-num" style="font-size:20px;font-weight:900;color:#475569;">${blockedMbCount}</div>
          <div class="stat-label" style="font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;">Blocked</div>
        </div>
      ` : ''}
      ${bcomCount > 0 ? `
        <div class="stat-card" style="border-left:4px solid #003580;border-radius:12px;padding:12px 14px;">
          <div class="stat-num" style="font-size:20px;font-weight:900;color:#003580;">${bcomCount}</div>
          <div class="stat-label" style="font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;">Booking.com</div>
        </div>
      ` : ''}
      ${reviewCount > 0 ? `
        <div class="stat-card" style="border-left:4px solid #F59E0B;border-radius:12px;padding:12px 14px;background:#FFFBEB;">
          <div class="stat-num" style="font-size:20px;font-weight:900;color:#B45309;">${reviewCount}</div>
          <div class="stat-label" style="font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;">Reviews</div>
        </div>
      ` : ''}
    </div>
  `;

  // ═══ CALENDAR GRID (Airbnb style) ═══
  const isMobile = window.innerWidth <= 640;
  const days = isMobile ? ['S', 'M', 'T', 'W', 'T', 'F', 'S'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const firstDayOfMonth = new Date(yr, mo, 1).getDay();

  displayRooms.forEach(r => {
    let cellsHtml = '';
    let prevGuestName = '';
    let prevBookingId = '';

    // Day headers
    days.forEach(d => {
      cellsHtml += `<div class="cal-hdr">${d}</div>`;
    });

    // Empty padding cells before first day of month
    for (let i = 0; i < firstDayOfMonth; i++) {
      cellsHtml += `<div class="cal-empty"></div>`;
    }

    // Actual day cells
    for (let d = 1; d <= dim; d++) {
      const ds = `${yr}-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const k = `${r.room_id}_${ds}`;
      const bkArr = bMap[k] || [];
      const realBks = bkArr.filter(x => !isBkBlocked(x));
      const bk = realBks.length > 0 ? realBks[0] : bkArr[0];
      const overlapCount = realBks.length > 0 ? realBks.length : bkArr.length;
      const isToday = ds === todayStr;
      const isPast = ds < todayStr;

      if (bk) {
        const bSrc = (typeof window.getBookingSource === 'function') ? window.getBookingSource(bk) : null;
        const isBlocked = bSrc ? (bSrc.type === 'blocked') : isBkBlocked(bk);

        const rawName = bk.guest_name || (isBlocked ? 'Blocked' : 'Guest');
        let cleanGuestName = rawName
          .replace(/^🚫\s*/, '')
          .replace(/^(Send|Message|Contact)\s+/i, '')
          .trim();

        // If temporary channel placeholder like "🏨 Airbnb (HM...)"
        let isPlaceholder = false;
        if (/^(🏨|🌐|🔵)\s*(Airbnb|Booking\.com)/i.test(cleanGuestName)) {
          isPlaceholder = true;
          const codeMatch = cleanGuestName.match(/\(([A-Z0-9]+)\)/i) || (bk.airbnb_confirmation_code ? [null, bk.airbnb_confirmation_code] : null);
          cleanGuestName = codeMatch ? codeMatch[1].slice(-4) : 'Airbnb';
        }

        // Check if this is the same guest continuing from yesterday (extension stay or multi-night stay)
        const isContinuingSameGuest = !isBlocked && (prevGuestName && cleanGuestName.toLowerCase() === prevGuestName.toLowerCase());

        // Check if tomorrow continues with the same guest
        const nextDs = dateAdd(ds, 1);
        const nextBkArr = bMap[`${r.room_id}_${nextDs}`] || [];
        const nextRealBks = nextBkArr.filter(x => !isBkBlocked(x));
        const nextBk = nextRealBks.length > 0 ? nextRealBks[0] : nextBkArr[0];
        let nextGuestName = '';
        if (nextBk && !isBlocked) {
          nextGuestName = (nextBk.guest_name || '').replace(/^🚫\s*/, '').replace(/^(Send|Message|Contact)\s+/i, '').trim().toLowerCase();
        }
        const isNextSameGuest = !isBlocked && nextBk && (nextGuestName === cleanGuestName.toLowerCase());

        const isSameDay = bk.check_in === bk.check_out;
        const isCheckIn = (bk.check_in === ds) && !isContinuingSameGuest;
        const isCheckOut = isSameDay ? true : (!isNextSameGuest && (dateAdd(ds, 1) === bk.check_out || !nextBk));

        // Airbnb = Red (#FF385C), Booking.com = Navy Blue (#003580), Direct = Green (#059669), Blocked = Slate (#475569)
        const bg = bSrc ? bSrc.pillGradient : (isBlocked ? 'linear-gradient(135deg, #475569 0%, #334155 100%)' : '#FF385C');

        const guestInitial = isBlocked ? '🔒' : (isPlaceholder ? '🏨' : cleanGuestName.charAt(0).toUpperCase());
        const nameParts = cleanGuestName.split(/\s+/);
        let firstName = isBlocked ? 'Blocked' : (nameParts[0] || 'Guest');
        if (/^(Send|Message|Contact)$/i.test(firstName) && nameParts.length > 1) {
          firstName = nameParts[1];
        }
        if (firstName.length > 10) firstName = firstName.substring(0, 10);

        const hasReview = isReviewedBooking(bk);
        const currentNight = calcNights(bk.check_in, ds);
        const showAvatar = (isCheckIn || isBlocked || isSameDay) && !isMobile;

        // Payment status check for non-blocked bookings
        const totalAmt = Number(bk.total_amount || 0);
        const paidAmt = Number(pm[bk.booking_id] || 0);
        const dueAmt = Math.max(0, totalAmt - paidAmt);
        const isPaidFull = !isBlocked && (totalAmt > 0 && dueAmt <= 0);
        const isDue = !isBlocked && (dueAmt > 0);

        const showGuestDuesGrid = window.isGuestDuesVisible ? window.isGuestDuesVisible() : false;
        let payTagHtml = '';
        if (!isBlocked) {
          if (isDue) {
            if (showGuestDuesGrid) {
              const dueShort = dueAmt >= 1000 ? `${(dueAmt/1000).toFixed(dueAmt % 1000 === 0 ? 0 : 1)}k` : Math.round(dueAmt);
              payTagHtml = `<span class="cal-pay-tag due" title="⚠️ Pending Balance: ₹${Math.round(dueAmt).toLocaleString('en-IN')} Due (Paid: ₹${paidAmt.toLocaleString('en-IN')} / Total: ₹${totalAmt.toLocaleString('en-IN')})">₹${dueShort}</span>`;
            }
          } else if (isPaidFull) {
            payTagHtml = `<span class="cal-pay-tag paid" title="✓ Paid in Full (₹${paidAmt.toLocaleString('en-IN')})">✓ Paid</span>`;
          }
        }

        const dDay = new Date(yr, mo, d).getDay(); // 0 = Sun, 6 = Sat
        const hasLeftRound = isCheckIn || isSameDay || dDay === 0;
        const hasRightRound = isCheckOut || isSameDay || dDay === 6;

        let borderRadius = '5px';
        if (hasLeftRound && hasRightRound) borderRadius = '5px';
        else if (hasLeftRound) borderRadius = '5px 2px 2px 5px';
        else if (hasRightRound) borderRadius = '2px 5px 5px 2px';
        else borderRadius = '2px';

        const overlapTitle = overlapCount > 1
          ? bkArr.map(x => x.guest_name || 'Guest').join(' + ')
          : (bk.guest_name || (isBlocked ? 'Blocked Slot' : 'Booked'));

        const paymentTitle = isBlocked ? 'Blocked' : (isDue ? (showGuestDuesGrid ? `⚠️ ₹${Math.round(dueAmt).toLocaleString('en-IN')} Due` : 'Booked (Dues hidden)') : '✓ Paid in Full');

        // Always show guest name on every booked day so the manager immediately knows who is in the flat
        let pillInnerHtml = '';
        if (isBlocked) {
          pillInnerHtml = `<span class="cal-name">🔒 Block</span>`;
        } else if (isSameDay) {
          pillInnerHtml = `<span class="cal-name" title="Day Use: ${(bk.check_in_time||'09:30').slice(0,5)} to ${(bk.check_out_time||'16:30').slice(0,5)}">⚡ ${escapeHtml(firstName)}</span>`;
        } else {
          pillInnerHtml = `<span class="cal-name ${isCheckIn ? 'is-checkin' : ''}" title="${escapeHtml(cleanGuestName)}${hasReview ? ' • ⭐ 5-Star' : ''}">${escapeHtml(firstName)}${hasReview ? ' ⭐' : ''}</span>`;
        }

        cellsHtml += `
          <div class="cal-day booked ${isToday ? 'today' : ''} ${isBlocked ? 'is-blocked-day' : ''}" onclick="showBookingPopup('${r.room_id}','${ds}'${overlapCount <= 1 && bk && bk.booking_id ? `,'${bk.booking_id}'` : ''})" title="${overlapTitle} • ${paymentTitle}${hasReview ? ' • ⭐ 5-Star Review Verified' : ''}">
            <div class="cal-day-top-bar">
              <span class="cal-date-num">${d}</span>
              <div class="cal-day-badges">
                ${overlapCount > 1 ? `<span style="background:#DC2626;color:#fff;border-radius:50%;min-width:13px;height:13px;padding:0 2px;display:inline-flex;align-items:center;justify-content:center;font-size:8px;font-weight:800;line-height:1;" title="${overlapCount} bookings on this date">${overlapCount}</span>` : ''}
                ${hasReview && overlapCount <= 1 ? `<span style="font-size:9px;line-height:1;" title="⭐ 5-Star Review Verified!">⭐</span>` : ''}
                ${payTagHtml}
              </div>
            </div>
            <div class="cal-pill ${isBlocked ? 'blocked' : ''}" style="background:${bg};border-radius:${borderRadius};${hasReview ? 'box-shadow:0 0 0 1.5px #F59E0B;' : ''}">
              ${pillInnerHtml}
            </div>
          </div>`;

        prevGuestName = cleanGuestName;
        prevBookingId = bk.booking_id;
      } else {
        prevGuestName = '';
        prevBookingId = '';
        const rate = r.rent_per_night || 0;
        const isCaretakerRO = window.SESSION?.role === 'caretaker';
        cellsHtml += `
          <div class="cal-day empty ${isToday ? 'today' : ''} ${isPast ? 'past' : ''}" ${isCaretakerRO ? '' : `onclick="calCreateBooking('${r.room_id}','${ds}')"`} style="${isCaretakerRO ? 'cursor:default;' : ''}" title="${isCaretakerRO ? 'Available' : 'Free — Click to book'}">
            <div class="cal-day-top-bar">
              <span class="cal-date-num">${d}</span>
            </div>
            ${rate > 0 && !isPast ? `<div class="cal-rate">₹${(rate/1000).toFixed(1)}k</div>` : '<div class="cal-rate-spacer"></div>'}
          </div>`;
      }
    }

    // Resolve cover image path consistently with unified helper
    const thumbHtml = getPropThumb(r, 42);

    html += `
      <div class="card cal-room-card" style="padding:12px;border-radius:14px;margin-bottom:14px;">
        <div class="cal-room-header" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1 1 auto;">
            ${thumbHtml}
            <div style="min-width:0;">
              <strong style="font-size:14px;color:var(--dark);word-break:break-word;display:flex;align-items:center;flex-wrap:wrap;gap:6px;line-height:1.2;">
                ${r.unit_no ? `<span style="background:#3A071E;color:#FDE68A;padding:2px 7px;border-radius:6px;font-size:11px;font-weight:800;letter-spacing:0.3px;">${escapeHtml(r.unit_no)}</span>` : ''}
                <span>${escapeHtml(r.nickname || r.property_name || r.unit_no)}</span>
              </strong>
              <span style="color:var(--muted);font-size:11.5px;word-break:break-word;margin-top:2px;display:inline-block;">${r.unit_no}${r.rent_per_night ? ' · <span style="color:#059669;font-weight:700;">₹' + r.rent_per_night.toLocaleString('en-IN') + '/night</span>' : ''}</span>
            </div>
          </div>
          ${airbnbBlockToggleHtml(r, false)}
        </div>
        <div class="cal-grid">${cellsHtml}</div>
      </div>`;
  });

  // Inject CSS
  let cssEl = document.getElementById('cal-airbnb-css');
  if (!cssEl) {
    cssEl = document.createElement('style');
    cssEl.id = 'cal-airbnb-css';
    document.head.appendChild(cssEl);
  }
  cssEl.textContent = `
    .cal-grid {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 3px;
      width: 100%;
      box-sizing: border-box;
    }
    .cal-hdr {
      font-size: 11px;
      font-weight: 800;
      color: #64748B;
      text-align: center;
      padding: 6px 0;
      text-transform: uppercase;
      background: #F8FAFC;
      border-radius: 6px;
      box-sizing: border-box;
    }
    .cal-empty { min-height: 62px; }
    .cal-day {
      min-height: 62px;
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      padding: 3px;
      cursor: pointer;
      position: relative;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      transition: transform 0.1s, box-shadow 0.1s;
      background: #FFFFFF;
      box-sizing: border-box;
      min-width: 0;
      overflow: hidden;
    }
    .cal-day:hover {
      box-shadow: 0 3px 8px rgba(0,0,0,0.12);
      transform: translateY(-1px);
      z-index: 2;
    }
    .cal-day.today {
      background: #FFF1F2 !important;
      border-color: #FF385C !important;
      box-shadow: inset 0 0 0 1px #FF385C !important;
    }
    .cal-day.today .cal-date-num {
      color: #E11D48 !important;
      font-weight: 900 !important;
    }
    .cal-day.past {
      opacity: 0.55;
    }
    .cal-day.past .cal-rate {
      display: none;
    }
    .cal-day.empty {
      background: #FFFFFF;
    }
    .cal-day.booked {
      border: 1px solid rgba(0,0,0,0.06);
      background: transparent;
      padding: 2px 2px 3px;
    }
    .cal-day.booked.is-blocked-day {
      border: 1px dashed rgba(71, 85, 105, 0.35);
      background: #F8FAFC;
    }
    .cal-day-top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      padding: 1px 2px 0;
      box-sizing: border-box;
      min-height: 15px;
      line-height: 1;
    }
    .cal-date-num {
      font-size: 11px;
      font-weight: 800;
      color: #334155;
      line-height: 1;
      flex-shrink: 0;
    }
    .cal-day-badges {
      display: flex;
      align-items: center;
      gap: 2px;
      margin-left: auto;
      flex-shrink: 0;
    }
    .cal-rate {
      font-size: 9px;
      color: #059669;
      font-weight: 800;
      text-align: right;
      padding: 0 2px 1px;
      line-height: 1;
    }
    .cal-rate-spacer {
      height: 10px;
    }
    .cal-pill {
      width: 100%;
      max-width: 100%;
      min-width: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 2px;
      color: #FFFFFF;
      font-size: 11px;
      font-weight: 800;
      padding: 3.5px 4px;
      margin: 2px 0 0;
      overflow: hidden;
      box-sizing: border-box;
      min-height: 27px;
    }
    .cal-pill.blocked {
      background: linear-gradient(135deg, #475569 0%, #334155 100%) !important;
      box-shadow: inset 0 1px 0 rgba(255,255,255,0.15);
    }
    .cal-name {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-size: 10.5px;
      color: #FFFFFF;
      text-shadow: 0 1px 1.5px rgba(0,0,0,0.3);
      max-width: 100%;
      font-weight: 800;
      display: block;
      min-width: 0;
      line-height: 1.2;
      text-align: center;
      letter-spacing: -0.1px;
    }
    .cal-stay-connector {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 3px;
      width: 100%;
      color: rgba(255,255,255,0.9);
      font-size: 8.5px;
      font-weight: 800;
      line-height: 1;
    }
    .cal-stay-arrow {
      font-size: 8px;
      opacity: 0.85;
    }
    .cal-stay-desk-name {
      display: inline;
    }
    .cal-room-card {
      overflow: hidden;
      box-sizing: border-box;
    }
    .cal-pay-tag {
      font-size: 8px;
      font-weight: 800;
      border-radius: 4px;
      padding: 1px 3.5px;
      line-height: 1.1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      white-space: nowrap;
      flex-shrink: 0;
      letter-spacing: -0.2px;
      box-sizing: border-box;
    }
    .cal-pay-tag.paid {
      background: #DCFCE7;
      color: #15803D;
      border: 1px solid #86EFAC;
    }
    .cal-pay-tag.due {
      background: #FEE2E2;
      color: #B91C1C;
      border: 1px solid #FECACA;
      font-weight: 900;
    }

    @media (max-width: 640px) {
      .cal-kpi-strip {
        display: flex !important;
        overflow-x: auto !important;
        flex-wrap: nowrap !important;
        gap: 8px !important;
        padding-bottom: 4px !important;
        scrollbar-width: none !important;
        margin-bottom: 12px !important;
        -webkit-overflow-scrolling: touch !important;
      }
      .cal-kpi-strip::-webkit-scrollbar {
        display: none !important;
      }
      .cal-kpi-strip .stat-card {
        flex: 0 0 115px !important;
        min-width: 115px !important;
        padding: 8px 10px !important;
        border-radius: 10px !important;
      }
      .cal-kpi-strip .stat-num {
        font-size: 16px !important;
        line-height: 1.2 !important;
      }
      .cal-kpi-strip .stat-label {
        font-size: 9px !important;
        letter-spacing: 0.3px !important;
      }
      .cal-grid {
        gap: 2px !important;
      }
      .cal-empty {
        min-height: 54px !important;
        height: 54px !important;
      }
      .cal-day {
        min-height: 54px !important;
        height: 54px !important;
        border-radius: 6px !important;
        padding: 2px 1.5px 2px !important;
      }
      .cal-date-num {
        font-size: 10px !important;
        font-weight: 800 !important;
        line-height: 1 !important;
      }
      .cal-rate {
        font-size: 8px !important;
        font-weight: 800 !important;
        padding: 0 1px 0 !important;
        line-height: 1 !important;
      }
      .cal-pay-tag {
        font-size: 7.5px !important;
        font-weight: 800 !important;
        padding: 0.5px 2.5px !important;
        border-radius: 3px !important;
        letter-spacing: -0.2px !important;
        line-height: 1.1 !important;
      }
      .cal-pill {
        font-size: 9.5px !important;
        padding: 2px 2px !important;
        margin: 1px 0 0 !important;
        min-height: 24px !important;
        height: 24px !important;
      }
      .cal-name {
        font-size: 9.5px !important;
        font-weight: 800 !important;
        line-height: 1.15 !important;
        letter-spacing: -0.1px !important;
        max-width: 100% !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        display: block !important;
        padding: 0 !important;
      }
      .cal-hdr {
        font-size: 9.5px !important;
        font-weight: 800 !important;
        padding: 4px 0 !important;
        border-radius: 4px !important;
      }
      .cal-room-card {
        padding: 10px 6px !important;
        border-radius: 12px !important;
        margin-bottom: 12px !important;
      }
      .cal-room-header {
        margin-bottom: 6px !important;
      }
    }
  `;

  renderShell(html, currentKey);
  window._calM = mo;
  window._calY = yr;
  } catch (err) {
    console.error('[renderReports] Calendar error:', err);
    renderShell(`<div class="card"><div class="error">❌ Calendar loading error: ${typeof escapeHtml === 'function' ? escapeHtml(err?.message || String(err)) : (err?.message || err)}<br><br><button class="btn-primary" onclick="window._calDataCache=null;renderReports(true)">🔄 Retry</button></div></div>`, currentKey);
  }
}

// ═══════════════════════════════════════════════════════════
// CALENDAR ACTION HELPERS: WHATSAPP MENU & DELETE
// ═══════════════════════════════════════════════════════════
window.calOpenWhatsApp = function(bkId, btn) {
  // Close any open modal first so the WhatsApp menu displays cleanly
  const currentModal = btn ? btn.closest('.modal-overlay') : document.querySelector('.modal-overlay');
  if (currentModal) currentModal.remove();

  if (typeof showWATemplatesMenu === 'function') {
    showWATemplatesMenu(bkId, btn);
  } else if (typeof shareBookingWhatsApp === 'function') {
    shareBookingWhatsApp(bkId);
  } else {
    alert('WhatsApp menu is loading, please try again.');
  }
};

window.calDeleteBooking = async function(bkId, guestName, roomId) {
  // 🔒 STRICT ROLE PROTECTION: Caretakers CANNOT delete bookings
  if (window.SESSION?.role === 'caretaker') {
    if (window.fsn) fsn.error('Permission Denied', '⚠️ Caretakers booking delete nahi kar sakte.');
    else alert('Permission Denied: Caretakers booking delete nahi kar sakte.');
    return;
  }
  if (typeof window.archiveAndSoftDeleteBooking === 'function') {
    const ok = await window.archiveAndSoftDeleteBooking(bkId, guestName, roomId);
    if (ok) {
      document.querySelectorAll('.modal-overlay').forEach(m => m.remove());
      if (typeof window.closeBookingDrawer === 'function') window.closeBookingDrawer();
      if (typeof renderCalendar === 'function') renderCalendar();
    }
    return;
  }
  if (!confirm(`Delete booking for "${guestName || 'Guest'}"?`)) return;

  try {
    // 1. Delete associated photos from storage if any
    const { data: bk } = await sb.from('guest_register')
      .select('room_id, id_proof_photo_paths, id_proof_photo_path, id_proof_front_paths, id_proof_back_paths, vehicle_photo_path')
      .eq('booking_id', bkId).single();

    const allPaths = [
      bk?.id_proof_photo_paths,
      bk?.id_proof_photo_path,
      bk?.id_proof_front_paths,
      bk?.id_proof_back_paths,
      bk?.vehicle_photo_path
    ].filter(Boolean).join(',').split(',').filter(Boolean);

    const uniquePaths = [...new Set(allPaths)];
    if (uniquePaths.length) {
      try { await sb.storage.from('id-proofs').remove(uniquePaths); } catch (e) {}
    }

    // 2. Delete payment history & booking
    await sb.from('payment_history').delete().eq('booking_id', bkId);
    const { error } = await sb.from('guest_register').delete().eq('booking_id', bkId);
    if (error) {
      if (window.fsn) fsn.error('Error', '❌ Delete failed: ' + error.message);
      else alert('❌ Delete failed: ' + error.message);
      return;
    }

    // 3. Update room status if no remaining active bookings
    const rid = roomId || bk?.room_id;
    if (rid) {
      const today = new Date().toISOString().slice(0, 10);
      const { data: active } = await sb.from('guest_register')
        .select('booking_id')
        .eq('room_id', rid)
        .gt('check_out', today);

      if (!active || !active.length) {
        await sb.from('flats_status').update({
          status: 'Free',
          cleaning_status: 'Dirty'
        }).eq('room_id', rid);
      }
    }

    // 4. Close any open modals
    document.querySelectorAll('.modal-overlay').forEach(m => m.remove());

    if (window.fsn) fsn.success('Success', `✅ Booking "${guestName || bkId}" deleted`);
    else alert(`✅ Booking "${guestName || bkId}" deleted`);

    // 5. Re-render calendar smoothly in place (invalidate cache)
    window._calDataCache = null;
    if (typeof renderReports === 'function') {
      await renderReports(true);
    }
  } catch (err) {
    if (window.fsn) fsn.error('Error', '❌ Error: ' + (err.message || err));
    else alert('❌ Error: ' + (err.message || err));
  }
};

// ═══════════════════════════════════════════════════════════
// NAVIGATION HELPERS
// ═══════════════════════════════════════════════════════════
function chMo(d) {
  let m = (window._calM ?? new Date().getMonth()) + d;
  let y = window._calY ?? new Date().getFullYear();
  if (m > 11) { m = 0; y++; }
  if (m < 0) { m = 11; y--; }
  window._calM = m;
  window._calY = y;
  renderReports();
}

function calGoToday() {
  window._calM = new Date().getMonth();
  window._calY = new Date().getFullYear();
  renderReports();
}

function calSelectRoom(roomId) {
  window._calRoom = roomId;
  if (typeof window.handleGlobalPropertyFilterChange === 'function') {
    window.handleGlobalPropertyFilterChange(roomId === 'all' ? '' : roomId);
  } else {
    renderReports();
  }
}

// ═══════════════════════════════════════════════════════════
// MULTI-BOOKING LIST VIEW (FOR OVERLAPS ON SAME DATE)
// ═══════════════════════════════════════════════════════════
async function showMultiBookingList(bookings, roomId, dateStr) {
  const roomInfo = bookings[0].rooms || {};
  const roomLabel = propLabel(roomInfo) || roomId;
  const dateFmt = new Date(dateStr).toLocaleDateString('en-IN', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'});

  const bkIds = bookings.map(b => b.booking_id);
  const { data: allPays } = await sb.from('payment_history')
    .select('booking_id, amount, verification_status')
    .in('booking_id', bkIds)
    .neq('verification_status', 'rejected');

  const paidMap = {};
  (allPays || []).forEach(p => {
    paidMap[p.booking_id] = (paidMap[p.booking_id] || 0) + (p.amount || 0);
  });

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };

  const hasPinkSplit = String(roomId || '').toUpperCase() === 'VIL-103';
  const allSplitTagged = hasPinkSplit && bookings.length > 1 && bookings.every(b => typeof window.getPinkSplitPart === 'function' && window.getPinkSplitPart(b));
  const noSplitConflict = allSplitTagged && bookings.every((bA, i) => bookings.every((bB, j) => i >= j || (typeof window.doPinkSplitsConflict === 'function' && !window.doPinkSplitsConflict(bA, bB))));

  const bookingCards = bookings.map((b, idx) => {
    const paid = paidMap[b.booking_id] || 0;
    const bal = (b.total_amount || 0) - paid;
    const nights = b.check_in && b.check_out ? calcNights(b.check_in, b.check_out) : '-';
    const modeIcon = b.booking_mode === 'Online-Airbnb' ? '🌐' : '🏠';
    const modeText = b.booking_mode === 'Online-Airbnb' ? 'Airbnb' : 'Direct';
    const secBadge = typeof getSecurityDepositBadge === 'function' ? getSecurityDepositBadge(b) : '';
    const pinkPart = (String(b.room_id || roomId).toUpperCase() === 'VIL-103' && typeof window.getPinkSplitPart === 'function')
      ? window.getPinkSplitPart(b)
      : null;
    const isWhiteSplit = !!(pinkPart && /white\s*house/i.test(pinkPart));
    const pinkBadge = pinkPart
      ? `<span style="background:${isWhiteSplit ? '#F1F5F9' : '#FCE7F3'};color:${isWhiteSplit ? '#1E293B' : '#9D174D'};border:1.5px solid ${isWhiteSplit ? '#94A3B8' : '#F472B6'};padding:2px 8px;border-radius:6px;font-size:11px;font-weight:800;display:inline-flex;align-items:center;gap:4px;">${isWhiteSplit ? '🤍 Whitehouse 2 BHK (3rd Flr)' : '🌸 Pink 3 BHK (2nd Flr)'}</span>`
      : (hasPinkSplit ? `<span style="background:#FFFBEB;color:#92400E;border:1px solid #FDE68A;padding:2px 7px;border-radius:6px;font-size:10.5px;font-weight:700;">⚠️ Floor Not Tagged</span>` : '');
    const cleanNotes = (typeof cleanNotesForDisplay === 'function' ? cleanNotesForDisplay(b.notes) : (b.notes || '')).replace(/\[PINK_UNIT:\s*[^\]]+\]/gi, '').replace(/^\s*\|\s*|\s*\|\s*$/g, '').trim();
    const statusBadges = [];
    let isRev = false;
    try {
      const fMap = JSON.parse(localStorage.getItem('uh_airbnb_review_followups') || '{}');
      isRev = Number(b.client_rating || 0) >= 4 || (fMap[b.booking_id] && fMap[b.booking_id].status === 'review_received');
    } catch(e) {
      isRev = Number(b.client_rating || 0) >= 4;
    }
    if (isRev) statusBadges.push('<span style="background:#F59E0B;color:#fff;padding:2px 7px;border-radius:4px;font-size:10px;font-weight:700;">⭐ 5★ REVIEWED</span>');
    if (b.is_review_booking) statusBadges.push('<span style="background:#8B5CF6;color:#fff;padding:2px 6px;border-radius:4px;font-size:10px;">⭐ REVIEW</span>');
    if (b.show_to_investor === false) statusBadges.push('<span style="background:#DC2626;color:#fff;padding:2px 6px;border-radius:4px;font-size:10px;">🚫 HIDDEN</span>');
    if (b.is_cancelled) statusBadges.push('<span style="background:#DC2626;color:#fff;padding:2px 6px;border-radius:4px;font-size:10px;">❌ CANCELLED</span>');

    const cardBorderColor = pinkPart ? (isWhiteSplit ? '#64748B' : '#EC4899') : (idx === 0 ? '#B5892D' : '#F59E0B');

    return `
      <div style="background:#fff;border:2px solid ${cardBorderColor};border-radius:10px;padding:14px;margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;align-items:start;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <div>
            <div style="font-weight:700;font-size:15px;cursor:pointer;color:var(--primary);display:flex;align-items:center;flex-wrap:wrap;gap:6px;" onclick="this.closest('.modal-overlay').remove(); openBookingDetails('${b.booking_id}');" title="Click to open full booking details drawer">
              <span>${idx + 1}. ${modeIcon} ${b.guest_name || 'Guest'}</span>
              ${pinkBadge} ${statusBadges.join(' ')} ${secBadge}
            </div>
            <div style="font-size:11px;color:#666;margin-top:3px;">
              📞 ${b.phone || 'No phone'} &bull; ${modeText}
            </div>
            ${hasPinkSplit && window.SESSION?.role !== 'caretaker' && b.booking_mode !== 'Online-Airbnb' ? `
              <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px;">
                <button type="button" onclick="window.quickSetPinkSplitPart('${b.booking_id}','Pink 3 BHK (2nd Floor)','${roomId}','${dateStr}',this)" style="padding:2px 8px;font-size:10.5px;font-weight:800;border-radius:5px;cursor:pointer;border:1px solid ${pinkPart === 'Pink 3 BHK (2nd Floor)' ? '#DB2777' : '#FBCFE8'};background:${pinkPart === 'Pink 3 BHK (2nd Floor)' ? '#DB2777' : '#FDF2F8'};color:${pinkPart === 'Pink 3 BHK (2nd Floor)' ? '#fff' : '#9D174D'};">🌸 Pink 3 BHK (2nd Flr)</button>
                <button type="button" onclick="window.quickSetPinkSplitPart('${b.booking_id}','Whitehouse 2 BHK (3rd Floor)','${roomId}','${dateStr}',this)" style="padding:2px 8px;font-size:10.5px;font-weight:800;border-radius:5px;cursor:pointer;border:1px solid ${pinkPart === 'Whitehouse 2 BHK (3rd Floor)' ? '#334155' : '#CBD5E1'};background:${pinkPart === 'Whitehouse 2 BHK (3rd Floor)' ? '#334155' : '#F8FAFC'};color:${pinkPart === 'Whitehouse 2 BHK (3rd Floor)' ? '#fff' : '#334155'};">🤍 Whitehouse 2 BHK (3rd Flr)</button>
              </div>
            ` : ''}
          </div>
          <div style="text-align:right;">
            <div style="font-size:16px;font-weight:800;color:#333;">₹${(b.total_amount || 0).toLocaleString('en-IN')}</div>
            <div style="font-size:10px;color:${bal > 0 ? '#DC2626' : '#0A7D1A'};font-weight:700;">
              ${bal > 0 ? 'Due: ₹' + bal.toLocaleString('en-IN') : '✅ Fully Paid'}
            </div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:8px;font-size:12px;background:#F8F9FA;padding:8px;border-radius:6px;margin-bottom:10px;">
          <div><strong>Check-in:</strong><br>${b.check_in || '-'} ${b.check_in_time || ''}</div>
          <div><strong>Check-out:</strong><br>${b.check_out || '-'} ${b.check_out_time || ''}</div>
          <div><strong>Nights:</strong><br>${nights}</div>
          <div><strong>Guests:</strong><br>${b.guests || 1}</div>
        </div>

        ${cleanNotes ? `<div style="font-size:11px;color:#666;padding:6px;background:#FEF3C7;border-radius:4px;margin-bottom:8px;"><strong>Notes:</strong> ${cleanNotes}</div>` : ''}

        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn-sm" style="background:#0F172A;color:#fff;flex:1;" onclick="this.closest('.modal-overlay').remove(); openBookingDetails('${b.booking_id}');">📋 Details</button>
          ${window.SESSION?.role !== 'caretaker' ? `
            <button class="btn-sm" onclick="this.closest('.modal-overlay').remove(); if(window.editBooking) editBooking('${b.booking_id}');" style="flex:1;">✏️ Edit</button>
            <button class="btn-sm secondary" onclick="this.closest('.modal-overlay').remove(); if(window.openAddPaymentModal) openAddPaymentModal('${b.booking_id}'); else if(window.showPaymentModal) showPaymentModal('${b.booking_id}');" style="flex:1;">💰 Pay</button>
            <button class="btn-sm" style="background:#3A071E;color:#FDE68A;flex:1;" onclick="this.closest('.modal-overlay').remove(); if(window.showSecurityDepositModal) showSecurityDepositModal('${b.booking_id}');" title="Manage Security Deposit">🛡️ Deposit</button>
            <button class="btn-sm" style="background:#7C3AED;color:#fff;flex:1;" onclick="this.closest('.modal-overlay').remove(); openExtractBookingModal('${b.booking_id}', '${dateStr}');">✂️ Shift</button>
            <button class="btn-sm" style="background:#25D366;color:#fff;flex:1;" onclick="calOpenWhatsApp('${b.booking_id}', this);">📱 WA</button>
            <button class="btn-sm danger" onclick="calDeleteBooking('${b.booking_id}', '${(b.guest_name || 'Booking').replace(/'/g, "\\'")}', '${b.room_id}');" style="background:#DC2626;color:#fff;flex:1;">🗑️ Del</button>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');

  modal.innerHTML = `
    <div class="modal-box" style="max-width:600px;">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <h2 style="margin:0 0 4px;font-size:18px;">📅 Multiple Bookings on This Date (${bookings.length})</h2>
      <div style="font-size:13px;color:#666;margin-bottom:8px;">
        🏠 ${roomLabel} &bull; ${dateFmt}
      </div>

      <div style="background:${noSplitConflict ? '#FDF2F8' : '#FEF3C7'};border-left:4px solid ${noSplitConflict ? '#EC4899' : '#F59E0B'};padding:10px;border-radius:6px;margin-bottom:12px;font-size:12px;color:${noSplitConflict ? '#9D174D' : '#92400E'};">
        ${noSplitConflict
          ? `🌸 <strong>2-Floor Offline Split Active (${bookings.length} Floors):</strong> Pink 3 BHK (2nd Floor) &amp; Whitehouse 2 BHK (3rd Floor) alag-alag parts hain.`
          : `⚠️ <strong>${bookings.length} bookings detected on this date.</strong> You can view details, edit, or manage each booking below.`}
      </div>

      ${bookingCards}

      <div class="btn-row" style="margin-top:8px;">
        <button class="btn-sm outline" onclick="this.closest('.modal-overlay').remove();" style="width:100%;">Close</button>
      </div>
    </div>`;

  document.body.appendChild(modal);
}

window.quickSetPinkSplitPart = async function(bookingId, partLabel, roomId, dateStr, btnEl) {
  if (!bookingId || !partLabel) return;
  if (btnEl) btnEl.disabled = true;
  try {
    const { data: row } = await sb.from('guest_register').select('notes').eq('booking_id', bookingId).single();
    let n = String(row?.notes || '').replace(/\[PINK_UNIT:\s*[^\]]+\]/gi, '').replace(/\s*\|\s*$/, '').replace(/^\s*\|\s*/, '').trim();
    n = n ? `${n} | [PINK_UNIT: ${partLabel}]` : `[PINK_UNIT: ${partLabel}]`;
    const { error } = await sb.from('guest_register').update({ notes: n }).eq('booking_id', bookingId);
    if (error) throw error;
    if (window.fsn?.success) fsn.success('Floor Tagged', `✅ Marked as ${partLabel}`);
    document.querySelectorAll('.modal-overlay').forEach(m => m.remove());
    if (typeof window.showBookingPopup === 'function') await window.showBookingPopup(roomId, dateStr);
    if (typeof window.renderCalendar === 'function') window.renderCalendar();
  } catch (err) {
    alert('Update failed: ' + err.message);
    if (btnEl) btnEl.disabled = false;
  }
};

// ═══════════════════════════════════════════════════════════
// SINGLE BOOKING POPUP
// ═══════════════════════════════════════════════════════════
async function showBookingPopup(roomId, dateStr, directBookingId) {
  if (window.SESSION?.role === 'caretaker' && roomId && typeof window.isRoomAssignedToCaretaker === 'function' && !window.isRoomAssignedToCaretaker(roomId)) {
    if (window.fsn) fsn.error('Access Restricted', '🔒 Ye property aapke caretaker account me assigned nahi hai.');
    return;
  }
  if (directBookingId) {
    return openBookingDetails(directBookingId);
  }

  // Support room_id normalization & aliases strictly separated to prevent cross-property bleed
  const roomAliases = [roomId];
  const cleanRid = String(roomId || '').replace(/[\s\-_]/g, '').toUpperCase();
  if (cleanRid.startsWith('LUL402')) {
    roomAliases.push('LUL-402', 'LUL402');
  } else if (cleanRid.startsWith('FLAT402') || cleanRid.startsWith('GOM402') || cleanRid === '402') {
    roomAliases.push('Flat 402', 'GOM-402', 'FLAT402', 'GOM402', '402');
  } else if (cleanRid.startsWith('VIL101')) {
    roomAliases.push('VIL-101', 'VIL101');
  } else if (cleanRid.startsWith('LUL101')) {
    roomAliases.push('LUL-101', 'LUL101');
  } else if (cleanRid.startsWith('GOM101') || cleanRid === 'FLAT101' || cleanRid === '101') {
    roomAliases.push('GOM-101', 'FLAT101', 'Flat 101', '101');
  } else if (cleanRid.startsWith('VIL102')) {
    roomAliases.push('VIL-102', 'VIL102');
  } else if (cleanRid.startsWith('GOM102') || cleanRid === 'FLAT102' || cleanRid === '102') {
    roomAliases.push('GOM-102', 'FLAT102', 'Flat 102', '102');
  } else if (cleanRid.startsWith('VIL103')) {
    roomAliases.push('VIL-103', 'VIL103');
  } else if (cleanRid.startsWith('VIL104')) {
    roomAliases.push('VIL-104', 'VIL104');
  } else if (cleanRid.startsWith('VIL105')) {
    roomAliases.push('VIL-105', 'VIL105');
  } else if (cleanRid.startsWith('VIL106')) {
    roomAliases.push('VIL-106', 'VIL106');
  } else if (cleanRid.startsWith('VIL107')) {
    roomAliases.push('VIL-107', 'VIL107');
  } else if (cleanRid.startsWith('VIL108')) {
    roomAliases.push('VIL-108', 'VIL108');
  } else if (cleanRid.includes('201')) {
    roomAliases.push('GOM-201', 'FLAT201', 'Flat 201', '201');
  } else if (cleanRid.includes('202')) {
    roomAliases.push('GOM-202', 'FLAT202', 'Flat 202', '202');
  } else if (cleanRid.includes('301')) {
    roomAliases.push('GOM-301', 'FLAT301', 'Flat 301', '301');
  } else if (cleanRid.includes('302')) {
    roomAliases.push('GOM-302', 'FLAT302', 'Flat 302', '302');
  } else if (cleanRid.includes('401')) {
    roomAliases.push('GOM-401', 'FLAT401', 'Flat 401', '401');
  } else if (cleanRid.includes('501')) {
    roomAliases.push('GOM-501', 'FLAT501', 'Flat 501', '501');
  } else if (cleanRid.includes('502') || cleanRid.includes('SUKOON')) {
    roomAliases.push('GOM-502', 'FLAT502', 'Flat 502', '502');
  }

  // 1. Fetch standard overnight stays active on dateStr
  let bks = [];
  try {
    const res = await sb.from('guest_register')
      .select('*, rooms(unit_no, nickname, property_name)')
      .in('room_id', roomAliases)
      .lte('check_in', dateStr)
      .gt('check_out', dateStr)
      .neq('verification_status', 'rejected')
      .order('check_in', { ascending: true });
    bks = res.data || [];
  } catch(e) {
    const res = await sb.from('guest_register')
      .select('*')
      .in('room_id', roomAliases)
      .lte('check_in', dateStr)
      .gt('check_out', dateStr)
      .neq('verification_status', 'rejected')
      .order('check_in', { ascending: true });
    bks = res.data || [];
  }

  let bookings = bks || [];

  // 2. Also fetch same-day / day-use stays (check_in == dateStr and check_out == dateStr)
  let sameDayBks = [];
  try {
    const res2 = await sb.from('guest_register')
      .select('*, rooms(unit_no, nickname, property_name)')
      .in('room_id', roomAliases)
      .eq('check_in', dateStr)
      .eq('check_out', dateStr)
      .neq('verification_status', 'rejected')
      .order('check_in', { ascending: true });
    sameDayBks = res2.data || [];
  } catch(e2) {
    const res2 = await sb.from('guest_register')
      .select('*')
      .in('room_id', roomAliases)
      .eq('check_in', dateStr)
      .eq('check_out', dateStr)
      .neq('verification_status', 'rejected')
      .order('check_in', { ascending: true });
    sameDayBks = res2.data || [];
  }

  if (sameDayBks && sameDayBks.length > 0) {
    const existingIds = new Set(bookings.map(x => x.booking_id));
    sameDayBks.forEach(sbk => {
      if (!existingIds.has(sbk.booking_id)) bookings.push(sbk);
    });
  }

  // Strictly exclude unapproved pending website bookings so unapproved requests never block calendar slots
  bookings = bookings.filter(b => {
    const vs = String(b.verification_status || '').trim().toLowerCase();
    return b.is_cancelled !== true && vs !== 'rejected' && vs !== 'pending' && vs !== 'phone_verified';
  });

  if (bookings.length === 0) {
    // If no booking found on this room, allow host to create booking on this slot
    if (typeof calCreateBooking === 'function') {
      calCreateBooking(roomId, dateStr);
    }
    return;
  }

  // 🛡️ DEDUPLICATION & DIRECT BOOKING PRECEDENCE SHIELD:
  // If both real guest booking(s) and dummy blocked slot(s) exist on this date:
  // Real guest bookings take absolute precedence! Ignore phantom dummy block(s).
  const isBlockedBk = b => (b.booking_id && String(b.booking_id).startsWith('BLK_')) ||
                           (b.guest_name || '').toLowerCase().includes('blocked') ||
                           b.booking_mode === 'Offline-Blocked';

  const realGuestBookings = bookings.filter(b => !isBlockedBk(b));
  if (realGuestBookings.length > 0) {
    bookings = realGuestBookings;
  } else {
    // If only blocked slots exist on this date, deduplicate so manager sees at most 1 Blocked Slot
    bookings = [bookings[0]];
  }

  if (bookings.length > 1) {
    return showMultiBookingList(bookings, roomId, dateStr);
  }

  const b = bookings[0];
  openBookingDetails(b.booking_id);
}

// ═══════════════════════════════════════════════════════════
// BOOKING DETAILS MODAL & SLIDE-OVER DRAWER
// ═══════════════════════════════════════════════════════════
window.openBookingDetails = async function(bId) {
  if (!bId) return;

  // Real guest bookings: open the exact same slide-over booking details drawer (from bookings page)
  // Note: openBookingDrawer also enforces strict caretaker room ownership.
  const isBlockedId = String(bId).startsWith('BLK_');
  if (!isBlockedId && typeof window.openBookingDrawer === 'function') {
    return window.openBookingDrawer(bId);
  }

  let b = null;
  try {
    const res = await sb.from('guest_register')
      .select('*, rooms(nickname, unit_no, property_name)')
      .eq('booking_id', bId)
      .maybeSingle();
    b = res.data;
  } catch(e) {}

  if (!b) {
    try {
      const res2 = await sb.from('guest_register')
        .select('*')
        .eq('booking_id', bId)
        .maybeSingle();
      b = res2.data;
    } catch(e2) {}
  }

  if (!b) {
    if (window.fsn) fsn.error('Not Found', 'Booking record not found.');
    else alert('Booking not found');
    return;
  }

  if (window.SESSION?.role === 'caretaker' && typeof window.isRoomAssignedToCaretaker === 'function' && !window.isRoomAssignedToCaretaker(b.room_id)) {
    if (window.fsn) fsn.error('Access Restricted', '🔒 Ye booking aapki assigned property ki nahi hai.');
    return;
  }

  const isBlocked = (b.booking_id && String(b.booking_id).startsWith('BLK_')) ||
                    b.booking_mode === 'Offline-Blocked' ||
                    (b.guest_name && b.guest_name.toLowerCase().includes('blocked'));

  if (!isBlocked && typeof window.openBookingDrawer === 'function') {
    return window.openBookingDrawer(bId);
  }

  const { data: pays } = await sb.from('payment_history')
    .select('amount, verification_status')
    .eq('booking_id', bId)
    .neq('verification_status', 'rejected');

  const totalPaid = (pays || []).reduce((s, p) => s + (p.amount || 0), 0);
  const due = Math.max((b.total_amount || 0) - totalPaid, 0);
  const nights = (b.check_in && b.check_out) ? Math.max(Math.round((new Date(b.check_out) - new Date(b.check_in)) / 86400000), 1) : 1;
  const idPaths = (b.id_proof_photo_paths || b.id_proof_photo_path || '').split(',').filter(Boolean);

  const sec = typeof getSecurityDeposit === 'function' ? getSecurityDeposit(b) : null;
  const secBadge = typeof getSecurityDepositBadge === 'function' ? getSecurityDepositBadge(b) : '';
  const cleanNotes = typeof cleanNotesForDisplay === 'function' ? cleanNotesForDisplay(b.notes) : (b.notes || '');

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };

  modal.innerHTML = `
    <div class="modal-box" style="max-width:520px;padding:22px;">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <h2 style="margin-top:0;margin-bottom:12px;font-size:18px;">${isBlocked ? '🔒 Blocked Date (Offline Slot)' : '📅 Booking Details'}</h2>

      <div style="background:${isBlocked ? '#F1F5F9' : '#F8FAFC'};padding:14px;border-radius:12px;border:1px solid ${isBlocked ? '#CBD5E1' : 'var(--border)'};margin-bottom:14px;font-size:13px;line-height:1.8;">
        <div><strong>Guest Name:</strong> ${isBlocked ? '🔒 Blocked Slot' : (b.guest_name || '-')} ${!isBlocked && typeof getRatingBadge === 'function' ? getRatingBadge(b.client_rating) : ''} ${secBadge}</div>
        ${b.phone ? `<div><strong>Phone:</strong> <a href="tel:${b.phone}" style="color:var(--primary);text-decoration:none;">${b.phone}</a></div>` : ''}
        <div><strong>Property:</strong> ${propLabel(b.rooms) || b.room_id}${(String(b.room_id || '').toUpperCase() === 'VIL-103' && typeof window.getPinkSplitPart === 'function' && window.getPinkSplitPart(b)) ? ` · <strong>${escapeHtml(window.getPinkSplitPart(b))}</strong>` : ''}</div>
        <div><strong>Channel Mode:</strong> <span style="font-weight:700;color:${isBlocked ? '#475569' : (b.booking_mode==='Online-Airbnb'?'#3A071E':'#D97706')}">${isBlocked ? '🔒 Offline-Blocked' : b.booking_mode}</span></div>
        <div><strong>Dates:</strong> 🗓️ ${b.check_in} ➔ ${b.check_out} (<strong>${nights}</strong> Night${nights>1?'s':''})</div>
        ${!isBlocked ? `<div><strong>Total Amount:</strong> ₹${(b.total_amount||0).toLocaleString('en-IN')} | <strong>Paid:</strong> ₹${totalPaid.toLocaleString('en-IN')} | <strong style="color:${due>0?'#DC2626':'#059669'}">Due: ₹${due.toLocaleString('en-IN')}</strong></div>` : '<div style="color:var(--muted);font-size:12px;">This slot is blocked / unavailable on Airbnb. You can convert it to a real guest booking below.</div>'}
        ${sec && sec.status !== 'none' && (sec.amount > 0 || sec.status === 'pending') ? `
          <div style="background:#F0FDF4;border:1px solid #BBF7D0;padding:8px 12px;border-radius:8px;margin-top:6px;font-size:12.5px;color:#166534;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;">
            <div>
              🛡️ <strong>Security Deposit:</strong> ₹${(sec.amount || 0).toLocaleString('en-IN')}
              <span style="text-transform:uppercase;font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;background:#DCFCE7;color:#15803D;margin-left:4px;">${sec.status}</span>
              ${sec.deductedAmount > 0 ? `<span style="color:#DC2626;margin-left:4px;font-weight:700;">(Deducted: ₹${sec.deductedAmount.toLocaleString('en-IN')})</span>` : ''}
              ${sec.refundAmount > 0 ? `<span style="color:#3A071E;margin-left:4px;">(Refunded: ₹${sec.refundAmount.toLocaleString('en-IN')})</span>` : ''}
            </div>
            ${window.SESSION?.role !== 'caretaker' ? `<button onclick="this.closest('.modal-overlay').remove(); if(window.showSecurityDepositModal) showSecurityDepositModal('${b.booking_id}');" style="padding:4px 8px;font-size:11px;font-weight:700;background:#059669;color:#fff;border:none;border-radius:5px;cursor:pointer;">Manage / Refund</button>` : ''}
          </div>
        ` : ''}
        ${b.has_vehicle ? `<div style="margin-top:2px;font-size:12px;color:var(--muted);">🚗 Vehicle: ${(b.vehicle_name || '') + ' ' + (b.vehicle_number || '')}</div>` : ''}
        ${cleanNotes ? `<div style="font-size:12px;color:#6B7280;margin-top:4px;"><strong>Notes:</strong> ${cleanNotes}</div>` : ''}
      </div>

      ${idPaths.length ? `
        <div style="margin-bottom:12px;">
          <div style="font-size:11.5px;font-weight:700;color:var(--muted);text-transform:uppercase;margin-bottom:6px;">ID Proofs (${idPaths.length})</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${idPaths.map((p, i) => `<button class="btn-sm outline" onclick="if(window.dlIdPhoto) dlIdPhoto('${p}')">📥 Guest ${i + 1}</button>`).join('')}
          </div>
        </div>
      ` : ''}

      <!-- DIRECT WEBSITE PENDING APPROVAL BAR -->
      ${b.verification_status === 'pending' && window.SESSION?.role !== 'caretaker' ? `
        <div style="background:#FFFBEB;border:2px solid #F59E0B;border-radius:10px;padding:12px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div>
            <div style="font-weight:800;font-size:13px;color:#92400E;">🟡 Pending Host Approval</div>
            <div style="font-size:11.5px;color:#B45309;">Direct Website Request. Approve to confirm dates into register.</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button onclick="this.closest('.modal-overlay').remove(); window.approveBooking('${b.booking_id}');" style="background:#059669;color:#fff;border:none;padding:6px 14px;font-size:12px;font-weight:700;border-radius:6px;cursor:pointer;">✅ Approve</button>
            <button onclick="this.closest('.modal-overlay').remove(); window.rejectBooking('${b.booking_id}');" style="background:#DC2626;color:#fff;border:none;padding:6px 12px;font-size:12px;font-weight:700;border-radius:6px;cursor:pointer;">❌ Reject</button>
          </div>
        </div>
      ` : ''}

      ${window.SESSION?.role === 'caretaker' ? `
        <div style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:10px;padding:11px 14px;text-align:center;color:#475569;font-size:12px;font-weight:700;">
          👁️ Read-Only Calendar View (Caretaker Access) — Create, Edit &amp; Delete disabled
        </div>
      ` : `
      <!-- FULL ACTION BUTTONS (SAME AS BOOKINGS PAGE) -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        ${isBlocked ? `
          <button onclick="calConvertBlockToBooking('${b.booking_id}', '${b.room_id}', '${b.check_in}', '${b.check_out}', this);" style="padding:11px;background:#059669;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;grid-column:span 2;">
            ➕ Convert to Real Guest Booking
          </button>
        ` : `
          <button onclick="this.closest('.modal-overlay').remove(); if(window.editBooking) editBooking('${b.booking_id}');" style="padding:10px;background:#B5892D;color:#fff;border:none;border-radius:8px;font-weight:600;cursor:pointer;">
            ✏️ Edit Booking
          </button>
          <button onclick="this.closest('.modal-overlay').remove(); if(window.openAddPaymentModal) openAddPaymentModal('${b.booking_id}'); else if(window.showPaymentModal) showPaymentModal('${b.booking_id}');" style="padding:10px;background:#059669;color:#fff;border:none;border-radius:8px;font-weight:600;cursor:pointer;">
            💵 Add Payment
          </button>
          <button onclick="this.closest('.modal-overlay').remove(); if(window.showSecurityDepositModal) showSecurityDepositModal('${b.booking_id}');" style="padding:10px;background:#3A071E;color:#FDE68A;border:none;border-radius:8px;font-weight:600;cursor:pointer;">
            🛡️ Security Deposit
          </button>
          <button onclick="this.closest('.modal-overlay').remove(); openExtractBookingModal('${b.booking_id}', '${b.check_in}');" style="padding:10px;background:#7C3AED;color:#fff;border:none;border-radius:8px;font-weight:600;cursor:pointer;">
            ✂️ Shift / Extract Dates
          </button>
          <button onclick="this.closest('.modal-overlay').remove(); if(window.duplicateBooking) duplicateBooking('${b.booking_id}');" style="padding:10px;background:#6366F1;color:#fff;border:none;border-radius:8px;font-weight:600;cursor:pointer;">
            📋 Duplicate
          </button>
          <button onclick="calOpenWhatsApp('${b.booking_id}', this);" style="padding:10px;background:#25D366;color:#fff;border:none;border-radius:8px;font-weight:600;cursor:pointer;">
            📱 WhatsApp
          </button>
        `}
          <button onclick="calDeleteBooking('${b.booking_id}', '${(b.guest_name||'Booking').replace(/'/g, "\\'")}', '${b.room_id}');" style="padding:10px;background:#DC2626;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;grid-column:span 2;margin-top:2px;">
            🗑️ Delete Booking / Block
          </button>
      </div>
      `}

    </div>
  `;
  document.body.appendChild(modal);
};

// ═══════════════════════════════════════════════════════════
// 🔄 CONVERT BLOCKED SLOT → FRESH NEW BOOKING
// Deletes the BLK_ record, then opens renderAddBooking with
// room + dates pre-filled so the new booking_id is never BLK_
// ═══════════════════════════════════════════════════════════
window.calConvertBlockToBooking = async function(blkId, roomId, checkIn, checkOut, btn) {
  if (window.SESSION?.role === 'caretaker') {
    if (window.fsn) fsn.error('View Only', 'Caretakers booking create/convert nahi kar sakte.');
    return;
  }
  // Close any modal or drawer immediately
  const overlay = btn?.closest('.modal-overlay');
  if (overlay) overlay.remove();
  document.querySelectorAll('.modal-overlay').forEach(m => m.remove());
  if (typeof window.closeBookingDrawer === 'function') window.closeBookingDrawer();

  // Confirm intent
  const ok = confirm(`Convert blocked dates ${checkIn} → ${checkOut} to a real guest booking?\n\nThe block will be removed and a fresh booking form will open.`);
  if (!ok) return;

  try {
    // Delete the blocked slot from DB
    await sb.from('guest_register').delete().eq('booking_id', blkId);
    if (window.fsn) fsn.info('Block Removed', 'Opening booking form with pre-filled dates...');
  } catch (e) {
    console.warn('[UHH] Could not delete block before convert:', e);
  }

  // Pre-fill parameters and open Add Booking form
  const prefill = { room_id: roomId, check_in: checkIn, check_out: checkOut, guest_name: '', phone: '' };
  window._bookingPrefill = {
    roomId: roomId,
    checkIn: checkIn,
    checkOut: checkOut,
    guestName: '',
    guestPhone: ''
  };

  if (typeof window.renderAddBooking === 'function') {
    window.renderAddBooking(prefill);
  } else if (typeof renderAddBooking === 'function') {
    renderAddBooking(prefill);
  } else {
    // Fallback: navigate to bookings tab then open form
    if (typeof navigate === 'function') navigate('bookings');
    setTimeout(() => {
      if (typeof window.renderAddBooking === 'function') window.renderAddBooking(prefill);
      else if (typeof renderAddBooking === 'function') renderAddBooking(prefill);
    }, 400);
  }
};

// ═══════════════════════════════════════════════════════════
// 🔄 MANUAL 1-CLICK CALENDAR & AIRBNB SYNC
// ═══════════════════════════════════════════════════════════
window.calTriggerManualSync = async function(btn) {
  if (btn) {
    btn.style.display = 'inline-block';
    btn.style.transition = 'transform 0.6s ease';
    btn.style.transform = 'rotate(360deg)';
  }
  if (window.fsn) fsn.info('Syncing Calendar', 'Fetching live Airbnb & OTA calendar blocks...');
  try {
    if (window.ICAL_SYNC && typeof window.ICAL_SYNC.syncAll === 'function') {
      const res = await window.ICAL_SYNC.syncAll();
      if (window.fsn) {
        if (res && res.created > 0) {
          fsn.success('Sync Complete', `Updated ${res.created} calendar block(s) from Airbnb.`);
        } else {
          fsn.success('All Synced', 'All calendar dates and blocks are up to date.');
        }
      }
    }
  } catch (e) {
    console.warn('[Calendar] Manual sync error:', e);
  } finally {
    if (btn) {
      setTimeout(() => {
        btn.style.transform = '';
      }, 600);
    }
    renderReports();
  }
};

// ═══════════════════════════════════════════════════════════
// ✂️ SHIFT / EXTRACT DATES MODAL (WITH PAYMENT PROTECTION)
// ═══════════════════════════════════════════════════════════
window.openExtractBookingModal = async function(bookingId, defaultDate) {
  if (window.SESSION?.role === 'caretaker') {
    if (window.fsn) fsn.error('View Only', 'Caretakers booking shift/edit nahi kar sakte.');
    return;
  }
  const { data: b, error } = await sb.from('guest_register')
    .select('*, rooms(*)')
    .eq('booking_id', bookingId)
    .single();

  if (error || !b) {
    alert('Booking not found: ' + (error?.message || ''));
    return;
  }

  const { data: pays } = await sb.from('payment_history')
    .select('*')
    .eq('booking_id', bookingId)
    .neq('verification_status', 'rejected');

  const totalPaid = (pays || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const totalNights = Math.max(Math.round((new Date(b.check_out) - new Date(b.check_in)) / 86400000), 1);
  const perDayRate = b.per_day_rate || (b.total_amount > 0 ? Math.round(b.total_amount / totalNights) : 0);
  const perDayPaid = totalNights > 0 ? (totalPaid / totalNights) : 0;

  const allRooms = window._allRoomsCache || [];
  const otherRooms = allRooms.filter(r => r.room_id !== b.room_id);

  let initStart = b.check_in;
  if (defaultDate && defaultDate >= b.check_in && defaultDate < b.check_out) {
    initStart = defaultDate;
  }
  let initEnd = b.check_out;
  if (defaultDate && defaultDate >= b.check_in && defaultDate < b.check_out) {
    const nextD = new Date(defaultDate);
    nextD.setDate(nextD.getDate() + 1);
    const nStr = nextD.toISOString().slice(0, 10);
    if (nStr <= b.check_out) initEnd = nStr;
  }

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };

  modal.innerHTML = `
    <div class="modal-box" style="max-width:540px;padding:24px;border-radius:16px;">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
        <span style="font-size:24px;">✂️</span>
        <div>
          <h2 style="margin:0;font-size:18px;color:#1E293B;">Shift / Extract Dates to Another Room</h2>
          <div style="font-size:12px;color:#64748B;">Guest: <strong>${b.guest_name || 'Guest'}</strong> &bull; From: <strong>${typeof propLabel === 'function' ? propLabel(b.rooms) : b.room_id}</strong></div>
        </div>
      </div>

      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px;margin-bottom:14px;font-size:12.5px;line-height:1.6;">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
          <div>🗓️ <strong>Original Stay:</strong> ${b.check_in} ➔ ${b.check_out} (<strong>${totalNights}</strong> nights)</div>
          <div>💰 <strong>Rate:</strong> ₹${perDayRate.toLocaleString('en-IN')}/night</div>
        </div>
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:4px;">
          <div>💵 <strong>Total Amount:</strong> ₹${(b.total_amount || 0).toLocaleString('en-IN')}</div>
          <div>✅ <strong>Total Paid:</strong> <span style="color:#059669;font-weight:700;">₹${totalPaid.toLocaleString('en-IN')}</span> ${totalPaid >= (b.total_amount || 0) && (b.total_amount || 0) > 0 ? '✓ (Fully Paid)' : ''}</div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:14px;">
        <div>
          <label style="display:block;font-size:12px;font-weight:700;color:#475569;margin-bottom:4px;">🏢 Select Target Property (Shift To):</label>
          <select id="extTargetRoom" style="width:100%;padding:9px 12px;border-radius:8px;border:1px solid #CBD5E1;font-size:13px;background:#fff;">
            ${otherRooms.map(r => `
              <option value="${r.room_id}">${typeof propLabel === 'function' ? propLabel(r) : (r.property_name || r.nickname || r.room_id)} (${r.room_id})</option>
            `).join('')}
          </select>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div>
            <label style="display:block;font-size:12px;font-weight:700;color:#475569;margin-bottom:4px;">🗓️ Extract From (Check-in):</label>
            <input type="date" id="extStartDate" value="${initStart}" min="${b.check_in}" max="${b.check_out}" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #CBD5E1;font-size:13px;box-sizing:border-box;">
          </div>
          <div>
            <label style="display:block;font-size:12px;font-weight:700;color:#475569;margin-bottom:4px;">🗓️ Extract To (Check-out):</label>
            <input type="date" id="extEndDate" value="${initEnd}" min="${b.check_in}" max="${b.check_out}" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #CBD5E1;font-size:13px;box-sizing:border-box;">
          </div>
        </div>

        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn-sm" style="background:#F1F5F9;color:#475569;border:1px solid #CBD5E1;padding:4px 8px;font-size:11px;" onclick="document.getElementById('extStartDate').value='${b.check_in}'; document.getElementById('extEndDate').value='${b.check_out}'; window._updateExtPreview();">All Dates (Full Move)</button>
          ${defaultDate && defaultDate >= b.check_in && defaultDate < b.check_out ? `
            <button type="button" class="btn-sm" style="background:#EEF2FF;color:#4F46E5;border:1px solid #C7D2FE;padding:4px 8px;font-size:11px;" onclick="
              document.getElementById('extStartDate').value='${defaultDate}';
              const nd = new Date('${defaultDate}'); nd.setDate(nd.getDate()+1);
              document.getElementById('extEndDate').value=nd.toISOString().slice(0,10);
              window._updateExtPreview();
            ">Selected Date Only (${defaultDate})</button>
          ` : ''}
        </div>
      </div>

      <div id="extPreviewBox" style="margin-bottom:16px;"></div>

      <div style="display:flex;gap:10px;justify-content:flex-end;">
        <button type="button" class="btn-sm outline" onclick="this.closest('.modal-overlay').remove();" style="padding:10px 18px;">Cancel</button>
        <button type="button" id="extConfirmBtn" class="btn-sm" style="padding:10px 22px;background:#7C3AED;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;">
          ✓ Confirm & Shift Dates
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  window._updateExtPreview = function() {
    const sInput = document.getElementById('extStartDate');
    const eInput = document.getElementById('extEndDate');
    const tRoomSelect = document.getElementById('extTargetRoom');
    const prevBox = document.getElementById('extPreviewBox');
    const confBtn = document.getElementById('extConfirmBtn');

    if (!sInput || !eInput || !prevBox || !confBtn) return;

    const sVal = sInput.value;
    const eVal = eInput.value;
    const targetRoomId = tRoomSelect?.value;
    const targetRoomObj = allRooms.find(r => r.room_id === targetRoomId) || { room_id: targetRoomId };
    const targetName = typeof propLabel === 'function' ? propLabel(targetRoomObj) : targetRoomId;
    const origName = typeof propLabel === 'function' ? propLabel(b.rooms) : b.room_id;

    if (!sVal || !eVal || sVal >= eVal) {
      prevBox.innerHTML = `<div style="background:#FEF2F2;color:#DC2626;padding:10px;border-radius:8px;font-size:12px;">⚠️ Please select valid check-in and check-out dates (Check-out must be after check-in).</div>`;
      confBtn.disabled = true;
      confBtn.style.opacity = '0.5';
      return;
    }

    if (sVal < b.check_in || eVal > b.check_out) {
      prevBox.innerHTML = `<div style="background:#FEF2F2;color:#DC2626;padding:10px;border-radius:8px;font-size:12px;">⚠️ Selected dates must be within original stay range (${b.check_in} to ${b.check_out}).</div>`;
      confBtn.disabled = true;
      confBtn.style.opacity = '0.5';
      return;
    }

    const extNights = Math.round((new Date(eVal) - new Date(sVal)) / 86400000);
    const isFullMove = (extNights === totalNights);
    const isExtractFromStart = (sVal === b.check_in && eVal < b.check_out);
    const isExtractFromEnd = (sVal > b.check_in && eVal === b.check_out);
    const isExtractMiddle = (sVal > b.check_in && eVal < b.check_out);

    const extAmount = Math.round(extNights * perDayRate);
    const extPaid = Math.round(extNights * perDayPaid * 100) / 100;
    const remPaid = Math.max(Math.round((totalPaid - extPaid) * 100) / 100, 0);
    const remNights = totalNights - extNights;
    const remAmount = Math.max((b.total_amount || 0) - extAmount, 0);

    confBtn.disabled = false;
    confBtn.style.opacity = '1';

    let splitDesc = '';
    if (isFullMove) {
      splitDesc = `Entire booking (${totalNights} nights) will move from <strong>${origName}</strong> to <strong>${targetName}</strong>.`;
    } else if (isExtractFromStart) {
      splitDesc = `<strong>${extNights} nights (${sVal} → ${eVal})</strong> will move to <strong>${targetName}</strong>.<br>Remaining <strong>${remNights} nights (${eVal} → ${b.check_out})</strong> will stay in <strong>${origName}</strong>.`;
    } else if (isExtractFromEnd) {
      splitDesc = `<strong>${extNights} nights (${sVal} → ${eVal})</strong> will move to <strong>${targetName}</strong>.<br>Remaining <strong>${remNights} nights (${b.check_in} → ${sVal})</strong> will stay in <strong>${origName}</strong>.`;
    } else if (isExtractMiddle) {
      const p1N = Math.round((new Date(sVal) - new Date(b.check_in)) / 86400000);
      const p3N = Math.round((new Date(b.check_out) - new Date(eVal)) / 86400000);
      splitDesc = `Middle <strong>${extNights} night${extNights>1?'s':''} (${sVal} → ${eVal})</strong> will extract to <strong>${targetName}</strong>.<br>In <strong>${origName}</strong>: Part 1 (${b.check_in} → ${sVal}, ${p1N}n) and Part 2 (${eVal} → ${b.check_out}, ${p3N}n).`;
    }

    prevBox.innerHTML = `
      <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;padding:12px;font-size:12px;color:#166534;">
        <div style="font-weight:700;margin-bottom:4px;font-size:13px;">📋 Preview of Changes:</div>
        <div style="margin-bottom:8px;line-height:1.5;">${splitDesc}</div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;padding-top:8px;border-top:1px dashed #86EFAC;">
          <div style="background:#fff;padding:8px;border-radius:6px;border:1px solid #DCFCE7;">
            <div style="font-weight:700;color:#15803D;">🏢 New Segment (${targetRoomId}):</div>
            <div>${extNights} Night${extNights>1?'s':''} &bull; ₹${extAmount.toLocaleString('en-IN')}</div>
            <div style="color:#059669;font-weight:700;">💰 Paid Allocated: ₹${extPaid.toLocaleString('en-IN')}</div>
          </div>
          <div style="background:#fff;padding:8px;border-radius:6px;border:1px solid #DCFCE7;">
            <div style="font-weight:700;color:#1E293B;">🏠 Remaining (${b.room_id}):</div>
            <div>${remNights} Night${remNights>1?'s':''} &bull; ₹${remAmount.toLocaleString('en-IN')}</div>
            <div style="color:#059669;font-weight:700;">💰 Paid Remaining: ₹${remPaid.toLocaleString('en-IN')}</div>
          </div>
        </div>

        <div style="margin-top:8px;font-size:11px;color:#15803D;display:flex;align-items:center;gap:4px;">
          🛡️ <strong>Zero Payment Loss Guarantee:</strong> Total Paid (₹${totalPaid.toLocaleString('en-IN')}) is 100% preserved.
        </div>
      </div>
    `;
  };

  document.getElementById('extStartDate').oninput = window._updateExtPreview;
  document.getElementById('extEndDate').oninput = window._updateExtPreview;
  document.getElementById('extTargetRoom').onchange = window._updateExtPreview;
  window._updateExtPreview();

  document.getElementById('extConfirmBtn').onclick = async function() {
    const sVal = document.getElementById('extStartDate').value;
    const eVal = document.getElementById('extEndDate').value;
    const targetRoomId = document.getElementById('extTargetRoom').value;

    if (!targetRoomId) { alert('Please select a target room!'); return; }
    if (!sVal || !eVal || sVal >= eVal) { alert('Please select valid dates!'); return; }

    const extNights = Math.round((new Date(eVal) - new Date(sVal)) / 86400000);
    const isFullMove = (extNights === totalNights);
    const isExtractFromStart = (sVal === b.check_in && eVal < b.check_out);
    const isExtractFromEnd = (sVal > b.check_in && eVal === b.check_out);
    const isExtractMiddle = (sVal > b.check_in && eVal < b.check_out);

    const extAmount = Math.round(extNights * perDayRate);
    const extPaid = Math.round(extNights * perDayPaid * 100) / 100;
    const remPaid = Math.max(Math.round((totalPaid - extPaid) * 100) / 100, 0);
    const remAmount = Math.max((b.total_amount || 0) - extAmount, 0);

    const btn = document.getElementById('extConfirmBtn');
    btn.disabled = true;
    btn.textContent = '⏳ Processing...';

    try {
      if (isFullMove) {
        const { error: mErr } = await sb.from('guest_register').update({
          room_id: targetRoomId,
          source_room_id: targetRoomId,
          notes: `Shifted to ${targetRoomId} on ${new Date().toLocaleDateString('en-IN')} | ${b.notes || ''}`
        }).eq('booking_id', b.booking_id);
        if (mErr) throw mErr;

      } else if (isExtractFromStart) {
        const extBookingId = 'B' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
        const { error: insErr } = await sb.from('guest_register').insert({
          booking_id: extBookingId,
          guest_name: b.guest_name,
          phone: b.phone,
          room_id: targetRoomId,
          source_room_id: targetRoomId,
          check_in: sVal,
          check_out: eVal,
          check_in_time: b.check_in_time || '14:00',
          check_out_time: b.check_out_time || '11:00',
          checkout_confirmed: false,
          total_amount: extAmount,
          per_day_rate: perDayRate,
          booking_mode: b.booking_mode || 'Offline',
          payment_status: extPaid >= extAmount && extAmount > 0 ? 'Paid' : (extPaid > 0 ? 'Partial' : 'Paid'),
          verification_status: 'verified',
          guests: b.guests || 1,
          notes: `Extracted (${sVal} to ${eVal}) from ${b.booking_id} (${b.room_id})`
        });
        if (insErr) throw insErr;

        if (extPaid > 0) {
          await sb.from('payment_history').insert({
            booking_id: extBookingId,
            amount: extPaid,
            payment_date: sVal,
            payment_mode: pays[0]?.payment_mode || 'UPI',
            received_by: pays[0]?.received_by || 'Company',
            received_by_type: 'employee',
            handover_status: 'handed_over',
            verification_status: 'verified',
            notes: `Allocated payment from split stay (${b.booking_id})`
          });
        }

        const { error: upErr } = await sb.from('guest_register').update({
          check_in: eVal,
          total_amount: remAmount,
          payment_status: remPaid >= remAmount && remAmount > 0 ? 'Paid' : (remPaid > 0 ? 'Partial' : 'Paid'),
          notes: `Dates adjusted: ${eVal} to ${b.check_out} (earlier dates shifted to ${targetRoomId})`
        }).eq('booking_id', b.booking_id);
        if (upErr) throw upErr;

        if (pays && pays.length > 0) {
          await sb.from('payment_history').update({
            amount: remPaid,
            notes: `Remaining payment after shifting dates to ${targetRoomId}`
          }).eq('id', pays[0].id);
        }

      } else if (isExtractFromEnd) {
        const extBookingId = 'B' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
        const { error: insErr } = await sb.from('guest_register').insert({
          booking_id: extBookingId,
          guest_name: b.guest_name,
          phone: b.phone,
          room_id: targetRoomId,
          source_room_id: targetRoomId,
          check_in: sVal,
          check_out: eVal,
          check_in_time: b.check_in_time || '14:00',
          check_out_time: b.check_out_time || '11:00',
          checkout_confirmed: false,
          total_amount: extAmount,
          per_day_rate: perDayRate,
          booking_mode: b.booking_mode || 'Offline',
          payment_status: extPaid >= extAmount && extAmount > 0 ? 'Paid' : (extPaid > 0 ? 'Partial' : 'Paid'),
          verification_status: 'verified',
          guests: b.guests || 1,
          notes: `Extracted (${sVal} to ${eVal}) from ${b.booking_id} (${b.room_id})`
        });
        if (insErr) throw insErr;

        if (extPaid > 0) {
          await sb.from('payment_history').insert({
            booking_id: extBookingId,
            amount: extPaid,
            payment_date: sVal,
            payment_mode: pays[0]?.payment_mode || 'UPI',
            received_by: pays[0]?.received_by || 'Company',
            received_by_type: 'employee',
            handover_status: 'handed_over',
            verification_status: 'verified',
            notes: `Allocated payment from split stay (${b.booking_id})`
          });
        }

        const { error: upErr } = await sb.from('guest_register').update({
          check_out: sVal,
          total_amount: remAmount,
          payment_status: remPaid >= remAmount && remAmount > 0 ? 'Paid' : (remPaid > 0 ? 'Partial' : 'Paid'),
          notes: `Dates adjusted: ${b.check_in} to ${sVal} (later dates shifted to ${targetRoomId})`
        }).eq('booking_id', b.booking_id);
        if (upErr) throw upErr;

        if (pays && pays.length > 0) {
          await sb.from('payment_history').update({
            amount: remPaid,
            notes: `Remaining payment after shifting dates to ${targetRoomId}`
          }).eq('id', pays[0].id);
        }

      } else if (isExtractMiddle) {
        const p1Nights = Math.round((new Date(sVal) - new Date(b.check_in)) / 86400000);
        const p3Nights = Math.round((new Date(b.check_out) - new Date(eVal)) / 86400000);

        const p1Amount = Math.round(p1Nights * perDayRate);
        const p3Amount = Math.round(p3Nights * perDayRate);

        const p1Paid = Math.round(p1Nights * perDayPaid * 100) / 100;
        const p3Paid = Math.max(Math.round((totalPaid - p1Paid - extPaid) * 100) / 100, 0);

        const { error: upErr1 } = await sb.from('guest_register').update({
          check_out: sVal,
          total_amount: p1Amount,
          payment_status: p1Paid >= p1Amount && p1Amount > 0 ? 'Paid' : (p1Paid > 0 ? 'Partial' : 'Paid'),
          notes: `Part 1 stay (${b.check_in} to ${sVal}) | Mid-stay shifted to ${targetRoomId}`
        }).eq('booking_id', b.booking_id);
        if (upErr1) throw upErr1;

        if (pays && pays.length > 0) {
          await sb.from('payment_history').update({
            amount: p1Paid,
            notes: `Payment for Part 1 stay (${b.check_in} to ${sVal})`
          }).eq('id', pays[0].id);
        }

        const extBookingId = 'B' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
        const { error: insErr2 } = await sb.from('guest_register').insert({
          booking_id: extBookingId,
          guest_name: b.guest_name,
          phone: b.phone,
          room_id: targetRoomId,
          source_room_id: targetRoomId,
          check_in: sVal,
          check_out: eVal,
          check_in_time: b.check_in_time || '14:00',
          check_out_time: b.check_out_time || '11:00',
          checkout_confirmed: false,
          total_amount: extAmount,
          per_day_rate: perDayRate,
          booking_mode: b.booking_mode || 'Offline',
          payment_status: extPaid >= extAmount && extAmount > 0 ? 'Paid' : (extPaid > 0 ? 'Partial' : 'Paid'),
          verification_status: 'verified',
          guests: b.guests || 1,
          notes: `Extracted (${sVal} to ${eVal}) from ${b.booking_id} (${b.room_id})`
        });
        if (insErr2) throw insErr2;

        if (extPaid > 0) {
          await sb.from('payment_history').insert({
            booking_id: extBookingId,
            amount: extPaid,
            payment_date: sVal,
            payment_mode: pays[0]?.payment_mode || 'UPI',
            received_by: pays[0]?.received_by || 'Company',
            received_by_type: 'employee',
            handover_status: 'handed_over',
            verification_status: 'verified',
            notes: `Allocated payment for middle extracted stay`
          });
        }

        const part3BookingId = 'B' + (Date.now() + 50) + '_' + Math.random().toString(36).substring(2, 6);
        const { error: insErr3 } = await sb.from('guest_register').insert({
          booking_id: part3BookingId,
          guest_name: b.guest_name,
          phone: b.phone,
          room_id: b.room_id,
          source_room_id: b.room_id,
          check_in: eVal,
          check_out: b.check_out,
          check_in_time: b.check_in_time || '14:00',
          check_out_time: b.check_out_time || '11:00',
          checkout_confirmed: false,
          total_amount: p3Amount,
          per_day_rate: perDayRate,
          booking_mode: b.booking_mode || 'Offline',
          payment_status: p3Paid >= p3Amount && p3Amount > 0 ? 'Paid' : (p3Paid > 0 ? 'Partial' : 'Paid'),
          verification_status: 'verified',
          guests: b.guests || 1,
          notes: `Part 2 trailing stay (${eVal} to ${b.check_out}) continued in ${b.room_id}`
        });
        if (insErr3) throw insErr3;

        if (p3Paid > 0) {
          await sb.from('payment_history').insert({
            booking_id: part3BookingId,
            amount: p3Paid,
            payment_date: eVal,
            payment_mode: pays[0]?.payment_mode || 'UPI',
            received_by: pays[0]?.received_by || 'Company',
            received_by_type: 'employee',
            handover_status: 'handed_over',
            verification_status: 'verified',
            notes: `Allocated payment for Part 2 trailing stay`
          });
        }
      }

      modal.remove();
      if (window.fsn) {
        fsn.success('Shifted', `✅ Successfully shifted dates to ${targetRoomId}! Payments balanced.`);
      } else {
        alert(`✅ Successfully shifted dates to ${targetRoomId}!\n\nAll payments have been balanced with zero loss.`);
      }

      if (window.notifyDataChanged) window.notifyDataChanged();
      if (typeof renderCalendar === 'function') renderCalendar();

    } catch (err) {
      console.error('Extract error:', err);
      btn.disabled = false;
      btn.textContent = '✓ Confirm & Shift Dates';
      alert('Failed to shift dates:\n' + (err.message || JSON.stringify(err)));
    }
  };
};

// ═══════════════════════════════════════════════════════════
// DATE ACTIONS (FREE DATE CLICK)
// ═══════════════════════════════════════════════════════════
window.calCreateBooking = function(roomId, dateStr) {
  if (window.SESSION?.role === 'caretaker') {
    if (window.fsn) fsn.info('View Only', 'Caretaker access me sirf Calendar view allowed hai.');
    return;
  }
  const allR = window._allRoomsCache || [];
  const room = allR.find(r => r.room_id === roomId) || { room_id: roomId };
  const nextDay = typeof dateAdd === 'function' ? dateAdd(dateStr, 1) : dateStr;

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };

  modal.innerHTML = `
    <div class="modal-box" style="max-width:460px;padding:24px;">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <h2 style="margin-top:0;margin-bottom:6px;font-size:18px;">📅 Date Actions</h2>
      <div style="font-size:13px;color:#6B7280;margin-bottom:16px;">
        Property: <strong>${typeof propLabel === 'function' ? propLabel(room) : roomId}</strong><br>
        Selected Date: <strong>${dateStr}</strong>
      </div>

      <div style="display:flex;flex-direction:column;gap:10px;">
        <button onclick="this.closest('.modal-overlay').remove(); window._bookingPrefill = { roomId: '${roomId}', checkIn: '${dateStr}', checkOut: '${nextDay}' }; if(window.renderAddBooking) renderAddBooking({ room_id: '${roomId}', check_in: '${dateStr}', check_out: '${nextDay}' });" style="padding:12px;background:#059669;color:#fff;border:none;border-radius:8px;font-weight:700;font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;">
          ➕ Add New Guest Booking
        </button>

        <button onclick="this.closest('.modal-overlay').remove(); openQuickBlockModal('${roomId}', '${dateStr}', '${nextDay}');" style="padding:12px;background:#DC2626;color:#fff;border:none;border-radius:8px;font-weight:700;font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;">
          🛑 Block Dates (Maintenance / Offline Hold)
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
};

window.openQuickBlockModal = function(roomId, cin, cout) {
  if (window.SESSION?.role === 'caretaker') {
    if (window.fsn) fsn.error('View Only', 'Caretakers dates block nahi kar sakte.');
    return;
  }
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };

  modal.innerHTML = `
    <div class="modal-box" style="max-width:440px;padding:24px;">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <h2 style="margin-top:0;margin-bottom:12px;font-size:18px;">🛑 Block Property Dates</h2>

      <div class="form-group" style="margin-bottom:10px;">
        <label style="font-size:12px;font-weight:600;">Check-in Date *</label>
        <input type="date" id="blockCin" value="${cin}" style="width:100%;padding:8px;border:1px solid #ccc;border-radius:6px;" />
      </div>

      <div class="form-group" style="margin-bottom:10px;">
        <label style="font-size:12px;font-weight:600;">Check-out Date *</label>
        <input type="date" id="blockCout" value="${cout}" style="width:100%;padding:8px;border:1px solid #ccc;border-radius:6px;" />
      </div>

      <div class="form-group" style="margin-bottom:14px;">
        <label style="font-size:12px;font-weight:600;">Reason / Notes</label>
        <input id="blockNotes" placeholder="e.g., Owner Stay, Maintenance, Offline Hold" value="Offline Block / Owner Hold" style="width:100%;padding:8px;border:1px solid #ccc;border-radius:6px;" />
      </div>

      <button onclick="saveQuickBlock('${roomId}')" style="width:100%;padding:12px;background:#DC2626;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;font-size:14px;">
        💾 Lock Dates on Calendar
      </button>
    </div>
  `;
  document.body.appendChild(modal);
};

window.saveQuickBlock = async function(roomId) {
  if (window.SESSION?.role === 'caretaker') return;
  const cin = document.getElementById('blockCin').value;
  const cout = document.getElementById('blockCout').value;
  const notes = document.getElementById('blockNotes').value.trim();

  if (!cin || !cout || cout <= cin) {
    alert('⚠️ Please select valid Check-in and Check-out dates (Check-out must be after Check-in).');
    return;
  }

  const deterministicId = 'BLK_' + roomId + '_' + cin.replace(/-/g, '') + '_' + cout.replace(/-/g, '');

  const { error } = await sb.from('guest_register').upsert({
    booking_id: deterministicId,
    guest_name: '🚫 Blocked',
    room_id: roomId,
    check_in: cin,
    check_out: cout,
    booking_mode: 'Offline-Blocked',
    verification_status: 'approved',
    payment_status: 'N/A',
    total_amount: 0,
    notes: notes || 'Offline Block'
  }, { onConflict: 'booking_id' });

  if (error) {
    alert('❌ Error blocking dates: ' + error.message);
    return;
  }

  document.querySelector('.modal-overlay')?.remove();
  if (window.fsn?.success) fsn.success('Blocked', '✅ Dates blocked on calendar');
  if (window.renderReports) renderReports();
};

// ═══════════════════════════════════════════════════════════
// FINANCIAL SUMMARY (UNCHANGED / FULL COMPATIBILITY)
// ═══════════════════════════════════════════════════════════
async function renderFYSummary(range = 'FY', propFilter = '', modeFilter = '') {
  const isCA = SESSION.role === 'ca';
  if (!isCA) renderShell(`<div class="loading">Loading...</div>`, 'dashboard');
  const { data: allRooms } = await sb.from('rooms').select('room_id, nickname, property_name').order('room_id');

  const now = new Date(), today = now.toISOString().slice(0, 10);
  let s, e, label;

  if (range === 'Today') { s = today; e = today; label = 'Today'; }
  else if (range === 'Week') { let d = new Date(now); d.setDate(now.getDate() - 7); s = d.toISOString().slice(0, 10); e = today; label = 'Last 7 Days'; }
  else if (range === 'Month') { s = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-01'; e = today; label = 'This Month'; }
  else if (range === 'Quarter') { let q = Math.floor(now.getMonth() / 3) * 3; s = now.getFullYear() + '-' + String(q + 1).padStart(2, '0') + '-01'; e = today; label = 'This Quarter'; }
  else if (range === 'YTD') { s = now.getFullYear() + '-04-01'; e = today; label = 'YTD'; }
  else { let fy = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1; s = fy + '-04-01'; e = (fy + 1) + '-03-31'; label = `FY ${fy}-${fy + 1}`; }

  const [gs, ex, py] = await Promise.all([
    sb.from('guest_register').select('booking_id,check_in,total_amount,room_id,guest_name,booking_mode,is_review_booking').gte('check_in', s).lte('check_in', e),
    sb.from('expenses').select('amount,month'),
    sb.from('payment_history').select('booking_id,amount'),
  ]);

  let fg = (gs.data || []).filter(g => g.check_in >= s && g.check_in <= e);
  fg = fg.filter(g => g.guest_name && g.guest_name.toLowerCase().trim() !== 'pending' && !g.is_review_booking);
  if (propFilter) fg = fg.filter(g => g.room_id === propFilter);
  if (modeFilter === 'Online') fg = fg.filter(g => g.booking_mode === 'Online-Airbnb');
  if (modeFilter === 'Offline') fg = fg.filter(g => g.booking_mode !== 'Online-Airbnb');
  const ids = fg.map(g => g.booking_id);
  const pm = {};
  (py.data || []).forEach(p => { if (ids.includes(p.booking_id)) pm[p.booking_id] = (pm[p.booking_id] || 0) + (p.amount || 0); });
  const inc = fg.reduce((a, g) => a + (pm[g.booking_id] || 0), 0);
  const exp = (ex.data || []).reduce((a, x) => a + (x.amount || 0), 0);
  const net = inc - exp;
  const onlineInc = fg.filter(g => g.booking_mode === 'Online-Airbnb').reduce((a, g) => a + (pm[g.booking_id] || 0), 0);
  const offlineInc = inc - onlineInc;

  const btns = ['Today', 'Week', 'Month', 'Quarter', 'YTD', 'FY'].map(r =>
    `<button class="${r === range ? '' : 'secondary'} btn-sm" onclick="renderFYSummary('${r}', '${propFilter}', '${modeFilter}')">${r}</button>`
  ).join('');

  const tbl = `<div class="table-wrap"><table>
    <thead><tr><th>ID</th><th>Guest</th><th>Room</th><th>Mode</th><th>Check-in</th><th>Received</th></tr></thead>
    <tbody>${fg.map(g => `<tr>
      <td style="font-size:11px;">${g.booking_id}</td><td>${g.guest_name}</td><td>${g.room_id}</td>
      <td><span class="badge ${g.booking_mode === 'Online-Airbnb' ? 'blue' : 'yellow'}">${g.booking_mode === 'Online-Airbnb' ? 'On' : 'Off'}</span></td>
      <td>${g.check_in}</td><td>₹${(pm[g.booking_id] || 0).toLocaleString('en-IN')}</td>
    </tr>`).join('')}</tbody></table></div>`;

  window._fyData = { label, startDate: s, endDate: e, totalIncome: inc, totalExpenses: exp, netProfit: net, bookings: fg, paidMap: pm };

  const summaryContent = `
    <div class="card"><h1>📊 Financial Summary</h1><div class="sub">${label} — ${s} to ${e}</div>
      <div class="btn-row" style="flex-wrap:wrap;gap:8px;">${btns}
        <select onchange="renderFYSummary('${range}', this.value, '${modeFilter}')" style="padding:8px 12px;border-radius:8px;border:1px solid var(--border);font-size:13px;">
          <option value="">All Properties</option>
          ${(allRooms || []).map(r => `<option value="${r.room_id}" ${propFilter === r.room_id ? 'selected' : ''}>${r.nickname || r.room_id}</option>`).join('')}
        </select>
        <select onchange="renderFYSummary('${range}', '${propFilter}', this.value)" style="padding:8px 12px;border-radius:8px;border:1px solid var(--border);font-size:13px;">
          <option value="">All Modes</option>
          <option value="Online" ${modeFilter === 'Online' ? 'selected' : ''}>🌐 Online (Airbnb)</option>
          <option value="Offline" ${modeFilter === 'Offline' ? 'selected' : ''}>💵 Offline (Direct)</option>
        </select>
      </div>
      ${!isCA ? `<button class="secondary btn-sm" onclick="renderReports()">← Back to Calendar</button>` : ''}
      <button class="outline btn-sm" onclick="downloadFYData()">⬇️ CSV</button>
    </div>
    <div class="card">
      <div class="metric-row"><span class="metric-label">Total Income</span><span class="metric-value">₹${inc.toLocaleString('en-IN')}</span></div>
      <div class="metric-row"><span class="metric-label">Online Income</span><span class="metric-value" style="color:var(--blue);">₹${onlineInc.toLocaleString('en-IN')}</span></div>
      <div class="metric-row"><span class="metric-label">Offline Income</span><span class="metric-value" style="color:var(--yellow);">₹${offlineInc.toLocaleString('en-IN')}</span></div>
      <div class="metric-row"><span class="metric-label">Expenses</span><span class="metric-value warn">₹${exp.toLocaleString('en-IN')}</span></div>
      <div class="metric-row"><span class="metric-label">Net Profit</span><span class="metric-value" style="color:${net >= 0 ? 'var(--green)' : 'var(--red)'};">₹${net.toLocaleString('en-IN')}</span></div>
    </div>
    <div class="card"><div class="section-title">Bookings (${fg.length})</div>${tbl}</div>`;

  if (isCA) {
    appEl.innerHTML = `<div class="ca-wrap">
      <div class="ca-header"><img src="assets/logo.png" alt="" style="width:48px;height:48px;object-fit:contain;border-radius:10px;margin-bottom:6px;" />
        <h1>${BRAND}</h1><div class="sub">👋 ${SESSION.displayName || 'CA'} — Accountant</div>
        <button class="ca-logout" onclick="logout()">🚪 Logout</button></div>
      ${summaryContent}
      <div class="card" style="text-align:center;"><button class="ca-logout" onclick="logout()">🚪 Logout</button></div>
    </div>`;
  } else {
    renderShell(summaryContent, 'dashboard');
  }
}

function downloadFYData() {
  const d = window._fyData;
  if (!d) return;
  let csv = `Period,${d.label}\nFrom,${d.startDate}\nTo,${d.endDate}\nIncome,${d.totalIncome}\nExpenses,${d.totalExpenses}\nProfit,${d.netProfit}\n\nBooking ID,Guest,Room,Check-in,Received\n`;
  d.bookings.forEach(g => {
    csv += `${g.booking_id},${g.guest_name},${g.room_id},${g.check_in},${d.paidMap[g.booking_id] || 0}\n`;
  });
  csv += `\n"THE UNIQUE HAVEN HOMES PRIVATE LIMITED"\n"CIN: U55101UP2024PTC202863 · uniquehavenhomesstay.com"\n"Developed by Praveen Singh"\n`;
  window.exportCSV(csv, `Financial_${d.label}.csv`);
}

window.showCalKpiInfoModal = function() {
  const d = window._calKpiDetails || {};
  const isCt = window.SESSION?.role === 'caretaker';
  document.getElementById('calKpiInfoOverlay')?.remove();
  const ov = document.createElement('div');
  ov.id = 'calKpiInfoOverlay';
  ov.className = 'modal-overlay';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.65);z-index:999999;display:flex;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(3px);';
  ov.onclick = e => { if (e.target === ov) ov.remove(); };
  ov.innerHTML = `
    <div class="modal-box" style="background:#fff;border-radius:16px;max-width:460px;width:100%;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.28);border:1px solid #E2E8F0;" onclick="event.stopPropagation()">
      <div style="background:linear-gradient(135deg,#3A071E,#0F172A);color:#fff;padding:15px 18px;display:flex;justify-content:space-between;align-items:center;">
        <div style="font-size:15px;font-weight:800;">📅 ${d.mName || 'Calendar'} ${d.yr || ''} · KPI Breakdown</div>
        <button type="button" onclick="document.getElementById('calKpiInfoOverlay')?.remove()" style="background:rgba(255,255,255,0.18);border:none;color:#fff;width:28px;height:28px;border-radius:50%;cursor:pointer;font-weight:800;">✕</button>
      </div>
      <div style="padding:18px;font-size:12.5px;color:#334155;display:flex;flex-direction:column;gap:8px;">
        <div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:10px;padding:10px 12px;">
          <strong style="color:#3A071E;">Occupancy (${d.occ || 0}%):</strong><br>
          ${d.bookedNights || 0} occupied room-nights ÷ (${d.roomsCount || 0} rooms × ${d.dim || 30} days = ${d.totalRoomNights || 0} capacity nights)<br>
          <span style="color:#059669;font-weight:700;">Real Guest Stays Only: ${d.realGuestOcc || 0}% (${d.realGuestBookedNights || 0} nights)</span> · Blocks: ${d.blockedCount || 0}
        </div>
        ${!isCt ? `
        <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;padding:10px 12px;">
          <strong style="color:#166534;">Revenue Paid (₹${Number(d.rev || 0).toLocaleString('en-IN')}):</strong><br>
          Sum of recorded payments in Payment History for ${d.bookingsCount || 0} bookings checking in during ${d.mName || 'this month'}.
          ${Number(d.rev || 0) > 1500000 ? '<div style="margin-top:6px;color:#B91C1C;font-weight:700;">⚠️ Unusually high amount detected — check Rate Audit to fix missing-decimal or open-ended booking amounts.</div>' : ''}
        </div>` : ''}
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px;">
          ${!isCt ? `<button type="button" onclick="document.getElementById('calKpiInfoOverlay')?.remove(); window.openBookingRateAuditModal && window.openBookingRateAuditModal('${d.yr || new Date().getFullYear()}-${String((window._calM ?? new Date().getMonth()) + 1).padStart(2, '0')}');" style="background:#FFF1F2;border:1px solid #FECDD3;color:#9F1239;padding:8px 12px;border-radius:8px;font-weight:800;font-size:12px;cursor:pointer;">🚩 Audit Month Rates</button>` : '<span></span>'}
          <button type="button" onclick="document.getElementById('calKpiInfoOverlay')?.remove()" style="background:#0F172A;color:#fff;border:none;padding:8px 16px;border-radius:8px;font-weight:700;font-size:12px;cursor:pointer;">Close</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(ov);
};

window.renderReports = renderReports;
window.renderCalendar = renderReports;

console.log('✅ Airbnb-Style Calendar module loaded');
