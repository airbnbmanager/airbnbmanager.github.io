/**
 * ═══════════════════════════════════════════════════════════════════════════
 * THE UNIQUE HAVEN HOMES (TUHH) — GLOBAL WHATSAPP OTP GUEST ACCOUNT SYSTEM
 * Inspired by MehmaanGhar Account UX + OpenWA-OTP (VPS Baileys WhatsApp OTP)
 * Shared seamlessly across index.html, properties.html, book.html & guest.html
 * ═══════════════════════════════════════════════════════════════════════════
 */
(function (window) {
  'use strict';

  const STORAGE_KEY = 'tuhh_guest_account_v1';
  const SESSION_TTL_MS = 30 * 24 * 3600 * 1000;
  const STYLE_ID = 'tuhh-guest-auth-styles';
  const MODAL_ID = 'tuhhGuestAuthModal';

  let _authTab = 'phone'; // 'phone' | 'booking'
  let _pendingCtx = null;
  let _onSuccessCb = null;
  let _resendTimer = null;
  let _resendLeft = 0;
  const _listeners = [];

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function clean10(raw) {
    let d = String(raw || '').replace(/\D/g, '');
    if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
    if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
    return d.length >= 10 ? d.slice(-10) : d;
  }

  function formatDisplayPhone(p10) {
    const d = clean10(p10);
    if (d.length === 10) return `+91 ${d.slice(0, 5)} ${d.slice(5)}`;
    return d ? `+${d}` : '';
  }

  function initialsOf(name, p10) {
    const clean = String(name || '').trim();
    if (!clean || /^unique haven guest$/i.test(clean) || /^verified guest$/i.test(clean)) {
      return p10 ? p10.slice(-2) : 'G';
    }
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    if (parts.length === 1 && parts[0].length >= 2) return parts[0].slice(0, 2).toUpperCase();
    if (parts.length === 1) return parts[0][0].toUpperCase();
    return p10 ? p10.slice(-2) : 'G';
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || (!obj.phone10 && !obj.bookingId)) return null;
      if (obj.expiresAt && Date.now() > obj.expiresAt) {
        localStorage.removeItem(STORAGE_KEY);
        return null;
      }
      return obj;
    } catch (_) {
      return null;
    }
  }

  function syncLegacySessionKeys(sess) {
    try {
      if (sess?.phone10) {
        sessionStorage.setItem('tuhh_guest_verified_phone', sess.phone10);
        sessionStorage.setItem('tuhh_otp_state_91' + sess.phone10, JSON.stringify({
          phone: '91' + sess.phone10,
          verified: true,
          expiresAt: Date.now() + 3600 * 1000
        }));
      }
      if (sess?.bookingId) {
        const list = JSON.parse(sessionStorage.getItem('tuhh_guest_verified_bids') || '[]');
        if (!list.includes(sess.bookingId)) list.push(sess.bookingId);
        sessionStorage.setItem('tuhh_guest_verified_bids', JSON.stringify(list));
      }
      if (sess?.guestAuthToken) {
        localStorage.setItem('tuhh_guest_auth_token_v1', String(sess.guestAuthToken));
      }
    } catch (_) {}
  }

  function emitChange(sess) {
    try { mountNavWidget(); } catch (_) {}
    _listeners.forEach(fn => {
      try { fn(sess); } catch (_) {}
    });
    try {
      window.dispatchEvent(new CustomEvent('tuhh:guest-auth-changed', { detail: sess || null }));
    } catch (_) {}
  }

  function setSession(sessObj) {
    if (!sessObj) return clearSession();
    const p10 = clean10(sessObj.phone10 || sessObj.phone);
    const rawName = String(sessObj.name || '').trim();
    const safeName = /^unique haven guest$/i.test(rawName) ? '' : rawName;
    const next = {
      phone: p10 ? '91' + p10 : (sessObj.phone || ''),
      phone10: p10,
      name: safeName,
      city: String(sessObj.city || '').trim(),
      country: String(sessObj.country || 'India').trim(),
      purpose: String(sessObj.purpose || 'leisure').trim(),
      bookingId: String(sessObj.bookingId || '').trim(),
      guestAuthToken: String(sessObj.guestAuthToken || localStorage.getItem('tuhh_guest_auth_token_v1') || '').trim(),
      verifiedAt: sessObj.verifiedAt || Date.now(),
      expiresAt: Date.now() + SESSION_TTL_MS
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (_) {}
    syncLegacySessionKeys(next);
    emitChange(next);
    return next;
  }

  function clearSession() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('tuhh_guest_auth_token_v1');
      sessionStorage.removeItem('tuhh_guest_verified_phone');
      sessionStorage.removeItem('tuhh_guest_verified_bids');
    } catch (_) {}
    emitChange(null);
  }

  async function setSessionFromOtp(verifyResult, extra = {}) {
    const rawP = verifyResult?.phone || extra.phone || '';
    const p10 = clean10(rawP);
    const g = verifyResult?.guest || {};
    let name = extra.name || g.guest_name || '';
    let city = extra.city || g.city || '';
    let country = extra.country || g.country || 'India';
    let purpose = extra.purpose || g.purpose || 'leisure';
    let bookingId = verifyResult?.bookingId || extra.bookingId || '';

    // Enrich from Supabase if guest_name or past stay is missing
    if (p10 && (!name || !city)) {
      try {
        const enriched = await fetchGuestProfileFromDb(p10);
        if (enriched) {
          if (!name && enriched.name) name = enriched.name;
          if (!city && enriched.city) city = enriched.city;
          if (enriched.country) country = enriched.country;
          if (enriched.purpose) purpose = enriched.purpose;
          if (!bookingId && enriched.latestBookingId) bookingId = enriched.latestBookingId;
        }
      } catch (_) {}
    }

    return setSession({
      phone: p10 ? '91' + p10 : rawP,
      phone10: p10,
      name: /^unique haven guest$/i.test(String(name || '').trim()) ? '' : String(name || '').trim(),
      city,
      country,
      purpose,
      bookingId,
      guestAuthToken: verifyResult?.guestAuthToken || extra.guestAuthToken || ''
    });
  }

  async function fetchGuestProfileFromDb(phone10OrFull) {
    const p10 = clean10(phone10OrFull);
    if (p10.length !== 10 || !window.SUPABASE_URL || !window.SUPABASE_ANON_KEY) return null;
    try {
      const headers = {
        apikey: window.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${window.SUPABASE_ANON_KEY}`
      };
      const url = `${window.SUPABASE_URL}/rest/v1/guest_register?select=booking_id,guest_name,phone,notes,check_in,booking_mode&phone=ilike.*${p10}&is_cancelled=neq.true&order=check_in.desc&limit=10`;
      const resp = await fetch(url, { headers });
      const rows = resp.ok ? await resp.json() : [];
      const match = (Array.isArray(rows) ? rows : []).find(r =>
        r?.guest_name && !/blocked slot|🔒/i.test(r.guest_name) && !/^offline-blocked$/i.test(r.booking_mode || '')
      );
      if (!match) {
        const mgmtNames = {
          '9194109911': 'Praveen Singh',
          '9454470872': 'Praveen Singh',
          '9450055554': 'Shahanshah',
          '8299600709': 'Firoz Khan'
        };
        if (mgmtNames[p10]) {
          return { name: mgmtNames[p10], city: 'Lucknow', country: 'India', purpose: 'business', latestBookingId: '', staysCount: 0 };
        }
        try {
          const eResp = await fetch(`${window.SUPABASE_URL}/rest/v1/employees?select=name,phone,role&phone=ilike.*${p10}&limit=3`, { headers });
          if (eResp.ok) {
            const eRows = await eResp.json();
            const emp = (Array.isArray(eRows) ? eRows : []).find(e => e?.name && String(e.name).trim().length >= 2);
            if (emp) return { name: String(emp.name).trim(), city: 'Lucknow', country: 'India', purpose: 'business', latestBookingId: '', staysCount: 0 };
          }
        } catch (_) {}
        return null;
      }
      const notes = String(match.notes || '');
      const locMatch = notes.match(/Guest Location:\s*([^|]+)/i)?.[1]?.trim() || '';
      let city = '';
      let country = 'India';
      if (locMatch) {
        const parts = locMatch.split(',').map(s => s.trim()).filter(Boolean);
        if (parts.length > 1) {
          country = parts[parts.length - 1];
          city = parts.slice(0, -1).join(', ');
        } else if (parts.length === 1) {
          city = parts[0];
        }
      }
      const purposeRaw = notes.match(/Purpose:\s*([^|]+)/i)?.[1]?.trim().toLowerCase() || '';
      let purpose = 'leisure';
      if (purposeRaw.includes('family')) purpose = 'family';
      else if (purposeRaw.includes('business') || purposeRaw.includes('corp')) purpose = 'business';
      else if (purposeRaw.includes('wedding')) purpose = 'wedding';
      else if (purposeRaw.includes('medical')) purpose = 'medical';
      return {
        name: String(match.guest_name || '').trim(),
        city,
        country,
        purpose,
        latestBookingId: match.booking_id || '',
        staysCount: (Array.isArray(rows) ? rows : []).filter(r => !/^offline-blocked$/i.test(r.booking_mode || '')).length
      };
    } catch (_) {
      return null;
    }
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .tga-nav-wrap { position: relative; display: inline-flex; align-items: center; }
      .tga-signin-btn {
        display: inline-flex; align-items: center; gap: 7px;
        min-height: 40px; padding: 0 15px; border-radius: 9999px;
        background: #FAF5EF; color: #18120F; border: 1.5px solid rgba(74, 18, 40, 0.16);
        font-family: 'Plus Jakarta Sans', sans-serif; font-size: 13px; font-weight: 700;
        cursor: pointer; transition: all 0.2s cubic-bezier(0.23, 1, 0.32, 1); white-space: nowrap;
      }
      .tga-signin-btn:hover { background: #4A1228; color: #FFF8F2; border-color: #4A1228; transform: translateY(-1px); }

      .tga-user-pill {
        display: inline-flex; align-items: center; gap: 8px;
        min-height: 40px; padding: 4px 12px 4px 5px; border-radius: 9999px;
        background: linear-gradient(135deg, #4A1228 0%, #6A1B3A 100%);
        color: #FFF8F2; border: 1.5px solid rgba(212, 175, 55, 0.45);
        font-family: 'Plus Jakarta Sans', sans-serif; font-size: 13px; font-weight: 700;
        cursor: pointer; box-shadow: 0 4px 14px rgba(74, 18, 40, 0.22);
        transition: all 0.2s ease; white-space: nowrap;
      }
      .tga-user-pill:hover { transform: translateY(-1px); box-shadow: 0 6px 18px rgba(74, 18, 40, 0.3); }
      .tga-avatar {
        width: 30px; height: 30px; border-radius: 50%;
        background: linear-gradient(135deg, #EAB308, #B58832);
        color: #1D0B13; font-size: 11.5px; font-weight: 800;
        display: grid; place-items: center; flex-shrink: 0;
      }
      .tga-user-menu {
        position: absolute; top: calc(100% + 10px); right: 0; width: 268px;
        background: #FFFFFF; border: 1px solid rgba(24, 18, 15, 0.12);
        border-radius: 18px; padding: 8px;
        box-shadow: 0 22px 48px rgba(24, 18, 15, 0.18);
        z-index: 9999; display: none; text-align: left;
      }
      .tga-user-menu.open { display: block; animation: tgaFadeIn 0.18s ease-out; }
      @keyframes tgaFadeIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }
      .tga-menu-head { padding: 10px 12px 10px; border-bottom: 1px solid #F1EAE0; margin-bottom: 4px; }
      .tga-menu-name { font-size: 14px; font-weight: 800; color: #18120F; line-height: 1.3; }
      .tga-menu-phone { font-size: 11.5px; color: #15803D; font-weight: 700; margin-top: 2px; }
      .tga-menu-item {
        display: flex; align-items: center; gap: 10px; width: 100%;
        padding: 9px 12px; border-radius: 11px; border: none; background: transparent;
        color: #18120F; font-family: inherit; font-size: 13px; font-weight: 600;
        text-decoration: none; cursor: pointer; transition: background 0.15s ease; text-align: left;
      }
      .tga-menu-item:hover { background: #FAF5EF; color: #4A1228; }
      .tga-menu-item.danger { color: #B91C1C; margin-top: 4px; border-top: 1px solid #F1EAE0; border-radius: 0 0 11px 11px; padding-top: 10px; }
      .tga-menu-item.danger:hover { background: #FEF2F2; }

      /* Modal Overlay */
      .tga-overlay {
        position: fixed; inset: 0; z-index: 100050;
        display: flex; align-items: center; justify-content: center; padding: 16px;
        overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain;
        background: radial-gradient(circle at 20% 20%, rgba(181, 136, 50, 0.22), transparent 50%), rgba(17, 10, 13, 0.78);
        backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
        opacity: 0; pointer-events: none; transition: opacity 0.22s ease;
        font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      }
      .tga-overlay.open { opacity: 1; pointer-events: auto; }
      .tga-card {
        width: 100%; max-width: 430px; background: #FFFFFF;
        max-height: 90dvh; overflow-y: auto; -webkit-overflow-scrolling: touch; margin: auto;
        border-radius: 24px; padding: 28px 24px calc(24px + env(safe-area-inset-bottom, 0px)); position: relative;
        box-shadow: 0 28px 70px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(181, 136, 50, 0.22);
        transform: translateY(14px) scale(0.97); transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
        color: #18120F;
      }
      .tga-overlay.open .tga-card { transform: translateY(0) scale(1); }
      .tga-close {
        position: sticky; top: 0; float: right; z-index: 10; width: 36px; height: 36px;
        border-radius: 50%; border: 1px solid #EAE0D2; background: #FAF5EF;
        color: #5A4E47; font-size: 20px; line-height: 1; cursor: pointer;
        display: grid; place-items: center;
      }
      .tga-close:hover { background: #4A1228; color: #FFF8F2; border-color: #4A1228; }
      .tga-brand-top { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; }
      .tga-brand-top img { width: 34px; height: 34px; border-radius: 9px; object-fit: contain; background: #1D0B13; padding: 4px; }
      .tga-brand-title { font-family: 'Fraunces', Georgia, serif; font-style: italic; font-weight: 700; font-size: 17px; color: #4A1228; }
      .tga-h2 { font-family: 'Fraunces', Georgia, serif; font-size: 25px; font-weight: 700; color: #18120F; line-height: 1.2; margin: 0 0 6px; }
      .tga-sub { font-size: 13px; color: #5A4E47; margin: 0 0 18px; line-height: 1.5; }
      .tga-tabs {
        display: grid; grid-template-columns: 1fr 1fr; padding: 4px;
        background: #F3EDE3; border-radius: 9999px; margin-bottom: 18px; gap: 4px;
      }
      .tga-tab-btn {
        border: none; border-radius: 9999px; padding: 9px 10px; font-size: 12.5px; font-weight: 700;
        background: transparent; color: #5A4E47; cursor: pointer; transition: all 0.2s ease;
      }
      .tga-tab-btn.active {
        background: linear-gradient(135deg, #4A1228, #6A1B3A); color: #FFF8F2;
        box-shadow: 0 4px 12px rgba(74, 18, 40, 0.24);
      }
      .tga-label { display: block; font-size: 12px; font-weight: 800; color: #18120F; margin-bottom: 6px; letter-spacing: 0.02em; }
      .tga-input-wrap {
        display: flex; align-items: center; border: 1.5px solid #D8CFC2; border-radius: 14px;
        background: #FBF8F3; overflow: hidden; transition: border-color 0.2s ease, box-shadow 0.2s ease;
      }
      .tga-input-wrap:focus-within { border-color: #4A1228; box-shadow: 0 0 0 3px rgba(74, 18, 40, 0.1); background: #FFFFFF; }
      .tga-prefix { padding: 0 12px 0 14px; font-size: 13.5px; font-weight: 800; color: #4A1228; border-right: 1px solid #E5DCD0; }
      .tga-input {
        width: 100%; border: none; background: transparent; padding: 12px 14px;
        font-size: 14.5px; font-weight: 600; color: #18120F; outline: none;
      }
      .tga-cta {
        width: 100%; min-height: 46px; border: none; border-radius: 14px; margin-top: 14px;
        background: linear-gradient(135deg, #16A34A 0%, #15803D 100%);
        color: #FFFFFF; font-size: 14px; font-weight: 800; cursor: pointer;
        display: flex; align-items: center; justify-content: center; gap: 8px;
        box-shadow: 0 8px 20px rgba(22, 163, 74, 0.25); transition: transform 0.18s ease, box-shadow 0.18s ease;
      }
      .tga-cta:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 10px 24px rgba(22, 163, 74, 0.34); }
      .tga-cta:disabled { opacity: 0.65; cursor: not-allowed; }
      .tga-cta.verify { background: linear-gradient(135deg, #4A1228 0%, #2A121D 100%); box-shadow: 0 8px 20px rgba(74, 18, 40, 0.28); }
      .tga-otp-digits { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin: 12px 0 4px; }
      .tga-otp-box {
        width: 100%; height: 48px; border: 1.5px solid #CBD5E1; border-radius: 12px;
        text-align: center; font-size: 20px; font-weight: 800; color: #18120F;
        background: #FBF8F3; outline: none; transition: all 0.15s ease;
      }
      .tga-otp-box:focus { border-color: #4A1228; background: #FFFFFF; box-shadow: 0 0 0 3px rgba(74, 18, 40, 0.12); }
      .tga-wa-chip {
        margin-top: 14px; padding: 8px 12px; border-radius: 10px;
        background: #ECFDF5; border: 1px solid #BBF7D0; color: #166534;
        font-size: 11.5px; font-weight: 600; display: flex; align-items: center; gap: 7px;
      }
      .tga-status { font-size: 12.5px; font-weight: 600; margin-top: 10px; min-height: 18px; }
      .tga-status.err { color: #B91C1C; }
      .tga-status.ok { color: #15803D; }
      @media (max-width: 560px) {
        .tga-signin-btn span.tga-btn-label { display: inline; }
        .tga-user-pill .tga-user-name { display: none; }
      }
    `;
    document.head.appendChild(style);
  }

  function clearResendTimer() {
    if (_resendTimer) { clearInterval(_resendTimer); _resendTimer = null; }
  }

  function startResendTimer() {
    clearResendTimer();
    _resendLeft = 35;
    const renderTick = () => {
      const btn = document.getElementById('tgaResendBtn');
      if (!btn) return;
      if (_resendLeft <= 0) {
        btn.disabled = false;
        btn.textContent = 'Resend OTP';
        clearResendTimer();
      } else {
        btn.disabled = true;
        btn.textContent = `Resend in 00:${String(_resendLeft).padStart(2, '0')}`;
      }
    };
    renderTick();
    _resendTimer = setInterval(() => {
      _resendLeft -= 1;
      renderTick();
    }, 1000);
  }

  function setStatus(msg, kind = '') {
    const el = document.getElementById('tgaStatusMsg');
    if (!el) return;
    el.className = 'tga-status' + (kind ? ' ' + kind : '');
    el.textContent = msg || '';
  }

  function getModalHost() {
    injectStyles();
    let el = document.getElementById(MODAL_ID);
    if (!el) {
      el = document.createElement('div');
      el.id = MODAL_ID;
      el.className = 'tga-overlay';
      el.addEventListener('click', (e) => {
        if (e.target === el) closeAuthModal();
      });
      document.body.appendChild(el);
    }
    return el;
  }

  function renderModalInner(prefillVal = '') {
    const host = getModalHost();
    const isPhoneTab = _authTab === 'phone';
    host.innerHTML = `
      <div class="tga-card" role="dialog" aria-modal="true" aria-labelledby="tgaModalHeading">
        <button type="button" class="tga-close" aria-label="Close" onclick="window.TUHHGuestAuth.closeAuthModal()">&times;</button>
        <div class="tga-brand-top">
          <img src="assets/logo-emblem.png?v=625" alt="TUHH"/>
          <span class="tga-brand-title">The Unique Haven Homes</span>
        </div>
        <h2 class="tga-h2" id="tgaModalHeading">Welcome back</h2>
        <p class="tga-sub">Sign in with instant 6-digit WhatsApp OTP — view your bookings, Stay Pass, Wi-Fi &amp; auto-fill details.</p>

        <div class="tga-tabs">
          <button type="button" class="tga-tab-btn ${isPhoneTab ? 'active' : ''}" onclick="window.TUHHGuestAuth._switchTab('phone')">📱 WhatsApp OTP</button>
          <button type="button" class="tga-tab-btn ${!isPhoneTab ? 'active' : ''}" onclick="window.TUHHGuestAuth._switchTab('booking')">🔖 Booking ID</button>
        </div>

        <div id="tgaStepInput">
          <label class="tga-label" for="tgaAuthInput">${isPhoneTab ? 'WhatsApp Mobile Number' : 'Booking Reference ID'}</label>
          <div class="tga-input-wrap">
            ${isPhoneTab ? '<span class="tga-prefix">+91</span>' : '<span class="tga-prefix">#</span>'}
            <input type="${isPhoneTab ? 'tel' : 'text'}" id="tgaAuthInput" class="tga-input"
              placeholder="${isPhoneTab ? 'Enter 10-digit WhatsApp number' : 'e.g. BK-179... or HM...'}"
              value="${esc(prefillVal)}" autocomplete="${isPhoneTab ? 'tel' : 'off'}"
              onkeydown="if(event.key==='Enter'){event.preventDefault();window.TUHHGuestAuth._sendOtp();}" />
          </div>
          <button type="button" id="tgaSendOtpBtn" class="tga-cta" onclick="window.TUHHGuestAuth._sendOtp()">
            📲 Send Instant WhatsApp OTP
          </button>
        </div>

        <div id="tgaStepVerify" style="display:none;">
          <div style="font-size:13px;font-weight:700;color:#18120F;" id="tgaOtpSentHint">Enter the 6-digit OTP sent on WhatsApp</div>
          <div class="tga-otp-digits" id="tgaOtpBoxes">
            ${[0, 1, 2, 3, 4, 5].map(i => `
              <input type="text" inputmode="numeric" maxlength="1" class="tga-otp-box" data-idx="${i}" aria-label="OTP Digit ${i + 1}" />
            `).join('')}
          </div>
          <button type="button" id="tgaVerifyOtpBtn" class="tga-cta verify" onclick="window.TUHHGuestAuth._verifyOtp()">
            ✓ Verify &amp; Sign In
          </button>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;font-size:12px;">
            <button type="button" onclick="window.TUHHGuestAuth._backToInput()" style="background:none;border:none;color:#5A4E47;font-weight:700;cursor:pointer;text-decoration:underline;">← Change ${isPhoneTab ? 'number' : 'Booking ID'}</button>
            <button type="button" id="tgaResendBtn" onclick="window.TUHHGuestAuth._sendOtp(true)" style="background:none;border:none;color:#4A1228;font-weight:800;cursor:pointer;">Resend OTP</button>
          </div>
        </div>

        <div id="tgaStepName" style="display:none;">
          <label class="tga-label" for="tgaProfileNameInput">Complete Your Profile (First-Time Login)</label>
          <div class="tga-input-wrap">
            <span class="tga-prefix">👤</span>
            <input type="text" id="tgaProfileNameInput" class="tga-input" placeholder="Enter your full name"
              onkeydown="if(event.key==='Enter'){event.preventDefault();window.TUHHGuestAuth._saveNameStep(false);}" />
          </div>
          <button type="button" class="tga-cta verify" onclick="window.TUHHGuestAuth._saveNameStep(false)">
            ✓ Save Name &amp; Continue
          </button>
          <button type="button" onclick="window.TUHHGuestAuth._saveNameStep(true)" style="margin-top:8px;width:100%;background:none;border:none;color:#5A4E47;font-size:12px;font-weight:700;cursor:pointer;text-decoration:underline;">
            Skip for now
          </button>
        </div>

        <div id="tgaStatusMsg" class="tga-status"></div>

        <div class="tga-wa-chip">
          <span>🔒</span>
          <span>Zero password needed &middot; Secured by TUHH WhatsApp Gateway (+91 91941 09911)</span>
        </div>
      </div>
    `;
    wireOtpDigitInputs();
  }

  function wireOtpDigitInputs() {
    const boxes = Array.from(document.querySelectorAll('#tgaOtpBoxes .tga-otp-box'));
    boxes.forEach((box, idx) => {
      box.addEventListener('input', (e) => {
        const clean = String(e.target.value || '').replace(/\D/g, '');
        if (clean.length > 1) {
          clean.slice(0, 6).split('').forEach((ch, off) => {
            if (boxes[idx + off]) boxes[idx + off].value = ch;
          });
          const focusIdx = Math.min(5, idx + clean.length);
          boxes[focusIdx]?.focus();
        } else {
          box.value = clean;
          if (clean && boxes[idx + 1]) boxes[idx + 1].focus();
        }
        if (boxes.every(b => b.value.length === 1)) {
          verifyModalOtp();
        }
      });
      box.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !box.value && boxes[idx - 1]) {
          boxes[idx - 1].focus();
        } else if (e.key === 'Enter') {
          verifyModalOtp();
        }
      });
      box.addEventListener('paste', (e) => {
        const txt = (e.clipboardData || window.clipboardData)?.getData('text') || '';
        const digits = txt.replace(/\D/g, '').slice(0, 6);
        if (digits.length >= 4) {
          e.preventDefault();
          digits.split('').forEach((ch, k) => { if (boxes[k]) boxes[k].value = ch; });
          if (digits.length === 6) verifyModalOtp();
        }
      });
    });
  }

  function readOtpDigits() {
    return Array.from(document.querySelectorAll('#tgaOtpBoxes .tga-otp-box')).map(b => b.value.trim()).join('');
  }

  async function ensureSmsServiceLoaded() {
    if (window.TuhhSmsService && typeof window.TuhhSmsService.sendBookingWhatsAppOtp === 'function') return true;
    await new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = 'js/sms-service.js?v=670';
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
    return Boolean(window.TuhhSmsService && typeof window.TuhhSmsService.sendBookingWhatsAppOtp === 'function');
  }

  async function sendModalOtp(isResend = false) {
    const inp = document.getElementById('tgaAuthInput');
    const rawVal = isResend && _pendingCtx?.rawVal ? _pendingCtx.rawVal : (inp?.value || '').trim();
    if (!rawVal) {
      setStatus(_authTab === 'phone' ? 'Please enter your 10-digit WhatsApp number.' : 'Please enter your Booking ID.', 'err');
      inp?.focus();
      return;
    }

    const p10 = clean10(rawVal);
    if (_authTab === 'phone' && p10.length !== 10) {
      setStatus('Please enter a valid 10-digit mobile number.', 'err');
      inp?.focus();
      return;
    }

    const btn = document.getElementById('tgaSendOtpBtn');
    const resendBtn = document.getElementById('tgaResendBtn');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Sending WhatsApp OTP...'; }
    if (resendBtn) { resendBtn.disabled = true; resendBtn.textContent = 'Sending...'; }
    setStatus('Connecting to WhatsApp OTP Gateway...');

    const ready = await ensureSmsServiceLoaded();
    if (!ready) {
      if (btn) { btn.disabled = false; btn.textContent = '📲 Send Instant WhatsApp OTP'; }
      setStatus('OTP service failed to load. Please refresh and try again.', 'err');
      return;
    }

    const purpose = _pendingCtx?.purpose || 'Guest Account Sign In';
    const res = await window.TuhhSmsService.sendBookingWhatsAppOtp(
      _authTab === 'phone' ? { phone: p10 } : { bookingId: rawVal },
      purpose
    );

    if (btn) { btn.disabled = false; btn.textContent = '📲 Send Instant WhatsApp OTP'; }
    if (!res.success) {
      setStatus(res.error || 'Could not send OTP right now. Please try again.', 'err');
      if (resendBtn) { resendBtn.disabled = false; resendBtn.textContent = 'Resend OTP'; }
      return;
    }

    _pendingCtx = {
      ..._pendingCtx,
      rawVal,
      isPhone: _authTab === 'phone',
      phone: res.phone || (p10 ? '91' + p10 : ''),
      phoneMasked: res.phoneMasked || (p10 ? '+91 ******' + p10.slice(-4) : 'your WhatsApp'),
      otpSessionId: res.otpSessionId || ''
    };

    const s1 = document.getElementById('tgaStepInput');
    const s2 = document.getElementById('tgaStepVerify');
    const hint = document.getElementById('tgaOtpSentHint');
    if (s1) s1.style.display = 'none';
    if (s2) s2.style.display = 'block';
    if (hint) hint.textContent = `Enter 6-digit OTP sent to ${_pendingCtx.phoneMasked} on WhatsApp:`;

    document.querySelectorAll('#tgaOtpBoxes .tga-otp-box').forEach(b => { b.value = ''; });
    setTimeout(() => document.querySelector('#tgaOtpBoxes .tga-otp-box')?.focus(), 40);
    setStatus(`OTP delivered on WhatsApp (${_pendingCtx.phoneMasked})!`, 'ok');
    startResendTimer();
  }

  async function verifyModalOtp() {
    if (!_pendingCtx) return;
    const code = readOtpDigits();
    if (code.length !== 6) {
      setStatus('Please enter all 6 digits of your WhatsApp OTP.', 'err');
      return;
    }
    const vBtn = document.getElementById('tgaVerifyOtpBtn');
    if (vBtn) { vBtn.disabled = true; vBtn.textContent = '⏳ Verifying...'; }
    setStatus('Verifying OTP...');

    const res = await window.TuhhSmsService.verifyBookingWhatsAppOtp({
      ...(_pendingCtx.phone ? { phone: _pendingCtx.phone } : {}),
      ...(_pendingCtx.otpSessionId ? { otpSessionId: _pendingCtx.otpSessionId } : {})
    }, code);

    if (vBtn) { vBtn.disabled = false; vBtn.textContent = '✓ Verify & Sign In'; }
    if (!res.verified) {
      setStatus(res.error || 'Invalid OTP code. Please check WhatsApp & retry.', 'err');
      return;
    }

    clearResendTimer();
    const sess = await setSessionFromOtp(res, {
      phone: _pendingCtx.phone,
      bookingId: _pendingCtx.isPhone ? '' : _pendingCtx.rawVal
    });
    if (!sess.name) {
      const s2 = document.getElementById('tgaStepVerify');
      const s3 = document.getElementById('tgaStepName');
      if (s2 && s3) {
        s2.style.display = 'none';
        s3.style.display = 'block';
        setStatus('Number verified! Enter your name once for your account.', 'ok');
        setTimeout(() => document.getElementById('tgaProfileNameInput')?.focus(), 50);
        window._tgaPendingNameCb = _onSuccessCb;
        return;
      }
    }
    setStatus(`Welcome, ${sess.name || formatDisplayPhone(sess.phone10)}!`, 'ok');
    const cb = _onSuccessCb;
    setTimeout(() => {
      closeAuthModal();
      if (typeof cb === 'function') cb(sess);
    }, 320);
  }

  function saveProfileNameStep(skip = false) {
    const sess = getSession();
    if (!sess) return closeAuthModal();
    const entered = skip ? '' : String(document.getElementById('tgaProfileNameInput')?.value || '').trim();
    const updated = entered ? setSession({ ...sess, name: entered }) : sess;
    const cb = window._tgaPendingNameCb || _onSuccessCb;
    window._tgaPendingNameCb = null;
    closeAuthModal();
    if (typeof cb === 'function') cb(updated);
  }

  function editProfileNameQuick() {
    const sess = getSession();
    if (!sess) return openAuthModal();
    const nextName = window.prompt('Enter your full name for your Stay Account:', sess.name || '');
    if (nextName && nextName.trim()) {
      setSession({ ...sess, name: nextName.trim() });
    }
  }

  function openAuthModal(opts = {}) {
    _authTab = opts.tab === 'booking' ? 'booking' : 'phone';
    _pendingCtx = { purpose: opts.purpose || 'Guest Account Sign In' };
    _onSuccessCb = typeof opts.onSuccess === 'function' ? opts.onSuccess : null;
    renderModalInner(opts.prefill || '');
    const host = getModalHost();
    host.classList.add('open');
    setTimeout(() => document.getElementById('tgaAuthInput')?.focus(), 80);
  }

  function closeAuthModal() {
    clearResendTimer();
    document.getElementById(MODAL_ID)?.classList.remove('open');
  }

  let _healedStaleNameOnce = false;
  function mountNavWidget() {
    injectStyles();
    const pills = document.querySelectorAll('.pub-nav-pill');
    const sess = getSession();

    if (sess && sess.phone10 && (!_healedStaleNameOnce) && (!sess.name || /^unique haven guest$/i.test(sess.name))) {
      _healedStaleNameOnce = true;
      fetchGuestProfileFromDb(sess.phone10).then(enriched => {
        if (enriched?.name) {
          setSession({ ...sess, name: enriched.name, city: sess.city || enriched.city || '' });
        }
      }).catch(() => {});
    }

    pills.forEach(pill => {
      const actions = pill.lastElementChild;
      if (!actions) return;
      let slot = actions.querySelector('#tgaNavAccountSlot');
      if (!slot) {
        slot = document.createElement('div');
        slot.id = 'tgaNavAccountSlot';
        slot.className = 'tga-nav-wrap';
        const menuBtn = actions.querySelector('#mgMenuBtn');
        if (menuBtn) actions.insertBefore(slot, menuBtn);
        else actions.appendChild(slot);
      }

      if (!sess) {
        slot.innerHTML = `
          <button type="button" class="tga-signin-btn" onclick="window.TUHHGuestAuth.openAuthModal()">
            <span>Sign in</span>
          </button>
        `;
      } else {
        const cleanName = String(sess.name || '').trim();
        const isGeneric = !cleanName || /^unique haven guest$/i.test(cleanName) || /^verified guest$/i.test(cleanName);
        const first = isGeneric ? `Account` : cleanName.split(/\s+/)[0].slice(0, 14);
        const displayFull = isGeneric ? `Verified Account` : cleanName;
        const init = initialsOf(isGeneric ? '' : cleanName, sess.phone10);
        slot.innerHTML = `
          <button type="button" class="tga-user-pill" onclick="event.stopPropagation(); this.nextElementSibling.classList.toggle('open')" aria-label="Account menu">
            <span class="tga-avatar">${esc(init)}</span>
            <span class="tga-user-name">${esc(first)}</span>
            <svg viewBox="0 0 20 20" width="14" height="14" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd"/></svg>
          </button>
          <div class="tga-user-menu" onclick="event.stopPropagation()">
            <div class="tga-menu-head">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <div class="tga-menu-name">${esc(displayFull)}</div>
                <button type="button" onclick="window.TUHHGuestAuth._editName()" style="background:none;border:none;color:#4A1228;font-size:11px;font-weight:700;cursor:pointer;padding:2px 6px;border-radius:6px;background:#FAF5EF;">${isGeneric ? '+ Add Name' : 'Edit'}</button>
              </div>
              <div class="tga-menu-phone">✓ ${esc(formatDisplayPhone(sess.phone10))} · WhatsApp Verified</div>
            </div>
            <a class="tga-menu-item" href="guest.html">🎟️ My Bookings &amp; Stay Pass</a>
            <a class="tga-menu-item" href="book.html">📅 Book Another Stay</a>
            <button type="button" class="tga-menu-item danger" onclick="window.TUHHGuestAuth.clearSession()">🚪 Sign Out</button>
          </div>
        `;
      }
    });

    // Also add drawer entry if present
    const drawer = document.getElementById('mgMobileDrawer');
    if (drawer) {
      let dBtn = drawer.querySelector('#tgaDrawerAuthLink');
      if (!dBtn) {
        dBtn = document.createElement('a');
        dBtn.id = 'tgaDrawerAuthLink';
        dBtn.className = 'pub-mobile-link';
        dBtn.href = '#';
        drawer.insertBefore(dBtn, drawer.querySelector('.pub-btn-cta') || null);
      }
      if (!sess) {
        dBtn.innerHTML = 'Sign In (WhatsApp OTP) <span>→</span>';
        dBtn.onclick = (e) => {
          e.preventDefault();
          if (window.toggleMgDrawer) window.toggleMgDrawer(false);
          openAuthModal();
        };
      } else {
        const cleanDrawerName = String(sess.name || '').trim();
        const isGen = !cleanDrawerName || /^unique haven guest$/i.test(cleanDrawerName);
        const first = isGen ? formatDisplayPhone(sess.phone10) : cleanDrawerName.split(/\s+/)[0];
        dBtn.href = 'guest.html';
        dBtn.onclick = null;
        dBtn.innerHTML = `Account: ${esc(first)} · My Stays <span>→</span>`;
      }
    }
  }

  document.addEventListener('click', () => {
    document.querySelectorAll('.tga-user-menu.open').forEach(m => m.classList.remove('open'));
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountNavWidget);
  } else {
    mountNavWidget();
  }

  window.TUHHGuestAuth = {
    getSession,
    setSession,
    setSessionFromOtp,
    clearSession,
    openAuthModal,
    closeAuthModal,
    fetchGuestProfileFromDb,
    mountNavWidget,
    clean10,
    formatDisplayPhone,
    onChange: (fn) => { if (typeof fn === 'function') _listeners.push(fn); },
    _switchTab: (t) => { _authTab = t; renderModalInner(); },
    _backToInput: () => {
      clearResendTimer();
      document.getElementById('tgaStepVerify').style.display = 'none';
      document.getElementById('tgaStepInput').style.display = 'block';
      setStatus('');
    },
    _sendOtp: sendModalOtp,
    _verifyOtp: verifyModalOtp,
    _saveNameStep: saveProfileNameStep,
    _editName: editProfileNameQuick
  };
})(window);
