(function () {
  'use strict';

  var WA_NUMBER = '919194109911';
  var GATEWAY_DEFAULT = 'https://tuhh-gw.103-169-176-42.sslip.io';
  var DRAFT_KEY = 'tuhh_wa_lead_draft';

  var PROPERTIES = [
    { id: 'VIL-101', name: 'Gomti Grand Villa', type: '4BHK Villa', slug: 'gomti-grand-villa' },
    { id: 'VIL-102', name: 'Royal White House', type: '4BHK Villa', slug: 'royal-white-house' },
    { id: 'VIL-103', name: 'The Pink House', type: '6BHK Villa', slug: 'the-pink-house' },
    { id: 'VIL-104', name: 'The Green House', type: '3BHK Villa', slug: 'the-green-house' },
    { id: 'VIL-105', name: 'The Yellow House', type: '3BHK Villa', slug: 'the-yellow-house' },
    { id: 'VIL-106', name: 'Green Forest Villa', type: '4BHK Villa', slug: 'green-forest' },
    { id: 'VIL-107', name: 'The Velvet House', type: '3BHK Bungalow', slug: 'the-velvet-house' },
    { id: 'VIL-108', name: 'Pink Paradise', type: '3BHK Villa', slug: 'pink-paradise' },
    { id: 'VIL-110', name: 'The Spacious Royal Villa', type: '3BHK Villa', slug: 'spacious-royal-villa' },
    { id: 'LUL-101', name: 'The Luxe Haven', type: '1BHK Studio', slug: 'the-luxe-haven' },
    { id: 'LUL-402', name: 'Celebrity Garden Villa', type: '3BHK Villa', slug: 'celebrity-garden' },
    { id: 'GOM-101', name: 'RedRose Palace', type: '3BHK Flat', slug: 'redrose-palace' },
    { id: 'GOM-102', name: 'Black Beauty', type: '3BHK Flat', slug: 'black-beauty' },
    { id: 'GOM-201', name: 'The Dark Blue', type: '3BHK Flat', slug: 'the-dark-blue' },
    { id: 'GOM-202', name: 'The Brown', type: '3BHK Flat', slug: 'the-brown' },
    { id: 'GOM-301', name: 'The Light Green', type: '3BHK Flat', slug: 'the-light-green' },
    { id: 'GOM-302', name: 'The Unique', type: '3BHK Flat', slug: 'the-unique' },
    { id: 'GOM-401', name: 'The Nawabi Stay', type: '3BHK Penthouse', slug: 'the-nawabi-stay' },
    { id: 'GOM-402', name: 'The Tehzeeb Nest', type: '3BHK Flat', slug: 'the-tehzeeb-nest' },
    { id: 'GOM-501', name: 'Starlight Blue Penthouse', type: '4BHK Penthouse', slug: 'starlight-blue-penthouse' },
    { id: 'GOM-502', name: 'Sukoon Stay', type: '3BHK Penthouse', slug: 'sukoon-stay' }
  ];

  function getGatewayUrl() {
    try {
      var saved = localStorage.getItem('uhh_wa_gateway_url');
      if (saved && !saved.includes('wa.uniquehavenhomesstay.com')) return saved.replace(/\/+$/, '');
    } catch (e) {}
    return GATEWAY_DEFAULT;
  }

  function detectPropertyFromPage() {
    var bookSel = document.getElementById('propSelect');
    if (bookSel && bookSel.value) return bookSel.value;
    var pUrl = new URLSearchParams(window.location.search).get('property') || new URLSearchParams(window.location.search).get('p');
    if (pUrl) {
      var low = pUrl.toLowerCase();
      var byParam = PROPERTIES.find(function (p) { return p.id.toLowerCase() === low || p.slug === low; });
      if (byParam) return byParam.id;
    }
    var pathSlug = (window.location.pathname || '').split('/').pop().replace(/\.html$/i, '').toLowerCase();
    var hit = PROPERTIES.find(function (p) { return p.slug === pathSlug; });
    if (hit) return hit.id;
    if (pathSlug === 'starlight-blue') return 'GOM-501';
    return '';
  }

  function readDraft() {
    try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}') || {}; } catch (e) { return {}; }
  }

  function saveDraft(obj) {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(obj || {})); } catch (e) {}
  }

  function esc(str) {
    return String(str || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function ensureModalDom() {
    var existing = document.getElementById('tuhhWacOverlay');
    if (existing) return existing;

    var today = new Date().toISOString().slice(0, 10);
    var optsHtml = '<option value="">Help me choose best stay (Gomti Nagar / Indira Nagar / Lulu Mall)</option>' +
      PROPERTIES.map(function (p) {
        return '<option value="' + esc(p.id) + '">' + esc(p.name) + ' (' + esc(p.type) + ')</option>';
      }).join('');

    var wrap = document.createElement('div');
    wrap.id = 'tuhhWacOverlay';
    wrap.className = 'tuhh-wac-overlay';
    wrap.setAttribute('aria-hidden', 'true');
    wrap.innerHTML = '' +
      '<div class="tuhh-wac-card" role="dialog" aria-modal="true" aria-labelledby="tuhhWacTitle">' +
        '<div class="tuhh-wac-head">' +
          '<div class="tuhh-wac-brand">' +
            '<div class="tuhh-wac-avatar">' +
              '<img src="assets/logo-emblem.png" onerror="this.style.display=\'none\'" alt="TUHH" />' +
              '<span class="tuhh-wac-online-dot"></span>' +
            '</div>' +
            '<div>' +
              '<div class="tuhh-wac-brand-name">The Unique Haven Homes</div>' +
              '<div class="tuhh-wac-brand-sub"><span class="tuhh-wac-dot-text"></span> Direct Booking Concierge · Instant Reply</div>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="tuhh-wac-close" id="tuhhWacCloseBtn" aria-label="Close">×</button>' +
          '<div class="tuhh-wac-greet" id="tuhhWacTitle">Hi there <span aria-hidden="true">👋</span></div>' +
          '<div class="tuhh-wac-greet-sub">Share your stay details below so our host team can lock availability &amp; assist you directly on WhatsApp.</div>' +
        '</div>' +

        '<form class="tuhh-wac-body" id="tuhhWacForm" novalidate>' +
          '<div class="tuhh-wac-form-card" id="tuhhWacFormState">' +
            '<div class="tuhh-wac-field">' +
              '<input type="text" id="tuhhWacName" placeholder="Your full name *" autocomplete="name" required />' +
            '</div>' +
            '<div class="tuhh-wac-phone-row">' +
              '<select id="tuhhWacCc" aria-label="Country code">' +
                '<option value="91">+91 🇮🇳</option>' +
                '<option value="1">+1 🇺🇸</option>' +
                '<option value="44">+44 🇬🇧</option>' +
                '<option value="971">+971 🇦🇪</option>' +
                '<option value="61">+61 🇦🇺</option>' +
                '<option value="65">+65 🇸🇬</option>' +
              '</select>' +
              '<input type="tel" id="tuhhWacPhone" placeholder="WhatsApp / Mobile number *" autocomplete="tel" required />' +
            '</div>' +
            '<div class="tuhh-wac-field">' +
              '<select id="tuhhWacProp" aria-label="Property">' + optsHtml + '</select>' +
            '</div>' +
            '<div class="tuhh-wac-grid2">' +
              '<div class="tuhh-wac-field"><label class="tuhh-wac-lbl" for="tuhhWacCi">Check-in</label><input type="date" id="tuhhWacCi" min="' + today + '" /></div>' +
              '<div class="tuhh-wac-field"><label class="tuhh-wac-lbl" for="tuhhWacCo">Check-out</label><input type="date" id="tuhhWacCo" min="' + today + '" /></div>' +
            '</div>' +
            '<div class="tuhh-wac-grid2">' +
              '<div class="tuhh-wac-field"><label class="tuhh-wac-lbl" for="tuhhWacGuests">Guests</label>' +
                '<select id="tuhhWacGuests">' +
                  '<option value="2">2 Guests</option><option value="4" selected>4 Guests</option><option value="6">6 Guests</option>' +
                  '<option value="8">8 Guests</option><option value="10">10 Guests</option><option value="12">12+ Guests</option>' +
                '</select>' +
              '</div>' +
              '<div class="tuhh-wac-field"><label class="tuhh-wac-lbl" for="tuhhWacEmail">Email (Optional)</label><input type="email" id="tuhhWacEmail" placeholder="name@email.com" autocomplete="email" /></div>' +
            '</div>' +
            '<div class="tuhh-wac-err" id="tuhhWacErr"></div>' +
            '<button type="submit" class="tuhh-wac-submit" id="tuhhWacSubmitBtn">Proceed to Booking on WhatsApp →</button>' +
          '</div>' +

          '<div class="tuhh-wac-done" id="tuhhWacDoneState" style="display:none;">' +
            '<div class="tuhh-wac-done-icon">✅</div>' +
            '<div class="tuhh-wac-done-title">Inquiry Sent to Concierge Team!</div>' +
            '<div class="tuhh-wac-done-sub">Our team received your details for quick follow-up. Tap below if WhatsApp did not open automatically.</div>' +
            '<a class="tuhh-wac-submit" id="tuhhWacReopenBtn" href="#" target="_blank" rel="noopener" data-wa-direct="1" style="text-decoration:none;text-align:center;display:flex;align-items:center;justify-content:center;margin-top:12px;">Open WhatsApp Chat Now ↗</a>' +
            '<a class="tuhh-wac-book-alt" id="tuhhWacDirectBookBtn" href="book.html">Complete Instant Booking on Website →</a>' +
            '<button type="button" class="tuhh-wac-reset-link" id="tuhhWacEditAgainBtn">← Edit details</button>' +
          '</div>' +

          '<div class="tuhh-wac-foot">' +
            '<span>Used only to coordinate your stay &amp; booking confirmation.</span>' +
            '<a id="tuhhWacSkipLink" href="https://wa.me/' + WA_NUMBER + '" target="_blank" rel="noopener" data-wa-direct="1">Skip &amp; open WhatsApp directly ↗</a>' +
          '</div>' +
        '</form>' +
      '</div>';

    document.body.appendChild(wrap);

    var close = function () {
      wrap.classList.remove('open');
      wrap.setAttribute('aria-hidden', 'true');
    };
    wrap.querySelector('#tuhhWacCloseBtn').addEventListener('click', close);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && wrap.classList.contains('open')) close(); });

    wrap.querySelector('#tuhhWacEditAgainBtn').addEventListener('click', function () {
      wrap.querySelector('#tuhhWacDoneState').style.display = 'none';
      wrap.querySelector('#tuhhWacFormState').style.display = 'block';
    });

    wrap.querySelector('#tuhhWacCi').addEventListener('change', function () {
      var ciVal = this.value;
      var coEl = wrap.querySelector('#tuhhWacCo');
      if (ciVal && coEl) {
        coEl.min = ciVal;
        if (coEl.value && coEl.value <= ciVal) {
          var nextDay = new Date(ciVal + 'T12:00:00');
          nextDay.setDate(nextDay.getDate() + 1);
          coEl.value = nextDay.toISOString().slice(0, 10);
        }
      }
    });

    wrap.querySelector('#tuhhWacForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var errEl = wrap.querySelector('#tuhhWacErr');
      errEl.textContent = '';

      var name = (wrap.querySelector('#tuhhWacName').value || '').trim();
      var cc = (wrap.querySelector('#tuhhWacCc').value || '91').replace(/\D/g, '') || '91';
      var rawPhone = (wrap.querySelector('#tuhhWacPhone').value || '').replace(/\D/g, '');
      var roomId = (wrap.querySelector('#tuhhWacProp').value || '').trim();
      var checkIn = (wrap.querySelector('#tuhhWacCi').value || '').trim();
      var checkOut = (wrap.querySelector('#tuhhWacCo').value || '').trim();
      var guests = (wrap.querySelector('#tuhhWacGuests').value || '4').trim();
      var email = (wrap.querySelector('#tuhhWacEmail').value || '').trim();

      if (name.length < 2) {
        errEl.textContent = 'Please enter your name so our host knows who to address.';
        wrap.querySelector('#tuhhWacName').focus();
        return;
      }
      if (rawPhone.length < 7) {
        errEl.textContent = 'Please enter a valid WhatsApp / mobile number.';
        wrap.querySelector('#tuhhWacPhone').focus();
        return;
      }

      var propObj = PROPERTIES.find(function (p) { return p.id === roomId; }) || null;
      var propLabel = propObj ? (propObj.name + ' (' + propObj.id + ')') : 'Best available TUHH stay';
      var fullPhone = (rawPhone.length === 10 && cc === '91') ? ('+91 ' + rawPhone) : ('+' + cc + ' ' + rawPhone);

      saveDraft({ name: name, cc: cc, phone: rawPhone, email: email });

      var btn = wrap.querySelector('#tuhhWacSubmitBtn');
      btn.disabled = true;
      btn.textContent = 'Connecting to Concierge...';

      var payload = {
        name: name,
        phone: rawPhone.slice(-10),
        countryCode: cc,
        fullPhone: '+' + cc + rawPhone,
        email: email || undefined,
        roomId: roomId || undefined,
        propertyName: propObj ? propObj.name : undefined,
        checkIn: checkIn || undefined,
        checkOut: checkOut || undefined,
        guests: guests,
        notes: 'Website WhatsApp Concierge' + (email ? (' · ' + email) : '') + (window._tuhhWacSourceNote ? (' · ' + window._tuhhWacSourceNote) : '')
      };

      var gw = getGatewayUrl();
      try {
        fetch(gw + '/api/leads/website-inquiry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify(payload)
        }).catch(function () {});
      } catch (err) {}

      var msgLines = [
        'Namaste TUHH Team! I want to proceed with a stay booking:',
        '• Name: ' + name,
        '• Phone: ' + fullPhone,
        '• Property: ' + propLabel
      ];
      if (checkIn) msgLines.push('• Dates: ' + checkIn + (checkOut ? (' to ' + checkOut) : ''));
      if (guests) msgLines.push('• Guests: ' + guests);
      if (email) msgLines.push('• Email: ' + email);
      msgLines.push('', 'Please share live availability & next steps to confirm.');

      var waUrl = 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(msgLines.join('\n'));

      var bp = new URLSearchParams();
      if (roomId) bp.set('property', roomId);
      if (checkIn) bp.set('checkin', checkIn);
      if (checkOut) bp.set('checkout', checkOut);
      if (guests) bp.set('guests', guests);
      bp.set('name', name);
      bp.set('phone', rawPhone);
      if (email) bp.set('email', email);
      var bookUrl = 'book.html?' + bp.toString();

      wrap.querySelector('#tuhhWacReopenBtn').href = waUrl;
      wrap.querySelector('#tuhhWacDirectBookBtn').href = bookUrl;
      wrap.querySelector('#tuhhWacFormState').style.display = 'none';
      wrap.querySelector('#tuhhWacDoneState').style.display = 'block';
      btn.disabled = false;
      btn.textContent = 'Proceed to Booking on WhatsApp →';

      try {
        window.open(waUrl, '_blank', 'noopener');
      } catch (e) {
        window.location.href = waUrl;
      }
    });

    return wrap;
  }

  window.openTuhhWaConcierge = function (opts) {
    opts = opts || {};
    var wrap = ensureModalDom();
    var draft = readDraft();

    var nameEl = wrap.querySelector('#tuhhWacName');
    var ccEl = wrap.querySelector('#tuhhWacCc');
    var phoneEl = wrap.querySelector('#tuhhWacPhone');
    var propEl = wrap.querySelector('#tuhhWacProp');
    var ciEl = wrap.querySelector('#tuhhWacCi');
    var coEl = wrap.querySelector('#tuhhWacCo');
    var guestsEl = wrap.querySelector('#tuhhWacGuests');
    var emailEl = wrap.querySelector('#tuhhWacEmail');

    var bookName = document.getElementById('guestName')?.value?.trim();
    var bookPhone = document.getElementById('guestPhone')?.value?.trim();
    var bookEmail = document.getElementById('guestEmail')?.value?.trim();
    var authSess = window.TUHHGuestAuth && typeof window.TUHHGuestAuth.getSession === 'function' ? window.TUHHGuestAuth.getSession() : null;
    var bookCi = document.getElementById('checkIn')?.value;
    var bookCo = document.getElementById('checkOut')?.value;
    var bookGuests = document.getElementById('numGuests')?.value;

    nameEl.value = opts.name || bookName || (authSess && authSess.name !== 'Unique Haven Guest' ? authSess.name : '') || draft.name || '';
    if (opts.cc || draft.cc) ccEl.value = opts.cc || draft.cc;
    phoneEl.value = opts.phone || bookPhone || (authSess && authSess.phone10) || draft.phone || '';
    emailEl.value = opts.email || bookEmail || (authSess && authSess.email) || draft.email || '';

    var detectedRoom = opts.roomId || detectPropertyFromPage() || '';
    if (detectedRoom) propEl.value = detectedRoom;
    if (opts.checkIn || bookCi) ciEl.value = opts.checkIn || bookCi;
    if (opts.checkOut || bookCo) coEl.value = opts.checkOut || bookCo;
    if (opts.guests || bookGuests) guestsEl.value = String(opts.guests || bookGuests);

    window._tuhhWacSourceNote = opts.sourceNote || '';
    if (opts.fallbackWaUrl) wrap.querySelector('#tuhhWacSkipLink').href = opts.fallbackWaUrl;

    wrap.querySelector('#tuhhWacErr').textContent = '';
    wrap.querySelector('#tuhhWacDoneState').style.display = 'none';
    wrap.querySelector('#tuhhWacFormState').style.display = 'block';
    wrap.classList.add('open');
    wrap.setAttribute('aria-hidden', 'false');
    setTimeout(function () { (nameEl.value ? phoneEl : nameEl).focus(); }, 60);
  };

  function ensureGuestAuthAcrossPublicPages() {
    if (window.TUHHGuestAuth) return;
    if (!document.querySelector('.pub-nav-pill')) return;
    var loadScript = function (src, onload) {
      if (document.querySelector('script[src^="' + src.split('?')[0] + '"]')) {
        if (onload) onload();
        return;
      }
      var s = document.createElement('script');
      s.src = src;
      s.defer = true;
      if (onload) s.onload = onload;
      document.body.appendChild(s);
    };
    if (!window.TuhhSmsService) {
      loadScript('js/sms-service.js?v=678', function () {
        loadScript('js/guest-auth.js?v=678');
      });
    } else {
      loadScript('js/guest-auth.js?v=678');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureGuestAuthAcrossPublicPages);
  } else {
    ensureGuestAuthAcrossPublicPages();
  }

  document.addEventListener('click', function (e) {
    var link = e.target && e.target.closest ? e.target.closest('a.pub-wa-float, a.pub-dock-wa, a[href*="wa.me/919194109911"]') : null;
    if (!link) return;
    if (link.getAttribute('data-wa-direct') === '1' || link.closest('#tuhhWacOverlay')) return;
    if (link.href && link.href.indexOf('wa.me/c/') !== -1) return;
    e.preventDefault();
    window.openTuhhWaConcierge({
      fallbackWaUrl: link.href,
      sourceNote: link.textContent ? link.textContent.trim().slice(0, 60) : 'WhatsApp Button'
    });
  });
})();

