/* ═══════════════════════════════════════════════════════════════════════════
   THE UNIQUE HAVEN HOMES — WELCOME TV STUDIO (CRM Manager & Device Pairing)
   Manages paired Smart TVs, 6-letter pairing codes, themes, layouts,
   per-property Wi-Fi & copy, and embedded live 16:9 TV previews.
   ═══════════════════════════════════════════════════════════════════════════ */

(function (window) {
  'use strict';

  const TV_THEMES = [
    { id: 'maroon', label: 'Burgundy & Gold (TUHH Brand)', bg: '#1F0A10', accent: '#E3B45A' },
    { id: 'midnight', label: 'Midnight Navy', bg: '#0B1E3A', accent: '#F5B821' },
    { id: 'teal', label: 'Deep Teal', bg: '#0B3B3C', accent: '#F2C96B' },
    { id: 'forest', label: 'Emerald Forest', bg: '#10291C', accent: '#E9C46A' },
    { id: 'charcoal', label: 'Charcoal Obsidian', bg: '#141519', accent: '#F59E0B' },
    { id: 'plum', label: 'Royal Plum', bg: '#261030', accent: '#F0ABFC' },
    { id: 'espresso', label: 'Warm Espresso', bg: '#25160E', accent: '#E8B07A' },
    { id: 'ocean', label: 'Ocean Slate', bg: '#0A2540', accent: '#7DD3FC' }
  ];

  const TV_LAYOUTS = [
    { id: 'classic', label: 'Classic', desc: 'Photo strip on left + hospitality panel' },
    { id: 'mirror', label: 'Mirror', desc: 'Hospitality panel left + photo strip right' },
    { id: 'fullphoto', label: 'Full Photo', desc: 'Edge-to-edge room photo backdrop' },
    { id: 'spotlight', label: 'Spotlight', desc: 'Balanced 50/50 editorial photo showcase' },
    { id: 'minimal', label: 'Minimal', desc: 'Quiet typographic luxury, solid canvas' }
  ];

  const DEFAULT_CFG = {
    theme: 'maroon',
    layout: 'classic',
    clockFormat: '12',
    defaultWifiPassword: 'Airbnb.in1',
    welcomeHeadline: 'Welcome, {guest}!',
    welcomeNote: 'Make yourself completely at home at {property}. Message our 24/7 WhatsApp butler anytime for fresh linens, housekeeping, or Lucknow tips.',
    checkoutHeadline: 'Thank you for staying with us, {guest}!',
    checkoutNote: 'We hope you felt right at home in Lucknow. Kindly complete these quick steps before check-out.',
    betweenHeadline: 'A Luxury Sanctuary in Lucknow',
    betweenNote: 'Zero portal fees when you book your next stay directly at uniquehavenhomesstay.com.',
    directPromoCode: 'WELCOME10',
    directPromoSub: 'Book Direct · Zero OTA Fees',
    googleReviewUrl: 'https://g.page/r/CULu3L6UlTelEBM/review',
    checkoutCountdownMins: 90,
    screensaverMins: 30,
    youtubeUrl: '',
    youtubeMuted: true,
    showWeather: true,
    showClock: true,
    showGuestName: true,
    showStayDates: true,
    showWifiQr: true,
    showWifiPassword: true,
    showCountdown: true,
    showHouseRules: true,
    showLucknowGuide: true,
    showReviewAndDirect: true,
    showCaretakerContact: true,
    showScreensaver: true,
    showConnectPingQr: false,
    connectAlertWhatsapp: true,
    showReviewFromHour: 18,
    houseRules: [
      { icon: '🕒', title: 'Check-In & Check-Out', desc: 'Check-in from 1:00–2:00 PM · Check-out strictly by 11:00 AM for housekeeping turnaround.' },
      { icon: '🎶', title: 'Music Till 11 PM · Soft After', desc: 'Moderate indoor music welcome until 11:00 PM; strictly soft/low indoor volume afterwards. Zero loud speakers.' },
      { icon: '🍷', title: 'Responsible Stay & Smoking (18+)', desc: 'Private drinks & smoking permitted responsibly with ashtrays/coasters. Any burn, stain or deep clean deducts from deposit.' },
      { icon: '🛡️', title: 'Refundable Security Deposit', desc: '₹2,000 refundable deposit for standard peaceful stays · ₹5,000 for celebrations/gatherings (returned at check-out).' },
      { icon: '🪪', title: 'Govt ID & Verified Guests', desc: 'Govt Photo ID mandatory for all staying guests via Stay Pass. No unregistered overnight visitors or nuisance.' },
      { icon: '❄️', title: 'Energy & Property Care', desc: 'Switch off ACs, geysers & lights when stepping out and close balcony doors securely.' }
    ],
    checkoutSteps: [
      { icon: '❄️', text: 'Switch off all ACs, ceiling fans, geysers & lights' },
      { icon: '🧳', text: 'Check wardrobes, chargers & bathrooms for personal items' },
      { icon: '🚪', text: 'Close balcony doors and main windows securely' },
      { icon: '🔑', text: 'Hand keys to Caretaker or message on WhatsApp before leaving' }
    ],
    overrides: {}
  };

  let adminState = {
    activeTab: 'devices', // 'devices' | 'design' | 'content' | 'setup'
    previewMode: 'staying',
    previewRoomId: 'GOM-501',
    pendingPairCode: '',
    rooms: [],
    devices: [],
    settings: JSON.parse(JSON.stringify(DEFAULT_CFG)),
    brandReviewUrl: 'https://g.page/r/CULu3L6UlTelEBM/review'
  };

  const esc = s => (typeof window.escapeHtml === 'function')
    ? window.escapeHtml(s)
    : String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function normRoom(rid) {
    const clean = String(rid || '').replace(/[\s\-_]/g, '').toUpperCase();
    if (!clean) return '';
    if (/^(FLAT)?(101|102|201|202|301|302|401|402|501|502)$/.test(clean)) {
      return 'GOM' + clean.replace(/^FLAT/, '');
    }
    if (/^GOM(101|102|201|202|301|302|401|402|501|502)$/.test(clean)) return clean;
    return clean;
  }

  function getRoomOverride(roomId) {
    const ovMap = (adminState.settings && adminState.settings.overrides) || {};
    return ovMap[normRoom(roomId)] || ovMap[String(roomId || '').trim().toUpperCase()] || {};
  }

  function getWtvGatewayUrl() {
    return (window.TUHH_WA_GATEWAY || 'https://tuhh-gw.103-169-176-42.sslip.io').replace(/\/+$/, '');
  }

  function ensureStudioStyles() {
    if (document.getElementById('wtvStudioScopedStyles')) return;
    const style = document.createElement('style');
    style.id = 'wtvStudioScopedStyles';
    style.textContent = `
      .wtv-palette-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(195px, 1fr));
        gap: 10px;
        margin-bottom: 18px;
      }
      .wtv-palette-btn {
        display: flex !important;
        align-items: center !important;
        justify-content: flex-start !important;
        gap: 10px !important;
        width: 100% !important;
        min-width: 0 !important;
        height: auto !important;
        min-height: 50px !important;
        padding: 10px 12px !important;
        border-radius: 12px !important;
        white-space: normal !important;
        text-align: left !important;
        cursor: pointer !important;
        box-shadow: none !important;
        overflow: hidden !important;
        margin: 0 !important;
        box-sizing: border-box !important;
      }
      .wtv-palette-btn > span:last-child {
        min-width: 0;
        flex: 1;
        white-space: normal !important;
        word-break: break-word;
      }
      .wtv-layout-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(215px, 1fr));
        gap: 10px;
        margin-bottom: 18px;
      }
      .wtv-layout-btn {
        display: flex !important;
        flex-direction: column !important;
        align-items: flex-start !important;
        justify-content: flex-start !important;
        gap: 4px !important;
        width: 100% !important;
        min-width: 0 !important;
        height: auto !important;
        min-height: 76px !important;
        padding: 12px 14px !important;
        border-radius: 12px !important;
        white-space: normal !important;
        text-align: left !important;
        cursor: pointer !important;
        box-shadow: none !important;
        overflow: hidden !important;
        margin: 0 !important;
        box-sizing: border-box !important;
      }
      .wtv-layout-btn > div {
        width: 100%;
        white-space: normal !important;
        word-break: break-word;
      }
      .wtv-mode-pill {
        display: inline-flex;
        background: #F1F5F9;
        padding: 4px;
        border-radius: 10px;
        gap: 4px;
        flex-wrap: wrap;
      }
      .wtv-mode-pill button {
        min-height: 30px !important;
        padding: 5px 11px !important;
        border-radius: 7px !important;
        box-shadow: none !important;
        font-size: 11.5px !important;
        white-space: nowrap !important;
      }
    `;
    document.head.appendChild(style);
  }

  function mergeSettingsWithOverrides(baseObj, nextObj) {
    const base = baseObj && typeof baseObj === 'object' ? baseObj : {};
    const next = nextObj && typeof nextObj === 'object' ? nextObj : {};
    const bOv = base.overrides && typeof base.overrides === 'object' ? base.overrides : {};
    const nOv = next.overrides && typeof next.overrides === 'object' ? next.overrides : {};
    return {
      ...base,
      ...next,
      overrides: { ...bOv, ...nOv }
    };
  }

  async function saveSettingKey(key, valObj) {
    const valStr = typeof valObj === 'string' ? valObj : JSON.stringify(valObj);
    const nowIso = new Date().toISOString();
    let vpsSaved = false;
    let vpsErrMsg = '';
    let sbSaved = false;
    let sbErrMsg = '';

    // 1. Primary persistent store via authenticated VPS gateway (survives app_settings RLS restrictions)
    try {
      const sessRes = await sb.auth.getSession();
      const token = sessRes?.data?.session?.access_token || '';
      if (token) {
        const res = await fetch(`${getWtvGatewayUrl()}/api/public/tv-settings`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ key, value: valObj })
        });
        const d = await res.json().catch(() => ({}));
        if (res.ok && d && d.ok) {
          vpsSaved = true;
          if (d.persisted === 'vps_and_supabase') sbSaved = true;
        } else {
          vpsErrMsg = d?.error || `HTTP ${res.status}`;
        }
      }
    } catch (e) {
      vpsErrMsg = e.message || String(e);
    }

    // 2. Also sync directly to Supabase app_settings if permitted by RLS (verify row count cleanly)
    if (!sbSaved) {
      try {
        const up = await sb.from('app_settings')
          .upsert({ key, value: valStr, updated_at: nowIso }, { onConflict: 'key' })
          .select('key');
        if (!up.error && Array.isArray(up.data) && up.data.length > 0) {
          sbSaved = true;
        } else {
          const upd = await sb.from('app_settings')
            .update({ value: valStr, updated_at: nowIso })
            .eq('key', key)
            .select('key');
          if (!upd.error && Array.isArray(upd.data) && upd.data.length > 0) {
            sbSaved = true;
          } else {
            sbErrMsg = (upd.error || up.error)?.message || 'No app_settings row updated';
          }
        }
      } catch (e) {
        sbErrMsg = e.message || String(e);
      }
    }

    if (!vpsSaved && !sbSaved) {
      throw new Error(vpsErrMsg || sbErrMsg || 'Could not persist Welcome TV setting');
    }
  }

  async function fetchStudioData() {
    ensureStudioStyles();
    const [roomsRes, setRes, vpsRes] = await Promise.all([
      sb.from('rooms').select('room_id,nickname,property_name,unit_no,unit_type,wifi_ssid,wifi_password,caretaker_name,caretaker_phone').order('unit_no'),
      sb.from('app_settings').select('key,value').in('key', ['tv_welcome_devices', 'tv_welcome_settings', 'google_review_link']),
      fetch(`${getWtvGatewayUrl()}/api/public/tv-studio-config`, { mode: 'cors' })
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null)
    ]);

    adminState.rooms = Array.isArray(roomsRes.data) ? roomsRes.data : [];
    const sMap = {};
    (setRes.data || []).forEach(r => { sMap[r.key] = r.value; });

    if (sMap.google_review_link) adminState.brandReviewUrl = sMap.google_review_link;

    let sbDevices = [];
    try {
      const parsedDev = typeof sMap.tv_welcome_devices === 'string' ? JSON.parse(sMap.tv_welcome_devices) : sMap.tv_welcome_devices;
      sbDevices = Array.isArray(parsedDev?.devices) ? parsedDev.devices : (Array.isArray(parsedDev) ? parsedDev : []);
    } catch (e) {}

    let vpsDevices = null;
    if (vpsRes && vpsRes.ok && vpsRes.tv_welcome_devices !== null && vpsRes.tv_welcome_devices !== undefined) {
      const vd = vpsRes.tv_welcome_devices;
      vpsDevices = Array.isArray(vd?.devices) ? vd.devices : (Array.isArray(vd) ? vd : []);
    }
    adminState.devices = vpsDevices !== null ? vpsDevices : sbDevices;

    let mergedSet = JSON.parse(JSON.stringify(DEFAULT_CFG));
    try {
      const parsedSet = typeof sMap.tv_welcome_settings === 'string' ? JSON.parse(sMap.tv_welcome_settings) : sMap.tv_welcome_settings;
      if (parsedSet && typeof parsedSet === 'object') {
        mergedSet = mergeSettingsWithOverrides(mergedSet, parsedSet);
      }
    } catch (e) {}
    if (vpsRes && vpsRes.ok && vpsRes.tv_welcome_settings && typeof vpsRes.tv_welcome_settings === 'object') {
      mergedSet = mergeSettingsWithOverrides(mergedSet, vpsRes.tv_welcome_settings);
    }
    adminState.settings = mergedSet;

    if (!adminState.settings.googleReviewUrl) {
      adminState.settings.googleReviewUrl = adminState.brandReviewUrl;
    }

    if (adminState.rooms.length && !adminState.rooms.some(r => r.room_id === adminState.previewRoomId)) {
      adminState.previewRoomId = adminState.rooms[0].room_id;
    }
  }

  function propOptionsHtml(selectedId, includeReception = false) {
    let html = includeReception ? `<option value="RECEPTION" ${selectedId === 'RECEPTION' ? 'selected' : ''}>🏢 Reception Desk (All 21 Properties Lobby View)</option>` : '';
    html += (adminState.rooms || []).map(r =>
      `<option value="${esc(r.room_id)}" ${selectedId === r.room_id ? 'selected' : ''}>${esc(r.nickname || r.room_id)} (${esc(r.unit_no || r.room_id)})</option>`
    ).join('');
    return html;
  }

  function renderStudioUI() {
    const rooms = adminState.rooms || [];
    const devices = adminState.devices || [];
    const cfg = adminState.settings || DEFAULT_CFG;
    const missingWifiCount = rooms.filter(r => !String(r.wifi_ssid || '').trim()).length;

    const previewUrl = adminState.previewMode === 'reception'
      ? `tv.html?mode=reception&theme=${encodeURIComponent(cfg.theme || 'maroon')}&layout=${encodeURIComponent(cfg.layout || 'classic')}`
      : `tv.html?room=${encodeURIComponent(adminState.previewRoomId || 'GOM-501')}&preview=${encodeURIComponent(adminState.previewMode)}&theme=${encodeURIComponent(cfg.theme || 'maroon')}&layout=${encodeURIComponent(cfg.layout || 'classic')}`;

    const tabs = [
      { id: 'devices', label: `📺 Paired TVs & Properties (${devices.length})` },
      { id: 'design', label: '🎨 Themes, Layouts & Live Preview' },
      { id: 'content', label: `📜 Rules, Wi-Fi & Review${missingWifiCount > 0 ? ` (${missingWifiCount} SSID Missing)` : ''}` },
      { id: 'setup', label: '🛠️ 3-Min Smart TV Setup Guide' }
    ];

    const html = `
      <div style="max-width:1180px;margin:0 auto;padding:6px 4px 40px;">
        <!-- Studio Header -->
        <div style="background:linear-gradient(135deg,#1F0A10 0%,#3A071E 65%,#140B04 100%) !important;background-color:#1F0A10 !important;color:#FBF7EF;border-radius:18px;padding:22px 24px;margin-bottom:16px;border:1px solid rgba(227,180,90,0.35);box-shadow:0 12px 30px rgba(31,10,16,0.22);">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;">
            <div>
              <div style="font-size:11px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#E3B45A;">IN-ROOM DIGITAL GUEST CONCIERGE · ₹0/MONTH</div>
              <h1 style="margin:4px 0 6px;font-size:24px;font-weight:900;color:#fff;">📺 The Unique Haven — Welcome TV Studio</h1>
              <div style="font-size:13px;color:rgba(251,247,239,0.88);max-width:680px;line-height:1.5;">
                Every Smart TV in your 21 Lucknow residences automatically greets guests by first name, shares 1-scan Wi-Fi QR, displays house rules &amp; Lucknow recommendations, and switches on checkout day.
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <a href="tv.html?room=${encodeURIComponent(adminState.previewRoomId)}&preview=staying" target="_blank" class="btn-sm" style="background:#E3B45A;color:#1F0A10;border:none;padding:9px 15px;border-radius:10px;font-weight:800;font-size:12.5px;text-decoration:none;display:inline-flex;align-items:center;gap:6px;">
                <span>▶</span> Open Live Guest TV Demo
              </a>
              <a href="tv.html?mode=reception" target="_blank" class="btn-sm" style="background:rgba(255,255,255,0.16);color:#FFFFFF;border:1.5px solid rgba(227,180,90,0.55);padding:9px 14px;border-radius:10px;font-weight:700;font-size:12.5px;text-decoration:none;display:inline-flex;align-items:center;gap:6px;">
                🏢 Reception Desk TV ↗
              </a>
            </div>
          </div>
        </div>

        <!-- Tabs Bar -->
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
          ${tabs.map(t => `
            <button type="button" onclick="window._wtvAdminTab('${t.id}')" class="btn-sm" style="padding:9px 16px;border-radius:10px;font-size:12.5px;font-weight:800;cursor:pointer;border:1.5px solid ${adminState.activeTab === t.id ? '#3A071E' : '#CBD5E1'};background:${adminState.activeTab === t.id ? '#3A071E' : '#FFFFFF'};color:${adminState.activeTab === t.id ? '#FFFFFF' : '#334155'};">
              ${t.label}
            </button>
          `).join('')}
        </div>

        ${adminState.activeTab === 'devices' ? `
          <!-- Pair New TV Box -->
          <div class="card" style="padding:20px;border-radius:16px;margin-bottom:16px;border:1.5px solid #BBF7D0;background:linear-gradient(180deg,#F0FDF4 0%,#FFFFFF 100%);">
            <div style="font-size:16px;font-weight:900;color:#065F46;margin-bottom:4px;">🔗 Pair New Smart TV (6-Character Code)</div>
            <div style="font-size:12.5px;color:#047857;margin-bottom:14px;">
              TV browser me <code>uniquehavenhomesstay.com/tv.html</code> open karein — screen par 6-letter code aur QR aayega. Code yahan daalkar property link karein.
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;align-items:end;">
              <div>
                <label style="font-size:11.5px;font-weight:800;color:#1E293B;display:block;margin-bottom:4px;">TV Pairing Code *</label>
                <input id="wtvPairCode" maxlength="6" value="${esc(adminState.pendingPairCode)}" placeholder="e.g. TH7K2M" style="width:100%;padding:9px 12px;border:1.5px solid #CBD5E1;border-radius:10px;font-weight:900;letter-spacing:0.15em;text-transform:uppercase;font-size:15px;">
              </div>
              <div>
                <label style="font-size:11.5px;font-weight:800;color:#1E293B;display:block;margin-bottom:4px;">Assign Property *</label>
                <select id="wtvPairRoom" style="width:100%;padding:9px 12px;border:1.5px solid #CBD5E1;border-radius:10px;font-weight:700;font-size:13px;background:#fff;">
                  ${propOptionsHtml(adminState.previewRoomId, true)}
                </select>
              </div>
              <div>
                <label style="font-size:11.5px;font-weight:800;color:#1E293B;display:block;margin-bottom:4px;">TV Name / Room Location</label>
                <input id="wtvPairName" value="Living Room TV" placeholder="e.g. Master Bedroom TV" style="width:100%;padding:9px 12px;border:1.5px solid #CBD5E1;border-radius:10px;font-weight:700;font-size:13px;">
              </div>
              <button type="button" onclick="window.wtvPairDevice()" class="btn-sm" style="background:#059669;color:#fff;border:none;padding:11px 18px;border-radius:10px;font-weight:800;font-size:13px;cursor:pointer;">
                ✅ Pair TV Now
              </button>
            </div>
          </div>

          <!-- Paired Devices Fleet -->
          <div class="card" style="padding:20px;border-radius:16px;margin-bottom:16px;">
            <div style="font-size:15px;font-weight:900;color:#0F172A;margin-bottom:12px;">📡 Paired Smart TVs (${devices.length})</div>
            ${devices.length === 0 ? `
              <div style="padding:22px;text-align:center;background:#F8FAFC;border:1px dashed #CBD5E1;border-radius:12px;color:#64748B;font-size:13px;">
                Abhi koi 6-code TV paired nahi hai. Upar code daalkar pair karein, ya neeche kisi bhi property ka direct TV URL open karke use karein.
              </div>
            ` : `
              <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:12px;">
                ${devices.map(d => {
                  const r = rooms.find(x => x.room_id === d.room_id);
                  const label = d.room_id === 'RECEPTION' ? 'Reception Lobby Board' : (r ? `${r.nickname} (${r.unit_no})` : d.room_id);
                  return `
                    <div style="border:1.5px solid #E2E8F0;border-radius:12px;padding:14px;background:#fff;display:flex;flex-direction:column;gap:8px;">
                      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                        <div>
                          <div style="font-weight:900;font-size:14.5px;color:#0F172A;">📺 ${esc(d.tv_name || 'Smart TV')}</div>
                          <div style="font-size:12px;color:#059669;font-weight:700;margin-top:2px;">${esc(label)}</div>
                        </div>
                        <span style="font-family:monospace;font-weight:900;font-size:12px;background:#F1F5F9;border:1px solid #CBD5E1;padding:2px 8px;border-radius:6px;">${esc(d.code)}</span>
                      </div>
                      <select onchange="window.wtvReassignDevice('${esc(d.code)}', this.value)" style="width:100%;padding:6px 10px;border:1px solid #CBD5E1;border-radius:8px;font-size:12px;font-weight:600;background:#F8FAFC;">
                        ${propOptionsHtml(d.room_id, true)}
                      </select>
                      <div style="display:flex;gap:6px;">
                        <a href="tv.html?room=${encodeURIComponent(d.room_id)}${d.room_id === 'RECEPTION' ? '&mode=reception' : ''}" target="_blank" class="btn-sm" style="flex:1;text-align:center;background:#0F172A;color:#fff;padding:7px;border-radius:8px;font-size:11.5px;font-weight:800;text-decoration:none;">▶ Launch TV</a>
                        <button type="button" onclick="window.wtvRemoveDevice('${esc(d.code)}')" class="btn-sm" style="background:#FEF2F2;color:#DC2626;border:1px solid #FECACA;padding:7px 10px;border-radius:8px;font-size:11.5px;font-weight:700;cursor:pointer;">Unpair</button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            `}
          </div>

          <!-- Instant All 21 Properties Direct TV Links -->
          <div class="card" style="padding:20px;border-radius:16px;">
            <div style="font-size:15px;font-weight:900;color:#0F172A;margin-bottom:4px;">🏘️ Direct TV Screens — All ${rooms.length} TUHH Properties</div>
            <div style="font-size:12px;color:#64748B;margin-bottom:12px;">Har property ke liye instant Smart TV link ready hai — bookmark ya launcher me add karte hi live guest welcome start ho jayega.</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px;">
              ${rooms.map(r => {
                const tvUrl = `https://uniquehavenhomesstay.com/tv.html?room=${encodeURIComponent(r.room_id)}`;
                const hasSsid = !!String(r.wifi_ssid || '').trim();
                const ov = getRoomOverride(r.room_id);
                const hasCustomQr = !!(ov.customWifiQr && ov.useCustomWifiQr !== false);
                const defPass = cfg.defaultWifiPassword || 'Airbnb.in1';
                return `
                  <div style="border:1px solid #E2E8F0;border-radius:12px;padding:12px;background:#F8FAFC;display:flex;flex-direction:column;gap:8px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                      <strong style="font-size:13.5px;color:#0F172A;">${esc(r.nickname || r.room_id)}</strong>
                      <div style="display:flex;align-items:center;gap:4px;">
                        ${hasCustomQr ? `<span style="font-size:10px;font-weight:800;padding:2px 6px;border-radius:99px;background:#DCFCE7;color:#166534;">QR Uploaded</span>` : ''}
                        <span style="font-size:10.5px;font-weight:800;padding:2px 7px;border-radius:99px;background:#fff;border:1px solid #CBD5E1;color:#334155;">${esc(r.room_id)}</span>
                      </div>
                    </div>
                    <div style="font-size:11.5px;color:${hasSsid ? '#065F46' : '#B45309'};font-weight:600;">
                      📶 ${hasSsid ? esc(r.wifi_ssid) : 'Auto SSID fallback'} · 🔑 ${esc(r.wifi_password || defPass)}
                    </div>
                    <div style="display:flex;gap:5px;flex-wrap:wrap;">
                      <a href="tv.html?room=${encodeURIComponent(r.room_id)}" target="_blank" class="btn-sm" style="flex:1;text-align:center;background:#3A071E;color:#fff;padding:6px 8px;border-radius:8px;font-size:11px;font-weight:800;text-decoration:none;">▶ Live TV</a>
                      <a href="tv.html?room=${encodeURIComponent(r.room_id)}&screensaver=1&preview=staying" target="_blank" class="btn-sm" style="background:#EEF2FF;color:#3730A3;border:1px solid #C7D2FE;padding:6px 8px;border-radius:8px;font-size:11px;font-weight:700;text-decoration:none;" title="Preview TV Home / Lock Screensaver Mode">🔒 Lock</a>
                      <button type="button" onclick="window.wtvOpenPropertyEditor('${esc(r.room_id)}')" class="btn-sm" style="background:#FFFBEB;color:#92400E;border:1px solid #FDE68A;padding:6px 8px;border-radius:8px;font-size:11px;font-weight:800;cursor:pointer;" title="Upload QR & Customize TV">⚙️ QR / Edit</button>
                      <button type="button" onclick="navigator.clipboard?.writeText('${tvUrl}'); window.fsn?.success?.('Copied', 'TV URL copied for ${esc(r.nickname || r.room_id)}');" class="btn-sm" style="background:#fff;border:1px solid #CBD5E1;color:#334155;padding:6px 8px;border-radius:8px;font-size:11px;font-weight:700;cursor:pointer;">📋</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}

        ${adminState.activeTab === 'design' ? `
          <div class="card" style="padding:20px;border-radius:16px;margin-bottom:16px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
              <div>
                <div style="font-size:15.5px;font-weight:900;color:#0F172A;">🎨 TV Appearance &amp; Live 16:9 Preview</div>
                <div style="font-size:12px;color:#64748B;">Changes apply live across your paired TVs after saving.</div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                <select onchange="window.wtvSetPreviewProp(this.value)" style="padding:7px 10px;border-radius:8px;border:1px solid #CBD5E1;font-size:12px;font-weight:700;">
                  ${propOptionsHtml(adminState.previewRoomId, false)}
                </select>
                <div class="wtv-mode-pill">
                  ${['staying', 'checkout', 'between', 'reception'].map(m => `
                    <button type="button" onclick="window.wtvSetPreviewMode('${m}')" style="border:none;cursor:pointer;background:${adminState.previewMode === m ? '#0F172A' : 'transparent'};color:${adminState.previewMode === m ? '#fff' : '#475569'};">
                      ${m === 'staying' ? 'Guest Arrives' : m === 'checkout' ? 'Check-Out Day' : m === 'between' ? 'Between Guests' : 'Reception'}
                    </button>
                  `).join('')}
                </div>
              </div>
            </div>

            <!-- Interactive Live TV Frame Preview -->
            <div style="position:relative;width:100%;aspect-ratio:16/9;background:#1F0A10;border-radius:16px;overflow:hidden;border:4px solid #0F172A;box-shadow:0 18px 45px rgba(15,23,42,0.28);margin-bottom:18px;">
              <iframe id="wtvPreviewFrame" src="${previewUrl}" style="width:100%;height:100%;border:0;"></iframe>
            </div>

            <!-- 8 Color Theme Swatches -->
            <div style="font-size:12.5px;font-weight:800;color:#1E293B;margin-bottom:8px;">1. Select Color Palette</div>
            <div class="wtv-palette-grid">
              ${TV_THEMES.map(th => `
                <button type="button" class="wtv-palette-btn" onclick="window.wtvSelectTheme('${th.id}')" style="border:2px solid ${cfg.theme === th.id ? '#3A071E' : '#E2E8F0'} !important;background:${cfg.theme === th.id ? '#FAF2F5' : '#FFFFFF'} !important;">
                  <span style="width:24px;height:24px;border-radius:50%;background:${th.bg};border:2px solid ${th.accent};flex-shrink:0;"></span>
                  <span style="font-size:12px;font-weight:800;color:#0F172A;line-height:1.25;">${esc(th.label)}</span>
                </button>
              `).join('')}
            </div>

            <!-- 5 Layout Options -->
            <div style="font-size:12.5px;font-weight:800;color:#1E293B;margin-bottom:8px;">2. Select TV Screen Layout</div>
            <div class="wtv-layout-grid">
              ${TV_LAYOUTS.map(ly => `
                <button type="button" class="wtv-layout-btn" onclick="window.wtvSelectLayout('${ly.id}')" style="border:2px solid ${cfg.layout === ly.id ? '#3A071E' : '#E2E8F0'} !important;background:${cfg.layout === ly.id ? '#FAF2F5' : '#FFFFFF'} !important;">
                  <div style="font-size:13px;font-weight:900;color:#0F172A;line-height:1.2;">${esc(ly.label)}</div>
                  <div style="font-size:11.5px;color:#64748B;line-height:1.35;">${esc(ly.desc)}</div>
                </button>
              `).join('')}
            </div>

            <button type="button" onclick="window.wtvSaveSettings()" class="green-btn" style="padding:11px 22px;font-weight:800;border-radius:10px;">
              💾 Save Look &amp; Sync All TVs
            </button>
          </div>
        ` : ''}

        ${adminState.activeTab === 'content' ? `
          <div class="card" style="padding:20px;border-radius:16px;margin-bottom:16px;">
            <div style="font-size:15.5px;font-weight:900;color:#0F172A;margin-bottom:12px;">✍️ TV Welcome Copy, Review Link, Video &amp; Countdown</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;">
              <div class="form-group">
                <label>Welcome Message ({guest} &amp; {property} supported)</label>
                <textarea id="wtvWelcomeNote" rows="3" style="width:100%;">${esc(cfg.welcomeNote)}</textarea>
              </div>
              <div class="form-group">
                <label>Check-Out Day Farewell Note</label>
                <textarea id="wtvCheckoutNote" rows="3" style="width:100%;">${esc(cfg.checkoutNote)}</textarea>
              </div>
              <div class="form-group">
                <label>Between-Guests Headline</label>
                <input id="wtvBetweenHeadline" value="${esc(cfg.betweenHeadline)}">
              </div>
              <div class="form-group">
                <label>Direct Booking Promo Code &amp; Text</label>
                <div style="display:flex;gap:8px;">
                  <input id="wtvPromoCode" value="${esc(cfg.directPromoCode)}" placeholder="WELCOME10" style="width:120px;">
                  <input id="wtvPromoSub" value="${esc(cfg.directPromoSub)}" placeholder="Book Direct · Zero OTA Fees" style="flex:1;">
                </div>
              </div>
              <div class="form-group">
                <label>Google Review QR Target Link</label>
                <input id="wtvReviewUrl" value="${esc(cfg.googleReviewUrl || adminState.brandReviewUrl)}">
              </div>
              <div class="form-group">
                <label>Between-Guests YouTube Video URL (Optional)</label>
                <input id="wtvYoutubeUrl" value="${esc(cfg.youtubeUrl || '')}" placeholder="https://www.youtube.com/watch?v=...">
              </div>
              <div class="form-group">
                <label>Check-Out Countdown Start (Before 11 AM)</label>
                <select id="wtvCountdownMins">
                  ${[15, 30, 60, 90, 120].map(m => `<option value="${m}" ${Number(cfg.checkoutCountdownMins) === m ? 'selected' : ''}>${m} minutes before checkout</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>Clock Format &amp; Weather</label>
                <div style="display:flex;gap:8px;align-items:center;">
                  <select id="wtvClockFmt" style="flex:1;">
                    <option value="12" ${cfg.clockFormat !== '24' ? 'selected' : ''}>12-Hour (11:00 AM)</option>
                    <option value="24" ${cfg.clockFormat === '24' ? 'selected' : ''}>24-Hour (23:00)</option>
                  </select>
                  <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;margin:0;">
                    <input type="checkbox" id="wtvShowWeather" ${cfg.showWeather !== false ? 'checked' : ''}> Live Weather
                  </label>
                </div>
              </div>
            </div>
            <!-- Master Display On/Off Controls -->
            <div style="margin-top:16px;padding-top:14px;border-top:1px solid #E2E8F0;">
              <div style="font-size:13.5px;font-weight:900;color:#0F172A;margin-bottom:4px;">🎛️ What Should Show on TV? (On / Off Visibility Controls)</div>
              <div style="font-size:12px;color:#64748B;margin-bottom:10px;">Jo bhi option OFF karenge woh TV Home &amp; Lock screen se hide ho jayega (per-property override bhi neeche har flat pe available hai).</div>
              <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:8px;">
                ${[
                  { id: 'wtvShowWifiQr', key: 'showWifiQr', label: '📶 Wi-Fi QR Code Scan Box' },
                  { id: 'wtvShowWifiPass', key: 'showWifiPassword', label: '🔑 Wi-Fi Password Text Show' },
                  { id: 'wtvShowGuestName', key: 'showGuestName', label: '👤 Guest First Name Greeting' },
                  { id: 'wtvShowStayDates', key: 'showStayDates', label: '📅 Check-In / Out Stay Dates' },
                  { id: 'wtvShowCaretaker', key: 'showCaretakerContact', label: '🛎️ Caretaker Contact Number' },
                  { id: 'wtvShowCountdown', key: 'showCountdown', label: '⏰ Check-Out Countdown Bar' },
                  { id: 'wtvShowClock', key: 'showClock', label: '🕒 Top Live Clock & Date' },
                  { id: 'wtvShowHouseRules', key: 'showHouseRules', label: '📜 House Rules Tab' },
                  { id: 'wtvShowLucknowGuide', key: 'showLucknowGuide', label: '🕌 Lucknow City Guide Tab' },
                  { id: 'wtvShowReviewAndDirect', key: 'showReviewAndDirect', label: '⭐ Review & Direct Promo Perks' },
                  { id: 'wtvShowScreensaver', key: 'showScreensaver', label: '🔒 Idle Home / Lock Screensaver' },
                  { id: 'wtvShowConnectPing', key: 'showConnectPingQr', label: '📲 Arrival / Connect Host Ping QR' }
                ].map(sw => `
                  <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 11px;border-radius:10px;border:1px solid #E2E8F0;background:#F8FAFC;font-size:12px;font-weight:700;color:#1E293B;cursor:pointer;">
                    <span>${sw.label}</span>
                    <input type="checkbox" id="${sw.id}" ${sw.key === 'showConnectPingQr' ? (cfg.showConnectPingQr === true ? 'checked' : '') : (cfg[sw.key] !== false ? 'checked' : '')} style="width:16px;height:16px;accent-color:#3A071E;cursor:pointer;">
                  </label>
                `).join('')}
              </div>
              <div style="font-size:11.5px;color:#64748B;margin-top:8px;">
                ℹ️ Normal Wi-Fi QR phone se router pe direct connect hota hai (internet trigger possible nahi hota router level par). Agar aap chaahte hain ki guest scan karke aapko instant WhatsApp / CRM arrival alert de sake, toh <strong>Arrival / Connect Host Ping QR</strong> ON karein.
              </div>
            </div>

            <button type="button" onclick="window.wtvSaveContentForm()" class="green-btn" style="margin-top:14px;padding:11px 22px;font-weight:800;border-radius:10px;">
              💾 Save TV Messages &amp; Visibility Switches
            </button>
          </div>

          <!-- Quick Property Wi-Fi & Custom QR Manager (Updates live rooms table & overrides) -->
          <div class="card" style="padding:20px;border-radius:16px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px;margin-bottom:14px;">
              <div>
                <div style="font-size:15.5px;font-weight:900;color:#0F172A;margin-bottom:4px;">📶 All 21 Properties Wi-Fi Credentials &amp; Custom QR Upload</div>
                <div style="font-size:12px;color:#64748B;">Default common password sabhi properties ke liye <strong><code>${esc(cfg.defaultWifiPassword || 'Airbnb.in1')}</code></strong> set hai. Har flat ke liye custom QR image ya alag SSID yahan se update karein.</div>
              </div>
              <div style="display:flex;gap:8px;align-items:center;background:#F0FDF4;border:1px solid #BBF7D0;padding:8px 12px;border-radius:10px;flex-wrap:wrap;">
                <span style="font-size:11.5px;font-weight:800;color:#065F46;">Common Password:</span>
                <input id="wtvCommonWifiPass" value="${esc(cfg.defaultWifiPassword || 'Airbnb.in1')}" placeholder="Airbnb.in1" style="width:125px;padding:6px 8px;border:1px solid #86EFAC;border-radius:7px;font-size:12.5px;font-family:monospace;font-weight:700;">
                <button type="button" onclick="window.wtvApplyCommonWifiPass()" class="btn-sm" style="background:#059669;color:#fff;border:none;padding:7px 12px;border-radius:7px;font-size:11.5px;font-weight:800;cursor:pointer;">Apply to All 21</button>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(345px,1fr));gap:10px;">
              ${rooms.map(r => {
                const ov = getRoomOverride(r.room_id);
                const hasCustomQr = !!(ov.customWifiQr && ov.useCustomWifiQr !== false);
                const defPass = cfg.defaultWifiPassword || 'Airbnb.in1';
                return `
                  <div style="border:1.5px solid ${hasCustomQr ? '#86EFAC' : (!r.wifi_ssid ? '#FCD34D' : '#E2E8F0')};background:${!r.wifi_ssid ? '#FFFBEB' : '#fff'};border-radius:12px;padding:11px 12px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:7px;">
                      <div style="font-weight:800;font-size:13px;color:#0F172A;">${esc(r.nickname || r.room_id)} <span style="color:#64748B;font-size:11px;">(${esc(r.room_id)})</span></div>
                      <button type="button" onclick="window.wtvOpenPropertyEditor('${esc(r.room_id)}')" class="btn-sm" style="background:${hasCustomQr ? '#ECFDF5' : '#EEF2FF'};color:${hasCustomQr ? '#047857' : '#3730A3'};border:1px solid ${hasCustomQr ? '#A7F3D0' : '#C7D2FE'};padding:4px 9px;border-radius:7px;font-size:11px;font-weight:800;cursor:pointer;">
                        ${hasCustomQr ? '🖼️ Custom QR' : '📤 Upload QR / Edit'}
                      </button>
                    </div>
                    <div style="display:flex;gap:6px;align-items:center;">
                      <input id="ssid_${esc(r.room_id)}" value="${esc(r.wifi_ssid || '')}" placeholder="UniqueHaven_${esc((r.nickname || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12))}" style="flex:1;padding:6px 8px;font-size:12px;border:1px solid #CBD5E1;border-radius:6px;">
                      <input id="pass_${esc(r.room_id)}" value="${esc(r.wifi_password || defPass)}" placeholder="${esc(defPass)}" style="width:105px;padding:6px 8px;font-size:12px;border:1px solid #CBD5E1;border-radius:6px;font-family:monospace;">
                      <button type="button" onclick="window.wtvSaveRoomWifi('${esc(r.room_id)}')" class="btn-sm" style="background:#0F172A;color:#fff;border:none;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:800;cursor:pointer;">Save</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}

        ${adminState.activeTab === 'setup' ? `
          <div class="card" style="padding:22px;border-radius:16px;margin-bottom:16px;border:1.5px solid #E3B45A;background:linear-gradient(135deg,#FFFBEB 0%,#FFFFFF 100%);">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;">
              <div>
                <div style="font-size:11px;font-weight:900;letter-spacing:0.12em;text-transform:uppercase;color:#B45309;">OFFICIAL ANDROID TV &amp; FIRE TV APK</div>
                <h2 style="margin:4px 0 6px;font-size:18px;font-weight:900;color:#1F0A10;">📱 Install Native Welcome TV App + Home / Lock Screen Mode</h2>
                <div style="font-size:12.5px;color:#475569;max-width:720px;line-height:1.55;">
                  Har Android TV / Google TV / Mi TV / Fire TV par native app install karne ke liye GitHub Actions auto-build APK ready hai. Isme <strong>Boot Auto-Launch</strong> aur <strong>Android TV Lock / Dream Screensaver</strong> built-in hai — guest ko screen on hote hi dynamic Welcome + Wi-Fi QR dikhta hai.
                </div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <a href="https://github.com/airbnbmanager/airbnbmanager.github.io/releases/download/tv-app-latest/TUHH-WelcomeTV.apk" target="_blank" class="btn-sm" style="background:#3A071E;color:#fff;border:none;padding:10px 16px;border-radius:10px;font-weight:800;font-size:12.5px;text-decoration:none;">⬇️ Download Latest TV APK</a>
                <a href="https://github.com/airbnbmanager/airbnbmanager.github.io/actions/workflows/build-tv-apk.yml" target="_blank" class="btn-sm" style="background:#fff;color:#0F172A;border:1px solid #CBD5E1;padding:10px 14px;border-radius:10px;font-weight:700;font-size:12.5px;text-decoration:none;">⚙️ GitHub APK Builds</a>
              </div>
            </div>
            <div style="margin-top:12px;font-size:12px;color:#334155;background:#fff;border:1px solid #FDE68A;border-radius:10px;padding:10px 14px;line-height:1.6;">
              <strong>Lock Screen / Screensaver Setup on Android TV:</strong> TV APK install karne ke baad <em>Settings → Device Preferences → Screen Saver → Screen saver → "Unique Haven Welcome"</em> select karein, ya Downloader App se release APK direct install karein.
            </div>
          </div>

          <div class="card" style="padding:22px;border-radius:16px;">
            <div style="font-size:16px;font-weight:900;color:#0F172A;margin-bottom:6px;">🛠️ Setup Any Smart TV in 3 Minutes (No Store Subscriptions Required)</div>
            <div style="font-size:12.5px;color:#475569;margin-bottom:16px;">
              Aapki website par <code>https://uniquehavenhomesstay.com/tv.html</code> self-hosted hai. Ye steps follow karein:
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;">
              <div style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:12px;padding:16px;">
                <div style="font-weight:900;font-size:14px;color:#0F172A;margin-bottom:8px;">🤖 Android TV / Google TV / Mi / OnePlus / TCL</div>
                <ol style="font-size:12.5px;color:#334155;line-height:1.65;padding-left:18px;">
                  <li>Play Store se <strong>BrowseHere</strong> ya <strong>TV Bro</strong> (or <strong>Fully Kiosk Browser</strong> for auto-launch at power-on) install karein.</li>
                  <li>Address bar me open karein: <strong><code>uniquehavenhomesstay.com/tv.html</code></strong></li>
                  <li>Screen par aaya <strong>6-Letter Code</strong> CRM me <em>Pair New TV</em> me daalkar room link karein — bas done!</li>
                  <li>Fully Kiosk use kar rahe hain toh <em>Launch on Boot = ON</em> kar dein taaki TV on hote hi Welcome Screen khule.</li>
                </ol>
              </div>
              <div style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:12px;padding:16px;">
                <div style="font-weight:900;font-size:14px;color:#0F172A;margin-bottom:8px;">📺 Samsung Tizen &amp; LG webOS Smart TVs</div>
                <ol style="font-size:12.5px;color:#334155;line-height:1.65;padding-left:18px;">
                  <li>TV ka built-in <strong>Internet / Web Browser</strong> app open karein.</li>
                  <li>Type karein: <strong><code>uniquehavenhomesstay.com/tv.html?room=GOM-501</code></strong> (apne flat ID ke saath) ya bina <code>?room=</code> ke open karke code se pair karein.</li>
                  <li>Browser me <strong>Add Bookmark / Pin to Home</strong> kar dein.</li>
                </ol>
              </div>
              <div style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:12px;padding:16px;">
                <div style="font-weight:900;font-size:14px;color:#0F172A;margin-bottom:8px;">🔥 Amazon Fire TV Stick</div>
                <ol style="font-size:12.5px;color:#334155;line-height:1.65;padding-left:18px;">
                  <li>Fire TV Home se <strong>Amazon Silk Browser</strong> open karein.</li>
                  <li>URL open karein: <strong><code>uniquehavenhomesstay.com/tv.html</code></strong> aur Fullscreen press karein.</li>
                  <li>CRM se 6-digit code pair karein; jab bhi Fire TV Silk kholega wahi room dikhega.</li>
                </ol>
              </div>
            </div>
          </div>
        ` : ''}
      </div>
    `;

    if (typeof window.renderShell === 'function') {
      window.renderShell(html, 'welcome-tv');
    }
  }

  window._wtvAdminTab = function (tab) {
    adminState.activeTab = tab;
    renderStudioUI();
  };

  window.wtvSetPreviewMode = function (mode) {
    adminState.previewMode = mode;
    renderStudioUI();
  };

  window.wtvSetPreviewProp = function (rid) {
    adminState.previewRoomId = rid;
    renderStudioUI();
  };

  window.wtvSelectTheme = function (themeId) {
    adminState.settings.theme = themeId;
    renderStudioUI();
  };

  window.wtvSelectLayout = function (layoutId) {
    adminState.settings.layout = layoutId;
    renderStudioUI();
  };

  window.wtvPairDevice = async function () {
    const code = (document.getElementById('wtvPairCode')?.value || '').trim().toUpperCase();
    const roomId = document.getElementById('wtvPairRoom')?.value || '';
    const tvName = (document.getElementById('wtvPairName')?.value || '').trim() || 'Smart TV';

    if (!/^[A-Z0-9]{6}$/.test(code)) {
      window.fsn?.error?.('Invalid Code', 'TV screen par dikhne wala 6-character code enter karein (e.g. TH7K2M).');
      return;
    }
    if (!roomId) {
      window.fsn?.error?.('Select Property', 'Please select a property to link.');
      return;
    }

    const rest = (adminState.devices || []).filter(d => String(d.code || '').toUpperCase() !== code);
    rest.unshift({ code, room_id: roomId, tv_name: tvName, paired_at: new Date().toISOString() });
    adminState.devices = rest;
    adminState.pendingPairCode = '';

    try {
      await saveSettingKey('tv_welcome_devices', { devices: rest });
      window.fsn?.success?.('TV Paired!', `✅ TV (${code}) linked to ${roomId}. Screen will switch automatically within 4 seconds.`);
      renderStudioUI();
    } catch (e) {
      window.fsn?.error?.('Save Failed', e.message || String(e));
    }
  };

  window.wtvReassignDevice = async function (code, newRoomId) {
    adminState.devices = (adminState.devices || []).map(d => d.code === code ? { ...d, room_id: newRoomId, updated_at: new Date().toISOString() } : d);
    try {
      await saveSettingKey('tv_welcome_devices', { devices: adminState.devices });
      window.fsn?.success?.('TV Moved', `✅ TV ${code} moved to ${newRoomId}.`);
    } catch (e) {
      window.fsn?.error?.('Error', e.message || String(e));
    }
  };

  window.wtvRemoveDevice = async function (code) {
    adminState.devices = (adminState.devices || []).filter(d => d.code !== code);
    try {
      await saveSettingKey('tv_welcome_devices', { devices: adminState.devices });
      window.fsn?.info?.('Unpaired', `TV ${code} unpaired.`);
      renderStudioUI();
    } catch (e) {
      window.fsn?.error?.('Error', e.message || String(e));
    }
  };

  window.wtvSaveSettings = async function () {
    try {
      await saveSettingKey('tv_welcome_settings', adminState.settings);
      window.fsn?.success?.('Saved!', '✅ Welcome TV theme & layout synced to all TVs.');
    } catch (e) {
      window.fsn?.error?.('Save Failed', e.message || String(e));
    }
  };

  window.wtvSaveContentForm = async function () {
    adminState.settings.welcomeNote = document.getElementById('wtvWelcomeNote')?.value.trim() || DEFAULT_CFG.welcomeNote;
    adminState.settings.checkoutNote = document.getElementById('wtvCheckoutNote')?.value.trim() || DEFAULT_CFG.checkoutNote;
    adminState.settings.betweenHeadline = document.getElementById('wtvBetweenHeadline')?.value.trim() || DEFAULT_CFG.betweenHeadline;
    adminState.settings.directPromoCode = document.getElementById('wtvPromoCode')?.value.trim() || 'WELCOME10';
    adminState.settings.directPromoSub = document.getElementById('wtvPromoSub')?.value.trim() || DEFAULT_CFG.directPromoSub;
    adminState.settings.googleReviewUrl = document.getElementById('wtvReviewUrl')?.value.trim() || adminState.brandReviewUrl;
    adminState.settings.youtubeUrl = document.getElementById('wtvYoutubeUrl')?.value.trim() || '';
    adminState.settings.checkoutCountdownMins = Number(document.getElementById('wtvCountdownMins')?.value || 90);
    adminState.settings.clockFormat = document.getElementById('wtvClockFmt')?.value || '12';
    adminState.settings.showWeather = Boolean(document.getElementById('wtvShowWeather')?.checked);
    adminState.settings.showClock = Boolean(document.getElementById('wtvShowClock')?.checked);
    adminState.settings.showWifiQr = Boolean(document.getElementById('wtvShowWifiQr')?.checked);
    adminState.settings.showWifiPassword = Boolean(document.getElementById('wtvShowWifiPass')?.checked);
    adminState.settings.showGuestName = Boolean(document.getElementById('wtvShowGuestName')?.checked);
    adminState.settings.showStayDates = Boolean(document.getElementById('wtvShowStayDates')?.checked);
    adminState.settings.showCaretakerContact = Boolean(document.getElementById('wtvShowCaretaker')?.checked);
    adminState.settings.showCountdown = Boolean(document.getElementById('wtvShowCountdown')?.checked);
    adminState.settings.showHouseRules = Boolean(document.getElementById('wtvShowHouseRules')?.checked);
    adminState.settings.showLucknowGuide = Boolean(document.getElementById('wtvShowLucknowGuide')?.checked);
    adminState.settings.showReviewAndDirect = Boolean(document.getElementById('wtvShowReviewAndDirect')?.checked);
    adminState.settings.showScreensaver = Boolean(document.getElementById('wtvShowScreensaver')?.checked);
    adminState.settings.showConnectPingQr = Boolean(document.getElementById('wtvShowConnectPing')?.checked);
    await window.wtvSaveSettings();
    renderStudioUI();
  };

  window.wtvApplyCommonWifiPass = async function () {
    const newPass = (document.getElementById('wtvCommonWifiPass')?.value || '').trim() || 'Airbnb.in1';
    adminState.settings.defaultWifiPassword = newPass;
    try {
      await saveSettingKey('tv_welcome_settings', adminState.settings);
      const roomIds = (adminState.rooms || []).map(r => r.room_id).filter(Boolean);
      if (roomIds.length) {
        const { error } = await sb.from('rooms').update({ wifi_password: newPass }).in('room_id', roomIds);
        if (error) throw error;
        adminState.rooms.forEach(r => { r.wifi_password = newPass; });
      }
      window.fsn?.success?.('Applied to All Properties', `✅ Common Wi-Fi password set to "${newPass}" across all ${roomIds.length} properties & TVs.`);
      renderStudioUI();
    } catch (e) {
      window.fsn?.error?.('Bulk Update Failed', e.message || String(e));
    }
  };

  function compressQrImageToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read selected file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image format.'));
        img.onload = () => {
          const maxDim = 480;
          const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim));
          const w = Math.max(64, Math.round((img.width || maxDim) * scale));
          const h = Math.max(64, Math.round((img.height || maxDim) * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/png', 0.92));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  let _wtvModalQrDraft = '';

  window.wtvOpenPropertyEditor = function (roomId) {
    const r = (adminState.rooms || []).find(x => x.room_id === roomId);
    if (!r) return;
    const ov = getRoomOverride(roomId);
    const cfg = adminState.settings || DEFAULT_CFG;
    const defPass = cfg.defaultWifiPassword || 'Airbnb.in1';
    _wtvModalQrDraft = ov.customWifiQr || '';

    document.getElementById('wtvPropEditorOverlay')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'wtvPropEditorOverlay';
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.58);display:flex;align-items:center;justify-content:center;padding:16px;';

    const autoQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=4&color=1F0A10&bgcolor=FFFFFF&data=${encodeURIComponent(`WIFI:T:WPA;S:${r.wifi_ssid || ('UniqueHaven_' + (r.nickname || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 14))};P:${r.wifi_password || defPass};;`)}`;
    const triOpt = (curVal) => `
      <option value="inherit" ${curVal === undefined || curVal === 'inherit' || curVal === '' ? 'selected' : ''}>Inherit Global Setting</option>
      <option value="true" ${curVal === true || curVal === 'true' ? 'selected' : ''}>Force ON (Show)</option>
      <option value="false" ${curVal === false || curVal === 'false' ? 'selected' : ''}>Force OFF (Hide)</option>
    `;

    overlay.innerHTML = `
      <div style="background:#fff;border-radius:18px;max-width:560px;width:100%;max-height:90vh;overflow-y:auto;padding:22px;box-shadow:0 24px 60px rgba(0,0,0,0.3);border:1px solid #E2E8F0;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:14px;">
          <div>
            <div style="font-size:11px;font-weight:800;color:#B45309;text-transform:uppercase;letter-spacing:0.1em;">Property Welcome TV Settings</div>
            <h3 style="margin:2px 0 0;font-size:18px;font-weight:900;color:#0F172A;">⚙️ ${esc(r.nickname || r.room_id)} <span style="font-size:12px;color:#64748B;">(${esc(r.room_id)})</span></h3>
          </div>
          <button type="button" onclick="document.getElementById('wtvPropEditorOverlay')?.remove()" style="border:none !important;background:#F1F5F9 !important;color:#334155 !important;padding:0 !important;min-height:32px !important;width:32px;height:32px;border-radius:50%;font-size:18px;font-weight:800;cursor:pointer;box-shadow:none !important;">×</button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
          <div>
            <label style="font-size:11.5px;font-weight:800;color:#334155;display:block;margin-bottom:4px;">Wi-Fi SSID (Network Name)</label>
            <input id="wtvEdSsid" value="${esc(r.wifi_ssid || '')}" placeholder="UniqueHaven_${esc((r.nickname || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12))}" style="width:100%;padding:8px 10px;border:1.5px solid #CBD5E1;border-radius:8px;font-size:13px;">
          </div>
          <div>
            <label style="font-size:11.5px;font-weight:800;color:#334155;display:block;margin-bottom:4px;">Wi-Fi Password</label>
            <input id="wtvEdPass" value="${esc(r.wifi_password || defPass)}" placeholder="${esc(defPass)}" style="width:100%;padding:8px 10px;border:1.5px solid #CBD5E1;border-radius:8px;font-size:13px;font-family:monospace;">
          </div>
        </div>

        <!-- Custom QR Upload Panel -->
        <div style="background:#F8FAFC;border:1.5px solid #E2E8F0;border-radius:12px;padding:12px;margin-bottom:12px;">
          <div style="font-size:12.5px;font-weight:900;color:#0F172A;margin-bottom:8px;">📤 Upload Custom Wi-Fi / Welcome QR Code Image</div>
          <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;">
            <div style="width:92px;height:92px;border-radius:10px;background:#fff;border:1px solid #CBD5E1;padding:6px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              <img id="wtvEdQrPreview" src="${esc(_wtvModalQrDraft || autoQrUrl)}" alt="QR Preview" style="width:100%;height:100%;object-fit:contain;">
            </div>
            <div style="flex:1;min-width:210px;display:flex;flex-direction:column;gap:8px;">
              <input type="file" id="wtvEdQrFile" accept="image/*" style="font-size:12px;" onchange="window._wtvHandleQrUpload(this)">
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;cursor:pointer;">
                  <input type="checkbox" id="wtvEdUseCustomQr" ${ov.useCustomWifiQr !== false ? 'checked' : ''}> Show Uploaded QR on TV
                </label>
                <button type="button" onclick="window._wtvClearQrDraft('${esc(autoQrUrl)}')" class="btn-sm" style="background:#FEF2F2;color:#DC2626;border:1px solid #FECACA;padding:4px 9px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;">Reset to Auto QR</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Per-Property Theme, Layout, Custom Text & Full Visibility Overrides -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
          <div>
            <label style="font-size:11px;font-weight:800;color:#475569;display:block;margin-bottom:3px;">Property Theme</label>
            <select id="wtvEdOvTheme" style="width:100%;padding:6px 8px;border:1px solid #CBD5E1;border-radius:7px;font-size:12px;font-weight:700;">
              <option value="inherit" ${!ov.theme || ov.theme === 'inherit' ? 'selected' : ''}>Inherit Global (${esc(cfg.theme || 'maroon')})</option>
              ${TV_THEMES.map(th => `<option value="${esc(th.id)}" ${ov.theme === th.id ? 'selected' : ''}>${esc(th.label)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label style="font-size:11px;font-weight:800;color:#475569;display:block;margin-bottom:3px;">Property Layout</label>
            <select id="wtvEdOvLayout" style="width:100%;padding:6px 8px;border:1px solid #CBD5E1;border-radius:7px;font-size:12px;font-weight:700;">
              <option value="inherit" ${!ov.layout || ov.layout === 'inherit' ? 'selected' : ''}>Inherit Global (${esc(cfg.layout || 'classic')})</option>
              ${TV_LAYOUTS.map(ly => `<option value="${esc(ly.id)}" ${ov.layout === ly.id ? 'selected' : ''}>${esc(ly.label)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr;gap:8px;margin-bottom:12px;">
          <div>
            <label style="font-size:11.5px;font-weight:800;color:#334155;display:block;margin-bottom:4px;">Custom Welcome Headline (Optional)</label>
            <input id="wtvEdHeadline" value="${esc(ov.welcomeHeadline || '')}" placeholder="Leave blank to use Global Headline (Welcome, {guest}!)" style="width:100%;padding:8px 10px;border:1.5px solid #CBD5E1;border-radius:8px;font-size:12.5px;">
          </div>
          <div>
            <label style="font-size:11.5px;font-weight:800;color:#334155;display:block;margin-bottom:4px;">Custom Property Welcome Note (Optional)</label>
            <textarea id="wtvEdNote" rows="2" placeholder="Leave blank to use Global Welcome Note" style="width:100%;padding:8px 10px;border:1.5px solid #CBD5E1;border-radius:8px;font-size:12.5px;">${esc(ov.welcomeNote || '')}</textarea>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px;">
          <div>
            <label style="font-size:11px;font-weight:800;color:#475569;display:block;margin-bottom:3px;">Wi-Fi QR Visibility</label>
            <select id="wtvEdOvQr" style="width:100%;padding:6px 8px;border:1px solid #CBD5E1;border-radius:7px;font-size:12px;font-weight:700;">${triOpt(ov.showWifiQr)}</select>
          </div>
          <div>
            <label style="font-size:11px;font-weight:800;color:#475569;display:block;margin-bottom:3px;">Wi-Fi Password Visibility</label>
            <select id="wtvEdOvPass" style="width:100%;padding:6px 8px;border:1px solid #CBD5E1;border-radius:7px;font-size:12px;font-weight:700;">${triOpt(ov.showWifiPassword)}</select>
          </div>
          <div>
            <label style="font-size:11px;font-weight:800;color:#475569;display:block;margin-bottom:3px;">Guest Name Visibility</label>
            <select id="wtvEdOvGuest" style="width:100%;padding:6px 8px;border:1px solid #CBD5E1;border-radius:7px;font-size:12px;font-weight:700;">${triOpt(ov.showGuestName)}</select>
          </div>
          <div>
            <label style="font-size:11px;font-weight:800;color:#475569;display:block;margin-bottom:3px;">Stay Dates Visibility</label>
            <select id="wtvEdOvDates" style="width:100%;padding:6px 8px;border:1px solid #CBD5E1;border-radius:7px;font-size:12px;font-weight:700;">${triOpt(ov.showStayDates)}</select>
          </div>
          <div>
            <label style="font-size:11px;font-weight:800;color:#475569;display:block;margin-bottom:3px;">House Rules Tab</label>
            <select id="wtvEdOvRules" style="width:100%;padding:6px 8px;border:1px solid #CBD5E1;border-radius:7px;font-size:12px;font-weight:700;">${triOpt(ov.showHouseRules)}</select>
          </div>
          <div>
            <label style="font-size:11px;font-weight:800;color:#475569;display:block;margin-bottom:3px;">Lucknow City Guide Tab</label>
            <select id="wtvEdOvLucknow" style="width:100%;padding:6px 8px;border:1px solid #CBD5E1;border-radius:7px;font-size:12px;font-weight:700;">${triOpt(ov.showLucknowGuide)}</select>
          </div>
          <div>
            <label style="font-size:11px;font-weight:800;color:#475569;display:block;margin-bottom:3px;">Check-Out &amp; Perks Tab</label>
            <select id="wtvEdOvReview" style="width:100%;padding:6px 8px;border:1px solid #CBD5E1;border-radius:7px;font-size:12px;font-weight:700;">${triOpt(ov.showReviewAndDirect)}</select>
          </div>
          <div>
            <label style="font-size:11px;font-weight:800;color:#475569;display:block;margin-bottom:3px;">Caretaker Contact Box</label>
            <select id="wtvEdOvCaretaker" style="width:100%;padding:6px 8px;border:1px solid #CBD5E1;border-radius:7px;font-size:12px;font-weight:700;">${triOpt(ov.showCaretakerContact)}</select>
          </div>
          <div>
            <label style="font-size:11px;font-weight:800;color:#475569;display:block;margin-bottom:3px;">Arrival / Host Connect Ping QR</label>
            <select id="wtvEdOvConnectPing" style="width:100%;padding:6px 8px;border:1px solid #CBD5E1;border-radius:7px;font-size:12px;font-weight:700;">${triOpt(ov.showConnectPingQr)}</select>
          </div>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" onclick="document.getElementById('wtvPropEditorOverlay')?.remove()" class="btn-sm outline" style="padding:9px 14px;border-radius:9px;font-weight:700;cursor:pointer;">Cancel</button>
          <button type="button" onclick="window.wtvSavePropertyEditor('${esc(r.room_id)}')" class="green-btn" style="padding:9px 18px;border-radius:9px;font-weight:800;cursor:pointer;">💾 Save Property TV Settings</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
  };

  window._wtvHandleQrUpload = async function (input) {
    const file = input?.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressQrImageToDataUrl(file);
      _wtvModalQrDraft = dataUrl;
      const prev = document.getElementById('wtvEdQrPreview');
      if (prev) prev.src = dataUrl;
      const cb = document.getElementById('wtvEdUseCustomQr');
      if (cb) cb.checked = true;
      window.fsn?.info?.('QR Ready', 'Custom QR preview loaded — click Save Property TV Settings.');
    } catch (e) {
      window.fsn?.error?.('Upload Failed', e.message || String(e));
    }
  };

  window._wtvClearQrDraft = function (fallbackUrl) {
    _wtvModalQrDraft = '';
    const prev = document.getElementById('wtvEdQrPreview');
    if (prev && fallbackUrl) prev.src = fallbackUrl;
    const fileEl = document.getElementById('wtvEdQrFile');
    if (fileEl) fileEl.value = '';
  };

  window.wtvSavePropertyEditor = async function (roomId) {
    const ssid = (document.getElementById('wtvEdSsid')?.value || '').trim();
    const defPass = adminState.settings?.defaultWifiPassword || 'Airbnb.in1';
    const pass = (document.getElementById('wtvEdPass')?.value || '').trim() || defPass;
    const useCustom = Boolean(document.getElementById('wtvEdUseCustomQr')?.checked);
    const customHeadline = (document.getElementById('wtvEdHeadline')?.value || '').trim();
    const customNote = (document.getElementById('wtvEdNote')?.value || '').trim();
    const parseTri = id => {
      const v = document.getElementById(id)?.value;
      if (v === 'true') return true;
      if (v === 'false') return false;
      return 'inherit';
    };

    try {
      const { error } = await sb.from('rooms').update({ wifi_ssid: ssid || null, wifi_password: pass }).eq('room_id', roomId);
      if (error) throw error;
      const room = adminState.rooms.find(x => x.room_id === roomId);
      if (room) {
        room.wifi_ssid = ssid || null;
        room.wifi_password = pass;
      }

      if (!adminState.settings.overrides) adminState.settings.overrides = {};
      const key = normRoom(roomId);
      const ovObj = {};
      const sTheme = document.getElementById('wtvEdOvTheme')?.value || 'inherit';
      const sLayout = document.getElementById('wtvEdOvLayout')?.value || 'inherit';
      if (sTheme && sTheme !== 'inherit') ovObj.theme = sTheme;
      if (sLayout && sLayout !== 'inherit') ovObj.layout = sLayout;
      if (_wtvModalQrDraft) ovObj.customWifiQr = _wtvModalQrDraft;
      ovObj.useCustomWifiQr = Boolean(_wtvModalQrDraft && useCustom);
      if (customHeadline) ovObj.welcomeHeadline = customHeadline;
      if (customNote) ovObj.welcomeNote = customNote;
      const sQr = parseTri('wtvEdOvQr');
      const sPass = parseTri('wtvEdOvPass');
      const sGuest = parseTri('wtvEdOvGuest');
      const sDates = parseTri('wtvEdOvDates');
      const sRules = parseTri('wtvEdOvRules');
      const sLucknow = parseTri('wtvEdOvLucknow');
      const sReview = parseTri('wtvEdOvReview');
      const sCaretaker = parseTri('wtvEdOvCaretaker');
      const sConnectPing = parseTri('wtvEdOvConnectPing');
      if (sQr !== 'inherit') ovObj.showWifiQr = sQr;
      if (sPass !== 'inherit') ovObj.showWifiPassword = sPass;
      if (sGuest !== 'inherit') ovObj.showGuestName = sGuest;
      if (sDates !== 'inherit') ovObj.showStayDates = sDates;
      if (sRules !== 'inherit') ovObj.showHouseRules = sRules;
      if (sLucknow !== 'inherit') ovObj.showLucknowGuide = sLucknow;
      if (sReview !== 'inherit') ovObj.showReviewAndDirect = sReview;
      if (sCaretaker !== 'inherit') ovObj.showCaretakerContact = sCaretaker;
      if (sConnectPing !== 'inherit') ovObj.showConnectPingQr = sConnectPing;

      if (Object.keys(ovObj).length === 1 && ovObj.useCustomWifiQr === false && !ovObj.customWifiQr) {
        delete adminState.settings.overrides[key];
      } else {
        adminState.settings.overrides[key] = ovObj;
      }

      await saveSettingKey('tv_welcome_settings', adminState.settings);
      document.getElementById('wtvPropEditorOverlay')?.remove();
      window.fsn?.success?.('Property Updated!', `✅ ${roomId} Wi-Fi, Custom QR & TV overrides synced live.`);
      renderStudioUI();
    } catch (e) {
      window.fsn?.error?.('Save Failed', e.message || String(e));
    }
  };

  window.wtvSaveRoomWifi = async function (roomId) {
    const ssid = (document.getElementById('ssid_' + roomId)?.value || '').trim();
    const pass = (document.getElementById('pass_' + roomId)?.value || '').trim() || 'Airbnb.in1';
    try {
      const { error } = await sb.from('rooms').update({ wifi_ssid: ssid || null, wifi_password: pass }).eq('room_id', roomId);
      if (error) throw error;
      const room = adminState.rooms.find(r => r.room_id === roomId);
      if (room) {
        room.wifi_ssid = ssid || null;
        room.wifi_password = pass;
      }
      window.fsn?.success?.('Wi-Fi Updated', `✅ ${roomId} Wi-Fi synced to Welcome TV & Guest App.`);
      renderStudioUI();
    } catch (e) {
      window.fsn?.error?.('Update Failed', e.message || String(e));
    }
  };

  window.renderWelcomeTVManager = async function (opts) {
    if (window.SESSION?.role === 'caretaker') {
      if (typeof window.navigate === 'function') window.navigate('calendar');
      return;
    }

    const hashQuery = (window.location.hash || '').split('?')[1] || '';
    const params = new URLSearchParams(hashQuery);
    const pairParam = (opts?.pair || params.get('pair') || '').trim().toUpperCase();
    if (/^[A-Z0-9]{6}$/.test(pairParam)) {
      adminState.pendingPairCode = pairParam;
      adminState.activeTab = 'devices';
    }

    if (typeof window.renderShell === 'function') {
      window.renderShell('<div class="loading">📺 Loading Welcome TV Studio...</div>', 'welcome-tv');
    }

    try {
      await fetchStudioData();
      renderStudioUI();
    } catch (e) {
      console.error('[WelcomeTV Studio] Load error:', e);
      if (typeof window.renderShell === 'function') {
        window.renderShell(`<div class="card" style="padding:24px;color:#DC2626;">⚠️ Could not load Welcome TV Studio: ${esc(e.message)}</div>`, 'welcome-tv');
      }
    }
  };
})(window);
