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
    address: 'Blossom Skyline, Vikalp Khand, Gomti Nagar / Malhaur, Lucknow 226010 (0.9 km Kathauta Lake, 1.0 km Malhaur Station, 1.7 km Amity Univ, 2.0 km Max Hospital)'
  },
  MADHAV_KUNJ_LULU: {
    map: 'https://maps.app.goo.gl/Fd3KmnT9PLYrRtTX9',
    lat: 26.7928403,
    lng: 80.9878532,
    address: 'Madhav Kunj, D-137, Friends Colony, Roberts Lines, Lucknow 226002 (1.0 km Lulu Mall, 1.7 km Medanta Hospital, 3.0 km Phoenix Palassio)'
  },
  CELEBRITY_GARDEN: {
    map: 'https://maps.app.goo.gl/Sev89di4cKGBuR289',
    lat: 26.7831001,
    lng: 80.9961014,
    address: 'Celebrity Garden, Sector C, Bagiamau, Sushant Golf City, Lucknow 226030 (0.4 km Lulu Mall, 1.2 km Medanta Hospital, 3.7 km Ekana Stadium)'
  },
  GOMTI_GRAND: {
    map: 'https://maps.app.goo.gl/aX1bimVPmSDapdk67',
    lat: 26.83711,
    lng: 81.01734,
    address: 'Gomti Grand Villa, Geetapuri Colony, Khargapur, Gomti Nagar Extension, Lucknow 226010 (1.5 km Sahara Hospital, 2.7 km Ekana Stadium, 3.2 km Phoenix Palassio)'
  },
  ROYAL_WHITE: {
    map: 'https://maps.app.goo.gl/oHSaUjbBXr5Qaxc47',
    lat: 26.7595558,
    lng: 80.9230652,
    address: 'Royal White House, Omaxe City, Shaheed Path, Lucknow 226025 (1.0 km BBAU University, 1.8 km SGPGI Hospital, 3.0 km CCS Airport)'
  },
  VISHESH_KHAND_3: {
    map: 'https://maps.app.goo.gl/hCYdm2zNrfsK7yN78',
    lat: 26.8646526,
    lng: 81.0167618,
    address: '3/64 Vishesh Khand 3, Gomti Nagar, Lucknow 226010 (0.6 km Rishi & Divine Heart Hospital, 0.7 km Cinepolis / Vibhuti Khand, 1.7 km Max/Sahara Hospital, 2.2 km Gomti Nagar Stn)'
  },
  INDIRA_NAGAR: {
    map: 'https://maps.app.goo.gl/jiwfK6EhCcsSQaUz6',
    lat: 26.876662,
    lng: 80.9820504,
    address: 'B-1023 Indira Nagar Opposite Gurukul Academy, Near Bhoothnath Market & Metro (0.5 km), Shekhar Hospital (0.4 km), Lucknow 226016'
  }
};

// Master Embedded Knowledge (All 20 Verified Properties — matched with Official Brochure PDFs & CRM)
const STATIC_PROPERTIES = [
  {
    roomId: 'Flat 402',
    name: 'The Tehzeeb Nest',
    type: '3BHK Luxury Flat · 4 Beds (Blossom Skyline)',
    bedrooms: 3,
    beds: 4,
    baths: 3,
    floor: '4th Floor',
    area: 'Vikalp Khand, Gomti Nagar',
    cluster: 'vikalp',
    rent: 6240,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_Tehzeeb', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman Commandar', phone: '8467080284' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'Flat_402.pdf',
    pdfTitle: 'The Tehzeeb Nest - 3 BHK 4 Beds (Blossom Skyline, Vikalp Khand).pdf',
    features: '3BHK (3 AC bedrooms), 4 beds (3 King Beds + 1 Living Sofa Bed), 3 attached baths, 4th floor with lift, modular kitchen, reserved parking',
    aliases: ['tehzeeb', 'flat 402', '402', 'gom-402', 'blossom']
  },
  {
    roomId: 'GOM-101',
    name: 'RedRose Palace',
    type: '3BHK Luxury Flat · 4 Beds',
    bedrooms: 3,
    beds: 4,
    baths: 3,
    floor: '1st Floor',
    area: 'Vikalp Khand, Gomti Nagar / Chinhat',
    cluster: 'vikalp',
    rent: 6240,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_RedRose', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman & Shuaib', phone: '8467080284 / 8957725081' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'GOM-101.pdf',
    pdfTitle: 'RedRose Palace - 3 BHK 4 Beds (Vikalp Khand, Gomti Nagar).pdf',
    features: '3BHK (3 AC bedrooms), 4 beds (3 King Beds + 1 Living Bed), 3 attached baths, modular kitchen with gas & RO, lift, parking',
    aliases: ['redrose', 'red rose', 'gom-101', 'gom 101', '101']
  },
  {
    roomId: 'GOM-102',
    name: 'Black Beauty',
    type: '3BHK Luxury Flat · 4 Beds (Black & Gold Theme)',
    bedrooms: 3,
    beds: 4,
    baths: 3,
    floor: '1st Floor',
    area: 'Vikalp Khand, Gomti Nagar / Chinhat',
    cluster: 'vikalp',
    rent: 6240,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_BlackBeauty', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman & Shuaib', phone: '8467080284 / 8957725081' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'GOM-102.pdf',
    pdfTitle: 'Black Beauty - 3 BHK 4 Beds (Vikalp Khand, Gomti Nagar).pdf',
    features: 'Mood lighting, 3BHK (3 AC bedrooms), 4 beds (3 King Beds + 1 Living Bed), 3 attached baths, modular kitchen, couple friendly',
    aliases: ['black beauty', 'black', 'gom-102', 'gom 102', '102']
  },
  {
    roomId: 'GOM-201',
    name: 'The Dark Blue',
    type: '3BHK Luxury Flat · 4 Beds',
    bedrooms: 3,
    beds: 4,
    baths: 3,
    floor: '2nd Floor',
    area: 'Vikalp Khand, Gomti Nagar / Chinhat',
    cluster: 'vikalp',
    rent: 6240,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_DarkBlue', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman & Shuaib', phone: '8467080284 / 8957725081' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'GOM-201.pdf',
    pdfTitle: 'The Dark Blue - 3 BHK 4 Beds (Vikalp Khand, Gomti Nagar).pdf',
    features: 'Oceanic blue theme, 3BHK (3 AC bedrooms), 4 beds (3 King Beds + 1 Living Bed), 3 attached baths, kitchen with gas/fridge, balcony',
    aliases: ['dark blue', 'blue flat', 'gom-201', 'gom 201', '201']
  },
  {
    roomId: 'GOM-202',
    name: 'The Brown',
    type: '3BHK Luxury Flat · 4 Beds',
    bedrooms: 3,
    beds: 4,
    baths: 3,
    floor: '2nd Floor',
    area: 'Vikalp Khand, Gomti Nagar / Chinhat',
    cluster: 'vikalp',
    rent: 6240,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_Brown', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman & Shuaib', phone: '8467080284 / 8957725081' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'GOM-202.pdf',
    pdfTitle: 'The Brown - 3 BHK 4 Beds (Vikalp Khand, Gomti Nagar).pdf',
    features: 'Earthy wood interiors, 3BHK (3 AC bedrooms), 4 beds (3 King Beds + 1 Living Bed), 3 attached baths, high-speed WiFi, lift, parking',
    aliases: ['brown', 'the brown', 'gom-202', 'gom 202', '202']
  },
  {
    roomId: 'GOM-301',
    name: 'The Light Green',
    type: '3BHK Luxury Flat · 4 Beds',
    bedrooms: 3,
    beds: 4,
    baths: 3,
    floor: '3rd Floor',
    area: 'Vikalp Khand, Gomti Nagar / Chinhat',
    cluster: 'vikalp',
    rent: 6240,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_LightGreen', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman & Shuaib', phone: '8467080284 / 8957725081' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'GOM-301.pdf',
    pdfTitle: 'The Light Green - 3 BHK 4 Beds (Vikalp Khand, Gomti Nagar).pdf',
    features: 'Nature aesthetic, peaceful, 3BHK (3 AC bedrooms), 4 beds (3 King Beds + 1 Living Bed), 3 attached baths, kitchen with cookware',
    aliases: ['light green', 'gom-301', 'gom 301', '301']
  },
  {
    roomId: 'GOM-302',
    name: 'The Unique',
    type: '3BHK Luxury Flat · 4 Beds',
    bedrooms: 3,
    beds: 4,
    baths: 3,
    floor: '3rd Floor',
    area: 'Vikalp Khand, Gomti Nagar / Chinhat',
    cluster: 'vikalp',
    rent: 7560,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_Unique', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman & Shuaib', phone: '8467080284 / 8957725081' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'GOM-302.pdf',
    pdfTitle: 'The Unique - 3 BHK 4 Beds (Vikalp Khand, Gomti Nagar).pdf',
    features: 'Spacious 10-guest flat, premium furnishings, 3BHK (3 AC bedrooms), 4 beds (3 King Beds + 1 Living Bed), 3 attached baths, lift',
    aliases: ['the unique', 'unique flat', 'gom-302', 'gom 302', '302']
  },
  {
    roomId: 'GOM-401',
    name: 'The Nawabi Stay',
    type: '3BHK Luxury Flat · 4 Beds',
    bedrooms: 3,
    beds: 4,
    baths: 3,
    floor: '4th Floor',
    area: 'Near Max Hospital, Vikalp Khand, Gomti Nagar',
    cluster: 'vikalp',
    rent: 6240,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_Nawabi', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman & Shuaib', phone: '8467080284 / 8957725081' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'GOM-401.pdf',
    pdfTitle: 'The Nawabi Stay - 3 BHK 4 Beds (Vikalp Khand, Gomti Nagar).pdf',
    features: 'Awadhi royal ambiance, 3BHK (3 AC bedrooms), 4 beds (3 King Beds + 1 Living Bed), 3 attached baths, kitchen, high-speed WiFi',
    aliases: ['nawabi', 'nawabi stay', 'gom-401', 'gom 401', '401']
  },
  {
    roomId: 'GOM-501',
    name: 'Starlight Blue PentHouse',
    type: '3BHK Top-Floor Penthouse · 4 Beds',
    bedrooms: 3,
    beds: 4,
    baths: 3,
    floor: '5th Floor Penthouse',
    area: 'Near Max Hospital, Vikalp Khand, Gomti Nagar',
    cluster: 'vikalp',
    rent: 8280,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_Starlight', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman & Shuaib', phone: '8467080284 / 8957725081' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'GOM-501.pdf',
    pdfTitle: 'Starlight Blue PentHouse - 3BHK 4 Beds Terrace (TUHH).pdf',
    driveUrl: 'https://drive.google.com/file/d/1hudab7b7hzxyHbY8orrFQxMCHe1qeqyg/view?usp=sharing',
    features: '3BHK Top-Floor Penthouse (3 AC bedrooms, 4 Beds: 3 King Beds + 1 Lounge Bed, 3 attached baths), private open terrace with city skyline view, max 10 guests',
    aliases: ['starlight', 'penthouse', 'pent house', 'gom-501', 'gom 501', '501']
  },
  {
    roomId: 'GOM-502',
    name: 'Sukoon Stay',
    type: '3BHK Luxury Flat · 4 Beds (Blossom Skyline)',
    bedrooms: 3,
    beds: 4,
    baths: 3,
    floor: '5th Floor',
    area: 'Flat 502, Vikalp Khand, Gomti Nagar',
    cluster: 'vikalp',
    rent: 6240,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_Sukoon', pass: 'Airbnb.in1' },
    caretaker: { name: 'Arman & Shuaib', phone: '8467080284 / 8957725081' },
    ...MAP_CLUSTERS.BLOSSOM_SKYLINE,
    pdfFile: 'GOM-502.pdf',
    pdfTitle: 'Sukoon Stay - 3 BHK 4 Beds (Blossom Skyline, Vikalp Khand).pdf',
    features: '5th Floor bright flat, 3BHK (3 AC bedrooms), 4 beds (3 King Beds + 1 Living Sofa Bed), 3 attached baths, modular kitchen, lift, parking',
    aliases: ['sukoon', 'sukoon stay', 'gom-502', 'gom 502', '502']
  },
  {
    roomId: 'VIL-103',
    name: 'The Pink House',
    type: '5BHK Duplex Villa · 6 Beds (Split: Pink 3BHK & Whitehouse 2BHK)',
    bedrooms: 5,
    beds: 6,
    baths: 5,
    floor: '2nd & 3rd Floor Duplex',
    area: '3/64 Vishesh Khand 3, Gomti Nagar',
    cluster: 'vishesh',
    rent: 12420,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_PinkHouse', pass: 'Airbnb.in1' },
    caretaker: { name: 'Aniket', phone: '9214246820' },
    ...MAP_CLUSTERS.VISHESH_KHAND_3,
    pdfFile: 'VIL-103.pdf',
    pdfTitle: 'The Pink House - 5 BHK 6 Beds (Vishesh Khand 3, Gomti Nagar).pdf',
    features: '5BHK Duplex Villa (5 AC bedrooms, 6 beds total, 5 attached baths) across 2nd & 3rd floor, private terrace. Also bookable separately (direct/offline) in 2 parts: Whitehouse 2 BHK (3rd Floor) & Pink 3 BHK (2nd Floor)',
    aliases: ['pink house', 'vil-103', 'vil 103', 'pink 3bhk', 'whitehouse 2bhk', 'white house 2bhk', 'vishesh khand 2bhk']
  },
  {
    roomId: 'VIL-104',
    name: 'The Green House',
    type: '3BHK Villa (1st Floor) · 4 Beds',
    bedrooms: 3,
    beds: 4,
    baths: 3,
    floor: '1st Floor',
    area: '3/64 Vishesh Khand 3, Gomti Nagar',
    cluster: 'vishesh',
    rent: 7560,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_GreenHouse', pass: 'Airbnb.in1' },
    caretaker: { name: 'Aniket', phone: '9214246820' },
    ...MAP_CLUSTERS.VISHESH_KHAND_3,
    pdfFile: 'VIL-104.pdf',
    pdfTitle: 'The Green House - 3 BHK 4 Beds (Vishesh Khand 3, Gomti Nagar).pdf',
    features: 'Serene 1st floor villa, 3BHK (3 AC bedrooms), 4 beds (3 King Beds + 1 Living Bed), 3 attached baths, private balcony, modular kitchen',
    aliases: ['green house', 'vil-104', 'vil 104']
  },
  {
    roomId: 'VIL-105',
    name: 'The Yellow House',
    type: '3BHK Ground Floor Villa · 4 Beds (Lawn Access)',
    bedrooms: 3,
    beds: 4,
    baths: 3,
    floor: 'Ground Floor',
    area: '3/64 Vishesh Khand 3, Gomti Nagar',
    cluster: 'vishesh',
    rent: 7560,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_YellowHouse', pass: 'Airbnb.in1' },
    caretaker: { name: 'Aniket', phone: '9214246820' },
    ...MAP_CLUSTERS.VISHESH_KHAND_3,
    pdfFile: 'VIL-105.pdf',
    pdfTitle: 'The Yellow House - 3 BHK 4 Beds (Vishesh Khand 3, Gomti Nagar).pdf',
    features: 'Ground floor, 3BHK (3 AC bedrooms), 4 beds (3 King Beds + 1 Living Bed), 3 attached baths, direct lawn access, zero stairs (senior-citizen & kids friendly)',
    aliases: ['yellow house', 'yellow', 'vil-105', 'vil 105']
  },
  {
    roomId: 'VIL-101',
    name: 'Gomti Grand Villa',
    type: '4BHK Private Estate Villa · 5 Beds',
    bedrooms: 4,
    beds: 5,
    baths: 4,
    floor: 'Full Independent Estate Villa',
    area: 'Geetapuri Colony, Khargapur, Gomti Nagar Extension (Near Sahara Hospital & Ekana)',
    cluster: 'lulu',
    rent: 15360,
    maxGuests: 10,
    wifi: { ssid: 'UniqueHaven_GrandVilla', pass: 'Airbnb.in1' },
    caretaker: { name: 'Aniket (Visheshkhand)', phone: '9214246820' },
    ...MAP_CLUSTERS.GOMTI_GRAND,
    pdfFile: 'VIL-101.pdf',
    pdfTitle: 'Gomti Grand Villa - 4 BHK 5 Beds Villa (Khargapur, Gomti Nagar Ext.).pdf',
    features: 'Gated 4BHK private bungalow in Khargapur (4 AC bedrooms, 5 beds: 4 King + 1 Extra Bed, 4 attached baths), 1.5 km Sahara Hospital, 2.7 km Ekana Stadium, 3.2 km Phoenix Palassio Mall, 3-car parking',
    aliases: ['gomti grand', 'grand villa', 'khargapur', 'geetapuri', 'ekana', 'palassio', 'vil-101', 'vil 101']
  },
  {
    roomId: 'VIL-102',
    name: 'Royal White House',
    type: '6BHK Royal Estate Villa · 6 Bedrooms',
    bedrooms: 6,
    beds: 6,
    baths: 6,
    floor: 'Full Independent Estate Villa',
    area: 'Omaxe City, Shaheed Path (1.0 km BBAU, 1.8 km SGPGI, 3.0 km CCS Airport)',
    cluster: 'lulu',
    rent: 16560,
    maxGuests: 18,
    wifi: { ssid: 'UniqueHaven_RoyalWhite', pass: 'Airbnb.in1' },
    caretaker: { name: 'Kanchan', phone: '7398004157 / 7307298408' },
    ...MAP_CLUSTERS.ROYAL_WHITE,
    pdfFile: 'VIL-102.pdf',
    pdfTitle: 'Royal White House - 6 BHK Royal Villa (Omaxe City, Near SGPGI & Airport).pdf',
    features: 'Flagship palatial 6BHK villa (6 AC bedrooms, attached baths), private lawn up to 18 guests, 1.0 km BBAU University, 1.8 km SGPGI Hospital, 3.0 km CCS Airport',
    aliases: ['royal white', 'white house', 'royal villa', 'omaxe', 'sgpgi', 'pgi', 'bbau', 'airport', 'vil-102', 'vil 102']
  },
  {
    roomId: 'LUL-101',
    name: 'The Luxe Haven',
    type: '1BHK Luxury Flat (Ground Floor) · 2 Beds',
    bedrooms: 1,
    beds: 2,
    baths: 1,
    floor: 'Ground Floor',
    area: 'Golf City, 3 mins from Lulu Mall & Medanta Hospital',
    cluster: 'lulu',
    rent: 3180,
    maxGuests: 3,
    wifi: { ssid: 'UniqueHaven_Luxe', pass: 'Airbnb.in1' },
    caretaker: { name: 'Shrwan', phone: '8858034382' },
    ...MAP_CLUSTERS.MADHAV_KUNJ_LULU,
    pdfFile: 'LUL-101.pdf',
    pdfTitle: 'The Luxe Haven - 1 BHK 2 Beds (Near Lulu Mall, Golf City).pdf',
    features: 'Ground Floor (zero stairs, easy entry), cozy 1BHK with 2 Beds (1 Queen Bed + 1 Sofa-Bed), 1 bath, modular kitchen, walk to Lulu Mall, couple friendly',
    aliases: ['luxe haven', 'luxe', '1bhk', '1 bhk', 'lul-101', 'lul 101']
  },
  {
    roomId: 'LUL-402',
    name: 'Celebrity Garden',
    type: '4BHK Luxury Flat with Lawn · 5 Beds',
    bedrooms: 4,
    beds: 5,
    baths: 4,
    floor: '4th Floor',
    area: 'Golf City Sector B, Behind Lulu Mall / Medanta / Ekana',
    cluster: 'lulu',
    rent: 13800,
    maxGuests: 8,
    wifi: { ssid: 'UniqueHaven_Celebrity', pass: 'Airbnb.in1' },
    caretaker: { name: 'Sarvan', phone: '8858034382' },
    ...MAP_CLUSTERS.CELEBRITY_GARDEN,
    pdfFile: 'LUL-402.pdf',
    pdfTitle: 'Celebrity Garden - 4 BHK 5 Beds with Lawn (Near Lulu Mall, Shaheed Path).pdf',
    features: '4BHK Grand Luxury Flat with Private Lawn (4 AC bedrooms, 5 beds total: 4 King + 1 Lounge Bed, 4 attached baths), outdoor sit-out, ample parking',
    aliases: ['celebrity', 'celebrity garden', 'lul-402', 'lul 402']
  },
  {
    roomId: 'VIL-106',
    name: 'Green Forest',
    type: '3BHK Luxury Floor (2nd Floor) · 3 Beds',
    bedrooms: 3,
    beds: 3,
    baths: 3,
    floor: '2nd Floor',
    area: 'Madhav Kunj, Near Lulu Mall & Shaheed Path',
    cluster: 'lulu',
    rent: 6240,
    maxGuests: 6,
    wifi: { ssid: 'UniqueHaven_GreenForest', pass: 'Airbnb.in1' },
    caretaker: { name: 'Sarvan', phone: '8858034382' },
    ...MAP_CLUSTERS.MADHAV_KUNJ_LULU,
    pdfFile: 'VIL-106.pdf',
    pdfTitle: 'Green Forest - 3 BHK 3 Beds Villa (Madhav Kunj, Near Lulu Mall).pdf',
    features: 'Scenic greenery view, 3BHK (3 AC bedrooms, 3 King Beds, 3 attached baths), 2nd Floor, kitchen with gas, lift',
    aliases: ['green forest', 'forest', 'vil-106', 'vil 106']
  },
  {
    roomId: 'VIL-107',
    name: 'The Velvet House',
    type: '3BHK Luxury Floor (1st Floor) · 3 Beds',
    bedrooms: 3,
    beds: 3,
    baths: 3,
    floor: '1st Floor',
    area: 'Madhav Kunj, Near Lulu Mall & Medanta',
    cluster: 'lulu',
    rent: 6240,
    maxGuests: 5,
    wifi: { ssid: 'UniqueHaven_Velvet', pass: 'Airbnb.in1' },
    caretaker: { name: 'Shrwan / Sarvan', phone: '8858034382' },
    ...MAP_CLUSTERS.MADHAV_KUNJ_LULU,
    pdfFile: 'VIL-107.pdf',
    pdfTitle: 'The Velvet House - 3 BHK 3 Beds Villa (Madhav Kunj, Near Lulu Mall).pdf',
    features: 'Plush velvet decor, 3BHK (3 AC bedrooms, 3 King Beds, 3 attached baths), 1st Floor, modular kitchen',
    aliases: ['velvet', 'velvet house', 'vil-107', 'vil 107']
  },
  {
    roomId: 'VIL-108',
    name: 'Pink Paradise Villa',
    type: '3BHK Luxury Floor (3rd Floor) · 3 Beds',
    bedrooms: 3,
    beds: 3,
    baths: 3,
    floor: '3rd Floor',
    area: 'Madhav Kunj, Near Lulu Mall & Medanta Hospital',
    cluster: 'lulu',
    rent: 6240,
    maxGuests: 6,
    wifi: { ssid: 'UniqueHaven_PinkParadise', pass: 'Airbnb.in1' },
    caretaker: { name: 'Sarvan', phone: '8858034382' },
    ...MAP_CLUSTERS.MADHAV_KUNJ_LULU,
    pdfFile: 'VIL-108.pdf',
    pdfTitle: 'Pink Paradise - 3 BHK 3 Beds Villa (Madhav Kunj, Near Lulu Mall).pdf',
    driveUrl: 'https://drive.google.com/file/d/1DLY90HRpIKU9__lXHibImrjq9mh6UoFD/view?usp=sharing',
    features: 'Top floor with terrace view, 3BHK (3 AC bedrooms, 3 King Beds, 3 attached baths), 3rd Floor, high-speed WiFi',
    aliases: ['pink paradise', 'paradise', 'vil-108', 'vil 108']
  },
  {
    roomId: 'VIL-110',
    name: 'The Spacious Royal Villa',
    type: '3BHK Independent Villa · 3 Beds',
    bedrooms: 3,
    beds: 3,
    baths: 3,
    floor: 'Full Independent Estate Villa',
    area: 'B-1023 Indira Nagar (Opp. Gurukul Academy, Near Bhoothnath Market)',
    cluster: 'indira',
    rent: 7800,
    maxGuests: 10,
    wifi: { ssid: 'Airtel_TheSpaciousRoyalVilla', pass: 'Airbnb.in1' },
    caretaker: { name: 'Aniket', phone: '9214246820' },
    ...MAP_CLUSTERS.INDIRA_NAGAR,
    pdfFile: 'VIL-110.pdf',
    pdfTitle: 'The Spacious Royal Villa - 3 BHK Villa (B-1023 Indira Nagar, Bhoothnath).pdf',
    driveUrl: 'https://drive.google.com/file/d/13M4p7MC0sfJkVfI_XW45hx2FdM4cntxn/view?usp=sharing',
    features: 'Expansive 3BHK independent luxury villa in B-Block Indira Nagar opposite Gurukul Academy & 2 min from Bhoothnath Metro/Market, private lawn, 3 AC bedrooms, 3 baths, free parking, up to 10 guests',
    aliases: ['spacious royal villa', 'spacious villa', 'the spacious royal villa', 'indira nagar', 'bhoothnath', 'bhootnath', 'munshipulia', 'munshipullia', 'munshi pulia', 'polytechnic', 'lekhraj', 'gurukul', 'vil-110', 'vil 110']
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
    topic: 'Wi-Fi, Geyser & Power Backup',
    keywords: ['wifi', 'wi-fi', 'internet', 'password', 'speed', 'net', 'power', 'backup', 'inverter'],
    answer: 'High-speed fiber Wi-Fi with power backup in all units. Common Wi-Fi Password: Airbnb.in1'
  },
  {
    topic: 'Geyser & Hot Water (ASK-ONLY)',
    keywords: ['geyser', 'gizer', 'gyser', 'hot water', 'garam pani', 'gram pani', 'warm water', 'water heater', 'heater'],
    answer: 'ANSWER ONLY WHEN GUEST ASKS ABOUT GEYSER/HOT WATER: Har property me maximum 2 rooms/bathrooms me hi geyser installed hai ji (sabhi rooms me nahi). Keep reply to 1 short casual line and never mention geyser unasked.'
  },
  {
    topic: 'Direct Booking, Extra Guests, Security Deposit & Negotiation',
    keywords: ['discount', 'less', 'kam', 'save', 'rate', 'price', 'kitna', 'charge', 'rent', 'advance', 'payment', 'direct', 'airbnb', 'book', 'negotiate', 'negotiation', 'bargain', 'extra guest', 'security', 'deposit', 'caution'],
    answer: '1BHK flat (The Luxe Haven) me base rate 2 guests tak same hai aur uske baad ₹700/guest/night extra lagta hai; baaki 2/3/4/5/6BHK flats aur villas me 6 guests tak rate same hai aur 6 ke baad ₹700/guest/night (seasonal dates par custom extra guest rate lag sakta hai). Refundable Security Deposit: ₹2,000 normal stay ke liye / ₹5,000 celebration ya party ke liye. Agar rate negotiation ya discount ki baat ho toh Owner Mr. Firoz Khan (+91 82996 00709) ka number share karein.'
  },
  {
    topic: 'Drinks, Smoking & Music House Etiquette',
    keywords: ['drink', 'alcohol', 'liquor', 'beer', 'wine', 'smoke', 'smoking', 'cigarette', 'hookah', 'music', 'speaker', 'dj', 'sound', 'party', 'gathering', 'loud'],
    answer: 'Private stay me responsible drinking aur smoking allowed hai (ashtray & coaster use karein, sofa/bedding par stain ya burn damage hone par security deposit se charge katega). Vikalp Khand aur residential properties me 11:00 PM tak moderate music allowed hai, raat 11:00 PM ke baad sirf slow indoor volume hi chalega — loud speakers ya shor-sharaba allow nahi hai.'
  },
  {
    topic: 'Locations & Distance',
    keywords: ['location', 'distance', 'lulu', 'medanta', 'ekana', 'airport', 'charbagh', 'station', 'kaha', 'address', 'map', 'pin', 'indira', 'bhoothnath', 'bhootnath', 'sgpgi', 'pgi', 'bbau', 'amity', 'malhaur', 'sahara', 'palassio'],
    answer: 'We manage 21 stays across 7 verified Lucknow hubs: (1) Vikalp Khand / Blossom Skyline (0.9 km Kathauta Lake, 1.0 km Malhaur Stn, 1.7 km Amity Univ, 2.0 km Max Hospital), (2) 3/64 Vishesh Khand 3 (0.6 km Rishi/Divine Heart, 0.7 km Cinepolis/Vibhuti Khand, 1.7 km Max/Sahara), (3) Khargapur Gomti Grand Villa (1.5 km Sahara Hospital, 2.7 km Ekana Stadium, 3.2 km Phoenix Palassio), (4) Madhav Kunj D-137 Roberts Lines (1.0 km Lulu Mall, 1.7 km Medanta), (5) Celebrity Garden Sector C Bagiamau (0.4 km Lulu Mall, 1.2 km Medanta), (6) Royal White House Omaxe City (1.0 km BBAU, 1.8 km SGPGI, 3.0 km CCS Airport), and (7) B-1023 Indira Nagar (Opp. Gurukul Academy, 0.5 km Bhootnath Metro & Market).'
  }
];

function tokenMatchesQuery(q, tok) {
  if (!tok || tok.length < 3) return false;
  // Require word boundaries on purely numeric/short tokens so phone numbers or amounts don't false-match flat numbers
  if (/^\d{3,4}$/.test(tok)) {
    return new RegExp(`(?:^|[^0-9])${tok}(?:$|[^0-9])`).test(q);
  }
  return q.includes(tok);
}

function findAllPropertyMatches(query = '', liveRooms = null) {
  const q = String(query || '').toLowerCase().trim();
  if (!q) return [];
  const baseIds = new Set(STATIC_PROPERTIES.map(p => String(p.roomId).toLowerCase()));
  const extraRooms = Array.isArray(liveRooms)
    ? liveRooms.filter(r => r?.roomId && !baseIds.has(String(r.roomId).toLowerCase()))
    : [];
  const pool = [...STATIC_PROPERTIES, ...extraRooms];
  const bestByRoom = new Map();
  for (const p of pool) {
    const dynamicTokens = [
      p.name?.toLowerCase(),
      p.roomId?.toLowerCase(),
      ...(Array.isArray(p.aliases) ? p.aliases : []),
      ...(p.area ? [String(p.area).split(',')[0].trim().toLowerCase()] : [])
    ].filter(Boolean);
    for (const tok of dynamicTokens) {
      if (tokenMatchesQuery(q, tok)) {
        const prev = bestByRoom.get(p.roomId);
        if (!prev || tok.length > prev.score) {
          bestByRoom.set(p.roomId, { prop: p, score: tok.length });
        }
      }
    }
  }
  return [...bestByRoom.values()]
    .sort((a, b) => b.score - a.score)
    .map(x => x.prop);
}

function findPropertyMatch(query = '', liveRooms = null) {
  const all = findAllPropertyMatches(query, liveRooms);
  return all.length > 0 ? all[0] : null;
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
  'VIL-108': '3rd Floor',
  'VIL-110': 'Full Independent Estate Villa'
};

function getPropertyDirectoryText(liveRooms = null) {
  const list = (Array.isArray(liveRooms) && liveRooms.length > 0) ? liveRooms : STATIC_PROPERTIES;
  return list.map(p => {
    const specBadge = `${p.bedrooms ? p.bedrooms + 'BHK' : ''}${p.beds ? ' / ' + p.beds + ' Beds' : ''}${p.baths ? ' / ' + p.baths + ' Baths' : ''}`.trim();
    const todayTag = p.todayStatusText ? ` | Status: ${p.todayStatusText}` : '';
    return `${p.roomId} | ${p.name} | ${p.type}${specBadge ? ` [${specBadge}]` : ''} | Floor: ${p.floor || FLOOR_MAP[p.roomId] || 'Standard'} | ${p.area} | ₹${Number(p.rent || 0).toLocaleString('en-IN')}/night | Max ${p.maxGuests || 6} guests${todayTag} | Caretaker: ${p.caretaker?.name || 'Host Desk'} (${p.caretaker?.phone || '9194109911'}) | Wi-Fi: ${p.wifi?.ssid || 'UniqueHaven'} / ${p.wifi?.pass || 'Airbnb.in1'} | PDF: ${p.pdfFile}`;
  }).join('\n');
}

function getRelevantContext(userQuery = '', liveRooms = null) {
  const q = String(userQuery || '').toLowerCase().trim();
  const contextChunks = [];
  const pool = (Array.isArray(liveRooms) && liveRooms.length > 0) ? liveRooms : STATIC_PROPERTIES;

  const baseMatch = findPropertyMatch(q, pool);
  const matchedProp = baseMatch
    ? (pool.find(p => String(p.roomId).toLowerCase() === String(baseMatch.roomId).toLowerCase()) || baseMatch)
    : null;
  if (matchedProp) {
    const fl = matchedProp.floor || FLOOR_MAP[matchedProp.roomId] || 'Standard';
    const bhkStr = matchedProp.bedrooms ? `${matchedProp.bedrooms}BHK` : matchedProp.type;
    const bedsStr = matchedProp.beds ? `${matchedProp.beds} Beds` : 'Standard Beds';
    const bathsStr = matchedProp.baths ? `${matchedProp.baths} Attached Baths` : '';
    const statusLine = matchedProp.todayStatusText ? `\n• Live Calendar Today: ${matchedProp.todayStatusText}` : '';
    contextChunks.push(
      `[PROPERTY DETAILS: ${matchedProp.name} (${matchedProp.roomId})]\n` +
      `• Type & Rooms: ${matchedProp.type} | Exact Layout: ${bhkStr}, ${bedsStr}${bathsStr ? ', ' + bathsStr : ''} | Floor: ${fl} | Max Capacity: ${matchedProp.maxGuests} guests\n` +
      `• Address: ${matchedProp.address}\n` +
      `• Map Link: ${matchedProp.map} (Lat: ${matchedProp.lat}, Lng: ${matchedProp.lng})\n` +
      `• Rate: ₹${Number(matchedProp.rent || 0).toLocaleString('en-IN')}/night (Fixed direct rate, no extra platform fee)\n` +
      `• Wi-Fi: "${matchedProp.wifi.ssid}" | Password: "${matchedProp.wifi.pass}"\n` +
      `• Caretaker: ${matchedProp.caretaker.name} (${matchedProp.caretaker.phone})\n` +
      `• Highlights: ${matchedProp.features}${statusLine}`
    );
  } else if (/indira\s*nagar|bhooth?nath|bhootnath|munshi\s*puli+a|polytechnic|lekhraj|gurukul|b-?1023/i.test(q)) {
    const indiraPool = pool.filter(p => p.cluster === 'indira' || p.roomId === 'VIL-110');
    contextChunks.push(
      `[CLUSTER: INDIRA NAGAR / BHOOTHNATH MARKET]:\n` +
      indiraPool.map(p => `• ${p.roomId} | ${p.name} (${p.type}, B-1023 Indira Nagar Opp. Gurukul Academy) — ₹${Number(p.rent || 0).toLocaleString('en-IN')}/night${p.todayStatusText ? ` [${p.todayStatusText}]` : ''}`).join('\n') +
      `\n• Verified Caretaker: Aniket (+91 92142 46820)`
    );
  } else if (/madhav\s*kunj|friends\s*colony|lulu|medanta|golf\s*city|ekana|celebrity/.test(q)) {
    const mk = pool.filter(p => p.cluster === 'lulu' && p.roomId !== 'VIL-102');
    contextChunks.push(
      `[CLUSTER: MADHAV KUNJ / LULU MALL / GOLF CITY]\n` +
      mk.map(p => `• ${p.roomId} | ${p.name} (${p.type}) — ₹${Number(p.rent || 0).toLocaleString('en-IN')}/night${p.todayStatusText ? ` [${p.todayStatusText}]` : ''}`).join('\n') +
      `\n• Verified Caretaker: Shrwan / Sarvan (+91 88580 34382)`
    );
  } else if (/2\s*bhk|2bhk|white\s*house|pink\s*3\s*bhk|two\s*bhk/i.test(q)) {
    contextChunks.push(
      `[2BHK / SPLIT FLOOR OPTION IN VISHESH KHAND 3, GOMTI NAGAR]:\n` +
      `• YES! At 3/64 Vishesh Khand 3, Gomti Nagar, "The Pink House (VIL-103)" spans 2 floors and can ALSO be booked directly (offline booking) as a 2BHK:\n` +
      `  1) Whitehouse 2 BHK (3rd Floor part of The Pink House, VIL-103)\n` +
      `  2) Pink 3 BHK (2nd Floor part of The Pink House, VIL-103)\n` +
      `  (Or full 5BHK Duplex with 6 Beds when booked together @ ₹12,420/night).\n` +
      `• Verified Caretaker: Aniket (+91 92142 46820). Share direct booking helpline (+91 94500 55554 / +91 82996 00709 / +91 9194109911) or offer The Pink House (VIL-103) PDF.`
    );
  } else if (/vishesh\s*khand|visheshkhand/.test(q)) {
    const vk = pool.filter(p => p.cluster === 'vishesh');
    contextChunks.push(
      `[CLUSTER: VISHESH KHAND 3, GOMTI NAGAR]:\n` +
      vk.map(p => `• ${p.roomId} | ${p.name} (${p.type}) — ₹${Number(p.rent || 0).toLocaleString('en-IN')}/night${p.todayStatusText ? ` [${p.todayStatusText}]` : ''}`).join('\n') +
      `\n• Verified Caretaker: Aniket (+91 92142 46820)\n` +
      `• Split Option Note: VIL-103 The Pink House also offers an offline 2BHK unit ("Whitehouse 2 BHK" — 3rd Floor) and a "Pink 3 BHK" (2nd Floor).`
    );
  } else if (/vikalp\s*khand|blossom|chinhat/.test(q)) {
    const bk = pool.filter(p => p.cluster === 'vikalp');
    contextChunks.push(
      `[CLUSTER: CHINHAT / VIKALP KHAND / BLOSSOM SKYLINE, GOMTI NAGAR]:\n` +
      bk.map(p => `• ${p.roomId} | ${p.name} (${p.type}) — ₹${Number(p.rent || 0).toLocaleString('en-IN')}/night${p.todayStatusText ? ` [${p.todayStatusText}]` : ''}`).join('\n') +
      `\n• Verified Caretakers: Arman Commandar (+91 84670 80284) & Shuaib (+91 89577 25081)`
    );
  }

  if (/\b(caretaker|care\s*taker|guard|chabi|keeper|staff|bhaiya)\b/i.test(q)) {
    contextChunks.push(
      `[VERIFIED CLUSTER CARETAKERS]:\n` +
      `• Chinhat / Vikalp Khand / Blossom Skyline (Flat 402, GOM-101..GOM-502): Arman Commandar (+91 84670 80284) & Shuaib (+91 89577 25081)\n` +
      `• Vishesh Khand 3 (Pink House, Green House, Yellow House), Gomti Grand Villa (VIL-101) & Indira Nagar (The Spacious Royal Villa VIL-110): Aniket (+91 92142 46820)\n` +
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
      `[GENERAL OVERVIEW]: The Unique Haven Homes manages ${pool.length} luxury homestays & private villas in Lucknow (Gomti Nagar: Vikalp Khand / Vishesh Khand, Indira Nagar / Bhoothnath: The Spacious Royal Villa VIL-110, and Near Lulu Mall / Medanta / Ekana). Standard Check-in 2:00 PM, Check-out 11:00 AM. 100% Couple-Friendly, High-Speed WiFi (Airbnb.in1), Modular Kitchens, Free Parking.`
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
  findAllPropertyMatches,
  getPropertyPdfPath,
  getPropertyDirectoryText,
  getRelevantContext
};
