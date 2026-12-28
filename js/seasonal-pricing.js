/* ══════════════════════════════════════════════════════════════════
   THE UNIQUE HAVEN HOMES — DYNAMIC DATE-RANGE & GUEST PRICING ENGINE
   Synchronizes Date-Range % adjustments, Extra Guest Surcharges
   (>2 guests for 1BHK, >6 guests for all 2/3/4/5/6BHK @ ₹700/guest/nt
   default or seasonal override), and Refundable Deposit policies
   between Website (book.html, property-engine.js, price-sync.js)
   and CRM (Properties, rate-manager.html, smart-bookings.js).
   ══════════════════════════════════════════════════════════════════ */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.UHH_SEASONAL = factory();
  }
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  const RULES_STORAGE_KEY = 'tuhh_pricing_rules_cache_v1';
  const GW_BASE = (typeof window !== 'undefined' && window.TUHH_WA_GATEWAY)
    ? String(window.TUHH_WA_GATEWAY).replace(/\/+$/, '')
    : 'https://tuhh-gw.103-169-176-42.sslip.io';

  // ── Baseline Master Rates Reference
  const BASELINE_RATES = {
    'GOM-101': { id: 'GOM-101', slug: 'redrose-palace',           name: 'RedRose Palace',           base: 6240, airbnb: 7363, guests: 10 },
    'GOM-102': { id: 'GOM-102', slug: 'black-beauty',             name: 'Black Beauty',             base: 6240, airbnb: 7363, guests: 10 },
    'GOM-201': { id: 'GOM-201', slug: 'the-dark-blue',            name: 'The Dark Blue',            base: 6240, airbnb: 7363, guests: 10 },
    'GOM-202': { id: 'GOM-202', slug: 'the-brown',                name: 'The Brown',                base: 6240, airbnb: 7363, guests: 10 },
    'GOM-301': { id: 'GOM-301', slug: 'the-light-green',          name: 'The Light Green',          base: 6240, airbnb: 7363, guests: 10 },
    'GOM-302': { id: 'GOM-302', slug: 'the-unique',               name: 'The Unique',               base: 7560, airbnb: 8921, guests: 10 },
    'GOM-401': { id: 'GOM-401', slug: 'the-nawabi-stay',          name: 'The Nawabi Stay',          base: 6240, airbnb: 7363, guests: 10 },
    'GOM-402': { id: 'GOM-402', slug: 'the-tehzeeb-nest',         name: 'The Tehzeeb Nest',         base: 6240, airbnb: 7363, guests: 10 },
    'GOM-501': { id: 'GOM-501', slug: 'starlight-blue-penthouse', name: 'Starlight Blue Penthouse', base: 8280, airbnb: 9770, guests: 10 },
    'LUL-101': { id: 'LUL-101', slug: 'the-luxe-haven',           name: 'The Luxe Haven',           base: 3180, airbnb: 3752, guests: 3 },
    'LUL-402': { id: 'LUL-402', slug: 'celebrity-garden',         name: 'Celebrity Garden',         base: 13800, airbnb: 16284, guests: 16 },
    'VIL-101': { id: 'VIL-101', slug: 'gomti-grand-villa',        name: 'Gomti Grand Villa',        base: 15360, airbnb: 18125, guests: 14 },
    'VIL-102': { id: 'VIL-102', slug: 'royal-white-house',        name: 'Royal White House',        base: 16560, airbnb: 19541, guests: 18 },
    'VIL-103': { id: 'VIL-103', slug: 'the-pink-house',           name: 'The Pink House',           base: 12420, airbnb: 14656, guests: 14 },
    'VIL-104': { id: 'VIL-104', slug: 'the-green-house',          name: 'The Green House',          base: 7560, airbnb: 8921, guests: 10 },
    'VIL-105': { id: 'VIL-105', slug: 'the-yellow-house',         name: 'The Yellow House',         base: 7560, airbnb: 8921, guests: 10 },
    'VIL-106': { id: 'VIL-106', slug: 'green-forest',             name: 'Green Forest',             base: 6240, airbnb: 7363, guests: 8 },
    'VIL-107': { id: 'VIL-107', slug: 'the-velvet-house',         name: 'The Velvet House',         base: 6240, airbnb: 7363, guests: 8 },
    'VIL-108': { id: 'VIL-108', slug: 'pink-paradise',            name: 'Pink Paradise',            base: 6240, airbnb: 7363, guests: 8 },
    'VIL-110': { id: 'VIL-110', slug: 'spacious-royal-villa',     name: 'The Spacious Royal Villa', base: 7800, airbnb: 9204, guests: 10 }
  };

  const DEFAULT_CONFIG = {
    extraGuestDefaultRate: 700,
    oneBhkIncludedGuests: 2,
    multiBhkIncludedGuests: 6,
    staySecurityDeposit: 2000,
    partySecurityDeposit: 5000,
    rules: [],
    updated_at: null
  };

  let _config = loadCachedConfig();
  let _syncPromise = null;

  function loadCachedConfig() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(RULES_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            return Object.assign({}, DEFAULT_CONFIG, parsed, {
              rules: Array.isArray(parsed.rules) ? parsed.rules : []
            });
          }
        }
      }
    } catch (e) {}
    return Object.assign({}, DEFAULT_CONFIG, { rules: [] });
  }

  function persistCachedConfig(cfg) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(cfg));
      }
    } catch (e) {}
  }

  function setRulesConfig(nextCfg) {
    if (!nextCfg || typeof nextCfg !== 'object') return _config;
    _config = Object.assign({}, DEFAULT_CONFIG, nextCfg, {
      rules: Array.isArray(nextCfg.rules) ? nextCfg.rules : []
    });
    persistCachedConfig(_config);
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      try {
        window.dispatchEvent(new CustomEvent('tuhh-pricing-rules-loaded', { detail: _config }));
      } catch (e) {}
    }
    return _config;
  }

  async function syncFromServer(force) {
    if (_syncPromise && !force) return _syncPromise;
    _syncPromise = (async () => {
      try {
        const res = await fetch(`${GW_BASE}/api/public/pricing-rules`, { mode: 'cors', cache: 'no-store' });
        if (res.ok) {
          const d = await res.json();
          if (d && d.ok) {
            return setRulesConfig(d);
          }
        }
      } catch (e) {}
      return _config;
    })();
    return _syncPromise;
  }

  if (typeof window !== 'undefined') {
    setTimeout(() => { syncFromServer(false); }, 30);
    window.addEventListener('storage', (ev) => {
      if (ev.key === RULES_STORAGE_KEY && ev.newValue) {
        try {
          setRulesConfig(JSON.parse(ev.newValue));
        } catch (e) {}
      }
    });
  }

  // Helper: Round nicely to nearest 50
  function roundTo50(num) {
    return Math.round(num / 50) * 50;
  }

  function normRoomKey(rid) {
    const clean = String(rid || '').replace(/[\s\-_]/g, '').toUpperCase();
    if (!clean) return '';
    if (/^(FLAT)?(101|102|201|202|301|302|401|402|501|502)$/.test(clean)) return 'GOM' + clean.replace(/^FLAT/, '');
    return clean;
  }

  function clusterOfRoom(roomId) {
    const k = normRoomKey(roomId);
    if (k.startsWith('GOM') || k === 'FLAT402' || k === 'FLAT502') return 'vikalp';
    if (['VIL103', 'VIL104', 'VIL105'].includes(k)) return 'vishesh';
    if (['VIL106', 'VIL107', 'VIL108', 'LUL101', 'LUL402'].includes(k)) return 'lulu';
    return 'villas';
  }

  function isOneBhkRoom(optsOrId, roomTypeOpt) {
    const rid = (typeof optsOrId === 'object' && optsOrId) ? (optsOrId.roomId || optsOrId.id || '') : (optsOrId || '');
    const rType = (typeof optsOrId === 'object' && optsOrId) ? (optsOrId.roomType || optsOrId.type || roomTypeOpt || '') : (roomTypeOpt || '');
    const beds = (typeof optsOrId === 'object' && optsOrId) ? Number(optsOrId.bedrooms || 0) : 0;
    const norm = normRoomKey(rid);
    if (norm === 'LUL101' || String(rid).toLowerCase().includes('luxe-haven')) return true;
    if (beds === 1) return true;
    return /\b1\s*bhk\b/i.test(String(rType));
  }

  function getIncludedGuests(opts) {
    return isOneBhkRoom(opts)
      ? Math.max(1, Number(_config.oneBhkIncludedGuests || 2))
      : Math.max(1, Number(_config.multiBhkIncludedGuests || 6));
  }

  function ruleMatchesRoom(rule, roomId) {
    const targets = Array.isArray(rule && rule.roomIds) ? rule.roomIds : ['ALL'];
    if (!targets.length || targets.includes('ALL')) return true;
    if (!roomId) return targets.includes('ALL');
    const rk = normRoomKey(roomId);
    const cl = clusterOfRoom(roomId);
    return targets.some(t => {
      const c = String(t || '').trim();
      if (!c) return false;
      if (c === 'CLUSTER:' + cl) return true;
      return normRoomKey(c) === rk || c.toUpperCase() === String(roomId).toUpperCase();
    });
  }

  function getRuleForDate(dateInput, roomId) {
    if (!dateInput) return null;
    let dIso = '';
    if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateInput)) {
      dIso = dateInput.slice(0, 10);
    } else {
      const d = (dateInput instanceof Date) ? dateInput : new Date(dateInput);
      if (isNaN(d.getTime())) return null;
      dIso = d.toISOString().slice(0, 10);
    }
    const active = (_config.rules || []).filter(r => r && r.active !== false);
    let matched = null;
    for (const r of active) {
      if (r.startDate && r.endDate && dIso >= r.startDate && dIso <= r.endDate && ruleMatchesRoom(r, roomId)) {
        matched = r;
      }
    }
    return matched;
  }

  // ── Calculate Night-by-Night Room Tariff + Extra Guest Surcharge
  function calculateStayPricing(baseRate, checkInStr, checkOutStr, opts) {
    const o = (opts && typeof opts === 'object') ? opts : {};
    const fallbackRate = Number(baseRate) || 4500;
    const roomId = o.roomId || '';
    const includedGuests = getIncludedGuests(o);
    const guests = Math.max(1, Number(o.guests || includedGuests));
    const extraGuests = Math.max(0, guests - includedGuests);
    const defaultExtraRate = Math.max(0, Number(_config.extraGuestDefaultRate != null ? _config.extraGuestDefaultRate : 700));

    if (!checkInStr || !checkOutStr) {
      const extraCharge = extraGuests * defaultExtraRate;
      const total = fallbackRate + extraCharge;
      const gstRate = total <= 7500 ? 5 : 18;
      const gstAmount = Math.round(total * (gstRate / 100));
      return {
        totalBase: total,
        roomBaseTotal: fallbackRate,
        extraGuestTotal: extraCharge,
        extraGuests,
        extraGuestRateUsed: defaultExtraRate,
        includedGuests,
        isOneBhk: isOneBhkRoom(o),
        effectiveRoomRate: fallbackRate,
        effectiveNightlyRate: total,
        nights: 1,
        gstRate,
        gstAmount,
        grossTotal: total + gstAmount,
        appliedRuleLabels: [],
        nightDetails: []
      };
    }

    const start = new Date(checkInStr + (checkInStr.length === 10 ? 'T12:00:00Z' : ''));
    const end = new Date(checkOutStr + (checkOutStr.length === 10 ? 'T12:00:00Z' : ''));
    const msPerDay = 86400000;
    const rawNights = Math.round((end - start) / msPerDay);
    const nights = Math.max(rawNights, 1);

    let roomBaseTotal = 0;
    let extraGuestTotal = 0;
    let lastExtraRate = defaultExtraRate;
    const nightDetails = [];
    const ruleLabelsSet = new Set();

    const curr = new Date(start.getTime());
    for (let i = 0; i < nights; i++) {
      const dateIso = curr.toISOString().slice(0, 10);
      const matchedRule = getRuleForDate(dateIso, roomId);
      const pct = matchedRule ? (Number(matchedRule.pctChange) || 0) : 0;
      const nightExtraRate = (matchedRule && matchedRule.extraGuestRate !== '' && matchedRule.extraGuestRate !== null && matchedRule.extraGuestRate !== undefined && !isNaN(Number(matchedRule.extraGuestRate)))
        ? Math.max(0, Number(matchedRule.extraGuestRate))
        : defaultExtraRate;

      const roomNightRate = pct !== 0 ? roundTo50(fallbackRate * (1 + pct / 100)) : fallbackRate;
      const nightExtraTotal = extraGuests * nightExtraRate;
      if (matchedRule && matchedRule.label) ruleLabelsSet.add(matchedRule.label);

      roomBaseTotal += roomNightRate;
      extraGuestTotal += nightExtraTotal;
      lastExtraRate = nightExtraRate;
      nightDetails.push({
        date: dateIso,
        roomRate: roomNightRate,
        extraGuests,
        extraGuestRate: nightExtraRate,
        extraGuestCharge: nightExtraTotal,
        rate: roomNightRate + nightExtraTotal,
        surgePct: pct,
        label: (matchedRule && matchedRule.label) || 'Standard'
      });
      curr.setUTCDate(curr.getUTCDate() + 1);
    }

    const totalBase = roomBaseTotal + extraGuestTotal;
    const effectiveRoomRate = Math.round(roomBaseTotal / nights);
    const effectiveNightlyRate = Math.round(totalBase / nights);
    const gstRate = effectiveNightlyRate <= 7500 ? 5 : 18;
    const gstAmount = Math.round(totalBase * (gstRate / 100));
    const grossTotal = totalBase + gstAmount;

    return {
      totalBase,
      roomBaseTotal,
      extraGuestTotal,
      extraGuests,
      extraGuestRateUsed: nights > 0 && extraGuests > 0 ? Math.round(extraGuestTotal / (nights * extraGuests)) : lastExtraRate,
      includedGuests,
      isOneBhk: isOneBhkRoom(o),
      effectiveRoomRate,
      effectiveNightlyRate,
      nights,
      gstRate,
      gstAmount,
      grossTotal,
      appliedRuleLabels: Array.from(ruleLabelsSet),
      nightDetails
    };
  }

  function getSecurityDeposit(purposeStr) {
    const p = String(purposeStr || '').toLowerCase();
    const isParty = /(party|celebrat|birthday|bachelor|anniversary|wedding|function|event|gathering)/i.test(p);
    return isParty
      ? Number(_config.partySecurityDeposit != null ? _config.partySecurityDeposit : 5000)
      : Number(_config.staySecurityDeposit != null ? _config.staySecurityDeposit : 2000);
  }

  function getSurgedRate(baseRate, dateOrMonth, roomId) {
    const rate = Number(baseRate) || 4500;
    if (typeof dateOrMonth === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateOrMonth)) {
      const r = getRuleForDate(dateOrMonth, roomId);
      if (r && Number(r.pctChange)) return roundTo50(rate * (1 + Number(r.pctChange) / 100));
    }
    return rate;
  }

  function getActiveSeason(now = new Date(), roomId = '') {
    const iso = now.toISOString().slice(0, 10);
    const matched = getRuleForDate(iso, roomId);
    if (matched) {
      const pct = Number(matched.pctChange || 0);
      return {
        month: now.getMonth() + 1,
        monthName: matched.label || 'Seasonal Rule',
        surgePercent: pct,
        multiplier: 1 + pct / 100,
        badge: `${matched.label || 'Custom Rate'} (${pct >= 0 ? '+' : ''}${pct}%)`,
        status: 'active'
      };
    }
    return {
      month: now.getMonth() + 1,
      monthName: now.toLocaleString('en-US', { month: 'long' }),
      surgePercent: 0,
      multiplier: 1.0,
      badge: 'Standard Rates Active',
      status: 'standard'
    };
  }

  return {
    BASELINE_RATES,
    DEFAULT_CONFIG,
    getConfig: () => Object.assign({}, _config),
    setRulesConfig,
    syncFromServer,
    isOneBhkRoom,
    getIncludedGuests,
    getSecurityDeposit,
    roundTo50,
    getRuleForDate,
    calculateStayPricing,
    getSurgedRate,
    getActiveSeason
  };
});
