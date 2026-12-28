/* ═══════════════════════════════════════════════════════════════════════════
   THE UNIQUE HAVEN HOMES — PUBLIC BOOKING ENGINE (book.js)
   Airbnb DLS Clone Engine with Real-Time Availability & Direct Reservation
   ═══════════════════════════════════════════════════════════════════════════ */
'use strict';

const PROPERTIES = [
  {id:'VIL-102',name:'Royal White House',type:'Grand Palace Villa',area:'lulu',areaLabel:'Near Lulu Mall & Shaheed Path',img:'assets/properties/royal-white-house/cover.jpg',price:16560,airbnb:19541,guests:18,wa:'919450055554'},
  {id:'VIL-101',name:'Gomti Grand Villa',type:'Private Luxury Villa',area:'lulu',areaLabel:'Near Lulu Mall & Shaheed Path',img:'assets/properties/gomti-grand-villa/cover.jpg',price:15360,airbnb:18125,guests:12,wa:'919450055554'},
  {id:'LUL-402',name:'Celebrity Garden',type:'5-Bed Grand Homestay',area:'lulu',areaLabel:'Celebrity Gardens / Sushant Golf City',img:'assets/properties/celebrity-garden/cover.jpg',price:13800,airbnb:16284,guests:12,wa:'919450055554'},
  {id:'LUL-101',name:'The Luxe Haven',type:'1BHK Luxury Flat',area:'lulu',areaLabel:'Near Lulu Mall & Medanta',img:'assets/properties/the-luxe-haven/cover.jpg',price:3180,airbnb:3752,guests:3,wa:'919450055554'},
  {id:'VIL-107',name:'The Velvet House',type:'3BHK 1st Floor',area:'lulu',areaLabel:'Near Lulu Mall & Shaheed Path',img:'assets/properties/the-velvet-house/cover.jpg',price:6240,airbnb:7363,guests:10,wa:'919450055554'},
  {id:'VIL-106',name:'Green Forest',type:'3BHK 2nd Floor',area:'lulu',areaLabel:'Near Lulu Mall & Shaheed Path',img:'assets/properties/green-forest/cover.jpg',price:6240,airbnb:7363,guests:10,wa:'919450055554'},
  {id:'VIL-108',name:'Pink Paradise',type:'3BHK 3rd Floor',area:'lulu',areaLabel:'Near Lulu Mall & Shaheed Path',img:'assets/properties/pink-paradise/cover.jpg',price:6240,airbnb:7363,guests:10,wa:'919450055554'},

  {id:'GOM-101',name:'RedRose Palace',type:'3BHK Luxury Flat',area:'vikalp',areaLabel:'Vikalp Khand, Gomti Nagar',img:'assets/properties/redrose-palace/cover.jpg',price:6240,airbnb:7363,guests:10,wa:'919450055554'},
  {id:'GOM-102',name:'Black Beauty',type:'3BHK Luxury Flat',area:'vikalp',areaLabel:'Vikalp Khand, Gomti Nagar',img:'assets/properties/black-beauty/cover.jpg',price:6240,airbnb:7363,guests:10,wa:'919450055554'},
  {id:'GOM-201',name:'The Dark Blue',type:'3BHK Luxury Flat',area:'vikalp',areaLabel:'Vikalp Khand, Gomti Nagar',img:'assets/properties/the-dark-blue/cover.jpg',price:6240,airbnb:7363,guests:10,wa:'919450055554'},
  {id:'GOM-202',name:'The Brown',type:'3BHK Luxury Flat',area:'vikalp',areaLabel:'Vikalp Khand, Gomti Nagar',img:'assets/properties/the-brown/cover.jpg',price:6240,airbnb:7363,guests:10,wa:'919450055554'},
  {id:'GOM-301',name:'The Light Green',type:'3BHK Luxury Flat',area:'vikalp',areaLabel:'Vikalp Khand, Gomti Nagar',img:'assets/properties/the-light-green/cover.jpg',price:6240,airbnb:7363,guests:10,wa:'919450055554'},
  {id:'GOM-302',name:'The Unique',type:'3BHK Luxury Flat',area:'vikalp',areaLabel:'Vikalp Khand, Gomti Nagar',img:'assets/properties/the-unique/cover.jpg',price:7560,airbnb:8921,guests:10,wa:'919450055554'},
  {id:'GOM-401',name:'The Nawabi Stay',type:'3BHK Luxury Flat',area:'vikalp',areaLabel:'Vikalp Khand, Gomti Nagar',img:'assets/properties/the-nawabi-stay/cover.jpg',price:6240,airbnb:7363,guests:10,wa:'919450055554'},
  {id:'GOM-402',slug:'the-tehzeeb-nest',name:'The Tehzeeb Nest (Flat 402)',type:'3BHK Luxury Flat',area:'vikalp',areaLabel:'Blossom Skyline, Vikalp Khand, Gomti Nagar',img:'assets/properties/the-tehzeeb-nest/cover.jpg',price:6240,airbnb:7363,guests:10,wa:'919450055554'},
  {id:'GOM-501',name:'Starlight Blue PentHouse',type:'Top-Floor Penthouse',area:'vikalp',areaLabel:'Vikalp Khand, Gomti Nagar',img:'assets/properties/starlight-blue/cover.jpg',price:8280,airbnb:9770,guests:10,wa:'919450055554'},
  {id:'GOM-502',slug:'sukoon-stay',name:'Sukoon Stay',type:'3BHK Luxury Flat',area:'vikalp',areaLabel:'Blossom Skyline, Vikalp Khand, Gomti Nagar',img:'assets/properties/sukoon-stay/cover.jpg',price:6240,airbnb:7363,guests:10,wa:'919450055554'},

  {id:'VIL-103',name:'The Pink House',type:'5BR Duplex Villa',area:'vishesh',areaLabel:'Vishesh Khand, Gomti Nagar',img:'assets/properties/the-pink-house/cover.jpg',price:12420,airbnb:14656,guests:10,wa:'919450055554'},
  {id:'VIL-104',name:'The Green House',type:'3BHK 1st Floor',area:'vishesh',areaLabel:'Vishesh Khand, Gomti Nagar',img:'assets/properties/the-green-house/cover.jpg',price:7560,airbnb:8921,guests:10,wa:'919450055554'},
  {id:'VIL-105',name:'The Yellow House',type:'3BHK Ground Floor',area:'vishesh',areaLabel:'Vishesh Khand, Gomti Nagar',img:'assets/properties/the-yellow-house/cover.jpg',price:7560,airbnb:8921,guests:10,wa:'919450055554'},

  {id:'VIL-110',slug:'spacious-royal-villa',name:'The Spacious Royal Villa',type:'3BHK Luxury Villa',area:'indira',areaLabel:'B-1023 Indira Nagar (Opp. Gurukul Academy)',img:'assets/properties/spacious-royal-villa/01_cover.jpg',price:7800,airbnb:9204,guests:10,wa:'919450055554'}
];

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DOWS = ['Su','Mo','Tu','We','Th','Fr','Sa'];

let sb = null;
let selectedProp = null;
let currentPhotosList = [];
let lightboxIdx = 0;
let bookedDates = [];
let calViewDate = new Date();
let appliedCoupon = null;
let couponDiscount = 0;
let appliedCouponPropId = null;
let isCalDragging = false;
let calDragStart = null;
let calDragEnd = null;
let calHoverDate = null;
let justDraggedCal = false;

// Property-Specific Built-in Coupons (strictly locked to respective property)
const BUILTIN_COUPONS = {
  // 👑 Royal White House (VIL-102)
  'ROYAL10': { discount_percent: 10, property_id: 'VIL-102', title: 'Royal White House Privilege' },
  'ROYAL15': { discount_percent: 15, property_id: 'VIL-102', title: 'Royal White House Special' },
  'ROYAL20': { discount_percent: 20, property_id: 'VIL-102', title: 'Royal White House Luxury Privilege' },
  'SHAHANSHAH-ROYAL': { discount_percent: 15, property_id: 'VIL-102', title: 'Mr. Shahanshah Royal Privilege' },
  'FIROZ-ROYAL': { discount_percent: 15, property_id: 'VIL-102', title: 'Mr. Firoz Khan Royal Privilege' },

  // 👑 Celebrity Garden (LUL-402)
  'CELEBRITY10': { discount_percent: 10, property_id: 'LUL-402', title: 'Celebrity Garden Privilege' },
  'CELEBRITY15': { discount_percent: 15, property_id: 'LUL-402', title: 'Celebrity Garden Special' },
  'CELEBRITY20': { discount_percent: 20, property_id: 'LUL-402', title: 'Celebrity Garden Luxury Privilege' },
  'SHAHANSHAH-CELEBRITY': { discount_percent: 15, property_id: 'LUL-402', title: 'Mr. Shahanshah Celebrity Privilege' },
  'FIROZ-CELEBRITY': { discount_percent: 15, property_id: 'LUL-402', title: 'Mr. Firoz Khan Celebrity Privilege' },

  // 👑 Gomti Grand Villa (VIL-101)
  'GOMTI10': { discount_percent: 10, property_id: 'VIL-101', title: 'Gomti Grand Villa Privilege' },
  'GOMTI15': { discount_percent: 15, property_id: 'VIL-101', title: 'Gomti Grand Villa Special' },
  'GOMTI20': { discount_percent: 20, property_id: 'VIL-101', title: 'Gomti Grand Villa Luxury Privilege' },
  'SHAHANSHAH-GOMTI': { discount_percent: 15, property_id: 'VIL-101', title: 'Mr. Shahanshah Gomti Villa Privilege' },

  // 👑 The Pink House (VIL-103)
  'PINK10': { discount_percent: 10, property_id: 'VIL-103', title: 'The Pink House Privilege' },
  'PINK15': { discount_percent: 15, property_id: 'VIL-103', title: 'The Pink House Special' },
  'PINK20': { discount_percent: 20, property_id: 'VIL-103', title: 'The Pink House Luxury Privilege' },
  'SHAHANSHAH-PINK': { discount_percent: 15, property_id: 'VIL-103', title: 'Mr. Shahanshah Pink House Privilege' },

  // 👑 Starlight Blue PentHouse (GOM-501)
  'STARLIGHT10': { discount_percent: 10, property_id: 'GOM-501', title: 'Starlight PentHouse Privilege' },
  'STARLIGHT15': { discount_percent: 15, property_id: 'GOM-501', title: 'Starlight PentHouse Special' },
  'STARLIGHT20': { discount_percent: 20, property_id: 'GOM-501', title: 'Starlight PentHouse Luxury Privilege' },
  'SHAHANSHAH-STARLIGHT': { discount_percent: 15, property_id: 'GOM-501', title: 'Mr. Shahanshah Penthouse Privilege' },

  // 👑 The Luxe Haven (LUL-101)
  'LUXE10': { discount_percent: 10, property_id: 'LUL-101', title: 'The Luxe Haven Privilege' },
  'LUXE15': { discount_percent: 15, property_id: 'LUL-101', title: 'The Luxe Haven Special' },
  'LUXE20': { discount_percent: 20, property_id: 'LUL-101', title: 'The Luxe Haven Luxury Privilege' },
  'SHAHANSHAH-LUXE': { discount_percent: 15, property_id: 'LUL-101', title: 'Mr. Shahanshah Luxe Haven Privilege' },

  // 👑 The Unique (GOM-302)
  'UNIQUE10': { discount_percent: 10, property_id: 'GOM-302', title: 'The Unique 3BHK Privilege' },
  'UNIQUE15': { discount_percent: 15, property_id: 'GOM-302', title: 'The Unique Special' },
  'UNIQUE20': { discount_percent: 20, property_id: 'GOM-302', title: 'The Unique Luxury Privilege' },
  'SHAHANSHAH-UNIQUE': { discount_percent: 15, property_id: 'GOM-302', title: 'Mr. Shahanshah The Unique Privilege' },

  // 👑 RedRose Palace (GOM-101)
  'REDROSE10': { discount_percent: 10, property_id: 'GOM-101', title: 'RedRose Palace Privilege' },
  'REDROSE15': { discount_percent: 15, property_id: 'GOM-101', title: 'RedRose Palace Special' },
  'REDROSE20': { discount_percent: 20, property_id: 'GOM-101', title: 'RedRose Palace Luxury Privilege' },

  // 👑 Black Beauty (GOM-102)
  'BLACK10': { discount_percent: 10, property_id: 'GOM-102', title: 'Black Beauty Privilege' },
  'BLACK15': { discount_percent: 15, property_id: 'GOM-102', title: 'Black Beauty Special' },
  'BLACK20': { discount_percent: 20, property_id: 'GOM-102', title: 'Black Beauty Luxury Privilege' },

  // 👑 The Dark Blue (GOM-201)
  'DARKBLUE10': { discount_percent: 10, property_id: 'GOM-201', title: 'The Dark Blue Privilege' },
  'DARKBLUE15': { discount_percent: 15, property_id: 'GOM-201', title: 'The Dark Blue Special' },
  'DARKBLUE20': { discount_percent: 20, property_id: 'GOM-201', title: 'The Dark Blue Luxury Privilege' },

  // 👑 The Brown (GOM-202)
  'BROWN10': { discount_percent: 10, property_id: 'GOM-202', title: 'The Brown Privilege' },
  'BROWN15': { discount_percent: 15, property_id: 'GOM-202', title: 'The Brown Special' },
  'BROWN20': { discount_percent: 20, property_id: 'GOM-202', title: 'The Brown Luxury Privilege' },

  // 👑 The Light Green (GOM-301)
  'LIGHTGREEN10': { discount_percent: 10, property_id: 'GOM-301', title: 'The Light Green Privilege' },
  'LIGHTGREEN15': { discount_percent: 15, property_id: 'GOM-301', title: 'The Light Green Special' },
  'LIGHTGREEN20': { discount_percent: 20, property_id: 'GOM-301', title: 'The Light Green Luxury Privilege' },

  // 👑 The Nawabi Stay (GOM-401)
  'NAWABI10': { discount_percent: 10, property_id: 'GOM-401', title: 'The Nawabi Stay Privilege' },
  'NAWABI15': { discount_percent: 15, property_id: 'GOM-401', title: 'The Nawabi Stay Special' },
  'NAWABI20': { discount_percent: 20, property_id: 'GOM-401', title: 'The Nawabi Stay Luxury Privilege' },

  // 👑 The Tehzeeb Nest (GOM-402)
  'TEHZEEB10': { discount_percent: 10, property_id: 'GOM-402', title: 'The Tehzeeb Nest Privilege' },
  'TEHZEEB15': { discount_percent: 15, property_id: 'GOM-402', title: 'The Tehzeeb Nest Special' },
  'TEHZEEB20': { discount_percent: 20, property_id: 'GOM-402', title: 'The Tehzeeb Nest Luxury Privilege' },
  'SHAHANSHAH-TEHZEEB': { discount_percent: 15, property_id: 'GOM-402', title: 'Mr. Shahanshah Tehzeeb Privilege' },
  'FIROZ-TEHZEEB': { discount_percent: 15, property_id: 'GOM-402', title: 'Mr. Firoz Khan Tehzeeb Privilege' },

  // 👑 The Green House (VIL-104)
  'GREENHOUSE10': { discount_percent: 10, property_id: 'VIL-104', title: 'The Green House Privilege' },
  'GREENHOUSE15': { discount_percent: 15, property_id: 'VIL-104', title: 'The Green House Special' },
  'GREENHOUSE20': { discount_percent: 20, property_id: 'VIL-104', title: 'The Green House Luxury Privilege' },

  // 👑 The Yellow House (VIL-105)
  'YELLOWHOUSE10': { discount_percent: 10, property_id: 'VIL-105', title: 'The Yellow House Privilege' },
  'YELLOWHOUSE15': { discount_percent: 15, property_id: 'VIL-105', title: 'The Yellow House Special' },
  'YELLOWHOUSE20': { discount_percent: 20, property_id: 'VIL-105', title: 'The Yellow House Luxury Privilege' },

  // 👑 Green Forest (VIL-106)
  'GREENFOREST10': { discount_percent: 10, property_id: 'VIL-106', title: 'Green Forest Privilege' },
  'GREENFOREST15': { discount_percent: 15, property_id: 'VIL-106', title: 'Green Forest Special' },
  'GREENFOREST20': { discount_percent: 20, property_id: 'VIL-106', title: 'Green Forest Luxury Privilege' },

  // 👑 The Velvet House (VIL-107)
  'VELVET10': { discount_percent: 10, property_id: 'VIL-107', title: 'The Velvet House Privilege' },
  'VELVET15': { discount_percent: 15, property_id: 'VIL-107', title: 'The Velvet House Special' },
  'VELVET20': { discount_percent: 20, property_id: 'VIL-107', title: 'The Velvet House Luxury Privilege' },

  // 👑 Pink Paradise (VIL-108)
  'PINKPARADISE10': { discount_percent: 10, property_id: 'VIL-108', title: 'Pink Paradise Privilege' },
  'PINKPARADISE15': { discount_percent: 15, property_id: 'VIL-108', title: 'Pink Paradise Special' },
  'PINKPARADISE20': { discount_percent: 20, property_id: 'VIL-108', title: 'Pink Paradise Luxury Privilege' }
};

function populatePropertySelect(sel, filterArea = 'all') {
  if (!sel) return;
  const groups = {
    'lulu': { label: '📍 Shaheed Path & Near Lulu Mall (7 Stays)', items: [] },
    'vikalp': { label: '📍 Vikalp Khand, Gomti Nagar (9 Stays)', items: [] },
    'vishesh': { label: '📍 Vishesh Khand, Gomti Nagar (3 Stays)', items: [] },
    'indira': { label: '🏡 Indira Nagar · Bhoothnath (1 Stay)', items: [] }
  };
  PROPERTIES.forEach(p => {
    const key = p.area || 'vikalp';
    let match = false;
    if (filterArea === 'all') match = true;
    else if (filterArea === 'vikalp') match = key === 'vikalp';
    else if (filterArea === 'vishesh') match = key === 'vishesh';
    else if (filterArea === 'lulu') match = key === 'lulu';
    else if (filterArea === 'indira') match = key === 'indira';
    else if (filterArea === 'villa') match = (p.type || '').toLowerCase().includes('villa');
    
    if (match) {
      if (groups[key]) groups[key].items.push(p);
      else groups['vikalp'].items.push(p);
    }
  });

  sel.innerHTML = '';
  let firstItem = null;
  Object.values(groups).forEach(g => {
    if (g.items.length === 0) return;
    const og = document.createElement('optgroup');
    og.label = g.label;
    g.items.forEach(p => {
      if (!firstItem) firstItem = p;
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = `${p.name} (${p.type}) — ₹${p.price.toLocaleString('en-IN')}/nt`;
      og.appendChild(opt);
    });
    sel.appendChild(og);
  });

  return firstItem;
}

window.filterBookProperties = function(areaKey, btnEl) {
  const pills = document.querySelectorAll('#bookFilterPills .book-filter-pill');
  pills.forEach(p => p.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');

  const sel = document.getElementById('propSelect');
  if (sel) {
    const firstMatching = populatePropertySelect(sel, areaKey);
    if (firstMatching) {
      sel.value = firstMatching.id;
      onPropertyChange();
    }
  }
};

// ─── INITIALIZATION ───
function init() {
  if (typeof supabase !== 'undefined' && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
    sb = supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
  }

  // Populate Dropdown with optgroups by Location (Mehmanghar / Airbnb style)
  const sel = document.getElementById('propSelect');
  if (sel) {
    populatePropertySelect(sel);
  }
  const initChip = document.getElementById('allStaysChipCount');
  if (initChip) initChip.textContent = `All ${PROPERTIES.length} Stays`;

  // Real-time tariff + newly added dynamic properties sync from Supabase rooms table
  if (sb) {
    Promise.all([
      sb.from('rooms').select('room_id, nickname, property_name, unit_type, rent_per_night, max_guests, address, notes, bookable, mode'),
      sb.from('app_settings').select('value').eq('key', 'tuhh_showcase_data').maybeSingle()
    ]).then(([roomsRes, scRes]) => {
      const data = roomsRes?.data;
      const error = roomsRes?.error;
      let scMap = {};
      try { if (scRes?.data?.value) scMap = JSON.parse(scRes.data.value) || {}; } catch (e) {}
      if (!error && Array.isArray(data)) {
        let changed = false;
        data.forEach(r => {
          if (!r?.room_id) return;
          const p = PROPERTIES.find(x => x.id === r.room_id || (x.id === 'GOM-402' && r.room_id === 'Flat 402'));
          if (p) {
            if (r.rent_per_night && p.price !== Number(r.rent_per_night)) {
              p.price = Number(r.rent_per_night);
              p.airbnb = Math.round(p.price * 1.18);
              changed = true;
            }
            if (r.max_guests && Number(r.max_guests) > 0 && p.guests !== Number(r.max_guests)) {
              p.guests = Number(r.max_guests);
              p._dbMaxGuests = Number(r.max_guests);
              changed = true;
            } else if (r.max_guests && Number(r.max_guests) > 0) {
              p._dbMaxGuests = Number(r.max_guests);
            }
          } else if (r.bookable !== false && r.mode !== 'Off' && !/^flat\s*(402|502)$/i.test(r.room_id)) {
            const sc = scMap[r.room_id] || {};
            const noteCover = ((r.notes || '').match(/\[COVER_IMG:\s*([^\]]+)\]/)?.[1]?.trim() || '').replace(/&amp;/g, '&');
            const rate = Number(r.rent_per_night || sc.base_price || 5500);
            const addr = r.address || sc.area_name || 'Gomti Nagar, Lucknow';
            const areaKey = /indira|bhoothnath|bhootnath/i.test(addr) ? 'indira' : (/lulu|medanta|golf|madhav/i.test(addr) ? 'lulu' : (/vishesh/i.test(addr) ? 'vishesh' : 'vikalp'));
            PROPERTIES.push({
              id: r.room_id,
              name: r.nickname || sc.name || r.property_name || r.room_id,
              type: r.unit_type || sc.type || 'Luxury Homestay',
              area: areaKey,
              areaLabel: addr,
              img: String(sc.cover_image || noteCover || 'assets/logo-emblem.png').replace(/&amp;/g, '&'),
              price: rate,
              airbnb: Math.round(rate * 1.18),
              guests: Number(r.max_guests || sc.max_guests || 8),
              _dbMaxGuests: r.max_guests ? Number(r.max_guests) : null,
              wa: '919450055554'
            });
            changed = true;
          }
        });
        if (changed) {
          if (sel) {
            const pUrl = new URLSearchParams(window.location.search).get('property') || new URLSearchParams(window.location.search).get('p');
            const cur = sel.value || pUrl;
            populatePropertySelect(sel);
            const cntChip = document.getElementById('allStaysChipCount');
            if (cntChip) cntChip.textContent = `All ${PROPERTIES.length} Stays`;
            if (cur) {
              const hit = PROPERTIES.find(x => x.id.toLowerCase() === cur.toLowerCase() || (x.slug && x.slug.toLowerCase() === cur.toLowerCase()));
              if (hit) {
                sel.value = hit.id;
                if (typeof onPropertyChange === 'function') onPropertyChange();
              } else if (cur) sel.value = cur;
            }
          }
          if (selectedProp) {
            const up = PROPERTIES.find(x => x.id === selectedProp.id);
            if (up) selectedProp = up;
          }
          populateGuestCountSelect();
          updateSummary();
        }
      }
    }).catch(e => console.warn('Realtime room tariff sync notice:', e));
  }

  // Set min dates for checkin/checkout
  const today = new Date().toISOString().slice(0, 10);
  const ciInput = document.getElementById('checkIn');
  const coInput = document.getElementById('checkOut');
  if (ciInput) ciInput.min = today;
  if (coInput) coInput.min = today;

  // URL Query Parameters parsing (?property=... &checkin=... &checkout=... &coupon=...)
  const params = new URLSearchParams(window.location.search);
  const pid = params.get('property') || params.get('p');
  if (pid && sel) {
    const cleanPid = pid.toLowerCase().replace(/[^a-z0-9]/g, '');
    const matched = PROPERTIES.find(p => 
      p.id.toLowerCase() === pid.toLowerCase() || 
      (p.slug && p.slug.toLowerCase() === pid.toLowerCase()) ||
      p.name.toLowerCase().replace(/[^a-z0-9]/g, '') === cleanPid ||
      cleanPid.includes(p.name.toLowerCase().replace(/[^a-z0-9]/g, '')) ||
      p.name.toLowerCase().replace(/[^a-z0-9]/g, '').includes(cleanPid)
    );
    if (matched) {
      sel.value = matched.id;
    } else {
      sel.value = pid;
    }
  }

  // Parse Dates from URL
  const ciParam = params.get('checkin') || params.get('checkIn') || params.get('ci');
  const coParam = params.get('checkout') || params.get('checkOut') || params.get('co');
  if (ciParam && ciInput) {
    ciInput.value = ciParam;
    if (coInput) coInput.min = ciParam;
  }
  if (coParam && coInput) {
    coInput.value = coParam;
  }

  // Parse Coupon from URL
  const couponParam = params.get('coupon') || params.get('code');
  if (couponParam) {
    const couponInput = document.getElementById('couponCode');
    if (couponInput) {
      couponInput.value = couponParam.trim().toUpperCase();
      setTimeout(applyCoupon, 300);
    }
  }

  // Parse Guests from URL
  const guestsParam = params.get('guests') || params.get('guest') || params.get('g');
  if (guestsParam) {
    window._initialGuestsParam = parseInt(guestsParam, 10) || 2;
  }

  // Prefill Guest Name, Phone, Email if coming from WhatsApp Concierge / Bot Booking Link
  const nameParam = params.get('name');
  const phoneParam = params.get('phone');
  const emailParam = params.get('email');
  if (nameParam && document.getElementById('guestName') && !document.getElementById('guestName').value) {
    document.getElementById('guestName').value = nameParam;
  }
  if (phoneParam && document.getElementById('guestPhone') && !document.getElementById('guestPhone').value) {
    document.getElementById('guestPhone').value = phoneParam.replace(/\D/g, '').slice(-10);
  }
  if (emailParam && document.getElementById('guestEmail') && !document.getElementById('guestEmail').value) {
    document.getElementById('guestEmail').value = emailParam;
  }

  if (!window._bookCalMouseUpBound) {
    window._bookCalMouseUpBound = true;
    window.addEventListener('mouseup', onBookCalMouseUp);
  }
  ['guestName', 'guestCity'].forEach(fid => {
    const el = document.getElementById(fid);
    if (el && !el._syncBound) {
      el._syncBound = true;
      el.addEventListener('input', () => {
        el.classList.remove('form-field-error');
        if (typeof syncReserveButtonsState === 'function') syncReserveButtonsState();
      });
    }
  });

  onPropertyChange();
  fetchLiveDbPrices();
  if (typeof window.syncBookAuthCard === 'function') {
    window.syncBookAuthCard();
  }
  if (window.TUHHGuestAuth && typeof window.TUHHGuestAuth.onChange === 'function') {
    window.TUHHGuestAuth.onChange(sess => window.syncBookAuthCard(sess));
  }
}

// ─── PROPERTY CHANGE ───
function onPropertyChange() {
  const sel = document.getElementById('propSelect');
  if (!sel) return;
  const pid = sel.value || PROPERTIES[0].id;
  selectedProp = PROPERTIES.find(p => p.id === pid) || PROPERTIES[0];

  // Try to find rich data from ShowcaseData CMS
  let showData = null;
  if (typeof window.ShowcaseData !== 'undefined' && typeof window.ShowcaseData.getProperty === 'function') {
    showData = window.ShowcaseData.getProperty(selectedProp.id) || (window.ShowcaseData.BASELINE && window.ShowcaseData.BASELINE[selectedProp.id]);
  }

  // Update Page Header Info
  const titleEl = document.getElementById('listingTitle');
  if (titleEl) {
    titleEl.textContent = `${selectedProp.name} — ${selectedProp.type}`;
  }

  const ratingEl = document.getElementById('listingRatingReviews');
  const wRatingEl = document.getElementById('widgetRatingVal');
  const wRevEl = document.getElementById('widgetReviewsCount');
  const ratingVal = showData?.rating ? showData.rating.toFixed(2) : '4.94';
  const reviewsCount = showData?.reviews || 36;
  if (ratingEl) ratingEl.textContent = `${ratingVal} · ${reviewsCount} reviews`;
  if (wRatingEl) wRatingEl.textContent = ratingVal;
  if (wRevEl) wRevEl.textContent = `· ${reviewsCount} reviews`;

  const locEl = document.getElementById('listingLocation');
  if (locEl) {
    locEl.textContent = showData?.area_name
      ? `${showData.area_name}, Lucknow`
      : (selectedProp.areaLabel ? `${selectedProp.areaLabel}, Lucknow` : 'Gomti Nagar & near Lulu Mall, Lucknow');
  }

  // Update Host Specs & Heading
  const headingEl = document.getElementById('hostHeading');
  if (headingEl) {
    headingEl.textContent = `Entire ${selectedProp.type} hosted by Shahanshah & Firoz`;
  }

  const specsEl = document.getElementById('hostSpecsLine');
  const maxG = resolvePropertyMaxGuests(selectedProp, showData);
  if (specsEl) {
    const beds = showData?.bedrooms || (selectedProp.type.includes('1BHK') ? 1 : (selectedProp.type.includes('3BHK') ? 3 : 4));
    specsEl.textContent = `Up to ${maxG} guests · ${beds} bedroom${beds > 1 ? 's' : ''} · 24/7 Host Concierge · Free Parking`;
  }

  populateGuestCountSelect(maxG);

  // Update Price in Widget
  const priceEl = document.getElementById('widgetPriceVal');
  const dockRateEl = document.getElementById('mobileDockRate');
  if (priceEl) priceEl.textContent = `₹${selectedProp.price.toLocaleString('en-IN')}`;
  if (dockRateEl) dockRateEl.textContent = `₹${selectedProp.price.toLocaleString('en-IN')} / night`;

  // Update Direct Host WhatsApp & Call CTAs
  const waBtn = document.getElementById('widgetWaBtn');
  const callBtn = document.getElementById('widgetCallBtn');
  const hostPhone = '919194109911';
  if (waBtn) {
    waBtn.href = `https://wa.me/${hostPhone}?text=${encodeURIComponent(`Namaste! I am inquiring about booking ${selectedProp.name} directly.`)}`;
  }
  if (callBtn) {
    callBtn.href = `tel:+919450055554`;
  }

  // Update Mosaic Photos from ShowcaseData
  updateMosaicPhotos(showData);

  // If a property-locked coupon was previously applied, invalidate it if it does not match this new property
  if (appliedCoupon && appliedCouponPropId && appliedCouponPropId !== selectedProp.id) {
    const prevCoupon = appliedCoupon;
    removeCoupon();
    const msgEl = document.getElementById('couponMsg');
    if (msgEl) {
      msgEl.innerHTML = `⚠️ Promo code <strong>${prevCoupon}</strong> is only applicable to its designated property and was removed for ${selectedProp.name}.`;
      msgEl.style.color = '#dc2626';
    }
  }

  // Clear booked dates and refetch
  bookedDates = [];
  renderCalendar();
  fetchBookedDates();
  checkAvailability();
  updateSummary();
}

// ─── PHOTO MOSAIC RENDER ───
function updateMosaicPhotos(showData) {
  currentPhotosList = [];
  if (showData) {
    if (showData.cover_image) currentPhotosList.push(showData.cover_image);
    if (showData.photos) {
      if (Array.isArray(showData.photos)) {
        showData.photos.forEach(url => {
          if (typeof url === 'string' && (url.startsWith('http') || url.startsWith('assets/')) && !currentPhotosList.includes(url)) {
            currentPhotosList.push(url);
          }
        });
      } else if (typeof showData.photos === 'object') {
        Object.values(showData.photos).forEach(val => {
          if (Array.isArray(val)) {
            val.forEach(url => {
              if (typeof url === 'string' && (url.startsWith('http') || url.startsWith('assets/')) && !currentPhotosList.includes(url)) {
                currentPhotosList.push(url);
              }
            });
          }
        });
      }
    }
  }

  // Fallback to property cover if empty
  if (currentPhotosList.length === 0 && selectedProp.img) {
    currentPhotosList.push(selectedProp.img);
  }

  // Assign 5 photos to mosaic
  for (let i = 0; i < 5; i++) {
    const imgEl = document.getElementById(`mosaicImg${i}`);
    if (imgEl) {
      const src = currentPhotosList[i] || currentPhotosList[i % currentPhotosList.length] || selectedProp.img;
      imgEl.src = src;
      imgEl.alt = `${selectedProp.name} — Photo ${i + 1}`;
    }
  }

  const btnText = document.getElementById('mosaicBtnText');
  if (btnText) {
    btnText.textContent = `Show all ${Math.max(currentPhotosList.length, 5)}+ photos`;
  }
}

// ─── FULLSCREEN PHOTO LIGHTBOX ───
function openPhotoLightbox(idx) {
  lightboxIdx = idx || 0;
  updateLightboxView();
  const modal = document.getElementById('photoLightboxModal');
  if (modal) modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closePhotoLightbox() {
  const modal = document.getElementById('photoLightboxModal');
  if (modal) modal.style.display = 'none';
  document.body.style.overflow = '';
}

function updateLightboxView() {
  if (currentPhotosList.length === 0) return;
  if (lightboxIdx < 0) lightboxIdx = currentPhotosList.length - 1;
  if (lightboxIdx >= currentPhotosList.length) lightboxIdx = 0;

  const imgEl = document.getElementById('lightboxMainImg');
  const countEl = document.getElementById('lightboxCounter');
  if (imgEl) imgEl.src = currentPhotosList[lightboxIdx];
  if (countEl) countEl.textContent = `Photo ${lightboxIdx + 1} of ${currentPhotosList.length}`;
}

function nextLightboxPhoto() {
  lightboxIdx++;
  updateLightboxView();
}

function prevLightboxPhoto() {
  lightboxIdx--;
  updateLightboxView();
}

// ─── PROPERTY GUEST CAPACITY RESOLVER & DROPDOWN BUILDER ───
function resolvePropertyMaxGuests(prop, showDataOpt) {
  if (!prop) return 10;
  let showData = showDataOpt || null;
  if (!showData && typeof window.ShowcaseData !== 'undefined' && typeof window.ShowcaseData.getProperty === 'function') {
    showData = window.ShowcaseData.getProperty(prop.id) || (window.ShowcaseData.BASELINE && window.ShowcaseData.BASELINE[prop.id]);
  }
  const is1Bhk = prop.id === 'LUL-101' || /\b1\s*bhk\b/i.test(prop.type || '');
  const rawMax = Number(prop._dbMaxGuests || prop.guests || showData?.max_guests || (is1Bhk ? 3 : 10));
  return Math.max(1, rawMax);
}

function populateGuestCountSelect(maxOverride) {
  const sel = document.getElementById('guestCount');
  if (!sel || !selectedProp) return 2;
  const maxG = maxOverride || resolvePropertyMaxGuests(selectedProp);
  const desiredRaw = (window._initialGuestsParam !== undefined)
    ? window._initialGuestsParam
    : (parseInt(sel.value || '2', 10) || 2);
  window._initialGuestsParam = undefined;

  const is1Bhk = selectedProp.id === 'LUL-101' || /\b1\s*bhk\b/i.test(selectedProp.type || '');
  const pricingObj = (window.UHH_SEASONAL && typeof window.UHH_SEASONAL.getRulesConfig === 'function')
    ? window.UHH_SEASONAL.getRulesConfig()
    : null;
  const includedG = pricingObj
    ? (is1Bhk ? Number(pricingObj.oneBhkIncludedGuests || 2) : Number(pricingObj.multiBhkIncludedGuests || 6))
    : (is1Bhk ? 2 : 6);
  const extraRate = pricingObj ? Number(pricingObj.extraGuestDefaultRate || 700) : 700;

  sel.innerHTML = '';
  for (let i = 1; i <= maxG; i++) {
    const opt = document.createElement('option');
    opt.value = String(i);
    const extraCount = i > includedG ? (i - includedG) : 0;
    if (maxG >= 16 && i === maxG) {
      opt.textContent = `${i} guests (Max Estate Limit)`;
    } else if (extraCount > 0) {
      opt.textContent = `${i} guest${i > 1 ? 's' : ''} (+${extraCount} extra · +₹${(extraCount * extraRate).toLocaleString('en-IN')}/nt)`;
    } else {
      opt.textContent = `${i} guest${i > 1 ? 's' : ''}`;
    }
    sel.appendChild(opt);
  }

  const clamped = Math.min(maxG, Math.max(1, desiredRaw));
  sel.value = String(clamped);

  const capLbl = document.getElementById('guestCapLabel');
  if (capLbl) capLbl.textContent = `(Max ${maxG})`;

  const guestHintEl = document.getElementById('guestRuleHint');
  if (guestHintEl) {
    guestHintEl.textContent = (maxG <= includedG)
      ? `Maximum limit: ${maxG} guests allowed · Base rate covers ${includedG} guests (+₹${extraRate.toLocaleString('en-IN')}/extra guest/night)`
      : `Max ${maxG} guests allowed · Base rate covers ${includedG} guests (+₹${extraRate.toLocaleString('en-IN')}/extra guest/night)`;
  }

  return clamped;
}

// ─── FETCH LIVE PRICES FROM DB ───
async function fetchLiveDbPrices() {
  if (!sb) return;
  try {
    const { data } = await sb.from('rooms').select('room_id, rent_per_night, max_guests');
    if (data && data.length) {
      data.forEach(r => {
        const p = PROPERTIES.find(x => x.id === r.room_id || (x.id === 'GOM-402' && r.room_id === 'Flat 402'));
        if (p) {
          if (r.rent_per_night > 0) {
            p.price = Number(r.rent_per_night);
            p.airbnb = Math.round(p.price * 1.18);
          }
          if (r.max_guests && Number(r.max_guests) > 0) {
            p.guests = Number(r.max_guests);
            p._dbMaxGuests = Number(r.max_guests);
          }
        }
      });
      if (selectedProp) {
        const priceEl = document.getElementById('widgetPriceVal');
        const dockRateEl = document.getElementById('mobileDockRate');
        if (priceEl) priceEl.textContent = `₹${selectedProp.price.toLocaleString('en-IN')}`;
        if (dockRateEl) dockRateEl.textContent = `₹${selectedProp.price.toLocaleString('en-IN')} / night`;
        const maxG = resolvePropertyMaxGuests(selectedProp);
        const specsEl = document.getElementById('hostSpecsLine');
        if (specsEl) specsEl.textContent = specsEl.textContent.replace(/Up to \d+ guests/i, `Up to ${maxG} guests`);
        populateGuestCountSelect(maxG);
      }
      updateSummary();
    }
  } catch(e) { console.warn('fetchLiveDbPrices error:', e); }
}

if (typeof window !== 'undefined' && !window._bookPricingRulesBound) {
  window._bookPricingRulesBound = true;
  window.addEventListener('tuhh-pricing-rules-loaded', () => {
    if (typeof populateGuestCountSelect === 'function') populateGuestCountSelect();
    if (typeof updateSummary === 'function') updateSummary();
  });
}

// ─── FETCH BOOKED DATES ───
async function fetchBookedDates() {
  if (!selectedProp) return;
  try {
    const from = new Date(calViewDate.getFullYear(), calViewDate.getMonth() - 1, 1).toISOString().slice(0, 10);
    const to   = new Date(calViewDate.getFullYear(), calViewDate.getMonth() + 3, 0).toISOString().slice(0, 10);
    let loaded = false;
    if (sb) {
      const { data, error } = await sb.from('guest_register')
        .select('check_in, check_out, verification_status')
        .eq('room_id', selectedProp.id)
        .neq('is_cancelled', true)
        .gte('check_out', from)
        .lte('check_in', to);
      if (!error && Array.isArray(data)) {
        loaded = true;
        bookedDates = data.filter(b => {
          const vs = String(b.verification_status || '').trim().toLowerCase();
          return vs !== 'rejected' && vs !== 'pending' && vs !== 'phone_verified';
        });
      }
    }
    if (!loaded) {
      const gwBase = (window.TUHH_WA_GATEWAY || 'https://tuhh-gw.103-169-176-42.sslip.io').replace(/\/+$/, '');
      const gr = await fetch(`${gwBase}/api/public/availability?room=${encodeURIComponent(selectedProp.id)}`);
      if (gr.ok) {
        const gj = await gr.json();
        bookedDates = Array.isArray(gj?.bookedRanges) ? gj.bookedRanges : [];
      }
    }
  } catch(e) { console.warn('fetchBookedDates error:', e); }
  renderCalendar();
  checkAvailability();
}

function isDateBooked(ds) {
  return bookedDates.some(b => b.check_in <= ds && b.check_out > ds);
}

function isDatePast(ds) {
  return ds < new Date().toISOString().slice(0, 10);
}

// ─── CALENDAR RENDER ───
function renderCalendar() {
  const y = calViewDate.getFullYear();
  const m = calViewDate.getMonth();
  const labelEl = document.getElementById('calMonthLabel');
  if (labelEl) labelEl.textContent = `${MONTHS[m]} ${y}`;

  const grid = document.getElementById('calMonthGrid');
  if (!grid) return;
  grid.innerHTML = '';

  // DOW headers
  DOWS.forEach(d => {
    const el = document.createElement('div');
    el.className = 'cal-dow-item';
    el.textContent = d;
    grid.appendChild(el);
  });

  const firstDay = new Date(y, m, 1).getDay();
  const dim = new Date(y, m + 1, 0).getDate();
  const todayStr = new Date().toISOString().slice(0, 10);
  const ci = document.getElementById('checkIn').value;
  const co = document.getElementById('checkOut').value;

  for (let i = 0; i < firstDay; i++) {
    const empty = document.createElement('div');
    grid.appendChild(empty);
  }

  for (let d = 1; d <= dim; d++) {
    const ds = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const cell = document.createElement('div');
    cell.className = 'cal-day-cell';
    cell.setAttribute('data-date', ds);

    const numSpan = document.createElement('span');
    numSpan.className = 'cal-num';
    numSpan.textContent = d;
    cell.appendChild(numSpan);

    if (ds === todayStr) cell.classList.add('today');
    if (isDatePast(ds)) {
      cell.classList.add('past');
    } else if (isDateBooked(ds)) {
      cell.classList.add('booked');
      cell.title = 'Date is already booked';
    } else {
      cell.onmousedown = (e) => onBookCalMouseDown(ds, e);
      cell.onmouseenter = () => onBookCalMouseEnter(ds);
      cell.onclick = () => onCalendarDateClick(ds);
    }

    if (ci && co) {
      if (ds === ci) cell.classList.add('selected', 'range-start');
      else if (ds === co) cell.classList.add('selected', 'range-end');
      else if (ds > ci && ds < co) cell.classList.add('range-in');
    } else if (ci && ds === ci) {
      cell.classList.add('selected', 'solo-selected');
    }

    grid.appendChild(cell);
  }

  grid.onmouseleave = onBookCalMouseLeave;
  grid.ontouchstart = onBookCalTouchStart;
  grid.ontouchmove = onBookCalTouchMove;
  grid.ontouchend = onBookCalTouchEnd;
}

function changeCalMonth(delta) {
  calViewDate = new Date(calViewDate.getFullYear(), calViewDate.getMonth() + delta, 1);
  renderCalendar();
  fetchBookedDates();
}

function hasBookedDatesBetween(d1, d2) {
  if (d1 >= d2) return false;
  const start = new Date(d1);
  const end = new Date(d2);
  const cur = new Date(start);
  while (cur < end) {
    if (isDateBooked(cur.toISOString().slice(0, 10))) return true;
    cur.setDate(cur.getDate() + 1);
  }
  return false;
}

function onBookCalMouseDown(ds, e) {
  if (e && e.button !== 0) return;
  const todayStr = new Date().toISOString().slice(0, 10);
  if (ds < todayStr || isDateBooked(ds)) return;

  isCalDragging = true;
  calDragStart = ds;
  calDragEnd = null;
  calHoverDate = null;
  justDraggedCal = false;

  const ciInput = document.getElementById('checkIn');
  const coInput = document.getElementById('checkOut');
  if (ciInput && coInput) {
    ciInput.value = ds;
    coInput.value = '';
    const nextDay = new Date(ds);
    nextDay.setDate(nextDay.getDate() + 1);
    coInput.min = nextDay.toISOString().slice(0, 10);
  }
  updateBookCalLiveClasses();
}

function onBookCalMouseEnter(ds) {
  const todayStr = new Date().toISOString().slice(0, 10);
  if (ds < todayStr) return;

  if (isCalDragging && calDragStart) {
    if (ds > calDragStart) {
      if (!hasBookedDatesBetween(calDragStart, ds)) {
        calDragEnd = ds;
        calHoverDate = ds;
        justDraggedCal = true;
      }
    } else if (ds < calDragStart) {
      if (!hasBookedDatesBetween(ds, calDragStart) && !isDateBooked(ds)) {
        calDragEnd = calDragStart;
        calDragStart = ds;
        const ciInput = document.getElementById('checkIn');
        if (ciInput) ciInput.value = ds;
        justDraggedCal = true;
      }
    }
    updateBookCalLiveClasses();
  } else {
    const ciInput = document.getElementById('checkIn');
    const coInput = document.getElementById('checkOut');
    if (ciInput && ciInput.value && (!coInput || !coInput.value)) {
      if (ds > ciInput.value && !isDateBooked(ds) && !hasBookedDatesBetween(ciInput.value, ds)) {
        calHoverDate = ds;
      } else {
        calHoverDate = null;
      }
      updateBookCalLiveClasses();
    }
  }
}

function onBookCalMouseLeave() {
  if (isCalDragging) return;
  if (calHoverDate) {
    calHoverDate = null;
    updateBookCalLiveClasses();
  }
}

function onBookCalMouseUp() {
  if (!isCalDragging) return;
  isCalDragging = false;

  if (calDragStart && calDragEnd && calDragEnd > calDragStart) {
    const ciInput = document.getElementById('checkIn');
    const coInput = document.getElementById('checkOut');
    if (ciInput && coInput) {
      ciInput.value = calDragStart;
      coInput.value = calDragEnd;
    }
    calHoverDate = null;
    calDragStart = null;
    calDragEnd = null;
    onDateChange();
  } else {
    calHoverDate = null;
    calDragEnd = null;
    updateBookCalLiveClasses();
  }
}

function onBookCalTouchStart(e) {
  if (!e.touches || !e.touches[0]) return;
  const touch = e.touches[0];
  const target = document.elementFromPoint(touch.clientX, touch.clientY);
  const cell = target ? target.closest('.cal-day-cell[data-date]') : null;
  if (cell) {
    const ds = cell.getAttribute('data-date');
    const todayStr = new Date().toISOString().slice(0, 10);
    if (ds && ds >= todayStr && !cell.classList.contains('booked')) {
      isCalDragging = true;
      calDragStart = ds;
      calDragEnd = null;
      justDraggedCal = false;
      const ciInput = document.getElementById('checkIn');
      const coInput = document.getElementById('checkOut');
      if (ciInput && coInput) {
        ciInput.value = ds;
        coInput.value = '';
      }
      updateBookCalLiveClasses();
    }
  }
}

function onBookCalTouchMove(e) {
  if (!isCalDragging || !calDragStart || !e.touches || !e.touches[0]) return;
  const touch = e.touches[0];
  const target = document.elementFromPoint(touch.clientX, touch.clientY);
  const cell = target ? target.closest('.cal-day-cell[data-date]') : null;
  if (cell) {
    const ds = cell.getAttribute('data-date');
    if (ds && ds > calDragStart && !cell.classList.contains('booked')) {
      if (!hasBookedDatesBetween(calDragStart, ds)) {
        calDragEnd = ds;
        calHoverDate = ds;
        justDraggedCal = true;
        updateBookCalLiveClasses();
        if (e.cancelable) e.preventDefault();
      }
    }
  }
}

function onBookCalTouchEnd() {
  if (isCalDragging) {
    onBookCalMouseUp();
  }
}

function updateBookCalLiveClasses() {
  const grid = document.getElementById('calMonthGrid');
  if (!grid) return;

  const ciInput = document.getElementById('checkIn');
  const coInput = document.getElementById('checkOut');
  const activeStart = isCalDragging ? calDragStart : (ciInput ? ciInput.value : null);
  const activeEnd = isCalDragging ? calDragEnd : ((coInput && coInput.value) || calHoverDate);

  const cells = grid.querySelectorAll('.cal-day-cell[data-date]');
  cells.forEach(cell => {
    const ds = cell.getAttribute('data-date');
    if (!ds) return;

    cell.classList.remove('selected', 'range-start', 'range-end', 'range-in', 'range-hover-mid', 'range-hover-end', 'solo-selected');

    if (activeStart && !activeEnd) {
      if (ds === activeStart) {
        cell.classList.add('selected', 'solo-selected');
      }
    } else if (activeStart && activeEnd) {
      if (ds === activeStart) {
        cell.classList.add('selected', 'range-start');
      } else if (ds === activeEnd) {
        if (coInput && coInput.value) {
          cell.classList.add('selected', 'range-end');
        } else {
          cell.classList.add('range-hover-end');
        }
      } else if (ds > activeStart && ds < activeEnd) {
        if (coInput && coInput.value) {
          cell.classList.add('range-in');
        } else {
          cell.classList.add('range-hover-mid');
        }
      }
    }
  });
}

function onCalendarDateClick(ds) {
  if (justDraggedCal) {
    justDraggedCal = false;
    return;
  }
  const ciInput = document.getElementById('checkIn');
  const coInput = document.getElementById('checkOut');
  if (!ciInput || !coInput) return;

  if (!ciInput.value || (ciInput.value && coInput.value)) {
    ciInput.value = ds;
    coInput.value = '';
    const nextDay = new Date(ds);
    nextDay.setDate(nextDay.getDate() + 1);
    coInput.min = nextDay.toISOString().slice(0, 10);
  } else if (ciInput.value && !coInput.value) {
    if (ds <= ciInput.value) {
      ciInput.value = ds;
      const nextDay = new Date(ds);
      nextDay.setDate(nextDay.getDate() + 1);
      coInput.min = nextDay.toISOString().slice(0, 10);
    } else {
      if (hasBookedDatesBetween(ciInput.value, ds)) {
        alert('Selected dates ke beech property already booked hai. Kripya doosra date range chunein.');
        return;
      }
      coInput.value = ds;
    }
  }
  calHoverDate = null;
  onDateChange();
}

function onDateChange() {
  const ciInput = document.getElementById('checkIn');
  const coInput = document.getElementById('checkOut');
  if (ciInput && coInput && ciInput.value) {
    const nextDay = new Date(ciInput.value);
    nextDay.setDate(nextDay.getDate() + 1);
    coInput.min = nextDay.toISOString().slice(0, 10);
  }
  renderCalendar();
  checkAvailability();
  updateSummary();
}

// ─── AVAILABILITY CHECK ───
function checkAvailability() {
  const ci = document.getElementById('checkIn')?.value;
  const co = document.getElementById('checkOut')?.value;
  const el = document.getElementById('availStatus');
  const btn = document.getElementById('bookBtn');
  const datePrompt = document.getElementById('navDatePrompt');

  const noticeEl = document.getElementById('widgetValidationNotice');
  if (noticeEl) noticeEl.style.display = 'none';

  if (!ci || !co || !selectedProp) {
    if (el) el.style.display = 'none';
    if (btn) btn.disabled = false;
    if (datePrompt) datePrompt.textContent = 'Add dates';
    syncReserveButtonsState(false, false);
    return;
  }

  const nights = Math.round((new Date(co) - new Date(ci)) / 86400000);
  if (nights <= 0) {
    if (el) {
      el.style.display = 'flex';
      el.className = 'avail-status unavailable';
      el.innerHTML = '❌ <span>Checkout date must be after check-in.</span>';
    }
    if (btn) btn.disabled = true;
    syncReserveButtonsState(false, true);
    return;
  }

  if (datePrompt) {
    datePrompt.textContent = `${nights} night${nights > 1 ? 's' : ''}`;
  }

  // Check conflict
  let conflict = false;
  const start = new Date(ci), end = new Date(co);
  const cur = new Date(start);
  while (cur < end) {
    if (isDateBooked(cur.toISOString().slice(0, 10))) {
      conflict = true;
      break;
    }
    cur.setDate(cur.getDate() + 1);
  }

  if (conflict) {
    if (el) {
      el.style.display = 'flex';
      el.className = 'avail-status unavailable';
      el.innerHTML = '❌ <span>Selected dates are booked. Please choose other dates.</span>';
    }
    if (btn) btn.disabled = true;
    syncReserveButtonsState(false, true);
  } else {
    if (el) {
      el.style.display = 'flex';
      el.className = 'avail-status available';
      el.innerHTML = `✅ <span><strong>${nights} night${nights > 1 ? 's' : ''}</strong> available at ${selectedProp.name}!</span>`;
    }
    if (btn) btn.disabled = false;
    syncReserveButtonsState(true, false);
  }
}

function quickSelectStayDates(nightsCount) {
  const n = Math.max(1, parseInt(nightsCount, 10) || 1);
  const today = new Date();
  for (let off = 1; off <= 60; off++) {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() + off);
    const ci = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
    let free = true;
    for (let k = 0; k < n; k++) {
      const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate() + k);
      const ds = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
      if (isDateBooked(ds)) { free = false; break; }
    }
    if (free) {
      const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + n);
      const co = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
      const ciInp = document.getElementById('checkIn');
      const coInp = document.getElementById('checkOut');
      if (ciInp) ciInp.value = ci;
      if (coInp) {
        const nextDay = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
        coInp.min = `${nextDay.getFullYear()}-${String(nextDay.getMonth() + 1).padStart(2, '0')}-${String(nextDay.getDate()).padStart(2, '0')}`;
        coInp.value = co;
      }
      calViewDate = new Date(start.getFullYear(), start.getMonth(), 1);
      onDateChange();
      return;
    }
  }
}

function quickSelectWeekend() {
  const today = new Date();
  const dow = today.getDay(); // 5 = Fri, 6 = Sat
  let friOffset = (5 - dow + 7) % 7;
  if (friOffset === 0) friOffset = 7;
  for (let wk = 0; wk < 6; wk++) {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() + friOffset + wk * 7);
    const fri = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
    const satD = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
    const sat = `${satD.getFullYear()}-${String(satD.getMonth() + 1).padStart(2, '0')}-${String(satD.getDate()).padStart(2, '0')}`;
    if (!isDateBooked(fri) && !isDateBooked(sat)) {
      const sunD = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 2);
      const sun = `${sunD.getFullYear()}-${String(sunD.getMonth() + 1).padStart(2, '0')}-${String(sunD.getDate()).padStart(2, '0')}`;
      const ciInp = document.getElementById('checkIn');
      const coInp = document.getElementById('checkOut');
      if (ciInp) ciInp.value = fri;
      if (coInp) {
        coInp.min = sat;
        coInp.value = sun;
      }
      calViewDate = new Date(start.getFullYear(), start.getMonth(), 1);
      onDateChange();
      return;
    }
  }
  quickSelectStayDates(2);
}

function syncReserveButtonsState(datesValidOpt, hasConflictOpt) {
  const ci = document.getElementById('checkIn')?.value;
  const co = document.getElementById('checkOut')?.value;
  const datesOk = typeof datesValidOpt === 'boolean'
    ? datesValidOpt
    : Boolean(ci && co && Math.round((new Date(co) - new Date(ci)) / 86400000) > 0 && !hasConflictOpt);
  const detailsBox = document.getElementById('guestDetailsFields');
  const detailsOpen = Boolean(detailsBox && detailsBox.style.display !== 'none');
  const phoneOk = (document.getElementById('guestPhone')?.value || '').replace(/\D/g, '').length >= 10;
  const nameOk = Boolean(document.getElementById('guestName')?.value.trim());

  const btnTextEl = document.getElementById('btnReserveText');
  const dockTextEl = document.getElementById('mobileDockBtnText');
  const guestConfirmTextEl = document.getElementById('bookGuestConfirmText');
  const payMode = document.querySelector('input[name="bookPayMode"]:checked')?.value || 'reserve_only';
  const totalTxt = document.getElementById('sumTotal')?.textContent || '';

  if (guestConfirmTextEl) {
    if (payMode === 'full_100' && totalTxt) {
      guestConfirmTextEl.textContent = `✓ Confirm & Pay ${totalTxt} Online`;
    } else if (payMode === 'advance_50') {
      const p50Txt = document.getElementById('payMode50Amount')?.textContent?.replace(/\s*Split/, '') || '50%';
      guestConfirmTextEl.textContent = `✓ Confirm Stay (${p50Txt} Advance)`;
    } else {
      guestConfirmTextEl.textContent = '✓ Confirm Reservation Request (₹0 Now)';
    }
  }

  if (hasConflictOpt) {
    if (btnTextEl) btnTextEl.textContent = 'Dates Already Booked';
    if (dockTextEl) dockTextEl.textContent = 'Change Dates';
    return;
  }

  if (!datesOk) {
    if (btnTextEl) btnTextEl.textContent = 'Select Stay Dates';
    if (dockTextEl) dockTextEl.textContent = 'Select Dates';
    return;
  }

  if (!detailsOpen || !phoneOk || !nameOk) {
    if (btnTextEl) btnTextEl.textContent = 'Continue to Reserve →';
    if (dockTextEl) dockTextEl.textContent = 'Reserve →';
  } else {
    if (btnTextEl) btnTextEl.textContent = '✓ Confirm Reservation';
    if (dockTextEl) dockTextEl.textContent = 'Confirm Stay';
  }
}

// ─── PRICING CALCULATION ───
function updateSummary() {
  const ci = document.getElementById('checkIn')?.value;
  const co = document.getElementById('checkOut')?.value;
  const content = document.getElementById('summaryContent');
  const calTitle = document.getElementById('calNightsTitle');
  const calSub = document.getElementById('calSubtext');
  const dockDates = document.getElementById('mobileDockDates');

  if (!ci || !co || !selectedProp) {
    if (content) content.style.display = 'none';
    if (calTitle) calTitle.textContent = 'Select stay dates';
    if (calSub) calSub.textContent = 'Minimum stay: 1 night · Instant host confirmation';
    if (dockDates) dockDates.textContent = 'Add dates for total';
    return;
  }

  const nights = Math.round((new Date(co) - new Date(ci)) / 86400000);
  if (nights <= 0) {
    if (content) content.style.display = 'none';
    return;
  }

  if (content) content.style.display = 'flex';
  if (calTitle) calTitle.textContent = `${nights} night${nights > 1 ? 's' : ''} in Lucknow`;
  if (calSub) {
    const fmtIn = new Date(ci + 'T00:00:00').toLocaleDateString('en-IN', {month:'short', day:'numeric'});
    const fmtOut = new Date(co + 'T00:00:00').toLocaleDateString('en-IN', {month:'short', day:'numeric', year:'numeric'});
    calSub.textContent = `${fmtIn} – ${fmtOut} · Direct Host Best Price Guarantee`;
  }

  // Calculate pricing (Date-Range % + Extra Guests above 2 for 1BHK / 6 for others)
  const maxAllowedGuests = resolvePropertyMaxGuests(selectedProp);
  const guestSelEl = document.getElementById('guestCount');
  let guestSelVal = parseInt(guestSelEl?.value || '2', 10) || 2;
  if (guestSelVal > maxAllowedGuests) {
    guestSelVal = maxAllowedGuests;
    if (guestSelEl) guestSelEl.value = String(maxAllowedGuests);
  } else if (guestSelVal < 1) {
    guestSelVal = 1;
    if (guestSelEl) guestSelEl.value = '1';
  }
  const purposeVal = document.getElementById('stayPurpose')?.value || 'leisure';
  let pricing = null;
  if (window.UHH_SEASONAL && typeof window.UHH_SEASONAL.calculateStayPricing === 'function') {
    pricing = window.UHH_SEASONAL.calculateStayPricing(selectedProp.price, ci, co, {
      roomId: selectedProp.id,
      roomType: selectedProp.type,
      guests: guestSelVal
    });
  }

  const roomBaseTotal = pricing ? pricing.roomBaseTotal : (selectedProp.price * nights);
  const extraGuestTotal = pricing ? (pricing.extraGuestTotal || 0) : 0;
  const extraGuests = pricing ? (pricing.extraGuests || 0) : 0;
  const extraGuestRate = pricing ? (pricing.extraGuestRateUsed || 700) : 700;
  const includedGuests = pricing ? (pricing.includedGuests || 6) : 6;
  const baseTotal = pricing ? pricing.totalBase : (selectedProp.price * nights);
  const effectiveRoomRate = pricing ? (pricing.effectiveRoomRate || selectedProp.price) : selectedProp.price;
  const effectiveRate = pricing ? pricing.effectiveNightlyRate : selectedProp.price;
  const gstRate = effectiveRate <= 7500 ? 5 : 18;
  const gstAmt = Math.round(baseTotal * (gstRate / 100));
  const grossWithGst = baseTotal + gstAmt;

  // Airbnb comparison
  const airbnbBaseRate = selectedProp.airbnb || Math.round(selectedProp.price * 1.2);
  const airbnbGuestFee = Math.round(airbnbBaseRate * nights * 0.15);

  // Discount calculation
  const discountAmt = (appliedCoupon && couponDiscount > 0) ? Math.round(grossWithGst * (couponDiscount / 100)) : 0;
  const finalTotal = grossWithGst - discountAmt;

  // Update guest policy hint & security deposit note
  const guestHintEl = document.getElementById('guestRuleHint');
  if (guestHintEl) {
    if (maxAllowedGuests <= includedGuests) {
      guestHintEl.textContent = `Maximum limit: ${maxAllowedGuests} guests allowed for ${selectedProp.name} · Base rate covers ${maxAllowedGuests === 3 ? '2' : includedGuests} guests`;
    } else {
      guestHintEl.textContent = `Max ${maxAllowedGuests} guests allowed · Base rate covers ${includedGuests} guests (+₹${extraGuestRate.toLocaleString('en-IN')}/extra guest/night)`;
    }
  }
  const secNoteEl = document.getElementById('sumSecurityDepositNote');
  if (secNoteEl && window.UHH_SEASONAL && typeof window.UHH_SEASONAL.getSecurityDeposit === 'function') {
    const dep = window.UHH_SEASONAL.getSecurityDeposit(purposeVal);
    const isParty = dep >= 5000;
    secNoteEl.innerHTML = isParty
      ? `🛡️ Refundable Security Deposit (Celebration / Gathering): <strong>₹${dep.toLocaleString('en-IN')}</strong> at Check-In`
      : `🛡️ Refundable Security Deposit (Standard Stay): <strong>₹${dep.toLocaleString('en-IN')}</strong> at Check-In (₹5,000 for celebrations)`;
  }

  // Populate DOM breakdown
  const sumNightsEl = document.getElementById('sumNightsBreakdown');
  const sumNightlyTotalEl = document.getElementById('sumNightlyTotal');
  const extraRowEl = document.getElementById('sumExtraGuestRow');
  const extraLabelEl = document.getElementById('sumExtraGuestLabel');
  const extraAmtEl = document.getElementById('sumExtraGuestAmt');
  const sumGstLabelEl = document.getElementById('sumGstLabel');
  const sumGstEl = document.getElementById('sumGst');
  const sumFeeStrikeEl = document.getElementById('sumAirbnbFeeStrike');
  const sumTotalEl = document.getElementById('sumTotal');

  if (sumNightsEl) sumNightsEl.textContent = `₹${effectiveRoomRate.toLocaleString('en-IN')} x ${nights} night${nights > 1 ? 's' : ''}`;
  if (sumNightlyTotalEl) sumNightlyTotalEl.textContent = `₹${roomBaseTotal.toLocaleString('en-IN')}`;
  if (extraRowEl) {
    if (extraGuests > 0 && extraGuestTotal > 0) {
      extraRowEl.style.display = 'flex';
      if (extraLabelEl) extraLabelEl.textContent = `Extra Guests (${extraGuests} × ₹${extraGuestRate.toLocaleString('en-IN')} × ${nights}N)`;
      if (extraAmtEl) extraAmtEl.textContent = `+₹${extraGuestTotal.toLocaleString('en-IN')}`;
    } else {
      extraRowEl.style.display = 'none';
    }
  }
  if (sumGstLabelEl) sumGstLabelEl.textContent = `Taxes & GST (${gstRate}% · SAC 996311)`;
  if (sumGstEl) sumGstEl.textContent = `+₹${gstAmt.toLocaleString('en-IN')}`;
  if (sumFeeStrikeEl) sumFeeStrikeEl.textContent = `₹${airbnbGuestFee.toLocaleString('en-IN')}`;
  if (sumTotalEl) sumTotalEl.textContent = `₹${finalTotal.toLocaleString('en-IN')}`;

  // Coupon discount row
  const coupRow = document.getElementById('couponDiscountRow');
  const coupVal = document.getElementById('sumDiscount');
  const coupLabel = document.getElementById('couponCodeLabel');
  if (coupRow && coupVal) {
    if (appliedCoupon && discountAmt > 0) {
      coupRow.style.display = 'flex';
      coupVal.textContent = `-₹${discountAmt.toLocaleString('en-IN')}`;
      if (coupLabel) coupLabel.textContent = `${appliedCoupon} (${couponDiscount}% OFF)`;
    } else {
      coupRow.style.display = 'none';
    }
  }

  if (dockDates) {
    dockDates.textContent = `${nights} night${nights > 1 ? 's' : ''} · ₹${finalTotal.toLocaleString('en-IN')} total`;
  }
  const halfAmt = Math.ceil(finalTotal / 2);
  const remAmt = finalTotal - halfAmt;
  const p50El = document.getElementById('payMode50Amount');
  const p50Hint = document.getElementById('payMode50SplitHint');
  const p100El = document.getElementById('payMode100Amount');
  if (p50El) p50El.textContent = `₹${halfAmt.toLocaleString('en-IN')} Split`;
  if (p50Hint) p50Hint.textContent = `Online / UPI: ₹${halfAmt.toLocaleString('en-IN')} · At Check-in: ₹${remAmt.toLocaleString('en-IN')}`;
  if (p100El) p100El.textContent = `₹${finalTotal.toLocaleString('en-IN')} Full`;
  document.querySelectorAll('input[name="bookPayMode"]').forEach(inp => {
    const lbl = inp.closest('label');
    if (!lbl) return;
    lbl.style.borderColor = inp.checked ? '#4A1228' : '#E2E8F0';
    lbl.style.background = inp.checked ? '#FFFDF9' : '#FFFFFF';
  });
  updateCouponWhatsAppPrompt();
  syncReserveButtonsState();
}

// ─── COUPON & FOUNDER DISCOUNT HANDLING ───
function updateCouponWhatsAppPrompt() {
  const msgEl = document.getElementById('couponMsg');
  if (!msgEl || appliedCoupon) return;

  const propName = selectedProp ? selectedProp.name : 'a luxury stay';
  const ci = document.getElementById('checkIn')?.value;
  const co = document.getElementById('checkOut')?.value;
  const nights = (ci && co) ? Math.max(1, Math.round((new Date(co) - new Date(ci)) / (1000 * 60 * 60 * 24))) : 1;
  const finalTotalEl = document.getElementById('sumTotal');
  const totalStr = finalTotalEl ? finalTotalEl.textContent : '';

  let stayText = propName;
  if (ci && co) {
    stayText += ` (${nights} night${nights > 1 ? 's' : ''}, ${ci} to ${co}`;
    if (totalStr) stayText += `, est. ${totalStr}`;
    stayText += `)`;
  }

  const promptText = encodeURIComponent(
    `Namaste Praveen ji! I am booking ${stayText} with The Unique Haven Homes. Could you please share any available special or multi-night discount code?`
  );

  msgEl.innerHTML = `Looking for an offer? <a href="https://wa.me/919194109911?text=${promptText}" target="_blank" rel="noopener" style="color:#059669; font-weight:700; text-decoration:underline;">Ask on WhatsApp (+91 91941 09911) for a special discount code ➔</a>`;
  msgEl.style.color = '#717171';
}

async function applyCoupon() {
  const codeInput = document.getElementById('couponCode');
  const msgEl = document.getElementById('couponMsg');
  if (!codeInput) return;
  const code = codeInput.value.trim().toUpperCase();
  if (!code) return;

  if (BUILTIN_COUPONS[code]) {
    const coup = BUILTIN_COUPONS[code];
    // Strict property-lock validation: code only applies to designated property
    if (coup.property_id && (!selectedProp || coup.property_id !== selectedProp.id)) {
      const targetProp = PROPERTIES.find(p => p.id === coup.property_id);
      const targetName = targetProp ? targetProp.name : coup.property_id;
      const currentName = selectedProp ? selectedProp.name : 'this stay';
      if (msgEl) {
        msgEl.innerHTML = `⚠️ Promo code <strong>${code}</strong> is exclusively valid for <strong>${targetName}</strong>. It cannot be applied to ${currentName}.`;
        msgEl.style.color = '#dc2626';
      }
      return;
    }

    appliedCoupon = code;
    appliedCouponPropId = coup.property_id || (selectedProp ? selectedProp.id : null);
    couponDiscount = coup.discount_percent;
    lockCouponUI(code);
    if (msgEl) {
      let badge = coup.title || 'Direct Host Privilege';
      if (code.startsWith('SHAHANSHAH')) {
        badge = '👑 Mr. Shahanshah Exclusive Owner Privilege';
      } else if (code.startsWith('FIROZ')) {
        badge = '👑 Mr. Firoz Khan Exclusive Owner Privilege';
      } else if (code.startsWith('FOUNDER')) {
        badge = '👑 Founders Shahanshah & Firoz Exclusive Privilege';
      } else if (code.startsWith('VIP')) {
        badge = '⭐ VIP Direct Host Privilege';
      } else if (code.includes('REPEAT')) {
        badge = '🔁 Repeat Guest Privilege';
      }
      msgEl.innerHTML = `🎉 Code <strong>${code}</strong> applied! <strong>${couponDiscount}% OFF</strong> (${badge}) added.`;
      msgEl.style.color = '#059669';
    }
    updateSummary();
    return;
  }

  if (sb) {
    try {
      const { data } = await sb.from('coupon_codes').select('*').eq('code', code).eq('is_active', true).maybeSingle();
      if (data) {
        const propLock = data.room_id || data.property_id;
        if (propLock && (!selectedProp || propLock !== selectedProp.id)) {
          const targetProp = PROPERTIES.find(p => p.id === propLock);
          const targetName = targetProp ? targetProp.name : propLock;
          const currentName = selectedProp ? selectedProp.name : 'this stay';
          if (msgEl) {
            msgEl.innerHTML = `⚠️ Promo code <strong>${code}</strong> is exclusively valid for <strong>${targetName}</strong>. It cannot be applied to ${currentName}.`;
            msgEl.style.color = '#dc2626';
          }
          return;
        }

        appliedCoupon = code;
        appliedCouponPropId = propLock || (selectedProp ? selectedProp.id : null);
        couponDiscount = Number(data.discount_percent || 10);
        lockCouponUI(code);
        if (msgEl) {
          msgEl.innerHTML = `🎉 Code <strong>${code}</strong> applied! <strong>${couponDiscount}% OFF</strong> (${data.title || 'Special Host Privilege'}) added.`;
          msgEl.style.color = '#059669';
        }
        updateSummary();
        return;
      }
    } catch(e) { console.warn('Coupon lookup error:', e); }
  }

  // Not recognized fallback
  if (msgEl) {
    msgEl.innerHTML = `⚠️ Code <strong>${code}</strong> recorded. Founders Shahanshah &amp; Firoz will verify and apply your privilege during confirmation.`;
    msgEl.style.color = '#0284c7';
  }
}

function lockCouponUI(code) {
  const codeInput = document.getElementById('couponCode');
  const applyBtn = document.getElementById('couponApplyBtn');
  const removeBtn = document.getElementById('couponRemoveBtn');
  if (codeInput) {
    codeInput.value = code;
    codeInput.readOnly = true;
    codeInput.style.background = '#f8fafc';
  }
  if (applyBtn) applyBtn.style.display = 'none';
  if (removeBtn) removeBtn.style.display = 'block';
}

function removeCoupon() {
  appliedCoupon = null;
  appliedCouponPropId = null;
  couponDiscount = 0;
  const codeInput = document.getElementById('couponCode');
  const applyBtn = document.getElementById('couponApplyBtn');
  const removeBtn = document.getElementById('couponRemoveBtn');
  if (codeInput) {
    codeInput.value = '';
    codeInput.readOnly = false;
    codeInput.style.background = '#ffffff';
    codeInput.focus();
  }
  if (applyBtn) applyBtn.style.display = 'block';
  if (removeBtn) removeBtn.style.display = 'none';
  updateCouponWhatsAppPrompt();
  updateSummary();
}

// ─── WHATSAPP OTP FIRST + DATABASE AUTO-FILL FLOW ───
window._bookingOtpVerifiedPhone = '';
window._bookingOtpSkipped = false;

window.onPhoneInputChanged = function () {
  const inp = document.getElementById('guestPhone');
  if (inp) inp.classList.remove('form-field-error');
  const rawPhone = (inp?.value || '').trim().replace(/\D/g, '');
  const tag = document.getElementById('phoneVerifiedTag');
  const changeBtn = document.getElementById('btnChangePhone');
  const verifiedLast10 = (window._bookingOtpVerifiedPhone || '').slice(-10);
  const currentLast10 = rawPhone.slice(-10);

  if (verifiedLast10 && currentLast10 === verifiedLast10 && rawPhone.length >= 10) {
    if (tag) tag.style.display = 'inline-block';
    if (changeBtn) changeBtn.style.display = 'inline-block';
  } else {
    if (tag) tag.style.display = 'none';
    if (changeBtn) changeBtn.style.display = 'none';
  }
  if (typeof syncReserveButtonsState === 'function') syncReserveButtonsState();
};

window.switchBookingGuestAccount = function () {
  if (window.TUHHGuestAuth && typeof window.TUHHGuestAuth.openAuthModal === 'function') {
    window.TUHHGuestAuth.openAuthModal({
      purpose: 'Direct Stay Booking',
      onSuccess: (sess) => window.syncBookAuthCard(sess)
    });
  } else {
    window.resetGuestOtpStep();
  }
};

window.syncBookAuthCard = function (sessOverride) {
  const sess = sessOverride !== undefined ? sessOverride : (window.TUHHGuestAuth?.getSession?.() || null);
  const loggedCard = document.getElementById('bookLoggedInCard');
  const otpCard = document.getElementById('bookOtpPromptCard');
  const detailsEl = document.getElementById('guestDetailsFields');

  if (sess && sess.phone10) {
    window._bookingOtpVerifiedPhone = sess.phone10;
    const phoneInp = document.getElementById('guestPhone');
    if (phoneInp) {
      phoneInp.value = sess.phone10;
      phoneInp.readOnly = true;
    }
    const nameInp = document.getElementById('guestName');
    const cityInp = document.getElementById('guestCity');
    const countryInp = document.getElementById('guestCountry');
    const purposeSel = document.getElementById('stayPurpose');
    if (nameInp && !nameInp.value.trim() && sess.name && sess.name !== 'Unique Haven Guest') nameInp.value = sess.name;
    if (cityInp && !cityInp.value.trim() && sess.city) cityInp.value = sess.city;
    if (countryInp && sess.country) countryInp.value = sess.country;
    if (purposeSel && sess.purpose) purposeSel.value = sess.purpose;

    const avEl = document.getElementById('bookAuthAvatar');
    const nEl = document.getElementById('bookAuthName');
    const mEl = document.getElementById('bookAuthMeta');
    if (avEl) {
      const pts = String(sess.name || 'GU').trim().split(/\s+/);
      avEl.textContent = (pts.length >= 2 ? pts[0][0] + pts[1][0] : String(sess.name || 'GU').slice(0, 2)).toUpperCase();
    }
    if (nEl) nEl.textContent = sess.name || 'Verified Guest';
    if (mEl) mEl.textContent = `+91 ${sess.phone10.slice(0, 5)} ${sess.phone10.slice(5)}${sess.city ? ' · ' + sess.city : ''} · Auto-filled`;
    if (loggedCard) loggedCard.style.display = 'block';
    if (otpCard) otpCard.style.display = 'none';
    if (detailsEl) detailsEl.style.display = 'block';
  } else {
    if (loggedCard) loggedCard.style.display = 'none';
    if (otpCard) otpCard.style.display = 'block';
  }
  if (typeof syncReserveButtonsState === 'function') syncReserveButtonsState();
};

window.resetGuestOtpStep = function () {
  window._bookingOtpVerifiedPhone = '';
  window._bookingOtpSkipped = false;
  if (document.getElementById('bookLoggedInCard')) document.getElementById('bookLoggedInCard').style.display = 'none';
  if (document.getElementById('bookOtpPromptCard')) document.getElementById('bookOtpPromptCard').style.display = 'block';
  const phoneInp = document.getElementById('guestPhone');
  if (phoneInp) {
    phoneInp.readOnly = false;
    phoneInp.style.background = '#fff';
    phoneInp.focus();
  }
  const sendBtn = document.getElementById('btnSendWaOtp');
  if (sendBtn) {
    sendBtn.style.display = 'inline-flex';
    sendBtn.disabled = false;
    sendBtn.innerHTML = '📲 Send WhatsApp OTP';
  }
  const otpRow = document.getElementById('waOtpInputRow');
  if (otpRow) otpRow.style.display = 'none';
  const detailsEl = document.getElementById('guestDetailsFields');
  if (detailsEl) detailsEl.style.display = 'none';
  const tag = document.getElementById('phoneVerifiedTag');
  if (tag) tag.style.display = 'none';
  const changeBtn = document.getElementById('btnChangePhone');
  if (changeBtn) changeBtn.style.display = 'none';
  const statusEl = document.getElementById('waOtpStatusMsg');
  if (statusEl) statusEl.textContent = '';
  const fb = document.getElementById('waOtpManualFallback');
  if (fb) fb.style.display = 'none';
};

window._applyGuestAutoFillResult = async function (rawPhone, serverGuest) {
  let guest = serverGuest;
  // Client-side Supabase fallback lookup ONLY after WhatsApp OTP has been verified
  if (!guest && sb && window._bookingOtpVerifiedPhone) {
    try {
      const last10 = String(rawPhone || '').replace(/\D/g, '').slice(-10);
      if (last10.length === 10) {
        const { data } = await sb.from('guest_register')
          .select('guest_name, phone, notes, check_in, booking_mode')
          .ilike('phone', `%${last10}`)
          .neq('is_cancelled', true)
          .order('check_in', { ascending: false })
          .limit(10);
        const match = (data || []).find(r =>
          r?.guest_name && !/blocked slot|🔒/i.test(r.guest_name) && !/^offline-blocked$/i.test(r.booking_mode || '')
        );
        if (match) {
          const notes = String(match.notes || '');
          const locMatch = notes.match(/Guest Location:\s*([^|]+)/i)?.[1]?.trim() || '';
          let city = '', country = 'India';
          if (locMatch) {
            const parts = locMatch.split(',').map(s => s.trim()).filter(Boolean);
            if (parts.length > 1) {
              country = parts[parts.length - 1];
              city = parts.slice(0, -1).join(', ');
            } else if (parts.length === 1) city = parts[0];
          }
          const purposeRaw = notes.match(/Purpose:\s*([^|]+)/i)?.[1]?.trim().toLowerCase() || '';
          let purpose = 'leisure';
          if (purposeRaw.includes('family')) purpose = 'family';
          else if (purposeRaw.includes('business') || purposeRaw.includes('corp')) purpose = 'business';
          else if (purposeRaw.includes('wedding')) purpose = 'wedding';
          else if (purposeRaw.includes('medical')) purpose = 'medical';
          else if (purposeRaw.includes('other')) purpose = 'other';
          guest = { guest_name: match.guest_name.trim(), city, country, purpose };
        }
      }
    } catch (_) {}
  }

  const detailsEl = document.getElementById('guestDetailsFields');
  if (detailsEl) detailsEl.style.display = 'block';
  const banner = document.getElementById('guestLookupBanner');
  const nameInp = document.getElementById('guestName');
  const cityInp = document.getElementById('guestCity');
  const countryInp = document.getElementById('guestCountry');
  const purposeSel = document.getElementById('stayPurpose');

  if (guest && guest.guest_name) {
    if (nameInp) nameInp.value = guest.guest_name;
    if (cityInp && guest.city) cityInp.value = guest.city;
    if (countryInp) countryInp.value = guest.country || 'India';
    if (purposeSel && guest.purpose) purposeSel.value = guest.purpose;
    if (banner) {
      banner.style.display = 'block';
      banner.style.background = '#ECFDF5';
      banner.style.border = '1px solid #86EFAC';
      banner.style.color = '#166534';
      banner.innerHTML = `👋 <strong>Welcome back, ${guest.guest_name}!</strong> Your previous stay details were found in our database and auto-filled below. You can review or edit them anytime.`;
    }
    if (cityInp && !cityInp.value.trim()) cityInp.focus();
  } else {
    if (nameInp && !nameInp.value.trim()) nameInp.value = '';
    if (cityInp && !cityInp.value.trim()) cityInp.value = '';
    if (countryInp && !countryInp.value.trim()) countryInp.value = 'India';
    if (banner) {
      banner.style.display = 'block';
      banner.style.background = '#EFF6FF';
      banner.style.border = '1px solid #93C5FD';
      banner.style.color = '#1E40AF';
      banner.innerHTML = `✨ <strong>WhatsApp Verified!</strong> We did not find a prior booking for this number — please enter your name &amp; city below.`;
    }
    if (nameInp) nameInp.focus();
  }
};

window.sendGuestBookingOtp = async function () {
  const phoneInp = document.getElementById('guestPhone');
  const rawPhone = (phoneInp?.value || '').trim().replace(/\D/g, '');
  const statusEl = document.getElementById('waOtpStatusMsg');
  const btn = document.getElementById('btnSendWaOtp');
  const fb = document.getElementById('waOtpManualFallback');

  if (!rawPhone || rawPhone.length < 10) {
    if (statusEl) statusEl.innerHTML = '<span style="color:#DC2626;font-weight:700;">⚠️ Please enter a valid 10-digit WhatsApp number first.</span>';
    phoneInp?.focus();
    return;
  }

  if (!window.TuhhSmsService || typeof window.TuhhSmsService.sendBookingWhatsAppOtp !== 'function') {
    window.skipGuestOtpFallback('OTP service unavailable — please enter your details directly.');
    return;
  }

  if (btn) { btn.disabled = true; btn.innerHTML = '⏳ Sending OTP...'; }
  if (statusEl) statusEl.innerHTML = '<span style="color:#0F172A;">Sending 6-digit OTP to your WhatsApp...</span>';
  if (fb) fb.style.display = 'none';

  const propLabel = selectedProp?.name || 'The Unique Haven Homes';
  const res = await window.TuhhSmsService.sendBookingWhatsAppOtp(rawPhone, propLabel);

  if (btn) { btn.disabled = false; btn.innerHTML = '📲 Send WhatsApp OTP'; }

  if (res.success) {
    const otpRow = document.getElementById('waOtpInputRow');
    if (otpRow) otpRow.style.display = 'block';
    const codeInp = document.getElementById('waOtpCode');
    if (codeInp) { codeInp.value = ''; codeInp.focus(); }
    if (statusEl) statusEl.innerHTML = '<span style="color:#15803D;font-weight:700;">✅ OTP sent on WhatsApp! Check your phone and enter the 6-digit code above.</span>';
  } else {
    if (statusEl) statusEl.innerHTML = `<span style="color:#DC2626;font-weight:700;">⚠️ ${res.error || 'Could not send OTP right now.'}</span>`;
    if (fb) fb.style.display = 'block';
  }
};

window.verifyGuestBookingOtp = async function () {
  const phoneInp = document.getElementById('guestPhone');
  const rawPhone = (phoneInp?.value || '').trim().replace(/\D/g, '');
  const code = (document.getElementById('waOtpCode')?.value || '').trim().replace(/\D/g, '');
  const statusEl = document.getElementById('waOtpStatusMsg');
  const btn = document.getElementById('btnVerifyWaOtp');

  if (code.length !== 6) {
    if (statusEl) statusEl.innerHTML = '<span style="color:#DC2626;font-weight:700;">⚠️ Please enter all 6 digits of your WhatsApp OTP.</span>';
    document.getElementById('waOtpCode')?.focus();
    return;
  }

  if (btn) { btn.disabled = true; btn.textContent = '⏳ Verifying...'; }
  const res = await window.TuhhSmsService.verifyBookingWhatsAppOtp(rawPhone, code);
  if (btn) { btn.disabled = false; btn.textContent = '✓ Verify & Auto-Fill'; }

  if (!res.verified) {
    if (statusEl) statusEl.innerHTML = `<span style="color:#DC2626;font-weight:700;">❌ ${res.error || 'Invalid OTP. Please try again.'}</span>`;
    return;
  }

  window._bookingOtpVerifiedPhone = rawPhone;
  if (phoneInp) {
    phoneInp.readOnly = true;
    phoneInp.style.background = '#F0FDF4';
  }
  const sendBtn = document.getElementById('btnSendWaOtp');
  if (sendBtn) sendBtn.style.display = 'none';
  const otpRow = document.getElementById('waOtpInputRow');
  if (otpRow) otpRow.style.display = 'none';
  const tag = document.getElementById('phoneVerifiedTag');
  if (tag) tag.style.display = 'inline-block';
  const changeBtn = document.getElementById('btnChangePhone');
  if (changeBtn) changeBtn.style.display = 'inline-block';
  const fb = document.getElementById('waOtpManualFallback');
  if (fb) fb.style.display = 'none';
  if (statusEl) statusEl.innerHTML = '<span style="color:#15803D;font-weight:700;">✅ WhatsApp number verified!</span>';

  await window._applyGuestAutoFillResult(rawPhone, res.guest);
  if (window.TUHHGuestAuth && typeof window.TUHHGuestAuth.setSessionFromOtp === 'function') {
    window.TUHHGuestAuth.setSessionFromOtp(res, { phone: rawPhone }).then(sess => window.syncBookAuthCard(sess)).catch(() => {});
  }
};

window.skipGuestOtpFallback = function (customMsg) {
  window._bookingOtpSkipped = true;
  const detailsEl = document.getElementById('guestDetailsFields');
  if (detailsEl) detailsEl.style.display = 'block';
  const inlineAlert = document.getElementById('bookInlineAlert');
  if (inlineAlert) inlineAlert.style.display = 'none';
  const banner = document.getElementById('guestLookupBanner');
  if (banner) {
    banner.style.display = 'block';
    banner.style.background = '#FFFBEB';
    banner.style.border = '1px solid #FDE68A';
    banner.style.color = '#92400E';
    banner.innerHTML = customMsg || '📝 <strong>Quick Booking Mode:</strong> Enter your WhatsApp number, Name &amp; City below and tap <strong>Confirm Reservation</strong>.';
  }
  const phoneVal = (document.getElementById('guestPhone')?.value || '').replace(/\D/g, '');
  if (phoneVal.length < 10) document.getElementById('guestPhone')?.focus();
  else document.getElementById('guestName')?.focus();
  if (typeof syncReserveButtonsState === 'function') syncReserveButtonsState();
};

function showBookValidationHint(targetEl, msg, alertBoxId) {
  document.querySelectorAll('.form-field-error').forEach(el => el.classList.remove('form-field-error'));
  const box = document.getElementById(alertBoxId || 'bookInlineAlert');
  if (box) {
    box.textContent = msg;
    box.style.display = 'block';
  }
  if (targetEl) {
    targetEl.classList.add('form-field-error');
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => { try { targetEl.focus(); } catch (_) {} }, 220);
  } else if (box) {
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

window.handlePrimaryReserveClick = function () {
  const ci = document.getElementById('checkIn')?.value;
  const co = document.getElementById('checkOut')?.value;
  if (!ci || !co) {
    const picker = document.querySelector('.airbnb-picker-box');
    showBookValidationHint(document.getElementById('checkIn'), '📅 Select your Check-in & Check-out dates above (or tap Tomorrow · 1 Night).', 'widgetValidationNotice');
    if (picker) picker.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  const nights = Math.round((new Date(co) - new Date(ci)) / 86400000);
  if (nights <= 0) {
    showBookValidationHint(document.getElementById('checkOut'), '📅 Checkout date must be after Check-in date.', 'widgetValidationNotice');
    return;
  }

  const rawPhone = (document.getElementById('guestPhone')?.value || '').trim().replace(/\D/g, '');
  const detailsBox = document.getElementById('guestDetailsFields');
  const guestSec = document.getElementById('bookGuestSection');
  const detailsHidden = detailsBox && detailsBox.style.display === 'none';

  if (detailsHidden) {
    window.skipGuestOtpFallback('📱 Enter your WhatsApp number (optional OTP auto-fill above) + Name &amp; City below to confirm your stay in 1 tap.');
    if (guestSec) guestSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  if (rawPhone.length < 10) {
    showBookValidationHint(document.getElementById('guestPhone'), '📱 Please enter your 10-digit WhatsApp mobile number so we can send your booking confirmation.', 'bookInlineAlert');
    return;
  }

  const name = document.getElementById('guestName')?.value.trim();
  const city = document.getElementById('guestCity')?.value.trim();
  if (!name) {
    showBookValidationHint(document.getElementById('guestName'), '👤 Please enter primary guest full name as on Government ID.', 'bookInlineAlert');
    return;
  }
  if (!city) {
    showBookValidationHint(document.getElementById('guestCity'), '📍 Please enter your City / State (e.g. Lucknow, Delhi).', 'bookInlineAlert');
    return;
  }

  submitBookingRequest();
};

window.smartMobileDockAction = function () {
  window.handlePrimaryReserveClick();
};

window.syncReserveButtonsState = syncReserveButtonsState;

window.triggerPhoneOtpVerification = function () {
  window.sendGuestBookingOtp();
};

// ─── SUBMISSION ENGINE ───
async function submitBookingRequest() {
  const ci = document.getElementById('checkIn')?.value;
  const co = document.getElementById('checkOut')?.value;
  const name = document.getElementById('guestName')?.value.trim();
  const rawPhone = document.getElementById('guestPhone')?.value.trim().replace(/\D/g, '');
  const city = document.getElementById('guestCity')?.value.trim();
  const country = document.getElementById('guestCountry')?.value.trim() || 'India';
  const maxAllowed = resolvePropertyMaxGuests(selectedProp);
  const rawGuestsVal = parseInt(document.getElementById('guestCount')?.value || '2', 10) || 2;
  const guests = Math.min(maxAllowed, Math.max(1, rawGuestsVal));
  const purpose = document.getElementById('stayPurpose')?.value;
  const special = document.getElementById('specialReq')?.value.trim();

  if (!selectedProp) { showBookValidationHint(document.getElementById('propSelect'), '🏡 Please select a property first.', 'widgetValidationNotice'); return; }
  if (!ci || !co) { showBookValidationHint(document.getElementById('checkIn'), '📅 Please select your check-in and checkout dates.', 'widgetValidationNotice'); return; }
  const detailsBox = document.getElementById('guestDetailsFields');
  if (detailsBox && detailsBox.style.display === 'none') {
    window.skipGuestOtpFallback();
  }
  if (!rawPhone || rawPhone.length < 10) { showBookValidationHint(document.getElementById('guestPhone'), '📱 Please enter a valid 10-digit WhatsApp mobile number.', 'bookInlineAlert'); return; }
  if (!name) { showBookValidationHint(document.getElementById('guestName'), '👤 Please enter primary guest full name as on Government ID.', 'bookInlineAlert'); return; }
  if (!city) { showBookValidationHint(document.getElementById('guestCity'), '📍 Please enter your City / State (Mandatory for stay registration).', 'bookInlineAlert'); return; }
  if (!country) { showBookValidationHint(document.getElementById('guestCountry'), '🌍 Please enter your Country.', 'bookInlineAlert'); return; }
  const chk18 = document.getElementById('chkAdult18');
  const chkTerms = document.getElementById('chkTermsAccept');
  if (chk18 && !chk18.checked) { showBookValidationHint(chk18, '⚠️ Please confirm the primary guest is 18+ years old.', 'bookInlineAlert'); return; }
  if (chkTerms && !chkTerms.checked) { showBookValidationHint(chkTerms, '⚠️ Please agree to The Unique Haven Homes stay policies.', 'bookInlineAlert'); return; }
  const inlineAlert = document.getElementById('bookInlineAlert');
  if (inlineAlert) inlineAlert.style.display = 'none';
  document.querySelectorAll('.form-field-error').forEach(el => el.classList.remove('form-field-error'));
  const payMode = document.querySelector('input[name="bookPayMode"]:checked')?.value || 'reserve_only';

  const nights = Math.round((new Date(co) - new Date(ci)) / 86400000);
  if (nights <= 0) { showBookValidationHint(document.getElementById('checkOut'), '📅 Checkout date must be after check-in.', 'widgetValidationNotice'); return; }

  const btn = document.getElementById('bookBtn');
  const guestBtn = document.getElementById('bookGuestConfirmBtn');
  const origHtml = btn ? btn.innerHTML : '';
  const origGuestHtml = guestBtn ? guestBtn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Submitting Reservation…'; }
  if (guestBtn) { guestBtn.disabled = true; guestBtn.innerHTML = '<span class="spin"></span> Submitting Reservation…'; }

  let pricing = null;
  const guestInt = parseInt(guests, 10) || 2;
  if (window.UHH_SEASONAL && typeof window.UHH_SEASONAL.calculateStayPricing === 'function') {
    pricing = window.UHH_SEASONAL.calculateStayPricing(selectedProp.price, ci, co, {
      roomId: selectedProp.id,
      roomType: selectedProp.type,
      guests: guestInt
    });
  }

  const baseTotal = pricing ? pricing.totalBase : (selectedProp.price * nights);
  const extraGuestNote = (pricing && pricing.extraGuestTotal > 0)
    ? ` + Extra Guests (${pricing.extraGuests} pax: +₹${pricing.extraGuestTotal})`
    : '';
  const effectiveRate = pricing ? pricing.effectiveNightlyRate : selectedProp.price;
  const gstRate = effectiveRate <= 7500 ? 5 : 18;
  const gstAmt = Math.round(baseTotal * (gstRate / 100));
  const grossWithGst = baseTotal + gstAmt;

  const discountAmt = (appliedCoupon && couponDiscount > 0) ? Math.round(grossWithGst * (couponDiscount / 100)) : 0;
  const finalTotal = grossWithGst - discountAmt;
  const bookingId = 'BK-' + Date.now();
  const phone91 = rawPhone.length === 10 ? '91' + rawPhone : rawPhone;
  const secDep = (window.UHH_SEASONAL && typeof window.UHH_SEASONAL.getSecurityDeposit === 'function')
    ? window.UHH_SEASONAL.getSecurityDeposit(purpose)
    : 2000;

  const noteParts = [
    `Direct Website Booking (WhatsApp OTP Verified)`,
    `Property: ${selectedProp.name} (${selectedProp.id})`,
    `Guests: ${guestInt}${extraGuestNote}`,
    `Guest Location: ${city}, ${country}`,
    `Tariff: ₹${baseTotal} (${nights} nts @ ₹${effectiveRate}/nt) + ${gstRate}% GST (₹${gstAmt}) = Gross ₹${grossWithGst}`,
    `Refundable Security Deposit: ₹${secDep}`,
    `Payment Mode: ${payMode === 'full_100' ? 'Pay 100% Online' : (payMode === 'advance_50' ? '50% Advance / 50% at Check-in' : 'Reserve Request (Pay After Approval)')}`,
    `Purpose: ${purpose || 'Holiday/Leisure'}`
  ];
  if (appliedCoupon) {
    noteParts.push(`Coupon: ${appliedCoupon} (${couponDiscount}% OFF, -₹${discountAmt}) | Final Direct: ₹${finalTotal}`);
  }
  if (special) {
    noteParts.push(`Special Request: ${special}`);
  }
  const notesText = noteParts.join(' | ');

  if (window.TUHHGuestAuth && typeof window.TUHHGuestAuth.setSession === 'function') {
    window.TUHHGuestAuth.setSession({
      phone: phone91,
      phone10: phone91.slice(-10),
      name,
      city,
      country,
      purpose,
      bookingId
    });
  }

  // Direct Save into Supabase CRM guest_register table
  if (!sb && typeof supabase !== 'undefined' && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
    sb = supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
  }

  if (sb) {
    try {
      const { data: bData, error: bErr } = await sb.from('guest_register').insert({
        booking_id: bookingId,
        room_id: selectedProp.id,
        guest_name: name,
        phone: phone91,
        check_in: ci,
        check_out: co,
        check_in_time: '14:00',
        check_out_time: '11:00',
        guests: parseInt(guests, 10) || 2,
        per_day_rate: effectiveRate,
        total_amount: finalTotal,
        booking_mode: 'Direct-Website',
        payment_status: 'Unpaid',
        notes: notesText,
        booked_by: 'Website Direct (WhatsApp Verified)',
        is_cancelled: false,
        verification_status: 'pending',
        checkout_confirmed: false
      }).select();

      if (bErr) {
        console.error('Supabase guest_register save error:', bErr);
        alert('❌ Booking could not be registered automatically: ' + (bErr.message || 'Database connection issue') + '\nPlease contact host on WhatsApp or phone.');
        if (btn) { btn.innerHTML = origHtml; btn.disabled = false; }
        if (guestBtn) { guestBtn.innerHTML = origGuestHtml; guestBtn.disabled = false; }
        return;
      } else {
        console.log('✅ Booking successfully saved to guest_register as pending approval:', bData);

        // Notify Follow-up Leads WhatsApp group (Praveen, Firoz & Shahanshah) non-blocking
        try {
          const gwUrl = (window.TuhhSmsService && typeof window.TuhhSmsService.getGatewayUrl === 'function')
            ? window.TuhhSmsService.getGatewayUrl()
            : 'https://tuhh-gw.103-169-176-42.sslip.io';
          fetch(`${gwUrl}/api/leads/website-inquiry`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name,
              phone: phone91,
              roomId: selectedProp.id,
              propertyName: selectedProp.name,
              checkIn: ci,
              checkOut: co,
              guests: parseInt(guests, 10) || 2,
              notes: notesText,
              bookingId
            })
          }).catch(() => {});
        } catch (_) {}

        // Dispatch confirmation SMS via OpenSMS Android Gateway
        if (window.TuhhSmsService) {
          window.TuhhSmsService.sendBookingConfirmationSms({
            phone: phone91,
            guest_name: name,
            booking_id: bookingId,
            property_name: selectedProp.name,
            check_in: ci
          });
        }
      }
    } catch(err) {
      console.warn('guest_register save error:', err);
      alert('❌ Unexpected error: ' + (err.message || 'Server unreachable') + '\nPlease try again or contact host.');
      if (btn) { btn.innerHTML = origHtml; btn.disabled = false; }
      if (guestBtn) { guestBtn.innerHTML = origGuestHtml; guestBtn.disabled = false; }
      return;
    }
  }

  // Pre-fill WhatsApp confirmation message
  const fmt = d => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', {weekday:'short', day:'numeric', month:'short', year:'numeric'});
  const waMsg = [
    '🏠 *NEW DIRECT BOOKING REQUEST*',
    '*The Unique Haven Homes (Direct Guest Channel)*',
    '',
    `🔖 *Booking ID:* ${bookingId}`,
    `👤 *Guest:* ${name}`,
    `📱 *Phone:* +${phone91}`,
    `🏡 *Property:* ${selectedProp.name}`,
    `📅 *Check-in:* ${fmt(ci)} (14:00)`,
    `📅 *Check-out:* ${fmt(co)} (11:00)`,
    `🌙 *Duration:* ${nights} Night(s) · ${guests} Guest(s)`,
    `💰 *Estimated Direct Total:* ₹${finalTotal.toLocaleString('en-IN')}`,
    special ? `📝 *Special Request:* ${special}` : '',
    '',
    '_Status: Awaiting Host Verification & Allotment._',
    '_Sent from uniquehavenhomestay.com_'
  ].filter(Boolean).join('\n');

  const waPhone = '919194109911';
  const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(waMsg)}`;

  // Optional WhatsApp Button binding
  const optionalWaBtn = document.getElementById('modalOptionalWaBtn');
  if (optionalWaBtn) optionalWaBtn.href = waUrl;

  if (btn) { btn.innerHTML = origHtml; btn.disabled = false; }
  if (guestBtn) { guestBtn.innerHTML = origGuestHtml; guestBtn.disabled = false; }
  if (typeof syncReserveButtonsState === 'function') syncReserveButtonsState();

  // Show Success Modal (with optional 50%/100% direct UPI payment link + Stay Pass)
  const payDueNow = payMode === 'full_100' ? finalTotal : (payMode === 'advance_50' ? Math.ceil(finalTotal / 2) : 0);
  const payPortalUrl = `pay.html?booking_id=${encodeURIComponent(bookingId)}&amount=${encodeURIComponent(payDueNow || finalTotal)}&guest=${encodeURIComponent(name)}&phone=${encodeURIComponent(phone91.slice(-10))}&room=${encodeURIComponent(selectedProp.name)}&payee=firoz`;
  const successEl = document.getElementById('successMsg');
  if (successEl) {
    successEl.innerHTML = `
      Thank you <strong>${name}</strong>! Your reservation request for <strong>${selectedProp.name}</strong> (${nights} night${nights > 1 ? 's' : ''}) has been registered with phone <strong>+${phone91}</strong>.<br><br>
      <div style="background:#fef3c7; border:1px solid #fde68a; border-radius:12px; padding:12px 18px; font-weight:800; color:#92400e; display:inline-block; margin-bottom:12px;">
        Booking Reference ID: ${bookingId}
      </div><br>
      <div style="font-size:13.5px; color:#059669; font-weight:700; margin-bottom:14px;">
        ✅ WhatsApp Verified &middot; Request Pending Host Approval (No Auto-Block Until Approved)
      </div>
      <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap; margin-top:14px;">
        ${payDueNow > 0 ? `
        <a href="${payPortalUrl}" target="_blank" style="background:linear-gradient(135deg,#4A1228,#6A1B3A); color:#FFF8F2; text-decoration:none; padding:12px 22px; border-radius:12px; font-weight:800; font-size:14px; display:inline-flex; align-items:center; gap:8px; box-shadow:0 4px 14px rgba(74,18,40,0.28);">
          <span>💳</span> Pay ₹${payDueNow.toLocaleString('en-IN')} Now (${payMode === 'advance_50' ? '50% Advance' : '100% Full'})
        </a>` : ''}
        <a href="guest.html?b=${bookingId}" target="_blank" style="background:#0F172A; color:#ffffff; text-decoration:none; padding:12px 22px; border-radius:12px; font-weight:800; font-size:14px; display:inline-flex; align-items:center; gap:8px; box-shadow:0 4px 14px rgba(15,23,42,0.25);">
          <span>🎟️</span> View Stay Pass &amp; Tax Receipt
        </a>
      </div>
    `;
  }

  const modal = document.getElementById('successModal');
  if (modal) modal.style.display = 'flex';
}

// ─── SHARE & SAVE ───
function shareProperty() {
  if (navigator.share) {
    navigator.share({
      title: `${selectedProp.name} | The Unique Haven Homes`,
      text: `Check out ${selectedProp.name} in Lucknow directly on The Unique Haven Homes!`,
      url: window.location.href
    }).catch(() => {});
  } else {
    navigator.clipboard.writeText(window.location.href).then(() => {
      alert('📋 Property link copied to clipboard!');
    });
  }
}

function toggleSaveProperty(btn) {
  if (!btn) return;
  const svg = btn.querySelector('svg');
  if (!svg) return;
  if (svg.getAttribute('fill') === 'currentColor') {
    svg.setAttribute('fill', 'none');
    svg.style.color = '';
  } else {
    svg.setAttribute('fill', 'currentColor');
    svg.style.color = '#FF385C';
  }
}

function scrollToReserveWidget() {
  const widget = document.querySelector('.airbnb-reserve-widget');
  if (widget) {
    widget.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

// Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', init);
if (document.readyState === 'complete' || document.readyState === 'interactive') {
  init();
}
