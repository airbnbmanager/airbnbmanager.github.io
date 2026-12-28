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
    showReviewFromHour: 18,
    houseRules: [
      { icon: '🕒', title: 'Check-In & Check-Out', desc: 'Check-in from 1:00 PM · Check-out strictly by 11:00 AM for housekeeping turnaround.' },
      { icon: '🤫', title: 'Quiet Hours (10 PM – 8 AM)', desc: 'Please keep music and TV volume gentle at night to respect neighbours.' },
      { icon: '🚭', title: 'No Indoor Smoking', desc: 'Smoking is only permitted on open balconies. Deep cleaning fee applies indoors.' },
      { icon: '❄️', title: 'Switch Off AC & Geyser', desc: 'Kindly turn off ACs, lights and geysers when stepping out of the residence.' },
      { icon: '🪪', title: 'Govt ID Registration', desc: 'All staying guests must complete digital ID check-in via the Stay Pass QR.' },
      { icon: '🛋️', title: 'Visitors & Gatherings', desc: 'No unregistered overnight visitors or loud parties inside the property.' }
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

  async function saveSettingKey(key, valObj) {
    const valStr = typeof valObj === 'string' ? valObj : JSON.stringify(valObj);
    const nowIso = new Date().toISOString();
    let { error } = await sb.from('app_settings').upsert({ key, value: valStr, updated_at: nowIso }, { onConflict: 'key' });
    if (error) {
      const upd = await sb.from('app_settings').update({ value: valStr, updated_at: nowIso }).eq('key', key);
      if (upd.error) throw upd.error;
    }
  }

  async function fetchStudioData() {
    const [roomsRes, setRes] = await Promise.all([
      sb.from('rooms').select('room_id,nickname,property_name,unit_no,unit_type,wifi_ssid,wifi_password,caretaker_name,caretaker_phone').order('unit_no'),
      sb.from('app_settings').select('key,value').in('key', ['tv_welcome_devices', 'tv_welcome_settings', 'google_review_link'])
    ]);

    adminState.rooms = Array.isArray(roomsRes.data) ? roomsRes.data : [];
    const sMap = {};
    (setRes.data || []).forEach(r => { sMap[r.key] = r.value; });

    if (sMap.google_review_link) adminState.brandReviewUrl = sMap.google_review_link;

    try {
      const parsedDev = typeof sMap.tv_welcome_devices === 'string' ? JSON.parse(sMap.tv_welcome_devices) : sMap.tv_welcome_devices;
      adminState.devices = Array.isArray(parsedDev?.devices) ? parsedDev.devices : (Array.isArray(parsedDev) ? parsedDev : []);
    } catch (e) {
      adminState.devices = [];
    }

    try {
      const parsedSet = typeof sMap.tv_welcome_settings === 'string' ? JSON.parse(sMap.tv_welcome_settings) : sMap.tv_welcome_settings;
      if (parsedSet && typeof parsedSet === 'object') {
        adminState.settings = { ...DEFAULT_CFG, ...parsedSet };
      }
    } catch (e) {
      adminState.settings = JSON.parse(JSON.stringify(DEFAULT_CFG));
    }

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

    const previewUrl = `tv.html?room=${encodeURIComponent(adminState.previewRoomId || 'GOM-501')}&preview=${encodeURIComponent(adminState.previewMode)}&theme=${encodeURIComponent(cfg.theme || 'maroon')}&layout=${encodeURIComponent(cfg.layout || 'classic')}`;

    const tabs = [
      { id: 'devices', label: `📺 Paired TVs & Properties (${devices.length})` },
      { id: 'design', label: '🎨 Themes, Layouts & Live Preview' },
      { id: 'content', label: `📜 Rules, Wi-Fi & Review${missingWifiCount > 0 ? ` (${missingWifiCount} SSID Missing)` : ''}` },
      { id: 'setup', label: '🛠️ 3-Min Smart TV Setup Guide' }
    ];

    const html = `
      <div style="max-width:1180px;margin:0 auto;padding:6px 4px 40px;">
        <!-- Studio Header -->
        <div class="card" style="background:linear-gradient(135deg,#1F0A10 0%,#3A071E 65%,#140B04 100%);color:#FBF7EF;border-radius:18px;padding:22px 24px;margin-bottom:16px;border:1px solid rgba(227,180,90,0.3);box-shadow:0 12px 30px rgba(31,10,16,0.22);">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;">
            <div>
              <div style="font-size:11px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#E3B45A;">IN-ROOM DIGITAL GUEST CONCIERGE · ₹0/MONTH</div>
              <h1 style="margin:4px 0 6px;font-size:24px;font-weight:900;color:#fff;">📺 The Unique Haven — Welcome TV Studio</h1>
              <div style="font-size:13px;color:rgba(251,247,239,0.82);max-width:680px;">
                Every Smart TV in your 21 Lucknow residences automatically greets guests by first name, shares 1-scan Wi-Fi QR, displays house rules &amp; Lucknow recommendations, and switches on checkout day.
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <a href="tv.html?room=${encodeURIComponent(adminState.previewRoomId)}&preview=staying" target="_blank" class="btn-sm" style="background:#E3B45A;color:#1F0A10;border:none;padding:9px 15px;border-radius:10px;font-weight:800;font-size:12.5px;text-decoration:none;display:inline-flex;align-items:center;gap:6px;">
                <span>▶</span> Open Live Guest TV Demo
              </a>
              <a href="tv.html?mode=reception" target="_blank" class="btn-sm" style="background:rgba(255,255,255,0.14);color:#fff;border:1px solid rgba(255,255,255,0.25);padding:9px 14px;border-radius:10px;font-weight:700;font-size:12.5px;text-decoration:none;display:inline-flex;align-items:center;gap:6px;">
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
                return `
                  <div style="border:1px solid #E2E8F0;border-radius:12px;padding:12px;background:#F8FAFC;display:flex;flex-direction:column;gap:8px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                      <strong style="font-size:13.5px;color:#0F172A;">${esc(r.nickname || r.room_id)}</strong>
                      <span style="font-size:10.5px;font-weight:800;padding:2px 7px;border-radius:99px;background:#fff;border:1px solid #CBD5E1;color:#334155;">${esc(r.room_id)}</span>
                    </div>
                    <div style="font-size:11.5px;color:${hasSsid ? '#065F46' : '#B45309'};font-weight:600;">
                      📶 ${hasSsid ? esc(r.wifi_ssid) : 'Auto SSID fallback (Set in Wi-Fi tab)'} · 🔑 ${esc(r.wifi_password || 'Airbnb.in1')}
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      <a href="tv.html?room=${encodeURIComponent(r.room_id)}" target="_blank" class="btn-sm" style="flex:1;text-align:center;background:#3A071E;color:#fff;padding:6px 8px;border-radius:8px;font-size:11px;font-weight:800;text-decoration:none;">▶ Open Live TV</a>
                      <a href="tv.html?room=${encodeURIComponent(r.room_id)}&preview=staying" target="_blank" class="btn-sm" style="background:#FFFBEB;color:#92400E;border:1px solid #FDE68A;padding:6px 8px;border-radius:8px;font-size:11px;font-weight:700;text-decoration:none;" title="Preview Guest Arrives Demo">👁️ Test</a>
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
                <div style="display:inline-flex;background:#F1F5F9;padding:3px;border-radius:8px;gap:4px;">
                  ${['staying', 'checkout', 'between', 'reception'].map(m => `
                    <button type="button" onclick="window.wtvSetPreviewMode('${m}')" style="border:none;padding:5px 10px;border-radius:6px;font-size:11px;font-weight:800;cursor:pointer;background:${adminState.previewMode === m ? '#0F172A' : 'transparent'};color:${adminState.previewMode === m ? '#fff' : '#475569'};">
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
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:8px;margin-bottom:16px;">
              ${TV_THEMES.map(th => `
                <button type="button" onclick="window.wtvSelectTheme('${th.id}')" style="display:flex;align-items:center;gap:10px;padding:9px 11px;border-radius:10px;border:2px solid ${cfg.theme === th.id ? '#3A071E' : '#E2E8F0'};background:${cfg.theme === th.id ? '#FAF2F5' : '#fff'};cursor:pointer;text-align:left;">
                  <span style="width:24px;height:24px;border-radius:50%;background:${th.bg};border:2px solid ${th.accent};flex-shrink:0;"></span>
                  <span style="font-size:11.5px;font-weight:800;color:#0F172A;line-height:1.2;">${esc(th.label)}</span>
                </button>
              `).join('')}
            </div>

            <!-- 5 Layout Options -->
            <div style="font-size:12.5px;font-weight:800;color:#1E293B;margin-bottom:8px;">2. Select TV Screen Layout</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:8px;margin-bottom:16px;">
              ${TV_LAYOUTS.map(ly => `
                <button type="button" onclick="window.wtvSelectLayout('${ly.id}')" style="padding:10px 12px;border-radius:10px;border:2px solid ${cfg.layout === ly.id ? '#3A071E' : '#E2E8F0'};background:${cfg.layout === ly.id ? '#FAF2F5' : '#fff'};cursor:pointer;text-align:left;">
                  <div style="font-size:12.5px;font-weight:800;color:#0F172A;">${esc(ly.label)}</div>
                  <div style="font-size:11px;color:#64748B;margin-top:2px;">${esc(ly.desc)}</div>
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
            <button type="button" onclick="window.wtvSaveContentForm()" class="green-btn" style="margin-top:12px;padding:11px 22px;font-weight:800;border-radius:10px;">
              💾 Save TV Messages &amp; Perks
            </button>
          </div>

          <!-- Quick Property Wi-Fi Editor (Updates live rooms table) -->
          <div class="card" style="padding:20px;border-radius:16px;">
            <div style="font-size:15.5px;font-weight:900;color:#0F172A;margin-bottom:4px;">📶 All 21 Properties Wi-Fi Credentials (Live DB Sync)</div>
            <div style="font-size:12px;color:#64748B;margin-bottom:12px;">Yahan se kisi bhi flat/villa ka Wi-Fi SSID ya password update karenge toh Smart TV QR code aur Guest Stay Pass dono auto update ho jayenge.</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:10px;">
              ${rooms.map(r => `
                <div style="border:1.5px solid ${!r.wifi_ssid ? '#FCD34D' : '#E2E8F0'};background:${!r.wifi_ssid ? '#FFFBEB' : '#fff'};border-radius:10px;padding:10px 12px;">
                  <div style="font-weight:800;font-size:13px;color:#0F172A;margin-bottom:6px;">${esc(r.nickname || r.room_id)} <span style="color:#64748B;font-size:11px;">(${esc(r.room_id)})</span></div>
                  <div style="display:flex;gap:6px;align-items:center;">
                    <input id="ssid_${esc(r.room_id)}" value="${esc(r.wifi_ssid || '')}" placeholder="UniqueHaven_${esc((r.nickname || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12))}" style="flex:1;padding:6px 8px;font-size:12px;border:1px solid #CBD5E1;border-radius:6px;">
                    <input id="pass_${esc(r.room_id)}" value="${esc(r.wifi_password || 'Airbnb.in1')}" placeholder="Airbnb.in1" style="width:105px;padding:6px 8px;font-size:12px;border:1px solid #CBD5E1;border-radius:6px;font-family:monospace;">
                    <button type="button" onclick="window.wtvSaveRoomWifi('${esc(r.room_id)}')" class="btn-sm" style="background:#0F172A;color:#fff;border:none;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:800;cursor:pointer;">Save</button>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${adminState.activeTab === 'setup' ? `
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
    await window.wtvSaveSettings();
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
