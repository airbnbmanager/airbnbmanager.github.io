// ═══════════════════════════════════════════════════════════
// 📱 WHATSAPP AUTOMATION & COMMUNICATION HUB v2
// THE UNIQUE HAVEN HOMES PRIVATE LIMITED
// Supports: Free Headless Gateway (Baileys), Groups (@g.us),
// Master ON/OFF Switch & Live Automated Dispatches
// ═══════════════════════════════════════════════════════════

(function() {
  const WA_LOCAL_CONFIG_KEY = 'uhhs_wa_clean_v8';
  const WA_LOCAL_LOGS_KEY = 'uhhs_wa_logs_v2';
  const VPS_GATEWAY_URL = 'https://tuhh-gw.103-169-176-42.sslip.io';
  const LOCAL_GATEWAY_URL = 'http://localhost:3000';
  const DEFAULT_GATEWAY_URL = VPS_GATEWAY_URL;

  const DEFAULT_WA_CONFIG = {
    auto_send_enabled: true, // 🟢 1-BUTTON MASTER AUTOMATION (ON/OFF)
    gateway_url: DEFAULT_GATEWAY_URL,
    gateway_mode: 'vps', // 'vps' (24x7 Cloud VPS default) | 'local' (emergency Mac/Win backup) | 'custom'
    gateway_type: 'baileys',
    meta_phone_number_id: '',
    meta_waba_id: '',
    meta_access_token: '',
    meta_verify_token: 'uhhs_meta_secure_2026',

    // Essential Auto-Dispatches for New Bookings & Daily Schedules
    ai_auto_reply_enabled: true, // 🤖 Human-Style AI Concierge (Typing + CRM Lookup + PDFs + Maps)
    gemini_api_key: '', // Optional Gemini 2.5 Flash API Key for smart natural Hinglish replies
    human_pause_minutes: 4, // ⏸️ Pause AI ~N mins after manual human reply
    night_missed_call_enabled: true, // 📞 Night missed call helpline auto-reply
    night_call_start_time: '23:00',
    night_call_end_time: '10:00',
    night_call_grace_sec: 150,
    send_welcome: true, // 🔑 Direct Guest Welcome & Check-in Details on new booking
    pre_checkin_hours_before: 5, // ⏳ Hours before check-in to send Booking Data + Pre-Checkin Reminder
    send_booking_group: true, // 🛎️ 📒Booking Data Group Alert (ON by default)
    send_leads_group: true, // 🎯 Auto-Share New Leads to Follow-up Group (Praveen, Firoz & Shahanshah)
    lead_update_cooldown_min: 10,
    send_investor_booking: false, // 💼 Instant per-booking investor alert OFF (Use schedule / Send to Investors button)
    require_investor_preview: true, // 👁️ Preview-First Safety Lock (never auto-blasts investors without review)
    send_daily_1pm_checkin: false, // 🕐 Guest Check-in Pass Batch (OFF until explicitly enabled)
    daily_1pm_checkin_time: '13:00',
    send_daily_6pm_vehicle: true, // 🚗 Daily Vehicle & Registration Collection (Guests)
    car_reg_time: '14:30',
    car_reg_delay_min: 30,
    send_daily_7pm_guest_details: true, // 🛡️ Daily Caretaker & Owners Contacts (All Active Guests)
    caretaker_contacts_time: '14:00',
    send_stay_support_groups: true, // 👥 Staff-only stay group + guest invite link (never direct-add)
    stay_group_start_date: '2026-12-27',
    stay_group_after_time: '11:00',
    stay_group_after_hour: 11,
    stay_group_invite_enabled: true, // ✉️ One invite-link message per CRM booking guest, 11AM+ IST, 3-5 min gap
    stay_group_invite_daily_cap: 20,
    stay_group_invite_until_time: '21:00',
    stay_group_invite_message_template: 'Namaste *{guest_name} ji*, *{property}* ({check_in} – {check_out}) ke liye aapka Support Group ready hai.\n\nJoin karne ke liye link open karein:\n{invite_link}\n\nKisi bhi help ke liye please isi group me message karein. Join karna bilkul aapki marzi hai.',
    cluster_caretakers: {
      shuaib: '8957725081',
      arman: '8467080284',
      aniket: '9214246820',
      sarvan: '8858034382',
      kanchan: '7398004157',
      kanchan_alt: '7307298408',
      manager_praveen: '9194109911',
      owner_firoz: '8299600709',
      owner_shahanshah: '9450055554'
    },
    investor_reminder_11pm_enabled: true, // ⏰ Daily Investor Update Reminder to Admin
    investor_reminder_time: '23:00',
    investor_morning_reminder_time: '10:00',
    auto_1159pm_investor_enabled: true, // 🕚 Auto-Send Unsent / Pending Investor Updates
    auto_10am_investor_enabled: true, // ☀️ Morning Catch-up Auto-Send for Late-Night Bookings
    investor_auto_time: '23:59',
    investor_morning_time: '10:00',
    motor_reminder_3h_enabled: true, // 🚿 Periodic Hindi Motor Duty Reminder in 📒Booking Data
    motor_interval_hours: 3,
    motor_start_hour: 0,
    send_daily_checkout_list: true, // 🚪 Daily "Aaj Checkout Hai" Flat List in 📒Booking Data
    checkout_list_time: '09:30',
    send_10am_checkout_reminder: true, // ⏰ Daily 10:00 AM Guest Checkout & Stay Extension Reminder (In Stay Group)
    checkout_10am_reminder_time: '10:00',
    caretaker_alerts_enabled: true, // 👷 Property-Wise Caretaker Alerts (Morning / Check-in Kiosk / Night Due)
    caretaker_morning_time: '09:00',
    caretaker_kiosk_time: '12:30',
    caretaker_night_time: '21:00',
    send_checkout_review: true, // ⭐ Post-Checkout Thank-You & Google Review Link to Guests
    checkout_review_time: '11:15',
    pending_pay_id_8pm_enabled: true, // ⚠️ Daily Pending Payment & ID Collection Alert
    pending_pay_id_time: '20:00',
    car_photo_10pm_enabled: true, // 🚗 Daily Car Photo Reminder (Aniket, Shuaib & Arman)
    car_photo_reminder_time: '22:00',
    laptop_reminder_1230_enabled: false, // OFF on 24x7 Cloud VPS
    reminder_phones: '919454470872',
    send_housekeeping_checkout: false, // OFF
    send_investor_reports: false, // OFF
    investor_group_report_enabled: false, // OFF — admin approve kare tabhi investor group me report jayegi
    investor_report_allowed_months: ['2026-11'], // Sirf ye month group me share allow; Dec expense proper ke baad admin add kare
    send_arrival: false, // OFF
    send_checkout: false, // OFF

    // Group Identifiers (Auto-discovered from your WhatsApp)
    booking_group_id: '120363425834560086@g.us', // 📒Booking Data
    leads_group_id: '120363431219140163@g.us', // 🎯 TUHH — Follow-up Leads
    housekeeping_group_id: '120363426832875312@g.us', // Chinhat All booking offline
    investor_groups: {
      // Owners Group (8 Properties: Visheshkhand 3, Madhavkunj 4, Celebrity Garden 1)
      'LUL-101': '120363427551867491@g.us', // The Luxe Haven (1BHK) -> TUHH Owners Group
      'LUL-402': '120363427551867491@g.us', // Celebrity Garden -> TUHH Owners Group
      'VIL-103': '120363427551867491@g.us', // The Pink House -> TUHH Owners Group
      'VIL-104': '120363427551867491@g.us', // The Green House -> TUHH Owners Group
      'VIL-105': '120363427551867491@g.us', // The Yellow House -> TUHH Owners Group
      'VIL-106': '120363427551867491@g.us', // Green Forest -> TUHH Owners Group
      'VIL-107': '120363427551867491@g.us', // The Velvet House -> TUHH Owners Group
      'VIL-108': '120363427551867491@g.us', // Pink Paradise -> TUHH Owners Group
      // Blossom Skyline (Same Property, 2 Listings -> TUHH — Firoz Khan)
      'Flat 402': '120363433396490743@g.us', // The Tehzeeb Nest -> TUHH — Firoz Khan
      'GOM-402': '120363433396490743@g.us', // The Tehzeeb Nest alias -> TUHH — Firoz Khan
      'GOM-502': '120363433396490743@g.us', // Sukoon Stay -> TUHH — Firoz Khan
      'The Tehzeeb Nest': '120363433396490743@g.us',
      'Sukoon Stay': '120363433396490743@g.us',
      'TUHH — Firoz Khan': '120363433396490743@g.us',
      'Firoz Khan': '120363433396490743@g.us',
      'TUHH Owners Group': '120363427551867491@g.us',
      'VIL-101': '120363412244446528@g.us', // Gomti Grand Villa -> TUHH — Afzal & Hazi Group
      'VIL-102': '120363412244446528@g.us', // Royal White House -> TUHH — Afzal & Hazi Group
      'GOM-102': '120363427249232463@g.us', // Black Beauty -> TUHH — Alam Sahab
      'GOM-302': '120363427249232463@g.us', // The Unique -> TUHH — Alam Sahab
      'GOM-201': '120363430510952329@g.us', // The Dark Blue -> TUHH — Sabir Bhai
      'GOM-101': '120363411536897935@g.us', // RedRose Palace -> TUHH — Afzal Khan
      'GOM-202': '120363412078246077@g.us', // The Brown -> TUHH — Ammy Papa
      'GOM-301': '120363409825792343@g.us', // The Light Green -> TUHH — Shanu Bhaijaan
      'GOM-401': '120363426678446574@g.us', // The Nawabi Stay -> TUHH — Sanaul Mustafa
      'GOM-501': '120363411439466222@g.us', // Starlight Blue PentHouse -> TUHH — Shahil Khan

      // Property & Group Names (TUHH + UHHS Aliases)
      'UHHS Owners Group': '120363427551867491@g.us',
      'The Luxe Haven': '120363427551867491@g.us',
      'Pink Paradise Villa': '120363427551867491@g.us',
      'Pink Paradise': '120363427551867491@g.us',
      'Green Forest View': '120363427551867491@g.us',
      'Green Forest': '120363427551867491@g.us',
      'The Velvet House': '120363427551867491@g.us',
      'Velvet House': '120363427551867491@g.us',
      'The Yellow House': '120363427551867491@g.us',
      'The Green House': '120363427551867491@g.us',
      'The Pink House': '120363427551867491@g.us',
      'Yellow House': '120363427551867491@g.us',
      'Firoz& Shahenshah': '120363427551867491@g.us',
      'Firoz & Shahenshah': '120363427551867491@g.us',
      'TUHH — Sabir Bhai': '120363430510952329@g.us',
      'UHHS — Sabir Bhai': '120363430510952329@g.us',
      'Sabir Bhai': '120363430510952329@g.us',
      'TUHH — Afzal & Hazi Group': '120363412244446528@g.us',
      'UHHS — Afzal & Hazi Group': '120363412244446528@g.us',
      'Afzal & Hazi Group': '120363412244446528@g.us',
      'TUHH — Alam Sahab': '120363427249232463@g.us',
      'UHHS — Alam Sahab': '120363427249232463@g.us',
      'Alam Sahab': '120363427249232463@g.us',
      'TUHH — Sanaul Mustafa': '120363426678446574@g.us',
      'UHHS — Sanaul Mustafa': '120363426678446574@g.us',
      'Sanaul Mustafa': '120363426678446574@g.us',
      'TUHH — Afzal Khan': '120363411536897935@g.us',
      'UHHS — Afzal Khan': '120363411536897935@g.us',
      'Afzal Khan': '120363411536897935@g.us',
      'TUHH — Ammy Papa': '120363412078246077@g.us',
      'UHHS — Ammy Papa': '120363412078246077@g.us',
      'Ammy Papa': '120363412078246077@g.us',
      'TUHH — Shanu Bhaijaan': '120363409825792343@g.us',
      'UHHS — Shanu Bhaijaan': '120363409825792343@g.us',
      'Shanu Bhaijaan': '120363409825792343@g.us',
      'TUHH — Shahil Khan': '120363411439466222@g.us',
      'UHHS — Shahil Khan': '120363411439466222@g.us',
      'Shahil Khan': '120363411439466222@g.us'
    },

    // Schedules
    checkout_send_hour: 10, // 10:00 AM
    arrival_before_minutes: 60
  };

  const HUB = {
    config: { ...DEFAULT_WA_CONFIG },
    templates: [],
    logs: [],
    leads: [],
    leadsFilter: 'all',
    scheduled: [],
    activeTab: 'settings', // ⚙️ Default to WhatsApp Automation & Groups
    scheduler: null,
    gatewayConnected: false,
    gatewayUser: null
  };

  window.setHubTab = function(tab) {
    HUB.activeTab = tab;
    document.querySelectorAll('.hub-tab-pill').forEach(btn => {
      if (btn.dataset.tab === tab) {
        btn.classList.add('active');
        try { btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); } catch(e) {}
      } else {
        btn.classList.remove('active');
      }
    });
    renderHubBody();
  };

  // ─── Dual-Layer Config: LocalStorage + Local Gateway API ───
  // ─── Dual-Gateway Resolution: 24x7 Cloud VPS (Default) + Explicit Local Backup ───
  function getActiveServerKey(cfg = HUB.config) {
    const mode = String(cfg?.gateway_mode || '').toLowerCase();
    const gw = String(cfg?.gateway_url || '').toLowerCase();
    if (mode === 'local' || gw.includes('localhost') || gw.includes('127.0.0.1')) return 'local';
    if (mode === 'custom' && gw && !gw.includes('sslip.io') && !gw.includes('103-169-176-42')) return 'custom';
    return 'vps';
  }

  function renderServerShiftPills(cfg = HUB.config, opts = {}) {
    const cur = getActiveServerKey(cfg);
    const pill = (key, label, title) => {
      const active = cur === key;
      return `<button type="button" onclick="window.switchGatewayPreset('${key}')" title="${title}" style="padding:5px 11px;border-radius:999px;font-size:11.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:5px;border:1px solid ${active ? '#5E1438' : '#CBD5E1'};background:${active ? '#5E1438' : '#FFFFFF'};color:${active ? '#FFFFFF' : '#334155'};">${active ? '<span style="width:6px;height:6px;border-radius:50%;background:#4ADE80;display:inline-block;"></span>' : ''}${label}</button>`;
    };
    return `
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;${opts.compact ? '' : 'margin-top:8px;'}">
        <span style="font-size:10.5px;font-weight:800;color:#64748B;text-transform:uppercase;letter-spacing:0.4px;margin-right:2px;">Shift Server:</span>
        ${pill('vps', 'Cloud VPS', '24×7 Cloud VPS (tuhh-gw.103-169-176-42.sslip.io)')}
        ${pill('local', 'Mac / Windows PC', 'Local Computer Bot (http://localhost:3000)')}
      </div>
    `;
  }

  function getGatewayCandidates(preferUrl = null) {
    const key = getActiveServerKey(HUB.config);
    const saved = String(HUB.config?.gateway_url || '').trim().replace(/\/+$/, '');
    const list = [];
    if (preferUrl) list.push(String(preferUrl).trim().replace(/\/+$/, ''));

    if (key === 'local') {
      if (saved && saved.includes('localhost')) list.push(saved);
      list.push(LOCAL_GATEWAY_URL, VPS_GATEWAY_URL);
    } else if (key === 'custom') {
      if (saved) list.push(saved);
      list.push(VPS_GATEWAY_URL, LOCAL_GATEWAY_URL);
    } else {
      if (saved && !saved.includes('onrender.com') && !saved.includes('localhost') && !saved.includes('127.0.0.1') && !saved.includes('wa.uniquehavenhomesstay.com')) {
        list.push(saved);
      }
      list.push(VPS_GATEWAY_URL);
    }
    return [...new Set(list.filter(Boolean))];
  }

  function formatGatewayBadgeText(url) {
    if (!url) return 'Gateway';
    if (url.includes('sslip.io') || url.includes('103-169-176-42')) return 'Cloud VPS (103.169.176.42)';
    if (url.includes('localhost') || url.includes('127.0.0.1')) return 'Mac / Windows PC (localhost)';
    return 'Custom Server';
  }

  async function gatewayFetch(path, options = {}, { timeoutMs = 8000, requireConnected = false, preferUrl = null } = {}) {
    const candidates = getGatewayCandidates(preferUrl);
    const mergedHeaders = (typeof window.getCrmBearerHeaders === 'function')
      ? await window.getCrmBearerHeaders(options.headers)
      : (options.headers || {});
    let lastError = null;
    for (const gwUrl of candidates) {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
      try {
        const res = await fetch(gwUrl + path, {
          ...options,
          headers: mergedHeaders,
          signal: ctrl ? ctrl.signal : options.signal
        });
        if (timer) clearTimeout(timer);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} from ${gwUrl}`);
        }
        const rawText = await res.text();
        let data;
        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch (parseErr) {
          throw new Error(`Invalid response from ${gwUrl}`);
        }
        if (requireConnected && data && data.connected === false) {
          lastError = new Error(`WhatsApp disconnected on ${gwUrl}`);
          continue;
        }
        HUB.activeGatewayUrl = gwUrl;
        return { res, data, url: gwUrl };
      } catch (err) {
        if (timer) clearTimeout(timer);
        lastError = err;
      }
    }
    throw (lastError || new Error('All 24x7 Cloud VPS gateways unreachable'));
  }

  window.switchGatewayPreset = async function(mode = 'vps', opts = {}) {
    const norm = (mode === 'pi') ? 'vps' : mode;
    const nextUrl = norm === 'local'
      ? LOCAL_GATEWAY_URL
      : VPS_GATEWAY_URL;
    const label = norm === 'local'
      ? 'Mac / Windows PC (localhost:3000)'
      : '24×7 Cloud VPS (103.169.176.42)';

    HUB.config = {
      ...(HUB.config || DEFAULT_WA_CONFIG),
      gateway_mode: norm === 'vps' ? 'vps' : norm,
      gateway_url: nextUrl
    };
    try { localStorage.setItem('tuhh_wa_gateway_url', nextUrl); } catch (e) {}
    const inp = document.getElementById('cfgGatewayUrl');
    if (inp) inp.value = nextUrl;
    await saveCloudAndLocalConfig(HUB.config);
    if (!opts.silent && window.fsn?.success) {
      fsn.success(
        `Shifted to ${label}`,
        norm === 'local'
          ? 'Mac par start-mac.command ya Windows par start-windows.bat chalayein (localhost:3000).'
          : '24×7 Cloud VPS primary server active.'
      );
    }
    if (document.getElementById('waControlPanelModal')) {
      window.openWhatsAppControlPanel?.();
    } else if (HUB.activeTab === 'device') {
      renderWhatsAppHub();
      setTimeout(() => window.updateDeviceView?.(), 120);
    } else if (HUB.activeTab === 'settings') {
      renderWhatsAppHub();
      setTimeout(() => window.testWhatsAppGateway?.(), 150);
    } else {
      updateHeaderSenderBadge();
    }
  };

  function getLocalConfig() {
    try {
      const raw = localStorage.getItem(WA_LOCAL_CONFIG_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function ensureWhatsAppAdminAccess(opts = {}) {
    const allowed = typeof window.canAccessWhatsAppAutomation === 'function'
      ? window.canAccessWhatsAppAutomation()
      : (typeof window.isPraveenUser === 'function'
          ? (window.isPraveenUser() || ['admin', 'developer'].includes(String(window.SESSION?.role || '').toLowerCase()))
          : true);
    if (allowed) return true;
    if (opts.renderDenied) {
      const msg = '<div class="wrap"><div class="card" style="max-width:520px;margin:32px auto;text-align:center;padding:28px;"><div style="font-size:32px;margin-bottom:8px;">🔒</div><h3 style="margin:0 0 6px;color:#0F172A;">Access Restricted</h3><p style="margin:0 0 14px;font-size:13px;color:#64748B;">WhatsApp Automation &amp; Hub sirf Praveen / Admin ID ke liye available hai.</p><button class="btn-sm" onclick="window.navigate?.(\'bookings\')" style="background:#0F172A;color:#fff;border:none;padding:9px 16px;border-radius:8px;font-weight:700;cursor:pointer;">← Back to Bookings</button></div></div>';
      if (typeof window.renderShell === 'function') window.renderShell(msg, 'bookings');
      else {
        const pc = document.getElementById('pageContent');
        if (pc) pc.innerHTML = msg;
      }
    } else if (!opts.silent) {
      if (window.fsn?.error) fsn.error('Access Restricted', 'WhatsApp Automation sirf Praveen / Admin ID ke liye hai.');
      else alert('🔒 Access Restricted: WhatsApp Automation sirf Praveen / Admin ID ke liye hai.');
    }
    return false;
  }

  function stripConfigSecrets(c) {
    if (!c || typeof c !== 'object') return c;
    const copy = { ...c };
    if (copy.gemini_api_key && !String(copy.gemini_api_key).startsWith('••')) copy.has_gemini_api_key = true;
    if (copy.meta_access_token && !String(copy.meta_access_token).startsWith('••')) copy.has_meta_access_token = true;
    copy.gemini_api_key = '';
    copy.meta_access_token = '';
    copy.meta_verify_token = '';
    return copy;
  }

  function setLocalConfig(c, pushToGateway = false) {
    const sanitized = stripConfigSecrets(c);
    try {
      localStorage.setItem(WA_LOCAL_CONFIG_KEY, JSON.stringify(sanitized));
    } catch (e) {}
    if (pushToGateway) {
      return gatewayFetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...c, forceSave: true })
      }, { timeoutMs: 6000 }).catch(() => null);
    }
    return Promise.resolve(null);
  }

  async function saveCloudAndLocalConfig(c) {
    if (c && typeof c === 'object') {
      c.updated_at = new Date().toISOString();
      c.config_client_version = 670;
    }
    // 1. Push sequentially to VPS Gateway FIRST with forceSave:true (server /api/config syncs AI timers atomically without race!)
    await setLocalConfig(c, true);
    // 2. Realtime Cloud Persistence across all devices via Supabase app_settings (redacted of API secrets)
    try {
      if (window.sb) {
        const cloudSafe = stripConfigSecrets(c);
        await sb.from('app_settings').upsert({
          key: 'whatsapp_hub_config',
          value: JSON.stringify(cloudSafe),
          updated_at: new Date().toISOString()
        }, { onConflict: 'key' });
      }
    } catch (e) {
      console.warn('⚠️ Cloud sync error for whatsapp_hub_config:', e);
    }
  }

  async function loadConfig() {
    HUB.config = { ...DEFAULT_WA_CONFIG };

    // 1. Fetch Cloud Config from Supabase app_settings (Single Source of Truth across all devices)
    let cloudCfg = null;
    try {
      if (window.sb) {
        const { data, error } = await sb.from('app_settings')
          .select('value')
          .eq('key', 'whatsapp_hub_config')
          .limit(1);
        if (!error && data && data[0] && data[0].value) {
          const parsed = JSON.parse(data[0].value);
          if (parsed && typeof parsed === 'object') {
            cloudCfg = parsed;
            const cVer = Number(cloudCfg.config_client_version || 0);
            if (cVer >= 589 && cloudCfg.gateway_url && !cloudCfg.gateway_url.includes('onrender.com')) {
              HUB.config.gateway_url = cloudCfg.gateway_url;
              HUB.config.gateway_mode = cloudCfg.gateway_mode || (cloudCfg.gateway_url.includes('localhost') ? 'local' : 'vps');
            }
          }
        }
      }
    } catch (e) { console.warn('Supabase config load fallback:', e); }

    // 2. Check active Gateway (Cloud VPS default -> Mac/Windows Local fallback)
    let serverCfg = null;
    try {
      const { data: d } = await gatewayFetch('/api/config', {}, { timeoutMs: 3500 });
      if (d.ok && d.config && typeof d.config === 'object') {
        serverCfg = d.config;
      }
    } catch (e) {}

    const localSaved = getLocalConfig();
    const tsOf = (obj) => {
      const t = obj && obj.updated_at ? Date.parse(obj.updated_at) : 0;
      return Number.isFinite(t) ? t : 0;
    };
    const verOf = (obj) => Number(obj && obj.config_client_version || 0);
    const candidates = [
      { src: serverCfg, ts: tsOf(serverCfg), ver: verOf(serverCfg) },
      { src: localSaved, ts: tsOf(localSaved), ver: verOf(localSaved) },
      { src: cloudCfg, ts: tsOf(cloudCfg), ver: verOf(cloudCfg) }
    ].filter(x => x.src).sort((a, b) => {
      const aModern = a.ver >= 589;
      const bModern = b.ver >= 589;
      if (aModern !== bModern) return aModern ? 1 : -1;
      return a.ts - b.ts;
    });
    const merged = Object.assign({}, DEFAULT_WA_CONFIG, ...candidates.map(x => x.src));

    HUB.config = merged;

    // Strict preservation of explicit booleans & customizable schedule defaults
    if (HUB.config.ai_auto_reply_enabled === undefined) HUB.config.ai_auto_reply_enabled = true;
    if (HUB.config.night_missed_call_enabled === undefined) HUB.config.night_missed_call_enabled = true;
    if (HUB.config.auto_send_enabled === undefined) HUB.config.auto_send_enabled = true;
    if (HUB.config.send_welcome === undefined) HUB.config.send_welcome = true;
    if (HUB.config.send_booking_group === undefined) HUB.config.send_booking_group = true;
    if (HUB.config.send_leads_group === undefined) HUB.config.send_leads_group = true;
    if (HUB.config.send_investor_booking === undefined) HUB.config.send_investor_booking = false;
    if (HUB.config.send_daily_1pm_checkin === undefined) HUB.config.send_daily_1pm_checkin = false;
    if (HUB.config.send_daily_6pm_vehicle === undefined) HUB.config.send_daily_6pm_vehicle = true;
    if (HUB.config.send_daily_7pm_guest_details === undefined) HUB.config.send_daily_7pm_guest_details = true;
    if (HUB.config.send_stay_support_groups === undefined) HUB.config.send_stay_support_groups = true;
    if (HUB.config.stay_group_invite_enabled === undefined) HUB.config.stay_group_invite_enabled = true;
    if (!HUB.config.stay_group_invite_daily_cap) HUB.config.stay_group_invite_daily_cap = 20;
    if (!HUB.config.stay_group_invite_until_time) HUB.config.stay_group_invite_until_time = '21:00';
    if (!HUB.config.stay_group_invite_message_template) HUB.config.stay_group_invite_message_template = DEFAULT_WA_CONFIG.stay_group_invite_message_template;
    if (!HUB.config.stay_group_start_date) HUB.config.stay_group_start_date = '2026-12-27';
    if (HUB.config.stay_group_after_hour === undefined) HUB.config.stay_group_after_hour = 11;
    if (!HUB.config.stay_group_after_time) {
      const hStr = String(Math.min(23, Math.max(0, Number(HUB.config.stay_group_after_hour ?? 11)))).padStart(2, '0');
      HUB.config.stay_group_after_time = `${hStr}:00`;
    }
    HUB.config.cluster_caretakers = { ...DEFAULT_WA_CONFIG.cluster_caretakers, ...(HUB.config.cluster_caretakers || {}) };
    if (HUB.config.cluster_caretakers.manager_praveen === '9454470872') HUB.config.cluster_caretakers.manager_praveen = '9194109911';
    if (HUB.config.investor_reminder_11pm_enabled === undefined) HUB.config.investor_reminder_11pm_enabled = true;
    if (HUB.config.auto_1159pm_investor_enabled === undefined) HUB.config.auto_1159pm_investor_enabled = true;
    if (HUB.config.auto_10am_investor_enabled === undefined) HUB.config.auto_10am_investor_enabled = true;
    if (HUB.config.motor_reminder_3h_enabled === undefined) HUB.config.motor_reminder_3h_enabled = true;
    if (HUB.config.send_daily_checkout_list === undefined) HUB.config.send_daily_checkout_list = true;
    if (HUB.config.send_10am_checkout_reminder === undefined) HUB.config.send_10am_checkout_reminder = true;
    if (HUB.config.caretaker_alerts_enabled === undefined) HUB.config.caretaker_alerts_enabled = true;
    if (HUB.config.send_checkout_review === undefined) HUB.config.send_checkout_review = true;
    if (HUB.config.pending_pay_id_8pm_enabled === undefined) HUB.config.pending_pay_id_8pm_enabled = true;
    if (HUB.config.car_photo_10pm_enabled === undefined) HUB.config.car_photo_10pm_enabled = true;
    if (HUB.config.laptop_reminder_1230_enabled === undefined) HUB.config.laptop_reminder_1230_enabled = false;
    if (!HUB.config.reminder_phones) HUB.config.reminder_phones = '919454470872';
    [
      'human_pause_minutes', 'night_call_start_time', 'night_call_end_time', 'night_call_grace_sec',
      'pre_checkin_hours_before', 'lead_update_cooldown_min',
      'investor_auto_time', 'investor_morning_time', 'investor_reminder_time', 'investor_morning_reminder_time',
      'car_reg_time', 'car_reg_delay_min', 'caretaker_contacts_time',
      'motor_interval_hours', 'motor_start_hour', 'checkout_list_time', 'checkout_10am_reminder_time',
      'caretaker_morning_time', 'caretaker_kiosk_time', 'caretaker_night_time',
      'checkout_review_time', 'pending_pay_id_time', 'car_photo_reminder_time', 'daily_1pm_checkin_time'
    ].forEach(k => {
      if (HUB.config[k] === undefined || HUB.config[k] === null || HUB.config[k] === '') {
        HUB.config[k] = DEFAULT_WA_CONFIG[k];
      }
    });
    HUB.config.investor_groups = { ...DEFAULT_WA_CONFIG.investor_groups, ...(HUB.config.investor_groups || {}) };

    if (!HUB.config.booking_group_id) {
      HUB.config.booking_group_id = DEFAULT_WA_CONFIG.booking_group_id;
    }
    if (!HUB.config.leads_group_id) {
      HUB.config.leads_group_id = DEFAULT_WA_CONFIG.leads_group_id;
    }
    const mergedVer = Number(HUB.config.config_client_version || 0);
    const gwCur = String(HUB.config.gateway_url || '').trim();
    const isStaleGw = !gwCur || gwCur.includes('onrender.com') || gwCur.includes('wa.uniquehavenhomesstay.com') ||
      (mergedVer < 589 && (gwCur.includes('localhost:3000') || gwCur.includes('127.0.0.1:3000'))) ||
      (HUB.config.gateway_mode !== 'local' && HUB.config.gateway_mode !== 'custom' && (gwCur.includes('localhost:3000') || gwCur.includes('127.0.0.1:3000')));
    if (isStaleGw) {
      HUB.config.gateway_url = VPS_GATEWAY_URL;
      HUB.config.gateway_mode = 'vps';
      HUB.config.config_client_version = 589;
    }
    if (!HUB.config.gateway_mode) {
      HUB.config.gateway_mode = String(HUB.config.gateway_url || '').includes('localhost:3000') ? 'local' : 'vps';
    }
    delete HUB.config.dry_run_mode;
    setLocalConfig(HUB.config);
    if (window.sb && serverCfg && (verOf(cloudCfg) < 589 || tsOf(serverCfg) > tsOf(cloudCfg))) {
      try {
        sb.from('app_settings').upsert({
          key: 'whatsapp_hub_config',
          value: JSON.stringify(stripConfigSecrets({ ...HUB.config, config_client_version: 589 })),
          updated_at: HUB.config.updated_at || new Date().toISOString()
        }, { onConflict: 'key' }).then().catch(() => {});
      } catch(e) {}
    }
    startGatewayKeepAlive();
    if (!window._invAutoSyncedOnce && typeof window.syncInvestorGroupsFromTable === 'function') {
      window._invAutoSyncedOnce = true;
      setTimeout(() => { window.syncInvestorGroupsFromTable(false).catch(() => {}); }, 1800);
    }
    if (!window._ctPhonesSyncedOnce && typeof window.syncCaretakerPhonesFromTable === 'function') {
      window._ctPhonesSyncedOnce = true;
      setTimeout(() => { window.syncCaretakerPhonesFromTable(false).catch(() => {}); }, 2200);
    }
    return HUB.config;
  }

  // ─── 24/7 Gateway Heartbeat Keeper ───
  function startGatewayKeepAlive() {
    if (window._waGatewayPingInterval) return;
    window._waGatewayPingInterval = setInterval(async () => {
      try {
        await gatewayFetch('/health', {}, { timeoutMs: 4000 });
      } catch (e) {}
    }, 4 * 60 * 1000);
  }

  // ─── Dual-Layer Logs ───
  function getLocalLogs() {
    try {
      const raw = localStorage.getItem(WA_LOCAL_LOGS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }

  function appendLocalLog(entry) {
    try {
      const list = getLocalLogs();
      list.unshift(entry);
      localStorage.setItem(WA_LOCAL_LOGS_KEY, JSON.stringify(list.slice(0, 200)));
    } catch (e) {}
  }

  async function loadLogs(limit = 100) {
    const local = getLocalLogs();
    let dbLogs = [];

    // 1. Fetch live persistent logs from active Gateway (Cloud VPS default -> Mac/Windows Local fallback)
    const logHdrs = (typeof window.getCrmBearerHeaders === 'function') ? await window.getCrmBearerHeaders() : {};
    for (const gwUrl of getGatewayCandidates()) {
      try {
        const res = await fetch(gwUrl + '/api/audit-logs', { headers: logHdrs });
        if (res.ok) {
          const d = await res.json();
          if (d.ok && Array.isArray(d.logs) && d.logs.length > 0) {
            dbLogs = d.logs;
            break;
          }
        }
      } catch (e) {}
    }

    // 2. Fetch Supabase logs if accessible
    try {
      if (window.sb) {
        const { data } = await sb.from('whatsapp_log').select('*').order('sent_at', { ascending: false }).limit(limit);
        if (data && data.length) dbLogs = dbLogs.concat(data);
      }
    } catch (e) {}

    // Merge logs deduplicating by ID or timestamp+phone
    const map = new Map();
    dbLogs.forEach(l => map.set(l.id || `${l.sent_at}_${l.phone}`, l));
    local.forEach(l => {
      const k = l.id || `${l.sent_at}_${l.phone}`;
      if (!map.has(k)) map.set(k, l);
    });

    const clearedAt = parseInt(localStorage.getItem('uhhs_wa_logs_cleared_at') || '0', 10);
    let merged = Array.from(map.values());
    if (clearedAt > 0) {
      merged = merged.filter(l => {
        const t = new Date(l.sent_at || 0).getTime();
        return t > clearedAt;
      });
    }

    HUB.logs = merged.sort((a, b) => new Date(b.sent_at || 0) - new Date(a.sent_at || 0));
    return HUB.logs;
  }

  window.clearAllWhatsAppLogs = async function() {
    if (!confirm('Are you sure you want to delete all previous message logs? This will reset the message counter to 0.')) return;
    const now = Date.now();
    localStorage.setItem(WA_LOCAL_LOGS_KEY, '[]');
    localStorage.setItem('uhhs_wa_logs_cleared_at', String(now));
    HUB.logs = [];

    const clearHdrs = (typeof window.getCrmBearerHeaders === 'function') ? await window.getCrmBearerHeaders() : {};
    for (const gwUrl of getGatewayCandidates()) {
      try {
        await fetch(gwUrl + '/api/audit-logs/clear', { method: 'POST', headers: clearHdrs });
      } catch (e) {}
    }

    const el = document.getElementById('hubBody');
    if (el && HUB.activeTab === 'log') el.innerHTML = renderLogTab();
    if (window.fsn?.toast) fsn.toast('🗑️ All previous message logs have been deleted successfully!');
  };

  // ─── Load templates ───
  const BUILTIN_TEMPLATES = [
    {
      template_name: 'guest_confirmation',
      display_name: '🎉 New Booking Confirmation (Guest)',
      auto_send: true,
      body_text: 'Hi {{1}}, welcome to Unique Haven Homes Stay! 🎉\n\nYour booking is confirmed:\n📍 Property: {{2}}\n📅 Check-in: {{3}}\n📅 Check-out: {{4}}\n\nWe\'ll send arrival details 1 hour before your check-in with WiFi and key info.\n\nFor any query: 9450055554 / 8299600709'
    },
    {
      template_name: 'booking_group_alert',
      display_name: '🚨 New Booking Alert (Booking Group)',
      auto_send: true,
      body_text: '🛎️ *NEW BOOKING CONFIRMED!*\n━━━━━━━━━━━━━━━━━━\n🏠 *Property:* {{1}}\n👤 *Guest:* {{2}}\n📅 *Check-in:* {{3}}\n📅 *Check-out:* {{4}} ({{5}} Nights)\n🏷️ *Source:* {{6}}\n💰 *Amount:* {{7}}\n━━━━━━━━━━━━━━━━━━\n_The Unique Haven Homes CRM_'
    },
    {
      template_name: 'housekeeping_checkout',
      display_name: '🧹 10:00 AM Checkout Alert (Housekeeping Group)',
      auto_send: true,
      body_text: '🧹 *TODAY\'S CHECKOUT & CLEANING ALERT*\n━━━━━━━━━━━━━━━━━━\n{{1}}\n━━━━━━━━━━━━━━━━━━\n⚡ _Please prepare rooms for incoming guests by 2:00 PM._'
    },
    {
      template_name: 'investor_report',
      display_name: '📊 Monthly Statement (Investor Group)',
      auto_send: true,
      body_text: '📊 *MONTHLY INVESTOR STATEMENT — {{1}}*\n━━━━━━━━━━━━━━━━━━\n👤 *Investor:* {{2}}\n🏠 *Property:* {{3}}\n💵 *Gross Revenue:* ₹{{4}}\n📉 *Expenses & Ops:* -₹{{5}}\n━━━━━━━━━━━━━━━━━━\n💰 *NET PAYOUT:* ₹{{6}}\n━━━━━━━━━━━━━━━━━━\n_Generated via TUHH CRM_'
    },
    {
      template_name: 'new_booking_investor',
      display_name: '💼 Investor Booking Update (Short & Private)',
      auto_send: true,
      body_text: 'Booking Update\n\nProperty: {{1}}\nBooking: {{2}}\nCheck-in: {{3}}\nCheck-out: {{4}}\nNights: {{5}}\nAmount: ₹{{6}}\n\nThe Unique Haven Homes Property Management'
    },
    {
      template_name: 'arrival_details',
      display_name: '🔑 Arrival Details & WiFi Pass',
      auto_send: true,
      body_text: 'Dear {{1}},\nWelcome to *{{2}}* ({{3}})!\nYour check-in is ready.\n\n📍 Location: https://maps.google.com\n🔑 WiFi Password: {{4}}\n🔐 Door Code / Keys: {{5}}\n\nFor any query: 9450055554 / 8299600709\n_The Unique Haven Homes_'
    },
    {
      template_name: 'checkout_reminder',
      display_name: '👋 10:00 AM Checkout Reminder (Guest)',
      auto_send: true,
      body_text: 'Good morning {{1}},\nHope you had a wonderful stay at *{{2}}*!\n\nThis is a gentle reminder that checkout is today at *11:00 AM*.\n\nFor any query: 9450055554 / 8299600709\nThank you for choosing The Unique Haven Homes!'
    }
  ];

  async function loadTemplates() {
    let dbTemplates = [];
    try {
      if (window.sb) {
        const { data } = await sb.from('whatsapp_templates').select('*');
        if (data && data.length > 0) dbTemplates = data;
      }
    } catch (e) {}

    const map = new Map();
    BUILTIN_TEMPLATES.forEach(t => map.set(t.template_name, t));
    dbTemplates.forEach(t => map.set(t.template_name, t));
    HUB.templates = Array.from(map.values());
    return HUB.templates;
  }

  // ─── Fetch scheduled messages (next 24hrs) ───
  async function fetchScheduled() {
    if (!HUB.config) return [];
    const now = new Date();
    const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const today = now.toISOString().slice(0, 10);
    const tomorrow = in24h.toISOString().slice(0, 10);

    let bookings = [];
    let checkoutBks = [];
    try {
      if (window.sb) {
        const { data: b1 } = await sb.from('guest_register')
          .select('booking_id, guest_name, phone, check_in, check_in_time, check_out, check_out_time, room_id, rooms(nickname, unit_no, property_name)')
          .gte('check_in', today)
          .lte('check_in', tomorrow)
          .neq('is_cancelled', true);
        bookings = b1 || [];

        const { data: b2 } = await sb.from('guest_register')
          .select('booking_id, guest_name, phone, check_in, check_out, check_out_time, room_id, rooms(nickname, unit_no, property_name)')
          .eq('check_out', today)
          .neq('is_cancelled', true);
        checkoutBks = b2 || [];
      }
    } catch (e) {}

    const scheduled = [];
    (checkoutBks || []).forEach(b => {
      const sendAt = new Date(today + 'T' + String(HUB.config.checkout_send_hour || 10).padStart(2, '0') + ':00:00');
      if (sendAt > now && sendAt < in24h) {
        scheduled.push({
          when: sendAt,
          template: 'checkout_reminder',
          booking: b,
          type: '👋 Guest Checkout Reminder'
        });
      }
    });

    if (checkoutBks.length > 0 && HUB.config.send_housekeeping_checkout) {
      const sendAt = new Date(today + 'T' + String(HUB.config.checkout_send_hour || 10).padStart(2, '0') + ':00:00');
      if (sendAt > now && sendAt < in24h) {
        scheduled.push({
          when: sendAt,
          template: 'housekeeping_checkout',
          booking: { guest_name: 'Housekeeping Team', room_id: 'All Checkouts' },
          type: '🧹 Housekeeping Checkout Group Alert'
        });
      }
    }

    scheduled.sort((a, b) => a.when - b.when);
    HUB.scheduled = scheduled;
    return scheduled;
  }

  // ─── GATEWAY DISPATCH ENGINE (100% Free / Baileys microservice) ───
  async function dispatchWhatsAppMessage({ to, isGroup, text, type, bookingId, guestName, checkIn, checkInTime, force }) {
    await loadConfig();

    // 1. MASTER ON/OFF CHECK
    if (HUB.config.auto_send_enabled !== true) {
      console.log('🛑 [WhatsApp Hub] Auto-send is MASTER OFF. Skipping message for:', to);
      return { ok: false, reason: 'master_off' };
    }

    // 2. GRANULAR TOGGLE CHECK
    const isBookingGroup = String(to).includes('120363425834560086') ||
                           String(to) === String(HUB.config.booking_group_id) ||
                           type === 'new_booking_group' ||
                           type === 'booking_group_alert' ||
                           (text && text.includes('BOOKING DATA'));

    if (isBookingGroup && HUB.config.send_booking_group !== true) {
      console.log('🛑 [WhatsApp Hub] Booking Group alerts are OFF. Dropping dispatch for:', to);
      return { ok: false, reason: 'subtoggle_off' };
    }

    const isInvestorGroup = type === 'new_booking_investor' ||
                            type === 'investor_report' ||
                            (text && (text.includes('Investor') || text.includes('INVESTOR')));

    if (isInvestorGroup && HUB.config.send_investor_booking !== true) {
      console.log('🛑 [WhatsApp Hub] Investor Booking alerts are OFF. Dropping dispatch for:', to);
      return { ok: false, reason: 'subtoggle_off' };
    }

    if (type === 'housekeeping_checkout' && !HUB.config.send_housekeeping_checkout) {
      console.log('🛑 [WhatsApp Hub] Housekeeping Checkout alerts are OFF.');
      return { ok: false, reason: 'subtoggle_off' };
    }
    if (type === 'investor_report' && !HUB.config.send_investor_reports) {
      console.log('🛑 [WhatsApp Hub] Investor Group monthly reports are OFF.');
      return { ok: false, reason: 'subtoggle_off' };
    }
    // STRICT GUEST PASS TOGGLE GUARD:
    // If recipient is a private user/guest (not a group) and not an explicit manual test/send:
    if ((type === 'guest_welcome' || (!isGroup && type !== 'direct_test' && type !== 'guest_pass_manual')) && HUB.config.send_welcome !== true) {
      console.log('🛑 [WhatsApp Hub] Guest Booking Pass automation is OFF. Blocking automated message to guest phone:', to);
      return { ok: false, reason: 'guest_pass_disabled' };
    }
    if (type === 'checkout_reminder' && !HUB.config.send_checkout) {
      return { ok: false, reason: 'subtoggle_off' };
    }

    if (!to) {
      console.warn('⚠️ [WhatsApp Hub] Missing recipient / group ID.');
      return { ok: false, reason: 'missing_recipient' };
    }

    if (!text || !String(text).trim()) {
      console.warn('⚠️ [WhatsApp Hub] Refusing to send empty message:', { to, type, bookingId });
      return { ok: false, reason: 'empty_message_blocked' };
    }

    let targetPhone = String(to).trim();
    if (!isGroup) {
      if (typeof window.toWhatsAppPhone === 'function') {
        targetPhone = window.toWhatsAppPhone(targetPhone) || targetPhone.replace(/\D/g, '');
      } else {
        const digitsOnly = targetPhone.replace(/\D/g, '');
        if (digitsOnly.length === 10) targetPhone = '91' + digitsOnly;
        else if (digitsOnly.length > 10) targetPhone = digitsOnly;
      }
    }

    const logEntry = {
      id: 'walog_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      booking_id: bookingId || null,
      guest_name: guestName || (isGroup ? 'WhatsApp Group' : 'Recipient'),
      phone: targetPhone,
      template_name: type,
      message_preview: (text || '').substring(0, 500),
      triggered_by: 'auto',
      status: 'pending',
      sent_at: new Date().toISOString()
    };

    const toDbLogRow = (entry) => {
      if (!entry || typeof entry !== 'object') return entry;
      const { gateway_used: _gw, ...dbRow } = entry;
      return dbRow;
    };

    // 3. LIVE SEND TO META CLOUD API OR RENDER / BAILEYS GATEWAY
    if (HUB.config.gateway_type === 'meta_cloud_api') {
      try {
        let metaRes = null;
        if (HUB.config.meta_phone_number_id && HUB.config.meta_access_token) {
          const metaUrl = `https://graph.facebook.com/v21.0/${HUB.config.meta_phone_number_id}/messages`;
          const res = await fetch(metaUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${HUB.config.meta_access_token}`
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              recipient_type: 'individual',
              to: targetPhone,
              type: 'text',
              text: { preview_url: true, body: text }
            })
          });
          metaRes = await res.json();
          if (metaRes.error) throw new Error(metaRes.error.message || 'Meta Cloud API error');
        } else {
          const gwMeta = await gatewayFetch('/api/whatsapp/send-meta', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ to: targetPhone, message: text })
          }, { timeoutMs: 12000 });
          metaRes = gwMeta?.data?.result || gwMeta?.data;
        }

        logEntry.status = 'sent';
        logEntry.api_response = metaRes;
        appendLocalLog(logEntry);
        try { if (window.sb) await sb.from('whatsapp_log').insert(toDbLogRow(logEntry)); } catch (e) {}

        console.log('✅ [WhatsApp Hub Meta API] Dispatched to:', targetPhone);
        if (window.fsn) fsn.success('Official WhatsApp Sent', `Delivered via Meta API to ${targetPhone}`);
        return { ok: true, data: metaRes };
      } catch (err) {
        logEntry.status = 'failed';
        logEntry.error_message = err.message;
        appendLocalLog(logEntry);
        try { if (window.sb) await sb.from('whatsapp_log').insert(toDbLogRow(logEntry)); } catch (e) {}
        console.warn('❌ [WhatsApp Hub Meta API] Failed:', err.message);
        if (window.fsn) fsn.error('Meta API Error', err.message);
        return { ok: false, error: err.message };
      }
    }

    // Dual-gateway resolution: Cloud VPS (Default) -> Mac/Windows Local (Automatic Fallback)
    let lastError = null;
    const sendHdrs = (typeof window.getCrmBearerHeaders === 'function')
      ? await window.getCrmBearerHeaders({ 'Content-Type': 'application/json' })
      : { 'Content-Type': 'application/json' };
    for (const gwUrl of getGatewayCandidates()) {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 12000) : null;
      try {
        const endpoint = gwUrl + '/send-message';
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: sendHdrs,
          signal: ctrl ? ctrl.signal : undefined,
          body: JSON.stringify({
            to: targetPhone,
            message: text,
            isGroup: !!isGroup,
            type: type || 'direct_message',
            bookingId: bookingId || null,
            guestName: guestName || null,
            checkIn: checkIn || null,
            checkInTime: checkInTime || null,
            force: !!force,
            includeLogo: !isGroup && (type === 'guest_welcome' || type === 'guest_confirmation' || type === 'guest_pass_manual')
          })
        });
        if (timer) clearTimeout(timer);
        if (!res.ok) {
          lastError = new Error('Gateway HTTP ' + res.status + ' (' + gwUrl + ')');
          continue;
        }
        const data = await res.json();
        if (data.ok) {
          HUB.activeGatewayUrl = gwUrl;
          logEntry.status = 'sent';
          logEntry.gateway_used = gwUrl;
          logEntry.api_response = data;
          appendLocalLog(logEntry);
          try { if (window.sb) await sb.from('whatsapp_log').insert(toDbLogRow(logEntry)); } catch (e) {}

          console.log(`✅ [WhatsApp Hub via ${gwUrl}] Dispatched successfully to:`, targetPhone);
          if (window.fsn) fsn.success('WhatsApp Sent', `Delivered to ${targetPhone} (${formatGatewayBadgeText(gwUrl)})`);
          return { ok: true, data };
        } else {
          lastError = new Error(data.error || 'Gateway returned status ' + res.status);
        }
      } catch (err) {
        lastError = err;
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    logEntry.status = 'failed';
    logEntry.error_message = lastError ? lastError.message : 'All gateways unreachable';
    appendLocalLog(logEntry);
    try { if (window.sb) await sb.from('whatsapp_log').insert(toDbLogRow(logEntry)); } catch (e) {}

    console.warn('❌ [WhatsApp Hub] All gateways failed:', lastError?.message);
    if (window.fsn) fsn.warn('WhatsApp Gateway Notice', `Could not reach WhatsApp Gateway. Error: ${lastError?.message}`);
    return { ok: false, error: lastError?.message };
  }

  // ─── GLOBAL AUTOMATION TRIGGERS ───

  window._dispatchedGroupAlerts = window._dispatchedGroupAlerts || new Set();

  // A. Trigger New Booking Alert to Booking Group (📒Booking Data)
  window.triggerBookingGroupAlert = async function(b) {
    if (!b) return;
    const vst = String(b.verification_status || '').trim().toLowerCase();
    if (b.is_cancelled || vst === 'rejected' || vst === 'pending' || vst === 'phone_verified') {
      return;
    }
    const gChk = String(b.guest_name || '');
    const idChk = String(b.booking_id || '');
    if (b.is_blocked || idChk.startsWith('BLK_') || /blocked/i.test(b.booking_mode || '') || /blocked/i.test(gChk) || gChk.includes('🔒')) {
      return;
    }
    if (b.booking_id && window._dispatchedGroupAlerts.has(b.booking_id)) {
      console.log('ℹ️ Booking group alert already dispatched for:', b.booking_id);
      return;
    }

    // Defer Booking Data Group alert until 4-5 hours before check-in (e.g. ~9:30 AM for 2:00 PM check-in)
    try {
      const ciDate = String(b.check_in || '').slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(ciDate)) {
        const tm = String(b.check_in_time || '14:00').trim().match(/^(\d{1,2}):(\d{2})/);
        const hh = tm ? Math.min(23, Math.max(0, parseInt(tm[1], 10))) : 14;
        const mm = tm ? Math.min(59, Math.max(0, parseInt(tm[2], 10))) : 0;
        const ciMs = Date.parse(`${ciDate}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00+05:30`);
        if (Number.isFinite(ciMs)) {
          const hoursUntilCheckin = (ciMs - Date.now()) / 3600000;
          if (hoursUntilCheckin > 5) {
            console.log(`⏳ [WhatsApp Hub] Booking ${b.booking_id} check-in is ${hoursUntilCheckin.toFixed(1)}h away — deferred Booking Data Group alert until 4-5 hrs before check-in.`);
            return { ok: true, deferred: true, reason: 'deferred_until_pre_checkin_4_5h' };
          }
        }
      }
    } catch (e) {}

    await loadConfig();

    if (HUB.config.auto_send_enabled !== true) {
      console.log('ℹ️ Master automation is PAUSED in WhatsApp Hub.');
      return;
    }
    if (HUB.config.send_booking_group !== true) {
      console.log('ℹ️ Booking group alert toggle is OFF in WhatsApp Hub (must be explicitly true). Skipping.');
      return;
    }

    const groupId = HUB.config.booking_group_id || '120363425834560086@g.us';
    if (!groupId) {
      console.log('ℹ️ Booking group ID not configured in Settings.');
      return;
    }

    if (b.booking_id) window._dispatchedGroupAlerts.add(b.booking_id);

    let rm = b.rooms || null;
    if (!rm && b.room_id) {
      const cacheList = [].concat(window._allRoomsCache || [], window._globalRoomsList || [], window._roomsCache || []);
      rm = cacheList.find(r => r && r.room_id === b.room_id) || null;
      if (!rm && window.sb) {
        try {
          const { data: dbRm } = await window.sb.from('rooms')
            .select('room_id,unit_no,nickname,property_name,rent_per_night')
            .eq('room_id', b.room_id).maybeSingle();
          if (dbRm) rm = dbRm;
        } catch (e) {}
      }
    }
    const rawNick = (rm?.nickname || b.room_name || b.room_id || 'Apartment').replace(/\s*\(₹\s*[\d,]+\/night\)/gi, '').trim();
    const unit = (rm?.unit_no || '').trim();
    const needsUnit = unit && !rawNick.toLowerCase().includes(unit.toLowerCase());
    const rentNum = Number(rm?.rent_per_night || 0);
    const rateTag = rentNum > 0 ? ` (₹${rentNum}/night)` : '';
    const roomName = `${rawNick}${needsUnit ? ' (' + unit + ')' : ''}${rateTag}`;

    const guest = b.guest_name || 'Guest';
    const phone = b.phone || '-';
    const isSameDay = Boolean(b.check_in && b.check_out && String(b.check_in).slice(0, 10) === String(b.check_out).slice(0, 10));
    const nights = (b.check_in && b.check_out && window.calcNights) ? calcNights(b.check_in, b.check_out) : 1;
    const durationText = isSameDay
      ? `Same-Day Stay (${b.check_in_time || '14:00'} - ${b.check_out_time || '11:00'})`
      : `${Math.max(1, nights)} Night${nights > 1 ? 's' : ''}`;
    const tot = Number(b.total_amount || 0);
    let adv = Number(b.advance);
    if (!Number.isFinite(adv)) {
      adv = 0;
      if (b.booking_id && window.sb) {
        try {
          const { data: pays } = await window.sb.from('payment_history')
            .select('amount, verification_status')
            .eq('booking_id', b.booking_id)
            .neq('verification_status', 'rejected');
          adv = (pays || []).reduce((sum, p) => sum + Number(p.amount || 0), 0);
        } catch (e) {}
      }
    }
    const due = Math.max(0, tot - adv);

    const fmtD = (dt) => {
      if (!dt) return '';
      try {
        const s = /^\d{4}-\d{2}-\d{2}$/.test(String(dt).trim()) ? String(dt).trim() + 'T00:00:00' : dt;
        return new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
      }
      catch(e) { return dt; }
    };

    const text =
      `🛎️ *NEW BOOKING CONFIRMED — 📒BOOKING DATA*\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `🏠 *Property:* ${roomName}\n` +
      `👤 *Guest:* ${guest}\n` +
      `📞 *Phone:* ${phone}\n` +
      `📅 *Check-in:* ${fmtD(b.check_in)} (${b.check_in_time || '14:00'})\n` +
      `📅 *Check-out:* ${fmtD(b.check_out)} (${b.check_out_time || '11:00'})\n` +
      `🌙 *Duration:* ${durationText}\n` +
      `💰 *Total:* ₹${tot.toLocaleString('en-IN')} | Paid: ₹${adv.toLocaleString('en-IN')} | Due: ₹${due.toLocaleString('en-IN')}\n` +
      `🌐 *Source:* ${b.booking_mode || 'Offline'}\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `Caretaker: Please prepare property.`;

    return await dispatchWhatsAppMessage({
      to: groupId,
      isGroup: true,
      text: text,
      type: 'new_booking_group',
      bookingId: b.booking_id,
      guestName: guest,
      checkIn: b.check_in,
      checkInTime: b.check_in_time || '14:00'
    });
  };

  window._dispatchedInvestorAlerts = window._dispatchedInvestorAlerts || new Set();

  function normalizeGroupTargets(raw) {
    if (!raw || raw === 'disabled' || raw === 'off' || raw === false) return [];
    const arr = Array.isArray(raw) ? raw : String(raw).split(',');
    const out = [];
    const seen = new Set();
    for (const item of arr) {
      const t = String(item || '').trim();
      if (!t || t === 'disabled' || t === 'off' || t === 'false') continue;
      if (!seen.has(t)) {
        seen.add(t);
        out.push(t);
      }
    }
    return out;
  }

  function resolveInvestorTargets(groupMap, roomId, roomNickname, whatsappGroupName, roomName) {
    const map = groupMap || {};
    const directVal = map[roomId];
    if (directVal === 'disabled' || directVal === 'off' || directVal === false || directVal === '') {
      return { disabled: true, targets: [] };
    }
    let raw = directVal;
    if (!raw || normalizeGroupTargets(raw).length === 0) {
      raw = map[roomNickname] || map[whatsappGroupName];
    }
    if (!raw || normalizeGroupTargets(raw).length === 0) {
      for (const [key, gid] of Object.entries(map)) {
        if (key && ((roomName && roomName.toLowerCase().includes(key.toLowerCase())) ||
                    (roomNickname && roomNickname.toLowerCase().includes(key.toLowerCase())) ||
                    (roomId && roomId.toLowerCase() === key.toLowerCase()))) {
          raw = gid;
          break;
        }
      }
    }
    if (raw === 'disabled' || raw === 'off' || raw === false || raw === '') {
      return { disabled: true, targets: [] };
    }
    return { disabled: false, targets: normalizeGroupTargets(raw) };
  }

  function matchInvestorToWhatsAppGroups(investorName, investorPhone, waGroups) {
    const cleanStr = (s) => String(s || '')
      .toLowerCase()
      .replace(/^(tuhh|uhhs)\s*[—\-–:]\s*/i, '')
      .replace(/\b(mr|mrs|ms|dr|sahab|sb|bhai|bhaijaan|group|ji)\b/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
    const invClean = cleanStr(investorName);
    const invTokens = invClean.split(/\s+/).filter(t => t.length >= 3);
    const ownerPhones = new Set(['9450055554', '8299600709', '9454470872', '9194109911']);
    const invDigits = String(investorPhone || '').replace(/\D/g, '').slice(-10);

    const invGroupsOnly = (waGroups || []).filter(g => /^(tuhh|uhhs)\s*[—\-–]/i.test(g.subject || ''));
    const pool = invGroupsOnly.length ? invGroupsOnly : (waGroups || []);

    let bestScore = 0;
    let bestGroup = null;
    for (const g of pool) {
      const subjClean = cleanStr(g.subject);
      const subjTokens = subjClean.split(/\s+/).filter(t => t.length >= 2);
      let score = 0;
      if (invClean && subjClean === invClean) score += 100;
      else if (invClean && (subjClean.includes(invClean) || invClean.includes(subjClean))) score += 60;
      for (const tok of invTokens) {
        if (subjTokens.includes(tok)) score += 25;
        else if (subjClean.includes(tok)) score += 12;
      }
      // Prefer exact dedicated group over shared "Afzal & Hazi" if single token vs multi-token
      if (score > 0 && subjTokens.length === invTokens.length) score += 10;
      if (invDigits.length === 10 && !ownerPhones.has(invDigits) && Array.isArray(g.participants)) {
        const hasMember = g.participants.some(p => String(p.phone || '').slice(-10) === invDigits);
        if (hasMember) score += 45;
      }
      if (score > bestScore) {
        bestScore = score;
        bestGroup = g;
      }
    }
    return bestScore >= 20 ? bestGroup : null;
  }

  window.syncInvestorGroupsFromTable = async function(showToast = false) {
    try {
      const client = window.sb || window.supabaseClient;
      if (!client || !client.auth) return { ok: false, reason: 'no_supabase' };
      const { data: sessData } = await client.auth.getSession();
      if (!sessData || !sessData.session) return { ok: false, reason: 'not_authenticated' };

      if (typeof window.ensureTargetInvestorLinks === 'function') {
        await window.ensureTargetInvestorLinks();
      }

      const [invRes, linkRes, roomRes, grpRes] = await Promise.all([
        client.from('investors').select('investor_id, name, phone'),
        client.from('investor_properties').select('investor_id, room_id, share_percent, is_active'),
        client.from('rooms').select('room_id, unit_no, nickname, property_name, whatsapp_group_name').order('room_id'),
        gatewayFetch('/groups?participants=1', {}, { timeoutMs: 4500 }).then(r => r.data).catch(() => ({ ok: false, groups: [] }))
      ]);

      if (invRes.error || linkRes.error) {
        return { ok: false, reason: invRes.error?.message || linkRes.error?.message || 'query_failed' };
      }

      const invById = {};
      (invRes.data || []).forEach(i => { invById[i.investor_id] = i; });
      const waGroups = grpRes?.groups || [];
      const groupById = {};
      waGroups.forEach(g => { groupById[g.id] = g; });

      const activeLinksByRoom = {};
      (linkRes.data || []).forEach(l => {
        if (l.is_active === false) return;
        if (!activeLinksByRoom[l.room_id]) activeLinksByRoom[l.room_id] = [];
        activeLinksByRoom[l.room_id].push(l);
      });

      HUB.config = HUB.config || { ...DEFAULT_WA_CONFIG };
      HUB.config.investor_groups = HUB.config.investor_groups || {};
      const syncPreview = [];

      const OWNERS_GROUP_ID = '120363427551867491@g.us';
      for (const r of (roomRes.data || [])) {
        const isOwnersRoom = DEFAULT_WA_CONFIG.investor_groups[r.room_id] === OWNERS_GROUP_ID || /owners group/i.test(r.whatsapp_group_name || '');
        const links = activeLinksByRoom[r.room_id] || [];
        const matchedGroupIds = [];
        const invDetails = [];

        for (const l of links) {
          const inv = invById[l.investor_id];
          if (!inv) continue;
          const matched = isOwnersRoom
            ? { id: OWNERS_GROUP_ID, subject: groupById[OWNERS_GROUP_ID]?.subject || 'TUHH Owners Group' }
            : matchInvestorToWhatsAppGroups(inv.name, inv.phone, waGroups);
          if (matched && !matchedGroupIds.includes(matched.id)) {
            matchedGroupIds.push(matched.id);
          }
          invDetails.push({
            investor_id: l.investor_id,
            name: inv.name,
            share_percent: l.share_percent || 0,
            groupId: matched?.id || null,
            groupSubject: matched?.subject || null
          });
        }

        // Preserve TUHH Owners Group for owner rooms; never let Firoz personal group overwrite Owners Group
        const curVal = HUB.config.investor_groups[r.room_id];
        const isDisabled = (curVal === 'disabled' || curVal === 'off' || curVal === false);
        if (!isDisabled) {
          if (isOwnersRoom) {
            HUB.config.investor_groups[r.room_id] = OWNERS_GROUP_ID;
            if (r.nickname) HUB.config.investor_groups[r.nickname] = OWNERS_GROUP_ID;
          } else if (matchedGroupIds.length > 0) {
            HUB.config.investor_groups[r.room_id] = matchedGroupIds.length === 1 ? matchedGroupIds[0] : matchedGroupIds;
            if (r.nickname) {
              HUB.config.investor_groups[r.nickname] = HUB.config.investor_groups[r.room_id];
            }
          }
        }

        const effectiveTargets = isDisabled ? [] : (isOwnersRoom ? [OWNERS_GROUP_ID] : (matchedGroupIds.length ? matchedGroupIds : normalizeGroupTargets(curVal)));
        syncPreview.push({
          room_id: r.room_id,
          nickname: r.nickname || r.property_name || r.room_id,
          unit_no: r.unit_no || '',
          disabled: isDisabled,
          investors: invDetails,
          groups: effectiveTargets.map(gid => ({ id: gid, subject: groupById[gid]?.subject || r.whatsapp_group_name || gid }))
        });
      }

      const prevInvStr = JSON.stringify({ g: HUB.config.investor_groups || {}, s: HUB.config.investor_table_sync || [] });
      HUB.config.investor_table_sync = syncPreview;
      const nextInvStr = JSON.stringify({ g: HUB.config.investor_groups || {}, s: HUB.config.investor_table_sync || [] });
      if (prevInvStr !== nextInvStr) {
        await saveCloudAndLocalConfig(HUB.config);
      }

      const el = document.getElementById('hubBody');
      if (el && HUB.activeTab === 'settings') el.innerHTML = renderSettingsTab();
      if (showToast && window.fsn?.toast) {
        const linkedProps = syncPreview.filter(x => x.investors.length > 0).length;
        fsn.toast(`🔄 Synced ${linkedProps} properties from Investor Table!`);
      }
      return { ok: true, count: syncPreview.length, preview: syncPreview };
    } catch (err) {
      console.warn('syncInvestorGroupsFromTable error:', err);
      return { ok: false, reason: err.message };
    }
  };

  // A1. Trigger New Booking Alert to Dedicated Property Investor Group(s)
  window.triggerInvestorBookingAlert = async function(b) {
    if (!b) return;
    const bidStr = String(b.booking_id || '');
    const gnameStr = String(b.guest_name || '');
    const vst = String(b.verification_status || '').trim().toLowerCase();
    if (bidStr.startsWith('BLK_') || b.booking_mode === 'Offline-Blocked' || /blocked/i.test(gnameStr) || gnameStr.includes('🔒') || b.is_cancelled || vst === 'rejected' || vst === 'pending' || vst === 'phone_verified' || b.is_review_booking || b.show_to_investor === false) {
      return;
    }
    try {
      const istToday = window.getHotelToday ? window.getHotelToday() : new Date(Date.now() - 11 * 3600 * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      const ciOnly = String(b.check_in || '').slice(0, 10);
      if (ciOnly && istToday && ciOnly < istToday) {
        return; // Never send investor alerts for past/backdated bookings
      }
    } catch (e) {}
    await loadConfig();

    if (HUB.config.auto_send_enabled !== true) {
      console.log('ℹ️ Master automation is PAUSED in WhatsApp Hub.');
      return;
    }
    if (HUB.config.send_investor_booking !== true) {
      console.log('ℹ️ Investor booking alert toggle is OFF in WhatsApp Hub (must be explicitly true). Skipping.');
      return;
    }

    const roomId = b.room_id || '';
    let roomNickname = b.rooms?.nickname || '';
    let unitNo = b.rooms?.unit_no || '';

    // Check cached rooms / properties if unit_no or nickname missing
    if ((!roomNickname || !unitNo) && window.UHHS_PROPERTIES) {
      const p = window.UHHS_PROPERTIES.find(x => x.unit_no === roomId || (x.nickname && (b.room_name || '').includes(x.nickname)));
      if (p) {
        if (!roomNickname) roomNickname = p.nickname;
        if (!unitNo) unitNo = p.unit_no;
      }
    }

    let propDisplay = '';
    if (roomNickname && unitNo) {
      propDisplay = roomNickname.toLowerCase().includes(unitNo.toLowerCase()) ? roomNickname : `${roomNickname} (${unitNo})`;
    } else if (b.room_name) {
      propDisplay = b.room_name;
    } else if (roomNickname) {
      propDisplay = roomNickname;
    } else {
      propDisplay = roomId || 'Property';
    }

    const groupMap = HUB.config.investor_groups || {};
    const resolved = resolveInvestorTargets(groupMap, roomId, roomNickname, b.rooms?.whatsapp_group_name, b.room_name);

    if (resolved.disabled) {
      console.log('ℹ️ Investor alerts explicitly DISABLED by user for property:', propDisplay);
      return { ok: false, reason: 'disabled_for_this_property' };
    }

    if (!resolved.targets.length) {
      console.warn('⚠️ No Investor Group mapped for property:', roomId, propDisplay);
      return { ok: false, reason: 'no_investor_group_mapped' };
    }

    const pendingTargets = resolved.targets.filter(t => !b.booking_id || !window._dispatchedInvestorAlerts.has(`${b.booking_id}::${t}`));
    if (!pendingTargets.length) {
      console.log('ℹ️ Investor booking alert already dispatched for:', b.booking_id);
      return;
    }

    const nights = (b.check_in && b.check_out && window.calcNights) ? calcNights(b.check_in, b.check_out) : 1;
    const tot = b.total_amount || 0;

    const fmtD = (dt) => {
      if (!dt) return '';
      try {
        const parts = String(dt).split('-');
        if (parts.length === 3) {
          const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
          const yr = parts[0];
          const m = months[parseInt(parts[1], 10) - 1] || parts[1];
          const d = parseInt(parts[2], 10);
          return `${d} ${m} ${yr}`;
        }
        const dtObj = new Date(dt);
        return dtObj.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      } catch(e) { return dt; }
    };

    const ciDate = fmtD(b.check_in);
    const coDate = fmtD(b.check_out);
    const todayLabel = window.getHotelTodayLabel ? window.getHotelTodayLabel() : new Date(Date.now() - 11 * 3600 * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

    const guestName = (b.guest_name || 'Guest').trim();
    const text =
`📌 *Booking Update (${todayLabel})*
🏠 *Property:* ${propDisplay}
👤 *Guest Name:* ${guestName}
📅 *Check-in Date:* ${ciDate}
📅 *Check-out Date:* ${coDate} (${nights}N)
💰 *Total Booking Amount:* ₹${tot.toLocaleString('en-IN')}

_The Unique Haven Homes_`;

    let lastRes = null;
    for (const target of pendingTargets) {
      if (b.booking_id) window._dispatchedInvestorAlerts.add(`${b.booking_id}::${target}`);
      lastRes = await dispatchWhatsAppMessage({
        to: target,
        isGroup: String(target).includes('@g.us'),
        text: text,
        type: 'new_booking_investor',
        bookingId: b.booking_id,
        guestName: 'Investor Alert'
      });
    }
    return lastRes;
  };

  window._dispatchedBkPasses = window._dispatchedBkPasses || new Set();

  // A2. Trigger Direct Booking Confirmation Pass to Guest Mobile
  window.triggerGuestBookingPass = async function(b) {
    console.log('📱 [triggerGuestBookingPass] Invoked with booking payload:', b);
    if (!b || !b.phone) {
      console.warn('⚠️ [triggerGuestBookingPass] Missing booking object or phone:', b);
      return;
    }
    const vst = String(b.verification_status || '').trim().toLowerCase();
    if (b.is_cancelled || vst === 'rejected' || vst === 'pending' || vst === 'phone_verified') {
      console.log('⏸️ [triggerGuestBookingPass] Skipped unapproved/cancelled booking:', b.booking_id, vst);
      return;
    }
    const gChk = String(b.guest_name || '');
    const idChk = String(b.booking_id || '');
    if (b.is_blocked || idChk.startsWith('BLK_') || /blocked/i.test(b.booking_mode || '') || /blocked/i.test(gChk) || gChk.includes('🔒')) {
      return;
    }
    if (b.booking_id && window._dispatchedBkPasses.has(b.booking_id)) {
      console.log('ℹ️ Guest booking pass already dispatched for:', b.booking_id);
      return;
    }
    if (b.booking_id) window._dispatchedBkPasses.add(b.booking_id);

    await loadConfig();
    if (HUB.config.auto_send_enabled !== true) {
      if (b.booking_id) window._dispatchedBkPasses.delete(b.booking_id);
      console.log('ℹ️ Master automation is PAUSED in WhatsApp Hub. Skipping guest pass.');
      return;
    }
    if (HUB.config.send_welcome !== true) {
      if (b.booking_id) window._dispatchedBkPasses.delete(b.booking_id);
      console.log('ℹ️ Guest booking pass toggle is OFF in WhatsApp Hub (must be explicitly true). Skipping.');
      return;
    }

    let text = '';
    if (typeof window.buildMessageData === 'function' && typeof window.tplConfirmation === 'function' && b.booking_id) {
      try {
        const d = await window.buildMessageData(b.booking_id);
        if (d) text = window.tplConfirmation(d);
      } catch(e) { console.warn('buildMessageData fallback:', e); }
    }

    if (!text) {
      let rm = b.rooms || null;
      if (!rm && b.room_id && window.sb) {
        try {
          const { data: dbRm } = await window.sb.from('rooms')
            .select('room_id,unit_no,floor,nickname,property_name,address,map_link,caretaker_name,caretaker_phone,lock_type,key_number,wifi_password')
            .eq('room_id', b.room_id).maybeSingle();
          if (dbRm) rm = dbRm;
        } catch(e) {}
      }

      let mapLink = rm?.map_link || b.map_link || '';
      if (!mapLink) {
        const rid = ((b.room_id || '') + ' ' + (b.room_name || '') + ' ' + (rm?.nickname || '')).toUpperCase();
        if (rid.includes('VIL-102') || rid.includes('WHITE HOUSE') || rid.includes('ROYAL WHITE')) {
          mapLink = 'https://maps.app.goo.gl/oHSaUjbBXr5Qaxc47';
        } else if (rid.includes('VIL-101') || rid.includes('GRAND VILLA') || rid.includes('KHARGAPUR')) {
          mapLink = 'https://maps.app.goo.gl/aX1bimVPmSDapdk67';
        } else if (rid.includes('LUL-402') || rid.includes('CELEBRITY')) {
          mapLink = 'https://maps.app.goo.gl/Sev89di4cKGBuR289';
        } else if (rid.includes('VIL-106') || rid.includes('VIL-107') || rid.includes('VIL-108') || rid.includes('LUL-101') || rid.includes('MADHAV') || rid.includes('VELVET') || rid.includes('GREEN FOREST') || rid.includes('PINK PARADISE') || rid.includes('LUXE')) {
          mapLink = 'https://maps.app.goo.gl/Fd3KmnT9PLYrRtTX9';
        } else if (rid.includes('VIL-103') || rid.includes('VIL-104') || rid.includes('VIL-105') || rid.includes('VISHESH') || rid.includes('PINK HOUSE') || rid.includes('GREEN HOUSE') || rid.includes('YELLOW HOUSE')) {
          mapLink = 'https://maps.app.goo.gl/hCYdm2zNrfsK7yN78';
        } else {
          mapLink = 'https://maps.app.goo.gl/7ULuctS1cwQSUFdW7';
        }
      }

      const propName = rm?.nickname || b.room_name || b.room_id || 'Apartment';
      const flatNo = rm?.unit_no || b.room_id || '-';
      const floorStr = (rm?.floor && !String(flatNo).toLowerCase().includes('floor')) ? ` (${rm.floor} floor)` : '';
      const addr = rm?.address || 'Vikalp Khand, Gomti Nagar, Lucknow';
      const mapStr = mapLink ? `\nMap: ${mapLink}` : '';
      const isWhiteHouse = String(b.room_id || '').toUpperCase() === 'VIL-102' || propName.toLowerCase().includes('white house');
      const ctName = isWhiteHouse ? 'Kanchan' : (rm?.caretaker_name || 'Arman & Shuaib');
      const ctPhone = isWhiteHouse ? '7398004157 / 7307298408' : (rm?.caretaker_phone || '8467080284 / 8957725081');
      const ctLabel = (ctName.includes('&') || ctPhone.includes('/')) ? 'Caretakers' : 'Caretaker';
      const keyNo = rm?.key_number || 'With Caretaker';
      const lockType = rm?.lock_type ? ` (${String(rm.lock_type).includes('Lock') ? rm.lock_type : rm.lock_type + ' Lock'})` : ' (Physical Lock)';
      const wifiPass = rm?.wifi_password || 'Airbnb.in1';
      const guest = b.guest_name || 'Guest';
      const fmtD = (dt) => {
        if (!dt) return '';
        try {
          const s = /^\d{4}-\d{2}-\d{2}$/.test(String(dt).trim()) ? String(dt).trim() + 'T00:00:00' : dt;
          return new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
        }
        catch(e) { return dt; }
      };

      text =
        `*THE UNIQUE HAVEN HOMES*\n` +
        `Namaste ${guest} ji,\n` +
        `Booking ke liye dhanyawad, aapki stay details neeche hain:\n\n` +
        `Property: ${propName}\n` +
        `Flat: ${flatNo}${floorStr}\n` +
        `Address: ${addr}${mapStr}\n\n` +
        `Check-in: ${fmtD(b.check_in)} at ${b.check_in_time || '14:00'}\n` +
        `Check-out: ${fmtD(b.check_out)} at ${b.check_out_time || '11:00'}\n\n` +
        `Manager: Praveen Singh (9194109911) - 10 AM to 09 PM\n` +
        `${ctLabel}: ${ctName} (${ctPhone})\n\n` +
        `Key / Lock: ${keyNo}${lockType}\n` +
        `WiFi Password: ${wifiPass}\n\n` +
        `Quick Rules:\n` +
        `- Check-in ke time Govt ID zaroori rahegi\n` +
        `- Raat 11 PM ke baad loud music allow nahi hai\n` +
        `- Early check-in / late check-out availability par depend karta hai\n` +
        `- Shanti banaye rakhein, koi party ya shor-sharaba allow nahi hai\n\n` +
        `Kisi bhi help ke liye message ya call kar sakte hain:\n` +
        `Mr Shahansha: 9450055554\n` +
        `Mr Firoz Khan: 8299600709\n` +
        `Website: https://uniquehavenhomesstay.com`;
    }

    console.log('📤 [triggerGuestBookingPass] Dispatching pass to:', b.phone);
    const res = await dispatchWhatsAppMessage({
      to: b.phone,
      isGroup: false,
      text: text,
      type: 'guest_welcome',
      bookingId: b.booking_id,
      guestName: b.guest_name || 'Guest'
    });
    console.log('📬 [triggerGuestBookingPass] Result:', res);
    if (res && res.ok && b.booking_id) {
      window._dispatchedBkPasses.add(b.booking_id);
    } else if (b.booking_id) {
      window._dispatchedBkPasses.delete(b.booking_id);
    }
    return res;
  };

  // B. Trigger Housekeeping Checkout Alert to Staff Group
  window.triggerHousekeepingCheckoutAlert = async function() {
    await loadConfig();
    const groupId = HUB.config.housekeeping_group_id;
    if (!groupId) return;

    const today = new Date().toISOString().slice(0, 10);
    let checkoutBks = [];
    try {
      const { data } = await sb.from('guest_register')
        .select('booking_id, guest_name, check_out, room_id, rooms(nickname, unit_no)')
        .eq('check_out', today)
        .neq('is_cancelled', true);
      checkoutBks = data || [];
    } catch (e) {}

    if (checkoutBks.length === 0) return;

    const list = checkoutBks.map((b, i) => {
      const room = b.rooms?.nickname || b.rooms?.unit_no || b.room_id;
      return `${i + 1}. 🚪 *${room}* (Guest: ${b.guest_name || 'Guest'}) — Checkout at 11:00 AM`;
    }).join('\n');

    const text =
      `🧹 *TODAY'S CHECKOUT & CLEANING ALERT*\n` +
      `📅 *Date:* ${today}\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `${list}\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `⚡ _Please prepare rooms for incoming guests by 2:00 PM._`;

    return await dispatchWhatsAppMessage({
      to: groupId,
      isGroup: true,
      text: text,
      type: 'housekeeping_checkout',
      bookingId: 'checkout_' + today,
      guestName: 'Housekeeping Staff'
    });
  };

  // C. Trigger Investor Statement to Investor Group
  window.triggerInvestorGroupAlert = async function(invName, propName, roomId, monthStr, gross, expenses, netPayout) {
    await loadConfig();
    const groupMap = HUB.config.investor_groups || {};
    const target = groupMap[roomId] || groupMap[propName] || groupMap[invName];
    if (!target) {
      if (window.fsn) fsn.warn('No Group Mapped', `Please map a WhatsApp Group ID for ${propName} in Settings.`);
      return { ok: false, error: 'no_group_mapped' };
    }

    const text =
      `📊 *MONTHLY INVESTOR STATEMENT — ${monthStr}*\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `👤 *Investor:* ${invName}\n` +
      `🏠 *Property:* ${propName}\n` +
      `💵 *Gross Revenue:* ₹${Number(gross || 0).toLocaleString('en-IN')}\n` +
      `📉 *Expenses & Ops:* -₹${Number(expenses || 0).toLocaleString('en-IN')}\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `💰 *NET PAYOUT:* ₹${Number(netPayout || 0).toLocaleString('en-IN')}\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `_Generated via The Unique Haven Homes CRM_`;

    return await dispatchWhatsAppMessage({
      to: target,
      isGroup: true,
      text: text,
      type: 'investor_report',
      bookingId: 'inv_' + roomId + '_' + monthStr,
      guestName: invName
    });
  };

  // ─── Test Gateway Connection Helper ───
  window.testWhatsAppGateway = async function() {
    const btn = document.getElementById('testGatewayBtn');
    if (btn) { btn.disabled = true; btn.innerText = '⏳ Testing Connection...'; }

    const url = (document.getElementById('cfgGatewayUrl')?.value || HUB.config.gateway_url || DEFAULT_GATEWAY_URL).replace(/\/+$/, '');
    const resultDiv = document.getElementById('gatewayTestResult');

    try {
      const gwHdrs = (typeof window.getCrmBearerHeaders === 'function') ? await window.getCrmBearerHeaders() : {};
      const res = await fetch(url + '/status', { headers: gwHdrs });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();

      HUB.gatewayConnected = data.connected;
      HUB.gatewayUser = data.user;

      if (data.connected) {
        // Fetch groups
        let groupsHtml = '';
        try {
          const gRes = await fetch(url + '/groups', { headers: gwHdrs });
          const gData = await gRes.json();
          if (gData.ok && gData.groups) {
            groupsHtml = `
              <div style="margin-top:10px;text-align:left;max-height:160px;overflow-y:auto;background:#fff;border:1px solid #CBD5E1;border-radius:6px;padding:8px;font-size:11px;">
                <div style="font-weight:700;margin-bottom:4px;color:#334155;">Available WhatsApp Groups (Click to copy ID):</div>
                ${gData.groups.map(g => `
                  <div style="padding:4px;border-bottom:1px solid #F1F5F9;cursor:pointer;" onclick="navigator.clipboard.writeText('${g.id}');if(window.fsn)fsn.toast('Copied: ${g.id}');" title="Click to copy Group ID">
                    👥 <b>${g.subject}</b> — <code style="color:#3A071E;">${g.id}</code>
                  </div>
                `).join('')}
              </div>
            `;
          }
        } catch (ge) {}

        if (resultDiv) {
          resultDiv.innerHTML = `
            <div style="background:#DCFCE7;border:1.5px solid #16A34A;padding:10px;border-radius:8px;color:#15803D;font-weight:700;font-size:12.5px;">
              ✅ ${formatGatewayBadgeText(url)} Connected! Logged in as: ${data.user?.id || 'Connected User'}
              ${groupsHtml}
            </div>
          `;
        }
        if (window.fsn) fsn.success('Connected', 'WhatsApp Gateway is live and connected!');
      } else {
        if (resultDiv) {
          resultDiv.innerHTML = `
            <div style="background:#FEF3C7;border:1.5px solid #F59E0B;padding:10px;border-radius:8px;color:#92400E;font-size:12px;">
              ⚠️ Gateway is running on ${url}, but <b>WhatsApp is not linked yet</b>.<br>
              👉 <a href="${url}/qr" target="_blank" style="color:#3A071E;font-weight:700;">Click here to open and scan QR Code</a>
            </div>
          `;
        }
      }
    } catch (err) {
      const altMode = url.includes('localhost') ? 'vps' : 'local';
      const altUrl = altMode === 'local' ? LOCAL_GATEWAY_URL : VPS_GATEWAY_URL;
      let altLiveHtml = '';
      try {
        const altRes = await fetch(altUrl + '/status');
        if (altRes.ok) {
          const altData = await altRes.json();
          if (altData && (altData.connected || altData.status)) {
            altLiveHtml = `
              <div style="margin-top:8px;padding:8px;background:#ECFDF5;border:1px solid #86EFAC;border-radius:6px;color:#166534;">
                🟢 Backup <b>${formatGatewayBadgeText(altUrl)}</b> abhi ONLINE hai (${altData.connected ? 'WhatsApp Connected' : 'Not Linked'})!
                <button type="button" onclick="window.switchGatewayPreset('${altMode}')" style="margin-left:8px;background:#0F172A;color:#fff;border:none;padding:4px 10px;border-radius:5px;font-weight:700;cursor:pointer;font-size:11px;">
                  Switch to ${altMode === 'local' ? 'Mac / Windows Local' : '24×7 Cloud VPS'}
                </button>
              </div>
            `;
          }
        }
      } catch (e2) {}
      if (resultDiv) {
        resultDiv.innerHTML = `
          <div style="background:#FEE2E2;border:1.5px solid #EF4444;padding:10px;border-radius:8px;color:#991B1B;font-size:12px;">
            ❌ Could not reach Gateway at <code>${url}</code>.<br>
            ${url.includes('localhost') ? 'Local backup start karne ke liye Mac par <code>whatsapp-bot/start-mac.command</code> ya Windows par <code>whatsapp-bot/start-windows.bat</code> chalayein.' : 'Check karein ki 24×7 Cloud VPS server online hai (`pm2 ls` / `caddy`).'}
            ${altLiveHtml}
          </div>
        `;
      }
    } finally {
      if (btn) { btn.disabled = false; btn.innerText = '⚡ Test Gateway Connection'; }
    }
  };

  // ─── Direct In-CRM WhatsApp QR Scanner & Device Management ───
  let _qrPollInterval = null;

  window.openWhatsAppQRModal = async function() {
    const existing = document.getElementById('waQrModal');
    if (existing) existing.remove();
    if (_qrPollInterval) clearInterval(_qrPollInterval);

    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.id = 'waQrModal';
    modal.onclick = (e) => { if (e.target === modal) window.closeWhatsAppQRModal(); };

    modal.innerHTML = `
      <div class="modal-box" style="max-width:500px;width:95vw;padding:24px;text-align:center;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;border-bottom:1px solid #E2E8F0;padding-bottom:10px;">
          <h3 style="margin:0;font-size:17px;color:#0F172A;display:flex;align-items:center;gap:8px;">
            📱 WhatsApp Device & QR Connection
          </h3>
          <button onclick="closeWhatsAppQRModal()" style="background:none;border:none;font-size:20px;cursor:pointer;">✕</button>
        </div>
        <div id="waQrModalBody">
          <div style="padding:30px;color:#64748B;">⏳ Checking WhatsApp connection status...</div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    await checkAndRenderModalContent();
  };

  window.closeWhatsAppQRModal = function() {
    if (_qrPollInterval) {
      clearInterval(_qrPollInterval);
      _qrPollInterval = null;
    }
    const m = document.getElementById('waQrModal');
    if (m) m.remove();
  };

  async function checkAndRenderModalContent() {
    const body = document.getElementById('waQrModalBody');
    if (!body) return;

    try {
      const { data, url: activeGw } = await gatewayFetch('/qr-data', {}, { timeoutMs: 4500 });

      if (data.connected) {
        if (_qrPollInterval) { clearInterval(_qrPollInterval); _qrPollInterval = null; }
        const userJid = data.user?.id || '';
        const phone = userJid.split(':')[0] || userJid.split('@')[0] || 'Unknown';
        const userName = data.user?.name || 'WhatsApp User';
        body.innerHTML = `
          <div style="background:#F0FDF4;border:1.5px solid #86EFAC;padding:20px;border-radius:12px;margin-bottom:14px;">
            <div style="font-size:40px;margin-bottom:6px;">🟢</div>
            <h3 style="margin:0 0 6px 0;color:#15803D;font-size:18px;">WhatsApp Connected (${formatGatewayBadgeText(activeGw)})</h3>
            <div style="font-size:20px;color:#1E293B;font-weight:800;">+${phone}</div>
            <div style="font-size:13px;color:#475569;margin-top:2px;">Account: <b>${userName}</b></div>
            <div style="font-size:12px;color:#15803D;margin-top:8px;">✅ Ready to send automated group alerts, passes & reminders.</div>
          </div>
          <div style="background:#FFFBEB;border:1px solid #FDE68A;padding:12px;border-radius:8px;margin-bottom:16px;font-size:12px;color:#92400E;text-align:left;line-height:1.4;">
            💡 <b>Want to change number?</b> Click below to disconnect this account and scan a QR code from any other phone.
          </div>
          <button onclick="confirmDisconnectAndScan()" style="background:#DC2626;color:#fff;border:none;padding:11px 18px;border-radius:8px;font-weight:700;font-size:13px;cursor:pointer;width:100%;">
            🔄 Switch / Link Different WhatsApp Number
          </button>
        `;
      } else {
        renderScanQrView(data, body);
      }
    } catch (err) {
      const configuredGw = (HUB.config?.gateway_url || DEFAULT_GATEWAY_URL).replace(/\/+$/, '');
      body.innerHTML = `
        <div style="background:#FEF2F2;border:1.5px solid #F87171;padding:16px;border-radius:10px;color:#991B1B;font-size:12.5px;text-align:left;">
          <b>❌ Could not reach 24×7 Cloud VPS Gateway:</b><br>
          <code style="background:#FEE2E2;padding:2px 6px;border-radius:4px;display:inline-block;margin:4px 0;">${configuredGw}</code><br><br>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button onclick="window.switchGatewayPreset('vps');checkAndRenderModalContent();" style="flex:1;background:#0F766E;color:#fff;border:none;padding:8px 10px;border-radius:6px;font-weight:700;font-size:11.5px;cursor:pointer;">
              ☁️ Use 24×7 Cloud VPS (Default)
            </button>
            <button onclick="window.switchGatewayPreset('local');checkAndRenderModalContent();" style="flex:1;background:#0F172A;color:#fff;border:none;padding:8px 10px;border-radius:6px;font-weight:700;font-size:11.5px;cursor:pointer;">
              💻 Use Mac / Windows Local
            </button>
          </div>
        </div>
      `;
    }
  }

  function renderScanQrView(data, body) {
    if (!body) return;

    if (data.qrImage) {
      body.innerHTML = `
        <div style="margin-bottom:12px;">
          <h4 style="margin:0 0 4px 0;color:#0F172A;font-size:15px;">Scan QR with your phone</h4>
          <div style="font-size:12px;color:#64748B;line-height:1.4;">
            Open WhatsApp on phone → <b>Linked Devices</b> → <b>Link a Device</b>
          </div>
        </div>
        <div style="display:inline-block;padding:12px;background:#fff;border:2px solid #CBD5E1;border-radius:12px;box-shadow:0 4px 14px rgba(0,0,0,0.06);margin-bottom:12px;">
          <img id="modalLiveQrImg" src="${data.qrImage}" style="width:250px;height:250px;display:block;" alt="WhatsApp QR Code" />
        </div>
        <div style="font-size:11.5px;color:#64748B;">
          ⏳ Waiting for scan... Page will auto-connect once scanned.
        </div>
      `;
    } else {
      const reasonCode = data.lastDisconnectReason?.statusCode;
      const reasonHint = reasonCode === 440
        ? 'Reason 440: Duplicate WhatsApp bot running elsewhere or session conflict.'
        : (reasonCode ? `Disconnect Reason ${reasonCode} — resetting session will issue a fresh QR.` : (data.hasCreds ? 'Saved session is syncing on VPS. If stuck, reset session below to scan a fresh QR.' : 'Initializing QR generator on VPS…'));
      body.innerHTML = `
        <div style="padding:18px 8px;text-align:center;">
          <div style="width:48px;height:48px;border-radius:14px;background:#FFFBEB;color:#B45309;display:inline-flex;align-items:center;justify-content:center;margin-bottom:10px;border:1px solid #FDE68A;"><i class="ti ti-qrcode" style="font-size:24px;"></i></div>
          <div style="font-weight:800;font-size:15px;color:#0F172A;">Waiting for QR Code from VPS…</div>
          <div style="font-size:12px;color:#64748B;margin:6px auto 16px;max-width:360px;line-height:1.5;">${reasonHint}</div>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
            <button type="button" onclick="disconnectAndScanNewQR()" style="background:#5E1438;color:#fff;border:none;padding:10px 16px;border-radius:10px;font-weight:700;font-size:12.5px;cursor:pointer;">Reset Session &amp; Show QR</button>
            <button type="button" onclick="checkAndRenderModalContent()" style="background:#FFFFFF;color:#334155;border:1px solid #CBD5E1;padding:10px 14px;border-radius:10px;font-weight:700;font-size:12.5px;cursor:pointer;">Retry Status</button>
          </div>
        </div>
      `;
    }

    startGlobalQrPolling();
  }

  function startGlobalQrPolling() {
    if (_qrPollInterval) return;
    _qrPollInterval = setInterval(async () => {
      try {
        const { data: d } = await gatewayFetch('/qr-data', {}, { timeoutMs: 3500 });
        if (d.connected) {
          clearInterval(_qrPollInterval);
          _qrPollInterval = null;
          if (window.fsn) fsn.success('Connected!', 'WhatsApp successfully paired!');
          await checkAndRenderModalContent();
          if (HUB.activeTab === 'device') await updateDeviceView();
          updateHeaderSenderBadge();
        } else if (d.qrImage) {
          const img1 = document.getElementById('modalLiveQrImg');
          const img2 = document.getElementById('tabLiveQrImg');
          if (img1 && img1.src !== d.qrImage) img1.src = d.qrImage;
          if (img2 && img2.src !== d.qrImage) img2.src = d.qrImage;
          if (!img1 && !img2) {
            const body = document.getElementById('waQrModalBody');
            if (body) renderScanQrView(d, body);
            const container = document.getElementById('hubDeviceViewContent');
            if (container) renderLiveQrInContainer(container, d);
          }
        }
      } catch(e) {}
    }, 2000);
  }

  window.confirmDisconnectAndScan = async function() {
    if (!confirm('Are you sure you want to disconnect current WhatsApp number and scan a new one from another phone?')) return;
    await disconnectAndScanNewQR();
  };

  window.disconnectAndScanNewQR = async function() {
    const body = document.getElementById('waQrModalBody');
    const container = document.getElementById('hubDeviceViewContent');
    const loadingHtml = `
      <div style="padding:34px;text-align:center;color:#1E293B;">
        <div style="font-size:32px;margin-bottom:8px;">🔄</div>
        <div style="font-weight:700;font-size:15px;">Disconnecting current WhatsApp session...</div>
        <div style="font-size:12px;color:#64748B;margin-top:4px;">Preparing fresh QR code for your other phone number.</div>
      </div>
    `;
    if (body) body.innerHTML = loadingHtml;
    if (container) container.innerHTML = loadingHtml;

    try {
      await gatewayFetch('/logout', { method: 'POST' }, { timeoutMs: 4000 });
    } catch(e) {}

    setTimeout(async () => {
      if (body) await checkAndRenderModalContent();
      if (container) await updateDeviceView();
      startGlobalQrPolling();
    }, 1500);
  };

  // ─── Dedicated WhatsApp Device View Tab ───
  async function renderDeviceTab() {
    const el = document.getElementById('hubBody');
    if (!el) return;

    el.innerHTML = `
      <div class="card hub-device-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;border-bottom:1.5px solid #F1F5F9;padding-bottom:12px;flex-wrap:wrap;gap:8px;">
          <div>
            <h3 style="margin:0;font-size:17px;color:#0F172A;display:flex;align-items:center;gap:8px;">
              📱 WhatsApp Device & QR Connection
            </h3>
            <p style="margin:3px 0 0 0;font-size:12.5px;color:#64748B;">
              Link or switch the WhatsApp phone number used for sending automated messages & passes
            </p>
          </div>
          <button onclick="updateDeviceView()" style="background:#F1F5F9;border:1px solid #CBD5E1;padding:6px 12px;border-radius:6px;font-size:12px;cursor:pointer;font-weight:600;">
            🔄 Refresh Status
          </button>
        </div>

        <div id="hubDeviceViewContent">
          <div style="padding:40px;text-align:center;color:#64748B;">
            <div style="font-size:32px;margin-bottom:8px;">⏳</div>
            <div>Checking WhatsApp connection status...</div>
          </div>
        </div>
      </div>
    `;

    await updateDeviceView();
  }

  window.setQuickGatewayUrl = async function(newUrl) {
    if (!newUrl) return;
    const cleanUrl = newUrl.trim().replace(/\/+$/, '');
    HUB.config = {
      ...(HUB.config || DEFAULT_WA_CONFIG),
      gateway_url: cleanUrl,
      gateway_mode: cleanUrl.includes('localhost:3000') ? 'local' : ((cleanUrl.includes('sslip.io')) ? 'vps' : 'custom')
    };
    await saveCloudAndLocalConfig(HUB.config);
    if (window.fsn?.info) fsn.info('Gateway Updated', cleanUrl);
    await updateDeviceView();
  };

  async function updateDeviceView() {
    const container = document.getElementById('hubDeviceViewContent');
    if (!container) return;

    const gatewayUrl = (HUB.config?.gateway_url || DEFAULT_GATEWAY_URL).replace(/\/+$/, '');
    try {
      const { data } = await gatewayFetch('/qr-data', {}, { timeoutMs: 4500 });

      if (data.connected) {
        if (_qrPollInterval) { clearInterval(_qrPollInterval); _qrPollInterval = null; }
        const userJid = data.user?.id || '';
        const phone = userJid.split(':')[0] || userJid.split('@')[0] || 'Unknown';
        const userName = data.user?.name || 'WhatsApp User';

        container.innerHTML = `
          <div style="background:#F0FDF4;border:2px solid #86EFAC;border-radius:12px;padding:20px;text-align:center;margin-bottom:18px;">
            <div style="font-size:40px;margin-bottom:8px;">🟢</div>
            <div style="font-size:11.5px;font-weight:800;color:#15803D;letter-spacing:0.5px;text-transform:uppercase;">Active WhatsApp Account</div>
            <div style="font-size:22px;font-weight:800;color:#0F172A;margin-top:4px;word-break:break-all;">+${phone}</div>
            <div style="font-size:13.5px;color:#475569;margin-top:4px;">Account: <b>${userName}</b></div>
            <div style="font-size:12px;color:#16A34A;margin-top:8px;font-weight:600;line-height:1.4;">
              ✅ Ready! All automated booking alerts, guest passes & checkout reminders will be sent from this number.
            </div>
          </div>

          <div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:10px;padding:14px;margin-bottom:18px;">
            <div style="font-weight:700;font-size:13px;color:#92400E;margin-bottom:4px;display:flex;align-items:center;gap:6px;">
              💡 <span>Kisi aur number se bhejna chahte hain?</span>
            </div>
            <div style="font-size:12.5px;color:#78350F;line-height:1.5;">
              Aap kisi bhi time dusre number ya SIM se connect kar sakte hain. Neeche <b>"Switch / Link Different WhatsApp Number"</b> par click karein. Yeh number disconnect ho jayega aur turant naya QR code aa jayega jise aap kisi aur phone se scan kar sakte hain.
            </div>
          </div>

          <button onclick="confirmDisconnectAndScan()" style="background:#DC2626;color:#fff;border:none;padding:13px 20px;border-radius:8px;font-weight:800;font-size:14px;cursor:pointer;width:100%;display:flex;align-items:center;justify-content:center;gap:8px;box-shadow:0 3px 10px rgba(220,38,38,0.25);">
            🔄 Switch / Link Different WhatsApp Number (Scan New QR)
          </button>
        `;
      } else {
        renderLiveQrInContainer(container, data);
      }
    } catch (err) {
      container.innerHTML = `
        <div style="background:#FEF2F2;border:1.5px solid #F87171;padding:18px;border-radius:12px;color:#991B1B;font-size:13px;text-align:center;">
          <div style="font-size:28px;margin-bottom:6px;">⚠️</div>
          <b style="font-size:15px;">Could not reach WhatsApp Gateway at:</b><br>
          <code style="display:inline-block;background:#FEE2E2;padding:4px 8px;border-radius:6px;margin:6px 0;font-size:12px;color:#991B1B;">${gatewayUrl}</code>

          <div style="margin-top:12px;background:#FFF;border:1px solid #FECDD3;padding:14px;border-radius:10px;text-align:left;color:#7F1D1D;font-size:12.5px;line-height:1.5;">
            <div style="font-weight:800;color:#991B1B;font-size:13px;display:flex;align-items:center;gap:6px;margin-bottom:6px;">
              🔄 Switch Gateway (24×7 Cloud VPS Default · Mac &amp; Windows Backup)
            </div>
            By default 24×7 Cloud VPS server use hota hai; emergency me Mac ya Windows par Local Bot chala kar neeche switch kar sakte hain:
            
            <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">
              <button onclick="window.switchGatewayPreset('vps')" style="flex:1;background:#5E1438;color:#fff;border:none;padding:10px 12px;border-radius:8px;font-weight:700;font-size:12px;cursor:pointer;">
                Cloud VPS
              </button>
              <button onclick="window.switchGatewayPreset('local')" style="flex:1;background:#1E293B;color:#fff;border:none;padding:10px 12px;border-radius:8px;font-weight:700;font-size:12px;cursor:pointer;">
                Mac / Windows PC
              </button>
            </div>

            <div style="margin-top:12px;border-top:1px dashed #FECDD3;padding-top:10px;">
              <label style="font-size:11px;font-weight:700;display:block;margin-bottom:4px;color:#64748B;">🌐 Or Custom Tunnel URL:</label>
              <div style="display:flex;gap:6px;">
                <input id="quickCustomGwUrl" type="text" placeholder="https://tuhh-gw.103-169-176-42.sslip.io" value="${gatewayUrl}" style="flex:1;padding:7px 10px;font-size:12px;border:1px solid #CBD5E1;border-radius:6px;">
                <button onclick="window.setQuickGatewayUrl(document.getElementById('quickCustomGwUrl').value)" style="background:#3A071E;color:#fff;border:none;padding:7px 14px;border-radius:6px;font-weight:700;font-size:12px;cursor:pointer;">
                  Connect
                </button>
              </div>
            </div>
          </div>

          <div style="font-size:11.5px;color:#7F1D1D;margin-top:12px;">
            Local fallback: Mac par <code>whatsapp-bot/start-mac.command</code> | Windows par <code>whatsapp-bot/start-windows.bat</code>
          </div>
          <button onclick="updateDeviceView()" style="margin-top:10px;padding:8px 18px;background:#991B1B;color:#fff;border:none;border-radius:6px;font-weight:700;font-size:12px;cursor:pointer;">
            🔄 Retry Connection
          </button>
        </div>
      `;
    }
  }

  function renderLiveQrInContainer(container, data) {
    if (data.qrImage) {
      container.innerHTML = `
        <div style="text-align:center;">
          <div style="background:#FFFBEB;border:1.5px solid #FDE68A;padding:14px 16px;border-radius:10px;margin-bottom:16px;text-align:left;">
            <div style="font-weight:800;color:#3A071E;font-size:13px;margin-bottom:6px;">
              📲 Scan with WhatsApp to Link Phone:
            </div>
            <ol style="margin:0;padding-left:20px;font-size:12.5px;color:#3A071E;line-height:1.6;">
              <li>Open <b>WhatsApp</b> on the phone you want to send from.</li>
              <li>Tap <b>Settings</b> (iOS) or <b>3 Dots Menu</b> (Android) → <b>Linked Devices</b>.</li>
              <li>Tap <b>Link a Device</b> and point your camera at this QR code.</li>
              <li>Jaise hi scan hoga, screen auto-detect karke <b>Connected</b> dikhayegi!</li>
            </ol>
          </div>

          <div class="hub-qr-box" style="margin-bottom:12px;">
            <img id="tabLiveQrImg" class="hub-qr-img" src="${data.qrImage}" alt="WhatsApp QR Code" />
          </div>

          <div style="font-size:12px;color:#64748B;margin-bottom:14px;">
            ⏳ Waiting for scan... Any Personal or Business WhatsApp number works &amp; can be switched anytime.
          </div>

          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button type="button" onclick="disconnectAndScanNewQR()" style="background:#5E1438;color:#FFFFFF;border:none;padding:9px 16px;border-radius:8px;font-weight:700;font-size:12.5px;cursor:pointer;">
              🔄 Reset &amp; Generate Fresh QR
            </button>
            <button type="button" onclick="updateDeviceView()" style="background:#F1F5F9;border:1px solid #CBD5E1;color:#334155;padding:9px 16px;border-radius:8px;font-weight:700;font-size:12.5px;cursor:pointer;">
              Reload QR
            </button>
          </div>
        </div>
      `;
    } else {
      const gwUrl = (HUB.config?.gateway_url || DEFAULT_GATEWAY_URL).replace(/\/+$/, '');
      const reasonCode = data.lastDisconnectReason?.statusCode;
      const reasonText = reasonCode === 440
        ? 'Another instance or WhatsApp session conflict (Reason 440) paused this link.'
        : (reasonCode ? `WhatsApp closed connection (Reason ${reasonCode}). Click Reset Session below to issue a fresh QR.` : 'Click below to generate a fresh QR code and scan with any Personal or Business WhatsApp number.');

      container.innerHTML = `
        <div style="padding:22px 14px;text-align:center;">
          <div style="width:52px;height:52px;border-radius:16px;background:#FAF5EF;color:#5E1438;display:inline-flex;align-items:center;justify-content:center;margin-bottom:10px;border:1px solid #EAE2D7;">
            <i class="ti ti-qrcode" style="font-size:26px;"></i>
          </div>
          <div style="font-weight:800;font-size:16px;color:#0F172A;">Scan QR to Link WhatsApp</div>
          <div style="font-size:12.5px;color:#64748B;margin:6px auto 18px;max-width:460px;line-height:1.55;">
            ${reasonText}
          </div>

          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button type="button" onclick="disconnectAndScanNewQR()" style="background:#5E1438;color:#FFFFFF;border:none;padding:11px 18px;border-radius:10px;font-weight:700;font-size:13px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">
              <i class="ti ti-refresh"></i> Reset Session &amp; Generate Fresh QR
            </button>
            <button type="button" onclick="updateDeviceView()" style="background:#FFFFFF;color:#334155;border:1px solid #CBD5E1;padding:11px 16px;border-radius:10px;font-weight:700;font-size:13px;cursor:pointer;">
              Reload QR
            </button>
            <a href="${gwUrl}/qr" target="_blank" rel="noopener" style="background:#F8FAFC;color:#1E293B;border:1px solid #CBD5E1;padding:11px 16px;border-radius:10px;font-weight:700;font-size:13px;text-decoration:none;display:inline-flex;align-items:center;gap:5px;">
              Open Direct /qr Page ↗
            </a>
          </div>
        </div>
      `;
    }

    startGlobalQrPolling();
  }

  window.requestHubPairingCode = async function(btn) {
    const inp = document.getElementById('hubPairPhoneInput');
    const out = document.getElementById('hubPairCodeOutput');
    if (!inp || !out) return;
    const phone = inp.value.trim() || '919194109911';
    if (btn) { btn.disabled = true; btn.textContent = 'Generating…'; }
    out.style.display = 'block';
    out.innerHTML = '<span style="font-size:12px;color:#64748B;">Requesting 8-digit pairing code from VPS…</span>';
    try {
      const { data } = await gatewayFetch('/api/pairing-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone })
      }, { timeoutMs: 10000, requireConnected: false });
      if (data && data.ok && data.code) {
        out.innerHTML = `<div style="font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;">Enter on WhatsApp Phone (+${data.phone}):</div><div style="font-size:26px;font-weight:900;letter-spacing:4px;color:#15803D;font-family:monospace;margin-top:4px;">${data.code}</div>`;
      } else {
        out.innerHTML = `<span style="font-size:12px;color:#B91C1C;font-weight:700;">${escapeHtml(data?.error || 'Could not generate pairing code right now. Try Reset Session first.')}</span>`;
      }
    } catch (e) {
      out.innerHTML = `<span style="font-size:12px;color:#B91C1C;font-weight:700;">${escapeHtml(e.message || 'Gateway request failed')}</span>`;
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Get 8-Digit Code'; }
    }
  };

  async function updateHeaderSenderBadge() {
    const badge = document.getElementById('hubSenderHeaderBadge');
    const panelBadge = document.getElementById('waPanelGwBadge');
    const healthCard = document.getElementById('vpsServerHealthBar');
    const t0 = performance.now();

    const activeCfgUrl = String(HUB.config?.gateway_url || DEFAULT_GATEWAY_URL).trim().replace(/\/+$/, '');
    const selectedKey = getActiveServerKey(HUB.config);
    const isVpsDefault = selectedKey === 'vps';
    const selectedLabel = formatGatewayBadgeText(activeCfgUrl);

    try {
      const { data, url } = await gatewayFetch('/status', {}, { timeoutMs: 4500, requireConnected: false, preferUrl: activeCfgUrl });
      const latencyMs = Math.max(1, Math.round(performance.now() - t0));
      const userJid = data.user?.id || '';
      const phone = userJid.split(':')[0] || userJid.split('@')[0] || 'Linked';
      const isConnected = !!data.connected;
      const hasLiveRestart = !!data.botVersion;
      const usedFailover = String(url).replace(/\/+$/, '') !== activeCfgUrl;
      const upSec = Number(data.uptimeSec || 0);
      const upStr = upSec >= 3600
        ? `${Math.floor(upSec / 3600)}h ${Math.floor((upSec % 3600) / 60)}m`
        : (upSec >= 60 ? `${Math.floor(upSec / 60)}m ${upSec % 60}s` : (upSec > 0 ? `${upSec}s` : 'Active'));
      const hostTag = formatGatewayBadgeText(url);

      if (badge) {
        badge.innerHTML = isConnected
          ? `<button type="button" onclick="setHubTab('device')" style="background:#ECFDF5;color:#15803D;border:1px solid #BBF7D0;padding:4px 11px;border-radius:999px;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;" title="Active: ${url}"><span style="width:7px;height:7px;border-radius:50%;background:#16A34A;display:inline-block;"></span>+${phone}</button>`
          : `<button type="button" onclick="setHubTab('device')" style="background:#FFFBEB;color:#B45309;border:1px solid #FDE68A;padding:4px 11px;border-radius:999px;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;" title="Server online — syncing WhatsApp session"><span style="width:7px;height:7px;border-radius:50%;background:#D97706;display:inline-block;"></span>Syncing (${hostTag})…</button>`;
      }
      if (panelBadge) {
        panelBadge.textContent = `${isConnected ? 'Connected' : 'Syncing'} · ${hostTag} · ${latencyMs}ms`;
      }
      if (!isConnected && typeof window._hubReconnTries !== 'number') window._hubReconnTries = 0;
      if (!isConnected && window._hubReconnTries < 5) {
        window._hubReconnTries += 1;
        setTimeout(() => { if (document.getElementById('vpsServerHealthBar')) updateHeaderSenderBadge(); }, 4000);
      } else if (isConnected) {
        window._hubReconnTries = 0;
      }
      if (healthCard) {
        const dotColor = isConnected ? '#16A34A' : '#D97706';
        const stateText = isConnected ? 'Connected' : 'Syncing WA Session…';
        healthCard.innerHTML = `
          <div style="display:flex;align-items:flex-start;gap:12px;flex:1;min-width:260px;">
            <span class="tuhh-sonar-wrap" style="--dot-color:${dotColor};margin-top:4px;">
              <span class="tuhh-sonar-ring"></span>
              <span class="tuhh-sonar-dot"></span>
            </span>
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
                <strong style="font-size:13px;color:#0F172A;">Active: ${hostTag}</strong>
                <span style="font-size:10.5px;font-weight:700;padding:2px 9px;border-radius:999px;background:${isConnected ? '#ECFDF5' : '#FFFBEB'};color:${isConnected ? '#15803D' : '#B45309'};border:1px solid ${isConnected ? '#BBF7D0' : '#FDE68A'};">${stateText}</span>
                ${usedFailover ? `<span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;background:#FEF2F2;color:#B91C1C;border:1px solid #FECACA;">Failover (Selected ${selectedLabel} offline)</span>` : ''}
              </div>
              <div style="font-size:11.5px;color:#64748B;margin-top:4px;display:flex;gap:12px;flex-wrap:wrap;">
                <span>Latency: <b style="color:#0F172A;">${latencyMs} ms</b></span>
                <span>Uptime: <b style="color:#0F172A;">${upStr}</b></span>
                <span>Engine: <b style="color:${hasLiveRestart ? '#15803D' : '#B45309'};">${hasLiveRestart ? 'Latest Live' : 'Restart Pending'}</b></span>
                ${isConnected ? `<span>Sender: <b style="color:#0F172A;">+${phone}</b></span>` : ''}
                ${data.pid ? `<span>PID: <b style="color:#0F172A;">${data.pid}</b></span>` : ''}
              </div>
              ${renderServerShiftPills(HUB.config)}
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button type="button" onclick="window.checkVpsLiveStatus(this)" style="background:#FFFFFF;color:#334155;border:1px solid #CBD5E1;padding:7px 13px;border-radius:9px;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:5px;"><i class="ti ti-activity"></i> Check Health</button>
            <button type="button" id="btnRestartVpsServer" onclick="window.restartVpsServer(this)" style="background:#1E293B;color:#FFFFFF;border:none;padding:7px 14px;border-radius:9px;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:5px;"><i class="ti ti-refresh"></i> Restart Server</button>
          </div>
        `;
      }
    } catch (e) {
      if (badge) badge.innerHTML = `<span style="color:#DC2626;font-size:12px;font-weight:800;">Offline</span>`;
      if (panelBadge) panelBadge.textContent = 'Gateway Offline';
      if (healthCard) {
        healthCard.innerHTML = `
          <div style="display:flex;align-items:flex-start;gap:12px;flex:1;min-width:260px;">
            <span class="tuhh-sonar-wrap" style="--dot-color:#DC2626;margin-top:4px;">
              <span class="tuhh-sonar-ring"></span>
              <span class="tuhh-sonar-dot"></span>
            </span>
            <div style="flex:1;">
              <strong style="font-size:13px;color:#991B1B;">${selectedLabel} Unreachable</strong>
              <div style="font-size:11.5px;color:#7F1D1D;margin-top:2px;">
                Cloud VPS check karein ya run locally on Mac (<code>start-mac.command</code>) / Windows (<code>start-windows.bat</code>):
              </div>
              ${renderServerShiftPills(HUB.config)}
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" onclick="window.checkVpsLiveStatus(this)" style="background:#DC2626;color:#fff;border:none;padding:7px 13px;border-radius:8px;font-size:11.5px;font-weight:800;cursor:pointer;">Retry Check</button>
          </div>
        `;
      }
    }
  }

  // ═══════════════════════════════════════════════════════════
  // 🤖 AI AGENT & LIVE CHAT DASHBOARD
  // ═══════════════════════════════════════════════════════════
  let _aiChatPollInterval = null;
  let _selectedChatPhone = null;
  let _aiChatFilterText = '';
  let _cachedChats = [];

  async function renderAiChatTab() {
    const el = document.getElementById('hubBody');
    if (!el) return;

    if (_aiChatPollInterval) {
      clearInterval(_aiChatPollInterval);
      _aiChatPollInterval = null;
    }

    const isMobile = window.innerWidth <= 768;
    const hideLeftOnMobile = isMobile && _selectedChatPhone;
    const hideRightOnMobile = isMobile && !_selectedChatPhone;

    el.innerHTML = `
      <style>
        .ai-chat-split-container {
          display: grid;
          grid-template-columns: 320px 1fr;
          height: 560px;
          max-height: 72vh;
          min-height: 460px;
        }
        @media (max-width: 768px) {
          .ai-chat-split-container {
            display: flex !important;
            flex-direction: column !important;
            height: calc(100vh - 220px) !important;
            max-height: 80vh !important;
          }
          .ai-chat-left-col {
            width: 100% !important;
            height: 100% !important;
            border-right: none !important;
          }
          .ai-chat-right-col {
            width: 100% !important;
            height: 100% !important;
          }
          .ai-mobile-hidden {
            display: none !important;
          }
        }
      </style>

      <div class="card" style="padding:0;overflow:hidden;border:1px solid #E2E8F0;border-radius:14px;box-shadow:0 4px 14px rgba(0,0,0,0.06);background:#fff;margin-bottom:20px;">
        <div class="ai-chat-split-container">
          
          <!-- Left Column: Conversations List -->
          <div id="aiChatLeftPane" class="ai-chat-left-col ${hideLeftOnMobile ? 'ai-mobile-hidden' : ''}" style="border-right:1px solid #E2E8F0;background:#F8FAFC;display:flex;flex-direction:column;height:100%;min-height:0;overflow:hidden;">
            <div style="padding:12px 14px;border-bottom:1px solid #E2E8F0;background:#fff;flex-shrink:0;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <h4 style="margin:0;font-size:14px;color:#0F172A;display:flex;align-items:center;gap:6px;">
                  💬 WhatsApp Chats <span id="aiChatTotalBadge" style="background:#E2E8F0;color:#334155;padding:1px 6px;border-radius:10px;font-size:11px;">0</span>
                </h4>
                <button onclick="refreshAiChatsList()" style="background:none;border:none;cursor:pointer;font-size:14px;" title="Refresh Chats">🔄</button>
              </div>
              <input type="text" id="aiChatSearchInput" placeholder="🔍 Search phone or name..." value="${escapeHtml(_aiChatFilterText)}" oninput="window.filterAiChats(this.value)" style="width:100%;box-sizing:border-box;padding:7px 10px;border:1px solid #CBD5E1;border-radius:8px;font-size:12px;outline:none;" />
            </div>

            <!-- Conversations List Items Container -->
            <div id="aiChatsListContainer" style="flex:1 1 auto;min-height:0;overflow-y:auto;padding:8px;">
              <div style="text-align:center;padding:30px;color:#64748B;font-size:12.5px;">⏳ Loading conversations...</div>
            </div>
          </div>

          <!-- Right Column: Live Conversation Stream -->
          <div id="aiChatMainPane" class="ai-chat-right-col ${hideRightOnMobile ? 'ai-mobile-hidden' : ''}" style="display:flex;flex-direction:column;height:100%;min-height:0;overflow:hidden;background:#F1F5F9;">
            <div style="display:flex;align-items:center;justify-content:center;height:100%;color:#64748B;text-align:center;padding:20px;">
              <div>
                <div style="font-size:42px;margin-bottom:10px;">🤖</div>
                <div style="font-weight:700;font-size:16px;color:#0F172A;">TUHH WhatsApp AI Agent Dashboard</div>
                <div style="font-size:13px;color:#64748B;margin-top:6px;max-width:380px;line-height:1.5;">
                  Select an active guest chat on the left to see live messages, toggle between <b>AI Mode</b> and <b>Human Mode</b>, or send a manual reply.
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    `;

    await refreshAiChatsList();
    if (_selectedChatPhone) {
      await refreshSelectedChatMessages();
    }

    // Start live auto-polling every 3.5s
    _aiChatPollInterval = setInterval(async () => {
      if (HUB.activeTab !== 'ai-chat') {
        clearInterval(_aiChatPollInterval);
        _aiChatPollInterval = null;
        return;
      }
      await refreshAiChatsList(true); // background silent update
      if (_selectedChatPhone) {
        await refreshSelectedChatMessages(true);
      }
    }, 3500);
  }

  window.backToAiChatList = function() {
    _selectedChatPhone = null;
    const isMobile = window.innerWidth <= 768;
    if (isMobile) {
      const leftCol = document.getElementById('aiChatLeftPane');
      const rightCol = document.getElementById('aiChatMainPane');
      if (leftCol) leftCol.classList.remove('ai-mobile-hidden');
      if (rightCol) rightCol.classList.add('ai-mobile-hidden');
    }
    renderChatsListItems();
  };

  async function refreshAiChatsList(isSilent = false) {
    const listEl = document.getElementById('aiChatsListContainer');
    const badgeEl = document.getElementById('aiChatTotalBadge');
    if (!listEl) return;

    try {
      const { data } = await gatewayFetch('/api/chats', {}, { timeoutMs: 5000 });
      if (!data.ok) throw new Error(data.error || 'Failed');

      _cachedChats = data.chats || [];
      if (badgeEl) badgeEl.textContent = _cachedChats.length;

      renderChatsListItems();
    } catch(err) {
      if (!isSilent && listEl) {
        listEl.innerHTML = `
          <div style="text-align:center;padding:24px 12px;color:#DC2626;font-size:12px;">
            ⚠️ Gateway Offline or Disconnected.<br>
            <span style="color:#64748B;font-size:11px;">Make sure 24×7 Cloud VPS WhatsApp Bot is online and connected.</span>
            <div style="margin-top:10px;">
              <button onclick="setHubTab('device')" class="btn-sm" style="background:#0F172A;color:#fff;">📱 Link Device / Scan QR</button>
            </div>
          </div>
        `;
      }
    }
  }

  window.filterAiChats = function(val) {
    _aiChatFilterText = (val || '').toLowerCase().trim();
    renderChatsListItems();
  };

  function renderChatsListItems() {
    const listEl = document.getElementById('aiChatsListContainer');
    if (!listEl) return;

    let filtered = _cachedChats;
    if (_aiChatFilterText) {
      filtered = filtered.filter(c => 
        (c.phone && c.phone.includes(_aiChatFilterText)) ||
        (c.name && c.name.toLowerCase().includes(_aiChatFilterText)) ||
        (c.lastMessage && c.lastMessage.toLowerCase().includes(_aiChatFilterText))
      );
    }

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div style="text-align:center;padding:30px 10px;color:#64748B;font-size:12px;">
          📭 No WhatsApp conversations recorded yet.<br>
          <span style="font-size:11px;color:#94A3B8;">When a guest messages your WhatsApp, it will appear here instantly!</span>
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered.map(c => {
      const isSel = _selectedChatPhone === c.phone;
      const isAi = c.mode !== 'human';
      const timeStr = c.lastTime ? formatTimeAgo(c.lastTime) : '';

      return `
        <div onclick="window.selectAiChat('${c.phone}')" style="background:${isSel ? '#E2E8F0' : '#fff'};border:1px solid ${isSel ? '#94A3B8' : '#E2E8F0'};border-radius:10px;padding:10px 12px;margin-bottom:8px;cursor:pointer;transition:all 0.15s ease;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px;">
            <div style="font-weight:700;font-size:13px;color:#0F172A;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:170px;">
              ${escapeHtml(c.name || 'Guest')}
            </div>
            <span style="font-size:10px;padding:2px 6px;border-radius:12px;font-weight:800;background:${isAi ? '#DEF7EC' : '#FEF3C7'};color:${isAi ? '#03543F' : '#92400E'};">
              ${isAi ? '🤖 AI' : '👤 Human'}
            </span>
          </div>
          <div style="font-size:11px;color:#64748B;margin-bottom:4px;">+${escapeHtml(c.phone)}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#334155;">
            <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:210px;color:#475569;">
              ${escapeHtml(c.lastMessage || 'No message')}
            </div>
            <div style="font-size:10px;color:#94A3B8;flex-shrink:0;">${timeStr}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  window.selectAiChat = async function(phone) {
    _selectedChatPhone = phone;
    const isMobile = window.innerWidth <= 768;
    if (isMobile) {
      const leftCol = document.getElementById('aiChatLeftPane');
      const rightCol = document.getElementById('aiChatMainPane');
      if (leftCol) leftCol.classList.add('ai-mobile-hidden');
      if (rightCol) rightCol.classList.remove('ai-mobile-hidden');
    }
    renderChatsListItems();
    await refreshSelectedChatMessages();
  };

  async function refreshSelectedChatMessages(isSilent = false) {
    const pane = document.getElementById('aiChatMainPane');
    if (!pane || !_selectedChatPhone) return;

    try {
      const { data } = await gatewayFetch(`/api/chat/${_selectedChatPhone}`, {}, { timeoutMs: 5000 });
      if (!data.ok) return;

      const chat = data.chat;
      const isAi = chat.mode !== 'human';

      // Keep scroll position if already scrolled
      const prevBox = document.getElementById('aiChatHistoryBox');
      const shouldScrollBottom = prevBox ? (prevBox.scrollHeight - prevBox.scrollTop - prevBox.clientHeight < 60) : true;

      pane.innerHTML = `
        <!-- Chat Header -->
        <div style="background:#fff;padding:10px 14px;border-bottom:1px solid #E2E8F0;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <button onclick="window.backToAiChatList()" style="background:#F1F5F9;border:1px solid #CBD5E1;color:#1E293B;padding:6px 10px;border-radius:8px;font-weight:700;font-size:12px;cursor:pointer;">
              ← Back
            </button>
            <div>
              <div style="font-weight:800;font-size:14px;color:#0F172A;display:flex;align-items:center;gap:6px;">
                👤 ${escapeHtml(chat.name || 'Guest')}
                <span style="font-size:11px;color:#64748B;font-weight:normal;">(+${chat.phone})</span>
              </div>
              <div style="font-size:10.5px;color:#64748B;margin-top:2px;">
                Status: <strong>${isAi ? '🤖 AI Auto-Responding' : '👤 Human Mode Active'}</strong>
              </div>
            </div>
          </div>

          <!-- Mode Switch Toggle -->
          <div style="display:flex;align-items:center;gap:8px;">
            <button onclick="window.toggleChatMode('${chat.phone}', '${chat.mode || 'ai'}')" style="background:${isAi ? '#059669' : '#D97706'};color:#fff;border:none;padding:6px 12px;border-radius:8px;font-size:11px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:4px;box-shadow:0 2px 4px rgba(0,0,0,0.1);">
              ${isAi ? '🤖 AI Mode: ON' : '👤 Human Mode: ON'}
            </button>
          </div>
        </div>

        <!-- Chat History Messages Stream -->
        <div id="aiChatHistoryBox" style="flex:1 1 auto;min-height:0;overflow-y:auto;padding:14px 16px;display:flex;flex-direction:column;gap:10px;">
          ${(chat.history && chat.history.length > 0) ? chat.history.map(m => {
            const isMe = m.fromMe;
            return `
              <div style="display:flex;flex-direction:column;align-items:${isMe ? 'flex-end' : 'flex-start'};">
                <div style="max-width:85%;background:${isMe ? '#DCF8C6' : '#fff'};color:#0F172A;padding:9px 13px;border-radius:${isMe ? '14px 14px 2px 14px' : '14px 14px 14px 2px'};box-shadow:0 1px 2px rgba(0,0,0,0.08);border:1px solid ${isMe ? '#C7E7A6' : '#E2E8F0'};font-size:12px;line-height:1.5;white-space:pre-wrap;word-break:break-word;">
                  ${escapeHtml(m.text || '')}
                </div>
                <div style="font-size:9.5px;color:#94A3B8;margin-top:3px;padding:0 4px;">
                  ${m.time ? new Date(m.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''} ${isMe ? '· Delivered' : ''}
                </div>
              </div>
            `;
          }).join('') : `
            <div style="text-align:center;padding:40px;color:#64748B;font-size:12.5px;">
              No messages recorded yet in this session.
            </div>
          `}
        </div>

        <!-- Send Manual Reply Bar (Always Pinned at Bottom) -->
        <div style="flex-shrink:0;background:#fff;padding:12px 16px;border-top:2px solid #E2E8F0;box-shadow:0 -4px 12px rgba(0,0,0,0.04);z-index:5;">
          <form onsubmit="event.preventDefault(); window.sendManualAiReply('${chat.phone}');" style="display:flex;gap:10px;align-items:center;">
            <input type="text" id="aiManualReplyInput" placeholder="💬 Type your message here to ${escapeHtml(chat.name)}..." style="flex:1;padding:10px 14px;border:2px solid #CBD5E1;border-radius:8px;font-size:13px;outline:none;background:#F8FAFC;transition:border-color 0.2s;" onfocus="this.style.borderColor='#3A071E';this.style.background='#fff';" onblur="this.style.borderColor='#CBD5E1';this.style.background='#F8FAFC';" />
            <button type="submit" id="btnSendManualReply" style="background:#16A34A;color:#fff;border:none;padding:10px 20px;border-radius:8px;font-weight:700;font-size:13px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;box-shadow:0 2px 6px rgba(22,163,74,0.3);flex-shrink:0;">
              Send 📤
            </button>
          </form>
          <div style="font-size:11px;color:#64748B;margin-top:6px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px;">
            <span>💡 Click <b>AI Mode: ON</b> above anytime to let AI handle guest questions.</span>
            <a href="https://wa.me/${chat.phone}" target="_blank" style="color:#3A071E;text-decoration:none;font-weight:600;">Open WhatsApp App ↗</a>
          </div>
        </div>
      `;

      const box = document.getElementById('aiChatHistoryBox');
      if (box && shouldScrollBottom) {
        box.scrollTop = box.scrollHeight;
      }
    } catch(err) {
      console.warn('Error refreshing selected chat:', err);
    }
  }

  window.toggleChatMode = async function(phone, currentMode) {
    const newMode = currentMode === 'human' ? 'ai' : 'human';
    try {
      const { data } = await gatewayFetch('/api/chat/mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, mode: newMode })
      }, { timeoutMs: 5000 });
      if (data.ok) {
        if (window.fsn?.success) fsn.success('Mode Updated', `Switched to ${newMode.toUpperCase()} Mode!`);
        await refreshAiChatsList(true);
        await refreshSelectedChatMessages();
      }
    } catch(err) {
      alert('Failed to update mode: ' + err.message);
    }
  };

  window.sendManualAiReply = async function(phone) {
    const input = document.getElementById('aiManualReplyInput');
    const btn = document.getElementById('btnSendManualReply');
    if (!input || !input.value.trim()) return;

    const message = input.value.trim();

    try {
      if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }
      const { data } = await gatewayFetch('/api/chat/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: phone, message })
      }, { timeoutMs: 10000 });
      if (data.ok) {
        input.value = '';
        await refreshSelectedChatMessages();
        await refreshAiChatsList(true);
      } else {
        alert('Failed sending message: ' + (data.error || 'Unknown error'));
      }
    } catch(err) {
      alert('Error sending reply: ' + err.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Send 📤'; }
    }
  };

  function formatTimeAgo(isoDate) {
    try {
      const diffMs = Date.now() - new Date(isoDate).getTime();
      const mins = Math.floor(diffMs / 60000);
      if (mins < 1) return 'Just now';
      if (mins < 60) return `${mins}m ago`;
      const hrs = Math.floor(mins / 60);
      if (hrs < 24) return `${hrs}h ago`;
      return `${Math.floor(hrs / 24)}d ago`;
    } catch(e) {
      return '';
    }
  }

  // ═══════════════════════════════════════════════════════════
  // UI RENDERING
  // ═══════════════════════════════════════════════════════════
  async function renderWhatsAppHub() {
    if (!ensureWhatsAppAdminAccess({ renderDenied: true })) return;
    renderShell('<div class="loading">📱 Loading Communication Hub...</div>', 'whatsapp-hub');

    await Promise.all([loadConfig(), loadTemplates(), loadLogs(50), fetchScheduled()]);

    const c = HUB.config || {};
    const enabled = c.auto_send_enabled !== false;

    const todayStr = new Date().toISOString().slice(0, 10);
    const todayLogs = HUB.logs.filter(l => l.sent_at && l.sent_at.slice(0, 10) === todayStr);
    const sentToday = todayLogs.filter(l => l.status === 'sent').length;
    const failedToday = todayLogs.filter(l => l.status === 'failed').length;

    const html = `
      <div class="wrap hub-wrapper">
        <div class="hub-header-container">
          <div class="hub-header-text">
            <h1 style="display:flex;align-items:center;gap:9px;font-size:21px;color:#0F172A;">
              <span style="width:34px;height:34px;border-radius:10px;background:#ECFDF5;color:#16A34A;display:inline-flex;align-items:center;justify-content:center;border:1px solid #BBF7D0;"><i class="ti ti-brand-whatsapp" style="font-size:19px;"></i></span>
              WhatsApp Automation Hub
            </h1>
            <p style="color:#64748B;font-size:12.5px;">
              Automated alerts, 24×7 AI Guest Concierge &amp; Investor updates across your properties
            </p>
          </div>
          <div class="hub-header-actions" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button onclick="window.toggleAiAutoReply()" style="background:${c.ai_auto_reply_enabled === true ? '#ECFDF5' : '#F8FAFC'};color:${c.ai_auto_reply_enabled === true ? '#15803D' : '#475569'};border:1px solid ${c.ai_auto_reply_enabled === true ? '#BBF7D0' : '#CBD5E1'};padding:8px 14px;border-radius:10px;font-weight:700;font-size:12.5px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;" title="Toggle AI Concierge replies">
              <i class="ti ti-sparkles"></i> ${c.ai_auto_reply_enabled === true ? 'AI Auto-Reply: ON' : 'AI Auto-Reply: OFF'}
            </button>
            <button onclick="toggleAutoSend()" style="background:${enabled ? '#1E293B' : '#FEF2F2'};color:${enabled ? '#FFFFFF' : '#B91C1C'};border:1px solid ${enabled ? '#1E293B' : '#FECACA'};padding:8px 15px;border-radius:10px;font-weight:700;font-size:12.5px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">
              <i class="ti ${enabled ? 'ti-player-pause' : 'ti-player-play'}"></i> ${enabled ? 'Pause Automation' : 'Resume Automation'}
            </button>
          </div>
        </div>

        <!-- Clean Single-Row Overview Strip (5 Aligned Tiles) -->
        <div class="card" style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:14px;margin-bottom:14px;padding:14px 18px;box-shadow:0 2px 10px rgba(15,23,42,0.03);">
          <div class="hub-stats-grid">
            <div class="hub-stat-tile">
              <div class="hub-stat-label">MASTER AUTOMATION</div>
              <div class="hub-stat-val" style="margin-top:5px;">
                <button onclick="toggleAutoSend()" style="background:${enabled ? '#ECFDF5' : '#FEF2F2'};color:${enabled ? '#15803D' : '#B91C1C'};border:1px solid ${enabled ? '#BBF7D0' : '#FECACA'};padding:4px 11px;border-radius:999px;font-size:11.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">
                  <span style="width:7px;height:7px;border-radius:50%;background:${enabled ? '#16A34A' : '#DC2626'};display:inline-block;"></span>
                  ${enabled ? 'Active' : 'Paused'}
                </button>
              </div>
            </div>
            <div class="hub-stat-tile" style="border-left:1px solid #F1F5F9;padding-left:14px;">
              <div class="hub-stat-label">AI CONCIERGE</div>
              <div class="hub-stat-val" style="margin-top:5px;">
                <button onclick="window.toggleAiAutoReply()" style="background:${c.ai_auto_reply_enabled === true ? '#ECFDF5' : '#F8FAFC'};color:${c.ai_auto_reply_enabled === true ? '#15803D' : '#64748B'};border:1px solid ${c.ai_auto_reply_enabled === true ? '#BBF7D0' : '#CBD5E1'};padding:4px 11px;border-radius:999px;font-size:11.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">
                  <span style="width:7px;height:7px;border-radius:50%;background:${c.ai_auto_reply_enabled === true ? '#16A34A' : '#94A3B8'};display:inline-block;"></span>
                  ${c.ai_auto_reply_enabled === true ? 'Auto-Reply ON' : 'Paused'}
                </button>
              </div>
            </div>
            <div class="hub-stat-tile" style="border-left:1px solid #F1F5F9;padding-left:14px;">
              <div class="hub-stat-label">WHATSAPP SENDER</div>
              <div id="hubSenderHeaderBadge" class="hub-stat-val" style="font-size:12.5px;margin-top:5px;color:#475569;">
                Checking…
              </div>
            </div>
            <div class="hub-stat-tile" style="border-left:1px solid #F1F5F9;padding-left:14px;">
              <div class="hub-stat-label">SENT TODAY</div>
              <div class="hub-stat-val" style="color:#0F172A;font-variant-numeric:tabular-nums;">${sentToday}</div>
            </div>
            <div class="hub-stat-tile" style="border-left:1px solid #F1F5F9;padding-left:14px;">
              <div class="hub-stat-label">TOTAL DELIVERED</div>
              <div class="hub-stat-val" style="color:#5E1438;font-variant-numeric:tabular-nums;">${HUB.logs.filter(l => l.status === 'sent').length}</div>
            </div>
          </div>
        </div>

        <!-- Live Server Heartbeat & Restart Telemetry Card -->
        <style>
          @keyframes tuhhSonar { 0% { transform: scale(0.95); opacity: 0.75; } 70% { transform: scale(2.2); opacity: 0; } 100% { transform: scale(2.2); opacity: 0; } }
          @keyframes tuhhSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
          .tuhh-sonar-wrap { position: relative; display: inline-flex; width: 14px; height: 14px; align-items: center; justify-content: center; flex-shrink: 0; }
          .tuhh-sonar-ring { position: absolute; inset: 0; border-radius: 50%; background: var(--dot-color, #16A34A); animation: tuhhSonar 1.8s cubic-bezier(0.16, 1, 0.3, 1) infinite; }
          .tuhh-sonar-dot { position: relative; width: 10px; height: 10px; border-radius: 50%; background: var(--dot-color, #16A34A); box-shadow: 0 0 0 2px #fff; }
          .tuhh-spin-icon { display: inline-block; animation: tuhhSpin 0.9s linear infinite; }
        </style>
        <div id="vpsServerHealthBar" style="margin-bottom:14px;padding:13px 18px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;box-shadow:0 2px 8px rgba(15,23,42,0.03);">
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="tuhh-sonar-wrap" style="--dot-color:#5E1438;"><span class="tuhh-sonar-ring"></span><span class="tuhh-sonar-dot"></span></span>
            <strong style="font-size:12.5px;color:#0F172A;">Checking Live Cloud VPS Status…</strong>
          </div>
          <button type="button" onclick="window.checkVpsLiveStatus(this)" style="background:#FFFFFF;color:#334155;border:1px solid #CBD5E1;padding:6px 12px;border-radius:9px;font-size:12px;font-weight:700;cursor:pointer;">Check Now</button>
        </div>

        <!-- Navigation Tabs -->
        <div class="hub-tabs-scroller" id="hubTabsScroller">
          ${[
            { key: 'settings', label: '<i class="ti ti-settings"></i> Automation &amp; Groups' },
            { key: 'leads', label: '<i class="ti ti-target-arrow"></i> AI Leads' },
            { key: 'device', label: '<i class="ti ti-qrcode"></i> Device &amp; QR' },
            { key: 'log', label: '<i class="ti ti-list-details"></i> Delivery Logs' }
          ].map(t => {
            const active = HUB.activeTab === t.key;
            return `<button class="hub-tab-pill ${active ? 'active' : ''}" data-tab="${t.key}" onclick="setHubTab('${t.key}')">${t.label}</button>`;
          }).join('')}
          <button class="hub-tab-pill" style="background:#FAF5EF;color:#5E1438;border:1px solid #DFD5C8;font-weight:700;" onclick="window.openInvestorPreviewModal()"><i class="ti ti-send"></i> Send to Investors</button>
        </div>

        <div id="hubBody"></div>
      </div>
    `;

    renderShell(html, 'whatsapp-hub');
    renderHubBody();
    updateHeaderSenderBadge();
  }

  async function renderHubBody() {
    const el = document.getElementById('hubBody');
    if (!el) return;

    if (HUB.activeTab === 'device') renderDeviceTab();
    else if (HUB.activeTab === 'leads') renderLeadsTab();
    else if (HUB.activeTab === 'log') el.innerHTML = renderLogTab();
    else el.innerHTML = renderSettingsTab();
  }

  function renderOverviewTab() {
    const c = HUB.config || {};
    const enabled = c.auto_send_enabled;

    return `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px;">
          <div>
            <h3 style="margin:0;font-size:16px;color:#0F172A;">⚡ Live Automation Triggers</h3>
            <p style="margin:2px 0 0 0;font-size:12px;color:#64748B;">Control what gets sent automatically vs on-demand.</p>
          </div>
          <button onclick="setHubTab('settings')" class="btn-sm" style="background:#0F172A;color:#fff;">⚙️ Configure Groups & Toggles</button>
        </div>

        <div class="hub-trigger-grid">
          <!-- 0. AI Human Concierge Auto-Reply -->
          <div style="border:1.5px solid ${c.ai_auto_reply_enabled === true ? '#86EFAC' : '#E2E8F0'};background:${c.ai_auto_reply_enabled === true ? '#F0FDF4' : '#F8FAFC'};border-radius:10px;padding:14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="color:#0F172A;">🤖 Human-Style AI Concierge</strong>
              <button type="button" onclick="window.toggleAiAutoReply()" style="
                border:1.5px solid ${c.ai_auto_reply_enabled === true ? '#86EFAC' : '#CBD5E1'};
                background:${c.ai_auto_reply_enabled === true ? '#DCFCE7' : '#FFFFFF'};
                color:${c.ai_auto_reply_enabled === true ? '#15803D' : '#64748B'};
                font-weight:800;
                font-size:11.5px;
                padding:4px 10px;
                border-radius:20px;
                cursor:pointer;
              ">
                ${c.ai_auto_reply_enabled === true ? '🟢 ACTIVE (ON)' : '🛑 MUTED (OFF)'}
              </button>
            </div>
            <p style="font-size:12px;color:#64748B;margin:6px 0 10px 0;">
              Typing indicator ke saath natural Hinglish me reply karta hai — CRM booking auto-detect, Property PDFs &amp; Google Maps pins bhejta hai.
            </p>
            <div style="font-size:11px;color:#334155;background:rgba(0,0,0,0.04);padding:6px 8px;border-radius:6px;display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <span>Status: <b>${c.ai_auto_reply_enabled === true ? 'Auto-Replying with CRM + PDFs + Maps' : 'OFF — Muted (Staff handles replies manually)'}</b></span>
              <button type="button" onclick="window.unlockAllAiChatsNow()" style="background:#FFFBEB;color:#3A071E;border:1px solid #FDE68A;border-radius:6px;padding:3px 8px;font-size:10.5px;font-weight:800;cursor:pointer;">🔓 Resume Stuck AI Chats</button>
            </div>
          </div>

          <!-- 1. Direct Guest Booking Pass & GST Invoice -->
          <div style="border:1.5px solid ${c.send_welcome === true ? '#86EFAC' : '#E2E8F0'};background:${c.send_welcome === true ? '#F0FDF4' : '#F8FAFC'};border-radius:10px;padding:14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="color:#0F172A;">📱 Guest Booking Pass &amp; Invoice</strong>
              <span class="badge ${c.send_welcome === true && enabled ? 'green' : 'yellow'}">
                ${c.send_welcome === true && enabled ? 'Active' : 'Disabled'}
              </span>
            </div>
            <p style="font-size:12px;color:#64748B;margin:6px 0 10px 0;">
              Instant check-in pass, Google Maps directions, and GST tax invoice sent directly to guest WhatsApp.
            </p>
            <div style="font-size:11px;color:#334155;background:rgba(0,0,0,0.04);padding:6px 8px;border-radius:6px;">
              Target: <b>Guest WhatsApp Number (Auto-detected from Booking)</b>
            </div>
          </div>

          <!-- 2. Booking Alert to Booking Data Group -->
          <div style="border:1.5px solid ${c.send_booking_group === true ? '#86EFAC' : '#E2E8F0'};background:${c.send_booking_group === true ? '#F0FDF4' : '#F8FAFC'};border-radius:10px;padding:14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="color:#0F172A;">📒 Booking Data Group Alert</strong>
              <span class="badge ${c.send_booking_group === true && enabled ? 'green' : 'yellow'}">
                ${c.send_booking_group === true && enabled ? 'Active' : 'Disabled'}
              </span>
            </div>
            <p style="font-size:12px;color:#64748B;margin:6px 0 10px 0;">
              Sends immediate booking summary to 📒Booking Data group when a booking is confirmed.
            </p>
            <div style="font-size:11px;color:#334155;background:rgba(0,0,0,0.04);padding:6px 8px;border-radius:6px;word-break:break-all;">
              Target: <b>${c.booking_group_id || '120363425834560086@g.us (📒Booking Data)'}</b>
            </div>
          </div>

          <!-- 3. Investor Group Delivery Mode (Instant OFF vs 11:59 PM & 10:00 AM Schedule vs Manual) -->
          <div style="border:1.5px solid ${c.send_investor_booking === true ? '#FCA5A5' : '#C7D2FE'};background:${c.send_investor_booking === true ? '#FEF2F2' : '#F8FAFC'};border-radius:10px;padding:14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="color:#0F172A;">💼 Investor Group Delivery Mode</strong>
              <span class="badge ${c.send_investor_booking === true ? 'yellow' : 'green'}">
                ${c.send_investor_booking === true ? '⚡ Instant ON' : ((c.auto_1159pm_investor_enabled !== false) ? '🕚 11:59PM + 10AM Auto' : '✋ Manual Only')}
              </span>
            </div>
            <p style="font-size:12px;color:#64748B;margin:6px 0 8px 0;">
              Turant bhejne ki jagah schedule (<b>11:59 PM</b> &amp; <b>10:00 AM</b>) ya <b>Manual</b> rakhein. Niche 1 tap se switch karein:
            </p>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
              <button type="button" onclick="window.toggleInvestorDeliveryFlag('instant')" style="border:1.5px solid ${c.send_investor_booking === true ? '#EF4444' : '#CBD5E1'};background:${c.send_investor_booking === true ? '#FEE2E2' : '#FFFFFF'};color:${c.send_investor_booking === true ? '#B91C1C' : '#334155'};padding:4px 9px;border-radius:8px;font-size:11px;font-weight:800;cursor:pointer;">
                ⚡ Instant: ${c.send_investor_booking === true ? 'ON' : 'OFF (Safe)'}
              </button>
              <button type="button" onclick="window.toggleInvestorDeliveryFlag('schedule')" style="border:1.5px solid ${c.auto_1159pm_investor_enabled !== false ? '#10B981' : '#CBD5E1'};background:${c.auto_1159pm_investor_enabled !== false ? '#DCFCE7' : '#FFFFFF'};color:${c.auto_1159pm_investor_enabled !== false ? '#15803D' : '#334155'};padding:4px 9px;border-radius:8px;font-size:11px;font-weight:800;cursor:pointer;">
                🕚 11:59PM + 10AM: ${c.auto_1159pm_investor_enabled !== false ? 'ON' : 'OFF'}
              </button>
            </div>
            <div style="font-size:11px;color:#334155;background:rgba(0,0,0,0.04);padding:6px 8px;border-radius:6px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
              <span>Mapped: <b>${Object.keys(c.investor_groups || {}).length}</b></span>
              <button type="button" class="btn-sm" style="background:#4F46E5;color:#fff;border:none;padding:5px 10px;border-radius:6px;font-weight:800;font-size:11px;cursor:pointer;" onclick="window.openInvestorPreviewModal()">
                ✋ Manual Send / Preview
              </button>
            </div>
          </div>

        </div>
      </div>
    `;
  }

  function renderSwitchCard({ id, checked, title, subtitle, footerHtml = '' }) {
    const isChecked = !!checked;
    const bg = '#FFFFFF';
    const borderColor = isChecked ? '#CBD5E1' : '#E2E8F0';
    const knobBg = isChecked ? '#16A34A' : '#CBD5E1';
    const knobLeft = isChecked ? '25px' : '3px';
    const badgeText = isChecked ? 'ON' : 'OFF';
    const badgeBg = isChecked ? '#ECFDF5' : '#F1F5F9';
    const badgeColor = isChecked ? '#15803D' : '#64748B';
    const badgeBorder = isChecked ? '#BBF7D0' : '#E2E8F0';

    return `
      <div id="card_${id}" onclick="toggleHubSwitch('${id}', event)" style="
        display:flex;
        flex-direction:column;
        gap:8px;
        background:${bg};
        border:1.5px solid ${borderColor};
        border-radius:10px;
        padding:10px 12px;
        cursor:pointer;
        transition:all 0.15s ease;
        user-select:none;
      ">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <input type="checkbox" id="${id}" ${isChecked ? 'checked' : ''} style="display:none;" />
          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:2px;">
              <strong style="font-size:12.5px;color:#0F172A;">${title}</strong>
              <span id="badge_${id}" style="
                font-size:9.5px;
                font-weight:800;
                padding:1px 7px;
                border-radius:999px;
                background:${badgeBg};
                color:${badgeColor};
                border:1px solid ${badgeBorder};
              ">${badgeText}</span>
            </div>
            ${subtitle ? `<div style="font-size:11px;color:#64748B;line-height:1.3;">${subtitle}</div>` : ''}
          </div>
          <div id="knob_${id}" style="
            width:50px;
            height:28px;
            background:${knobBg};
            border-radius:28px;
            position:relative;
            flex-shrink:0;
            transition:background 0.2s ease;
          ">
            <div id="knob_thumb_${id}" style="
              width:22px;
              height:22px;
              background:#FFFFFF;
              border-radius:50%;
              position:absolute;
              top:3px;
              left:${knobLeft};
              box-shadow:0 2px 5px rgba(0,0,0,0.25);
              transition:left 0.2s cubic-bezier(0.4, 0, 0.2, 1);
            "></div>
          </div>
        </div>
        ${footerHtml ? `<div onclick="event.stopPropagation()" style="border-top:1px dashed #E2E8F0;padding-top:7px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;cursor:default;">${footerHtml}</div>` : ''}
      </div>
    `;
  }

  window.updateHubScheduleSetting = async function(key, val, optSync = {}) {
    if (!ensureWhatsAppAdminAccess()) return;
    HUB.config = HUB.config || {};
    HUB.config[key] = val;
    if (key === 'stay_group_after_time') {
      const m = String(val || '11:00').match(/^(\d{1,2}):(\d{2})/);
      if (m) HUB.config.stay_group_after_hour = parseInt(m[1], 10);
    }
    if (optSync.mirrorKey) {
      HUB.config[optSync.mirrorKey] = val;
    }
    await saveCloudAndLocalConfig(HUB.config);
    if (window.fsn?.toast) {
      fsn.toast(`⏰ Saved: ${optSync.label || key} → ${val}`);
    }
  };

  window.toggleInvestorReportMonth = async function(month, on) {
    if (!ensureWhatsAppAdminAccess()) return;
    HUB.config = HUB.config || {};
    let a = Array.isArray(HUB.config.investor_report_allowed_months) && HUB.config.investor_report_allowed_months.length ? [...HUB.config.investor_report_allowed_months] : ['2026-11'];
    a = on ? [...new Set([...a, month])] : a.filter(m => m !== month);
    HUB.config.investor_report_allowed_months = a.sort();
    await saveCloudAndLocalConfig(HUB.config);
    if (window.fsn?.toast) fsn.toast('📅 Investor report allow months: ' + (a.join(', ') || 'koi nahi'));
  };
  window.toggleHubSwitch = async function(id, event) {
    if (!ensureWhatsAppAdminAccess()) return;
    if (event && event.target && ['INPUT', 'SELECT', 'LABEL', 'OPTION'].includes(event.target.tagName)) return;
    const input = document.getElementById(id);
    if (!input) return;
    input.checked = !input.checked;

    const card = document.getElementById('card_' + id);
    const badge = document.getElementById('badge_' + id);
    const knob = document.getElementById('knob_' + id);
    const thumb = document.getElementById('knob_thumb_' + id);
    if (!card || !badge || !knob || !thumb) return;

    const isChecked = input.checked;
    if (isChecked) {
      card.style.background = '#FFFFFF';
      card.style.borderColor = '#CBD5E1';
      card.style.boxShadow = '0 2px 8px rgba(15,23,42,0.04)';
      badge.innerText = 'ON';
      badge.style.background = '#ECFDF5';
      badge.style.color = '#15803D';
      badge.style.borderColor = '#BBF7D0';
      knob.style.background = '#16A34A';
      thumb.style.left = '25px';
    } else {
      card.style.background = '#FFFFFF';
      card.style.borderColor = '#E2E8F0';
      card.style.boxShadow = '0 1px 3px rgba(0,0,0,0.04)';
      badge.innerText = 'OFF';
      badge.style.background = '#F1F5F9';
      badge.style.color = '#64748B';
      badge.style.borderColor = '#CBD5E1';
      knob.style.background = '#CBD5E1';
      thumb.style.left = '3px';
    }

    // Instantly save state to HUB.config, VPS Gateway & Supabase Cloud so it NEVER reverts!
    HUB.config = HUB.config || {};
    if (id === 'cfgAutoSend') HUB.config.auto_send_enabled = isChecked;
    else if (id === 'cfgAiAutoReply') HUB.config.ai_auto_reply_enabled = isChecked;
    else if (id === 'cfgNightMissedCall') HUB.config.night_missed_call_enabled = isChecked;
    else if (id === 'cfgSendWelcome') HUB.config.send_welcome = isChecked;
    else if (id === 'cfgSendBookingGroup') HUB.config.send_booking_group = isChecked;
    else if (id === 'cfgSendLeadsGroup') HUB.config.send_leads_group = isChecked;
    else if (id === 'cfgSendInvestorBooking') {
      HUB.config.send_investor_booking = isChecked;
      HUB.config.require_investor_preview = !isChecked;
    }
    else if (id === 'cfgDaily1PmCheckin') HUB.config.send_daily_1pm_checkin = isChecked;
    else if (id === 'cfgDaily6PmVehicle') HUB.config.send_daily_6pm_vehicle = isChecked;
    else if (id === 'cfgDaily7PmGuestDetails') HUB.config.send_daily_7pm_guest_details = isChecked;
    else if (id === 'cfgStaySupportGroups') HUB.config.send_stay_support_groups = isChecked;
    else if (id === 'cfgMotorReminder3h') HUB.config.motor_reminder_3h_enabled = isChecked;
    else if (id === 'cfgAuto1159PmInvestor') {
      HUB.config.auto_1159pm_investor_enabled = isChecked;
      HUB.config.auto_10am_investor_enabled = isChecked;
    }
    else if (id === 'cfgInvestorReminder11Pm') HUB.config.investor_reminder_11pm_enabled = isChecked;
    else if (id === 'cfgDailyCheckoutList') HUB.config.send_daily_checkout_list = isChecked;
    else if (id === 'cfgCheckout10AmReminder') HUB.config.send_10am_checkout_reminder = isChecked;
    else if (id === 'cfgCaretakerAlerts') HUB.config.caretaker_alerts_enabled = isChecked;
    else if (id === 'cfgCheckoutReview') HUB.config.send_checkout_review = isChecked;
    else if (id === 'cfgPendingPayId8Pm') HUB.config.pending_pay_id_8pm_enabled = isChecked;
    else if (id === 'cfgCarPhoto10Pm') HUB.config.car_photo_10pm_enabled = isChecked;
    else if (id === 'cfgLaptopReminder1230') HUB.config.laptop_reminder_1230_enabled = isChecked;
    else if (id === 'cfgSendInvestor') HUB.config.send_investor_reports = isChecked;
    else if (id === 'cfgInvestorGroupReport') HUB.config.investor_group_report_enabled = isChecked;
    else if (id === 'cfgSendCheckout') HUB.config.send_checkout = isChecked;

    await saveCloudAndLocalConfig(HUB.config);
    updateHeaderSenderBadge();

    const switchNames = {
      cfgAutoSend: 'Master Automation',
      cfgAiAutoReply: 'AI Auto-Reply Concierge',
      cfgNightMissedCall: 'Night Missed Call Helpline',
      cfgSendWelcome: 'Guest Booking Pass',
      cfgSendBookingGroup: 'Booking Data Group Alert',
      cfgSendLeadsGroup: 'Follow-up Leads Group Auto-Share',
      cfgSendInvestorBooking: 'Instant Investor Alert on Every Booking',
      cfgDaily1PmCheckin: 'Daily Guest Check-in Batch',
      cfgDaily6PmVehicle: 'Car Registration Request (Check-in Day Only)',
      cfgDaily7PmGuestDetails: 'Caretaker & Owner Details (Check-in Day Only)',
      cfgStaySupportGroups: 'Stay Support Groups (Staff-only + Guest Invite Link)',
      cfgMotorReminder3h: 'Periodic Motor Reminder (Booking Data)',
      cfgAuto1159PmInvestor: 'Auto Pending Investor Schedule',
      cfgInvestorReminder11Pm: 'Admin Investor Update Reminder',
      cfgDailyCheckoutList: 'Aaj Checkout Hai Group List',
      cfgCheckout10AmReminder: '10 AM Checkout & Extend Reminder',
      cfgCaretakerAlerts: 'Property-Wise Caretaker Alerts',
      cfgPendingPayId8Pm: 'Pending Payment & ID Alert',
      cfgCarPhoto10Pm: 'Car Photo Reminder (Group)',
      cfgLaptopReminder1230: 'Gateway Startup Reminder',
      cfgSendInvestor: 'Investor Monthly Reports',
      cfgInvestorGroupReport: 'Investor Group Report (Admin Approval)',
      cfgSendCheckout: 'Checkout Review Message'
    };
    const sName = switchNames[id] || 'Automation Rule';
    if (window.fsn?.toast) {
      fsn.toast(`${sName}: ${isChecked ? '🟢 ON (Active)' : '⚪ OFF (Disabled)'}`);
    }
  };

  const PROPERTY_ROSTER = [
    { key: '101-Pink Paradise', roomId: 'VIL-108', name: 'Pink Paradise Villa (3rd Floor)', defaultGroup: '120363427551867491@g.us' },
    { key: '102-Yellow House', roomId: 'VIL-105', name: 'The Yellow House (Ground Floor)', defaultGroup: '120363427551867491@g.us' },
    { key: '103-Green Forest', roomId: 'VIL-106', name: 'Green Forest View (2nd Floor)', defaultGroup: '120363427551867491@g.us' },
    { key: '104-Celebrity Garden', roomId: 'LUL-402', name: 'Celebrity Garden (FLAT402)', defaultGroup: '120363427551867491@g.us' },
    { key: '105-Unique 3BHK', roomId: 'GOM-302', name: 'The Unique 3BHK (FLAT302)', defaultGroup: '120363427249232463@g.us' },
    { key: '106-Light Green', roomId: 'GOM-301', name: 'The Light Green (FLAT301)', defaultGroup: '120363409825792343@g.us' },
    { key: '107-Starlight Blue', roomId: 'GOM-501', name: 'Starlight Blue PentHouse (FLAT501)', defaultGroup: '120363411439466222@g.us' },
    { key: '108-Black Beauty', roomId: 'GOM-102', name: 'Black Beauty (FLAT102)', defaultGroup: '120363427249232463@g.us' },
    { key: '109-Nawabi Stay', roomId: 'GOM-401', name: 'The Nawabi Stay (FLAT401)', defaultGroup: '120363426678446574@g.us' },
    { key: '110-Gomti Grand Villa', roomId: 'VIL-101', name: 'Gomti Grand Villa (Entire Estate)', defaultGroup: '120363412244446528@g.us' },
    { key: '111-Green House', roomId: 'VIL-104', name: 'The Green House (1st Floor)', defaultGroup: '120363427551867491@g.us' },
    { key: '112-Pink House', roomId: 'VIL-103', name: 'The Pink House (2nd & 3rd Floor)', defaultGroup: '120363427551867491@g.us' },
    { key: '113-Brown Flat', roomId: 'GOM-202', name: 'The Brown Flat (FLAT202)', defaultGroup: '120363412078246077@g.us' },
    { key: '114-Velvet House', roomId: 'VIL-107', name: 'The Velvet House (1st Floor)', defaultGroup: '120363427551867491@g.us' },
    { key: '115-Royal White', roomId: 'VIL-102', name: 'Royal White House (Presidential Estate)', defaultGroup: '120363412244446528@g.us' },
    { key: '116-Dark Blue', roomId: 'GOM-201', name: 'The Dark Blue (FLAT201)', defaultGroup: '120363430510952329@g.us' },
    { key: '117-RedRose Palace', roomId: 'GOM-101', name: 'RedRose Palace (FLAT101)', defaultGroup: '120363411536897935@g.us' },
    { key: 'FLAT402-The Tehzeeb Nest', roomId: 'Flat 402', name: 'The Tehzeeb Nest (FLAT402)', defaultGroup: '120363433396490743@g.us' },
    { key: 'GOM-502', roomId: 'GOM-502', name: 'Sukoon Stay (FLAT502)', defaultGroup: '120363433396490743@g.us' },
    { key: '101-The Luxe Haven', roomId: 'LUL-101', name: 'The Luxe Haven (101)', defaultGroup: '120363427551867491@g.us' },
    { key: 'VIL-110-Spacious Royal', roomId: 'VIL-110', name: 'The Spacious Royal Villa (110)', defaultGroup: '120363427551867491@g.us' }
  ];

  window.togglePropGroupRoute = async function(key) {
    if (!ensureWhatsAppAdminAccess()) return;
    HUB.config = HUB.config || {};
    HUB.config.investor_groups = HUB.config.investor_groups || {};
    const item = PROPERTY_ROSTER.find(p => p.key === key || p.roomId === key);
    const defGroup = item ? item.defaultGroup : '120363427551867491@g.us';
    const rId = item?.roomId || key;

    const current = HUB.config.investor_groups[rId] !== undefined ? HUB.config.investor_groups[rId] : HUB.config.investor_groups[key];
    const isCurrentlyDisabled = (current === 'disabled' || current === 'off' || current === '' || current === false);
    const nextVal = isCurrentlyDisabled ? defGroup : 'disabled';

    HUB.config.investor_groups[key] = nextVal;
    HUB.config.investor_groups[rId] = nextVal;
    if (item?.name) {
      const shortKey = item.name.split(' (')[0];
      HUB.config.investor_groups[shortKey] = nextVal;
    }

    await saveCloudAndLocalConfig(HUB.config);
    const el = document.getElementById('hubBody');
    if (el && HUB.activeTab === 'settings') el.innerHTML = renderSettingsTab();
    if (window.fsn?.toast) {
      fsn.toast(`${item?.name || key}: Group alert is now ${isCurrentlyDisabled ? '🟢 ACTIVE' : '⚪ OFF'}`);
    }
  };

  window.setAllPropertyAlerts = async function(enable) {
    if (!ensureWhatsAppAdminAccess()) return;
    HUB.config = HUB.config || {};
    HUB.config.investor_groups = HUB.config.investor_groups || {};

    PROPERTY_ROSTER.forEach(p => {
      const nextVal = enable ? p.defaultGroup : 'disabled';
      HUB.config.investor_groups[p.key] = nextVal;
      if (p.roomId) HUB.config.investor_groups[p.roomId] = nextVal;
      const shortKey = p.name.split(' (')[0];
      HUB.config.investor_groups[shortKey] = nextVal;
    });

    await saveCloudAndLocalConfig(HUB.config);
    const el = document.getElementById('hubBody');
    if (el && HUB.activeTab === 'settings') el.innerHTML = renderSettingsTab();
    if (window.fsn?.toast) {
      fsn.toast(enable ? '🟢 All property group alerts ENABLED' : '⚪ All property group alerts SILENCED');
    }
  };

  window.updatePropGroupTarget = async function(key, val) {
    if (!ensureWhatsAppAdminAccess()) return;
    HUB.config = HUB.config || {};
    HUB.config.investor_groups = HUB.config.investor_groups || {};
    const item = PROPERTY_ROSTER.find(p => p.key === key || p.roomId === key);
    const list = normalizeGroupTargets(val);
    const stored = list.length > 1 ? list : (list.length === 1 ? list[0] : val.trim());
    HUB.config.investor_groups[key] = stored;
    if (item?.roomId) HUB.config.investor_groups[item.roomId] = stored;
    await saveCloudAndLocalConfig(HUB.config);
  };

  function renderSettingsTab() {
    const c = HUB.config || {};
    const groupsJson = JSON.stringify(c.investor_groups || {}, null, 2);

    const invSyncRows = Array.isArray(c.investor_table_sync) && c.investor_table_sync.length
      ? c.investor_table_sync.map(item => `
          <tr style="border-bottom:1px solid #F1F5F9;">
            <td style="padding:8px 10px;">
              <div style="font-weight:700;color:#0F172A;font-size:12px;">${escapeHtml(item.nickname)}</div>
              <div style="font-size:10.5px;color:#64748B;font-family:monospace;">${escapeHtml(item.room_id)}</div>
            </td>
            <td style="padding:8px 10px;font-size:11.5px;color:#334155;">
              ${item.investors.length
                ? item.investors.map(i => `<div>👤 <b>${escapeHtml(i.name)}</b> <span style="color:#64748B;">(${i.share_percent}%)</span></div>`).join('')
                : '<span style="color:#94A3B8;">No linked investor</span>'}
            </td>
            <td style="padding:8px 10px;font-size:11px;color:#0F172A;">
              ${item.disabled
                ? '<span style="color:#DC2626;font-weight:700;">⚪ Disabled</span>'
                : (item.groups.length
                  ? item.groups.map(g => `<div style="font-weight:700;color:#15803D;">💬 ${escapeHtml(g.subject)}</div>`).join('')
                  : '<span style="color:#D97706;">⚠️ No WhatsApp group matched</span>')}
            </td>
          </tr>
        `).join('')
      : `<tr><td colspan="3" style="padding:14px;text-align:center;color:#64748B;font-size:12px;">Click <b>🔄 Sync Investor Table → Groups</b> to pull co-investors &amp; multi-property links from Supabase.</td></tr>`;

    const propRows = PROPERTY_ROSTER.map(p => {
      const map = c.investor_groups || {};
      const current = map[p.roomId] !== undefined ? map[p.roomId] : (map[p.key] !== undefined ? map[p.key] : (map[p.name] !== undefined ? map[p.name] : p.defaultGroup));
      const isEnabled = (current !== 'disabled' && current !== 'off' && current !== '' && current !== false);
      const targetVal = isEnabled ? (Array.isArray(current) ? current.join(', ') : (current || p.defaultGroup)) : '';

      return `
        <tr style="border-bottom:1px solid #F1F5F9;transition:background 0.15s ease;">
          <td style="padding:10px 12px;">
            <div style="font-weight:700;color:#0F172A;font-size:12.5px;">${escapeHtml(p.name)}</div>
            <div style="font-size:11px;color:#94A3B8;font-family:monospace;">${escapeHtml(p.roomId || p.key)}</div>
          </td>
          <td style="padding:10px 12px;white-space:nowrap;">
            <button type="button" onclick="togglePropGroupRoute('${p.key}')" style="
              border:1.5px solid ${isEnabled ? '#86EFAC' : '#CBD5E1'};
              background:${isEnabled ? '#DCFCE7' : '#F1F5F9'};
              color:${isEnabled ? '#15803D' : '#64748B'};
              font-weight:800;
              font-size:11.5px;
              padding:5px 12px;
              border-radius:20px;
              cursor:pointer;
              transition:all 0.15s ease;
            ">
              ${isEnabled ? '🟢 ACTIVE (ON)' : '⚪ OFF (DISABLED)'}
            </button>
          </td>
          <td style="padding:10px 12px;">
            <input 
              type="text" 
              value="${escapeHtml(targetVal)}" 
              placeholder="${isEnabled ? 'Group ID or Phone (e.g. 120363...@g.us)' : 'Alerts Disabled for this Property'}"
              ${!isEnabled ? 'disabled style="width:100%;box-sizing:border-box;background:#F8FAFC;color:#94A3B8;border:1px solid #E2E8F0;border-radius:6px;padding:6px 10px;font-family:monospace;font-size:11.5px;"' : 'style="width:100%;box-sizing:border-box;background:#FFFFFF;color:#0F172A;border:1px solid #CBD5E1;border-radius:6px;padding:6px 10px;font-family:monospace;font-size:11.5px;"'}
              onchange="updatePropGroupTarget('${p.key}', this.value)"
            />
          </td>
        </tr>
      `;
    }).join('');

    const tInpStyle = 'padding:3px 6px;border:1px solid #CBD5E1;border-radius:6px;font-size:11.5px;font-weight:700;color:#0F172A;background:#F8FAFC;height:26px;box-sizing:border-box;';
    const tLblStyle = 'font-size:10.5px;font-weight:700;color:#475569;display:inline-flex;align-items:center;gap:4px;';

    return `
      <div class="card">
        <h3 style="margin:0 0 4px 0;color:#0F172A;">⚡ WhatsApp Automation &amp; Custom Schedules</h3>
        <p style="color:#64748B;font-size:12px;margin:0 0 16px 0;">
          Har automation ko aap yahin se ON/OFF kar sakte hain aur uska timing / interval directly change kar sakte hain.
        </p>

        <!-- 1-Button Master Automation Switch -->
        <div style="margin-bottom:18px;">
          ${renderSwitchCard({
            id: 'cfgAutoSend',
            checked: HUB.config.auto_send_enabled !== false,
            title: '⚡ Master WhatsApp Automation Switch',
            subtitle: 'OFF karne par koi bhi auto-message, group alert, night call reply ya scheduler nahi chalega.'
          })}
        </div>

        <h4 style="margin:0 0 10px 0;color:#0F172A;font-size:13.5px;font-weight:800;">Automation Rules &amp; Editable Timings</h4>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(285px,1fr));gap:9px;margin-bottom:14px;">
          ${renderSwitchCard({
            id: 'cfgAiAutoReply',
            checked: c.ai_auto_reply_enabled === true,
            title: '🤖 AI Auto-Reply Concierge',
            subtitle: 'CRM booking pehchanta hai, Hindi/Hinglish reply, PDF & Maps bhejta hai.',
            footerHtml: `<label style="${tLblStyle}">⏸️ Human Pause <input type="number" id="cfgHumanPauseMin" min="1" max="60" value="${Number(c.human_pause_minutes || 4)}" onchange="window.updateHubScheduleSetting('human_pause_minutes', Number(this.value)||4, {label:'Human Pause (min)'})" style="${tInpStyle}width:52px;" /> min</label>`
          })}
          ${renderSwitchCard({
            id: 'cfgNightMissedCall',
            checked: c.night_missed_call_enabled !== false,
            title: '📞 Night Missed Call Helpline',
            subtitle: 'Raat missed call par grace wait ke baad Caretaker + Firoz/Shahanshah number bhejta hai.',
            footerHtml: `<label style="${tLblStyle}">🌙 From <input type="time" id="cfgNightStartTime" value="${escapeHtml(c.night_call_start_time || '23:00')}" onchange="window.updateHubScheduleSetting('night_call_start_time', this.value, {label:'Night Call Start'})" style="${tInpStyle}" /></label><label style="${tLblStyle}">To <input type="time" id="cfgNightEndTime" value="${escapeHtml(c.night_call_end_time || '10:00')}" onchange="window.updateHubScheduleSetting('night_call_end_time', this.value, {label:'Night Call End'})" style="${tInpStyle}" /></label><label style="${tLblStyle}">Wait <input type="number" id="cfgNightGraceSec" min="10" max="600" value="${Number(c.night_call_grace_sec || 150)}" onchange="window.updateHubScheduleSetting('night_call_grace_sec', Number(this.value)||150, {label:'Night Call Grace (sec)'})" style="${tInpStyle}width:56px;" />s</label>`
          })}
          ${renderSwitchCard({
            id: 'cfgSendWelcome',
            checked: c.send_welcome === true,
            title: '🔑 Guest Welcome &amp; Check-In Pass',
            subtitle: 'New booking par confirmation pass + pre-check-in reminder bhejta hai.',
            footerHtml: `<label style="${tLblStyle}">⏳ Pre-Checkin Reminder <input type="number" id="cfgPreCheckinHours" min="0" max="24" value="${Number(c.pre_checkin_hours_before ?? 5)}" onchange="window.updateHubScheduleSetting('pre_checkin_hours_before', Number(this.value), {label:'Pre-Checkin Hours Before'})" style="${tInpStyle}width:50px;" />h pehle</label>`
          })}
          ${renderSwitchCard({
            id: 'cfgSendBookingGroup',
            checked: c.send_booking_group === true,
            title: '🛎️ 📒Booking Data Group Alert',
            subtitle: 'Check-in se pehle ya confirm par 📒Booking Data group me alert dalta hai.',
            footerHtml: `<span style="font-size:10.5px;color:#64748B;">⏰ Check-in ke <b>${Number(c.pre_checkin_hours_before ?? 5)}h</b> pehle window (Guest Welcome card se adjust karein)</span>`
          })}
          ${renderSwitchCard({
            id: 'cfgSendLeadsGroup',
            checked: c.send_leads_group !== false,
            title: '🎯 Follow-up Leads Group Auto-Share',
            subtitle: 'Har new lead ka short card Follow-up Leads group me bhejta hai.',
            footerHtml: `<label style="${tLblStyle}">⏱️ Update Cooldown <input type="number" id="cfgLeadCooldownMin" min="1" max="180" value="${Number(c.lead_update_cooldown_min || 10)}" onchange="window.updateHubScheduleSetting('lead_update_cooldown_min', Number(this.value)||20, {label:'Lead Cooldown (min)'})" style="${tInpStyle}width:52px;" /> min</label>`
          })}
          ${renderSwitchCard({
            id: 'cfgSendInvestorBooking',
            checked: c.send_investor_booking === true,
            title: '⚡ Instant Investor Alert (OFF Rakhein)',
            subtitle: 'ON par booking bante hi Investor group me turant jayega.'
          })}
          ${renderSwitchCard({
            id: 'cfgAuto1159PmInvestor',
            checked: c.auto_1159pm_investor_enabled !== false,
            title: '🕚 Investor Auto-Schedule (Night + Morning)',
            subtitle: 'Pending / Khali→Booked Investor updates auto-send karta hai.',
            footerHtml: `<label style="${tLblStyle}">🌙 Night <input type="time" id="cfgInvestorAutoTime" value="${escapeHtml(c.investor_auto_time || '23:59')}" onchange="window.updateHubScheduleSetting('investor_auto_time', this.value, {label:'Investor Night Time'})" style="${tInpStyle}" /></label><label style="${tLblStyle}">☀️ Morning <input type="time" id="cfgInvestorMorningTime" value="${escapeHtml(c.investor_morning_time || '10:00')}" onchange="window.updateHubScheduleSetting('investor_morning_time', this.value, {label:'Investor Morning Time'})" style="${tInpStyle}" /></label>`
          })}
          ${renderSwitchCard({
            id: 'cfgInvestorGroupReport',
            checked: c.investor_group_report_enabled === true,
            title: '📊 Investor Group Report (Admin Approval)',
            subtitle: 'OFF (default): report nahi jayegi. ON + neeche allow month tick karein — sirf tick month ki report group me jayegi (Dec expense proper hone par tick karein). Abhi test sirf Gomti Grand group me hai. Report ke saath PDF download link bhi jayega.',
            footerHtml: (()=>{ const months=[]; const d=new Date(); for(let i=5;i>=-1;i--){ const x=new Date(d.getFullYear(),d.getMonth()-i,1); const k=x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0'); if(k>='2026-11') months.push(k);} const allowed=Array.isArray(c.investor_report_allowed_months)&&c.investor_report_allowed_months.length?c.investor_report_allowed_months:['2026-11']; return '<span style="'+tLblStyle+'">📅 Allow months:</span>'+months.map(k=>'<label style="'+tLblStyle+'"><input type="checkbox" '+(allowed.includes(k)?'checked':'')+' onchange="window.toggleInvestorReportMonth(\''+k+'\',this.checked)"> '+k+'</label>').join(''); })()
          })}
          ${renderSwitchCard({
            id: 'cfgInvestorReminder11Pm',
            checked: c.investor_reminder_11pm_enabled !== false,
            title: '⏰ Admin Investor Reminder (Aapko Alert)',
            subtitle: 'Pending Investor updates share karne ka reminder admin phone par bhejta hai.',
            footerHtml: `<label style="${tLblStyle}">🌙 Night <input type="time" id="cfgInvestorReminderTime" value="${escapeHtml(c.investor_reminder_time || '23:00')}" onchange="window.updateHubScheduleSetting('investor_reminder_time', this.value, {label:'Investor Reminder Night'})" style="${tInpStyle}" /></label><label style="${tLblStyle}">☀️ Morning <input type="time" id="cfgInvestorMorningRemTime" value="${escapeHtml(c.investor_morning_reminder_time || '10:00')}" onchange="window.updateHubScheduleSetting('investor_morning_reminder_time', this.value, {label:'Investor Reminder Morning'})" style="${tInpStyle}" /></label>`
          })}
          ${renderSwitchCard({
            id: 'cfgDaily6PmVehicle',
            checked: c.send_daily_6pm_vehicle !== false,
            title: '🚗 Car Registration Prompt (Guests)',
            subtitle: 'Check-in date wale guest se Car Model aur Reg No mangta hai.',
            footerHtml: `<label style="${tLblStyle}">🕒 Time <input type="time" id="cfgCarRegTime" value="${escapeHtml(c.car_reg_time || '14:30')}" onchange="window.updateHubScheduleSetting('car_reg_time', this.value, {label:'Car Registration Time'})" style="${tInpStyle}" /></label><label style="${tLblStyle}">⏱️ New Bk Delay <input type="number" id="cfgCarRegDelayMin" min="5" max="240" value="${Number(c.car_reg_delay_min || 30)}" onchange="window.updateHubScheduleSetting('car_reg_delay_min', Number(this.value)||30, {label:'Car Delay (min)'})" style="${tInpStyle}width:52px;" />m</label>`
          })}
          ${renderSwitchCard({
            id: 'cfgDaily7PmGuestDetails',
            checked: c.send_daily_7pm_guest_details !== false,
            title: '🛡️ Caretaker &amp; Owner Contacts (To Guest)',
            subtitle: 'Check-in Date wale guest ko cluster Caretaker &amp; Owners number bhejta hai.',
            footerHtml: `<label style="${tLblStyle}">🕒 Daily Time <input type="time" id="cfgCaretakerContactsTime" value="${escapeHtml(c.caretaker_contacts_time || '14:00')}" onchange="window.updateHubScheduleSetting('caretaker_contacts_time', this.value, {label:'Caretaker Contacts Time'})" style="${tInpStyle}" /></label>`
          })}
          ${renderSwitchCard({
            id: 'cfgStaySupportGroups',
            checked: c.send_stay_support_groups !== false,
            title: '👥 Stay Support Groups (Staff-only + Guest Invite Link)',
            subtitle: 'Group staff-only banta hai, guest direct-add kabhi nahi. Booking guest ko ek invite-link message 11 baje ke baad 3–5 min gap se jata hai; join karna guest ki marzi.',
            footerHtml: `<label style="${tLblStyle}">🕒 After <input type="time" id="cfgStayGroupAfterTime" value="${escapeHtml(c.stay_group_after_time || '11:00')}" onchange="window.updateHubScheduleSetting('stay_group_after_time', this.value, {label:'Stay Groups After Time'})" style="${tInpStyle}" /></label><label style="${tLblStyle}">🌙 Invite Till <input type="time" id="cfgStayGroupInviteUntil" value="${escapeHtml(c.stay_group_invite_until_time || '21:00')}" onchange="window.updateHubScheduleSetting('stay_group_invite_until_time', this.value, {label:'Guest Invite Till Time'})" style="${tInpStyle}" /></label><label style="${tLblStyle}">✉️ Daily Invite Cap <input type="number" id="cfgStayGroupInviteCap" min="1" max="20" value="${Number(c.stay_group_invite_daily_cap || 20)}" onchange="window.updateHubScheduleSetting('stay_group_invite_daily_cap', Math.min(20,Math.max(1,Number(this.value)||20)), {label:'Guest Invite Daily Cap'})" style="${tInpStyle}width:52px;" /></label><label style="${tLblStyle}">📅 From <input type="date" id="cfgStayGroupStartDate" value="${escapeHtml(c.stay_group_start_date || '2026-12-27')}" onchange="window.updateHubScheduleSetting('stay_group_start_date', this.value, {label:'Stay Groups Start Date'})" style="${tInpStyle}" /></label><div style="flex-basis:100%;"><label style="${tLblStyle}">✉️ Guest Invite Message (placeholders: {guest_name} {property} {check_in} {check_out} {invite_link} {wifi_password})</label><textarea id="cfgStayGroupInviteTemplate" rows="4" style="width:100%;box-sizing:border-box;border:1px solid #CBD5E1;border-radius:10px;padding:8px;font-size:12px;" onchange="window.updateHubScheduleSetting('stay_group_invite_message_template', this.value, {label:'Guest Invite Message'})">${escapeHtml(c.stay_group_invite_message_template || '')}</textarea></div>`
          })}
          ${renderSwitchCard({
            id: 'cfgMotorReminder3h',
            checked: c.motor_reminder_3h_enabled !== false,
            title: '🚿 Periodic Motor Duty (📒Booking Data)',
            subtitle: 'Group me paani/motor duty reminder schedule ke hisab se bhejta hai.',
            footerHtml: `<label style="${tLblStyle}">🔁 Every <select id="cfgMotorIntervalHours" onchange="window.updateHubScheduleSetting('motor_interval_hours', Number(this.value)||3, {label:'Motor Interval (hrs)'})" style="${tInpStyle}">${[1,2,3,4,6,8,12].map(h => `<option value="${h}" ${Number(c.motor_interval_hours || 3) === h ? 'selected' : ''}>${h}h</option>`).join('')}</select></label><label style="${tLblStyle}">Start Hr <input type="number" id="cfgMotorStartHour" min="0" max="23" value="${Number(c.motor_start_hour ?? 0)}" onchange="window.updateHubScheduleSetting('motor_start_hour', Math.min(23,Math.max(0,Number(this.value)||0)), {label:'Motor Start Hour'})" style="${tInpStyle}width:46px;" />:00</label>`
          })}
          ${renderSwitchCard({
            id: 'cfgDailyCheckoutList',
            checked: c.send_daily_checkout_list !== false,
            title: '🚪 "Aaj Checkout Hai" Group List',
            subtitle: 'Daily checkout flats ki cluster list 📒Booking Data group me dalta hai.',
            footerHtml: `<label style="${tLblStyle}">🕒 Time <input type="time" id="cfgCheckoutListTime" value="${escapeHtml(c.checkout_list_time || '09:30')}" onchange="window.updateHubScheduleSetting('checkout_list_time', this.value, {label:'Checkout List Time'})" style="${tInpStyle}" /></label>`
          })}
          ${renderSwitchCard({
            id: 'cfgCheckout10AmReminder',
            checked: c.send_10am_checkout_reminder !== false,
            title: '⏰ 10:00 AM Checkout &amp; Extend Ask (In Group)',
            subtitle: 'Checkout guests ko group me 11 AM checkout + stay extend payment prompt bhejta hai.',
            footerHtml: `<label style="${tLblStyle}">🕒 Time <input type="time" id="cfgCheckout10AmTime" value="${escapeHtml(c.checkout_10am_reminder_time || '10:00')}" onchange="window.updateHubScheduleSetting('checkout_10am_reminder_time', this.value, {label:'10 AM Checkout Reminder'})" style="${tInpStyle}" /></label>`
          })}
          ${renderSwitchCard({
            id: 'cfgCaretakerAlerts',
            checked: c.caretaker_alerts_enabled !== false,
            title: '👷 Caretaker Property Alerts (Personal WhatsApp)',
            subtitle: 'Caretakers ko Morning Checkout, Check-in Kiosk &amp; Night Due alert bhejta hai.',
            footerHtml: `<label style="${tLblStyle}">☀️ <input type="time" id="cfgCaretakerMorningTime" value="${escapeHtml(c.caretaker_morning_time || '09:00')}" onchange="window.updateHubScheduleSetting('caretaker_morning_time', this.value, {label:'Caretaker Morning'})" style="${tInpStyle}" /></label><label style="${tLblStyle}">🛎️ <input type="time" id="cfgCaretakerKioskTime" value="${escapeHtml(c.caretaker_kiosk_time || '12:30')}" onchange="window.updateHubScheduleSetting('caretaker_kiosk_time', this.value, {label:'Caretaker Kiosk'})" style="${tInpStyle}" /></label><label style="${tLblStyle}">🌙 <input type="time" id="cfgCaretakerNightTime" value="${escapeHtml(c.caretaker_night_time || '21:00')}" onchange="window.updateHubScheduleSetting('caretaker_night_time', this.value, {label:'Caretaker Night'})" style="${tInpStyle}" /></label>`
          })}
          ${renderSwitchCard({
            id: 'cfgCheckoutReview',
            checked: c.send_checkout_review !== false,
            title: '⭐ Google Review Auto-Ask (Post-Checkout)',
            subtitle: 'Checkout ke baad guest ko Thank-You + Google Review link bhejta hai.',
            footerHtml: `<label style="${tLblStyle}">🕒 Time <input type="time" id="cfgCheckoutReviewTime" value="${escapeHtml(c.checkout_review_time || '11:15')}" onchange="window.updateHubScheduleSetting('checkout_review_time', this.value, {label:'Checkout Review Time'})" style="${tInpStyle}" /></label>`
          })}
          ${renderSwitchCard({
            id: 'cfgPendingPayId8Pm',
            checked: c.pending_pay_id_8pm_enabled !== false,
            title: '⚠️ Pending Payment &amp; ID Collection',
            subtitle: 'Jis guest ka payment/ID pending hai uski list 📒Booking Data me dalta hai.',
            footerHtml: `<label style="${tLblStyle}">🕒 Time <input type="time" id="cfgPendingPayIdTime" value="${escapeHtml(c.pending_pay_id_time || '20:00')}" onchange="window.updateHubScheduleSetting('pending_pay_id_time', this.value, {label:'Pending Pay/ID Time'})" style="${tInpStyle}" /></label>`
          })}
          ${renderSwitchCard({
            id: 'cfgCarPhoto10Pm',
            checked: c.car_photo_10pm_enabled !== false,
            title: '🚗 Night Car Photo Reminder (Group)',
            subtitle: 'Aniket, Shuaib &amp; Arman ko group me car photos dalne ka reminder.',
            footerHtml: `<label style="${tLblStyle}">🕒 Time <input type="time" id="cfgCarPhotoTime" value="${escapeHtml(c.car_photo_reminder_time || '22:00')}" onchange="window.updateHubScheduleSetting('car_photo_reminder_time', this.value, {label:'Car Photo Reminder Time'})" style="${tInpStyle}" /></label>`
          })}
          ${renderSwitchCard({
            id: 'cfgDaily1PmCheckin',
            checked: c.send_daily_1pm_checkin === true,
            title: '🕐 Daily Guest Check-in Batch (Optional)',
            subtitle: 'ON karne par check-in date guests ko daily batch pass + maps bhejta hai.',
            footerHtml: `<label style="${tLblStyle}">🕒 Time <input type="time" id="cfgDaily1PmTime" value="${escapeHtml(c.daily_1pm_checkin_time || '13:00')}" onchange="window.updateHubScheduleSetting('daily_1pm_checkin_time', this.value, {label:'Daily Check-in Pass Time'})" style="${tInpStyle}" /></label>`
          })}
        </div>

        <!-- Compact Dispatch Console -->
        <div style="margin-bottom:14px;background:#F8FAFC;padding:12px 14px;border-radius:12px;border:1px solid #E2E8F0;">
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px;">
            <!-- Card 1: Investor Send -->
            <div style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <strong style="font-size:12.5px;color:#0F172A;">💼 Investor Dispatch (11:59 PM + 10 AM)</strong>
                <span style="font-size:10px;font-weight:700;color:#166534;background:#DCFCE7;padding:2px 7px;border-radius:999px;">Manual Ready</span>
              </div>
              <div style="display:flex;gap:6px;">
                <button type="button" id="btnPreview1Pm" onclick="window.openInvestorPreviewModal()" style="flex:1;background:#15803D;color:#fff;border:none;padding:7px 8px;border-radius:7px;font-weight:700;font-size:11.5px;cursor:pointer;">📤 Preview &amp; Send</button>
                <button type="button" id="btnSmartSendInv" onclick="window.sendToInvestorsOneClick()" style="flex:1;background:#EEF2FF;color:#3730A3;border:1px solid #C7D2FE;padding:7px 8px;border-radius:7px;font-weight:700;font-size:11.5px;cursor:pointer;">⚡ Send Pending</button>
              </div>
            </div>

            <!-- Card 2: Guest 2 PM Schedules -->
            <div style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:6px;">
              <strong style="font-size:12.5px;color:#0F172A;">🛡️ Guest 2:00 PM Schedules (Edit Before Send)</strong>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" id="btnRun6PmVehicle" onclick="window.triggerManual6PmVehicle()" style="flex:1;background:#3A071E;color:#fff;border:none;padding:7px 8px;border-radius:7px;font-weight:700;font-size:11px;cursor:pointer;">🚗 2PM Car Prompt</button>
                <button type="button" id="btnRun7PmContacts" onclick="window.triggerManual7PmGuestDetails()" style="flex:1;background:#6D28D9;color:#fff;border:none;padding:7px 8px;border-radius:7px;font-weight:700;font-size:11px;cursor:pointer;">🛡️ 2PM Caretaker</button>
                <button type="button" id="btnStaySupportGroups" onclick="window.openStaySupportGroupsModal()" style="flex:1;background:#0F766E;color:#fff;border:none;padding:7px 8px;border-radius:7px;font-weight:700;font-size:11px;cursor:pointer;">👥 Stay Groups</button>
              </div>
            </div>

            <!-- Card 3: Admin Reminder Phone -->
            <div style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">
              <strong style="font-size:12.5px;color:#0F172A;">📲 Admin Alert Number(s)</strong>
              <div style="display:flex;gap:6px;align-items:center;">
                <input type="text" id="cfgReminderPhones" value="${c.reminder_phones || '919454470872'}" placeholder="919454470872" style="flex:1;min-width:0;height:32px;padding:4px 8px;border-radius:7px;border:1px solid #CBD5E1;font-family:monospace;font-size:11.5px;" />
                <button type="button" onclick="saveHubSettings()" style="height:32px;padding:0 12px;background:#0F172A;color:#fff;border:none;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;">Save</button>
              </div>
            </div>
          </div>
        </div>

        <h4 style="margin:0 0 10px 0;color:#0F172A;">🤖 AI Concierge Brain (Gemini API Key)</h4>
        <div class="form-group" style="margin-bottom:18px;background:#F8FAFC;padding:12px 14px;border-radius:10px;border:1px solid #E2E8F0;">
          <label for="cfgGeminiApiKey" style="font-weight:700;font-size:12.5px;display:block;margin-bottom:4px;color:#0F172A;">
            ✨ Google Gemini API Key (Optional — Upgrades Smart Concierge to Gemini 2.5 Flash)
          </label>
          <div style="display:flex;gap:8px;align-items:center;">
            <input type="password" id="cfgGeminiApiKey" value="" placeholder="${(c.has_gemini_api_key || c.gemini_api_key) ? 'Saved securely on VPS (enter new key only to replace)' : 'AIzaSy... (Google AI Studio key)'}" style="flex:1;min-width:0;font-family:monospace;padding:8px 10px;border-radius:6px;border:1px solid #CBD5E1;background:#FFFFFF;" />
            <button type="button" onclick="const el=document.getElementById('cfgGeminiApiKey'); if(el) el.type=el.type==='password'?'text':'password';" style="padding:8px 10px;border-radius:6px;border:1px solid #CBD5E1;background:#FFFFFF;font-size:11.5px;font-weight:700;cursor:pointer;">👁️</button>
            <button type="button" onclick="saveHubSettings()" style="padding:8px 14px;border-radius:6px;border:none;background:#0F172A;color:#FFFFFF;font-size:12px;font-weight:700;cursor:pointer;">Save</button>
          </div>
          <div style="font-size:11.5px;color:#64748B;margin-top:4px;">
            Status: <b>${(c.has_gemini_api_key || c.gemini_api_key) ? '🟢 Gemini 2.5 Flash Key Configured (Secured in VPS .env/vault)' : '🟡 Smart Local Concierge Active (Paste Gemini key for full LLM Hinglish chat)'}</b>
          </div>
        </div>

        <h4 style="margin:0 0 10px 0;color:#0F172A;">👥 General Booking Group Identifier</h4>
        <div class="form-group" style="margin-bottom:14px;background:#F8FAFC;padding:12px 14px;border-radius:10px;border:1px solid #E2E8F0;">
          <label style="font-weight:700;font-size:12.5px;display:block;margin-bottom:4px;color:#0F172A;">
            🛎️ Operations / 📒Booking Data Group ID or Phone
          </label>
          <input type="text" id="cfgBookingGroup" value="${c.booking_group_id || '120363425834560086@g.us'}" style="width:100%;box-sizing:border-box;font-family:monospace;padding:8px;border-radius:6px;border:1px solid #CBD5E1;" />
          <div style="font-size:11.5px;color:#64748B;margin-top:4px;">
            Target group receives check-in confirmation alerts 4–5 hrs before arrival when "📒Booking Data Group Alert" toggle is ON.
          </div>
        </div>
        <div class="form-group" style="margin-bottom:18px;background:#FFF7ED;padding:12px 14px;border-radius:10px;border:1px solid #FED7AA;">
          <label style="font-weight:700;font-size:12.5px;display:block;margin-bottom:4px;color:#9A3412;">
            🎯 Follow-up Leads Group ID (Praveen, Firoz &amp; Shahanshah)
          </label>
          <input type="text" id="cfgLeadsGroup" value="${c.leads_group_id || '120363431219140163@g.us'}" style="width:100%;box-sizing:border-box;font-family:monospace;padding:8px;border-radius:6px;border:1px solid #FDBA74;" />
          <div style="font-size:11.5px;color:#9A3412;margin-top:4px;">
            Every new WhatsApp or Website lead is auto-summarized here in short (Name, Mobile No., Property &amp; Dates) for fast team follow-up.
          </div>
        </div>

        <!-- 💼 Investor Table Synced Multi-Investor Routing -->
        <div style="margin-bottom:20px;background:#F8FAFC;border:1.5px solid #CBD5E1;border-radius:12px;padding:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
            <div>
              <h4 style="margin:0;color:#0F172A;font-size:14.5px;">💼 Investor Table → WhatsApp Group Mapping</h4>
              <p style="margin:2px 0 0 0;font-size:12px;color:#64748B;">
                Database ke <b>investors &amp; investor_properties</b> table se 1 ya multiple investors ko unke WhatsApp groups par route karta hai.
              </p>
            </div>
            <button type="button" onclick="window.syncInvestorGroupsFromTable(true)" class="btn-sm" style="background:#4F46E5;color:#fff;border:none;padding:6px 14px;font-size:12px;font-weight:800;border-radius:8px;cursor:pointer;">
              🔄 Sync Investor Table → Groups
            </button>
          </div>
          <div style="max-height:280px;overflow-y:auto;border:1px solid #E2E8F0;border-radius:8px;background:#fff;">
            <table style="width:100%;border-collapse:collapse;font-size:12px;">
              <thead>
                <tr style="background:#F1F5F9;border-bottom:1px solid #E2E8F0;text-align:left;color:#475569;font-size:11px;">
                  <th style="padding:8px 10px;">PROPERTY</th>
                  <th style="padding:8px 10px;">INVESTORS (DB TABLE)</th>
                  <th style="padding:8px 10px;">WHATSAPP GROUP TARGETS</th>
                </tr>
              </thead>
              <tbody>${invSyncRows}</tbody>
            </table>
          </div>
        </div>

        <!-- 🏢 Interactive Property-Wise Group Routing -->
        <div style="margin-bottom:20px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
            <div>
              <h4 style="margin:0;color:#0F172A;font-size:14.5px;">🏢 Property-Wise WhatsApp Group Routing</h4>
              <p style="margin:2px 0 0 0;font-size:12px;color:#64748B;">
                Aap individual properties ke group alerts ko yahin se ek click me ON ya OFF kar sakte hain.
              </p>
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" onclick="setAllPropertyAlerts(true)" class="btn-sm" style="background:#ECFDF5;color:#15803D;border:1px solid #A7F3D0;padding:5px 12px;font-size:11.5px;font-weight:700;border-radius:6px;cursor:pointer;">
                🟢 Enable All Properties
              </button>
              <button type="button" onclick="setAllPropertyAlerts(false)" class="btn-sm" style="background:#FEE2E2;color:#DC2626;border:1px solid #FCA5A5;padding:5px 12px;font-size:11.5px;font-weight:700;border-radius:6px;cursor:pointer;">
                ⚪ Silence All Properties
              </button>
            </div>
          </div>

          <div style="max-height:360px;overflow-y:auto;overflow-x:auto;-webkit-overflow-scrolling:touch;border:1.5px solid #E2E8F0;border-radius:10px;background:#fff;">
            <table style="width:100%;min-width:480px;border-collapse:collapse;font-size:12px;">
              <thead>
                <tr style="background:#F8FAFC;border-bottom:1.5px solid #E2E8F0;text-align:left;color:#475569;font-size:11px;">
                  <th style="padding:10px 12px;">HOMESTAY PROPERTY</th>
                  <th style="padding:10px 12px;">STATUS</th>
                  <th style="padding:10px 12px;">TARGET WHATSAPP GROUP / NUMBER</th>
                </tr>
              </thead>
              <tbody>
                ${propRows}
              </tbody>
            </table>
          </div>
        </div>

        <!-- Advanced JSON editor (collapsible) -->
        <details style="margin-bottom:18px;border:1px solid #E2E8F0;border-radius:8px;padding:10px 14px;background:#F8FAFC;">
          <summary style="font-size:12.5px;font-weight:700;color:#475569;cursor:pointer;">
            🛠️ Advanced: Direct JSON Mapping Editor
          </summary>
          <div style="margin-top:10px;">
            <textarea id="cfgInvestorGroups" style="width:100%;box-sizing:border-box;height:110px;font-family:monospace;font-size:12px;padding:8px;border-radius:6px;border:1px solid #CBD5E1;">${groupsJson}</textarea>
          </div>
        </details>

        <h4 style="margin:0 0 10px 0;color:#0F172A;">🛡️ Official Meta Cloud API (100% Free & Ban-Proof)</h4>
        <div style="font-size:12px;color:#64748B;margin-bottom:12px;background:#FFFBEB;padding:10px 14px;border-radius:8px;border:1px solid #FDE68A;">
          💡 <strong>Official Meta WhatsApp Cloud API</strong>: 1,000 free conversations/month provided by Meta. Zero phone disconnection, runs 24/7 in cloud. Grab credentials from <a href="https://developers.facebook.com" target="_blank" style="color:#3A071E;font-weight:700;">developers.facebook.com</a>.
        </div>

        <div class="form-group" style="margin-bottom:12px;">
          <label style="font-weight:700;font-size:12.5px;display:block;margin-bottom:4px;">Gateway Engine</label>
          <select id="cfgGatewayType" style="width:100%;box-sizing:border-box;padding:8px;border-radius:6px;border:1px solid #CBD5E1;font-weight:600;">
            <option value="meta_cloud_api" ${c.gateway_type === 'meta_cloud_api' ? 'selected' : ''}>🛡️ Official Meta Cloud API (Recommended — Ban-Proof & Cloud 24/7)</option>
            <option value="baileys" ${c.gateway_type === 'baileys' ? 'selected' : ''}>📱 Local Baileys Gateway (QR Code)</option>
          </select>
        </div>

        <div class="form-group" style="margin-bottom:12px;">
          <label style="font-weight:700;font-size:12.5px;display:block;margin-bottom:4px;">Meta Phone Number ID</label>
          <input type="text" id="cfgMetaPhoneId" placeholder="e.g. 104829582910482" value="${c.meta_phone_number_id || ''}" style="width:100%;box-sizing:border-box;font-family:monospace;" />
        </div>

        <div class="form-group" style="margin-bottom:12px;">
          <label style="font-weight:700;font-size:12.5px;display:block;margin-bottom:4px;">WhatsApp Business Account ID (WABA ID)</label>
          <input type="text" id="cfgMetaWabaId" placeholder="e.g. 102948201948201" value="${c.meta_waba_id || ''}" style="width:100%;box-sizing:border-box;font-family:monospace;" />
        </div>

        <div class="form-group" style="margin-bottom:12px;">
          <label style="font-weight:700;font-size:12.5px;display:block;margin-bottom:4px;">Meta Permanent Access Token (System User)</label>
          <input type="password" id="cfgMetaToken" placeholder="${(c.has_meta_access_token || c.meta_access_token) ? 'Saved securely on VPS (enter new token only to replace)' : 'EAAB...'}" value="" style="width:100%;box-sizing:border-box;font-family:monospace;" />
        </div>

        <div class="form-group" style="margin-bottom:14px;">
          <label style="font-weight:700;font-size:12.5px;display:block;margin-bottom:4px;">Meta Webhook Callback URL & Verify Token</label>
          <div style="background:#F8FAFC;padding:8px 12px;border-radius:6px;border:1px solid #E2E8F0;font-family:monospace;font-size:12px;color:#334155;word-break:break-all;">
            <strong>Callback URL:</strong> <code>https://tuhh-gw.103-169-176-42.sslip.io/api/whatsapp/webhook</code><br>
            <strong>Verify Token:</strong> <code>${c.has_meta_verify_token ? 'Secured on VPS (.env)' : (c.meta_verify_token || 'Secured on VPS (.env)')}</code>
          </div>
        </div>

        <div style="display:flex;gap:8px;margin-bottom:18px;">
          <button type="button" onclick="testMetaWhatsApp()" style="padding:9px 14px;background:#3A071E;color:#fff;border:none;border-radius:6px;font-weight:700;cursor:pointer;flex:1;">
            ⚡ Send Test Official WhatsApp via Meta API
          </button>
        </div>

        <h4 style="margin:0 0 10px 0;color:#0F172A;">WhatsApp Gateway Server (Shift Anytime: Cloud VPS · Mac / Windows PC)</h4>
        <div class="form-group" style="margin-bottom:12px;">
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
            <button type="button" onclick="window.switchGatewayPreset('vps')" style="flex:1 1 160px;padding:9px 12px;border-radius:8px;font-weight:800;font-size:12px;cursor:pointer;border:1.5px solid ${getActiveServerKey(c) === 'vps' ? '#5E1438' : '#CBD5E1'};background:${getActiveServerKey(c) === 'vps' ? '#5E1438' : '#F8FAFC'};color:${getActiveServerKey(c) === 'vps' ? '#FFFFFF' : '#334155'};">
              Cloud VPS (103.169.176.42)
            </button>
            <button type="button" onclick="window.switchGatewayPreset('local')" style="flex:1 1 160px;padding:9px 12px;border-radius:8px;font-weight:800;font-size:12px;cursor:pointer;border:1.5px solid ${getActiveServerKey(c) === 'local' ? '#5E1438' : '#CBD5E1'};background:${getActiveServerKey(c) === 'local' ? '#5E1438' : '#F8FAFC'};color:${getActiveServerKey(c) === 'local' ? '#FFFFFF' : '#334155'};">
              Mac / Windows Local (PC)
            </button>
          </div>
          <label style="font-weight:700;font-size:12.5px;display:block;margin-bottom:4px;">Gateway Server URL (Active Primary + Auto-Failover Enabled)</label>
          <input type="text" id="cfgGatewayUrl" value="${c.gateway_url || DEFAULT_GATEWAY_URL}" style="width:100%;box-sizing:border-box;font-family:monospace;margin-bottom:6px;" />
          <div style="font-size:11px;color:#64748B;margin-bottom:8px;">
            By default <b>24×7 Cloud VPS</b> primary rehta hai (laptop ON/OFF ki zaroorat nahi); agar Cloud server offline ho to automatic fallback <b>Mac / Windows Local</b> (<code>localhost:3000</code>) par switch ho jata hai.
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button id="testGatewayBtn" onclick="testWhatsAppGateway()" style="padding:9px 14px;background:#0F172A;color:#fff;border:none;border-radius:6px;font-weight:700;cursor:pointer;white-space:nowrap;flex:1 1 auto;">
              ⚡ Test Gateway Connection
            </button>
            <button type="button" onclick="setHubTab('device')" style="padding:9px 14px;background:#475569;color:#fff;border:none;border-radius:6px;font-weight:700;cursor:pointer;white-space:nowrap;flex:1 1 auto;">
              📱 Scan QR / Switch Number
            </button>
          </div>
        </div>
        <div id="gatewayTestResult" style="margin-bottom:16px;"></div>

        <button onclick="saveHubSettings()" style="width:100%;background:#16A34A;color:#fff;border:none;padding:12px;border-radius:8px;font-weight:800;font-size:14px;cursor:pointer;box-shadow:0 2px 6px rgba(22,163,74,0.3);">
          💾 Save Automation Settings
        </button>
      </div>
    `;
  }

  window.toggleAiAutoReply = async function() {
    if (!ensureWhatsAppAdminAccess()) return;
    await loadConfig();
    const newState = !(HUB.config.ai_auto_reply_enabled === true);
    HUB.config.ai_auto_reply_enabled = newState;
    await saveCloudAndLocalConfig(HUB.config);

    if (window.fsn) fsn.success('AI Auto-Reply', `AI Guest Greeting & Menu is now ${newState ? '🟢 ACTIVE (ON)' : '🛑 TURNED OFF'}`);
    renderWhatsAppHub();
  };

  window.toggleAutoSend = async function() {
    if (!ensureWhatsAppAdminAccess()) return;
    await loadConfig();
    const newState = !HUB.config.auto_send_enabled;
    HUB.config.auto_send_enabled = newState;
    delete HUB.config.dry_run_mode;
    await saveCloudAndLocalConfig(HUB.config);

    if (window.fsn) fsn.success('Updated', `Master Automation is now ${newState ? '🟢 ACTIVE' : '🔴 PAUSED'}`);
    renderWhatsAppHub();
  };

  window.saveHubSettings = async function() {
    if (!ensureWhatsAppAdminAccess()) return;
    let invGroups = HUB.config?.investor_groups || {};
    try {
      const raw = document.getElementById('cfgInvestorGroups')?.value;
      if (raw) invGroups = JSON.parse(raw);
    } catch (e) {
      alert('⚠️ Invalid JSON in Investor Groups mapping!');
      return;
    }

    const stayAfterTime = document.getElementById('cfgStayGroupAfterTime')?.value || HUB.config.stay_group_after_time || '11:00';
    const stayHMatch = stayAfterTime.match(/^(\d{1,2}):(\d{2})/);
    const stayAfterHour = stayHMatch ? parseInt(stayHMatch[1], 10) : (HUB.config.stay_group_after_hour ?? 11);
    const invInstantOn = document.getElementById('cfgSendInvestorBooking') ? document.getElementById('cfgSendInvestorBooking').checked : (HUB.config.send_investor_booking === true);

    const updates = {
      ai_auto_reply_enabled: document.getElementById('cfgAiAutoReply') ? document.getElementById('cfgAiAutoReply').checked : (HUB.config.ai_auto_reply_enabled === true),
      human_pause_minutes: document.getElementById('cfgHumanPauseMin') ? (Number(document.getElementById('cfgHumanPauseMin').value) || 4) : (HUB.config.human_pause_minutes ?? 4),
      night_missed_call_enabled: document.getElementById('cfgNightMissedCall') ? document.getElementById('cfgNightMissedCall').checked : (HUB.config.night_missed_call_enabled !== false),
      night_call_start_time: document.getElementById('cfgNightStartTime')?.value || HUB.config.night_call_start_time || '23:00',
      night_call_end_time: document.getElementById('cfgNightEndTime')?.value || HUB.config.night_call_end_time || '10:00',
      night_call_grace_sec: document.getElementById('cfgNightGraceSec') ? (Number(document.getElementById('cfgNightGraceSec').value) || 150) : (HUB.config.night_call_grace_sec ?? 150),
      auto_send_enabled: document.getElementById('cfgAutoSend') ? document.getElementById('cfgAutoSend').checked : (HUB.config.auto_send_enabled !== false),
      send_welcome: document.getElementById('cfgSendWelcome') ? document.getElementById('cfgSendWelcome').checked : (HUB.config.send_welcome === true),
      pre_checkin_hours_before: document.getElementById('cfgPreCheckinHours') ? Number(document.getElementById('cfgPreCheckinHours').value) : (HUB.config.pre_checkin_hours_before ?? 5),
      send_booking_group: document.getElementById('cfgSendBookingGroup') ? document.getElementById('cfgSendBookingGroup').checked : (HUB.config.send_booking_group !== false),
      send_leads_group: document.getElementById('cfgSendLeadsGroup') ? document.getElementById('cfgSendLeadsGroup').checked : (HUB.config.send_leads_group !== false),
      lead_update_cooldown_min: document.getElementById('cfgLeadCooldownMin') ? (Number(document.getElementById('cfgLeadCooldownMin').value) || 10) : (HUB.config.lead_update_cooldown_min ?? 10),
      send_investor_booking: invInstantOn,
      require_investor_preview: !invInstantOn,
      send_daily_1pm_checkin: document.getElementById('cfgDaily1PmCheckin') ? document.getElementById('cfgDaily1PmCheckin').checked : (HUB.config.send_daily_1pm_checkin === true),
      daily_1pm_checkin_time: document.getElementById('cfgDaily1PmTime')?.value || HUB.config.daily_1pm_checkin_time || '13:00',
      send_daily_6pm_vehicle: document.getElementById('cfgDaily6PmVehicle') ? document.getElementById('cfgDaily6PmVehicle').checked : (HUB.config.send_daily_6pm_vehicle !== false),
      car_reg_time: document.getElementById('cfgCarRegTime')?.value || HUB.config.car_reg_time || '14:30',
      car_reg_delay_min: document.getElementById('cfgCarRegDelayMin') ? (Number(document.getElementById('cfgCarRegDelayMin').value) || 30) : (HUB.config.car_reg_delay_min ?? 30),
      send_daily_7pm_guest_details: document.getElementById('cfgDaily7PmGuestDetails') ? document.getElementById('cfgDaily7PmGuestDetails').checked : (HUB.config.send_daily_7pm_guest_details !== false),
      caretaker_contacts_time: document.getElementById('cfgCaretakerContactsTime')?.value || HUB.config.caretaker_contacts_time || '14:00',
      send_stay_support_groups: document.getElementById('cfgStaySupportGroups') ? document.getElementById('cfgStaySupportGroups').checked : (HUB.config.send_stay_support_groups !== false),
      stay_group_start_date: document.getElementById('cfgStayGroupStartDate')?.value || HUB.config.stay_group_start_date || '2026-12-27',
      stay_group_after_time: stayAfterTime,
      stay_group_after_hour: stayAfterHour,
      stay_group_invite_enabled: HUB.config.stay_group_invite_enabled !== false,
      stay_group_invite_daily_cap: Math.min(20, Math.max(1, Number(document.getElementById('cfgStayGroupInviteCap')?.value || HUB.config.stay_group_invite_daily_cap || 20))),
      stay_group_invite_until_time: document.getElementById('cfgStayGroupInviteUntil')?.value || HUB.config.stay_group_invite_until_time || '21:00',
      stay_group_invite_message_template: document.getElementById('cfgStayGroupInviteTemplate')?.value || HUB.config.stay_group_invite_message_template || '',
      motor_reminder_3h_enabled: document.getElementById('cfgMotorReminder3h') ? document.getElementById('cfgMotorReminder3h').checked : (HUB.config.motor_reminder_3h_enabled !== false),
      motor_interval_hours: document.getElementById('cfgMotorIntervalHours') ? (Number(document.getElementById('cfgMotorIntervalHours').value) || 3) : (HUB.config.motor_interval_hours ?? 3),
      motor_start_hour: document.getElementById('cfgMotorStartHour') ? Number(document.getElementById('cfgMotorStartHour').value) : (HUB.config.motor_start_hour ?? 0),
      send_daily_checkout_list: document.getElementById('cfgDailyCheckoutList') ? document.getElementById('cfgDailyCheckoutList').checked : (HUB.config.send_daily_checkout_list !== false),
      checkout_list_time: document.getElementById('cfgCheckoutListTime')?.value || HUB.config.checkout_list_time || '09:30',
      send_10am_checkout_reminder: document.getElementById('cfgCheckout10AmReminder') ? document.getElementById('cfgCheckout10AmReminder').checked : (HUB.config.send_10am_checkout_reminder !== false),
      checkout_10am_reminder_time: document.getElementById('cfgCheckout10AmTime')?.value || HUB.config.checkout_10am_reminder_time || '10:00',
      caretaker_alerts_enabled: document.getElementById('cfgCaretakerAlerts') ? document.getElementById('cfgCaretakerAlerts').checked : (HUB.config.caretaker_alerts_enabled !== false),
      caretaker_morning_time: document.getElementById('cfgCaretakerMorningTime')?.value || HUB.config.caretaker_morning_time || '09:00',
      caretaker_kiosk_time: document.getElementById('cfgCaretakerKioskTime')?.value || HUB.config.caretaker_kiosk_time || '12:30',
      caretaker_night_time: document.getElementById('cfgCaretakerNightTime')?.value || HUB.config.caretaker_night_time || '21:00',
      send_checkout_review: document.getElementById('cfgCheckoutReview') ? document.getElementById('cfgCheckoutReview').checked : (HUB.config.send_checkout_review !== false),
      checkout_review_time: document.getElementById('cfgCheckoutReviewTime')?.value || HUB.config.checkout_review_time || '11:15',
      pending_pay_id_8pm_enabled: document.getElementById('cfgPendingPayId8Pm') ? document.getElementById('cfgPendingPayId8Pm').checked : (HUB.config.pending_pay_id_8pm_enabled !== false),
      pending_pay_id_time: document.getElementById('cfgPendingPayIdTime')?.value || HUB.config.pending_pay_id_time || '20:00',
      car_photo_10pm_enabled: document.getElementById('cfgCarPhoto10Pm') ? document.getElementById('cfgCarPhoto10Pm').checked : (HUB.config.car_photo_10pm_enabled !== false),
      car_photo_reminder_time: document.getElementById('cfgCarPhotoTime')?.value || HUB.config.car_photo_reminder_time || '22:00',
      auto_1159pm_investor_enabled: document.getElementById('cfgAuto1159PmInvestor') ? document.getElementById('cfgAuto1159PmInvestor').checked : (HUB.config.auto_1159pm_investor_enabled !== false),
      auto_10am_investor_enabled: document.getElementById('cfgAuto1159PmInvestor') ? document.getElementById('cfgAuto1159PmInvestor').checked : (HUB.config.auto_10am_investor_enabled !== false),
      investor_auto_time: document.getElementById('cfgInvestorAutoTime')?.value || HUB.config.investor_auto_time || '23:59',
      investor_morning_time: document.getElementById('cfgInvestorMorningTime')?.value || HUB.config.investor_morning_time || '10:00',
      investor_reminder_11pm_enabled: document.getElementById('cfgInvestorReminder11Pm') ? document.getElementById('cfgInvestorReminder11Pm').checked : (HUB.config.investor_reminder_11pm_enabled !== false),
      investor_reminder_time: document.getElementById('cfgInvestorReminderTime')?.value || HUB.config.investor_reminder_time || '23:00',
      investor_morning_reminder_time: document.getElementById('cfgInvestorMorningRemTime')?.value || HUB.config.investor_morning_reminder_time || '10:00',
      laptop_reminder_1230_enabled: document.getElementById('cfgLaptopReminder1230') ? document.getElementById('cfgLaptopReminder1230').checked : (HUB.config.laptop_reminder_1230_enabled !== false),
      reminder_phones: document.getElementById('cfgReminderPhones')?.value?.trim() || HUB.config.reminder_phones || '919454470872',
      send_housekeeping_checkout: false,
      send_investor_reports: document.getElementById('cfgSendInvestor')?.checked === true,
      investor_group_report_enabled: document.getElementById('cfgInvestorGroupReport') ? document.getElementById('cfgInvestorGroupReport').checked : (HUB.config.investor_group_report_enabled === true),
      send_checkout: document.getElementById('cfgSendCheckout')?.checked === true,
      booking_group_id: document.getElementById('cfgBookingGroup')?.value?.trim() || '120363425834560086@g.us',
      leads_group_id: document.getElementById('cfgLeadsGroup')?.value?.trim() || '120363431219140163@g.us',
      gemini_api_key: document.getElementById('cfgGeminiApiKey')?.value?.trim() || '',
      housekeeping_group_id: '',
      investor_groups: invGroups,
      cluster_caretakers: { ...DEFAULT_WA_CONFIG.cluster_caretakers, ...(HUB.config.cluster_caretakers || {}) },
      gateway_type: document.getElementById('cfgGatewayType')?.value || 'baileys',
      meta_phone_number_id: document.getElementById('cfgMetaPhoneId')?.value?.trim() || '',
      meta_waba_id: document.getElementById('cfgMetaWabaId')?.value?.trim() || '',
      meta_access_token: document.getElementById('cfgMetaToken')?.value?.trim() || '',
      meta_verify_token: HUB.config.meta_verify_token || '',
      gateway_url: document.getElementById('cfgGatewayUrl')?.value?.trim() || DEFAULT_GATEWAY_URL,
      gateway_mode: (document.getElementById('cfgGatewayUrl')?.value?.trim() || '').includes('localhost:3000') ? 'local' : (((document.getElementById('cfgGatewayUrl')?.value?.trim() || '').includes('sslip.io')) ? 'vps' : 'custom'),
      updated_at: new Date().toISOString()
    };

    HUB.config = { ...HUB.config, ...updates };
    delete HUB.config.dry_run_mode;
    await saveCloudAndLocalConfig(HUB.config);

    if (window.fsn) fsn.success('Saved', '✅ Automation settings & custom timings synced to VPS & Cloud!');
    renderWhatsAppHub();
  };

  window.open11PmGoogleCalendarReminder = function() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    // Daily 11:00 PM to 11:10 PM IST reminder
    const dates = `${y}${m}${d}T230000/${y}${m}${d}T231000`;
    const title = '💼 Share TUHH Investor Reports (11:00 PM)';
    const details = 'Raat 11:00 PM ho gaye hain — CRM me WhatsApp Panel > Send to Investors se Booked + Khali Investor updates share karein.';
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&details=${encodeURIComponent(details)}&dates=${dates}&ctz=Asia/Kolkata&recur=${encodeURIComponent('RRULE:FREQ=DAILY')}`;
    window.open(url, '_blank');
  };
  window.open10AmGoogleCalendarReminder = function() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    // Daily 10:00 AM to 10:10 AM IST morning catch-up reminder
    const dates = `${y}${m}${d}T100000/${y}${m}${d}T101000`;
    const title = '☀️ TUHH Morning Investor Catch-up (10:00 AM)';
    const details = 'Subah 10:00 AM (11 AM rollover se pehle) — kal raat 11 PM ke baad aaye late-night guests ka Investor update share karein.';
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&details=${encodeURIComponent(details)}&dates=${dates}&ctz=Asia/Kolkata&recur=${encodeURIComponent('RRULE:FREQ=DAILY')}`;
    window.open(url, '_blank');
  };
  window.open1230GoogleCalendarReminder = window.open11PmGoogleCalendarReminder;

  window.openWhatsAppControlPanel = async function() {
    if (!ensureWhatsAppAdminAccess()) return;
    document.getElementById('waControlPanelModal')?.remove();
    const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
    const mainEl = document.querySelector('.main-content');
    const mainScrollTop = mainEl ? mainEl.scrollTop : 0;
    const prevBodyStyle = {
      overflow: document.body.style.overflow,
      position: document.body.style.position,
      top: document.body.style.top,
      left: document.body.style.left,
      right: document.body.style.right,
      width: document.body.style.width
    };
    const prevHtmlOverflow = document.documentElement.style.overflow;

    const closePanel = () => {
      document.getElementById('waControlPanelModal')?.remove();
      document.documentElement.classList.remove('tuhh-modal-open');
      document.body.classList.remove('tuhh-modal-open');
      document.documentElement.style.overflow = prevHtmlOverflow || '';
      document.body.style.overflow = prevBodyStyle.overflow || '';
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.left = '';
      document.body.style.right = '';
      document.body.style.width = '';
      try { window.scrollTo(0, scrollY); } catch (e) {}
      if (mainEl) mainEl.scrollTop = mainScrollTop;
      if (typeof window.cleanupBodyScrollLock === 'function') window.cleanupBodyScrollLock();
    };
    window._closeWaControlPanel = closePanel;
    document.documentElement.classList.add('tuhh-modal-open');
    document.body.classList.add('tuhh-modal-open');
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    const overlay = document.createElement('div');
    overlay.id = 'waControlPanelModal';
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.72);backdrop-filter:blur(4px);z-index:200000;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;';
    overlay.onclick = e => { if (e.target === overlay) closePanel(); };

    overlay.innerHTML = `
      <div style="background:#fff;width:100%;max-width:740px;max-height:90dvh;margin:auto;border-radius:18px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 24px 60px rgba(0,0,0,0.32);" onclick="event.stopPropagation()">
        <div style="padding:14px 18px;background:linear-gradient(135deg,#0F172A 0%,#1E293B 100%);color:#fff;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-shrink:0;">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <button type="button" onclick="window._closeWaControlPanel?.()" title="Back" aria-label="Back" style="background:rgba(255,255,255,0.14);color:#fff;border:none;border-radius:50%;width:34px;height:34px;font-size:16px;font-weight:800;cursor:pointer;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;">‹</button>
            <div style="min-width:0;">
              <div style="font-size:16px;font-weight:900;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span>💬 WhatsApp Control Panel</span>
                <span id="waPanelGwBadge" style="font-size:10.5px;background:rgba(255,255,255,0.14);color:#E2E8F0;padding:2px 9px;border-radius:999px;font-weight:700;">Checking Gateway...</span>
              </div>
            </div>
          </div>
          <button type="button" onclick="window._closeWaControlPanel?.()" title="Close" aria-label="Close" style="background:rgba(255,255,255,0.14);color:#fff;border:none;border-radius:50%;width:34px;height:34px;font-size:16px;font-weight:800;cursor:pointer;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;">✕</button>
        </div>

        <div id="waControlPanelScrollBody" style="padding:14px 16px calc(22px + env(safe-area-inset-bottom,0px));overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y;flex:1 1 auto;min-height:0;background:#F8FAFC;">
          <!-- Active Rule Strip -->
          <div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:10px;padding:9px 12px;margin-bottom:14px;font-size:11.5px;color:#3A071E;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
            <span>🛎️ <b>New Booking:</b> ${HUB.config?.send_booking_group === false ? 'Booking Group OFF' : '📒Booking Data Group ON'} · ${HUB.config?.send_welcome === false ? 'Guest Welcome OFF' : 'Guest Welcome ON'}</span>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span>⏰ <b>Investors:</b> 11:59 PM + 10 AM · Manual</span>
              <button type="button" onclick="window.restartVpsServer?.(this)" style="background:#0F172A;color:#fff;border:none;border-radius:6px;padding:3px 9px;font-size:10.5px;font-weight:800;cursor:pointer;">🔄 Restart VPS</button>
            </div>
          </div>

          <!-- 4 Clean Action Cards -->
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;">
            <!-- Card 1: Send to Investors -->
            <div style="background:#fff;border:1.5px solid #C7D2FE;border-radius:14px;padding:14px;box-shadow:0 2px 8px rgba(79,70,229,0.06);display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
              <div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span style="font-size:14px;font-weight:900;color:#1E1B4B;">📤 Send to Investors</span>
                  <span style="font-size:10px;background:#EEF2FF;color:#4338CA;padding:2px 8px;border-radius:999px;font-weight:800;">11 PM + 10 AM · Manual</span>
                </div>
                <div style="font-size:12px;color:#475569;margin-top:5px;line-height:1.45;">
                  Raat 11 PM &amp; subah 10 AM (late guests catch-up). Dobara send karne par sirf <b>Pehle Khali → Ab Booked</b> groups me jayega.
                </div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" onclick="document.getElementById('waControlPanelModal')?.remove(); window.openInvestorPreviewModal?.();" style="flex:1 1 120px;background:#4F46E5;color:#fff;border:none;border-radius:9px;padding:9px 10px;font-size:12px;font-weight:800;cursor:pointer;">
                  👁️ Review &amp; Send
                </button>
                <button type="button" onclick="window.sendToInvestorsOneClick?.()" style="flex:1 1 120px;background:#16A34A;color:#fff;border:none;border-radius:9px;padding:9px 10px;font-size:12px;font-weight:800;cursor:pointer;">
                  ⚡ 1-Click Send
                </button>
              </div>
            </div>

            <!-- Card 2: WA Room Status -->
            <div style="background:#fff;border:1.5px solid #A7F3D0;border-radius:14px;padding:14px;box-shadow:0 2px 8px rgba(16,185,129,0.06);display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
              <div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span style="font-size:14px;font-weight:900;color:#064E3B;">📋 WA Booking Data Status</span>
                  <span style="font-size:10px;background:#ECFDF5;color:#047857;padding:2px 8px;border-radius:999px;font-weight:800;">Room Summary</span>
                </div>
                <div style="font-size:12px;color:#475569;margin-top:5px;line-height:1.45;">
                  Daily room occupancy (Blossom / All Properties) dekhein aur 📒Booking Data WhatsApp group me share karein.
                </div>
              </div>
              <button type="button" onclick="document.getElementById('waControlPanelModal')?.remove(); typeof window.openBlossomSkylineDailyStatusModal === 'function' ? window.openBlossomSkylineDailyStatusModal() : (window.navigate('daily-report'), setTimeout(() => window.openBlossomSkylineDailyStatusModal?.(), 500));" style="width:100%;background:linear-gradient(135deg,#25D366,#128C7E);color:#fff;border:none;border-radius:9px;padding:9px 12px;font-size:12px;font-weight:800;cursor:pointer;">
                📋 Open WA Status Sheet
              </button>
            </div>

            <!-- Card 3: 2 PM + 30m Guest Vehicle Collection -->
            <div style="background:#fff;border:1.5px solid #FDE68A;border-radius:14px;padding:14px;box-shadow:0 2px 8px rgba(58,7,30,0.06);display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
              <div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span style="font-size:14px;font-weight:900;color:#0C4A6E;">🚗 2 PM + 30m Vehicle Collection</span>
                  <span style="font-size:10px;background:#FEF3C7;color:#5E1438;padding:2px 8px;border-radius:999px;font-weight:800;">2 PM + 30m Auto</span>
                </div>
                <div style="font-size:12px;color:#475569;margin-top:5px;line-height:1.45;">
                  Roz 2:00 PM + koi new booking aane ke 30 min baad guest se Car Model aur Registration Number mangwayein.
                </div>
              </div>
              <button type="button" onclick="window.triggerManual6PmVehicle?.()" style="width:100%;background:#3A071E;color:#fff;border:none;border-radius:9px;padding:9px 12px;font-size:12px;font-weight:800;cursor:pointer;">
                🚗 Preview &amp; Send Vehicle Msg
              </button>
            </div>

            <!-- Card 4: 2 PM Caretaker & Owners -->
            <div style="background:#fff;border:1.5px solid #DDD6FE;border-radius:14px;padding:14px;box-shadow:0 2px 8px rgba(124,58,237,0.06);display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
              <div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span style="font-size:14px;font-weight:900;color:#4C1D95;">🛡️ 2 PM Caretaker &amp; Owners</span>
                  <span style="font-size:10px;background:#F5F3FF;color:#6D28D9;padding:2px 8px;border-radius:999px;font-weight:800;">Auto 2:00 PM</span>
                </div>
                <div style="font-size:12px;color:#475569;margin-top:5px;line-height:1.45;">
                  Har guest ko unke cluster (Vikalp/Vishesh/Madhavkunj/Whitehouse) ke Caretaker + Firoz &amp; Shahanshah ke numbers bhejein.
                </div>
              </div>
              <button type="button" onclick="window.triggerManual7PmGuestDetails?.()" style="width:100%;background:#7C3AED;color:#fff;border:none;border-radius:9px;padding:9px 12px;font-size:12px;font-weight:800;cursor:pointer;">
                🛡️ Preview &amp; Send Contacts
              </button>
            </div>
          </div>

          <!-- Card 5: Payment QR Mode Toggle (Company ICICI QR vs Firoz QR) -->
          <div style="background:#fff;border:1.5px solid #FDE68A;border-radius:14px;padding:14px;margin-top:12px;box-shadow:0 2px 8px rgba(180,83,9,0.06);">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
              <div>
                <span style="font-size:14px;font-weight:900;color:#78350F;">💳 Payment QR Send Option (Kisko Send Karna Hai)</span>
                <div style="font-size:11.5px;color:#64748B;margin-top:2px;">Company ON karne par Company ICICI QR jayega; Firoz ON karne par Firoz QR jayega.</div>
              </div>
              <span id="waQrModeBadge" style="font-size:11px;background:#FEF3C7;color:#92400E;padding:3px 10px;border-radius:999px;font-weight:800;">Loading...</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <button type="button" id="btnQrModeCompany" onclick="window.setPaymentQrActiveMode?.('company', this)" style="flex:1 1 160px;padding:9px 12px;border-radius:10px;border:1.5px solid #CBD5E1;background:#F8FAFC;color:#0F172A;font-size:12px;font-weight:800;cursor:pointer;">
                🏢 Company QR (ICICI Pvt Ltd)
              </button>
              <button type="button" id="btnQrModeFiroz" onclick="window.setPaymentQrActiveMode?.('firoz', this)" style="flex:1 1 160px;padding:9px 12px;border-radius:10px;border:1.5px solid #CBD5E1;background:#F8FAFC;color:#0F172A;font-size:12px;font-weight:800;cursor:pointer;">
                👤 Firoz QR (8299600709@ybl)
              </button>
              <button type="button" onclick="window.quickSendSelectedQrPrompt?.()" style="flex:1 1 160px;padding:9px 12px;border-radius:10px;border:none;background:#16A34A;color:#fff;font-size:12px;font-weight:800;cursor:pointer;">
                📲 Send Active QR to Guest
              </button>
            </div>
          </div>
        </div>

        <div style="padding:10px 16px;background:#fff;border-top:1px solid #E2E8F0;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <button type="button" onclick="window.syncCaretakerPhonesFromTable?.(true)" style="background:#F1F5F9;color:#334155;border:1px solid #CBD5E1;border-radius:8px;padding:7px 11px;font-size:11.5px;font-weight:700;cursor:pointer;">
              Sync CRM Phones
            </button>
            ${renderServerShiftPills(HUB.config, { compact: true })}
          </div>
          <button type="button" onclick="window._closeWaControlPanel?.(); window.navigate?.('whatsapp-hub');" style="background:#0F172A;color:#fff;border:none;border-radius:8px;padding:7px 14px;font-size:11.5px;font-weight:800;cursor:pointer;">
            ⚙️ Full WhatsApp Hub &amp; Logs →
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    const applyQrModeUi = (mode) => {
      const isCo = mode === 'company';
      const badge = document.getElementById('waQrModeBadge');
      const btnCo = document.getElementById('btnQrModeCompany');
      const btnFi = document.getElementById('btnQrModeFiroz');
      if (badge) {
        badge.textContent = isCo ? '🏢 Company QR Active' : '👤 Firoz QR Active';
        badge.style.background = isCo ? '#DCFCE7' : '#EEF2FF';
        badge.style.color = isCo ? '#166534' : '#3730A3';
      }
      if (btnCo) {
        btnCo.style.background = isCo ? '#166534' : '#F8FAFC';
        btnCo.style.color = isCo ? '#fff' : '#0F172A';
        btnCo.style.borderColor = isCo ? '#166534' : '#CBD5E1';
      }
      if (btnFi) {
        btnFi.style.background = !isCo ? '#3730A3' : '#F8FAFC';
        btnFi.style.color = !isCo ? '#fff' : '#0F172A';
        btnFi.style.borderColor = !isCo ? '#3730A3' : '#CBD5E1';
      }
    };

    window.setPaymentQrActiveMode = async function(mode) {
      applyQrModeUi(mode);
      localStorage.setItem('tuhh_active_qr_mode', mode);
      try {
        await gatewayFetch('/api/config/payment-qr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ activeQrMode: mode, companyQrEnabled: true })
        }, { timeoutMs: 8000 });
        if (window.fsn?.success) fsn.success('QR Mode Updated', mode === 'company' ? 'Company ICICI QR is now ON!' : 'Firoz QR is now ON!');
      } catch (err) {
        if (window.fsn?.warn) fsn.warn('Saved Locally', 'Gateway offline — QR mode saved locally.');
      }
    };

    window.quickSendSelectedQrPrompt = async function() {
      const phone = prompt('Guest WhatsApp number enter karein (10 digits):');
      if (!phone || phone.replace(/\D/g, '').length < 10) return;
      const mode = localStorage.getItem('tuhh_active_qr_mode') || 'firoz';
      try {
        const { data } = await gatewayFetch('/api/send-payment-qr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ to: phone.trim(), qrMode: mode })
        }, { timeoutMs: 12000 });
        if (data?.ok && window.fsn?.success) {
          fsn.success('QR Sent!', `${mode === 'company' ? 'Company ICICI QR' : 'Firoz QR'} sent to ${phone}`);
        } else {
          alert(data?.error || 'Could not send QR');
        }
      } catch (err) {
        alert('Error sending QR: ' + err.message);
      }
    };

    gatewayFetch('/api/config/payment-qr', {}, { timeoutMs: 4500 })
      .then(({ data }) => {
        const mode = data?.paymentQr?.activeQrMode || localStorage.getItem('tuhh_active_qr_mode') || 'firoz';
        localStorage.setItem('tuhh_active_qr_mode', mode);
        applyQrModeUi(mode);
      })
      .catch(() => {
        applyQrModeUi(localStorage.getItem('tuhh_active_qr_mode') || 'firoz');
      });

    try {
      const { data: st, url: activeGw } = await gatewayFetch('/status', {}, { timeoutMs: 4500, requireConnected: true });
      const badge = document.getElementById('waPanelGwBadge');
      if (badge) {
        if (st.connected) {
          badge.style.background = '#16A34A';
          badge.style.color = '#fff';
          badge.textContent = `🟢 ${formatGatewayBadgeText(activeGw)} Connected`;
        } else {
          badge.style.background = '#DC2626';
          badge.style.color = '#fff';
          badge.textContent = `🔴 ${formatGatewayBadgeText(activeGw)} Disconnected`;
        }
      }
    } catch (e) {
      const badge = document.getElementById('waPanelGwBadge');
      if (badge) {
        badge.style.background = '#B45309';
        badge.style.color = '#fff';
        badge.textContent = '⚠️ Both Gateways Offline';
      }
    }
  };

  window.sendToInvestorsOneClick = async function(targetDate = null) {
    await loadConfig();
    const istToday = window.getHotelToday ? window.getHotelToday() : new Date(Date.now() - 11 * 3600 * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const selDate = targetDate || istToday;
    try {
      const { data: plan, url: activeGw } = await gatewayFetch(`/api/preview-daily-1pm?date=${encodeURIComponent(selDate)}`, {}, { timeoutMs: 12000 });
      if (!plan.ok) throw new Error(plan.error || 'Could not load investor plan');
      const items = plan.items || [];
      const pending = items.filter(it => !it.alreadySent && !it.isZeroAmount);
      const skipped = items.filter(it => it.alreadySent).length;
      const bookedCnt = pending.filter(it => !it.isKhali).length;
      const khaliCnt = pending.filter(it => it.isKhali).length;
      const upgradedCnt = pending.filter(it => it.upgradedFromKhali).length;

      if (!pending.length) {
        const msg = `✅ Aaj (${plan.dateLabel}) ke sabhi ${items.length} Investor updates pehle hi send ho chuke hain! Koi pending ya Khali→Booked change nahi mila.`;
        if (window.fsn?.info) fsn.info('All Already Sent', msg);
        else alert(msg);
        return;
      }

      const summaryLine =
        `📅 Date: ${plan.dateLabel} (${formatGatewayBadgeText(activeGw)})\n` +
        `📤 Pending to Send: ${pending.length} messages` +
        ` (${bookedCnt} Booked` +
        `${upgradedCnt ? `, incl. ${upgradedCnt} Pehle Khali → Ab Booked` : ''}` +
        `, ${khaliCnt} Khali)\n` +
        `⏭️ Already Sent (Skipped): ${skipped}\n\n` +
        `Kya aap abhi WhatsApp groups me send karna chahte hain?`;
      if (!confirm(summaryLine)) return;

      const btn = document.getElementById('btnSmartSendInv');
      if (btn) { btn.disabled = true; btn.textContent = '⏳ Sending...'; }
      const { data: res } = await gatewayFetch('/api/send-investors-smart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: plan.dateStr })
      }, { timeoutMs: 60000, preferUrl: activeGw });
      if (btn) { btn.disabled = false; btn.textContent = '⚡ 1-Click Send Pending Investors'; }
      if (!res.ok) throw new Error(res.error || 'Dispatch failed');

      const doneMsg = `✅ Sent ${res.sentCount} messages (${res.bookedSent} Booked, ${res.khaliSent} Khali${res.upgradedSent ? `, ${res.upgradedSent} Upgraded from Khali` : ''}) · Skipped: ${res.skippedCount} already sent.`;
      if (window.fsn?.success) fsn.success('Sent to Investors', doneMsg);
      else alert(doneMsg);
      await loadLogs(100);
      if (document.getElementById('invPreviewModal')) window.openInvestorPreviewModal(plan.dateStr);
    } catch (err) {
      const btn = document.getElementById('btnSmartSendInv');
      if (btn) { btn.disabled = false; btn.textContent = '⚡ 1-Click Send Pending Investors'; }
      if (window.fsn?.error) fsn.error('Error', err.message);
      else alert('❌ Error: ' + err.message);
    }
  };

  window.openInvestorPreviewModal = async function(targetDate = null) {
    if (!ensureWhatsAppAdminAccess()) return;
    await loadConfig();
    const istToday = window.getHotelToday ? window.getHotelToday() : new Date(Date.now() - 11 * 3600 * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const selDate = targetDate || istToday;

    document.getElementById('invPreviewModal')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'invPreviewModal';
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.72);backdrop-filter:blur(4px);z-index:99999;display:flex;align-items:center;justify-content:center;padding:12px;overflow-y:auto;-webkit-overflow-scrolling:touch;';
    overlay.innerHTML = `<div style="background:#fff;width:100%;max-width:820px;max-height:90dvh;margin:auto;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 24px 60px rgba(0,0,0,0.35);">
      <div style="padding:14px 18px;background:#0F172A;color:#fff;display:flex;justify-content:space-between;align-items:center;flex-shrink:0;gap:10px;">
        <div>
          <strong style="font-size:15px;">📤 Send to Investors (Booked + Khali Properties)</strong>
          <div style="font-size:11.5px;color:#CBD5E1;">Jo property book nahi hai unhe Khali jayega · Dobara send karne par sirf Pehle-Khali→Ab-Booked ya Pending groups me jayega</div>
        </div>
        <button type="button" onclick="document.getElementById('invPreviewModal')?.remove()" aria-label="Close" style="background:rgba(255,255,255,0.18);color:#fff;border:none;border-radius:50%;width:34px;height:34px;font-weight:800;cursor:pointer;flex-shrink:0;">✕</button>
      </div>
      <div id="invPreviewBody" style="padding:16px;overflow-y:auto;-webkit-overflow-scrolling:touch;flex:1 1 auto;min-height:0;font-size:13px;">⏳ Loading live status from WhatsApp Gateway...</div>
    </div>`;
    document.body.appendChild(overlay);

    try {
      const { data, url: activeGw } = await gatewayFetch(`/api/preview-daily-1pm?date=${encodeURIComponent(selDate)}`, {}, { timeoutMs: 12000 });
      if (!data.ok) throw new Error(data.error || 'Preview fetch failed');
      window._invPreviewPlan = data;
      window._invPreviewGwUrl = activeGw;
      const body = document.getElementById('invPreviewBody');
      if (!body) return;

      const allItems = data.items || [];
      const pendingCount = allItems.filter(x => !x.alreadySent && !x.isZeroAmount).length;
      const bookedCount = allItems.filter(x => !x.isKhali).length;
      const khaliCount = allItems.filter(x => x.isKhali).length;
      const skippedCount = allItems.filter(x => x.alreadySent).length;

      const itemsHtml = allItems.map((item, idx) => {
        const bg = item.alreadySent ? '#F8FAFC' : (item.upgradedFromKhali ? '#FEF9C3' : (item.isZeroAmount ? '#FFFBEB' : (item.isKhali ? '#FFF7ED' : '#fff')));
        const border = item.alreadySent ? '#E2E8F0' : (item.upgradedFromKhali ? '#EAB308' : (item.isZeroAmount ? '#FCD34D' : (item.isKhali ? '#FDBA74' : '#CBD5E1')));
        return `
        <div style="border:1.5px solid ${border};background:${bg};opacity:${item.alreadySent ? '0.72' : '1'};border-radius:10px;padding:12px;margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
            <label style="display:flex;align-items:center;gap:8px;font-weight:800;color:#0F172A;cursor:pointer;">
              <input type="checkbox" class="invPrevCheck" data-idx="${idx}" ${item.alreadySent || item.isZeroAmount ? '' : 'checked'} style="width:16px;height:16px;" />
              <span>🏠 ${escapeHtml(item.property)}</span>
              <span style="font-size:11px;background:#EEF2FF;color:#4338CA;padding:2px 8px;border-radius:999px;">💬 ${escapeHtml(item.groupSubject)}</span>
            </label>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              ${item.isKhali ? '<span style="font-size:11px;background:#FFEDD5;color:#C2410C;padding:2px 8px;border-radius:999px;font-weight:800;">⚪ Khali (Vacant)</span>' : '<span style="font-size:11px;background:#DCFCE7;color:#15803D;padding:2px 8px;border-radius:999px;font-weight:800;">🟢 Booked</span>'}
              ${item.upgradedFromKhali ? '<span style="font-size:11px;background:#FEF08A;color:#854D0E;padding:2px 8px;border-radius:999px;font-weight:900;">🔄 Pehle Khali tha → Ab Booked!</span>' : ''}
              ${item.isZeroAmount && !item.isKhali ? '<span style="font-size:11px;background:#FEF3C7;color:#B45309;padding:2px 8px;border-radius:999px;font-weight:800;">⚠️ ₹0 Airbnb (Check/Edit)</span>' : ''}
              ${item.alreadySent ? '<span style="font-size:11px;background:#E2E8F0;color:#475569;padding:2px 8px;border-radius:999px;font-weight:800;">✅ Already Sent (Skipped)</span>' : ''}
            </div>
          </div>
          <textarea id="invPrevText_${idx}" rows="${item.isKhali ? 5 : 7}" style="width:100%;box-sizing:border-box;font-family:monospace;font-size:12px;padding:8px;border:1px solid #CBD5E1;border-radius:8px;background:#fff;">${escapeHtml(item.message)}</textarea>
        </div>
      `;
      }).join('');

      const isInstantOn = HUB.config?.send_investor_booking === true;
      const isSchedOn = HUB.config?.auto_1159pm_investor_enabled !== false;

      body.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:10px 12px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;margin-bottom:10px;">
          <div style="font-size:12px;font-weight:800;color:#0F172A;">⚙️ Investor Auto-Send Mode:</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button type="button" onclick="window.toggleInvestorDeliveryFlag('instant', true)" style="border:1.5px solid ${isInstantOn ? '#EF4444' : '#CBD5E1'};background:${isInstantOn ? '#FEE2E2' : '#FFFFFF'};color:${isInstantOn ? '#B91C1C' : '#334155'};padding:5px 10px;border-radius:8px;font-size:11.5px;font-weight:800;cursor:pointer;">
              ⚡ Instant on Booking: ${isInstantOn ? 'ON' : 'OFF (Safe)'}
            </button>
            <button type="button" onclick="window.toggleInvestorDeliveryFlag('schedule', true)" style="border:1.5px solid ${isSchedOn ? '#10B981' : '#CBD5E1'};background:${isSchedOn ? '#DCFCE7' : '#FFFFFF'};color:${isSchedOn ? '#15803D' : '#334155'};padding:5px 10px;border-radius:8px;font-size:11.5px;font-weight:800;cursor:pointer;">
              🕚 Auto 11:59 PM + 10:00 AM: ${isSchedOn ? 'ON' : 'OFF (Manual Only)'}
            </button>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid #E2E8F0;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <label style="font-weight:800;font-size:12px;">📅 Date:</label>
            <input type="date" id="invPreviewDateInput" value="${escapeHtml(data.dateStr)}" onchange="window.openInvestorPreviewModal(this.value)" style="padding:5px 8px;border:1px solid #CBD5E1;border-radius:6px;font-weight:700;font-size:12px;" />
            <button type="button" onclick="window.openInvestorPreviewModal('${escapeHtml(istToday)}')" style="background:#FFFBEB;color:#3A071E;border:1px solid #FDE68A;padding:5px 9px;border-radius:6px;font-weight:800;font-size:11px;cursor:pointer;">Today</button>
            ${(window.isHotelRolloverWindow && window.isHotelRolloverWindow()) ? `<span style="font-size:11px;background:#FEF9C3;color:#854D0E;border:1px solid #FDE047;padding:3px 8px;border-radius:999px;font-weight:800;">🏨 Hotel Day (11 AM tak same date)</span>` : ''}
            <span style="font-size:12px;color:#475569;">· <b>Booked:</b> ${bookedCount} · <b>Khali:</b> ${khaliCount} · <b>Pending:</b> <b style="color:#4F46E5;">${pendingCount}</b> · <b>Skipped:</b> ${skippedCount}</span>
          </div>
          <button type="button" onclick="window._sendApprovedPreviewBatch()" id="btnSendApprovedBatch" style="background:linear-gradient(135deg,#16A34A,#15803D);color:#fff;border:none;padding:9px 16px;border-radius:8px;font-weight:900;font-size:12.5px;cursor:pointer;">
            🚀 Send to Investors (${pendingCount} Pending)
          </button>
        </div>
        ${itemsHtml || '<div style="text-align:center;padding:24px;color:#64748B;">No investor properties found for this date.</div>'}
      `;
    } catch (err) {
      const body = document.getElementById('invPreviewBody');
      if (body) body.innerHTML = `<div style="color:#DC2626;padding:14px;background:#FEF2F2;border-radius:8px;">❌ Could not load preview: ${escapeHtml(err.message)}</div>`;
    }
  };

  window._sendApprovedPreviewBatch = async function() {
    const plan = window._invPreviewPlan;
    if (!plan || !Array.isArray(plan.items)) return;
    const selected = [];
    document.querySelectorAll('.invPrevCheck').forEach(cb => {
      if (cb.checked) {
        const idx = Number(cb.dataset.idx);
        const orig = plan.items[idx];
        const msg = document.getElementById(`invPrevText_${idx}`)?.value?.trim();
        if (orig && msg) selected.push({ ...orig, message: msg });
      }
    });
    if (!selected.length) {
      alert('⚠️ Kam se kam ek message select karein!');
      return;
    }
    if (!confirm(`Kya aap ${selected.length} reviewed messages WhatsApp groups me send karna chahte hain?`)) return;

    const btn = document.getElementById('btnSendApprovedBatch');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Sending...'; }
    try {
      const { data: res } = await gatewayFetch('/api/send-approved-investor-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: plan.dateStr, items: selected })
      }, { timeoutMs: 60000, preferUrl: window._invPreviewGwUrl });
      if (!res.ok) throw new Error(res.error || 'Dispatch failed');
      alert(`✅ Sent ${res.sentCount} of ${selected.length} approved messages!`);
      document.getElementById('invPreviewModal')?.remove();
      await loadLogs(100);
    } catch (err) {
      alert('❌ Send error: ' + err.message);
      if (btn) { btn.disabled = false; btn.textContent = '🚀 Approve & Send Selected Messages'; }
    }
  };

  async function loadLeads(forceFetch = true) {
    if (forceFetch) {
      try {
        const { data } = await gatewayFetch('/api/leads', {}, { timeoutMs: 5000 });
        if (data && data.ok && Array.isArray(data.leads)) {
          HUB.leads = data.leads;
          return HUB.leads;
        }
      } catch {}
      try {
        if (window.sb) {
          const { data } = await sb.from('app_settings').select('value').eq('key', 'tuhh_whatsapp_leads').limit(1);
          if (data && data[0]?.value) {
            HUB.leads = typeof data[0].value === 'string' ? JSON.parse(data[0].value) : data[0].value;
          }
        }
      } catch {}
    }
    return HUB.leads || [];
  }

  window.setLeadsFilter = function(f) {
    HUB.leadsFilter = f;
    renderLeadsTab(false);
  };

  window.updateLeadStage = async function(phone, stage) {
    const lead = (HUB.leads || []).find(l => l.phone10 === phone || l.phone === phone);
    if (lead) lead.stage = stage;
    try {
      await gatewayFetch('/api/leads/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, stage })
      }, { timeoutMs: 5000 });
      if (window.fsn?.toast) fsn.toast(`Lead status updated: ${stage}`);
    } catch (e) {
      if (window.fsn?.error) fsn.error('Update Failed', e.message);
    }
    renderLeadsTab(false);
  };

  window.openLeadFollowUpModal = async function(phone) {
    const lead = (HUB.leads || []).find(l => l.phone10 === phone || l.phone === phone);
    if (!lead) return;
    const pName = lead.propertyName || lead.location || 'The Unique Haven Homes';
    const defaultMsg = lead.requestedDate
      ? `Namaste ${lead.name && !lead.name.startsWith('Guest ') ? lead.name.split(' ')[0] + ' ' : ''}ji! Aapki *${pName}* ke liye *${lead.requestedDate}*${lead.requestedTime ? ' (' + lead.requestedTime + ')' : ''} ki visit/booking inquiry par follow-up kar rahe hain 😊 Kya aap time confirm ya reschedule karna chahenge?`
      : `Namaste ${lead.name && !lead.name.startsWith('Guest ') ? lead.name.split(' ')[0] + ' ' : ''}ji! Aapne *${pName}* ke baare me poochha tha 😊 Bataiye PDF details, dates ya site visit schedule karne me koi help chahiye?`;

    const msg = prompt(`📲 Send Follow-Up WhatsApp to ${lead.name} (+91 ${lead.phone10}):`, defaultMsg);
    if (!msg || !msg.trim()) return;
    try {
      const { data } = await gatewayFetch('/api/leads/followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: lead.phone || lead.phone10, message: msg.trim() })
      }, { timeoutMs: 12000 });
      if (data?.ok) {
        if (window.fsn?.success) fsn.success('Follow-Up Sent', `✅ WhatsApp follow-up sent to ${lead.name}`);
        await renderLeadsTab(true);
      } else {
        throw new Error(data?.error || 'Could not send follow-up');
      }
    } catch (err) {
      alert('❌ Follow-up failed: ' + err.message);
    }
  };

  async function renderLeadsTab(refreshFromServer = true) {
    const el = document.getElementById('hubBody');
    if (!el) return;
    if (refreshFromServer) {
      el.innerHTML = `<div class="card" style="padding:24px;text-align:center;color:#64748B;">⏳ Loading tracked WhatsApp leads & inquiries...</div>`;
      await loadLeads(true);
    }
    const all = HUB.leads || [];
    const counts = {
      all: all.length,
      hot: all.filter(l => l.stage === 'visit_or_booking_requested').length,
      pdf: all.filter(l => l.stage === 'pdf_sent').length,
      followup: all.filter(l => l.stage === 'follow_up_needed' || l.stage === 'follow_up_sent').length,
      converted: all.filter(l => l.stage === 'converted' || l.stage === 'booked_guest').length
    };
    const filtered = all.filter(l => {
      if (HUB.leadsFilter === 'hot') return l.stage === 'visit_or_booking_requested';
      if (HUB.leadsFilter === 'pdf') return l.stage === 'pdf_sent';
      if (HUB.leadsFilter === 'followup') return l.stage === 'follow_up_needed' || l.stage === 'follow_up_sent';
      if (HUB.leadsFilter === 'converted') return l.stage === 'converted' || l.stage === 'booked_guest';
      return true;
    });

    const stageLabels = {
      new: { label: '🆕 New Inquiry', bg: '#F1F5F9', fg: '#334155' },
      browsing: { label: '👀 Browsing Options', bg: '#FFFBEB', fg: '#3A071E' },
      pdf_sent: { label: '📄 PDF Sent', bg: '#EEF2FF', fg: '#4338CA' },
      visit_or_booking_requested: { label: '🔥 Visit / Dates Requested', bg: '#FEF3C7', fg: '#B45309' },
      follow_up_needed: { label: '⏳ Follow-Up Needed', bg: '#FEE2E2', fg: '#B91C1C' },
      follow_up_sent: { label: '📲 Follow-Up Sent', bg: '#FCE7F3', fg: '#BE185D' },
      converted: { label: '✅ Converted', bg: '#DCFCE7', fg: '#15803D' },
      booked_guest: { label: '🏡 CRM Booked Guest', bg: '#DCFCE7', fg: '#15803D' },
      closed: { label: '⚪ Closed', bg: '#F1F5F9', fg: '#64748B' }
    };

    const escapeH = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    const pills = [
      { key: 'all', label: `All (${counts.all})` },
      { key: 'hot', label: `🔥 Visit / Dates (${counts.hot})` },
      { key: 'pdf', label: `📄 PDF Sent (${counts.pdf})` },
      { key: 'followup', label: `⏳ Follow-Up (${counts.followup})` },
      { key: 'converted', label: `✅ Booked (${counts.converted})` }
    ];

    el.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
          <div>
            <h3 style="margin:0;color:#0F172A;font-size:16px;">🎯 AI WhatsApp Leads &amp; Follow-Up Tracker</h3>
            <p style="margin:3px 0 0 0;font-size:12px;color:#64748B;">Har guest inquiry automatically yahan capture hoti hai — aur short card <b>🎯 TUHH — Follow-up Leads</b> WhatsApp group (Praveen, Firoz &amp; Shahanshah) me share hota hai.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" onclick="window.shareLeadToFollowupGroup('', true)" style="background:#EA580C;color:#fff;border:none;padding:7px 12px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">📤 Share Unshared to Group</button>
            <button type="button" onclick="window.renderLeadsTab(true)" style="background:#0F172A;color:#fff;border:none;padding:7px 12px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">🔄 Refresh Leads</button>
          </div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px;">
          ${pills.map(p => {
            const act = HUB.leadsFilter === p.key;
            return `<button type="button" onclick="window.setLeadsFilter('${p.key}')" style="padding:6px 12px;border-radius:999px;border:1.5px solid ${act ? '#0F172A' : '#CBD5E1'};background:${act ? '#0F172A' : '#fff'};color:${act ? '#fff' : '#334155'};font-size:12px;font-weight:700;cursor:pointer;">${p.label}</button>`;
          }).join('')}
        </div>

        ${filtered.length === 0 ? `
          <div style="padding:36px 16px;text-align:center;background:#F8FAFC;border:1px dashed #CBD5E1;border-radius:12px;color:#64748B;">
            <div style="font-size:28px;margin-bottom:6px;">🎯</div>
            <b>Abhi is category me koi lead nahi hai.</b><br>
            <span style="font-size:12px;">Jaise hi guests WhatsApp par message karenge, unka naam, number, interested property aur date/time yahan live dikhne lagega.</span>
          </div>
        ` : `
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:12px;">
            ${filtered.map(l => {
              const st = stageLabels[l.stage] || stageLabels.new;
              const p10 = l.phone10 || String(l.phone || '').replace(/\D/g, '').slice(-10);
              const dtStr = l.updatedAt ? new Date(l.updatedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
              return `
                <div style="border:1.5px solid #E2E8F0;border-radius:12px;padding:14px;background:#fff;display:flex;flex-direction:column;gap:8px;">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                    <div>
                      <div style="font-weight:800;font-size:14px;color:#0F172A;">${escapeH(l.name || ('Guest ' + p10.slice(-4)))}</div>
                      <div style="font-size:12px;color:#475569;font-family:monospace;">+91 ${escapeH(p10)} ${dtStr ? '· ' + escapeH(dtStr) : ''}</div>
                    </div>
                    <span style="background:${st.bg};color:${st.fg};font-size:11px;font-weight:800;padding:3px 9px;border-radius:999px;white-space:nowrap;">${st.label}</span>
                  </div>

                  <div style="background:#F8FAFC;border-radius:8px;padding:8px 10px;font-size:12px;color:#334155;line-height:1.45;">
                    <div><b>🏡 Property:</b> ${escapeH(l.propertyName || (l.category ? l.category + (l.location ? ' · ' + l.location : '') : 'Exploring Options'))}</div>
                    ${(l.requestedDate || l.requestedTime) ? `<div><b>📅 Date/Time:</b> ${escapeH(l.requestedDate || 'TBD')}${l.requestedTime ? ' @ ' + escapeH(l.requestedTime) : ''}</div>` : ''}
                    ${l.lastMessage ? `<div style="margin-top:4px;color:#64748B;"><i>"${escapeH(String(l.lastMessage).slice(0, 95))}"</i></div>` : ''}
                  </div>

                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:auto;padding-top:4px;">
                    <select onchange="window.updateLeadStage('${escapeH(p10)}', this.value)" style="flex:1;min-width:120px;padding:6px 8px;border-radius:7px;border:1px solid #CBD5E1;font-size:11.5px;font-weight:700;background:#fff;color:#0F172A;">
                      ${Object.entries(stageLabels).map(([k, v]) => `<option value="${k}" ${l.stage === k ? 'selected' : ''}>${v.label}</option>`).join('')}
                    </select>
                    <a href="tel:+91${escapeH(p10)}" style="text-decoration:none;padding:6px 10px;border-radius:7px;background:#F1F5F9;color:#0F172A;font-size:11.5px;font-weight:700;">📞 Call</a>
                    <button type="button" onclick="window.shareLeadToFollowupGroup('${escapeH(p10)}', false)" title="Share short lead card to Follow-up Group" style="padding:6px 9px;border-radius:7px;border:1px solid #FDBA74;background:#FFF7ED;color:#C2410C;font-size:11.5px;font-weight:800;cursor:pointer;">📤 Group</button>
                    <button type="button" onclick="window.openLeadFollowUpModal('${escapeH(p10)}')" style="padding:6px 10px;border-radius:7px;border:none;background:#16A34A;color:#fff;font-size:11.5px;font-weight:800;cursor:pointer;">
                      📲 Follow-Up${l.followUpCount ? ' (' + l.followUpCount + ')' : ''}
                    </button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;
  }
  window.renderLeadsTab = renderLeadsTab;

  window.shareLeadToFollowupGroup = async function(phone, shareRecentUnshared = false) {
    try {
      const payload = shareRecentUnshared ? { shareRecentUnshared: true } : { phone };
      const { data } = await gatewayFetch('/api/leads/share-group', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }, { timeoutMs: 25000 });
      if (!data?.ok) throw new Error(data?.error || 'Could not share to Follow-up group');
      const msg = shareRecentUnshared
        ? `✅ ${data.sharedCount || 0} unshared lead(s) posted to 🎯 TUHH — Follow-up Leads!`
        : `✅ Short lead card posted to 🎯 TUHH — Follow-up Leads!`;
      if (window.fsn?.success) fsn.success('Shared to Follow-up Group', msg);
      else alert(msg);
      if (shareRecentUnshared) await renderLeadsTab(true);
    } catch (err) {
      alert('❌ Share failed: ' + err.message);
    }
  };

  window.triggerManual1PmDispatch = async function() {
    const btn = document.getElementById('btnRun1PmNow');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Dispatching...'; }
    try {
      await loadConfig();
      const { data } = await gatewayFetch('/api/run-daily-1pm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: false })
      }, { timeoutMs: 60000 });
      if (data.ok) {
        const msg = `✅ 1 PM Batch Done!\nGuests Sent: ${data.guestsSent} (Skipped: ${data.guestsSkipped})\nInvestors Sent: ${data.investorsSent} (Skipped: ${data.investorsSkipped})`;
        if (window.fsn?.success) window.fsn.success('1 PM Batch Complete', msg);
        else alert(msg);
        await loadLogs(100);
        if (HUB.activeTab === 'log') renderWhatsAppHub();
      } else {
        throw new Error(data.reason || data.error || 'Dispatch failed');
      }
    } catch (err) {
      if (window.fsn?.error) window.fsn.error('Gateway Offline', err.message);
      else alert('❌ Could not reach WhatsApp Bot: ' + err.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = "🚀 Send Today's 1 PM Batch Now"; }
    }
  };

  window.syncCaretakerPhonesFromTable = async function(showToast = false) {
    if (!window.sb) return;
    try {
      const [{ data: emps }, { data: rms }] = await Promise.all([
        sb.from('employees').select('name,phone,role,property_role,assigned_rooms,status').eq('status', 'Active'),
        sb.from('rooms').select('room_id,caretaker_name,caretaker_phone')
      ]);
      const base = { ...DEFAULT_WA_CONFIG.cluster_caretakers, ...(HUB.config?.cluster_caretakers || {}) };
      const clean10 = p => {
        const d = String(p || '').replace(/\D/g, '');
        return d.length >= 10 ? d.slice(-10) : '';
      };

      (emps || []).forEach(e => {
        const nm = String(e.name || '').toLowerCase();
        const ph = clean10(e.phone);
        if (!ph) return;
        if (nm.includes('shuaib') || nm.includes('shoaib')) base.shuaib = ph;
        else if (nm.includes('arman')) base.arman = ph;
        else if (nm.includes('aniket')) base.aniket = ph;
        else if (nm.includes('sarvan') || nm.includes('shrwan') || nm.includes('shravan') || nm.includes('sharwan')) base.sarvan = ph;
        // Note: Do NOT match employees named "Kanchan" because Vikalp Khand cleaning staff shares that name;
        // White House caretaker Kanchan strictly uses 7398004157 / 7307298408.
        else if (nm.includes('firoz')) base.owner_firoz = ph;
        else if (nm.includes('shahanshah') || nm.includes('shahenshah')) base.owner_shahanshah = ph;
      });

      const whiteRoom = (rms || []).find(r => r.room_id === 'VIL-102');
      if (whiteRoom && clean10(whiteRoom.caretaker_phone)) {
        const wp = clean10(whiteRoom.caretaker_phone);
        if (wp !== '9194109911' && wp !== '7355323771') base.kanchan = wp;
      }
      if (!base.kanchan || base.kanchan === '9194109911' || base.kanchan === '7355323771') base.kanchan = '7398004157';
      if (!base.kanchan_alt || base.kanchan_alt === '9194109911' || base.kanchan_alt === '7355323771') base.kanchan_alt = '7307298408';
      if (!base.manager_praveen || base.manager_praveen === '9454470872') base.manager_praveen = '9194109911';

      const prevStr = JSON.stringify(HUB.config?.cluster_caretakers || {});
      const nextStr = JSON.stringify(base);
      HUB.config.cluster_caretakers = base;
      if (prevStr !== nextStr) {
        await saveCloudAndLocalConfig(HUB.config);
      }
      if (showToast && window.fsn?.success) {
        fsn.success('Synced', 'Caretaker & Owner phones synced from CRM!');
      }
    } catch (e) {
      console.warn('syncCaretakerPhonesFromTable error:', e);
    }
  };

  window.openGuestSchedulePreviewModal = async function(mode = 'vehicle') {
    if (!ensureWhatsAppAdminAccess()) return;
    await loadConfig();
    const isVeh = mode === 'vehicle';
    const previewEp = isVeh ? '/api/preview-6pm-vehicle' : '/api/preview-7pm-guest-details';
    const sendEp = isVeh ? '/api/send-approved-6pm-vehicle' : '/api/send-approved-7pm-guest-details';
    const title = isVeh ? '🚗 6:00 PM Guest Vehicle Collection — Preview' : '🛡️ 2:00 PM Guest Caretaker & Owner Contacts — Preview';
    const sub = isVeh
      ? 'Review & edit message per guest before sending (Car Model + Registration collection)'
      : 'Har guest ko unke cluster ke Caretaker aur Owners (Firoz & Shahanshah) details message preview';

    document.getElementById('guestSchedulePreviewModal')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'guestSchedulePreviewModal';
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.72);backdrop-filter:blur(4px);z-index:99999;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;overflow-y:auto;-webkit-overflow-scrolling:touch;';
    overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };
    overlay.innerHTML = `<div style="background:#fff;width:100%;max-width:780px;max-height:90dvh;margin:auto;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 24px 60px rgba(0,0,0,0.35);" onclick="event.stopPropagation()">
      <div style="padding:14px 18px;background:${isVeh ? '#3A071E' : '#6D28D9'};color:#fff;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-shrink:0;">
        <div>
          <strong style="font-size:15px;">${title}</strong>
          <div style="font-size:11.5px;opacity:0.9;">${sub}</div>
        </div>
        <button type="button" onclick="document.getElementById('guestSchedulePreviewModal')?.remove()" aria-label="Close" style="background:rgba(255,255,255,0.2);color:#fff;border:none;border-radius:50%;width:34px;height:34px;font-weight:800;cursor:pointer;flex-shrink:0;">✕</button>
      </div>
      <div id="guestSchedPreviewBody" style="padding:16px;overflow-y:auto;-webkit-overflow-scrolling:touch;flex:1 1 auto;min-height:0;font-size:13px;">⏳ Loading live guest messages preview...</div>
    </div>`;
    document.body.appendChild(overlay);

    try {
      const { data: plan, url: activeGw } = await gatewayFetch(previewEp, {}, { timeoutMs: 12000 });
      if (!plan.ok) throw new Error(plan.error || 'Preview fetch failed');
      window._guestSchedPlan = { plan, sendEp, mode, gwUrl: activeGw };
      const body = document.getElementById('guestSchedPreviewBody');
      if (!body) return;

      const items = plan.items || [];
      const pendingCount = items.filter(x => !x.alreadySent).length;
      const sentCount = items.filter(x => x.alreadySent).length;

      const cardsHtml = items.map((it, idx) => `
        <div style="border:1.5px solid ${it.alreadySent ? '#E2E8F0' : '#CBD5E1'};background:${it.alreadySent ? '#F8FAFC' : '#fff'};opacity:${it.alreadySent ? '0.72' : '1'};border-radius:10px;padding:12px;margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
            <div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px;font-weight:800;color:#0F172A;">
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;padding:2px 4px;">
                <input type="checkbox" class="gSchedChk" data-idx="${idx}" ${it.alreadySent ? '' : 'checked'} style="width:18px;height:18px;" />
                <span>${idx + 1}. 👤 ${escapeHtml(it.guest_name)}</span>
              </label>
              <span style="font-size:11px;background:#EEF2FF;color:#4338CA;padding:2px 8px;border-radius:999px;">📞 ${escapeHtml(it.phone)}</span>
              <span style="font-size:11px;background:#F1F5F9;color:#334155;padding:2px 8px;border-radius:999px;">🏠 ${escapeHtml(it.property)}</span>
            </div>
            <div style="display:flex;gap:6px;align-items:center;">
              ${it.clusterLabel ? `<span style="font-size:10.5px;background:#F5F3FF;color:#6D28D9;padding:2px 8px;border-radius:999px;font-weight:700;">${escapeHtml(it.clusterLabel)}</span>` : ''}
              ${it.alreadySent ? '<span style="font-size:11px;background:#DCFCE7;color:#15803D;padding:2px 8px;border-radius:999px;font-weight:800;">✓ Already Sent</span>' : '<span style="font-size:11px;background:#FEF3C7;color:#92400E;padding:2px 8px;border-radius:999px;font-weight:800;">⏳ Pending</span>'}
            </div>
          </div>
          <textarea id="gSchedText_${idx}" rows="${isVeh ? 6 : 11}" style="width:100%;box-sizing:border-box;font-family:ui-monospace,Consolas,monospace;font-size:12px;padding:8px;border:1px solid #CBD5E1;border-radius:8px;background:#F8FAFC;line-height:1.45;">${escapeHtml(it.message)}</textarea>
        </div>
      `).join('');

      const isInstantOn = HUB.config?.send_investor_booking === true;
      const isSchedOn = HUB.config?.auto_1159pm_investor_enabled !== false;

      body.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:10px 12px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;margin-bottom:10px;">
          <div style="font-size:12px;font-weight:800;color:#0F172A;">⚙️ Investor Auto-Send Mode:</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button type="button" onclick="window.toggleInvestorDeliveryFlag('instant', true)" style="border:1.5px solid ${isInstantOn ? '#EF4444' : '#CBD5E1'};background:${isInstantOn ? '#FEE2E2' : '#FFFFFF'};color:${isInstantOn ? '#B91C1C' : '#334155'};padding:5px 10px;border-radius:8px;font-size:11.5px;font-weight:800;cursor:pointer;">
              ⚡ Instant on Booking: ${isInstantOn ? 'ON' : 'OFF (Safe)'}
            </button>
            <button type="button" onclick="window.toggleInvestorDeliveryFlag('schedule', true)" style="border:1.5px solid ${isSchedOn ? '#10B981' : '#CBD5E1'};background:${isSchedOn ? '#DCFCE7' : '#FFFFFF'};color:${isSchedOn ? '#15803D' : '#334155'};padding:5px 10px;border-radius:8px;font-size:11.5px;font-weight:800;cursor:pointer;">
              🕚 Auto 11:59 PM + 10:00 AM: ${isSchedOn ? 'ON' : 'OFF (Manual Only)'}
            </button>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid #E2E8F0;">
          <div style="font-size:12.5px;color:#334155;">
            📅 <b>${escapeHtml(plan.dateLabel)}</b> · Total Guests: <b>${items.length}</b> · Pending: <b style="color:#4F46E5;">${pendingCount}</b> · Sent: <b>${sentCount}</b>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" onclick="document.querySelectorAll('.gSchedChk').forEach(c=>c.checked=true)" style="background:#F1F5F9;color:#334155;border:1px solid #CBD5E1;padding:6px 10px;border-radius:7px;font-weight:700;font-size:11.5px;cursor:pointer;">☑️ Select All</button>
            <button type="button" onclick="window._sendApprovedGuestSchedBatch()" id="btnSendGuestSched" style="background:linear-gradient(135deg,#16A34A,#15803D);color:#fff;border:none;padding:8px 16px;border-radius:8px;font-weight:900;font-size:12.5px;cursor:pointer;">
              🚀 Send Selected (${pendingCount})
            </button>
          </div>
        </div>
        ${cardsHtml || '<div style="text-align:center;padding:24px;color:#64748B;">Aaj ke liye koi active booking nahi mili.</div>'}
      `;
    } catch (err) {
      const body = document.getElementById('guestSchedPreviewBody');
      if (body) body.innerHTML = `<div style="color:#DC2626;padding:14px;background:#FEF2F2;border-radius:8px;">❌ Could not load preview: ${escapeHtml(err.message)}</div>`;
    }
  };

  window._sendApprovedGuestSchedBatch = async function() {
    const ctx = window._guestSchedPlan;
    if (!ctx || !ctx.plan) return;
    const selected = [];
    document.querySelectorAll('.gSchedChk').forEach(cb => {
      if (cb.checked) {
        const idx = Number(cb.dataset.idx);
        const orig = ctx.plan.items[idx];
        const msg = document.getElementById(`gSchedText_${idx}`)?.value?.trim();
        if (orig && msg) selected.push({ ...orig, message: msg });
      }
    });
    if (!selected.length) {
      alert('⚠️ Kam se kam 1 guest select karein!');
      return;
    }
    if (!confirm(`Kya aap ${selected.length} guest(s) ko ye message send karna chahte hain?`)) return;

    const btn = document.getElementById('btnSendGuestSched');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Sending...'; }
    try {
      const { data: res } = await gatewayFetch(ctx.sendEp, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: ctx.plan.dateStr, items: selected })
      }, { timeoutMs: 90000, preferUrl: ctx.gwUrl });
      if (!res.ok) throw new Error(res.error || 'Dispatch failed');
      alert(`✅ Sent ${res.sentCount} of ${selected.length} messages!`);
      document.getElementById('guestSchedulePreviewModal')?.remove();
      await loadLogs(100);
    } catch (err) {
      alert('❌ Send error: ' + err.message);
      if (btn) { btn.disabled = false; btn.textContent = '🚀 Send Selected'; }
    }
  };

  window.triggerManual6PmVehicle = async function() {
    return window.openGuestSchedulePreviewModal('vehicle');
  };

  window.triggerManual7PmGuestDetails = async function() {
    return window.openGuestSchedulePreviewModal('contacts');
  };

  window.openStaySupportGroupsModal = async function() {
    if (!ensureWhatsAppAdminAccess()) return;
    await loadConfig();
    const ctCfg = { ...DEFAULT_WA_CONFIG.cluster_caretakers, ...(HUB.config?.cluster_caretakers || {}) };
    const afterTimeLabel = HUB.config?.stay_group_after_time || '11:00';
    const startDateLabel = HUB.config?.stay_group_start_date || '2026-12-27';
    document.getElementById('staySupportGroupsModal')?.remove();
    const modal = document.createElement('div');
    modal.id = 'staySupportGroupsModal';
    modal.className = 'modal-overlay';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.72);backdrop-filter:blur(4px);z-index:99999;display:flex;align-items:center;justify-content:center;padding:12px;overflow-y:auto;-webkit-overflow-scrolling:touch;';
    modal.innerHTML = `
      <div style="background:#FFFFFF;border-radius:16px;max-width:860px;width:100%;max-height:90dvh;margin:auto;display:flex;flex-direction:column;box-shadow:0 24px 60px rgba(0,0,0,0.35);overflow:hidden;">
        <div style="padding:14px 18px;background:linear-gradient(135deg,#0F766E,#0F172A);color:#fff;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-shrink:0;">
          <div>
            <div style="font-size:15.5px;font-weight:900;">👥 Auto Stay Support WhatsApp Groups (After ${escapeHtml(afterTimeLabel)} IST)</div>
            <div style="font-size:11.5px;opacity:0.9;margin-top:2px;">Guest + Cluster Caretaker + Praveen (${escapeHtml(ctCfg.manager_praveen || '9194109911')}) + Shahanshah (${escapeHtml(ctCfg.owner_shahanshah || '9450055554')}) + Firoz (${escapeHtml(ctCfg.owner_firoz || '8299600709')}) · From ${escapeHtml(startDateLabel)}</div>
          </div>
          <button type="button" onclick="document.getElementById('staySupportGroupsModal')?.remove()" aria-label="Close" style="background:rgba(255,255,255,0.2);color:#fff;border:none;border-radius:50%;width:34px;height:34px;font-weight:800;cursor:pointer;flex-shrink:0;">✕</button>
        </div>
        <div id="stayGroupsModalBody" style="padding:16px;overflow-y:auto;-webkit-overflow-scrolling:touch;flex:1 1 auto;min-height:0;background:#F8FAFC;">
          <div style="padding:28px;text-align:center;color:#475569;font-weight:700;">⏳ Live Stay Groups plan load ho raha hai...</div>
        </div>
      </div>`;
    document.body.appendChild(modal);

    try {
      const { data, gwUrl } = await gatewayFetch('/api/stay-support-groups/preview', {}, { timeoutMs: 25000 });
      const body = document.getElementById('stayGroupsModalBody');
      if (!body) return;
      if (!data || !data.ok) {
        body.innerHTML = `<div style="padding:18px;background:#FEE2E2;color:#991B1B;border-radius:10px;font-weight:700;">❌ ${escHtml(data?.error || 'Could not load preview')}</div>`;
        return;
      }
      window._staySupportCtx = { data, gwUrl };
      const items = data.items || [];
      const blocked = data.blockedSummary || [];
      body.innerHTML = `
        <div style="background:#FFFFFF;border:1px solid #CBD5E1;border-radius:12px;padding:12px 14px;margin-bottom:12px;">
          <div style="font-size:12px;font-weight:800;color:#0F172A;margin-bottom:6px;">👥 Group Participants Matrix (Har Stay Group Me Add Honge):</div>
          <div style="font-size:11.5px;color:#334155;line-height:1.6;display:flex;flex-wrap:wrap;gap:6px 14px;">
            <span>• <b>Praveen:</b> +91 ${escapeHtml(ctCfg.manager_praveen || '9194109911')}</span>
            <span>• <b>Shahanshah:</b> +91 ${escapeHtml(ctCfg.owner_shahanshah || '9450055554')}</span>
            <span>• <b>Firoz:</b> +91 ${escapeHtml(ctCfg.owner_firoz || '8299600709')}</span>
            <span>• <b>Vikalp Khand:</b> Shuaib (${escapeHtml(ctCfg.shuaib)}) &amp; Arman (${escapeHtml(ctCfg.arman)})</span>
            <span>• <b>Vishesh Khand &amp; Khargapur / 110:</b> Aniket (${escapeHtml(ctCfg.aniket)})</span>
            <span>• <b>Madhavkunj &amp; Celebrity:</b> Sarvan (${escapeHtml(ctCfg.sarvan)})</span>
            <span>• <b>Royal White House:</b> Kanchan (${escapeHtml(ctCfg.kanchan)} / ${escapeHtml(ctCfg.kanchan_alt)})</span>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;background:#fff;border:1px solid #E2E8F0;border-radius:12px;padding:12px 14px;margin-bottom:12px;">
          <div style="font-size:12.5px;color:#0F172A;line-height:1.6;">
            Date: <b>${escHtml(data.dateStr)}</b> · IST Time: <b>${String(data.istHour).padStart(2,'0')}:${String(data.istMinute).padStart(2,'0')}</b> · Window: <b>${data.isAfter11Am ? `🟢 Open (${escapeHtml(data.afterTime || afterTimeLabel)}+)` : `🟡 Waiting for ${escapeHtml(data.afterTime || afterTimeLabel)}`}</b><br/>
            ✅ Created: <b>${data.createdCount || 0}</b> · 🟢 Ready Now: <b>${data.readyCount || 0}</b> · ⏳ Waiting: <b>${data.waiting11AmCount || 0}</b> · 📵 Missing/Masked Phone: <b>${data.missingPhoneCount || 0}</b>
          </div>
          ${data.readyCount > 0 ? `<button type="button" id="btnRunAllStayGroups" onclick="window.runAllReadyStaySupportGroups()" style="background:#0F766E;color:#fff;border:none;border-radius:9px;padding:9px 14px;font-weight:800;font-size:12px;cursor:pointer;">🚀 Create ${data.readyCount} Ready Group(s)</button>` : ''}
        </div>
        ${items.length === 0
          ? `<div style="background:#fff;border:1px dashed #CBD5E1;border-radius:12px;padding:18px;text-align:center;color:#64748B;font-weight:700;">Is date (${escHtml(data.dateStr)}) par koi eligible guest-phone stay abhi active nahi hai (Start rule: ${escHtml(data.startDate)} after ${escHtml(data.afterTime || afterTimeLabel)}).</div>`
          : items.map(it => {
              const badge = it.status === 'created'
                ? '<span style="background:#DCFCE7;color:#166534;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:800;">✅ Group Created</span>'
                : (it.status === 'ready'
                  ? `<span style="background:#DBEAFE;color:#1E40AF;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:800;">🟢 Ready (${escapeHtml(data.afterTime || afterTimeLabel)}+)</span>`
                  : `<span style="background:#FEF3C7;color:#92400E;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:800;">⏳ Waiting ${escapeHtml(data.afterTime || afterTimeLabel)}</span>`);
              const primaryBid = (it.bookingIds && it.bookingIds[0]) || '';
              const membersText = Array.isArray(it.participantsSummary) && it.participantsSummary.length
                ? it.participantsSummary.join(' · ')
                : it.caretakerDisplay;
              return `
                <div style="background:#fff;border:1px solid #CBD5E1;border-radius:12px;padding:12px 14px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                  <div style="min-width:220px;flex:1;">
                    <div style="font-size:13.5px;font-weight:800;color:#0F172A;">${escHtml(it.subject)}</div>
                    <div style="font-size:12px;color:#475569;margin-top:2px;">👤 ${escHtml(it.guestName)} (+${escHtml(it.guestPhone)}) · 🏠 ${escHtml(it.propDisplay)}</div>
                    <div style="font-size:11px;color:#64748B;margin-top:2px;">📅 ${escHtml(it.checkIn)} → ${escHtml(it.checkOut)}</div>
                    <div style="font-size:11px;color:#0F766E;margin-top:3px;font-weight:600;">👥 ${escHtml(membersText)}</div>
                    ${it.inviteLink ? `<div style="font-size:11px;color:#0F766E;margin-top:3px;word-break:break-all;">🔗 Privacy Invite DM: ${escHtml(it.inviteLink)}</div>` : ''}
                  </div>
                  <div style="display:flex;align-items:center;gap:8px;">
                    ${badge}
                    ${it.status !== 'created' && primaryBid ? `<button type="button" onclick="window.createSingleStaySupportGroup('${escHtml(primaryBid)}', this)" style="background:#0F172A;color:#fff;border:none;border-radius:8px;padding:6px 11px;font-size:11.5px;font-weight:700;cursor:pointer;">Create Now</button>` : ''}
                  </div>
                </div>`;
            }).join('')
        }
        ${blocked.length ? `
          <details style="margin-top:10px;background:#fff;border:1px solid #E2E8F0;border-radius:10px;padding:10px 12px;">
            <summary style="cursor:pointer;font-size:12px;font-weight:800;color:#475569;">📋 Skipped / Pending Mobile Update (${blocked.length})</summary>
            <div style="margin-top:8px;font-size:11.5px;color:#64748B;display:grid;gap:4px;">
              ${blocked.map(b => `<div>• <b>${escHtml(b.property)}</b> — ${escHtml(b.guest_name)} (${escHtml(b.check_in)}): <code>${escHtml(b.reason)}</code></div>`).join('')}
            </div>
          </details>` : ''}
      `;
    } catch (err) {
      const body = document.getElementById('stayGroupsModalBody');
      if (body) body.innerHTML = `<div style="padding:18px;background:#FEE2E2;color:#991B1B;border-radius:10px;font-weight:700;">❌ Gateway error: ${escHtml(err.message)}</div>`;
    }
  };

  window.createSingleStaySupportGroup = async function(bookingId, btn) {
    if (!bookingId) return;
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Creating...'; }
    try {
      const gwUrl = window._staySupportCtx?.gwUrl;
      const { data: res } = await gatewayFetch('/api/run-stay-support-groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ booking_id: bookingId, force: true })
      }, { timeoutMs: 35000, preferUrl: gwUrl });
      if (!res?.ok) throw new Error(res?.error || res?.reason || 'Failed');
      if (window.fsn?.success) fsn.success('Stay Group Ready', `✅ Group created: ${res.subject || res.groupId || bookingId}`);
      window.openStaySupportGroupsModal();
    } catch (err) {
      alert('❌ Stay group error: ' + err.message);
      if (btn) { btn.disabled = false; btn.textContent = 'Create Now'; }
    }
  };

  window.runAllReadyStaySupportGroups = async function() {
    const btn = document.getElementById('btnRunAllStayGroups');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Staggering safely (45-60s each)...'; }
    try {
      const gwUrl = window._staySupportCtx?.gwUrl;
      const { data: res } = await gatewayFetch('/api/run-stay-support-groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: true })
      }, { timeoutMs: 180000, preferUrl: gwUrl });
      if (!res?.ok) throw new Error(res?.error || 'Failed');
      alert(`✅ Processed ${res.processed || 0} stays · Created ${res.created || 0} WhatsApp support group(s)!`);
      window.openStaySupportGroupsModal();
    } catch (err) {
      alert('❌ Batch error: ' + err.message);
      if (btn) { btn.disabled = false; btn.textContent = '🚀 Create Ready Groups'; }
    }
  };

  window.testMetaWhatsApp = async function() {
    const phone = prompt('Enter recipient WhatsApp number with country code (e.g. 919876543210):', '91');
    if (!phone) return;
    const phoneId = document.getElementById('cfgMetaPhoneId')?.value?.trim() || HUB.config.meta_phone_number_id;
    const token = document.getElementById('cfgMetaToken')?.value?.trim() || HUB.config.meta_access_token;
    const hasServerToken = HUB.config.has_meta_access_token === true;
    if (!token && !hasServerToken) {
      alert('⚠️ Please configure Meta Permanent Access Token on VPS (.env) or enter it above first!');
      return;
    }
    const cleanPhone = phone.replace(/\D/g, '');
    const testMsg = '👋 *Test Message from The Unique Haven Homes!*\n\nYour official Meta WhatsApp Cloud API is successfully configured and active! 🚀\n\n100% Free & Ban-Proof cloud connectivity.';
    try {
      if (window.fsn) fsn.info('Sending...', 'Dispatching Meta Cloud API message');
      if (phoneId && token) {
        const url = `https://graph.facebook.com/v21.0/${phoneId}/messages`;
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: cleanPhone,
            type: 'text',
            text: { preview_url: true, body: testMsg }
          })
        });
        const data = await res.json();
        if (data.error) alert('❌ Meta API Error:\n' + data.error.message);
        else alert('✅ SUCCESS! Official Meta WhatsApp message delivered to ' + cleanPhone + '!\nMessage ID: ' + (data.messages?.[0]?.id || 'delivered'));
      } else {
        const { data } = await gatewayFetch('/api/whatsapp/send-meta', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ to: cleanPhone, message: testMsg })
        }, { timeoutMs: 12000 });
        alert('✅ SUCCESS! Official Meta WhatsApp message delivered to ' + cleanPhone + '!\nMessage ID: ' + (data?.result?.messages?.[0]?.id || 'delivered'));
      }
    } catch (err) {
      alert('❌ Failed: ' + err.message);
    }
  };

  function renderScheduledTab() {
    if (HUB.scheduled.length === 0) {
      return '<div class="card"><div style="text-align:center;padding:30px;color:#888;">No messages scheduled in next 24 hours</div></div>';
    }

    return `
      <div class="card">
        <div class="section-title">⏰ Next 24 Hours (${HUB.scheduled.length})</div>
        ${HUB.scheduled.map(s => {
          const whenStr = s.when.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true });
          const propName = s.booking.rooms?.property_name || s.booking.rooms?.nickname || s.booking.room_id;

          return `
            <div class="hub-scheduled-card">
              <div>
                <div style="font-weight:700;color:#0F172A;">${s.type}</div>
                <div style="font-size:13px;margin-top:2px;color:#334155;">${escapeHtml(s.booking.guest_name)} → ${escapeHtml(propName)}</div>
                <div style="font-size:11.5px;color:#64748B;margin-top:2px;">📞 ${s.booking.phone || 'No phone'}</div>
              </div>
              <div style="text-align:right;">
                <div style="font-size:12px;color:#3A071E;font-weight:700;">🕐 ${whenStr}</div>
                <button onclick="hubSendNow('${s.template}','${s.booking.booking_id}')" class="btn-sm green-btn" style="margin-top:6px;padding:5px 12px;font-size:12px;">📤 Send Now</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  window.hubSendNow = async function(templateName, bookingId) {
    if (!confirm('Send message now?')) return;
    const { data: b } = await sb.from('guest_register')
      .select('*, rooms(nickname, unit_no, property_name, wifi_ssid, wifi_password, key_number)')
      .eq('booking_id', bookingId).single();
    if (!b) { fsn.error('Error', 'Booking not found'); return; }

    const result = await dispatchWhatsAppMessage({
      to: b.phone,
      isGroup: false,
      text: `Hello ${b.guest_name}, this is an update regarding your booking at ${b.rooms?.nickname || b.room_id}.`,
      type: templateName,
      bookingId: b.booking_id,
      guestName: b.guest_name
    });

    if (result.ok) {
      if (window.fsn) fsn.success('Sent', '✅ Message dispatched successfully');
      renderWhatsAppHub();
    } else {
      if (window.fsn) fsn.error('Failed', result.error || result.reason);
    }
  };

  // ─── Enhanced Guest Message Delivery Tracker ───
  HUB._logFilterStatus = 'all';
  HUB._logSearchQuery = '';

  window.filterHubLogs = function(status) {
    HUB._logFilterStatus = status;
    const el = document.getElementById('hubBody');
    if (el && HUB.activeTab === 'log') el.innerHTML = renderLogTab();
  };

  window.searchHubLogs = function(val) {
    HUB._logSearchQuery = (val || '').toLowerCase().trim();
    const el = document.getElementById('hubBody');
    if (el && HUB.activeTab === 'log') el.innerHTML = renderLogTab();
  };

  window.refreshHubDeliveryLogs = async function() {
    const btn = document.getElementById('btnRefreshLogs');
    if (btn) { btn.disabled = true; btn.innerHTML = '⏳ Syncing...'; }
    await loadLogs(150);
    const el = document.getElementById('hubBody');
    if (el && HUB.activeTab === 'log') el.innerHTML = renderLogTab();
    if (window.fsn?.toast) fsn.toast('✅ Live WhatsApp delivery logs updated!');
  };

  window.openQuickSendTestModal = function() {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
    modal.innerHTML = `
      <div class="modal-box" style="max-width:480px;width:95vw;padding:20px;border-radius:14px;box-shadow:0 20px 40px rgba(0,0,0,0.18);">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #E2E8F0;padding-bottom:10px;margin-bottom:14px;">
          <h3 style="margin:0;font-size:16.5px;color:#0F172A;display:flex;align-items:center;gap:6px;">
            💬 Send Test WhatsApp Message
          </h3>
          <button onclick="this.closest('.modal-overlay').remove()" style="background:none;border:none;font-size:20px;cursor:pointer;">✕</button>
        </div>
        <div style="margin-bottom:12px;">
          <label style="font-size:12px;font-weight:700;color:#334155;display:block;margin-bottom:4px;">Mobile Number</label>
          <input type="tel" id="quickTestPhone" value="9454470872" style="width:100%;box-sizing:border-box;padding:9px 12px;border:1px solid #CBD5E1;border-radius:8px;font-size:14px;font-weight:600;" placeholder="e.g. 9454470872" />
        </div>
        <div style="margin-bottom:14px;">
          <label style="font-size:12px;font-weight:700;color:#334155;display:block;margin-bottom:4px;">Message Text</label>
          <textarea id="quickTestMsg" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #CBD5E1;border-radius:8px;font-size:13px;height:120px;font-family:system-ui,-apple-system,sans-serif;" placeholder="Type your WhatsApp message here...">Namaste! This is an automated test message from The Unique Haven Homes. 
📍 Property: The Luxe Haven
Google Maps: https://maps.app.goo.gl/b8YjBduoQxa98QhT6</textarea>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button onclick="this.closest('.modal-overlay').remove()" style="background:#F1F5F9;border:1px solid #CBD5E1;padding:8px 14px;border-radius:8px;font-weight:600;font-size:12.5px;cursor:pointer;">Cancel</button>
          <button id="btnDoQuickSend" onclick="submitQuickSendTest(this)" style="background:#25D366;color:#fff;border:none;padding:8px 18px;border-radius:8px;font-weight:700;font-size:13px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">
            🚀 Send via WhatsApp
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  };

  window.submitQuickSendTest = async function(btn) {
    const ph = document.getElementById('quickTestPhone')?.value?.trim();
    const msg = document.getElementById('quickTestMsg')?.value?.trim();
    if (!ph || !msg) { alert('Mobile number and message are required.'); return; }
    btn.disabled = true; btn.textContent = '⏳ Sending...';
    const res = await dispatchWhatsAppMessage({
      to: ph,
      isGroup: false,
      text: msg,
      type: 'direct_test',
      guestName: 'Test Recipient'
    });
    btn.closest('.modal-overlay')?.remove();
    if (res.ok) {
      if (window.fsn) fsn.success('Delivered!', `WhatsApp message delivered to ${ph}`);
      await refreshHubDeliveryLogs();
    } else {
      if (window.fsn) fsn.error('Send Failed', res.error || 'Could not send');
    }
  };

  function renderLogTab() {
    const allLogs = HUB.logs || [];
    const totalCount = allLogs.length;
    const sentCount = allLogs.filter(l => l.status === 'sent').length;
    const failedCount = allLogs.filter(l => l.status === 'failed').length;

    const query = HUB._logSearchQuery;
    const filter = HUB._logFilterStatus;

    let filtered = allLogs.filter(l => {
      if (filter === 'sent' && l.status !== 'sent') return false;
      if (filter === 'failed' && l.status !== 'failed') return false;
      if (filter === 'passes' && !l.template_name?.includes('confirmation') && !l.template_name?.includes('welcome')) return false;
      if (filter === 'groups' && !String(l.phone || '').includes('@g.us') && !l.template_name?.includes('group')) return false;

      if (query) {
        const name = (l.guest_name || '').toLowerCase();
        const phone = (l.phone || '').toLowerCase();
        const type = (l.template_name || '').toLowerCase();
        const text = (l.message_preview || '').toLowerCase();
        const prop = (l.property_name || '').toLowerCase();
        const bId = (l.booking_id || '').toLowerCase();
        if (!name.includes(query) && !phone.includes(query) && !type.includes(query) && !text.includes(query) && !prop.includes(query) && !bId.includes(query)) {
          return false;
        }
      }
      return true;
    });

    const rows = filtered.map(l => {
      const time = new Date(l.sent_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true });
      
      let statusHtml = '';
      if (l.status === 'sent') {
        statusHtml = '<span class="badge" style="background:#DCFCE7;color:#15803D;font-weight:700;padding:4px 9px;border-radius:6px;font-size:11.5px;display:inline-flex;align-items:center;gap:4px;">✅ Sent</span>';
      } else if (l.status === 'failed') {
        statusHtml = '<span class="badge" style="background:#FEE2E2;color:#DC2626;font-weight:700;padding:4px 9px;border-radius:6px;font-size:11.5px;display:inline-flex;align-items:center;gap:4px;">❌ Failed</span>';
      } else {
        statusHtml = '<span class="badge yellow">⏳ Pending</span>';
      }

      const tNames = {
        'guest_confirmation': '🎉 Guest Booking Pass',
        'guest_welcome': '🎉 Guest Booking Pass',
        'daily_1pm_guest_checkin': '🕐 1 PM Check-in (Caretaker + Maps)',
        'daily_6pm_vehicle': '🚗 6:00 PM Car Registration',
        'daily_7pm_guest_details': '🛡️ 2:00 PM Caretaker & Owners',
        'new_booking_group': '🛎️ Booking Alert (Group)',
        'booking_group_alert': '🛎️ Booking Alert (Group)',
        'new_booking_investor': '💼 Investor Booking Alert',
        'investor_reminder_11pm': '⏰ 11:00 PM Investor Reminder',
        'investor_reminder_10am': '☀️ 10:00 AM Morning Catch-up',
        'laptop_reminder_1230': '⏰ 12:30 PM Laptop Reminder',
        'housekeeping_checkout': '🧹 Housekeeping Checkout',
        'checkout_reminder': '👋 10 AM Checkout Reminder',
        'arrival_details': '🔑 Check-in & WiFi Pass',
        'investor_report': '📊 Investor Statement',
        'booking_receipt': '🧾 Advance Payment Receipt',
        'direct_test': '💬 Quick Test Message'
      };
      const typeLabel = tNames[l.template_name] || l.template_name;
      const isGroup = String(l.phone || '').includes('@g.us');
      const cleanPhone = (l.phone || '').replace(/\D/g, '');
      const hasMap = (l.message_preview || '').includes('maps.app.goo.gl') || (l.message_preview || '').includes('maps.google.com');

      let propName = l.property_name || '';
      if (!propName && l.message_preview) {
        const pm = l.message_preview.match(/Property:\*?\s+([^\n\r]+)/i);
        if (pm && pm[1]) propName = pm[1].trim();
      }

      return `
        <tr style="border-bottom:1px solid #F1F5F9;transition:background 0.15s ease;">
          <td data-label="Time" style="white-space:nowrap;font-size:12px;color:#64748B;">
            ${time}
          </td>
          <td data-label="Status">
            ${statusHtml}
          </td>
          <td data-label="Automated Action">
            <strong style="font-size:12.5px;color:#0F172A;display:block;">${typeLabel}</strong>
            ${hasMap ? '<span style="display:inline-block;margin-top:3px;font-size:10.5px;font-weight:700;color:#3A071E;background:#FEF3C7;padding:1px 6px;border-radius:4px;">📍 Google Map Attached</span>' : ''}
          </td>
          <td data-label="Recipient">
            <div style="font-weight:800;font-size:13.5px;color:#1E293B;">${escapeHtml(l.guest_name || 'Guest')}</div>
            <div style="font-size:11.5px;color:#64748B;margin-top:2px;">
              ${isGroup ? '<span style="color:#3A071E;font-weight:700;">👥 Group</span>' : (cleanPhone ? `<a href="https://wa.me/${cleanPhone}" target="_blank" style="color:#059669;text-decoration:none;font-weight:700;display:inline-flex;align-items:center;gap:3px;"><i class="ti ti-brand-whatsapp"></i> +${cleanPhone}</a>` : '—')}
            </div>
          </td>
          <td data-label="Property / Reference">
            <div style="font-weight:700;font-size:12.5px;color:#334155;">${escapeHtml(propName || 'Apartment')}</div>
            ${l.booking_id ? `<span style="display:inline-block;font-size:11px;font-family:monospace;background:#F1F5F9;padding:1px 5px;border-radius:4px;color:#475569;margin-top:2px;">${escapeHtml(l.booking_id)}</span>` : ''}
          </td>
          <td data-label="Preview / Result" style="max-width:240px;font-size:11.5px;color:${l.error_message ? '#DC2626' : '#64748B'};line-height:1.4;">
            ${l.error_message ? `<b>Error:</b> ${escapeHtml(l.error_message)}` : escapeHtml((l.message_preview || '').substring(0, 60) + '...')}
          </td>
          <td data-label="Action" style="white-space:nowrap;text-align:right;">
            <button onclick="showFullMessageModal('${l.id}')" class="btn-sm" style="background:#F1F5F9;border:1px solid #CBD5E1;padding:5px 9px;font-size:11.5px;cursor:pointer;border-radius:6px;font-weight:700;" title="View exact message text">
              👁️ View Message
            </button>
            <button onclick="retryFailedMessage('${l.id}')" class="btn-sm" style="background:#ECFDF5;color:#059669;border:1px solid #A7F3D0;padding:5px 9px;font-size:11.5px;margin-left:4px;border-radius:6px;font-weight:700;cursor:pointer;" title="Resend to WhatsApp">
              🔄 Resend
            </button>
          </td>
        </tr>
      `;
    }).join('');

    const mobileCards = filtered.map(l => {
      const time = new Date(l.sent_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true });
      let statusHtml = '';
      if (l.status === 'sent') {
        statusHtml = '<span class="badge" style="background:#DCFCE7;color:#15803D;font-weight:700;padding:3px 8px;">✅ Sent</span>';
      } else if (l.status === 'failed') {
        statusHtml = '<span class="badge" style="background:#FEE2E2;color:#DC2626;font-weight:700;padding:3px 8px;">❌ Failed</span>';
      } else {
        statusHtml = '<span class="badge yellow">⏳ Pending</span>';
      }

      const tNames = {
        'guest_confirmation': '🎉 Guest Booking Pass',
        'guest_welcome': '🎉 Guest Booking Pass',
        'daily_1pm_guest_checkin': '🕐 1 PM Check-in (Caretaker + Maps)',
        'daily_6pm_vehicle': '🚗 6:00 PM Car Registration',
        'daily_7pm_guest_details': '🛡️ 2:00 PM Caretaker & Owners',
        'new_booking_group': '🛎️ Booking Alert (Group)',
        'booking_group_alert': '🛎️ Booking Alert (Group)',
        'new_booking_investor': '💼 Investor Booking Alert',
        'investor_reminder_11pm': '⏰ 11:00 PM Investor Reminder',
        'investor_reminder_10am': '☀️ 10:00 AM Morning Catch-up',
        'laptop_reminder_1230': '⏰ 12:30 PM Laptop Reminder',
        'housekeeping_checkout': '🧹 Housekeeping Checkout',
        'checkout_reminder': '👋 10 AM Checkout Reminder',
        'arrival_details': '🔑 Check-in & WiFi Pass',
        'investor_report': '📊 Investor Statement',
        'booking_receipt': '🧾 Advance Payment Receipt',
        'direct_test': '💬 Quick Test Message'
      };
      const typeLabel = tNames[l.template_name] || l.template_name;
      const isGroup = String(l.phone || '').includes('@g.us');
      const cleanPhone = (l.phone || '').replace(/\D/g, '');
      const hasMap = (l.message_preview || '').includes('maps.app.goo.gl') || (l.message_preview || '').includes('maps.google.com');

      let propName = l.property_name || '';
      if (!propName && l.message_preview) {
        const pm = l.message_preview.match(/Property:\*?\s+([^\n\r]+)/i);
        if (pm && pm[1]) propName = pm[1].trim();
      }

      return `
        <div class="hub-mobile-log-card" style="border:1px solid #E2E8F0;border-radius:12px;padding:14px;margin-bottom:10px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,0.03);">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
            <div>
              <div style="font-weight:800;font-size:14.5px;color:#0F172A;">${escapeHtml(l.guest_name || 'Guest')}</div>
              <div style="font-size:12px;color:#64748B;margin-top:2px;">
                ${isGroup ? '<span style="color:#3A071E;font-weight:700;">👥 Group</span>' : (cleanPhone ? `<a href="https://wa.me/${cleanPhone}" target="_blank" style="color:#059669;text-decoration:none;font-weight:700;">📞 +${cleanPhone}</a>` : '—')}
              </div>
            </div>
            <div style="text-align:right;">
              ${statusHtml}
              <div style="font-size:11px;color:#94A3B8;margin-top:3px;">${time}</div>
            </div>
          </div>
          <div style="margin:8px 0;display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <span style="background:#F1F5F9;padding:3px 8px;border-radius:6px;font-size:11.5px;font-weight:700;color:#334155;">
              ${typeLabel}
            </span>
            ${propName ? `<span style="font-size:11.5px;font-weight:600;color:#475569;">🏠 ${escapeHtml(propName)}</span>` : ''}
            ${hasMap ? '<span style="font-size:10.5px;font-weight:700;color:#3A071E;background:#FEF3C7;padding:1px 6px;border-radius:4px;">📍 Map Attached</span>' : ''}
          </div>
          <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:8px 10px;font-size:12px;color:${l.error_message ? '#DC2626' : '#475569'};line-height:1.4;">
            ${l.error_message ? `<b>Error:</b> ${escapeHtml(l.error_message)}` : escapeHtml((l.message_preview || '').substring(0, 110) + ((l.message_preview || '').length > 110 ? '...' : ''))}
          </div>
          <div style="display:flex;justify-content:flex-end;gap:6px;margin-top:8px;">
            <button onclick="showFullMessageModal('${l.id}')" class="btn-sm" style="background:#F1F5F9;border:1px solid #CBD5E1;padding:6px 12px;font-size:12px;cursor:pointer;border-radius:6px;font-weight:700;">
              👁️ View Full
            </button>
            <button onclick="retryFailedMessage('${l.id}')" class="btn-sm" style="background:#ECFDF5;color:#059669;border:1px solid #A7F3D0;padding:6px 12px;font-size:12px;border-radius:6px;font-weight:700;cursor:pointer;">
              🔄 Resend
            </button>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="card" style="padding:18px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
          <div>
            <h3 style="margin:0;font-size:18px;color:#0F172A;display:flex;align-items:center;gap:8px;">
              📊 Message Delivery & Automation Audit Tracker
            </h3>
            <p style="margin:4px 0 0 0;font-size:12.5px;color:#64748B;">
              Real-time audit log of automated booking passes, Google Maps links, and group alerts dispatched via WhatsApp.
            </p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button onclick="openQuickSendTestModal()" class="btn-sm" style="background:#25D366;color:#fff;border:none;padding:7px 14px;border-radius:7px;font-size:12.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
              💬 Test Any Mobile Number
            </button>
            <button id="btnRefreshLogs" onclick="refreshHubDeliveryLogs()" class="btn-sm" style="background:#0F172A;color:#fff;border:none;padding:7px 14px;border-radius:7px;font-size:12.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
              🔄 Live Refresh
            </button>
            <button onclick="clearAllWhatsAppLogs()" class="btn-sm" style="background:#EF4444;color:#fff;border:none;padding:7px 14px;border-radius:7px;font-size:12.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
              🗑️ Clear Old Logs
            </button>
          </div>
        </div>

        <!-- Metric Ribbon -->
        <div class="hub-metric-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:16px;">
          <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px 14px;text-align:center;">
            <div style="font-size:11px;font-weight:800;color:#64748B;text-transform:uppercase;letter-spacing:0.5px;">TOTAL DELIVERED</div>
            <div style="font-size:22px;font-weight:900;color:#0F172A;margin-top:2px;">${sentCount}</div>
          </div>
          <div style="background:#F0FDF4;border:1.5px solid #86EFAC;border-radius:10px;padding:12px 14px;text-align:center;">
            <div style="font-size:11px;font-weight:800;color:#15803D;text-transform:uppercase;letter-spacing:0.5px;">🏨 GUEST PASSES & MAPS</div>
            <div style="font-size:22px;font-weight:900;color:#15803D;margin-top:2px;">${allLogs.filter(l => (l.template_name||'').includes('confirmation') || (l.template_name||'').includes('welcome')).length}</div>
          </div>
          <div style="background:#FFFBEB;border:1.5px solid #B5892D;border-radius:10px;padding:12px 14px;text-align:center;">
            <div style="font-size:11px;font-weight:800;color:#3A071E;text-transform:uppercase;letter-spacing:0.5px;">👥 GROUP ALERTS</div>
            <div style="font-size:22px;font-weight:900;color:#3A071E;margin-top:2px;">${allLogs.filter(l => String(l.phone||'').includes('@g.us') || (l.template_name||'').includes('group')).length}</div>
          </div>
          <div style="background:#FEF2F2;border:1.5px solid #FCA5A5;border-radius:10px;padding:12px 14px;text-align:center;">
            <div style="font-size:11px;font-weight:800;color:#DC2626;text-transform:uppercase;letter-spacing:0.5px;">🔴 FAILED</div>
            <div style="font-size:22px;font-weight:900;color:#DC2626;margin-top:2px;">${failedCount}</div>
          </div>
        </div>

        <!-- Search & Filter Controls -->
        <div class="hub-log-toolbar" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
          <div class="hub-log-filters" style="display:flex;gap:6px;flex-wrap:wrap;">
            <button onclick="filterHubLogs('all')" class="btn-sm" style="${filter === 'all' ? 'background:#0F172A;color:#fff;font-weight:700;' : 'background:#F1F5F9;color:#334155;border:1px solid #CBD5E1;'}">All Messages (${totalCount})</button>
            <button onclick="filterHubLogs('passes')" class="btn-sm" style="${filter === 'passes' ? 'background:#3A071E;color:#fff;font-weight:700;' : 'background:#F1F5F9;color:#334155;border:1px solid #CBD5E1;'}">🔑 Guest Passes</button>
            <button onclick="filterHubLogs('groups')" class="btn-sm" style="${filter === 'groups' ? 'background:#6366F1;color:#fff;font-weight:700;' : 'background:#F1F5F9;color:#334155;border:1px solid #CBD5E1;'}">👥 Group Alerts</button>
            <button onclick="filterHubLogs('failed')" class="btn-sm" style="${filter === 'failed' ? 'background:#DC2626;color:#fff;font-weight:700;' : 'background:#F1F5F9;color:#334155;border:1px solid #CBD5E1;'}">🔴 Failed (${failedCount})</button>
          </div>

          <div class="hub-log-search-box" style="flex:1 1 240px;max-width:360px;">
            <input 
              type="text" 
              placeholder="🔍 Search guest, phone, property..." 
              value="${escapeHtml(query)}"
              oninput="searchHubLogs(this.value)"
              style="width:100%;box-sizing:border-box;padding:8px 12px;border:1.5px solid #CBD5E1;border-radius:8px;font-size:12.5px;" 
            />
          </div>
        </div>

        <!-- Table for Desktop/Tablet & Cards for Mobile -->
        ${filtered.length === 0 ? `
          <div style="text-align:center;padding:40px;color:#64748B;background:#F8FAFC;border-radius:10px;border:1px dashed #CBD5E1;">
            <div style="font-size:32px;margin-bottom:8px;">📭</div>
            <div style="font-weight:700;font-size:14px;color:#1E293B;">No automated messages match your criteria</div>
            <div style="font-size:12px;color:#94A3B8;margin-top:2px;">Try clearing filters or search box.</div>
          </div>
        ` : `
          <!-- Desktop/Tablet Table -->
          <div class="hub-desktop-table hub-table-responsive" style="margin:0;">
            <table style="width:100%;border-collapse:collapse;">
              <thead>
                <tr style="background:#F8FAFC;color:#64748B;font-size:11.5px;text-align:left;border-bottom:1.5px solid #E2E8F0;">
                  <th style="padding:10px 12px;">TIME</th>
                  <th style="padding:10px 12px;">STATUS</th>
                  <th style="padding:10px 12px;">AUTOMATED TRIGGER</th>
                  <th style="padding:10px 12px;">RECIPIENT / GUEST</th>
                  <th style="padding:10px 12px;">PROPERTY & REF</th>
                  <th style="padding:10px 12px;">PREVIEW</th>
                  <th style="padding:10px 12px;text-align:right;">ACTION</th>
                </tr>
              </thead>
              <tbody>
                ${rows}
              </tbody>
            </table>
          </div>

          <!-- Mobile Cards -->
          <div class="hub-mobile-cards">
            ${mobileCards}
          </div>
        `}
      </div>
    `;
  }

  window.showFullMessageModal = function(logId) {
    const log = (HUB.logs || []).find(l => l.id === logId);
    if (!log) return;

    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

    modal.innerHTML = `
      <div class="modal-box" style="max-width:540px;width:95vw;max-height:85vh;padding:18px;box-sizing:border-box;display:flex;flex-direction:column;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;border-bottom:1px solid #E2E8F0;padding-bottom:8px;flex-shrink:0;">
          <h3 style="margin:0;font-size:16px;color:#0F172A;display:flex;align-items:center;gap:6px;">
            💬 WhatsApp Message Preview
          </h3>
          <button onclick="this.closest('.modal-overlay').remove()" style="background:none;border:none;font-size:20px;cursor:pointer;padding:4px 8px;">✕</button>
        </div>

        <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:10px;font-size:12px;margin-bottom:10px;display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px;flex-shrink:0;">
          <div><span style="color:#64748B;">Recipient:</span> <b>${escapeHtml(log.guest_name || 'Guest')}</b></div>
          <div><span style="color:#64748B;">Phone:</span> <code>${escapeHtml(log.phone || '-')}</code></div>
          <div><span style="color:#64748B;">Type:</span> <b>${escapeHtml(log.template_name || '-')}</b></div>
          <div><span style="color:#64748B;">Dispatched:</span> ${new Date(log.sent_at).toLocaleTimeString('en-IN', {hour:'2-digit',minute:'2-digit'})}</div>
        </div>

        <div style="background:#fff;border:1.5px solid #CBD5E1;border-radius:10px;padding:12px;font-family:system-ui,-apple-system,sans-serif;font-size:13px;line-height:1.6;white-space:pre-wrap;overflow-y:auto;flex:1 1 auto;color:#0F172A;box-shadow:inset 0 1px 4px rgba(0,0,0,0.03);min-height:120px;">
          ${escapeHtml(log.message_preview || 'No text stored')}
        </div>

        ${log.error_message ? `
          <div style="margin-top:10px;background:#FEF2F2;border:1px solid #F87171;padding:10px;border-radius:8px;color:#991B1B;font-size:12px;flex-shrink:0;">
            <b>Failure Reason:</b> ${escapeHtml(log.error_message)}
          </div>
        ` : ''}

        <div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;flex-shrink:0;gap:8px;">
          <button onclick="navigator.clipboard.writeText(\`${(log.message_preview || '').replace(/`/g, '\\`')}\`);if(window.fsn)fsn.success('Copied!','Text copied to clipboard');" style="background:#F1F5F9;border:1px solid #CBD5E1;padding:8px 14px;border-radius:6px;cursor:pointer;font-weight:600;font-size:12px;">
            📋 Copy Message
          </button>
          <button onclick="this.closest('.modal-overlay').remove()" style="background:#0F172A;color:#fff;border:none;padding:8px 18px;border-radius:6px;cursor:pointer;font-weight:700;font-size:12.5px;">
            Close
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
  };

  window.retryFailedMessage = async function(logId) {
    const log = (HUB.logs || []).find(l => l.id === logId);
    if (!log) return;
    if (!confirm(`Dispatch message live to ${log.guest_name || log.phone}?`)) return;

    const result = await dispatchWhatsAppMessage({
      to: log.phone,
      isGroup: String(log.phone || '').includes('@g.us'),
      text: log.message_preview,
      type: log.template_name,
      bookingId: log.booking_id,
      guestName: log.guest_name
    });

    if (result.ok) {
      if (window.fsn) fsn.success('Success', 'Message delivered successfully!');
    } else {
      if (window.fsn) fsn.error('Delivery Failed', result.error || result.reason || 'Could not send');
    }
    await loadLogs(100);
    renderWhatsAppHub();
  };

  window.getBookingWhatsAppStatus = function(bookingId) {
    if (!bookingId || !HUB || !HUB.logs) return null;
    const logs = (HUB.logs || []).filter(l => l.booking_id === bookingId);
    if (logs.length === 0) return null;
    const sent = logs.find(l => l.status === 'sent');
    if (sent) return { status: 'sent', time: sent.sent_at, type: sent.template_name };
    const failed = logs.find(l => l.status === 'failed');
    if (failed) return { status: 'failed', error: failed.error_message };
    return { status: logs[0].status };
  };

  function renderTemplatesTab() {
    return `
      <div class="card">
        <div class="section-title">📝 Message Templates & Formats</div>
        <p style="color:#64748B;font-size:12px;margin:0 0 14px 0;">Formatted dynamically with real-time property and booking variables.</p>
        ${HUB.templates.map(t => `
          <div style="border:1px solid #E2E8F0;border-radius:10px;padding:14px;margin-bottom:12px;background:#F8FAFC;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <strong style="color:#0F172A;">${t.display_name}</strong>
              <span class="badge blue">${t.template_name}</span>
            </div>
            <pre style="background:#fff;border:1px solid #E2E8F0;padding:12px;border-radius:6px;font-size:12px;white-space:pre-wrap;font-family:monospace;margin:0;">${t.body_text}</pre>
          </div>
        `).join('')}
      </div>
    `;
  }

  // Auto-scheduler tick
  async function schedulerTick() {
    try {
      await loadConfig();
      if (!HUB.config?.auto_send_enabled) return;

      const now = new Date();
      const currentHour = now.getHours();

      // Check 10:00 AM Housekeeping Checkout Alert
      if (HUB.config.send_housekeeping_checkout && currentHour === (HUB.config.checkout_send_hour || 10) && now.getMinutes() < 15) {
        const today = now.toISOString().slice(0, 10);
        const alreadyFired = (HUB.logs || []).some(l => l.template_name === 'housekeeping_checkout' && l.sent_at && l.sent_at.slice(0, 10) === today && l.status === 'sent');
        if (!alreadyFired) {
          await triggerHousekeepingCheckoutAlert();
        }
      }
    } catch (e) {}
  }

  function startScheduler() {
    if (HUB.scheduler) return;
    HUB.scheduler = setInterval(schedulerTick, 5 * 60 * 1000); // Check every 5 mins
    setTimeout(schedulerTick, 15000);
    console.log('📱 WhatsApp Hub Scheduler active');
  }

  // Start scheduler on session ready
  const timer = setInterval(() => {
    if (window.sb) {
      clearInterval(timer);
      startScheduler();
    }
  }, 1000);

  // ─── 15. DATE-RANGE INVESTOR BOOKING BROADCAST & DISPATCHER ───
  async function openInvestorBookingBroadcastModal(initialParams = {}) {
    if (!ensureWhatsAppAdminAccess()) return;
    await loadConfig();

    const getLocalDateStr = (d = new Date()) => {
      const offset = d.getTimezoneOffset() * 60000;
      return new Date(d.getTime() - offset).toISOString().slice(0, 10);
    };

    const getDays = (ci, co) => {
      if (!ci || !co) return 1;
      try {
        const diff = (new Date(co) - new Date(ci)) / (1000 * 60 * 60 * 24);
        return Math.max(1, Math.round(diff));
      } catch(e) { return 1; }
    };

    const today = getLocalDateStr();
    const startDefault = initialParams.startDate || '2026-09-01'; // User's requested backlog start
    const endDefault = initialParams.endDate || today;

    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.id = 'uhhInvestorBroadcastModal';
    modal.style.zIndex = '99999';
    modal.onclick = e => { if (e.target === modal) modal.remove(); };

    // Fetch properties from cache or DB
    let rooms = [];
    try {
      if (window.sb) {
        const { data } = await sb.from('rooms').select('room_id, unit_no, nickname, property_name').order('unit_no');
        if (data) rooms = data;
      }
    } catch(e) {}
    if (!rooms.length && window.UHHS_PROPERTIES) rooms = window.UHHS_PROPERTIES;

    modal.innerHTML = `
      <style>
        #uhhInvestorBroadcastModal .ib-modal-box {
          max-width: 960px;
          width: 96%;
          max-height: 92vh;
          display: flex;
          flex-direction: column;
          padding: 22px;
          border-radius: 16px;
          background: #fff;
          box-shadow: 0 25px 50px -12px rgba(0,0,0,0.25);
          position: relative;
          box-sizing: border-box;
        }
        #uhhInvestorBroadcastModal .ib-presets-bar {
          display: flex;
          gap: 8px;
          align-items: center;
          overflow-x: auto;
          white-space: nowrap;
          -webkit-overflow-scrolling: touch;
          padding-bottom: 6px;
          margin-bottom: 10px;
        }
        #uhhInvestorBroadcastModal .ib-filter-grid {
          display: grid;
          grid-template-columns: 1fr 1fr 1.5fr 110px;
          gap: 10px;
          align-items: flex-end;
        }
        #uhhInvestorBroadcastModal .ib-card-actions {
          display: flex;
          gap: 8px;
          align-items: center;
          flex-wrap: wrap;
        }
        #uhhInvestorBroadcastModal .ib-mobile-bks {
          display: none;
        }
        #uhhInvestorBroadcastModal .ib-desktop-bks {
          display: block;
        }
        @media (max-width: 640px) {
          #uhhInvestorBroadcastModal .ib-modal-box {
            width: 98% !important;
            max-height: 96vh !important;
            padding: 14px 10px !important;
            border-radius: 12px !important;
          }
          #uhhInvestorBroadcastModal .ib-header-title {
            font-size: 16px !important;
          }
          #uhhInvestorBroadcastModal .ib-filter-grid {
            grid-template-columns: 1fr 1fr !important;
            gap: 8px !important;
          }
          #uhhInvestorBroadcastModal .ib-filter-prop {
            grid-column: span 2 !important;
          }
          #uhhInvestorBroadcastModal .ib-filter-btn {
            grid-column: span 2 !important;
          }
          #uhhInvestorBroadcastModal .ib-dispatch-wrap {
            flex-direction: column !important;
            align-items: stretch !important;
          }
          #uhhInvestorBroadcastModal .ib-dispatch-wrap button {
            width: 100% !important;
            justify-content: center !important;
          }
          #uhhInvestorBroadcastModal .ib-card-header {
            flex-direction: column !important;
            align-items: stretch !important;
          }
          #uhhInvestorBroadcastModal .ib-card-actions {
            width: 100% !important;
            margin-top: 8px !important;
            display: grid !important;
            grid-template-columns: 1fr 1fr !important;
            gap: 6px !important;
          }
          #uhhInvestorBroadcastModal .ib-card-actions button {
            width: 100% !important;
            justify-content: center !important;
            font-size: 11px !important;
            padding: 8px 4px !important;
          }
          #uhhInvestorBroadcastModal .ib-card-actions button:last-child {
            grid-column: span 2 !important;
          }
          #uhhInvestorBroadcastModal .ib-mobile-bks {
            display: block !important;
          }
          #uhhInvestorBroadcastModal .ib-desktop-bks {
            display: none !important;
          }
        }
      </style>

      <div class="ib-modal-box modal-box">
        
        <!-- Sticky Prominent Close Button -->
        <button type="button" class="modal-close-prominent" onclick="this.closest('.modal-overlay').remove()" title="Close (ESC)" style="position:absolute;top:12px;right:12px;background:#EF4444;color:#fff;border:none;border-radius:50%;width:34px;height:34px;font-size:16px;font-weight:900;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(239,68,68,0.35);z-index:10000;">✕</button>

        <!-- Top Header -->
        <div style="border-bottom:1px solid #E2E8F0;padding-bottom:12px;margin-bottom:12px;padding-right:45px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="font-size:24px;">📢</span>
            <div>
              <h2 class="ib-header-title" style="margin:0;font-size:18px;font-weight:900;color:#0F172A;">
                Investor Booking Broadcast &amp; Dispatcher
              </h2>
              <div style="font-size:11.5px;color:#64748B;margin-top:2px;">
                Select custom date range (e.g. from 1 Sep) and dispatch date-wise booking updates to property investors.
              </div>
            </div>
          </div>
        </div>

        <!-- Filter Bar -->
        <div style="background:#F8FAFC;border:1.5px solid #E2E8F0;border-radius:12px;padding:12px;margin-bottom:12px;">
          
          <!-- Quick Preset Chips -->
          <div class="ib-presets-bar">
            <span style="font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;flex-shrink:0;">Presets:</span>
            <button type="button" class="btn-sm" style="background:#EEF2FF;color:#4F46E5;border:1px solid #C7D2FE;font-weight:700;font-size:11px;cursor:pointer;flex-shrink:0;" onclick="window._setIbPreset('2026-09-01', '${today}')">
              📅 1 Sep – Today (Backlog)
            </button>
            <button type="button" class="btn-sm" style="background:#F0FDF4;color:#15803D;border:1px solid #BBF7D0;font-weight:700;font-size:11px;cursor:pointer;flex-shrink:0;" onclick="window._setIbPreset('${today}', '${today}')">
              📅 Today Only
            </button>
            <button type="button" class="btn-sm" style="background:#FFFBEB;color:#B45309;border:1px solid #FDE68A;font-weight:700;font-size:11px;cursor:pointer;flex-shrink:0;" onclick="window._setIbPreset('${getLocalDateStr(new Date(Date.now() - 86400000))}', '${getLocalDateStr(new Date(Date.now() - 86400000))}')">
              📅 Yesterday Only
            </button>
            <button type="button" class="btn-sm" style="background:#F1F5F9;color:#334155;border:1px solid #CBD5E1;font-weight:700;font-size:11px;cursor:pointer;flex-shrink:0;" onclick="window._setIbPreset('${getLocalDateStr(new Date(Date.now() - 6*86400000))}', '${today}')">
              📅 Last 7 Days
            </button>
          </div>

          <!-- Date & Property Selectors -->
          <div class="ib-filter-grid">
            <div>
              <label style="font-size:11px;font-weight:700;color:#475569;display:block;margin-bottom:4px;">From Date</label>
              <input type="date" id="ibStartDate" value="${startDefault}" style="width:100%;box-sizing:border-box;padding:8px;border:1.5px solid #CBD5E1;border-radius:8px;font-size:12.5px;font-weight:600;" onchange="window._loadInvestorBroadcastData()"/>
            </div>
            <div>
              <label style="font-size:11px;font-weight:700;color:#475569;display:block;margin-bottom:4px;">To Date</label>
              <input type="date" id="ibEndDate" value="${endDefault}" style="width:100%;box-sizing:border-box;padding:8px;border:1.5px solid #CBD5E1;border-radius:8px;font-size:12.5px;font-weight:600;" onchange="window._loadInvestorBroadcastData()"/>
            </div>
            <div class="ib-filter-prop">
              <label style="font-size:11px;font-weight:700;color:#475569;display:block;margin-bottom:4px;">Property</label>
              <select id="ibPropertyFilter" style="width:100%;box-sizing:border-box;padding:8px;border:1.5px solid #CBD5E1;border-radius:8px;font-size:12px;font-weight:600;" onchange="window._loadInvestorBroadcastData()">
                <option value="">🏢 All Properties (All Investors)</option>
                ${rooms.map(r => `<option value="${r.room_id}">${r.nickname || r.property_name || r.room_id} (${r.unit_no || '-'})</option>`).join('')}
              </select>
            </div>
            <div class="ib-filter-btn">
              <button type="button" class="btn-sm" style="width:100%;box-sizing:border-box;padding:9px;background:#0F172A;color:#fff;border:none;border-radius:8px;font-weight:800;cursor:pointer;" onclick="window._loadInvestorBroadcastData()">
                🔍 Refresh
              </button>
            </div>
          </div>
        </div>

        <!-- Master Dispatch Action & Progress Bar -->
        <div id="ibDispatchBanner" style="display:none;background:#EEF2FF;border:1.5px solid #818CF8;border-radius:12px;padding:12px 16px;margin-bottom:12px;">
          <div class="ib-dispatch-wrap" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
            <div>
              <div style="font-size:13.5px;font-weight:900;color:#1E1B4B;" id="ibSummaryTitle">
                Found Bookings Across 0 Properties
              </div>
              <div style="font-size:11.5px;color:#4338CA;margin-top:2px;" id="ibSummarySub">
                Ready to dispatch date-wise booking summaries to investors.
              </div>
            </div>
            <div>
              <button type="button" id="ibBtnSendAll" style="padding:10px 16px;background:#4F46E5;color:#fff;border:none;border-radius:10px;font-weight:900;font-size:13.5px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;box-shadow:0 4px 12px rgba(79,70,229,0.35);" onclick="window._dispatchAllInvestorReports()">
                🚀 Send All to All Investors
              </button>
            </div>
          </div>
          <!-- Live progress bar -->
          <div id="ibProgressWrap" style="display:none;margin-top:10px;">
            <div style="font-size:11.5px;font-weight:700;color:#4338CA;margin-bottom:4px;" id="ibProgressLabel">Dispatching 1 of X...</div>
            <div style="height:8px;background:#C7D2FE;border-radius:4px;overflow:hidden;">
              <div id="ibProgressBar" style="height:100%;width:0%;background:#4F46E5;transition:width 0.3s;"></div>
            </div>
          </div>
        </div>

        <!-- Results Container (Scrollable Property Cards) -->
        <div style="flex:1;overflow-y:auto;padding-right:2px;" id="ibResultsArea">
          <div style="text-align:center;padding:40px;color:#64748B;">
            <div style="font-size:32px;margin-bottom:8px;">⏳</div>
            <div>Loading bookings for selected period...</div>
          </div>
        </div>

      </div>
    `;

    // Global callbacks for the modal
    window._setIbPreset = function(s, e) {
      const sInp = document.getElementById('ibStartDate');
      const eInp = document.getElementById('ibEndDate');
      if (sInp) sInp.value = s;
      if (eInp) eInp.value = e;
      window._loadInvestorBroadcastData();
    };

    window._loadInvestorBroadcastData = async function() {
      const sInp = document.getElementById('ibStartDate');
      const eInp = document.getElementById('ibEndDate');
      const sDate = (sInp && sInp.value) ? sInp.value : startDefault;
      const eDate = (eInp && eInp.value) ? eInp.value : endDefault;
      const propFilter = document.getElementById('ibPropertyFilter')?.value || '';
      const resultsArea = document.getElementById('ibResultsArea');
      const banner = document.getElementById('ibDispatchBanner');
      if (!resultsArea) return;

      resultsArea.innerHTML = `
        <div style="text-align:center;padding:40px;color:#64748B;">
          <div style="font-size:32px;margin-bottom:8px;">⏳</div>
          <div style="font-weight:700;">Fetching bookings from ${sDate} to ${eDate}...</div>
        </div>
      `;

      try {
        let client = window.sb || window.supabaseClient;
        if (!client) {
          for (let i = 0; i < 8; i++) {
            await new Promise(r => setTimeout(r, 250));
            client = window.sb || window.supabaseClient;
            if (client) break;
          }
        }
        if (!client) throw new Error('Database client not loaded. Please refresh page.');

        if (!rooms || rooms.length === 0) {
          try {
            const { data } = await client.from('rooms').select('room_id, unit_no, nickname, property_name, whatsapp_group_name').order('unit_no');
            if (data && data.length) rooms = data;
          } catch(e) {}
          if (!rooms.length && window.UHHS_PROPERTIES) rooms = window.UHHS_PROPERTIES;
        }

        let query = client.from('guest_register')
          .select('booking_id, guest_name, phone, room_id, check_in, check_out, check_in_time, check_out_time, guests, total_amount, payment_status, booking_mode, is_cancelled, is_review_booking, rooms(nickname, unit_no, property_name, whatsapp_group_name)')
          .gte('check_in', sDate)
          .lte('check_in', eDate)
          .range(0, 4999)
          .order('check_in', { ascending: true });

        if (propFilter) {
          query = query.eq('room_id', propFilter);
        }

        let { data: bks, error } = await query;
        if (error) {
          console.warn('Rooms relation query failed, falling back to direct table:', error);
          let fallbackQ = client.from('guest_register')
            .select('booking_id, guest_name, phone, room_id, check_in, check_out, check_in_time, check_out_time, guests, total_amount, payment_status, booking_mode, is_cancelled, is_review_booking')
            .gte('check_in', sDate)
            .lte('check_in', eDate)
            .range(0, 4999)
            .order('check_in', { ascending: true });
          if (propFilter) fallbackQ = fallbackQ.eq('room_id', propFilter);
          const fbRes = await fallbackQ;
          if (fbRes.error) throw fbRes.error;
          bks = fbRes.data;
        }

        const validBookings = (bks || []).filter(b => !b.is_review_booking && b.is_cancelled !== true && b.is_cancelled !== 'true');

        if (!validBookings.length) {
          if (banner) banner.style.display = 'none';
          resultsArea.innerHTML = `
            <div style="text-align:center;padding:36px;background:#F8FAFC;border:1.5px dashed #CBD5E1;border-radius:12px;">
              <div style="font-size:36px;margin-bottom:8px;">📭</div>
              <div style="font-size:15px;font-weight:800;color:#0F172A;">No Bookings Found</div>
              <div style="font-size:12px;color:#64748B;margin-top:4px;">
                No confirmed bookings found with check-in between <strong>${sDate}</strong> and <strong>${eDate}</strong>.
              </div>
            </div>
          `;
          return;
        }

        // Group by property
        const groupMap = HUB.config?.investor_groups || DEFAULT_WA_CONFIG.investor_groups || {};
        const propertyGroups = new Map();

        validBookings.forEach(b => {
          const rid = b.room_id || 'Unknown';
          if (!propertyGroups.has(rid)) {
            const roomObj = b.rooms || rooms.find(r => r.room_id === rid) || {};
            const nick = roomObj.nickname || roomObj.property_name || rid;
            const unit = roomObj.unit_no || '';

            // Find target group(s) — supports multiple co-investors per property
            const resolved = resolveInvestorTargets(groupMap, rid, nick, roomObj.whatsapp_group_name, roomObj.property_name);
            let targetGroups = resolved.targets.slice();
            if (!resolved.disabled && !targetGroups.length && (rid === 'VIL-105' || nick.toLowerCase().includes('yellow') || rid.startsWith('VIL-'))) {
              targetGroups = ['120363427551867491@g.us'];
            }
            const targetGroup = targetGroups[0] || null;

            // Find friendly investor name(s)
            const invNames = [];
            for (const tg of targetGroups) {
              for (const [k, gid] of Object.entries(groupMap)) {
                if (!Array.isArray(gid) && gid === tg && !k.startsWith('VIL-') && !k.startsWith('GOM-') && !k.startsWith('LUL-') && !invNames.includes(k)) {
                  invNames.push(k);
                  break;
                }
              }
            }
            const investorName = invNames.length ? invNames.join(' & ') : 'Investor Group';

            propertyGroups.set(rid, {
              roomId: rid,
              roomNickname: nick,
              unitNo: unit,
              targetGroup: targetGroup,
              targetGroups: targetGroups,
              investorName: investorName,
              bookings: []
            });
          }

          propertyGroups.get(rid).bookings.push(b);
        });

        const propList = Array.from(propertyGroups.values());
        window._currentInvestorProps = propList;

        const totalBksCount = validBookings.length;
        const totalRevenueAll = validBookings.reduce((s, b) => s + Number(b.total_amount || 0), 0);

        // Update top banner
        if (banner) {
          banner.style.display = 'block';
          const titleEl = document.getElementById('ibSummaryTitle');
          const subEl = document.getElementById('ibSummarySub');
          const btnAll = document.getElementById('ibBtnSendAll');
          if (titleEl) titleEl.textContent = `Found ${totalBksCount} Bookings Across ${propList.length} Properties`;
          if (subEl) subEl.textContent = `Period: ${sDate} to ${eDate} · Total Revenue: ₹${totalRevenueAll.toLocaleString('en-IN')}`;
          if (btnAll) btnAll.textContent = `🚀 Send All to All Investors (${propList.length} Properties)`;
        }

        // Render Property Cards
        resultsArea.innerHTML = propList.map((p, pIdx) => {
          const propTotal = p.bookings.reduce((s, b) => s + Number(b.total_amount || 0), 0);
          const totalNights = p.bookings.reduce((s, b) => s + getDays(b.check_in, b.check_out), 0);
          const msgText = window._buildInvestorPropMessage(p, sDate, eDate);

          return `
            <div id="propGroupCard_${pIdx}" style="background:#fff;border:1.5px solid #E2E8F0;border-radius:12px;padding:14px;margin-bottom:12px;box-shadow:0 2px 6px rgba(0,0,0,0.04);box-sizing:border-box;">
              
              <!-- Card Header -->
              <div class="ib-card-header" style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
                <div>
                  <div style="display:flex;align-items:center;gap:6px;">
                    <span style="font-size:16px;">🏠</span>
                    <strong style="font-size:14.5px;color:#0F172A;">${escapeHtml(p.roomNickname)} ${p.unitNo ? `(${escapeHtml(p.unitNo)})` : ''}</strong>
                    <span class="badge" style="background:#EEF2FF;color:#4F46E5;font-size:10px;font-weight:800;">${p.roomId}</span>
                  </div>
                  <div style="font-size:11.5px;color:#64748B;margin-top:2px;">
                    Investor: <strong>${escapeHtml(p.investorName)}</strong> · 
                    Target: <code style="font-size:10.5px;color:${p.targetGroup ? '#059669' : '#DC2626'};">${p.targetGroup || '⚠️ Group Not Mapped'}</code>
                  </div>
                </div>

                <!-- Per-Property Action Buttons -->
                <div class="ib-card-actions">
                  <button type="button" id="btnSendProp_${pIdx}" class="btn-sm" style="background:#4F46E5;color:#fff;border:none;padding:7px 12px;border-radius:8px;font-weight:800;font-size:11.5px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;" onclick="window._sendSinglePropertyToInvestor(${pIdx})">
                    📤 Send to Investor
                  </button>
                  <button type="button" class="btn-sm" style="background:#25D366;color:#fff;border:none;padding:7px 10px;border-radius:8px;font-weight:800;font-size:11.5px;cursor:pointer;" onclick="window._openPropInWhatsAppWeb(${pIdx})">
                    📱 WhatsApp
                  </button>
                  <button type="button" class="btn-sm outline" style="padding:7px 8px;font-size:11.5px;" onclick="window._toggleMsgPreview(${pIdx})">
                    👁️ Preview
                  </button>
                </div>
              </div>

              <!-- Stats Pill Strip -->
              <div style="display:flex;gap:12px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:8px 10px;font-size:11.5px;margin-bottom:10px;flex-wrap:wrap;align-items:center;">
                <div>📅 Bookings: <strong style="color:#0F172A;">${p.bookings.length}</strong></div>
                <div>🌙 Nights: <strong style="color:#0F172A;">${totalNights}</strong></div>
                <div>💰 Revenue: <strong style="color:#059669;">₹${propTotal.toLocaleString('en-IN')}</strong></div>
                <div id="propStatus_${pIdx}" style="margin-left:auto;font-weight:700;color:#64748B;">Ready to send</div>
              </div>

              <!-- Collapsible Message Preview -->
              <div id="msgPreviewBox_${pIdx}" style="display:none;background:#F1F5F9;border:1px dashed #CBD5E1;border-radius:8px;padding:12px;margin-bottom:10px;position:relative;">
                <div style="font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;margin-bottom:6px;">Message Preview:</div>
                <pre style="white-space:pre-wrap;font-family:sans-serif;font-size:11.5px;color:#1E293B;margin:0;line-height:1.5;">${escapeHtml(msgText)}</pre>
                <button type="button" class="btn-sm" style="position:absolute;top:8px;right:8px;background:#fff;border:1px solid #CBD5E1;font-size:10.5px;cursor:pointer;" onclick="navigator.clipboard.writeText(decodeURIComponent('${encodeURIComponent(msgText)}'));alert('Copied to clipboard!');">📋 Copy</button>
              </div>

              <!-- 1. Mobile Cards View (shown on screen <= 640px) -->
              <div class="ib-mobile-bks" style="border:1px solid #E2E8F0;border-radius:8px;background:#fff;overflow:hidden;">
                ${p.bookings.map((b, bIdx) => {
                  const n = getDays(b.check_in, b.check_out);
                  return `
                    <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-bottom:1px solid #F1F5F9;background:${bIdx % 2 === 0 ? '#fff' : '#FAFAFA'};">
                      <div>
                        <div style="font-weight:800;color:#0F172A;font-size:12px;display:flex;align-items:center;gap:6px;">
                          <span>📅 ${b.check_in} → ${b.check_out}</span>
                          <span style="background:#E2E8F0;color:#334155;font-size:10px;font-weight:700;padding:1px 5px;border-radius:4px;">${n}N</span>
                        </div>
                        <div style="color:#475569;font-size:11.5px;margin-top:3px;display:flex;align-items:center;gap:6px;">
                          <span>👤 <strong>${escapeHtml(b.guest_name || 'Guest')}</strong></span>
                          <span class="badge" style="background:${b.booking_mode === 'Online-Airbnb' ? '#FEF3C7' : '#F1F5F9'};color:${b.booking_mode === 'Online-Airbnb' ? '#B45309' : '#334155'};font-size:9.5px;padding:1px 5px;">
                            ${escapeHtml(b.booking_mode || 'Direct')}
                          </span>
                        </div>
                      </div>
                      <div style="text-align:right;">
                        <div style="font-weight:900;color:#059669;font-size:13.5px;">₹${Number(b.total_amount || 0).toLocaleString('en-IN')}</div>
                        <div style="font-size:9.5px;color:#94A3B8;">#${bIdx + 1}</div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>

              <!-- 2. Desktop Table View (shown on screen > 640px) -->
              <div class="ib-desktop-bks" style="border:1px solid #E2E8F0;border-radius:8px;overflow-x:auto;-webkit-overflow-scrolling:touch;">
                <table style="width:100%;min-width:520px;border-collapse:collapse;font-size:11.5px;">
                  <thead>
                    <tr style="background:#F8FAFC;border-bottom:1px solid #E2E8F0;color:#475569;text-align:left;">
                      <th style="padding:6px 10px;width:30px;">#</th>
                      <th style="padding:6px 10px;">Check-In → Check-Out</th>
                      <th style="padding:6px 10px;">Guest</th>
                      <th style="padding:6px 10px;">Mode</th>
                      <th style="padding:6px 10px;text-align:right;">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${p.bookings.map((b, bIdx) => {
                      const n = getDays(b.check_in, b.check_out);
                      return `
                        <tr style="border-bottom:1px solid #F1F5F9;background:${bIdx % 2 === 0 ? '#fff' : '#FAFAFA'};">
                          <td style="padding:6px 10px;color:#64748B;">${bIdx + 1}</td>
                          <td style="padding:6px 10px;font-weight:700;color:#0F172A;">
                            ${b.check_in} → ${b.check_out} <span style="font-weight:400;color:#64748B;">(${n}N)</span>
                          </td>
                          <td style="padding:6px 10px;color:#334155;">${escapeHtml(b.guest_name || 'Guest')}</td>
                          <td style="padding:6px 10px;">
                            <span class="badge" style="background:${b.booking_mode === 'Online-Airbnb' ? '#FEF3C7' : '#F1F5F9'};color:${b.booking_mode === 'Online-Airbnb' ? '#B45309' : '#334155'};font-size:10px;">
                              ${escapeHtml(b.booking_mode || 'Direct')}
                            </span>
                          </td>
                          <td style="padding:6px 10px;text-align:right;font-weight:800;color:#059669;">
                            ₹${Number(b.total_amount || 0).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>

            </div>
          `;
        }).join('');

      } catch(err) {
        console.error('Error loading investor broadcast bookings:', err);
        resultsArea.innerHTML = `<div class="error" style="color:#DC2626;background:#FEF2F2;padding:16px;border-radius:10px;">❌ Error loading bookings: ${escapeHtml(err.message)}</div>`;
      }
    };

    // Format Date-wise Message
    window._buildInvestorPropMessage = function(p, sDate, eDate) {
      const propTotal = p.bookings.reduce((s, b) => s + Number(b.total_amount || 0), 0);
      const totalNights = p.bookings.reduce((s, b) => s + (b.check_in && b.check_out && window.calcNights ? calcNights(b.check_in, b.check_out) : 1), 0);

      const items = p.bookings.map((b, i) => {
        const n = (b.check_in && b.check_out && window.calcNights) ? calcNights(b.check_in, b.check_out) : 1;
        const ci = b.check_in;
        const co = b.check_out;
        const guest = (b.guest_name || 'Guest').trim();
        const mode = b.booking_mode || 'Offline (Direct)';
        const amt = Number(b.total_amount || 0).toLocaleString('en-IN');
        return `${i + 1}. 👤 *Guest Name:* ${guest}\n   📅 *Check-in Date:* ${ci}\n   📅 *Check-out Date:* ${co} (${n}N)\n   💰 *Total Booking Amount:* ₹${amt} (${mode})`;
      }).join('\n\n');

      return `Booking Update — Investor Statement

Property: ${p.roomNickname} ${p.unitNo ? `(${p.unitNo})` : ''}
Period: ${sDate} to ${eDate}

Date-wise Bookings (${p.bookings.length}):

${items}

━━━━━━━━━━━━━━━━━━━━━━
📈 Total Bookings: ${p.bookings.length}
🌙 Total Nights: ${totalNights} Nights
💰 Total Revenue: ₹${propTotal.toLocaleString('en-IN')}
━━━━━━━━━━━━━━━━━━━━━━

The Unique Haven Homes Property Management`;
    };

    window._toggleMsgPreview = function(idx) {
      const box = document.getElementById(`msgPreviewBox_${idx}`);
      if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none';
    };

    window._openPropInWhatsAppWeb = function(idx) {
      const p = window._currentInvestorProps?.[idx];
      if (!p) return;
      const sDate = document.getElementById('ibStartDate')?.value || startDefault;
      const eDate = document.getElementById('ibEndDate')?.value || endDefault;
      const msg = window._buildInvestorPropMessage(p, sDate, eDate);

      let target = p.targetGroup || '';
      let url = '';
      const isMobile = /Android|iPhone|iPad|iPod|webOS/i.test(navigator.userAgent || '');
      const cleanP = target.includes('@') ? '' : target.replace(/\D/g, '');

      if (isMobile) {
        if (cleanP) {
          url = `https://api.whatsapp.com/send?phone=${cleanP}&text=${encodeURIComponent(msg)}`;
        } else {
          url = `whatsapp://send?text=${encodeURIComponent(msg)}`;
        }
      } else {
        if (cleanP) {
          url = `https://web.whatsapp.com/send?phone=${cleanP}&text=${encodeURIComponent(msg)}`;
        } else {
          url = `https://web.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
        }
      }
      window.open(url, '_blank');
    };

    window._sendSinglePropertyToInvestor = async function(idx) {
      const p = window._currentInvestorProps?.[idx];
      if (!p) return;
      const sDate = document.getElementById('ibStartDate')?.value || startDefault;
      const eDate = document.getElementById('ibEndDate')?.value || endDefault;
      const msg = window._buildInvestorPropMessage(p, sDate, eDate);

      const btn = document.getElementById(`btnSendProp_${idx}`);
      const statusEl = document.getElementById(`propStatus_${idx}`);
      if (btn) { btn.disabled = true; btn.textContent = '⏳ Sending...'; }
      if (statusEl) statusEl.innerHTML = '<span style="color:#4F46E5;">⏳ Sending...</span>';

      const targets = Array.isArray(p.targetGroups) && p.targetGroups.length ? p.targetGroups : normalizeGroupTargets(p.targetGroup);
      if (!targets.length) {
        alert(`⚠️ No target WhatsApp group mapped for property: ${p.roomNickname}.\nPlease send manually via WhatsApp Web or map the group in WhatsApp Hub.`);
        if (btn) { btn.disabled = false; btn.textContent = '📤 Send to Investor'; }
        if (statusEl) statusEl.innerHTML = '<span style="color:#DC2626;">❌ Group not mapped</span>';
        return;
      }

      try {
        let lastRes = null;
        for (const tg of targets) {
          lastRes = await dispatchWhatsAppMessage({
            to: tg,
            isGroup: String(tg).includes('@g.us'),
            text: msg,
            type: 'new_booking_investor',
            guestName: `Investor Statement (${p.roomNickname})`
          });
          if (!lastRes || !lastRes.ok) {
            throw new Error(lastRes?.error || `Failed for ${tg}`);
          }
        }

        if (lastRes && lastRes.ok) {
          if (btn) { btn.disabled = false; btn.textContent = targets.length > 1 ? `✅ Sent (${targets.length})` : '✅ Sent'; btn.style.background = '#059669'; }
          if (statusEl) statusEl.innerHTML = `<span style="color:#059669;font-weight:800;">✅ Dispatched${targets.length > 1 ? ` to ${targets.length} groups` : ''}</span>`;
        }
      } catch(err) {
        console.warn('Dispatch failed:', err);
        if (btn) { btn.disabled = false; btn.textContent = '⚠️ Retry Send'; btn.style.background = '#DC2626'; }
        if (statusEl) statusEl.innerHTML = `<span style="color:#DC2626;">❌ Failed: ${escapeHtml(err.message)}</span>`;
        alert(`❌ Could not send automatically: ${err.message}\nOpening WhatsApp Web as fallback...`);
        window._openPropInWhatsAppWeb(idx);
      }
    };

    window._dispatchAllInvestorReports = async function() {
      const props = window._currentInvestorProps || [];
      if (!props.length) return;

      const ok = confirm(`🚀 Kya aap sabhi (${props.length}) properties ke investors ko date-wise booking updates send karna chahte hain?`);
      if (!ok) return;

      const pWrap = document.getElementById('ibProgressWrap');
      const pLabel = document.getElementById('ibProgressLabel');
      const pBar = document.getElementById('ibProgressBar');
      const btnAll = document.getElementById('ibBtnSendAll');

      if (pWrap) pWrap.style.display = 'block';
      if (btnAll) { btnAll.disabled = true; btnAll.textContent = '⏳ Dispatching All...'; }

      let successCount = 0;
      let failCount = 0;

      for (let i = 0; i < props.length; i++) {
        const p = props[i];
        const pct = Math.round(((i + 1) / props.length) * 100);
        if (pLabel) pLabel.textContent = `Dispatching ${i + 1} of ${props.length}: ${p.roomNickname}...`;
        if (pBar) pBar.style.width = pct + '%';

        const btn = document.getElementById(`btnSendProp_${i}`);
        const statusEl = document.getElementById(`propStatus_${i}`);
        if (btn) { btn.disabled = true; btn.textContent = '⏳ Sending...'; }

        const targets = Array.isArray(p.targetGroups) && p.targetGroups.length ? p.targetGroups : normalizeGroupTargets(p.targetGroup);
        if (!targets.length) {
          failCount++;
          if (statusEl) statusEl.innerHTML = '<span style="color:#DC2626;">❌ Group not mapped</span>';
          continue;
        }

        const sDate = document.getElementById('ibStartDate')?.value || startDefault;
        const eDate = document.getElementById('ibEndDate')?.value || endDefault;
        const msg = window._buildInvestorPropMessage(p, sDate, eDate);

        try {
          for (const tg of targets) {
            const res = await dispatchWhatsAppMessage({
              to: tg,
              isGroup: String(tg).includes('@g.us'),
              text: msg,
              type: 'new_booking_investor',
              guestName: `Investor Statement (${p.roomNickname})`
            });
            if (!res || !res.ok) throw new Error(res?.error || 'Failed');
          }
          successCount++;
          if (btn) { btn.disabled = false; btn.textContent = '✅ Sent'; btn.style.background = '#059669'; }
          if (statusEl) statusEl.innerHTML = `<span style="color:#059669;font-weight:800;">✅ Dispatched${targets.length > 1 ? ` (${targets.length})` : ''}</span>`;
        } catch(err) {
          failCount++;
          if (btn) { btn.disabled = false; btn.textContent = '⚠️ Retry'; }
          if (statusEl) statusEl.innerHTML = `<span style="color:#DC2626;">❌ ${escapeHtml(err.message)}</span>`;
        }

        // 1-second delay between dispatches
        await new Promise(r => setTimeout(r, 1000));
      }

      if (btnAll) {
        btnAll.disabled = false;
        btnAll.textContent = `✅ Completed (${successCount} Sent, ${failCount} Failed)`;
      }
      if (pLabel) {
        pLabel.textContent = `Completed! ${successCount} sent successfully${failCount > 0 ? `, ${failCount} failed/unmapped` : ''}.`;
      }
      alert(`🎉 Dispatch Completed!\n✅ Successfully sent to ${successCount} property investors.\n${failCount > 0 ? `⚠️ ${failCount} properties could not be sent (group unmapped or offline).` : ''}`);
    };

    // Close on Escape key press
    const escIb = (e) => {
      if (e.key === 'Escape' || e.keyCode === 27) {
        modal.remove();
        window.removeEventListener('keydown', escIb);
      }
    };
    window.addEventListener('keydown', escIb);

    document.body.appendChild(modal);

    // Initial load
    setTimeout(() => {
      window._loadInvestorBroadcastData();
    }, 100);
  }

  window.renderWhatsAppHub = renderWhatsAppHub;
  window.dispatchWhatsAppMessage = dispatchWhatsAppMessage;
  window.toggleInvestorDeliveryFlag = async function(modeKey, reopenModal = false) {
    if (!ensureWhatsAppAdminAccess()) return;
    HUB.config = HUB.config || {};
    if (modeKey === 'instant') {
      HUB.config.send_investor_booking = !(HUB.config.send_investor_booking === true);
      HUB.config.require_investor_preview = !HUB.config.send_investor_booking;
    } else if (modeKey === 'schedule') {
      const next = !(HUB.config.auto_1159pm_investor_enabled !== false);
      HUB.config.auto_1159pm_investor_enabled = next;
      HUB.config.auto_10am_investor_enabled = next;
    }
    await saveCloudAndLocalConfig(HUB.config);
    renderWhatsAppHub(document.getElementById('pageContent'));
    if (reopenModal) {
      const d = document.getElementById('invPreviewDateInput')?.value;
      window.openInvestorPreviewModal(d || undefined);
    }
    if (window.fsn?.toast) {
      const msg = modeKey === 'instant'
        ? `⚡ Instant Investor Alert: ${HUB.config.send_investor_booking ? 'ON' : 'OFF (Ab turant nahi jayega)'}`
        : `🕚 Auto Schedule (11:59 PM + 10:00 AM): ${HUB.config.auto_1159pm_investor_enabled ? 'ON' : 'OFF (Manual Only)'}`;
      fsn.toast(msg);
    }
  };

  window.unlockAllAiChatsNow = async function() {
    try {
      const { data } = await gatewayFetch('/api/chats/unlock-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}'
      }, { timeoutMs: 8000 });
      const msg = data?.ok
        ? `🤖 ${data.unlocked || 0} stuck chat(s) resumed to AI Auto-Reply Mode!`
        : 'Could not reach Gateway — ensure VPS is restarted cleanly.';
      if (window.fsn?.success) fsn.success('AI Auto-Reply', msg);
      else alert(msg);
      if (HUB.activeTab === 'inbox') renderWhatsAppHub(document.getElementById('pageContent'));
    } catch (err) {
      alert('⚠️ Gateway restart required to activate AI unlock: ' + err.message);
    }
  };

  window.setVpsAsDefaultServer = async function() {
    HUB.config = HUB.config || {};
    HUB.config.gateway_mode = 'vps';
    HUB.config.gateway_url = VPS_GATEWAY_URL;
    await saveCloudAndLocalConfig(HUB.config);
    if (window.fsn?.success) fsn.success('Default Server Updated', '☁️ Cloud VPS (24×7) ab Default server set hai!');
    updateHeaderSenderBadge();
    if (document.getElementById('cfgGatewayUrl')) {
      document.getElementById('cfgGatewayUrl').value = VPS_GATEWAY_URL;
    }
  };

  window.checkVpsLiveStatus = async function(btn) {
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="tuhh-spin-icon">⏳</span> Checking...'; }
    await updateHeaderSenderBadge();
    if (btn && document.body.contains(btn)) { btn.disabled = false; }
  };

  window.restartVpsServer = async function(btn) {
    if (!confirm('Kya aap Cloud VPS WhatsApp Server ko cleanly restart karna chahte hain? (2–4 second me PM2 auto-start karega, WhatsApp connected rahega.)')) return;
    const healthCard = document.getElementById('vpsServerHealthBar');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="tuhh-spin-icon">🔄</span> Restarting...'; }
    if (healthCard) {
      healthCard.innerHTML = `
        <div style="display:flex;align-items:center;gap:12px;">
          <span class="tuhh-sonar-wrap" style="--dot-color:#D97706;"><span class="tuhh-sonar-ring"></span><span class="tuhh-sonar-dot"></span></span>
          <div>
            <strong style="font-size:13px;color:#92400E;">⏳ Restarting Cloud VPS Server (PM2)...</strong>
            <div style="font-size:11.5px;color:#B45309;">Auto-checking live heartbeat until server comes back online...</div>
          </div>
        </div>
      `;
    }
    try {
      const { data } = await gatewayFetch('/api/server/restart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}'
      }, { timeoutMs: 8000 });
      if (!data?.ok) throw new Error(data?.error || 'Restart endpoint failed');

      // Poll every 1.5s up to 12 times until new PID answers connected
      let recovered = false;
      for (let i = 0; i < 12; i++) {
        await new Promise(r => setTimeout(r, 1500));
        try {
          const st = await gatewayFetch('/status', {}, { timeoutMs: 3500 });
          if (st?.data?.status) {
            recovered = true;
            await updateHeaderSenderBadge();
            if (window.fsn?.success) fsn.success('VPS Restarted', `✅ Server live (PID ${st.data.pid || '-'})!`);
            break;
          }
        } catch (e) {}
      }
      if (!recovered) await updateHeaderSenderBadge();
    } catch (err) {
      await updateHeaderSenderBadge();
      const sshCmd = 'tar --exclude="node_modules" --exclude="auth_session" --exclude="*.log" -czf /tmp/wb-code.tar.gz -C /Users/praveen/Developer/airbnbmanager.github.io whatsapp-bot && scp /tmp/wb-code.tar.gz root@103.169.176.42:/tmp/wb-code.tar.gz && ssh root@103.169.176.42 "tar -xzf /tmp/wb-code.tar.gz -C /root && rm -f /tmp/wb-code.tar.gz && cd /root/whatsapp-bot && npm install --omit=dev && pm2 restart tuhh-whatsapp"';
      try { navigator.clipboard?.writeText(sshCmd); } catch (e) {}
      alert('⚠️ VPS par ek baar initial update chalana zaroori hai — command clipboard par copy ho gaya hai. Terminal me paste karke VPS password daalein; uske baad yeh CRM Restart button har baar 1-click me chalega!');
    }
  };

  window.openInvestorBookingBroadcastModal = openInvestorBookingBroadcastModal;
})();
