// ═══════════════════════════════════════════════════════════
// 🔔 REAL-TIME NOTIFICATIONS - Clean version
// ═══════════════════════════════════════════════════════════

(function() {
  function dedupeHistoryArray(arr) {
    if (!Array.isArray(arr)) return [];
    const seen = new Set();
    const result = [];
    for (const item of arr) {
      if (!item) continue;
      const key = item.dbId ? `db:${item.dbId}` : `${item.type||''}:${item.entityId||''}:${(item.title||'').trim()}:${(item.message||'').trim()}`;
      if (!seen.has(key)) {
        seen.add(key);
        result.push(item);
      }
    }
    return result;
  }

  function isStoreNotification(item) {
    if (!item) return false;
    const t = (item.title || '').toLowerCase();
    const m = (item.message || '').toLowerCase();
    const p = (item.page || '').toLowerCase();
    const et = (item.entityType || '').toLowerCase();
    return et === 'store' || p === 'store' || t.includes('inventory') || t.includes('stock') || m.includes('inventory');
  }

  let rawHist = [];
  try {
    rawHist = JSON.parse(localStorage.getItem('uh_notif_history') || '[]');
    // Filter out store/inventory notifications as Store is not used
    rawHist = rawHist.filter(x => !isStoreNotification(x));
    localStorage.removeItem('uhhs_notified_low_inventory');
  } catch(e) {}
  const NOTIF = {
    channels: [],
    history: dedupeHistoryArray(rawHist),
    maxHistory: 50,
    isMuted: localStorage.getItem('uh_notif_muted') === 'true',
    started: false
  };
  try { localStorage.setItem('uh_notif_history', JSON.stringify(NOTIF.history)); } catch(e) {}

  // ─── Sound (Apple / Luxury Hospitality Harmonic Chime Synthesizer) ───
  let _sharedAudioCtx = null;
  function getAudioContext() {
    try {
      if (!_sharedAudioCtx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) _sharedAudioCtx = new AudioCtx();
      }
      if (_sharedAudioCtx && _sharedAudioCtx.state === 'suspended') {
        _sharedAudioCtx.resume().catch(() => {});
      }
      return _sharedAudioCtx;
    } catch(e) {
      return null;
    }
  }

  // Mobile Web Audio Unlocker (Unlocks iOS Safari & Chrome Mobile audio pipeline on first gesture)
  function initAudioUnlock() {
    const unlock = () => {
      try {
        const ctx = getAudioContext();
        if (ctx) {
          if (ctx.state === 'suspended') ctx.resume().catch(() => {});
          // Play a silent 1-sample buffer to unlock iOS Safari hardware audio pipeline
          const buffer = ctx.createBuffer(1, 1, 22050);
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(ctx.destination);
          source.start(0);
        }
      } catch(e) {}
      ['touchstart', 'touchend', 'click', 'keydown', 'pointerdown'].forEach(ev => {
        document.removeEventListener(ev, unlock, true);
      });
    };
    ['touchstart', 'touchend', 'click', 'keydown', 'pointerdown'].forEach(ev => {
      document.addEventListener(ev, unlock, { once: true, passive: true, capture: true });
    });
  }
  if (typeof document !== 'undefined') {
    initAudioUnlock();
  }

  function resolveNotifCategory(cfgOrType) {
    const raw = typeof cfgOrType === 'string'
      ? cfgOrType
      : (cfgOrType?.category || cfgOrType?.type || cfgOrType?.entityType || cfgOrType?.page || '');
    const t = String(raw).toLowerCase().trim();
    if (!t) return 'system';
    if (t.includes('payment') || t === 'upi' || t === 'receipt' || t === 'due') return 'payment';
    if (t === 'checkin' || t === 'arrival') return 'checkin';
    if (t === 'checkout' || t === 'departure') return 'checkout';
    if (t === 'hr' || t.includes('attendance') || t.includes('advance') || t.includes('petrol') || t === 'salary' || t === 'shift' || t === 'employees') return 'hr';
    if (t.includes('maint') || t === 'repair' || t === 'issue') return 'maintenance';
    if (t === 'task' || t === 'tasks' || t === 'housekeeping') return 'task';
    if (t.includes('whatsapp') || t === 'wa' || t === 'lead' || t === 'whatsapp-hub') return 'whatsapp';
    if (t.includes('book') || t === 'pending_approval' || t === 'cancel') return 'booking';
    if (t === 'reminder' || t === 'reminders' || t === 'system' || t === 'info') return 'system';
    return 'booking';
  }

  function isRoleNotificationAllowed(cat, cfg) {
    // 🧺 Laundry payment: sirf Owner ko notification, staff ko kabhi nahi
    if (cfg?.laundryPayment === true) return String(window.SESSION?.role || '').toLowerCase().trim() === 'owner';
    // 🔒 Laundry entry + owner private task notification PERMANENT OFF
    if (cfg?.private === true || cfg?.ownerPrivate === true) return false;
    if (String(cfg?.page||'').toLowerCase() === 'laundry' || String(cfg?.category||cfg?.type||cfg?.entityType||'').toLowerCase() === 'laundry') return false;
    const pLow = String(cfg?.page || '').toLowerCase();
    if (cat === 'whatsapp' || ['whatsapp-hub', 'whatsapp', 'reviews-followup'].includes(pLow)) {
      if (typeof window.canAccessWhatsAppAutomation === 'function' && !window.canAccessWhatsAppAutomation()) {
        return false;
      }
    }
    const role = String(window.SESSION?.role || '').toLowerCase().trim();
    if (!role) return true;
    if (role === 'owner') {
      if (['task', 'hr', 'whatsapp'].includes(cat)) return false;
      const p = String(cfg?.page || '').toLowerCase();
      if (['tasks', 'whatsapp-hub', 'whatsapp', 'employees', 'user-mgmt'].includes(p)) return false;
    }
    if (role === 'caretaker') {
      if (cat === 'pending_approval' || cat === 'payment' || cat === 'hr' || cat === 'whatsapp') return false;
      const pCt = String(cfg?.page || '').toLowerCase();
      if (pCt === 'pendingapprovals') return false;
      if (!['booking', 'checkin', 'checkout', 'task', 'maintenance', 'system'].includes(cat)) return false;
      const ridRaw = cfg?.room_id || cfg?.roomId || '';
      if (ridRaw) {
        return typeof window.isRoomAssignedToCaretaker === 'function'
          ? window.isRoomAssignedToCaretaker(ridRaw)
          : false;
      }
      if (cfg?.caretakerBroadcast === true) return true;
      return false;
    }
    if (role === 'employee' || role === 'staff') {
      if (!['task', 'hr', 'maintenance', 'system'].includes(cat)) return false;
    }
    return true;
  }

  function playSound(type) {
    if (NOTIF.isMuted) return;
    try {
      const prefs = window.notifSettings?.get?.();
      if (prefs && (prefs.master === false || prefs.sound === false)) return;
    } catch (e) {}
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      // Harmonic chords with gentle attack and warm exponential decay
      const presets = {
        booking: [
          { freq: 523.25, time: 0, dur: 0.35, gain: 0.22 },    // C5
          { freq: 659.25, time: 0.08, dur: 0.35, gain: 0.24 },  // E5
          { freq: 783.99, time: 0.16, dur: 0.45, gain: 0.26 },  // G5
          { freq: 1046.5, time: 0.24, dur: 0.70, gain: 0.30 }   // C6 (crystal bell)
        ],
        payment: [
          { freq: 587.33, time: 0, dur: 0.3, gain: 0.22 },     // D5
          { freq: 880.00, time: 0.09, dur: 0.35, gain: 0.25 },   // A5
          { freq: 1174.66, time: 0.18, dur: 0.65, gain: 0.28 }   // D6
        ],
        checkin: [
          { freq: 440.00, time: 0, dur: 0.35, gain: 0.22 },    // A4
          { freq: 554.37, time: 0.1, dur: 0.5, gain: 0.25 }     // C#5
        ],
        checkout: [
          { freq: 554.37, time: 0, dur: 0.3, gain: 0.22 },
          { freq: 440.00, time: 0.1, dur: 0.45, gain: 0.24 }
        ],
        task: [
          { freq: 493.88, time: 0, dur: 0.3, gain: 0.20 },
          { freq: 659.25, time: 0.1, dur: 0.45, gain: 0.24 }
        ],
        info: [
          { freq: 523.25, time: 0, dur: 0.25, gain: 0.20 },
          { freq: 659.25, time: 0.08, dur: 0.4, gain: 0.22 }
        ]
      };

      const notes = presets[type] || presets.info;
      notes.forEach(({ freq, time, dur, gain }) => {
        setTimeout(() => {
          try {
            if (ctx.state === 'suspended') ctx.resume().catch(() => {});
            const osc = ctx.createOscillator();
            const gainNode = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, ctx.currentTime);
            gainNode.gain.setValueAtTime(0.001, ctx.currentTime);
            gainNode.gain.linearRampToValueAtTime(gain, ctx.currentTime + 0.02);
            gainNode.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
            osc.connect(gainNode);
            gainNode.connect(ctx.destination);
            osc.start(ctx.currentTime);
            osc.stop(ctx.currentTime + dur);
          } catch(err) {}
        }, time * 1000);
      });
    } catch(e) {}
  }

  function vibrate(pattern) {
    if (NOTIF.isMuted) return;
    try {
      const prefs = window.notifSettings?.get?.();
      if (prefs && (prefs.master === false || prefs.vibrate === false)) return;
      navigator.vibrate && navigator.vibrate(pattern);
    } catch(e) {}
  }

  // ─── History (Strict Deduplication) ───
  function saveHist(n) {
    if (!n || isStoreNotification(n)) return;
    const now = Date.now();
    const sig = `${n.type||''}:${n.entityId||''}:${(n.title||'').trim()}:${(n.message||'').trim()}`;

    // Deduplicate against existing notifications in history
    const existing = NOTIF.history.find(item => {
      if (n.dbId && item.dbId && n.dbId === item.dbId) return true;
      const itemSig = `${item.type||''}:${item.entityId||''}:${(item.title||'').trim()}:${(item.message||'').trim()}`;
      if (itemSig === sig) {
        const itemAge = now - new Date(item.time || 0).getTime();
        return itemAge < 30 * 60 * 1000; // 30 min dedupe window
      }
      return false;
    });

    if (existing) {
      existing.time = new Date().toISOString();
      if (n.dbId && !existing.dbId) existing.dbId = n.dbId;
      localStorage.setItem('uh_notif_history', JSON.stringify(NOTIF.history));
      updateBadge();
      return;
    }

    const entry = { ...n, id: now + Math.random(), read: false, time: new Date().toISOString() };
    NOTIF.history.unshift(entry);
    NOTIF.history = dedupeHistoryArray(NOTIF.history);
    if (NOTIF.history.length > NOTIF.maxHistory) NOTIF.history = NOTIF.history.slice(0, NOTIF.maxHistory);
    localStorage.setItem('uh_notif_history', JSON.stringify(NOTIF.history));
    updateBadge();
    // ✅ PERSIST TO DB (background, non-blocking)
    persistNotificationDB(entry);
  }

  // ─── Persist to DB (background) ───
  async function persistNotificationDB(n) {
    if (!window.sb || !window.SESSION?.userId) return;
    try {
      const { data, error } = await sb.from('notifications').insert({
        user_id: window.SESSION.userId,
        type: n.type || 'info',
        icon: n.icon || '🔔',
        title: n.title || '',
        message: n.message || '',
        page: n.page || null,
        data: {
          sub: (typeof n.sub === 'string' && n.sub) ? n.sub : null,
          entityId: n.entityId || null,
          entityType: n.entityType || null,
          room_id: n.room_id || null
        }
      }).select('id').single();
      if (!error && data) {
        // Store DB id so we can update read status later
        const local = NOTIF.history.find(x => x.id === n.id);
        if (local) local.dbId = data.id;
        localStorage.setItem('uh_notif_history', JSON.stringify(NOTIF.history));
      }
    } catch(e) { console.warn('Notif DB persist failed:', e); }
  }

  // ─── Fetch unread from DB (on login, strictly deduplicated) ───
  async function fetchUnreadFromDB() {
    if (!window.sb || !window.SESSION?.userId) return;
    try {
      const { data, error } = await sb.from('notifications')
        .select('*')
        .eq('user_id', window.SESSION.userId)
        .eq('is_read', false)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) return console.warn('Notif fetch error:', error);
      if (!data || data.length === 0) return;

      const existingDbIds = new Set(NOTIF.history.map(x => x.dbId).filter(Boolean));
      const newOnes = [];

      data.forEach(d => {
        if (existingDbIds.has(d.id)) return;
        const dbRoomId = d.data?.room_id || d.room_id || null;
        if (!isRoleNotificationAllowed(d.type || 'info', { ...d.data, page: d.page, room_id: dbRoomId })) return;
        // Check if matching item already in local history by entityId or title+message
        const localMatch = NOTIF.history.find(h =>
          (h.dbId && h.dbId === d.id) ||
          (d.data?.entityId && h.entityId === d.data.entityId && h.type === d.type) ||
          ((h.title || '').trim() === (d.title || '').trim() && (h.message || '').trim() === (d.message || '').trim())
        );

        if (localMatch) {
          localMatch.dbId = d.id; // Associate DB ID
          return;
        }

        newOnes.push({
          id: Date.now() + Math.random(),
          dbId: d.id,
          type: d.type,
          icon: d.icon || '🔔',
          title: d.title,
          message: d.message,
          page: d.page,
          sub: (typeof d.data?.sub === 'string' && d.data.sub) ? d.data.sub : undefined,
          entityId: d.data?.entityId || null,
          entityType: d.data?.entityType || null,
          room_id: dbRoomId,
          read: false,
          time: d.created_at
        });
      });

      if (newOnes.length > 0) {
        NOTIF.history = dedupeHistoryArray([...newOnes, ...NOTIF.history]).slice(0, NOTIF.maxHistory);
        localStorage.setItem('uh_notif_history', JSON.stringify(NOTIF.history));
        updateBadge();
        console.log('🔔 Loaded', newOnes.length, 'unread notifications from DB (deduplicated)');
      } else {
        localStorage.setItem('uh_notif_history', JSON.stringify(NOTIF.history));
        updateBadge();
      }
    } catch(e) { console.warn('Notif DB fetch failed:', e); }
  }

  // ─── Proactive Check for Pending Website Bookings ───
  async function checkPendingWebsiteBookings() {
    if (!window.sb || !window.SESSION?.role) return;
    if (window.SESSION.investorId || window.SESSION.role === 'caretaker') return;
    try {
      const { data: pendings, error } = await sb.from('guest_register')
        .select('booking_id, guest_name, phone, room_id, total_amount, check_in, check_out, notes')
        .in('verification_status', ['pending', 'phone_verified'])
        .neq('is_cancelled', true);

      const pwaBadge = document.getElementById('pwa-approvals-badge');
      if (pwaBadge) {
        if (pendings && pendings.length > 0) {
          pwaBadge.textContent = pendings.length;
          pwaBadge.style.display = 'inline-block';
        } else {
          pwaBadge.style.display = 'none';
        }
      }

      if (error || !pendings || pendings.length === 0) return;

      let addedAny = false;
      for (const b of pendings) {
        const alreadyNotified = NOTIF.history.some(h => (h.entityId === b.booking_id && (h.type === 'pending_approval' || h.type === 'booking')));
        if (!alreadyNotified) {
          let roomName = b.room_id;
          try {
            const { data: r } = await sb.from('rooms').select('nickname, unit_no').eq('room_id', b.room_id).single();
            if (r) roomName = (r.nickname || '') + (r.unit_no ? ' (' + r.unit_no + ')' : '');
          } catch(e) {}

          const totalFormatted = Number(b.total_amount || 0).toLocaleString('en-IN');
          notify({
            type: 'pending_approval',
            icon: '🟡',
            title: `🌐 Website Booking Awaiting Approval! (₹${totalFormatted})`,
            message: `${b.guest_name || 'Guest'} — ${roomName}`,
            sub: `Check-in: ${b.check_in || '-'} • ₹${totalFormatted} • Click to Review & Approve`,
            page: 'pendingApprovals',
            sound: 'booking',
            entityId: b.booking_id,
            entityType: 'booking'
          });
          addedAny = true;
        }
      }
      if (addedAny) {
        updateBadge();
      }
    } catch(e) { console.warn('checkPendingWebsiteBookings failed:', e); }
  }

  // ─── Mark read in DB ───
  async function markReadDB(dbIds) {
    if (!window.sb || !window.SESSION?.userId || !dbIds?.length) return;
    try {
      await sb.from('notifications')
        .update({ is_read: true })
        .in('id', dbIds);
    } catch(e) { console.warn('Notif markRead failed:', e); }
  }

  // ─── Clear all from DB ───
  async function clearAllDB() {
    if (!window.sb || !window.SESSION?.userId) return;
    try {
      await sb.from('notifications')
        .delete()
        .eq('user_id', window.SESSION.userId);
    } catch(e) { console.warn('Notif clearAll failed:', e); }
  }

  function updateBadge() {
    const visibleHist = (window.SESSION?.role === 'caretaker')
      ? NOTIF.history.filter(n => isRoleNotificationAllowed(n.type || 'info', n))
      : NOTIF.history;
    const unread = visibleHist.filter(n => !n.read).length;
    document.querySelectorAll('.notif-bell-badge').forEach(b => {
      if (unread > 0) {
        b.textContent = unread > 99 ? '99+' : unread;
        b.style.display = 'flex';
        b.classList.remove('badge-pop');
        void b.offsetWidth;
        b.classList.add('badge-pop');
      } else {
        b.style.display = 'none';
      }
    });

    // Trigger bell swing animation
    const bellBtns = document.querySelectorAll('.topbar-icon-btn[title*="Notification"], #topbarNotifBtn, #notifBellBtn');
    bellBtns.forEach(btn => {
      btn.classList.remove('bell-ring-active');
      void btn.offsetWidth;
      btn.classList.add('bell-ring-active');
    });
  }

  // ─── Toast ───
  function showToast(n) {
    let c = document.getElementById('notifToastContainer');
    if (!c) {
      c = document.createElement('div');
      c.id = 'notifToastContainer';
      document.body.appendChild(c);
    }
    const t = document.createElement('div');
    t.className = 'notif-toast notif-' + (n.type || 'info');

    // Build quick actions if applicable
    let actionsHtml = '';
    const bkId = n.booking_id || n.entityId || (n.data && n.data.booking_id);
    const phone = n.phone || (n.data && n.data.phone);
    if (bkId) {
      actionsHtml += `<button type="button" class="notif-action-chip" onclick="event.stopPropagation();if(window.openBookingDrawer)window.openBookingDrawer('${bkId}');else navigate('bookings');">View Stay ➔</button>`;
    }
    if (phone) {
      actionsHtml += `<button type="button" class="notif-action-chip wa" onclick="event.stopPropagation();window.open('https://wa.me/91${String(phone).replace(/[^0-9]/g,'').slice(-10)}','_blank');">💬 WhatsApp</button>`;
    } else if (n.page && !bkId) {
      actionsHtml += `<button type="button" class="notif-action-chip outline" onclick="event.stopPropagation();navigate('${n.page}');">Open ➔</button>`;
    }

    t.innerHTML = `
      <div class="notif-icon-wrap">${n.icon || '🔔'}</div>
      <div class="notif-body">
        <div class="notif-title">${n.title || 'Notification'}</div>
        <div class="notif-msg">${n.message || ''}</div>
        ${typeof n.sub === 'string' && n.sub ? `<div class="notif-sub">${n.sub}</div>` : ''}
        ${actionsHtml ? `<div class="notif-actions-row">${actionsHtml}</div>` : ''}
      </div>
      <button class="notif-close" title="Dismiss">✕</button>
      <div class="notif-progress-line"></div>
    `;
    c.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));

    let dismissed = false;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      t.classList.add('dismissing');
      setTimeout(() => t.remove(), 280);
    };

    t.onclick = e => {
      if (e.target.classList.contains('notif-close') || e.target.closest('.notif-action-chip')) {
        dismiss();
        return;
      }
      if (typeof window.openNotificationTarget === 'function') {
        window.openNotificationTarget(n);
      } else if (n.page && typeof navigate === 'function') {
        try { navigate(n.page); } catch(err) {}
      }
      dismiss();
    };

    setTimeout(dismiss, 6800);
  }

  // ─── Native Web Push Notifications (PWA Native Notification API) ───
  async function showNativeNotification(cfg) {
    if (!('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    try {
      const prefs = window.notifSettings?.get?.();
      if (prefs && !cfg._forceTest && (prefs.master === false || prefs.push === false)) return;
    } catch (e) {}

    const cat = resolveNotifCategory(cfg);
    const prefs = (window.notifSettings && window.notifSettings.get) ? window.notifSettings.get() : { vibrate: true };
    const title = cfg.title || 'The Unique Haven Homes';
    const body = (typeof cfg.message === 'string' ? cfg.message : '') + (typeof cfg.sub === 'string' && cfg.sub ? ` • ${cfg.sub}` : '');
    const tag = cfg.tag || ('uhhs-' + cat + '-' + (cfg.entityId || 'gen'));

    const options = {
      body: body,
      icon: '/assets/icon-192.png',
      badge: '/assets/logo.png',
      tag: tag,
      renotify: Boolean(cfg._forceTest),
      silent: prefs.sound === false,
      vibrate: (prefs.vibrate !== false) ? [100, 50, 100] : undefined,
      data: {
        page: cfg.page,
        entityId: cfg.entityId,
        entityType: cfg.entityType,
        category: cat
      }
    };

    // 1. Try Service Worker showNotification (works on mobile Android/PWA)
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && reg.showNotification) {
          await reg.showNotification(title, options);
          return;
        }
      }
    } catch(e) {
      console.warn('SW notification fallback to Notification object:', e);
    }

    // 2. Direct Window Notification fallback
    try {
      const n = new Notification(title, options);
      n.onclick = () => {
        window.focus();
        if (typeof window.openNotificationTarget === 'function') {
          window.openNotificationTarget(cfg);
        } else if (cfg.page && typeof navigate === 'function') {
          navigate(cfg.page);
        }
        n.close();
      };
    } catch(e) {
      console.warn('Native notification failed:', e);
    }
  }

  function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
    return outputArray;
  }

  function getPushGatewayUrl() {
    try {
      const cfg = JSON.parse(localStorage.getItem('uhhs_wa_clean_v8') || '{}');
      const cfgUrl = String(cfg?.gateway_url || '').trim();
      if (cfgUrl && !cfgUrl.includes('wa.uniquehavenhomesstay.com')) return cfgUrl.replace(/\/+$/, '');
    } catch (e) {}
    const raw = (window.WHATSAPP_HUB && window.WHATSAPP_HUB.config && window.WHATSAPP_HUB.config.gateway_url)
      || localStorage.getItem('uhh_wa_gateway_url')
      || 'https://tuhh-gw.103-169-176-42.sslip.io';
    const clean = String(raw).replace(/\/+$/, '');
    return clean.includes('wa.uniquehavenhomesstay.com') ? 'https://tuhh-gw.103-169-176-42.sslip.io' : clean;
  }

  async function syncWebPushSubscription(showAlertOnFail = false) {
    try {
      // Caretaker ke assigned rooms pehle resolve karo, taaki booking
      // push sirf usi property ke caretaker ko jaye (sab ko nahi).
      if (window.SESSION?.role === 'caretaker'
        && !(Array.isArray(window._myAssignedRooms) && window._myAssignedRooms.length)
        && typeof window.resolveCaretakerRooms === 'function') {
        await window.resolveCaretakerRooms().catch(() => {});
      }
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
      if (Notification.permission !== 'granted') return false;
      const gw = getPushGatewayUrl();
      const vkRes = await fetch(`${gw}/api/push/vapid-key`);
      const text = await vkRes.text();
      let vkData = null;
      try { vkData = JSON.parse(text); } catch (e) { vkData = null; }
      if (!vkData || !vkData.ok || !vkData.publicKey) {
        if (showAlertOnFail && window.fsn) {
          fsn.info('Gateway Restart Needed', 'VPS par restart chalayein taaki Background Push Alerts active ho jayein.');
        }
        return false;
      }
      const prefs = (window.notifSettings && window.notifSettings.get) ? window.notifSettings.get() : { master: true, push: true };
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (prefs.master === false || prefs.push === false) {
        if (sub) {
          await sub.unsubscribe().catch(() => {});
        }
        return false;
      }
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vkData.publicKey)
        });
      }
      const subHdrs = (typeof window.getCrmBearerHeaders === 'function')
        ? await window.getCrmBearerHeaders({ 'Content-Type': 'application/json' })
        : { 'Content-Type': 'application/json' };
      await fetch(`${gw}/api/push/subscribe`, {
        method: 'POST',
        headers: subHdrs,
        body: JSON.stringify({
          subscription: sub.toJSON(),
          deviceLabel: navigator.platform || navigator.userAgent.slice(0, 40),
          role: window.SESSION?.role || '',
          userId: window.SESSION?.userId || '',
          empId: window.SESSION?.empId || '',
          assignedRooms: Array.isArray(window._myAssignedRooms) ? window._myAssignedRooms : [],
          preferences: prefs
        })
      });
      localStorage.setItem('uh_bg_push_synced', '1');
      return true;
    } catch (e) {
      console.warn('Background Web Push sync notice:', e.message);
      return false;
    }
  }

  async function syncPushPreferencesRemote(prefs) {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise(r => setTimeout(() => r(null), 400))
      ]);
      const sub = reg ? await reg.pushManager.getSubscription().catch(() => null) : null;
      const endpoint = sub?.endpoint || '';
      const userId = window.SESSION?.userId || '';
      if (!endpoint && !userId) return;
      const gw = getPushGatewayUrl();
      const prefHdrs = (typeof window.getCrmBearerHeaders === 'function')
        ? await window.getCrmBearerHeaders({ 'Content-Type': 'application/json' })
        : { 'Content-Type': 'application/json' };
      await fetch(`${gw}/api/push/preferences`, {
        method: 'POST',
        headers: prefHdrs,
        body: JSON.stringify({
          endpoint,
          userId,
          role: window.SESSION?.role || '',
          empId: window.SESSION?.empId || '',
          assignedRooms: Array.isArray(window._myAssignedRooms) ? window._myAssignedRooms : [],
          preferences: prefs
        })
      }).catch(() => {});
    } catch (e) {}
  }

  async function sendEventPush(payload = {}) {
    try {
      const gw = getPushGatewayUrl();
      const evtHdrs = (typeof window.getCrmBearerHeaders === 'function')
        ? await window.getCrmBearerHeaders({ 'Content-Type': 'application/json' })
        : { 'Content-Type': 'application/json' };
      const res = await fetch(`${gw}/api/push/event`, {
        method: 'POST',
        headers: evtHdrs,
        body: JSON.stringify(payload)
      });
      return res.ok ? await res.json().catch(() => null) : null;
    } catch (e) {
      return null;
    }
  }

  async function testBackgroundWebPush() {
    const ok = await syncWebPushSubscription(true);
    if (!ok) {
      if (window.fsn) fsn.info('Enable Push First', 'Pehle "📲 Push Alerts" dabakar permission Allow karein (iPhone par Home Screen PWA me open karein).');
      return;
    }
    try {
      const gw = getPushGatewayUrl();
      const testHdrs = (typeof window.getCrmBearerHeaders === 'function')
        ? await window.getCrmBearerHeaders({ 'Content-Type': 'application/json' })
        : { 'Content-Type': 'application/json' };
      const res = await fetch(`${gw}/api/push/test`, { method: 'POST', headers: testHdrs, body: '{}' });
      const data = await res.json();
      if (window.fsn) fsn.success('Background Push Sent', `📲 ${data.sent || 1} device(s) par app-closed test push bhej diya gaya!`);
    } catch (e) {
      console.warn('Test push error:', e.message);
    }
  }

  async function requestPushPermission() {
    if (!('Notification' in window)) {
      if (window.fsn) fsn.info('Notice', 'Web Push notifications are not supported in this browser.');
      return false;
    }
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    if (isIOS && !isStandalone) {
      if (window.fsn) fsn.info('iPhone Tip', 'iPhone par app band hone ke baad notifications ke liye Share -> "Add to Home Screen" par tap karke app wahan se open karein.');
    }
    if (Notification.permission === 'granted') {
      const synced = await syncWebPushSubscription(true);
      if (window.fsn) fsn.success('Push Active', synced ? '🔔 Background Push (even when app is closed) active hai!' : '🔔 Browser notifications active hain!');
      showNativeNotification({
        title: '🔔 TUHH Notifications Active',
        message: synced ? 'App band hone par bhi New Bookings, Missed Calls aur Leads ke alerts milenge!' : 'You will receive real-time alerts for New Bookings & Check-ins!',
        page: 'bookings'
      });
      return true;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        const synced = await syncWebPushSubscription(true);
        if (window.fsn) fsn.success('Enabled', synced ? '✅ Background Push Notifications active for closed-app alerts!' : '✅ Push notifications enabled for TUHH!');
        showNativeNotification({
          title: '🔔 TUHH Background Alerts Enabled',
          message: 'App band hone par bhi real-time alerts ab aapke phone par aayenge.',
          page: 'bookings'
        });
        return true;
      } else {
        if (window.fsn) fsn.info('Permission Denied', 'Please allow notifications in your browser settings to receive mobile alerts.');
        return false;
      }
    } catch(e) {
      console.warn('requestPermission error:', e);
      return false;
    }
  }

  // ─── Inventory Low Stock Check (Disabled per user request) ───
  async function checkLowInventoryAlert() {
    // Store & Inventory notifications disabled as store is not being used
    return;
  }

  const _recentNotifSignatures = new Map();
  function isDuplicateCrossTab(sig, now) {
    try {
      const storeKey = 'uh_notif_recent_sigs';
      const raw = JSON.parse(localStorage.getItem(storeKey) || '{}');
      const cleaned = {};
      let dup = false;
      for (const [k, ts] of Object.entries(raw)) {
        if (now - Number(ts) < 15000) {
          cleaned[k] = ts;
          if (k === sig) dup = true;
        }
      }
      if (!dup) cleaned[sig] = now;
      localStorage.setItem(storeKey, JSON.stringify(cleaned));
      return dup;
    } catch (e) {
      return false;
    }
  }

  // Notification text guard (2027-01-02): title/message/sub sirf
  // string ho tabhi use ho. Function/object kabhi text ban ke screen
  // par nahi aana chahiye ("function sub() { [native code] }" bug).
  function notifText(v) { return (typeof v === 'string') ? v : (typeof v === 'number' ? String(v) : ''); }
  function sanitizeNotifCfg(cfg) {
    if (!cfg || typeof cfg !== 'object') return cfg;
    return { ...cfg, title: notifText(cfg.title), message: notifText(cfg.message), sub: notifText(cfg.sub) || undefined, icon: notifText(cfg.icon) || undefined };
  }

  function notify(cfg) {
    cfg = sanitizeNotifCfg(cfg);
    if (!cfg || isStoreNotification(cfg)) return;
    const cat = resolveNotifCategory(cfg);
    if (!cfg._forceTest && !isRoleNotificationAllowed(cat, cfg)) return;

    const prefs = (window.notifSettings && window.notifSettings.get) ? window.notifSettings.get() : null;
    if (prefs && !cfg._forceTest) {
      if (prefs.master === false) return;
      if (prefs[cat] === false) return;
    }

    const now = Date.now();
    const sig = `${cat}:${cfg.entityId||''}:${(cfg.title||'').trim()}:${(cfg.message||'').trim()}`;
    const lastTime = _recentNotifSignatures.get(sig);
    if (!cfg._forceTest && ((lastTime && (now - lastTime < 15000)) || isDuplicateCrossTab(sig, now))) {
      console.log('🔔 Duplicate notification suppressed:', sig);
      return;
    }
    _recentNotifSignatures.set(sig, now);
    if (_recentNotifSignatures.size > 100) {
      for (const [k, t] of _recentNotifSignatures.entries()) {
        if (now - t > 30000) _recentNotifSignatures.delete(k);
      }
    }

    saveHist({ ...cfg, category: cat });
    if (!prefs || prefs.inApp !== false || cfg._forceTest) {
      showToast(cfg);
    }
    playSound(cfg.sound || cfg.type);
    vibrate([50, 30, 50]);
    if (!prefs || prefs.push !== false || cfg._forceTest) {
      showNativeNotification({ ...cfg, category: cat });
    }
  }

  // ─── Bell Panel ───
  async function openPanel() {
    // Fetch reminders first
    let overdueRem = [], upcomingRem = [];
    try {
      const now = new Date().toISOString();
      const in24h = new Date(Date.now() + 24*60*60*1000).toISOString();
      
      const [{ data: overdueRaw }, { data: upcomingRaw }] = await Promise.all([
        sb.from('reminders').select('*').eq('is_resolved', false).lt('reminder_time', now).order('reminder_time', { ascending: false }).limit(10),
        sb.from('reminders').select('*').eq('is_resolved', false).gte('reminder_time', now).lte('reminder_time', in24h).order('reminder_time').limit(10)
      ]);
      
      // Deduplicate reminders by ID
      const seenRemIds = new Set();
      const dedupedOverdue = [];
      (overdueRaw || []).forEach(r => {
        if (!seenRemIds.has(r.id)) {
          seenRemIds.add(r.id);
          dedupedOverdue.push(r);
        }
      });
      const dedupedUpcoming = [];
      (upcomingRaw || []).forEach(r => {
        if (!seenRemIds.has(r.id)) {
          seenRemIds.add(r.id);
          dedupedUpcoming.push(r);
        }
      });

      // Get booking names
      const allBkIds = [...new Set([...dedupedOverdue, ...dedupedUpcoming].map(r => r.booking_id).filter(Boolean))];
      let bkMap = {};
      if (allBkIds.length > 0) {
        const { data: bks } = await sb.from('guest_register')
          .select('booking_id, guest_name, room_id, phone').in('booking_id', allBkIds);
        (bks || []).forEach(b => bkMap[b.booking_id] = b);
      }
      overdueRem = dedupedOverdue.map(r => ({ ...r, bk: bkMap[r.booking_id] || {} }));
      upcomingRem = dedupedUpcoming.map(r => ({ ...r, bk: bkMap[r.booking_id] || {} }));

      if (window.SESSION?.role === 'caretaker') {
        const isAllowedCtRem = (r) => {
          if (String(r.reminder_type || '').toLowerCase() === 'payment') return false;
          const rid = r.bk?.room_id;
          return rid && typeof window.isRoomAssignedToCaretaker === 'function' ? window.isRoomAssignedToCaretaker(rid) : false;
        };
        overdueRem = overdueRem.filter(isAllowedCtRem);
        upcomingRem = upcomingRem.filter(isAllowedCtRem);
      }
    } catch(e) { console.error('Reminders fetch error:', e); }
    
    const typeIcon = t => ({ payment: '💰', id: '🪪', checkout: '🚪', custom: '📌' })[t] || '📌';
    const renderRemItem = (r, isOverdue) => {
      const time = new Date(r.reminder_time);
      const timeStr = time.toLocaleString('en-IN', {day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit'});
      return `
        <div class="notif-item unread" style="background:${isOverdue ? '#FEE2E2' : '#FEF3C7'};border-left:4px solid ${isOverdue ? '#DC2626' : '#F59E0B'};cursor:pointer;" data-rem-id="${r.id}" data-booking-id="${r.booking_id || ''}">
          <div class="notif-icon">${typeIcon(r.reminder_type)}</div>
          <div class="notif-body">
            <div class="notif-title" style="color:${isOverdue ? '#991B1B' : '#78350F'};">
              ${r.reminder_type.toUpperCase()}${r.amount > 0 ? ' — ₹' + r.amount : ''}
              ${isOverdue ? ' <span style="background:#DC2626;color:#fff;padding:1px 6px;border-radius:8px;font-size:9px;">OVERDUE</span>' : ''}
            </div>
            <div class="notif-msg"><strong>${r.bk.guest_name || 'Unknown'}</strong> — ${r.bk.room_id || '-'}${r.reminder_note ? '<br><em>"' + r.reminder_note + '"</em>' : ''}${(r.assigned_to && r.assigned_to.length > 0) ? '<br>👥 <em>' + r.assigned_to.length + ' assigned</em>' : ''}</div>
            <div class="notif-time">⏰ ${timeStr}</div>
          </div>
        </div>`;
    };
    
    const remHtml = (overdueRem.length + upcomingRem.length) > 0 ? `
      <div style="padding:8px 12px;background:#F9FAFB;border-bottom:1px solid #E5E7EB;font-weight:700;font-size:12px;color:#6B7280;text-transform:uppercase;letter-spacing:0.5px;">
        📌 Reminders (${overdueRem.length + upcomingRem.length})
      </div>
      ${overdueRem.map(r => renderRemItem(r, true)).join('')}
      ${upcomingRem.map(r => renderRemItem(r, false)).join('')}
      <div style="padding:8px 12px;background:#F9FAFB;border-bottom:1px solid #E5E7EB;font-weight:700;font-size:12px;color:#6B7280;text-transform:uppercase;letter-spacing:0.5px;margin-top:4px;">
        🔔 Recent Activity
      </div>
    ` : '';
    
    // Check Developer-only login feed
    let devLoginsHtml = '';
    const isDev = (typeof window.isDeveloperUser === 'function' && window.isDeveloperUser()) || (window.SESSION?.role === 'developer');
    if (isDev && window.DevLoginAlert?.fetchAlerts) {
      try {
        const devAlerts = await window.DevLoginAlert.fetchAlerts(4);
        if (devAlerts && devAlerts.length > 0) {
          devLoginsHtml = `
            <div style="padding:8px 12px;background:#F0FDF4;border-bottom:1px solid #DCFCE7;font-weight:800;font-size:11.5px;color:#166534;text-transform:uppercase;letter-spacing:0.5px;display:flex;justify-content:space-between;align-items:center;">
              <span>👑 User Logins (Developer Only)</span>
              <button type="button" onclick="navigate('user-mgmt');window._userMgmtTab='alerts';this.closest('.notif-panel-overlay')?.remove();" style="border:none;background:transparent;color:#15803D;font-size:11px;font-weight:700;cursor:pointer;text-decoration:underline;">View All Alerts →</button>
            </div>
            ${devAlerts.map(a => `
              <div class="notif-item" style="background:#F8FAFC;border-left:4px solid #10B981;padding:8px 12px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                  <div style="font-size:16px;">${(a.device || '').includes('Mobile') ? '📱' : '💻'}</div>
                  <div style="min-width:0;">
                    <div style="font-size:12px;font-weight:800;color:#0F172A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                      ${(a.user_name || 'Staff')} <span style="background:#E2E8F0;font-size:9.5px;padding:1px 5px;border-radius:4px;color:#334155;font-weight:700;">${a.user_role || 'staff'}</span>
                    </div>
                    <div style="font-size:11px;color:#64748B;">${a.time_label || (a.timestamp ? timeAgo(a.timestamp) : 'Recently')}</div>
                  </div>
                </div>
                <button type="button" class="btn-sm" onclick="window.openUserAuditModal('${a.user_id}','${(a.user_name||'').replace(/'/g, "\\'")}', '${a.user_role}');this.closest('.notif-panel-overlay')?.remove();"
                  style="background:#FFFBEB;color:#3A071E;border:1px solid #FDE68A;font-weight:700;padding:4px 8px;font-size:11px;flex-shrink:0;">
                  📊 Audit
                </button>
              </div>
            `).join('')}
          `;
        }
      } catch(e) {}
    }

    const o = document.createElement('div');
    o.className = 'notif-panel-overlay';
    o.innerHTML = `
      <div class="notif-panel">
        <div class="notif-panel-header">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <button type="button" class="notif-panel-back-btn" onclick="this.closest('.notif-panel-overlay').querySelector('.notif-panel-close')?.click()" title="Back" aria-label="Back">‹</button>
            <h3 style="margin:0;font-size:16px;font-weight:800;">🔔 Notifications</h3>
            <button type="button" id="notifMuteToggle" title="Toggle sound alerts" style="background:${NOTIF.isMuted ? '#FEE2E2' : '#F1F5F9'};border:1px solid #CBD5E1;border-radius:20px;padding:3px 10px;font-size:11px;font-weight:700;cursor:pointer;color:${NOTIF.isMuted ? '#DC2626' : '#334155'};display:inline-flex;align-items:center;gap:4px;">
              ${NOTIF.isMuted ? '🔇 Muted' : '🔊 Sound ON'}
            </button>
            <button type="button" onclick="window.testNotificationSound('booking')" title="Test Chime Sound &amp; Notification Popup" style="background:#ECFDF5;border:1px solid #A7F3D0;border-radius:20px;padding:3px 10px;font-size:11px;font-weight:700;cursor:pointer;color:#059669;display:inline-flex;align-items:center;gap:4px;">
              🔔 Test Sound
            </button>
            <button type="button" onclick="window.notifications.requestPushPermission()" title="Enable Background Push (Even When App Closed)" style="background:#EEF2FF;border:1px solid #C7D2FE;border-radius:20px;padding:3px 10px;font-size:11px;font-weight:700;cursor:pointer;color:#4F46E5;display:inline-flex;align-items:center;gap:4px;">
              📲 Push Alerts
            </button>
            <button type="button" onclick="window.notifications.testBgPush && window.notifications.testBgPush()" title="Test App-Closed Push Alert" style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:20px;padding:3px 10px;font-size:11px;font-weight:700;cursor:pointer;color:#B45309;display:inline-flex;align-items:center;gap:4px;">
              ⚡ Test BG Push
            </button>
          </div>
          <button class="notif-panel-close">×</button>
        </div>
        <div class="notif-panel-actions">
          <button class="notif-mark-all">Mark all read</button>
          <button class="notif-clear-all">Clear all</button>
          ${window.SESSION?.role !== 'caretaker' ? `<button onclick="navigate('reminders');this.closest('.notif-panel-overlay').remove();" style="background:#7C3AED;color:#fff;">View All Reminders →</button>` : ''}
        </div>
        <div class="notif-panel-list">
          ${devLoginsHtml}
          ${remHtml}
          ${(() => {
            const visibleHist = (window.SESSION?.role === 'caretaker')
              ? NOTIF.history.filter(n => isRoleNotificationAllowed(n.type || 'info', n))
              : NOTIF.history;
            if (visibleHist.length === 0) return (remHtml ? '' : '<div class="notif-empty">No notifications yet</div>');
            return visibleHist.map(n => `
              <div class="notif-item ${n.read?'':'unread'}" data-id="${n.id}" data-page="${n.page||''}" data-entity-id="${n.entityId||''}" data-entity-type="${n.entityType||''}">
                <div class="notif-icon">${n.icon}</div>
                <div class="notif-body">
                  <div class="notif-title">${typeof n.title === 'string' ? n.title : 'Notification'}</div>
                  <div class="notif-msg">${typeof n.message === 'string' ? n.message : ''}</div>
                  <div class="notif-time">${timeAgo(n.time)}</div>
                </div>
              </div>`).join('');
          })()}
        </div>
      </div>`;
    document.body.appendChild(o);
    
    const close = () => { o.classList.remove('show'); setTimeout(() => o.remove(), 250); };

    // Mute/Unmute sound toggle
    const muteBtn = o.querySelector('#notifMuteToggle');
    if (muteBtn) {
      muteBtn.onclick = (e) => {
        e.stopPropagation();
        NOTIF.isMuted = !NOTIF.isMuted;
        localStorage.setItem('uh_notif_muted', String(NOTIF.isMuted));
        muteBtn.textContent = NOTIF.isMuted ? '🔇 Muted' : '🔊 Sound ON';
        muteBtn.style.background = NOTIF.isMuted ? '#FEE2E2' : '#F1F5F9';
        muteBtn.style.color = NOTIF.isMuted ? '#DC2626' : '#334155';
        if (!NOTIF.isMuted) {
          playSound('info');
        }
      };
    }

    // Reminder item click → open details cleanly (never editBooking)
    o.querySelectorAll('[data-rem-id]').forEach(el => {
      el.onclick = () => {
        close();
        const remId = el.dataset.remId;
        const bkId = el.dataset.bookingId;
        if (bkId) {
          window.openNotificationTarget({
            page: window.SESSION?.role === 'caretaker' ? 'calendar' : 'reminders',
            entityId: bkId,
            remId,
            entityType: 'booking'
          });
        } else {
          window.openNotificationTarget({
            page: 'reminders',
            entityId: remId,
            entityType: 'reminder'
          });
        }
      };
    });
    
    // Regular notification click → navigate to relevant page & open target
    o.querySelectorAll('.notif-item').forEach(el => {
      if (el.dataset.remId) return; // Skip reminders (already handled)
      el.onclick = () => {
        const id = parseFloat(el.dataset.id);
        const n = NOTIF.history.find(x => x.id === id);
        if (n) {
          n.read = true;
          if (n.dbId) markReadDB([n.dbId]);
        }
        localStorage.setItem('uh_notif_history', JSON.stringify(NOTIF.history));
        updateBadge();
        close();
        
        if (n) {
          window.openNotificationTarget(n);
        } else {
          window.openNotificationTarget({
            page: el.dataset.page,
            entityId: el.dataset.entityId,
            entityType: el.dataset.entityType
          });
        }
      };
    });

    setTimeout(() => o.classList.add('show'), 10);
    o.onclick = e => { if (e.target === o) close(); };
    o.querySelector('.notif-panel-close').onclick = close;
    o.querySelector('.notif-mark-all').onclick = () => {
      const dbIds = NOTIF.history.filter(n => !n.read && n.dbId).map(n => n.dbId);
      NOTIF.history.forEach(n => n.read = true);
      localStorage.setItem('uh_notif_history', JSON.stringify(NOTIF.history));
      updateBadge();
      markReadDB(dbIds); // background
      close();
    };
    o.querySelector('.notif-clear-all').onclick = () => {
      NOTIF.history = []; localStorage.removeItem('uh_notif_history');
      updateBadge();
      clearAllDB(); // background
      close();
    };
  }

  function timeAgo(iso) {
    const d = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (d < 60) return d + 's ago';
    if (d < 3600) return Math.floor(d/60) + 'm ago';
    if (d < 86400) return Math.floor(d/3600) + 'h ago';
    return Math.floor(d/86400) + 'd ago';
  }

  // ─── START/STOP realtime ───
  function stopAll() {
    console.log('🔔 Stopping', NOTIF.channels.length, 'channels');
    NOTIF.channels.forEach(ch => { try { sb.removeChannel(ch); } catch(e){} });
    NOTIF.channels = [];
    NOTIF.started = false;
  }

  function startAll() {
    if (NOTIF.started) {
      console.log('🔔 Already started');
      return true;
    }
    if (!window.sb) {
      console.warn('🔔 sb not ready');
      return false;
    }
    if (!window.SESSION || !window.SESSION.role) {
      console.warn('🔔 SESSION not ready');
      return false;
    }
    if (window.SESSION.investorId) {
      console.log('🔔 Skipping for investor');
      return false;
    }

    console.log('🔔 Starting for role:', window.SESSION.role);
    stopAll();

    // 1. Bookings INSERT
    const c1 = sb.channel('rt-bookings-' + Date.now())
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'guest_register' },
        async (payload) => {
          console.log('🔔 New booking event:', payload.new);
          const b = payload.new;
          if (!b || b.is_cancelled || b.booking_mode === 'Offline-Blocked' || b.guest_name === '🔒 Blocked Slot' || String(b.booking_id || '').startsWith('BLK_')) {
            return; // Skip dummy block slots from spamming notifications or alerts
          }
          if (Number(b.total_amount || 0) === 0 && (!b.guest_name || /^(not available|reserved|blocked)$/i.test(String(b.guest_name).trim()))) {
            return;
          }
          let roomName = b.room_id;
          try {
            const { data: r } = await sb.from('rooms').select('nickname, unit_no').eq('room_id', b.room_id).single();
            if (r) roomName = (r.nickname || '') + (r.unit_no ? ' (' + r.unit_no + ')' : '');
          } catch(e) {}
          const modeStr = String(b.booking_mode || '').toLowerCase();
          const sourceStr = String(b.booked_by || '').toLowerCase();
          const isAirbnb = modeStr.includes('airbnb') || sourceStr.includes('airbnb');
          const isWeb = b.booked_by === 'Website' || sourceStr.includes('website') || b.booking_mode === 'Direct-Website' || b.verification_status === 'pending' || b.verification_status === 'phone_verified';
          const totalFormatted = Number(b.total_amount || 0).toLocaleString('en-IN');

          let notifTitle = `📅 New Booking: ${roomName} (₹${totalFormatted})`;
          let notifIcon = '📅';
          if (isAirbnb) {
            notifTitle = `🚨 New Airbnb Booking: ${roomName} (₹${totalFormatted})`;
            notifIcon = '🚨';
          } else if (isWeb) {
            notifTitle = `🌐 New Website Booking: ${roomName} (₹${totalFormatted})`;
            notifIcon = '🌐';
          }

          notify({
            type: 'booking',
            icon: notifIcon,
            title: notifTitle,
            message: (b.guest_name || 'Guest') + ' — ' + roomName,
            sub: 'Check-in: ' + (b.check_in || '-') + ' • ₹' + totalFormatted + (isWeb ? ' • Awaiting Approval' : ''),
            page: isWeb ? 'pendingApprovals' : 'bookings',
            sound: 'booking',
            entityId: b.booking_id,
            entityType: 'booking',
            room_id: b.room_id
          });

          if (isWeb && typeof window.fetchPendingCount === 'function') {
            window.fetchPendingCount();
          }

          // Fail-safe WhatsApp confirmation pass & group triggers (skip if current tab is already dispatching save triggers, or while booking awaits approval)
          const isSavingLocally = !!(b && b.booking_id && window._localBookingSavingIds && window._localBookingSavingIds.has(b.booking_id));
          const vstRealtime = String(b?.verification_status || '').trim().toLowerCase();
          const isUnapprovedOrRejected = vstRealtime === 'pending' || vstRealtime === 'phone_verified' || vstRealtime === 'rejected';
          if (!isSavingLocally && !isUnapprovedOrRejected) {
            if (!isWeb && b && b.phone && typeof window.triggerGuestBookingPass === 'function') {
              window.triggerGuestBookingPass(b).catch(err => console.warn('Realtime booking pass error:', err));
            }
            if (b && typeof window.triggerBookingGroupAlert === 'function') {
              window.triggerBookingGroupAlert(b).catch(err => console.warn('Realtime booking group alert error:', err));
            }
            if (b && typeof window.triggerInvestorBookingAlert === 'function') {
              window.triggerInvestorBookingAlert(b).catch(err => console.warn('Realtime investor alert error:', err));
            }
          }

          // Realtime auto-refresh active bookings list if user is currently looking at Bookings
          if (window.SESSION?.currentPage === 'bookings' && typeof window.renderSmartManageBookings === 'function') {
            try { window.renderSmartManageBookings(true); } catch(err) { console.warn('Realtime refresh error:', err); }
          }
        })
      .subscribe((s) => console.log('🔔 Bookings channel:', s));

    // 2. Payments INSERT
    const c2 = sb.channel('rt-payments-' + Date.now())
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'payment_history' },
        (payload) => {
          console.log('🔔 New payment event:', payload.new);
          const p = payload.new;
          notify({
            type: 'payment', icon: '💰',
            title: 'Payment Received',
            message: '₹' + (p.amount || 0) + ' — ' + (p.payment_mode || 'Payment'),
            sub: p.notes || '',
            page: 'bookings', sound: 'payment',
            entityId: p.booking_id,
            entityType: 'payment'
          });
        })
      .subscribe((s) => console.log('🔔 Payments channel:', s));

    // 3. Tasks INSERT
    const c3 = sb.channel('rt-tasks-' + Date.now())
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'employee_tasks' },
        (payload) => {
          console.log('🔔 New task event:', payload.new);
          const t = payload.new;
          if (String(t.notes||'').startsWith('[OWNER_PRIVATE]') && String(t.created_by||'') !== String(window.SESSION?.userId||'')) return; // 🔒 owner private task staff ko nahi
          notify({
            type: 'task', icon: '🧰',
            title: 'New Task Assigned',
            message: t.task_description || 'Task',
            sub: t.emp_id || '',
            page: 'tasks', sound: 'task',
            entityId: t.task_id || t.id,
            entityType: 'task',
            room_id: t.room_id || null
          });
        })
      .subscribe((s) => console.log('🔔 Tasks channel:', s));

    let _rtUiRefreshTimer = null;
    function syncBookingRealtimeCachesAndUI(evType, newRow, oldRow) {
      const bkId = newRow?.booking_id || oldRow?.booking_id;
      if (!bkId) return;
      const patchList = (list) => {
        if (!Array.isArray(list)) return;
        const idx = list.findIndex(x => x && x.booking_id === bkId);
        if (evType === 'DELETE') {
          if (idx !== -1) list.splice(idx, 1);
        } else if (idx !== -1) {
          Object.assign(list[idx], newRow);
        } else if (newRow) {
          list.unshift(newRow);
        }
      };
      patchList(window._sbkState?.cachedBookings);
      patchList(window._cachedBookings);
      patchList(window._allBookings);
      if (window._currentDrawerBooking && window._currentDrawerBooking.booking_id === bkId) {
        if (evType === 'DELETE') {
          if (typeof window.closeBookingDrawer === 'function') window.closeBookingDrawer();
        } else if (newRow) {
          Object.assign(window._currentDrawerBooking, newRow);
        }
      }
      if (typeof window.fetchPendingCount === 'function') window.fetchPendingCount();
      if (typeof window.notifyDataChanged === 'function') {
        try { window.notifyDataChanged(); } catch (e) {}
      }
      clearTimeout(_rtUiRefreshTimer);
      _rtUiRefreshTimer = setTimeout(() => {
        try {
          if (window._currentDrawerBookingId === bkId && document.getElementById('sbkDrawerContainer') && typeof window.openBookingDrawer === 'function' && evType !== 'DELETE') {
            window.openBookingDrawer(bkId);
          }
          const curPage = window.SESSION?.currentPage;
          if (curPage === 'bookings' && typeof window.renderSmartManageBookings === 'function' && !document.getElementById('editBkErr')) {
            window.renderSmartManageBookings(true);
          } else if (curPage === 'calendar' && typeof window.renderCalendar === 'function' && !document.getElementById('editBkErr')) {
            window.renderCalendar();
          } else if (curPage === 'dashboard' && typeof window.renderDashboard === 'function') {
            window.renderDashboard();
          }
        } catch (e) { console.warn('Realtime UI refresh notice:', e); }
      }, 280);
    }

    // 4. Booking UPDATE (checkin/checkout/dates/room/rate/cancelled)
    const c4 = sb.channel('rt-updates-' + Date.now())
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'guest_register' },
        async (payload) => {
          const o = payload.old || {}, n = payload.new || {};
          syncBookingRealtimeCachesAndUI('UPDATE', n, o);
          let rName = n.room_id || 'Homestay';
          try {
            const { data: r } = await sb.from('rooms').select('nickname, unit_no').eq('room_id', n.room_id).single();
            if (r) rName = (r.nickname || '') + (r.unit_no ? ' (' + r.unit_no + ')' : '');
          } catch(e) {}

          if (!o.check_in_time && n.check_in_time) {
            notify({
              type: 'checkin', icon: '✅',
              title: `✅ Guest Checked-in: ${n.guest_name || 'Guest'} (${rName})`,
              message: `${n.guest_name || 'Guest'} is now checked-in at ${rName}`,
              sub: `Check-in time: ${new Date(n.check_in_time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`,
              page: 'bookings', sound: 'checkin',
              entityId: n.booking_id,
              entityType: 'booking',
              room_id: n.room_id
            });
          }
          if (!o.check_out_time && n.check_out_time) {
            notify({
              type: 'checkout', icon: '📤',
              title: `📤 Guest Checked-out: ${n.guest_name || 'Guest'} (${rName})`,
              message: `${n.guest_name || 'Guest'} departed from ${rName}. Ready for turnover.`,
              sub: `Check-out time: ${new Date(n.check_out_time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`,
              page: 'bookings', sound: 'checkout',
              entityId: n.booking_id,
              entityType: 'booking',
              room_id: n.room_id
            });
          }
          if (!o.is_cancelled && n.is_cancelled === true) {
            notify({
              type: 'booking', icon: '🚫',
              title: `🚫 Booking Cancelled: ${n.guest_name || 'Guest'} (${rName})`,
              message: `${n.guest_name || 'Guest'} — ${rName}`,
              sub: `Dates: ${n.check_in || '-'} to ${n.check_out || '-'}`,
              page: 'bookings', sound: 'booking',
              entityId: n.booking_id,
              entityType: 'booking',
              room_id: n.room_id
            });
          }
          if ((o.verification_status === 'pending' || o.verification_status === 'phone_verified') && n.verification_status === 'verified') {
            notify({
              type: 'booking', icon: '✅',
              title: `✅ Booking Approved: ${n.guest_name || 'Guest'} (${rName})`,
              message: `${n.guest_name || 'Guest'} confirmed for ${n.check_in || '-'}`,
              sub: `${rName} • Website approval completed`,
              page: 'bookings', sound: 'booking',
              entityId: n.booking_id,
              entityType: 'booking',
              room_id: n.room_id
            });
          }
        })
      .subscribe((s) => console.log('🔔 Updates channel:', s));

    // 5. Booking DELETE
    const c5 = sb.channel('rt-deletes-' + Date.now())
      .on('postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'guest_register' },
        (payload) => {
          const oldBk = payload.old || {};
          syncBookingRealtimeCachesAndUI('DELETE', null, oldBk);
          if (!oldBk.booking_id || String(oldBk.booking_id).startsWith('BLK_')) return;
          const gLabel = oldBk.guest_name || oldBk.booking_id;
          notify({
            type: 'booking', icon: '🗑️',
            title: `🗑️ Booking Deleted: ${gLabel}`,
            message: `${gLabel} — ${oldBk.room_id || 'Stay'}`,
            sub: `${oldBk.check_in || '-'} removed from register`,
            page: 'bookings', sound: 'booking',
            entityId: `del_${oldBk.booking_id}`,
            entityType: 'booking',
            room_id: oldBk.room_id || null
          });
        })
      .subscribe((s) => console.log('🔔 Deletes channel:', s));

    // 6. Staff Attendance (HR Alerts)
    const c6 = sb.channel('rt-attendance-' + Date.now())
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'attendance_log' },
        (payload) => {
          const a = payload.new;
          if (!a || !a.status) return;
          notify({
            type: 'hr', icon: '🪪',
            title: `🪪 Staff Attendance: ${a.status}`,
            message: `${a.emp_id || 'Staff'} marked ${a.status}`,
            sub: `Date: ${a.att_date || '-'}`,
            page: 'employees', sound: 'info',
            entityId: a.id,
            entityType: 'hr'
          });
        })
      .subscribe((s) => console.log('🔔 Attendance channel:', s));

    // 7. Property Maintenance Log
    const c7 = sb.channel('rt-maintenance-' + Date.now())
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'maintenance_log' },
        (payload) => {
          const m = payload.new;
          if (!m) return;
          notify({
            type: 'maintenance', icon: '🔧',
            title: `🔧 Maintenance Logged${m.room_id ? ': ' + m.room_id : ''}`,
            message: `${m.issue_type || 'Issue'} — ${m.description || 'Check ticket'}`,
            sub: m.priority ? `Priority: ${m.priority}` : 'Maintenance Alert',
            page: 'maintenance', sound: 'task',
            entityId: m.id,
            entityType: 'maintenance',
            room_id: m.room_id
          });
        })
      .subscribe((s) => console.log('🔔 Maintenance channel:', s));

    // 8. Staff Advances / Petrol / HR Financial Alerts
    const c8 = sb.channel('rt-advance-' + Date.now())
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'advance_tracker' },
        (payload) => {
          const av = payload.new;
          if (!av) return;
          notify({
            type: 'hr', icon: '🧾',
            title: `🧾 Staff Advance: ₹${Number(av.advance_amount || 0).toLocaleString('en-IN')}`,
            message: `${av.emp_id || 'Staff'}${av.reason ? ' — ' + av.reason : ''}`,
            sub: `Date: ${av.date_given || '-'}`,
            page: 'employees', sound: 'info',
            entityId: av.id,
            entityType: 'hr'
          });
        })
      .subscribe((s) => console.log('🔔 Advance channel:', s));

    // 9. Reminders INSERT
    const c9 = sb.channel('rt-reminders-' + Date.now())
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'reminders' },
        (payload) => {
          const r = payload.new;
          if (!r) return;
          notify({
            type: 'system', icon: '⏰',
            title: `⏰ New Reminder: ${String(r.reminder_type || 'Task').toUpperCase()}`,
            message: r.reminder_note || (r.booking_id ? `Follow up on ${r.booking_id}` : 'Scheduled reminder'),
            sub: r.amount > 0 ? `Amount: ₹${Number(r.amount).toLocaleString('en-IN')}` : 'CRM Reminder',
            page: r.booking_id ? 'bookings' : 'reminders',
            sound: 'info',
            entityId: r.booking_id || r.id,
            entityType: r.booking_id ? 'booking' : 'reminder'
          });
        })
      .subscribe((s) => console.log('🔔 Reminders channel:', s));

    NOTIF.channels = [c1, c2, c3, c4, c5, c6, c7, c8, c9];
    NOTIF.started = true;
    console.log('🔔 Started', NOTIF.channels.length, 'channels');
    return true;
  }

  function testNotificationSound(type = 'booking') {
    if (NOTIF.isMuted) {
      NOTIF.isMuted = false;
      localStorage.setItem('uh_notif_muted', 'false');
    }
    // Attempt immediate audio context resume in user gesture
    try {
      const ctx = getAudioContext();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch(e) {}

    const titles = {
      booking: '📅 Test Booking Alert: Luxury Penthouse',
      payment: '💰 Test Payment Alert: ₹5,000 Received',
      checkin: '🔑 Test Check-in: Guest Arrived'
    };
    notify({
      type: type,
      icon: type === 'booking' ? '📅' : (type === 'payment' ? '💰' : '🔑'),
      title: titles[type] || '🔔 Notification Test',
      message: 'Sound and popup are working perfectly on this device!',
      sub: 'Realtime Audio & Toast Verified',
      sound: type,
      page: 'bookings',
      _forceTest: true
    });
  }

  // Expose globals
  window.notifications = {
    start: startAll,
    stop: stopAll,
    openPanel: openPanel,
    notify: notify,
    updateBadge: updateBadge,
    requestPushPermission: requestPushPermission,
    testBgPush: testBackgroundWebPush,
    syncWebPush: syncWebPushSubscription,
    syncPushPrefs: syncPushPreferencesRemote,
    sendEventPush: sendEventPush,
    checkLowInventory: checkLowInventoryAlert,
    testSound: testNotificationSound,
    history: () => NOTIF.history
  };
  setTimeout(() => { if (typeof Notification !== 'undefined' && Notification.permission === 'granted') syncWebPushSubscription(false); }, 3500);
  window.notify = notify;
  window.showToast = showToast;
  window.testNotificationSound = testNotificationSound;
  window.requestPushPermission = requestPushPermission;

  // ─── Daily Investor Report Reminder (+ Optional 12:30 PM if 1 PM pass active) — Admin/Praveen Only ───
  function checkLaptop1230Reminder() {
    try {
      if (typeof window.canAccessWhatsAppAutomation === 'function' && !window.canAccessWhatsAppAutomation()) return;
      let waCfg = window.WHATSAPP_HUB?.config || null;
      if (!waCfg) {
        try { waCfg = JSON.parse(localStorage.getItem('uhhs_wa_clean_v8') || 'null'); } catch (e) {}
      }
      if (waCfg && (waCfg.auto_send_enabled === false || waCfg.investor_reminder_11pm_enabled === false)) return;
      const now = new Date();
      const fmt = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false
      });
      const p = {};
      fmt.formatToParts(now).forEach(x => { p[x.type] = x.value; });
      const todayIST = `${p.year}-${p.month}-${p.day}`;
      const hr = parseInt(p.hour, 10);
      const min = parseInt(p.minute, 10);

      // Night Investor Update Reminder (default 23:00 or configured)
      const [invH, invM] = String(waCfg?.investor_reminder_time || '23:00').split(':').map(n => parseInt(n, 10));
      const invTargetH = Number.isFinite(invH) ? invH : 23;
      if (hr === invTargetH && min >= (Number.isFinite(invM) ? invM : 0)) {
        const hotelDay = window.getHotelToday ? window.getHotelToday() : todayIST;
        const invKey = 'uh_investor_11pm_reminded_' + hotelDay;
        if (!localStorage.getItem(invKey)) {
          localStorage.setItem(invKey, '1');
          notify({
            type: 'checkin',
            icon: '⏰',
            title: `⏰ ${String(invTargetH).padStart(2,'0')}:${String(Number.isFinite(invM) ? invM : 0).padStart(2,'0')} Investor Update Time!`,
            message: 'Sabhi Investor & Owner groups me aaj ka Booked + Khali update share karein.',
            sub: 'WhatsApp Hub • Daily Investor Reminder (Manual Preview)',
            page: 'whatsapp-hub',
            sound: 'booking',
            entityId: 'investor_11pm_' + hotelDay,
            entityType: 'reminder'
          });
        }
      }

      // Morning Catch-up Reminder (default 10:00 or configured)
      const [mH, mM] = String(waCfg?.investor_morning_reminder_time || '10:00').split(':').map(n => parseInt(n, 10));
      const mTargetH = Number.isFinite(mH) ? mH : 10;
      if (hr === mTargetH && min >= (Number.isFinite(mM) ? mM : 0)) {
        const hotelDay = window.getHotelToday ? window.getHotelToday() : todayIST;
        const inv10Key = 'uh_investor_10am_reminded_' + hotelDay;
        if (!localStorage.getItem(inv10Key)) {
          localStorage.setItem(inv10Key, '1');
          notify({
            type: 'checkin',
            icon: '☀️',
            title: `☀️ ${String(mTargetH).padStart(2,'0')}:${String(Number.isFinite(mM) ? mM : 0).padStart(2,'0')} Morning Investor Check!`,
            message: `Kal raat aaye kisi bhi late-night guest ka update Investor groups me share karein (${hotelDay}).`,
            sub: 'WhatsApp Hub • Daily Morning Catch-up',
            page: 'whatsapp-hub',
            sound: 'booking',
            entityId: 'investor_10am_' + hotelDay,
            entityType: 'reminder'
          });
        }
      }

      // Optional 12:30 PM reminder only if 1 PM auto guest pass is enabled
      if (waCfg?.send_daily_1pm_checkin === true && waCfg?.laptop_reminder_1230_enabled !== false && hr === 12 && min >= 30 && min <= 59) {
        const key = 'uh_laptop_1230_reminded_' + todayIST;
        if (!localStorage.getItem(key)) {
          localStorage.setItem(key, '1');
          notify({
            type: 'checkin',
            icon: '💻',
            title: '💻 Laptop ON Karo! (1:00 PM in 30 Min)',
            message: '1:00 PM par aaj ke Guests ko Caretaker/Maps auto-send hone hain.',
            sub: 'WhatsApp Hub • Daily 12:30 PM Reminder',
            page: 'whatsapp-hub',
            sound: 'booking',
            entityId: 'laptop_1230_' + todayIST,
            entityType: 'reminder'
          });
        }
      }
    } catch (e) {}
  }

  // Auto-start when session ready
  let tries = 0;
  const timer = setInterval(() => {
    tries++;
    if (window.sb && window.SESSION && window.SESSION.role) {
      clearInterval(timer);
      if (window.notifSettings?.syncFromServer) {
        window.notifSettings.syncFromServer().catch(() => {});
      }
      startAll();
      updateBadge();
      fetchUnreadFromDB(); // ✅ Load persistent notifications on login
      checkPendingWebsiteBookings(); // ✅ Proactive check for website bookings awaiting approval
      checkLaptop1230Reminder(); // ⏰ Check 12:30 PM Laptop ON reminder
      setInterval(checkPendingWebsiteBookings, 25000); // 🔁 Auto-poll queue every 25s for bulletproof reliability
      setInterval(checkLaptop1230Reminder, 30000); // ⏰ Check 12:30 PM Laptop ON reminder every 30s
    }
    if (tries > 120) {
      clearInterval(timer);
      console.warn('🔔 Never found session');
    }
  }, 500);

  // Debug helpers (only with ?debug in URL)
  if (location.search.includes('debug')) {
    setTimeout(() => {
      const dbg = document.createElement('button');
      dbg.textContent = '🐛 Debug';
      dbg.style.cssText = 'position:fixed;bottom:80px;right:10px;z-index:99999;background:#333;color:#fff;padding:10px;border-radius:8px;border:none;font-size:14px;';
      dbg.onclick = () => {
        const info = {
          sb: !!window.sb,
          session: window.SESSION?.role || 'NO',
          channels_active: NOTIF.channels.length,
          history: NOTIF.history.length,
          started: NOTIF.started
        };
        alert(JSON.stringify(info, null, 2));
        console.table(info);
      };
      document.body.appendChild(dbg);

      const test = document.createElement('button');
      test.textContent = '🔔 Test';
      test.style.cssText = 'position:fixed;bottom:130px;right:10px;z-index:99999;background:#E2725B;color:#fff;padding:10px;border-radius:8px;border:none;font-size:14px;';
      test.onclick = () => notify({
        type: 'booking', icon: '📅',
        title: 'Test', message: 'Test notification',
        sub: 'UI check', page: 'bookings'
      });
      document.body.appendChild(test);
    }, 1000);
  }

  window.addEventListener('beforeunload', stopAll);
})();

// ═══════════════════════════════════════════════════════════
// 🔔 NOTIFICATION SETTINGS (Enforced, Cloud-Synced & Role-Aware)
// ═══════════════════════════════════════════════════════════
window.notifSettings = (function() {
  const KEY = 'uh_notif_settings';
  const SW_PREFS_CACHE = 'tuhh-prefs-v1';
  const DEFAULT = {
    master: true,
    push: true,
    inApp: true,
    booking: true,
    payment: true,
    checkin: true,
    checkout: true,
    task: true,
    hr: true,
    maintenance: true,
    whatsapp: true,
    system: true,
    sound: true,
    vibrate: true,
    updatedAt: null
  };

  function get() {
    try { return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
    catch(e) { return { ...DEFAULT }; }
  }

  async function syncToServiceWorker(settings) {
    try {
      const payload = { ...DEFAULT, ...settings, role: window.SESSION?.role || '' };
      if ('caches' in window) {
        const c = await caches.open(SW_PREFS_CACHE);
        await c.put('/_tuhh_notif_prefs.json', new Response(JSON.stringify(payload), {
          headers: { 'Content-Type': 'application/json' }
        }));
      }
      if ('serviceWorker' in navigator) {
        let ctrl = navigator.serviceWorker.controller;
        if (!ctrl) {
          const reg = await Promise.race([
            navigator.serviceWorker.ready,
            new Promise(r => setTimeout(() => r(null), 350))
          ]);
          ctrl = reg?.active || null;
        }
        if (ctrl) ctrl.postMessage({ type: 'SYNC_NOTIF_PREFS', prefs: payload });
      }
    } catch (e) {}
  }

  async function syncServiceWorkerSubscription(settings) {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if ((settings.master === false || settings.push === false) && sub) {
        await sub.unsubscribe().catch(() => {});
      }
    } catch (e) {}
  }

  async function save(settings, { skipRemote = false } = {}) {
    const merged = { ...DEFAULT, ...settings, updatedAt: settings.updatedAt || new Date().toISOString() };
    localStorage.setItem(KEY, JSON.stringify(merged));
    await syncToServiceWorker(merged);

    if (!skipRemote && window.sb && window.SESSION?.userId) {
      const dbKey = 'notif_prefs_' + String(window.SESSION.userId).trim();
      try {
        await sb.from('app_settings').upsert({
          key: dbKey,
          value: JSON.stringify(merged),
          description: `Notification preferences for ${window.SESSION.displayName || window.SESSION.userId}`,
          updated_at: merged.updatedAt
        }, { onConflict: 'key' });
      } catch (e) {
        console.warn('Notification cloud sync skipped:', e.message);
      }
      if (window.notifications?.syncPushPrefs) {
        window.notifications.syncPushPrefs(merged).catch(() => {});
      }
    }
    return merged;
  }

  async function syncFromServer() {
    const local = get();
    await syncToServiceWorker(local);
    if (!window.sb || !window.SESSION?.userId) return local;
    try {
      const dbKey = 'notif_prefs_' + String(window.SESSION.userId).trim();
      const { data } = await sb.from('app_settings').select('value, updated_at').eq('key', dbKey).maybeSingle();
      if (data && data.value) {
        const remote = JSON.parse(data.value);
        const remoteTs = new Date(remote.updatedAt || data.updated_at || 0).getTime();
        const localTs = new Date(local.updatedAt || 0).getTime();
        if (remoteTs >= localTs) {
          const merged = { ...DEFAULT, ...remote };
          localStorage.setItem(KEY, JSON.stringify(merged));
          await syncToServiceWorker(merged);
          return merged;
        }
      }
    } catch (e) {}
    return local;
  }

  function getCategoriesForRole(role = window.SESSION?.role) {
    const r = String(role || '').toLowerCase();
    const all = [
      { key: 'booking', icon: '📅', label: 'Bookings & Website Approvals', desc: 'New stays, booking requests & cancellations' },
      { key: 'payment', icon: '💰', label: 'Payments & Settlements', desc: 'UPI payments, receipts & balance collections' },
      { key: 'checkin', icon: '✅', label: 'Guest Check-ins', desc: 'Live check-in confirmations & arrival updates' },
      { key: 'checkout', icon: '📤', label: 'Guest Check-outs', desc: 'Departure alerts & turnover notifications' },
      { key: 'task', icon: '🧰', label: 'Tasks & Housekeeping', desc: 'Assigned property tasks & housekeeping turnover' },
      { key: 'hr', icon: '🪪', label: 'Staff Attendance & HR', desc: 'Attendance logs, advances, petrol & shift alerts' },
      { key: 'maintenance', icon: '🔧', label: 'Property Maintenance', desc: 'Repair tickets, plumbing/AC issues & vendor updates' },
      { key: 'whatsapp', icon: '💬', label: 'WhatsApp Leads & Messages', desc: 'Guest inquiries & concierge escalations' },
      { key: 'system', icon: '⏰', label: 'System & Overdue Reminders', desc: 'Shift reminders, dues & sync status' }
    ];
    if (r === 'owner') return all.filter(c => !['task', 'hr', 'whatsapp'].includes(c.key));
    if (r === 'caretaker') return all.filter(c => ['booking', 'checkin', 'checkout', 'task', 'maintenance', 'system'].includes(c.key));
    if (r === 'employee' || r === 'staff') return all.filter(c => ['task', 'hr', 'maintenance', 'system'].includes(c.key));
    return all;
  }

  function isEnabled(type) {
    const s = get();
    if (s.master === false) return false;
    const cat = resolveNotifCategory(type);
    return s[cat] !== false;
  }

  function openSettings() {
    const s = get();
    const cats = getCategoriesForRole();
    const perm = (typeof Notification !== 'undefined') ? Notification.permission : 'unsupported';
    const overlay = document.createElement('div');
    overlay.className = 'notif-panel-overlay show';
    overlay.innerHTML = `
      <div class="notif-panel" style="max-width:440px;">
        <div class="notif-panel-header">
          <div style="display:flex;align-items:center;gap:8px;">
            <button type="button" class="notif-panel-back-btn" onclick="this.closest('.notif-panel-overlay').querySelector('.notif-panel-close')?.click()" title="Back" aria-label="Back">‹</button>
            <h3>🔔 Notification Settings</h3>
          </div>
          <button class="notif-panel-close" aria-label="Close">×</button>
        </div>
        <div style="padding:18px;flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-bottom:calc(28px + env(safe-area-inset-bottom, 0px));">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;background:#F9FAFB;border:1px solid #E5E7EB;border-radius:10px;margin-bottom:14px;">
            <span style="font-size:12.5px;font-weight:700;color:#111827;">Browser Permission: ${perm}</span>
            <button type="button" class="btn-sm" style="background:#4A1228;color:#fff;border:none;" onclick="window.notifications?.requestPushPermission()">${perm === 'granted' ? 'Active ✓' : 'Enable Push'}</button>
          </div>
          <label class="tuhh-notif-row">
            <div><div class="tuhh-notif-row-title">Master Notifications</div><div class="tuhh-notif-row-desc">Turn off all alerts temporarily</div></div>
            <input type="checkbox" class="tuhh-switch-input" data-setting="master" ${s.master !== false ? 'checked' : ''}>
          </label>
          <label class="tuhh-notif-row">
            <div><div class="tuhh-notif-row-title">In-App Popups &amp; Toasts</div></div>
            <input type="checkbox" class="tuhh-switch-input" data-setting="inApp" ${s.inApp !== false ? 'checked' : ''}>
          </label>
          <label class="tuhh-notif-row">
            <div><div class="tuhh-notif-row-title">Background Web Push</div></div>
            <input type="checkbox" class="tuhh-switch-input" data-setting="push" ${s.push !== false ? 'checked' : ''}>
          </label>
          <div style="font-size:11px;color:#6B7280;text-transform:uppercase;letter-spacing:0.08em;margin:16px 0 6px;font-weight:800;">Categories</div>
          ${cats.map(c => `
            <label class="tuhh-notif-row">
              <div><div class="tuhh-notif-row-title">${c.icon} ${c.label}</div></div>
              <input type="checkbox" class="tuhh-switch-input" data-setting="${c.key}" ${s[c.key] !== false ? 'checked' : ''}>
            </label>`).join('')}
          <div style="font-size:11px;color:#6B7280;text-transform:uppercase;letter-spacing:0.08em;margin:16px 0 6px;font-weight:800;">Feedback</div>
          <label class="tuhh-notif-row">
            <div><div class="tuhh-notif-row-title">🔊 Alert Sound</div></div>
            <input type="checkbox" class="tuhh-switch-input" data-setting="sound" ${s.sound !== false ? 'checked' : ''}>
          </label>
          <label class="tuhh-notif-row">
            <div><div class="tuhh-notif-row-title">📳 Vibrate</div></div>
            <input type="checkbox" class="tuhh-switch-input" data-setting="vibrate" ${s.vibrate !== false ? 'checked' : ''}>
          </label>
          <div style="display:flex;gap:8px;margin-top:16px;">
            <button type="button" class="btn-sm outline" style="flex:1;" onclick="window.notifications?.testSound('booking')">🔊 Test Alert</button>
            <button type="button" class="btn-sm" style="flex:1;background:#4A1228;color:#fff;border:none;" onclick="window.notifications?.testBgPush()">📲 Test Push</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    overlay.querySelectorAll('input[data-setting]').forEach(input => {
      input.onchange = async () => {
        const settings = { ...get(), [input.dataset.setting]: input.checked };
        await save(settings);
        if (input.dataset.setting === 'master' || input.dataset.setting === 'push') {
          await syncServiceWorkerSubscription(settings);
        }
      };
    });

    const close = () => {
      overlay.classList.remove('show');
      setTimeout(() => overlay.remove(), 250);
    };
    overlay.onclick = e => { if (e.target === overlay) close(); };
    overlay.querySelector('.notif-panel-close').onclick = close;
  }

  return { get, save, isEnabled, syncFromServer, syncServiceWorkerSubscription, getCategoriesForRole, openSettings };
})();

// Handle Service Worker notificationclick messages & cold-start deep-links
window._handlePendingNotifDeepLink = function() {
  try {
    const sp = new URLSearchParams(window.location.search || '');
    const nPage = sp.get('notifPage');
    const nEnt = sp.get('notifEntity');
    const nType = sp.get('notifType');
    const nRoom = sp.get('notifRoom');
    const nTitle = sp.get('notifTitle');
    const nSub = sp.get('notifSub');
    if (nPage || nEnt) {
      ['notifPage', 'notifEntity', 'notifType', 'notifRoom', 'notifTitle', 'notifSub'].forEach(k => sp.delete(k));
      const qs = sp.toString();
      const cleanUrl = window.location.pathname + (qs ? '?' + qs : '') + (window.location.hash || '');
      history.replaceState(null, '', cleanUrl);
      if (typeof window.openNotificationTarget === 'function') {
        window.openNotificationTarget({
          page: nPage || undefined,
          entityId: nEnt || undefined,
          entityType: nType || undefined,
          room_id: nRoom || undefined,
          title: nTitle || undefined,
          sub: nSub || undefined
        });
      }
    }
  } catch (e) {}
};

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', (event) => {
    const msg = event.data || {};
    if (msg.type === 'OPEN_NOTIFICATION_TARGET' && msg.data) {
      if (typeof window.openNotificationTarget === 'function') {
        window.openNotificationTarget(msg.data);
      }
    }
  });
}


// ═══════════════════════════════════════════════════════════
// 🎯 OPEN NOTIFICATION TARGET (Smart Auto-Navigate, Highlight & Open)
// ═══════════════════════════════════════════════════════════
window.openNotificationTarget = function(n) {
  if (!n) return;
  const entityId = n.entityId || n.booking_id || n.id;
  let entityType = n.entityType || (n.type === 'payment' ? 'payment' : (n.type === 'task' ? 'task' : (n.type === 'booking' || n.type === 'checkin' || n.type === 'checkout') ? 'booking' : (n.type === 'reminder' ? 'reminder' : null)));
  
  if (!entityType && entityId) {
    if (String(entityId).startsWith('UH') || String(entityId).length >= 8) entityType = 'booking';
  }

  let targetPage = n.page;
  if (!targetPage) {
    if (entityType === 'task' || n.category === 'task') targetPage = 'tasks';
    else if (entityType === 'maintenance' || n.category === 'maintenance') targetPage = 'maintenance';
    else if (entityType === 'hr' || n.category === 'hr') targetPage = 'employees';
    else if (entityType === 'whatsapp' || n.category === 'whatsapp') targetPage = 'whatsapp-hub';
    else if (entityType === 'reminder') targetPage = 'reminders';
    else if (entityType === 'booking' || entityType === 'payment') targetPage = 'bookings';
  }

  const isCtUser = window.SESSION?.role === 'caretaker';
  if (isCtUser) {
    if (n.room_id && typeof window.isRoomAssignedToCaretaker === 'function' && !window.isRoomAssignedToCaretaker(n.room_id)) {
      if (window.fsn) fsn.error('Access Restricted', '🔒 Ye notification aapki assigned property ka nahi hai.');
      return;
    }
    if (!['calendar', 'menu'].includes(targetPage)) {
      targetPage = 'calendar';
    }
  }

  console.log('🚀 openNotificationTarget triggered:', { entityId, entityType, targetPage, raw: n });

  // 1. Prepare filter states so target entry is definitely visible
  if (entityType === 'task' && n.date) {
    window._taskMonth = String(n.date).slice(0, 7);
  }

  if ((entityType === 'booking' || entityType === 'payment') && entityId) {
    if (window.SESSION) {
      window.SESSION.bookingSearch = String(entityId);
      window.SESSION.bookingDateFilter = '';
      window.SESSION.bookingDateFrom = '';
      window.SESSION.bookingDateTo = '';
      window.SESSION.bookingPeriod = '';
    }
  }

  // 2. Navigate to target page if needed
  if (targetPage && typeof window.navigate === 'function') {
    try {
      if (window.SESSION?.currentPage !== targetPage) {
        window.navigate(targetPage);
      } else {
        if (targetPage === 'bookings' && typeof window.renderSmartManageBookings === 'function') {
          window.renderSmartManageBookings();
        } else if (targetPage === 'bookings' && typeof window.renderManageBookings === 'function') {
          window.renderManageBookings();
        } else if (targetPage === 'tasks' && typeof window.renderEmployeeTasks === 'function') {
          window.renderEmployeeTasks();
        }
      }
    } catch(e) { console.error('Navigation error in openNotificationTarget:', e); }
  }

  // 3. Highlight and open target DETAILS view (never edit forms directly)
  if (entityId) {
    setTimeout(() => {
      window.highlightEntity(entityId, entityType);
    }, 400);

    const eidStr = String(entityId);
    if (eidStr.startsWith('del_')) {
      if (window.fsn?.info) {
        window.fsn.info(n.title || 'Deleted Booking', (typeof n.message === 'string' ? n.message : '') + (typeof n.sub === 'string' && n.sub ? ' · ' + n.sub : ''));
      }
      return;
    }

    if (entityType === 'payment') {
      let tries = 0;
      const openPayDetails = () => {
        tries++;
        if (typeof window.openBookingDrawer === 'function') {
          Promise.resolve(window.openBookingDrawer(entityId)).then(() => {
            setTimeout(() => { if (typeof window.switchDrawerTab === 'function') window.switchDrawerTab('details'); }, 150);
          });
        } else if (typeof window.openBookingDetails === 'function') {
          window.openBookingDetails(entityId);
        } else if (tries < 20) {
          setTimeout(openPayDetails, 200);
        }
      };
      setTimeout(openPayDetails, 450);
    } else if (entityType === 'booking') {
      let tries = 0;
      const openBkDetails = () => {
        tries++;
        if (typeof window.openBookingDrawer === 'function') {
          window.openBookingDrawer(entityId);
        } else if (typeof window.openBookingDetails === 'function') {
          window.openBookingDetails(entityId);
        } else if (tries < 20) {
          setTimeout(openBkDetails, 200);
        }
      };
      setTimeout(openBkDetails, 450);
    } else if (entityType === 'task') {
      let tries = 0;
      const openTaskDetails = () => {
        tries++;
        if (typeof window.showTaskNotificationDetail === 'function') {
          window.showTaskNotificationDetail(entityId, n);
        } else if (tries < 20) {
          setTimeout(openTaskDetails, 200);
        }
      };
      setTimeout(openTaskDetails, 450);
    } else if (entityType === 'maintenance') {
      if (window.fsn?.info && (n.title || n.message)) {
        window.fsn.info(n.title || 'Maintenance Ticket', (typeof n.message === 'string' ? n.message : '') + (typeof n.sub === 'string' && n.sub ? ' · ' + n.sub : ''));
      }
    }
  } else if (n.title || n.message) {
    window.fsn?.info?.(n.title || 'Notification', (typeof n.message === 'string' ? n.message : '') + (typeof n.sub === 'string' && n.sub ? ' · ' + n.sub : ''));
  }
};

window.showTaskNotificationDetail = async function(taskId, notifFallback) {
  let t = null;
  if (window.sb && taskId) {
    try {
      const res = await sb.from('employee_tasks').select('*, employees(name)').eq('id', taskId).maybeSingle();
      t = res.data || null;
    } catch(e) {}
  }
  if (!t) {
    if (notifFallback?.title || notifFallback?.message) {
      window.fsn?.info?.(notifFallback.title || 'Task Notification', notifFallback.message || '');
    }
    return;
  }
  document.getElementById('notifTaskDetailOverlay')?.remove();
  const ov = document.createElement('div');
  ov.id = 'notifTaskDetailOverlay';
  ov.className = 'modal-overlay';
  ov.onclick = e => { if (e.target === ov) ov.remove(); };
  ov.innerHTML = `
    <div class="modal-box" style="max-width:460px;border-radius:16px;" onclick="event.stopPropagation()">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:#B45309;letter-spacing:0.6px;">🧰 Task Details</div>
      <h2 style="margin:4px 0 8px;font-size:18px;font-weight:900;color:#0F172A;">${window.escapeHtml ? escapeHtml(t.task_type || 'Staff Task') : (t.task_type || 'Staff Task')}</h2>
      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px;font-size:13px;color:#1E293B;line-height:1.5;margin-bottom:12px;">
        <div><strong>Assigned To:</strong> ${window.escapeHtml ? escapeHtml(t.employees?.name || t.emp_id || 'Staff') : (t.employees?.name || t.emp_id || 'Staff')}</div>
        <div><strong>Property:</strong> ${window.escapeHtml ? escapeHtml(t.room_id || 'General') : (t.room_id || 'General')}</div>
        <div><strong>Date &amp; Priority:</strong> ${t.assigned_date || '-'} · <strong>${t.priority || 'Normal'}</strong></div>
        <div><strong>Status:</strong> ${t.status || 'Pending'}</div>
        ${t.task_description ? `<div style="margin-top:8px;padding-top:8px;border-top:1px dashed #CBD5E1;">${window.escapeHtml ? escapeHtml(t.task_description) : t.task_description}</div>` : ''}
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        ${(window.SESSION?.role !== 'caretaker' && typeof window.editTask === 'function') ? `<button type="button" class="btn-sm outline" onclick="document.getElementById('notifTaskDetailOverlay')?.remove(); window.editTask(${Number(t.id)});">✏️ Edit Task</button>` : ''}
        <button type="button" class="btn-sm" style="background:#0F172A;color:#fff;border:none;padding:8px 14px;border-radius:8px;font-weight:800;cursor:pointer;" onclick="document.getElementById('notifTaskDetailOverlay')?.remove()">Close</button>
      </div>
    </div>
  `;
  document.body.appendChild(ov);
};

// ═══════════════════════════════════════════════════════════
// 🎯 HIGHLIGHT ENTITY (scroll + vibrant pulse animation)
// ═══════════════════════════════════════════════════════════
window.highlightEntity = function(entityId, entityType) {
  console.log('🎯 Attempting to highlight:', entityId, entityType);
  if (!entityId) return;

  const idStr = String(entityId).trim();
  let attempts = 0;
  const maxAttempts = 20; // 20 * 250ms = 5s polling while page renders

  const tryHighlight = () => {
    attempts++;

    // Look for element with matching id/data-attribute
    const selectors = [
      `[data-booking-id="${idStr}"]`,
      `#booking-${idStr}`,
      `tr[data-booking-id="${idStr}"]`,
      `[data-task-id="${idStr}"]`,
      `#task-${idStr}`,
      `#task-date-${idStr}`,
      `[data-reminder-id="${idStr}"]`,
      `#reminder-${idStr}`,
      `[data-id="${idStr}"]`,
      `#row-${idStr}`,
      `#item-${idStr}`
    ];

    let el = null;
    for (const sel of selectors) {
      try {
        el = document.querySelector(sel);
        if (el) break;
      } catch(e) {}
    }

    // Text-based fallback: find row/card containing entityId text
    if (!el) {
      const allElements = document.querySelectorAll('tr, .card, .booking-item, .task-item, .reminder-row, .notif-item');
      for (const e of allElements) {
        if (e.textContent && e.textContent.includes(idStr)) {
          el = e;
          break;
        }
      }
    }

    if (el) {
      // Smooth scroll into view centered
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });

      // CSS Animation
      el.classList.add('uh-highlight-target');

      // Direct fallback styling
      const origBg = el.style.backgroundColor;
      const origTransition = el.style.transition;
      const origOutline = el.style.outline;
      el.style.transition = 'all 0.3s ease';
      el.style.backgroundColor = '#FEF3C7';
      el.style.outline = '3px solid #F59E0B';

      let pulses = 0;
      const pulse = () => {
        pulses++;
        if (pulses > 8) {
          el.style.backgroundColor = origBg;
          el.style.outline = origOutline;
          el.style.transition = origTransition;
          el.classList.remove('uh-highlight-target');
          return;
        }
        el.style.backgroundColor = pulses % 2 === 0 ? '#FEF3C7' : '#FDE68A';
        el.style.outline = pulses % 2 === 0 ? '3px solid #F59E0B' : '3px solid #D97706';
        setTimeout(pulse, 350);
      };
      pulse();

      console.log('🎯 Successfully highlighted entity:', idStr);
    } else if (attempts < maxAttempts) {
      setTimeout(tryHighlight, 250);
    } else {
      console.warn('⚠️ Entity not found for highlight after ' + maxAttempts + ' attempts:', idStr);
    }
  };

  tryHighlight();
};

