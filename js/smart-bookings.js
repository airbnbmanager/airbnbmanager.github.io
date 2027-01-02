/**
 * =====================================================================
 * THE UNIQUE HAVEN HOMES (UHHS) — SMART BOOKING SYSTEM (Next-Gen)
 * Developer: Praveen Singh
 * Zero-Error, Fast, Mobile-First Booking Engine & Command Center
 * =====================================================================
 */

window._sbkState = {
  activeTab: 'today',        // 'today', 'upcoming', 'inhouse', 'all', 'arrivals', 'departures', 'due', 'pending', 'airbnb', 'direct'
  viewMode: 'airbnb', // v753: sirf ek kaam ka view, Cards/Table/Compact switcher hata diya
  searchQuery: '',
  propertyFilter: '',
  channelFilter: '',         // '', 'airbnb', 'direct'
  paymentFilter: '',         // '', 'due', 'paid'
  showFilters: false,        // boolean toggle for filter tray
  periodFilter: 'all',       // 'today', 'thisMonth', 'all'
  drawerBookingId: null,
  cachedBookings: [],
  cachedRooms: [],
  cachedPaidMap: {},
  classicMode: false         // toggleable if classic view is ever desired
};

function formatDate(dStr) {
  if (!dStr) return '';
  try {
    const p = String(dStr).split('-');
    if (p.length === 3) {
      const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sept','Oct','Nov','Dec'];
      const mIdx = parseInt(p[1], 10) - 1;
      return `${parseInt(p[2], 10)} ${months[mIdx] || p[1]} ${p[0]}`;
    }
    const d = new Date(dStr);
    return isNaN(d.getTime()) ? String(dStr) : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch (e) {
    return String(dStr);
  }
}

if (!window.isBkBlocked) {
  window.isBkBlocked = function(b) {
    if (!b) return false;
    const bId = String(b.booking_id || '');
    const mode = String(b.booking_mode || '');
    const name = String(b.guest_name || '').toLowerCase();
    const notes = String(b.notes || '').toLowerCase();
    const src = (typeof window.getBookingSource === 'function') ? window.getBookingSource(b) : null;
    if (src && src.type === 'blocked') return true;
    return bId.startsWith('BLK_') ||
           mode === 'Offline-Blocked' ||
           mode.includes('blocked') ||
           name.includes('blocked') ||
           name.includes('🔒') ||
           name.includes('🚫') ||
           notes.includes('[blocked') ||
           notes.includes('offline-blocked');
  };
}

window.isPendingSbkBooking = function(b) {
  if (!b) return false;
  const vs = String(b.verification_status || '').trim().toLowerCase();
  return vs === 'pending' || vs === 'phone_verified';
};

window.computeFilteredBookings = function(all, paidMap, today) {
  let filtered = [...(all || [])];
  if (window._myAssignedRooms?.length) {
    filtered = filtered.filter(b => window._myAssignedRooms.includes(b.room_id));
  }

  const sq = (window._sbkState.searchQuery || '').trim().toLowerCase();
  const tab = window._sbkState.activeTab || 'today';
  if (tab !== 'pending' && !sq) {
    filtered = filtered.filter(b => !window.isPendingSbkBooking(b));
  }

  if (sq) {
    const rawTokens = sq.split(/\s+/).filter(Boolean);
    const sqDigits = sq.replace(/\D/g, '');

    filtered = filtered.filter(b => {
      // 1. Robust Phone matching (+91, 91, 0, spaces, dashes)
      if (window.matchPhoneSearch && window.matchPhoneSearch(sq, b.phone)) return true;

      // 2. Digits matching (Aadhaar/ID, Booking ID, Amount)
      const bPhoneDigits = String(b.phone || '').replace(/\D/g, '');
      const bIdDigits = String(b.id_proof_no || '').replace(/\D/g, '');
      const bBookingIdDigits = String(b.booking_id || '').replace(/\D/g, '');

      if (sqDigits.length >= 3) {
        if (bPhoneDigits.includes(sqDigits)) return true;
        if (bIdDigits.includes(sqDigits)) return true;
        if (bBookingIdDigits.includes(sqDigits)) return true;
      }

      // 3. Fallback room data lookup if rooms foreign object is missing
      const roomObj = b.rooms || window._roomsCache?.find(r => r.room_id === b.room_id) || {};

      // 4. Comprehensive text bundle for this booking
      const textBundle = [
        b.guest_name || '',
        b.phone || '',
        b.booking_id || '',
        b.stay_group_id || '',
        b.airbnb_confirmation_code || '',
        b.id_proof_no || '',
        b.id_proof_type || '',
        b.notes || '',
        b.vehicle_name || '',
        b.vehicle_number || '',
        b.booked_by || '',
        b.room_id || '',
        roomObj.nickname || '',
        roomObj.unit_no || '',
        roomObj.property_name || '',
        roomObj.address || '',
        b.check_in || '',
        b.check_out || '',
        formatDate(b.check_in),
        formatDate(b.check_out),
        b.booking_mode || '',
        b.payment_status || '',
        String(b.total_amount || '')
      ].join(' ').toLowerCase();

      // If full query is in the bundle
      if (textBundle.includes(sq)) return true;

      // Or if all space-separated tokens match inside the bundle
      if (rawTokens.length > 1 && rawTokens.every(tok => textBundle.includes(tok))) {
        return true;
      }

      return false;
    });

    // Chronological sort for search results (latest stays first)
    filtered.sort((a, b) => (b.check_in || '').localeCompare(a.check_in || ''));
  } else {
    // Normal Tab-based filtering when NOT searching
    if (tab === 'today') {
      filtered = filtered.filter(b => {
        if (b.is_cancelled || (window.isBkBlocked && window.isBkBlocked(b))) return false;
        const isArrival = b.check_in === today;
        const isDeparture = b.check_out === today;
        const isStaying = b.check_in < today && (b.check_out > today || (!b.check_out && b.checkout_confirmed === false));
        return isArrival || isDeparture || isStaying;
      });
      // Sort today: Departures first (checkout at 11am), then In-House (all day), then Arrivals (2pm)
      filtered.sort((a, b) => {
        const aScore = a.check_out === today ? 0 : (a.check_in === today ? 2 : 1);
        const bScore = b.check_out === today ? 0 : (b.check_in === today ? 2 : 1);
        return aScore - bScore;
      });
    } else if (tab === 'upcoming') {
      filtered = filtered.filter(b => b.check_in > today && !b.is_cancelled && !(window.isBkBlocked && window.isBkBlocked(b)));
      filtered.sort((a, b) => (a.check_in || '').localeCompare(b.check_in || ''));
    } else if (tab === 'inhouse') {
      filtered = filtered.filter(b => b.check_in <= today && (b.check_out > today || (!b.check_out && b.checkout_confirmed === false)) && !b.is_cancelled && !(window.isBkBlocked && window.isBkBlocked(b)));
      filtered.sort((a, b) => (a.check_out || '').localeCompare(b.check_out || ''));
    } else if (tab === 'all') {
      filtered.sort((a, b) => (b.check_in || '').localeCompare(a.check_in || ''));
    } else if (tab === 'arrivals') {
      filtered = filtered.filter(b => b.check_in === today && !b.is_cancelled && !(window.isBkBlocked && window.isBkBlocked(b)));
    } else if (tab === 'departures') {
      filtered = filtered.filter(b => b.check_out === today && b.checkout_confirmed !== false && !b.is_cancelled && !(window.isBkBlocked && window.isBkBlocked(b)));
    } else if (tab === 'due') {
      filtered = filtered.filter(b => {
        if (b.is_cancelled || (window.isBkBlocked && window.isBkBlocked(b))) return false;
        const pd = paidMap[b.booking_id] || 0;
        return (b.total_amount || 0) - pd > 0.99;
      });
    } else if (tab === 'pending') {
      filtered = filtered.filter(b => !b.is_cancelled && window.isPendingSbkBooking(b));
    } else if (tab === 'airbnb') {
      filtered = filtered.filter(b => b.booking_mode === 'Online-Airbnb' || !!b.airbnb_confirmation_code);
    } else if (tab === 'direct') {
      filtered = filtered.filter(b => b.booking_mode !== 'Online-Airbnb' && !b.airbnb_confirmation_code);
    }

    // Secondary filters (from filter tray)
    if (window._sbkState.channelFilter === 'airbnb') {
      filtered = filtered.filter(b => {
        const s = window.getBookingSource ? window.getBookingSource(b) : null;
        return s ? s.type === 'airbnb' : (b.booking_mode === 'Online-Airbnb' || !!b.airbnb_confirmation_code);
      });
    } else if (window._sbkState.channelFilter === 'bookingcom') {
      filtered = filtered.filter(b => {
        const s = window.getBookingSource ? window.getBookingSource(b) : null;
        return s ? s.type === 'booking_com' : (b.booking_mode || '').toLowerCase().includes('booking.com');
      });
    } else if (window._sbkState.channelFilter === 'direct') {
      filtered = filtered.filter(b => {
        const s = window.getBookingSource ? window.getBookingSource(b) : null;
        return s ? s.type === 'direct' : (b.booking_mode !== 'Online-Airbnb' && !b.airbnb_confirmation_code);
      });
    }

    if (window._sbkState.paymentFilter === 'due') {
      filtered = filtered.filter(b => {
        if (b.is_cancelled) return false;
        const pd = paidMap[b.booking_id] || 0;
        return (b.total_amount || 0) - pd > 0.99;
      });
    } else if (window._sbkState.paymentFilter === 'paid') {
      filtered = filtered.filter(b => {
        if (b.is_cancelled) return false;
        const pd = paidMap[b.booking_id] || 0;
        return (b.total_amount || 0) - pd <= 0.99;
      });
    }

    if (window._sbkState.propertyFilter) {
      filtered = filtered.filter(b => b.room_id === window._sbkState.propertyFilter);
    }
  }

  return filtered;
};

window.getSbkHeroTitle = function(count, sq, tab) {
  if (sq) {
    return `${count} reservation${count === 1 ? '' : 's'} matching "${escapeHtml(sq)}"`;
  } else if (tab === 'today') {
    return `You have ${count} reservation${count === 1 ? '' : 's'}`;
  } else if (tab === 'upcoming') {
    return `You have ${count} upcoming reservation${count === 1 ? '' : 's'}`;
  } else if (tab === 'inhouse') {
    return `You have ${count} in-house stay${count === 1 ? '' : 's'}`;
  } else if (tab === 'all') {
    return `All Guests & Reservations (${count})`;
  } else if (tab === 'due') {
    return `You have ${count} reservation${count === 1 ? '' : 's'} with balance due`;
  } else if (tab === 'arrivals') {
    return `You have ${count} check-in${count === 1 ? '' : 's'} today`;
  } else if (tab === 'departures') {
    return `You have ${count} checkout${count === 1 ? '' : 's'} today`;
  } else if (tab === 'pending') {
    return `You have ${count} pending booking${count === 1 ? '' : 's'} awaiting approval`;
  } else if (tab === 'airbnb') {
    return `You have ${count} Airbnb reservation${count === 1 ? '' : 's'}`;
  } else if (tab === 'direct') {
    return `You have ${count} Direct reservation${count === 1 ? '' : 's'}`;
  } else {
    return `You have ${count} reservation${count === 1 ? '' : 's'}`;
  }
};

// =====================================================================
// 1. MAIN COMMAND CENTER: RENDER MANAGE BOOKINGS (Airbnb Host Style)
// =====================================================================
async function renderSmartManageBookings(forceRefresh = false) {
  if (window._sbkState.classicMode && typeof window.renderClassicManageBookings === 'function') {
    return window.renderClassicManageBookings();
  }

  const today = window.getHotelToday ? window.getHotelToday() : new Date(Date.now() - 11 * 3600 * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

  // If we already have cached bookings & rooms in memory and not forcing refresh,
  // we do NOT show a loading screen or query Supabase over network (instant 0ms response!)
  const hasCachedData = !forceRefresh && 
    window._sbkState.cachedBookings && 
    window._sbkState.cachedBookings.length > 0 && 
    window._sbkState.cachedRooms && 
    window._sbkState.cachedRooms.length > 0;

  if (!hasCachedData) {
    window._calDataCache = null;
    renderShell(`<div class="loading" style="padding:40px;text-align:center;"><div class="spinner"></div><div style="margin-top:10px;font-weight:600;color:var(--muted);">Loading TUHH Bookings Command Center...</div></div>`, 'bookings');

    // Run independent preloads + rooms + payments + first bookings chunk in parallel!
    const caretakerRoomsPromise = (['caretaker', 'checkin_manager'].includes(SESSION.role))
      ? (async () => {
          if ((!window._myAssignedRooms || !window._myAssignedRooms.length) && typeof window.resolveCaretakerRooms === 'function') {
            await window.resolveCaretakerRooms();
          }
          if ((!window._myAssignedRooms || !window._myAssignedRooms.length) && SESSION.empId) {
            try {
              const { data: emp } = await sb.from('employees').select('assigned_rooms').eq('emp_id', SESSION.empId).single();
              if (emp?.assigned_rooms) {
                window._myAssignedRooms = emp.assigned_rooms.split(',').map(r => r.trim()).filter(Boolean);
              }
            } catch(e) {}
          }
        })()
      : Promise.resolve();

    const [
      ,
      ,
      paysRes,
      roomsRes,
      bksFirstRes
    ] = await Promise.all([
      typeof preloadUserNames === 'function' ? preloadUserNames().catch(() => {}) : Promise.resolve(),
      caretakerRoomsPromise,
      sb.from('payment_history')
        .select('booking_id, amount, payment_date, verification_status')
        .neq('verification_status', 'rejected')
        .limit(5000),
      sb.from('rooms').select('room_id, unit_no, nickname, property_name, rent_per_night').order('unit_no'),
      sb.from('guest_register')
        .select('*, rooms(unit_no, nickname, property_name, notes)')
        .order('check_in', { ascending: false })
        .range(0, 999)
    ]);

    if (bksFirstRes.error) {
      renderShell(`<div class="card"><div class="error">❌ Error loading bookings: ${escapeHtml(bksFirstRes.error.message)}</div></div>`, 'bookings');
      return;
    }

    const paidMap = {};
    (paysRes.data || []).forEach(p => {
      paidMap[p.booking_id] = (paidMap[p.booking_id] || 0) + (p.amount || 0);
    });
    window._bkPaidMap = paidMap;
    window._sbkState.cachedPaidMap = paidMap;

    const allActiveBookings = [...(bksFirstRes.data || [])];
    if ((bksFirstRes.data || []).length === 1000) {
      let pageFrom = 1000;
      while (pageFrom < 8000) {
        const batchRes = await Promise.all([pageFrom, pageFrom + 1000].map(off =>
          sb.from('guest_register')
            .select('*, rooms(unit_no, nickname, property_name, notes)')
            .order('check_in', { ascending: false })
            .range(off, off + 999)
        ));
        let done = false;
        for (const r of batchRes) {
          const ch = (!r.error && Array.isArray(r.data)) ? r.data : [];
          allActiveBookings.push(...ch);
          if (ch.length < 1000) { done = true; break; }
        }
        if (done) break;
        pageFrom += 2000;
      }
    }

    // Build loyalty guest stays cache directly from fetched bookings (avoids duplicate full-table query!)
    window._guestStaysCache = {};
    allActiveBookings.forEach(b => {
      if (b.is_cancelled) return;
      const key = (b.phone || b.guest_name || '').trim();
      if (key) window._guestStaysCache[key] = (window._guestStaysCache[key] || 0) + 1;
    });

    const all = allActiveBookings;
    const rooms = roomsRes.data || [];
    window._roomsCache = rooms;
    window._sbkState.cachedRooms = rooms;
    window._allBookings = all;
    window._sbkState.cachedBookings = all;
  }

  const all = window._sbkState.cachedBookings || [];
  const rooms = window._sbkState.cachedRooms || [];
  const paidMap = window._sbkState.cachedPaidMap || window._bkPaidMap || {};

  // Compute guest phone frequencies to detect multi-stay / group guests even without stay_group_id
  const phoneCounts = {};
  (all || []).forEach(x => {
    if (x.phone && !x.is_cancelled && x.verification_status !== 'rejected' && !window.isPendingSbkBooking(x)) {
      const p = String(x.phone).replace(/\D/g, '').slice(-10);
      if (p.length === 10) phoneCounts[p] = (phoneCounts[p] || 0) + 1;
    }
  });
  window._sbkState.phoneCounts = phoneCounts;

  // Compute operational KPIs
  const globalProp = (typeof window.getGlobalSelectedProperty === 'function') ? window.getGlobalSelectedProperty() : '';
  const curPropFilter = (globalProp !== '') ? globalProp : (window._sbkState.propertyFilter || '');
  window._sbkState.propertyFilter = curPropFilter;

  let rawActive = (all || []).filter(b => !b.is_cancelled && b.verification_status !== 'rejected' && !window.isPendingSbkBooking(b));

  // STRICT PROTECTION: Deduplicate overlapping online channel bookings on the same physical room
  // (Prevents duplicate Airbnb/Booking.com reservations on the same room for overlapping dates)
  const toCancelGhostIds = new Set();
  const keptOnlineMap = [];

  const scoreBooking = (b) => {
    let score = 0;
    const isOnline = (b.booking_mode || '').includes('Online') || !!b.airbnb_confirmation_code;
    if (!isOnline) return 9999;
    const gName = (b.guest_name || '').trim().toLowerCase();
    // Real guest name scores much higher than placeholder 'Airbnb's group of...'
    if (gName && !gName.startsWith('airbnb') && !gName.startsWith("airbnb's")) score += 50;
    if (Number(b.total_amount || 0) > 0) score += 40;
    if (b.phone && String(b.phone).trim().length >= 8) score += 20;
    if (b.id_proof_url) score += 15;
    if (b.client_rating) score += 5;
    return score;
  };

  const sortedCandidates = [...rawActive].sort((a, b) => scoreBooking(b) - scoreBooking(a));

  for (const b of sortedCandidates) {
    const isOnline = (b.booking_mode || '').includes('Online') || !!b.airbnb_confirmation_code;
    if (!isOnline) {
      keptOnlineMap.push(b);
      continue;
    }

    const bIn = b.check_in || '';
    const bOut = b.check_out || b.check_in || '';

    // Check if an existing online booking already claimed this physical room on overlapping dates
    const overlaps = keptOnlineMap.some(existing => {
      const existingIsOnline = (existing.booking_mode || '').includes('Online') || !!existing.airbnb_confirmation_code;
      if (!existingIsOnline) return false;
      if (existing.room_id !== b.room_id) return false;
      const eIn = existing.check_in || '';
      const eOut = existing.check_out || existing.check_in || '';
      return (bIn < eOut && bOut > eIn);
    });

    if (overlaps) {
      toCancelGhostIds.add(b.booking_id);
    } else {
      keptOnlineMap.push(b);
    }
  }

  // Log ghost duplicate bookings without destructive database cancellation
  if (toCancelGhostIds.size > 0) {
    const ghostList = Array.from(toCancelGhostIds);
    console.warn('[SmartBookings] Duplicate online booking collisions detected in view:', ghostList);
  }

  let activeBookings = keptOnlineMap;
  if (window._myAssignedRooms?.length) {
    activeBookings = activeBookings.filter(b => window._myAssignedRooms.includes(b.room_id));
  }
  if (curPropFilter) {
    activeBookings = activeBookings.filter(b => b.room_id === curPropFilter);
  }


  // Real active unblocked bookings for operational feed counts
  const realActiveBookings = activeBookings.filter(b => !(window.isBkBlocked && window.isBkBlocked(b)));

  const arrivalsCount = realActiveBookings.filter(b => b.check_in === today).length;
  const departuresCount = realActiveBookings.filter(b => b.check_out === today && b.checkout_confirmed !== false).length;
  // Real continuing in-house stays: check_in < today AND checkout is strictly in the future (or open-ended without checkout date)
  const inHouseCount = realActiveBookings.filter(b => b.check_in < today && (b.check_out > today || (!b.check_out && b.checkout_confirmed === false))).length;

  // Active reservations for Today: Departures today + Arrivals today + Continuing in-house stays
  const todayCount = arrivalsCount + departuresCount + inHouseCount;

  const upcomingCount = realActiveBookings.filter(b => b.check_in > today).length;
  
  let totalBalanceDue = 0;
  let dueCount = 0;
  activeBookings.forEach(b => {
    const isOnline = b.booking_mode === 'Online-Airbnb' || !!b.airbnb_confirmation_code;
    if (isOnline && (b.total_amount === 0 || b.payment_status === 'Pending CSV Payout')) return;
    const pd = paidMap[b.booking_id] || 0;
    const tot = b.total_amount || 0;
    const due = tot - pd;
    if (due > 0.99) {
      totalBalanceDue += due;
      dueCount++;
    }
  });

  const pendingApprovalsCount = (all || []).filter(b => !b.is_cancelled && window.isPendingSbkBooking(b)).length;

  // Sync global search if present
  if (window.SESSION?.bookingSearch && !window._sbkState.searchQuery) {
    window._sbkState.searchQuery = window.SESSION.bookingSearch;
  }

  const tab = window._sbkState.activeTab || 'today';
  const sq = (window._sbkState.searchQuery || '').trim().toLowerCase();

  // Apply filters via shared fast compute function
  const filtered = window.computeFilteredBookings(all, paidMap, today);

  const canM = ['owner','admin','manager','moderator','developer','caretaker'].includes(SESSION.role);

  // Active filter count for badge
  let activeFilterCount = 0;
  if (window._sbkState.propertyFilter) activeFilterCount++;
  if (window._sbkState.channelFilter) activeFilterCount++;
  if (window._sbkState.paymentFilter) activeFilterCount++;

  // Determine hero heading like Airbnb
  let heroTitle = window.getSbkHeroTitle(filtered.length, sq, tab);

  // Sync global counts for top hub subnav tabs
  window._sbkTodayCount = todayCount;
  window._sbkPendingCount = pendingApprovalsCount;
  try {
    const todaySubTab = document.querySelector('.hub-subnav-tab[onclick*="bookings"]');
    if (todaySubTab) {
      let bBadge = todaySubTab.querySelector('.hub-tab-badge');
      if (!bBadge) {
        bBadge = document.createElement('span');
        bBadge.className = 'hub-tab-badge';
        bBadge.style.cssText = 'background:rgba(255,255,255,0.28);color:#ffffff;font-size:11px;padding:1px 6px;border-radius:10px;margin-left:4px;font-weight:700;';
        todaySubTab.appendChild(bBadge);
      }
      bBadge.textContent = todayCount;
    }
    const aprSubTab = document.querySelector('.hub-subnav-tab[onclick*="pendingApprovals"]');
    if (aprSubTab) {
      let aBadge = aprSubTab.querySelector('.hub-tab-badge');
      if (pendingApprovalsCount > 0) {
        if (!aBadge) {
          aBadge = document.createElement('span');
          aBadge.className = 'hub-tab-badge';
          aBadge.style.cssText = 'background:#F59E0B;color:#ffffff;font-size:11px;padding:1px 6px;border-radius:10px;margin-left:4px;font-weight:700;';
          aprSubTab.appendChild(aBadge);
        }
        aBadge.textContent = pendingApprovalsCount;
      } else if (aBadge) {
        aBadge.remove();
      }
    }
  } catch(e) {}

  // Render View HTML
  const html = `
    <div class="airbnb-host-wrap">
      ${pendingApprovalsCount > 0 ? `
        <div class="website-pending-alert-banner" onclick="window.setBookingTab ? window.setBookingTab('pending') : navigate('pendingApprovals')" style="cursor:pointer;background:linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%);border:2px solid #F59E0B;border-radius:14px;padding:12px 18px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;box-shadow:0 3px 12px rgba(245,158,11,0.15);">
          <div style="display:flex;align-items:center;gap:12px;">
            <div style="font-size:26px;line-height:1;">🌐</div>
            <div>
              <div style="font-weight:800;color:#92400E;font-size:14px;">
                🔔 ${pendingApprovalsCount} Website Booking Request${pendingApprovalsCount > 1 ? 's' : ''} Awaiting Approval!
              </div>
              <div style="font-size:12px;color:#78350F;margin-top:2px;">
                Direct booking from website — Click to review guest details, verify & approve.
              </div>
            </div>
          </div>
          <button class="btn-sm" style="background:#0F172A;color:#fff;border-radius:20px;font-weight:700;padding:6px 16px;border:none;cursor:pointer;font-size:12px;" onclick="event.stopPropagation();navigate('pendingApprovals')">
            🟡 Open Approvals (${pendingApprovalsCount}) ➔
          </button>
        </div>
      ` : ''}
      <!-- Executive Reservations Header: Title Left, Unified Search & Actions Toolbar Right -->
      <div class="sbk-streamlined-bar" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px 16px;margin:8px 0 12px 0;padding-bottom:12px;border-bottom:1px solid #E2E8F0;">
        <div class="sbk-hero-title-block" style="flex:1 1 220px;min-width:0;">
          <h2 style="font-size:16px;font-weight:750;color:#0F172A;margin:0;letter-spacing:-0.2px;line-height:1.25;overflow-wrap:break-word;" id="sbkHeroHeading">
            ${heroTitle}
          </h2>
          <div id="sbkHeroSubheading" style="font-size:12.5px;color:#64748B;margin-top:3px;font-weight:500;line-height:1.35;overflow-wrap:break-word;">
            ${tab === 'today' && !sq ? `${departuresCount} check-outs • ${arrivalsCount} check-ins • ${inHouseCount} in-house` : `Showing ${filtered.length} stay${filtered.length === 1 ? '' : 's'}`}
          </div>
        </div>

        <!-- Integrated Unified Search & Actions Toolbar -->
        <div class="sbk-actions-toolbar" style="display:flex;align-items:center;gap:8px;flex:2 1 560px;min-width:0;justify-content:flex-end;flex-wrap:wrap;">
          <!-- Live Search Input -->
          <div class="sbk-live-search-pill" style="display:flex;align-items:center;gap:8px;background:#ffffff;border:1.5px solid #CBD5E1;border-radius:24px;padding:6px 14px;box-shadow:0 1px 3px rgba(0,0,0,0.04);flex:1 1 190px;max-width:320px;min-width:140px;">
            <span style="font-size:14px;color:#94A3B8;flex-shrink:0;">🔍</span>
            <input type="text" id="sbkLiveSearch" placeholder="Search guest, phone, unit..."
              value="${escapeHtml(window._sbkState.searchQuery)}"
              style="border:none;outline:none;font-size:13px;color:#0F172A;width:100%;min-width:0;background:transparent;"
              oninput="window.handleSearchInput(this.value)"
              onkeydown="if(event.key==='Enter'){event.preventDefault();window.handleManualSearch();}" />
            ${window._sbkState.searchQuery ? `
              <button type="button" onclick="window.clearSearch();" style="border:none;background:transparent;cursor:pointer;color:#94A3B8;font-size:12px;padding:2px 4px;font-weight:700;flex-shrink:0;" title="Clear search">✕</button>
            ` : ''}
          </div>

          <!-- Filter Trigger Button -->
          <button type="button" class="airbnb-filter-trigger ${window._sbkState.showFilters ? 'active' : ''}" onclick="window.toggleAirbnbFilter()" title="Filter Bookings" style="display:inline-flex;align-items:center;gap:5px;background:${window._sbkState.showFilters ? '#FFFBEB' : '#ffffff'};border:1.5px solid ${window._sbkState.showFilters ? '#3A071E' : '#CBD5E1'};border-radius:22px;padding:7px 12px;cursor:pointer;font-weight:700;font-size:12.5px;color:${window._sbkState.showFilters ? '#3A071E' : '#0F172A'};flex-shrink:0;white-space:nowrap;">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
              <path d="M10 18h4v-2h-4v2zM3 6v2h18V6H3zm3 7h12v-2H6v2z"/>
            </svg>
            <span class="airbnb-filter-text">Filter</span>
            ${activeFilterCount > 0 ? `<span class="airbnb-pill-num" style="background:#3A071E;color:#fff;padding:1px 6px;border-radius:10px;font-size:10.5px;">${activeFilterCount}</span>` : ''}
          </button>

          <!-- Rate Audit Trigger Button -->
          <button type="button" class="airbnb-filter-trigger sbk-rate-audit-btn" onclick="window.openBookingRateAuditModal && window.openBookingRateAuditModal()" title="Audit Month-wise Booking Per-Day Rates & Red-Flag Anomalies" style="display:inline-flex;align-items:center;gap:4px;background:#FFF1F2;border:1.5px solid #FECDD3;border-radius:22px;padding:7px 11px;cursor:pointer;font-size:12px;font-weight:800;color:#9F1239;flex-shrink:0;white-space:nowrap;">
            <span>🚩</span>
            <span class="airbnb-filter-text">Audit Rates</span>
          </button>

          <!-- Refresh Button -->
          <button type="button" class="airbnb-filter-trigger sbk-refresh-btn" onclick="window.renderSmartManageBookings(true)" title="Refresh bookings from server" style="display:inline-flex;align-items:center;gap:4px;background:#ffffff;border:1.5px solid #CBD5E1;border-radius:22px;padding:7px 11px;cursor:pointer;font-size:12.5px;font-weight:700;color:#475569;flex-shrink:0;white-space:nowrap;">
            <span>🔄</span>
            <span class="airbnb-filter-text">Refresh</span>
          </button>

        </div>
      </div>

      <!-- Slide-Down Filter Tray -->
      ${window._sbkState.showFilters ? `
        <div class="airbnb-filter-tray">
          <div class="airbnb-filter-item">
            <label>Property / Unit</label>
            <select onchange="window.handlePropertyFilter(this.value)">
              <option value="">🏠 All Properties (${rooms?.length || 0})</option>
              ${(rooms || []).map(r => `
                <option value="${r.room_id}" ${window._sbkState.propertyFilter === r.room_id ? 'selected' : ''}>
                  ${propLabel(r)}
                </option>
              `).join('')}
            </select>
          </div>
          <div class="airbnb-filter-item">
            <label>Booking Channel</label>
            <select onchange="window.handleChannelFilter(this.value)">
              <option value="">All Channels</option>
              <option value="airbnb" ${window._sbkState.channelFilter === 'airbnb' ? 'selected' : ''}>🌐 Airbnb Only</option>
              <option value="bookingcom" ${window._sbkState.channelFilter === 'bookingcom' ? 'selected' : ''}>🏨 Booking.com Only</option>
              <option value="direct" ${window._sbkState.channelFilter === 'direct' ? 'selected' : ''}>🏠 Direct Booking Only</option>
            </select>
          </div>
          <div class="airbnb-filter-item">
            <label>Payment Balance</label>
            <select onchange="window.handlePaymentFilter(this.value)">
              <option value="">All Payment States</option>
              <option value="due" ${window._sbkState.paymentFilter === 'due' ? 'selected' : ''}>⚠️ Balance Due Only (${dueCount})</option>
              <option value="paid" ${window._sbkState.paymentFilter === 'paid' ? 'selected' : ''}>✅ Fully Paid Only</option>
            </select>
          </div>
          <div class="airbnb-filter-item" style="display:flex;align-items:flex-end;">
            <button class="btn-sm outline" style="width:100%;height:38px;border-radius:10px;font-weight:700;" onclick="window.resetBookingFilters()">
              ✕ Reset Filters
            </button>
          </div>
        </div>
      ` : ''}

      ${tab === 'today' && !sq ? `
        <!-- Today Operational Quick Jump Chips -->
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 14px 2px;">
          <span style="font-size:12px;font-weight:700;color:#64748B;">Today's Operations:</span>
          <button type="button" onclick="window.scrollToSection('sbkSecCheckouts')" style="font-size:11.5px;font-weight:700;background:#FEF2F2;color:#DC2626;padding:4px 10px;border-radius:999px;border:1px solid #FECACA;cursor:pointer;">
            🚪 ${departuresCount} Out
          </button>
          <button type="button" onclick="window.scrollToSection('sbkSecCheckins')" style="font-size:11.5px;font-weight:700;background:#ECFDF5;color:#059669;padding:4px 10px;border-radius:999px;border:1px solid #A7F3D0;cursor:pointer;">
            🔑 ${arrivalsCount} In
          </button>
          <button type="button" onclick="window.scrollToSection('sbkSecInhouse')" style="font-size:11.5px;font-weight:700;background:#FFFBEB;color:#3A071E;padding:4px 10px;border-radius:999px;border:1px solid #FDE68A;cursor:pointer;">
            🏠 ${inHouseCount} Stay
          </button>
          <button type="button" onclick="window.scrollToSection('sbkSecUpcoming')" style="font-size:11.5px;font-weight:700;background:#F8FAFC;color:#475569;padding:4px 10px;border-radius:999px;border:1px solid #E2E8F0;cursor:pointer;">
            📅 ${upcomingCount} Upcoming
          </button>
          ${(window.isGuestDuesVisible?.() && dueCount > 0) ? `
            <button type="button" onclick="window.setBookingTab('due')" style="font-size:11.5px;font-weight:700;background:#FFFBEB;color:#B45309;padding:4px 10px;border-radius:999px;border:1px solid #FDE68A;cursor:pointer;">
              💰 ${dueCount} Due
            </button>
          ` : ''}
          ${window.renderGuestDuesToggleButton ? window.renderGuestDuesToggleButton() : ''}
        </div>
      ` : ''}

      <!-- Reservation Presentation Container (Clean: Out, In, In-House, Upcoming ONLY) -->
      <div id="sbkReservationsContainer">
        ${filtered.length === 0 ? `
          <div style="background:#ffffff;border:1px solid #E2E8F0;border-radius:16px;text-align:center;padding:50px 20px;max-width:560px;margin:0 auto;">
            <div style="font-size:36px;margin-bottom:12px;">🏡</div>
            <div style="font-size:17px;font-weight:800;color:#0F172A;">No reservations found</div>
            <div style="font-size:13px;color:#64748B;margin-top:4px;">
              ${sq ? `No reservations matched "${escapeHtml(sq)}".` : (tab === 'today' ? 'There are no check-ins, check-outs, or stays scheduled for today.' : 'No reservations matched your current filter or search criteria.')}
            </div>
            <div style="display:flex;gap:8px;justify-content:center;margin-top:16px;flex-wrap:wrap;">
              ${tab === 'today' ? `
                <button class="btn-sm" style="background:#222222;color:#fff;border-radius:20px;font-weight:700;padding:7px 18px;border:none;" onclick="window.setBookingTab('upcoming')">
                  View Upcoming (${upcomingCount})
                </button>
              ` : ''}
              <button class="btn-sm outline" style="border-radius:20px;font-weight:700;padding:7px 18px;" onclick="${sq ? 'window.clearSearch()' : 'window.resetBookingFilters()'}">
                ${sq ? 'Clear Search' : 'Clear Filters'}
              </button>
            </div>
          </div>
        ` : renderAirbnbReservationsHtml(filtered, paidMap, canM, today)}
      </div>
    </div>
  `;

  renderShell(html, 'bookings');

  // Auto scroll active pill into view on mobile so current selection is always centered
  setTimeout(() => {
    const activePill = document.querySelector('.airbnb-pill.active');
    if (activePill && window.innerWidth <= 768) {
      activePill.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, 40);
}

// =====================================================================
// 1.5. AIRBNB HOST DASHBOARD RENDERING ENGINE (Matches airbnb.co.in/hosting)
// =====================================================================

function formatAirbnbDateRange(ci, co) {
  if (!ci) return '-';
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sept','Oct','Nov','Dec'];
  const p1 = ci.split('-');
  if (p1.length < 3) return ci;
  const d1 = new Date(Number(p1[0]), Number(p1[1]) - 1, Number(p1[2]));
  
  if (!co) {
    return `${d1.getDate()} ${months[d1.getMonth()]}`;
  }
  
  const p2 = co.split('-');
  if (p2.length < 3) return `${d1.getDate()} ${months[d1.getMonth()]}`;
  const d2 = new Date(Number(p2[0]), Number(p2[1]) - 1, Number(p2[2]));
  
  const m1 = d1.getMonth();
  const m2 = d2.getMonth();
  const day1 = d1.getDate();
  const day2 = d2.getDate();
  
  if (m1 === m2) {
    return `${day1}–${day2} ${months[m1]}`;
  } else {
    return `${day1} ${months[m1]} – ${day2} ${months[m2]}`;
  }
}

function getAirbnbHeadline(b, today) {
  const isBlocked = (b.guest_name || '').toLowerCase().includes('blocked');
  if (isBlocked) {
    return `Blocked Slot • ${b.rooms?.nickname || b.room_id || 'Unit Hold'}`;
  }
  
  let rawName = (b.guest_name || 'Guest').trim();
  // Remove parenthesized content
  let name = rawName.split('(')[0].split(',')[0].trim();
  if (!name) name = 'Guest';
  
  // Determine guest count (prioritize explicit guests field)
  let count = b.guests || b.num_guests || (b.adults ? (Number(b.adults) + Number(b.children || 0)) : null);
  if (!count) {
    const m = rawName.match(/(\d+)\s*(guest|pax|person|people)/i);
    if (m) count = parseInt(m[1]);
  }
  if (!count) {
    count = (b.rooms?.nickname || '').toLowerCase().includes('villa') ? 6 : (b.rooms?.nickname || '').toLowerCase().includes('3bhk') ? 5 : 4;
  }
  
  const groupLabel = `${name}'s group of ${count}`;
  const isOpenEnded = !b.check_out && b.checkout_confirmed === false;
  const isLeavingToday = b.check_out === today;
  const isArrivingToday = b.check_in === today;
  const isStaying = b.check_in < today && (b.check_out > today || isOpenEnded);
  
  if (isLeavingToday) {
    return `${groupLabel} checks out`;
  }
  if (isArrivingToday) {
    return `${groupLabel} checks in`;
  }
  if (isStaying) {
    if (isOpenEnded) {
      const elapsed = Math.max(1, Math.ceil((new Date(today) - new Date(b.check_in)) / 86400000));
      return `${groupLabel} stays for one more day`;
    }
    const daysLeft = Math.max(1, Math.ceil((new Date(b.check_out) - new Date(today)) / 86400000));
    return `${groupLabel} stays for ${daysLeft === 1 ? 'one more day' : `${daysLeft} more days`}`;
  }
  if (b.check_in > today) {
    return groupLabel;
  }
  return `${groupLabel} (Completed)`;
}

function getAirbnbPropertySubtitle(b) {
  const r = b.rooms;
  const nick = r?.nickname || '';
  const unit = r?.unit_no || '';
  const prop = r?.property_name || '';
  const pinkPart = (typeof window.getPinkSplitPart === 'function' && String(b?.room_id || '').toUpperCase() === 'VIL-103')
    ? window.getPinkSplitPart(b)
    : null;

  const parts = [];
  if (nick) parts.push(nick);
  if (pinkPart) {
    parts.push(`Floor Split: ${pinkPart}`);
  } else {
    if (unit && !nick.includes(unit)) parts.push(unit);
    if (prop && prop !== nick) parts.push(prop);
  }

  return parts.length ? parts.join(' / ') : (b.room_id || 'Homestay');
}

const AIRBNB_AVATAR_COLORS = [
  { bg: '#FFFBEB', text: '#3A071E' },
  { bg: '#ECFDF5', text: '#047857' },
  { bg: '#FEF3C7', text: '#B45309' },
  { bg: '#FDF2F8', text: '#BE185D' },
  { bg: '#F3E8FF', text: '#7E22CE' },
  { bg: '#FEF3C7', text: '#5E1438' },
  { bg: '#FFF7ED', text: '#C2410C' },
];

function getGuestAvatarInfo(guestName) {
  const initial = (typeof window.safeGuestInitials === 'function')
    ? window.safeGuestInitials(guestName, true)
    : (String(guestName || 'G').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '').trim()[0] || 'G').toUpperCase();
  const charCode = initial.charCodeAt(0) || 0;
  const color = AIRBNB_AVATAR_COLORS[charCode % AIRBNB_AVATAR_COLORS.length];
  return { initial, bg: color.bg, text: color.text };
}

const ROOM_COVER_FALLBACKS = {
  'GOM-201': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1655969170448425308/original/3a24b7e0-b326-4061-8762-5b19ca4aa009.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'GOM-302': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1679190202218939181/original/2b71df14-f53a-42d4-88e7-44dc6c9542fe.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'GOM-102': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1676840617430941243/original/6c857410-b98a-40a2-aa55-e408ec21360d.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'GOM-101': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1654261872286835345/original/40c49740-4cb6-411a-85d7-e075ebf91fc1.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'GOM-202': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1660898784168880630/original/ee9f92dc-201b-4171-888e-aee6e6bb2552.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'GOM-301': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1679155811558485419/original/40cf20ea-d2f1-4dfd-b0fc-40ff15f8c85c.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'GOM-401': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1723434530455939148/original/9157436b-67ee-45a0-9753-4876ec438965.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'GOM-402': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1814548211970648885/original/58465c71-9bc8-49a9-8ab9-51c98f663392.png?im_w=720&width=720&quality=70&auto=webp',
  'Flat 402': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1814548211970648885/original/58465c71-9bc8-49a9-8ab9-51c98f663392.png?im_w=720&width=720&quality=70&auto=webp',
  'FLAT402': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1814548211970648885/original/58465c71-9bc8-49a9-8ab9-51c98f663392.png?im_w=720&width=720&quality=70&auto=webp',
  'FLAT 402': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1814548211970648885/original/58465c71-9bc8-49a9-8ab9-51c98f663392.png?im_w=720&width=720&quality=70&auto=webp',
  '402': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1814548211970648885/original/58465c71-9bc8-49a9-8ab9-51c98f663392.png?im_w=720&width=720&quality=70&auto=webp',
  'GOM-501': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1718385679817913833/original/d69e46a7-d86b-4e60-84a2-e64e528b18ec.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'GOM-502': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1753628051023751271/original/faa49950-297e-4f8f-a0bb-77d588076736.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'Flat 502': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1753628051023751271/original/faa49950-297e-4f8f-a0bb-77d588076736.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'FLAT502': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1753628051023751271/original/faa49950-297e-4f8f-a0bb-77d588076736.jpeg?im_w=720&width=720&quality=70&auto=webp',
  '502': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1753628051023751271/original/faa49950-297e-4f8f-a0bb-77d588076736.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'VIL-105': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1592729918855637425/original/f9826cd1-b559-468f-bc68-754a745af7a2.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'VIL-104': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1593461780265937810/original/71a2e9b0-96f3-4d40-beec-df0df57e1c16.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'VIL-103': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1592729438969718728/original/6ea4b638-31ea-42f0-911e-ec2136e053f3.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'VIL-101': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1721732716374002179/original/d2a3330d-85fa-44a6-9818-bc1c271ea048.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'VIL-102': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1718315215180636687/original/3aa9bf2b-8a20-4389-a292-b88d3ca34015.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'LUL-402': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1606514664948608757/original/ce8c48a7-e74f-4d0d-bc01-9f939e6a9f02.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'VIL-107': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1727830063287100080/original/8cf7a521-5a21-419b-ab00-e79ecb059db6.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'VIL-106': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1739254108962193708/original/b3c7cf4c-5f6d-495d-b2a1-1c3905cbb206.jpeg?im_w=720&width=720&quality=70&auto=webp',
  'VIL-108': 'https://a0.muscache.com/im/pictures/hosting/Hosting-1756799939825259445/original/606da0ba-d28f-4aa7-920d-e2518e3881df.jpeg?im_w=720&width=720&quality=70&auto=webp'
};

function getPropertyCoverThumb(b) {
  const roomId = (b?.room_id || b?.source_room_id || '').trim();
  const cleanRid = roomId.replace(/[\s\-_]/g, '').toUpperCase();
  const nick = (b?.rooms?.nickname || b?.rooms?.property_name || '').toLowerCase();
  const noteCover = (b?.rooms?.notes || '').match(/\[COVER_IMG:\s*([^\]]+)\]/)?.[1]?.trim() || '';
  if (noteCover) return noteCover;

  if (!cleanRid.startsWith('LUL') && (cleanRid === 'FLAT402' || cleanRid === 'GOM402' || cleanRid === '402' || nick.includes('tehzeeb'))) {
    return 'https://a0.muscache.com/im/pictures/hosting/Hosting-1814548211970648885/original/58465c71-9bc8-49a9-8ab9-51c98f663392.png?im_w=720&width=720&quality=70&auto=webp';
  }
  if (window.ShowcaseData && typeof window.ShowcaseData.getProperty === 'function') {
    const p = window.ShowcaseData.getProperty(roomId) ||
              (cleanRid === 'FLAT402' ? window.ShowcaseData.getProperty('GOM-402') : null) ||
              (b.rooms?.nickname && window.ShowcaseData.getProperty(b.rooms.nickname)) ||
              (b.rooms?.property_name && window.ShowcaseData.getProperty(b.rooms.property_name));
    if (p && p.cover_image) return p.cover_image;
  }
  if (roomId && ROOM_COVER_FALLBACKS[roomId]) {
    return ROOM_COVER_FALLBACKS[roomId];
  }
  if (ROOM_COVER_FALLBACKS[cleanRid]) {
    return ROOM_COVER_FALLBACKS[cleanRid];
  }
  for (const [rid, url] of Object.entries(ROOM_COVER_FALLBACKS)) {
    if (nick && nick.includes(rid.toLowerCase())) return url;
  }
  return 'assets/logo.png';
}

function renderSingleAirbnbResCard(b, paidMap, canM, today) {
  const pd = paidMap[b.booking_id] || 0;
  const isOpenEnded = !b.check_out && b.checkout_confirmed === false;
  const cin = b.check_in || today;
  const elapsedDays = Math.max(1, Math.ceil((new Date(today) - new Date(cin)) / 86400000));
  const dailyRate = b.per_day_rate || 0;
  const dynamicTotal = (isOpenEnded && dailyRate > 0) ? (elapsedDays * dailyRate) : (b.total_amount || 0);
  const bal = dynamicTotal - pd;

  const isCheckoutToday = b.check_out === today;
  const isArrivalToday = b.check_in === today;
  const isStayingAllDay = b.check_in < today && (b.check_out > today || isOpenEnded);
  const isUpcoming = b.check_in > today;
  const isPast = !isOpenEnded && b.check_out < today;
  const isOnline = b.booking_mode === 'Online-Airbnb' || !!b.airbnb_confirmation_code;
  const bSrc = (typeof window.getBookingSource === 'function') ? window.getBookingSource(b) : null;
  const nights = (b.check_in && b.check_out) ? Math.max((typeof calcNights === 'function' ? calcNights(b.check_in, b.check_out) : Math.round((new Date(b.check_out) - new Date(b.check_in)) / 86400000)), 1) : 1;
  const isSameDayStay = !!(b.check_in && b.check_out && b.check_in === b.check_out);

  function formatCardClockTime(raw, fallback) {
    const val = String(raw || fallback || '').trim();
    if (!val) return fallback;
    if (/[ap]m/i.test(val)) return val.toUpperCase();
    const m = val.match(/^(\d{1,2}):(\d{2})/);
    if (!m) return val;
    let hr = parseInt(m[1], 10);
    const min = m[2];
    const ampm = hr >= 12 ? 'PM' : 'AM';
    hr = hr % 12 || 12;
    return `${hr}:${min} ${ampm}`;
  }

  // Left Time Column Content
  let timeMain = '';
  let timeSub = '';
  if (isSameDayStay) {
    timeMain = 'Day Use';
    timeSub = `${(b.check_in_time || '09:30').slice(0, 5)} - ${(b.check_out_time || '16:30').slice(0, 5)}`;
  } else if (isCheckoutToday) {
    timeMain = formatCardClockTime(b.check_out_time, '11:00');
    timeSub = '';
  } else if (isArrivalToday) {
    timeMain = formatCardClockTime(b.check_in_time, '14:00');
    timeSub = '';
  } else if (isStayingAllDay) {
    timeMain = 'All day';
    timeSub = '';
  } else if (isUpcoming) {
    timeMain = formatAirbnbDateRange(b.check_in, b.check_out);
    timeSub = `${nights} ${nights === 1 ? 'night' : 'nights'}`;
  } else {
    timeMain = formatAirbnbDateRange(b.check_in, b.check_out);
    timeSub = 'Past stay';
  }

  const headline = getAirbnbHeadline(b, today);
  const propertySub = getAirbnbPropertySubtitle(b);
  const avatarInfo = getGuestAvatarInfo(b.guest_name);
  const propThumb = getPropertyCoverThumb(b);
  const hasId = !!(b.id_proof_photo_paths || b.id_proof_photo_path);
  const isBlocked = (typeof window.isBkBlocked === 'function') ? window.isBkBlocked(b) : ((b.booking_id && String(b.booking_id).startsWith('BLK_')) || b.booking_mode === 'Offline-Blocked' || (b.guest_name && (b.guest_name.includes('Blocked') || b.guest_name.includes('🔒'))));

  const guestPhoto = b.guest_photo || (b.id_proof_photo_path && b.id_proof_photo_path.startsWith('http') ? b.id_proof_photo_path : null);

  return `
    <div class="sbk-res-card" id="abCard_${b.booking_id}" onclick="window.openBookingDrawer('${b.booking_id}')">
      <!-- Top Row: Time + Title on Left, Avatar Combo on Right -->
      <div class="airbnb-card-top-header">
        <div class="airbnb-card-title-col">
          <div class="airbnb-card-time-line">
            <span class="airbnb-time-main">${escapeHtml(timeMain)}</span>
            ${timeSub ? `<span class="airbnb-time-sub">${escapeHtml(timeSub)}</span>` : ''}
          </div>
          <div class="airbnb-guest-headline" title="${escapeHtml(headline)}">
            ${escapeHtml(headline)}
          </div>
        </div>

        <div class="airbnb-avatar-group" title="${isBlocked ? 'Blocked Slot' : escapeHtml(b.guest_name || 'Guest')} · ${escapeHtml(propertySub)}">
          ${isBlocked ? `
            <img src="${propThumb}" class="airbnb-guest-avatar-img" alt="Property" onerror="this.outerHTML='<div class=\\'airbnb-guest-avatar-img\\' style=\\'background:#F3E8FF;color:#7E22CE;\\'>🔒</div>';" />
            <div class="airbnb-property-thumb-badge" style="background:#0F172A;color:#ffffff;display:flex;align-items:center;justify-content:center;font-size:12px;" title="Blocked Slot">
              🔒
            </div>
          ` : `
            ${guestPhoto ? `
              <img src="${guestPhoto}" class="airbnb-guest-avatar-img" alt="${escapeHtml(b.guest_name || 'Guest')}" onerror="this.outerHTML='<div class=\\'airbnb-guest-avatar-img\\' style=\\'background:${avatarInfo.bg};color:${avatarInfo.text};\\'>${escapeHtml(avatarInfo.initial)}</div>';" />
            ` : `
              <div class="airbnb-guest-avatar-img" style="background:${avatarInfo.bg};color:${avatarInfo.text};">
                ${escapeHtml(avatarInfo.initial)}
              </div>
            `}
            <img src="${propThumb}" class="airbnb-property-thumb-badge" alt="${escapeHtml(propertySub)}" title="${escapeHtml(propertySub)}" onerror="this.src='assets/logo.png'"/>
          `}
        </div>
      </div>

      <!-- Property Subtitle / Location -->
      <div class="airbnb-property-sub" title="${escapeHtml(propertySub)}">
        ${escapeHtml(propertySub)}
      </div>

      <!-- Card Bottom: Status Chips & Quick Actions -->
      <div class="airbnb-card-footer-row">
        <div class="airbnb-chips-row">
          <span class="airbnb-chip ${bSrc ? bSrc.chipClass : (isOnline ? 'airbnb' : 'direct')}">
            ${bSrc ? bSrc.badge : (isOnline ? '🌐 Airbnb' : '🏠 Direct')}
          </span>
          ${bal > 0.99 ? (
            window.isGuestDuesVisible?.()
              ? `<span class="airbnb-chip due">⚠️ ₹${Math.round(bal).toLocaleString('en-IN')} Due</span>`
              : `<span class="airbnb-chip" style="background:#F1F5F9;color:#475569;border:1px solid #CBD5E1;">₹${dynamicTotal.toLocaleString('en-IN')} Total</span>`
          ) : (isOnline && (dynamicTotal === 0 || b.payment_status === 'Pending CSV Payout')) ? `
            <span class="airbnb-chip" style="background:#FEF3C7;color:#92400E;font-weight:700;border:1px solid #FDE68A;">⏳ Awaiting Airbnb Payout</span>
          ` : `
            <span class="airbnb-chip paid">✅ Paid ₹${dynamicTotal.toLocaleString('en-IN')}</span>
          `}

          ${(b.source_room_id && b.source_room_id !== b.room_id) ? (() => {
            const srcR = (window._roomsCache || []).find(r => r.room_id === b.source_room_id);
            const srcLabel = srcR?.nickname || b.source_room_id;
            return `<span class="airbnb-chip" style="background:#FFFBEB;color:#B45309;border:1.5px solid #FCD34D;font-weight:800;" title="Original booking: ${escapeHtml(srcLabel)} — Guest shifted & stayed here">🔄 Booking: ${escapeHtml(srcLabel)} → Stay Here</span>`;
          })() : ''}

          ${(b.is_review_booking || (b.notes && b.notes.includes('Review Booking'))) ? `
            <span class="airbnb-chip" style="background:#FEF3C7;color:#92400E;border:1.5px solid #FCD34D;font-weight:800;" title="Review Booking Stay">
              ⭐ Review Booking
            </span>
          ` : ''}

          ${(() => {
            const pPart = (typeof window.getPinkSplitPart === 'function' && String(b?.room_id || '').toUpperCase() === 'VIL-103') ? window.getPinkSplitPart(b) : null;
            if (!pPart) return '';
            const isWh = /white\s*house/i.test(pPart);
            return `<span class="airbnb-chip" style="background:${isWh ? '#F8FAFC' : '#FDF2F8'};color:${isWh ? '#334155' : '#BE185D'};border:1.5px solid ${isWh ? '#CBD5E1' : '#FBCFE8'};font-weight:800;" title="Offline Split Unit (${escapeHtml(pPart)})">${isWh ? '🤍' : '🌸'} ${escapeHtml(pPart)}</span>`;
          })()}

          ${(() => {
            const secAmt = b.security_deposit || (b.notes && b.notes.includes('SECURITY_DEPOSIT') ? (() => {
              try {
                const match = b.notes.match(/\[SECURITY_DEPOSIT:(.*?)\]/);
                if (match && match[1]) {
                  const parsed = JSON.parse(match[1]);
                  return parsed.amount || 0;
                }
              } catch(e) {}
              return 0;
            })() : 0);
            if (secAmt > 0) {
              return `<span class="airbnb-chip" style="background:#FFFBEB;color:#3A071E;border:1.5px solid #FDE68A;font-weight:800;" title="Security Deposit Held: ₹${secAmt}">🛡️ Sec: ₹${Number(secAmt).toLocaleString('en-IN')}</span>`;
            }
            return '';
          })()}

          ${(b.stay_group_id || (b.phone && (window._sbkState?.phoneCounts?.[String(b.phone).replace(/\D/g, '').slice(-10)] || 0) > 1)) ? `
            <span class="airbnb-chip" style="background:#EEF2FF;color:#4F46E5;font-weight:800;cursor:pointer;" onclick="event.stopPropagation();window.openMultiPropertyReceiptModal('${b.stay_group_id || b.phone || b.booking_id}')" title="Multi-Property Group Booking · Click to view combined receipt">
              🏢 Group Stay${(!b.stay_group_id && b.phone && (window._sbkState?.phoneCounts?.[String(b.phone).replace(/\D/g, '').slice(-10)] || 0) > 1) ? ` (${window._sbkState.phoneCounts[String(b.phone).replace(/\D/g, '').slice(-10)]})` : ''}
            </span>
          ` : ''}

          ${isSameDayStay ? `
            <span class="airbnb-chip" style="background:#F5F3FF;color:#6D28D9;border:1.5px solid #DDD6FE;font-weight:800;" title="Same-day Day-Use Stay">
              ⚡ Day Use (${(b.check_in_time || '09:30').slice(0, 5)} - ${(b.check_out_time || '16:30').slice(0, 5)})
            </span>
          ` : ''}

          ${(!isSameDayStay && b.check_in_time && b.check_in_time < '12:00') ? `
            <span class="airbnb-chip" style="background:#FFFBEB;color:#3A071E;border:1px solid #FDE68A;font-weight:700;" title="Early Check-In Arrival">
              🌅 Early Check-In (${b.check_in_time.slice(0, 5)})
            </span>
          ` : ''}

          ${(!isSameDayStay && b.check_out_time && b.check_out_time > '12:00') ? `
            <span class="airbnb-chip" style="background:#FEF3C7;color:#92400E;border:1px solid #FDE68A;font-weight:700;" title="Late Check-Out Departure">
              🌇 Late Check-Out (${b.check_out_time.slice(0, 5)})
            </span>
          ` : ''}

          ${hasId ? `
            <span class="airbnb-chip id">🪪 ID Verified</span>
          ` : `
            <span class="airbnb-chip id missing" onclick="event.stopPropagation();window.openBookingIdUploadModal('${b.booking_id}')" title="Click to upload ID proof">
              🪪 Upload ID
            </span>
          `}

          ${b.verification_status === 'pending' ? `
            <span class="airbnb-chip pending">🟡 Verification Pending</span>
          ` : ''}
        </div>

        <div class="airbnb-card-actions" onclick="event.stopPropagation()">
          ${isCheckoutToday ? `
            <button type="button" class="airbnb-action-btn-main" onclick="event.stopPropagation(); if(typeof quickCheckout==='function') quickCheckout('${b.booking_id}','${b.room_id}'); else window.openBookingDrawer('${b.booking_id}');" style="background:#DC2626;color:#ffffff;border:none;font-weight:700;padding:5px 12px;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;box-shadow:0 1px 3px rgba(220,38,38,0.3);font-size:12px;" title="Check Out Guest">
              <span>🚪</span> Check Out
            </button>
          ` : ''}

          ${isArrivalToday ? `
            <button type="button" class="airbnb-action-btn-main" onclick="event.stopPropagation(); window.openBookingDrawer('${b.booking_id}');" style="background:#059669;color:#ffffff;border:none;font-weight:700;padding:5px 12px;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;box-shadow:0 1px 3px rgba(5,150,105,0.3);font-size:12px;" title="Check In Guest">
              <span>🔑</span> Check In
            </button>
          ` : ''}

          ${isStayingAllDay ? `
            <button type="button" class="airbnb-action-btn-main" onclick="event.stopPropagation(); if(typeof quickCheckout==='function') quickCheckout('${b.booking_id}','${b.room_id}'); else window.openBookingDrawer('${b.booking_id}');" style="background:#FFF1F2;border:1px solid #FECDD3;color:#E11D48;font-weight:700;padding:5px 10px;border-radius:999px;cursor:pointer;font-size:12px;" title="Checkout Guest">
              <span>🚪</span> Checkout
            </button>
          ` : ''}

          ${isUpcoming ? `
            <button type="button" class="airbnb-action-btn-main" onclick="event.stopPropagation(); window.openBookingDrawer('${b.booking_id}');" style="background:#0F172A;color:#ffffff;border:none;font-weight:700;padding:5px 12px;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;font-size:12px;" title="View Booking Details">
              <span>⚡</span> Details
            </button>
          ` : ''}

          ${b.phone ? `
            <button class="airbnb-action-circle wa" onclick="window.drawerOpenWhatsApp('${b.booking_id}', '${b.phone}', '${escapeHtml(b.guest_name)}', this)" title="Chat on WhatsApp">
              💬
            </button>
            <a href="tel:${b.phone}" class="airbnb-action-circle call" title="Call Guest">
              📞
            </a>
          ` : ''}

          <button class="airbnb-action-circle" onclick="window.openBookingDrawer('${b.booking_id}')" title="View Booking Details">
            ⚡
          </button>

          ${(canM && SESSION.role !== 'caretaker') ? `
            <button class="airbnb-action-circle delete" onclick="event.stopPropagation();if(window.delBooking) window.delBooking('${b.booking_id}','${escapeHtml(b.guest_name || 'Guest').replace(/'/g, "\\'")}','${b.room_id || ''}');" title="Delete Booking" style="background:#FEF2F2;border:1px solid #FECACA;font-size:12px;color:#DC2626;cursor:pointer;">
              🗑️
            </button>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

function renderAirbnbReservationsHtml(bookings, paidMap, canM, today) {
  const isTodayTab = (window._sbkState?.activeTab || 'today') === 'today';
  const sq = (window._sbkState?.searchQuery || '').trim();

  // If on Today tab and no active text search, render the clean 4 operational sections
  if (isTodayTab && !sq) {
    const isApprovedActive = b => !b.is_cancelled && String(b.verification_status || '').trim().toLowerCase() !== 'rejected' && !(window.isPendingSbkBooking && window.isPendingSbkBooking(b)) && !(window.isBkBlocked && window.isBkBlocked(b));
    const departures = bookings.filter(b => b.check_out === today && isApprovedActive(b));
    const arrivals = bookings.filter(b => b.check_in === today && isApprovedActive(b));
    const inHouse = bookings.filter(b => b.check_in < today && (b.check_out > today || (!b.check_out && b.checkout_confirmed === false)) && isApprovedActive(b));
    const allList = window._sbkState?.cachedBookings || window._allBookings || [];
    const upcoming = allList.filter(b => b.check_in > today && !b.is_cancelled && b.verification_status !== 'rejected' && !window.isPendingSbkBooking(b) && !(window.isBkBlocked && window.isBkBlocked(b))).sort((a,b) => (a.check_in||'').localeCompare(b.check_in||''));

    let html = '<div class="airbnb-reservations-list" style="display:flex;flex-direction:column;gap:12px;">';

    if (departures.length > 0) {
      html += `
        <div id="sbkSecCheckouts" style="font-size:12px;font-weight:800;color:#DC2626;text-transform:uppercase;letter-spacing:0.8px;margin:12px 0 2px 4px;display:flex;align-items:center;gap:6px;">
          <span>🚪</span> CHECKING OUT TODAY (${departures.length})
        </div>
        ${departures.map(b => renderSingleAirbnbResCard(b, paidMap, canM, today)).join('')}
      `;
    }

    if (arrivals.length > 0) {
      html += `
        <div id="sbkSecCheckins" style="font-size:12px;font-weight:800;color:#059669;text-transform:uppercase;letter-spacing:0.8px;margin:18px 0 2px 4px;display:flex;align-items:center;gap:6px;">
          <span>🔑</span> CHECKING IN TODAY (${arrivals.length})
        </div>
        ${arrivals.map(b => renderSingleAirbnbResCard(b, paidMap, canM, today)).join('')}
      `;
    }

    if (inHouse.length > 0) {
      html += `
        <div id="sbkSecInhouse" style="font-size:12px;font-weight:800;color:#3A071E;text-transform:uppercase;letter-spacing:0.8px;margin:18px 0 2px 4px;display:flex;align-items:center;gap:6px;">
          <span>🏠</span> CURRENTLY IN-HOUSE (${inHouse.length})
        </div>
        ${inHouse.slice(0, 6).map(b => renderSingleAirbnbResCard(b, paidMap, canM, today)).join('')}
        ${inHouse.length > 6 ? `
          <div id="sbkInHouseMore" style="display:none;flex-direction:column;gap:10px;">
            ${inHouse.slice(6).map(b => renderSingleAirbnbResCard(b, paidMap, canM, today)).join('')}
          </div>
          <div style="text-align:center;margin-top:4px;">
            <button type="button" onclick="document.getElementById('sbkInHouseMore').style.display='flex';this.style.display='none';" style="background:#FFFBEB;border:1px solid #FDE68A;color:#3A071E;font-size:12px;font-weight:700;padding:6px 16px;border-radius:999px;cursor:pointer;">
              + View all ${inHouse.length} in-house guests &darr;
            </button>
          </div>
        ` : ''}
      `;
    }

    if (upcoming.length > 0) {
      html += `
        <div id="sbkSecUpcoming" style="font-size:12px;font-weight:800;color:#6366F1;text-transform:uppercase;letter-spacing:0.8px;margin:22px 0 2px 4px;display:flex;align-items:center;justify-content:space-between;">
          <div style="display:flex;align-items:center;gap:6px;">
            <span>📅</span> UPCOMING RESERVATIONS (${upcoming.length})
          </div>
          <button type="button" onclick="navigate('calendar')" style="background:none;border:none;color:#3A071E;font-size:12px;font-weight:700;cursor:pointer;">
            View in Calendar &rarr;
          </button>
        </div>
        ${upcoming.slice(0, 8).map(b => renderSingleAirbnbResCard(b, paidMap, canM, today)).join('')}
        ${upcoming.length > 8 ? `
          <div id="sbkUpcomingMore" style="display:none;flex-direction:column;gap:10px;">
            ${upcoming.slice(8).map(b => renderSingleAirbnbResCard(b, paidMap, canM, today)).join('')}
          </div>
          <div style="text-align:center;margin-top:8px;">
            <button type="button" onclick="document.getElementById('sbkUpcomingMore').style.display='flex';this.style.display='none';" style="background:#FFFFFF;border:1.5px solid #CBD5E1;color:#0F172A;font-weight:700;font-size:12.5px;padding:8px 18px;border-radius:999px;cursor:pointer;">
              + View all ${upcoming.length} upcoming reservations &darr;
            </button>
          </div>
        ` : ''}
      `;
    }

    if (departures.length === 0 && arrivals.length === 0 && inHouse.length === 0 && upcoming.length === 0) {
      html += `
        <div style="background:#ffffff;border:1px solid #E2E8F0;border-radius:16px;text-align:center;padding:36px 16px;">
          <div style="font-size:32px;margin-bottom:8px;">🏖️</div>
          <div style="font-size:15px;font-weight:800;color:#0F172A;">No reservations scheduled for today</div>
        </div>
      `;
    }

    html += '</div>';
    return html;
  }

  // Otherwise flat list (when searching or other tabs) — cap initial DOM nodes for instant rendering
  const limit = window._sbkRenderLimit || 60;
  const visible = bookings.slice(0, limit);
  const remaining = Math.max(0, bookings.length - visible.length);
  return `
    <div class="airbnb-reservations-list">
      ${visible.map(b => renderSingleAirbnbResCard(b, paidMap, canM, today)).join('')}
      ${remaining > 0 ? `
        <div style="text-align:center;margin:14px 0 24px;">
          <button type="button" onclick="window._sbkRenderLimit=(window._sbkRenderLimit||60)+60; window.renderSmartManageBookings(false);" style="background:#FFFFFF;border:1.5px solid #CBD5E1;color:#0F172A;font-weight:700;font-size:13px;padding:9px 22px;border-radius:999px;cursor:pointer;box-shadow:0 2px 6px rgba(15,23,42,0.06);">
            Load More (${remaining} remaining) ↓
          </button>
        </div>
      ` : ''}
    </div>
  `;
}

function renderAirbnbFollowupsHtml(allBookings, paidMap, canM, today) {
  const approvals = [];
  const urgentOps = [];
  const balanceDue = [];

  (allBookings || []).forEach(b => {
    if (b.is_cancelled) return;
    const isToday = (b.check_in === today) || (b.check_out === today);
    const isInHouse = b.check_in < today && (b.check_out > today || (!b.check_out && b.checkout_confirmed === false));
    if (!isToday && !isInHouse) return; // Declutter: strictly focus on today's active tasks, not historical logs!

    const pd = paidMap[b.booking_id] || 0;
    const tot = b.total_amount || 0;
    const bal = tot - pd;
    const isOnline = b.booking_mode === 'Online-Airbnb' || !!b.airbnb_confirmation_code;

    // 1. Pending Verification (Top Priority — Direct Website & Staff Bookings)
    if (window.isPendingSbkBooking(b)) {
      approvals.push({
        type: 'approval',
        title: `Pending booking approval`,
        subtitle: `${b.guest_name || 'Guest'} • ${b.rooms?.nickname || b.room_id || 'Room'} • Check-in: ${b.check_in || 'Upcoming'}`,
        actionText: '🟡 Verify',
        bookingId: b.booking_id
      });
    }

    // 2. Missing ID proof for in-house or today's arrivals
    const hasId = !!(b.id_proof_photo_paths || b.id_proof_photo_path);
    const isTodayOrInHouse = (b.check_in === today) || (b.check_in < today && (b.check_out > today || (!b.check_out && b.checkout_confirmed === false)));
    if (!hasId && isTodayOrInHouse && !b.guest_name?.toLowerCase().includes('blocked')) {
      urgentOps.push({
        type: 'id',
        title: `Upload ID proof for ${b.guest_name || 'Guest'}`,
        subtitle: `${b.rooms?.nickname || b.room_id || 'Unit'} • Arrived / In-house`,
        actionText: '🪪 Upload',
        bookingId: b.booking_id
      });
    }

    // 3. Overdue checkout (scheduled checkout date was in the past, but checkout wasn't confirmed)
    if (b.check_out && b.check_out < today && b.checkout_confirmed === false) {
      urgentOps.push({
        type: 'checkout',
        title: `Confirm checkout for ${b.guest_name || 'Guest'}`,
        subtitle: `${b.rooms?.nickname || b.room_id || 'Unit'} • Scheduled: ${b.check_out}`,
        actionText: '📤 Checkout',
        bookingId: b.booking_id
      });
    }

    // 4. Balance Due (only when Guest Dues toggle is ON)
    if (window.isGuestDuesVisible?.() && bal > 0.99 && (!isOnline || tot > 0)) {
      balanceDue.push({
        type: 'due',
        title: `Collect ₹${Math.round(bal).toLocaleString('en-IN')} balance`,
        subtitle: `${b.guest_name || 'Guest'} • ${b.rooms?.nickname || b.room_id || 'Room'}`,
        actionText: '💰 Collect',
        bookingId: b.booking_id
      });
    }
  });

  const followups = [...approvals, ...urgentOps, ...balanceDue];
  if (followups.length === 0) return '';

  const isExpanded = window._sbkState.expandFollowups || false;
  const displayFollowups = isExpanded ? followups.slice(0, 16) : followups.slice(0, 3);

  return `
    <div class="airbnb-followups-section">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;gap:8px;">
        <h2 class="airbnb-followups-title" style="margin:0;">Your follow-ups (${followups.length})</h2>
        ${followups.length > 3 ? `
          <button type="button" class="btn-sm outline" style="border-radius:16px;padding:4px 10px;font-size:11.5px;font-weight:700;cursor:pointer;" onclick="window.toggleFollowupsExpanded()">
            ${isExpanded ? '▴ Show Less' : `▾ View All (${followups.length})`}
          </button>
        ` : ''}
      </div>
      <div class="airbnb-followups-grid">
        ${displayFollowups.map(f => `
          <div class="airbnb-followup-card" onclick="window.openBookingDrawer('${f.bookingId}')">
            <div style="flex:1;min-width:0;">
              <div style="font-size:13.5px;font-weight:700;color:#0F172A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(f.title)}</div>
              <div style="font-size:12px;color:#64748B;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(f.subtitle)}</div>
            </div>
            <button class="btn-sm outline" style="border-radius:20px;font-weight:700;padding:5px 12px;font-size:12px;flex-shrink:0;" onclick="event.stopPropagation();window.openBookingDrawer('${f.bookingId}')">
              ${f.actionText}
            </button>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

// =====================================================================
// 2. CARDS VIEW COMPONENT (Mobile & Touch Friendly)
// =====================================================================
function renderBookingCardsHtml(bookings, paidMap, canM, today) {
  const limit = window._sbkRenderLimit || 60;
  const visible = bookings.slice(0, limit);
  const remaining = Math.max(0, bookings.length - visible.length);
  return `
    <div class="sbk-cards-grid">
      ${visible.map(b => {
        const pd = paidMap[b.booking_id] || 0;
        const isOpenEnded = !b.check_out && b.checkout_confirmed === false;
        const cin = b.check_in || today;
        const elapsedDays = Math.max(1, Math.ceil((new Date(today) - new Date(cin)) / 86400000));
        const dailyRate = b.per_day_rate || 0;
        const dynamicTotal = (isOpenEnded && dailyRate > 0) ? (elapsedDays * dailyRate) : (b.total_amount || 0);
        const bal = dynamicTotal - pd;

        const isActive = b.check_in <= today && (isOpenEnded || b.check_out > today);
        const isCheckoutToday = !isOpenEnded && b.check_out === today;
        const isArrivalToday = b.check_in === today;
        const isUpcoming = b.check_in > today;
        const isPast = !isOpenEnded && b.check_out < today;
        const isOnline = b.booking_mode === 'Online-Airbnb' || !!b.airbnb_confirmation_code;
        const bSrc = (typeof window.getBookingSource === 'function') ? window.getBookingSource(b) : null;

        let statusClass = 'upcoming-border';
        let statusBadge = '<span class="sbk-status-badge upcoming">⏳ Upcoming</span>';

        if (b.is_cancelled) {
          statusClass = 'cancelled-border';
          statusBadge = '<span class="sbk-status-badge cancelled">🚫 Cancelled</span>';
        } else if (isActive) {
          statusClass = 'inhouse-border';
          statusBadge = isOpenEnded 
            ? `<span class="sbk-status-badge open">🔄 Open Stay (Day ${elapsedDays})</span>`
            : '<span class="sbk-status-badge active">🟢 In-House</span>';
        } else if (isCheckoutToday) {
          statusClass = 'checkout-today-border';
          statusBadge = '<span class="sbk-status-badge today">📤 Leaving Today</span>';
        } else if (isArrivalToday) {
          statusClass = 'upcoming-border';
          statusBadge = '<span class="sbk-status-badge upcoming">📥 Arriving Today</span>';
        } else if (isPast) {
          statusClass = 'past-border';
          statusBadge = '<span class="sbk-status-badge completed">✅ Completed</span>';
        }

        const nights = (b.check_in && b.check_out) ? Math.max(calcNights(b.check_in, b.check_out), 1) : 1;
        const guestInitials = (typeof window.safeGuestInitials === 'function')
          ? window.safeGuestInitials(b.guest_name, false)
          : (b.guest_name || 'G').trim().split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
        const hasId = !!(b.id_proof_photo_paths || b.id_proof_photo_path);

        return `
          <div class="sbk-card ${statusClass}" id="bkCard_${b.booking_id}">
            <!-- Card Top: Guest & Status -->
            <div class="sbk-card-top">
              <div class="sbk-guest-meta" style="min-width:0;flex:1;">
                <div class="sbk-guest-avatar">${guestInitials}</div>
                <div style="min-width:0;flex:1;">
                  <div class="sbk-guest-name" onclick="window.openBookingDrawer('${b.booking_id}')" title="${escapeHtml(b.guest_name || 'Guest')}">
                    ${escapeHtml(b.guest_name || 'Guest')}
                  </div>
                  <div class="sbk-guest-phone">
                    <span>📞 ${escapeHtml(b.phone || 'No phone')}</span>
                    ${b.phone ? `
                      <a href="tel:${b.phone}" style="color:var(--primary);text-decoration:none;font-weight:700;">Call</a>
                    ` : ''}
                  </div>
                </div>
              </div>
              <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex-shrink:0;">
                ${statusBadge}
                ${(b.stay_group_id || (b.phone && (window._sbkState?.phoneCounts?.[String(b.phone).replace(/\D/g, '').slice(-10)] || 0) > 1)) ? `
                  <span class="sbk-status-badge" style="background:#EEF2FF;color:#4F46E5;cursor:pointer;font-weight:800;" onclick="event.stopPropagation();window.openMultiPropertyReceiptModal('${b.stay_group_id || b.phone || b.booking_id}')" title="Multi-Property Group Booking · Click for receipt">
                    🏢 Group Stay
                  </span>
                ` : ''}
              </div>
            </div>

            <!-- Stay Info: Property & Dates -->
            <div class="sbk-stay-info">
              <div style="min-width:0;flex:1;">
                <div class="sbk-room-tag">
                  <span>🏠</span>
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(propLabel(b.rooms) || b.room_id)}</span>
                </div>
                <div style="font-size:11px;margin-top:2px;display:flex;align-items:center;gap:6px;">
                  <span class="channel-badge ${bSrc ? bSrc.badgeClass : (isOnline ? 'channel-airbnb' : 'channel-direct')}" style="font-size:11px;padding:2px 8px;">
                    ${bSrc ? bSrc.badge : (isOnline ? '🌐 Airbnb' : '🏠 Direct')}
                  </span>
                  ${b.verification_status === 'pending' ? '<span style="color:#D97706;font-weight:700;">🟡 Pending Approval</span>' : ''}
                </div>
                <div style="font-size:10.5px;color:#64748B;margin-top:3px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span>👤 ${escapeHtml(b.booked_by || window._userNameCache?.[b.created_by] || 'Staff')}</span>
                  ${(window.getBookingTimestamp ? window.getBookingTimestamp(b) : b.created_at) && window.formatDateTimeStamp ? `<span title="Booking Timestamp">🕒 ${window.formatDateTimeStamp(window.getBookingTimestamp ? window.getBookingTimestamp(b) : b.created_at)}</span>` : ''}
                </div>
              </div>
              <div class="sbk-dates-tag" style="flex-shrink:0;text-align:right;">
                <div style="font-weight:700;color:var(--dark);">
                  ${b.check_in || '-'} → ${isOpenEnded ? 'Open' : (b.check_out || '-')}
                </div>
                <div style="font-size:11px;color:var(--muted);margin-top:2px;">
                  ${isOpenEnded ? `Day ${elapsedDays} so far` : `${nights} ${nights === 1 ? 'Night' : 'Nights'}`}
                </div>
              </div>
            </div>

            <!-- Financial Summary Bar -->
            <div class="sbk-finance-bar">
              <div>
                <span style="font-size:11px;color:var(--muted);text-transform:uppercase;">Total</span><br>
                <strong style="color:var(--dark);">₹${dynamicTotal.toLocaleString('en-IN')}</strong>
              </div>
              <div>
                <span style="font-size:11px;color:var(--muted);text-transform:uppercase;">Paid</span><br>
                <strong style="color:#059669;">₹${pd.toLocaleString('en-IN')}</strong>
              </div>
              <div style="text-align:right;">
                <span style="font-size:11px;color:var(--muted);text-transform:uppercase;">Balance</span><br>
                ${bal > 0.99 ? (
                  window.isGuestDuesVisible?.()
                    ? `<strong class="sbk-amt-pill due">₹${Math.round(bal).toLocaleString('en-IN')} Due</strong>`
                    : `<strong class="sbk-amt-pill" style="background:#F1F5F9;color:#64748B;">Hidden</strong>`
                ) : `<strong class="sbk-amt-pill paid">✅ Paid</strong>`}
              </div>
            </div>

            <!-- Quick Action Buttons -->
            <div class="sbk-card-actions" style="flex-wrap:wrap;">
              ${b.phone ? `
                <button class="sbk-action-btn wa" onclick="window.sendWhatsAppToGuest('${b.phone}', '${escapeHtml(b.guest_name)}', '${b.booking_id}')" title="Chat on WhatsApp">
                  💬
                </button>
                <a href="tel:${b.phone}" class="sbk-action-btn call" title="Call Guest">
                  📞
                </a>
              ` : ''}

              <button class="sbk-action-btn primary" onclick="window.openBookingDrawer('${b.booking_id}')">
                ⚡ Details
              </button>

              ${(window.isGuestDuesVisible?.() && bal > 0.99 && canM) ? `
                <button class="sbk-action-btn" onclick="showPaymentModal('${b.booking_id}')" style="background:#ECFDF5;border-color:#10B981;color:#047857;flex:1 1 auto;font-weight:700;">
                  💰 Collect ₹${Math.round(bal).toLocaleString('en-IN')}
                </button>
              ` : ''}

              ${isActive && canM ? `
                <button class="sbk-action-btn" onclick="quickCheckout('${b.booking_id}', '${b.room_id}')" title="Check Out Guest">
                  📤 Checkout
                </button>
              ` : ''}

              <button class="sbk-action-btn" onclick="window.openBookingIdUploadModal('${b.booking_id}')" title="Guest ID Proofs">
                🪪 ${hasId ? 'IDs' : 'Upload ID'}
              </button>
            </div>
          </div>
        `;
      }).join('')}
    </div>
    ${remaining > 0 ? `
      <div style="text-align:center;margin:14px 0 24px;">
        <button type="button" onclick="window._sbkRenderLimit=(window._sbkRenderLimit||60)+60; window.renderSmartManageBookings(false);" style="background:#FFFFFF;border:1.5px solid #CBD5E1;color:#0F172A;font-weight:700;font-size:13px;padding:9px 22px;border-radius:999px;cursor:pointer;">
          Load More (${remaining} remaining) ↓
        </button>
      </div>
    ` : ''}
  `;
}

// =====================================================================
// 3. TABLE VIEW COMPONENT (Clean & Spacious Desktop Experience)
// =====================================================================
function renderBookingTableHtml(bookings, paidMap, canM, today) {
  const limit = window._sbkRenderLimit || 80;
  const visible = bookings.slice(0, limit);
  const remaining = Math.max(0, bookings.length - visible.length);
  return `
    <div style="background:#ffffff;border:1px solid #E2E8F0;border-radius:16px;box-shadow:0 1px 3px rgba(0,0,0,0.05);overflow:hidden;margin-bottom:24px;">
      <div style="overflow-x:auto;-webkit-overflow-scrolling:touch;width:100%;">
        <table class="sbk-custom-table" style="width:100%;min-width:900px;margin:0;border-collapse:collapse;font-size:12.5px;">
          <thead>
            <tr style="background:#F8FAFC;border-bottom:1px solid #E2E8F0;">
              <th style="padding:11px 10px;text-align:left;font-weight:700;color:#475569;white-space:nowrap;width:96px;">Status</th>
              <th style="padding:11px 10px;text-align:left;font-weight:700;color:#475569;white-space:nowrap;min-width:155px;">Guest &amp; Phone</th>
              <th style="padding:11px 10px;text-align:left;font-weight:700;color:#475569;white-space:nowrap;min-width:145px;">Property</th>
              <th style="padding:11px 10px;text-align:left;font-weight:700;color:#475569;white-space:nowrap;width:105px;">Channel</th>
              <th style="padding:11px 10px;text-align:left;font-weight:700;color:#475569;white-space:nowrap;min-width:140px;">Stay Dates</th>
              <th style="padding:11px 10px;text-align:right;font-weight:700;color:#475569;white-space:nowrap;width:82px;">Total</th>
              <th style="padding:11px 10px;text-align:right;font-weight:700;color:#475569;white-space:nowrap;width:82px;">Paid</th>
              <th style="padding:11px 10px;text-align:right;font-weight:700;color:#475569;white-space:nowrap;width:92px;">Balance</th>
              <th style="padding:11px 10px;text-align:center;font-weight:700;color:#475569;white-space:nowrap;min-width:140px;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${visible.map(b => {
              const pd = paidMap[b.booking_id] || 0;
              const isOpenEnded = !b.check_out && b.checkout_confirmed === false;
              const nights = (b.check_in && b.check_out) ? Math.max((typeof calcNights === 'function' ? calcNights(b.check_in, b.check_out) : Math.round((new Date(b.check_out) - new Date(b.check_in)) / 86400000)), 1) : 1;
              const cin = b.check_in || today;
              const elapsedDays = Math.max(1, Math.ceil((new Date(today) - new Date(cin)) / 86400000));
              const dailyRate = b.per_day_rate || 0;
              const dynamicTotal = (isOpenEnded && dailyRate > 0) ? (elapsedDays * dailyRate) : (b.total_amount || 0);
              const bal = dynamicTotal - pd;

              const isActive = b.check_in <= today && (isOpenEnded || b.check_out > today);
              const isCheckoutToday = !isOpenEnded && b.check_out === today;
              const isArrivalToday = b.check_in === today;
              const isPast = !isOpenEnded && b.check_out < today;
              const isOnline = b.booking_mode === 'Online-Airbnb' || !!b.airbnb_confirmation_code;
              const bSrc = (typeof window.getBookingSource === 'function') ? window.getBookingSource(b) : null;
              const hasId = !!(b.id_proof_photo_paths || b.id_proof_photo_path);

              let statusBadge = '<span class="sbk-status-badge upcoming" style="white-space:nowrap;">Upcoming</span>';
              if (b.is_cancelled) statusBadge = '<span class="sbk-status-badge cancelled" style="white-space:nowrap;">Cancelled</span>';
              else if (isActive) statusBadge = isOpenEnded ? `<span class="sbk-status-badge open" style="white-space:nowrap;">Open (${elapsedDays}d)</span>` : '<span class="sbk-status-badge active" style="white-space:nowrap;">In-House</span>';
              else if (isCheckoutToday) statusBadge = '<span class="sbk-status-badge today" style="white-space:nowrap;">Leave Today</span>';
              else if (isArrivalToday) statusBadge = '<span class="sbk-status-badge upcoming" style="white-space:nowrap;">Arrive Today</span>';
              else if (isPast) statusBadge = '<span class="sbk-status-badge completed" style="white-space:nowrap;">Done</span>';

              const rowBg = isActive ? 'background:#F0FDF4;' : (isCheckoutToday ? 'background:#FFFBEB;' : '');

              return `
                <tr style="${rowBg}border-bottom:1px solid #F1F5F9;transition:background 0.15s ease;">
                  <td style="padding:10px 10px;white-space:nowrap;vertical-align:middle;">${statusBadge}</td>
                  <td style="padding:10px 10px;white-space:nowrap;vertical-align:middle;">
                    <div style="font-weight:700;color:var(--dark);cursor:pointer;max-width:175px;overflow:hidden;text-overflow:ellipsis;" onclick="window.openBookingDrawer('${b.booking_id}')" title="${escapeHtml(b.guest_name || 'Guest')}">
                      ${escapeHtml(b.guest_name || 'Guest')}
                    </div>
                    ${b.phone ? `
                      <div style="font-size:11.5px;color:var(--muted);margin-top:2px;display:flex;align-items:center;gap:5px;">
                        <span>${escapeHtml(b.phone)}</span>
                        <a href="tel:${b.phone}" style="color:var(--primary);text-decoration:none;font-weight:700;">Call</a>
                      </div>
                    ` : ''}
                    <div style="font-size:10px;color:#64748B;margin-top:2px;display:flex;align-items:center;gap:4px;">
                      <span>${escapeHtml(b.booked_by || window._userNameCache?.[b.created_by] || 'Staff')}</span>
                      ${(window.getBookingTimestamp ? window.getBookingTimestamp(b) : b.created_at) && window.formatDateTimeStamp ? `<span title="Booking Timestamp">· ${window.formatDateTimeStamp(window.getBookingTimestamp ? window.getBookingTimestamp(b) : b.created_at)}</span>` : ''}
                    </div>
                  </td>
                  <td style="padding:10px 10px;white-space:nowrap;vertical-align:middle;">
                    <div style="font-weight:700;color:var(--dark);max-width:175px;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(propLabel(b.rooms) || b.room_id)}">${escapeHtml(propLabel(b.rooms) || b.room_id)}</div>
                    <div style="font-size:10.5px;color:var(--muted);max-width:175px;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(b.rooms?.property_name || b.room_id)}</div>
                  </td>
                  <td style="padding:10px 10px;white-space:nowrap;vertical-align:middle;">
                    <span class="channel-badge ${bSrc ? bSrc.badgeClass : (isOnline ? 'channel-airbnb' : 'channel-direct')}" style="white-space:nowrap;display:inline-flex;font-size:11px;">
                      ${bSrc ? bSrc.badge : (isOnline ? 'Airbnb' : 'Direct')}
                    </span>
                    ${b.airbnb_confirmation_code ? `<div style="color:#FF385C;font-family:monospace;font-size:10.5px;font-weight:700;margin-top:2px;white-space:nowrap;">${escapeHtml(b.airbnb_confirmation_code)}</div>` : ''}
                  </td>
                  <td style="padding:10px 10px;white-space:nowrap;vertical-align:middle;">
                    <div style="font-weight:600;color:var(--dark);font-size:12px;">
                      ${b.check_in || '-'} <span style="color:var(--muted);">→</span> ${isOpenEnded ? 'Open' : (b.check_out || '-')}
                    </div>
                    <div style="font-size:10.5px;color:var(--muted);margin-top:2px;">
                      ${isOpenEnded ? `Day ${elapsedDays} so far` : `${nights} ${nights === 1 ? 'Night' : 'Nights'}`}
                    </div>
                  </td>
                  <td style="padding:10px 10px;text-align:right;font-weight:700;white-space:nowrap;vertical-align:middle;color:var(--dark);">
                    ₹${dynamicTotal.toLocaleString('en-IN')}
                  </td>
                  <td style="padding:10px 10px;text-align:right;font-weight:700;color:#059669;white-space:nowrap;vertical-align:middle;">
                    ₹${pd.toLocaleString('en-IN')}
                  </td>
                  <td style="padding:10px 10px;text-align:right;white-space:nowrap;vertical-align:middle;">
                    ${bal > 0.99 ? (
                      window.isGuestDuesVisible?.()
                        ? `<strong class="sbk-amt-pill due" style="white-space:nowrap;">₹${Math.round(bal).toLocaleString('en-IN')} Due</strong>`
                        : `<span style="color:#94A3B8;font-size:11px;font-weight:600;">Hidden</span>`
                    ) : `<strong class="sbk-amt-pill paid" style="white-space:nowrap;">✅ Paid</strong>`}
                  </td>
                  <td style="padding:10px 10px;text-align:center;white-space:nowrap;vertical-align:middle;">
                    <div style="display:inline-flex;align-items:center;justify-content:center;gap:5px;">
                      <button class="btn-sm" onclick="window.openBookingDrawer('${b.booking_id}')" style="padding:5px 10px;font-weight:600;min-height:32px;" title="Details &amp; Actions">
                        ⚡ Details
                      </button>
                      ${b.phone ? `
                        <button class="btn-sm" style="background:#25D366;color:#fff;border-color:#25D366;padding:5px 8px;min-height:32px;" onclick="window.sendWhatsAppToGuest('${b.phone}', '${escapeHtml(b.guest_name)}', '${b.booking_id}')" title="Chat on WhatsApp">
                          💬
                        </button>
                      ` : ''}
                      ${(window.isGuestDuesVisible?.() && bal > 0.99 && canM) ? `
                        <button class="btn-sm" style="background:#ECFDF5;border-color:#10B981;color:#047857;padding:5px 8px;font-weight:700;min-height:32px;" onclick="showPaymentModal('${b.booking_id}')" title="Record Payment">
                          💰
                        </button>
                      ` : ''}
                      <button class="btn-sm" style="background:#F1F5F9;border-color:#CBD5E1;color:#334155;padding:5px 8px;min-height:32px;" onclick="window.openBookingIdUploadModal('${b.booking_id}')" title="ID Proofs">
                        🪪 ${hasId ? 'IDs' : 'ID'}
                      </button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
      ${remaining > 0 ? `
        <div style="text-align:center;padding:14px;border-top:1px solid #F1F5F9;background:#FAFBFD;">
          <button type="button" onclick="window._sbkRenderLimit=(window._sbkRenderLimit||80)+80; window.renderSmartManageBookings(false);" style="background:#FFFFFF;border:1.5px solid #CBD5E1;color:#0F172A;font-weight:700;font-size:13px;padding:8px 20px;border-radius:999px;cursor:pointer;">
            Load More (${remaining} remaining) ↓
          </button>
        </div>
      ` : ''}
    </div>
  `;
}

// =====================================================================
// 4. SLIDE-OVER BOOKING DETAILS DRAWER
// =====================================================================
window.openBookingDrawer = async function(bookingId) {
  if (!bookingId) return;
  if (!window._sbkState) window._sbkState = { cachedBookings: [], cachedPaidMap: {} };

  let all = window._sbkState.cachedBookings || [];
  let b = all.find(x => String(x.booking_id) === String(bookingId));
  if (!b) {
    let dbBooking = null;
    try {
      const res = await sb.from('guest_register')
        .select('*, rooms(nickname, unit_no, property_name, rent_per_night)')
        .eq('booking_id', bookingId)
        .maybeSingle();
      dbBooking = res.data;
    } catch(e) {}

    if (!dbBooking) {
      try {
        const res2 = await sb.from('guest_register')
          .select('*')
          .eq('booking_id', bookingId)
          .maybeSingle();
        dbBooking = res2.data;
      } catch(e2) {}
    }

    if (!dbBooking) {
      if (window.fsn) fsn.error('Not Found', 'Booking record not found.');
      else alert('Booking not found');
      return;
    }
    b = dbBooking;
    if (!window._sbkState.cachedBookings) window._sbkState.cachedBookings = [];
    window._sbkState.cachedBookings.push(b);
  }
  window._currentDrawerBooking = b;
  window._currentDrawerBookingId = b.booking_id;
  if (window._sbkState) window._sbkState.drawerBookingId = b.booking_id;

  // Fetch individual payments for this booking
  const { data: payments } = await sb.from('payment_history')
    .select('*')
    .eq('booking_id', bookingId)
    .order('payment_date', { ascending: true });

  let pd = (window._sbkState.cachedPaidMap || {})[b.booking_id];
  if (pd === undefined) {
    pd = (payments || []).filter(p => p.verification_status !== 'rejected').reduce((s, p) => s + (p.amount || 0), 0);
    if (!window._sbkState.cachedPaidMap) window._sbkState.cachedPaidMap = {};
    window._sbkState.cachedPaidMap[b.booking_id] = pd;
  }
  const tot = b.total_amount || 0;
  const bal = tot - pd;
  const isOnline = b.booking_mode === 'Online-Airbnb' || !!b.airbnb_confirmation_code;
  const isBlocked = (typeof window.isBkBlocked === 'function') ? window.isBkBlocked(b) : (
                    (b.booking_id && String(b.booking_id).startsWith('BLK_')) ||
                    b.booking_mode === 'Offline-Blocked' ||
                    (b.guest_name && (b.guest_name.includes('Blocked') || b.guest_name.includes('🔒'))));
  const bSrc = (typeof window.getBookingSource === 'function') ? window.getBookingSource(b) : null;
  const isCaretakerRO = SESSION.role === 'caretaker';
  if (isCaretakerRO) {
    const isAllowedRoom = typeof window.isRoomAssignedToCaretaker === 'function'
      ? window.isRoomAssignedToCaretaker(b.room_id)
      : false;
    if (!isAllowedRoom) {
      if (window.fsn) fsn.error('Access Restricted', '🔒 Ye booking aapki assigned property ki nahi hai.');
      else alert('🔒 Access Restricted: Ye booking aapki assigned property ki nahi hai.');
      window.closeBookingDrawer?.();
      return;
    }
  }
  const canM = !isCaretakerRO && ['owner','admin','manager','moderator','developer'].includes(SESSION.role);
  const canD = !isCaretakerRO && ['developer','owner','admin'].includes(SESSION.role);

  // v766: Airbnb jaisa clean booking hero (palette maroon/gold, function same)
  const _gName = String(b.guest_name || 'Guest').trim() || 'Guest';
  const _first = _gName.split(/\s+/)[0];
  const _guests = Math.max(parseInt(b.guests || b.adults || 1, 10) || 1, 1);
  const _nights = (b.check_in && b.check_out) ? Math.max((typeof calcNights === 'function' ? calcNights(b.check_in, b.check_out) : Math.round((new Date(b.check_out) - new Date(b.check_in)) / 86400000)), 1) : 1;
  const _today = window.getHotelToday ? window.getHotelToday() : new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const _status = isBlocked ? 'Blocked date'
    : (b.check_in === _today ? 'Arrives today'
    : (b.check_out === _today ? 'Checks out today'
    : (b.check_in < _today && b.check_out > _today ? 'In-house'
    : (b.check_out <= _today ? 'Stay completed' : 'Upcoming stay'))));
  const _fmtDay = (d) => { try { return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); } catch(e) { return formatDate(d); } };
  const _prop = (typeof propLabel === 'function' ? propLabel(b.rooms) : '') || b.room_id || '';

  let container = document.getElementById('sbkDrawerContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'sbkDrawerContainer';
    document.body.appendChild(container);
  } else if (container.parentElement !== document.body) {
    document.body.appendChild(container);
  }

  container.innerHTML = `
    <div class="sbk-drawer-overlay" onclick="if(event.target===this) window.closeBookingDrawer()">
      <div class="sbk-drawer">
        <div class="sbk-drawer-handle" style="display:none;width:38px;height:4.5px;background:#CBD5E1;border-radius:3px;margin:8px auto 2px auto;"></div>
        <div class="sbk-clean-topbar" style="display:flex;align-items:center;justify-content:space-between;padding:14px 18px 4px;background:#fff;">
          <button type="button" class="sbk-clean-back" style="width:38px;height:38px;flex:0 0 38px;border:none;background:transparent;box-shadow:none;font-size:20px;color:#1C1116;cursor:pointer;border-radius:50%;display:flex;align-items:center;justify-content:center;" onclick="window.closeBookingDrawer()" aria-label="Back">←</button>
          <div class="sbk-clean-status" style="flex:1;text-align:center;font-size:16px;font-weight:800;color:#1C1116;">${escapeHtml(_status)}</div>
          <button type="button" class="sbk-clean-back" style="width:38px;height:38px;flex:0 0 38px;border:none;background:transparent;box-shadow:none;font-size:18px;color:#1C1116;cursor:pointer;border-radius:50%;display:flex;align-items:center;justify-content:center;" onclick="window.closeBookingDrawer()" aria-label="Close">✕</button>
        </div>

        <div class="sbk-drawer-body">

          <!-- v766 clean hero: guest bada, property, check-in/out card -->
          <section class="sbk-clean-hero" style="text-align:center;padding:14px 2px 20px;width:100%;box-sizing:border-box;">
            <div class="sbk-clean-avatars" aria-hidden="true" style="position:relative;width:118px;height:104px;margin:0 auto 10px;">
              <div class="sbk-clean-avatar" style="width:96px;height:96px;border-radius:50%;background:linear-gradient(145deg,#5A1732,#4A1228);color:#F3DFA8;font-size:42px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 10px 24px -10px rgba(74,18,40,.45);">${escapeHtml(_first.charAt(0).toUpperCase())}</div>
              ${_guests > 1 ? `<div class="sbk-clean-avatar-more" style="position:absolute;top:0;right:0;width:54px;height:54px;border-radius:50%;background:#F1E9DC;color:#4A1228;font-weight:800;font-size:16px;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-sizing:border-box;">+${_guests - 1}</div>` : ''}
            </div>
            <h2 class="sbk-clean-name" style="margin:0;font-size:clamp(26px,6vw,34px)!important;line-height:1.15;font-weight:900;letter-spacing:-.02em;color:#1C1116;text-align:center;">${escapeHtml(_first)}${_guests > 1 ? `\u2019s group of ${_guests}` : ''}</h2>
            <div class="sbk-clean-dates" style="margin-top:10px;font-size:15px;font-weight:600;color:#6B6272;text-align:center;">${escapeHtml(formatDate(b.check_in))} – ${escapeHtml(formatDate(b.check_out))} · ${_nights} night${_nights > 1 ? 's' : ''}</div>
            <div class="sbk-clean-prop" style="margin-top:4px;font-size:15px;color:#6B6272;text-align:center;">${escapeHtml(_prop)}</div>
            <div class="sbk-clean-staycard" style="margin:22px auto 0;max-width:520px;background:#fff;border:1px solid rgba(24,18,15,.10);border-radius:20px;box-shadow:0 12px 32px -18px rgba(74,18,40,.25);padding:20px 22px;display:flex;gap:18px;text-align:left;box-sizing:border-box;">
              <div class="sbk-clean-staycol" style="flex:1;min-width:0;">
                <div class="sbk-clean-staylabel" style="font-size:17px;font-weight:800;color:#1C1116;">Check-in</div>
                <div class="sbk-clean-staydate" style="margin-top:6px;font-size:14px;color:#6B6272;">${escapeHtml(_fmtDay(b.check_in))}</div>
                <div class="sbk-clean-staytime" style="margin-top:3px;font-size:14px;color:#6B6272;">2:00 pm</div>
              </div>
              <div class="sbk-clean-staydiv" style="width:1px;background:rgba(24,18,15,.10);"></div>
              <div class="sbk-clean-staycol sbk-clean-staycol-r" style="flex:1;min-width:0;text-align:right;">
                <div class="sbk-clean-staylabel" style="font-size:17px;font-weight:800;color:#1C1116;">Checkout</div>
                <div class="sbk-clean-staydate" style="margin-top:6px;font-size:14px;color:#6B6272;">${escapeHtml(_fmtDay(b.check_out))}</div>
                <div class="sbk-clean-staytime" style="margin-top:3px;font-size:14px;color:#6B6272;">11:00 am</div>
              </div>
            </div>
          </section>

          <!-- 2-Tab Segmented Switcher (Mobile 1-Page Optimized) -->
          <div class="sbk-drawer-tabs" style="display:flex;gap:6px;background:#F1F5F9;padding:4px;border-radius:10px;">
            <button id="sbkTabBtnActions" type="button" class="sbk-tab-btn active" onclick="window.switchDrawerTab('actions')" style="flex:1;padding:8px 10px;border-radius:8px;font-size:12px;font-weight:800;border:none;cursor:pointer;background:#0F172A;color:#fff;display:inline-flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 2px 4px rgba(0,0,0,0.1);transition:all 0.15s ease;">
              ⚡ ${isCaretakerRO ? 'Stay & Actions' : 'Quick Actions (1 Page)'}
            </button>
            <button id="sbkTabBtnDetails" type="button" class="sbk-tab-btn" onclick="window.switchDrawerTab('details')" style="flex:1;padding:8px 10px;border-radius:8px;font-size:12px;font-weight:700;border:none;cursor:pointer;background:transparent;color:#475569;display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:all 0.15s ease;">
              📋 ${isCaretakerRO ? 'Guest & Stay Info' : `Details &amp; Khata (${payments ? payments.length : 0})`}
            </button>
          </div>

          <!-- ==================== TAB 1: ⚡ ACTIONS & COMPACT HERO (1-PAGE FIT) ==================== -->
          <div id="sbkDrawerTabActions" style="display:flex;flex-direction:column;gap:10px;">

            <!-- Blocked Calendar Slot Banner -->
            ${isBlocked ? `
              <div style="background:linear-gradient(135deg, #F1F5F9 0%, #E2E8F0 100%);border:1.5px solid #94A3B8;border-radius:10px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
                <div>
                  <div style="font-size:13px;font-weight:800;color:#1E293B;">🔒 Blocked Calendar Date</div>
                  <div style="font-size:11px;color:#475569;">${isCaretakerRO ? 'Property date marked blocked on calendar.' : 'Convert to a real guest booking.'}</div>
                </div>
                ${!isCaretakerRO ? `
                  <button type="button" class="btn-sm" onclick="if(window.calConvertBlockToBooking) window.calConvertBlockToBooking('${b.booking_id}', '${b.room_id}', '${b.check_in}', '${b.check_out}', this)" style="background:#059669;color:#fff;border:none;padding:7px 14px;font-size:12px;font-weight:800;border-radius:6px;cursor:pointer;">
                    ➕ Convert Booking
                  </button>
                ` : ''}
              </div>
            ` : ''}

            <!-- Direct Website Pending Approval Banner -->
            ${(!isCaretakerRO && b.verification_status === 'pending') ? `
              <div style="background:#FFFBEB;border:1.5px solid #F59E0B;border-radius:10px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
                <div>
                  <div style="font-size:12.5px;font-weight:800;color:#92400E;">🟡 Website Booking — Pending Approval</div>
                </div>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="btn-sm" onclick="window.approveBooking('${b.booking_id}')" style="background:#059669;color:#fff;border:none;padding:6px 12px;font-size:11.5px;font-weight:800;border-radius:6px;cursor:pointer;">
                    ✅ Approve
                  </button>
                  <button type="button" class="btn-sm" onclick="window.rejectBooking('${b.booking_id}')" style="background:#DC2626;color:#fff;border:none;padding:6px 10px;font-size:11.5px;font-weight:700;border-radius:6px;cursor:pointer;">
                    ❌ Reject
                  </button>
                </div>
              </div>
            ` : ''}

            <!-- Compact Stay & Financial Hero Card (All Key Info In 1 Glance) -->
            <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:10px 12px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <div style="font-weight:800;font-size:13.5px;color:#0F172A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                  🏠 ${escapeHtml(propLabel(b.rooms) || b.room_id)}${(String(b.room_id || '').toUpperCase() === 'VIL-103' && typeof window.getPinkSplitPart === 'function' && window.getPinkSplitPart(b)) ? ` · <span style="color:#BE185D;">${escapeHtml(window.getPinkSplitPart(b))}</span>` : ''}
                </div>
                <span class="channel-badge ${bSrc ? bSrc.badgeClass : (isOnline ? 'channel-airbnb' : 'channel-direct')}" style="font-size:10.5px;padding:2px 7px;">
                  ${bSrc ? bSrc.badge : (isOnline ? 'Airbnb' : 'Direct')}
                </span>
              </div>
              <div style="font-size:12px;color:#475569;margin-bottom:8px;">
                📅 <strong>${b.check_in || '-'}</strong> → <strong>${b.check_out || '-'}</strong> (${b.check_in && b.check_out ? (b.check_in === b.check_out ? '1 Day' : calcNights(b.check_in, b.check_out) + 'N') : '1N'} · 👥 ${b.guests || 1} Guests)
              </div>
              ${!isCaretakerRO ? `
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;background:#FFFFFF;border:1px solid #CBD5E1;border-radius:8px;padding:7px 10px;text-align:center;">
                <div>
                  <div style="font-size:10px;color:#64748B;font-weight:700;text-transform:uppercase;">Total Bill</div>
                  <div style="font-size:13.5px;font-weight:900;color:#0F172A;">₹${tot.toLocaleString('en-IN')}</div>
                </div>
                <div>
                  <div style="font-size:10px;color:#059669;font-weight:700;text-transform:uppercase;">Paid</div>
                  <div style="font-size:13.5px;font-weight:900;color:#059669;">₹${pd.toLocaleString('en-IN')}</div>
                </div>
                <div>
                  <div style="font-size:10px;color:${bal > 0 ? (window.isGuestDuesVisible?.() ? '#DC2626' : '#64748B') : '#059669'};font-weight:700;text-transform:uppercase;">${bal > 0 ? (window.isGuestDuesVisible?.() ? 'Due' : 'Due Hidden') : 'Cleared'}</div>
                  <div style="font-size:13.5px;font-weight:900;color:${bal > 0 ? (window.isGuestDuesVisible?.() ? '#DC2626' : '#94A3B8') : '#059669'};">${bal > 0 && !window.isGuestDuesVisible?.() ? '—' : '₹' + Math.max(0, Math.round(bal)).toLocaleString('en-IN')}</div>
                </div>
              </div>` : `
              <div style="background:#ECFDF5;border:1px solid #A7F3D0;border-radius:8px;padding:7px 10px;font-size:11.5px;font-weight:800;color:#065F46;display:flex;justify-content:space-between;align-items:center;">
                <span>🪪 ID Status: ${(b.id_proof_photo_paths || b.id_proof_photo_path) ? '✅ Uploaded' : '⚠️ Pending'}</span>
                <span>Assigned Property Only</span>
              </div>`}
            </div>

            ${isCaretakerRO ? `
            <!-- 🏠 CARETAKER-ONLY QUICK ACTIONS (Assigned Property Read-Only + Guest ID Proof) -->
            <div>
              <div style="font-size:10.5px;font-weight:800;color:var(--muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">
                ⚡ Caretaker Desk Actions
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <button class="btn-sm" style="background:#0F172A;color:#fff;padding:10px;font-weight:800;font-size:12px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;grid-column:span 2;" onclick="if(window.openBookingIdUploadModal) window.openBookingIdUploadModal('${b.booking_id}');">
                  🪪 View / Upload Guest ID Proof
                </button>
                <button class="btn-sm" style="background:linear-gradient(135deg, #25D366 0%, #128C7E 100%);color:#fff;padding:9px;font-weight:800;font-size:12px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;grid-column:span 2;" onclick="window.openBookingGroupWAModal('${b.booking_id}')">
                  <span>💬 Copy Check-In Alert</span>
                </button>
              </div>
            </div>` : `
            <!-- ⚡ Primary Quick Actions (UPAR) -->
            <div>
              <div style="font-size:10.5px;font-weight:800;color:var(--muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">
                ⚡ Quick Actions
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <!-- 💬 WhatsApp Group Alert Generator -->
                <button class="btn-sm" style="background:linear-gradient(135deg, #25D366 0%, #128C7E 100%);color:#fff;padding:10px;font-weight:800;font-size:12.5px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 2px 6px rgba(37,211,102,0.3);grid-column:span 2;" onclick="window.openBookingGroupWAModal('${b.booking_id}')" title="Generate &amp; Copy Caretaker / Staff WhatsApp Group Alert">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="#fff"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.79.47 3.55 1.36 5.09L2 22l5.25-1.38c1.48.8 3.13 1.23 4.79 1.23h.01c5.46 0 9.9-4.45 9.9-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2m.01 1.67c2.2 0 4.26.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23-1.48 0-2.93-.39-4.19-1.15l-.3-.17-3.12.82.83-3.04-.2-.32a8.2 8.2 0 0 1-1.26-4.37c.01-4.54 3.7-8.23 8.25-8.23M8.53 6.98c-.16 0-.43.06-.65.31s-.85.83-.85 2.02.87 2.35.99 2.51c.12.17 1.71 2.75 4.28 3.72 2.12.8 2.55.64 3.01.6.46-.05 1.5-.61 1.71-1.2.21-.59.21-1.09.15-1.19s-.23-.16-.48-.28-1.5-.74-1.73-.82c-.23-.08-.4-.12-.57.13s-.65.82-.8.99c-.15.17-.29.19-.55.06-.26-.13-1.09-.4-2.08-1.29-.77-.68-1.29-1.53-1.44-1.79-.15-.26-.02-.4.11-.53.12-.12.26-.31.4-.47.13-.16.17-.27.26-.45.09-.18.04-.34-.02-.47-.06-.13-.57-1.37-.78-1.87s-.42-.42-.57-.43z"/></svg>
                  <span>💬 WhatsApp Group Alert (Copy)</span>
                </button>
                ${canM ? `
                  <button class="btn-sm" style="background:var(--primary);color:#fff;padding:9px;font-weight:800;font-size:12px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;box-shadow:0 2px 4px rgba(58,7,30,0.2);" onclick="window.drawerEditBooking('${b.booking_id}')">
                    ✏️ Edit Booking
                  </button>
                ` : ''}
                ${canM ? `
                  <button class="btn-sm" style="background:#10B981;color:#fff;padding:9px;font-weight:800;font-size:12px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;box-shadow:0 2px 4px rgba(16,185,129,0.2);" onclick="showPaymentModal('${b.booking_id}')">
                    💳 + Add Payment
                  </button>
                ` : ''}
                <button class="btn-sm" style="background:#0F172A;color:#fff;padding:9px;font-weight:800;font-size:12px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;" onclick="window.openBookingReceiptModal('${b.booking_id}')">
                  📄 Booking Receipt
                </button>
                <button class="btn-sm" style="background:#6366F1;color:#fff;padding:9px;font-weight:800;font-size:12px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;" onclick="window.drawerDuplicateBooking('${b.booking_id}')">
                  📋 Duplicate Booking
                </button>
                <button class="btn-sm" style="background:#3A071E;color:#fff;padding:8px;font-weight:700;font-size:11.5px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;" onclick="window.openWithoutGSTInvoiceModal('${b.booking_id}')">
                  📄 Bill (No GST)
                </button>
                <button class="btn-sm" style="background:#B45309;color:#fff;padding:8px;font-weight:700;font-size:11.5px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;" onclick="window.openGSTInvoiceModal('${b.booking_id}')">
                  🧾 GST Tax Invoice
                </button>
                <button class="btn-sm" style="background:linear-gradient(135deg,#18202B 0%,#334155 100%);color:#fff;padding:9px;font-weight:800;font-size:12px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;" onclick="window.openOHSMPreCheckinModal && window.openOHSMPreCheckinModal('${b.booking_id}')">
                  🛂 Pre Check-In
                </button>
                <button class="btn-sm" style="background:linear-gradient(135deg,#5E1138 0%,#7C1D4B 100%);color:#fff;padding:9px;font-weight:800;font-size:12px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;" onclick="window.openOHSMFolioModal && window.openOHSMFolioModal('${b.booking_id}')">
                  🛎️ Folio &amp; Extras
                </button>
              </div>
            </div>

            <!-- 🏠 Stay Operations & Management (NEECHE) -->
            <div>
              <div style="font-size:10.5px;font-weight:800;color:var(--muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">
                🏠 Stay Operations
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <button class="btn-sm" style="background:#D97706;color:#fff;padding:8px;font-weight:700;font-size:11.5px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;" onclick="window.openLateCheckoutModal('${b.booking_id}')">
                  🌇 Late Check-Out
                </button>
                <button class="btn-sm" style="background:#DC2626;color:#fff;padding:8px;font-weight:700;font-size:11.5px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;" onclick="window.drawerQuickCheckout('${b.booking_id}', '${b.room_id}')">
                  ⚡ Early Check-Out
                </button>
                <button class="btn-sm" style="background:#8B5CF6;color:#fff;padding:8px;font-weight:700;font-size:11.5px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;" onclick="quickExtend('${b.booking_id}')">
                  ⏭️ Extend Stay
                </button>
                <button class="btn-sm" style="background:#0F766E;color:#fff;padding:8px;font-weight:700;font-size:11.5px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;" onclick="showSecurityDepositModal('${b.booking_id}')">
                  🛡️ Security Deposit
                </button>
                <button class="btn-sm outline" style="padding:8px;border-radius:8px;font-weight:700;font-size:11.5px;display:inline-flex;align-items:center;justify-content:center;gap:4px;" onclick="showGuestLedger('${escapeHtml(b.guest_name || '')}', '${b.booking_id}', '${b.phone || ''}', '${b.airbnb_confirmation_code || ''}')">
                  📑 Guest Ledger
                </button>
                <button class="btn-sm" style="background:#4F46E5;color:#fff;padding:8px;font-weight:700;font-size:11.5px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;" onclick="window.openMultiPropertyReceiptModal('${b.stay_group_id || b.phone || b.booking_id}')">
                  🏢 Group Receipt
                </button>
                ${canM ? `
                  <button class="btn-sm" style="background:#7C3AED;color:#fff;padding:8px;font-weight:700;font-size:11.5px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;grid-column:span 2;" onclick="if(window.showGroupBookingModal) window.showGroupBookingModal('${b.booking_id}');">
                    🎊 Group Manager
                  </button>
                ` : ''}
                ${(canM && SESSION.role !== 'caretaker') ? `
                  <button class="btn-sm" style="background:#EF4444;color:#fff;padding:8px;font-weight:700;font-size:11.5px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;grid-column:span 2;" onclick="window.drawerDeleteBooking()">
                    🗑️ Delete Booking
                  </button>
                ` : ''}
              </div>
            </div>`}

          </div>

          <!-- ==================== TAB 2: 📋 DETAILS & KHATA LEDGER ==================== -->
          <div id="sbkDrawerTabDetails" style="display:none;flex-direction:column;gap:12px;">

            <!-- Full Contact & Communication Card -->
            ${(() => {
              const altMatch = (b.notes || '').match(/\[ALT_PHONE:\s*([^\]]+)\]/i);
              const altPh = altMatch ? altMatch[1].trim() : '';
              return `
                <div style="background:#F8FAFC;border:1.5px solid var(--border);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:8px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
                    <div>
                      <div style="font-size:10.5px;color:var(--muted);font-weight:700;text-transform:uppercase;">Primary Phone</div>
                      <div style="font-size:15px;font-weight:800;color:var(--dark);">${escapeHtml(b.phone || 'No phone')}</div>
                    </div>
                    <div style="display:flex;gap:6px;align-items:center;">
                      <button class="sbk-action-btn wa" onclick="window.drawerOpenWhatsApp('${b.booking_id}', '${escapeHtml(b.phone || '')}', '${escapeHtml(b.guest_name || '')}', this)" style="height:32px;padding:0 12px;border-radius:8px;font-size:11.5px;display:inline-flex;align-items:center;gap:5px;background:#25D366;color:#fff;border:none;cursor:pointer;font-weight:700;">
                        💬 WhatsApp
                      </button>
                      ${b.phone ? `
                        <a href="tel:${b.phone}" class="sbk-action-btn call" style="width:32px;height:32px;border-radius:8px;font-size:14px;display:inline-flex;align-items:center;justify-content:center;background:#E2E8F0;text-decoration:none;">📞</a>
                      ` : ''}
                    </div>
                  </div>

                  ${altPh ? `
                    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding-top:8px;border-top:1px dashed #CBD5E1;">
                      <div>
                        <div style="font-size:10.5px;color:#4F46E5;font-weight:800;text-transform:uppercase;">📱 Alternate Phone</div>
                        <div style="font-size:14px;font-weight:800;color:#1E1B4B;">${escapeHtml(altPh)}</div>
                      </div>
                      <div style="display:flex;gap:6px;align-items:center;">
                        <button class="sbk-action-btn wa" onclick="window.drawerOpenWhatsApp('${b.booking_id}', '${escapeHtml(altPh)}', '${escapeHtml(b.guest_name || '')}', this)" style="height:30px;padding:0 10px;border-radius:8px;font-size:11px;display:inline-flex;align-items:center;gap:4px;background:#10B981;color:#fff;border:none;cursor:pointer;font-weight:700;">
                          💬 WA Alt
                        </button>
                        <a href="tel:${altPh}" class="sbk-action-btn call" style="width:30px;height:30px;border-radius:8px;font-size:13px;display:inline-flex;align-items:center;justify-content:center;background:#E2E8F0;text-decoration:none;">📞</a>
                      </div>
                    </div>
                  ` : ''}
                </div>
              `;
            })()}

            <!-- v767: WhatsApp Dispatcher cheezein Details ke andar (Message = direct chat) -->
            <div style="background:#fff;border:1.5px solid var(--border);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:8px;">
              <div style="font-size:12.5px;font-weight:800;color:var(--dark);">💬 WhatsApp Messages</div>
              <div style="font-size:11.5px;color:var(--muted);">Receipt, check-in pass, checkout reminder, review request aur group alerts yahan se bhejein.</div>
              <button type="button" onclick="if(typeof showWATemplatesMenu==='function') showWATemplatesMenu('${b.booking_id}', this)" style="height:38px;padding:0 14px;border-radius:9px;font-size:12.5px;display:inline-flex;align-items:center;justify-content:center;gap:6px;background:#3A071E;color:#fff;border:none;cursor:pointer;font-weight:800;">💬 WhatsApp Dispatcher Kholein</button>
            </div>

            <!-- Prominent Security Deposit Notification (Hidden for Caretaker) -->
            ${(() => {
              if (isCaretakerRO) return '';
              const sec = (typeof getSecurityDeposit === 'function' ? getSecurityDeposit(b) : (typeof window.getSecurityDeposit === 'function' ? window.getSecurityDeposit(b) : null)) || (b.notes && b.notes.includes('[SECURITY_DEPOSIT:') ? (() => { try { return JSON.parse(b.notes.match(/\[SECURITY_DEPOSIT:([\s\S]*?)\]/i)[1]); } catch(e){ return null; } })() : null);
              const secAmt = parseFloat(sec?.amount || b.security_deposit_amount) || 0;
              if (secAmt > 0) {
                const isHeld = (sec?.status || b.security_deposit_status) === 'collected';
                const isRef = (sec?.status || b.security_deposit_status) === 'refunded';
                return `
                  <div style="background:${isHeld ? '#FFFBEB' : (isRef ? '#F0FDF4' : '#FFFBEB')};border:1.5px solid ${isHeld ? '#B5892D' : (isRef ? '#10B981' : '#F59E0B')};border-radius:12px;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
                    <div style="display:flex;align-items:center;gap:8px;">
                      <span style="font-size:22px;">🛡️</span>
                      <div>
                        <div style="font-size:10.5px;font-weight:800;color:${isHeld ? '#3A071E' : (isRef ? '#166534' : '#92400E')};text-transform:uppercase;letter-spacing:0.5px;">Security Deposit (Refundable)</div>
                        <div style="font-size:15px;font-weight:900;color:#0F172A;">
                          ₹${secAmt.toLocaleString('en-IN')} 
                          <span style="font-size:11px;font-weight:700;padding:2px 7px;border-radius:10px;background:${isHeld ? '#FEF3C7' : (isRef ? '#DCFCE7' : '#FEF3C7')};color:${isHeld ? '#3A071E' : (isRef ? '#15803D' : '#B45309')};margin-left:4px;">
                            ${isHeld ? '✅ Deposit Held (जमा है)' : (isRef ? '🟢 Refunded' : '🟡 Pending Collection')}
                          </span>
                        </div>
                        ${sec?.mode || sec?.receivedBy ? `<div style="font-size:11px;color:#64748B;margin-top:2px;">Received via <strong>${sec.mode || 'UPI'}</strong>${sec.receivedBy ? ' by <strong>' + escapeHtml(sec.receivedBy) + '</strong>' : ''}${sec.receivedDate ? ' on ' + sec.receivedDate : ''}</div>` : ''}
                      </div>
                    </div>
                    <button type="button" class="btn-sm" style="background:${isHeld ? '#3A071E' : '#059669'};color:#fff;border:none;padding:5px 12px;font-size:11.5px;font-weight:700;border-radius:6px;cursor:pointer;" onclick="if(window.showSecurityDepositModal) showSecurityDepositModal('${b.booking_id}')">
                      🛡️ Manage Deposit
                    </button>
                  </div>
                `;
              }
              return '';
            })()}

            <!-- Stay Overview Details -->
            <div style="border:1px solid var(--border);border-radius:12px;padding:12px;">
              <div style="font-size:12.5px;font-weight:800;color:var(--dark);margin-bottom:8px;display:flex;align-items:center;gap:6px;">
                <span>🏠 Property &amp; Dates Details</span>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:12.5px;">
                <div>
                  <span style="color:var(--muted);font-size:10.5px;">Property:</span><br>
                  <strong>${escapeHtml(propLabel(b.rooms) || b.room_id)}</strong>
                </div>
                <div>
                  <span style="color:var(--muted);font-size:10.5px;">Channel:</span><br>
                  <span class="channel-badge ${bSrc ? bSrc.badgeClass : (isOnline ? 'channel-airbnb' : 'channel-direct')}" style="margin-top:2px;">
                    ${bSrc ? bSrc.badge : (isOnline ? 'Airbnb' : 'Direct Booking')}
                  </span>
                </div>
                <div>
                  <span style="color:var(--muted);font-size:10.5px;">Check-In:</span><br>
                  <strong>${b.check_in || '-'} ${b.check_in_time ? `(${b.check_in_time})` : ''}</strong>
                </div>
                <div>
                  <span style="color:var(--muted);font-size:10.5px;">Check-Out:</span><br>
                  <strong>${b.check_out || '-'} ${b.check_out_time ? `(${b.check_out_time})` : ''}</strong>
                </div>
                <div>
                  <span style="color:var(--muted);font-size:10.5px;">Guests:</span><br>
                  <div style="display:flex;align-items:center;gap:6px;margin-top:2px;">
                    <strong style="color:var(--dark);font-size:13.5px;">👥 ${b.guests || 1} Guests</strong>
                    ${canM ? `<button type="button" class="btn-sm" onclick="window.quickEditGuestCount('${b.booking_id}', ${b.guests || 1})" style="padding:2px 6px;font-size:10.5px;background:#EEF2F6;border:1px solid #CBD5E1;border-radius:6px;cursor:pointer;font-weight:700;" title="Change number of guests">✏️ Change</button>` : ''}
                  </div>
                </div>
                <div>
                  <span style="color:var(--muted);font-size:10.5px;">Duration:</span><br>
                  <strong>${b.check_in && b.check_out ? (b.check_in === b.check_out ? '⚡ Day Use (1 Day)' : (calcNights(b.check_in, b.check_out) + ' Nights')) : '-'}</strong>
                </div>
              </div>

              ${(b.check_in && b.check_out && b.check_in === b.check_out) ? `
                <div style="margin-top:8px;background:#F5F3FF;border:1px solid #DDD6FE;border-radius:8px;padding:6px 10px;font-size:11.5px;color:#6D28D9;font-weight:700;">
                  ⚡ Day-Use Stay: Check-in ${(b.check_in_time || '09:30 AM')} → Check-out ${(b.check_out_time || '04:30 PM')}
                </div>
              ` : ''}
              ${(b.check_in !== b.check_out && b.check_in_time && b.check_in_time < '12:00') ? `
                <div style="margin-top:8px;background:#FFFBEB;border:1px solid #FDE68A;border-radius:8px;padding:6px 10px;font-size:11.5px;color:#3A071E;font-weight:700;">
                  🌅 Early Check-In Arrival: ${(b.check_in_time)}
                </div>
              ` : ''}
              ${(b.check_in !== b.check_out && b.check_out_time && b.check_out_time > '12:00') ? `
                <div style="margin-top:8px;background:#FEF3C7;border:1px solid #FDE68A;border-radius:8px;padding:6px 10px;font-size:11.5px;color:#92400E;font-weight:700;">
                  🌇 Late Check-Out Departure: ${(b.check_out_time)}
                </div>
              ` : ''}

              <div style="margin-top:8px;padding:6px 10px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;">
                <div style="font-size:11.5px;color:#334155;">
                  <span style="color:var(--muted);font-size:10px;">Booked By:</span><br>
                  <strong style="color:var(--dark);">👤 ${escapeHtml(b.booked_by || window._userNameCache?.[b.created_by] || 'Admin / Staff')}</strong>
                </div>
                <div style="font-size:11.5px;color:#334155;text-align:right;">
                  <span style="color:var(--muted);font-size:10px;">Booking Timestamp:</span><br>
                  <strong style="color:var(--dark);">🕒 ${window.formatDateTimeStamp ? window.formatDateTimeStamp(window.getBookingTimestamp ? window.getBookingTimestamp(b) : (b.created_at || '')) : 'N/A'}</strong>
                </div>
              </div>

              ${(() => {
                const displayNotes = typeof cleanNotesForDisplay === 'function' ? cleanNotesForDisplay(b.notes) : (b.notes || '').replace(/\[SECURITY_DEPOSIT:[\s\S]*?\]/gi, '').trim();
                return displayNotes ? `
                  <div style="margin-top:10px;padding-top:8px;border-top:1px dashed var(--border);font-size:12px;color:var(--text-secondary);">
                    <strong>Notes:</strong> ${escapeHtml(displayNotes)}
                  </div>
                ` : '';
              })()}
            </div>

            ${!isCaretakerRO ? `
            <!-- Financial Breakdown & Payment Ledger History -->
            <div style="border:1px solid var(--border);border-radius:12px;padding:12px;">
              <div style="font-size:12.5px;font-weight:800;color:var(--dark);margin-bottom:8px;">💰 Payment Ledger History</div>

              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;text-align:center;background:#F8FAFC;padding:8px;border-radius:8px;margin-bottom:10px;">
                <div>
                  <span style="font-size:10px;color:var(--muted);">Total Bill</span><br>
                  <strong style="font-size:13.5px;">${(isOnline && tot === 0) ? '<span style="color:#B45309;font-size:11.5px;">⏳ Pending</span>' : `₹${tot.toLocaleString('en-IN')}`}</strong>
                </div>
                <div>
                  <span style="font-size:10px;color:var(--muted);">Total Paid</span><br>
                  <strong style="font-size:13.5px;color:#059669;">${(isOnline && tot === 0 && pd === 0) ? '<span style="color:#4F46E5;font-size:11.5px;">Via Channel</span>' : `₹${pd.toLocaleString('en-IN')}`}</strong>
                </div>
                <div>
                  <span style="font-size:10px;color:var(--muted);">${bal > 0 && !window.isGuestDuesVisible?.() ? 'Dues Hidden' : 'Balance Due'}</span><br>
                  <strong style="font-size:13.5px;color:${bal > 0 ? (window.isGuestDuesVisible?.() ? '#DC2626' : '#94A3B8') : '#059669'};">${bal > 0 && !window.isGuestDuesVisible?.() ? '—' : '₹' + Math.max(0, Math.round(bal)).toLocaleString('en-IN')}</strong>
                </div>
              </div>

              ${(payments && payments.length > 0) ? `
                <div style="font-size:11.5px;">
                  <div style="font-weight:700;color:var(--muted);margin-bottom:6px;font-size:10.5px;text-transform:uppercase;letter-spacing:0.5px;">Payment Audit &amp; Transactions:</div>
                  <div style="display:flex;flex-direction:column;gap:6px;">
                  ${payments.map(p => {
                    const timeStr = window.formatDateTimeStamp ? window.formatDateTimeStamp(p.paid_at || p.created_at || p.payment_date, { withSeconds: true }) : (p.payment_date || '');
                    const loggedBy = window._userNameCache?.[p.created_by] || (p.created_by ? 'Staff' : 'System');
                    const isOD = (p.received_by || '').includes('OD') || (p.received_by || '').includes('UHHS');
                    return `
                      <div style="background:#F8FAFC;border:1px solid var(--border-light);border-radius:8px;padding:8px 10px;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                        <div style="flex:1;">
                          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                            <span style="font-weight:800;font-size:13px;color:var(--dark);">₹${(p.amount || 0).toLocaleString('en-IN')}</span>
                            <span style="font-size:10.5px;font-weight:600;padding:1px 6px;border-radius:4px;background:#E2E8F0;color:#334155;">via ${escapeHtml(p.payment_mode || 'Payment')}</span>
                            <span style="font-size:10.5px;font-weight:700;padding:1px 6px;border-radius:4px;background:${isOD ? '#FFFBEB' : '#ECFDF5'};color:${isOD ? '#3A071E' : '#047857'};border:1px solid ${isOD ? '#FDE68A' : '#A7F3D0'};">
                              ${isOD ? '🏦' : '💰'} Recd: ${escapeHtml(p.received_by || 'Staff')}
                            </span>
                          </div>
                          <div style="color:#64748B;font-size:10.5px;margin-top:4px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                            <span>🕒 <strong>${timeStr}</strong></span>
                            <span style="background:#FEF3C7;color:#92400E;padding:1px 5px;border-radius:4px;font-weight:600;">✍️ ${escapeHtml(loggedBy)}</span>
                            ${p.verification_status === 'pending' ? '<span class="badge yellow" style="font-size:9px;padding:1px 5px;">🟡 Verification Pending</span>' : ''}
                          </div>
                          ${p.notes ? `<div style="font-size:10.5px;color:#64748B;margin-top:2px;font-style:italic;">"${escapeHtml(p.notes)}"</div>` : ''}
                        </div>
                        ${canM ? `
                          <div style="display:flex;align-items:center;gap:4px;">
                            <button type="button" class="btn-sm" onclick="if(window.editPayment) window.editPayment(${p.id}, '${escapeHtml(b.booking_id)}'); else if(typeof editPayment==='function') editPayment(${p.id}, '${escapeHtml(b.booking_id)}');" style="background:#FFFFFF;border:1px solid #CBD5E1;padding:3px 7px;font-size:10.5px;border-radius:6px;cursor:pointer;font-weight:600;">
                              ✏️
                            </button>
                            ${canD ? `
                              <button type="button" class="btn-sm" onclick="if(window.delPayment) window.delPayment(${p.id}, '${escapeHtml(b.booking_id)}'); else if(typeof delPayment==='function') delPayment(${p.id}, '${escapeHtml(b.booking_id)}');" style="background:#FEF2F2;border:1px solid #FECACA;color:#DC2626;padding:3px 7px;font-size:10.5px;border-radius:6px;cursor:pointer;font-weight:700;">
                                🗑️
                              </button>
                            ` : ''}
                          </div>
                        ` : ''}
                      </div>
                    `;
                  }).join('')}
                  </div>
                </div>
              ` : '<div style="font-size:11.5px;color:var(--muted);text-align:center;padding:6px 0;">No individual payments recorded yet.</div>'}
            </div>` : ''}

          </div>

        </div>
        ${b.phone ? `
        <div class="sbk-clean-actions">
          <button type="button" class="sbk-clean-msg" onclick="window.drawerOpenWhatsApp('${b.booking_id}', '${escapeHtml(b.phone || '')}', '${escapeHtml(b.guest_name || '')}', this)">Message</button>
          <a class="sbk-clean-call" href="tel:${escapeHtml(b.phone)}">Call</a>
        </div>` : ''}
      </div>
    </div>
  `;
};

window.switchDrawerTab = function(tabName) {
  const tActions = document.getElementById('sbkDrawerTabActions');
  const tDetails = document.getElementById('sbkDrawerTabDetails');
  const bActions = document.getElementById('sbkTabBtnActions');
  const bDetails = document.getElementById('sbkTabBtnDetails');

  if (tabName === 'details') {
    if (tActions) tActions.style.display = 'none';
    if (tDetails) tDetails.style.display = 'flex';
    if (bActions) {
      bActions.style.background = 'transparent';
      bActions.style.color = '#475569';
      bActions.style.boxShadow = 'none';
      bActions.classList.remove('active');
    }
    if (bDetails) {
      bDetails.style.background = '#0F172A';
      bDetails.style.color = '#fff';
      bDetails.style.boxShadow = '0 2px 4px rgba(0,0,0,0.1)';
      bDetails.classList.add('active');
    }
  } else {
    if (tActions) tActions.style.display = 'flex';
    if (tDetails) tDetails.style.display = 'none';
    if (bActions) {
      bActions.style.background = '#0F172A';
      bActions.style.color = '#fff';
      bActions.style.boxShadow = '0 2px 4px rgba(0,0,0,0.1)';
      bActions.classList.add('active');
    }
    if (bDetails) {
      bDetails.style.background = 'transparent';
      bDetails.style.color = '#475569';
      bDetails.style.boxShadow = 'none';
      bDetails.classList.remove('active');
    }
  }
};

window.drawerEditBooking = function(bookingId) {
  if (document.getElementById('rateAuditModalOverlay')) {
    if (typeof window.captureRateAuditReturnContext === 'function') {
      window.captureRateAuditReturnContext(bookingId);
    }
    document.getElementById('rateAuditModalOverlay')?.remove();
  }
  window.closeBookingDrawer();
  if (typeof window.editBooking === 'function') {
    window.editBooking(bookingId);
  } else if (typeof editBooking === 'function') {
    editBooking(bookingId);
  } else {
    alert('Edit booking function is unavailable.');
  }
};

window.drawerDuplicateBooking = function(bookingId) {
  window.closeBookingDrawer();
  if (typeof window.duplicateBooking === 'function') {
    window.duplicateBooking(bookingId);
  } else {
    alert('Duplicate booking function is unavailable.');
  }
};

window.generateBookingWAMessage = function(b, paymentsList) {
  if (!b) return '';
  let nights = 1;
  if (b.check_in && b.check_out) {
    if (typeof window.calcNights === 'function') {
      nights = window.calcNights(b.check_in, b.check_out);
    } else {
      try {
        const d1 = new Date(b.check_in);
        const d2 = new Date(b.check_out);
        const diff = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
        nights = diff > 0 ? diff : 1;
      } catch(e) { nights = 1; }
    }
  }

  const tot = Number(b.total_amount) || 0;
  let pd = (window._sbkState?.cachedPaidMap || {})[b.booking_id];
  if (pd === undefined) {
    if (paymentsList && Array.isArray(paymentsList)) {
      pd = paymentsList.filter(p => p.verification_status !== 'rejected').reduce((s, p) => s + (Number(p.amount) || 0), 0);
    } else if (b.advance !== undefined && b.advance !== null) {
      pd = Number(b.advance) || 0;
    } else {
      pd = 0;
    }
  }
  const due = Math.max(0, tot - pd);

  // Property label: Black Beauty (FLAT102)
  const nick = b.rooms?.nickname || '';
  const unit = b.rooms?.unit_no || '';
  let propTitle = '';
  if (nick && unit) propTitle = `${nick} (${unit})`;
  else propTitle = nick || unit || (typeof window.propLabel === 'function' ? window.propLabel(b.rooms) : '') || b.room_id || 'Property';

  let rate = b.rooms?.rent_per_night;
  if (!rate && window._sbkState?.rooms) {
    const rObj = window._sbkState.rooms.find(r => r.room_id === b.room_id);
    if (rObj?.rent_per_night) rate = rObj.rent_per_night;
  }
  if (!rate && window.rooms) {
    const rObj = window.rooms.find(r => r.room_id === b.room_id);
    if (rObj?.rent_per_night) rate = rObj.rent_per_night;
  }
  if (!rate && nights > 0 && tot > 0) {
    rate = Math.round(tot / nights);
  }
  const propDisplay = rate ? `${propTitle} (₹${rate}/night)` : propTitle;

  // Guest name & phone
  const guest = (b.guest_name || 'Guest').trim();
  const rawPhone = (b.phone || '').trim();
  const digits = rawPhone.replace(/[^0-9]/g, '');
  const phoneDisplay = digits.length >= 10 ? digits.slice(-10) : (rawPhone || 'N/A');

  // Dates formatting: 23 Nov 2026
  const fmtD = (dt) => {
    if (!dt) return '';
    try {
      const parts = dt.split('-');
      if (parts.length === 3) {
        const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        const day = parseInt(parts[2], 10);
        const mIdx = parseInt(parts[1], 10) - 1;
        const yr = parts[0];
        if (mIdx >= 0 && mIdx < 12) {
          return `${day} ${months[mIdx]} ${yr}`;
        }
      }
      const d = new Date(dt.includes('T') ? dt : dt + 'T00:00:00');
      return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch(e) { return dt; }
  };

  const inTime = b.check_in_time || '14:00';
  const outTime = b.check_out_time || '11:00';
  const isSameDay = Boolean(b.check_in && b.check_out && String(b.check_in).slice(0, 10) === String(b.check_out).slice(0, 10));
  const durationStr = isSameDay ? `Same-Day Stay (${inTime} - ${outTime})` : `${Math.max(1, nights)} Night${nights > 1 ? 's' : ''}`;

  const isOnline = b.booking_mode === 'Online-Airbnb' || !!b.airbnb_confirmation_code;
  let source = b.booking_mode || (isOnline ? 'Online-Airbnb' : 'Offline');
  if (source === 'Online-Airbnb') source = 'Airbnb';

  return `🛎️ *NEW BOOKING CONFIRMED — 📒BOOKING DATA*
━━━━━━━━━━━━━━━━━━
🏠 *Property:* ${propDisplay}
👤 *Guest:* ${guest}
📞 *Phone:* ${phoneDisplay}
📅 *Check-in:* ${fmtD(b.check_in)} (${inTime})
📅 *Check-out:* ${fmtD(b.check_out)} (${outTime})
🌙 *Duration:* ${durationStr}
💰 *Total:* ₹${tot.toLocaleString('en-IN')} | Paid: ₹${pd.toLocaleString('en-IN')} | Due: ₹${due.toLocaleString('en-IN')}
🌐 *Source:* ${source}
━━━━━━━━━━━━━━━━━━
Caretaker: Please prepare property.`;
};

window.openBookingGroupWAModal = async function(bookingId) {
  if (!bookingId) return;
  let b = (window._currentDrawerBooking && String(window._currentDrawerBooking.booking_id) === String(bookingId))
    ? window._currentDrawerBooking
    : (window._sbkState?.cachedBookings || []).find(x => String(x.booking_id) === String(bookingId));

  if (!b) {
    try {
      const res = await sb.from('guest_register')
        .select('*, rooms(nickname, unit_no, property_name, rent_per_night)')
        .eq('booking_id', bookingId)
        .maybeSingle();
      b = res.data;
    } catch(e) {}
  }
  if (!b) {
    alert('Booking details could not be loaded.');
    return;
  }

  // Fetch payments if not cached
  let payments = null;
  if ((window._sbkState?.cachedPaidMap || {})[b.booking_id] === undefined) {
    try {
      const { data } = await sb.from('payment_history').select('*').eq('booking_id', bookingId);
      payments = data;
    } catch(e) {}
  }

  const msgText = window.generateBookingWAMessage(b, payments);

  const existing = document.getElementById('bookingGroupWAModalOverlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'bookingGroupWAModalOverlay';
  overlay.className = 'modal-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.65);backdrop-filter:blur(3px);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;animation:fadeIn 0.15s ease-out;';

  overlay.innerHTML = `
    <div style="background:#fff;border-radius:16px;max-width:520px;width:100%;box-shadow:0 20px 40px rgba(0,0,0,0.25);overflow:hidden;border:1px solid #E2E8F0;display:flex;flex-direction:column;max-height:90vh;">
      <div style="background:linear-gradient(135deg, #25D366 0%, #128C7E 100%);color:#fff;padding:16px 20px;display:flex;align-items:center;justify-content:space-between;">
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="font-size:22px;">💬</span>
          <div>
            <h3 style="margin:0;font-size:16px;font-weight:800;color:#fff;">WhatsApp Group Booking Alert</h3>
            <div style="font-size:11.5px;color:rgba(255,255,255,0.9);margin-top:2px;">Caretaker &amp; Staff Confirmation Message</div>
          </div>
        </div>
        <button type="button" onclick="document.getElementById('bookingGroupWAModalOverlay').remove()" style="background:rgba(255,255,255,0.2);border:none;color:#fff;width:32px;height:32px;border-radius:50%;font-size:18px;cursor:pointer;display:flex;align-items:center;justify-content:center;line-height:1;">&times;</button>
      </div>

      <div style="padding:18px 20px;overflow-y:auto;flex:1;">
        <div style="font-size:12.5px;color:#475569;margin-bottom:12px;line-height:1.4;">
          Yeh message formatted hai. <strong>Copy Message</strong> pe click karke WhatsApp group me paste karein ya direct WhatsApp open karein:
        </div>

        <div style="position:relative;">
          <textarea id="waGroupAlertTextarea" readonly style="width:100%;height:270px;background:#F0FDF4;border:1.5px solid #86EFAC;border-radius:12px;padding:14px;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:13px;line-height:1.55;color:#0F172A;resize:none;outline:none;box-sizing:border-box;white-space:pre-wrap;box-shadow:inset 0 2px 4px rgba(0,0,0,0.03);">${escapeHtml(msgText)}</textarea>
        </div>

        <div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap;">
          <button id="waCopyAlertBtn" type="button" onclick="window.copyBookingWAMessage(this)" style="flex:1;min-width:180px;background:linear-gradient(135deg, #25D366 0%, #128C7E 100%);color:#fff;border:none;padding:12px 18px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;box-shadow:0 4px 12px rgba(37,211,102,0.35);transition:all 0.15s ease;">
            <span>📋</span>
            <span id="waCopyBtnLabel">Copy Message</span>
          </button>
          
          <a id="waDirectSendLink" href="https://api.whatsapp.com/send?text=${encodeURIComponent(msgText)}" target="_blank" rel="noopener noreferrer" style="background:#0F172A;color:#fff;border:none;padding:12px 18px;border-radius:10px;font-weight:700;font-size:13.5px;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;">
            <span>📲</span>
            <span>Open WhatsApp</span>
          </a>
        </div>
      </div>

      <div style="background:#F8FAFC;padding:12px 20px;border-top:1px solid #E2E8F0;display:flex;justify-content:flex-end;">
        <button type="button" onclick="document.getElementById('bookingGroupWAModalOverlay').remove()" style="background:#E2E8F0;border:none;color:#334155;padding:8px 16px;border-radius:8px;font-weight:700;font-size:12.5px;cursor:pointer;">Close</button>
      </div>
    </div>
  `;

  overlay.onclick = (e) => {
    if (e.target === overlay) overlay.remove();
  };

  document.body.appendChild(overlay);
};

window.copyBookingWAMessage = function(btn) {
  const ta = document.getElementById('waGroupAlertTextarea');
  if (!ta) return;
  const text = ta.value;

  const onSuccess = () => {
    const lbl = document.getElementById('waCopyBtnLabel');
    if (lbl) lbl.textContent = '✅ Copied to Clipboard!';
    if (btn) btn.style.background = '#059669';
    if (window.fsn && fsn.success) {
      fsn.success('Copied!', 'Booking message copied to clipboard. Paste into your WhatsApp group.');
    }
    setTimeout(() => {
      if (lbl) lbl.textContent = 'Copy Message';
      if (btn) btn.style.background = 'linear-gradient(135deg, #25D366 0%, #128C7E 100%)';
    }, 2500);
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(onSuccess).catch(() => {
      ta.select();
      document.execCommand('copy');
      onSuccess();
    });
  } else {
    ta.select();
    document.execCommand('copy');
    onSuccess();
  }
};

window.drawerMarkReview = async function(bookingId, guestName) {
  if (!bookingId) return;
  if (!confirm(`Mark 5-Star Review received on Airbnb for "${guestName || 'this guest'}"?`)) return;

  const { error } = await sb.from('guest_register').update({
    client_rating: 5,
    rating_notes: '⭐ 5-Star Review Verified on Airbnb',
    rated_at: new Date().toISOString()
  }).eq('booking_id', bookingId);

  if (error) {
    alert('Failed to mark review: ' + error.message);
    return;
  }

  if (typeof window.saveReviewFollowupRecord === 'function') {
    await window.saveReviewFollowupRecord(bookingId, {
      status: 'review_received',
      rating: 5,
      notes: 'Review confirmed and verified on Airbnb',
      reviewReceivedAt: new Date().toISOString()
    });
  }

  if (window.fsn?.success) fsn.success('Review Verified', '⭐ 5-Star Review marked and updated live!');
  if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
  if (typeof window.openBookingDrawer === 'function') window.openBookingDrawer(bookingId);
};

window.quickEditGuestCount = async function(bookingId, currentGuests) {
  const currentVal = parseInt(currentGuests, 10) || 1;
  const rawInput = prompt('👥 Enter updated number of guests for this booking:', currentVal);
  if (rawInput === null) return;
  const newCount = parseInt(rawInput, 10);
  if (isNaN(newCount) || newCount < 1 || newCount > 50) {
    if (typeof fsn !== 'undefined' && fsn.error) {
      fsn.error('Invalid Guest Count', 'Please enter a valid number of guests between 1 and 50.');
    } else {
      alert('Please enter a valid number of guests between 1 and 50.');
    }
    return;
  }

  try {
    if (typeof fsn !== 'undefined' && fsn.info) {
      fsn.info('Updating...', 'Saving new guest count...');
    }

    const { error } = await sb.from('guest_register').update({ guests: newCount }).eq('booking_id', bookingId);
    if (error) throw error;

    // Update in memory caches
    if (window._sbkState && window._sbkState.cachedBookings) {
      const bk = window._sbkState.cachedBookings.find(x => x.booking_id === bookingId);
      if (bk) { bk.guests = newCount; bk.adults = newCount; }
    }
    if (window._cachedBookings) {
      const bk = window._cachedBookings.find(x => x.booking_id === bookingId);
      if (bk) { bk.guests = newCount; bk.adults = newCount; }
    }
    if (window._allBookings) {
      const bk = window._allBookings.find(x => x.booking_id === bookingId);
      if (bk) { bk.guests = newCount; bk.adults = newCount; }
    }
    if (window._currentDrawerBooking && window._currentDrawerBooking.booking_id === bookingId) {
      window._currentDrawerBooking.guests = newCount;
      window._currentDrawerBooking.adults = newCount;
    }

    if (typeof fsn !== 'undefined' && fsn.success) {
      fsn.success('Guests Updated', `✅ Guest count updated to ${newCount} guests!`);
    }

    // Refresh drawer
    window.openBookingDrawer(bookingId);

    // Refresh smart booking list/cards
    if (typeof window.renderSmartManageBookings === 'function') {
      window.renderSmartManageBookings();
    }
  } catch (err) {
    console.error('Failed to update guest count:', err);
    if (typeof fsn !== 'undefined' && fsn.error) {
      fsn.error('Update Failed', err.message || 'Could not update guest count.');
    } else {
      alert('Failed to update guests: ' + (err.message || 'Error'));
    }
  }
};

window.drawerDeleteBooking = async function() {
  if (window.SESSION?.role === 'caretaker') {
    if (window.fsn) fsn.error('Permission Denied', '⚠️ Caretakers are not allowed to delete bookings.');
    else alert('Permission Denied: Caretakers are not allowed to delete bookings.');
    return;
  }
  const b = window._currentDrawerBooking;
  if (!b) return;
  const bookingId = b.booking_id;
  const guestName = b.guest_name || 'Guest';
  const roomId = b.room_id || '';

  const fn = window.delBooking || window.deleteBooking || (typeof delBooking === 'function' ? delBooking : null);
  if (typeof fn === 'function') {
    window.closeBookingDrawer();
    await fn(bookingId, guestName, roomId);
    if (typeof window.renderSmartManageBookings === 'function') {
      await window.renderSmartManageBookings(true);
    } else if (typeof window.renderManageBookings === 'function') {
      window.renderManageBookings();
    }
  } else {
    alert('Delete booking function is unavailable.');
  }
};

// v767: Message = sirf direct WhatsApp chat guest ke saath.
// Dispatcher (receipt/pass/reminder/review/alert) Details tab ke andar hai.
window.drawerOpenWhatsApp = async function(bookingId, phone, guestName, btn) {
  if (phone && phone.trim()) {
    window.sendWhatsAppToGuest(phone, guestName, bookingId);
    return;
  }
  // Phone is missing
  const entered = prompt(`Guest "${guestName || 'Guest'}" ka phone number enter karein WhatsApp send karne ke liye:`, '');
  if (!entered || !entered.trim()) return;
  const clean = entered.replace(/[^0-9]/g, '');
  if (clean.length < 10) {
    alert('Kripya valid 10-digit mobile number enter karein.');
    return;
  }
  try {
    if (window.sb) {
      await window.sb.from('guest_register').update({ phone: clean }).eq('booking_id', bookingId);
      if (window.fsn?.success) window.fsn.success('Saved', 'Phone number updated successfully');
      if (typeof window.syncBookingEditRealtime === 'function') {
        window.syncBookingEditRealtime(bookingId, { phone: clean }, { phone: '' }, [`Phone: - -> ${clean}`], { resendGroupUpdate: true }).catch(() => {});
      } else {
        const hdrs = (typeof window.getCrmBearerHeaders === 'function')
          ? await window.getCrmBearerHeaders({ 'Content-Type': 'application/json' })
          : { 'Content-Type': 'application/json' };
        fetch('https://tuhh-gw.103-169-176-42.sslip.io/api/booking-updated', {
          method: 'POST',
          headers: hdrs,
          body: JSON.stringify({ booking_id: bookingId, changes: [`Phone: - -> ${clean}`], phoneNewlyUpdated: true })
        }).catch(() => {});
      }
    }
  } catch (e) {
    console.warn('Could not update phone in db:', e);
  }
  window.sendWhatsAppToGuest(clean, guestName, bookingId);
};

window.closeBookingDrawer = function() {
  const container = document.getElementById('sbkDrawerContainer');
  if (container) container.innerHTML = '';
  window._currentDrawerBooking = null;
  window._currentDrawerBookingId = null;
  if (window._sbkState) window._sbkState.drawerBookingId = null;
  const auditOv = document.getElementById('rateAuditModalOverlay');
  if (auditOv) {
    if (auditOv.dataset.hiddenByDrawer === '1') {
      delete auditOv.dataset.hiddenByDrawer;
      auditOv.style.display = 'flex';
    }
    if (window._rateAuditDirtyWhileOpen && typeof window.refreshRateAuditModalIfOpen === 'function') {
      window.refreshRateAuditModalIfOpen();
    }
  }
};

// =====================================================================
// 5. LIVE CONTROLS & EVENT HANDLERS
// =====================================================================
// =====================================================================
// 5. LIVE CONTROLS & EVENT HANDLERS (Instant In-Memory Performance)
// =====================================================================
window.renderSmartBookingsResultsOnly = function() {
  const container = document.getElementById('sbkReservationsContainer');
  if (!container || !window._sbkState.cachedBookings?.length) {
    return renderSmartManageBookings(false);
  }

  const all = window._sbkState.cachedBookings || [];
  const rooms = window._sbkState.cachedRooms || [];
  const paidMap = window._sbkState.cachedPaidMap || window._bkPaidMap || {};
  const today = window.getHotelToday ? window.getHotelToday() : new Date(Date.now() - 11 * 3600 * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const canM = ['owner','admin','manager','moderator','developer','caretaker'].includes(SESSION.role);
  const tab = window._sbkState.activeTab || 'today';
  const sq = (window._sbkState.searchQuery || '').trim().toLowerCase();

  // Fast in-memory compute (1-2ms)
  const filtered = window.computeFilteredBookings(all, paidMap, today);
  const count = filtered.length;

  // Update clear button visibility
  const clearBtn = document.getElementById('sbkClearBtn');
  if (clearBtn) clearBtn.style.display = sq ? 'inline-block' : 'none';

  // Update hero title
  const heading = document.getElementById('sbkHeroHeading');
  if (heading) heading.innerText = window.getSbkHeroTitle(count, sq, tab);

  // Update subheading
  const subHeading = document.getElementById('sbkHeroSubheading');
  if (subHeading) {
    if (tab === 'today' && !sq) {
      let activeBookings = (all || []).filter(b => !b.is_cancelled && b.verification_status !== 'rejected' && !window.isPendingSbkBooking(b));
      const curProp = window._sbkState.propertyFilter || (typeof window.getGlobalSelectedProperty === 'function' ? window.getGlobalSelectedProperty() : '');
      if (curProp) {
        activeBookings = activeBookings.filter(b => b.room_id === curProp);
      }
      const arrivalsCount = activeBookings.filter(b => b.check_in === today).length;
      const departuresCount = activeBookings.filter(b => b.check_out === today && b.checkout_confirmed !== false).length;
      const inHouseCount = activeBookings.filter(b => b.check_in < today && (b.check_out > today || (!b.check_out && b.checkout_confirmed === false))).length;
      subHeading.innerHTML = `
        <div style="font-size:12.5px;color:#64748B;margin-top:3px;font-weight:500;">
          ${departuresCount} check-out${departuresCount === 1 ? '' : 's'} • ${arrivalsCount} check-in${arrivalsCount === 1 ? '' : 's'} • ${inHouseCount} in-house
        </div>`;
    } else {
      subHeading.innerHTML = '';
    }
  }

  // Update view mode buttons state in case view changed
  document.querySelectorAll('.airbnb-view-btn').forEach(btn => {
    const isTarget = btn.getAttribute('onclick')?.includes(window._sbkState.viewMode);
    if (isTarget) btn.classList.add('active');
    else btn.classList.remove('active');
  });

  // Render view content instantly
  let contentHtml = '';
  if (tab === 'today' && !sq) {
    contentHtml += renderAirbnbFollowupsHtml(all, paidMap, canM, today);
  }

  if (filtered.length === 0) {
    const upcomingCount = (all || []).filter(b => !b.is_cancelled && b.verification_status !== 'rejected' && !window.isPendingSbkBooking(b) && b.check_in > today).length;
    contentHtml += `
      <div style="background:#ffffff;border:1px solid #E2E8F0;border-radius:16px;text-align:center;padding:50px 20px;max-width:560px;margin:0 auto;">
        <div style="font-size:36px;margin-bottom:12px;">🏡</div>
        <div style="font-size:17px;font-weight:800;color:#0F172A;">No reservations found</div>
        <div style="font-size:13px;color:#64748B;margin-top:4px;">
          ${sq ? `No reservations matched "${escapeHtml(sq)}".` : (tab === 'today' ? 'There are no check-ins, check-outs, or stays scheduled for today.' : 'No reservations matched your current filter or search criteria.')}
        </div>
        <div style="display:flex;gap:8px;justify-content:center;margin-top:16px;flex-wrap:wrap;">
          ${tab === 'today' && !sq ? `
            <button class="btn-sm" style="background:#222222;color:#fff;border-radius:20px;font-weight:700;padding:7px 18px;border:none;" onclick="window.setBookingTab('upcoming')">
              View Upcoming (${upcomingCount})
            </button>
          ` : ''}
          <button class="btn-sm outline" style="border-radius:20px;font-weight:700;padding:7px 18px;" onclick="${sq ? 'window.clearSearch()' : 'window.resetBookingFilters()'}">
            ${sq ? 'Clear Search' : 'Clear Filters'}
          </button>
        </div>
      </div>`;
  } else if (window._sbkState.viewMode === 'table') {
    contentHtml += renderBookingTableHtml(filtered, paidMap, canM, today);
  } else if (window._sbkState.viewMode === 'cards') {
    contentHtml += renderBookingCardsHtml(filtered, paidMap, canM, today);
  } else {
    contentHtml += renderAirbnbReservationsHtml(filtered, paidMap, canM, today);
  }

  container.innerHTML = contentHtml;
};

window.setBookingTab = function(tab) {
  if (tab === 'calendar') {
    return navigate('calendar');
  }
  if (tab === 'approvals' || tab === 'pending') {
    return navigate('pendingApprovals');
  }
  window._sbkState.activeTab = tab;
  // If user clicks a tab while a search query was active, clear search so they view tab's reservations cleanly
  if (window._sbkState.searchQuery) {
    window._sbkState.searchQuery = '';
    if (window.SESSION) window.SESSION.bookingSearch = '';
    const input = document.getElementById('sbkLiveSearch');
    if (input) input.value = '';
    const clearBtn = document.getElementById('sbkClearBtn');
    if (clearBtn) clearBtn.style.display = 'none';
  }
  renderSmartManageBookings(false);
  setTimeout(() => {
    const activePill = document.querySelector('.airbnb-pill.active');
    if (activePill) {
      activePill.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, 40);
};

window.scrollToSection = function(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

window.toggleFollowupsExpanded = function() {
  window._sbkState.expandFollowups = !window._sbkState.expandFollowups;
  window.renderSmartBookingsResultsOnly();
};

let _sbkDebounceTimer = null;
window.handleSearchInput = function(val) {
  clearTimeout(_sbkDebounceTimer);
  _sbkDebounceTimer = setTimeout(() => {
    const q = (val || '').trim();
    window._sbkState.searchQuery = q;
    if (window.SESSION) window.SESSION.bookingSearch = q;
    window.renderSmartBookingsResultsOnly();
  }, 120);
};

window.handleManualSearch = function() {
  clearTimeout(_sbkDebounceTimer);
  const input = document.getElementById('sbkLiveSearch');
  const val = input ? input.value.trim() : '';
  window._sbkState.searchQuery = val;
  if (window.SESSION) window.SESSION.bookingSearch = val;
  window.renderSmartBookingsResultsOnly();
};

window.clearSearch = function() {
  clearTimeout(_sbkDebounceTimer);
  const input = document.getElementById('sbkLiveSearch');
  if (input) input.value = '';
  window._sbkState.searchQuery = '';
  if (window.SESSION) window.SESSION.bookingSearch = '';
  window.renderSmartBookingsResultsOnly();
};

window.handlePropertyFilter = function(propId) {
  window._sbkState.propertyFilter = propId;
  window.renderSmartBookingsResultsOnly();
};

window.toggleAirbnbFilter = function() {
  window._sbkState.showFilters = !window._sbkState.showFilters;
  renderSmartManageBookings(false);
};

window.handleChannelFilter = function(val) {
  window._sbkState.channelFilter = val;
  window.renderSmartBookingsResultsOnly();
};

window.handlePaymentFilter = function(val) {
  window._sbkState.paymentFilter = val;
  window.renderSmartBookingsResultsOnly();
};

window.toggleViewMode = function() {
  window._sbkState.viewMode = 'airbnb';
};

window.resetBookingFilters = function() {
  window._sbkState.activeTab = 'today';
  window._sbkState.searchQuery = '';
  window._sbkState.propertyFilter = '';
  window._sbkState.channelFilter = '';
  window._sbkState.paymentFilter = '';
  window._sbkState.showFilters = false;
  if (window.SESSION) window.SESSION.bookingSearch = '';
  const input = document.getElementById('sbkLiveSearch');
  if (input) input.value = '';
  renderSmartManageBookings(false);
};

window.toggleClassicBookingView = function() {
  window._sbkState.classicMode = !window._sbkState.classicMode;
  if (window._sbkState.classicMode && typeof window.renderClassicManageBookings === 'function') {
    window.renderClassicManageBookings();
  } else {
    renderSmartManageBookings(false);
  }
};

window.sendWhatsAppToGuest = function(phone, name, bookingId) {
  const cleanPhone = (phone || '').replace(/[^0-9]/g, '');
  const target = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;
  const msg = encodeURIComponent(`Hi ${name || 'Guest'}, greetings from The Unique Haven Homes (TUHH Lucknow)! We are pleased to host you. Please let us know if you need any assistance with your stay.`);
  window.open(`https://wa.me/${target}?text=${msg}`, '_blank');
};

// =====================================================================
// 6. ZERO-ERROR SPEED ADD BOOKING WIZARD
// =====================================================================
async function renderSmartAddBooking(prefillOpts) {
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

  const today = window.getHotelToday ? window.getHotelToday() : new Date(Date.now() - 11 * 3600 * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const [ty, tm, td] = today.split('-').map(Number);
  const tomorrow = new Date(Date.UTC(ty, tm - 1, td + 1)).toISOString().slice(0, 10);
  const pre = window._bookingPrefill || {};

  renderShell(`<div class="loading" style="padding:40px;text-align:center;"><div class="spinner"></div><div style="margin-top:10px;font-weight:600;color:var(--muted);">Loading Instant Booking Wizard...</div></div>`, 'bookings');

  // Load rooms and recent bookings for conflict checking (exclude unapproved/rejected website requests)
  const [{ data: rawRooms }, { data: rawExistingBookings }] = await Promise.all([
    sb.from('rooms').select('room_id, unit_no, nickname, property_name, rent_per_night, bookable').order('unit_no'),
    sb.from('guest_register').select('booking_id, room_id, check_in, check_out, guest_name, notes, is_cancelled, is_review_booking, verification_status').gte('check_out', today).order('check_in', { ascending: true })
  ]);
  const existingBookings = (rawExistingBookings || []).filter(b => {
    const vst = String(b.verification_status || '').trim().toLowerCase();
    return vst !== 'rejected' && vst !== 'pending' && vst !== 'phone_verified';
  });

  let rooms = rawRooms || [];
  if (SESSION.role === 'caretaker') {
    if (!window._myAssignedRooms || !window._myAssignedRooms.length) {
      if (typeof window.resolveCaretakerRooms === 'function') await window.resolveCaretakerRooms();
    }
    if (window._myAssignedRooms?.length) {
      rooms = (rooms || []).filter(r => window._myAssignedRooms.includes(r.room_id));
    }
  }

  window._roomsCache = rooms || [];
  window._cachedRooms = rooms || [];
  window._cachedBookings = existingBookings || [];

  const targetRoom = pre.roomId;
  const matchedRoom = (rooms || []).find(r => r.room_id === targetRoom || r.unit_no === targetRoom);
  const defaultRoom = matchedRoom ? matchedRoom.room_id : (rooms && rooms[0]?.room_id) || '';
  const defaultCheckIn = pre.checkIn || today;
  const defaultCheckOut = pre.checkOut || (typeof dateAdd === 'function' && defaultCheckIn ? dateAdd(defaultCheckIn, 1) : tomorrow);
  const wizardMode = window._sbkWizardMode || 'single';
  const nDays = Math.max(calcNights(defaultCheckIn, defaultCheckOut), 1);

  const html = `
    <div class="card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
      <div>
        <h1 style="font-size:20px;font-weight:800;color:var(--dark);margin:0;display:flex;align-items:center;gap:8px;">
          <span>⚡ Fast &amp; Zero-Error Booking</span>
        </h1>
        <div style="font-size:12.5px;color:var(--muted);margin-top:2px;">
          ${wizardMode === 'multi' ? 'Book multiple properties in one go with unified advance receipt &amp; WhatsApp statement.' : 'Instant availability radar, repeat guest lookup &amp; live rate calculator.'}
        </div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <button class="secondary btn-sm" onclick="window._bookingPrefill=null;window._sbkWizardMode='single';renderSmartManageBookings()">
          ← Back to Bookings
        </button>
      </div>
    </div>

    <div class="card" style="max-width:900px;margin:0 auto;">
      <!-- Hidden inputs for parent booking / group -->
      <input type="hidden" id="parentBookingId" value="${pre.parentBookingId || ''}" />
      <input type="hidden" id="stayGroupId" value="${pre.stayGroupId || ''}" />

      <!-- 🏢 BOOKING MODE SWITCHER TABS -->
      <div style="background:#F1F5F9;padding:6px;border-radius:12px;display:flex;gap:6px;margin-bottom:18px;border:1.5px solid #E2E8F0;">
        <button type="button" class="btn-sm" style="flex:1;padding:10px 14px;font-weight:800;border-radius:8px;border:none;background:${wizardMode === 'single' ? '#0F172A' : 'transparent'};color:${wizardMode === 'single' ? '#fff' : '#64748B'};cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;transition:all 0.15s;" onclick="window.switchBookingWizardMode('single')">
          <span>🏠 Single Homestay Stay</span>
        </button>
        <button type="button" class="btn-sm" style="flex:1;padding:10px 14px;font-weight:800;border-radius:8px;border:none;background:${wizardMode === 'multi' ? '#4F46E5' : 'transparent'};color:${wizardMode === 'multi' ? '#fff' : '#64748B'};cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;transition:all 0.15s;" onclick="window.switchBookingWizardMode('multi')">
          <span>🏢 Multi-Property / Group Booking (एक साथ कई प्रॉपर्टी)</span>
          <span style="background:${wizardMode === 'multi' ? '#F59E0B' : '#E2E8F0'};color:${wizardMode === 'multi' ? '#0F172A' : '#475569'};font-size:10px;padding:2px 7px;border-radius:10px;">PRO</span>
        </button>
      </div>

      <!-- SECTION 1: GUEST DETAILS & SMART PHONE LOOKUP -->
      <div style="margin-bottom:18px;">
        <div style="font-size:14px;font-weight:800;color:var(--dark);margin-bottom:10px;display:flex;align-items:center;gap:6px;">
          <span>👤 1. Guest Information</span>
        </div>

        <div class="form-grid">
          <div class="form-group">
            <label style="font-weight:700;">Mobile Phone * <small style="color:var(--muted);">(Country Code default +91)</small></label>
            ${(() => {
              const pSp = window.splitPhoneCountryAndLocal ? window.splitPhoneCountryAndLocal(pre.guestPhone || '') : { countryCode: '91', local: pre.guestPhone || '' };
              const ccHtml = window.buildCountryCodeSelectHtml
                ? window.buildCountryCodeSelectHtml('guestPhoneCC', pSp.countryCode, "const gp=document.getElementById('guestPhone');if(gp&&window.handleSmartPhoneInput)window.handleSmartPhoneInput(gp, 'guestPhoneCC')")
                : '';
              return `<div style="display:flex;gap:6px;align-items:stretch;">
                ${ccHtml}
                <input id="guestPhone" type="tel" inputmode="numeric" placeholder="e.g. 9560172711" value="${escapeHtml(pSp.local || pre.guestPhone || '')}"
                  oninput="window.handleSmartPhoneInput(this, 'guestPhoneCC')"
                  onfocus="this.select()"
                  onpaste="window.handleSmartPhonePaste(event, this, 'guestPhoneCC')"
                  autocomplete="tel"
                  style="flex:1;min-width:0;font-size:15px;font-weight:700;letter-spacing:0.5px;" />
              </div>`;
            })()}
          </div>
          <div class="form-group">
            <label style="font-weight:700;">Guest Name *</label>
            <input id="guestName" placeholder="Full name of guest (e.g. Praveen Singh)" value="${pre.guestName || ''}"
              onfocus="this.select()"
              style="font-size:15px;font-weight:700;" />
          </div>
        </div>

        <div class="form-group" style="margin-top:8px;">
          <label style="font-weight:700;font-size:12.5px;display:flex;align-items:center;gap:6px;">
            <span>📱 Alternate / Second Mobile No</span>
            <span style="font-size:11px;color:var(--muted);font-weight:500;">(Optional — WhatsApp, Family, Office)</span>
          </label>
          ${(() => {
            const aSp = window.splitPhoneCountryAndLocal ? window.splitPhoneCountryAndLocal(pre.guestAltPhone || '') : { countryCode: '91', local: pre.guestAltPhone || '' };
            const ccHtml = window.buildCountryCodeSelectHtml
              ? window.buildCountryCodeSelectHtml('guestAltPhoneCC', aSp.countryCode, "const ap=document.getElementById('guestAltPhone');if(ap&&window.handleSmartPhoneInput)window.handleSmartPhoneInput(ap, 'guestAltPhoneCC')")
              : '';
            return `<div style="display:flex;gap:6px;align-items:stretch;">
              ${ccHtml}
              <input id="guestAltPhone" type="tel" inputmode="numeric" placeholder="Second mobile (optional)" value="${escapeHtml(aSp.local || pre.guestAltPhone || '')}"
                oninput="window.handleSmartPhoneInput ? window.handleSmartPhoneInput(this, 'guestAltPhoneCC') : (window.onSmartPhoneInput && window.onSmartPhoneInput(this.value, 'guestAltPhoneCC'))"
                onpaste="window.handleSmartPhonePaste && window.handleSmartPhonePaste(event, this, 'guestAltPhoneCC')"
                style="flex:1;min-width:0;font-size:14px;font-weight:600;" />
            </div>`;
          })()}
          <div style="font-size:11px;color:var(--muted);margin-top:2px;">Guest can be looked up &amp; contacted via either phone number.</div>
        </div>

        ${wizardMode === 'multi' ? `
          <div class="form-group" style="margin-top:10px;">
            <label style="font-weight:600;font-size:12.5px;">Occasion / Group Tag (Optional)</label>
            <select id="groupTag" style="font-size:13px;padding:8px 10px;">
              <option value="Family Trip" ${pre.groupTag === 'Family Trip' ? 'selected' : ''}>👨‍👩‍👧 Family Trip / Holiday</option>
              <option value="Wedding" ${pre.groupTag === 'Wedding' ? 'selected' : ''}>💒 Wedding / Celebration Guests</option>
              <option value="Corporate" ${pre.groupTag === 'Corporate' ? 'selected' : ''}>💼 Corporate / Business Group</option>
              <option value="Friends" ${pre.groupTag === 'Friends' ? 'selected' : ''}>👥 Friends Group</option>
              <option value="Multi-Stay" ${!pre.groupTag || pre.groupTag === 'Multi-Stay' ? 'selected' : ''}>🏢 Multi-Property Reservation</option>
            </select>
          </div>
        ` : ''}

        <!-- Repeat Guest Detected Banner (Dynamic) -->
        <div id="repeatGuestBanner"></div>
      </div>

      <hr style="border:none;border-top:1px solid var(--border);margin:16px 0;">

      ${wizardMode === 'multi' ? `
        <!-- ════════════ MULTI-PROPERTY MODE ════════════ -->

        <!-- SECTION 2: MASTER STAY SCHEDULE -->
        <div style="margin-bottom:18px;">
          <div style="font-size:14px;font-weight:800;color:var(--dark);margin-bottom:10px;display:flex;align-items:center;gap:6px;">
            <span>📅 2. Stay Dates &amp; Times (All Selected Homestays)</span>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label style="font-weight:700;">Check-In Date *</label>
              <input id="checkIn" type="date" value="${defaultCheckIn}" onchange="window.onMultiDateChange()" />
            </div>
            <div class="form-group">
              <label style="font-weight:700;">Check-Out Date *</label>
              <input id="checkOut" type="date" value="${defaultCheckOut}" onchange="window.onMultiDateChange()" />
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label>Check-In Time</label>
              <input id="checkInTime" type="time" value="${pre.checkInTime || '14:00'}" />
            </div>
            <div class="form-group">
              <label>Check-Out Time</label>
              <input id="checkOutTime" type="time" value="${pre.checkOutTime || '11:00'}" />
            </div>
          </div>
        </div>

        <hr style="border:none;border-top:1px solid var(--border);margin:16px 0;">

        <!-- SECTION 3: MULTI-PROPERTY SELECTOR -->
        <div style="margin-bottom:18px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
            <div>
              <div style="font-size:14px;font-weight:800;color:var(--dark);display:flex;align-items:center;gap:6px;">
                <span>🏢 3. Select Homestays (${rooms?.length || 0} Total Available)</span>
              </div>
              <div style="font-size:11.5px;color:var(--muted);margin-top:2px;">
                Check all homestays needed for this guest. Guests count and stay amounts are customizable per unit.
              </div>
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn-sm" style="background:#EEF2FF;color:#4F46E5;border:1px solid #C7D2FE;font-weight:700;font-size:11.5px;" onclick="window.selectAllAvailableRooms()">
                ✔ Select All Free
              </button>
              <button type="button" class="btn-sm outline" style="font-size:11.5px;font-weight:700;" onclick="window.clearMultiRoomsSelection()">
                ✕ Clear
              </button>
            </div>
          </div>

          <!-- Property Cards Grid -->
          <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(260px, 1fr));gap:10px;" id="multiPropertyCardsGrid">
            ${(rooms || []).map(r => {
              const clash = (existingBookings || []).find(b => b.room_id === r.room_id && !b.is_cancelled && b.check_in && b.check_out && b.check_in < defaultCheckOut && b.check_out > defaultCheckIn);
              const isClash = !!clash;
              const standardAmt = (r.rent_per_night || 3499) * nDays;

              return `
                <div id="propCard_${r.room_id}" class="multi-prop-card" style="border:1.5px solid ${isClash ? '#FECACA' : '#E2E8F0'};border-radius:10px;padding:11px 13px;background:#fff;transition:all 0.15s;position:relative;">
                  <div style="display:flex;align-items:flex-start;gap:10px;">
                    <input type="checkbox" class="multi-room-cb" id="cb_${r.room_id}" data-rid="${r.room_id}" onchange="window.onMultiRoomCheckChange('${r.room_id}')" style="width:19px;height:19px;margin-top:2px;cursor:pointer;" />
                    <div style="flex:1;">
                      <div style="font-weight:800;font-size:13px;color:#0F172A;line-height:1.3;">
                        ${escapeHtml(r.nickname || r.property_name || r.room_id)}
                      </div>
                      <div style="font-size:11px;color:var(--muted);margin-top:2px;">
                        Unit ${escapeHtml(r.unit_no || '-')} · ₹${(r.rent_per_night || 3499).toLocaleString('en-IN')}/night
                      </div>
                      <div style="margin-top:5px;">
                        <span id="radarBadge_${r.room_id}" style="font-size:10px;font-weight:800;padding:2px 7px;border-radius:10px;background:${isClash ? '#FEF2F2' : '#F0FDF4'};color:${isClash ? '#DC2626' : '#15803D'};display:inline-block;">
                          ${isClash ? `⚠️ Busy (${escapeHtml(clash.guest_name || 'Booked')})` : '✅ Available'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <!-- Custom config when selected -->
                  <div id="config_${r.room_id}" style="display:none;margin-top:10px;padding-top:8px;border-top:1px dashed #CBD5E1;gap:8px;align-items:center;">
                    <div style="flex:1;">
                      <label style="font-size:10px;font-weight:700;color:var(--muted);display:block;margin-bottom:2px;">Guests</label>
                      <input id="guests_${r.room_id}" type="number" min="1" max="50" value="2" oninput="window.recalcMultiTotals()" style="width:100%;padding:4px 6px;font-size:12px;border:1px solid #CBD5E1;border-radius:6px;" />
                    </div>
                    <div style="flex:1.5;">
                      <label style="font-size:10px;font-weight:700;color:var(--muted);display:block;margin-bottom:2px;">Rate ₹</label>
                      <input id="amt_${r.room_id}" type="number" value="${standardAmt}" oninput="this.dataset.customized='true';window.recalcMultiTotals(true)" style="width:100%;padding:4px 6px;font-size:12px;font-weight:700;border:1px solid #CBD5E1;border-radius:6px;" />
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <!-- Sticky live selection summary pill -->
          <div style="background:#F8FAFC;border:1.5px solid #CBD5E1;border-radius:10px;padding:10px 14px;margin-top:12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div style="display:flex;align-items:center;gap:12px;font-size:12.5px;">
              <span>🏢 <strong id="multiSummaryCount" style="color:#4F46E5;">0 Homestays</strong></span>
              <span>👥 <strong id="multiSummaryGuests">0 Guests</strong></span>
              <span>🌙 <strong id="multiSummaryNights">${nDays} Nights</strong></span>
            </div>
            <div style="font-size:12px;color:var(--muted);">
              Check properties above to add them to this reservation
            </div>
          </div>
        </div>

        <hr style="border:none;border-top:1px solid var(--border);margin:16px 0;">

        <!-- SECTION 4: CONSOLIDATED FINANCIALS & ADVANCE -->
        <div style="margin-bottom:18px;">
          <div style="font-size:14px;font-weight:800;color:var(--dark);margin-bottom:10px;display:flex;align-items:center;gap:6px;">
            <span>💰 4. Consolidated Financials &amp; Advance Payment</span>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label style="font-weight:700;">Grand Total Stay Amount ₹ *</label>
              <input id="multiTotalAmount" type="number" inputmode="numeric" placeholder="0" value="0" 
                oninput="this.dataset.userCustomized='true';window.recalcMultiTotals(true)" 
                onfocus="this.select()" onwheel="this.blur()"
                style="font-size:16px;font-weight:800;border-radius:8px;" />
            </div>
            <div class="form-group">
              <label style="font-weight:700;">Total Advance Received ₹</label>
              <input id="multiAdvanceAmt" type="number" inputmode="numeric" placeholder="0" value="${pre.advanceAmt || 0}" 
                oninput="window.recalcMultiTotals(true)" 
                onfocus="this.select()" onwheel="this.blur()"
                style="font-size:16px;font-weight:800;color:#059669;border-radius:8px;" />
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label style="font-weight:700;">Advance Payment Mode *</label>
              <select id="advMode" onchange="window.onSmartAdvModeChange(this.value)">
                <option value="UPI" ${pre.advMode === 'UPI' ? 'selected' : ''}>📱 UPI</option>
                <option value="Cash" ${pre.advMode === 'Cash' ? 'selected' : ''}>💵 Cash</option>
                <option value="Bank" ${pre.advMode === 'Bank' ? 'selected' : ''}>🏦 Bank Account</option>
              </select>
            </div>
            <div class="form-group">
              <label style="font-weight:700;" id="smartAdvReceivedByLabel">💰 Received By *</label>
              <select id="advReceivedBy" style="font-weight:600;">
                <option value="">-- Select Team Member --</option>
              </select>
            </div>
          </div>

          <!-- Consolidated Price Breakdown Card -->
          <div class="sbk-price-summary-box" style="margin-top:10px;">
            <div class="sbk-price-row">
              <span style="color:var(--muted);">Total Group Bill:</span>
              <strong id="multiSummaryTotal">₹0</strong>
            </div>
            <div class="sbk-price-row">
              <span style="color:var(--muted);">Total Advance Paid:</span>
              <strong id="multiSummaryAdvance" style="color:#059669;">₹0</strong>
            </div>
            <div class="sbk-price-row balance" id="multiBalanceRow">
              <span>Balance Due at Check-in:</span>
              <strong id="multiSummaryBalance" style="color:#DC2626;">₹0</strong>
            </div>
          </div>
        </div>

      ` : `
        <!-- ════════════ SINGLE PROPERTY MODE ════════════ -->

        <!-- SECTION 2: STAY DATES & LIVE ROOM RADAR -->
        <div style="margin-bottom:18px;">
          <div style="font-size:14px;font-weight:800;color:var(--dark);margin-bottom:10px;display:flex;align-items:center;gap:6px;">
            <span>🏠 2. Property &amp; Dates</span>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label style="font-weight:700;">Select Property *</label>
              <select id="roomId" onchange="window.syncPinkSplitSelectorVisibility && window.syncPinkSplitSelectorVisibility();window.triggerLiveRadarCheck();" style="font-weight:700;font-size:14px;">
                <option value="">-- Choose Homestay --</option>
                ${(rooms || []).map(r => `
                  <option value="${r.room_id}" ${defaultRoom === r.room_id ? 'selected' : ''}>
                    ${propLabel(r)} (₹${r.rent_per_night || 3499}/night)
                  </option>
                `).join('')}
              </select>
            </div>
            <div class="form-group">
              <label style="font-weight:700;">Number of Guests</label>
              <input id="guests" type="number" min="1" max="50" value="${pre.guests || 2}" onchange="window.suggestDefaultPrice && window.suggestDefaultPrice()" oninput="window.suggestDefaultPrice && window.suggestDefaultPrice()" onfocus="this.select()" onwheel="this.blur()" />
            </div>
          </div>

          <!-- Offline 2-Floor Split Option for The Pink House (VIL-103) -->
          <div id="pinkSplitPartWrap" style="display:${String(defaultRoom || '').toUpperCase() === 'VIL-103' ? 'block' : 'none'};background:#FDF2F8;border:1.5px solid #FBCFE8;border-radius:10px;padding:10px 12px;margin-bottom:12px;">
            <label style="display:block;font-weight:800;font-size:12.5px;color:#9D174D;margin-bottom:5px;">
              🌸 The Pink House — Offline Floor Split Option (2nd &amp; 3rd Floor)
            </label>
            <select id="pinkSplitPart" onchange="window.triggerLiveRadarCheck()" style="width:100%;font-weight:700;font-size:13.5px;border:1.5px solid #F472B6;border-radius:8px;padding:8px 10px;background:#fff;">
              <option value="">🏠 Full Pink House (5BR Duplex — 2nd &amp; 3rd Floor Both)</option>
              <option value="Pink 3 BHK (2nd Floor)" ${pre.pinkSplitPart === 'Pink 3 BHK (2nd Floor)' ? 'selected' : ''}>🌸 Pink 3 BHK (2nd Floor Only — Offline Split)</option>
              <option value="Whitehouse 2 BHK (3rd Floor)" ${pre.pinkSplitPart === 'Whitehouse 2 BHK (3rd Floor)' ? 'selected' : ''}>🤍 Whitehouse 2 BHK (3rd Floor Only — Offline Split)</option>
            </select>
            <div style="font-size:11px;color:#BE185D;margin-top:4px;">
              Note: Sirf Offline bookings me Pink House 2 parts (Pink 3 BHK + Whitehouse 2 BHK) me alag-alag book ho sakti hai bina clash ke.
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label style="font-weight:700;">Check-In Date *</label>
              <input id="checkIn" type="date" value="${defaultCheckIn}" onchange="window.onSmartDateChange('checkIn')" />
            </div>
            <div class="form-group">
              <label style="font-weight:700;">Check-Out Date *</label>
              <input id="checkOut" type="date" value="${defaultCheckOut}" onchange="window.onSmartDateChange('checkOut')" />
            </div>
          </div>

          <!-- Quick Timing Presets for Early Check-In & Late Check-Out -->
          <div class="form-grid">
            <div class="form-group">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                <label style="margin:0;font-weight:700;">Check-In Time</label>
                <div style="display:flex;gap:4px;">
                  <button type="button" class="btn-sm" style="padding:2px 7px;font-size:10px;font-weight:700;background:#FFFBEB;color:#3A071E;border:1px solid #FDE68A;border-radius:4px;cursor:pointer;" onclick="document.getElementById('checkInTime').value='09:30';window.triggerLiveRadarCheck();window.recalcSmartPrice();" title="Set Early Check-In at 09:30 AM">🌅 09:30 AM</button>
                  <button type="button" class="btn-sm" style="padding:2px 7px;font-size:10px;font-weight:700;background:#F1F5F9;color:#334155;border:1px solid #CBD5E1;border-radius:4px;cursor:pointer;" onclick="document.getElementById('checkInTime').value='13:00';window.triggerLiveRadarCheck();window.recalcSmartPrice();" title="Set Standard Check-In at 01:00 PM">🕛 01:00 PM</button>
                </div>
              </div>
              <input id="checkInTime" type="time" value="${pre.checkInTime || '14:00'}" onchange="window.recalcSmartPrice()" />
            </div>
            <div class="form-group">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                <label style="margin:0;font-weight:700;">Check-Out Time</label>
                <div style="display:flex;gap:4px;">
                  <button type="button" class="btn-sm" style="padding:2px 7px;font-size:10px;font-weight:700;background:#F1F5F9;color:#334155;border:1px solid #CBD5E1;border-radius:4px;cursor:pointer;" onclick="document.getElementById('checkOutTime').value='11:00';window.triggerLiveRadarCheck();window.recalcSmartPrice();" title="Set Standard Check-Out at 11:00 AM">🕚 11:00 AM</button>
                  <button type="button" class="btn-sm" style="padding:2px 7px;font-size:10px;font-weight:700;background:#FEF3C7;color:#92400E;border:1px solid #FDE68A;border-radius:4px;cursor:pointer;" onclick="document.getElementById('checkOutTime').value='16:30';window.triggerLiveRadarCheck();window.recalcSmartPrice();" title="Set Late Check-Out at 04:30 PM">🌇 04:30 PM</button>
                  <button type="button" class="btn-sm" style="padding:2px 7px;font-size:10px;font-weight:700;background:#FEF3C7;color:#92400E;border:1px solid #FDE68A;border-radius:4px;cursor:pointer;" onclick="document.getElementById('checkOutTime').value='18:00';window.triggerLiveRadarCheck();window.recalcSmartPrice();" title="Set Late Check-Out at 06:00 PM">🕕 06:00 PM</button>
                </div>
              </div>
              <input id="checkOutTime" type="time" value="${pre.checkOutTime || '11:00'}" onchange="window.recalcSmartPrice()" />
            </div>
          </div>

          <!-- Day-Use (Same-Day) Quick Action Button -->
          <div style="margin-bottom:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <button type="button" class="btn-sm" onclick="window.applyDayUsePreset()" style="background:#F5F3FF;color:#6D28D9;border:1.5px dashed #A78BFA;border-radius:8px;padding:6px 12px;font-size:11.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">
              <span>⚡ Same-Day / Day-Use (09:30 AM → 04:30 PM)</span>
            </button>
            <div id="smartDayUseNotice" style="display:${defaultCheckIn === defaultCheckOut ? 'inline-flex' : 'none'};align-items:center;gap:5px;background:#F5F3FF;border:1px solid #DDD6FE;color:#6D28D9;padding:4px 10px;border-radius:6px;font-size:11.5px;font-weight:800;">
              <span>⚡</span> Day-Use Stay Active (Same-day check-in &amp; check-out · 1 Day Rate)
            </div>
          </div>

          <div class="form-group">
            <label style="font-weight:600;">Stay Type</label>
            <select id="checkoutConfirmed" onchange="window.onSmartCheckoutTypeChange(this.value)">
              <option value="yes" ${pre.checkoutConfirmed !== 'no' ? 'selected' : ''}>Fixed Date (Standard Stay)</option>
              <option value="no" ${pre.checkoutConfirmed === 'no' ? 'selected' : ''}>Open-Ended Stay (Per Day Basis)</option>
            </select>
          </div>

          <!-- ⚡ LIVE ROOM AVAILABILITY RADAR BANNER -->
          <div id="liveRadarBanner"></div>
        </div>

        <hr style="border:none;border-top:1px solid var(--border);margin:16px 0;">

        <!-- SECTION 3: PRICING & ADVANCE PAYMENT (AUTO-CALCULATED) -->
        <div style="margin-bottom:18px;">
          <div style="font-size:14px;font-weight:800;color:var(--dark);margin-bottom:10px;display:flex;align-items:center;gap:6px;">
            <span>💰 3. Financials &amp; Payments</span>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;flex-wrap:wrap;gap:4px;">
                <label style="margin:0;font-weight:700;">Total Stay Amount ₹ *</label>
                <div id="smartStandardRateHint" style="font-size:11px;color:var(--muted);"></div>
              </div>
              <input id="totalAmount" type="number" inputmode="numeric" placeholder="Enter total amount"
                value="${pre.totalAmount || ''}" 
                oninput="window.onTotalAmountInput(this)" 
                onfocus="this.select()" 
                onwheel="this.blur()"
                style="font-size:16px;font-weight:800;border-radius:8px;" />
            </div>
            <div class="form-group">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                <label style="margin:0;font-weight:700;">Advance Paid ₹</label>
                <span style="font-size:11px;color:#059669;font-weight:700;">Advance Payment</span>
              </div>
              <input id="advanceAmt" type="number" inputmode="numeric" placeholder="0" value="${pre.advanceAmt || 0}"
                oninput="window.onAdvanceAmountInput(this)" 
                onfocus="this.select()" 
                onwheel="this.blur()"
                style="font-size:16px;font-weight:800;color:#059669;border-radius:8px;" />
              <!-- Quick 1-Tap Advance Presets -->
              <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:6px;">
                <button type="button" class="btn-sm" onclick="window.setQuickAdvance(0)" style="padding:2px 7px;font-size:10.5px;font-weight:700;background:#F1F5F9;color:#475569;border:1px solid #CBD5E1;border-radius:4px;cursor:pointer;">₹0 (Due)</button>
                <button type="button" class="btn-sm" onclick="window.setQuickAdvance(1000)" style="padding:2px 7px;font-size:10.5px;font-weight:700;background:#ECFDF5;color:#047857;border:1px solid #A7F3D0;border-radius:4px;cursor:pointer;">₹1,000</button>
                <button type="button" class="btn-sm" onclick="window.setQuickAdvance(2000)" style="padding:2px 7px;font-size:10.5px;font-weight:700;background:#ECFDF5;color:#047857;border:1px solid #A7F3D0;border-radius:4px;cursor:pointer;">₹2,000</button>
                <button type="button" class="btn-sm" onclick="window.setQuickAdvance('50%')" style="padding:2px 7px;font-size:10.5px;font-weight:700;background:#FFFBEB;color:#3A071E;border:1px solid #FDE68A;border-radius:4px;cursor:pointer;">50%</button>
                <button type="button" class="btn-sm" onclick="window.setQuickAdvance('full')" style="padding:2px 7px;font-size:10.5px;font-weight:700;background:#DCFCE7;color:#15803D;border:1px solid #86EFAC;border-radius:4px;cursor:pointer;">✓ Full Paid</button>
              </div>
            </div>
          </div>

          <!-- Advance details (Mode & Receiver) -->
          <div class="form-grid" id="smartAdvDetailsRow" style="display:${(pre.advanceAmt || 0) > 0 ? 'grid' : 'none'};">
            <div class="form-group">
              <label style="font-weight:700;">Advance Payment Mode *</label>
              <select id="advMode" onchange="window.onSmartAdvModeChange(this.value)">
                <option value="UPI" ${pre.advMode === 'UPI' ? 'selected' : ''}>📱 UPI</option>
                <option value="Cash" ${pre.advMode === 'Cash' ? 'selected' : ''}>💵 Cash</option>
                <option value="Bank" ${pre.advMode === 'Bank' ? 'selected' : ''}>🏦 Bank Account</option>
              </select>
            </div>
            <div class="form-group">
              <label style="font-weight:700;" id="smartAdvReceivedByLabel">💰 Received By *</label>
              <select id="advReceivedBy" style="font-weight:600;">
                <option value="">-- Select Team Member --</option>
              </select>
            </div>
          </div>

          <!-- Live Price & Balance Breakdown Box -->
          <div class="sbk-price-summary-box">
            <div class="sbk-price-row">
              <span style="color:var(--muted);">Calculated Duration:</span>
              <strong id="smartNightsSummary">1 Night</strong>
            </div>
            <div class="sbk-price-row">
              <span style="color:var(--muted);">Advance Received:</span>
              <strong id="smartAdvanceSummary" style="color:#059669;">₹0</strong>
            </div>
            <div class="sbk-price-row total">
              <span>Total Bill:</span>
              <span id="smartTotalSummary">₹0</span>
            </div>
            <div class="sbk-price-row balance" id="smartBalanceRow">
              <span>Balance to Collect at Check-in:</span>
              <span id="smartBalanceSummary">₹0</span>
            </div>
          </div>
        </div>
      `}

      <hr style="border:none;border-top:1px solid var(--border);margin:16px 0;">

      <!-- SECTION 5: PROGRESSIVE DISCLOSURE ACCORDIONS -->
      <div>
        <!-- Accordion 1: ID Proofs -->
        <div class="sbk-accordion-card">
          <div class="sbk-accordion-header" onclick="window.toggleAccordion('accIdProofs')">
            <span>🪪 Guest ID Proofs (Front &amp; Back)</span>
            <span id="accIdProofsIcon">▼</span>
          </div>
          <div class="sbk-accordion-body" id="accIdProofs" style="display:none;">
            <div class="form-grid">
              <div class="form-group">
                <label>ID Document Type</label>
                <select id="idType">
                  <option value="Aadhar" selected>Aadhaar Card</option>
                  <option value="PAN">PAN Card</option>
                  <option value="DL">Driving License</option>
                  <option value="Passport">Passport</option>
                </select>
              </div>
              <div class="form-group">
                <label>ID Document Number</label>
                <input id="idNo" placeholder="e.g. 1234 5678 9012" value="${pre.idNo || ''}" />
              </div>
            </div>

            <!-- Guest 1 Front & Back upload -->
            <div style="background:#F8FAFC;border:1px solid var(--border);border-radius:10px;padding:12px;margin-top:10px;">
              <div style="font-weight:700;font-size:13px;margin-bottom:8px;">Primary Guest Photo ID</div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <div>
                  <div style="font-size:11px;font-weight:600;color:var(--muted);margin-bottom:4px;">Front Side</div>
                  <div class="id-card-btns">
                    <button type="button" class="outline btn-sm" onclick="document.getElementById('idFrontCam1').click()">📷 Camera</button>
                    <button type="button" class="outline btn-sm" onclick="document.getElementById('idFrontGal1').click()">🖼️ Gallery</button>
                  </div>
                  <input type="file" id="idFrontCam1" accept="image/*" capture="environment" style="display:none;" onchange="onIdFileSelect(this,1,'front')" />
                  <input type="file" id="idFrontGal1" accept="image/*" style="display:none;" onchange="onIdFileSelect(this,1,'front')" />
                  <div id="previewFront1" style="margin-top:4px;"></div>
                </div>
                <div>
                  <div style="font-size:11px;font-weight:600;color:var(--muted);margin-bottom:4px;">Back Side</div>
                  <div class="id-card-btns">
                    <button type="button" class="outline btn-sm" onclick="document.getElementById('idBackCam1').click()">📷 Camera</button>
                    <button type="button" class="outline btn-sm" onclick="document.getElementById('idBackGal1').click()">🖼️ Gallery</button>
                  </div>
                  <input type="file" id="idBackCam1" accept="image/*" capture="environment" style="display:none;" onchange="onIdFileSelect(this,1,'back')" />
                  <input type="file" id="idBackGal1" accept="image/*" style="display:none;" onchange="onIdFileSelect(this,1,'back')" />
                  <div id="previewBack1" style="margin-top:4px;"></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Accordion 2: Security Deposit -->
        <div class="sbk-accordion-card">
          <div class="sbk-accordion-header" onclick="window.toggleAccordion('accSecurity')">
            <span>🛡️ Security Deposit (Refundable Liability)</span>
            <span id="accSecurityIcon">▼</span>
          </div>
          <div class="sbk-accordion-body" id="accSecurity" style="display:none;">
            <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px;margin-bottom:12px;">
              <div style="font-weight:700;font-size:13px;color:#1E293B;margin-bottom:8px;">
                🛡️ Kya guest se Security Deposit li gayi hai?
              </div>
              <div style="display:flex;gap:10px;">
                <button type="button" id="secBtnNo" onclick="window.setSecurityDepositChoice(false)" 
                  style="flex:1;padding:10px;border-radius:8px;font-weight:700;font-size:13px;border:2px solid #DC2626;background:#DC2626;color:#FFFFFF;cursor:pointer;">
                  ❌ Nahi (No)
                </button>
                <button type="button" id="secBtnYes" onclick="window.setSecurityDepositChoice(true)" 
                  style="flex:1;padding:10px;border-radius:8px;font-weight:700;font-size:13px;border:2px solid #E2E8F0;background:#FFFFFF;color:#64748B;cursor:pointer;">
                  ✅ Haan (Yes)
                </button>
              </div>
              <input type="hidden" id="hasSecurityDepositVal" value="no" />
            </div>

            <div id="secDepositFields" style="display:none;background:#F0FDF4;border:1.5px solid #86EFAC;border-radius:10px;padding:14px;">
              <div class="form-grid">
                <div class="form-group">
                  <label style="font-weight:700;font-size:12px;color:#166534;">Kitna Security? (₹ Amount)</label>
                  <input id="secAmount" type="number" placeholder="2000" value="2000" style="font-weight:700;" />
                </div>
                <div class="form-group">
                  <label style="font-weight:700;font-size:12px;color:#166534;">Payment Mode</label>
                  <select id="secMode" style="font-weight:600;">
                    <option value="UPI">📱 UPI / QR</option>
                    <option value="Cash">💵 Cash</option>
                    <option value="Bank">🏦 Bank Transfer</option>
                  </select>
                </div>
                <div class="form-group">
                  <label style="font-weight:700;font-size:12px;color:#166534;">Kisko mila payment?</label>
                  <select id="secReceivedBy" style="font-weight:600;">
                    <option value="">-- Select Member / Receiver --</option>
                  </select>
                </div>
              </div>
              <div style="font-size:11.5px;color:#15803D;margin-top:8px;">
                ℹ️ Note: Security Deposit refundable liability hai. Stay revenue me count nahi hoti aur checkout ke waqt refund ki jaati hai.
              </div>
            </div>
          </div>
        </div>

        <!-- Accordion 3: Vehicle & Special Notes -->
        <div class="sbk-accordion-card">
          <div class="sbk-accordion-header" onclick="window.toggleAccordion('accVehicle')">
            <span>🚗 Vehicle Details &amp; Notes</span>
            <span id="accVehicleIcon">▼</span>
          </div>
          <div class="sbk-accordion-body" id="accVehicle" style="display:none;">
            <div class="form-grid">
              <div class="form-group">
                <label>Vehicle Name / Model</label>
                <input id="vehicleName" placeholder="e.g. Swift Dzire / Innova" />
              </div>
              <div class="form-group">
                <label>Vehicle Registration No.</label>
                <input id="vehicleNumber" placeholder="e.g. UP32 XX 1234" />
              </div>
            </div>
            <div class="form-group" style="margin-top:10px;">
              <label>Special Notes / Guest Preferences</label>
              <textarea id="bkNotes" placeholder="Any special requests or instructions..."></textarea>
            </div>
          </div>
        </div>

        ${wizardMode === 'single' ? `
          <!-- Accordion 4: Booking Channel (Direct vs Airbnb) -->
          <div class="sbk-accordion-card">
            <div class="sbk-accordion-header" onclick="window.toggleAccordion('accChannel')">
              <span>🌐 Booking Channel (Direct vs Airbnb)</span>
              <span id="accChannelIcon">▼</span>
            </div>
            <div class="sbk-accordion-body" id="accChannel" style="display:none;">
              <div class="form-grid">
                <div class="form-group">
                  <label>Channel</label>
                  <select id="bookingMode" onchange="document.getElementById('airbnbCodeRow').style.display=(this.value==='Online-Airbnb')?'block':'none'">
                    <option value="Offline">Direct / Phone / Walk-in</option>
                    <option value="Online-Airbnb">Online (Airbnb)</option>
                  </select>
                </div>
                <div class="form-group" id="airbnbCodeRow" style="display:none;">
                  <label>Airbnb Confirmation Code</label>
                  <input id="airbnbCode" placeholder="e.g. HMXYZ12345" />
                </div>
              </div>
            </div>
          </div>
        ` : ''}

        <!-- Accordion 5: ⭐ Review Booking Tag -->
        <div class="sbk-accordion-card">
          <div class="sbk-accordion-header" onclick="window.toggleAccordion('accReview')">
            <span>⭐ Review Booking Tag</span>
            <span id="accReviewIcon">▼</span>
          </div>
          <div class="sbk-accordion-body" id="accReview" style="display:none;">
            <div style="background:#FFFBEB;border:1.5px solid #FCD34D;border-radius:10px;padding:14px;">
              <div style="font-weight:700;font-size:13.5px;color:#92400E;margin-bottom:6px;">
                ⭐ Kya ye Review Booking hai?
              </div>
              <p style="font-size:12px;color:#B45309;margin-bottom:12px;line-height:1.4;">
                Property selection upar already ho chuki hai (neeche dobara select karne ki zaroorat nahi). Agar ye stay reviews ke liye hai to "Haan" choose karein — booking card aur daily reports me ⭐ Review Booking ka tag lag jayega. Revenue normal count hoga.
              </p>
              <div style="display:flex;gap:10px;">
                <button type="button" id="reviewBtnNo" onclick="window.setReviewBookingChoice(false)" 
                  style="flex:1;padding:10px;border-radius:8px;font-weight:700;font-size:13px;border:2px solid #475569;background:#475569;color:#FFFFFF;cursor:pointer;">
                  ❌ Normal Booking (No)
                </button>
                <button type="button" id="reviewBtnYes" onclick="window.setReviewBookingChoice(true)" 
                  style="flex:1;padding:10px;border-radius:8px;font-weight:700;font-size:13px;border:2px solid #E2E8F0;background:#FFFFFF;color:#64748B;cursor:pointer;">
                  ⭐ Haan (Review Booking)
                </button>
              </div>
              <input type="hidden" id="isReviewBookingVal" value="no" />
              <div id="reviewBookingBadgeNote" style="display:none;margin-top:10px;font-weight:700;font-size:12px;color:#92400E;background:#FEF3C7;padding:8px 12px;border-radius:6px;border:1px solid #FDE68A;">
                ✅ Is booking par <strong>⭐ Review Booking</strong> ka tag lagega aur dashboard/reports me clearly dikhega.
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Action Button & Errors -->
      <div id="smartAddBkErr" style="margin-top:14px;"></div>

      ${wizardMode === 'multi' ? `
        <button id="btnSaveMultiBooking" onclick="window.saveMultiSmartBooking()" 
          style="width:100%;padding:14px;font-size:16px;font-weight:800;background:#4F46E5;color:#fff;border:none;border-radius:12px;cursor:pointer;margin-top:10px;box-shadow:0 4px 14px rgba(79,70,229,0.35);">
          💾 Confirm &amp; Save Multi-Property Booking (0 Homestays)
        </button>
      ` : `
        <button id="smartSaveBtn" onclick="window.saveSmartBooking()" 
          style="width:100%;padding:14px;font-size:16px;font-weight:800;background:var(--primary);color:#fff;border:none;border-radius:12px;cursor:pointer;margin-top:10px;box-shadow:0 4px 14px rgba(79,70,229,0.35);">
          💾 Confirm &amp; Save Booking
        </button>
      `}
    </div>
  `;

  renderShell(html, 'bookings');

  // Initialize helpers
  if (wizardMode === 'multi') {
    window.onMultiDateChange();
    window.loadSmartReceivers();
  } else {
    window.triggerLiveRadarCheck();
    window.suggestDefaultPrice();
    window.recalcSmartPrice();
    window.loadSmartReceivers();
  }
}

// =====================================================================
// 7. REAL-TIME RADAR & CLASH DETECTION (Zero-Error Guarantee)
// =====================================================================
window.triggerLiveRadarCheck = function() {
  if (typeof window.syncPinkSplitSelectorVisibility === 'function') window.syncPinkSplitSelectorVisibility();
  const roomId = document.getElementById('roomId')?.value;
  const ci = document.getElementById('checkIn')?.value;
  const co = document.getElementById('checkOut')?.value;
  const banner = document.getElementById('liveRadarBanner');
  if (!banner) return;

  if (!roomId || !ci || !co) {
    banner.innerHTML = '';
    return;
  }

  const pinkPart = (roomId === 'VIL-103') ? (document.getElementById('pinkSplitPart')?.value || '') : '';
  const draftBooking = { room_id: roomId, notes: pinkPart ? `[PINK_UNIT: ${pinkPart}]` : '' };

  const existing = (window._smartRecentBookings || []).filter(b => {
    const vst = String(b.verification_status || '').trim().toLowerCase();
    return vst !== 'rejected' && vst !== 'pending' && vst !== 'phone_verified';
  });
  const sameRoomOverlap = existing.filter(b =>
    b.room_id === roomId &&
    !b.is_cancelled &&
    b.check_in && b.check_out &&
    b.check_in < co && b.check_out > ci
  );
  const clashes = sameRoomOverlap.filter(b => {
    if (roomId === 'VIL-103' && typeof window.doPinkSplitsConflict === 'function') {
      return window.doPinkSplitsConflict(draftBooking, b);
    }
    return true;
  });

  if (clashes.length > 0) {
    // Find free rooms for the same dates
    const allRooms = window._roomsCache || [];
    const busyRoomIds = new Set(
      existing.filter(b => !b.is_cancelled && b.check_in && b.check_out && b.check_in < co && b.check_out > ci)
        .map(b => b.room_id)
    );
    const freeRooms = allRooms.filter(r => !busyRoomIds.has(r.room_id) && r.room_id !== roomId);

    banner.innerHTML = `
      <div class="sbk-radar-box sbk-radar-conflict">
        <div style="font-weight:700;display:flex;align-items:center;gap:6px;">
          <span>⚠️ Conflict Warning:</span>
          <span>Room already booked for: <strong>${escapeHtml(clashes[0].guest_name || 'Guest')}</strong> (${clashes[0].check_in} → ${clashes[0].check_out})</span>
        </div>
        ${freeRooms.length > 0 ? `
          <div style="margin-top:6px;font-size:12px;">
            <strong>💡 Available alternatives for these dates:</strong>
            <div class="sbk-alt-rooms-bar">
              ${freeRooms.slice(0, 5).map(fr => `
                <button type="button" class="sbk-alt-room-btn" onclick="window.selectAlternativeRoom('${fr.room_id}')">
                  + Switch to ${propLabel(fr)}
                </button>
              `).join('')}
            </div>
          </div>
        ` : '<div style="margin-top:4px;font-size:11.5px;">All homestays in this category are occupied for these dates.</div>'}
      </div>
    `;
  } else if (roomId === 'VIL-103' && pinkPart && sameRoomOverlap.length > 0) {
    const otherPart = sameRoomOverlap.map(b => `${escapeHtml(b.guest_name || 'Guest')} (${escapeHtml(window.getPinkSplitPart?.(b) || 'Other Floor')})`).join(', ');
    banner.innerHTML = `
      <div class="sbk-radar-box sbk-radar-available">
        <span style="font-size:16px;">✅</span>
        <div>
          <strong>${escapeHtml(pinkPart)} Available!</strong> Other floor booked (${otherPart}) — Offline 2-part split ok.
        </div>
      </div>
    `;
  } else {
    banner.innerHTML = `
      <div class="sbk-radar-box sbk-radar-available">
        <span style="font-size:16px;">✅</span>
        <div>
          <strong>100% Available!</strong> No booking conflicts detected for this homestay on selected dates.
        </div>
      </div>
    `;
  }

  window.suggestDefaultPrice();
};

window.selectAlternativeRoom = function(roomId) {
  const sel = document.getElementById('roomId');
  if (sel) {
    sel.value = roomId;
    window.triggerLiveRadarCheck();
    window.suggestDefaultPrice();
  }
};

window.applyDayUsePreset = function() {
  const today = window.getHotelToday ? window.getHotelToday() : new Date(Date.now() - 11 * 3600 * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const ciEl = document.getElementById('checkIn');
  const coEl = document.getElementById('checkOut');
  const citEl = document.getElementById('checkInTime');
  const cotEl = document.getElementById('checkOutTime');
  if (ciEl) ciEl.value = today;
  if (coEl) coEl.value = today;
  if (citEl) citEl.value = '09:30';
  if (cotEl) cotEl.value = '16:30';
  const notice = document.getElementById('smartDayUseNotice');
  if (notice) notice.style.display = 'inline-flex';
  window.triggerLiveRadarCheck();
  window.recalcSmartPrice();
  if (window.fsn) fsn.info('Day-Use Preset Applied', 'Today 09:30 AM to 04:30 PM set. 1-day rate calculated.');
};

window.onSmartDateChange = function(source) {
  const ci = document.getElementById('checkIn')?.value;
  let co = document.getElementById('checkOut')?.value;

  // Only auto-advance if checkOut is strictly EARLIER than checkIn
  // If ci === co, it is a valid Same-Day / Day-Use booking!
  if (ci && co && co < ci) {
    const nextDate = new Date(new Date(ci).getTime() + 86400000).toISOString().slice(0, 10);
    document.getElementById('checkOut').value = nextDate;
    co = nextDate;
  }

  const notice = document.getElementById('smartDayUseNotice');
  if (notice) {
    notice.style.display = (ci && co && ci === co) ? 'inline-flex' : 'none';
  }

  window.triggerLiveRadarCheck();
  window.recalcSmartPrice();
};

window.suggestDefaultPrice = function(force = false) {
  const roomId = document.getElementById('roomId')?.value;
  const totInput = document.getElementById('totalAmount');
  if (!roomId || !totInput) return;

  const room = (window._roomsCache || []).find(r => r.room_id === roomId);
  const baseRate = (room && room.rent_per_night && !isNaN(Number(room.rent_per_night)))
    ? Number(room.rent_per_night)
    : 4500;

  const ci = document.getElementById('checkIn')?.value;
  const co = document.getElementById('checkOut')?.value;
  const guestsVal = parseInt(document.getElementById('guests')?.value || '2', 10) || 2;
  const nights = (ci && co) ? Math.max(calcNights(ci, co), 1) : 1;

  let pricing = null;
  if (window.UHH_SEASONAL && typeof window.UHH_SEASONAL.calculateStayPricing === 'function' && ci && co) {
    pricing = window.UHH_SEASONAL.calculateStayPricing(baseRate, ci, co, {
      roomId: room ? room.room_id : roomId,
      roomType: room ? room.unit_type : '',
      guests: guestsVal
    });
  }
  const calcTotal = pricing ? pricing.totalBase : (baseRate * nights);
  const calcPerDay = pricing ? pricing.effectiveNightlyRate : baseRate;

  // Show standard rate hint with 1-click restore button
  const hintEl = document.getElementById('smartStandardRateHint');
  if (hintEl) {
    const extraInfo = (pricing && pricing.extraGuestTotal > 0) ? ` · incl. +₹${pricing.extraGuestTotal.toLocaleString('en-IN')} (${pricing.extraGuests} extra pax)` : '';
    hintEl.innerHTML = `Std Rate: <strong>₹${calcTotal.toLocaleString('en-IN')}</strong> (${nights}N @ ₹${calcPerDay}/N${extraInfo}) <button type="button" onclick="window.applyStandardPrice(${calcTotal}, ${calcPerDay})" style="background:#F1F5F9;border:1px solid #CBD5E1;color:#3A071E;border-radius:4px;cursor:pointer;font-weight:700;padding:1px 6px;font-size:10.5px;margin-left:4px;">Apply Std</button>`;
  }

  const isUserCustomized = totInput.dataset.userCustomized === 'true';

  // Only auto-fill if user has NOT customized it, or if forced, or if empty
  if (force || (!isUserCustomized && (!totInput.value || totInput.dataset.autoFilled === 'true' || totInput.dataset.autofilled === 'true'))) {
    totInput.value = calcTotal;
    totInput.dataset.autoFilled = 'true';
    totInput.dataset.autofilled = 'true';
    const perDayInp = document.getElementById('perDayRate');
    if (perDayInp) {
      perDayInp.value = calcPerDay;
      perDayInp.dataset.autofilled = 'true';
    }
    window.recalcSmartPrice();
  }
};

window.applyStandardPrice = function(calcTotal, calcPerDay) {
  const totInput = document.getElementById('totalAmount');
  if (totInput) {
    delete totInput.dataset.userCustomized;
    totInput.dataset.autoFilled = 'true';
    totInput.dataset.autofilled = 'true';
    totInput.value = calcTotal;
  }
  const perDayInp = document.getElementById('perDayRate');
  if (perDayInp && calcPerDay) {
    perDayInp.value = calcPerDay;
    perDayInp.dataset.autofilled = 'true';
  }
  window.recalcSmartPrice();
};

window.onTotalAmountInput = function(el) {
  el.dataset.userCustomized = 'true';
  delete el.dataset.autoFilled;
  delete el.dataset.autofilled;
  window.recalcSmartPrice();
};

window.onAdvanceAmountInput = function(el) {
  window.recalcSmartPrice();
};

window.setQuickAdvance = function(val) {
  const tot = parseFloat(document.getElementById('totalAmount')?.value) || 0;
  const advInp = document.getElementById('advanceAmt');
  if (!advInp) return;
  if (val === 'full') {
    advInp.value = tot;
  } else if (val === '50%') {
    advInp.value = Math.round(tot / 2);
  } else {
    advInp.value = Number(val);
  }
  window.recalcSmartPrice();
};

let _smartPhoneDebounceTimer = null;
window.handleSmartPhoneInput = function(inputEl, selectId = 'guestPhoneCC') {
  if (inputEl && typeof window.syncPhoneCountryFromRaw === 'function') {
    window.syncPhoneCountryFromRaw(inputEl.value, selectId, inputEl);
  }
  clearTimeout(_smartPhoneDebounceTimer);
  _smartPhoneDebounceTimer = setTimeout(() => {
    window.onSmartPhoneInput(inputEl.value, selectId);
  }, 250);
};

window.handleSmartPhonePaste = function(e, inputEl, selectId = 'guestPhoneCC') {
  e.preventDefault();
  const pasteData = (e.clipboardData || window.clipboardData).getData('text') || '';
  if (typeof window.syncPhoneCountryFromRaw === 'function') {
    const parsed = window.syncPhoneCountryFromRaw(pasteData, selectId, inputEl);
    inputEl.value = parsed?.local || pasteData.replace(/\D/g, '');
  } else {
    const digits = pasteData.replace(/\D/g, '');
    inputEl.value = digits.slice(-10);
  }
  window.handleSmartPhoneInput(inputEl, selectId);
};

window.recalcSmartPrice = function() {
  const ci = document.getElementById('checkIn')?.value;
  const co = document.getElementById('checkOut')?.value;
  const isSameDay = !!(ci && co && ci === co);
  const nights = (ci && co) ? Math.max(calcNights(ci, co), 1) : 1;

  let pricing = null;
  if (window.UHH_SEASONAL && typeof window.UHH_SEASONAL.calculateStayPricing === 'function' && ci && co) {
    const roomId = document.getElementById('roomId')?.value;
    const room = (window._roomsCache || []).find(r => r.room_id === roomId);
    const base = Number(room?.rent_per_night) || 4500;
    const gVal = parseInt(document.getElementById('guests')?.value || '2', 10) || 2;
    pricing = window.UHH_SEASONAL.calculateStayPricing(base, ci, co, {
      roomId: room ? room.room_id : roomId,
      roomType: room ? room.unit_type : '',
      guests: gVal
    });
  }

  const tot = parseFloat(document.getElementById('totalAmount')?.value) || 0;
  const adv = parseFloat(document.getElementById('advanceAmt')?.value) || 0;
  const bal = Math.max(0, tot - adv);

  const nSummary = document.getElementById('smartNightsSummary');
  if (nSummary) {
    if (isSameDay) {
      const cit = (document.getElementById('checkInTime')?.value || '09:30').slice(0, 5);
      const cot = (document.getElementById('checkOutTime')?.value || '16:30').slice(0, 5);
      nSummary.innerHTML = `⚡ <strong>Day Use</strong> (${cit} → ${cot})`;
    } else {
      nSummary.textContent = `${nights} ${nights === 1 ? 'Night' : 'Nights'}`;
    }
  }

  const tSummary = document.getElementById('smartTotalSummary');
  if (tSummary) tSummary.textContent = `₹${tot.toLocaleString('en-IN')}`;

  const aSummary = document.getElementById('smartAdvanceSummary');
  if (aSummary) aSummary.textContent = `₹${adv.toLocaleString('en-IN')}`;

  const bSummary = document.getElementById('smartBalanceSummary');
  const bRow = document.getElementById('smartBalanceRow');
  if (bSummary) bSummary.textContent = `₹${Math.round(bal).toLocaleString('en-IN')}`;

  if (bRow) {
    if (bal <= 0 && tot > 0) {
      bRow.className = 'sbk-price-row balance zero';
      bSummary.textContent = '✅ Fully Paid in Advance';
    } else {
      bRow.className = 'sbk-price-row balance';
    }
  }

  // Show/hide advance details
  const advRow = document.getElementById('smartAdvDetailsRow');
  if (advRow) {
    advRow.style.display = adv > 0 ? 'grid' : 'none';
  }
};

window.onSmartPhoneInput = async function(val, selectId = 'guestPhoneCC') {
  const selCC = (document.getElementById(selectId)?.value || '91').replace(/\D/g, '') || '91';
  const pNorm = window.normalizePhone ? window.normalizePhone(val, selCC) : { core10: String(val).replace(/\D/g, '').slice(-10) };
  const clean = pNorm.core10 || '';
  const banner = document.getElementById('repeatGuestBanner') || document.getElementById('guestRatingWarning');
  if (!banner) return;

  if (clean.length >= 7) {
    const { data: pastStays, error } = await sb.from('guest_register')
      .select('guest_name, phone, check_in, check_out, total_amount, id_proof_photo_paths, id_proof_photo_path, id_proof_front_paths, id_proof_back_paths, id_proof_type, id_proof_no, client_rating, rating_notes, rooms(nickname, property_name)')
      .or(`phone.ilike.%${clean}%,notes.ilike.%${clean}%`)
      .neq('is_cancelled', true)
      .order('check_in', { ascending: false });

    if (!error && pastStays && pastStays.length > 0) {
      window._allReturningGuestStays = pastStays;
      const mostRecent = pastStays[0];
      const gNameInput = document.getElementById('guestName');
      if (gNameInput && !gNameInput.value) {
        gNameInput.value = mostRecent.guest_name || '';
      }

      const totalStays = pastStays.length;
      const totalSpent = pastStays.reduce((acc, curr) => acc + (Number(curr.total_amount) || 0), 0);
      const goodRatings = pastStays.filter(p => p.client_rating === 'good' || Number(p.client_rating) >= 4).length;
      const badRatings = pastStays.filter(p => p.client_rating === 'bad' || (p.client_rating && Number(p.client_rating) <= 2)).length;
      
      let ratingTagClass = 'normal';
      let ratingTagLabel = '⭐ Returning Guest';
      if (badRatings > 0) {
        ratingTagClass = 'warning';
        ratingTagLabel = `⚠️ Caution (${badRatings} Bad Flag)`;
      } else if (goodRatings > 0 || totalStays >= 2) {
        ratingTagClass = 'trusted';
        ratingTagLabel = '🌟 5-Star VIP Guest';
      }

      const lastProp = mostRecent.rooms?.nickname || mostRecent.rooms?.property_name || 'UHH Homestay';

      banner.innerHTML = `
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
              🏡 Last Stay: <strong>${escapeHtml(lastProp)}</strong> (${escapeHtml(mostRecent.check_in || '-')})
            </div>
            <div style="margin-top:10px;padding:8px 10px;background:rgba(255,255,255,0.08);border-radius:8px;border:1px dashed rgba(255,255,255,0.2);">
              <div style="font-size:11px;font-weight:800;color:#F8FAFC;margin-bottom:6px;display:flex;align-items:center;gap:5px;">
                <span>🏠 Previous Properties Stayed (${totalStays}):</span>
              </div>
              <div style="display:flex;flex-direction:column;gap:5px;">
                ${pastStays.slice(0, 4).map(p => {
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
            <button type="button" class="rg-btn primary" onclick="window.autoFillReturningGuestDetails ? window.autoFillReturningGuestDetails('${clean}') : window.reusePastGuestIds('${clean}')" title="Fill name, IDs, and link saved documents">
              ⚡ 1-Click Auto-Fill (Name &amp; Saved IDs)
            </button>
            <button type="button" class="rg-btn outline" onclick="if(window.viewGuestStayHistory) window.viewGuestStayHistory('${clean}')" title="View all past bookings">
              📜 View Stay History (${totalStays})
            </button>
          </div>
        </div>
      `;
      return;
    }
  }
  banner.innerHTML = '';
};

window.reusePastGuestIds = async function(phone) {
  const { data: past } = await sb.from('guest_register')
    .select('id_proof_photo_paths, id_proof_photo_path, id_proof_front_paths, id_proof_back_paths, id_proof_type, id_proof_no')
    .eq('phone', phone)
    .not('id_proof_photo_paths', 'is', null)
    .limit(1)
    .single();

  if (past) {
    window._rebookedGuestData = past;
    const typeEl = document.getElementById('idType');
    const noEl = document.getElementById('idNo');
    if (typeEl && past.id_proof_type) typeEl.value = past.id_proof_type;
    if (noEl && past.id_proof_no) noEl.value = past.id_proof_no;
    alert('✅ Previous ID proofs linked successfully! No need to re-upload.');
  }
};

window.loadSmartReceivers = async function() {
  const sel = document.getElementById('advReceivedBy');
  const secSel = document.getElementById('secReceivedBy');
  if (!sel && !secSel) return;

  let optionsHtml = '';
  if (typeof loadReceiveByHolders === 'function') {
    const data = await loadReceiveByHolders();
    const allReceivers = [...(data.owners || []), ...(data.manager || []), ...(data.employees || [])];
    const unique = [...new Set(allReceivers)];
    optionsHtml = '<option value="">-- Select Team Member --</option>' +
      unique.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
  } else {
    optionsHtml = `
      <option value="">-- Select Team Member --</option>
      <option value="Shahenshah">👑 Shahenshah (Owner)</option>
      <option value="Firoz">👑 Firoz (Owner)</option>
      <option value="Manager">👔 Manager</option>
      <option value="Caretaker">🧹 Caretaker</option>
    `;
  }
  if (sel) sel.innerHTML = optionsHtml;
  if (secSel) secSel.innerHTML = optionsHtml;
};

window.setSecurityDepositChoice = function(isYes) {
  const hidden = document.getElementById('hasSecurityDepositVal');
  const btnYes = document.getElementById('secBtnYes');
  const btnNo = document.getElementById('secBtnNo');
  const fields = document.getElementById('secDepositFields');
  if (hidden) hidden.value = isYes ? 'yes' : 'no';

  if (btnYes && btnNo) {
    if (isYes) {
      btnYes.style.background = '#059669';
      btnYes.style.color = '#FFFFFF';
      btnYes.style.borderColor = '#059669';
      btnNo.style.background = '#FFFFFF';
      btnNo.style.color = '#64748B';
      btnNo.style.borderColor = '#E2E8F0';
      if (fields) fields.style.display = 'block';
    } else {
      btnNo.style.background = '#DC2626';
      btnNo.style.color = '#FFFFFF';
      btnNo.style.borderColor = '#DC2626';
      btnYes.style.background = '#FFFFFF';
      btnYes.style.color = '#64748B';
      btnYes.style.borderColor = '#E2E8F0';
      if (fields) fields.style.display = 'none';
    }
  }
};

window.setReviewBookingChoice = function(isYes) {
  const hidden = document.getElementById('isReviewBookingVal');
  const btnYes = document.getElementById('reviewBtnYes');
  const btnNo = document.getElementById('reviewBtnNo');
  const badgeNote = document.getElementById('reviewBookingBadgeNote');
  if (hidden) hidden.value = isYes ? 'yes' : 'no';

  if (btnYes && btnNo) {
    if (isYes) {
      btnYes.style.background = '#D97706';
      btnYes.style.color = '#FFFFFF';
      btnYes.style.borderColor = '#D97706';
      btnNo.style.background = '#FFFFFF';
      btnNo.style.color = '#64748B';
      btnNo.style.borderColor = '#E2E8F0';
      if (badgeNote) badgeNote.style.display = 'block';
    } else {
      btnNo.style.background = '#475569';
      btnNo.style.color = '#FFFFFF';
      btnNo.style.borderColor = '#475569';
      btnYes.style.background = '#FFFFFF';
      btnYes.style.color = '#64748B';
      btnYes.style.borderColor = '#E2E8F0';
      if (badgeNote) badgeNote.style.display = 'none';
    }
  }
};

window.onSmartAdvModeChange = function(mode) {
  const label = document.getElementById('smartAdvReceivedByLabel');
  if (!label) return;
  if (mode === 'Cash') label.innerHTML = '💵 Cash Handed Over To *';
  else if (mode === 'UPI') label.innerHTML = '📱 UPI Received In *';
  else label.innerHTML = '💰 Received By *';
};

window.toggleAccordion = function(id) {
  const body = document.getElementById(id);
  const icon = document.getElementById(id + 'Icon');
  if (body) {
    const isClosed = body.style.display === 'none';
    body.style.display = isClosed ? 'block' : 'none';
    if (icon) icon.textContent = isClosed ? '▲' : '▼';
  }
};

window.saveSmartBooking = async function() {
  const btn = document.getElementById('smartSaveBtn');
  const errDiv = document.getElementById('smartAddBkErr');
  errDiv.innerHTML = '';

  const gn = document.getElementById('guestName')?.value?.trim();
  const ph = (typeof window.getCombinedPhoneValue === 'function')
    ? window.getCombinedPhoneValue('guestPhoneCC', 'guestPhone')
    : document.getElementById('guestPhone')?.value?.trim();
  const rid = document.getElementById('roomId')?.value;
  const ci = document.getElementById('checkIn')?.value;
  const co = document.getElementById('checkOut')?.value;
  const tot = parseFloat(document.getElementById('totalAmount')?.value) || 0;
  const adv = parseFloat(document.getElementById('advanceAmt')?.value) || 0;
  const advMode = document.getElementById('advMode')?.value || 'UPI';
  const receivedBy = document.getElementById('advReceivedBy')?.value || null;

  // Validations
  if (!gn) {
    errDiv.innerHTML = '<div class="error">⚠️ Guest Name is required.</div>';
    document.getElementById('guestName')?.focus();
    return;
  }
  if (!rid) {
    errDiv.innerHTML = '<div class="error">⚠️ Please select a homestay property.</div>';
    document.getElementById('roomId')?.focus();
    return;
  }
  if (!ci || !co) {
    errDiv.innerHTML = '<div class="error">⚠️ Check-in and Check-out dates are required.</div>';
    return;
  }
  if (co <= ci && document.getElementById('checkoutConfirmed')?.value !== 'no') {
    errDiv.innerHTML = '<div class="error">⚠️ Check-out date must be after Check-in date.</div>';
    return;
  }
  if (adv > 0 && !receivedBy) {
    errDiv.innerHTML = '<div class="error">⚠️ Since advance payment was taken, please select who received it.</div>';
    document.getElementById('advReceivedBy')?.focus();
    return;
  }

  btn.disabled = true;
  btn.textContent = '⏳ Checking Conflicts...';

  try {
    // 🚨 DUPLICATE & OVERLAP CHECK (Room + Dates)
    const isReview = (document.getElementById('isReviewBookingVal')?.value === 'yes') || (document.getElementById('isReviewBooking')?.checked || false);
    if (!isReview && window.sb) {
      const { data: exBookings, error: chkErr } = await sb.from('guest_register')
        .select('booking_id, guest_name, phone, room_id, check_in, check_out, booking_mode, total_amount, notes, is_cancelled, is_review_booking, verification_status')
        .eq('room_id', rid)
        .neq('is_cancelled', true);

      const selPinkPart = (rid === 'VIL-103') ? (document.getElementById('pinkSplitPart')?.value || '') : '';
      const draftSplitCheck = { room_id: rid, notes: selPinkPart ? `[PINK_UNIT: ${selPinkPart}]` : '' };

      if (!chkErr && exBookings && exBookings.length > 0) {
        const clashes = exBookings.filter(b => {
          if (b.is_review_booking) return false;
          const vst = String(b.verification_status || '').trim().toLowerCase();
          if (vst === 'rejected' || vst === 'pending' || vst === 'phone_verified') return false;
          const bIn = b.check_in;
          const bOut = b.check_out || b.check_in;
          if (!(bIn < co && bOut > ci)) return false;
          if (rid === 'VIL-103' && typeof window.doPinkSplitsConflict === 'function') {
            return window.doPinkSplitsConflict(draftSplitCheck, b);
          }
          return true;
        });

        if (clashes.length > 0) {
          const cleanGn = gn.toLowerCase();
          const cleanPh = (ph || '').replace(/\D/g, '');
          const exactDupes = clashes.filter(c => {
            const matchName = c.guest_name && c.guest_name.trim().toLowerCase() === cleanGn;
            const cPh = (c.phone || '').replace(/\D/g, '');
            const matchPhone = cleanPh.length >= 10 && cPh.length >= 10 && cleanPh === cPh;
            return matchName || matchPhone;
          });

          let warningTitle = '⚠️ DOUBLE BOOKING / OVERLAP WARNING!';
          let warningDetails = '';
          if (exactDupes.length > 0) {
            warningTitle = '🚨 EXACT DUPLICATE BOOKING WARNING!';
            warningDetails = `Guest "${gn}" ${ph ? '(' + ph + ') ' : ''}ke liye is property par already booking exist karti hai!\n\n`;
          }

          const clashList = clashes.map(c => {
            const modeLabel = c.booking_mode === 'Online-Airbnb' ? '🌐 Airbnb' : '🏠 Direct';
            return `• ${c.guest_name || 'Guest'} (${c.check_in} → ${c.check_out}) — ${modeLabel} — ₹${(c.total_amount || 0).toLocaleString('en-IN')}`;
          }).join('\n');

          const confirmMsg = `${warningTitle}\n\n` +
            warningDetails +
            `Property: ${rid}\n` +
            `Dates: ${ci} → ${co}\n\n` +
            `Existing Booking(s):\n${clashList}\n\n` +
            `Kya aap sach me duplicate / double booking save karna chahte hain?\n\n` +
            `• OK = Save Anyway (Double Booking confirm)\n` +
            `• Cancel = Ruko aur cancel karo`;

          const ok = confirm(confirmMsg);
          if (!ok) {
            btn.disabled = false;
            btn.textContent = '💾 Save Booking';
            errDiv.innerHTML = `<div class="error" style="background:#FEF2F2;border:1.5px solid #EF4444;color:#B91C1C;padding:10px 14px;border-radius:8px;font-size:13px;line-height:1.5;margin-top:10px;">` +
              `❌ <strong>Booking Cancelled:</strong> Is property par in dates (${ci} → ${co}) par pehle se booking exist karti hai (${escapeHtml(clashes[0].guest_name || 'Guest')}).` +
              `</div>`;
            return;
          }
        }
      }
    }

    btn.textContent = '⏳ Saving & Locking Booking...';
    const bkId = 'B' + Date.now();
    const nights = Math.max(calcNights(ci, co), 1);
    const perDayRate = Math.round(tot / nights);
    const checkoutConfirmed = document.getElementById('checkoutConfirmed')?.value !== 'no';
    const isOnline = document.getElementById('bookingMode')?.value === 'Online-Airbnb';
    const airbnbCode = document.getElementById('airbnbCode')?.value?.trim() || null;
    // isReview already checked above

    // Photos
    let photos = { firstPath: null, allPaths: null, frontPaths: null, backPaths: null };
    if (window._rebookedGuestData) {
      photos = {
        firstPath: window._rebookedGuestData.id_proof_photo_path,
        allPaths: window._rebookedGuestData.id_proof_photo_paths,
        frontPaths: window._rebookedGuestData.id_proof_front_paths,
        backPaths: window._rebookedGuestData.id_proof_back_paths
      };
    } else if (typeof uploadIdPhotos === 'function') {
      photos = await uploadIdPhotos(bkId);
      if (photos && photos.failedCount > 0) {
        btn.disabled = false;
        btn.textContent = '💾 Save Booking';
        errDiv.innerHTML = '<div class="error">⚠️ ID photo upload fail ho gaya, booking save nahi hui. Dobara try karo.</div>';
        return;
      }
    }

    const payStatus = isOnline ? 'Paid' : (adv >= tot && tot > 0 ? 'Paid' : (adv > 0 ? 'Partial' : 'Unpaid'));

    // Security Deposit details
    const hasSec = document.getElementById('hasSecurityDepositVal')?.value === 'yes';
    let secAmt = 0;
    let secMode = 'UPI';
    let secReceivedBy = '';
    if (hasSec) {
      secAmt = parseFloat(document.getElementById('secAmount')?.value) || 0;
      secMode = document.getElementById('secMode')?.value || 'UPI';
      secReceivedBy = document.getElementById('secReceivedBy')?.value || '';
    }

    let smartNotes = document.getElementById('bkNotes')?.value?.trim() || '';
    const altPh = (typeof window.getCombinedPhoneValue === 'function')
      ? window.getCombinedPhoneValue('guestAltPhoneCC', 'guestAltPhone')
      : document.getElementById('guestAltPhone')?.value?.trim();
    if (altPh) {
      smartNotes = smartNotes ? `${smartNotes} | [ALT_PHONE: ${altPh}]` : `[ALT_PHONE: ${altPh}]`;
    }

    const pinkPartToSave = (!isOnline && rid === 'VIL-103') ? (document.getElementById('pinkSplitPart')?.value || '') : '';
    if (pinkPartToSave) {
      smartNotes = smartNotes ? `${smartNotes} | [PINK_UNIT: ${pinkPartToSave}]` : `[PINK_UNIT: ${pinkPartToSave}]`;
    }

    if (isReview) {
      smartNotes = smartNotes ? `${smartNotes} | [⭐ Review Booking]` : '[⭐ Review Booking]';
    }

    if (hasSec && secAmt > 0) {
      const secJson = {
        amount: secAmt,
        status: 'collected',
        mode: secMode,
        receivedBy: secReceivedBy,
        receivedDate: new Date().toISOString().slice(0, 10)
      };
      smartNotes = smartNotes ? `${smartNotes} | [SECURITY_DEPOSIT:${JSON.stringify(secJson)}]` : `[SECURITY_DEPOSIT:${JSON.stringify(secJson)}]`;
    }

    const insertObj = {
      booking_id: bkId,
      guest_name: gn,
      phone: ph || null,
      room_id: rid,
      check_in: ci,
      check_out: co,
      check_in_time: document.getElementById('checkInTime')?.value || '14:00',
      check_out_time: document.getElementById('checkOutTime')?.value || '11:00',
      checkout_confirmed: checkoutConfirmed,
      guests: parseInt(document.getElementById('guests')?.value) || 2,
      booking_mode: isOnline ? 'Online-Airbnb' : 'Offline',
      airbnb_confirmation_code: airbnbCode,
      is_review_booking: isReview,
      total_amount: tot,
      per_day_rate: perDayRate,
      payment_status: payStatus,
      id_proof_type: document.getElementById('idType')?.value || 'Aadhar',
      id_proof_no: document.getElementById('idNo')?.value?.trim() || null,
      id_proof_photo_path: photos.firstPath,
      id_proof_photo_paths: photos.allPaths,
      id_proof_front_paths: photos.frontPaths,
      id_proof_back_paths: photos.backPaths,
      has_vehicle: !!(document.getElementById('vehicleNumber')?.value?.trim()),
      vehicle_name: document.getElementById('vehicleName')?.value?.trim() || null,
      vehicle_number: document.getElementById('vehicleNumber')?.value?.trim() || null,
      security_deposit_amount: (hasSec && secAmt > 0) ? secAmt : 0,
      security_deposit_status: (hasSec && secAmt > 0) ? 'collected' : 'none',
      security_deposit_mode: (hasSec && secAmt > 0) ? secMode : null,
      security_deposit_received_by: (hasSec && secAmt > 0) ? (secReceivedBy || null) : null,
      security_deposit_received_date: (hasSec && secAmt > 0) ? new Date().toISOString().slice(0, 10) : null,
      notes: smartNotes || null,
      booked_by: window.getCurrentUserAuditName ? window.getCurrentUserAuditName() : (SESSION.displayName || SESSION.role || 'Staff')
    };

    window._localBookingSavingIds = window._localBookingSavingIds || new Set();
    window._localBookingSavingIds.add(bkId);

    const { error: insErr } = window.safeDbInsert ? await window.safeDbInsert('guest_register', insertObj) : await sb.from('guest_register').insert(insertObj);
    if (insErr) throw insErr;

      if (window.UserActionAudit && typeof window.UserActionAudit.recordAction === 'function') {
        window.UserActionAudit.recordAction('booking_add', {
          bookingId: bkId,
          guestName: insertObj.guest_name,
          roomId: insertObj.room_id,
          checkIn: insertObj.check_in,
          checkOut: insertObj.check_out,
          totalAmount: insertObj.total_amount,
          paymentStatus: insertObj.payment_status,
          bookingMode: insertObj.booking_mode || 'Direct'
        });
      }

      if (window.notifications) {
        const amtFmt = Number(insertObj.total_amount || 0).toLocaleString('en-IN');
        window.notifications.notify?.({
          type: 'booking', icon: '📅',
          title: `📅 New Booking: ${insertObj.room_id} (₹${amtFmt})`,
          message: `${insertObj.guest_name || 'Guest'} — ${insertObj.room_id}`,
          sub: `Check-in: ${insertObj.check_in || '-'} • ₹${amtFmt}`,
          page: 'bookings', sound: 'booking',
          entityId: bkId, entityType: 'booking'
        });
        window.notifications.sendEventPush?.({
          title: `📅 New Booking: ${insertObj.guest_name || 'Guest'}`,
          body: `${insertObj.room_id} · Check-in ${insertObj.check_in || '-'} to ${insertObj.check_out || '-'} · ₹${amtFmt}`,
          page: 'bookings', entityId: bkId, entityType: 'booking', tag: `bk-add-${bkId}`
        });
      }

    // Record payment if advance > 0
    if (adv > 0) {
      const payObj = {
        booking_id: bkId,
        amount: adv,
        payment_mode: advMode,
        payment_date: ci,
        paid_at: new Date().toISOString(),
        received_by: receivedBy,
        handover_status: advMode === 'Cash' ? 'in_hand' : 'handed_over',
        notes: 'Advance booking deposit',
        created_by: SESSION.userId || null
      };
      if (window.safeDbInsert) {
        await window.safeDbInsert('payment_history', payObj);
      } else {
        await sb.from('payment_history').insert(payObj);
      }

      if (window.UserActionAudit && typeof window.UserActionAudit.recordAction === 'function') {
        window.UserActionAudit.recordAction('payment_add', {
          bookingId: bkId,
          guestName: insertObj.guest_name,
          roomId: insertObj.room_id,
          amount: adv,
          mode: advMode,
          receivedBy: receivedBy,
          paymentDate: ci,
          notes: 'Advance booking deposit'
        });
      }
    }

    // Automated WhatsApp Operations: Direct Guest Booking Pass & Booking Group Alert
    try {
      const roomSelectEl = document.getElementById('roomId');
      const roomText = roomSelectEl?.selectedOptions[0]?.text || insertObj.room_id;
      const bkPayload = {
        booking_id: bkId,
        guest_name: insertObj.guest_name,
        phone: insertObj.phone,
        room_id: insertObj.room_id,
        room_name: roomText,
        booking_mode: insertObj.booking_mode,
        check_in: insertObj.check_in,
        check_out: insertObj.check_out,
        check_in_time: insertObj.check_in_time || '14:00',
        check_out_time: insertObj.check_out_time || '11:00',
        total_amount: insertObj.total_amount,
        advance: adv,
        payment_status: insertObj.payment_status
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
        Promise.allSettled(pList).finally(() => window._localBookingSavingIds?.delete(bkId));
      } else {
        window._localBookingSavingIds?.delete(bkId);
      }
    } catch(e) {
      window._localBookingSavingIds?.delete(bkId);
      console.warn('WhatsApp trigger error in smart bookings:', e);
    }

    if (window.notifications) {
      const amtFmt = Number(insertObj.total_amount || 0).toLocaleString('en-IN');
      window.notifications.sendEventPush?.({
        title: `📅 New Booking: ${insertObj.guest_name || 'Guest'}`,
        body: `${insertObj.room_id} · Check-in ${insertObj.check_in || '-'} to ${insertObj.check_out || '-'} · ₹${amtFmt}`,
        category: 'booking',
        roomId: insertObj.room_id,
        page: 'bookings',
        entityId: bkId,
        entityType: 'booking',
        tag: `bk-add-${bkId}`
      });
    }

    if (window.fsn?.toast) {
      fsn.toast('🎉 Booking Saved Successfully!');
    } else {
      alert('🎉 Booking Saved Successfully!');
    }

    // Refresh and navigate to bookings list
    window._bookingPrefill = null;
    renderSmartManageBookings();

  } catch (err) {
    console.error('Error saving booking:', err);
    errDiv.innerHTML = `<div class="error">❌ Failed to save booking: ${escapeHtml(err.message)}</div>`;
    btn.disabled = false;
    btn.textContent = '💾 Confirm & Save Booking';
  }
};

// =====================================================================
// 7.5 MULTI-PROPERTY WIZARD CONTROLLER & COMBINED RECEIPT GENERATOR
// =====================================================================

window.switchBookingWizardMode = function(mode) {
  window._sbkWizardMode = mode;
  const currentData = {
    guestName: document.getElementById('guestName')?.value || '',
    guestPhone: document.getElementById('guestPhone')?.value || '',
    checkIn: document.getElementById('checkIn')?.value || '',
    checkOut: document.getElementById('checkOut')?.value || '',
    checkInTime: document.getElementById('checkInTime')?.value || '14:00',
    checkOutTime: document.getElementById('checkOutTime')?.value || '11:00',
    advanceAmt: Number(document.getElementById(mode === 'multi' ? 'advanceAmt' : 'multiAdvanceAmt')?.value || 0),
    advMode: document.getElementById('advMode')?.value || 'UPI',
    advReceivedBy: document.getElementById('advReceivedBy')?.value || '',
    idType: document.getElementById('idType')?.value || 'Aadhar',
    idNo: document.getElementById('idNo')?.value || ''
  };
  renderSmartAddBooking(currentData);
};

window.renderMultiPropertyBooking = function(prefill = {}) {
  window._sbkWizardMode = 'multi';
  renderSmartAddBooking(prefill);
};

window.onMultiDateChange = function() {
  const ciEl = document.getElementById('checkIn');
  const coEl = document.getElementById('checkOut');
  if (!ciEl || !coEl) return;
  const ci = ciEl.value;
  const co = coEl.value;
  if (!ci || !co) return;

  const d1 = new Date(ci);
  const d2 = new Date(co);
  const diffDays = Math.max(1, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)));

  const nightsEl = document.getElementById('multiSummaryNights');
  if (nightsEl) nightsEl.textContent = `${diffDays} Night${diffDays > 1 ? 's' : ''}`;

  const bookings = window._cachedBookings || [];
  const rooms = window._cachedRooms || [];

  rooms.forEach(r => {
    const card = document.getElementById(`propCard_${r.room_id}`);
    const badge = document.getElementById(`radarBadge_${r.room_id}`);
    const amtInput = document.getElementById(`amt_${r.room_id}`);

    const clash = bookings.find(b => b.room_id === r.room_id && !b.is_cancelled && b.check_in && b.check_out && b.check_in < co && b.check_out > ci);
    const isClash = !!clash;

    if (badge) {
      badge.style.background = isClash ? '#FEF2F2' : '#F0FDF4';
      badge.style.color = isClash ? '#DC2626' : '#15803D';
      badge.textContent = isClash ? `⚠️ Busy (${escapeHtml(clash.guest_name || 'Booked')})` : '✅ Available';
    }

    if (card) {
      const cb = document.getElementById(`cb_${r.room_id}`);
      if (!cb || !cb.checked) {
        card.style.borderColor = isClash ? '#FECACA' : '#E2E8F0';
        card.style.background = isClash ? '#FFFDFD' : '#FFFFFF';
      }
    }

    if (amtInput && !amtInput.dataset.customized) {
      amtInput.value = (r.rent_per_night || 3499) * diffDays;
    }
  });

  window.recalcMultiTotals();
};

window.onMultiRoomCheckChange = function(rid) {
  const cb = document.getElementById(`cb_${rid}`);
  const card = document.getElementById(`propCard_${rid}`);
  const config = document.getElementById(`config_${rid}`);
  if (!cb || !card) return;

  if (cb.checked) {
    card.style.borderColor = '#4F46E5';
    card.style.background = '#F5F3FF';
    card.style.boxShadow = '0 4px 12px rgba(79, 70, 229, 0.12)';
    if (config) config.style.display = 'flex';
  } else {
    card.style.borderColor = '#E2E8F0';
    card.style.background = '#FFFFFF';
    card.style.boxShadow = 'none';
    if (config) config.style.display = 'none';
  }

  window.recalcMultiTotals();
};

window.recalcMultiTotals = function(manualTotal = false) {
  const checkedBoxes = Array.from(document.querySelectorAll('.multi-room-cb:checked'));
  const count = checkedBoxes.length;

  let totalGuests = 0;
  let autoCalculatedTotal = 0;

  checkedBoxes.forEach(cb => {
    const rid = cb.dataset.rid;
    const gVal = Number(document.getElementById(`guests_${rid}`)?.value || 2);
    const aVal = Number(document.getElementById(`amt_${rid}`)?.value || 0);
    totalGuests += gVal;
    autoCalculatedTotal += aVal;
  });

  const countEl = document.getElementById('multiSummaryCount');
  if (countEl) countEl.textContent = `${count} Homestay${count !== 1 ? 's' : ''}`;

  const guestsEl = document.getElementById('multiSummaryGuests');
  if (guestsEl) guestsEl.textContent = `${totalGuests} Guests`;

  const totalInput = document.getElementById('multiTotalAmount');
  if (totalInput && !manualTotal) {
    totalInput.value = autoCalculatedTotal;
  }

  const grandTotal = Number(totalInput?.value || 0);
  const advInput = document.getElementById('multiAdvanceAmt');
  const advance = Number(advInput?.value || 0);
  const balance = Math.max(0, grandTotal - advance);

  const sumTotalEl = document.getElementById('multiSummaryTotal');
  if (sumTotalEl) sumTotalEl.textContent = `₹${grandTotal.toLocaleString('en-IN')}`;

  const sumAdvEl = document.getElementById('multiSummaryAdvance');
  if (sumAdvEl) sumAdvEl.textContent = `₹${advance.toLocaleString('en-IN')}`;

  const sumBalEl = document.getElementById('multiSummaryBalance');
  if (sumBalEl) sumBalEl.textContent = `₹${balance.toLocaleString('en-IN')}`;

  const btn = document.getElementById('btnSaveMultiBooking');
  if (btn) {
    btn.textContent = `💾 Confirm & Save Multi-Property Booking (${count} Homestay${count !== 1 ? 's' : ''})`;
  }
};

window.selectAllAvailableRooms = function() {
  const ci = document.getElementById('checkIn')?.value;
  const co = document.getElementById('checkOut')?.value;
  const bookings = window._cachedBookings || [];

  document.querySelectorAll('.multi-room-cb').forEach(cb => {
    const rid = cb.dataset.rid;
    const clash = bookings.find(b => b.room_id === rid && !b.is_cancelled && b.check_in && b.check_out && b.check_in < co && b.check_out > ci);
    if (!clash) {
      cb.checked = true;
      window.onMultiRoomCheckChange(rid);
    }
  });
  window.recalcMultiTotals();
};

window.clearMultiRoomsSelection = function() {
  document.querySelectorAll('.multi-room-cb').forEach(cb => {
    cb.checked = false;
    window.onMultiRoomCheckChange(cb.dataset.rid);
  });
  window.recalcMultiTotals();
};

window.saveMultiSmartBooking = async function() {
  const errDiv = document.getElementById('smartAddBkErr');
  const btn = document.getElementById('btnSaveMultiBooking');
  if (errDiv) errDiv.innerHTML = '';

  const guestName = document.getElementById('guestName')?.value?.trim();
  const rawPhone = document.getElementById('guestPhone')?.value?.trim();
  const selCC = (document.getElementById('guestPhoneCC')?.value || '91').replace(/\D/g, '') || '91';
  const combinedPhone = (typeof window.getCombinedPhoneValue === 'function')
    ? window.getCombinedPhoneValue('guestPhoneCC', 'guestPhone')
    : ((rawPhone || '').replace(/\D/g, '').slice(-10));
  const cleanPhoneDigits = (combinedPhone || '').replace(/\D/g, '');
  const ci = document.getElementById('checkIn')?.value;
  const co = document.getElementById('checkOut')?.value;
  const checkInTime = document.getElementById('checkInTime')?.value || '14:00';
  const checkOutTime = document.getElementById('checkOutTime')?.value || '11:00';

  if (!guestName) {
    errDiv.innerHTML = '<div class="error" style="color:#DC2626;background:#FEF2F2;padding:10px;border-radius:8px;">⚠️ Please enter the Guest Name.</div>';
    document.getElementById('guestName')?.focus();
    return;
  }
  const phoneInvalid = selCC === '91' ? (cleanPhoneDigits.length !== 10) : (cleanPhoneDigits.length < 8);
  if (!combinedPhone || phoneInvalid) {
    errDiv.innerHTML = `<div class="error" style="color:#DC2626;background:#FEF2F2;padding:10px;border-radius:8px;">⚠️ Please enter a valid ${selCC === '91' ? '10-digit Indian' : 'international'} mobile number for WhatsApp receipts.</div>`;
    document.getElementById('guestPhone')?.focus();
    return;
  }
  if (!ci || !co) {
    errDiv.innerHTML = '<div class="error" style="color:#DC2626;background:#FEF2F2;padding:10px;border-radius:8px;">⚠️ Please select Check-in and Check-out dates.</div>';
    return;
  }
  if (co <= ci) {
    errDiv.innerHTML = '<div class="error" style="color:#DC2626;background:#FEF2F2;padding:10px;border-radius:8px;">⚠️ Check-out date must be after Check-in date.</div>';
    return;
  }

  const checkedBoxes = Array.from(document.querySelectorAll('.multi-room-cb:checked'));
  if (checkedBoxes.length === 0) {
    errDiv.innerHTML = '<div class="error" style="color:#DC2626;background:#FEF2F2;padding:10px;border-radius:8px;">⚠️ Please select at least one homestay property for this booking.</div>';
    return;
  }

  // Clash check confirmation
  const bookings = window._cachedBookings || [];
  const clashedNames = [];
  checkedBoxes.forEach(cb => {
    const rid = cb.dataset.rid;
    const clash = bookings.find(b => {
      if (b.room_id !== rid || b.is_cancelled || b.is_review_booking || !b.check_in || !b.check_out) return false;
      const vst = String(b.verification_status || '').trim().toLowerCase();
      if (vst === 'rejected' || vst === 'pending' || vst === 'phone_verified') return false;
      return b.check_in < co && b.check_out > ci;
    });
    if (clash) {
      const room = (window._cachedRooms || []).find(r => r.room_id === rid);
      clashedNames.push(room?.nickname || room?.property_name || rid);
    }
  });

  if (clashedNames.length > 0) {
    const ok = confirm(`⚠️ Warning: The following homestay(s) already have existing bookings during these dates:\n• ${clashedNames.join('\n• ')}\n\nDo you want to proceed and save anyway?`);
    if (!ok) return;
  }

  const grandTotal = Number(document.getElementById('multiTotalAmount')?.value || 0);
  const totalAdvance = Number(document.getElementById('multiAdvanceAmt')?.value || 0);
  const advMode = document.getElementById('advMode')?.value || 'UPI';
  const advReceivedBy = document.getElementById('advReceivedBy')?.value || '';

  if (totalAdvance > 0 && !advReceivedBy) {
    errDiv.innerHTML = '<div class="error" style="color:#DC2626;background:#FEF2F2;padding:10px;border-radius:8px;">⚠️ Since advance payment was received, please select who received it.</div>';
    document.getElementById('advReceivedBy')?.focus();
    return;
  }

  btn.disabled = true;
  btn.textContent = '⏳ Creating Multi-Property Reservation...';

  try {
    const cleanGuestSlug = guestName.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8);
    const stayGroupId = `GRP-${cleanGuestSlug}-${cleanPhoneDigits.slice(-4)}-${Math.floor(1000 + Math.random() * 9000)}`;

    const idType = document.getElementById('idType')?.value || 'Aadhar';
    const idNo = document.getElementById('idNo')?.value?.trim() || null;
    const vehicleName = document.getElementById('vehicleName')?.value?.trim() || null;
    const vehicleNumber = document.getElementById('vehicleNumber')?.value?.trim() || null;
    const notes = document.getElementById('bkNotes')?.value?.trim() || '';

    // Calculate individual properties and advance allocation
    const roomItems = checkedBoxes.map(cb => {
      const rid = cb.dataset.rid;
      const room = (window._cachedRooms || []).find(r => r.room_id === rid);
      const guests = parseInt(document.getElementById(`guests_${rid}`)?.value) || 2;
      const amt = Number(document.getElementById(`amt_${rid}`)?.value || 0);
      return {
        room_id: rid,
        room_name: room?.nickname || room?.property_name || rid,
        unit_no: room?.unit_no || '',
        guests: guests,
        total_amount: amt
      };
    });

    const sumRoomTotals = roomItems.reduce((acc, r) => acc + r.total_amount, 0);

    // Proportionate advance split
    let remainingAdv = totalAdvance;
    const roomAdvMap = {};
    const isReview = (document.getElementById('isReviewBookingVal')?.value === 'yes');
    const hasSec = (document.getElementById('hasSecurityDepositVal')?.value === 'yes');
    let secAmt = 0;
    let secMode = 'UPI';
    let secReceivedBy = '';
    if (hasSec) {
      secAmt = parseFloat(document.getElementById('secAmount')?.value) || 0;
      secMode = document.getElementById('secMode')?.value || 'UPI';
      secReceivedBy = document.getElementById('secReceivedBy')?.value || '';
    }

    const roomInserts = roomItems.map((r, idx) => {
      let roomAdv = 0;
      if (totalAdvance > 0) {
        if (idx === roomItems.length - 1) {
          roomAdv = remainingAdv;
        } else if (sumRoomTotals > 0) {
          roomAdv = Math.round(totalAdvance * (r.total_amount / sumRoomTotals));
          remainingAdv -= roomAdv;
        }
      }

      const bkId = 'B' + Date.now() + '_' + (idx + 1);
      roomAdvMap[r.room_id] = roomAdv;
      const payStatus = totalAdvance >= grandTotal && grandTotal > 0 ? 'Paid' : (roomAdv > 0 ? 'Partial' : 'Unpaid');

      return {
        booking_id: bkId,
        guest_name: guestName,
        phone: combinedPhone,
        room_id: r.room_id,
        check_in: ci,
        check_out: co,
        check_in_time: checkInTime,
        check_out_time: checkOutTime,
        checkout_confirmed: true,
        guests: r.guests,
        booking_mode: 'Offline',
        is_review_booking: isReview,
        total_amount: r.total_amount,
        payment_status: payStatus,
        stay_group_id: stayGroupId,
        id_proof_type: idType,
        id_proof_no: idNo,
        has_vehicle: !!vehicleNumber,
        vehicle_name: vehicleName,
        vehicle_number: vehicleNumber,
        security_deposit_amount: (hasSec && secAmt > 0 && idx === 0) ? secAmt : 0,
        security_deposit_status: (hasSec && secAmt > 0 && idx === 0) ? 'collected' : 'none',
        security_deposit_mode: (hasSec && secAmt > 0 && idx === 0) ? secMode : null,
        security_deposit_received_by: (hasSec && secAmt > 0 && idx === 0) ? (secReceivedBy || null) : null,
        security_deposit_received_date: (hasSec && secAmt > 0 && idx === 0) ? new Date().toISOString().slice(0, 10) : null,
        notes: `Multi-Property Booking [Group: ${stayGroupId}] (${roomItems.length} Homestays: ${roomItems.map(x => x.room_name).join(', ')})${idNo ? ` | [ID: ${idType} - ${idNo}]` : ''}${isReview ? ' | [⭐ Review Booking]' : ''}${(hasSec && secAmt > 0 && idx === 0) ? ` | [SECURITY_DEPOSIT:{"amount":${secAmt},"status":"collected","mode":"${secMode}","receivedBy":"${secReceivedBy}"}]` : ''}. ${notes}`.trim(),
        booked_by: window.getCurrentUserAuditName ? window.getCurrentUserAuditName() : (SESSION?.displayName || SESSION?.role || 'Staff')
      };
    });

    // Batch insert bookings
    let createdBookings = null;
    let insErr = null;
    if (window.safeDbInsert) {
      const bRes = await window.safeDbInsert('guest_register', roomInserts);
      createdBookings = bRes?.data;
      insErr = bRes?.error;
    } else {
      const bRes = await sb.from('guest_register').insert(roomInserts).select();
      createdBookings = bRes?.data;
      insErr = bRes?.error;
    }
    if (insErr) throw insErr;

    // 📋 Audit log for Developer (Multi-Booking)
    if (window.UserActionAudit && typeof window.UserActionAudit.recordAction === 'function') {
      roomInserts.forEach(r => {
        window.UserActionAudit.recordAction('booking_add', {
          bookingId: r.booking_id,
          guestName: r.guest_name,
          roomId: r.room_id,
          checkIn: r.check_in,
          checkOut: r.check_out,
          totalAmount: r.total_amount,
          paymentStatus: r.payment_status,
          bookingMode: r.booking_mode || 'Direct'
        });
      });
    }

    if (window.notifications && roomInserts.length > 0) {
      const r0 = roomInserts[0];
      const totalMulti = roomInserts.reduce((s, r) => s + Number(r.total_amount || 0), 0).toLocaleString('en-IN');
      window.notifications.notify?.({
        type: 'booking', icon: '📅',
        title: `📅 New Multi-Unit Booking (${roomInserts.length}): ₹${totalMulti}`,
        message: `${r0.guest_name || 'Guest'} — ${roomInserts.map(r => r.room_id).join(', ')}`,
        sub: `Check-in: ${r0.check_in || '-'} • ₹${totalMulti}`,
        page: 'bookings', sound: 'booking',
        entityId: r0.booking_id, entityType: 'booking'
      });
      window.notifications.sendEventPush?.({
        title: `📅 New Booking: ${r0.guest_name || 'Guest'} (${roomInserts.length} Units)`,
        body: `${roomInserts.map(r => r.room_id).join(', ')} · Check-in ${r0.check_in || '-'} · ₹${totalMulti}`,
        page: 'bookings', entityId: r0.booking_id, entityType: 'booking', tag: `bk-add-${r0.booking_id}`
      });
    }

    // Update flats status (non-blocking: a slow/flaky network here must
    // never leave the button stuck on "Creating..." after bookings saved)
    for (const r of roomItems) {
      try {
        await Promise.race([
          sb.from('flats_status').upsert({
            room_id: r.room_id,
            status: 'Booked'
          }, { onConflict: 'room_id' }),
          new Promise(res => setTimeout(res, 5000))
        ]);
      } catch (fsErr) {
        console.warn('Flats status update warning:', fsErr);
      }
    }

    // Record advance in payment_history for all booked homestays
    if (totalAdvance > 0) {
      const bksToProcess = (createdBookings && createdBookings.length > 0) ? createdBookings : roomInserts;
      const payDate = ci || new Date().toISOString().slice(0, 10);
      const handoverStatus = (advMode === 'Cash' && !['Firoz', 'Shahenshah'].includes(advReceivedBy)) ? 'in_hand' : 'handed_over';
      const meta = typeof approvalMeta === 'function' ? approvalMeta() : {};

      for (const cbk of bksToProcess) {
        const roomAdv = roomAdvMap[cbk.room_id] || 0;
        if (roomAdv > 0) {
          const roomObj = roomItems.find(x => x.room_id === cbk.room_id);
          const payPayload = {
            booking_id: cbk.booking_id,
            amount: roomAdv,
            payment_mode: advMode,
            received_by: advReceivedBy,
            payment_date: payDate,
            paid_at: new Date().toISOString(),
            handover_status: handoverStatus,
            notes: `Advance for ${roomObj?.room_name || cbk.room_id} (Group: ${stayGroupId})`,
            created_by: SESSION?.userId || null,
            ...meta
          };

          const pRes = window.safeDbInsert ? await window.safeDbInsert('payment_history', payPayload) : await sb.from('payment_history').insert(payPayload);
          if (pRes?.error) {
            console.warn('Payment insert with meta warning:', pRes.error.message);
            delete payPayload.verification_status;
            delete payPayload.verified_by;
            delete payPayload.verified_at;
            const retryRes = window.safeDbInsert ? await window.safeDbInsert('payment_history', payPayload) : await sb.from('payment_history').insert(payPayload);
            if (retryRes?.error) {
              console.error('CRITICAL: Payment history insert failed:', retryRes.error);
            }
          }

          if (typeof recalcPaymentStatus === 'function') {
            await recalcPaymentStatus(cbk.booking_id);
          }

          if (window.UserActionAudit && typeof window.UserActionAudit.recordAction === 'function') {
            window.UserActionAudit.recordAction('payment_add', {
              bookingId: cbk.booking_id,
              guestName: guestName,
              roomId: cbk.room_id,
              amount: roomAdv,
              mode: advMode,
              receivedBy: advReceivedBy,
              paymentDate: payDate,
              notes: payPayload.notes
            });
          }
        }
      }
    }

    // Show celebratory multi-booking success modal with instant receipts
    window.showMultiBookingSuccessModal({
      guestName: guestName,
      phone: combinedPhone,
      stayGroupId: stayGroupId,
      checkIn: ci,
      checkOut: co,
      rooms: roomItems,
      grandTotal: grandTotal,
      advancePaid: totalAdvance,
      balanceDue: Math.max(0, grandTotal - totalAdvance),
      advMode: advMode,
      advReceivedBy: advReceivedBy
    });
    btn.disabled = false;
    btn.textContent = `💾 Confirm & Save Multi-Property Booking (${checkedBoxes.length} Homestays)`;

  } catch (err) {
    console.error('Error saving multi-property booking:', err);
    errDiv.innerHTML = `<div class="error" style="color:#DC2626;background:#FEF2F2;padding:10px;border-radius:8px;">❌ Failed to save multi-property booking: ${escapeHtml(err.message)}</div>`;
    btn.disabled = false;
    btn.textContent = `💾 Confirm & Save Multi-Property Booking (${checkedBoxes.length} Homestays)`;
  }
};

window.showMultiBookingSuccessModal = function(data) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.style.zIndex = '99999';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };

  modal.innerHTML = `
    <div class="modal-box" style="max-width:560px;border-radius:18px;text-align:center;padding:28px 24px;box-shadow:0 25px 50px -12px rgba(0,0,0,0.25);">
      <div style="font-size:46px;margin-bottom:8px;">🎉</div>
      <h2 style="font-size:22px;font-weight:900;color:#0F172A;margin:0 0 6px;">Multi-Property Booking Confirmed!</h2>
      <div style="font-size:13px;color:#64748B;margin-bottom:18px;">
        Successfully booked <strong>${data.rooms.length} homestays</strong> for <strong>${escapeHtml(data.guestName)}</strong>
      </div>

      <!-- Details Summary Card -->
      <div style="background:#F8FAFC;border:1.5px solid #E2E8F0;border-radius:14px;padding:16px;text-align:left;margin-bottom:20px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;padding-bottom:10px;border-bottom:1px dashed #CBD5E1;">
          <div>
            <div style="font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;">Group ID</div>
            <code style="font-size:13px;font-weight:800;color:#4F46E5;">${escapeHtml(data.stayGroupId)}</code>
          </div>
          <div style="text-align:right;">
            <div style="font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;">Dates</div>
            <div style="font-size:13px;font-weight:800;color:#0F172A;">${data.checkIn} → ${data.checkOut}</div>
          </div>
        </div>

        <div style="font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;margin-bottom:6px;">Homestays Included:</div>
        <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:14px;">
          ${data.rooms.map((r, i) => `
            <div style="display:flex;justify-content:space-between;align-items:center;background:#fff;border:1px solid #E2E8F0;border-radius:8px;padding:8px 12px;font-size:12.5px;">
              <span style="font-weight:700;color:#0F172A;">${i + 1}. ${escapeHtml(r.room_name)} ${r.unit_no ? `(Unit ${escapeHtml(r.unit_no)})` : ''}</span>
              <span style="font-weight:800;color:#059669;">₹${r.total_amount.toLocaleString('en-IN')}</span>
            </div>
          `).join('')}
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;background:#EEF2FF;border-radius:10px;padding:12px;text-align:center;">
          <div>
            <div style="font-size:11px;color:#4338CA;font-weight:600;">Total Bill</div>
            <div style="font-size:15px;font-weight:900;color:#312E81;">₹${data.grandTotal.toLocaleString('en-IN')}</div>
          </div>
          <div>
            <div style="font-size:11px;color:#047857;font-weight:600;">Advance Paid</div>
            <div style="font-size:15px;font-weight:900;color:#065F46;">₹${data.advancePaid.toLocaleString('en-IN')}</div>
          </div>
          <div>
            <div style="font-size:11px;color:#B91C1C;font-weight:600;">Balance Due</div>
            <div style="font-size:15px;font-weight:900;color:#991B1B;">₹${data.balanceDue.toLocaleString('en-IN')}</div>
          </div>
        </div>
      </div>

      <!-- Action Buttons -->
      <div style="display:flex;flex-direction:column;gap:10px;">
        <button type="button" style="width:100%;padding:14px;background:#4F46E5;color:#fff;border:none;border-radius:12px;font-size:15px;font-weight:800;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;box-shadow:0 4px 14px rgba(79,70,229,0.35);"
          onclick="this.closest('.modal-overlay').remove(); window.openMultiPropertyReceiptModal('${escapeHtml(data.stayGroupId)}');">
          🏢 View / Print Combined Group Receipt
        </button>

        <button type="button" style="width:100%;padding:12px;background:#25D366;color:#fff;border:none;border-radius:12px;font-size:14.5px;font-weight:800;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;"
          onclick="this.closest('.modal-overlay').remove(); window.openMultiPropertyReceiptModal('${escapeHtml(data.stayGroupId)}');">
          📱 Send WhatsApp Multi-Property Voucher
        </button>

        <button type="button" class="outline" style="width:100%;padding:11px;border-radius:10px;font-weight:700;font-size:13px;"
          onclick="this.closest('.modal-overlay').remove(); renderSmartManageBookings();">
          📋 Back to Bookings List
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
};

// =====================================================================
// 8. BACKWARD COMPATIBILITY & OVERRIDES
// =====================================================================
// Preserve original references for graceful fallback
if (typeof window.renderManageBookings === 'function' && !window.renderClassicManageBookings) {
  window.renderClassicManageBookings = window.renderManageBookings;
}
if (typeof window.renderAddBooking === 'function' && !window.renderClassicAddBooking) {
  window.renderClassicAddBooking = window.renderAddBooking;
}

// Override with Smart Next-Gen Views
window.renderManageBookings = renderSmartManageBookings;
window.renderAddBooking = renderSmartAddBooking;

// ═══ DIGITAL GUEST PASS & MOBILE WELCOME CARD MODAL ═══
window.openGuestPassModal = function(bookingId, phone, guestName) {
  const origin = window.location.origin;
  const welcomeUrl = `${origin}/welcome.html?b=${encodeURIComponent(bookingId)}`;
  const passUrl = `${origin}/guest.html?id=${encodeURIComponent(bookingId)}`;
  const targetWa = (typeof window.toWhatsAppPhone === 'function')
    ? window.toWhatsAppPhone(phone)
    : (() => { const d = String(phone || '').replace(/[^0-9]/g, ''); return d.length === 10 ? '91' + d : d; })();
  const waMsg = encodeURIComponent(`Namaste ${guestName || 'Guest'} ji!\n\nWelcome to The Unique Haven Homes. Aapki property & stay welcome card (Photos, 1-Tap Wi-Fi, Google Map, Caretaker, House Rules & ID Check-in) neeche link par open karein:\n${welcomeUrl}\n\nDigital Stay Pass & Receipts:\n${passUrl}`);
  const waLink = targetWa ? `https://wa.me/${targetWa}?text=${waMsg}` : '';

  let overlay = document.getElementById('guestPassModalOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'guestPassModalOverlay';
    document.body.appendChild(overlay);
  }

  overlay.innerHTML = `
    <div style="position:fixed;inset:0;background:rgba(15,23,42,0.7);backdrop-filter:blur(8px);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;" onclick="if(event.target===this)document.getElementById('guestPassModalOverlay').innerHTML=''">
      <div style="width:100%;max-width:540px;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,0.3);animation:uhhPageEntrance 0.22s ease-out;">
        <div style="padding:16px 20px;background:#1F0A10;color:#fff;display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #E3B45A;">
          <div style="font-weight:800;font-size:16px;display:flex;align-items:center;gap:8px;">
            <span>📱</span> Mobile Welcome Screen &amp; Stay Pass
          </div>
          <button onclick="document.getElementById('guestPassModalOverlay').innerHTML=''" style="background:none !important;border:none !important;color:#fff !important;font-size:20px;cursor:pointer;padding:0 !important;box-shadow:none !important;">✕</button>
        </div>
        <div style="padding:20px;display:flex;flex-direction:column;gap:14px;">
          <div style="font-size:13px;color:#475569;">
            Send <strong>${escapeHtml(guestName || 'Guest')}</strong> (#${bookingId}) their personalized <strong>TV-Style Mobile Welcome Card</strong> with room photos, 1-tap Wi-Fi, map directions, rules &amp; Stay Pass.
          </div>

          <div style="background:#FAF5EF;border:1px solid #EAE0D2;border-radius:12px;padding:12px;">
            <div style="font-size:11px;font-weight:800;color:#3A071E;text-transform:uppercase;margin-bottom:4px;">📱 Interactive Mobile Welcome Link (9:16 Card)</div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
              <div style="font-family:monospace;font-size:12px;color:#0F172A;word-break:break-all;">${welcomeUrl}</div>
              <button class="btn-sm" onclick="navigator.clipboard.writeText('${welcomeUrl}');this.textContent='Copied!';setTimeout(()=>this.textContent='Copy',2000);" style="flex-shrink:0;background:#3A071E;color:#fff;font-weight:700;">Copy</button>
            </div>
          </div>

          <div style="background:#F8FAFC;border:1px dashed #CBD5E1;border-radius:12px;padding:12px;">
            <div style="font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;margin-bottom:4px;">🪪 Digital Stay Pass &amp; GST Receipt</div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
              <div style="font-family:monospace;font-size:12px;color:#0F172A;word-break:break-all;">${passUrl}</div>
              <button class="btn-sm" onclick="navigator.clipboard.writeText('${passUrl}');this.textContent='Copied!';setTimeout(()=>this.textContent='Copy',2000);" style="flex-shrink:0;background:#0F172A;color:#fff;font-weight:700;">Copy</button>
            </div>
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:4px;">
            <a href="${welcomeUrl}" target="_blank" class="btn" style="flex:1;background:#3A071E;color:#fff;text-align:center;text-decoration:none;padding:10px;border-radius:10px;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center;gap:6px;">
              📱 Preview Mobile Welcome
            </a>
            <a href="${passUrl}" target="_blank" class="btn" style="flex:1;background:#0F172A;color:#fff;text-align:center;text-decoration:none;padding:10px;border-radius:10px;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center;gap:6px;">
              🪪 Stay Pass
            </a>
            ${waLink ? `
              <a href="${waLink}" target="_blank" class="btn" style="flex:1 1 100%;background:#16A34A;color:#fff;text-align:center;text-decoration:none;padding:11px;border-radius:10px;font-weight:800;font-size:13.5px;display:flex;align-items:center;justify-content:center;gap:6px;">
                💬 Send Mobile Welcome Card on WhatsApp
              </a>
            ` : ''}
          </div>
        </div>
      </div>
    </div>
  `;
};

// =====================================================================
// 9. LATE CHECKOUT & EARLY CHECKOUT MODALS & CONTROLLERS
// =====================================================================

window.openLateCheckoutModal = async function(bookingId) {
  if (!bookingId) return;
  const { data: bk } = await sb.from('guest_register').select('*, rooms(nickname, unit_no, property_name, checkin_manager, caretaker_phone)').eq('booking_id', bookingId).single();
  if (!bk) {
    if (window.fsn) fsn.error('Error', 'Booking not found');
    else alert('Booking not found');
    return;
  }
  const currentOut = bk.check_out || new Date().toISOString().slice(0, 10);
  const currentTime = bk.check_out_time || '11:00';
  const propName = propLabel(bk.rooms) || bk.room_id;

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.id = 'lateCheckoutModalOverlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };
  modal.innerHTML = `
    <div class="modal-box" style="max-width:480px;border-radius:14px;padding:22px;">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
        <span style="font-size:24px;">🌇</span>
        <h2 style="margin:0;font-size:18px;color:var(--dark);">Grant Late Check-Out</h2>
      </div>
      <div style="font-size:12.5px;color:var(--muted);margin-bottom:14px;line-height:1.4;">
        Guest: <strong style="color:var(--dark);">${escapeHtml(bk.guest_name)}</strong> &bull; Flat: <strong style="color:var(--dark);">${escapeHtml(propName)}</strong><br>
        Current Check-out: <strong>${currentOut} at ${currentTime}</strong>
      </div>

      <div class="form-group" style="margin-bottom:12px;">
        <label style="font-weight:700;font-size:13px;display:block;margin-bottom:6px;">Select New Check-Out Time *</label>
        <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:6px;margin-bottom:8px;">
          <button type="button" class="btn-sm" style="padding:8px 4px;font-weight:700;font-size:11.5px;background:#FEF3C7;color:#92400E;border:1px solid #FCD34D;border-radius:8px;cursor:pointer;" onclick="document.getElementById('lateCoTime').value='14:00'">🕑 02:00 PM</button>
          <button type="button" class="btn-sm" style="padding:8px 4px;font-weight:700;font-size:11.5px;background:#FEF3C7;color:#92400E;border:1.5px solid #F59E0B;border-radius:8px;cursor:pointer;" onclick="document.getElementById('lateCoTime').value='16:30'">🕟 04:30 PM</button>
          <button type="button" class="btn-sm" style="padding:8px 4px;font-weight:700;font-size:11.5px;background:#FEF3C7;color:#92400E;border:1px solid #FCD34D;border-radius:8px;cursor:pointer;" onclick="document.getElementById('lateCoTime').value='18:00'">🕕 06:00 PM</button>
        </div>
        <input id="lateCoTime" type="time" value="16:30" style="font-size:15px;font-weight:700;width:100%;padding:9px 10px;border-radius:8px;border:1.5px solid #CBD5E1;" />
      </div>

      <div class="form-group" style="margin-bottom:12px;">
        <label style="font-weight:700;font-size:13px;display:block;margin-bottom:4px;">Additional Late Checkout Fee ₹ <small style="color:var(--muted);">(Enter 0 if complimentary)</small></label>
        <input id="lateCoFee" type="number" value="0" min="0" step="100" placeholder="0" style="font-size:15px;font-weight:700;width:100%;padding:9px 10px;border-radius:8px;border:1.5px solid #CBD5E1;" />
      </div>

      <div class="form-group" style="margin-bottom:14px;">
        <label style="font-weight:700;font-size:13px;display:block;margin-bottom:4px;">Reason / Notes for Housekeeping</label>
        <input id="lateCoNotes" type="text" placeholder="e.g. Evening flight at 7 PM / Approved by Praveen" value="Late checkout approved till 04:30 PM" style="font-size:13px;width:100%;padding:9px 10px;border-radius:8px;border:1.5px solid #CBD5E1;" />
      </div>

      <div style="background:#FFFBEB;border:1px solid #FDE68A;padding:10px 12px;border-radius:8px;margin-bottom:16px;font-size:12px;color:#92400E;display:flex;align-items:flex-start;gap:6px;">
        <span>🧹</span>
        <div><strong>Housekeeping Protection:</strong> Caretakers &amp; cleaning staff will see checkout at this new time and will NOT disturb the guest at 11:00 AM.</div>
      </div>

      <div style="display:flex;gap:8px;">
        <button type="button" onclick="this.closest('.modal-overlay').remove()" style="flex:1;padding:11px;background:#E2E8F0;color:#334155;border:none;border-radius:8px;font-weight:700;cursor:pointer;">Cancel</button>
        <button type="button" id="btnSaveLateCheckout" onclick="window.saveLateCheckout('${bk.booking_id}', this)" style="flex:2;padding:11px;background:#D97706;color:#fff;border:none;border-radius:8px;font-weight:800;font-size:13.5px;cursor:pointer;">💾 Confirm Late Check-Out</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
};

window.saveLateCheckout = async function(bookingId, btn) {
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Saving...'; }
  try {
    const newTime = document.getElementById('lateCoTime')?.value || '16:30';
    const fee = parseFloat(document.getElementById('lateCoFee')?.value) || 0;
    const noteText = document.getElementById('lateCoNotes')?.value?.trim() || '';

    const { data: bk } = await sb.from('guest_register').select('*').eq('booking_id', bookingId).single();
    if (!bk) throw new Error('Booking not found');

    const updatedTotal = (bk.total_amount || 0) + fee;
    const today = new Date().toISOString().slice(0, 10);
    const feeNote = fee > 0 ? ` (+₹${fee} late fee)` : ' (Complimentary)';
    const newNote = (bk.notes ? bk.notes + ' | ' : '') + `Late checkout at ${newTime} on ${today}${feeNote}: ${noteText}`;

    const { error } = await sb.from('guest_register').update({
      check_out_time: newTime,
      total_amount: updatedTotal,
      notes: newNote
    }).eq('booking_id', bookingId);

    if (error) throw error;

    document.getElementById('lateCheckoutModalOverlay')?.remove();
    if (window.fsn) fsn.success('Late Checkout Confirmed', `✅ Departure time set to ${newTime}${fee > 0 ? ` · ₹${fee} added to total bill` : ''}`);
    
    // Refresh drawer and boards
    if (window.openBookingDrawer) window.openBookingDrawer(bookingId);
    if (window.renderSmartManageBookings) window.renderSmartManageBookings(true);
    if (window.renderFlatsStatus) window.renderFlatsStatus();
    if (typeof window.renderCalendar === 'function') window.renderCalendar();
  } catch(err) {
    alert('Failed to update late checkout: ' + err.message);
    if (btn) { btn.disabled = false; btn.textContent = '💾 Confirm Late Check-Out'; }
  }
};

window.drawerQuickCheckout = function(bookingId, roomId) {
  window.closeBookingDrawer();
  if (typeof window.quickCheckout === 'function') {
    window.quickCheckout(bookingId, roomId);
  } else if (typeof quickCheckout === 'function') {
    quickCheckout(bookingId, roomId);
  } else {
    alert('Checkout function unavailable');
  }
};

