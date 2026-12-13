/**
 * 🧠 TUHH KNOWLEDGE BASE & SMART RAG ENGINE
 * Fast context retrieval for WhatsApp AI Concierge (The Unique Haven Homes)
 * Supports all 20 properties, exact GPS pins, PDFs, check-in policies, WiFi & caretakers.
 */

const fs = require('fs');
const path = require('path');

const PDF_DIR = path.join(__dirname, 'pdfs');

// Coordinate & Map clusters verified from Supabase rooms + Google Maps redirects
const MAP_CLUSTERS = {
  BLOSSOM_SKYLINE: {
    map: 'https://maps.app.goo.gl/7ULuctS1cwQSUFdW7',
    lat: 26.8627632,
    lng: 81.0385423,
    address: 'Blossom Skyline, Vikalp Khand, Gomti Nagar / Chinhat, Lucknow'
  },
  MADHAV_KUNJ_LULU: {
    map: 'https://maps.app.goo.gl/Fd3KmnT9PLYrRtTX9',
    lat: 26.7928403,
    lng: 80.9878532,
    address: 'Madhav Kunj, Friends Colony, Roberts Lines (Near Lulu Mall & Medanta), Lucknow'
  },
  CELEBRITY_GARDEN: {
    map: 'https://maps.app.goo.gl/Sev89di4cKGBuR289',
    lat: 26.7831001,
    lng: 80.9961014,
    address: 'Celebrity Garden, Golf City Sector B, Behind Lulu Mall / Medanta / Ekana, Lucknow'
  },
  GOMTI_GRAND: {
    map: 'https://maps.app.goo.gl/aX1bimVPmSDapdk67',
    lat: 26.83711,
    lng: 81.01734,
    address: 'Gomti Grand Villa, Geetapuri Colony, Near Lulu & Palassio Mall, Lucknow'
  },
  ROYAL_WHITE: {
    map: 'https://maps.app.goo.gl/oHSaUjbBXr5Qaxc47',
    lat: 26.7595558,
    lng: 80.9230652,
    address: 'Royal White House, Omaxe City, Near Lulu Mall & Shaheed Path, Lucknow'
  },
  VISHESH_KHAND_3: {
    map: 'https://maps.app.goo.gl/hCYdm2zNrfsK7yN78',
    lat: 26.8646526,
    lng: 81.0167618,
    address: '3/64 Vishesh Khand 3, Gomti Nagar, Lucknow'
  }
};

// Master Embedded Knowledge (All 20 Verified Properties)
const STATIC_PROPERTIES = [
  {
    roomId: 'Flat 402',
    name: 'The Tehzeeb Nest',
    type: '3BHK Luxury Flat (Blossom Skyline)',
    area: 'Vikalp Khand, Gomti Nagar',
    cluster: 'vikalp',
    rent: 5200,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_Tehzeeb', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman Commandar', phone: '8467080284' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'Flat_402.pdf',
    pdfTitle: 'The Tehzeeb Nest - 3BHK Blossom Skyline (TUHH).pdf',
    features: '4th Floor, elevator, 3 AC bedrooms, modular kitchen, reserved parking',
    aliases: ['tehzeeb', 'flat 402', '402', 'blossom']
  },
  {
    roomId: 'GOM-101',
    name: 'RedRose Palace',
    type: '3BHK Luxury Flat',
    area: 'Vikalp Khand, Gomti Nagar / Chinhat',
    cluster: 'vikalp',
    rent: 5200,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_RedRose', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman & Shuaib', phone: '8467080284 / 8957725081' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'GOM-101.pdf',
    pdfTitle: 'RedRose Palace - 3BHK Vikalp Khand (TUHH).pdf',
    features: '3 AC bedrooms, living hall, modular kitchen with gas & RO, lift, parking',
    aliases: ['redrose', 'red rose', 'gom-101', 'gom 101', '101']
  },
  {
    roomId: 'GOM-102',
    name: 'Black Beauty',
    type: '3BHK Luxury Flat (Black & Gold Theme)',
    area: 'Vikalp Khand, Gomti Nagar / Chinhat',
    cluster: 'vikalp',
    rent: 5200,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_BlackBeauty', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman & Shuaib', phone: '8467080284 / 8957725081' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'GOM-102.pdf',
    pdfTitle: 'Black Beauty - 3BHK Vikalp Khand (TUHH).pdf',
    features: 'Mood lighting, 3 AC master rooms, modular kitchen, couple friendly',
    aliases: ['black beauty', 'black', 'gom-102', 'gom 102', '102']
  },
  {
    roomId: 'GOM-201',
    name: 'The Dark Blue',
    type: '3BHK Luxury Flat',
    area: 'Vikalp Khand, Gomti Nagar / Chinhat',
    cluster: 'vikalp',
    rent: 5200,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_DarkBlue', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman & Shuaib', phone: '8467080284 / 8957725081' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'GOM-201.pdf',
    pdfTitle: 'The Dark Blue - 3BHK Vikalp Khand (TUHH).pdf',
    features: 'Oceanic blue theme, 3 AC bedrooms, kitchen with gas/fridge, balcony',
    aliases: ['dark blue', 'blue flat', 'gom-201', 'gom 201', '201']
  },
  {
    roomId: 'GOM-202',
    name: 'The Brown',
    type: '3BHK Luxury Flat',
    area: 'Vikalp Khand, Gomti Nagar / Chinhat',
    cluster: 'vikalp',
    rent: 5200,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_Brown', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman & Shuaib', phone: '8467080284 / 8957725081' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'GOM-202.pdf',
    pdfTitle: 'The Brown - 3BHK Vikalp Khand (TUHH).pdf',
    features: 'Earthy wood interiors, 3 AC rooms, high-speed WiFi, lift, parking',
    aliases: ['brown', 'the brown', 'gom-202', 'gom 202', '202']
  },
  {
    roomId: 'GOM-301',
    name: 'The Light Green',
    type: '3BHK Luxury Flat',
    area: 'Vikalp Khand, Gomti Nagar / Chinhat',
    cluster: 'vikalp',
    rent: 5200,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_LightGreen', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman & Shuaib', phone: '8467080284 / 8957725081' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'GOM-301.pdf',
    pdfTitle: 'The Light Green - 3BHK Vikalp Khand (TUHH).pdf',
    features: 'Nature aesthetic, peaceful, 3 AC rooms, kitchen with cookware',
    aliases: ['light green', 'gom-301', 'gom 301', '301']
  },
  {
    roomId: 'GOM-302',
    name: 'The Unique',
    type: '3BHK Luxury Flat',
    area: 'Vikalp Khand, Gomti Nagar / Chinhat',
    cluster: 'vikalp',
    rent: 6300,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_Unique', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman & Shuaib', phone: '8467080284 / 8957725081' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'GOM-302.pdf',
    pdfTitle: 'The Unique - 3BHK Vikalp Khand (TUHH).pdf',
    features: 'Spacious 10-guest flat, premium furnishings, 3 AC rooms, lift',
    aliases: ['the unique', 'unique flat', 'gom-302', 'gom 302', '302']
  },
  {
    roomId: 'GOM-401',
    name: 'The Nawabi Stay',
    type: '3BHK Luxury Flat',
    area: 'Near Max Hospital, Vikalp Khand, Gomti Nagar',
    cluster: 'vikalp',
    rent: 5200,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_Nawabi', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman & Shuaib', phone: '8467080284 / 8957725081' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'GOM-401.pdf',
    pdfTitle: 'The Nawabi Stay - 3BHK Vikalp Khand (TUHH).pdf',
    features: 'Awadhi royal ambiance, 3 AC bedrooms, kitchen, high-speed WiFi',
    aliases: ['nawabi', 'nawabi stay', 'gom-401', 'gom 401', '401']
  },
  {
    roomId: 'GOM-501',
    name: 'Starlight Blue PentHouse',
    type: '4BHK Top-Floor Penthouse',
    area: 'Near Max Hospital, Vikalp Khand, Gomti Nagar',
    cluster: 'vikalp',
    rent: 6900,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_Starlight', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman & Shuaib', phone: '8467080284 / 8957725081' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'GOM-501.pdf',
    pdfTitle: 'Starlight Blue PentHouse - 4BHK Terrace (TUHH).pdf',
    driveUrl: 'https://drive.google.com/file/d/131sOZc5f8K3IOv-NsFTWZMVOfmzVTfkY/view?usp=sharing',
    features: 'Private terrace with city view, 4 AC bedrooms, 10-guest capacity',
    aliases: ['starlight', 'penthouse', 'pent house', 'gom-501', 'gom 501', '501']
  },
  {
    roomId: 'GOM-502',
    name: 'Sukoon Stay',
    type: '3BHK Luxury Flat (Blossom Skyline)',
    area: 'Flat 502, Vikalp Khand, Gomti Nagar',
    cluster: 'vikalp',
    rent: 5200,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_Sukoon', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman & Shuaib', phone: '8467080284 / 8957725081' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'GOM-502.pdf',
    pdfTitle: 'Sukoon Stay - 3BHK Blossom Skyline (TUHH).pdf',
    features: '5th Floor bright flat, 3 AC bedrooms, modular kitchen, lift, parking',
    aliases: ['sukoon', 'sukoon stay', 'gom-502', 'gom 502', '502']
  },
  {
    roomId: 'VIL-103',
    name: 'The Pink House',
    type: '5BR Duplex Villa (2nd & 3rd Floor · Split option: Pink 3 BHK & Whitehouse 2 BHK)',
    area: '3/64 Vishesh Khand 3, Gomti Nagar',
    cluster: 'vishesh',
    rent: 10350,
    maxGuests: 12,
    wifi: { ssid: 'UniqueHaven_PinkHouse', pass: 'Airbnb.in1' },
    caretaker: { name: 'Aniket', phone: '9214246820' },
    ...MAP_CLUSTERS.VISHESH_KHAND_3,
    pdfFile: 'VIL-103.pdf',
    pdfTitle: 'The Pink House - 5BHK Duplex Villa Vishesh Khand (TUHH).pdf',
    features: '5 large AC bedrooms across 2nd & 3rd floor, private terrace. Also bookable separately (direct/offline) in 2 parts: Whitehouse 2 BHK (3rd Floor) & Pink 3 BHK (2nd Floor)',
    aliases: ['pink house', 'vil-103', 'vil 103', 'pink 3bhk', 'whitehouse 2bhk', 'white house 2bhk', 'vishesh khand 2bhk']
  },
  {
    roomId: 'VIL-104',
    name: 'The Green House',
    type: '3BHK Villa 1st Floor',
    area: '3/64 Vishesh Khand 3, Gomti Nagar',
    cluster: 'vishesh',
    rent: 6300,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_GreenHouse', pass: 'Airbnb.in1' },
    caretaker: { name: 'Aniket', phone: '9214246820' },
    ...MAP_CLUSTERS.VISHESH_KHAND_3,
    pdfFile: 'VIL-104.pdf',
    pdfTitle: 'The Green House - 3BHK Villa Vishesh Khand (TUHH).pdf',
    features: 'Serene 1st floor villa, lush green neighborhood, private balcony, modular kitchen',
    aliases: ['green house', 'vil-104', 'vil 104']
  },
  {
    roomId: 'VIL-105',
    name: 'The Yellow House',
    type: '3BHK Ground Floor Villa (Lawn Access)',
    area: '3/64 Vishesh Khand 3, Gomti Nagar',
    cluster: 'vishesh',
    rent: 6300,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_YellowHouse', pass: 'Airbnb.in1' },
    caretaker: { name: 'Aniket', phone: '9214246820' },
    ...MAP_CLUSTERS.VISHESH_KHAND_3,
    pdfFile: 'VIL-105.pdf',
    pdfTitle: 'The Yellow House - 3BHK Ground Villa Vishesh Khand (TUHH).pdf',
    features: 'Ground floor, direct lawn access, zero stairs (senior-citizen & kids friendly)',
    aliases: ['yellow house', 'yellow', 'vil-105', 'vil 105']
  },
  {
    roomId: 'VIL-101',
    name: 'Gomti Grand Villa',
    type: '4BHK Private Estate',
    area: 'Geetapuri Colony near Lulu & Palassio Mall',
    cluster: 'lulu',
    rent: 9200,
    maxGuests: 12,
    wifi: { ssid: 'UniqueHaven_GrandVilla', pass: 'Airbnb.in1' },
    caretaker: { name: 'Aniket (Visheshkhand)', phone: '9214246820' },
    ...MAP_CLUSTERS.GOMTI_GRAND,
    pdfFile: 'VIL-101.pdf',
    pdfTitle: 'Gomti Grand Villa - 4BHK Private Estate (TUHH).pdf',
    features: 'Gated 4BHK private bungalow, private parking for 3 cars, large living hall',
    aliases: ['gomti grand', 'grand villa', 'vil-101', 'vil 101']
  },
  {
    roomId: 'VIL-102',
    name: 'Royal White House',
    type: '6BHK Presidential Estate Villa',
    area: 'Omaxe City near Lulu Mall & Airport Flyover',
    cluster: 'lulu',
    rent: 13800,
    maxGuests: 18,
    wifi: { ssid: 'UniqueHaven_RoyalWhite', pass: 'Airbnb.in1' },
    caretaker: { name: 'Kanchan', phone: '7398004157 / 7307298408' },
    ...MAP_CLUSTERS.ROYAL_WHITE,
    pdfFile: 'VIL-102.pdf',
    pdfTitle: 'Royal White House - 6BHK Presidential Villa (TUHH).pdf',
    features: 'Flagship palatial 6BHK villa, grand classical facade, accommodates up to 18 guests',
    aliases: ['royal white', 'white house', 'royal villa', 'omaxe', 'vil-102', 'vil 102']
  },
  {
    roomId: 'LUL-101',
    name: 'The Luxe Haven',
    type: '1BHK Luxury Flat (Ground Floor)',
    floor: 'Ground Floor',
    area: 'Golf City, 3 mins from Lulu Mall & Medanta Hospital',
    cluster: 'lulu',
    rent: 2650,
    maxGuests: 3,
    wifi: { ssid: 'UniqueHaven_Luxe', pass: 'Airbnb.in1' },
    caretaker: { name: 'Shrwan', phone: '8858034382' },
    ...MAP_CLUSTERS.MADHAV_KUNJ_LULU,
    pdfFile: 'LUL-101.pdf',
    pdfTitle: 'The Luxe Haven - 1BHK Near Lulu Mall (TUHH).pdf',
    features: 'Ground Floor (zero stairs, easy entry), cozy 1BHK, modular kitchen, walk to Lulu Mall, couple friendly',
    aliases: ['luxe haven', 'luxe', '1bhk', '1 bhk', 'lul-101', 'lul 101']
  },
  {
    roomId: 'LUL-402',
    name: 'Celebrity Garden',
    type: '5-Bedroom Luxury Estate with Lawn',
    area: 'Golf City Sector B, Behind Lulu Mall / Medanta / Ekana',
    cluster: 'lulu',
    rent: 11500,
    maxGuests: 15,
    wifi: { ssid: 'UniqueHaven_Celebrity', pass: 'Airbnb.in1' },
    caretaker: { name: 'Sarvan', phone: '8858034382' },
    ...MAP_CLUSTERS.CELEBRITY_GARDEN,
    pdfFile: 'LUL-402.pdf',
    pdfTitle: 'Celebrity Garden - 5BHK Villa with Lawn (TUHH).pdf',
    features: 'Massive 5-bedroom private villa, lush gardens, outdoor sit-out, ample parking',
    aliases: ['celebrity', 'celebrity garden', 'lul-402', 'lul 402']
  },
  {
    roomId: 'VIL-106',
    name: 'Green Forest',
    type: '3BHK Luxury Floor (2nd Floor)',
    area: 'Madhav Kunj, Near Lulu Mall & Shaheed Path',
    cluster: 'lulu',
    rent: 5200,
    maxGuests: 6,
    wifi: { ssid: 'UniqueHaven_GreenForest', pass: 'Airbnb.in1' },
    caretaker: { name: 'Sarvan', phone: '8858034382' },
    ...MAP_CLUSTERS.MADHAV_KUNJ_LULU,
    pdfFile: 'VIL-106.pdf',
    pdfTitle: 'Green Forest - 3BHK Near Lulu Mall (TUHH).pdf',
    features: 'Scenic greenery view, 3 AC bedrooms, kitchen with gas, lift',
    aliases: ['green forest', 'forest', 'vil-106', 'vil 106']
  },
  {
    roomId: 'VIL-107',
    name: 'The Velvet House',
    type: '3BHK Luxury Floor (1st Floor)',
    area: 'Madhav Kunj, Near Lulu Mall & Medanta',
    cluster: 'lulu',
    rent: 5200,
    maxGuests: 6,
    wifi: { ssid: 'UniqueHaven_Velvet', pass: 'Airbnb.in1' },
    caretaker: { name: 'Shrwan / Sarvan', phone: '8858034382' },
    ...MAP_CLUSTERS.MADHAV_KUNJ_LULU,
    pdfFile: 'VIL-107.pdf',
    pdfTitle: 'The Velvet House - 3BHK Near Lulu Mall (TUHH).pdf',
    features: 'Plush velvet decor, 3 AC bedrooms, modular kitchen',
    aliases: ['velvet', 'velvet house', 'vil-107', 'vil 107']
  },
  {
    roomId: 'VIL-108',
    name: 'Pink Paradise Villa',
    type: '3BHK Luxury Floor (3rd Floor)',
    area: 'Madhav Kunj, Near Lulu Mall & Medanta Hospital',
    cluster: 'lulu',
    rent: 5200,
    maxGuests: 6,
    wifi: { ssid: 'UniqueHaven_PinkParadise', pass: 'Airbnb.in1' },
    caretaker: { name: 'Sarvan', phone: '8858034382' },
    ...MAP_CLUSTERS.MADHAV_KUNJ_LULU,
    pdfFile: 'VIL-108.pdf',
    pdfTitle: 'Pink Paradise - 3BHK Near Lulu Mall (TUHH).pdf',
    driveUrl: 'https://drive.google.com/file/d/1DLY90HRpIKU9__lXHibImrjq9mh6UoFD/view?usp=sharing',
    features: 'Top floor with terrace view, 3 AC bedrooms, high-speed WiFi',
    aliases: ['pink paradise', 'paradise', 'vil-108', 'vil 108']
  }
];

// Global FAQs
const GLOBAL_FAQS = [
  {
    topic: 'Check-in & Check-out',
    keywords: ['checkin', 'check in', 'check-in', 'checkout', 'check out', 'check-out', 'timing', 'early checkin', 'early check-in', 'late checkout', 'late check-out', 'kitne baje'],
    answer: 'Standard Check-in is 2:00 PM and Check-out is 11:00 AM. Early check-in / late check-out can be arranged subject to room availability.'
  },
  {
    topic: 'Couple Friendly & ID Policy',
    keywords: ['couple', 'unmarried', 'safe', 'id', 'aadhaar', 'aadhar', 'local', 'rules', 'pan', 'gf', 'girlfriend'],
    answer: 'All TUHH properties are 100% couple-friendly, private, and safe for married & unmarried couples. Valid Govt Photo ID (Aadhaar, Driving Licence, Voter ID, or Passport) is mandatory at check-in (PAN Card not accepted as address ID).'
  },
  {
    topic: 'Kitchen & Cooking',
    keywords: ['kitchen', 'cooking', 'gas', 'ro', 'fridge', 'cookware', 'food', 'bartan', 'khana', 'swiggy', 'zomato'],
    answer: 'Every flat/villa has a private modular kitchen with LPG stove, RO purifier, fridge, kettle & cookware (cooking is complimentary). Swiggy/Zomato/Blinkit deliver directly to the flat.'
  },
  {
    topic: 'Wi-Fi & Power Backup',
    keywords: ['wifi', 'wi-fi', 'internet', 'password', 'speed', 'net', 'power', 'backup', 'inverter'],
    answer: 'High-speed fiber Wi-Fi with power backup in all units. Common Wi-Fi Password: Airbnb.in1'
  },
  {
    topic: 'Direct Booking & Rates',
    keywords: ['discount', 'less', 'kam', 'save', 'rate', 'price', 'kitna', 'charge', 'rent', 'advance', 'payment', 'direct', 'airbnb', 'book'],
    answer: 'Peak wedding (lagan) season ke kaaran sabhi properties CRM ke standard fixed tariff par hi book hoti hain (koi discount nahi hai, bas direct booking par extra Airbnb platform fee nahi lagti). 30%–50% UPI advance se booking lock hoti hai.'
  },
  {
    topic: 'Locations & Distance',
    keywords: ['location', 'distance', 'lulu', 'medanta', 'ekana', 'airport', 'charbagh', 'station', 'kaha', 'address', 'map', 'pin'],
    answer: 'We have properties in two prime Lucknow hubs: (1) Gomti Nagar (Vikalp Khand / Vishesh Khand 3 — near Max Hospital, Cinepolis, Indira Gandhi Pratishthan) and (2) Near Lulu Mall / Medanta / Ekana Stadium (Golf City & Shaheed Path).'
  }
];

function findPropertyMatch(query = '') {
  const q = String(query || '').toLowerCase().trim();
  if (!q) return null;

  // 1. Exact roomId or full name match first (longest match wins to avoid "pink" matching "pink house" vs "pink paradise")
  const candidates = [];
  for (const p of STATIC_PROPERTIES) {
    const tokens = [p.name.toLowerCase(), p.roomId.toLowerCase(), ...(p.aliases || [])];
    for (const tok of tokens) {
      if (tok.length >= 3 && q.includes(tok)) {
        candidates.push({ prop: p, score: tok.length });
      }
    }
  }
  if (candidates.length > 0) {
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0].prop;
  }
  return null;
}

function getPropertyPdfPath(prop) {
  if (!prop || !prop.pdfFile) return null;
  const fullPath = path.join(PDF_DIR, prop.pdfFile);
  return fs.existsSync(fullPath) ? fullPath : null;
}

const FLOOR_MAP = {
  'Flat 402': '4th Floor',
  'GOM-101': '1st Floor',
  'GOM-102': '1st Floor',
  'GOM-201': '2nd Floor',
  'GOM-202': '2nd Floor',
  'GOM-301': '3rd Floor',
  'GOM-302': '3rd Floor',
  'GOM-401': '4th Floor',
  'GOM-501': '5th Floor Penthouse',
  'GOM-502': '5th Floor',
  'LUL-101': 'Ground Floor',
  'LUL-402': '4th Floor',
  'VIL-101': 'Full Independent Estate Villa',
  'VIL-102': 'Full Independent Estate Villa',
  'VIL-103': '2nd & 3rd Floor Duplex',
  'VIL-104': '1st Floor',
  'VIL-105': 'Ground Floor',
  'VIL-106': '2nd Floor',
  'VIL-107': '1st Floor',
  'VIL-108': '3rd Floor'
};

function getPropertyDirectoryText(liveRooms = null) {
  const list = (Array.isArray(liveRooms) && liveRooms.length > 0) ? liveRooms : STATIC_PROPERTIES;
  return list.map(p =>
    `${p.roomId} | ${p.name} | ${p.type} | Floor: ${p.floor || FLOOR_MAP[p.roomId] || 'Standard'} | ${p.area} | ₹${Number(p.rent || 0).toLocaleString('en-IN')}/night | Max ${p.maxGuests || 6} guests | Caretaker: ${p.caretaker?.name || 'Host Desk'} (${p.caretaker?.phone || '9194109911'}) | Wi-Fi: ${p.wifi?.ssid || 'UniqueHaven'} / ${p.wifi?.pass || 'Airbnb.in1'} | PDF: ${p.pdfFile}`
  ).join('\n');
}

function getRelevantContext(userQuery = '', liveRooms = null) {
  const q = String(userQuery || '').toLowerCase().trim();
  const contextChunks = [];
  const pool = (Array.isArray(liveRooms) && liveRooms.length > 0) ? liveRooms : STATIC_PROPERTIES;

  const baseMatch = findPropertyMatch(q);
  const matchedProp = baseMatch
    ? (pool.find(p => String(p.roomId).toLowerCase() === String(baseMatch.roomId).toLowerCase()) || baseMatch)
    : null;
  if (matchedProp) {
    const fl = matchedProp.floor || FLOOR_MAP[matchedProp.roomId] || 'Standard';
    contextChunks.push(
      `[PROPERTY DETAILS: ${matchedProp.name} (${matchedProp.roomId})]\n` +
      `• Type: ${matchedProp.type} | Floor: ${fl} | Max Capacity: ${matchedProp.maxGuests} guests\n` +
      `• Address: ${matchedProp.address}\n` +
      `• Map Link: ${matchedProp.map} (Lat: ${matchedProp.lat}, Lng: ${matchedProp.lng})\n` +
      `• Standard CRM Tariff: ₹${Number(matchedProp.rent || 0).toLocaleString('en-IN')}/night (Fixed rate, no extra platform fee)\n` +
      `• Wi-Fi: "${matchedProp.wifi.ssid}" | Password: "${matchedProp.wifi.pass}"\n` +
      `• Caretaker: ${matchedProp.caretaker.name} (${matchedProp.caretaker.phone})\n` +
      `• Highlights: ${matchedProp.features}`
    );
  } else if (/madhav\s*kunj|friends\s*colony|lulu|medanta|golf\s*city|ekana|celebrity/.test(q)) {
    const mk = pool.filter(p => p.cluster === 'lulu' && p.roomId !== 'VIL-102');
    contextChunks.push(
      `[CLUSTER: MADHAV KUNJ / LULU MALL / GOLF CITY]\n` +
      mk.map(p => `• ${p.roomId} | ${p.name} (${p.type}) — ₹${Number(p.rent || 0).toLocaleString('en-IN')}/night`).join('\n') +
      `\n• Verified Caretaker: Shrwan / Sarvan (+91 88580 34382)`
    );
  } else if (/2\s*bhk|2bhk|white\s*house|pink\s*3\s*bhk|two\s*bhk/i.test(q)) {
    contextChunks.push(
      `[2BHK / SPLIT FLOOR OPTION IN VISHESH KHAND 3, GOMTI NAGAR]:\n` +
      `• YES! At 3/64 Vishesh Khand 3, Gomti Nagar, "The Pink House (VIL-103)" spans 2 floors and can ALSO be booked directly (offline booking) as a 2BHK:\n` +
      `  1) Whitehouse 2 BHK (3rd Floor part of The Pink House, VIL-103)\n` +
      `  2) Pink 3 BHK (2nd Floor part of The Pink House, VIL-103)\n` +
      `  (Or full 5BR Duplex when booked together @ ₹10,350/night).\n` +
      `• Verified Caretaker: Aniket (+91 92142 46820). Share direct booking helpline (+91 94500 55554 / +91 82996 00709 / +91 9194109911) or offer The Pink House (VIL-103) PDF.`
    );
  } else if (/vishesh\s*khand|visheshkhand/.test(q)) {
    const vk = pool.filter(p => p.cluster === 'vishesh');
    contextChunks.push(
      `[CLUSTER: VISHESH KHAND 3, GOMTI NAGAR]:\n` +
      vk.map(p => `• ${p.roomId} | ${p.name} (${p.type}) — ₹${Number(p.rent || 0).toLocaleString('en-IN')}/night`).join('\n') +
      `\n• Verified Caretaker: Aniket (+91 92142 46820)\n` +
      `• Split Option Note: VIL-103 The Pink House also offers an offline 2BHK unit ("Whitehouse 2 BHK" — 3rd Floor) and a "Pink 3 BHK" (2nd Floor).`
    );
  } else if (/vikalp\s*khand|blossom|chinhat/.test(q)) {
    const bk = pool.filter(p => p.cluster === 'vikalp');
    contextChunks.push(
      `[CLUSTER: CHINHAT / VIKALP KHAND / BLOSSOM SKYLINE, GOMTI NAGAR]:\n` +
      bk.map(p => `• ${p.roomId} | ${p.name} (${p.type}) — ₹${Number(p.rent || 0).toLocaleString('en-IN')}/night`).join('\n') +
      `\n• Verified Caretakers: Arman Commandar (+91 84670 80284) & Shuaib (+91 89577 25081)`
    );
  }

  if (/\b(caretaker|care\s*taker|guard|chabi|keeper|staff|bhaiya)\b/i.test(q)) {
    contextChunks.push(
      `[VERIFIED CLUSTER CARETAKERS]:\n` +
      `• Chinhat / Vikalp Khand / Blossom Skyline (Flat 402, GOM-101..GOM-502): Arman Commandar (+91 84670 80284) & Shuaib (+91 89577 25081)\n` +
      `• Vishesh Khand 3 (Pink House, Green House, Yellow House) & Gomti Grand Villa (VIL-101): Aniket (+91 92142 46820)\n` +
      `• Madhav Kunj, Golf City, Luxe Haven & Celebrity Garden (VIL-106, VIL-107, VIL-108, LUL-101, LUL-402): Shrwan / Sarvan (+91 88580 34382)\n` +
      `• Royal White House (VIL-102): Kanchan (+91 73980 04157 / +91 73072 98408)`
    );
  }

  for (const faq of GLOBAL_FAQS) {
    if (faq.keywords.some(k => q.includes(k))) {
      contextChunks.push(`[POLICY - ${faq.topic.toUpperCase()}]: ${faq.answer}`);
    }
  }

  if (contextChunks.length === 0) {
    contextChunks.push(
      `[GENERAL OVERVIEW]: The Unique Haven Homes manages 20 luxury homestays & private villas in Lucknow (Gomti Nagar: Vikalp Khand / Vishesh Khand, and Near Lulu Mall / Medanta / Ekana). Standard Check-in 2:00 PM, Check-out 11:00 AM. 100% Couple-Friendly, High-Speed WiFi (Airbnb.in1), Modular Kitchens, Free Parking.`
    );
  }

  return contextChunks.join('\n\n');
}

module.exports = {
  STATIC_PROPERTIES,
  GLOBAL_FAQS,
  MAP_CLUSTERS,
  PDF_DIR,
  findPropertyMatch,
  getPropertyPdfPath,
  getPropertyDirectoryText,
  getRelevantContext
};
