/* ═══════════════════════════════════════════════════════════════════════════
   THE UNIQUE HAVEN HOMES — GUEST APP SHELL, EXPLORE, CONCIERGE & PASSPORT UI
   Runs inside guest.html cleanly alongside Supabase Stay Pass engine.
   ═══════════════════════════════════════════════════════════════════════════ */

(function (window) {
  'use strict';

  const RECENT_STAYS_KEY = 'tuhh_guest_recent_stays_v1';
  const SUPPORT_WA_PRIMARY = '919194109911'; // WhatsApp only (no Call CTA)
  const ALLOWED_CRM_HOST_ROLES = new Set([
    'developer', 'admin', 'owner', 'moderator', 'subowner',
    'booking_staff', 'staff', 'caretaker', 'employee',
    'investor', 'ca', 'checkin_manager'
  ]);
  let _deferredInstallPrompt = null;
  let _activeTab = 'stay';
  let _exploreFilter = 'all';
  let _hostingSessionState = { checked: false, authorized: false, displayName: '', roleLabel: '' };

  function resolveSupabaseClient() {
    if (window.sb) return window.sb;
    try {
      const factory = window.supabase || (typeof supabase !== 'undefined' ? supabase : null);
      if (factory && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
        window.sb = factory.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
        return window.sb;
      }
    } catch (e) {}
    return null;
  }

  async function verifyAuthorizedHostSession(sbOverride) {
    const sb = sbOverride || resolveSupabaseClient();
    const failClosed = () => {
      _hostingSessionState = { checked: true, authorized: false, displayName: '', roleLabel: '' };
      if (_activeTab === 'passport') renderPassportPanel(window._currentStayBk || null, window._lastGuestBookings || null, window._lastGuestPhone || null);
      return false;
    };
    if (!sb || !sb.auth) return failClosed();

    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session || !session.user) return failClosed();

      const { data: { user }, error: userErr } = await sb.auth.getUser();
      if (userErr || !user) return failClosed();

      const { data: profile, error: profErr } = await sb
        .from('profiles')
        .select('role, is_approved, display_name')
        .eq('user_id', user.id)
        .single();

      if (profErr || !profile || profile.is_approved !== true) return failClosed();

      const rawRole = String(profile.role || '').trim();
      const baseRole = rawRole.split(':')[0].split('|')[0].trim().toLowerCase();
      if (!ALLOWED_CRM_HOST_ROLES.has(baseRole)) return failClosed();

      _hostingSessionState = {
        checked: true,
        authorized: true,
        displayName: String(profile.display_name || user.email || 'Team Member'),
        roleLabel: baseRole.toUpperCase()
      };
      if (_activeTab === 'passport') {
        renderPassportPanel(window._currentStayBk || null, window._lastGuestBookings || null, window._lastGuestPhone || null);
      }
      return true;
    } catch (e) {
      return failClosed();
    }
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    _deferredInstallPrompt = e;
    const btn = document.getElementById('gaInstallAppBtn');
    if (btn) btn.style.display = 'inline-flex';
  });

  function esc(str) {
    if (!str && str !== 0) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    let el = document.getElementById('gaToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'gaToast';
      el.className = 'ga-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.style.display = 'none'; }, 2400);
  }

  function copyLink(url, label) {
    const text = String(url || window.location.href);
    const done = () => showToast((label || 'Link') + ' copied to clipboard!');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, cb) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      if (cb) cb();
    } catch (e) {}
  }

  function getRecentStays() {
    try {
      const arr = JSON.parse(localStorage.getItem(RECENT_STAYS_KEY) || '[]');
      return Array.isArray(arr) ? arr.slice(0, 4) : [];
    } catch (e) {
      return [];
    }
  }

  function saveRecentStay(bk, pName) {
    if (!bk || !bk.booking_id) return;
    try {
      const prev = getRecentStays().filter(x => x.booking_id !== bk.booking_id);
      prev.unshift({
        booking_id: bk.booking_id,
        property_name: pName || 'Unique Haven Stay',
        check_in: bk.check_in || '',
        guest_name: bk.guest_name || 'Guest'
      });
      localStorage.setItem(RECENT_STAYS_KEY, JSON.stringify(prev.slice(0, 4)));
    } catch (e) {}
  }

  function getStayTimingBadge(checkIn, checkOut) {
    if (!checkIn || !checkOut) return { label: 'Confirmed Stay', color: '#16A34A' };
    try {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const ci = new Date(String(checkIn).slice(0, 10) + 'T00:00:00');
      const co = new Date(String(checkOut).slice(0, 10) + 'T00:00:00');
      const daysUntilIn = Math.round((ci - today) / 86400000);
      const daysUntilOut = Math.round((co - today) / 86400000);

      if (daysUntilIn > 1) return { label: `Arriving in ${daysUntilIn} days`, color: '#C2410C' };
      if (daysUntilIn === 1) return { label: 'Check-In Tomorrow · 1 PM', color: '#C2410C' };
      if (daysUntilIn === 0) return { label: 'Check-In Today · 1 PM', color: '#16A34A' };
      if (daysUntilOut > 0) {
        const dayNum = Math.abs(daysUntilIn) + 1;
        return { label: `In-House · Day ${dayNum}`, color: '#16A34A' };
      }
      if (daysUntilOut === 0) return { label: 'Check-Out Today by 11 AM', color: '#B45309' };
      return { label: 'Past Stay Archive', color: '#64748B' };
    } catch (e) {
      return { label: 'Confirmed Stay', color: '#16A34A' };
    }
  }

  function resolvePropertyCover(room, pName) {
    const props = window.ShowcaseData ? window.ShowcaseData.getProperties() : {};
    const targetName = String(pName || room?.nickname || room?.property_name || '').toLowerCase();
    const list = Object.values(props || {});
    const match = list.find(p =>
      (room?.room_id && String(p.id).toLowerCase() === String(room.room_id).toLowerCase()) ||
      (targetName && String(p.name || '').toLowerCase() === targetName) ||
      (targetName && targetName.includes(String(p.name || '').toLowerCase()))
    );
    if (match && match.cover_image) return match.cover_image;
    return 'assets/properties/royal-white-house/cover.jpg';
  }

  function getExploreCatalog() {
    const raw = window.ShowcaseData ? Object.values(window.ShowcaseData.getProperties() || {}) : [];
    const seen = new Set();
    const list = [];
    for (const p of raw) {
      if (!p || !p.id || p.id === 'Flat 402' || p.id === 'Flat 502') continue;
      const key = String(p.slug || p.id);
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(p);
    }
    return list;
  }

  function renderExplorePanel(filterKey) {
    if (filterKey) _exploreFilter = filterKey;
    const host = document.getElementById('gaPanelExplore');
    if (!host) return;

    const catalog = getExploreCatalog();
    const filters = [
      { id: 'all', label: `All (${catalog.length})` },
      { id: 'villa', label: 'Private Villas' },
      { id: 'flat', label: '3BHK Flats' },
      { id: 'penthouse', label: 'Penthouse' },
      { id: '1bhk', label: '1BHK Suite' },
      { id: 'gomti', label: 'Gomti Nagar' },
      { id: 'lulu', label: 'Near Lulu Mall' }
    ];

    const filtered = catalog.filter(p => {
      if (_exploreFilter === 'all') return true;
      const typeStr = String(p.type || '').toLowerCase();
      const catStr = String(p.category || '').toLowerCase();
      const areaStr = String(p.area || p.area_name || '').toLowerCase();
      if (_exploreFilter === 'villa') return catStr === 'villa' || typeStr.includes('villa') || typeStr.includes('duplex') || typeStr.includes('farm');
      if (_exploreFilter === 'penthouse') return typeStr.includes('penthouse');
      if (_exploreFilter === '1bhk') return typeStr.includes('1bhk');
      if (_exploreFilter === 'flat') return catStr === 'flat' && !typeStr.includes('1bhk');
      if (_exploreFilter === 'gomti') return areaStr.includes('gomti') || areaStr.includes('vishesh') || areaStr.includes('vikalp');
      if (_exploreFilter === 'lulu') return areaStr.includes('lulu') || areaStr.includes('shaheed') || areaStr.includes('madhav');
      return true;
    });

    const cardsHtml = filtered.map(p => {
      const pageHref = p.slug ? `${esc(p.slug)}.html` : 'properties.html';
      const bookHref = `book.html?property=${encodeURIComponent(p.id)}`;
      const price = Number(p.base_price || 5200).toLocaleString('en-IN');
      const cover = p.cover_image || 'assets/properties/black-beauty/cover.jpg';
      return `
        <article class="ga-stay-card">
          <div class="ga-stay-media">
            <img src="${esc(cover)}" alt="${esc(p.name)}" loading="lazy" onerror="this.onerror=null;this.src='assets/properties/royal-white-house/cover.jpg';" />
            <span class="ga-stay-area-badge">${esc(p.area_name || 'Lucknow')}</span>
            <span class="ga-stay-rating-badge">★ ${esc(p.rating || '4.9')}</span>
          </div>
          <div class="ga-stay-body">
            <div class="ga-stay-type">${esc(p.type || 'Luxury Stay')}</div>
            <h3 class="ga-stay-name">${esc(p.name)}</h3>
            <div class="ga-stay-specs">${esc(p.beds || `${p.bedrooms || 3} Bedrooms`)} &middot; Up to ${esc(p.max_guests || 8)} guests</div>
            <div class="ga-stay-footer">
              <div class="ga-stay-price">₹${price} <small>/ night</small></div>
              <div style="display:flex;gap:8px;">
                <a href="${pageHref}" class="ga-icon-pill">View</a>
                <a href="${bookHref}" class="ga-icon-pill primary">Book Direct</a>
              </div>
            </div>
          </div>
        </article>
      `;
    }).join('');

    host.innerHTML = `
      <div class="ga-card-soft" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div>
          <span class="ga-eyebrow">Curated Residences</span>
          <h2 class="ga-h2" style="margin-top:2px;">Explore Handpicked Stays</h2>
        </div>
        <a href="properties.html#map" class="ga-icon-pill primary">Interactive Map ↗</a>
      </div>

      <div class="ga-filter-strip" role="tablist">
        ${filters.map(f => `
          <button type="button" class="ga-filter-pill ${_exploreFilter === f.id ? 'active' : ''}" onclick="window.GuestAppUI.filterExplore('${f.id}')">${esc(f.label)}</button>
        `).join('')}
      </div>

      <div class="ga-explore-list">
        ${cardsHtml || '<div class="ga-card" style="text-align:center;">No stays matched this filter.</div>'}
      </div>
    `;
  }

  function renderConciergePanel(bk, room) {
    const host = document.getElementById('gaPanelConcierge');
    if (!host) return;

    const pName = room?.nickname || room?.property_name || 'The Unique Haven Homes';
    const unitNo = room?.unit_no ? `Unit ${room.unit_no}` : 'Guest Stay';
    const refTag = bk?.booking_id ? `Booking #${bk.booking_id} at ${pName} (${unitNo})` : `Lucknow Stay Inquiry`;

    const requests = [
      { icon: '🧴', title: 'Fresh Towels', sub: 'Linen & Toiletries', msg: `Namaste! Requesting fresh towels & toiletries for ${refTag}.` },
      { icon: '🧹', title: 'Housekeeping', sub: 'Room freshen-up', msg: `Namaste! Requesting housekeeping service for ${refTag}.` },
      { icon: '💧', title: 'Drinking Water', sub: 'Packaged bottles', msg: `Namaste! Requesting drinking water bottles for ${refTag}.` },
      { icon: '🛏️', title: 'Extra Bedding', sub: 'Pillows & blankets', msg: `Namaste! Requesting extra mattress/blanket for ${refTag}.` },
      { icon: '⏰', title: 'Late Check-Out', sub: 'Check extension option', msg: `Namaste! Can I extend check-out time for ${refTag}?` },
      { icon: '🚕', title: 'Airport / Cab', sub: 'Pickup & drop help', msg: `Namaste! Need cab / airport pickup assistance for ${refTag}.` }
    ];

    const landmarks = [
      { name: 'Lulu Mall Lucknow', note: 'Shopping, Dining & Entertainment', q: 'Lulu+Mall+Lucknow' },
      { name: 'Chaudhary Charan Singh Airport', note: 'Amausi International Terminal', q: 'Chaudhary+Charan+Singh+International+Airport+Lucknow' },
      { name: 'Ekana Cricket Stadium', note: 'Gomti Nagar Extension', q: 'BRSABV+Ekana+Cricket+Stadium+Lucknow' },
      { name: 'Janeshwar Mishra Park', note: 'Morning walks & boating (Gomti Nagar)', q: 'Janeshwar+Mishra+Park+Lucknow' },
      { name: 'Hazratganj & Tunday Kababi', note: 'Heritage dining & shopping', q: 'Hazratganj+Lucknow' }
    ];

    host.innerHTML = `
      <div class="ga-card">
        <span class="ga-eyebrow">24×7 Hospitality Butler</span>
        <h2 class="ga-h2" style="margin-top:3px;">One-Tap Room Concierge</h2>
        <p class="ga-sub" style="margin-top:4px;margin-bottom:14px;">
          ${bk ? `Connected to <b>${esc(pName)}</b> (#${esc(bk.booking_id)}). Tap any service to message our WhatsApp desk:` : 'Tap any service below to request instant assistance via WhatsApp:'}
        </p>
        <div class="ga-butler-grid">
          ${requests.map(r => `
            <a class="ga-butler-item" target="_blank" rel="noopener" href="https://wa.me/${SUPPORT_WA_PRIMARY}?text=${encodeURIComponent(r.msg)}">
              <span style="font-size:22px;">${r.icon}</span>
              <span class="ga-butler-title">${esc(r.title)}</span>
              <span class="ga-butler-sub">${esc(r.sub)}</span>
            </a>
          `).join('')}
        </div>
      </div>

      <div class="ga-card">
        <span class="ga-eyebrow">Direct Host &amp; Co-Founders</span>
        <h2 class="ga-h2" style="margin-top:3px;margin-bottom:10px;">Need Immediate Help?</h2>

        <div style="display:flex;flex-direction:column;gap:10px;">
          <div class="ga-card-soft" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;">
            <div>
              <div style="font-weight:800;font-size:13.5px;">Operations Desk (Praveen)</div>
              <div style="font-size:11.5px;color:var(--ga-muted);">Fast automated + human reply</div>
            </div>
            <a href="https://wa.me/${SUPPORT_WA_PRIMARY}?text=${encodeURIComponent('Namaste! Need assistance regarding ' + refTag)}" target="_blank" rel="noopener" class="ga-icon-pill" style="background:#16A34A;border-color:#16A34A;color:#fff;">WhatsApp</a>
          </div>

          <div class="ga-card-soft" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;">
            <div>
              <div style="font-weight:800;font-size:13.5px;">Mr. Shahanshah</div>
              <div style="font-size:11.5px;color:var(--ga-muted);">Co-Founder · +91 94500 55554</div>
            </div>
            <div style="display:flex;gap:6px;">
              <a href="tel:+919450055554" class="ga-icon-pill">Call</a>
              <a href="https://wa.me/919450055554" target="_blank" rel="noopener" class="ga-icon-pill" style="background:#16A34A;border-color:#16A34A;color:#fff;">WA</a>
            </div>
          </div>

          <div class="ga-card-soft" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;">
            <div>
              <div style="font-weight:800;font-size:13.5px;">Mr. Firoz Khan</div>
              <div style="font-size:11.5px;color:var(--ga-muted);">Co-Founder · +91 82996 00709</div>
            </div>
            <div style="display:flex;gap:6px;">
              <a href="tel:+918299600709" class="ga-icon-pill">Call</a>
              <a href="https://wa.me/918299600709" target="_blank" rel="noopener" class="ga-icon-pill" style="background:#16A34A;border-color:#16A34A;color:#fff;">WA</a>
            </div>
          </div>
        </div>
      </div>

      <div class="ga-card">
        <span class="ga-eyebrow">Curated Neighbourhood</span>
        <h2 class="ga-h2" style="margin-top:3px;margin-bottom:6px;">Lucknow City Guide</h2>
        <div>
          ${landmarks.map(l => `
            <div class="ga-guide-row">
              <div>
                <div style="font-weight:700;font-size:13.5px;">${esc(l.name)}</div>
                <div style="font-size:11.5px;color:var(--ga-muted);">${esc(l.note)}</div>
              </div>
              <a href="https://www.google.com/maps/search/?api=1&query=${l.q}" target="_blank" rel="noopener" class="ga-icon-pill">Maps ↗</a>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderPassportPanel(bk, bookingsList, phone) {
    const host = document.getElementById('gaPanelPassport');
    if (!host) return;

    const recent = getRecentStays();
    const listToRender = (bookingsList && bookingsList.length) ? bookingsList : (bk ? [bk] : recent);

    const bookingsHtml = listToRender.length
      ? listToRender.map(item => {
          const r = item.rooms || {};
          const pName = r.nickname || r.property_name || item.property_name || 'Unique Haven Stay';
          return `
            <div style="padding:12px 14px;border:1px solid var(--ga-border);border-radius:14px;background:var(--ga-linen);display:flex;align-items:center;justify-content:space-between;gap:10px;">
              <div>
                <div style="font-size:11px;font-weight:800;color:var(--ga-coral-dk);font-family:monospace;">#${esc(item.booking_id)}</div>
                <div style="font-weight:800;font-size:14px;color:var(--ga-ink);margin-top:2px;">${esc(pName)}</div>
                <div style="font-size:11.5px;color:var(--ga-muted);">${esc(item.guest_name || '')}${item.check_in ? ' · ' + esc(item.check_in) : ''}</div>
              </div>
              <button type="button" class="ga-icon-pill primary" onclick="window.GuestAppUI.openStayById('${esc(item.booking_id)}')">Open Pass</button>
            </div>
          `;
        }).join('')
      : `<div style="font-size:13px;color:var(--ga-muted);padding:10px 0;">No saved stays in this device yet. Open <b>My Stay</b> to look up a booking by phone or ID.</div>`;

    const passShareUrl = bk?.booking_id
      ? `https://uniquehavenhomesstay.com/guest.html?b=${encodeURIComponent(bk.booking_id)}`
      : 'https://uniquehavenhomesstay.com/guest.html';

    host.innerHTML = `
      <div class="ga-card">
        <span class="ga-eyebrow">My Reservations</span>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:3px;margin-bottom:12px;">
          <h2 class="ga-h2">Stay Passport${phone ? ' · +91 ' + esc(phone) : ''}</h2>
          <button type="button" class="ga-icon-pill" onclick="window.GuestAppUI.switchTab('stay'); if(window.renderPortalSearchScreen) renderPortalSearchScreen();">Find Stay</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${bookingsHtml}
        </div>
      </div>

      <div class="ga-card">
        <span class="ga-eyebrow">Share &amp; Copy Links</span>
        <h2 class="ga-h2" style="margin-top:3px;margin-bottom:10px;">Website &amp; Stay Links</h2>
        <div style="display:flex;flex-direction:column;gap:9px;">
          <div class="ga-card-soft" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:11px 13px;">
            <div style="min-width:0;">
              <div style="font-size:12.5px;font-weight:800;">Official Website</div>
              <div style="font-size:11.5px;color:var(--ga-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">https://uniquehavenhomesstay.com/</div>
            </div>
            <button type="button" class="ga-icon-pill primary" onclick="window.GuestAppUI.copyLink('https://uniquehavenhomesstay.com/', 'Website URL')">Copy</button>
          </div>

          <div class="ga-card-soft" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:11px 13px;">
            <div style="min-width:0;">
              <div style="font-size:12.5px;font-weight:800;">Guest Stay Pass Link</div>
              <div style="font-size:11.5px;color:var(--ga-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(passShareUrl)}</div>
            </div>
            <button type="button" class="ga-icon-pill primary" onclick="window.GuestAppUI.copyLink('${esc(passShareUrl)}', 'Stay Pass URL')">Copy</button>
          </div>
        </div>
      </div>

      ${_hostingSessionState.authorized ? `
      <div class="ga-card" style="background:linear-gradient(145deg, #140B04 0%, #2D160B 56%, #3A071E 100%);color:#FFF8F2;border:1px solid #B5892D;">
        <span class="ga-eyebrow" style="color:#FDE68A;">Verified Team · ${esc(_hostingSessionState.roleLabel || 'HOST')}</span>
        <h2 class="ga-h2" style="margin-top:3px;color:#FDE68A;">Switch Mode: Travelling &harr; Hosting</h2>
        <p class="ga-sub" style="margin-top:5px;margin-bottom:14px;color:rgba(255,248,242,0.82);">
          Signed in as <b>${esc(_hostingSessionState.displayName)}</b>. Verified CRM authorization active for Hosting operations.
        </p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" class="ga-icon-pill primary" style="justify-content:center;min-height:42px;border-color:#FDE68A;" onclick="window.GuestAppUI.switchTab('explore')">
            Travelling (Active)
          </button>
          <a href="admin.html" class="ga-icon-pill" style="justify-content:center;min-height:42px;background:#FAF5EF;color:#140B04;border-color:#B5892D;">
            Switch to Hosting ↗
          </a>
        </div>
      </div>
      ` : ''}

      <div class="ga-card-soft" style="text-align:center;">
        <div style="font-weight:800;font-size:14px;">Install TUHH Guest App</div>
        <p class="ga-sub" style="margin:4px 0 12px;">Add this Guest App to your home screen for instant Wi-Fi, map directions, and stay pass access.</p>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
          <button type="button" id="gaInstallAppBtn" style="display:${_deferredInstallPrompt ? 'inline-flex' : 'none'};" class="ga-icon-pill primary" onclick="window.GuestAppUI.promptInstall()">Install Guest App</button>
          <a href="index.html" class="ga-icon-pill">Open Main Website ↗</a>
          <a href="book.html" class="ga-icon-pill">New Reservation ↗</a>
        </div>
      </div>
    `;
  }

  function switchTab(tab) {
    const valid = ['stay', 'explore', 'concierge', 'passport'];
    if (!valid.includes(tab)) tab = 'stay';
    _activeTab = tab;

    document.querySelectorAll('.ga-panel').forEach(p => {
      p.classList.toggle('active', p.dataset.panel === tab);
    });
    document.querySelectorAll('.ga-nav-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });

    if (tab === 'explore') renderExplorePanel();
    if (tab === 'concierge') renderConciergePanel(window._currentStayBk || null, window._currentStayRoom || null);
    if (tab === 'passport') {
      if (!_hostingSessionState.checked) verifyAuthorizedHostSession();
      renderPassportPanel(window._currentStayBk || null, window._lastGuestBookings || null, window._lastGuestPhone || null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function syncWithStayData(bk, room, list, phone) {
    if (bk) saveRecentStay(bk, room?.nickname || room?.property_name);
    if (_activeTab === 'concierge') renderConciergePanel(bk, room);
    if (_activeTab === 'passport') renderPassportPanel(bk, list, phone);
  }

  window.GuestAppUI = {
    switchTab,
    checkHostingAccess: verifyAuthorizedHostSession,
    filterExplore: renderExplorePanel,
    renderExplorePanel,
    renderConciergePanel,
    renderPassportPanel,
    syncWithStayData,
    copyLink,
    showToast,
    getRecentStays,
    saveRecentStay,
    getStayTimingBadge,
    resolvePropertyCover,
    openStayById: function (id) {
      switchTab('stay');
      if (typeof window.loadBookingById === 'function') window.loadBookingById(id);
    },
    promptInstall: async function () {
      if (_deferredInstallPrompt) {
        _deferredInstallPrompt.prompt();
        await _deferredInstallPrompt.userChoice;
        _deferredInstallPrompt = null;
      } else {
        showToast('Use browser menu -> Add to Home Screen');
      }
    }
  };
})(window);
