// ═══════════════════════════════════════════════════════════
// 📍 LIVE USER / CARETAKER LOCATION & ALERT CONTROL v729
// Consent-based: employee ko clearly dikhta hai location share ho rahi hai.
// PWA background tracking nahi hoti — sirf app khula ho tab live update.
// Tracks authenticated CRM users (GPS), WhatsApp Location Pins,
// and lets Admin view everyone live on Map + trigger Caretaker Alerts.
// ═══════════════════════════════════════════════════════════
(function () {
  const WA_CONFIG_KEY = 'uhhs_wa_clean_v8';
  const DEFAULT_GATEWAY_URL = 'https://tuhh-gw.103-169-176-42.sslip.io';
  const SUPABASE_LOC_KEY = 'tuhh_live_locations';
  const LUCKNOW_PROPERTIES = [
    { name: 'Blossom Skyline / Vikalp Khand', area: 'Chinhat, Gomti Nagar', lat: 26.8768, lng: 81.0315, caretaker: 'Arman & Shuaib' },
    { name: 'Vishesh Khand 3 Villas (Pink/Green/Yellow)', area: 'Gomti Nagar', lat: 26.8548, lng: 81.0132, caretaker: 'Aniket' },
    { name: 'Gomti Grand Villa (VIL-101)', area: 'Khargapur, Gomti Nagar', lat: 26.8355, lng: 81.0169, caretaker: 'Aniket' },
    { name: 'Madhav Kunj Villas (Green/Velvet/Pink Paradise)', area: 'Near Lulu Mall & Medanta', lat: 26.7834, lng: 80.9855, caretaker: 'Sarvan / Shrwan' },
    { name: 'The Luxe Haven / Celebrity Garden', area: 'Golf City, Amar Shaheed Path', lat: 26.7918, lng: 80.9996, caretaker: 'Sarvan / Shrwan' },
    { name: 'Royal White House (VIL-102)', area: 'Lucknow', lat: 26.8605, lng: 81.0195, caretaker: 'Kanchan' }
  ];

  let _lastSyncTs = 0;
  let _watchId = null;
  const CONSENT_KEY = 'tuhh_location_consent_v1';
  const RETENTION_DAYS = 7;

  function getConsent() {
    try { return JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null'); } catch (e) { return null; }
  }
  function setConsent(granted) {
    try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ granted: !!granted, at: new Date().toISOString() })); } catch (e) {}
    renderConsentChip();
  }
  // Sirf owner/admin/developer (aur Praveen) team location dekh sakte hain.
  function canViewTeamLocations() {
    const sess = (typeof SESSION !== 'undefined' && SESSION) ? SESSION : {};
    const role = String(sess.role || '').toLowerCase();
    if (['owner', 'admin', 'developer'].includes(role)) return true;
    return typeof window.isPraveenUser === 'function' && window.isPraveenUser();
  }
  window.canViewTeamLocations = canViewTeamLocations;

  function getGatewayBase() {
    try {
      const cfg = JSON.parse(localStorage.getItem(WA_CONFIG_KEY) || '{}');
      const u = String(cfg.gateway_url || DEFAULT_GATEWAY_URL).trim().replace(/\/+$/, '');
      if (u && !u.includes('localhost')) return u;
    } catch (e) {}
    return DEFAULT_GATEWAY_URL;
  }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatTimeAgo(iso) {
    if (!iso) return 'Unknown';
    const ms = Date.now() - new Date(iso).getTime();
    if (!Number.isFinite(ms) || ms < 0) return 'Just now';
    const mins = Math.floor(ms / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  }

  function getDeviceMeta() {
    const ua = navigator.userAgent || '';
    const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
    const deviceType = isStandalone
      ? '📱 Installed App (PWA)'
      : (isMobile ? '📱 Mobile Browser' : '💻 Desktop Browser');
    return { installedApp: isStandalone, isMobile, deviceType };
  }

  function osmEmbedUrl(lat, lng) {
    const d = 0.012;
    const minLon = (lng - d).toFixed(5);
    const minLat = (lat - d).toFixed(5);
    const maxLon = (lng + d).toFixed(5);
    const maxLat = (lat + d).toFixed(5);
    return `https://www.openstreetmap.org/export/embed.html?bbox=${minLon}%2C${minLat}%2C${maxLon}%2C${maxLat}&layer=mapnik&marker=${lat}%2C${lng}`;
  }

  async function saveLocationToSupabase(record) {
    try {
      if (typeof sb === 'undefined' || !sb) return;
      const { data } = await sb.from('app_settings').select('value').eq('key', SUPABASE_LOC_KEY).maybeSingle();
      let arr = [];
      try { arr = JSON.parse(data?.value || '[]') || []; } catch (e) { arr = []; }
      if (!Array.isArray(arr)) arr = [];
      const map = new Map(arr.filter(x => x && x.id).map(x => [x.id, x]));
      map.set(record.id, record);
      const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
      const merged = Array.from(map.values())
        .filter(x => new Date(x.updatedAt || 0).getTime() >= cutoff)
        .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))
        .slice(0, 60);
      await sb.from('app_settings').upsert({ key: SUPABASE_LOC_KEY, value: JSON.stringify(merged) }, { onConflict: 'key' });
    } catch (e) {}
  }

  async function postLocationRecord(coords, opts = {}) {
    if (!coords || !Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) return null;
    const sess = (typeof SESSION !== 'undefined' && SESSION) ? SESSION : {};
    if (!sess.userId && !sess.email && !opts.allowGuest) return null;

    const uid = String(sess.userId || sess.email || 'user').trim().toLowerCase();
    const dev = getDeviceMeta();
    const record = {
      id: `staff:${uid}`,
      kind: String(sess.role || '').toLowerCase().includes('care') ? 'caretaker' : 'staff',
      userId: sess.userId || uid,
      name: sess.displayName || sess.name || sess.email || 'CRM User',
      empId: sess.empId || null,
      consent: true,
      role: sess.role || 'staff',
      email: sess.email || '',
      phone: sess.phone || '',
      propertyName: opts.propertyName || '',
      label: opts.label || dev.deviceType,
      deviceType: dev.deviceType,
      installedApp: dev.installedApp,
      lat: Math.round(coords.latitude * 1e6) / 1e6,
      lng: Math.round(coords.longitude * 1e6) / 1e6,
      accuracy: Number.isFinite(coords.accuracy) ? Math.round(coords.accuracy) : null,
      isLive: true,
      source: dev.installedApp ? 'installed_app_gps' : 'crm_gps',
      mapsUrl: `https://maps.google.com/?q=${coords.latitude},${coords.longitude}`,
      updatedAt: new Date().toISOString()
    };

    try {
      const hdrs = (typeof window.getCrmBearerHeaders === 'function')
        ? await window.getCrmBearerHeaders({ 'Content-Type': 'application/json' })
        : { 'Content-Type': 'application/json' };
      await fetch(`${getGatewayBase()}/api/staff-location`, {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify(record)
      });
    } catch (e) {}

    await saveLocationToSupabase(record);
    _lastSyncTs = Date.now();
    return record;
  }

  async function shareMyCurrentLocation(opts = {}) {
    if (!navigator.geolocation) {
      if (!opts.silent) alert('Browser GPS / Geolocation is not supported on this device.');
      return null;
    }
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const rec = await postLocationRecord(pos.coords, opts);
          resolve(rec);
        },
        (err) => {
          if (!opts.silent) {
            alert(`Location permission required (${err.message || 'denied'}). Please allow Location access in your browser/app settings.`);
          }
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
      );
    });
  }

  async function tryPassiveGpsSync() {
    if (!getConsent()?.granted) return;
    if (!navigator.geolocation || !navigator.permissions) return;
    if (Date.now() - _lastSyncTs < 2 * 60 * 1000) return;
    try {
      const st = await navigator.permissions.query({ name: 'geolocation' });
      if (st.state === 'granted') {
        await shareMyCurrentLocation({ silent: true });
      }
    } catch (e) {}
  }

  // App khula ho tab live update (watchPosition), save max har 60 sec.
  function startLiveWatch() {
    if (_watchId !== null || !navigator.geolocation || !getConsent()?.granted) return;
    _watchId = navigator.geolocation.watchPosition(
      async (pos) => {
        if (document.visibilityState !== 'visible') return;
        if (Date.now() - _lastSyncTs < 60 * 1000) return;
        await postLocationRecord(pos.coords, { label: 'Live (app open)' });
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 30000, timeout: 20000 }
    );
  }
  function stopLiveWatch() {
    if (_watchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(_watchId);
    _watchId = null;
  }

  function renderConsentChip() {
    let chip = document.getElementById('tuhhLocConsentChip');
    const sess = (typeof SESSION !== 'undefined' && SESSION) ? SESSION : {};
    if (!document.body) return;
    if (!sess.userId && !sess.email) { if (chip) chip.remove(); return; }
    // Owner 2027-01-02: Location ON chip screen par nahi dikhna chahiye.
    // ON hai to chip hide, background watch chalta rahega. Chip sirf
    // consent baki ho tab Allow Location ke liye dikhega.
    if (getConsent()?.granted) { if (chip) chip.remove(); return; }
    if (!chip) {
      chip = document.createElement('button');
      chip.id = 'tuhhLocConsentChip';
      chip.type = 'button';
      chip.style.cssText = 'position:fixed;left:12px;bottom:86px;z-index:10040;border-radius:999px;padding:7px 12px;font-size:11.5px;font-weight:800;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.18);';
      document.body.appendChild(chip);
    }
    const granted = !!getConsent()?.granted;
    chip.textContent = granted ? 'Location ON' : 'Allow Location';
    chip.style.background = granted ? '#4A1228' : '#FBF6EC';
    chip.style.color = granted ? '#E3B45A' : '#4A1228';
    chip.style.border = '1px solid #E3B45A';
    chip.onclick = () => { granted ? showConsentNotice(true) : showConsentNotice(false); };
  }

  function showConsentNotice(isOn) {
    document.getElementById('tuhhLocConsentBox')?.remove();
    const box = document.createElement('div');
    box.id = 'tuhhLocConsentBox';
    box.style.cssText = 'position:fixed;inset:0;z-index:10060;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px;';
    box.innerHTML = `
      <div style="width:min(340px,92vw);background:#fff;border-radius:14px;padding:16px;box-shadow:0 24px 60px rgba(0,0,0,.3);">
        <h3 style="margin:0 0 6px;font-size:15px;color:#0F172A;">📍 Location Share${isOn ? ' is ON' : ''}</h3>
        <p style="margin:0 0 12px;font-size:12.5px;line-height:1.5;color:#334155;">
          Admin/Owner can see your last location on the map during duty, live while the app is open. No background tracking. Only Admin/Owner can see it.
        </p>
        <div style="display:flex;gap:8px;">
          ${isOn
            ? '<button id="locOffBtn" style="flex:1;background:#FEF2F2;color:#B91C1C;border:1px solid #FECACA;border-radius:9px;padding:9px;font-weight:800;cursor:pointer;">Turn OFF</button>'
            : '<button id="locOnBtn" style="flex:1;background:#4A1228;color:#fff;border:none;border-radius:9px;padding:9px;font-weight:800;cursor:pointer;">Allow Location</button>'}
          <button id="locLaterBtn" style="flex:1;background:#F1F5F9;color:#0F172A;border:1px solid #CBD5E1;border-radius:9px;padding:9px;font-weight:700;cursor:pointer;">${isOn ? 'Close' : 'Not Now'}</button>
        </div>
      </div>`;
    document.body.appendChild(box);
    box.onclick = (e) => { if (e.target === box) box.remove(); };
    box.querySelector('#locLaterBtn').onclick = () => {
      if (!isOn) setConsent(false);
      box.remove();
    };
    const onBtn = box.querySelector('#locOnBtn');
    if (onBtn) onBtn.onclick = async () => {
      setConsent(true);
      box.remove();
      const rec = await shareMyCurrentLocation({ silent: false, label: 'Consent ON — first share' });
      if (rec) { startLiveWatch(); if (window.showToast) showToast('📍 Location sharing is ON', 'success'); }
      else setConsent(false);
    };
    const offBtn = box.querySelector('#locOffBtn');
    if (offBtn) offBtn.onclick = () => { setConsent(false); stopLiveWatch(); box.remove(); };
  }

  // Login ke baad ek baar consent notice (agar pehle decide nahi kiya).
  function maybeShowConsentNotice() {
    const sess = (typeof SESSION !== 'undefined' && SESSION) ? SESSION : {};
    if (!sess.userId && !sess.email) return;
    renderConsentChip();
    if (!getConsent()) showConsentNotice(false);
    else if (getConsent().granted) startLiveWatch();
  }

  async function fetchMergedLocations() {
    const byId = new Map();
    let botVersion = null;
    try {
      const hdrs = (typeof window.getCrmBearerHeaders === 'function') ? await window.getCrmBearerHeaders() : {};
      const res = await fetch(`${getGatewayBase()}/api/live-locations`, { headers: hdrs, cache: 'no-store' });
      if (res.ok) {
        const j = await res.json();
        botVersion = j.botVersion || null;
        if (Array.isArray(j.locations)) {
          j.locations.forEach(x => { if (x && x.id) byId.set(x.id, x); });
        }
      }
    } catch (e) {}

    try {
      if (typeof sb !== 'undefined' && sb) {
        const { data } = await sb.from('app_settings').select('value').eq('key', SUPABASE_LOC_KEY).maybeSingle();
        const arr = JSON.parse(data?.value || '[]') || [];
        if (Array.isArray(arr)) {
          arr.forEach(x => {
            if (!x || !x.id) return;
            const existing = byId.get(x.id);
            if (!existing || new Date(x.updatedAt || 0) > new Date(existing.updatedAt || 0)) {
              byId.set(x.id, x);
            }
          });
        }
      }
    } catch (e) {}

    let employees = [];
    try {
      if (typeof sb !== 'undefined' && sb && canViewTeamLocations()) {
        const { data } = await sb.from('employees').select('emp_id,name,role').eq('status', 'Active').order('name');
        employees = data || [];
      }
    } catch (e) {}

    const list = Array.from(byId.values())
      .filter(x => Number.isFinite(Number(x.lat)) && Number.isFinite(Number(x.lng)))
      .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));

    return { list, botVersion, employees };
  }

  async function triggerCaretakerAlertNow(slot, btnEl) {
    const orig = btnEl ? btnEl.textContent : '';
    if (btnEl) { btnEl.disabled = true; btnEl.textContent = 'Sending...'; }
    try {
      const hdrs = (typeof window.getCrmBearerHeaders === 'function')
        ? await window.getCrmBearerHeaders({ 'Content-Type': 'application/json' })
        : { 'Content-Type': 'application/json' };
      const res = await fetch(`${getGatewayBase()}/api/run-caretaker-alerts`, {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({ slot, force: true })
      });
      const data = await res.json();
      if (data?.ok) {
        const msg = data.sentCount > 0
          ? `Sent to ${data.sentCount} caretaker(s): ${(data.sentNames || []).join(', ')}`
          : 'No matching bookings/dues for this slot today.';
        if (typeof showToast === 'function') showToast(msg, 'success');
        else alert(msg);
      } else {
        throw new Error(data?.error || data?.reason || 'Gateway rejected');
      }
    } catch (err) {
      const hint = `Could not trigger on live Gateway (${err.message}). Please restart the live VPS Gateway first.`;
      if (typeof showToast === 'function') showToast(hint, 'warning');
      else alert(hint);
    } finally {
      if (btnEl) { btnEl.disabled = false; btnEl.textContent = orig; }
    }
  }

  function renderLocationModalBody(modalBody, data, selectedId) {
    const list = data.list || [];
    const active = list.find(x => x.id === selectedId) || list[0] || {
      id: 'hq',
      name: 'The Unique Haven Homes — Lucknow Hub',
      kind: 'hub',
      lat: 26.8548,
      lng: 81.0132,
      label: 'Gomti Nagar Cluster HQ',
      mapsUrl: 'https://maps.google.com/?q=26.8548,81.0132'
    };

    const badgeStyle = (kind) => {
      if (kind === 'caretaker') return 'background:#DCFCE7;color:#15803D;border:1px solid #86EFAC;';
      if (kind === 'guest') return 'background:#FEF3C7;color:#B45309;border:1px solid #FDE68A;';
      return 'background:#FEF3C7;color:#3A071E;border:1px solid #B5892D;';
    };

    const listHtml = list.length
      ? list.map(item => `
        <div class="live-loc-item" data-loc-id="${esc(item.id)}" style="padding:10px 12px;border-radius:12px;border:1.5px solid ${item.id === active.id ? '#3A071E' : '#E2E8F0'};background:${item.id === active.id ? '#FFFBEB' : '#FFFFFF'};cursor:pointer;display:flex;flex-direction:column;gap:4px;transition:all .15s;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong style="font-size:13px;color:#0F172A;">${esc(item.name)}</strong>
            <span style="font-size:10px;font-weight:800;text-transform:uppercase;padding:2px 7px;border-radius:999px;${badgeStyle(item.kind)}">${esc(item.kind || 'user')}</span>
          </div>
          ${item.propertyName ? `<div style="font-size:11.5px;color:#334155;font-weight:600;">🏠 ${esc(item.propertyName)}</div>` : ''}
          <div style="font-size:11px;color:#64748B;">${item.deviceType ? `${esc(item.deviceType)} · ` : ''}📍 ${esc(item.label || `${item.lat}, ${item.lng}`)} · <strong>${esc(formatTimeAgo(item.updatedAt))}</strong></div>
          <div style="display:flex;gap:8px;margin-top:4px;">
            <a href="${esc(item.mapsUrl || `https://maps.google.com/?q=${item.lat},${item.lng}`)}" target="_blank" rel="noopener" onclick="event.stopPropagation();" style="font-size:11px;font-weight:700;color:#3A071E;text-decoration:none;">🗺️ Google Maps ↗</a>
            ${item.phone ? `<a href="tel:+91${esc(String(item.phone).replace(/\D/g, '').slice(-10))}" onclick="event.stopPropagation();" style="font-size:11px;font-weight:700;color:#16A34A;text-decoration:none;">📞 Call</a>` : ''}
          </div>
        </div>
      `).join('')
      : `<div style="padding:16px;border-radius:12px;border:1px dashed #CBD5E1;background:#F8FAFC;color:#475569;font-size:12.5px;line-height:1.5;">
          Abhi tak kisi user/caretaker ka GPS pin capture nahi hua hai.<br><br>
          <strong>2 tareeke se live location capture hoti hai:</strong><br>
          1. Koi bhi caretaker/staff CRM me <strong>Share My GPS</strong> click kare.<br>
          2. WhatsApp par Caretaker ya Guest <strong>Location Pin</strong> bheje — apne aap yahan map par dikh jayega!
        </div>`;

    const propsHtml = LUCKNOW_PROPERTIES.map(p => `
      <a href="https://maps.google.com/?q=${p.lat},${p.lng}" target="_blank" rel="noopener" style="font-size:11px;padding:4px 9px;border-radius:999px;border:1px solid #E2E8F0;background:#F8FAFC;color:#334155;text-decoration:none;font-weight:600;white-space:nowrap;">
        🏠 ${esc(p.name)} (${esc(p.caretaker)})
      </a>
    `).join('');

    modalBody.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid #E2E8F0;">
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
          <button type="button" id="btnShareMyLiveGps" style="background:#3A071E;color:#fff;border:none;border-radius:9px;padding:7px 13px;font-size:12px;font-weight:800;cursor:pointer;">📍 Share My GPS Now</button>
          <button type="button" id="btnRefreshLiveMap" style="background:#F1F5F9;color:#0F172A;border:1px solid #CBD5E1;border-radius:9px;padding:7px 12px;font-size:12px;font-weight:700;cursor:pointer;">🔄 Refresh Pins</button>
          <span style="font-size:11px;font-weight:700;padding:4px 9px;border-radius:999px;background:${data.botVersion ? '#DCFCE7;color:#15803D' : '#FEF3C7;color:#B45309'};">
            Gateway: ${data.botVersion ? 'Updated & Online' : 'Restart Needed'}
          </span>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          <button type="button" class="btnCaretakerSlotNow" data-slot="morning_checkout" style="background:#FFFBEB;color:#B45309;border:1px solid #FDE68A;border-radius:8px;padding:5px 9px;font-size:11px;font-weight:700;cursor:pointer;">☀️ 9AM Checkout Alert</button>
          <button type="button" class="btnCaretakerSlotNow" data-slot="kiosk_checkin" style="background:#FFFBEB;color:#3A071E;border:1px solid #FDE68A;border-radius:8px;padding:5px 9px;font-size:11px;font-weight:700;cursor:pointer;">🛎️ 12:30PM Check-In Kiosk</button>
          <button type="button" class="btnCaretakerSlotNow" data-slot="night_due" style="background:#F5F3FF;color:#6D28D9;border:1px solid #DDD6FE;border-radius:8px;padding:5px 9px;font-size:11px;font-weight:700;cursor:pointer;">🌙 9PM Night Due Alert</button>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:minmax(250px,330px) 1fr;gap:14px;align-items:stretch;">
        <div style="display:flex;flex-direction:column;gap:8px;max-height:380px;overflow-y:auto;padding-right:4px;">
          ${listHtml}
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;background:#F8FAFC;padding:8px 12px;border-radius:10px;border:1px solid #E2E8F0;">
            <div>
              <strong style="font-size:13px;color:#0F172A;">${esc(active.name)}</strong>
              <span style="font-size:11.5px;color:#64748B;margin-left:6px;">(${active.lat}, ${active.lng})</span>
            </div>
            <a href="${esc(active.mapsUrl || `https://maps.google.com/?q=${active.lat},${active.lng}`)}" target="_blank" rel="noopener" style="background:#16A34A;color:#fff;padding:5px 10px;border-radius:8px;font-size:11.5px;font-weight:700;text-decoration:none;white-space:nowrap;">Open Google Maps ↗</a>
          </div>
          <iframe title="Live Location Map" src="${osmEmbedUrl(Number(active.lat), Number(active.lng))}" style="width:100%;height:330px;border:1px solid #CBD5E1;border-radius:12px;background:#E2E8F0;" loading="lazy"></iframe>
        </div>
      </div>

      ${(data.employees && data.employees.length) ? `
      <div style="margin-top:12px;padding-top:10px;border-top:1px solid #E2E8F0;">
        <div style="font-size:12px;font-weight:900;color:#0F172A;margin-bottom:6px;">📍 Location Allow Status (kisne Allow Location kiya)</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${data.employees.map(emp => {
            const rec = list.find(x => String(x.empId || '') === String(emp.emp_id) || String(x.name || '').toLowerCase() === String(emp.name || '').toLowerCase());
            const allowed = !!rec;
            return `<span style="font-size:11px;font-weight:700;padding:4px 9px;border-radius:999px;border:1px solid ${allowed ? '#86EFAC' : '#FECACA'};background:${allowed ? '#DCFCE7' : '#FEF2F2'};color:${allowed ? '#15803D' : '#B91C1C'};">${allowed ? '✅' : '❌'} ${esc(emp.name)}${allowed ? ' · ' + esc(formatTimeAgo(rec.updatedAt)) : ' · Allow nahi kiya'}</span>`;
          }).join('')}
        </div>
      </div>` : ''}

      <div style="margin-top:12px;padding-top:10px;border-top:1px solid #E2E8F0;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
        <span style="font-size:11px;font-weight:800;color:#475569;">Property Hubs:</span>
        ${propsHtml}
      </div>

      <!-- Nearest Caretaker Auto-Call Briefing (Check-in, Check-out & Payment Collection) -->
      <div style="margin-top:14px;background:#FAFBFD;border:1.5px solid #CBD5E1;border-radius:12px;padding:12px 14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <div>
            <div style="font-size:13px;font-weight:900;color:#0F172A;">📞 Nearest Caretaker Call Briefing (Check-in / Out / Payment)</div>
            <div style="font-size:11px;color:#64748B;">Nearest active caretaker resolution + spoken duty briefing (Twilio/Exotel/Vapi webhook ready)</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" id="btnLoadCallBriefing" style="background:#0F172A;color:#fff;border:none;border-radius:8px;padding:6px 11px;font-size:11.5px;font-weight:700;cursor:pointer;">📋 Load Briefing</button>
            <button type="button" id="btnTriggerAutoCalls" style="background:#16A34A;color:#fff;border:none;border-radius:8px;padding:6px 11px;font-size:11.5px;font-weight:700;cursor:pointer;">🤖 Trigger Auto-Calls</button>
          </div>
        </div>
        <div id="caretakerCallBriefingBox" style="font-size:12px;color:#475569;">Click "📋 Load Briefing" to compute nearest caretakers, check-ins, check-outs &amp; dues.</div>
      </div>
    `;

    const loadCallBriefing = async () => {
      const box = modalBody.querySelector('#caretakerCallBriefingBox');
      if (!box) return;
      box.innerHTML = '⏳ Calculating nearest caretakers &amp; today\'s duties...';
      try {
        const hdrs = (typeof window.getCrmBearerHeaders === 'function') ? await window.getCrmBearerHeaders() : {};
        const res = await fetch(`${getGatewayBase()}/api/caretaker-call-briefing`, { headers: hdrs, cache: 'no-store' });
        const d = await res.json();
        if (!d.ok) throw new Error(d.error || 'Could not load briefing');
        if (!d.briefings?.length) {
          box.innerHTML = '✅ Aaj koi active check-in, check-out ya payment collection pending nahi hai.';
          return;
        }
        box.innerHTML = d.briefings.map((b, i) => `
          <div style="background:#fff;border:1px solid #E2E8F0;border-radius:10px;padding:10px 12px;margin-bottom:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <div>
                <strong style="color:#0F172A;">${esc(b.caretakerName)}</strong>
                <span style="font-size:11px;color:#64748B;">· ${esc(b.clusterLabel)}${b.nearestByGps && b.distanceKm !== null ? ` (📍 ${b.distanceKm} km away)` : ''}</span>
              </div>
              <div style="display:flex;gap:6px;align-items:center;">
                <span style="font-size:10.5px;background:#EEF2FF;color:#3730A3;padding:2px 7px;border-radius:999px;font-weight:700;">In: ${b.checkInsCount} · Out: ${b.checkOutsCount} · Due: ₹${Number(b.totalDue || 0).toLocaleString('en-IN')}</span>
                <button type="button" class="btnSpeakBriefing" data-idx="${i}" style="background:#FEF3C7;color:#78350F;border:1px solid #FDE68A;border-radius:6px;padding:4px 8px;font-size:11px;font-weight:700;cursor:pointer;">🔊 Listen</button>
                ${b.phone ? `<a href="tel:+91${esc(String(b.phone).replace(/\D/g, '').slice(-10))}" style="background:#16A34A;color:#fff;border-radius:6px;padding:4px 9px;font-size:11px;font-weight:700;text-decoration:none;">📞 Call</a>` : ''}
              </div>
            </div>
            <div style="font-size:11.5px;color:#334155;margin-top:6px;line-height:1.45;">"${esc(b.voiceScript)}"</div>
          </div>
        `).join('');
        box.querySelectorAll('.btnSpeakBriefing').forEach(btn => {
          btn.onclick = () => {
            const b = d.briefings[Number(btn.getAttribute('data-idx'))];
            if (b && window.speechSynthesis) {
              window.speechSynthesis.cancel();
              const u = new SpeechSynthesisUtterance(b.voiceScript);
              u.lang = 'hi-IN';
              window.speechSynthesis.speak(u);
            }
          };
        });
      } catch (err) {
        box.innerHTML = `<span style="color:#DC2626;">⚠️ ${esc(err.message)}</span>`;
      }
    };

    modalBody.querySelector('#btnLoadCallBriefing')?.addEventListener('click', loadCallBriefing);
    modalBody.querySelector('#btnTriggerAutoCalls')?.addEventListener('click', async () => {
      const box = modalBody.querySelector('#caretakerCallBriefingBox');
      try {
        const hdrs = (typeof window.getCrmBearerHeaders === 'function')
          ? await window.getCrmBearerHeaders({ 'Content-Type': 'application/json' })
          : { 'Content-Type': 'application/json' };
        const res = await fetch(`${getGatewayBase()}/api/trigger-caretaker-calls`, { method: 'POST', headers: hdrs });
        const d = await res.json();
        if (!d.telephonyConfigured) {
          alert(d.message || 'Telephony credentials (Twilio/Exotel/Vapi) not configured yet on server.');
          await loadCallBriefing();
        } else {
          if (box) box.innerHTML = `<div style="color:#15803D;font-weight:700;">✅ Triggered ${(d.results || []).length} outbound caretaker call(s)!</div>`;
        }
      } catch (err) {
        alert('Call trigger error: ' + err.message);
      }
    });

    modalBody.querySelectorAll('.live-loc-item').forEach(el => {
      el.onclick = () => renderLocationModalBody(modalBody, data, el.getAttribute('data-loc-id'));
    });

    const shareBtn = modalBody.querySelector('#btnShareMyLiveGps');
    if (shareBtn) {
      shareBtn.onclick = async () => {
        shareBtn.disabled = true;
        shareBtn.textContent = 'Getting GPS...';
        const rec = await shareMyCurrentLocation({ silent: false, label: 'CRM Manual GPS Check-In' });
        const fresh = await fetchMergedLocations();
        renderLocationModalBody(modalBody, fresh, rec?.id || selectedId);
      };
    }

    const refBtn = modalBody.querySelector('#btnRefreshLiveMap');
    if (refBtn) {
      refBtn.onclick = async () => {
        refBtn.disabled = true;
        refBtn.textContent = 'Refreshing...';
        const fresh = await fetchMergedLocations();
        renderLocationModalBody(modalBody, fresh, active.id);
      };
    }

    modalBody.querySelectorAll('.btnCaretakerSlotNow').forEach(b => {
      b.onclick = () => triggerCaretakerAlertNow(b.getAttribute('data-slot'), b);
    });
  }

  async function openLiveLocationsMapModal() {
    if (!canViewTeamLocations()) {
      alert('🔒 Restricted Access: Team location sirf Admin/Owner dekh sakte hain.');
      return;
    }
    let overlay = document.getElementById('tuhhLiveMapOverlay');
    if (overlay) overlay.remove();

    overlay = document.createElement('div');
    overlay.id = 'tuhhLiveMapOverlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:10050;background:rgba(15,23,42,0.58);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;';
    overlay.innerHTML = `
      <div style="width:min(980px,96vw);max-height:92vh;overflow-y:auto;background:#FFFFFF;border-radius:18px;box-shadow:0 24px 60px rgba(15,23,42,0.35);border:1px solid #E2E8F0;padding:18px 20px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <div>
            <h3 style="margin:0;font-size:17px;font-weight:800;color:#0F172A;">📍 Live Staff, Caretaker &amp; Guest Location Map</h3>
            <p style="margin:2px 0 0 0;font-size:12px;color:#64748B;">CRM Users GPS check-ins &amp; WhatsApp shared location pins in real time</p>
          </div>
          <button type="button" id="closeLiveMapModalBtn" style="background:#F1F5F9;border:none;border-radius:10px;width:32px;height:32px;font-size:18px;font-weight:700;cursor:pointer;color:#334155;">&times;</button>
        </div>
        <div id="tuhhLiveMapBody" style="min-height:220px;display:flex;align-items:center;justify-content:center;color:#64748B;font-size:13px;">Loading live locations...</div>
      </div>
    `;
    document.body.appendChild(overlay);
    overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
    overlay.querySelector('#closeLiveMapModalBtn').onclick = () => overlay.remove();

    const bodyEl = overlay.querySelector('#tuhhLiveMapBody');
    bodyEl.style.display = 'block';
    const data = await fetchMergedLocations();
    renderLocationModalBody(bodyEl, data, null);
  }

  window.openLiveLocationsMapModal = openLiveLocationsMapModal;
  window.shareMyCurrentLocation = shareMyCurrentLocation;
  window.triggerCaretakerAlertNow = triggerCaretakerAlertNow;

  // Consent-based sync: pehle notice, phir app khula ho tab live watch + 2-min passive sync.
  setTimeout(maybeShowConsentNotice, 3500);
  setTimeout(tryPassiveGpsSync, 4000);
  setInterval(tryPassiveGpsSync, 2 * 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { renderConsentChip(); tryPassiveGpsSync(); }
  });
})();
