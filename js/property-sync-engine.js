/**
 * ═══════════════════════════════════════════════════════════
 * ⚡ PROPERTY AUTO-SYNC ENGINE — WEBSITE & AIRBNB
 * 1-Click Fetch, Compare & Auto-Fill Properties into CRM
 * The Unique Haven Homes Private Limited (TUHH)
 * ═══════════════════════════════════════════════════════════
 */

(function(window) {
  'use strict';

  window.PROPERTY_SYNC_ENGINE = {
    brand: 'TUHH',
    defaultPrefix: 'GOM',

    // ─── 1. Get All Website Showcase Properties ───
    async getWebsiteProperties() {
      let list = [];

      // A. Check window.UHHS_SHOWCASE if loaded
      if (window.UHHS_SHOWCASE && typeof window.UHHS_SHOWCASE.getAll === 'function') {
        try {
          const all = window.UHHS_SHOWCASE.getAll();
          if (all && typeof all === 'object') list = Object.values(all);
        } catch(e) {}
      }

      // B. Check Supabase app_settings 'tuhh_showcase_data'
      if (!list.length && window.sb) {
        try {
          const { data } = await window.sb
            .from('app_settings')
            .select('value')
            .eq('key', 'tuhh_showcase_data')
            .maybeSingle();
          if (data && data.value) {
            const parsed = JSON.parse(data.value);
            list = Object.values(parsed);
          }
        } catch(e) {}
      }

      // C. Fallback: Check BASELINE_PROPERTIES if exposed
      if (!list.length && window.UHHS_SHOWCASE && window.UHHS_SHOWCASE.BASELINE) {
        list = Object.values(window.UHHS_SHOWCASE.BASELINE);
      }

      // D. Fallback: Check PROPERTY_PINS in website-sync.js
      if (!list.length && typeof PROPERTY_PINS !== 'undefined' && Array.isArray(PROPERTY_PINS)) {
        list = PROPERTY_PINS.map(p => ({
          id: p.roomId,
          name: p.name,
          property_name: p.name,
          type: p.type || '3BHK Luxury Flat',
          area_name: p.area || 'Gomti Nagar, Lucknow',
          address: p.area || 'Gomti Nagar, Lucknow, UP',
          base_price: parseInt((p.price || '0').replace(/[^0-9]/g, '')) || 4500,
          cover_image: ''
        }));
      }

      return list;
    },

    // ─── 2. Calculate Next Available Room ID ───
    getNextRoomId(existingRooms, type = '') {
      const isVilla = /villa|house|cottage|bungalow/i.test(type);
      const prefix = isVilla ? 'VIL' : 'GOM';
      const existingNums = (existingRooms || [])
        .map(r => {
          const m = (r.room_id || '').match(new RegExp(`^${prefix}-(\\d+)`, 'i'));
          return m ? parseInt(m[1], 10) : null;
        })
        .filter(n => n !== null);

      let nextNum = 101;
      if (existingNums.length > 0) {
        nextNum = Math.max(...existingNums) + 1;
      }
      return `${prefix}-${nextNum}`;
    },

    // ─── 3. Main Modal Opener ───
    async openModal(initialTab = 'catalog', prefill = {}) {
      // Remove any existing overlay
      document.getElementById('propAutoSyncModalOverlay')?.remove();

      const overlay = document.createElement('div');
      overlay.id = 'propAutoSyncModalOverlay';
      overlay.style.cssText = `
        position: fixed; inset: 0; background: rgba(15,23,42,0.72);
        backdrop-filter: blur(6px); z-index: 999999;
        display: flex; align-items: center; justify-content: center;
        padding: 16px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      `;

      overlay.innerHTML = `
        <div style="background:#fff;border-radius:20px;max-width:820px;width:100%;max-height:90vh;overflow-y:auto;box-shadow:0 25px 60px rgba(15,23,42,0.3);border:1px solid #E2E8F0;position:relative;animation:modalPop 0.2s ease;">
          <style>
            @keyframes modalPop { from { transform:scale(0.96); opacity:0; } to { transform:scale(1); opacity:1; } }
            .sync-tab-btn { padding:10px 16px; border:none; background:transparent; font-size:13px; font-weight:700; color:#64748B; cursor:pointer; border-bottom:2.5px solid transparent; transition:all 0.15s ease; }
            .sync-tab-btn.active { color:#059669; border-bottom-color:#059669; }
          </style>

          <!-- Header -->
          <div style="padding:20px 24px 16px;border-bottom:1px solid #F1F5F9;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="display:inline-flex;align-items:center;gap:8px;">
                <span style="font-size:20px;">⚡</span>
                <h2 style="margin:0;font-size:18px;font-weight:800;color:#0F172A;">Website &amp; Airbnb Property Auto-Sync</h2>
                <span style="background:#ECFDF5;color:#059669;border:1px solid #A7F3D0;font-size:11px;font-weight:800;padding:2px 8px;border-radius:12px;">TUHH Live</span>
              </div>
              <p style="margin:4px 0 0;font-size:12.5px;color:#64748B;">Website ya Airbnb par nayi property list hote hi 1-Click me yaha CRM me auto-fill karein.</p>
            </div>
            <button onclick="document.getElementById('propAutoSyncModalOverlay').remove()" style="background:#F1F5F9;border:none;width:34px;height:34px;border-radius:50%;cursor:pointer;font-size:16px;color:#64748B;font-weight:700;display:flex;align-items:center;justify-content:center;">✕</button>
          </div>

          <!-- Tabs -->
          <div style="display:flex;gap:4px;padding:0 24px;border-bottom:1px solid #F1F5F9;background:#FAFBFD;">
            <button class="sync-tab-btn active" onclick="window.PROPERTY_SYNC_ENGINE.switchTab('catalog')">🌐 Website Catalog (Auto-Detect)</button>
            <button class="sync-tab-btn" onclick="window.PROPERTY_SYNC_ENGINE.switchTab('url')">🔗 Fetch by Airbnb URL</button>
            <button class="sync-tab-btn" onclick="window.PROPERTY_SYNC_ENGINE.switchTab('bulk')">📋 Paste Airbnb Listings Text</button>
          </div>

          <!-- Tab Bodies -->
          <div id="syncModalTabBody" style="padding:22px 24px;">
            <div style="text-align:center;padding:30px 0;color:#64748B;">
              <div style="font-size:28px;margin-bottom:8px;">⏳</div>
              <div>Scanning Website &amp; CRM Database...</div>
            </div>
          </div>
        </div>
      `;

      document.body.appendChild(overlay);
      this.switchTab(initialTab || 'catalog', prefill);
    },

    // ─── 4. Switch Tabs ───
    async switchTab(tabKey, prefill = {}) {
      document.querySelectorAll('.sync-tab-btn').forEach((btn, idx) => {
        const keys = ['catalog', 'url', 'bulk'];
        btn.classList.toggle('active', keys[idx] === tabKey);
      });

      const body = document.getElementById('syncModalTabBody');
      if (!body) return;

      if (tabKey === 'catalog') {
        await this.renderCatalogTab(body);
      } else if (tabKey === 'url') {
        this.renderUrlTab(body, prefill);
      } else if (tabKey === 'bulk') {
        this.renderBulkTab(body);
      }
    },

    // ─── 5. Tab 1: Website Catalog Auto-Detect & Compare ───
    async renderCatalogTab(container) {
      container.innerHTML = `
        <div style="text-align:center;padding:30px 0;color:#64748B;">
          <div style="font-size:28px;margin-bottom:8px;">⏳</div>
          <div>Comparing Website Showcase against CRM Database...</div>
        </div>
      `;

      try {
        const [{ data: dbRooms }, webProps] = await Promise.all([
          window.sb ? window.sb.from('rooms').select('*').order('room_id') : Promise.resolve({ data: [] }),
          this.getWebsiteProperties()
        ]);

        const rooms = dbRooms || [];
        const existingNames = new Set(rooms.map(r => (r.property_name || '').toLowerCase().trim()));
        const existingNicknames = new Set(rooms.map(r => (r.nickname || '').toLowerCase().trim()));
        const existingIds = new Set(rooms.map(r => (r.room_id || '').toUpperCase().trim()));

        // Filter missing website properties
        const missing = (webProps || []).filter(wp => {
          const id = (wp.id || wp.roomId || '').toUpperCase().trim();
          const name = (wp.property_name || wp.name || '').toLowerCase().trim();
          if (id && existingIds.has(id)) return false;
          if (name && (existingNames.has(name) || existingNicknames.has(name))) return false;
          return true;
        });

        window._pendingMissingWebProps = missing;

        if (missing.length === 0) {
          container.innerHTML = `
            <div style="background:#F0FDF4;border:1.5px solid #86EFAC;border-radius:14px;padding:24px;text-align:center;">
              <div style="font-size:36px;margin-bottom:10px;">✅</div>
              <h3 style="margin:0 0 6px;color:#15803D;font-size:16px;">Everything is in Sync!</h3>
              <p style="margin:0 0 16px;color:#475569;font-size:13px;">
                Website catalog ki sabhi properties CRM database me already registered hain. Total <b>${rooms.length} Units</b> active hain.
              </p>
              <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
                <button onclick="window.PROPERTY_SYNC_ENGINE.switchTab('url')" style="background:#0F172A;color:#fff;border:none;padding:9px 16px;border-radius:8px;font-weight:700;font-size:12.5px;cursor:pointer;">
                  🔗 Add New from Airbnb URL
                </button>
                <button onclick="window.PROPERTY_SYNC_ENGINE.switchTab('bulk')" style="background:#059669;color:#fff;border:none;padding:9px 16px;border-radius:8px;font-weight:700;font-size:12.5px;cursor:pointer;">
                  📋 Paste Airbnb Listing Text
                </button>
              </div>
            </div>
          `;
          return;
        }

        container.innerHTML = `
          <div style="margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
            <div>
              <div style="font-weight:800;color:#0F172A;font-size:14px;">
                🎉 Found <span style="color:#059669;">${missing.length} New Properties</span> on Website not yet in CRM!
              </div>
              <div style="font-size:12px;color:#64748B;">Niche di gayi properties ko 1-Click se CRM me auto-fill karein:</div>
            </div>
            <button onclick="window.PROPERTY_SYNC_ENGINE.autoFillAllMissing()" style="background:linear-gradient(135deg, #10B981 0%, #059669 100%);color:#fff;border:none;border-radius:10px;padding:10px 18px;font-size:13px;font-weight:800;cursor:pointer;box-shadow:0 3px 10px rgba(16,185,129,0.3);display:inline-flex;align-items:center;gap:8px;">
              <span>🚀</span> Auto-Fill &amp; Add All (${missing.length}) to CRM
            </button>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px;max-height:480px;overflow-y:auto;padding-right:4px;">
            ${missing.map((p, idx) => {
              const cover = p.cover_image || 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80';
              const name = p.property_name || p.name || 'Unnamed Stay';
              const type = p.type || 'Luxury Stay';
              const area = p.area_name || p.address || 'Lucknow, UP';
              const price = p.base_price || p.price || 4000;
              const suggestedId = p.id || p.roomId || `NEW-${idx + 1}`;

              return `
                <div style="border:1.5px solid #E2E8F0;border-radius:12px;overflow:hidden;background:#fff;display:flex;flex-direction:column;box-shadow:0 2px 6px rgba(15,23,42,0.04);">
                  <div style="height:120px;position:relative;background:#E2E8F0;">
                    <img src="${cover}" alt="${name}" style="width:100%;height:100%;object-fit:cover;" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80';" />
                    <span style="position:absolute;top:6px;left:6px;background:rgba(15,23,42,0.85);backdrop-filter:blur(4px);color:#fff;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:800;">
                      ${suggestedId}
                    </span>
                    <span style="position:absolute;bottom:6px;right:6px;background:#10B981;color:#fff;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:800;">
                      ₹${Number(price).toLocaleString('en-IN')}/night
                    </span>
                  </div>
                  <div style="padding:12px;flex:1;display:flex;flex-direction:column;justify-content:space-between;">
                    <div>
                      <div style="font-weight:800;color:#0F172A;font-size:13px;line-height:1.3;margin-bottom:4px;">${name}</div>
                      <div style="font-size:11.5px;color:#64748B;">📍 ${area} &bull; ${type}</div>
                    </div>
                    <button onclick="window.PROPERTY_SYNC_ENGINE.autoFillSingle(${idx})" style="margin-top:10px;background:#F8FAFC;border:1px solid #CBD5E1;color:#0F172A;font-size:11.5px;font-weight:700;padding:6px;border-radius:6px;cursor:pointer;width:100%;">
                      ➕ Add This Unit
                    </button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
      } catch (err) {
        container.innerHTML = `<div style="color:#DC2626;padding:20px;background:#FEF2F2;border-radius:8px;">⚠️ Error scanning website properties: ${err.message}</div>`;
      }
    },

    // ─── 6. Auto-Fill All Missing Website Properties ───
    async autoFillAllMissing() {
      const missing = window._pendingMissingWebProps || [];
      if (!missing.length) return;

      if (!confirm(`Are you sure you want to auto-fill and register all ${missing.length} properties into the CRM database?`)) return;

      const btn = event?.currentTarget;
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '⏳ Auto-filling into CRM...';
      }

      try {
        const { data: dbRooms } = await window.sb.from('rooms').select('room_id').order('room_id');
        let currentRooms = dbRooms || [];

        let successCount = 0;
        for (const p of missing) {
          const type = p.type || 'Luxury Stay';
          const nextId = p.id || p.roomId || this.getNextRoomId(currentRooms, type);
          const unitNo = p.unit_no || nextId.replace(/^[A-Z]+-/, '');
          const propName = p.property_name || p.name || 'Boutique Homestay';
          const nickName = p.name || propName.split(/[:|]/)[0].trim();
          const cover = p.cover_image || 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80';
          const price = p.base_price || p.price || 4000;
          const address = p.address || p.area_name || 'Lucknow, Uttar Pradesh';

          const roomRecord = {
            room_id: nextId,
            unit_no: unitNo,
            property_name: propName,
            nickname: nickName,
            unit_type: type,
            rent_per_night: Number(price) || 4000,
            max_guests: p.max_guests || 6,
            address: address,
            wifi_ssid: 'TUHH_Guest',
            wifi_password: 'Welcome@TUHH2026',
            lock_type: 'Smart Lock',
            mode: 'Active',
            bookable: true,
            cover_image: cover,
            notes: '[AUTO_SYNCED_FROM_WEBSITE]'
          };

          const { error: roomErr } = await window.sb.from('rooms').upsert(roomRecord, { onConflict: 'room_id' });
          if (!roomErr) {
            // Also create flats_status entry
            try {
              await window.sb.from('flats_status').upsert({
                room_id: nextId,
                status: 'Free',
                cleaning_status: 'Clean'
              }, { onConflict: 'room_id' });
            } catch(e) {}

            currentRooms.push({ room_id: nextId });
            successCount++;
          }
        }

        if (window.fsn) {
          fsn.success('Auto-Sync Complete', `🎉 Successfully auto-filled ${successCount} new properties into CRM!`);
        } else {
          alert(`🎉 Successfully auto-filled ${successCount} new properties into CRM!`);
        }

        document.getElementById('propAutoSyncModalOverlay')?.remove();
        if (typeof window.renderManageRooms === 'function') {
          window.renderManageRooms();
        }
      } catch (err) {
        alert('⚠️ Error auto-filling properties: ' + err.message);
      }
    },

    // ─── 7. Auto-Fill Single Missing Property ───
    async autoFillSingle(idx) {
      const missing = window._pendingMissingWebProps || [];
      const p = missing[idx];
      if (!p) return;

      try {
        const { data: dbRooms } = await window.sb.from('rooms').select('room_id').order('room_id');
        const nextId = p.id || p.roomId || this.getNextRoomId(dbRooms || [], p.type);
        const unitNo = p.unit_no || nextId.replace(/^[A-Z]+-/, '');

        const roomRecord = {
          room_id: nextId,
          unit_no: unitNo,
          property_name: p.property_name || p.name,
          nickname: p.name || (p.property_name || '').split(/[:|]/)[0].trim(),
          unit_type: p.type || 'Luxury Stay',
          rent_per_night: Number(p.base_price || p.price || 4000),
          max_guests: p.max_guests || 6,
          address: p.address || p.area_name || 'Lucknow, UP',
          wifi_ssid: 'TUHH_Guest',
          wifi_password: 'Welcome@TUHH2026',
          lock_type: 'Smart Lock',
          mode: 'Active',
          bookable: true,
          cover_image: p.cover_image || 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80',
          notes: '[AUTO_SYNCED_FROM_WEBSITE]'
        };

        await window.sb.from('rooms').upsert(roomRecord, { onConflict: 'room_id' });
        try {
          await window.sb.from('flats_status').upsert({
            room_id: nextId,
            status: 'Free',
            cleaning_status: 'Clean'
          }, { onConflict: 'room_id' });
        } catch(e) {}

        if (window.fsn) fsn.success('Unit Added', `✅ ${roomRecord.nickname} (${nextId}) added to CRM!`);
        this.renderCatalogTab(document.getElementById('syncModalTabBody'));
        if (typeof window.renderManageRooms === 'function') window.renderManageRooms();
      } catch(e) {
        alert('Error adding unit: ' + e.message);
      }
    },

    // ─── 8. Tab 2: 1-Click Full Property Setup from Airbnb URL + iCal ───
    renderUrlTab(container, prefill = {}) {
      const preIcal = prefill.icalUrl || '';
      const preListing = prefill.listingUrl || '';
      container.innerHTML = `
        <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px;margin-bottom:14px;">
          <div style="font-weight:800;font-size:13.5px;color:#0F172A;margin-bottom:10px;">
            ⚡ 1-Click Property Auto-Setup (CRM + Website + Booking Engine + iCal Sync)
          </div>
          <label style="font-weight:700;font-size:12px;display:block;margin-bottom:4px;color:#334155;">
            1. Airbnb Listing URL (for Photos, Title, Beds, Amenities) *
          </label>
          <div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
            <input type="text" id="syncAirbnbUrlInput" value="${escapeHtml(preListing)}" placeholder="https://www.airbnb.co.in/rooms/123456789..." style="flex:1;min-width:220px;padding:10px 12px;border:1.5px solid #CBD5E1;border-radius:8px;font-size:13px;outline:none;" />
            <button onclick="window.PROPERTY_SYNC_ENGINE.fetchAirbnbUrl()" id="syncFetchBtn" style="background:#FF385C;color:#fff;border:none;padding:10px 18px;border-radius:8px;font-weight:700;font-size:13px;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:6px;">
              <span>🔍</span> Fetch &amp; Pre-Fill
            </button>
          </div>
          <label style="font-weight:700;font-size:12px;display:block;margin-bottom:4px;color:#334155;">
            2. Airbnb iCal Calendar URL (.ics) — Auto-binds 2-Way Calendar Sync
          </label>
          <input type="text" id="syncAirbnbIcalInput" value="${escapeHtml(preIcal)}" placeholder="https://www.airbnb.co.in/calendar/ical/..." style="width:100%;padding:9px 12px;border:1.5px solid #CBD5E1;border-radius:8px;font-size:12.5px;outline:none;box-sizing:border-box;" />
          <div style="font-size:11.5px;color:#64748B;margin-top:8px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <span>Note: .ics links contain only calendar dates; paste your <code>/rooms/...</code> link above to auto-pull photos &amp; details, or fill manually below.</span>
            <button type="button" onclick="window.PROPERTY_SYNC_ENGINE.showManualSetupForm()" style="background:#0F172A;color:#fff;border:none;border-radius:7px;padding:6px 12px;font-size:11.5px;font-weight:700;cursor:pointer;">✍️ Manual Setup Form</button>
          </div>
        </div>
        <div id="syncUrlPreviewArea"></div>
      `;
    },

    showManualSetupForm(prefillData = null) {
      const preview = document.getElementById('syncUrlPreviewArea');
      if (!preview) return;
      const d = prefillData || window._fetchedListingData || {
        listingId: '',
        title: '',
        locality: 'Gomti Nagar, Lucknow',
        bedrooms: 3,
        maxGuests: 8,
        mainCover: 'assets/logo-emblem.png',
        photos: [],
        description: ''
      };
      window._fetchedListingData = d;
      const icalVal = document.getElementById('syncAirbnbIcalInput')?.value?.trim() || '';
      window.sb.from('rooms').select('room_id').order('room_id').then(({ data: dbRooms }) => {
        const nextId = this.getNextRoomId(dbRooms || [], d.title || 'Villa');
        preview.innerHTML = this._buildSetupFormHtml(d, nextId, icalVal);
      });
    },

    _buildSetupFormHtml(data, nextId, icalVal = '') {
      const shortNick = (data.title || '').split(/[|•/]/)[0].trim() || '';
      return `
        <div style="border:1.5px solid #86EFAC;background:#F0FDF4;border-radius:14px;padding:16px;">
          <div style="display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap;margin-bottom:12px;">
            <img src="${data.mainCover || 'assets/logo-emblem.png'}" style="width:110px;height:82px;object-fit:cover;border-radius:10px;border:1px solid #CBD5E1;" onerror="this.onerror=null;this.src='assets/logo-emblem.png';" />
            <div style="flex:1;min-width:220px;">
              <div style="display:inline-block;background:#059669;color:#fff;font-size:10px;font-weight:800;padding:2px 7px;border-radius:4px;margin-bottom:4px;">
                ${data.listingId ? 'AIRBNB DATA READY' : 'MANUAL / ICAL SETUP'}
              </div>
              <div style="font-size:12px;color:#334155;">📸 ${data.photos?.length || 0} Photos &bull; 🛏️ ${data.bedrooms || 3} BHK &bull; 👥 Max ${data.maxGuests || 6} Guests</div>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:12px;">
            <div>
              <label style="font-size:11px;font-weight:700;color:#0F172A;display:block;margin-bottom:3px;">Unit Code (Room ID) *</label>
              <input type="text" id="syncAssignCode" value="${escapeHtml(nextId)}" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:7px;font-size:12.5px;font-weight:800;font-family:monospace;box-sizing:border-box;" />
            </div>
            <div>
              <label style="font-size:11px;font-weight:700;color:#0F172A;display:block;margin-bottom:3px;">Property Name / Nickname *</label>
              <input type="text" id="syncPropNickname" value="${escapeHtml(shortNick)}" placeholder="e.g. Royal Palm Villa" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:7px;font-size:12.5px;font-weight:700;box-sizing:border-box;" />
            </div>
            <div>
              <label style="font-size:11px;font-weight:700;color:#0F172A;display:block;margin-bottom:3px;">Nightly Direct Rate (₹) *</label>
              <input type="number" id="syncPropRate" value="6500" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:7px;font-size:12.5px;font-weight:700;box-sizing:border-box;" />
            </div>
            <div>
              <label style="font-size:11px;font-weight:700;color:#0F172A;display:block;margin-bottom:3px;">Area / Address</label>
              <input type="text" id="syncPropAddress" value="${escapeHtml(data.locality || 'Gomti Nagar, Lucknow')}" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:7px;font-size:12.5px;box-sizing:border-box;" />
            </div>
            <div>
              <label style="font-size:11px;font-weight:700;color:#0F172A;display:block;margin-bottom:3px;">Caretaker Name</label>
              <input type="text" id="syncPropCareName" placeholder="e.g. Arman & Shuaib" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:7px;font-size:12.5px;box-sizing:border-box;" />
            </div>
            <div>
              <label style="font-size:11px;font-weight:700;color:#0F172A;display:block;margin-bottom:3px;">Caretaker Phone</label>
              <input type="text" id="syncPropCarePhone" placeholder="10-digit phone" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:7px;font-size:12.5px;box-sizing:border-box;" />
            </div>
          </div>
          <div style="margin-bottom:12px;">
            <label style="font-size:11px;font-weight:700;color:#0F172A;display:block;margin-bottom:3px;">Google Maps Pin Link (Optional)</label>
            <input type="text" id="syncPropMapLink" placeholder="https://maps.app.goo.gl/..." style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:7px;font-size:12px;box-sizing:border-box;" />
          </div>
          <input type="hidden" id="syncPropIcalHidden" value="${escapeHtml(icalVal)}" />
          <button onclick="window.PROPERTY_SYNC_ENGINE.saveFetchedToCrm()" id="btnSaveFullSetup" style="width:100%;background:#16A34A;color:#fff;border:none;padding:11px 16px;border-radius:9px;font-weight:800;font-size:13.5px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;">
            ⚡ Auto-Setup Everywhere (CRM + Website + Booking + iCal Sync)
          </button>
        </div>
      `;
    },

    async fetchAirbnbUrl() {
      const input = document.getElementById('syncAirbnbUrlInput');
      const icalInput = document.getElementById('syncAirbnbIcalInput');
      const val = input ? input.value.trim() : '';
      let icalVal = icalInput ? icalInput.value.trim() : '';
      if (!val) { alert('Please enter an Airbnb URL or Listing ID!'); return; }

      // If user pasted an .ics URL into the first box by mistake, move it to the iCal box and guide them
      if (window.AIRBNB_IMPORTER?.isTokenizedIcalUrl?.(val) || /\.ics(\?|$)/i.test(val)) {
        icalVal = val;
        if (icalInput) icalInput.value = val;
        this.showManualSetupForm({
          listingId: '',
          title: '',
          locality: 'Lucknow, Uttar Pradesh',
          bedrooms: 3,
          maxGuests: 8,
          mainCover: 'assets/logo-emblem.png',
          photos: [],
          description: ''
        });
        if (window.fsn?.info) {
          fsn.info('iCal Link Detected', 'iCal URL attached! Enter Property Name & Rate below (or paste /rooms/... link to auto-fetch photos).');
        }
        return;
      }

      const btn = document.getElementById('syncFetchBtn');
      const preview = document.getElementById('syncUrlPreviewArea');
      if (btn) { btn.disabled = true; btn.innerHTML = '⏳ Fetching...'; }
      if (preview) preview.innerHTML = '<div style="text-align:center;padding:24px;color:#64748B;">Connecting to Airbnb...</div>';

      try {
        if (!window.AIRBNB_IMPORTER) throw new Error('AIRBNB_IMPORTER module is not loaded.');

        const listingId = window.AIRBNB_IMPORTER.extractListingId(val);
        if (!listingId) throw new Error('Could not detect valid Airbnb listing ID (use airbnb.co.in/rooms/ID).');

        const html = await window.AIRBNB_IMPORTER.fetchListingHtml(listingId);
        const data = window.AIRBNB_IMPORTER.parseListing(html, listingId);
        window._fetchedListingData = data;

        const { data: dbRooms } = await window.sb.from('rooms').select('room_id, nickname, property_name, airbnb_ical_url, notes').order('room_id');
        const existingMatch = (dbRooms || []).find(r => {
          const idTag = `[AIRBNB_ID: ${listingId}]`;
          if (listingId && r.notes && r.notes.includes(idTag)) return true;
          if (icalVal && r.airbnb_ical_url && r.airbnb_ical_url.trim() === icalVal.trim()) return true;
          const nTitle = String(data.title || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          const nNick = String(r.nickname || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          return nNick && nTitle && (nTitle.includes(nNick) || nNick.includes(nTitle));
        });
        const nextId = existingMatch ? existingMatch.room_id : this.getNextRoomId(dbRooms || [], data.title);
        if (!icalVal && /^\d+$/.test(listingId)) {
          icalVal = `https://www.airbnb.co.in/calendar/ical/${listingId}.ics`;
          if (icalInput) icalInput.value = icalVal;
        }
        preview.innerHTML = this._buildSetupFormHtml(data, nextId, icalVal);
      } catch (err) {
        if (preview) {
          preview.innerHTML = `
            <div style="background:#FEF2F2;border:1px solid #FCA5A5;color:#991B1B;padding:16px;border-radius:10px;font-size:13px;">
              ⚠️ <b>Fetch Failed:</b> ${escapeHtml(err.message)}<br/>
              <span style="font-size:11.5px;color:#B91C1C;">Tip: Click "✍️ Manual Setup Form" above to enter the property name, rate, and iCal directly!</span>
            </div>
          `;
        }
      } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = '<span>🔍</span> Fetch &amp; Pre-Fill'; }
      }
    },

    async saveFetchedToCrm() {
      const data = window._fetchedListingData || {};
      const roomId = (document.getElementById('syncAssignCode')?.value || data.listingId || '').trim();
      const nick = (document.getElementById('syncPropNickname')?.value || data.title || roomId).trim();
      if (!roomId || !nick) {
        alert('Unit Code and Property Name are required!');
        return;
      }
      const rate = Number(document.getElementById('syncPropRate')?.value || 5500) || 5500;
      const addr = (document.getElementById('syncPropAddress')?.value || data.locality || 'Lucknow, Uttar Pradesh').trim();
      const careName = (document.getElementById('syncPropCareName')?.value || '').trim();
      const carePhone = (document.getElementById('syncPropCarePhone')?.value || '').trim();
      const mapLink = (document.getElementById('syncPropMapLink')?.value || '').trim();
      const icalUrl = (document.getElementById('syncAirbnbIcalInput')?.value || document.getElementById('syncPropIcalHidden')?.value || '').trim();
      const unitNo = roomId.replace(/^[A-Z]+-/, '');
      const btn = document.getElementById('btnSaveFullSetup');
      if (btn) { btn.disabled = true; btn.textContent = '⏳ Setting up CRM, Website & iCal...'; }

      try {
        const coverUrl = (data.mainCover && !String(data.mainCover).includes('logo-emblem')) ? String(data.mainCover).replace(/&amp;/g, '&') : '';
        const notesParts = [
          data.listingId ? `[AIRBNB_ID: ${data.listingId}]` : '[AUTO_SETUP_MODULE]',
          coverUrl ? `[COVER_IMG: ${coverUrl}]` : ''
        ].filter(Boolean);

        const record = {
          room_id: roomId,
          unit_no: unitNo,
          property_name: data.title || nick,
          nickname: nick,
          unit_type: data.bedrooms ? `${data.bedrooms}BHK Stay` : (/villa/i.test(nick) ? 'Luxury Villa' : 'Luxury Homestay'),
          rent_per_night: rate,
          max_guests: data.maxGuests || 8,
          address: addr,
          map_link: mapLink || null,
          caretaker_name: careName || null,
          caretaker_phone: carePhone || null,
          airbnb_ical_url: icalUrl || null,
          wifi_ssid: 'TUHH_Guest',
          wifi_password: 'Airbnb.in1',
          lock_type: 'Smart Lock',
          mode: 'On',
          bookable: true,
          notes: notesParts.join(' ')
        };

        const { error: rmErr } = await window.sb.from('rooms').upsert(record, { onConflict: 'room_id' });
        if (rmErr) throw rmErr;

        try {
          await window.sb.from('flats_status').upsert({
            room_id: roomId,
            status: 'Free',
            cleaning_status: 'Clean'
          }, { onConflict: 'room_id' });
        } catch(e) {}

        // Save to Website Showcase Data (`app_settings.tuhh_showcase_data`) so website & booking engine show it immediately
        try {
          const slug = nick.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || roomId.toLowerCase();
          const showcaseEntry = {
            id: roomId,
            slug,
            name: nick,
            property_name: record.property_name,
            type: record.unit_type,
            category: /villa|house/i.test(nick + ' ' + record.unit_type) ? 'villa' : 'flat',
            area: /lulu|medanta|golf|madhav/i.test(addr) ? 'lulu' : 'gomti',
            area_name: addr,
            address: addr,
            rating: data.rating || 4.95,
            reviews: 1,
            max_guests: record.max_guests,
            bedrooms: data.bedrooms || 3,
            bathrooms: data.bathrooms || 3,
            beds: `${data.beds || data.bedrooms || 3} Beds`,
            base_price: rate,
            airbnb_price: Math.round(rate * 1.18),
            cover_image: data.mainCover || 'assets/logo-emblem.png',
            map_link: mapLink || '',
            photos: data.categorizedPhotos || { all: data.photos || [] },
            description: data.description || `${nick} in ${addr} — Luxury direct-book stay by The Unique Haven Homes.`
          };
          const { data: scRow } = await window.sb.from('app_settings').select('value').eq('key', 'tuhh_showcase_data').maybeSingle();
          let scObj = {};
          try { scObj = scRow?.value ? JSON.parse(scRow.value) : {}; } catch(e) {}
          scObj[roomId] = showcaseEntry;
          await window.sb.from('app_settings').upsert({
            key: 'tuhh_showcase_data',
            value: JSON.stringify(scObj),
            updated_at: new Date().toISOString()
          }, { onConflict: 'key' });
          if (data.photos?.length) {
            localStorage.setItem('tuhh_room_photos_' + roomId, JSON.stringify(data.photos));
          }
        } catch (scErr) {
          console.warn('Showcase website sync warning:', scErr.message);
        }

        // Trigger immediate iCal sync if iCal URL was provided
        if (icalUrl && window.ICAL_SYNC && typeof window.ICAL_SYNC.syncProperty === 'function') {
          try {
            await window.ICAL_SYNC.syncProperty(record);
          } catch (icErr) {
            console.warn('Initial iCal sync notice:', icErr.message);
          }
        }

        if (window.fsn) fsn.success('Full Setup Complete', `🎉 ${nick} (${roomId}) added to CRM, Website & iCal Sync!`);
        document.getElementById('propAutoSyncModalOverlay')?.remove();
        window._calDataCache = null;
        if (typeof window.renderManageRooms === 'function') window.renderManageRooms();
      } catch(err) {
        alert('Error saving property: ' + err.message);
        if (btn) { btn.disabled = false; btn.textContent = '⚡ Auto-Setup Everywhere (CRM + Website + Booking + iCal Sync)'; }
      }
    },

    // ─── 9. Tab 3: Paste Raw Listings Text (Host Dashboard) ───
    renderBulkTab(container) {
      container.innerHTML = `
        <div>
          <label style="font-weight:700;font-size:13px;display:block;margin-bottom:6px;color:#0F172A;">
            📋 Paste Airbnb Listings Text (from <a href="https://www.airbnb.co.in/hosting/listings" target="_blank" rel="noopener" style="color:#2563EB;">hosting/listings</a>):
          </label>
          <textarea id="syncBulkTextarea" placeholder="The Chill Zone&#10;Home&#10;Ahmamau, India&#10;Listed&#10;&#10;The Crown Jewel&#10;Home&#10;Ahmamau, India&#10;Listed" style="width:100%;height:140px;box-sizing:border-box;border:1.5px solid #CBD5E1;border-radius:10px;padding:10px;font-family:monospace;font-size:12px;outline:none;margin-bottom:10px;"></textarea>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <div style="font-size:11.5px;color:#64748B;">Format: Title, Type, Location, Status lines or tab-delimited text.</div>
            <button onclick="window.PROPERTY_SYNC_ENGINE.parseBulkText()" style="background:#0F172A;color:#fff;border:none;padding:9px 18px;border-radius:8px;font-weight:700;font-size:13px;cursor:pointer;">
              ⚡ Scan &amp; Detect New Properties
            </button>
          </div>
          <div id="syncBulkPreviewArea"></div>
        </div>
      `;
    },

    async parseBulkText() {
      const txt = document.getElementById('syncBulkTextarea')?.value || '';
      if (!txt.trim()) { alert('Please paste listings text first!'); return; }

      const preview = document.getElementById('syncBulkPreviewArea');
      if (preview) preview.innerHTML = '<div style="text-align:center;padding:16px;color:#64748B;">Parsing listings &amp; checking CRM database...</div>';

      // Parse lines
      const rawLines = txt.split('\n').map(l => l.trim()).filter(Boolean);
      const parsedItems = [];

      // Detect table lines or multi-line items
      for (let i = 0; i < rawLines.length; i++) {
        const line = rawLines[i];
        if (/^(Listing|Type|Location|Status)$/i.test(line)) continue;

        // Check if tab-separated or pipe-separated
        if (line.includes('\t') || line.includes('|')) {
          const parts = line.split(/[\t|]/).map(p => p.trim()).filter(Boolean);
          if (parts.length >= 1) {
            parsedItems.push({
              title: parts[0],
              type: parts[1] || 'Entire Home',
              location: parts[2] || 'Lucknow, India',
              status: parts[3] || 'Listed'
            });
          }
        } else {
          // Check if sequence: Title, Type, Location, Status
          if (i + 3 < rawLines.length && (/Listed|Unlisted/i.test(rawLines[i + 3]) || /Listed|Unlisted/i.test(rawLines[i + 2]))) {
            parsedItems.push({
              title: line,
              type: rawLines[i + 1] || 'Entire Home',
              location: rawLines[i + 2] || 'Lucknow, India',
              status: rawLines[i + 3] || 'Listed'
            });
            i += 3;
          } else {
            // Single line title
            parsedItems.push({
              title: line,
              type: 'Entire Home',
              location: 'Lucknow, India',
              status: 'Listed'
            });
          }
        }
      }

      // Check against current DB rooms
      const { data: dbRooms } = await window.sb.from('rooms').select('room_id, property_name, nickname').order('room_id');
      const existing = (dbRooms || []);
      const existingNames = new Set(existing.map(r => (r.property_name || '').toLowerCase().trim()));
      const existingNicks = new Set(existing.map(r => (r.nickname || '').toLowerCase().trim()));

      const finalItems = parsedItems.map(p => {
        const isExists = existingNames.has(p.title.toLowerCase().trim()) || existingNicks.has(p.title.toLowerCase().trim());
        return { ...p, isNew: !isExists };
      });

      const newOnly = finalItems.filter(p => p.isNew);
      window._pendingBulkItems = newOnly;

      preview.innerHTML = `
        <div style="border:1px solid #E2E8F0;border-radius:12px;padding:14px;background:#FAFBFD;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <div style="font-size:13px;font-weight:800;color:#0F172A;">
              Parsed <b>${finalItems.length}</b> items: <span style="color:#059669;">${newOnly.length} New to CRM</span> &bull; <span style="color:#64748B;">${finalItems.length - newOnly.length} Already Registered</span>
            </div>
            ${newOnly.length > 0 ? `
              <button onclick="window.PROPERTY_SYNC_ENGINE.saveBulkItemsToCrm()" style="background:linear-gradient(135deg, #10B981 0%, #059669 100%);color:#fff;border:none;border-radius:8px;padding:8px 16px;font-size:12px;font-weight:800;cursor:pointer;box-shadow:0 2px 6px rgba(16,185,129,0.3);">
                🚀 Auto-Fill ${newOnly.length} New Properties
              </button>
            ` : ''}
          </div>
          <div style="max-height:260px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">
            ${finalItems.map(item => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:#fff;border:1px solid ${item.isNew ? '#86EFAC' : '#E2E8F0'};border-radius:8px;">
                <div>
                  <span style="font-weight:700;font-size:12.5px;color:#0F172A;">${escapeHtml(item.title)}</span>
                  <div style="font-size:11px;color:#64748B;">📍 ${escapeHtml(item.location)} &bull; ${escapeHtml(item.type)}</div>
                </div>
                <div>
                  <span style="background:${item.isNew ? '#DCFCE7' : '#F1F5F9'};color:${item.isNew ? '#15803D' : '#64748B'};font-weight:800;font-size:11px;padding:3px 8px;border-radius:12px;">
                    ${item.isNew ? 'NEW' : 'ALREADY IN CRM'}
                  </span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    },

    async saveBulkItemsToCrm() {
      const items = window._pendingBulkItems || [];
      if (!items.length) return;

      if (!confirm(`Auto-fill all ${items.length} new properties into CRM?`)) return;

      try {
        const { data: dbRooms } = await window.sb.from('rooms').select('room_id').order('room_id');
        let current = dbRooms || [];
        let count = 0;

        for (const item of items) {
          const nextId = this.getNextRoomId(current, item.title);
          const unitNo = nextId.replace(/^[A-Z]+-/, '');

          const record = {
            room_id: nextId,
            unit_no: unitNo,
            property_name: item.title,
            nickname: item.title.split(/[:|]/)[0].trim(),
            unit_type: item.type || 'Luxury Stay',
            rent_per_night: 4000,
            max_guests: 6,
            address: item.location || 'Lucknow, Uttar Pradesh',
            wifi_ssid: 'TUHH_Guest',
            wifi_password: 'Welcome@TUHH2026',
            lock_type: 'Smart Lock',
            mode: item.status?.toLowerCase() === 'unlisted' ? 'Off' : 'Active',
            bookable: item.status?.toLowerCase() !== 'unlisted',
            cover_image: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80',
            notes: '[BULK_IMPORTED_FROM_AIRBNB]'
          };

          await window.sb.from('rooms').upsert(record, { onConflict: 'room_id' });
          try {
            await window.sb.from('flats_status').upsert({
              room_id: nextId,
              status: 'Free',
              cleaning_status: 'Clean'
            }, { onConflict: 'room_id' });
          } catch(e) {}

          current.push({ room_id: nextId });
          count++;
        }

        if (window.fsn) fsn.success('Bulk Sync Done', `🎉 Auto-filled ${count} properties into CRM!`);
        document.getElementById('propAutoSyncModalOverlay')?.remove();
        if (typeof window.renderManageRooms === 'function') window.renderManageRooms();
      } catch(err) {
        alert('Error saving bulk items: ' + err.message);
      }
    }
  };

  // Expose global shortcut
  window.openPropertyAutoSyncModal = function(tab = 'catalog', prefill = {}) {
    window.PROPERTY_SYNC_ENGINE.openModal(tab, prefill);
  };

})(window);
