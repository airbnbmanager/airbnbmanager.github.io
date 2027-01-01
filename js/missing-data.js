// Missing Data Bookings — aaj se future tak, all properties (v736)
// Kaun si booking me kya missing hai: mobile, guest naam, guests, amount, ID.
// Calendar blocks (Offline-Blocked) default me nahi dikhte — wo guest booking nahi hain.
(function () {
  var state = { from: null, filter: 'all', showBlocks: false, rows: [], rooms: {}, loading: false };

  function todayIST() {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    } catch (e) { return new Date().toISOString().slice(0, 10); }
  }
  function esc(s) { return (typeof escapeHtml === 'function') ? escapeHtml(String(s == null ? '' : s)) : String(s == null ? '' : s); }

  // Group / multi-property booking: guest naam aur combined amount group se aata hai.
  // Ek property row me naam code jaisa dikhe ya amount ₹0 ho, lekin group me
  // guest naam maujood hai aur group total sahi hai, to wo missing nahi hai.
  function groupMap() {
    var g = {};
    state.rows.forEach(function (b) {
      var key = String(b.stay_group_id || '');
      if (!key) return;
      if (!g[key]) g[key] = { rows: 0, total: 0, guests: 0, nameOk: false };
      g[key].rows++;
      g[key].total += Number(b.total_amount) || 0;
      g[key].guests += Number(b.guests) || 0;
      if (nameLooksValid(b.guest_name)) g[key].nameOk = true;
    });
    return g;
  }
  function nameLooksValid(raw) {
    var name = String(raw || '').trim();
    if (!name || name.length < 3 || /airbnb/i.test(name)) return false;
    // Sirf bade aksharon wala ek shabd naam hai, code nahi.
    // Code jaisa tab hai jab akshar+ank mile hon ya sirf ank hon.
    if (/^[A-Za-z][A-Za-z .'-]*$/.test(name)) return true;
    if (/^[A-Z0-9]{4,}$/.test(name)) return false;
    return true;
  }
  function missingOf(b, groups) {
    var m = [];
    var digits = String(b.phone || '').replace(/\D/g, '');
    var intl = String(b.phone || '').replace(/[^+0-9]/g,'').charAt(0) === '+' && digits.length >= 8 && digits.length <= 15;
    if (!intl && (!b.phone || String(b.phone).indexOf('*') >= 0 || digits.length < 10)) m.push('mobile');
    var grp = groups && b.stay_group_id ? groups[String(b.stay_group_id)] : null;
    var isGroup = !!(grp && grp.rows > 1);
    if (!nameLooksValid(b.guest_name) && !(isGroup && grp.nameOk)) m.push('name');
    if (!b.guests && !(isGroup && grp.guests > 0)) m.push('guests');
    if (!Number(b.total_amount) && !(isGroup && grp.total > 0)) m.push('amount');
    if (!b.id_proof_photo_path && !b.id_proof_photo_paths && !b.id_proof_front_paths) m.push('id');
    return m;
  }
  var LABELS = { mobile: 'Mobile missing/galat', name: 'Guest naam adhoora', guests: 'Guests khali', amount: 'Amount ₹0', id: 'ID missing' };

  function mobileStatus(b) {
    var raw = String(b.phone || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim();
    var digits = raw.replace(/\D/g, '');
    if (!raw || !digits) return 'missing';
    if (raw.indexOf('*') >= 0) return 'wrong';
    if (raw.charAt(0) === '+' && digits.length >= 8 && digits.length <= 15) return 'filled';
    if (digits.length === 10) return 'filled';
    if (digits.length === 12 && digits.indexOf('91') === 0) return 'filled';
    if (digits.length === 11 && digits.indexOf('0') === 0) return 'filled';
    return 'wrong';
  }
  function maskedMobile(b) {
    var digits = String(b.phone || '').replace(/\D/g, '');
    if (!digits) return 'Mobile nahi hai';
    return '•••• ' + digits.slice(-4);
  }
  var MOBILE_BADGE = {
    filled: { label: 'Mobile Filled', bg: '#FFF3D6', fg: '#7A5A00', bd: '#E5C766' },
    missing: { label: 'Mobile Missing', bg: '#FDF0EC', fg: '#9C2B2B', bd: '#F0C9C0' },
    wrong: { label: 'Mobile Wrong / Masked', bg: '#FFF4E5', fg: '#9A5B00', bd: '#F0D9B5' }
  };

  function sourceOf(b) {
    var mode = String(b.booking_mode || '');
    if (/airbnb/i.test(mode)) return 'Airbnb';
    if (/blocked/i.test(mode)) return 'Calendar Block';
    return 'Direct / Offline';
  }

  async function load() {
    state.loading = true; paint();
    try {
      var q = window.sb.from('guest_register')
        .select('booking_id,guest_name,phone,room_id,check_in,check_out,guests,total_amount,booking_mode,booked_by,stay_group_id,id_proof_photo_path,id_proof_photo_paths,id_proof_front_paths,is_cancelled')
        .gte('check_out', state.from)
        .order('check_in', { ascending: true })
        .limit(1000);
      var res = await q;
      if (res.error) throw res.error;
      state.rows = (res.data || []).filter(function (b) { return !b.is_cancelled; });
      try {
        var rr = await window.sb.from('rooms').select('room_id,nickname,property_name');
        state.rooms = {};
        (rr.data || []).forEach(function (r) { state.rooms[r.room_id] = r.nickname || r.property_name || r.room_id; });
      } catch (e) {}
    } catch (e) {
      state.rows = [];
      if (window.fsn) fsn.error('Load Error', e.message || 'Data load nahi hua');
    }
    state.loading = false; paint();
  }

  function visible() {
    var groups = groupMap();
    return state.rows.map(function (b) { return { b: b, m: missingOf(b, groups), ms: mobileStatus(b) }; })
      .filter(function (x) {
        if (!state.showBlocks && /blocked/i.test(String(x.b.booking_mode || ''))) return false;
        if (state.filter === 'all') return true;
        return x.ms === state.filter;
      });
  }
  function counts() {
    var c = { total: 0, core: 0, all: 0, mobile: 0, name: 0, guests: 0, amount: 0, id: 0, filled: 0, missing: 0, wrong: 0 };
    var groups = groupMap();
    state.rows.forEach(function (b) {
      if (/blocked/i.test(String(b.booking_mode || ''))) return;
      c.total++;
      c[mobileStatus(b)]++;
      var m = missingOf(b, groups);
      if (m.some(function (k) { return k !== 'id'; })) c.core++;
      if (m.length) c.all++;
      m.forEach(function (k) { c[k]++; });
    });
    return c;
  }

  function chip(key, label, n) {
    var active = state.filter === key;
    return '<button onclick="window._mdSetFilter(\'' + key + '\')" style="padding:7px 13px;border-radius:999px;border:1px solid ' +
      (active ? '#4A1228' : '#E5D5B8') + ';background:' + (active ? '#4A1228' : '#FFFDF7') + ';color:' + (active ? '#F5D98B' : '#4A1228') +
      ';font-weight:700;font-size:12.5px;cursor:pointer;white-space:nowrap;">' + label + ' · ' + n + '</button>';
  }

  function paint() {
    var c = counts();
    var list = visible();
    var cards = list.map(function (x) {
      var b = x.b;
      var mb = MOBILE_BADGE[x.ms];
      var mobileBadge = '<span style="background:' + mb.bg + ';color:' + mb.fg + ';border:1px solid ' + mb.bd + ';padding:2px 9px;border-radius:999px;font-size:11.5px;font-weight:800;">' + mb.label + ' · ' + esc(maskedMobile(b)) + '</span>';
      var badges = mobileBadge + ' ' + x.m.filter(function (k) { return k !== 'mobile'; }).map(function (k) {
        return '<span style="background:#FDF0EC;color:#9C2B2B;border:1px solid #F0C9C0;padding:2px 9px;border-radius:999px;font-size:11.5px;font-weight:700;">' + LABELS[k] + '</span>';
      }).join(' ');
      return '<div style="background:#FFFDF7;border:1px solid #EDE0C8;border-left:4px solid #C9A227;border-radius:12px;padding:13px 15px;margin-bottom:10px;">' +
        '<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start;">' +
          '<div><div style="font-weight:800;color:#4A1228;font-size:15px;">' + esc(b.guest_name || '(naam khali)') + '</div>' +
          '<div style="color:#6B5B4F;font-size:12.5px;margin-top:2px;">' + esc(state.rooms[b.room_id] || b.room_id) + ' · ' + esc(b.check_in) + ' → ' + esc(b.check_out) + ' · ' + sourceOf(b) + '</div></div>' +
          '<button onclick="window._mdEdit(\'' + esc(b.booking_id) + '\')" style="background:#4A1228;color:#F5D98B;border:none;padding:8px 16px;border-radius:9px;font-weight:800;font-size:13px;cursor:pointer;">Edit / Bharo</button>' +
        '</div>' +
        '<div style="margin-top:9px;display:flex;gap:6px;flex-wrap:wrap;">' + badges + '</div>' +
      '</div>';
    }).join('');

    var html =
      '<div style="max-width:980px;margin:0 auto;padding:4px 2px 90px;">' +
      '<div style="background:linear-gradient(135deg,#4A1228,#6B1F3D);color:#FFF7E6;border-radius:16px;padding:18px 20px;border-bottom:4px solid #C9A227;">' +
        '<div style="font-size:20px;font-weight:900;">Missing Data Bookings</div>' +
        '<div style="font-size:13px;opacity:.92;margin-top:3px;">Saari properties · aaj se future tak ki bookings me kya missing hai. Calendar blocks isme nahi aate.</div>' +
        '<div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:12px;font-size:13px;">' +
           '<span>Total bookings: <b>' + c.total + '</b></span><span>Mobile Filled: <b>' + c.filled + '</b></span><span>Mobile Missing: <b>' + c.missing + '</b></span><span>Mobile Wrong: <b>' + c.wrong + '</b></span>' +
        '</div></div>' +

      '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:14px 0 10px;">' +
        '<label style="font-size:13px;font-weight:700;color:#4A1228;">Check-out is date se aage: ' +
        '<input type="date" value="' + state.from + '" onchange="window._mdSetFrom(this.value)" style="padding:7px 10px;border:1px solid #E5D5B8;border-radius:9px;font-weight:700;color:#4A1228;"></label>' +
        '<label style="font-size:13px;font-weight:600;color:#6B5B4F;"><input type="checkbox" ' + (state.showBlocks ? 'checked' : '') + ' onchange="window._mdBlocks(this.checked)"> Calendar blocks bhi dikhao</label>' +
        '<button onclick="navigate(\'airbnb-sync\')" style="margin-left:auto;background:#FFF3D6;color:#4A1228;border:1px solid #C9A227;padding:8px 14px;border-radius:9px;font-weight:800;font-size:12.5px;cursor:pointer;">Airbnb Auto-fill / Sync</button>' +
      '</div>' +

      '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:14px;">' +
        chip('all', 'All', c.total) + chip('missing', 'Mobile Missing', c.missing) + chip('wrong', 'Mobile Wrong', c.wrong) + chip('filled', 'Mobile Filled', c.filled) +
      '</div>' +

      '<div style="font-size:12.5px;color:#6B5B4F;margin-bottom:12px;">Airbnb booking ka naam/guests/amount Gmail confirmation email se har 15 minute me auto-fill hota hai. Mobile Airbnb email me nahi hota — wo guest se lekar Edit me bharna padega. ID aam taur par check-in par aati hai, isliye future booking me ID missing normal hai.</div>' +

      (state.loading ? '<div style="text-align:center;padding:40px;color:#6B5B4F;font-weight:700;">Load ho raha hai…</div>'
        : (cards || '<div style="text-align:center;padding:40px;background:#FFFDF7;border:1px solid #EDE0C8;border-radius:14px;color:#4A1228;font-weight:800;">Is filter me koi booking nahi hai.</div>')) +
      '</div>';

    if (typeof renderShell === 'function') renderShell(html, 'missing-data');
  }

  window._mdSetFilter = function (f) { state.filter = f; paint(); };
  window._mdSetFrom = function (d) { if (d) { state.from = d; load(); } };
  window._mdBlocks = function (v) { state.showBlocks = !!v; paint(); };
  window._mdEdit = function (id) {
    if (typeof window.editBooking === 'function') window.editBooking(id);
    else if (typeof editBooking === 'function') editBooking(id);
    else navigate('bookings');
  };

  window.renderMissingDataBookings = function () {
    if (!state.from) state.from = todayIST();
    paint();
    load();
  };
})();
