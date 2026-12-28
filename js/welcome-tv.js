/* ═══════════════════════════════════════════════════════════════════════════
   THE UNIQUE HAVEN HOMES — SMART TV WELCOME EXPERIENCE (js/welcome-tv.js)
   Live synced with Supabase (rooms, guest_register non-PII, app_settings)
   Supports: 6-Char Pairing, Direct ?room=ID, Reception Lobby, Preview Modes,
   Wi-Fi QR, Stay Lifecycle, Check-Out Countdown, Weather & D-Pad Remote.
   ═══════════════════════════════════════════════════════════════════════════ */

(function (window) {
  'use strict';

  const PAIR_STORAGE_KEY = 'tuhh_tv_device_code_v1';
  const SNAPSHOT_STORAGE_KEY = 'tuhh_tv_snapshot_v1';
  const WEATHER_CACHE_KEY = 'tuhh_tv_weather_v1';

  const DEFAULT_SETTINGS = {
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

  const CLUSTER_TIPS = {
    vikalpkhand: [
      { icon: '🏥', title: 'Max Super Speciality Hospital', desc: 'Vibhuti Khand, Gomti Nagar · ~10 mins drive' },
      { icon: '🛍️', title: 'Wave Mall & Cinepolis', desc: 'Gomti Nagar · ~10 mins · Cinema, groceries & cafes' },
      { icon: '🍽️', title: 'Dastarkhwan & Royal Sky', desc: 'Authentic Awadhi kebabs & rooftop dining nearby' },
      { icon: '🌳', title: 'Janeshwar Mishra Park', desc: 'Asia’s lush urban park for morning walks · ~12 mins' }
    ],
    visheshkhand: [
      { icon: '🌳', title: 'Janeshwar Mishra Park & Riverfront', desc: '5 mins away · Jogging track, cycling & evening promenade' },
      { icon: '🍽️', title: 'Gomti Nagar Fine Dining Hub', desc: 'Tunday Kababi, Moti Mahal Delux & chic cafes nearby' },
      { icon: '🏥', title: 'Sahara & Max Hospital', desc: 'Fast 8–10 mins connectivity via Lohia Path' },
      { icon: '🏏', title: 'Ekana Cricket Stadium & Palassio', desc: '8–10 mins straight down Amar Shaheed Path' }
    ],
    madhavkunj: [
      { icon: '🛍️', title: 'Lulu Mall Lucknow (Hypermarket & Dining)', desc: '3–5 mins away · India’s flagship mall & food court' },
      { icon: '🏥', title: 'Medanta Super Speciality Hospital', desc: '5 mins via Shaheed Path · 24/7 emergency access' },
      { icon: '🏏', title: 'BRSABV Ekana Cricket Stadium & Palassio', desc: '7–8 mins drive along Amar Shaheed Path' },
      { icon: '✈️', title: 'Chaudhary Charan Singh Airport (LKO)', desc: 'Direct 15 mins drive via Shaheed Path Expressway' }
    ],
    khargapur: [
      { icon: '🛍️', title: 'Phoenix Palassio & Ekana Stadium', desc: '6 mins away · Luxury retail, dining & sports arena' },
      { icon: '🛍️', title: 'Lulu Mall & Medanta Hospital', desc: '8–10 mins via Shaheed Path Expressway' },
      { icon: '🌳', title: 'Gomti Riverfront & Marine Drive', desc: '10 mins · Scenic evening drive & local street food' },
      { icon: '🍽️', title: 'Awadhi Classics (Aminabad / Gomti Nagar)', desc: 'Try Galouti Kebab, Kulcha Nihari & Makhan Malai' }
    ],
    omaxecity: [
      { icon: '✈️', title: 'CCS International Airport (LKO)', desc: 'Just 12–15 mins via Raebareli Rd / Shaheed Path' },
      { icon: '🛍️', title: 'Lulu Mall & Medanta Hospital', desc: '10–12 mins direct drive along Shaheed Path' },
      { icon: '🏥', title: 'SGPGI Medical Institute', desc: 'Quick 8–10 mins access on Raebareli Road' },
      { icon: '🕌', title: 'Bara Imambara & Hazratganj Heritage', desc: '25 mins · Iconic Nawabi architecture & chikankari markets' }
    ],
    indiranagar: [
      { icon: '🚇', title: 'Bhootnath Metro Station', desc: '2 mins walk · Rapid Red Line access to Hazratganj & Charbagh' },
      { icon: '🛍️', title: 'Bhootnath & Munshipulia Market', desc: 'Daily essentials, sweet shops, pharmacies & boutiques steps away' },
      { icon: '☕', title: 'Hazratganj Heritage District', desc: '12 mins · Vintage bookshops, Chappan Bhog & Royal Cafe' },
      { icon: '🕌', title: 'Old Lucknow Heritage Trail', desc: '20 mins to Rumi Darwaza, Bara Imambara & Chowk' }
    ]
  };

  let state = {
    sb: null,
    deviceCode: '',
    roomId: '',
    tvName: 'Main Living Room TV',
    modeOverride: '', // 'reception' | ''
    previewOverride: '', // 'staying' | 'checkout' | 'between' | '' (office reception requires mode=reception)
    activeTab: 'welcome', // 'welcome' | 'guide' | 'lucknow' | 'checkout'
    officeTab: 'turnovers', // 'turnovers' | 'properties' | 'wifi' | 'qrs'
    officeSelectedRoomId: '',
    focusedTabIdx: 0,
    room: null,
    allRooms: [],
    activeBooking: null,
    allActiveBookings: [],
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
    brandSettings: {},
    weather: null,
    slideIndex: 0,
    lastRenderSig: '',
    pairStatusTimer: null,
    refreshTimer: null,
    clockTimer: null,
    slideTimer: null,
    idleTimer: null,
    isAsleep: false,
    dreamMode: false,
    lastActivityAt: Date.now()
  };

  function getTvBool(cfg, key, defaultVal = true) {
    if (!cfg || cfg[key] === undefined || cfg[key] === null || cfg[key] === '' || cfg[key] === 'inherit') {
      return defaultVal;
    }
    if (typeof cfg[key] === 'string') return cfg[key] !== 'false' && cfg[key] !== '0' && cfg[key] !== 'off';
    return Boolean(cfg[key]);
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normRoom(rid) {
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
  }

  function getIstParts() {
    const now = new Date();
    const istDate = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const istHourStr = now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false });
    const istMinStr = now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', minute: '2-digit' });
    const hour = Number(istHourStr) || 0;
    const minute = Number(istMinStr) || 0;
    return { now, date: istDate, hour, minute };
  }

  function addDays(dateStr, days) {
    try {
      const d = new Date(dateStr + 'T12:00:00Z');
      d.setUTCDate(d.getUTCDate() + days);
      return d.toISOString().slice(0, 10);
    } catch (e) { return dateStr; }
  }

  function fmtShortDate(dateStr) {
    try {
      return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-IN', {
        weekday: 'short', day: 'numeric', month: 'short'
      });
    } catch (e) { return dateStr || '-'; }
  }

  function firstNameOnly(fullName) {
    const raw = String(fullName || '').trim();
    if (!raw || /^(blocked|🔒|airbnb\s*\(|guest$)/i.test(raw)) return 'Guest';
    const first = raw.replace(/^(mr\.?|mrs\.?|ms\.?|dr\.?)\s+/i, '').split(/\s+/)[0] || 'Guest';
    return first.charAt(0).toUpperCase() + first.slice(1);
  }

  function inferCluster(roomId, roomObj) {
    const k = normRoom(roomId);
    if (k.startsWith('GOM')) return 'vikalpkhand';
    if (['VIL103', 'VIL104', 'VIL105'].includes(k)) return 'visheshkhand';
    if (k === 'VIL101') return 'khargapur';
    if (k === 'VIL102') return 'omaxecity';
    if (k === 'VIL110') return 'indiranagar';
    return 'madhavkunj';
  }

  function getOrCreateDeviceCode() {
    try {
      let saved = localStorage.getItem(PAIR_STORAGE_KEY);
      if (saved && /^[A-Z0-9]{6}$/.test(saved)) return saved;
      const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
      let code = '';
      for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
      localStorage.setItem(PAIR_STORAGE_KEY, code);
      return code;
    } catch (e) {
      return 'TUHH01';
    }
  }

  function wifiQrData(ssid, pass) {
    const escQr = s => String(s || '').replace(/([\\;,:"])/g, '\\$1');
    const cleanSsid = escQr(ssid || 'UniqueHaven');
    const cleanPass = escQr(pass || 'Airbnb.in1');
    return `WIFI:T:WPA;S:${cleanSsid};P:${cleanPass};;`;
  }

  function qrImgUrl(data, size = 240) {
    return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=4&color=1F0A10&bgcolor=FFFFFF&data=${encodeURIComponent(data)}`;
  }

  function extractYoutubeId(url) {
    const m = String(url || '').trim().match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : '';
  }

  function applyQueryOverridesToSettings(targetCfg) {
    try {
      const p = new URLSearchParams(window.location.search);
      const qTheme = String(p.get('theme') || '').trim().toLowerCase();
      const qLayout = String(p.get('layout') || '').trim().toLowerCase();
      if (qTheme) targetCfg.theme = qTheme;
      if (qLayout) targetCfg.layout = qLayout;
    } catch (e) {}
    return targetCfg;
  }

  function initSupabase() {
    state.sb = null;
  }

  function getEffectiveConfig() {
    const base = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    const globalSaved = state.settings || {};
    const rawOv = (state.roomId && globalSaved.overrides && globalSaved.overrides[normRoom(state.roomId)]) || {};
    const cleanOv = {};
    Object.keys(rawOv).forEach(function (k) {
      const v = rawOv[k];
      if (v !== '' && v !== 'inherit' && v !== null && v !== undefined) {
        cleanOv[k] = v;
      }
    });
    const merged = Object.assign({}, base, globalSaved, cleanOv);
    merged.houseRules = Array.isArray(rawOv.houseRules) && rawOv.houseRules.length ? rawOv.houseRules : (Array.isArray(globalSaved.houseRules) && globalSaved.houseRules.length ? globalSaved.houseRules : base.houseRules);
    merged.checkoutSteps = Array.isArray(rawOv.checkoutSteps) && rawOv.checkoutSteps.length ? rawOv.checkoutSteps : (Array.isArray(globalSaved.checkoutSteps) && globalSaved.checkoutSteps.length ? globalSaved.checkoutSteps : base.checkoutSteps);
    return merged;
  }

  function getPropertyPhotos() {
    const photos = [];
    const sc = (window.ShowcaseData && typeof window.ShowcaseData.getProperty === 'function')
      ? window.ShowcaseData.getProperty(state.roomId)
      : null;
    if (state.room && state.room.notes) {
      const cm = String(state.room.notes).match(/\[COVER_IMG:\s*([^\]]+)\]/i);
      if (cm && cm[1]) photos.push(cm[1].trim());
    }
    if (state.room && state.room.floor_info) {
      try {
        const fi = typeof state.room.floor_info === 'string' ? JSON.parse(state.room.floor_info) : state.room.floor_info;
        if (fi && fi.photos) {
          const all = fi.photos.all || [].concat(fi.photos.bedrooms || [], fi.photos.living_hall || []);
          all.forEach(function (u) { if (u && photos.indexOf(u) === -1) photos.push(u); });
        }
      } catch (e) {}
    }
    if (sc) {
      if (sc.cover_image && photos.indexOf(sc.cover_image) === -1) photos.push(sc.cover_image);
      const scPhotos = sc.photos || {};
      const gal = scPhotos.all || [].concat(scPhotos.bedrooms || [], scPhotos.living_hall || []);
      gal.slice(0, 12).forEach(function (u) { if (u && photos.indexOf(u) === -1) photos.push(u); });
    }
    if (!photos.length) photos.push('assets/properties/cover-fallback.jpg', 'assets/logo-emblem.png');
    return photos.slice(0, 12);
  }

  function resolvePropertyDetails(cfg) {
    const dbRoom = (state.allRooms || []).find(function (r) { return normRoom(r.room_id) === normRoom(state.roomId); }) || state.room || {};
    const sc = (window.ShowcaseData && typeof window.ShowcaseData.getProperty === 'function')
      ? (window.ShowcaseData.getProperty(dbRoom.room_id || state.roomId) || {})
      : {};
    const cluster = inferCluster(state.roomId, dbRoom);
    const nick = dbRoom.nickname || sc.name || state.roomId || 'Luxury Residence';
    const cleanSsid = dbRoom.wifi_ssid || ('UniqueHaven_' + nick.replace(/[^A-Za-z0-9]/g, '').slice(0, 14));
    const defaultPass = String((cfg && cfg.defaultWifiPassword) || (state.settings && state.settings.defaultWifiPassword) || 'Airbnb.in1').trim() || 'Airbnb.in1';
    const cleanPass = String(dbRoom.wifi_password || defaultPass).trim() || defaultPass;
    const ctPhone = dbRoom.caretaker_phone || state.brandSettings.manager_phone || '9194109911';
    const ctName = dbRoom.caretaker_name || 'Guest Concierge';
    const clusterLabelMap = {
      vikalpkhand: 'Vikalp Khand, Gomti Nagar',
      visheshkhand: 'Vishesh Khand, Gomti Nagar',
      madhavkunj: 'Golf City · Near Lulu Mall',
      khargapur: 'Khargapur, Gomti Nagar Ext.',
      omaxecity: 'Omaxe City · Shaheed Path',
      indiranagar: 'Indira Nagar · Bhootnath'
    };
    return {
      roomId: dbRoom.room_id || state.roomId,
      nickname: nick,
      subtitle: sc.type || dbRoom.unit_type || 'Curated Residence',
      areaLabel: sc.area_name || clusterLabelMap[cluster] || 'Lucknow',
      address: (dbRoom.address && dbRoom.address !== 'TBD') ? dbRoom.address : (sc.address || 'Lucknow, Uttar Pradesh'),
      unitNo: dbRoom.unit_no || '',
      wifiSsid: cleanSsid,
      wifiPass: cleanPass,
      caretakerName: ctName,
      caretakerPhone: ctPhone,
      lockType: dbRoom.lock_type || 'Key Check-In',
      mapLink: dbRoom.map_link || sc.map_link || 'https://maps.app.goo.gl/8KWwtV4m2SuKoK7Y9',
      slug: sc.slug || '',
      amenities: sc.amenities || ['High-Speed 5G Wi-Fi', 'Full Air-Conditioning', 'Smart TV & Streaming', 'Kitchen Essentials', '24/7 Host Care', 'Power Backup'],
      landmarks: CLUSTER_TIPS[cluster] || CLUSTER_TIPS.vikalpkhand
    };
  }

  function applyThemeAndLayout(cfg) {
    document.body.setAttribute('data-theme', cfg.theme || 'maroon');
    document.body.setAttribute('data-layout', cfg.layout || 'classic');
  }

  async function fetchWeather(force) {
    try {
      const cachedRaw = localStorage.getItem(WEATHER_CACHE_KEY);
      if (!force && cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && (Date.now() - (cached.ts || 0) < 20 * 60 * 1000)) {
          state.weather = cached.data;
          return;
        }
      }
      const res = await fetch('https://api.open-meteo.com/v1/forecast?latitude=26.8467&longitude=80.9462&current=temperature_2m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Asia%2FKolkata&forecast_days=3');
      if (res.ok) {
        const json = await res.json();
        state.weather = json;
        localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({ ts: Date.now(), data: json }));
      }
    } catch (e) {}
  }

  function weatherVisual(code, isDay = 1) {
    if (code === 0) return { icon: isDay ? '☀️' : '🌙', label: 'Clear Sky' };
    if (code <= 3) return { icon: isDay ? '⛅' : '☁️', label: 'Partly Cloudy' };
    if (code === 45 || code === 48) return { icon: '🌫️', label: 'Light Mist' };
    if (code >= 51 && code <= 67) return { icon: '🌦️', label: 'Drizzle / Showers' };
    if (code >= 80 && code <= 99) return { icon: '⛈️', label: 'Thunderstorms' };
    return { icon: '🌤️', label: 'Pleasant Weather' };
  }

  function isOfficeReceptionTv() {
    return state.modeOverride === 'reception' || normRoom(state.roomId) === 'RECEPTION';
  }

  function computeDisplayMode() {
    if (isOfficeReceptionTv()) return 'reception';
    if (state.previewOverride && ['staying', 'checkout', 'between'].includes(state.previewOverride)) {
      return state.previewOverride;
    }
    if (!state.activeBooking) return 'between';
    const { date: today } = getIstParts();
    if (state.activeBooking.check_out === today) return 'checkout';
    return 'staying';
  }

  function parseTimeMins(timeStr, fallbackMins = 11 * 60) {
    const raw = String(timeStr || '').trim();
    if (!raw) return fallbackMins;
    const m = raw.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (!m) return fallbackMins;
    let h = Number(m[1]);
    const min = Number(m[2]) || 0;
    const mer = (m[3] || '').toUpperCase();
    if (mer === 'PM' && h < 12) h += 12;
    if (mer === 'AM' && h === 12) h = 0;
    return h * 60 + min;
  }

  function getSampleOrLiveBooking(mode) {
    if (state.previewOverride) {
      const { date: today } = getIstParts();
      if (mode === 'between') return null;
      if (mode === 'checkout') {
        return {
          booking_id: 'PREVIEW-CO',
          guest_name: 'Priya Sharma',
          check_in: addDays(today, -2),
          check_out: today,
          check_in_time: '1:00 PM',
          check_out_time: '11:00 AM',
          guests: 4
        };
      }
      return {
        booking_id: 'PREVIEW-STAY',
        guest_name: 'Priya Sharma',
        check_in: today,
        check_out: addDays(today, 2),
        check_in_time: '1:00 PM',
        check_out_time: '11:00 AM',
        guests: 4
      };
    }
    return state.activeBooking;
  }

  function pickCurrentStayBooking(bookings, targetRoomId) {
    const { date: today, hour, minute } = getIstParts();
    const nowMins = (typeof window._tvTestNowMins === 'number') ? window._tvTestNowMins : (hour * 60 + minute);
    const defaultCoMins = parseTimeMins((state.brandSettings && state.brandSettings.checkout_time) || '11:00 AM', 11 * 60);
    const targetKey = normRoom(targetRoomId);
    if (!targetKey || targetKey === 'RECEPTION') return null;

    const valid = (bookings || []).filter(b => {
      if (!b || b.is_cancelled === true) return false;
      const vst = String(b.verification_status || '').trim().toLowerCase();
      if (vst === 'rejected' || vst === 'pending' || vst === 'phone_verified') return false;
      if (String(b.booking_id || '').startsWith('BLK_') || b.booking_mode === 'Offline-Blocked') return false;
      if (/^(blocked|🔒)/i.test(String(b.guest_name || '').trim())) return false;
      return normRoom(b.room_id) === targetKey;
    });

    // 1. Strict departure lock: if a guest is checking out TODAY, keep showing them ONLY until exact check_out_time
    const departingToday = valid.find(b => b.check_out === today);
    if (departingToday) {
      const coMins = parseTimeMins(departingToday.check_out_time, defaultCoMins);
      if (nowMins <= coMins) {
        return departingToday;
      }
    }

    // 2. Active multi-night stay in-house (checked in before today, checking out after today)
    const continuingStay = valid.find(b => b.check_in < today && b.check_out > today);
    if (continuingStay) return continuingStay;

    // 3. Incoming check-in TODAY (shown after any earlier departing guest's check_out_time passes)
    const arrivingToday = valid.find(b => b.check_in === today && b.check_out >= today);
    if (arrivingToday) {
      if (arrivingToday.check_out === today) {
        const sameDayCoMins = parseTimeMins(arrivingToday.check_out_time, defaultCoMins);
        return nowMins <= sameDayCoMins ? arrivingToday : null;
      }
      return arrivingToday;
    }

    // 4. After checkout time with no next guest today -> Between Guests mode (null)
    return null;
  }

  function parseCheckoutMinutesRemaining(checkoutTimeStr) {
    const { hour, minute } = getIstParts();
    const nowMins = (typeof window._tvTestNowMins === 'number') ? window._tvTestNowMins : (hour * 60 + minute);
    const targetMins = parseTimeMins(checkoutTimeStr || '11:00 AM', 11 * 60);
    return targetMins - nowMins;
  }

  function fmtTokenText(tpl, guestName, propName) {
    return String(tpl || '')
      .replace(/\{guest\}/gi, guestName || 'Guest')
      .replace(/\{property\}/gi, propName || 'The Unique Haven Homes');
  }

  async function fetchPublicTvFallback() {
    try {
      const gwUrl = (window.TUHH_WA_GATEWAY || 'https://tuhh-gw.103-169-176-42.sslip.io').replace(/\/+$/, '');
      const q = new URLSearchParams();
      if (isOfficeReceptionTv()) q.set('mode', 'reception');
      else if (state.roomId) q.set('room', state.roomId);
      if (state.deviceCode) q.set('code', state.deviceCode);
      const res = await fetch(gwUrl + '/api/public/tv-screen?' + q.toString(), { mode: 'cors', cache: 'no-store' });
      if (!res.ok) return false;
      const d = await res.json();
      if (!d || d.ok !== true) return false;
      if (Array.isArray(d.rooms) && d.rooms.length) state.allRooms = d.rooms;
      if (d.brandSettings) state.brandSettings = d.brandSettings;
      if (d.settings) {
        state.settings = applyQueryOverridesToSettings(Object.assign({}, DEFAULT_SETTINGS, d.settings));
      }
      if (!state.roomId && d.pairedRoomId) {
        state.roomId = d.pairedRoomId;
        state.tvName = d.tvName || state.tvName;
        if (state.pairStatusTimer) {
          clearInterval(state.pairStatusTimer);
          state.pairStatusTimer = null;
        }
      }
      if (state.roomId && !isOfficeReceptionTv()) {
        const key = normRoom(state.roomId);
        state.allRooms = (state.allRooms || []).filter(function (r) { return normRoom(r.room_id) === key; });
        state.room = state.allRooms[0] || d.room || null;
      }
      if (Array.isArray(d.activeBookings)) {
        if (isOfficeReceptionTv()) {
          state.allActiveBookings = d.activeBookings;
          state.activeBooking = null;
        } else {
          const picked = pickCurrentStayBooking(d.activeBookings, state.roomId);
          state.activeBooking = picked;
          state.allActiveBookings = picked ? [picked] : [];
        }
      }
      saveSnapshot();
      return true;
    } catch (e) {
      return false;
    }
  }

  async function sbRestSelect(relUrl) {
    if (!window.SUPABASE_URL || !window.SUPABASE_ANON_KEY) return [];
    const res = await fetch(window.SUPABASE_URL + '/rest/v1/' + relUrl, {
      headers: {
        apikey: window.SUPABASE_ANON_KEY,
        Authorization: 'Bearer ' + window.SUPABASE_ANON_KEY
      }
    });
    if (!res.ok) throw new Error('Supabase REST ' + res.status);
    return await res.json();
  }

  async function loadLiveData() {
    // 1. Primary path: VPS public endpoint (merges live Supabase + VPS persisted custom QRs, settings & pairings, and zero CDN ES2020 dependency)
    const vpsOk = await fetchPublicTvFallback();
    if (!vpsOk) {
      // 2. Fallback: Direct Supabase REST fetch (compatible with old Android TV WebViews)
      try {
        const params = new URLSearchParams(window.location.search);
        const forcedRoom = params.get('room');
        const results = await Promise.all([
          sbRestSelect('rooms?select=room_id,nickname,property_name,unit_no,unit_type,wifi_ssid,wifi_password,caretaker_name,caretaker_phone,map_link,address,directions,landmarks,lock_type,rent_per_night,max_guests,notes,floor_info&order=unit_no'),
          sbRestSelect('app_settings?select=key,value&key=in.(tv_welcome_devices,tv_welcome_settings,brand_name,google_review_link,checkin_time,checkout_time,manager_phone,website_url)')
        ]);
        const roomsData = results[0];
        const setRows = results[1];
        if (Array.isArray(roomsData) && roomsData.length) state.allRooms = roomsData;
        const settingMap = {};
        (Array.isArray(setRows) ? setRows : []).forEach(function (row) { settingMap[row.key] = row.value; });
        state.brandSettings = {
          brand_name: settingMap.brand_name || 'The Unique Haven Homes',
          google_review_link: settingMap.google_review_link || 'https://g.page/r/CULu3L6UlTelEBM/review',
          checkin_time: settingMap.checkin_time || '1:00 PM',
          checkout_time: settingMap.checkout_time || '11:00 AM',
          manager_phone: settingMap.manager_phone || '9194109911',
          website_url: settingMap.website_url || 'https://uniquehavenhomesstay.com'
        };
        if (settingMap.tv_welcome_settings) {
          try {
            const parsedSettings = typeof settingMap.tv_welcome_settings === 'string'
              ? JSON.parse(settingMap.tv_welcome_settings)
              : settingMap.tv_welcome_settings;
            state.settings = applyQueryOverridesToSettings(Object.assign({}, DEFAULT_SETTINGS, parsedSettings));
          } catch (e) {}
        }
        if (!forcedRoom && state.modeOverride !== 'reception') {
          let devices = [];
          try {
            const rawDev = settingMap.tv_welcome_devices;
            const parsedDev = typeof rawDev === 'string' ? JSON.parse(rawDev) : rawDev;
            devices = Array.isArray(parsedDev && parsedDev.devices) ? parsedDev.devices : (Array.isArray(parsedDev) ? parsedDev : []);
          } catch (e) {}
          const matchedDevice = devices.find(function (d) { return String(d.code || '').toUpperCase() === state.deviceCode; });
          if (matchedDevice && matchedDevice.room_id) {
            state.roomId = matchedDevice.room_id;
            state.tvName = matchedDevice.tv_name || 'Living Room TV';
            if (state.pairStatusTimer) {
              clearInterval(state.pairStatusTimer);
              state.pairStatusTimer = null;
            }
          }
        }
        if (state.roomId || isOfficeReceptionTv()) {
          if (!isOfficeReceptionTv() && state.roomId) {
            const targetKey = normRoom(state.roomId);
            state.room = (state.allRooms || []).find(function (r) { return normRoom(r.room_id) === targetKey; }) || null;
            state.allRooms = state.room ? [state.room] : [];
          }
          const today = getIstParts().date;
          const rawBks = await sbRestSelect('guest_register?select=booking_id,room_id,guest_name,check_in,check_out,check_in_time,check_out_time,guests,booking_mode,is_cancelled,verification_status&check_in=lte.' + addDays(today, 1) + '&check_out=gte.' + today + '&is_cancelled=neq.true&limit=80');
          if (Array.isArray(rawBks)) {
            if (isOfficeReceptionTv()) {
              state.allActiveBookings = rawBks;
              state.activeBooking = null;
            } else {
              const picked = pickCurrentStayBooking(rawBks, state.roomId);
              state.activeBooking = picked;
              state.allActiveBookings = picked ? [picked] : [];
            }
            saveSnapshot();
          }
        }
      } catch (e) {
        console.warn('[WelcomeTV] Direct REST fallback failed, using snapshot:', e);
        restoreSnapshot();
      }
    }

    const nextSig = JSON.stringify({
      r: state.roomId,
      mode: computeDisplayMode(),
      bk: state.activeBooking ? [state.activeBooking.booking_id, state.activeBooking.check_out, state.activeBooking.check_out_time] : null,
      bksLen: (state.allActiveBookings || []).length,
      cfg: state.settings
    });
    if (nextSig !== state.lastRenderSig) {
      state.lastRenderSig = nextSig;
      render();
    }
  }

  function saveSnapshot() {
    try {
      localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify({
        ts: Date.now(),
        roomId: state.roomId,
        tvName: state.tvName,
        room: state.room,
        allRooms: state.allRooms,
        activeBooking: state.activeBooking,
        settings: state.settings,
        brandSettings: state.brandSettings
      }));
    } catch (e) {}
  }

  function restoreSnapshot() {
    try {
      const raw = localStorage.getItem(SNAPSHOT_STORAGE_KEY);
      if (!raw) return;
      const snap = JSON.parse(raw);
      if (!state.roomId && snap.roomId) state.roomId = snap.roomId;
      if (snap.room) state.room = snap.room;
      if (Array.isArray(snap.allRooms)) state.allRooms = snap.allRooms;
      if (snap.activeBooking) state.activeBooking = snap.activeBooking;
      if (snap.settings) state.settings = applyQueryOverridesToSettings(Object.assign({}, DEFAULT_SETTINGS, snap.settings));
      if (snap.brandSettings) state.brandSettings = snap.brandSettings;
    } catch (e) {}
  }

  function renderTopBar(prop, mode) {
    const { now } = getIstParts();
    const cfg = getEffectiveConfig();
    const timeStr = now.toLocaleTimeString('en-US', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit',
      hour12: cfg.clockFormat !== '24'
    });
    const dateStr = now.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });

    let weatherHtml = '';
    if (cfg.showWeather !== false && state.weather && state.weather.current) {
      const wv = weatherVisual(state.weather.current.weather_code, state.weather.current.is_day);
      const temp = Math.round(state.weather.current.temperature_2m);
      weatherHtml = `
        <div class="tv-weather-pill">
          <div class="tv-weather-icon">${wv.icon}</div>
          <div>
            <div class="tv-weather-temp">${temp}°C</div>
            <div class="tv-weather-meta">Lucknow · ${esc(wv.label)}</div>
          </div>
        </div>
      `;
    }

    const kickerLabel = mode === 'reception'
      ? 'RECEPTION DESK · LIVE PORTFOLIO STATUS'
      : `THE UNIQUE HAVEN HOMES · ${prop.areaLabel.toUpperCase()}`;

    return `
      <header class="tv-topbar">
        <div class="tv-top-left">
          <img src="assets/logo-emblem.png" alt="TUHH" class="tv-crest-logo">
          <div style="min-width:0;">
            <div class="tv-kicker">${esc(kickerLabel)}</div>
            <div class="tv-prop-chip">${mode === 'reception' ? 'All 21 Curated Residences · Lucknow' : `${esc(prop.nickname)}${prop.unitNo ? ' · ' + esc(prop.unitNo) : ''}`}</div>
          </div>
        </div>
        <div class="tv-top-right">
          ${weatherHtml}
          ${getTvBool(cfg, 'showClock', true) ? `
            <div class="tv-clock-box">
              <div class="tv-clock-time" id="tvClockTime">${esc(timeStr)}</div>
              <div class="tv-clock-date" id="tvClockDate">${esc(dateStr)}</div>
            </div>
          ` : ''}
        </div>
      </header>
    `;
  }

  function renderPairingScreen() {
    const pairAdminUrl = `https://uniquehavenhomesstay.com/admin.html#welcome-tv?pair=${encodeURIComponent(state.deviceCode)}`;
    const qrSrc = qrImgUrl(pairAdminUrl, 260);
    const chars = String(state.deviceCode || 'TUHH01').split('');

    return `
      <div class="tv-pair-screen">
        <div class="tv-pair-card">
          <div>
            <div class="tv-brand-pill">
              <img src="assets/logo-emblem.png" alt="TUHH">
              <span>TUHH Welcome TV · Device Setup</span>
            </div>
            <h1 style="font-family:var(--tv-font-display);font-size:clamp(28px,3vw,46px);font-weight:700;line-height:1.12;color:var(--tv-ink);">
              Pair this TV with a <em>residence</em>
            </h1>
            <p style="font-size:clamp(14px,1.15vw,18px);color:var(--tv-muted);margin-top:10px;line-height:1.5;">
              Open <strong>CRM → Welcome TV Studio → Pair New TV</strong> on your phone and enter this 6-character code, or simply scan the QR code on the right.
            </p>
            <div class="tv-pair-code-box" aria-label="Pairing code ${esc(state.deviceCode)}">
              ${chars.map(ch => `<div class="tv-pair-char">${esc(ch)}</div>`).join('')}
            </div>
            <div style="font-size:13px;color:var(--tv-soft);display:flex;align-items:center;gap:8px;">
              <span>⏳ Waiting for CRM pairing...</span>
              <span>·</span>
              <span>Or launch directly via <code>?room=GOM-501</code></span>
            </div>
          </div>
          <div style="text-align:center;">
            <div class="tv-qr-frame" style="width:210px;height:210px;margin:0 auto 10px;padding:10px;border-radius:18px;">
              <img src="${qrSrc}" alt="Scan to Pair TV in CRM">
            </div>
            <div style="font-size:13px;font-weight:800;color:var(--tv-accent);">Scan to Pair Instantly</div>
            <div style="font-size:11.5px;color:var(--tv-muted);margin-top:2px;">Opens TUHH Admin with code ready</div>
          </div>
        </div>
      </div>
    `;
  }

  function renderReceptionScreen(cfg) {
    const { date: today } = getIstParts();
    const rooms = state.allRooms || [];
    const bks = (state.allActiveBookings || []).filter(b =>
      !b.is_cancelled &&
      !String(b.booking_id || '').startsWith('BLK_') &&
      b.booking_mode !== 'Offline-Blocked' &&
      !['rejected', 'pending', 'phone_verified'].includes(String(b.verification_status || '').toLowerCase())
    );

    const activeStayByRoom = {};
    rooms.forEach(r => {
      activeStayByRoom[normRoom(r.room_id)] = pickCurrentStayBooking(bks, r.room_id);
    });

    const arrivals = bks.filter(b => b.check_in === today);
    const departures = bks.filter(b => b.check_out === today);
    const inHouse = bks.filter(b => b.check_in < today && b.check_out > today);
    const busyKeys = new Set(bks.filter(b => b.check_in <= today && b.check_out > today).map(b => normRoom(b.room_id)));
    const vacant = rooms.filter(r => !busyKeys.has(normRoom(r.room_id)));

    const renderList = (list, emptyTxt, isRoomOnly) => {
      if (!list.length) return `<div style="font-size:12.5px;color:var(--tv-soft);padding:12px 0;">${emptyTxt}</div>`;
      return list.map(item => {
        if (isRoomOnly) {
          return `<div class="tv-rec-row"><strong>${esc(item.nickname || item.room_id)}</strong><div style="font-size:11px;color:var(--tv-muted);">${esc(item.unit_no || item.room_id)} · Ready for guests</div></div>`;
        }
        const room = rooms.find(r => normRoom(r.room_id) === normRoom(item.room_id));
        return `<div class="tv-rec-row"><strong>${esc((room && room.nickname) || item.room_id)}</strong><div style="font-size:11px;color:var(--tv-muted);">${esc(firstNameOnly(item.guest_name))} · ${item.check_in === today ? 'In ' + esc(item.check_in_time || '1:00 PM') : (item.check_out === today ? 'Out ' + esc(item.check_out_time || '11:00 AM') : 'Staying')}</div></div>`;
      }).join('');
    };

    const officeTabs = [
      { id: 'turnovers', label: '🏢 Live Turnovers' },
      { id: 'properties', label: `🏠 All ${rooms.length} Properties Desk` },
      { id: 'wifi', label: '📶 Wi-Fi & Caretakers' },
      { id: 'qrs', label: '📲 Office Quick QRs' }
    ];
    if (!officeTabs.some(t => t.id === state.officeTab)) state.officeTab = 'turnovers';

    const selRoom = rooms.find(r => r.room_id === state.officeSelectedRoomId) || rooms[0] || null;
    const selStay = selRoom ? activeStayByRoom[normRoom(selRoom.room_id)] : null;
    const defPass = cfg.defaultWifiPassword || 'Airbnb.in1';

    let bodyContent = '';
    if (state.officeTab === 'turnovers') {
      bodyContent = `
        <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px;">
          <div>
            <h1 class="tv-welcome-h1" style="font-size:clamp(24px,2.5vw,38px);">Front Desk Live <em>Turnovers</em></h1>
            <div style="font-size:13.5px;color:var(--tv-muted);">Office Master Console · Auto-updates by checkout time across all ${rooms.length} units</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <span class="tv-chip">📥 Arrivals: ${arrivals.length}</span>
            <span class="tv-chip">🏡 In-House: ${inHouse.length}</span>
            <span class="tv-chip">📤 Departures: ${departures.length}</span>
            <span class="tv-chip" style="border-color:rgba(52,211,153,0.45);color:#6EE7B7;">✅ Vacant: ${vacant.length}</span>
          </div>
        </div>
        <div class="tv-reception-grid">
          <div class="tv-rec-col">
            <div class="tv-card-label">📥 Today's Arrivals (${arrivals.length})</div>
            ${renderList(arrivals, 'No new check-ins scheduled')}
          </div>
          <div class="tv-rec-col">
            <div class="tv-card-label">🏡 Staying In-House (${inHouse.length})</div>
            ${renderList(inHouse, 'No continuing multi-night stays')}
          </div>
          <div class="tv-rec-col">
            <div class="tv-card-label">📤 Check-Outs Today (${departures.length})</div>
            ${renderList(departures, 'No departures scheduled')}
          </div>
          <div class="tv-rec-col">
            <div class="tv-card-label">✅ Ready / Available (${vacant.length})</div>
            ${renderList(vacant, 'All units occupied today!', true)}
          </div>
        </div>
      `;
    } else if (state.officeTab === 'properties') {
      bodyContent = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
          <div>
            <h1 class="tv-welcome-h1" style="font-size:clamp(22px,2.3vw,34px);">Office Property <em>Live Status</em></h1>
            <div style="font-size:13px;color:var(--tv-muted);">Select any residence below to inspect live occupant &amp; welcome status</div>
          </div>
          ${selRoom ? `
            <div class="tv-card" style="padding:10px 16px;flex-direction:row;align-items:center;gap:14px;">
              <div>
                <div class="tv-card-label">${esc(selRoom.room_id)} · ${esc(selRoom.nickname)}</div>
                <div style="font-size:13.5px;font-weight:700;color:var(--tv-ink);">
                  ${selStay ? `Occupant: ${esc(firstNameOnly(selStay.guest_name))} (${esc(fmtShortDate(selStay.check_in))} → ${esc(fmtShortDate(selStay.check_out))} · Out ${esc(selStay.check_out_time || '11:00 AM')})` : 'Ready / Between Guests'}
                </div>
              </div>
              <span class="tv-chip">📶 ${esc(selRoom.wifi_ssid || ('UniqueHaven_' + (selRoom.nickname || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12)))} · ${esc(selRoom.wifi_password || defPass)}</span>
            </div>
          ` : ''}
        </div>
        <div class="tv-office-prop-grid">
          ${rooms.map(r => {
            const st = activeStayByRoom[normRoom(r.room_id)];
            const isSel = selRoom && selRoom.room_id === r.room_id;
            return `
              <button type="button" class="tv-office-prop-card ${isSel ? 'active' : ''}" onclick="window.TUHHWelcomeTV.selectOfficeRoom('${esc(r.room_id)}')">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <strong style="font-size:13.5px;color:#FBF7EF;">${esc(r.nickname || r.room_id)}</strong>
                  <span style="font-size:10px;font-weight:800;padding:2px 7px;border-radius:99px;background:${st ? 'rgba(52,211,153,0.18)' : 'rgba(255,255,255,0.08)'};color:${st ? '#6EE7B7' : 'rgba(251,247,239,0.72)'};">${esc(r.room_id)}</span>
                </div>
                <div style="font-size:12px;color:var(--tv-accent);font-weight:700;margin-top:4px;">
                  ${st ? `${st.check_out === today ? '🧳 Check-Out: ' : '🏡 Guest: '}${esc(firstNameOnly(st.guest_name))}` : '✨ Vacant / Ready'}
                </div>
                <div style="font-size:11px;color:var(--tv-muted);margin-top:2px;">
                  ${st ? `Out ${esc(st.check_out_time || '11:00 AM')} · ${esc(fmtShortDate(st.check_out))}` : `Caretaker: ${esc(r.caretaker_name || 'Assigned Team')}`}
                </div>
              </button>
            `;
          }).join('')}
        </div>
      `;
    } else if (state.officeTab === 'wifi') {
      bodyContent = `
        <div>
          <h1 class="tv-welcome-h1" style="font-size:clamp(22px,2.3vw,34px);">All Residences <em>Wi-Fi &amp; Caretakers</em></h1>
          <div style="font-size:13px;color:var(--tv-muted);">Office reference board synced live from CRM Welcome TV Studio</div>
        </div>
        <div class="tv-office-prop-grid">
          ${rooms.map(r => `
            <div class="tv-rec-row" style="padding:11px 13px;">
              <strong style="color:#FBF7EF;font-size:13px;">${esc(r.nickname || r.room_id)} <span style="color:var(--tv-accent);font-size:11px;">(${esc(r.room_id)})</span></strong>
              <div style="font-size:11.5px;color:#6EE7B7;margin-top:4px;font-family:monospace;">SSID: ${esc(r.wifi_ssid || ('UniqueHaven_' + (r.nickname || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12)))}</div>
              <div style="font-size:11.5px;color:var(--tv-accent);font-family:monospace;">Pass: ${esc(r.wifi_password || defPass)}</div>
              <div style="font-size:11px;color:var(--tv-muted);margin-top:4px;">🛎️ ${esc(r.caretaker_name || 'Concierge')} · ${esc(r.caretaker_phone || '9194109911')}</div>
            </div>
          `).join('')}
        </div>
      `;
    } else {
      const reviewUrl = cfg.googleReviewUrl || state.brandSettings.google_review_link || 'https://g.page/r/CULu3L6UlTelEBM/review';
      const bookUrl = 'https://uniquehavenhomesstay.com/book.html';
      const guestUrl = 'https://uniquehavenhomesstay.com/guest.html';
      bodyContent = `
        <div>
          <h1 class="tv-welcome-h1" style="font-size:clamp(22px,2.3vw,34px);">Office Front Desk <em>Quick QRs</em></h1>
          <div style="font-size:13px;color:var(--tv-muted);">For walk-in guests &amp; reception desk check-in assistance</div>
        </div>
        <div class="tv-cards-grid three-col">
          <div class="tv-card highlight">
            <div class="tv-card-label">📅 Direct Booking (0% Fee)</div>
            <div class="tv-wifi-row">
              <div class="tv-qr-frame"><img src="${qrImgUrl(bookUrl, 220)}" alt="Book Direct QR"></div>
              <div class="tv-wifi-meta">
                <div style="font-size:15px;font-weight:800;color:var(--tv-ink);">Instant Booking</div>
                <div style="font-size:12px;color:var(--tv-muted);margin-top:4px;">uniquehavenhomesstay.com/book.html</div>
              </div>
            </div>
          </div>
          <div class="tv-card">
            <div class="tv-card-label">🪪 Guest Stay Pass &amp; Wi-Fi</div>
            <div class="tv-wifi-row">
              <div class="tv-qr-frame"><img src="${qrImgUrl(guestUrl, 220)}" alt="Stay Pass QR"></div>
              <div class="tv-wifi-meta">
                <div style="font-size:15px;font-weight:800;color:var(--tv-ink);">WhatsApp OTP Pass</div>
                <div style="font-size:12px;color:var(--tv-muted);margin-top:4px;">Scan to open ID &amp; directions on phone</div>
              </div>
            </div>
          </div>
          <div class="tv-card">
            <div class="tv-card-label">⭐ Verified Google Review</div>
            <div class="tv-wifi-row">
              <div class="tv-qr-frame"><img src="${qrImgUrl(reviewUrl, 220)}" alt="Google Review QR"></div>
              <div class="tv-wifi-meta">
                <div style="font-size:15px;font-weight:800;color:var(--tv-accent);">Share Stay Rating</div>
                <div style="font-size:12px;color:var(--tv-muted);margin-top:4px;">Direct Office &amp; Reception Concierge: +91 91941 09911 · +91 94500 55554</div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    const dummyProp = { nickname: 'TUHH Office Reception', unitNo: 'All 21 Residences', areaLabel: 'Office Master Desk', wifiSsid: 'UniqueHaven', wifiPass: defPass };

    return `
      <div class="tv-stage" style="grid-template-columns:1fr;">
        <div class="tv-content-pane">
          ${renderTopBar(dummyProp, 'reception')}
          <div class="tv-body" style="justify-content:flex-start;">
            ${bodyContent}
          </div>
        </div>
      </div>
      <footer class="tv-bottom-dock">
        <div class="tv-tabs" role="tablist">
          ${officeTabs.map((t, idx) => `
            <button type="button"
              role="tab"
              aria-selected="${state.officeTab === t.id}"
              class="tv-tab-btn ${state.officeTab === t.id ? 'active' : ''}"
              onclick="window.TUHHWelcomeTV.setOfficeTab('${t.id}', ${idx})">
              ${t.label}
            </button>
          `).join('')}
        </div>
        <div class="tv-dock-right">
          <div class="tv-remote-hint">
            <span class="tv-kbd">◀ ▶</span> Switch Office Views
          </div>
          <div>OFFICE TV ONLY · ALL PROPERTIES ACCESS</div>
        </div>
      </footer>
    `;
  }

  function getWifiQrSource(prop, cfg) {
    const customUrl = String((cfg && cfg.customWifiQr) || '').trim();
    if (customUrl && getTvBool(cfg, 'useCustomWifiQr', true) && /^(data:image\/|https?:\/\/|assets\/)/i.test(customUrl)) {
      return customUrl;
    }
    return qrImgUrl(wifiQrData(prop.wifiSsid, prop.wifiPass), 260);
  }

  function renderWifiCardHtml(prop, cfg, isBetween = false) {
    const showQr = getTvBool(cfg, 'showWifiQr', true);
    const showPass = getTvBool(cfg, 'showWifiPassword', true);
    const showPingQr = getTvBool(cfg, 'showConnectPingQr', false);
    if (!showQr && !showPass) {
      const promoCode = cfg.directPromoCode || 'WELCOME10';
      return `
        <div class="tv-card highlight">
          <div class="tv-card-label">💎 Direct Booking Concierge</div>
          <div style="font-size:17px;font-weight:800;color:var(--tv-ink);margin-top:4px;">Zero OTA Commission</div>
          <div style="font-size:13px;color:var(--tv-muted);line-height:1.5;margin-top:4px;">Ask 24/7 WhatsApp Host (+91 91941 09911) or book direct at uniquehavenhomesstay.com with code <strong>${esc(promoCode)}</strong>.</div>
        </div>
      `;
    }
    const wifiQr = getWifiQrSource(prop, cfg);
    const hasCustomUploadedQr = !!(cfg && cfg.customWifiQr && getTvBool(cfg, 'useCustomWifiQr', true));
    const gwUrl = (window.TUHH_WA_GATEWAY || 'https://tuhh-gw.103-169-176-42.sslip.io').replace(/\/+$/, '');
    const pingUrl = `${gwUrl}/api/public/tv-connected-ping?room=${encodeURIComponent(prop.roomId || '')}`;
    const pingQrImg = showPingQr ? qrImgUrl(pingUrl, 160) : '';

    return `
      <div class="tv-card highlight">
        <div class="tv-wifi-card-head">
          <div class="tv-card-label">📶 ${showQr ? (isBetween ? 'Residence Wi-Fi' : 'Scan to Connect Wi-Fi') : 'Residence Wi-Fi'}</div>
          ${showQr ? `<span class="tv-wifi-share-badge">📱 ${hasCustomUploadedQr ? 'Host Verified QR' : 'Mobile Wi-Fi Share'}</span>` : ''}
        </div>
        <div class="tv-wifi-row">
          ${showQr ? `<div class="tv-qr-frame"><img src="${esc(wifiQr)}" alt="Wi-Fi QR Code"></div>` : ''}
          <div class="tv-wifi-meta">
            <div class="tv-wifi-field">
              <div class="tv-wifi-key">Network Name (SSID)</div>
              <div class="tv-wifi-val">${esc(prop.wifiSsid)}</div>
            </div>
            ${showPass ? `
              <div class="tv-wifi-field">
                <div class="tv-wifi-key">Password</div>
                <div class="tv-wifi-val pass">${esc(prop.wifiPass)}</div>
              </div>
            ` : `
              <div class="tv-wifi-field">
                <div class="tv-wifi-key">Quick Access</div>
                <div style="font-size:12px;color:var(--tv-muted);font-weight:600;margin-top:2px;">Scan QR with camera to join Wi-Fi</div>
              </div>
            `}
          </div>
        </div>
        ${showPingQr ? `
          <div class="tv-wifi-ping-strip">
            <div style="min-width:0;">
              <div style="font-size:11px;font-weight:800;color:var(--tv-accent);text-transform:uppercase;letter-spacing:0.06em;">📲 Arrival &amp; Host Help Ping</div>
              <div style="font-size:11.5px;color:var(--tv-muted);">Scan to notify host you settled in or open 24/7 WhatsApp butler</div>
            </div>
            <div class="tv-wifi-ping-mini"><img src="${esc(pingQrImg)}" alt="Notify Host QR"></div>
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderMainTabBody(prop, bk, mode, cfg) {
    const showGuestName = getTvBool(cfg, 'showGuestName', true);
    const showStayDates = getTvBool(cfg, 'showStayDates', true);
    const showCaretaker = getTvBool(cfg, 'showCaretakerContact', true);
    const showCountdown = getTvBool(cfg, 'showCountdown', true);
    const showPerks = getTvBool(cfg, 'showReviewAndDirect', true);
    const guestFirst = (bk && showGuestName) ? firstNameOnly(bk.guest_name) : 'Guest';
    const wifiQr = getWifiQrSource(prop, cfg);
    const stayPassUrl = bk && !String(bk.booking_id || '').startsWith('PREVIEW')
      ? `https://uniquehavenhomesstay.com/guest.html?bookingId=${encodeURIComponent(bk.booking_id)}`
      : `https://uniquehavenhomesstay.com/properties.html`;
    const bookDirectUrl = `https://uniquehavenhomesstay.com/book.html${prop.roomId ? '?property=' + encodeURIComponent(prop.roomId) : ''}`;
    const reviewUrl = cfg.googleReviewUrl || state.brandSettings.google_review_link || 'https://g.page/r/CULu3L6UlTelEBM/review';
    const stayPassQr = qrImgUrl(stayPassUrl, 220);
    const bookQr = qrImgUrl(bookDirectUrl, 220);
    const revQr = qrImgUrl(reviewUrl, 220);

    // TAB 1: WELCOME (Adapts cleanly between Staying, Checkout Day, Between Guests)
    if (state.activeTab === 'welcome') {
      if (mode === 'between') {
        return `
          <div class="tv-hero-greeting">
            <span class="tv-status-badge is-between">✨ Showcase · Prepared &amp; Sanitized</span>
            <h1 class="tv-welcome-h1">${esc(cfg.betweenHeadline)}</h1>
            <p class="tv-welcome-note">${esc(fmtTokenText(cfg.betweenNote, guestFirst, prop.nickname))}</p>
          </div>
          <div class="tv-cards-grid three-col">
            ${renderWifiCardHtml(prop, cfg, true)}
            <div class="tv-card">
              <div class="tv-card-label">💎 Residence Highlights</div>
              <div class="tv-chips-wrap">
                ${(prop.amenities || []).slice(0, 5).map(a => `<span class="tv-chip">✓ ${esc(a)}</span>`).join('')}
              </div>
            </div>
            ${showPerks ? `
              <div class="tv-card">
                <div class="tv-card-label">📲 Book Direct · Save More</div>
                <div class="tv-wifi-row">
                  <div class="tv-qr-frame" style="width:94px;height:94px;"><img src="${bookQr}" alt="Book Direct QR"></div>
                  <div class="tv-wifi-meta">
                    <div style="font-size:15px;font-weight:800;color:var(--tv-ink);">Code: ${esc(cfg.directPromoCode)}</div>
                    <div style="font-size:12.5px;color:var(--tv-muted);margin-top:4px;">${esc(cfg.directPromoSub)}</div>
                  </div>
                </div>
              </div>
            ` : `
              <div class="tv-card">
                <div class="tv-card-label">🕌 Lucknow Hospitality</div>
                <div style="font-size:13.5px;color:var(--tv-muted);line-height:1.55;">Hosted by The Unique Haven Homes Private Limited. Private family suites across Gomti Nagar &amp; Golf City.</div>
              </div>
            `}
          </div>
        `;
      }

      if (mode === 'checkout') {
        const minsLeft = parseCheckoutMinutesRemaining((bk && bk.check_out_time) || state.brandSettings.checkout_time || '11:00 AM');
        const showCdBar = showCountdown && minsLeft > 0 && minsLeft <= Number(cfg.checkoutCountdownMins || 90);
        const hrsText = minsLeft >= 60 ? `${Math.floor(minsLeft / 60)}h ${minsLeft % 60}m` : `${Math.max(1, minsLeft)} min`;

        return `
          <div class="tv-hero-greeting">
            <span class="tv-status-badge is-checkout">🧳 Check-Out Day${showStayDates && bk && bk.check_out ? ' · ' + esc(fmtShortDate(bk.check_out)) : ''}</span>
            <h1 class="tv-welcome-h1">${showGuestName && bk ? `Thank you, <em>${esc(guestFirst)}!</em>` : 'Thank you for <em>staying with us!</em>'}</h1>
            <p class="tv-welcome-note">${esc(fmtTokenText(cfg.checkoutNote, guestFirst, prop.nickname))}</p>
          </div>
          ${showCdBar ? `
            <div class="tv-countdown-bar">
              <div>
                <div class="tv-card-label">⏰ Check-Out Time Remaining</div>
                <div style="font-size:14px;color:var(--tv-ink);margin-top:2px;">Check-out by <strong>${esc((bk && bk.check_out_time) || '11:00 AM')}</strong> · Need extra hours? Message host on WhatsApp.</div>
              </div>
              <div class="tv-countdown-timer">${hrsText}</div>
            </div>
          ` : ''}
          <div class="tv-cards-grid three-col">
            <div class="tv-card highlight">
              <div class="tv-card-label">✅ Quick Check-Out Steps</div>
              <div style="display:flex;flex-direction:column;gap:8px;margin-top:2px;">
                ${(cfg.checkoutSteps || []).slice(0, 4).map(st => `<div style="font-size:13.5px;color:var(--tv-ink);display:flex;gap:8px;"><span>${esc(st.icon || '✓')}</span><span>${esc(st.text || st)}</span></div>`).join('')}
              </div>
            </div>
            ${showPerks ? `
              <div class="tv-card">
                <div class="tv-card-label">⭐ Share a 5-Star Review</div>
                <div class="tv-wifi-row">
                  <div class="tv-qr-frame" style="width:94px;height:94px;"><img src="${revQr}" alt="Google Review QR"></div>
                  <div class="tv-wifi-meta">
                    <div style="font-size:14.5px;font-weight:800;color:var(--tv-ink);">Scan with Camera</div>
                    <div style="font-size:12.5px;color:var(--tv-muted);margin-top:4px;">Your review helps our Lucknow hospitality team grow.</div>
                  </div>
                </div>
              </div>
              <div class="tv-card">
                <div class="tv-card-label">💎 Book Direct Next Visit</div>
                <div class="tv-wifi-row">
                  <div class="tv-qr-frame" style="width:94px;height:94px;"><img src="${bookQr}" alt="Book Direct QR"></div>
                  <div class="tv-wifi-meta">
                    <div style="font-size:14.5px;font-weight:800;color:var(--tv-accent);">Zero OTA Fees</div>
                    <div style="font-size:12.5px;color:var(--tv-muted);margin-top:4px;">Use code <strong>${esc(cfg.directPromoCode)}</strong> at uniquehavenhomesstay.com</div>
                  </div>
                </div>
              </div>
            ` : renderWifiCardHtml(prop, cfg, false)}
          </div>
        `;
      }

      // Default active Staying view
      const { date: today, hour } = getIstParts();
      const showEveningReviewNudge = showPerks && bk && addDays(bk.check_out, -1) === today && hour >= Number(cfg.showReviewFromHour || 18);
      const nights = bk ? Math.max(1, Math.round((new Date(bk.check_out) - new Date(bk.check_in)) / 86400000)) : 1;
      const customHeadline = cfg.welcomeHeadline && cfg.welcomeHeadline !== DEFAULT_SETTINGS.welcomeHeadline
        ? esc(fmtTokenText(cfg.welcomeHeadline, guestFirst, prop.nickname))
        : (showGuestName && bk ? `Welcome, <em>${esc(guestFirst)}!</em>` : `Welcome <em>Home!</em>`);

      return `
        <div class="tv-hero-greeting">
          <span class="tv-status-badge">🏡 Welcome Home · Private Residence</span>
          <h1 class="tv-welcome-h1">${customHeadline}</h1>
          <p class="tv-welcome-note">${esc(fmtTokenText(cfg.welcomeNote, guestFirst, prop.nickname))}</p>
        </div>

        <div class="tv-cards-grid">
          ${renderWifiCardHtml(prop, cfg, false)}

          ${(showStayDates || showCaretaker) ? `
            <div class="tv-card">
              ${showStayDates && bk ? `
                <div class="tv-card-label">📅 Your Stay Overview</div>
                <div>
                  <div class="tv-stay-dates">${esc(fmtShortDate(bk.check_in))} → ${esc(fmtShortDate(bk.check_out))}</div>
                  <div class="tv-stay-sub">${nights} ${nights === 1 ? 'Night' : 'Nights'} · Check-out strictly by <strong>${esc(bk.check_out_time || state.brandSettings.checkout_time || '11:00 AM')}</strong></div>
                </div>
              ` : `
                <div class="tv-card-label">🏡 Residence Concierge</div>
                <div style="font-size:15px;font-weight:700;color:var(--tv-ink);">Enjoy your private stay at ${esc(prop.nickname)}</div>
              `}
              ${showCaretaker ? `
                <div style="padding-top:8px;border-top:1px solid var(--tv-border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
                  <div style="min-width:0;flex:1 1 200px;">
                    <div style="font-size:11px;text-transform:uppercase;color:var(--tv-soft);font-weight:700;">24/7 Host Caretaker</div>
                    <div style="font-size:14px;font-weight:800;color:var(--tv-ink);word-break:break-word;">${esc(prop.caretakerName)} · ${esc(prop.caretakerPhone)}</div>
                  </div>
                  ${showEveningReviewNudge ? `<span class="tv-chip" style="border-color:var(--tv-accent);color:var(--tv-accent);">⭐ Check-out tomorrow · Press ▶</span>` : `<span class="tv-chip">🛎️ Press ▶ for Guide</span>`}
                </div>
              ` : ''}
            </div>
          ` : `
            <div class="tv-card">
              <div class="tv-card-label">💎 Residence Highlights</div>
              <div class="tv-chips-wrap">
                ${(prop.amenities || []).slice(0, 6).map(a => `<span class="tv-chip">✓ ${esc(a)}</span>`).join('')}
              </div>
            </div>
          `}
        </div>
      `;
    }

    // TAB 2: HOUSE RULES & HOME GUIDE
    if (state.activeTab === 'guide') {
      return `
        <div>
          <span class="tv-status-badge">📜 Residence Guidelines &amp; Care</span>
          <h1 class="tv-welcome-h1" style="font-size:clamp(28px,3vw,44px);margin-top:8px;">House Rules &amp; <em>Home Guide</em></h1>
        </div>
        <div class="tv-list-grid">
          ${(cfg.houseRules || []).slice(0, 6).map(rule => `
            <div class="tv-list-item">
              <div class="tv-list-icon">${esc(rule.icon || '•')}</div>
              <div>
                <div class="tv-list-title">${esc(rule.title)}</div>
                <div class="tv-list-desc">${esc(rule.desc)}</div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    // TAB 3: LUCKNOW CONCIERGE & PHONE STAY PASS QR
    if (state.activeTab === 'lucknow') {
      return `
        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;">
          <div>
            <span class="tv-status-badge">🕌 Curated City Picks</span>
            <h1 class="tv-welcome-h1" style="font-size:clamp(28px,3vw,44px);margin-top:8px;">Explore <em>Lucknow</em></h1>
          </div>
          <div class="tv-card" style="flex-direction:row;align-items:center;padding:10px 14px;gap:12px;">
            <div class="tv-qr-frame" style="width:74px;height:74px;padding:4px;"><img src="${stayPassQr}" alt="Phone Stay Pass QR"></div>
            <div>
              <div class="tv-card-label">📱 Digital Stay Pass</div>
              <div style="font-size:13px;font-weight:700;color:var(--tv-ink);">Maps, Wi-Fi &amp; WhatsApp Butler</div>
              <div style="font-size:11.5px;color:var(--tv-muted);">Scan to open on your phone</div>
            </div>
          </div>
        </div>
        <div class="tv-list-grid">
          ${(prop.landmarks || []).map(l => `
            <div class="tv-list-item">
              <div class="tv-list-icon">${esc(l.icon || '📍')}</div>
              <div>
                <div class="tv-list-title">${esc(l.title)}</div>
                <div class="tv-list-desc">${esc(l.desc)}</div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    // TAB 4: CHECK-OUT, REVIEW & BOOK DIRECT PERK
    return `
      <div>
        <span class="tv-status-badge">💎 Departure, Review &amp; Member Rate</span>
        <h1 class="tv-welcome-h1" style="font-size:clamp(28px,3vw,44px);margin-top:8px;">Check-Out &amp; <em>Direct Perks</em></h1>
      </div>
      <div class="tv-cards-grid three-col">
        <div class="tv-card highlight">
          <div class="tv-card-label">✅ Check-Out Checklist</div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${(cfg.checkoutSteps || []).map(st => `<div style="font-size:13.5px;color:var(--tv-ink);display:flex;gap:8px;"><span>${esc(st.icon || '✓')}</span><span>${esc(st.text || st)}</span></div>`).join('')}
          </div>
        </div>
        <div class="tv-card">
          <div class="tv-card-label">⭐ Rate Your Stay</div>
          <div class="tv-wifi-row">
            <div class="tv-qr-frame" style="width:104px;height:104px;"><img src="${revQr}" alt="Review QR"></div>
            <div class="tv-wifi-meta">
              <div style="font-size:15px;font-weight:800;color:var(--tv-ink);">Leave a Google Review</div>
              <div style="font-size:12.5px;color:var(--tv-muted);margin-top:4px;">Takes 20 seconds and helps fellow Lucknow travellers find us.</div>
            </div>
          </div>
        </div>
        <div class="tv-card">
          <div class="tv-card-label">💎 Book Direct Next Stay</div>
          <div class="tv-wifi-row">
            <div class="tv-qr-frame" style="width:104px;height:104px;"><img src="${bookQr}" alt="Direct Booking QR"></div>
            <div class="tv-wifi-meta">
              <div style="font-size:15px;font-weight:800;color:var(--tv-accent);">Zero Airbnb Markup</div>
              <div style="font-size:12.5px;color:var(--tv-muted);margin-top:4px;">Direct WhatsApp Concierge &amp; priority late check-out on repeat visits.</div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function getVisibleTabs(cfg) {
    const tabs = [{ id: 'welcome', label: '🏡 Welcome' }];
    if (getTvBool(cfg, 'showHouseRules', true)) tabs.push({ id: 'guide', label: '📜 House Rules' });
    if (getTvBool(cfg, 'showLucknowGuide', true)) tabs.push({ id: 'lucknow', label: '🕌 Lucknow Guide' });
    if (getTvBool(cfg, 'showReviewAndDirect', true)) tabs.push({ id: 'checkout', label: '🧳 Check-Out & Perks' });
    return tabs;
  }

  function updateScreensaverLayer(prop, bk, cfg, activePhoto) {
    const ssEl = document.getElementById('tvScreensaver');
    if (!ssEl) return;
    const { now } = getIstParts();
    const timeStr = now.toLocaleTimeString('en-US', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit',
      hour12: cfg.clockFormat !== '24'
    });
    const showClock = getTvBool(cfg, 'showClock', true);
    const showGuestName = getTvBool(cfg, 'showGuestName', true);
    const showQr = getTvBool(cfg, 'showWifiQr', true);
    const showPass = getTvBool(cfg, 'showWifiPassword', true);
    const guestFirst = (bk && showGuestName) ? firstNameOnly(bk.guest_name) : '';
    const wifiQr = getWifiQrSource(prop, cfg);
    const brandName = state.brandSettings.brand_name || 'The Unique Haven Homes';

    if (activePhoto) {
      ssEl.style.backgroundImage = `linear-gradient(rgba(13,4,7,0.78), rgba(13,4,7,0.88)), url("${activePhoto}")`;
      ssEl.style.backgroundSize = 'cover';
      ssEl.style.backgroundPosition = 'center';
    }

    ssEl.innerHTML = `
      <div class="tv-ss-float">
        ${showClock ? `<div id="tvSsClock" style="font-size:clamp(46px,5.6vw,84px);font-weight:800;font-variant-numeric:tabular-nums;color:#FBF7EF;line-height:1;">${esc(timeStr)}</div>` : ''}
        <div id="tvSsProperty" style="font-family:var(--tv-font-display);font-size:clamp(22px,2.2vw,34px);color:#E3B45A;margin-top:10px;">
          ${guestFirst ? `Welcome, ${esc(guestFirst)} · ` : ''}${esc(prop.nickname)}
        </div>
        <div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:rgba(251,247,239,0.62);margin-top:4px;">${esc(brandName)}</div>
        ${(showQr || showPass) ? `
          <div style="margin:18px auto 0;display:inline-flex;align-items:center;gap:14px;padding:12px 16px;border-radius:16px;background:rgba(255,255,255,0.08);border:1px solid rgba(227,180,90,0.28);text-align:left;">
            ${showQr ? `<div style="width:74px;height:74px;background:#fff;border-radius:10px;padding:4px;flex-shrink:0;"><img src="${esc(wifiQr)}" alt="Wi-Fi QR" style="width:100%;height:100%;object-fit:contain;"></div>` : ''}
            <div>
              <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#E3B45A;font-weight:800;">📶 Residence Wi-Fi</div>
              <div style="font-size:15px;font-weight:800;color:#FBF7EF;margin-top:2px;">${esc(prop.wifiSsid)}</div>
              ${showPass ? `<div style="font-size:13.5px;font-family:monospace;color:#6EE7B7;margin-top:2px;">Pass: ${esc(prop.wifiPass)}</div>` : `<div style="font-size:12px;color:rgba(251,247,239,0.72);margin-top:2px;">Scan QR to connect</div>`}
            </div>
          </div>
        ` : ''}
        <div id="tvSsWifi" style="font-size:clamp(12px,1vw,14px);color:rgba(251,247,239,0.62);margin-top:16px;">Press OK or tap screen for full welcome concierge</div>
      </div>
    `;
    ssEl.classList.toggle('active', Boolean(state.isAsleep || state.dreamMode));
  }

  function render() {
    const cfg = getEffectiveConfig();
    applyThemeAndLayout(cfg);

    const root = document.getElementById('tvMainView');
    const bgEl = document.getElementById('tvFullphotoBg');
    if (!root) return;

    const params = new URLSearchParams(window.location.search);
    // Only show QA strip when explicitly requested (?qa=1) — never overlap live or preview guest TVs
    const showPreviewBar = params.get('qa') === '1' && !isOfficeReceptionTv();

    const previewStrip = showPreviewBar ? `
      <div class="tv-preview-bar">
        <span style="font-size:11px;font-weight:800;color:#E3B45A;padding:0 6px;">QA MODE:</span>
        <button type="button" class="${computeDisplayMode() === 'staying' ? 'active' : ''}" onclick="window.TUHHWelcomeTV.setPreview('staying')">Guest Arrives</button>
        <button type="button" class="${computeDisplayMode() === 'checkout' ? 'active' : ''}" onclick="window.TUHHWelcomeTV.setPreview('checkout')">Check-Out Day</button>
        <button type="button" class="${computeDisplayMode() === 'between' ? 'active' : ''}" onclick="window.TUHHWelcomeTV.setPreview('between')">Between Guests</button>
      </div>
    ` : '';

    if (!state.roomId && !isOfficeReceptionTv()) {
      root.innerHTML = previewStrip + renderPairingScreen();
      if (bgEl) bgEl.style.backgroundImage = '';
      return;
    }

    const mode = computeDisplayMode();
    if (mode === 'reception') {
      if (bgEl) bgEl.style.backgroundImage = '';
      root.innerHTML = renderReceptionScreen(cfg);
      return;
    }

    const prop = resolvePropertyDetails(cfg);
    const bk = getSampleOrLiveBooking(mode);
    const photos = getPropertyPhotos();
    const activePhoto = photos[state.slideIndex % photos.length] || photos[0];
    if (bgEl) bgEl.style.backgroundImage = `url("${activePhoto}")`;

    const ytId = mode === 'between' ? extractYoutubeId(cfg.youtubeUrl) : '';
    const mediaLayer = ytId
      ? `<div class="tv-yt-wrap"><iframe src="https://www.youtube.com/embed/${ytId}?autoplay=1&mute=${cfg.youtubeMuted !== false ? '1' : '0'}&loop=1&playlist=${ytId}&controls=0&rel=0" allow="autoplay; encrypted-media" allowfullscreen></iframe></div>`
      : `<div class="tv-photo-layer is-zooming" id="tvSlidePhoto" style="background-image:url('${esc(activePhoto)}');"></div>`;

    const tabs = getVisibleTabs(cfg);
    if (!tabs.some(t => t.id === state.activeTab)) {
      state.activeTab = 'welcome';
      state.focusedTabIdx = 0;
    }

    root.innerHTML = `
      ${previewStrip}
      <div class="tv-stage">
        <aside class="tv-media-pane">
          ${mediaLayer}
          <div class="tv-media-scrim">
            <div class="tv-brand-pill">
              <img src="assets/logo-emblem.png" alt="TUHH">
              <span>${esc(state.brandSettings.brand_name || 'The Unique Haven Homes')}</span>
            </div>
            <div class="tv-prop-title">${esc(prop.nickname)}</div>
            <div class="tv-prop-sub">${esc(prop.subtitle)} · ${esc(prop.areaLabel)}</div>
            ${!ytId && photos.length > 1 ? `
              <div class="tv-slide-dots">
                ${photos.slice(0, 6).map((_, i) => `<div class="tv-slide-dot ${i === (state.slideIndex % Math.min(photos.length, 6)) ? 'active' : ''}"></div>`).join('')}
              </div>
            ` : ''}
          </div>
        </aside>

        <main class="tv-content-pane">
          ${renderTopBar(prop, mode)}
          <section class="tv-body">
            ${renderMainTabBody(prop, bk, mode, cfg)}
          </section>
        </main>
      </div>

      <footer class="tv-bottom-dock">
        <div class="tv-tabs" role="tablist">
          ${tabs.map((t, idx) => `
            <button type="button"
              role="tab"
              aria-selected="${state.activeTab === t.id}"
              class="tv-tab-btn ${state.activeTab === t.id ? 'active' : ''} ${state.focusedTabIdx === idx ? 'is-focused' : ''}"
              onclick="window.TUHHWelcomeTV.setTab('${t.id}', ${idx})">
              ${t.label}
            </button>
          `).join('')}
        </div>
        <div class="tv-dock-right">
          <div class="tv-remote-hint">
            <span class="tv-kbd">◀ ▶</span> Switch Screens
            <span class="tv-kbd">OK</span> Select
            <span class="tv-kbd">Back</span> Sleep
          </div>
          <div>${esc(state.brandSettings.website_url ? state.brandSettings.website_url.replace(/^https?:\/\//, '') : 'uniquehavenhomesstay.com')}</div>
        </div>
      </footer>
    `;

    updateScreensaverLayer(prop, bk, cfg, activePhoto);
  }

  function updateClock() {
    const { now } = getIstParts();
    const cfg = getEffectiveConfig();
    const timeStr = now.toLocaleTimeString('en-US', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit',
      hour12: cfg.clockFormat !== '24'
    });
    const dateStr = now.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
    const cEl = document.getElementById('tvClockTime');
    const dEl = document.getElementById('tvClockDate');
    const ssEl = document.getElementById('tvSsClock');
    if (cEl) cEl.textContent = timeStr;
    if (dEl) dEl.textContent = dateStr;
    if (ssEl) ssEl.textContent = timeStr;
  }

  function resetIdleTimer() {
    state.lastActivityAt = Date.now();
    if (state.isAsleep || state.dreamMode) {
      state.isAsleep = false;
      state.dreamMode = false;
      const ssEl = document.getElementById('tvScreensaver');
      if (ssEl) ssEl.classList.remove('active');
    }
    if (state.idleTimer) clearTimeout(state.idleTimer);
    const cfg = getEffectiveConfig();
    if (!getTvBool(cfg, 'showScreensaver', true)) return;
    const mins = Math.max(5, Number(cfg.screensaverMins || 30));
    state.idleTimer = setTimeout(function () {
      state.isAsleep = true;
      const ssEl = document.getElementById('tvScreensaver');
      if (ssEl) ssEl.classList.add('active');
    }, mins * 60 * 1000);
  }

  function handleRemoteKey(e) {
    resetIdleTimer();
    const cfg = getEffectiveConfig();
    if (isOfficeReceptionTv()) {
      const officeIds = ['turnovers', 'properties', 'wifi', 'qrs'];
      const curIdx = Math.max(0, officeIds.indexOf(state.officeTab));
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        state.officeTab = officeIds[(curIdx + 1) % officeIds.length];
        render();
        return;
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        state.officeTab = officeIds[(curIdx - 1 + officeIds.length) % officeIds.length];
        render();
        return;
      }
    }
    const tabIds = getVisibleTabs(cfg).map(t => t.id);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      state.focusedTabIdx = (state.focusedTabIdx + 1) % tabIds.length;
      state.activeTab = tabIds[state.focusedTabIdx];
      render();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      state.focusedTabIdx = (state.focusedTabIdx - 1 + tabIds.length) % tabIds.length;
      state.activeTab = tabIds[state.focusedTabIdx];
      render();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      state.activeTab = tabIds[state.focusedTabIdx] || 'welcome';
      render();
    } else if (e.key === 'Escape' || e.key === 'Backspace') {
      state.isAsleep = !state.isAsleep;
      const ssEl = document.getElementById('tvScreensaver');
      if (ssEl) ssEl.classList.toggle('active', state.isAsleep);
    }
  }

  function updateSlideVisualsOnly() {
    if (!state.roomId || state.isAsleep || computeDisplayMode() === 'reception') return;
    const photos = getPropertyPhotos();
    if (!photos.length) return;
    const activePhoto = photos[state.slideIndex % photos.length] || photos[0];
    const slideEl = document.getElementById('tvSlidePhoto');
    const bgEl = document.getElementById('tvFullphotoBg');
    if (slideEl) slideEl.style.backgroundImage = `url("${activePhoto}")`;
    if (bgEl) bgEl.style.backgroundImage = `url("${activePhoto}")`;
    const dots = document.querySelectorAll('.tv-slide-dot');
    const activeDot = state.slideIndex % Math.min(photos.length, 6);
    dots.forEach((d, idx) => d.classList.toggle('active', idx === activeDot));
  }

  async function boot() {
    initSupabase();
    state.deviceCode = getOrCreateDeviceCode();

    const params = new URLSearchParams(window.location.search);
    if (params.get('room')) state.roomId = params.get('room').trim();
    if (params.get('mode')) state.modeOverride = params.get('mode').trim().toLowerCase();
    if (params.get('preview')) state.previewOverride = params.get('preview').trim().toLowerCase();
    if (params.get('theme')) state.settings.theme = params.get('theme').trim().toLowerCase();
    if (params.get('layout')) state.settings.layout = params.get('layout').trim().toLowerCase();
    if (params.get('screensaver') === '1' || params.get('dream') === '1') {
      state.dreamMode = true;
      state.isAsleep = true;
    }

    const watchdog = setTimeout(function () {
      if (!state.lastRenderSig) {
        restoreSnapshot();
        render();
      }
    }, 6500);

    await Promise.all([loadLiveData(), fetchWeather(false)]);
    clearTimeout(watchdog);
    if (!state.lastRenderSig) {
      render();
    }

    if (!state.roomId && state.modeOverride !== 'reception') {
      state.pairStatusTimer = setInterval(loadLiveData, 4000);
    }
    state.refreshTimer = setInterval(loadLiveData, 45000);
    state.clockTimer = setInterval(updateClock, 15000);
    state.slideTimer = setInterval(() => {
      state.slideIndex = (state.slideIndex + 1) % 12;
      updateSlideVisualsOnly();
    }, 6500);
    setInterval(() => fetchWeather(true), 20 * 60 * 1000);

    window.addEventListener('keydown', handleRemoteKey);
    ['mousemove', 'mousedown', 'touchstart'].forEach(ev => window.addEventListener(ev, resetIdleTimer, { passive: true }));
    if (!state.dreamMode) {
      resetIdleTimer();
    } else {
      render();
    }
  }

  window.TUHHWelcomeTV = {
    setTab(id, idx) {
      resetIdleTimer();
      state.activeTab = id;
      state.focusedTabIdx = idx;
      render();
    },
    setOfficeTab(id) {
      if (!isOfficeReceptionTv()) return;
      resetIdleTimer();
      state.officeTab = id;
      render();
    },
    selectOfficeRoom(roomId) {
      if (!isOfficeReceptionTv()) return;
      resetIdleTimer();
      state.officeSelectedRoomId = roomId;
      render();
    },
    setPreview(mode) {
      resetIdleTimer();
      if (mode === 'reception' && !isOfficeReceptionTv()) return;
      state.previewOverride = mode;
      render();
    },
    wake() { resetIdleTimer(); },
    reload() { return loadLiveData(); }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
