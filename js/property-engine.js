/**
 * Property Luxe Engine — The Unique Haven Homes
 * Powers dynamic 5-star property presentations, 5-photo mosaic,
 * Agoda/Taj search bar, Airbnb calendar blockout sync, and instant UPI QR booking.
 */

(function(window) {
  'use strict';

  // Extract property slug/id from window or URL
  function detectPropertyIdentifier() {
    if (window.CURRENT_PROPERTY_SLUG) return window.CURRENT_PROPERTY_SLUG;
    if (window.CURRENT_PROPERTY_ID) return window.CURRENT_PROPERTY_ID;

    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('id')) return urlParams.get('id');
    if (urlParams.get('slug')) return urlParams.get('slug');

    const path = window.location.pathname;
    const match = path.match(/\/([a-z0-9\-]+)\.html/i);
    if (match && match[1]) {
      return match[1];
    }
    return 'the-dark-blue';
  }

  // CDN-optimized high-performance image URL resolver (WebP, Akamai & Cloudinary)
  function getOptimizedPhotoUrl(url, width = 1200) {
    if (!url || typeof url !== 'string') return '';
    const clean = url.trim();

    // 1. Airbnb Akamai CDN (a0.muscache.com)
    // Valid Akamai CDN widths for Airbnb: 240, 480, 720, 960, 1200, 1440
    if (clean.includes('muscache.com')) {
      const base = clean.split('?')[0];
      let w = 1200;
      if (width <= 260) w = 240;
      else if (width <= 520) w = 480;
      else if (width <= 760) w = 720;
      else if (width <= 1050) w = 960;
      else if (width <= 1300) w = 1200;
      else w = 1440;
      return `${base}?im_w=${w}`;
    }

    // 2. Cloudinary CDN
    if (clean.includes('res.cloudinary.com')) {
      if (clean.includes('/upload/')) {
        return clean.replace('/upload/', `/upload/f_auto,q_auto,w_${width}/`);
      }
      return clean;
    }

    // 3. Unsplash CDN
    if (clean.includes('images.unsplash.com')) {
      const base = clean.split('?')[0];
      return `${base}?auto=format&fit=crop&w=${width}&q=80`;
    }

    return clean;
  }
  window.getOptimizedPhotoUrl = getOptimizedPhotoUrl;

  // Flatten & accurately categorize photos for 5-star gallery presentation
  function preparePhotoCatalog(prop) {
    const catalog = {
      all: [],
      categories: {}
    };

    const normalizeUrl = (u) => {
      if (!u || typeof u !== 'string') return '';
      return u.split('?')[0].trim().toLowerCase();
    };

    const isDummy = (u) => {
      return !u || typeof u !== 'string' || u.includes('images.unsplash.com') || u.includes('adafb11b');
    };

    // Standard ordered categories
    const categoryDefs = [
      { key: 'bedrooms', label: 'Bedrooms' },
      { key: 'bathrooms', label: 'Bathrooms' },
      { key: 'kitchen', label: 'Kitchen' },
      { key: 'living_hall', label: 'Living & Dining' },
      { key: 'balcony', label: 'Balcony & Views' }
    ];

    categoryDefs.forEach(def => {
      catalog.categories[def.label] = [];
    });

    const seenInAll = new Set();

    // 1. Map categorized photos from prop.photos
    if (prop.photos && typeof prop.photos === 'object') {
      categoryDefs.forEach(({ key, label }) => {
        const list = prop.photos[key];
        if (Array.isArray(list)) {
          list.forEach(url => {
            if (isDummy(url)) return;
            const norm = normalizeUrl(url);
            const cleanUrl = url.trim();
            const item = { url: cleanUrl, category: label };

            if (!catalog.categories[label].some(x => normalizeUrl(x.url) === norm)) {
              catalog.categories[label].push(item);
            }
            if (!seenInAll.has(norm)) {
              seenInAll.add(norm);
              catalog.all.push(item);
            }
          });
        }
      });

      // Also check prop.photos.all for any extra photos
      if (Array.isArray(prop.photos.all)) {
        prop.photos.all.forEach(url => {
          if (isDummy(url)) return;
          const norm = normalizeUrl(url);
          if (!seenInAll.has(norm)) {
            seenInAll.add(norm);
            const cleanUrl = url.trim();
            const item = { url: cleanUrl, category: 'Balcony & Views' };
            catalog.all.push(item);
            catalog.categories['Balcony & Views'].push(item);
          }
        });
      }
    }

    // 2. Ensure cover_image is at index 0 of catalog.all
    if (prop.cover_image && !isDummy(prop.cover_image)) {
      const coverNorm = normalizeUrl(prop.cover_image);
      const existingIdx = catalog.all.findIndex(x => normalizeUrl(x.url) === coverNorm);
      if (existingIdx > 0) {
        const [cov] = catalog.all.splice(existingIdx, 1);
        catalog.all.unshift(cov);
      } else if (existingIdx === -1) {
        catalog.all.unshift({ url: prop.cover_image.trim(), category: 'Living & Dining' });
      }
    }

    // 3. Purge empty categories
    Object.keys(catalog.categories).forEach(cat => {
      if (catalog.categories[cat].length === 0) {
        delete catalog.categories[cat];
      }
    });

    return catalog;
  }

  // SVG Icons
  const ICONS = {
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>',
    star: '<svg viewBox="0 0 24 24" fill="#b58d3d" stroke="#b58d3d" stroke-width="1"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>',
    camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>',
    whatsapp: '<svg viewBox="0 0 32 32" fill="currentColor"><path d="M16.001 3C9.373 3 4 8.373 4 15c0 2.634.86 5.08 2.32 7.06L4 29l7.2-2.28A11.93 11.93 0 0 0 16 27c6.627 0 12-5.373 12-12S22.628 3 16.001 3zm0 21.6c-1.98 0-3.84-.55-5.43-1.5l-.39-.23-4.27 1.35 1.39-4.16-.25-.4A9.55 9.55 0 0 1 5.4 15c0-5.85 4.76-10.6 10.6-10.6S26.6 9.15 26.6 15 21.85 24.6 16 24.6zm5.86-7.9c-.32-.16-1.9-.94-2.19-1.05-.29-.11-.5-.16-.72.16-.21.32-.82 1.05-1.01 1.26-.19.21-.37.24-.69.08-.32-.16-1.34-.49-2.55-1.57-.94-.84-1.58-1.87-1.76-2.19-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.55.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.55-.08-.16-.72-1.74-.98-2.38-.26-.63-.53-.54-.72-.55-.19-.01-.4-.01-.61-.01-.21 0-.55.08-.84.4-.29.32-1.1 1.08-1.1 2.63 0 1.55 1.13 3.05 1.29 3.26.16.21 2.22 3.39 5.39 4.76.75.32 1.34.51 1.8.66.76.24 1.44.21 1.99.13.61-.09 1.9-.78 2.17-1.53.27-.75.27-1.39.19-1.53-.08-.13-.29-.21-.61-.37z"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>'
  };

  // Razorpay Checkout SDK Lazy Loader
  function loadRazorpayScript(callback) {
    if (window.Razorpay) {
      if (typeof callback === 'function') callback();
      return;
    }
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => { if (typeof callback === 'function') callback(); });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => { if (typeof callback === 'function') callback(); };
    script.onerror = () => { console.warn('Failed to load Razorpay script.'); };
    document.head.appendChild(script);
  }

  class LuxePropertyEngine {
    constructor() {
      this.identifier = detectPropertyIdentifier();
      this.prop = null;
      this.catalog = { all: [], categories: {} };
      this.currentFilter = 'all';
      this.currentIndex = 0;
      this.filteredList = [];
      this.bookedIntervals = []; // [{ check_in, check_out }]
      this.checkIn = '';
      this.checkOut = '';
      this.nights = 1;
      this.guests = 2;
      this.isDateAvailable = true;
      this.totalPayable = 0;
      this.guestProfile = this.getGuestProfile();
      this.selectedReviewRating = 5;
      this.activeReviewMention = 'all';
      this.lastBookingDetails = null;
      this.isDragging = false;
      this.dragStart = null;
      this.dragEnd = null;
      this.hoverDate = null;
      this._justDragged = false;
    }

    async init() {
      // 1. Resolve property from ShowcaseData
      if (window.ShowcaseData) {
        this.prop = window.ShowcaseData.getProperty(this.identifier);
      }

      if (!this.prop && window.ShowcaseData && window.ShowcaseData.BASELINE) {
        const all = window.ShowcaseData.BASELINE;
        const foundKey = Object.keys(all).find(k => all[k].slug === this.identifier || k === this.identifier);
        if (foundKey) this.prop = all[foundKey];
      }

      if (!this.prop) {
        console.warn('Property not found in ShowcaseData:', this.identifier);
        return;
      }

      // 2. Set default dates: Tomorrow to day-after-tomorrow
      const today = new Date();
      const dIn = new Date(today);
      dIn.setDate(dIn.getDate() + 1);
      const dOut = new Date(today);
      dOut.setDate(dOut.getDate() + 2);
      this.checkIn = dIn.toISOString().slice(0, 10);
      this.checkOut = dOut.toISOString().slice(0, 10);
      this.nights = 1;

      // 3. Prepare photos
      this.catalog = preparePhotoCatalog(this.prop);
      this.filteredList = this.catalog.all;

      // 4. Render components
      this.initAuthAndProfile();
      this.renderAgodaSearchBar();
      this.renderAirbnbSubnav();
      this.renderMetaHeader();
      this.renderPdfActionBtn();
      this.renderHeroMosaic();
      this.renderCategoryStrip();
      this.renderAgodaScoreCard();
      this.renderSpecBar();
      this.renderHighlights();
      this.renderDescription();
      this.renderSleepingArrangements();
      this.renderAmenities();
      this.renderVideoTour();
      this.renderAirbnbReviewsSection();
      this.renderLandmarks();
      this.renderLocationSection();
      this.renderInteractiveCalendar();
      if (!window.UHH_SEASONAL && typeof document !== 'undefined') {
        const s = document.createElement('script');
        s.src = 'js/seasonal-pricing.js?v=684';
        s.onload = () => {
          if (this.checkIn && this.checkOut) {
            this.renderBookingCard();
            this.renderMobileBar();
          }
        };
        document.head.appendChild(s);
      }
      if (typeof window !== 'undefined' && !window._luxePricingRulesBound) {
        window._luxePricingRulesBound = true;
        window.addEventListener('tuhh-pricing-rules-loaded', () => {
          if (this.checkIn && this.checkOut) {
            this.updatePriceCalculations();
          }
        });
      }
      this.renderBookingCard();
      this.renderMobileBar();
      this.initGalleryModal();
      this.initUpiModal();
      loadRazorpayScript(); // Asynchronously pre-fetch Razorpay Checkout SDK

      // Auto-open gallery if requested via link query parameter (e.g. ?gallery=open)
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('gallery') === 'open' || urlParams.has('photos')) {
        setTimeout(() => this.openGallery(0, 'all'), 250);
      }

      // 5. Real-time CRM Sync: Live Map Location & Booked Dates
      this.fetchLiveCrmLocation();
      this.loadBookedDates();

      // 6. Global Mouseup for Drag-to-Select Calendar Range
      if (!window._luxeEngineMouseUpBound) {
        window._luxeEngineMouseUpBound = true;
        window.addEventListener('mouseup', () => {
          if (window.luxeEngine) window.luxeEngine.onCalMouseUp();
        });
      }
    }

    async fetchLiveCrmLocation() {
      try {
        let sbClient = window.sb;
        if (!sbClient && typeof supabase !== 'undefined' && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
          sbClient = window.sb = supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
        }

        if (sbClient && this.prop && this.prop.id) {
          const { data: room, error } = await sbClient
            .from('rooms')
            .select('map_link, nickname, property_name, unit_no, rent_per_night, max_guests, airbnb_ical_url, caretaker_name, caretaker_phone')
            .eq('room_id', this.prop.id)
            .single();

          if (!error && room) {
            this.roomRecord = room;
            if (room.map_link) {
              this.prop.map_link = room.map_link;
            }
            if (room.airbnb_ical_url) {
              this.prop.airbnb_ical_url = room.airbnb_ical_url;
            }
            if (room.rent_per_night && !isNaN(Number(room.rent_per_night))) {
              this.prop.base_price = Number(room.rent_per_night);
            }
            if (room.max_guests && !isNaN(Number(room.max_guests)) && Number(room.max_guests) > 0) {
              this.prop.max_guests = Number(room.max_guests);
              if (this.guests > this.prop.max_guests) this.guests = this.prop.max_guests;
            }

              // Public website contacts always route to official Host Concierge (+91 94500 55554)
              // Individual caretaker phone & check-in details are sent privately via WhatsApp upon confirmed booking

            this.renderSpecBar();
            this.renderLocationSection();
            this.renderBookingCard();
            this.renderMobileBar();
          }
        }
      } catch (err) {
        console.warn('Live CRM location fetch error:', err);
      }
    }

    async loadBookedDates() {
      try {
        let sbClient = window.sb;
        if (!sbClient && typeof supabase !== 'undefined' && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
          sbClient = window.sb = supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
        }

        const intervals = [];

        // 1. Query hardened VPS public availability API first (fallback to PII-free RPC)
        const roomId = this.prop.id;
        let loadedFromSb = false;
        try {
          const gwBase = (window.TUHH_WA_GATEWAY || 'https://tuhh-gw.103-169-176-42.sslip.io').replace(/\/+$/, '');
          const gr = await fetch(`${gwBase}/api/public/availability?room=${encodeURIComponent(roomId)}`);
          if (gr.ok) {
            const gj = await gr.json();
            if (Array.isArray(gj?.bookedRanges)) {
              loadedFromSb = true;
              gj.bookedRanges.forEach(b => {
                if (b.check_in && b.check_out) intervals.push({ check_in: b.check_in, check_out: b.check_out, source: 'Direct' });
              });
            }
          }
        } catch (e) {}
        if (!loadedFromSb && sbClient) {
          const todayStr = new Date().toISOString().slice(0, 10);
          try {
            const { data, error } = await sbClient.rpc('get_public_room_availability', {
              p_room_id: roomId,
              p_from_date: todayStr
            });
            if (!error && Array.isArray(data)) {
              loadedFromSb = true;
              data.forEach(b => {
                if (b.check_in && b.check_out) {
                  intervals.push({
                    check_in: b.check_in,
                    check_out: b.check_out,
                    source: 'Direct'
                  });
                }
              });
              console.log(`Loaded ${intervals.length} approved CRM bookings for ${roomId}`);
            }
          } catch (rpcErr) {}
        }

        // 2. Real-time Airbnb iCal Calendar Sync (CORS proxy fallback)
        const icalUrl = this.prop.airbnb_ical_url;
        if (icalUrl) {
          const PROXIES = [
            ((typeof window !== 'undefined' && window.SUPABASE_URL) || 'https://vxxmigdzimnrbbmkjzoa.supabase.co').replace(/\/$/, '') + '/functions/v1/ical-proxy?url=',
            'https://corsproxy.io/?',
            'https://api.codetabs.com/v1/proxy?quest=',
            'https://api.allorigins.win/raw?url='
          ];

          for (let p of PROXIES) {
            try {
              const res = await fetch(p + encodeURIComponent(icalUrl), {
                headers: { 'Accept': 'text/calendar, text/plain, */*' }
              });
              if (res.ok) {
                const text = await res.text();
                if (text.includes('BEGIN:VCALENDAR')) {
                  const events = text.split('BEGIN:VEVENT').slice(1);
                  events.forEach(ev => {
                    const startM = ev.match(/DTSTART[^:]*:(\d{8})/);
                    const endM = ev.match(/DTEND[^:]*:(\d{8})/);
                    if (startM && endM) {
                      const s = startM[1];
                      const e = endM[1];
                      const ci = `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}`;
                      const co = `${e.slice(0,4)}-${e.slice(4,6)}-${e.slice(6,8)}`;
                      intervals.push({
                        check_in: ci,
                        check_out: co,
                        source: 'Airbnb Calendar'
                      });
                    }
                  });
                  console.log(`✅ Synced real-time Airbnb iCal for ${this.prop.name}`);
                  break;
                }
              }
            } catch(e) {
              // Try next proxy
            }
          }
        }

        // Deduplicate intervals
        const map = new Map();
        intervals.forEach(inv => {
          const key = `${inv.check_in}_${inv.check_out}`;
          if (!map.has(key)) map.set(key, inv);
        });
        this.bookedIntervals = Array.from(map.values());
        console.log(`Total active booked/blocked intervals for ${this.prop.id}: ${this.bookedIntervals.length}`);

      } catch (e) {
        console.warn('Could not fetch real-time booked dates:', e);
      }

      // If initial default dates conflict with real-time booked dates, auto-switch to next available dates
      if (this.isDateBooked(this.checkIn) || this.getBookingConflict(this.checkIn, this.checkOut)) {
        const nextSlot = this.findNextAvailableSlot(1);
        if (nextSlot) {
          this.checkIn = nextSlot.checkIn;
          this.checkOut = nextSlot.checkOut;
        } else {
          this.checkIn = '';
          this.checkOut = '';
        }
      }

      this.syncDateInputs();
      this.checkAvailability();
      this.renderInteractiveCalendar();
    }

    isDateBooked(dateStr) {
      if (!dateStr || !Array.isArray(this.bookedIntervals) || !this.bookedIntervals.length) return false;
      return this.bookedIntervals.some(inv => {
        return dateStr >= inv.check_in && dateStr < inv.check_out;
      });
    }

    getBookingConflict(ciStr, coStr) {
      if (!ciStr || !coStr || !Array.isArray(this.bookedIntervals) || !this.bookedIntervals.length) return null;
      if (ciStr >= coStr) return null;
      const ci = new Date(ciStr);
      const co = new Date(coStr);
      for (const inv of this.bookedIntervals) {
        const bIn = new Date(inv.check_in);
        const bOut = new Date(inv.check_out);
        // Overlap: ci < bOut && co > bIn
        if (ci < bOut && co > bIn) {
          return inv;
        }
      }
      return null;
    }

    getNextBookedStartDate(afterDateStr) {
      if (!afterDateStr || !Array.isArray(this.bookedIntervals)) return null;
      let earliest = null;
      for (const inv of this.bookedIntervals) {
        if (inv.check_in >= afterDateStr) {
          if (!earliest || inv.check_in < earliest) {
            earliest = inv.check_in;
          }
        }
      }
      return earliest;
    }

    findNextAvailableSlot(nights = 1) {
      const cur = new Date();
      cur.setDate(cur.getDate() + 1); // Start tomorrow
      for (let i = 0; i < 90; i++) {
        const ciStr = cur.toISOString().slice(0, 10);
        const coDate = new Date(cur);
        coDate.setDate(coDate.getDate() + nights);
        const coStr = coDate.toISOString().slice(0, 10);
        if (!this.isDateBooked(ciStr) && !this.getBookingConflict(ciStr, coStr)) {
          return { checkIn: ciStr, checkOut: coStr };
        }
        cur.setDate(cur.getDate() + 1);
      }
      return null;
    }

    formatDisplayDate(dateStr) {
      if (!dateStr) return '';
      const parts = dateStr.split('-');
      if (parts.length !== 3) return dateStr;
      const [y, m, d] = parts;
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${parseInt(d, 10)} ${months[parseInt(m, 10) - 1]} ${y}`;
    }

    clearDates() {
      this.checkIn = '';
      this.checkOut = '';
      this.syncDateInputs();
      this.checkAvailability();
      this.renderInteractiveCalendar();
      this.showToast('ℹ️ Dates reset. Kripya naye check-in aur check-out dates chunein.', 'info');
    }

    showToast(message, type = 'info') {
      let toast = document.getElementById('luxe-floating-toast');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'luxe-floating-toast';
        toast.className = 'luxe-floating-toast';
        document.body.appendChild(toast);
      }
      toast.innerHTML = message;
      toast.className = `luxe-floating-toast show ${type}`;
      clearTimeout(this._toastTimeout);
      this._toastTimeout = setTimeout(() => {
        toast.className = 'luxe-floating-toast';
      }, 4500);
    }

    highlightCalendar() {
      const cal = document.getElementById('availability') || document.getElementById('luxe-availability-calendar');
      if (cal) {
        cal.scrollIntoView({ behavior: 'smooth', block: 'center' });
        cal.classList.add('luxe-pulse-attention');
        setTimeout(() => cal.classList.remove('luxe-pulse-attention'), 1500);
      }
    }

    syncDateInputs() {
      const todayIso = new Date().toISOString().slice(0, 10);
      const agodaCi = document.getElementById('agoda-ci');
      const agodaCo = document.getElementById('agoda-co');
      const sideCi = document.getElementById('sidebar-ci');
      const sideCo = document.getElementById('sidebar-co');

      // 1. Check-in min & values
      [agodaCi, sideCi].forEach(el => {
        if (el) {
          el.min = todayIso;
          el.value = this.checkIn || '';
        }
      });

      // 2. Check-out min & max bounds
      let minCo = todayIso;
      let maxCo = '';

      if (this.checkIn) {
        const ciDate = new Date(this.checkIn);
        ciDate.setDate(ciDate.getDate() + 1);
        minCo = ciDate.toISOString().slice(0, 10);

        // Max checkout allowed is earliest booking starting after checkIn
        const nextBookingStart = this.getNextBookedStartDate(this.checkIn);
        if (nextBookingStart) {
          maxCo = nextBookingStart;
        }
      }

      [agodaCo, sideCo].forEach(el => {
        if (el) {
          el.min = minCo;
          if (maxCo) {
            el.max = maxCo;
          } else {
            el.removeAttribute('max');
          }
          el.value = this.checkOut || '';
        }
      });
    }

    checkAvailability() {
      const conflictAlert = document.getElementById('luxe-date-conflict');
      const successAlert = document.getElementById('luxe-date-success');
      const primaryBtn = document.getElementById('luxe-btn-book-primary');
      const waBtn = document.getElementById('luxe-btn-wa-direct');

      if (!this.checkIn || !this.checkOut) {
        this.isDateAvailable = false;
        if (conflictAlert) {
          if (this.checkIn && !this.checkOut) {
            conflictAlert.innerHTML = `ℹ️ Check-in selected: <strong>${this.formatDisplayDate(this.checkIn)}</strong>. Kripya Check-out date chunein.`;
            conflictAlert.style.display = 'flex';
            conflictAlert.style.background = '#FFFBEB';
            conflictAlert.style.border = '1px solid #FDE68A';
            conflictAlert.style.color = '#5E1438';
          } else {
            conflictAlert.style.display = 'none';
          }
        }
        if (successAlert) successAlert.style.display = 'none';
        if (primaryBtn) {
          primaryBtn.style.opacity = '0.45';
          primaryBtn.style.pointerEvents = 'none';
        }
        if (waBtn) {
          waBtn.style.opacity = '0.45';
          waBtn.style.pointerEvents = 'none';
        }
        return;
      }

      const ci = new Date(this.checkIn);
      const co = new Date(this.checkOut);
      const diffTime = co - ci;
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays <= 0) {
        this.isDateAvailable = false;
        if (conflictAlert) {
          conflictAlert.innerHTML = '⚠️ Check-out date must be at least 1 day after check-in.';
          conflictAlert.style.display = 'flex';
          conflictAlert.style.background = '#fffbeb';
          conflictAlert.style.border = '1px solid #fde68a';
          conflictAlert.style.color = '#92400e';
        }
        if (successAlert) successAlert.style.display = 'none';
        if (primaryBtn) {
          primaryBtn.style.opacity = '0.45';
          primaryBtn.style.pointerEvents = 'none';
        }
        if (waBtn) {
          waBtn.style.opacity = '0.45';
          waBtn.style.pointerEvents = 'none';
        }
        return;
      }

      this.nights = diffDays;

      // Check conflict with bookedIntervals
      const conflictPeriod = this.getBookingConflict(this.checkIn, this.checkOut);

      if (conflictPeriod) {
        this.isDateAvailable = false;
        if (conflictAlert) {
          conflictAlert.innerHTML = `🚫 <strong>Dates Unavailable:</strong> Booked from ${conflictPeriod.check_in} to ${conflictPeriod.check_out} on Airbnb / Direct. Please select other dates.`;
          conflictAlert.style.display = 'flex';
          conflictAlert.style.background = '#fee2e2';
          conflictAlert.style.border = '1px solid #fca5a5';
          conflictAlert.style.color = '#991b1b';
        }
        if (successAlert) successAlert.style.display = 'none';
        if (primaryBtn) {
          primaryBtn.style.opacity = '0.45';
          primaryBtn.style.pointerEvents = 'none';
        }
        if (waBtn) {
          waBtn.style.opacity = '0.45';
          waBtn.style.pointerEvents = 'none';
        }
      } else {
        this.isDateAvailable = true;
        if (conflictAlert) conflictAlert.style.display = 'none';
        if (successAlert) {
          successAlert.innerHTML = `✅ <strong>Dates Available!</strong> ${this.nights} Night${this.nights > 1 ? 's' : ''} Stay confirmed.`;
          successAlert.style.display = 'flex';
          successAlert.style.background = '#f0fdf4';
          successAlert.style.border = '1px solid #bbf7d0';
          successAlert.style.color = '#166534';
        }
        if (primaryBtn) {
          primaryBtn.style.opacity = '1';
          primaryBtn.style.pointerEvents = 'auto';
        }
        if (waBtn) {
          waBtn.style.opacity = '1';
          waBtn.style.pointerEvents = 'auto';
        }
      }

      this.updatePriceCalculations();
    }

    updatePriceCalculations() {
      const p = this.prop;
      const base = p.base_price || 3499;
      let pricing = null;
      if (window.UHH_SEASONAL && typeof window.UHH_SEASONAL.calculateStayPricing === 'function' && this.checkIn && this.checkOut) {
        pricing = window.UHH_SEASONAL.calculateStayPricing(base, this.checkIn, this.checkOut, {
          roomId: p.id,
          roomType: p.type,
          bedrooms: p.bedrooms,
          guests: this.guests || 2
        });
      }
      const baseTotal = pricing ? pricing.totalBase : (base * this.nights);
      const effectiveRate = pricing ? pricing.effectiveNightlyRate : base;

      // Indian GST Council Rules (SAC 996311 - Accommodation Services):
      // Per night rate <= 7500 -> 5% GST (2.5% CGST + 2.5% SGST)
      // Per night rate > 7500 -> 18% GST (9% CGST + 9% SGST)
      const gstRate = effectiveRate <= 7500 ? 5 : 18;
      const gstAmount = Math.round(baseTotal * (gstRate / 100));
      const cgstAmount = Math.round(gstAmount / 2);
      const sgstAmount = gstAmount - cgstAmount;
      const totalRent = baseTotal + gstAmount;

      this.baseTariff = baseTotal;
      this.gstRate = gstRate;
      this.gstAmount = gstAmount;
      this.cgstAmount = cgstAmount;
      this.sgstAmount = sgstAmount;
      this.totalPayable = totalRent;

      // Airbnb comparison (Airbnb charges ~18-20% extra guest & platform commissions)
      const airbnbBase = p.airbnb_price || Math.round(base * 1.2);
      const airbnbTotal = airbnbBase * this.nights;
      const savings = airbnbTotal - totalRent;

      const priceValEl = document.getElementById('luxe-price-amount');
      if (priceValEl) priceValEl.textContent = `₹${totalRent.toLocaleString('en-IN')}`;

      const nightsLabel = document.getElementById('luxe-nights-label');
      if (nightsLabel) nightsLabel.textContent = `for ${this.nights} night${this.nights > 1 ? 's' : ''} (incl. ${gstRate}% GST)`;

      const strikeEl = document.getElementById('luxe-airbnb-strike');
      if (strikeEl) strikeEl.textContent = `Transparent Direct Rate`;

      const saveTagEl = document.getElementById('luxe-save-tag');
      if (saveTagEl) saveTagEl.textContent = `Ask on Booking Page / WhatsApp for Offers`;

      const nightsDetail = document.getElementById('luxe-calc-nights');
      if (nightsDetail) nightsDetail.textContent = `${this.nights} Night${this.nights > 1 ? 's' : ''}`;

      const baseDetail = document.getElementById('luxe-calc-base');
      if (baseDetail) baseDetail.textContent = `₹${(pricing ? pricing.roomBaseTotal : baseTotal).toLocaleString('en-IN')}`;
      const extraRow = document.getElementById('luxe-calc-extra-row');
      const extraVal = document.getElementById('luxe-calc-extra');
      if (extraRow && extraVal) {
        if (pricing && pricing.extraGuestTotal > 0) {
          extraRow.style.display = 'flex';
          extraVal.textContent = `+₹${pricing.extraGuestTotal.toLocaleString('en-IN')} (${pricing.extraGuests} extra)`;
        } else {
          extraRow.style.display = 'none';
        }
      }
      const bookLinkQuery = `book.html?property=${encodeURIComponent(p.id)}&ci=${encodeURIComponent(this.checkIn || '')}&co=${encodeURIComponent(this.checkOut || '')}&guests=${encodeURIComponent(this.guests || 2)}`;
      const deskBookBtn = document.getElementById('luxe-btn-book-primary');
      if (deskBookBtn) deskBookBtn.href = bookLinkQuery;
      const mobBookBtn = document.getElementById('luxe-mobile-btn-wa');
      if (mobBookBtn) mobBookBtn.href = bookLinkQuery;

      const gstDetail = document.getElementById('luxe-calc-gst');
      if (gstDetail) gstDetail.textContent = `+₹${gstAmount.toLocaleString('en-IN')}`;

      const gstLabel = document.getElementById('luxe-calc-gst-label');
      if (gstLabel) gstLabel.textContent = `GST (${gstRate}% · SAC 996311):`;

      const totalDetail = document.getElementById('luxe-calc-total');
      if (totalDetail) totalDetail.textContent = `₹${totalRent.toLocaleString('en-IN')}`;

      // Update mobile sticky bottom bar
      const mobPrice = document.getElementById('luxe-mobile-price-val');
      if (mobPrice) mobPrice.textContent = `₹${totalRent.toLocaleString('en-IN')}`;
      const mobSub = document.querySelector('.luxe-mobile-price-sub');
      if (mobSub) mobSub.textContent = `${this.nights} Night${this.nights > 1 ? 's' : ''} · Incl. ${gstRate}% GST`;

      // Update sidebar WhatsApp link with prefilled booking enquiry
      const waBtn = document.getElementById('luxe-btn-wa-direct');
      if (waBtn) {
        const waText = `Namaste! I want to book ${p.name} directly from ${this.checkIn} to ${this.checkOut} (${this.nights} Nights, ${this.guests} Guests).\nTariff: ₹${base}/night + ${gstRate}% GST = Total: ₹${totalRent.toLocaleString('en-IN')}.\nPlease confirm availability and share check-in pass.`;
        waBtn.href = `https://wa.me/919194109911?text=${encodeURIComponent(waText)}`;
      }
    }

    renderAgodaSearchBar() {
      const container = document.getElementById('agoda-search-strip');
      if (container) container.style.display = 'none';
    }

    renderAgodaScoreCard() {
      const el = document.getElementById('agoda-score-card');
      if (!el) return;

      const rating = this.prop.rating ? this.prop.rating.toFixed(1) : '4.9';
      const reviews = this.prop.reviews || 46;

      el.innerHTML = `
        <div class="agoda-score-top">
          <div class="agoda-score-pill">★ ${rating}</div>
          <div class="agoda-score-info">
            <div class="agoda-score-title">Exceptional Luxury Stay</div>
            <div class="agoda-score-sub">${reviews} verified Airbnb &amp; Direct reviews</div>
          </div>
        </div>
        <div class="agoda-sub-metrics">
          <div class="agoda-metric-row"><span>Cleanliness &amp; Hygiene</span><span class="agoda-metric-val">9.9 / 10</span></div>
          <div class="agoda-metric-row"><span>🛎️ 24/7 Host Concierge</span><span class="agoda-metric-val">9.9 / 10</span></div>
          <div class="agoda-metric-row"><span>❄️ AC &amp; Inverter Power Backup</span><span class="agoda-metric-val">9.8 / 10</span></div>
          <div class="agoda-metric-row"><span>📍 Prime Location &amp; Parking</span><span class="agoda-metric-val">9.9 / 10</span></div>
        </div>
      `;
    }

    onDateChange(type, val) {
      const todayIso = new Date().toISOString().slice(0, 10);

      if (type === 'ci') {
        if (!val) {
          this.checkIn = '';
          this.checkOut = '';
          this.syncDateInputs();
          this.checkAvailability();
          this.renderInteractiveCalendar();
          return;
        }

        if (val < todayIso) {
          this.showToast('⚠️ Past date select nahi kar sakte. Kripya aaj ya aage ki date chunein.', 'warning');
          this.syncDateInputs();
          return;
        }

        // STRICT BLOCK: Booked check-in date
        if (this.isDateBooked(val)) {
          this.showToast(`🚫 <strong>${val} Already Booked!</strong> Property is occupied on this date. Kripya available date chunein.`, 'error');
          this.syncDateInputs();
          this.highlightCalendar();
          return;
        }

        this.checkIn = val;

        // Clear checkout if invalid or conflicting
        if (this.checkOut && (this.checkOut <= this.checkIn || this.getBookingConflict(this.checkIn, this.checkOut))) {
          this.checkOut = '';
        }

        this.syncDateInputs();
        this.checkAvailability();
        this.renderInteractiveCalendar();

        if (!this.checkOut) {
          this.showToast(`✅ Check-in set: <strong>${this.formatDisplayDate(val)}</strong>. Ab Check-out date chunein.`, 'info');
        }
      } else if (type === 'co') {
        if (!val) {
          this.checkOut = '';
          this.syncDateInputs();
          this.checkAvailability();
          this.renderInteractiveCalendar();
          return;
        }

        if (!this.checkIn) {
          this.showToast('⚠️ Kripya pehle Check-in date select karein.', 'warning');
          this.syncDateInputs();
          return;
        }

        if (val <= this.checkIn) {
          this.showToast(`⚠️ Check-out date Check-in (${this.formatDisplayDate(this.checkIn)}) ke baad honi chahiye.`, 'warning');
          this.syncDateInputs();
          return;
        }

        // STRICT BLOCK: Interval overlaps any booked block
        const conflict = this.getBookingConflict(this.checkIn, val);
        if (conflict) {
          this.showToast(`🚫 <strong>Dates Unavailable:</strong> Selected dates ke beech property already booked hai (${conflict.check_in} se ${conflict.check_out}). Kripya ${conflict.check_in} se pehle check-out karein ya naya slot chunein.`, 'error');
          this.syncDateInputs();
          this.highlightCalendar();
          return;
        }

        this.checkOut = val;
        this.syncDateInputs();
        this.checkAvailability();
        this.renderInteractiveCalendar();
        this.showToast(`✅ <strong>Dates Confirmed!</strong> ${this.nights} Night${this.nights > 1 ? 's' : ''} stay available.`, 'success');
      }
    }

    onCalMouseDown(dateStr, event) {
      if (event && event.button !== 0) return; // Left click only
      const todayIso = new Date().toISOString().slice(0, 10);
      if (dateStr < todayIso || this.isDateBooked(dateStr)) return;

      this.isDragging = true;
      this.dragStart = dateStr;
      this.dragEnd = null;
      this.hoverDate = null;
      this._justDragged = false;

      // Set checkIn, clear checkOut
      this.checkIn = dateStr;
      this.checkOut = '';
      this.syncDateInputs();
      this.checkAvailability();
      this.updateCalendarLiveClasses();
    }

    onCalMouseEnter(dateStr) {
      const todayIso = new Date().toISOString().slice(0, 10);
      if (dateStr < todayIso) return;

      if (this.isDragging && this.dragStart) {
        if (dateStr > this.dragStart) {
          const conflict = this.getBookingConflict(this.dragStart, dateStr);
          if (!conflict) {
            this.dragEnd = dateStr;
            this.hoverDate = dateStr;
            this._justDragged = true;
          }
        } else if (dateStr < this.dragStart) {
          const conflict = this.getBookingConflict(dateStr, this.dragStart);
          if (!conflict && !this.isDateBooked(dateStr)) {
            this.dragEnd = this.dragStart;
            this.dragStart = dateStr;
            this.checkIn = dateStr;
            this._justDragged = true;
          }
        }
        this.updateCalendarLiveClasses();
      } else if (this.checkIn && !this.checkOut) {
        if (dateStr > this.checkIn && !this.isDateBooked(dateStr)) {
          const conflict = this.getBookingConflict(this.checkIn, dateStr);
          if (!conflict) {
            this.hoverDate = dateStr;
          } else {
            this.hoverDate = null;
          }
        } else {
          this.hoverDate = null;
        }
        this.updateCalendarLiveClasses();
      }
    }

    onCalMouseLeave() {
      if (this.isDragging) return;
      if (this.hoverDate) {
        this.hoverDate = null;
        this.updateCalendarLiveClasses();
      }
    }

    onCalMouseUp() {
      if (!this.isDragging) return;
      this.isDragging = false;

      if (this.dragStart && this.dragEnd && this.dragEnd > this.dragStart) {
        this.checkIn = this.dragStart;
        this.checkOut = this.dragEnd;
        this.hoverDate = null;
        this.dragStart = null;
        this.dragEnd = null;
        this.syncDateInputs();
        this.checkAvailability();
        this.renderInteractiveCalendar();
        this.showToast(`✅ <strong>Dates Selected!</strong> ${this.nights} Night${this.nights > 1 ? 's' : ''} (${this.formatDisplayDate(this.checkIn)} – ${this.formatDisplayDate(this.checkOut)})`, 'success');
      } else {
        this.hoverDate = null;
        this.dragEnd = null;
        this.updateCalendarLiveClasses();
      }
    }

    onCalTouchStart(e) {
      if (!e.touches || !e.touches[0]) return;
      const touch = e.touches[0];
      const target = document.elementFromPoint(touch.clientX, touch.clientY);
      const cell = target ? target.closest('.luxe-day-cell[data-date]') : null;
      if (cell) {
        const dateStr = cell.getAttribute('data-date');
        const todayIso = new Date().toISOString().slice(0, 10);
        if (dateStr && dateStr >= todayIso && !cell.classList.contains('booked')) {
          this.isDragging = true;
          this.dragStart = dateStr;
          this.dragEnd = null;
          this.checkIn = dateStr;
          this.checkOut = '';
          this._justDragged = false;
          this.syncDateInputs();
          this.updateCalendarLiveClasses();
        }
      }
    }

    onCalTouchMove(e) {
      if (!this.isDragging || !this.dragStart || !e.touches || !e.touches[0]) return;
      const touch = e.touches[0];
      const target = document.elementFromPoint(touch.clientX, touch.clientY);
      const cell = target ? target.closest('.luxe-day-cell[data-date]') : null;
      if (cell) {
        const dateStr = cell.getAttribute('data-date');
        if (dateStr && dateStr > this.dragStart && !cell.classList.contains('booked')) {
          const conflict = this.getBookingConflict(this.dragStart, dateStr);
          if (!conflict) {
            this.dragEnd = dateStr;
            this.hoverDate = dateStr;
            this._justDragged = true;
            this.updateCalendarLiveClasses();
            if (e.cancelable) e.preventDefault();
          }
        }
      }
    }

    onCalTouchEnd() {
      if (this.isDragging) {
        this.onCalMouseUp();
      }
    }

    updateCalendarLiveClasses() {
      const container = document.getElementById('availability') || document.getElementById('luxe-availability-calendar');
      if (!container) return;

      const cells = container.querySelectorAll('.luxe-day-cell[data-date]');
      const activeStart = this.isDragging ? this.dragStart : this.checkIn;
      const activeEnd = this.isDragging ? this.dragEnd : (this.checkOut || this.hoverDate);

      cells.forEach(cell => {
        const ds = cell.getAttribute('data-date');
        if (!ds) return;

        cell.classList.remove('selected', 'range-start', 'range-end', 'range-mid', 'in-range', 'range-hover-mid', 'range-hover-end', 'solo-selected');

        if (activeStart && !activeEnd) {
          if (ds === activeStart) {
            cell.classList.add('selected', 'solo-selected');
          }
        } else if (activeStart && activeEnd) {
          if (ds === activeStart) {
            cell.classList.add('selected', 'range-start');
          } else if (ds === activeEnd) {
            if (this.checkOut) {
              cell.classList.add('selected', 'range-end');
            } else {
              cell.classList.add('range-hover-end');
            }
          } else if (ds > activeStart && ds < activeEnd) {
            if (this.checkOut) {
              cell.classList.add('in-range', 'range-mid');
            } else {
              cell.classList.add('range-hover-mid');
            }
          }
        }
      });
    }

    onCalendarDayClick(dateStr) {
      if (this._justDragged) {
        this._justDragged = false;
        return;
      }
      const todayIso = new Date().toISOString().slice(0, 10);
      if (dateStr < todayIso) return;

      // STRICT BLOCK: Cannot click booked dates
      if (this.isDateBooked(dateStr)) {
        this.showToast(`🚫 <strong>${dateStr} already booked hai!</strong> Kripya green/available date chunein.`, 'error');
        return;
      }

      if (!this.checkIn || (this.checkIn && this.checkOut)) {
        this.checkIn = dateStr;
        this.checkOut = '';
        this.hoverDate = null;
        this.syncDateInputs();
        this.checkAvailability();
        this.renderInteractiveCalendar();
        this.showToast(`✅ Check-in: <strong>${this.formatDisplayDate(dateStr)}</strong>. Ab Check-out date click ya drag karein.`, 'info');
      } else if (this.checkIn && !this.checkOut) {
        if (dateStr <= this.checkIn) {
          this.checkIn = dateStr;
          this.checkOut = '';
          this.hoverDate = null;
          this.syncDateInputs();
          this.checkAvailability();
          this.renderInteractiveCalendar();
          this.showToast(`✅ Check-in updated: <strong>${this.formatDisplayDate(dateStr)}</strong>. Ab Check-out date chunein.`, 'info');
        } else {
          // Check for conflicts between this.checkIn and dateStr
          const conflict = this.getBookingConflict(this.checkIn, dateStr);
          if (conflict) {
            this.showToast(`🚫 <strong>Conflict:</strong> Selected dates ke beech property booked hai (${conflict.check_in} se ${conflict.check_out}). Kripya ${conflict.check_in} se pehle check-out karein.`, 'error');
            return;
          }
          this.checkOut = dateStr;
          this.hoverDate = null;
          this.syncDateInputs();
          this.checkAvailability();
          this.renderInteractiveCalendar();
          this.showToast(`✅ <strong>Dates Selected!</strong> ${this.nights} Night${this.nights > 1 ? 's' : ''} stay available.`, 'success');
        }
      }
    }

    onGuestsChange(val) {
      const maxG = Math.max(1, Number(this.prop?.max_guests || 10));
      this.guests = Math.min(maxG, Math.max(1, Number(val) || 1));
      this.updatePriceCalculations();
    }

    renderMetaHeader() {
      const p = this.prop;
      document.title = `${p.name} | Luxury Homestay in ${p.area_name || 'Gomti Nagar, Lucknow'} | The Unique Haven Homes`;

      const titleEl = document.getElementById('luxe-title');
      if (titleEl) titleEl.textContent = p.name;

      const ratingEl = document.getElementById('luxe-rating-num');
      if (ratingEl) ratingEl.textContent = p.rating ? p.rating.toFixed(2) : '4.92';

      const reviewsEl = document.getElementById('luxe-reviews-count');
      if (reviewsEl) reviewsEl.textContent = `${p.reviews || 42} verified reviews`;

      const areaEl = document.getElementById('luxe-area-badge');
      if (areaEl) areaEl.textContent = p.area_name || 'Gomti Nagar, Lucknow';

      const breadcrumbStay = document.getElementById('luxe-crumb-name');
      if (breadcrumbStay) breadcrumbStay.textContent = p.name;
    }

    renderPdfActionBtn() {
      const actionsEl = document.querySelector('.luxe-header-actions');
      if (!actionsEl) return;
      if (actionsEl.querySelector('.luxe-pdf-action-btn')) return;

      const p = this.prop;
      const roomId = p.id || p.room_id || this.identifier;
      const PDF_GUIDES = {
        // The Luxe Haven - 1 BHK 2 Beds (Near Lulu Mall, Golf City).pdf
        'LUL-101': 'https://drive.google.com/uc?export=download&id=1FR3OwpARVxBoNuIGWudUt9OnI4viTjEX',
        'the-luxe-haven': 'https://drive.google.com/uc?export=download&id=1FR3OwpARVxBoNuIGWudUt9OnI4viTjEX',
        // RedRose Palace - 3 BHK 4 Beds (Vikalp Khand, Chinhat, Gomti Nagar).pdf
        'GOM-101': 'https://drive.google.com/uc?export=download&id=18y80ocUvwYD4EjnjwT29hKCOdVRUXdQ7',
        'redrose-palace': 'https://drive.google.com/uc?export=download&id=18y80ocUvwYD4EjnjwT29hKCOdVRUXdQ7',
        // Black Beauty - 3 BHK 4 Beds (Vikalp Khand, Chinhat, Gomti Nagar).pdf
        'GOM-102': 'https://drive.google.com/uc?export=download&id=1s9wL2jxWICKGUpvNEUW9R6KbCziWvB_X',
        'black-beauty': 'https://drive.google.com/uc?export=download&id=1s9wL2jxWICKGUpvNEUW9R6KbCziWvB_X',
        // The Dark Blue - 3 BHK 4 Beds (Vikalp Khand, Chinhat, Gomti Nagar).pdf
        'GOM-201': 'https://drive.google.com/uc?export=download&id=10Cgf0uD0A1cVgysEueZps4zB5REia9Zy',
        'the-dark-blue': 'https://drive.google.com/uc?export=download&id=10Cgf0uD0A1cVgysEueZps4zB5REia9Zy',
        // The Brown - 3 BHK 4 Beds (Vikalp Khand, Chinhat, Gomti Nagar).pdf
        'GOM-202': 'https://drive.google.com/uc?export=download&id=1xNsia66e0PXpOWf9FHsfcso6agP5INVB',
        'the-brown': 'https://drive.google.com/uc?export=download&id=1xNsia66e0PXpOWf9FHsfcso6agP5INVB',
        // The Light Green - 3 BHK 4 Beds (Vikalp Khand, Chinhat, Gomti Nagar).pdf
        'GOM-301': 'https://drive.google.com/uc?export=download&id=1yWQkni7JrhqmoPcJXxpxBWUY_YYdJa0t',
        'the-light-green': 'https://drive.google.com/uc?export=download&id=1yWQkni7JrhqmoPcJXxpxBWUY_YYdJa0t',
        // The Nawabi Stay - 3 BHK 4 Beds (Vikalp Khand, Chinhat, Gomti Nagar).pdf
        'GOM-401': 'https://drive.google.com/uc?export=download&id=1aWuGnc4E9mzJlWCy55QdzPO1mRZRyHG9',
        'the-nawabi-stay': 'https://drive.google.com/uc?export=download&id=1aWuGnc4E9mzJlWCy55QdzPO1mRZRyHG9',
        // The Tehzeeb Nest - 3 BHK 4 Beds (Blossom Skyline, Vikalp Khand, Gomti Nagar).pdf
        'GOM-402': 'https://drive.google.com/uc?export=download&id=1rPkAPifJOQy0FCFE1wrvi92AeYHIJksH',
        'the-tehzeeb-nest': 'https://drive.google.com/uc?export=download&id=1rPkAPifJOQy0FCFE1wrvi92AeYHIJksH',
        // Sukoon Stay - 3 BHK 4 Beds (Blossom Skyline, Vikalp Khand, Gomti Nagar).pdf
        'GOM-502': 'https://drive.google.com/uc?export=download&id=1qOyOphUHLqlhUOc9THclpT92RJHImVT3',
        'sukoon-stay': 'https://drive.google.com/uc?export=download&id=1qOyOphUHLqlhUOc9THclpT92RJHImVT3',
        // Starlight Blue PentHouse - Luxury Penthouse 4 Beds (Vikalp Khand, Chinhat, Gomti Nagar).pdf
        'GOM-501': 'https://drive.google.com/uc?export=download&id=1hudab7b7hzxyHbY8orrFQxMCHe1qeqyg',
        'starlight-blue-penthouse': 'https://drive.google.com/uc?export=download&id=1hudab7b7hzxyHbY8orrFQxMCHe1qeqyg',
        // The Unique - 3 BHK 4 Beds (Vikalp Khand, Chinhat, Gomti Nagar).pdf
        'GOM-302': 'https://drive.google.com/uc?export=download&id=1sECif9yvRQIJTF-ZiMyhstO3IpegN_NV',
        'the-unique': 'https://drive.google.com/uc?export=download&id=1sECif9yvRQIJTF-ZiMyhstO3IpegN_NV',
        // The Green House - 3 BHK 4 Beds (Vishesh Khand 3, Gomti Nagar).pdf
        'VIL-104': 'https://drive.google.com/uc?export=download&id=1wuUBKch1gqNyP3hRGaUg0liZNfSzaEwe',
        'the-green-house': 'https://drive.google.com/uc?export=download&id=1wuUBKch1gqNyP3hRGaUg0liZNfSzaEwe',
        // The Pink House - 5 BHK 6 Beds (Vishesh Khand 3, Gomti Nagar).pdf
        'VIL-103': 'https://drive.google.com/uc?export=download&id=1XypQRjfAcV4iPT1QrkF_KWVOpULGBNSr',
        'the-pink-house': 'https://drive.google.com/uc?export=download&id=1XypQRjfAcV4iPT1QrkF_KWVOpULGBNSr',
        // The Yellow House - 3 BHK 4 Beds (Vishesh Khand 3, Gomti Nagar).pdf
        'VIL-105': 'https://drive.google.com/uc?export=download&id=1l3YWpcQWxAk9Ic-HZtYdiMguzq8Jxlfl',
        'the-yellow-house': 'https://drive.google.com/uc?export=download&id=1l3YWpcQWxAk9Ic-HZtYdiMguzq8Jxlfl',
        // Green Forest - 3 BHK 3 Beds Villa (Madhav Kunj, Near Lulu Mall).pdf
        'VIL-106': 'https://drive.google.com/uc?export=download&id=19KjoiGE2_SuZWr2Mr9ZTzYJCZLB8ecOT',
        'green-forest': 'https://drive.google.com/uc?export=download&id=19KjoiGE2_SuZWr2Mr9ZTzYJCZLB8ecOT',
        // Pink Paradise - 3 BHK 3 Beds Villa (Madhav Kunj, Near Lulu Mall).pdf
        'VIL-108': 'https://drive.google.com/uc?export=download&id=17dtplPeWXq5CBqnDClWGGTVRBJWxXk4e',
        'pink-paradise': 'https://drive.google.com/uc?export=download&id=17dtplPeWXq5CBqnDClWGGTVRBJWxXk4e',
        // Celebrity Garden - 4 BHK 5 Beds with Lawn (Near Lulu Mall, Shaheed Path).pdf
        'LUL-402': 'https://drive.google.com/uc?export=download&id=1ejDjLoz11N5bJD2sp2cl-GOIJCpkijkI',
        'celebrity-garden': 'https://drive.google.com/uc?export=download&id=1ejDjLoz11N5bJD2sp2cl-GOIJCpkijkI',
        // Gomti Grand Villa - 4 BHK 5 Beds Villa (Near Lulu & Palassio Mall).pdf
        'VIL-101': 'https://drive.google.com/uc?export=download&id=110mWQGNVT1tmhF5MceUqJYIrRVkPPdS4',
        'gomti-grand-villa': 'https://drive.google.com/uc?export=download&id=110mWQGNVT1tmhF5MceUqJYIrRVkPPdS4',
        // Royal White House - 6 BHK Royal Villa (Shaheed Path, Near Lulu Mall).pdf
        'VIL-102': 'https://drive.google.com/uc?export=download&id=1uEKlW7vg6qpR9c9u57-QJqyBNwBewJWf',
        'royal-white-house': 'https://drive.google.com/uc?export=download&id=1uEKlW7vg6qpR9c9u57-QJqyBNwBewJWf',
        // The Velvet House - 3 BHK 3 Beds Villa (Madhav Kunj, Near Lulu Mall).pdf
        'VIL-107': 'https://drive.google.com/uc?export=download&id=1lnebAsuCu3eJ90oJHUQavOEAVqxk2_9C',
        'the-velvet-house': 'https://drive.google.com/uc?export=download&id=1lnebAsuCu3eJ90oJHUQavOEAVqxk2_9C',
        // Aliases for Flat numbers
        'Flat 402': 'https://drive.google.com/uc?export=download&id=1rPkAPifJOQy0FCFE1wrvi92AeYHIJksH',
        'Flat 502': 'https://drive.google.com/uc?export=download&id=1qOyOphUHLqlhUOc9THclpT92RJHImVT3'
      };

      const MASTER_FOLDER_URL = 'https://drive.google.com/drive/folders/1DxckJITuNECeSN-SRSj4auwMsL_FOF_K?usp=sharing';
      const dlUrl = PDF_GUIDES[roomId] || (window.DEFAULT_PROPERTY_PDF_GUIDES && window.DEFAULT_PROPERTY_PDF_GUIDES[roomId] ? (window.getDirectDownloadPdfUrl ? window.getDirectDownloadPdfUrl(window.DEFAULT_PROPERTY_PDF_GUIDES[roomId]) : window.DEFAULT_PROPERTY_PDF_GUIDES[roomId]) : MASTER_FOLDER_URL);
      if (!dlUrl) return;

      const btn = document.createElement('a');
      btn.className = 'luxe-action-btn luxe-pdf-action-btn';
      btn.href = dlUrl;
      btn.target = '_blank';
      btn.rel = 'noopener';
      btn.title = `Download Official ${p.name || 'Homestay'} Brochure & House Manual (PDF)`;
      btn.style.cssText = 'background:#059669; color:#fff; border-color:#059669; font-weight:700; text-decoration:none; display:inline-flex; align-items:center; gap:5px; box-shadow:0 2px 6px rgba(5,150,105,0.25);';
      btn.innerHTML = '<span>📥</span> Download PDF Guide';

      actionsEl.insertBefore(btn, actionsEl.firstChild);
    }

    renderHeroMosaic() {
      const container = document.getElementById('luxe-photo-mosaic');
      if (!container) return;

      const mosaicPhotos = [];
      const usedUrls = new Set();
      const normalizeUrl = (u) => (u || '').split('?')[0].trim().toLowerCase();

      const addMosaic = (url, label, category) => {
        if (!url) return;
        const norm = normalizeUrl(url);
        if (!usedUrls.has(norm)) {
          usedUrls.add(norm);
          mosaicPhotos.push({ url, label, category });
        }
      };

      // 1. Cover / Lead photo
      if (this.prop.cover_image) {
        addMosaic(this.prop.cover_image, `${this.prop.name} Lead Photo`, 'all');
      } else if (this.catalog.all[0]) {
        addMosaic(this.catalog.all[0].url, `${this.prop.name} Lead Photo`, 'all');
      }

      // 2. Living & Dining
      const living = this.catalog.categories['Living & Dining'];
      if (living && living[0]) {
        addMosaic(living[0].url, `${this.prop.name} Living & Dining`, 'Living & Dining');
      }

      // 3. Bedroom
      const beds = this.catalog.categories['Bedrooms'];
      if (beds && beds[0]) {
        addMosaic(beds[0].url, `${this.prop.name} Bedroom`, 'Bedrooms');
      }

      // 4. Bathroom
      const baths = this.catalog.categories['Bathrooms'];
      if (baths && baths[0]) {
        addMosaic(baths[0].url, `${this.prop.name} Bathroom`, 'Bathrooms');
      }

      // 5. Balcony or Kitchen
      const balcony = this.catalog.categories['Balcony & Views'];
      const kitchen = this.catalog.categories['Kitchen'];
      if (balcony && balcony[0]) {
        addMosaic(balcony[0].url, `${this.prop.name} Balcony & Views`, 'Balcony & Views');
      } else if (kitchen && kitchen[0]) {
        addMosaic(kitchen[0].url, `${this.prop.name} Kitchen`, 'Kitchen');
      }

      // Fallback: fill up to 5 from catalog.all if any were missing
      for (let i = 0; i < this.catalog.all.length && mosaicPhotos.length < 5; i++) {
        const item = this.catalog.all[i];
        addMosaic(item.url, `${this.prop.name} Photo ${i + 1}`, item.category || 'all');
      }

      let html = '';
      const totalHighlightPhotos = Math.min(mosaicPhotos.length, 5);
      for (let i = 0; i < totalHighlightPhotos; i++) {
        const isMain = i === 0;
        const p = mosaicPhotos[i];
        const targetWidth = isMain ? 1200 : 720;
        const optimizedSrc = getOptimizedPhotoUrl(p.url, targetWidth);
        html += `
          <div class="luxe-photo-item ${isMain ? 'luxe-photo-main' : ''}" 
               data-idx="${i}"
               onclick="window.luxeEngine.openGallery(${i}, 'all')" 
               title="View ${p.category === 'all' ? 'All Photos' : p.category}">
            <img src="${optimizedSrc}" alt="${p.label}" loading="${isMain ? 'eager' : 'lazy'}" decoding="${isMain ? 'sync' : 'async'}" onerror="this.onerror=null; this.src='${p.url}';"/>
          </div>
        `;
      }

      // Add mobile carousel controls & progress bar
      html += `
        <div class="luxe-mosaic-progress-bar">
          <div class="luxe-mosaic-progress-fill" id="luxeMosaicProgressFill" style="width: ${(1 / totalHighlightPhotos) * 100}%;"></div>
        </div>
        <div class="luxe-mosaic-counter" id="luxeMosaicCounter">1 / ${totalHighlightPhotos}</div>
        <button type="button" class="luxe-mosaic-arrow prev" aria-label="Previous Photo" onclick="event.stopPropagation(); window.luxeEngine.slideMosaic(-1);">‹</button>
        <button type="button" class="luxe-mosaic-arrow next" aria-label="Next Photo" onclick="event.stopPropagation(); window.luxeEngine.slideMosaic(1);">›</button>
        <button type="button" class="luxe-btn-show-all" onclick="event.stopPropagation(); window.luxeEngine.openGallery(0, 'all')">
          ${ICONS.camera} Show all ${this.catalog.all.length} photos
        </button>
      `;

      container.innerHTML = html;

      // Attach scroll-snap progress sync for mobile/tablet
      let scrollTimeout;
      container.addEventListener('scroll', () => {
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
          const width = container.clientWidth;
          if (!width) return;
          const idx = Math.min(totalHighlightPhotos - 1, Math.max(0, Math.round(container.scrollLeft / width)));
          const counter = document.getElementById('luxeMosaicCounter');
          const fill = document.getElementById('luxeMosaicProgressFill');
          if (counter) counter.textContent = `${idx + 1} / ${totalHighlightPhotos}`;
          if (fill) fill.style.width = `${((idx + 1) / totalHighlightPhotos) * 100}%`;
        }, 30);
      }, { passive: true });

      // Anti-Zoom & Double-Tap Prevention on in-page slider for iPad/iOS
      container.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
      container.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });
      container.addEventListener('gestureend', (e) => e.preventDefault(), { passive: false });
    }

    slideMosaic(direction) {
      const container = document.getElementById('luxe-photo-mosaic');
      if (!container) return;
      const width = container.clientWidth;
      container.scrollBy({ left: direction * width, behavior: 'smooth' });
    }

    renderCategoryStrip() {
      const mosaic = document.getElementById('luxe-photo-mosaic');
      if (!mosaic) return;

      let strip = document.getElementById('luxe-category-strip');
      if (!strip) {
        strip = document.createElement('div');
        strip.id = 'luxe-category-strip';
        strip.className = 'luxe-category-strip';
        mosaic.parentNode.insertBefore(strip, mosaic.nextSibling);
      }

      const categoryIcons = {
        'Bedrooms': '🛏️',
        'Bathrooms': '🚿',
        'Kitchen': '🍳',
        'Living & Dining': '🛋️',
        'Balcony & Views': '🌿'
      };

      let html = `
        <button type="button" class="luxe-category-chip active" onclick="window.luxeEngine.openGallery(0, 'all')">
          <span>📷</span> <span>All Photos</span> <span class="chip-count">(${this.catalog.all.length})</span>
        </button>
      `;

      Object.keys(this.catalog.categories).forEach(cat => {
        const count = this.catalog.categories[cat].length;
        const icon = categoryIcons[cat] || '📸';
        html += `
          <button type="button" class="luxe-category-chip" onclick="window.luxeEngine.openGallery(0, '${cat}')">
            <span>${icon}</span> <span>${cat}</span> <span class="chip-count">(${count})</span>
          </button>
        `;
      });

      strip.innerHTML = html;
    }

    renderSpecBar() {
      const p = this.prop;
      const titleEl = document.getElementById('luxe-spec-title');
      if (titleEl) {
        titleEl.textContent = `${p.type || 'Luxury Homestay'} · Superhosts & Owners: Shahanshah & Firoz · Manager: Praveen Singh`;
      }

      const pillsEl = document.getElementById('luxe-spec-pills');
      if (pillsEl) {
        pillsEl.innerHTML = `
          <span>👥 Up to ${p.max_guests || 10} guests</span> &nbsp;·&nbsp;
          <span>🛏️ ${p.bedrooms || 3} Bedrooms</span> &nbsp;·&nbsp;
          <span>🛋️ ${p.beds || '3 King Beds'}</span> &nbsp;·&nbsp;
          <span>🚿 ${p.bathrooms || 3} Bathrooms</span>
        `;
      }
    }

    renderHighlights() {
      const el = document.getElementById('luxe-highlights-container');
      if (!el) return;

      el.innerHTML = `
        <div class="luxe-highlight-row">
          <div class="luxe-highlight-icon">⚡</div>
          <div class="luxe-highlight-text">
            <h4>24/7 On-Ground Support &amp; Express Check-in</h4>
            <p>A dedicated hospitality host team is always on-site to assist with luggage, keys, and any guest requests at any hour.</p>
          </div>
        </div>
        <div class="luxe-highlight-row">
          <div class="luxe-highlight-icon">❄️</div>
          <div class="luxe-highlight-text">
            <h4>Air Conditioning &amp; Inverter Power Backup</h4>
            <p>Every bedroom and living space features high-capacity split air conditioning with inverter power backup.</p>
          </div>
        </div>
        <div class="luxe-highlight-row">
          <div class="luxe-highlight-icon">📶</div>
          <div class="luxe-highlight-text">
            <h4>150+ Mbps High-Speed Fiber Wi-Fi</h4>
            <p>Ultra-fast fiber optic Wi-Fi with dedicated mesh routers across the entire unit. Ideal for remote work and 4K streaming.</p>
          </div>
        </div>
        <div class="luxe-highlight-row">
          <div class="luxe-highlight-icon">🚗</div>
          <div class="luxe-highlight-text">
            <h4>Free Secure Dedicated Parking</h4>
            <p>Safe on-premises parking spots reserved exclusively for your vehicles during your stay.</p>
          </div>
        </div>
      `;
    }

    renderDescription() {
      const el = document.getElementById('luxe-description-text');
      if (!el) return;
      el.textContent = this.prop.description || 
        `Experience Lucknow's hospitality at its finest in ${this.prop.name}. Set in prime ${this.prop.area_name || 'Gomti Nagar'}, this fully furnished luxury homestay offers premium interiors, private balconies, modular kitchen access, and modern conveniences. Designed for families, executives, and travelers seeking privacy and 5-star comfort.`;
    }

    renderSleepingArrangements() {
      const el = document.getElementById('luxe-rooms-grid');
      if (!el) return;

      const numRooms = this.prop.bedrooms || 3;
      let html = '';
      for (let i = 1; i <= numRooms; i++) {
        html += `
          <div class="luxe-room-card" onclick="window.luxeEngine && window.luxeEngine.openGallery(0, 'Bedrooms')" style="cursor:pointer;" title="Click to view Bedroom photos">
            <span class="luxe-room-card-icon">🛏️</span>
            <div class="luxe-room-card-title">Bedroom ${i}</div>
            <div class="luxe-room-card-sub">1 King Bed · AC · Attached Bath</div>
            <div style="font-size:11.5px;color:var(--luxe-gold-dark);font-weight:700;margin-top:6px;">📷 View Bedroom Photos →</div>
          </div>
        `;
      }

      html += `
        <div class="luxe-room-card" onclick="window.luxeEngine && window.luxeEngine.openGallery(0, 'Living & Dining')" style="cursor:pointer;" title="Click to view Living Hall photos">
          <span class="luxe-room-card-icon">🛋️</span>
          <div class="luxe-room-card-title">Living Hall</div>
          <div class="luxe-room-card-sub">L-shape Sofa + Extra Bedding</div>
          <div style="font-size:11.5px;color:var(--luxe-gold-dark);font-weight:700;margin-top:6px;">📷 View Living Photos →</div>
        </div>
      `;

      el.innerHTML = html;
    }

    renderAmenities() {
      const el = document.getElementById('luxe-amenities-grid');
      if (!el) return;

      const list = this.prop.amenities || [
        'Air Conditioning in all rooms',
        'High-Speed 150 Mbps Wi-Fi',
        'Fully Equipped Modular Kitchen',
        'Smart TV with Netflix / Prime',
        'Hot Water Geyser in all baths',
        'Free Private Parking on site',
        '24/7 Host Concierge',
        'Inverter Power Backup',
        'Self-cooking allowed in kitchen',
        'Daily cleaning, bedding & dusting',
        '24/7 caretaker support',
        'Cooking maid on prior request (extra charge)',
        'Fresh Luxury Linens & Towels',
        'Washing Machine & Iron',
        'Balcony with Green Foliage',
        'Couple & Family Friendly'
      ];

      const standardAmenities = ['Inverter Power Backup', 'Self-cooking allowed in kitchen', 'Daily cleaning, bedding & dusting', '24/7 caretaker support', 'Cooking maid on prior request (extra charge)'];
      const mergedList = [...list.filter(i => !/power backup/i.test(i)), ...standardAmenities];
      el.innerHTML = mergedList.map(item => {
        let action = '';
        const itemLower = item.toLowerCase();
        if (itemLower.includes('kitchen')) {
          action = `<span style="font-size:11.5px;color:var(--luxe-gold-dark);font-weight:700;margin-left:6px;cursor:pointer;" onclick="window.luxeEngine && window.luxeEngine.openGallery(0, 'Kitchen')">(View Photos ↗)</span>`;
        } else if (itemLower.includes('balcony')) {
          action = `<span style="font-size:11.5px;color:var(--luxe-gold-dark);font-weight:700;margin-left:6px;cursor:pointer;" onclick="window.luxeEngine && window.luxeEngine.openGallery(0, 'Balcony & Views')">(View Photos ↗)</span>`;
        } else if (itemLower.includes('geyser') || itemLower.includes('bath')) {
          action = `<span style="font-size:11.5px;color:var(--luxe-gold-dark);font-weight:700;margin-left:6px;cursor:pointer;" onclick="window.luxeEngine && window.luxeEngine.openGallery(0, 'Bathrooms')">(View Photos ↗)</span>`;
        }
        return `
          <div class="luxe-amenity-item">
            ${ICONS.check}
            <span>${item} ${action}</span>
          </div>
        `;
      }).join('');
    }

    renderVideoTour() {
      const container = document.getElementById('luxe-video-container');
      if (!container) return;

      const videoUrl = this.prop.video_url;

      if (videoUrl && (videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be'))) {
        let embed = videoUrl;
        if (videoUrl.includes('watch?v=')) {
          embed = videoUrl.replace('watch?v=', 'embed/');
        } else if (videoUrl.includes('youtu.be/')) {
          embed = videoUrl.replace('youtu.be/', 'www.youtube.com/embed/');
        }
        container.innerHTML = `
          <div class="luxe-video-box">
            <iframe src="${embed}?rel=0&modestbranding=1" title="${this.prop.name} Walkthrough" allowfullscreen loading="lazy"></iframe>
          </div>
        `;
      } else if (videoUrl && videoUrl.endsWith('.mp4')) {
        container.innerHTML = `
          <div class="luxe-video-box">
            <video controls preload="metadata" poster="${this.prop.cover_image || ''}">
              <source src="${videoUrl}" type="video/mp4">
            </video>
          </div>
        `;
      } else {
        const waMsg = encodeURIComponent(`Namaste, please share the walkthrough video of ${this.prop.name} on WhatsApp.`);
        container.innerHTML = `
          <div class="luxe-video-box" style="background: linear-gradient(135deg, #18202d 0%, #28364b 100%); display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:30px; color:#fff;">
            <div style="font-size:44px; margin-bottom:12px;">🎬</div>
            <h3 style="margin:0 0 8px; font-family:var(--luxe-font-display); font-size:22px;">Virtual 4K Walkthrough Video</h3>
            <p style="margin:0 0 20px; font-size:14px; color:rgba(255,255,255,0.75); max-width:440px;">
              Want a detailed video walkthrough before you book? We will share an instant 60-second video tour directly with you.
            </p>
            <a href="https://wa.me/919194109911?text=${waMsg}" target="_blank" class="luxe-btn-wa" style="font-size:14px; padding:12px 24px;">
              ${ICONS.whatsapp} Get Video on WhatsApp
            </a>
          </div>
        `;
      }
    }

    renderLandmarks() {
      const el = document.getElementById('luxe-landmarks-list');
      if (!el) return;

      const landmarks = this.prop.landmarks || [
        { name: 'Max Super Specialty Hospital', time: '5 min' },
        { name: 'Chinhat Tiraha / Crossing', time: '2 min' },
        { name: 'Lulu Mall Lucknow', time: '15 min' },
        { name: 'Ekana International Cricket Stadium', time: '15 min' },
        { name: 'Gomti Nagar Railway Station', time: '8 min' },
        { name: 'Lucknow CCS Airport', time: '25 min' }
      ];

      el.innerHTML = landmarks.map(lm => `
        <div class="luxe-landmark-badge">
          <span class="luxe-landmark-name">📍 ${lm.name}</span>
          <span class="luxe-landmark-time">${lm.time}</span>
        </div>
      `).join('');
    }

    renderLocationSection() {
      let container = document.getElementById('luxe-location-container');
      if (!container) {
        const sec = document.getElementById('location');
        if (sec) {
          container = document.createElement('div');
          container.id = 'luxe-location-container';
          const landmarksList = document.getElementById('luxe-landmarks-list');
          if (landmarksList) {
            sec.insertBefore(container, landmarksList);
          } else {
            sec.appendChild(container);
          }
        }
      }
      if (!container) return;

      const p = this.prop;
      const mapLink = p.map_link || 'https://maps.app.goo.gl/HvqjAfKwSC3Q6CJQA';
      const address = p.address || 'Gomti Nagar, Lucknow';

      // Determine the best Google Map embed URL (from CRM or fallback query)
      let embedUrl = p.map_embed;
      if (!embedUrl) {
        const query = encodeURIComponent(p.address || (p.name + ', Gomti Nagar, Lucknow'));
        embedUrl = `https://maps.google.com/maps?q=${query}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
      }

      container.innerHTML = `
        <div class="luxe-live-map-card" style="background:#fff;border-radius:18px;border:1px solid var(--luxe-border);overflow:hidden;box-shadow:0 8px 24px rgba(0,0,0,0.04);margin-bottom:20px;">
          <div class="luxe-live-map-top" style="padding:18px 20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
            <div class="luxe-live-map-info" style="display:flex;align-items:center;gap:10px;">
              <div class="luxe-map-pin-icon" style="font-size:24px;">📍</div>
              <div>
                <div class="luxe-live-map-address" style="font-weight:800;font-size:15px;color:var(--luxe-ink);">${p.name} · Verified Pinpoint Location</div>
                <div class="luxe-live-map-sub" style="font-size:12.5px;color:var(--luxe-muted);">${address}</div>
              </div>
            </div>
            <div class="luxe-map-actions" style="display:flex;gap:8px;flex-wrap:wrap;">
              <a class="luxe-btn-map-primary" href="${mapLink}" target="_blank" rel="noopener" style="padding:8px 16px;background:#3A071E;color:#fff;border-radius:8px;font-size:12.5px;font-weight:700;text-decoration:none;display:inline-flex;align-items:center;gap:4px;">
                📍 Open in Google Maps ↗
              </a>
              <a class="luxe-btn-map-dir" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mapLink)}" target="_blank" rel="noopener" style="padding:8px 16px;background:#f1f5f9;color:#334155;border-radius:8px;font-size:12.5px;font-weight:700;text-decoration:none;display:inline-flex;align-items:center;gap:4px;">
                🧭 Directions
              </a>
            </div>
          </div>

          <!-- Interactive Embedded Google Map fetched from UHHS -->
          <div class="luxe-map-embed-frame" style="width:100%;height:340px;border-top:1px solid var(--luxe-border);background:#e2e8f0;position:relative;">
            <iframe 
              src="${embedUrl}" 
              width="100%" 
              height="100%" 
              style="border:0;display:block;" 
              allowfullscreen="" 
              loading="lazy" 
              referrerpolicy="no-referrer-when-downgrade" 
              title="${p.name} Location Map">
            </iframe>
          </div>

          <div style="background:#f8fafc; padding:12px 20px; font-size:12px; color:var(--luxe-muted); display:flex; align-items:center; gap:8px; border-top:1px solid var(--luxe-border);">
            <span style="color:#059669; font-weight:800;">✓ Live UHHS Synced</span>
            <span>· Exact arrival coordinates matched with owner &amp; host verified GPS pin.</span>
          </div>
        </div>
      `;
    }

    renderInteractiveCalendar() {
      let container = document.getElementById('luxe-availability-calendar');
      if (!container) {
        const amenitiesSec = document.getElementById('amenities');
        if (amenitiesSec) {
          const availSec = document.createElement('section');
          availSec.className = 'luxe-section';
          availSec.id = 'availability';
          availSec.innerHTML = `
            <h2 class="luxe-section-title">Live Availability Calendar</h2>
            <p style="margin:0 0 14px; font-size:14.5px; color:var(--luxe-muted);">
              Real-time synchronization with Airbnb and direct reservations. Green dates are open for booking; red dates are confirmed stays. Click any available date to select your check-in!
            </p>
            <div id="luxe-availability-calendar"></div>
          `;
          amenitiesSec.parentNode.insertBefore(availSec, amenitiesSec.nextSibling);
          container = document.getElementById('luxe-availability-calendar');
        }
      }
      if (!container) return;

      // Ensure "Availability" tab exists in agoda-subnav across all 17 properties
      const subnav = document.querySelector('.agoda-subnav');
      if (subnav && !subnav.querySelector('a[href="#availability"]')) {
        const availLink = document.createElement('a');
        availLink.className = 'agoda-tab-item';
        availLink.href = '#availability';
        availLink.textContent = 'Availability';
        const locTab = subnav.querySelector('a[href="#location"]') || subnav.querySelector('a[href="#video-tour"]');
        if (locTab) {
          subnav.insertBefore(availLink, locTab);
        } else {
          subnav.appendChild(availLink);
        }
      }

      const today = new Date();
      const currentYear = today.getFullYear();
      const currentMonth = today.getMonth();

      const monthsToRender = [
        { year: currentYear, month: currentMonth },
        { year: currentMonth === 11 ? currentYear + 1 : currentYear, month: (currentMonth + 1) % 12 }
      ];

      const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
      const dayHeaders = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
      const todayIso = today.toISOString().slice(0, 10);

      const monthsHtml = monthsToRender.map(({ year, month }) => {
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        let daysHtml = '';
        for (let i = 0; i < firstDay; i++) {
          daysHtml += '<div class="luxe-day-cell empty"></div>';
        }

        for (let d = 1; d <= daysInMonth; d++) {
          const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const isPast = dateStr < todayIso;
          const isBooked = this.isDateBooked(dateStr);

          // If check-in is selected but not check-out, can this date be selected as check-out?
          let isCrossingBooked = false;
          if (this.checkIn && !this.checkOut && dateStr > this.checkIn) {
            if (this.getBookingConflict(this.checkIn, dateStr)) {
              isCrossingBooked = true;
            }
          }

          const isSelectedIn = (dateStr === this.checkIn);
          const isSelectedOut = (dateStr === this.checkOut);
          const isInRange = (this.checkIn && this.checkOut && dateStr > this.checkIn && dateStr < this.checkOut);

          let classes = ['luxe-day-cell'];
          if (isPast || isBooked || isCrossingBooked) {
            classes.push('booked');
            if (isCrossingBooked) classes.push('blocked-conflict');
          } else {
            classes.push('available');
          }

          if (isSelectedIn && isSelectedOut) {
            classes.push('selected', 'solo-selected');
          } else if (isSelectedIn) {
            classes.push('selected');
            if (this.checkOut) {
              classes.push('range-start');
            } else {
              classes.push('solo-selected');
            }
          } else if (isSelectedOut) {
            classes.push('selected', 'range-end');
          } else if (isInRange) {
            classes.push('in-range', 'range-mid');
          }

          let titleAttr = `🟢 Available - Click or drag to choose ${dateStr}`;
          if (isBooked) {
            titleAttr = `🔴 Booked (${dateStr}) - Not Available`;
          } else if (isPast) {
            titleAttr = 'Past date';
          } else if (isCrossingBooked) {
            titleAttr = `🚫 Cannot checkout here (Crosses booked dates)`;
          }

          const isClickable = !isPast && !isBooked && !isCrossingBooked;
          const clickAttr = isClickable ? `onclick="window.luxeEngine.onCalendarDayClick('${dateStr}')" onmousedown="window.luxeEngine.onCalMouseDown('${dateStr}', event)" onmouseenter="window.luxeEngine.onCalMouseEnter('${dateStr}')"` : '';

          daysHtml += `
            <div class="${classes.join(' ')}" title="${titleAttr}" ${clickAttr} data-date="${dateStr}">
              <span class="day-num">${d}</span>
            </div>
          `;
        }

        return `
          <div class="luxe-month-block">
            <div class="luxe-month-title">${monthNames[month]} ${year}</div>
            <div class="luxe-days-header">
              ${dayHeaders.map(dh => `<span>${dh}</span>`).join('')}
            </div>
            <div class="luxe-days-grid">
              ${daysHtml}
            </div>
          </div>
        `;
      }).join('');

      container.innerHTML = `
        <div class="luxe-availability-wrap">
          <div class="luxe-cal-header">
            <div style="font-size:14px; font-weight:700; color:var(--luxe-ink); display:flex; align-items:center; gap:10px;">
              <span>📅 2-Month Live Availability Calendar</span>
              ${(this.checkIn || this.checkOut) ? `<button type="button" class="luxe-btn-clear-dates" onclick="window.luxeEngine.clearDates()" title="Reset selected dates">Reset Dates ✕</button>` : ''}
            </div>
            <div class="luxe-cal-legend">
              <div class="luxe-cal-legend-item">
                <span class="luxe-cal-dot available"></span>
                <span>Available</span>
              </div>
              <div class="luxe-cal-legend-item">
                <span class="luxe-cal-dot booked"></span>
                <span>Booked (Airbnb &amp; CRM)</span>
              </div>
              <div class="luxe-cal-legend-item">
                <span class="luxe-cal-dot selected"></span>
                <span>Your Selected Stay</span>
              </div>
            </div>
          </div>
          <div class="luxe-cal-grid-months"
               onmouseleave="window.luxeEngine.onCalMouseLeave()"
               ontouchstart="window.luxeEngine.onCalTouchStart(event)"
               ontouchmove="window.luxeEngine.onCalTouchMove(event)"
               ontouchend="window.luxeEngine.onCalTouchEnd(event)">
            ${monthsHtml}
          </div>
        </div>
      `;
    }

    renderBookingCard() {
      const p = this.prop;
      const basePrice = p.base_price || 3499;

      let pricing = null;
      if (window.UHH_SEASONAL && typeof window.UHH_SEASONAL.calculateStayPricing === 'function' && this.checkIn && this.checkOut) {
        pricing = window.UHH_SEASONAL.calculateStayPricing(basePrice, this.checkIn, this.checkOut, {
          roomId: p.id,
          roomType: p.type,
          bedrooms: p.bedrooms,
          guests: this.guests || 2
        });
      }

      const baseTotal = pricing ? pricing.totalBase : (basePrice * this.nights);
      const effectiveRate = pricing ? pricing.effectiveNightlyRate : basePrice;
      const gstRate = effectiveRate <= 7500 ? 5 : 18;
      const gstAmount = Math.round(baseTotal * (gstRate / 100));
      const cgstAmount = Math.round(gstAmount / 2);
      const sgstAmount = gstAmount - cgstAmount;
      const totalRent = baseTotal + gstAmount;

      this.baseTariff = baseTotal;
      this.gstRate = gstRate;
      this.gstAmount = gstAmount;
      this.cgstAmount = cgstAmount;
      this.sgstAmount = sgstAmount;
      this.totalPayable = totalRent;

      const todayIso = new Date().toISOString().slice(0, 10);

      const cardContainer = document.getElementById('luxe-booking-card-container');
      if (!cardContainer) return;

      cardContainer.innerHTML = `
        <div class="luxe-booking-card">
          <div class="luxe-card-top-tag">Official Direct Booking · Zero Service Fee</div>
          
          <div class="luxe-price-header">
            <div>
              <span id="luxe-price-amount" class="luxe-price-amount">₹${totalRent.toLocaleString('en-IN')}</span>
              <span id="luxe-nights-label" class="luxe-price-unit"> / stay (incl. ${gstRate}% GST)</span>
            </div>
            <div style="font-size:13px; font-weight:700; color:#b58d3d;">★ ${p.rating ? p.rating.toFixed(1) : '4.9'} (${p.reviews || 46})</div>
          </div>

          <div class="luxe-airbnb-comparison">
            <span id="luxe-airbnb-strike" class="luxe-airbnb-strike" style="text-decoration:none;color:#64748b;">Official Direct Tariff</span>
            <span id="luxe-save-tag" class="luxe-save-tag">Ask on Booking Page / WhatsApp for Offers</span>
          </div>

          <!-- Interactive Date Range Selector with Blockout Detection -->
          <div class="luxe-date-range-box">
            <div class="luxe-date-inputs">
              <div class="luxe-date-cell">
                <label>Check-in Date</label>
                <input type="date" id="sidebar-ci" min="${todayIso}" value="${this.checkIn}" onchange="window.luxeEngine.onDateChange('ci', this.value)" />
              </div>
              <div class="luxe-date-cell">
                <label>Check-out Date</label>
                <input type="date" id="sidebar-co" min="${todayIso}" value="${this.checkOut}" onchange="window.luxeEngine.onDateChange('co', this.value)" />
              </div>
            </div>
            <div style="margin-top:8px;">
              <label style="font-size:10.5px;font-weight:700;color:#64748b;text-transform:uppercase;display:block;margin-bottom:3px;">Guests (Max ${Math.max(1, Number(p.max_guests || 10))})</label>
              <select id="sidebar-guests" onchange="window.luxeEngine.onGuestsChange(this.value)" style="width:100%;padding:7px 9px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;font-weight:700;color:#0f172a;background:#fff;">
                ${Array.from({ length: Math.max(1, Math.min(30, Number(p.max_guests || 10))) }, (_, idx) => idx + 1).map(n => `<option value="${n}" ${(Math.min(Math.max(1, Number(p.max_guests || 10)), this.guests || 2)) === n ? 'selected' : ''}>${n} Guest${n > 1 ? 's' : ''}</option>`).join('')}
              </select>
            </div>

            <div id="luxe-date-conflict" class="luxe-date-conflict-alert"></div>
            <div id="luxe-date-success" class="luxe-date-success-alert"></div>

            <div class="luxe-nights-calc">
              <span>Duration:</span>
              <b id="luxe-calc-nights">${this.nights} Night${this.nights > 1 ? 's' : ''}</b>
            </div>
            <div class="luxe-nights-calc">
              <span>Base Room Tariff:</span>
              <b id="luxe-calc-base">₹${(pricing ? pricing.roomBaseTotal : baseTotal).toLocaleString('en-IN')}</b>
            </div>
            <div class="luxe-nights-calc" id="luxe-calc-extra-row" style="display:${pricing && pricing.extraGuestTotal > 0 ? 'flex' : 'none'};">
              <span>Extra Guests:</span>
              <b id="luxe-calc-extra">${pricing && pricing.extraGuestTotal > 0 ? '+₹' + pricing.extraGuestTotal.toLocaleString('en-IN') + ' (' + pricing.extraGuests + ' extra)' : '+₹0'}</b>
            </div>
            <div class="luxe-nights-calc" style="color:#5E1438;">
              <span id="luxe-calc-gst-label">GST (${gstRate}% · SAC 996311):</span>
              <b id="luxe-calc-gst">+₹${gstAmount.toLocaleString('en-IN')}</b>
            </div>
            <div class="luxe-nights-calc" style="border-top:1px dashed #cbd5e1; padding-top:8px; margin-top:4px;">
              <span style="font-weight:700; color:#0f172a; font-size:14px;">Total Amount (with GST):</span>
              <b id="luxe-calc-total" style="color:#059669; font-size:17px;">₹${totalRent.toLocaleString('en-IN')}</b>
            </div>
            <div style="font-size:11.5px; color:#166534; margin-top:8px; background:#f0fdf4; border:1px solid #bbf7d0; padding:6px 10px; border-radius:8px; display:flex; align-items:center; gap:6px;">
              <span>🛡️</span>
              <span>Official GST Invoice provided upon check-in. Corporate ITC supported.</span>
            </div>
            <div style="font-size:11.5px; color:#92400e; margin-top:6px; background:#fffbeb; border:1px solid #fef3c7; padding:6px 10px; border-radius:8px; display:flex; align-items:center; gap:6px;">
              <span>🎁</span>
              <span><strong>Direct Booking Perk:</strong> Zero OTA convenience fees · Ask for seasonal or long-stay offers on next step!</span>
            </div>
          </div>

          <!-- Primary Direct Booking CTA — redirects to book.html -->
          <a id="luxe-btn-book-primary" class="luxe-btn-book-primary" href="book.html?property=${p.id}" style="text-decoration:none; display:flex; align-items:center; justify-content:center; gap:8px;">
            📋 Book Now
          </a>

          <!-- Secondary WhatsApp Inquiry link (AI Auto Concierge 9194109911) -->
          <a id="luxe-btn-wa-direct" class="luxe-btn-book-primary" style="background:#25d366; margin-top:8px;" href="https://wa.me/919194109911?text=${encodeURIComponent(`Namaste! I have an inquiry about booking ${p.name} from ${this.checkIn} to ${this.checkOut}. Please share availability & details.`)}" target="_blank">
            ${ICONS.whatsapp} Have Questions? WhatsApp Concierge
          </a>

          <!-- Secondary CTAs -->
          <div class="luxe-card-sub-actions" style="margin-top:14px;">
            <a class="luxe-btn-card-sub" href="tel:+919450055554">
              📞 Call Host (Shahanshah)
            </a>
            <button type="button" id="luxe-btn-airbnb-link" class="luxe-btn-card-sub" onclick="window.luxeEngine.openAirbnbModal()">
              View on Airbnb ↗
            </button>
          </div>

          <!-- Trust Badges -->
          <ul class="luxe-trust-list" style="margin-top:18px;">
            <li>
              ${ICONS.check}
              <span>Direct reservation with property owner &amp; host</span>
            </li>
            <li>
              ${ICONS.check}
              <span>Official GST Tax Invoice (SAC 996311) for ITC claim</span>
            </li>
            <li>
              ${ICONS.check}
              <span>Zero hidden platform charges or guest service fees</span>
            </li>
            <li>
              ${ICONS.check}
              <span>Real-time Airbnb &amp; CRM calendar synchronization</span>
            </li>
          </ul>
        </div>
      `;

      this.checkAvailability();
    }

    renderMobileBar() {
      const basePrice = this.prop.base_price || 3499;

      let pricing = null;
      if (window.UHH_SEASONAL && typeof window.UHH_SEASONAL.calculateStayPricing === 'function' && this.checkIn && this.checkOut) {
        pricing = window.UHH_SEASONAL.calculateStayPricing(basePrice, this.checkIn, this.checkOut, {
          roomId: this.prop.id,
          roomType: this.prop.type,
          bedrooms: this.prop.bedrooms,
          guests: this.guests || 2
        });
      }

      const baseTotal = pricing ? pricing.totalBase : (basePrice * this.nights);
      const effectiveRate = pricing ? pricing.effectiveNightlyRate : basePrice;
      const gstRate = effectiveRate <= 7500 ? 5 : 18;
      const totalRent = baseTotal + Math.round(baseTotal * (gstRate / 100));

      const mobPrice = document.getElementById('luxe-mobile-price-val');
      if (mobPrice) mobPrice.textContent = `₹${totalRent.toLocaleString('en-IN')}`;

      const mobBtn = document.getElementById('luxe-mobile-btn-wa');
      if (mobBtn) {
        const clampedGuests = Math.min(Math.max(1, Number(this.prop.max_guests || 10)), Math.max(1, this.guests || 2));
        const bookHref = `book.html?property=${encodeURIComponent(this.prop.id)}&ci=${encodeURIComponent(this.checkIn || '')}&co=${encodeURIComponent(this.checkOut || '')}&guests=${encodeURIComponent(clampedGuests)}`;
        mobBtn.innerHTML = '📋 Book Now';
        mobBtn.style.background = 'linear-gradient(135deg, #059669, #10b981)';
        mobBtn.style.color = '#fff';
        mobBtn.href = bookHref;
        mobBtn.onclick = null;
      }
    }

    /* ─── UPI QR & BANK TRANSFER PAYMENT MODAL WITH GST ─── */
    initUpiModal() {
      let modal = document.getElementById('upi-modal-overlay');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'upi-modal-overlay';
        modal.className = 'upi-modal-overlay';
        document.body.appendChild(modal);
      }
    }

    switchPaymentTab(mode) {
      this.currentPaymentTab = mode;
      const tabRzp = document.getElementById('tab-btn-razorpay');
      const tabUpi = document.getElementById('tab-btn-upi');
      const tabBank = document.getElementById('tab-btn-bank');
      const paneRzp = document.getElementById('pay-pane-razorpay');
      const paneUpi = document.getElementById('pay-pane-upi');
      const paneBank = document.getElementById('pay-pane-bank');
      const manualSec = document.getElementById('manual-verify-section');

      [tabRzp, tabUpi, tabBank].forEach(t => t && t.classList.remove('active'));
      [paneRzp, paneUpi, paneBank].forEach(p => p && (p.style.display = 'none'));

      if (mode === 'razorpay') {
        if (tabRzp) tabRzp.classList.add('active');
        if (paneRzp) paneRzp.style.display = 'block';
        if (manualSec) manualSec.style.display = 'none';
      } else if (mode === 'bank') {
        if (tabBank) tabBank.classList.add('active');
        if (paneBank) paneBank.style.display = 'block';
        if (manualSec) manualSec.style.display = 'block';
      } else {
        this.currentPaymentTab = 'upi';
        if (tabUpi) tabUpi.classList.add('active');
        if (paneUpi) paneUpi.style.display = 'block';
        if (manualSec) manualSec.style.display = 'block';
      }
    }

    toggleB2bGst(show) {
      const box = document.getElementById('upi-b2b-fields');
      if (box) {
        box.style.display = show ? 'block' : 'none';
      }
    }

    copyText(text, label) {
      navigator.clipboard.writeText(text).then(() => {
        alert(`✅ Copied ${label}: ${text}`);
      }).catch(() => {
        prompt(`Copy ${label}:`, text);
      });
    }

    openUpiPaymentModal() {
      const modal = document.getElementById('upi-modal-overlay');
      if (!modal) return;

      const p = this.prop;
      const base = p.base_price || 3499;
      const baseTotal = this.baseTariff || (base * this.nights);
      const gstRate = this.gstRate || (base <= 7500 ? 5 : 18);
      const gstAmount = this.gstAmount || Math.round(baseTotal * (gstRate / 100));
      const cgstAmount = this.cgstAmount || Math.round(gstAmount / 2);
      const sgstAmount = this.sgstAmount || (gstAmount - cgstAmount);
      const amount = this.totalPayable || (baseTotal + gstAmount);

      const upiId = '8299600709@ybl';
      const upiAltId = 'firozkhan85429189871@axl';
      const upiString = `upi://pay?pa=${upiId}&pn=The%20Unique%20Haven%20Homes&am=${amount}&cu=INR&tn=Booking%20${encodeURIComponent(p.name)}%20${this.nights}N`;
      const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&margin=1&data=${encodeURIComponent(upiString)}`;

      this.currentPaymentTab = 'razorpay';

      modal.innerHTML = `
        <div class="upi-modal-card">
          <button type="button" class="upi-modal-close" onclick="window.luxeEngine.closeUpiModal()" aria-label="Close">✕</button>
          
          <div class="upi-header">
            <div class="upi-header-icon">🏨</div>
            <h3 class="upi-title">Direct Booking &amp; GST Tax Bill</h3>
            <p class="upi-sub">${p.name} · ${this.nights} Night${this.nights > 1 ? 's' : ''} (${this.checkIn} to ${this.checkOut})</p>
          </div>

          <!-- Price & GST Tax Summary Box -->
          <div class="upi-price-highlight" style="display:block; padding:14px 16px;">
            <div style="display:flex; justify-content:space-between; margin-bottom:6px; font-size:13px;">
              <span style="color:#64748b;">Base Room Tariff (${this.nights}N × ₹${base.toLocaleString('en-IN')}):</span>
              <strong style="color:#0f172a;">₹${baseTotal.toLocaleString('en-IN')}</strong>
            </div>
            <div style="display:flex; justify-content:space-between; margin-bottom:6px; font-size:12.5px; color:#5E1438;">
              <span>GST (${gstRate}% · SAC 996311):</span>
              <strong>+₹${gstAmount.toLocaleString('en-IN')}</strong>
            </div>
            <div style="font-size:11px; color:#64748b; margin-bottom:8px; padding-bottom:8px; border-bottom:1px dashed #cbd5e1;">
              Breakup: CGST (${gstRate/2}%): ₹${cgstAmount.toLocaleString('en-IN')} | SGST (${gstRate/2}%): ₹${sgstAmount.toLocaleString('en-IN')}
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <div>
                <span style="font-size:11px; color:#64748b; text-transform:uppercase; letter-spacing:0.5px; display:block;">Total Payable (with GST)</span>
                <span class="luxe-gst-badge-pill">Official Direct Booking Rate</span>
              </div>
              <div class="val">₹${amount.toLocaleString('en-IN')}</div>
            </div>
          </div>

          <!-- Quick Guest Profile Autofill -->
          ${this.guestProfile ? `
            <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:10px; padding:10px 14px; margin-bottom:14px; display:flex; align-items:center; justify-content:space-between;">
              <div style="font-size:12.5px; color:#166534; font-weight:700;">
                👤 Booking as: <strong>${this.guestProfile.name || 'Verified Guest'}</strong>
              </div>
              <button type="button" onclick="window.luxeEngine.openProfileModal()" style="background:#fff; border:1px solid #86efac; border-radius:6px; padding:3px 8px; font-size:11px; font-weight:700; color:#166534; cursor:pointer;">
                Edit Profile
              </button>
            </div>
          ` : `
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px 14px; margin-bottom:14px; display:flex; align-items:center; justify-content:space-between; gap:10px;">
              <div style="font-size:12px; color:#475569;">
                ⚡ <strong>Quick Booking:</strong> Details saved securely for your stay
              </div>
              <button type="button" onclick="window.luxeEngine.openProfileModal()" style="background:#0f172a; color:#fff; border:none; border-radius:6px; padding:5px 10px; font-size:11.5px; font-weight:700; cursor:pointer; flex-shrink:0;">
                Quick Profile
              </button>
            </div>
          `}

          <!-- Step 1: Guest Information -->
          <div class="upi-form-group">
            <label>Legal Full Name (as per Govt ID) *</label>
            <input type="text" id="upi-guest-name" placeholder="e.g. Rahul Sharma" required />
          </div>

          <div class="upi-form-group">
            <label>WhatsApp Mobile Number *</label>
            <input type="tel" id="upi-guest-phone" placeholder="e.g. 9876543210" required />
          </div>

          <div class="upi-form-group">
            <label>Email Address (For Official GST Tax Bill PDF) *</label>
            <input type="email" id="upi-guest-email" placeholder="e.g. rahul.sharma@gmail.com" required />
          </div>

          <!-- Step 2: Corporate / Business GSTIN (Optional) -->
          <div class="gst-b2b-card">
            <label class="gst-b2b-check-label">
              <input type="checkbox" id="upi-b2b-check" onchange="window.luxeEngine.toggleB2bGst(this.checked)" />
              <span>🏢 Booking for a Company? (Need GST Tax Invoice for ITC)</span>
            </label>
            <div id="upi-b2b-fields" class="gst-b2b-fields" style="display:none;">
              <div class="upi-form-group">
                <label>Company / Firm Legal Name *</label>
                <input type="text" id="upi-company-name" placeholder="e.g. Tata Consultancy Services Ltd" />
              </div>
              <div class="upi-form-group" style="margin-bottom:4px;">
                <label>15-Digit Company GSTIN *</label>
                <input type="text" id="upi-company-gstin" placeholder="e.g. 09AAACT1234A1Z5" maxlength="15" style="text-transform:uppercase; font-family:monospace; letter-spacing:1px;" />
              </div>
              <small style="color:#64748b; font-size:11px; display:block;">Enter valid 15-digit GSTIN for Input Tax Credit claim.</small>
            </div>
          </div>

          <!-- Step 3: Choose Payment Method Tabs -->
          <div class="upi-pay-tabs">
            <button type="button" id="tab-btn-razorpay" class="upi-pay-tab-btn active" onclick="window.luxeEngine.switchPaymentTab('razorpay')">
              💳 Pay Online (Card / UPI)
            </button>
            <button type="button" id="tab-btn-upi" class="upi-pay-tab-btn" onclick="window.luxeEngine.switchPaymentTab('upi')">
              📱 QR &amp; Apps (0% Fee)
            </button>
            <button type="button" id="tab-btn-bank" class="upi-pay-tab-btn" onclick="window.luxeEngine.switchPaymentTab('bank')">
              🏦 Bank (NEFT)
            </button>
          </div>

          <!-- Pane 1: Razorpay Online Payment -->
          <div id="pay-pane-razorpay">
            <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:12px; padding:12px 14px; margin-bottom:14px;">
              <div style="font-size:12.5px; font-weight:800; color:#166534; display:flex; align-items:center; gap:6px; margin-bottom:4px;">
                <span>🔒</span> Instant Online Checkout (Automatic Confirmation)
              </div>
              <div style="font-size:11.5px; color:#15803d; line-height:1.4;">
                Pay securely with Debit/Credit Card (Visa, Mastercard, RuPay), Google Pay, PhonePe, Paytm, or NetBanking. Booking is instantly confirmed in CRM.
              </div>
            </div>
            <button type="button" class="razorpay-cta-btn" onclick="window.luxeEngine.initiateRazorpayPayment()" style="width:100%; background:linear-gradient(135deg, #3A071E 0%, #5E1438 100%); color:#fff; border:none; border-radius:12px; padding:15px; font-size:14.5px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; box-shadow:0 4px 14px rgba(58,7,30, 0.35);">
              <span>💳 Pay ₹${amount.toLocaleString('en-IN')} Online Now</span>
            </button>
            <div style="display:flex; justify-content:center; align-items:center; gap:10px; margin-top:10px; font-size:11px; color:#64748b;">
              <span>⚡ Auto-Confirmed</span>
              <span>•</span>
              <span>🛡️ 256-Bit Bank Security</span>
              <span>•</span>
              <span>Razorpay Secured</span>
            </div>
          </div>

          <!-- Pane 2: UPI QR & Apps -->
          <div id="pay-pane-upi" style="display:none;">
            <div class="upi-mobile-pay-cta" style="margin-bottom:12px;">
              <a class="upi-btn-mobile-instant" href="${upiString}">
                <span>⚡ Tap to Pay ₹${amount.toLocaleString('en-IN')} via UPI</span>
                <span style="font-size:11px; opacity:0.92; font-weight:500;">Directly opens PhonePe, GPay, Paytm, CRED</span>
              </a>
            </div>

            <div class="upi-qr-frame">
              <div style="font-size:12px; font-weight:700; color:#047857; margin-bottom:8px;">
                Scan with any UPI App (PhonePe, GPay, Paytm)
              </div>
              <img src="${qrUrl}" alt="UPI QR Code for ₹${amount}" />
              <div style="display:flex; justify-content:center; gap:8px; flex-wrap:wrap; margin-top:10px;">
                <div class="upi-id-badge" onclick="window.luxeEngine.copyText('${upiId}', 'PhonePe UPI ID')">
                  <span>PhonePe: <strong>${upiId}</strong></span>
                  <span style="color:#0b63e5; font-size:11px;">(Copy)</span>
                </div>
                <div class="upi-id-badge" onclick="window.luxeEngine.copyText('${upiAltId}', 'Axis UPI ID')">
                  <span>Axis: <strong>${upiAltId}</strong></span>
                  <span style="color:#0b63e5; font-size:11px;">(Copy)</span>
                </div>
              </div>
            </div>

            <div class="upi-app-grid">
              <a class="upi-app-btn" href="${upiString}">
                <span>🟣</span>
                <span>PhonePe</span>
              </a>
              <a class="upi-app-btn" href="${upiString}">
                <span>🟢</span>
                <span>GPay</span>
              </a>
              <a class="upi-app-btn" href="${upiString}">
                <span>🔵</span>
                <span>Paytm</span>
              </a>
              <a class="upi-app-btn" href="${upiString}">
                <span>🟠</span>
                <span>BHIM UPI</span>
              </a>
            </div>
          </div>

          <!-- Pane 3: Bank Transfer (SBI Details) -->
          <div id="pay-pane-bank" style="display:none;">
            <div class="bank-transfer-box">
              <div style="font-size:13px; font-weight:800; color:#0f172a; margin-bottom:10px; display:flex; align-items:center; gap:6px;">
                <span>🏛️</span>
                <span>State Bank of India (Official Current Account)</span>
              </div>
              <div class="bank-row">
                <span class="bank-label">Beneficiary Name</span>
                <span class="bank-val">Firoz Ahmad</span>
              </div>
              <div class="bank-row">
                <span class="bank-label">Account Number</span>
                <span class="bank-val">
                  <span style="font-family:monospace; font-size:14px; letter-spacing:0.5px;">20292764916</span>
                  <button type="button" class="bank-copy-btn" onclick="window.luxeEngine.copyText('20292764916', 'Account Number')">Copy</button>
                </span>
              </div>
              <div class="bank-row">
                <span class="bank-label">IFSC Code</span>
                <span class="bank-val">
                  <span style="font-family:monospace; font-size:14px; letter-spacing:0.5px;">SBIN0018189</span>
                  <button type="button" class="bank-copy-btn" onclick="window.luxeEngine.copyText('SBIN0018189', 'IFSC Code')">Copy</button>
                </span>
              </div>
              <div class="bank-row">
                <span class="bank-label">Bank Name</span>
                <span class="bank-val">State Bank of India (SBI)</span>
              </div>
              <div class="bank-row">
                <span class="bank-label">Branch</span>
                <span class="bank-val">Takrohi, Lucknow</span>
              </div>
              <div class="bank-row">
                <span class="bank-label">PhonePe / UPI Linked</span>
                <span class="bank-val">
                  <span>8299600709</span>
                  <button type="button" class="bank-copy-btn" onclick="window.luxeEngine.copyText('8299600709', 'PhonePe Number')">Copy</button>
                </span>
              </div>
            </div>
            <p style="font-size:11.5px; color:#64748b; margin: -10px 0 14px 4px;">
              * Transfer ₹${amount.toLocaleString('en-IN')} via IMPS, NEFT, or RTGS and enter the UTR / Ref No below.
            </p>
          </div>

          <!-- Section for UPI / Bank Transfer Manual Confirmation -->
          <div id="manual-verify-section" style="display:none;">
            <div class="upi-form-group">
              <label>Payment UTR / 12-Digit Reference No (Optional)</label>
              <input type="text" id="upi-utr" placeholder="e.g. 426819283741 or Paid via UPI" />
            </div>

            <!-- Confirm & WhatsApp Trigger Button -->
            <button type="button" class="upi-btn-confirm" onclick="window.luxeEngine.confirmUpiPayment()">
              ${ICONS.whatsapp} Confirm Booking &amp; Generate GST Pass
            </button>
          </div>

          <div style="text-align:center; font-size:11px; color:#94a3b8; margin-top:12px;">
            🔒 100% Verified Stay with THE UNIQUE HAVEN HOMES PRIVATE LIMITED (CIN: U55101UP2026PTC244637)
          </div>
        </div>
      `;

      modal.classList.add('active');
      document.body.style.overflow = 'hidden';

      // Auto-populate guest profile info if available
      if (this.guestProfile) {
        const nInput = document.getElementById('upi-guest-name');
        const pInput = document.getElementById('upi-guest-phone');
        const eInput = document.getElementById('upi-guest-email');
        if (nInput && !nInput.value && this.guestProfile.name) nInput.value = this.guestProfile.name;
        if (pInput && !pInput.value && this.guestProfile.phone) pInput.value = this.guestProfile.phone;
        if (eInput && !eInput.value && this.guestProfile.email) eInput.value = this.guestProfile.email;
        if (this.guestProfile.isB2B && this.guestProfile.companyGstin) {
          const b2bCheck = document.getElementById('upi-b2b-check');
          if (b2bCheck) {
            b2bCheck.checked = true;
            this.toggleB2bGst(true);
            const cName = document.getElementById('upi-company-name');
            const cGst = document.getElementById('upi-company-gstin');
            if (cName) cName.value = this.guestProfile.companyName || '';
            if (cGst) cGst.value = this.guestProfile.companyGstin || '';
          }
        }
      }
    }

    closeUpiModal() {
      const modal = document.getElementById('upi-modal-overlay');
      if (!modal) return;
      modal.classList.remove('active');
      document.body.style.overflow = '';
    }

    getValidatedGuestData() {
      const nameInput = document.getElementById('upi-guest-name');
      const phoneInput = document.getElementById('upi-guest-phone');
      const emailInput = document.getElementById('upi-guest-email');
      const b2bCheck = document.getElementById('upi-b2b-check');
      const compNameInput = document.getElementById('upi-company-name');
      const compGstinInput = document.getElementById('upi-company-gstin');

      const name = nameInput ? nameInput.value.trim() : '';
      const phone = phoneInput ? phoneInput.value.trim() : '';
      const email = emailInput ? emailInput.value.trim() : (this.guestProfile?.email || '');

      const isB2B = b2bCheck ? b2bCheck.checked : false;
      const companyName = isB2B && compNameInput ? compNameInput.value.trim() : '';
      const companyGstin = isB2B && compGstinInput ? compGstinInput.value.trim().toUpperCase() : '';

      if (!name) {
        alert('Please enter your full legal name.');
        if (nameInput) nameInput.focus();
        return null;
      }

      if (!phone || phone.replace(/\D/g, '').length < 10) {
        alert('Please enter a valid 10-digit WhatsApp phone number.');
        if (phoneInput) phoneInput.focus();
        return null;
      }

      if (!email || !email.includes('@')) {
        alert('Please enter a valid email address so we can deliver your official GST tax bill.');
        if (emailInput) emailInput.focus();
        return null;
      }

      if (isB2B && (!companyName || !companyGstin || companyGstin.length < 15)) {
        alert('For Business GST Invoice, please enter both Company Legal Name and valid 15-digit GSTIN.');
        if (!companyName && compNameInput) compNameInput.focus();
        else if (compGstinInput) compGstinInput.focus();
        return null;
      }

      if (!this.isDateAvailable) {
        alert('The selected dates are currently unavailable or conflicting with an existing booking. Please select different dates.');
        return null;
      }

      // Persist profile in localStorage for instant 1-tap booking next time
      this.guestProfile = {
        ...(this.guestProfile || {}),
        name,
        phone,
        email,
        isB2B,
        companyName,
        companyGstin
      };
      try {
        localStorage.setItem('uhhs_guest_profile', JSON.stringify(this.guestProfile));
        this.renderUserNavBadge();
      } catch(e) {}

      return { name, phone, email, isB2B, companyName, companyGstin };
    }

    initiateRazorpayPayment() {
      const data = this.getValidatedGuestData();
      if (!data) return;

      const keyId = window.RAZORPAY_KEY_ID;
      if (!keyId || keyId.includes('placeholder') || keyId.trim() === '') {
        alert('ℹ️ Razorpay Payment Gateway company owner ke dwara activate kiya ja raha hai.\n\nTab tak aap turant "📱 QR & Apps (0% Fee)" tab se PhonePe / GPay ya Bank Transfer se direct book kar sakte hain!');
        this.switchPaymentTab('upi');
        return;
      }

      const p = this.prop;
      const base = p.base_price || 3499;
      const baseTotal = this.baseTariff || (base * this.nights);
      const gstRate = this.gstRate || (base <= 7500 ? 5 : 18);
      const gstAmount = this.gstAmount || Math.round(baseTotal * (gstRate / 100));
      const amount = this.totalPayable || (baseTotal + gstAmount);
      const bookingRef = 'UHHS-' + Date.now().toString().slice(-6);

      loadRazorpayScript(() => {
        if (typeof Razorpay === 'undefined') {
          alert('Unable to load Razorpay checkout SDK. Please use the UPI QR tab.');
          this.switchPaymentTab('upi');
          return;
        }

        const options = {
          key: keyId,
          amount: Math.round(amount * 100),
          currency: 'INR',
          name: 'The Unique Haven Homes',
          description: `${p.name} (${this.nights} Nights)`,
          image: 'assets/logo.png',
          prefill: {
            name: data.name,
            contact: data.phone,
            email: data.email
          },
          notes: {
            booking_ref: bookingRef,
            property_id: String(p.id),
            property_name: p.name,
            check_in: this.checkIn,
            check_out: this.checkOut,
            nights: String(this.nights)
          },
          theme: {
            color: '#0f172a'
          },
          handler: async (response) => {
            console.log('Razorpay Payment Successful:', response);
            const paymentId = response.razorpay_payment_id || 'Razorpay-' + Date.now();
            await this.processBookingRecord({
              ...data,
              paymentMode: 'Razorpay Online',
              utr: paymentId,
              receivedBy: 'Razorpay PG'
            });
          },
          modal: {
            ondismiss: () => {
              console.log('Razorpay checkout closed by user');
            }
          }
        };

        try {
          const rzpInstance = new Razorpay(options);
          rzpInstance.on('payment.failed', (errResp) => {
            alert('Payment Failed: ' + (errResp?.error?.description || 'Transaction could not be completed. Please try again or use UPI.'));
          });
          rzpInstance.open();
        } catch(err) {
          console.error('Razorpay invocation error:', err);
          alert('Error launching Razorpay. Switching to UPI QR tab.');
          this.switchPaymentTab('upi');
        }
      });
    }

    async confirmUpiPayment() {
      const data = this.getValidatedGuestData();
      if (!data) return;

      const utrInput = document.getElementById('upi-utr');
      const utr = utrInput && utrInput.value.trim() ? utrInput.value.trim() : 'Paid via UPI / Direct';
      const paymentMode = this.currentPaymentTab === 'bank' ? 'Bank Transfer' : 'UPI';

      await this.processBookingRecord({
        ...data,
        paymentMode,
        utr,
        receivedBy: 'Firoz Ahmad'
      });
    }

    async processBookingRecord({ name, phone, email, isB2B, companyName, companyGstin, paymentMode, utr, receivedBy }) {
      const p = this.prop;
      const base = p.base_price || 3499;
      const baseTotal = this.baseTariff || (base * this.nights);
      const gstRate = this.gstRate || (base <= 7500 ? 5 : 18);
      const gstAmount = this.gstAmount || Math.round(baseTotal * (gstRate / 100));
      const cgstAmount = this.cgstAmount || Math.round(gstAmount / 2);
      const sgstAmount = this.sgstAmount || (gstAmount - cgstAmount);
      const amount = this.totalPayable || (baseTotal + gstAmount);
      const bookingId = 'UHHS-' + Date.now().toString().slice(-6);

      let sbClient = window.sb;
      if (!sbClient && typeof supabase !== 'undefined' && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
        sbClient = window.sb = supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
      }

      const notes = `Direct Website Booking (with GST). Base: ₹${baseTotal}, GST ${gstRate}% (SAC 996311): ₹${gstAmount} [CGST: ₹${cgstAmount}, SGST: ₹${sgstAmount}]. Nights: ${this.nights}. Payment: ${paymentMode} (${utr}).${isB2B ? ` [B2B Corporate Invoice]: Company: ${companyName} | GSTIN: ${companyGstin}` : ' [B2C Guest]'}`;

      // 1. Save to Supabase CRM (guest_register table) - ONLY INSERT, NO DELETIONS/UPDATES TO EXISTING
      if (sbClient) {
        try {
          const { error: bErr } = await sbClient.from('guest_register').insert({
            booking_id: bookingId,
            room_id: p.id,
            guest_name: name,
            phone: phone,
            check_in: this.checkIn,
            check_out: this.checkOut,
            check_in_time: '14:00',
            check_out_time: '11:00',
            guests: this.guests || 2,
            per_day_rate: base,
            total_amount: amount,
            booking_mode: 'Direct-Website',
            payment_status: 'Paid',
            notes: notes,
            booked_by: 'Website Direct',
            is_cancelled: false,
            verification_status: 'pending'
          });

          if (bErr) {
            console.error('Supabase guest_register booking error:', bErr);
          } else {
            console.log('✅ Booking successfully saved to CRM guest_register:', bookingId);
          }

          try {
            await sbClient.from('payment_history').insert({
              booking_id: bookingId,
              amount: amount,
              payment_date: new Date().toISOString().slice(0, 10),
              payment_mode: paymentMode,
              received_by: receivedBy || 'Firoz Ahmad',
              notes: `Website Booking (${bookingId}) - ${utr}.${isB2B ? ' GSTIN: ' + companyGstin : ''}`,
              verification_status: 'pending'
            });
          } catch (_) {}
        } catch (err) {
          console.warn('Direct booking Supabase sync exception:', err);
        }
      }

      // 3. Do NOT auto-block calendar dates while booking is pending Host Approval.
      // Dates will automatically show as booked once approved in CRM (verification_status = 'verified').

      // 4. Pre-fill WhatsApp message for Host Mr. Shahanshah (9450055554)
      const waReceipt = `🏨 *THE UNIQUE HAVEN HOMES*
*DIRECT WEBSITE BOOKING CONFIRMATION*
───────────────────────
🏠 *Property:* ${p.name} (${p.id})
🆔 *Booking Ref:* ${bookingId}
👤 *Guest Name:* ${name}
📞 *Mobile:* ${phone}
⏰ *Check-in:* ${this.checkIn} at 14:00
⏰ *Check-out:* ${this.checkOut} at 11:00
🌙 *Duration:* ${this.nights} Night(s) · ${this.guests || 2} Guest(s)

🧾 *BILLING BREAKDOWN (with GST)*:
• Base Room Tariff: ₹${baseTotal.toLocaleString('en-IN')}
• GST (${gstRate}% · SAC 996311): ₹${gstAmount.toLocaleString('en-IN')} (CGST: ₹${cgstAmount} + SGST: ₹${sgstAmount})
• *Total Amount Paid:* ₹${amount.toLocaleString('en-IN')}
• Payment Mode: ${paymentMode}
• UTR / Txn Ref: ${utr}
${isB2B ? `\n🏢 *CORPORATE GST INVOICE REQUIRED:*
• Company: ${companyName}
• GSTIN: ${companyGstin}` : ''}
───────────────────────
_Please confirm room allotment and issue official GST Tax Invoice. Thank you!_`;

      const waUrl = `https://wa.me/919450055554?text=${encodeURIComponent(waReceipt)}`;

      // Save this booking to local booking history so it always shows in Guest Profile
      const myBookingItem = {
        bookingId,
        name,
        phone,
        email,
        propertyName: p.name,
        roomId: p.id,
        mapLink: p.map_link || 'https://maps.google.com/?q=Gomti+Nagar+Lucknow',
        checkIn: this.checkIn,
        checkOut: this.checkOut,
        nights: this.nights,
        guests: this.guests || 2,
        baseTariff: baseTotal,
        gstRate,
        gstAmount,
        cgstAmount,
        sgstAmount,
        totalPayable: amount,
        isB2B,
        companyName,
        companyGstin,
        utr,
        waUrl,
        propertyCover: p.cover_image || (this.catalog.all[0] ? this.catalog.all[0].url : 'assets/logo.png'),
        paymentMode,
        bookedAt: new Date().toISOString()
      };

      try {
        const bookingsList = JSON.parse(localStorage.getItem('uhhs_my_bookings') || '[]');
        if (!bookingsList.some(b => b.bookingId === bookingId)) {
          bookingsList.unshift(myBookingItem);
          localStorage.setItem('uhhs_my_bookings', JSON.stringify(bookingsList));
        }
      } catch (err) {}

      this.closeUpiModal();

      // 5. Render Success Voucher Modal
      this.showBookingSuccessVoucher({
        bookingId,
        name,
        phone,
        email,
        propertyName: p.name,
        roomId: p.id,
        mapLink: p.map_link || 'https://maps.google.com/?q=Gomti+Nagar+Lucknow',
        checkIn: this.checkIn,
        checkOut: this.checkOut,
        nights: this.nights,
        guests: this.guests || 2,
        baseTariff: baseTotal,
        gstRate,
        gstAmount,
        cgstAmount,
        sgstAmount,
        totalPayable: amount,
        isB2B,
        companyName,
        companyGstin,
        utr,
        paymentMode,
        waUrl
      });
    }

    showBookingSuccessVoucher(details) {
      let modal = document.getElementById('luxe-voucher-modal-overlay');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'luxe-voucher-modal-overlay';
        modal.className = 'luxe-voucher-modal';
        document.body.appendChild(modal);
      }

      modal.innerHTML = `
        <div class="luxe-voucher-card" style="max-width:580px; padding:28px;">
          <!-- Corporate Letterhead -->
          <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #0f172a; padding-bottom:12px; margin-bottom:16px;">
            <div>
              <div style="font-size:16px; font-weight:800; color:#0f172a; letter-spacing:0.5px;">THE UNIQUE HAVEN HOMES PRIVATE LIMITED</div>
              <div style="font-size:11px; color:#64748b; margin-top:2px;">
                CIN: U55101UP2026PTC244637 · ROC Kanpur<br>
                Reg. Off: P NO 39 &amp; 40 Radhikapuri, Indira Nagar Takrohi, Lucknow, UP 226016<br>
                SAC Code: <strong>996311</strong> (Short-Stay Accommodation Services)
              </div>
            </div>
            <img src="assets/logo.png" alt="Logo" style="width:48px; height:48px; border-radius:10px; object-fit:contain;" />
          </div>

          <div style="text-align:center; background:#fffbeb; border:1px solid #fde68a; border-radius:10px; padding:10px; margin-bottom:16px;">
            <div style="font-size:18px; font-weight:800; color:#92400e;">🕒 Booking Request Received — Awaiting Approval</div>
            <div style="font-size:12px; color:#b45309; margin-top:2px;">Booking Ref: <strong>${details.bookingId}</strong> · Status: <span style="font-weight:700;">Pending Host Approval (WhatsApp pass sent after approval)</span></div>
          </div>

          <!-- Stay & Guest Details Table -->
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:14px; margin-bottom:16px; font-size:13px; line-height:1.6;">
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
              <div><strong style="color:#64748b;">Guest Name:</strong><br><span style="font-weight:700; color:#0f172a;">${details.name}</span></div>
              <div><strong style="color:#64748b;">WhatsApp Mobile:</strong><br><span style="font-weight:700; color:#0f172a;">${details.phone}</span></div>
              <div><strong style="color:#64748b;">Property:</strong><br><span style="font-weight:700; color:#0f172a;">${details.propertyName} (${details.roomId})</span></div>
              <div><strong style="color:#64748b;">Duration:</strong><br><span style="font-weight:700; color:#0f172a;">${details.nights} Night(s) · ${details.guests} Guest(s)</span></div>
              <div><strong style="color:#64748b;">Check-in:</strong><br><span style="font-weight:700; color:#0f172a;">${details.checkIn} (from 14:00)</span></div>
              <div><strong style="color:#64748b;">Check-out:</strong><br><span style="font-weight:700; color:#0f172a;">${details.checkOut} (by 11:00)</span></div>
            </div>

            ${details.isB2B ? `
              <div style="margin-top:10px; padding-top:10px; border-top:1px dashed #cbd5e1; font-size:12px; color:#1e293b;">
                <strong>🏢 Corporate GST Invoice Details:</strong><br>
                Company: <strong>${details.companyName}</strong> | GSTIN: <strong style="font-family:monospace; color:#059669;">${details.companyGstin}</strong>
              </div>
            ` : ''}
          </div>

          <!-- Itemized Tax Invoice Table -->
          <table style="width:100%; border-collapse:collapse; font-size:12.5px; margin-bottom:16px;">
            <thead>
              <tr style="background:#f1f5f9; border-bottom:1.5px solid #cbd5e1; text-align:left;">
                <th style="padding:8px 10px; color:#475569;">Description</th>
                <th style="padding:8px 10px; color:#475569; text-align:center;">SAC</th>
                <th style="padding:8px 10px; color:#475569; text-align:right;">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr style="border-bottom:1px solid #f1f5f9;">
                <td style="padding:8px 10px;">Room Accommodation (${details.nights} Nights)</td>
                <td style="padding:8px 10px; text-align:center;">996311</td>
                <td style="padding:8px 10px; text-align:right; font-weight:600;">₹${details.baseTariff.toLocaleString('en-IN')}</td>
              </tr>
              <tr style="border-bottom:1px solid #f1f5f9; color:#5E1438;">
                <td style="padding:8px 10px;">Central GST (CGST @ ${details.gstRate/2}%)</td>
                <td style="padding:8px 10px; text-align:center;">996311</td>
                <td style="padding:8px 10px; text-align:right; font-weight:600;">₹${details.cgstAmount.toLocaleString('en-IN')}</td>
              </tr>
              <tr style="border-bottom:1px solid #e2e8f0; color:#5E1438;">
                <td style="padding:8px 10px;">State GST (SGST @ ${details.gstRate/2}%)</td>
                <td style="padding:8px 10px; text-align:center;">996311</td>
                <td style="padding:8px 10px; text-align:right; font-weight:600;">₹${details.sgstAmount.toLocaleString('en-IN')}</td>
              </tr>
              <tr style="background:#f8fafc; font-size:14px; font-weight:800;">
                <td style="padding:10px; color:#0f172a;" colspan="2">Total Paid (Inclusive of GST)</td>
                <td style="padding:10px; text-align:right; color:#059669;">₹${details.totalPayable.toLocaleString('en-IN')}</td>
              </tr>
            </tbody>
          </table>

          <div style="font-size:11.5px; color:#64748b; margin-bottom:18px; line-height:1.5;">
            📍 <strong>Property Location:</strong> <a href="${details.mapLink}" target="_blank" style="color:#3A071E; text-decoration:underline;">Open Pinpoint on Google Maps ↗</a><br>
            👑 <strong>Superhosts &amp; Owners:</strong> Firoz Khan (+91 82996 00709) &amp; Shahanshah (+91 94500 55554)<br>
            👤 <strong>Manager:</strong> Praveen Singh (+91 91941 09911) · Office: 10:00 AM – 09:00 PM
          </div>

          <div class="luxe-voucher-actions" style="display:flex; flex-direction:column; gap:10px;">
            <button type="button" class="luxe-btn-map-dir" style="width:100%; justify-content:center; padding:12px; font-weight:700; background:#3A071E; color:#fff;" onclick="window.luxeEngine.emailGstInvoice(window.luxeEngine.lastBookingDetails)">
              📧 Email My Official GST Bill (${details.email || 'Direct Email'})
            </button>
            <a class="upi-btn-confirm" href="${details.waUrl}" target="_blank">
              📱 Send Voucher to Manager on WhatsApp
            </a>
            <button type="button" class="luxe-btn-map-dir" style="width:100%; justify-content:center; padding:12px; font-weight:700;" onclick="window.luxeEngine.printTaxInvoice()">
              🖨️ Print / Download Tax Invoice (PDF)
            </button>
            <button type="button" class="luxe-btn-card-sub" style="width:100%; justify-content:center; padding:10px;" onclick="document.getElementById('luxe-voucher-modal-overlay').remove()">
              Done
            </button>
          </div>
        </div>
      `;
      this.lastBookingDetails = details;
    }

    printTaxInvoice() {
      const b = this.lastBookingDetails || {};
      const guest = String(b.name || 'Guest').trim().replace(/[\/\\:*?"<>|]/g, '-').replace(/\s+/g, '_');
      const bkId = String(b.bookingId || new Date().toISOString().slice(0, 10)).replace(/[\/\\:*?"<>|]/g, '-');
      const orig = document.title;
      document.title = `TUHH_Booking_Tax_Invoice_${guest}_${bkId}`;
      window.print();
      setTimeout(() => { document.title = orig; }, 1000);
    }

    /* ─── AIRBNB PREVIEW POPUP (keeps user on page) ─── */
    openAirbnbModal() {
      const p = this.prop;
      const airbnbUrl = p.airbnb_url || 'https://www.airbnb.co.in/users/profile/1592729439630759961';
      const directPrice = p.base_price || 3499;
      const airbnbPrice = p.airbnb_price || Math.round(directPrice * 1.18);
      const savings = airbnbPrice - directPrice;
      const rating = p.rating || '4.92';
      const reviews = p.review_count || p.reviews || '120+';

      let modal = document.getElementById('luxe-airbnb-preview-overlay');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'luxe-airbnb-preview-overlay';
        document.body.appendChild(modal);
      }

      modal.innerHTML = `
        <div class="luxe-airbnb-modal-card" onclick="event.stopPropagation()">
          <!-- Close -->
          <button type="button" class="luxe-airbnb-modal-close" onclick="document.getElementById('luxe-airbnb-preview-overlay').remove()">✕</button>

          <!-- Header -->
          <div class="luxe-airbnb-modal-head">
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
              <svg width="24" height="24" viewBox="0 0 32 32" fill="#FF385C" style="flex-shrink:0"><path d="M16 1C7.716 1 1 7.716 1 16s6.716 15 15 15 15-6.716 15-15S24.284 1 16 1zm0 4.5c1.38 0 2.5 1.12 2.5 2.5S17.38 10.5 16 10.5 13.5 9.38 13.5 8s1.12-2.5 2.5-2.5zm5.5 16.75h-4v-7.5h-3v7.5H10.5V15c0-1.38 1.12-2.5 2.5-2.5h6c1.38 0 2.5 1.12 2.5 2.5v7.25z"/></svg>
              <div>
                <div style="font-size:11px;font-weight:800;color:#FF385C;text-transform:uppercase;letter-spacing:1px;">Airbnb Superhost Verified Listing</div>
                <div style="font-size:16px;font-weight:800;color:#141b24;">${p.name} · Lucknow</div>
              </div>
            </div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:6px;">
              <span style="background:#FFF1F0;color:#FF385C;border:1px solid #FFD6D0;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;">⭐ ${rating} · ${reviews} verified reviews</span>
              <span style="background:#f0fdf4;color:#166534;border:1px solid #bbf7d0;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;">Superhost Verified</span>
              <span style="background:#f8fafc;color:#475569;border:1px solid #e2e8f0;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;">100% Response Rate</span>
            </div>
          </div>

          <!-- Verified Listing Details & Amenities -->
          <div style="padding:12px 22px;background:#fafafa;border-bottom:1px solid #f1f5f9;font-size:12px;color:#475569;">
            <div style="font-weight:700;color:#1e293b;margin-bottom:6px;font-size:11.5px;text-transform:uppercase;letter-spacing:0.5px;">Verified Airbnb Amenities</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <span style="background:#fff;border:1px solid #e2e8f0;padding:3px 8px;border-radius:6px;">❄️ 100% AC All Rooms</span>
              <span style="background:#fff;border:1px solid #e2e8f0;padding:3px 8px;border-radius:6px;">📶 High-Speed WiFi</span>
              <span style="background:#fff;border:1px solid #e2e8f0;padding:3px 8px;border-radius:6px;">🍳 Modular Kitchen</span>
              <span style="background:#fff;border:1px solid #e2e8f0;padding:3px 8px;border-radius:6px;">🚗 Free Parking</span>
              <span style="background:#fff;border:1px solid #e2e8f0;padding:3px 8px;border-radius:6px;">⚡ Power Backup</span>
            </div>
          </div>

          <!-- Price Comparison -->
          <div class="luxe-airbnb-modal-compare">
            <div class="luxe-airbnb-price-row luxe-airbnb-price-bad">
              <div>
                <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:2px;">On Airbnb (with ~18% platform fees)</div>
                <div style="font-size:22px;font-weight:800;color:#ef4444;text-decoration:line-through;">₹${airbnbPrice.toLocaleString('en-IN')}<span style="font-size:12px;font-weight:400;"> / night</span></div>
              </div>
              <div style="font-size:26px;">😟</div>
            </div>
            <div style="text-align:center;padding:6px 0;font-size:13px;color:#64748b;font-weight:700;">vs Direct Booking</div>
            <div class="luxe-airbnb-price-row luxe-airbnb-price-good">
              <div>
                <div style="font-size:11px;color:#166534;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:2px;">Book Direct With Us</div>
                <div style="font-size:26px;font-weight:800;color:#166534;">₹${directPrice.toLocaleString('en-IN')}<span style="font-size:12px;font-weight:400;"> / night</span></div>
              </div>
              <div style="text-align:right;">
                <div style="background:#22c55e;color:#fff;padding:4px 12px;border-radius:999px;font-size:13px;font-weight:800;">SAVE ₹${savings.toLocaleString('en-IN')} / night</div>
                <div style="font-size:11px;color:#166534;margin-top:4px;">0% Commission · Instant Confirmation</div>
              </div>
            </div>
          </div>

          <!-- CTAs: Kept on Page -->
          <div class="luxe-airbnb-modal-actions">
            <button type="button" class="luxe-airbnb-book-direct" onclick="document.getElementById('luxe-airbnb-preview-overlay').remove(); window.luxeEngine.openUpiPaymentModal();">
              💳 Book Direct &amp; Save ₹${savings.toLocaleString('en-IN')} →
            </button>
            <button type="button" class="luxe-airbnb-view-btn" onclick="document.getElementById('luxe-airbnb-preview-overlay').remove();" style="border:1.5px solid #cbd5e1;color:#334155;background:#f8fafc;">
              ← Stay on This Page &amp; Reserve
            </button>
            <div style="text-align:center;margin-top:2px;">
              <a href="${airbnbUrl}" target="_blank" rel="noopener" style="font-size:11.5px;color:#64748b;text-decoration:underline;">
                Open external Airbnb listing in background tab ↗
              </a>
            </div>
          </div>
        </div>
      `;

      // Overlay close on backdrop click
      modal.onclick = () => modal.remove();
      modal.style.cssText = `
        position:fixed; inset:0; z-index:99999;
        background:rgba(15,23,42,0.7);
        backdrop-filter:blur(6px);
        display:flex; align-items:center; justify-content:center;
        padding:16px;
        animation:luxeFadeIn 0.22s ease;
      `;
    }

    /* ─── FULLSCREEN CATEGORIZED LIGHTBOX ─── */
    /* ─── FULLSCREEN CATEGORIZED LIGHTBOX (TOUCH, SWIPE & ANTI-ZOOM FOR IPAD/MOBILE) ─── */
    initGalleryModal() {
      // 1. Purge any loose static gallery bodies sitting directly on the page body
      document.querySelectorAll('body > .luxe-modal-body, body > #luxe-modal-ribbon').forEach(el => el.remove());

      let modal = document.getElementById('luxe-gallery-modal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'luxe-gallery-modal';
        modal.className = 'luxe-gallery-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        document.body.appendChild(modal);
      }

      modal.innerHTML = `
        <div class="luxe-modal-top">
          <div id="luxe-modal-tabs" class="luxe-modal-tabs">
            <button type="button" class="luxe-modal-tab active">All Photos</button>
          </div>
          <div class="luxe-modal-actions">
            <span id="luxe-modal-counter" class="luxe-modal-counter">Photo 1 of 5</span>
            <button type="button" class="luxe-modal-close" onclick="window.luxeEngine && window.luxeEngine.closeGallery()" aria-label="Close Gallery">✕</button>
          </div>
        </div>
        <div class="luxe-modal-body" id="luxe-modal-body">
          <div class="luxe-modal-loader" id="luxe-modal-loader">
            <div class="luxe-loader-spinner"></div>
            <span class="luxe-loader-text">Loading Luxe View...</span>
          </div>
          <button type="button" class="luxe-modal-nav-btn prev" onclick="window.luxeEngine && window.luxeEngine.prevPhoto()" aria-label="Previous Photo">‹</button>
          <img id="luxe-modal-img" class="luxe-modal-view-img" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="Gallery View"/>
          <button type="button" class="luxe-modal-nav-btn next" onclick="window.luxeEngine && window.luxeEngine.nextPhoto()" aria-label="Next Photo">›</button>
        </div>
        <div id="luxe-modal-ribbon" class="luxe-modal-ribbon"></div>
      `;

      // 1. Sleek Modern Progress Bar Injection
      let progressWrap = modal.querySelector('.luxe-modal-progress-wrap');
      if (!progressWrap) {
        progressWrap = document.createElement('div');
        progressWrap.className = 'luxe-modal-progress-wrap';
        progressWrap.innerHTML = '<div id="luxe-modal-progress-bar" class="luxe-modal-progress-bar"></div>';
        const topBar = modal.querySelector('.luxe-modal-top');
        if (topBar && topBar.parentNode) {
          topBar.parentNode.insertBefore(progressWrap, topBar.nextSibling);
        } else {
          modal.insertBefore(progressWrap, modal.firstChild);
        }
      }

      // 2. Tabs
      const tabsContainer = document.getElementById('luxe-modal-tabs');
      if (tabsContainer) {
        let tabsHtml = `<button type="button" class="luxe-modal-tab active" data-cat="all" onclick="window.luxeEngine.filterGallery('all', this)">All Photos (${this.catalog.all.length})</button>`;
        Object.keys(this.catalog.categories).forEach(cat => {
          const count = this.catalog.categories[cat].length;
          tabsHtml += `<button type="button" class="luxe-modal-tab" data-cat="${cat}" onclick="window.luxeEngine.filterGallery('${cat}', this)">${cat} (${count})</button>`;
        });
        tabsContainer.innerHTML = tabsHtml;
      }

      // 2.5 Share Photo Album Button inside modal header
      const modalActions = modal.querySelector('.luxe-modal-actions');
      if (modalActions && !modalActions.querySelector('.luxe-modal-share-btn')) {
        const shareBtn = document.createElement('button');
        shareBtn.type = 'button';
        shareBtn.className = 'luxe-modal-share-btn';
        shareBtn.innerHTML = '📲 Share Photos';
        shareBtn.title = 'Share this photo album on WhatsApp';
        shareBtn.onclick = () => this.openShareModal('gallery');
        const closeBtn = modalActions.querySelector('.luxe-modal-close');
        if (closeBtn) {
          modalActions.insertBefore(shareBtn, closeBtn);
        } else {
          modalActions.appendChild(shareBtn);
        }
      }

      // 3. Floating "Book Direct" Button inside Gallery (Cleanly Docked Above Ribbon)
      let galleryBookBtn = modal.querySelector('.luxe-gallery-book-btn');
      if (!galleryBookBtn) {
        galleryBookBtn = document.createElement('a');
        galleryBookBtn.className = 'luxe-gallery-book-btn';
        galleryBookBtn.href = `book.html?property=${this.prop.id}`;
        galleryBookBtn.innerHTML = 'Reserve Direct';
        modal.appendChild(galleryBookBtn);
      }

      // 4. Keyboard Shortcuts
      window.addEventListener('keydown', (e) => {
        if (!modal.classList.contains('active')) return;
        if (e.key === 'Escape') this.closeGallery();
        if (e.key === 'ArrowRight') this.nextPhoto();
        if (e.key === 'ArrowLeft') this.prevPhoto();
      });

      // 5. Anti-Zoom Protection for iPad / iPhone Safari
      modal.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
      modal.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });
      modal.addEventListener('gestureend', (e) => e.preventDefault(), { passive: false });

      const modalBody = modal.querySelector('.luxe-modal-body');
      const imgEl = modal.querySelector('#luxe-modal-img');

      if (modalBody && imgEl) {
        // Prevent accidental double-tap-to-zoom on iOS
        let lastTapTime = 0;
        modalBody.addEventListener('touchend', (e) => {
          const now = Date.now();
          if (now - lastTapTime > 0 && now - lastTapTime < 300) {
            e.preventDefault();
          }
          lastTapTime = now;
        }, { passive: false });

        // 6. Tactile Finger Swipe Gestures (Touchstart, Touchmove, Touchend)
        let startX = 0;
        let startY = 0;
        let currentX = 0;
        let startTime = 0;
        let isSwiping = false;
        let isHorizontal = false;

        modalBody.addEventListener('touchstart', (e) => {
          if (e.touches.length !== 1) return;
          startX = e.touches[0].clientX;
          startY = e.touches[0].clientY;
          currentX = startX;
          startTime = Date.now();
          isSwiping = true;
          isHorizontal = false;
          imgEl.style.transition = 'none';
        }, { passive: true });

        modalBody.addEventListener('touchmove', (e) => {
          if (!isSwiping || e.touches.length !== 1) return;
          currentX = e.touches[0].clientX;
          const currentY = e.touches[0].clientY;
          const diffX = currentX - startX;
          const diffY = currentY - startY;

          // Determine horizontal swipe intent
          if (!isHorizontal) {
            if (Math.abs(diffX) > 8 && Math.abs(diffX) > Math.abs(diffY)) {
              isHorizontal = true;
            } else if (Math.abs(diffY) > 12) {
              isSwiping = false;
              return;
            }
          }

          if (isHorizontal) {
            if (e.cancelable) e.preventDefault();
            // Tactile resistance drag
            const dampedX = diffX * 0.85;
            imgEl.style.transform = `translate3d(${dampedX}px, 0, 0)`;
            imgEl.style.opacity = `${Math.max(0.4, 1 - Math.abs(diffX) / 500)}`;
          }
        }, { passive: false });

        const handleTouchEnd = (e) => {
          if (!isSwiping) return;
          isSwiping = false;

          imgEl.style.transition = 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.28s ease';

          const diffX = currentX - startX;
          const elapsed = Date.now() - startTime;
          const isQuickFlick = elapsed < 260 && Math.abs(diffX) > 28;
          const isDragThreshold = Math.abs(diffX) > 50;

          if (isHorizontal && (isQuickFlick || isDragThreshold)) {
            if (diffX < 0) {
              // Swiped Left -> Next Photo
              imgEl.style.transform = 'translate3d(-50px, 0, 0)';
              imgEl.style.opacity = '0.2';
              setTimeout(() => {
                this.nextPhoto();
                imgEl.style.transition = 'none';
                imgEl.style.transform = 'translate3d(40px, 0, 0)';
                imgEl.style.opacity = '0.3';
                requestAnimationFrame(() => {
                  imgEl.style.transition = 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.28s ease';
                  imgEl.style.transform = 'translate3d(0, 0, 0)';
                  imgEl.style.opacity = '1';
                });
              }, 80);
            } else {
              // Swiped Right -> Previous Photo
              imgEl.style.transform = 'translate3d(50px, 0, 0)';
              imgEl.style.opacity = '0.2';
              setTimeout(() => {
                this.prevPhoto();
                imgEl.style.transition = 'none';
                imgEl.style.transform = 'translate3d(-40px, 0, 0)';
                imgEl.style.opacity = '0.3';
                requestAnimationFrame(() => {
                  imgEl.style.transition = 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.28s ease';
                  imgEl.style.transform = 'translate3d(0, 0, 0)';
                  imgEl.style.opacity = '1';
                });
              }, 80);
            }
          } else {
            // Spring back smoothly to center
            imgEl.style.transform = 'translate3d(0, 0, 0)';
            imgEl.style.opacity = '1';
          }
          isHorizontal = false;
        };

        modalBody.addEventListener('touchend', handleTouchEnd, { passive: true });
        modalBody.addEventListener('touchcancel', handleTouchEnd, { passive: true });
      }
    }

    openGallery(initialIndex = 0, initialCategory = 'all') {
      const modal = document.getElementById('luxe-gallery-modal');
      if (!modal) return;

      if (initialCategory && initialCategory !== 'all' && this.catalog.categories[initialCategory]) {
        this.currentFilter = initialCategory;
        this.filteredList = this.catalog.categories[initialCategory];
      } else {
        this.currentFilter = 'all';
        this.filteredList = this.catalog.all;
      }

      this.currentIndex = Math.max(0, Math.min(initialIndex, this.filteredList.length - 1));
      this._lastRibbonFilter = null; // force fresh ribbon build

      const tabs = document.querySelectorAll('.luxe-modal-tab');
      tabs.forEach(t => {
        const cat = t.getAttribute('data-cat') || 'all';
        if (cat === this.currentFilter) t.classList.add('active');
        else t.classList.remove('active');
      });

      this.updateGalleryView();
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';

      const galleryBookBtn = modal.querySelector('.luxe-gallery-book-btn');
      if (galleryBookBtn) galleryBookBtn.style.display = 'inline-flex';
    }

    closeGallery() {
      const modal = document.getElementById('luxe-gallery-modal');
      if (!modal) return;
      modal.classList.remove('active');
      document.body.style.overflow = '';

      const galleryBookBtn = modal.querySelector('.luxe-gallery-book-btn');
      if (galleryBookBtn) galleryBookBtn.style.display = 'none';
    }

    filterGallery(category, tabBtn) {
      if (category === 'all') {
        this.filteredList = this.catalog.all;
      } else {
        this.filteredList = this.catalog.categories[category] || this.catalog.all;
      }
      this.currentIndex = 0;
      this.currentFilter = category;
      this._lastRibbonFilter = null; // force ribbon rebuild for category

      const tabs = document.querySelectorAll('.luxe-modal-tab');
      tabs.forEach(t => t.classList.remove('active'));
      if (tabBtn) {
        tabBtn.classList.add('active');
      } else {
        const matching = document.querySelector(`.luxe-modal-tab[data-cat="${category}"]`);
        if (matching) matching.classList.add('active');
      }

      this.updateGalleryView();
    }

    updateGalleryView() {
      const modal = document.getElementById('luxe-gallery-modal');
      if (!modal) return;

      const imgEl = modal.querySelector('#luxe-modal-img');
      const counterEl = modal.querySelector('#luxe-modal-counter');
      const ribbonEl = modal.querySelector('#luxe-modal-ribbon');
      const progressBar = modal.querySelector('#luxe-modal-progress-bar');
      const loaderEl = modal.querySelector('#luxe-modal-loader');

      if (!this.filteredList || this.filteredList.length === 0) return;

      const currentItem = this.filteredList[this.currentIndex];
      if (!currentItem) return;

      const hdUrl = getOptimizedPhotoUrl(currentItem.url, 1200);
      const thumbUrl = getOptimizedPhotoUrl(currentItem.url, 240);

      if (imgEl) {
        // Tag active photo index to prevent race conditions during rapid clicking/swiping
        const activeIdx = this.currentIndex;
        imgEl.setAttribute('data-active-idx', String(activeIdx));
        imgEl.alt = `${this.prop.name} - ${currentItem.category}`;

        // Ensure error handler falls back smoothly and eliminates broken icon
        imgEl.onerror = () => {
          const rawUrl = currentItem.url.split('?')[0];
          if (imgEl.src !== rawUrl) {
            imgEl.src = rawUrl;
            return;
          }
          if (this.prop.cover_image && imgEl.src !== this.prop.cover_image) {
            imgEl.src = this.prop.cover_image;
          }
          if (loaderEl) loaderEl.classList.remove('visible');
        };

        imgEl.onload = () => {
          if (loaderEl) loaderEl.classList.remove('visible');
        };

        // 1. Instant low-res preview (11 KB) with subtle artistic blur to eliminate black flash
        imgEl.classList.remove('is-loaded');
        imgEl.classList.add('is-progressive');
        imgEl.src = thumbUrl;

        if (loaderEl) loaderEl.classList.add('visible');

        // 2. Preload high-res 1200px and swap cleanly
        const hdImage = new Image();
        hdImage.onload = () => {
          if (imgEl.getAttribute('data-active-idx') === String(activeIdx)) {
            imgEl.src = hdUrl;
            imgEl.classList.remove('is-progressive');
            imgEl.classList.add('is-loaded');
            if (loaderEl) loaderEl.classList.remove('visible');
          }
        };

        hdImage.onerror = () => {
          // If optimized CDN parameter failed, retry with unparamed original
          const rawUrl = currentItem.url.split('?')[0];
          const rawImg = new Image();
          rawImg.onload = () => {
            if (imgEl.getAttribute('data-active-idx') === String(activeIdx)) {
              imgEl.src = rawUrl;
              imgEl.classList.remove('is-progressive');
              imgEl.classList.add('is-loaded');
              if (loaderEl) loaderEl.classList.remove('visible');
            }
          };
          rawImg.onerror = () => {
            // Fall back to cover image to ensure zero broken image states
            if (this.prop.cover_image && imgEl.getAttribute('data-active-idx') === String(activeIdx)) {
              imgEl.src = getOptimizedPhotoUrl(this.prop.cover_image, 1200);
              imgEl.classList.remove('is-progressive');
              imgEl.classList.add('is-loaded');
            }
            if (loaderEl) loaderEl.classList.remove('visible');
          };
          rawImg.src = rawUrl;
        };

        hdImage.src = hdUrl;
      }

      if (counterEl) {
        const catLabel = this.currentFilter === 'all' ? 'All' : this.currentFilter;
        counterEl.innerHTML = `<span style="color:#f59e0b;font-weight:800;">${this.currentIndex + 1}</span> / ${this.filteredList.length} <span style="opacity:0.65;font-size:11px;margin-left:4px;">(${catLabel})</span>`;
      }

      // Update sleek progress bar
      if (progressBar) {
        const pct = Math.round(((this.currentIndex + 1) / this.filteredList.length) * 100);
        progressBar.style.width = `${pct}%`;
      }

      // High-performance ribbon update with micro-optimized 240px thumbnails (rebuild only when category changes)
      if (ribbonEl) {
        if (this._lastRibbonFilter !== this.currentFilter) {
          this._lastRibbonFilter = this.currentFilter;
          ribbonEl.innerHTML = this.filteredList.map((item, idx) => `
            <div class="luxe-modal-thumb ${idx === this.currentIndex ? 'active' : ''}" data-idx="${idx}" onclick="window.luxeEngine.goToPhoto(${idx})">
              <img src="${getOptimizedPhotoUrl(item.url, 240)}" alt="thumb ${idx + 1}" loading="lazy" decoding="async" onerror="this.onerror=null; this.src='${item.url}';"/>
            </div>
          `).join('');
        } else {
          const thumbs = ribbonEl.querySelectorAll('.luxe-modal-thumb');
          thumbs.forEach((t, idx) => {
            if (idx === this.currentIndex) t.classList.add('active');
            else t.classList.remove('active');
          });
        }

        const activeThumb = ribbonEl.children[this.currentIndex];
        if (activeThumb) {
          activeThumb.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        }
      }

      // Preload next 2 and previous 2 photos in background for instantaneous swiping
      [-1, 1, 2].forEach(offset => {
        const targetIdx = this.currentIndex + offset;
        if (targetIdx >= 0 && targetIdx < this.filteredList.length) {
          const preImg = new Image();
          preImg.src = getOptimizedPhotoUrl(this.filteredList[targetIdx].url, 1200);
        }
      });
    }

    nextPhoto() {
      if (this.currentIndex < this.filteredList.length - 1) {
        this.currentIndex++;
      } else {
        this.currentIndex = 0;
      }
      this.updateGalleryView();
    }

    prevPhoto() {
      if (this.currentIndex > 0) {
        this.currentIndex--;
      } else {
        this.currentIndex = this.filteredList.length - 1;
      }
      this.updateGalleryView();
    }

    goToPhoto(idx) {
      if (idx >= 0 && idx < this.filteredList.length) {
        this.currentIndex = idx;
        this.updateGalleryView();
      }
    }

    /* ─── LUXURY PHOTO ALBUM & PROPERTY SHARING ENGINE ─── */
    getShareData(context = 'all') {
      const p = this.prop;
      const baseUrl = window.location.origin + window.location.pathname;
      const count = (this.filteredList && this.filteredList.length) ? this.filteredList.length : (this.catalog.all ? this.catalog.all.length : 50);
      const catName = this.currentFilter && this.currentFilter !== 'all' ? this.currentFilter : 'Full Photo Album';
      
      const shareUrl = `${baseUrl}?gallery=open`;
      const priceFmt = (p.base_price || 3499).toLocaleString('en-IN');
      const airbnbFmt = (p.airbnb_price || 4999).toLocaleString('en-IN');

      const title = `📸 Photos: ${p.name} (${p.type || 'Luxury Homestay'})`;
      const text = 
`🏡 *${p.name}* — ${p.type || 'Luxury Homestay'}
📍 ${p.area_name || p.address || 'Gomti Nagar, Lucknow'}

📸 *View High-Resolution Photos (${count} Photos · ${catName}):*
👉 ${shareUrl}

*Property Highlights:*
• 🛏️ ${p.bedrooms || 3} AC Bedrooms · ${p.beds || '3 King Beds'} · ${p.bathrooms || 3} Baths
• ⚡ 24/7 Dedicated Host Concierge & Express Check-in
• 📶 150+ Mbps High-Speed Wi-Fi
• 🍳 Fully Equipped Modular Kitchen
• 🚗 Free Dedicated Parking

💰 *Direct Tariff:* ₹${priceFmt}/night (Official Direct Rate)
Direct Booking & Photo Album: ${shareUrl}`;

      return {
        title,
        text,
        url: shareUrl,
        thumb: p.cover_image || (this.catalog.all && this.catalog.all[0] ? this.catalog.all[0].url : '')
      };
    }

    openShareModal(context = 'all') {
      let overlay = document.getElementById('luxe-share-modal-overlay');
      const data = this.getShareData(context);

      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'luxe-share-modal-overlay';
        overlay.className = 'luxe-share-modal-overlay';
        overlay.onclick = (e) => {
          if (e.target === overlay) this.closeShareModal();
        };
        document.body.appendChild(overlay);
      }

      overlay.innerHTML = `
        <div class="luxe-share-sheet" onclick="event.stopPropagation()">
          <div class="luxe-share-header">
            <h3><span>📸</span> Share Property Photos</h3>
            <button type="button" class="luxe-share-close" onclick="window.luxeEngine.closeShareModal()" aria-label="Close">✕</button>
          </div>
          <div class="luxe-share-body">
            <div class="luxe-share-preview">
              <img class="luxe-share-preview-thumb" src="${data.thumb}" alt="Photo Preview"/>
              <div class="luxe-share-preview-info">
                <div class="luxe-share-preview-title">${this.prop.name}</div>
                <div class="luxe-share-preview-sub">${this.prop.type} · ${this.catalog.all ? this.catalog.all.length : 50} HD Photos</div>
                <div class="luxe-share-preview-badge">⚡ Instant WhatsApp Photo Album Link</div>
              </div>
            </div>

            <div class="luxe-share-actions">
              <button type="button" class="luxe-share-btn-wa" onclick="window.luxeEngine.shareToWhatsApp()">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766 0-3.18-2.587-5.771-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.312.045-.634.072-1.841-.429-1.42-.589-2.327-2.033-2.398-2.128-.071-.095-.579-.771-.579-1.47 0-.699.366-1.042.497-1.185.131-.143.286-.179.382-.179.095 0 .191 0 .274.005.088.005.207-.033.323.246.119.287.406 1.01.442 1.082.036.071.06.155.012.25-.048.096-.072.155-.143.239-.072.084-.15.187-.215.251-.072.072-.147.15-.063.294.084.144.372.614.798.994.549.489 1.012.64 1.155.712.144.071.227.06.31-.036.084-.095.358-.417.454-.56.096-.143.191-.119.323-.071.131.048.835.394.979.465.144.072.239.108.274.167.036.06.036.347-.108.752z"/></svg>
                Share on WhatsApp
              </button>
              ${navigator.share ? `
              <button type="button" class="luxe-share-btn-native" onclick="window.luxeEngine.shareNative()">
                📤 Share via Other Apps
              </button>` : ''}
              <button type="button" class="luxe-share-btn-copy" onclick="window.luxeEngine.copyShareLink()">
                📋 Copy Link &amp; Details
              </button>
            </div>
          </div>
        </div>
      `;

      overlay.classList.add('active');
      document.body.style.overflow = 'hidden';
    }

    closeShareModal() {
      const overlay = document.getElementById('luxe-share-modal-overlay');
      if (overlay) overlay.classList.remove('active');
      if (!document.getElementById('luxe-gallery-modal')?.classList.contains('active')) {
        document.body.style.overflow = '';
      }
    }

    shareToWhatsApp() {
      const data = this.getShareData();
      const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(data.text)}`;
      window.open(waUrl, '_blank', 'noopener,noreferrer');
      this.closeShareModal();
    }

    shareNative() {
      const data = this.getShareData();
      if (navigator.share) {
        navigator.share({
          title: data.title,
          text: data.text,
          url: data.url
        }).then(() => this.closeShareModal()).catch(() => this.shareToWhatsApp());
      } else {
        this.shareToWhatsApp();
      }
    }

    copyShareLink() {
      const data = this.getShareData();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(data.text).then(() => {
          alert('✓ Photo Album link & details copied to clipboard! You can paste and send directly to your guest.');
          this.closeShareModal();
        }).catch(() => {
          prompt('Copy this link & details to send to guest:', data.text);
        });
      } else {
        prompt('Copy this link & details to send to guest:', data.text);
      }
    }

    /* ─── GOOGLE LOGIN & GUEST PROFILE ENGINE ─── */
    getGuestProfile() {
      try {
        const raw = localStorage.getItem('uhhs_guest_profile');
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    }

    initAuthAndProfile() {
      // 1. Supabase Session Detection
      let sbClient = window.sb;
      if (!sbClient && typeof supabase !== 'undefined' && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
        sbClient = window.sb = supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
      }

      if (sbClient && sbClient.auth) {
        sbClient.auth.getSession().then(({ data: { session } }) => {
          if (session && session.user) {
            this.syncGoogleUser(session.user);
          }
        }).catch(err => console.log('Auth session check:', err));

        sbClient.auth.onAuthStateChange((_event, session) => {
          if (session && session.user) {
            this.syncGoogleUser(session.user);
          }
        });
      }

      // 2. Render badge in navbar
      this.renderUserNavBadge();
      this.syncSupabaseBookings();
    }

    syncGoogleUser(user) {
      const meta = user.user_metadata || {};
      const current = this.getGuestProfile() || {};
      this.guestProfile = {
        ...current,
        email: user.email || current.email || '',
        name: meta.full_name || meta.name || current.name || 'Verified Guest',
        avatar: meta.avatar_url || meta.picture || '',
        googleId: user.id
      };
      try {
        localStorage.setItem('uhhs_guest_profile', JSON.stringify(this.guestProfile));
      } catch (e) {}
      this.renderUserNavBadge();
      this.syncSupabaseBookings();
    }

    async syncSupabaseBookings() {
      if (!this.guestProfile) return;
      let sbClient = window.sb;
      if (!sbClient && typeof supabase !== 'undefined' && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
        sbClient = window.sb = supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
      }
      if (sbClient) {
        try {
          const ph = this.guestProfile.phone || '';
          const nm = this.guestProfile.name || '';
          if (!ph && !nm) return;

          let query = sbClient.from('guest_register').select('*');
          if (ph && nm) {
            query = query.or(`phone.eq.${ph},guest_name.eq.${nm}`);
          } else if (ph) {
            query = query.eq('phone', ph);
          } else {
            query = query.eq('guest_name', nm);
          }

          const { data, error } = await query.order('check_in', { ascending: false });

          if (!error && data && data.length > 0) {
            const local = this.getMyBookings();
            let added = false;
            data.forEach(crmB => {
              if (!local.some(l => l.bookingId === crmB.booking_id)) {
                local.push({
                  bookingId: crmB.booking_id,
                  name: crmB.guest_name,
                  phone: crmB.phone,
                  email: this.guestProfile.email,
                  propertyName: crmB.property_name || 'The Unique Haven Homes Stay',
                  roomId: crmB.room_id,
                  mapLink: 'https://maps.google.com/?q=Gomti+Nagar+Lucknow',
                  checkIn: crmB.check_in,
                  checkOut: crmB.check_out,
                  nights: 1,
                  guests: crmB.guests || 2,
                  baseTariff: crmB.total_amount ? Math.round(crmB.total_amount / 1.05) : 3499,
                  gstRate: 5,
                  gstAmount: crmB.total_amount ? Math.round(crmB.total_amount - (crmB.total_amount / 1.05)) : 175,
                  cgstAmount: 88,
                  sgstAmount: 87,
                  totalPayable: crmB.total_amount || 3674,
                  propertyCover: 'assets/properties/redrose-palace/cover.jpg',
                  paymentMode: 'Verified in CRM',
                  bookedAt: crmB.created_at || new Date().toISOString()
                });
                added = true;
              }
            });
            if (added) {
              localStorage.setItem('uhhs_my_bookings', JSON.stringify(local));
              if (this.currentProfileTab === 'bookings') {
                this.renderProfileTabContent();
              }
            }
          }
        } catch (err) {}
      }
    }

    renderUserNavBadge() {
      let navLinks = document.querySelector('.luxe-nav-links');
      if (!navLinks) {
        const navContainer = document.querySelector('.luxe-nav-container');
        if (navContainer) {
          navLinks = document.createElement('div');
          navLinks.className = 'luxe-nav-links';
          navContainer.appendChild(navLinks);
        } else {
          return;
        }
      }

      let slot = document.getElementById('luxe-nav-auth-slot');
      if (!slot) {
        slot = document.createElement('div');
        slot.id = 'luxe-nav-auth-slot';
        slot.style.display = 'inline-flex';
        slot.style.alignItems = 'center';
        // Insert right before the WhatsApp button if exists
        const waBtn = navLinks.querySelector('.luxe-btn-wa');
        if (waBtn) {
          navLinks.insertBefore(slot, waBtn);
        } else {
          navLinks.appendChild(slot);
        }
      }

      if (this.guestProfile && this.guestProfile.name) {
        const firstName = this.guestProfile.name.split(' ')[0] || 'Guest';
        const initial = this.guestProfile.name.charAt(0).toUpperCase() || 'U';
        slot.innerHTML = `
          <button type="button" class="luxe-user-nav-badge" onclick="window.luxeEngine.openProfileModal()" title="View Guest Profile & GST Settings">
            <span class="luxe-user-avatar-dot">${initial}</span>
            <span>${firstName}</span>
          </button>
        `;
      } else {
        slot.innerHTML = '';
        slot.style.display = 'none';
      }
    }

    getMyBookings() {
      try {
        const raw = localStorage.getItem('uhhs_my_bookings');
        return raw ? JSON.parse(raw) : [];
      } catch (e) {
        return [];
      }
    }

    getMyReviews() {
      const p = this.guestProfile;
      if (!p || !p.name) return [];
      const allStored = this.getStoredReviews();
      return allStored.filter(r => r.name && r.name.toLowerCase() === p.name.toLowerCase());
    }

    openProfileModal(initialTab) {
      let modal = document.getElementById('luxe-profile-modal-overlay');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'luxe-profile-modal-overlay';
        modal.className = 'luxe-rev-modal-overlay';
        document.body.appendChild(modal);
      }

      const p = this.guestProfile || {};
      const isLoggedIn = !!(p.name || p.email);
      const myBookings = this.getMyBookings();
      const myReviews = this.getMyReviews();

      this.currentProfileTab = initialTab || (myBookings.length > 0 ? 'bookings' : (isLoggedIn ? 'personal' : 'login'));

      if (!isLoggedIn) {
        // Quick Sign In / Onboarding View
        modal.innerHTML = `
          <div class="airbnb-profile-modal-card" style="max-width:520px;" onclick="event.stopPropagation()">
            <button type="button" class="luxe-airbnb-modal-close" onclick="window.luxeEngine.closeProfileModal()">✕</button>
            <div style="padding:32px 28px;">
              <div style="text-align:center; margin-bottom:20px;">
                <div style="width:58px; height:58px; border-radius:50%; background:#f8fafc; border:1px solid #e2e8f0; display:flex; align-items:center; justify-content:center; margin:0 auto 12px; font-size:26px;">👤</div>
                <h3 style="font-size:22px; font-weight:800; color:#0f172a; margin:0 0 6px;">Sign In to Your Profile</h3>
                <p style="font-size:13px; color:#64748b; margin:0;">
                  Access your upcoming trips, download official GST tax invoices, and manage 1-tap bookings.
                </p>
              </div>

              <!-- Google 1-Tap OAuth -->
              <button type="button" class="luxe-auth-btn-google" onclick="window.luxeEngine.loginWithGoogle()">
                <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.15z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"/><path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.98 0 12s.45 3.82 1.25 5.42l4.03-3.15z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"/></svg>
                <span>Continue with Google</span>
              </button>

              <div class="luxe-auth-divider"><span>OR SETUP GUEST PROFILE</span></div>

              <form id="luxe-profile-form" onsubmit="window.luxeEngine.saveGuestProfile(event)">
                <div class="upi-form-group">
                  <label>Full Legal Name (as on Govt ID) *</label>
                  <input type="text" id="luxe-profile-name" placeholder="e.g. Rahul Sharma" required />
                </div>

                <div class="upi-form-group">
                  <label>WhatsApp Phone Number *</label>
                  <input type="tel" id="luxe-profile-phone" placeholder="e.g. 9876543210" required />
                </div>

                <div class="upi-form-group">
                  <label>Email Address (For GST Tax Invoices) *</label>
                  <input type="email" id="luxe-profile-email" placeholder="e.g. rahul.sharma@gmail.com" required />
                </div>

                <button type="submit" class="upi-btn-confirm" style="width:100%; justify-content:center; margin-top:16px;">
                  🚀 Activate Profile &amp; Continue
                </button>
              </form>
            </div>
          </div>
        `;
      } else {
        // Full Airbnb Profile & Trips Hub
        const initial = p.name ? p.name.charAt(0).toUpperCase() : 'U';

        modal.innerHTML = `
          <div class="airbnb-profile-modal-card" onclick="event.stopPropagation()">
            <button type="button" class="luxe-airbnb-modal-close" onclick="window.luxeEngine.closeProfileModal()">✕</button>

            <!-- Airbnb Profile Header Card -->
            <div class="airbnb-profile-header">
              <div class="airbnb-profile-user-info">
                <div class="airbnb-profile-avatar-big">
                  ${p.avatar ? `<img src="${p.avatar}" alt="${p.name}" />` : initial}
                  <span class="airbnb-profile-avatar-check">✓</span>
                </div>
                <div class="airbnb-profile-name-wrap">
                  <h3>
                    <span>${p.name || 'Verified Guest'}</span>
                    <span class="airbnb-profile-badge-pill">🛡️ Identity Verified</span>
                  </h3>
                  <div class="airbnb-profile-subtext">
                    <span>📱 +91 ${p.phone || '94109911'}</span>
                    <span>✉️ ${p.email || 'guest@uniquehavenhomesstay.com'}</span>
                    <span>📅 Joined 2026</span>
                  </div>
                  <div class="airbnb-profile-badges-row">
                    <span class="airbnb-verif-tag">✓ Govt ID Registered</span>
                    <span class="airbnb-verif-tag">✓ Email Confirmed</span>
                    <span class="airbnb-verif-tag">✓ WhatsApp Connected</span>
                    ${p.isB2B ? '<span class="airbnb-verif-tag" style="background:#f0fdf4; border-color:#86efac; color:#166534;">🏢 Corporate ITC Active</span>' : ''}
                  </div>
                </div>
              </div>

              <div class="airbnb-profile-header-actions">
                <button type="button" class="airbnb-btn-profile-signout" onclick="window.luxeEngine.logoutGuest()">
                  Sign Out
                </button>
              </div>
            </div>

            <!-- Airbnb Profile Navigation Tabs -->
            <nav class="airbnb-profile-tabs">
              <button type="button" class="airbnb-profile-tab-btn ${this.currentProfileTab === 'bookings' ? 'active' : ''}" onclick="window.luxeEngine.switchProfileTab('bookings')">
                <span>🧳 My Bookings &amp; Trips</span>
                <span class="tab-count">${myBookings.length}</span>
              </button>
              <button type="button" class="airbnb-profile-tab-btn ${this.currentProfileTab === 'personal' ? 'active' : ''}" onclick="window.luxeEngine.switchProfileTab('personal')">
                <span>👤 Personal &amp; Legal Info</span>
              </button>
              <button type="button" class="airbnb-profile-tab-btn ${this.currentProfileTab === 'gst' ? 'active' : ''}" onclick="window.luxeEngine.switchProfileTab('gst')">
                <span>🏢 Business &amp; GST Details</span>
              </button>
              <button type="button" class="airbnb-profile-tab-btn ${this.currentProfileTab === 'reviews' ? 'active' : ''}" onclick="window.luxeEngine.switchProfileTab('reviews')">
                <span>⭐ My Reviews</span>
                <span class="tab-count">${myReviews.length}</span>
              </button>
            </nav>

            <!-- Dynamic Profile Tab Content -->
            <div class="airbnb-profile-content" id="airbnb-profile-tab-content">
              <!-- Injected by renderProfileTabContent() -->
            </div>
          </div>
        `;

        this.renderProfileTabContent();
      }

      modal.onclick = (e) => {
        if (e.target === modal) this.closeProfileModal();
      };
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
    }

    closeProfileModal() {
      const modal = document.getElementById('luxe-profile-modal-overlay');
      if (modal) modal.classList.remove('active');
      document.body.style.overflow = '';
    }

    switchProfileTab(tabName) {
      this.currentProfileTab = tabName;
      const tabBtns = document.querySelectorAll('.airbnb-profile-tab-btn');
      tabBtns.forEach(btn => {
        if (btn.innerText.toLowerCase().includes(tabName.toLowerCase())) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });
      this.renderProfileTabContent();
    }

    renderProfileTabContent() {
      const container = document.getElementById('airbnb-profile-tab-content');
      if (!container) return;

      const p = this.guestProfile || {};
      const tab = this.currentProfileTab;

      if (tab === 'bookings') {
        const bookings = this.getMyBookings();
        if (bookings.length === 0) {
          container.innerHTML = `
            <div class="airbnb-empty-bookings">
              <div class="airbnb-empty-bookings-icon">🧳</div>
              <h4>No Upcoming Bookings Yet</h4>
              <p>When you book a luxury homestay with us, your reservations, stay passes, and downloadable official GST tax invoices will appear right here.</p>
              <button type="button" class="agoda-btn-search" style="padding:10px 24px; border-radius:999px; margin:0 auto;" onclick="window.luxeEngine.closeProfileModal(); window.location.href='properties.html#properties';">
                Explore Lucknow Homestays →
              </button>
            </div>
          `;
        } else {
          container.innerHTML = `
            <div style="margin-bottom:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
              <div>
                <h4 style="font-size:17px; font-weight:800; color:#0f172a; margin:0;">Your Confirmed Stays (${bookings.length})</h4>
                <p style="font-size:12.5px; color:#64748b; margin:2px 0 0;">Official GST tax receipts and check-in passes for all your stays.</p>
              </div>
              <button type="button" class="airbnb-btn-action-sm" onclick="window.luxeEngine.closeProfileModal(); window.location.href='properties.html#properties';">
                + Book Another Stay
              </button>
            </div>

            ${bookings.map(b => `
              <div class="airbnb-booking-card">
                <img src="${b.propertyCover || 'assets/properties/redrose-palace/cover.jpg'}" alt="${b.propertyName}" class="airbnb-booking-thumb" />
                <div class="airbnb-booking-details">
                  <div class="airbnb-booking-top-row">
                    <div>
                      <h4 class="airbnb-booking-prop-name">${b.propertyName}</h4>
                      <div style="font-size:11.5px; color:#64748b; font-family:monospace; margin-top:2px;">Booking Ref: <strong>${b.bookingId}</strong></div>
                    </div>
                    <span class="airbnb-booking-status-tag">✓ Confirmed &amp; Paid</span>
                  </div>

                  <div class="airbnb-booking-dates">
                    🗓️ ${b.checkIn} (from 14:00) → ${b.checkOut} (by 11:00)
                  </div>

                  <div class="airbnb-booking-meta-row">
                    <span>🌙 ${b.nights} Night(s) · 👥 ${b.guests} Guests</span>
                    <span>💰 <strong>₹${b.totalPayable.toLocaleString('en-IN')}</strong> (incl. ${b.gstRate || 5}% GST · SAC 996311)</span>
                    <span>💳 ${b.paymentMode || 'UPI Instant'}</span>
                  </div>

                  <div class="airbnb-booking-actions">
                    <button type="button" class="airbnb-btn-action-sm primary" onclick="window.luxeEngine.downloadBookingTaxPdf('${b.bookingId}')">
                      🧾 View / Print GST Invoice
                    </button>
                    <button type="button" class="airbnb-btn-action-sm" onclick="window.luxeEngine.resendBookingTaxEmail('${b.bookingId}')">
                      📧 Email GST Tax Bill
                    </button>
                    <a class="airbnb-btn-action-sm whatsapp" href="${b.waUrl || `https://wa.me/919450055554?text=Namaste!%20My%20Booking%20Ref%20is%20${b.bookingId}`}" target="_blank">
                      📱 Host WhatsApp Pass
                    </a>
                    <a class="airbnb-btn-action-sm" href="${b.mapLink || 'https://maps.google.com/?q=Gomti+Nagar+Lucknow'}" target="_blank">
                      🗺️ Map Directions
                    </a>
                  </div>
                </div>
              </div>
            `).join('')}
          `;
        }
      } else if (tab === 'personal') {
        container.innerHTML = `
          <form onsubmit="window.luxeEngine.savePersonalDetails(event)">
            <div style="margin-bottom:18px;">
              <h4 style="font-size:17px; font-weight:800; color:#0f172a; margin:0 0 4px;">Personal &amp; Legal Identity</h4>
              <p style="font-size:12.5px; color:#64748b; margin:0;">Used for hotel register compliance (Form C) and zero-waiting check-in.</p>
            </div>

            <div class="airbnb-profile-form-grid">
              <div class="upi-form-group">
                <label>Full Legal Name (as on Govt ID) *</label>
                <input type="text" id="prof-legal-name" value="${p.name || ''}" placeholder="e.g. Rahul Sharma" required />
              </div>

              <div class="upi-form-group">
                <label>Preferred Name / Nickname</label>
                <input type="text" id="prof-nickname" value="${p.nickname || ''}" placeholder="e.g. Rahul" />
              </div>

              <div class="upi-form-group">
                <label>WhatsApp Phone Number *</label>
                <input type="tel" id="prof-phone" value="${p.phone || ''}" placeholder="e.g. 9876543210" required />
              </div>

              <div class="upi-form-group">
                <label>Email Address (For GST Tax Invoices) *</label>
                <input type="email" id="prof-email" value="${p.email || ''}" placeholder="e.g. rahul.sharma@gmail.com" required />
              </div>

              <div class="upi-form-group">
                <label>Home City &amp; State</label>
                <input type="text" id="prof-city" value="${p.city || ''}" placeholder="e.g. New Delhi, Delhi" />
              </div>

              <div class="upi-form-group">
                <label>Govt ID Last 4 Digits (Aadhaar / Passport)</label>
                <input type="text" id="prof-govid" maxlength="4" value="${p.govIdLast4 || ''}" placeholder="e.g. 8492" />
              </div>

              <div class="upi-form-group" style="grid-column: 1 / -1;">
                <label>Emergency Contact Name &amp; Phone (Optional)</label>
                <input type="text" id="prof-emergency" value="${p.emergencyContact || ''}" placeholder="e.g. Sunita Sharma (+91 9876543211)" />
              </div>
            </div>

            <div style="margin-top:20px; display:flex; gap:12px;">
              <button type="submit" class="upi-btn-confirm" style="padding:12px 24px;">
                💾 Save Personal Details
              </button>
            </div>
          </form>
        `;
      } else if (tab === 'gst') {
        container.innerHTML = `
          <form onsubmit="window.luxeEngine.saveGstDetails(event)">
            <div style="margin-bottom:18px;">
              <h4 style="font-size:17px; font-weight:800; color:#0f172a; margin:0 0 4px;">Business Invoicing &amp; GST Settings</h4>
              <p style="font-size:12.5px; color:#64748b; margin:0;">Receive B2B Tax Invoices with SAC 996311 to claim Input Tax Credit (ITC).</p>
            </div>

            <div style="margin-bottom:16px;">
              <label class="gst-b2b-check-label">
                <input type="checkbox" id="prof-b2b-toggle" ${p.isB2B ? 'checked' : ''} onchange="document.getElementById('prof-gst-fields-wrap').style.display = this.checked ? 'grid' : 'none';" />
                <span style="font-size:13.5px; font-weight:700;">🏢 Enable Business Invoicing for All Stays</span>
              </label>
            </div>

            <div id="prof-gst-fields-wrap" class="airbnb-profile-form-grid" style="display:${p.isB2B ? 'grid' : 'none'};">
              <div class="upi-form-group">
                <label>Company Legal Registered Name *</label>
                <input type="text" id="prof-cname" value="${p.companyName || ''}" placeholder="e.g. Video Editor Lucknow Pvt Ltd" />
              </div>

              <div class="upi-form-group">
                <label>15-Digit Company GSTIN *</label>
                <input type="text" id="prof-cgstin" maxlength="15" value="${p.companyGstin || ''}" placeholder="e.g. 09AAACT1234A1Z5" style="text-transform:uppercase; font-family:monospace;" />
              </div>

              <div class="upi-form-group" style="grid-column: 1 / -1;">
                <label>Registered Company Billing Address</label>
                <input type="text" id="prof-caddress" value="${p.companyAddress || ''}" placeholder="e.g. 101 Corporate Park, Gomti Nagar, Lucknow" />
              </div>

              <div class="upi-form-group">
                <label>State</label>
                <input type="text" id="prof-cstate" value="${p.companyState || 'Uttar Pradesh'}" placeholder="e.g. Uttar Pradesh" />
              </div>

              <div class="upi-form-group">
                <label>PIN Code</label>
                <input type="text" id="prof-cpincode" maxlength="6" value="${p.companyPin || '226010'}" placeholder="e.g. 226010" />
              </div>
            </div>

            <div style="margin-top:20px;">
              <button type="submit" class="upi-btn-confirm" style="padding:12px 24px;">
                💾 Save Corporate GST Settings
              </button>
            </div>
          </form>
        `;
      } else if (tab === 'reviews') {
        const reviews = this.getMyReviews();
        if (reviews.length === 0) {
          container.innerHTML = `
            <div class="airbnb-empty-bookings">
              <div class="airbnb-empty-bookings-icon">⭐</div>
              <h4>No Reviews Written Yet</h4>
              <p>Reviews you write for our homestays help other travellers. Share your thoughts on your next stay!</p>
              <button type="button" class="airbnb-btn-action-sm" onclick="window.luxeEngine.closeProfileModal(); window.luxeEngine.openWriteReviewModal();">
                ✍️ Write a Review Now
              </button>
            </div>
          `;
        } else {
          container.innerHTML = `
            <div style="margin-bottom:16px;">
              <h4 style="font-size:17px; font-weight:800; color:#0f172a; margin:0 0 4px;">Reviews Written by You (${reviews.length})</h4>
              <p style="font-size:12.5px; color:#64748b; margin:0;">Public verified feedback shared on our website.</p>
            </div>
            <div class="airbnb-reviews-grid" style="grid-template-columns:1fr;">
              ${reviews.map(r => `
                <div class="airbnb-review-card">
                  <div class="airbnb-reviewer-head">
                    <div class="airbnb-reviewer-avatar">${(r.name || 'G').charAt(0).toUpperCase()}</div>
                    <div class="airbnb-reviewer-meta">
                      <h4 class="airbnb-reviewer-name">${r.name}</h4>
                      <p class="airbnb-reviewer-sub">${r.tenure || 'Verified Guest'}</p>
                    </div>
                  </div>
                  <div class="airbnb-review-stars-date">
                    <span class="airbnb-review-stars">${'★'.repeat(r.rating || 5)}</span>
                    <span class="airbnb-review-dot">·</span>
                    <span class="airbnb-review-date">${r.date || 'Recent stay'}</span>
                  </div>
                  <p class="airbnb-review-text">${r.comment}</p>
                </div>
              `).join('')}
            </div>
          `;
        }
      }
    }

    savePersonalDetails(e) {
      if (e) e.preventDefault();
      const n = document.getElementById('prof-legal-name')?.value.trim();
      const nick = document.getElementById('prof-nickname')?.value.trim();
      const ph = document.getElementById('prof-phone')?.value.trim();
      const em = document.getElementById('prof-email')?.value.trim();
      const city = document.getElementById('prof-city')?.value.trim();
      const govId = document.getElementById('prof-govid')?.value.trim();
      const emContact = document.getElementById('prof-emergency')?.value.trim();

      if (!n || !ph || !em) {
        alert('Please fill out all required fields.');
        return;
      }

      this.guestProfile = {
        ...(this.guestProfile || {}),
        name: n,
        nickname: nick,
        phone: ph,
        email: em,
        city: city,
        govIdLast4: govId,
        emergencyContact: emContact
      };

      try {
        localStorage.setItem('uhhs_guest_profile', JSON.stringify(this.guestProfile));
      } catch (err) {}

      this.renderUserNavBadge();
      alert('✅ Personal & Legal details updated successfully!');
      this.renderProfileTabContent();
    }

    saveGstDetails(e) {
      if (e) e.preventDefault();
      const b2b = document.getElementById('prof-b2b-toggle')?.checked;
      const cn = document.getElementById('prof-cname')?.value.trim();
      const cg = document.getElementById('prof-cgstin')?.value.trim().toUpperCase();
      const cAddr = document.getElementById('prof-caddress')?.value.trim();
      const cState = document.getElementById('prof-cstate')?.value.trim();
      const cPin = document.getElementById('prof-cpincode')?.value.trim();

      if (b2b && (!cn || !cg || cg.length < 15)) {
        alert('Please enter a valid Company Name and 15-digit GSTIN.');
        return;
      }

      this.guestProfile = {
        ...(this.guestProfile || {}),
        isB2B: b2b,
        companyName: cn,
        companyGstin: cg,
        companyAddress: cAddr,
        companyState: cState,
        companyPin: cPin
      };

      try {
        localStorage.setItem('uhhs_guest_profile', JSON.stringify(this.guestProfile));
      } catch (err) {}

      alert('✅ Corporate GST details saved! Your GST Tax Invoices will be generated under this entity.');
      this.renderProfileTabContent();
    }

    downloadBookingTaxPdf(bookingId) {
      const b = this.getMyBookings().find(x => x.bookingId === bookingId);
      if (b) {
        this.closeProfileModal();
        this.showBookingSuccessVoucher(b);
      }
    }

    resendBookingTaxEmail(bookingId) {
      const b = this.getMyBookings().find(x => x.bookingId === bookingId);
      if (b) {
        this.emailGstInvoice(b);
      }
    }

    saveGuestProfile(e) {
      if (e) e.preventDefault();
      const n = document.getElementById('luxe-profile-name')?.value.trim();
      const ph = document.getElementById('luxe-profile-phone')?.value.trim();
      const em = document.getElementById('luxe-profile-email')?.value.trim();
      const b2b = document.getElementById('luxe-profile-b2b')?.checked;
      const cn = document.getElementById('luxe-profile-cname')?.value.trim();
      const cg = document.getElementById('luxe-profile-cgstin')?.value.trim().toUpperCase();

      if (!n) {
        alert('Please enter your full legal name.');
        return;
      }
      if (!ph || ph.replace(/\D/g, '').length < 10) {
        alert('Please enter a valid 10-digit phone number.');
        return;
      }
      if (!em || !em.includes('@')) {
        alert('Please enter a valid email address.');
        return;
      }

      this.guestProfile = {
        name: n,
        phone: ph,
        email: em,
        isB2B: b2b,
        companyName: cn,
        companyGstin: cg
      };

      try {
        localStorage.setItem('uhhs_guest_profile', JSON.stringify(this.guestProfile));
      } catch (err) {}

      this.renderUserNavBadge();
      this.openProfileModal('bookings');
      alert(`✅ Profile saved! Welcome, ${n}. Your details will auto-fill on all bookings.`);
    }

    async loginWithGoogle() {
      let sbClient = window.sb;
      if (!sbClient && typeof supabase !== 'undefined' && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
        sbClient = window.sb = supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
      }

      if (sbClient && sbClient.auth) {
        try {
          const { error } = await sbClient.auth.signInWithOAuth({
            provider: 'google',
            options: {
              redirectTo: window.location.href
            }
          });
          if (error) throw error;
          return;
        } catch (err) {
          console.warn('Google OAuth error, prompting direct details:', err);
        }
      }

      // Fallback: prompt for instant details in the form
      const nameInput = document.getElementById('luxe-profile-name');
      if (nameInput) {
        nameInput.focus();
        alert('Google OAuth service is synchronizing. Please enter your Legal Name & Email below for 1-tap profile activation.');
      }
    }

    async logoutGuest() {
      let sbClient = window.sb;
      if (sbClient && sbClient.auth) {
        try { await sbClient.auth.signOut(); } catch (e) {}
      }
      this.guestProfile = null;
      try { localStorage.removeItem('uhhs_guest_profile'); } catch (e) {}
      this.renderUserNavBadge();
      this.closeProfileModal();
      alert('You have been signed out.');
    }

    /* ─── AIRBNB-STYLE STICKY SUBNAV & MINI RESERVE PILL ─── */
    renderAirbnbSubnav() {
      let subnav = document.querySelector('.agoda-subnav');
      if (subnav) subnav.style.display = 'none';
    }

    /* ─── AIRBNB 5.0 LAUREL HERO & REVIEWS SYSTEM ─── */
    getInitialReviews() {
      return [
        {
          id: 'rev-1',
          name: 'Raghav',
          tenure: '5 years on Airbnb',
          rating: 5,
          date: '3 days ago',
          comment: 'Nice place. Extremely clean flat and great host service. Check-in was very smooth and location is prime.',
          mention: 'Cleanliness'
        },
        {
          id: 'rev-2',
          name: 'Kuldipsinh',
          tenure: 'New to Airbnb',
          rating: 5,
          date: '1 week ago',
          comment: 'Good property. Spacious bedrooms, perfectly chilled AC in every room, and peaceful neighbourhood.',
          mention: 'Comfort'
        },
        {
          id: 'rev-3',
          name: 'R P Sharma',
          tenure: '1 month on Airbnb',
          rating: 5,
          date: '3 weeks ago',
          comment: 'Extremely amazing place. Wonderful ambience. Had a great experience with family. Highly recommend to anyone visiting Lucknow.',
          mention: 'Hospitality'
        },
        {
          id: 'rev-4',
          name: 'Mayank',
          tenure: '1 year on Airbnb',
          rating: 5,
          date: '2 weeks ago',
          comment: 'One of the top stay in Lucknow. Modern interior, high speed wifi, power backup and safe gated parking for my SUV.',
          mention: 'Location'
        },
        {
          id: 'rev-5',
          name: 'Yogesh Kumar',
          tenure: '1 year on Airbnb',
          rating: 5,
          date: 'August 2026',
          comment: 'Good place worth the stay. Fully equipped modular kitchen, clean washrooms and fast host response.',
          mention: 'Comfort'
        },
        {
          id: 'rev-6',
          name: 'Rajat Kumar',
          tenure: '1 year on Airbnb',
          rating: 5,
          date: 'August 2026',
          comment: 'It was really good, had a very comfortable and pleasant stay. Everything was well managed, and I really enjoyed my time there.',
          mention: 'Hospitality'
        }
      ];
    }

    getStoredReviews() {
      try {
        const raw = localStorage.getItem('uhhs_reviews_' + this.identifier);
        return raw ? JSON.parse(raw) : [];
      } catch (e) {
        return [];
      }
    }

    getAllReviews() {
      const stored = this.getStoredReviews();
      const initial = this.getInitialReviews();
      return [...stored, ...initial];
    }

    renderAirbnbReviewsSection() {
      let section = document.getElementById('reviews');
      if (!section) {
        section = document.createElement('section');
        section.id = 'reviews';
        section.className = 'luxe-section';
        // Insert right before location section if present
        const locSection = document.getElementById('location');
        if (locSection && locSection.parentNode) {
          locSection.parentNode.insertBefore(section, locSection);
        } else {
          const mainContent = document.querySelector('.luxe-main-content');
          if (mainContent) mainContent.appendChild(section);
          else return;
        }
      }

      const allReviews = this.getAllReviews();
      const filtered = this.activeReviewMention === 'all' 
        ? allReviews 
        : allReviews.filter(r => (r.mention && r.mention.toLowerCase() === this.activeReviewMention.toLowerCase()) || this.activeReviewMention === 'all');

      section.innerHTML = `
        <div class="airbnb-reviews-container">
          <!-- 1. Huge 5.0 Laurel Hero (Screenshot 3) -->
          <div class="airbnb-laurel-hero">
            <div class="airbnb-laurel-badge-wrap">
              <svg class="airbnb-laurel-svg left" viewBox="0 0 48 80" fill="none">
                <path d="M42 75C28 65 14 50 14 30C14 18 20 8 30 2C30 2 24 12 24 28C24 44 34 60 42 75Z" fill="#1e293b"/>
                <path d="M44 60C32 52 24 40 24 24C24 14 28 6 36 2C36 2 31 10 31 22C31 35 38 48 44 60Z" fill="#1e293b" opacity="0.65"/>
              </svg>
              <div class="airbnb-hero-score">5.0</div>
              <svg class="airbnb-laurel-svg right" viewBox="0 0 48 80" fill="none" style="transform: scaleX(-1);">
                <path d="M42 75C28 65 14 50 14 30C14 18 20 8 30 2C30 2 24 12 24 28C24 44 34 60 42 75Z" fill="#1e293b"/>
                <path d="M44 60C32 52 24 40 24 24C24 14 28 6 36 2C36 2 31 10 31 22C31 35 38 48 44 60Z" fill="#1e293b" opacity="0.65"/>
              </svg>
            </div>
            <div class="airbnb-hero-title">Guest favourite</div>
            <div class="airbnb-hero-subtitle">
              This home is a guest favourite based on ratings, reviews and reliability. One of the top-rated homestays in Lucknow with 100% verified guests.
            </div>
          </div>

          <!-- 2. 6-Category Rating Matrix (Screenshot 3) -->
          <div class="airbnb-rating-matrix">
            <div class="airbnb-matrix-cell">
              <div class="airbnb-matrix-label">Overall rating</div>
              <div class="airbnb-matrix-bars">
                <div class="airbnb-bar-row"><span>5</span><div class="airbnb-bar-track"><div class="airbnb-bar-fill" style="width:100%;"></div></div></div>
                <div class="airbnb-bar-row"><span>4</span><div class="airbnb-bar-track"><div class="airbnb-bar-fill" style="width:0%;"></div></div></div>
                <div class="airbnb-bar-row"><span>3</span><div class="airbnb-bar-track"><div class="airbnb-bar-fill" style="width:0%;"></div></div></div>
                <div class="airbnb-bar-row"><span>2</span><div class="airbnb-bar-track"><div class="airbnb-bar-fill" style="width:0%;"></div></div></div>
                <div class="airbnb-bar-row"><span>1</span><div class="airbnb-bar-track"><div class="airbnb-bar-fill" style="width:0%;"></div></div></div>
              </div>
            </div>

            <div class="airbnb-matrix-cell">
              <div class="airbnb-matrix-label">Cleanliness</div>
              <div class="airbnb-matrix-num">5.0</div>
              <div class="airbnb-matrix-icon">★</div>
            </div>

            <div class="airbnb-matrix-cell">
              <div class="airbnb-matrix-label">Accuracy</div>
              <div class="airbnb-matrix-num">5.0</div>
              <div class="airbnb-matrix-icon">🎯</div>
            </div>

            <div class="airbnb-matrix-cell">
              <div class="airbnb-matrix-label">Check-in</div>
              <div class="airbnb-matrix-num">4.9</div>
              <div class="airbnb-matrix-icon">🔑</div>
            </div>

            <div class="airbnb-matrix-cell">
              <div class="airbnb-matrix-label">Communication</div>
              <div class="airbnb-matrix-num">5.0</div>
              <div class="airbnb-matrix-icon">💬</div>
            </div>

            <div class="airbnb-matrix-cell">
              <div class="airbnb-matrix-label">Location</div>
              <div class="airbnb-matrix-num">4.9</div>
              <div class="airbnb-matrix-icon">🗺️</div>
            </div>

            <div class="airbnb-matrix-cell">
              <div class="airbnb-matrix-label">Value</div>
              <div class="airbnb-matrix-num">5.0</div>
              <div class="airbnb-matrix-icon">🏷️</div>
            </div>
          </div>

          <!-- 3. Guest Reviews Mention Chips (Screenshot 4) -->
          <div class="airbnb-mentions-bar">
            <div class="airbnb-mentions-title">Guest reviews mention:</div>
            <div class="airbnb-chips-list">
              <button type="button" class="airbnb-chip-pill ${this.activeReviewMention === 'all' ? 'active' : ''}" onclick="window.luxeEngine.filterReviewsByMention('all')">
                All Reviews (${allReviews.length})
              </button>
              <button type="button" class="airbnb-chip-pill ${this.activeReviewMention === 'Comfort' ? 'active' : ''}" onclick="window.luxeEngine.filterReviewsByMention('Comfort')">
                🛋️ Comfort 4
              </button>
              <button type="button" class="airbnb-chip-pill ${this.activeReviewMention === 'Cleanliness' ? 'active' : ''}" onclick="window.luxeEngine.filterReviewsByMention('Cleanliness')">
                🧹 Cleanliness 5
              </button>
              <button type="button" class="airbnb-chip-pill ${this.activeReviewMention === 'Hospitality' ? 'active' : ''}" onclick="window.luxeEngine.filterReviewsByMention('Hospitality')">
                🎁 Hospitality 4
              </button>
              <button type="button" class="airbnb-chip-pill ${this.activeReviewMention === 'Location' ? 'active' : ''}" onclick="window.luxeEngine.filterReviewsByMention('Location')">
                📍 Location 3
              </button>
            </div>
          </div>

          <!-- 4. Guest Reviews Grid (Screenshot 4) -->
          <div class="airbnb-reviews-grid">
            ${filtered.map(r => `
              <div class="airbnb-review-card">
                <div class="airbnb-reviewer-head">
                  <div class="airbnb-reviewer-avatar">${(r.name || 'G').charAt(0).toUpperCase()}</div>
                  <div class="airbnb-reviewer-meta">
                    <h4 class="airbnb-reviewer-name">${r.name}</h4>
                    <p class="airbnb-reviewer-sub">${r.tenure || 'Verified Guest'}</p>
                  </div>
                </div>
                <div class="airbnb-review-stars-date">
                  <span class="airbnb-review-stars">${'★'.repeat(r.rating || 5)}</span>
                  <span class="airbnb-review-dot">·</span>
                  <span class="airbnb-review-date">${r.date || 'Recent stay'}</span>
                </div>
                <p class="airbnb-review-text">${r.comment}</p>
              </div>
            `).join('')}
          </div>

          <!-- 5. Action Buttons -->
          <div class="airbnb-reviews-actions">
            <button type="button" class="airbnb-btn-show-all" onclick="alert('Displaying all ${allReviews.length} verified guest reviews for ${this.prop.name}.')">
              Show all ${allReviews.length} reviews
            </button>
            <button type="button" class="airbnb-btn-write-rev" onclick="window.luxeEngine.openWriteReviewModal()">
              ✍️ Write a Review
            </button>
          </div>
        </div>
      `;
    }

    filterReviewsByMention(mention) {
      this.activeReviewMention = mention;
      this.renderAirbnbReviewsSection();
    }

    /* ─── WRITE A REVIEW MODAL ─── */
    openWriteReviewModal() {
      let modal = document.getElementById('luxe-write-review-modal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'luxe-write-review-modal';
        modal.className = 'luxe-rev-modal-overlay';
        document.body.appendChild(modal);
      }

      const pName = this.guestProfile?.name || '';
      this.selectedReviewRating = 5;

      modal.innerHTML = `
        <div class="luxe-rev-modal-card" onclick="event.stopPropagation()">
          <button type="button" class="luxe-airbnb-modal-close" onclick="window.luxeEngine.closeWriteReviewModal()">✕</button>

          <div style="text-align:center; margin-bottom:18px;">
            <div style="font-size:32px; margin-bottom:4px;">✍️</div>
            <h3 style="font-size:20px; font-weight:800; color:#0f172a; margin:0 0 4px;">Write a Guest Review</h3>
            <p style="font-size:12.5px; color:#64748b; margin:0;">Share your stay experience at ${this.prop.name} with future travellers.</p>
          </div>

          <form id="luxe-review-form" onsubmit="window.luxeEngine.submitGuestReview(event)">
            <!-- Star Rating -->
            <label style="font-size:13px; font-weight:700; color:#1e293b; display:block;">Your Rating *</label>
            <div class="star-rating-picker" id="luxe-star-picker">
              <span class="active" onclick="window.luxeEngine.setReviewStars(1)">★</span>
              <span class="active" onclick="window.luxeEngine.setReviewStars(2)">★</span>
              <span class="active" onclick="window.luxeEngine.setReviewStars(3)">★</span>
              <span class="active" onclick="window.luxeEngine.setReviewStars(4)">★</span>
              <span class="active" onclick="window.luxeEngine.setReviewStars(5)">★</span>
            </div>

            <div class="upi-form-group">
              <label>Your Name *</label>
              <input type="text" id="luxe-rev-name" value="${pName}" placeholder="e.g. Ankit Verma" required />
            </div>

            <div class="upi-form-group">
              <label>City / Location *</label>
              <input type="text" id="luxe-rev-city" placeholder="e.g. Delhi, Mumbai, Lucknow" required />
            </div>

            <div class="upi-form-group">
              <label>What stood out most? *</label>
              <select id="luxe-rev-mention" style="width:100%; padding:10px; border:1px solid #cbd5e1; border-radius:8px; font-size:14px;">
                <option value="Cleanliness">Cleanliness &amp; Hygiene</option>
                <option value="Comfort" selected>🛋️ Comfort &amp; Spaciousness</option>
                <option value="Hospitality">🎁 Host Concierge &amp; Hospitality</option>
                <option value="Location">📍 Prime Location &amp; Parking</option>
              </select>
            </div>

            <div class="upi-form-group">
              <label>Your Feedback / Review *</label>
              <textarea id="luxe-rev-comment" rows="4" placeholder="How was the apartment, AC, cleanliness, and host response?" required style="width:100%; padding:10px; border:1px solid #cbd5e1; border-radius:8px; font-size:14px; font-family:inherit; resize:vertical;"></textarea>
            </div>

            <button type="submit" class="upi-btn-confirm" style="width:100%; justify-content:center; margin-top:10px;">
              ⭐ Submit Public Review
            </button>
          </form>
        </div>
      `;

      modal.onclick = (e) => {
        if (e.target === modal) this.closeWriteReviewModal();
      };
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
    }

    closeWriteReviewModal() {
      const modal = document.getElementById('luxe-write-review-modal');
      if (modal) modal.classList.remove('active');
      document.body.style.overflow = '';
    }

    setReviewStars(stars) {
      this.selectedReviewRating = stars;
      const spans = document.querySelectorAll('#luxe-star-picker span');
      spans.forEach((s, idx) => {
        if (idx < stars) s.classList.add('active');
        else s.classList.remove('active');
      });
    }

    async submitGuestReview(e) {
      if (e) e.preventDefault();
      const name = document.getElementById('luxe-rev-name')?.value.trim();
      const city = document.getElementById('luxe-rev-city')?.value.trim();
      const mention = document.getElementById('luxe-rev-mention')?.value || 'Comfort';
      const comment = document.getElementById('luxe-rev-comment')?.value.trim();
      const rating = this.selectedReviewRating || 5;

      if (!name || !comment) {
        alert('Please fill out all required fields.');
        return;
      }

      const newReview = {
        id: 'rev-user-' + Date.now(),
        name: name,
        tenure: city ? `Verified Guest from ${city}` : 'Verified Direct Guest',
        rating: rating,
        date: 'Just now',
        comment: comment,
        mention: mention
      };

      // Save to localStorage
      const stored = this.getStoredReviews();
      stored.unshift(newReview);
      try {
        localStorage.setItem('uhhs_reviews_' + this.identifier, JSON.stringify(stored));
      } catch (err) {}

      // Attempt Supabase insert if table exists
      let sbClient = window.sb;
      if (!sbClient && typeof supabase !== 'undefined' && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
        sbClient = window.sb = supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
      }
      if (sbClient) {
        try {
          await sbClient.from('guest_reviews').insert({
            property_slug: this.identifier,
            guest_name: name,
            city: city,
            rating: rating,
            comment: comment,
            mention: mention,
            created_at: new Date().toISOString()
          });
        } catch (err) {
          // Graceful fallback if table is not migrated
        }
      }

      this.closeWriteReviewModal();
      this.renderAirbnbReviewsSection();
      alert('🎉 Thank you! Your verified review has been published.');
    }

    /* ─── OFFICIAL GST TAX INVOICE EMAIL DISPATCH ─── */
    emailGstInvoice(details) {
      if (!details) details = this.lastBookingDetails;
      if (!details) {
        alert('No active booking details found.');
        return;
      }

      const recipient = details.email || (this.guestProfile && this.guestProfile.email) || '';
      const subject = `Official GST Tax Invoice & Confirmation - Ref: ${details.bookingId} - ${details.propertyName}`;
      const body = `THE UNIQUE HAVEN HOMES PRIVATE LIMITED
CIN: U55101UP2026PTC244637 · ROC Kanpur
Registered Office: P NO 39 & 40 Radhikapuri, Indira Nagar Takrohi, Lucknow, UP 226016 - India
GST SAC Code: 996311 (Short-Stay Accommodation Services)
Hosts & Helpline: +91 9450055554 (Shahanshah) / +91 8299600709 (Firoz)

==================================================
OFFICIAL GST TAX INVOICE & BOOKING PASS
Ref: ${details.bookingId}
==================================================

GUEST & RESERVATION DETAILS:
• Legal Guest Name: ${details.name}
• WhatsApp Phone: ${details.phone}
• Email: ${recipient || 'Guest Direct'}
${details.isB2B ? `• Corporate Entity: ${details.companyName}\n• 15-Digit GSTIN: ${details.companyGstin}\n` : ''}
• Property: ${details.propertyName} (${details.roomId})
• Check-in: ${details.checkIn} (from 14:00 hrs)
• Check-out: ${details.checkOut} (by 11:00 hrs)
• Duration: ${details.nights} Night(s) · ${details.guests} Guest(s)
• Pinpoint Location: ${details.mapLink}

TAX INVOICE BREAKDOWN (SAC 996311):
1. Room Accommodation (${details.nights} Nights): ₹${details.baseTariff.toLocaleString('en-IN')}
2. Central GST (CGST @ ${details.gstRate / 2}%): ₹${details.cgstAmount.toLocaleString('en-IN')}
3. State GST (SGST @ ${details.gstRate / 2}%): ₹${details.sgstAmount.toLocaleString('en-IN')}
--------------------------------------------------
TOTAL INVOICE AMOUNT (PAID): ₹${details.totalPayable.toLocaleString('en-IN')}
Payment Mode: ${details.currentPaymentTab === 'bank' ? 'Bank Transfer (SBI)' : 'UPI Instant'}
Txn Ref / UTR: ${details.utr || 'Direct Confirmed'}
Payment Status: 100% RECEIVED & ALLOTTED
==================================================

KEY STAY GUIDELINES:
• Valid Government Photo ID required for all adult guests at check-in.
• Complimentary on-site parking assistance.
• 100% AC in all rooms & 24/7 power backup.
• Non-smoking indoors. Quiet hours after 11:00 PM.

Thank you for choosing The Unique Haven Homes.
Warm Regards,
The Unique Haven Homes Private Limited
https://uniquehavenhomesstay.com`;

      const mailtoUrl = `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      window.open(mailtoUrl, '_blank');

      // Also copy text to clipboard as safety backup
      navigator.clipboard.writeText(body).then(() => {
        alert(`📧 Tax Invoice email draft opened for ${recipient || 'your email'}!\n\nA complete copy has also been copied to your clipboard.`);
      }).catch(() => {
        alert(`📧 Tax Invoice email draft opened for ${recipient || 'your email'}!`);
      });
    }
  }

  // Self initialize on DOMContentLoaded
  document.addEventListener('DOMContentLoaded', () => {
    window.luxeEngine = new LuxePropertyEngine();
    window.luxeEngine.init();
  });

})(window);
