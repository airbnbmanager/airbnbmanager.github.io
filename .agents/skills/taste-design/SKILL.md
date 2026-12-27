---
name: taste-design
description: |
  Luxury boutique hospitality aesthetics and editorial design direction for The Unique Haven Homes (TUHH) in Lucknow. Enforces the Warm Awadhi Ivory and Burgundy Heritage palette, Fraunces + Plus Jakarta Sans typography, real verified photography standards, and MehmaanGhar-inspired WhatsApp OTP booking UX.
---

# Taste Design: The Unique Haven Homes (TUHH)

## 1. Aesthetic Direction
The Unique Haven Homes operates 21 curated residences across Gomti Nagar (Vikalp Khand, Vishesh Khand, Khargapur), Sushant Golf City / Shaheed Path (near Lulu Mall & Medanta), Omaxe City, and Indira Nagar, Lucknow:
- **Awadhi Quiet Luxury**: Warm architectural ivory (`#FBF8F3`), royal burgundy accents (`#4A1228`), and burnished champagne gold (`#B58832`) instead of generic SaaS dark gradients.
- **Authentic Hospitality**: Use **only real property photography** (`assets/properties/...`), accurate room/bed counts (never invent pools or non-existent amenities), zero OTA fees, and official GST compliance.
- **Zero-Friction Conversion**: Seamless WhatsApp OTP account sign-in (`js/guest-auth.js`), 3-option direct reservation preferences (`₹0 Reserve`, `50% Advance`, `100% Full`), and instant WhatsApp Concierge (`js/wa-concierge-widget.js`).

---

## 2. Live TUHH Design Tokens (`css/tuhh-public.css`)
- **Canvas Ivory (`--pub-ivory`)**: `#FBF8F3`
- **Surface White (`--pub-surface`)**: `#FFFFFF`
- **Warm Linen Band (`--pub-linen`)**: `#F4EFE6`
- **Primary Ink (`--pub-ink`)**: `#18120F`
- **Secondary Muted Ink (`--pub-muted`)**: `#5A4E47`
- **Royal Burgundy Accent (`--pub-accent`)**: `#4A1228` (Hover `#6A1B3A`)
- **Burnished Gold (`--pub-gold`)**: `#B58832`
- **Deep Espresso Footer (`--pub-espresso`)**: `#1D0B13`
- **WhatsApp Action (`--pub-wa`)**: `#16A34A`

---

## 3. Editorial Typography System
- **Display Headlines**: `'Fraunces', Georgia, serif` with italic warm emphasis (`coming home to.`).
- **UI & Body Copy**: `'Plus Jakarta Sans', sans-serif` with `tabular-nums` for prices, dates, and GST figures.
- **Hindi Brand Posters**: `'Noto Sans Devanagari', 'Nirmala UI', sans-serif` paired with `Fraunces` for clean Devanagari + Latin rendering (`assets/social-media/`).

---

## 4. Visual & Layout Craft Rules
1. **No AI-Cliché Slop**: Never use purple-blue gradients, emoji-stuffed headings, or fake AI-generated room renders on live property cards or social videos.
2. **Zero Overlay Collisions**: Keep floating WhatsApp concierge icons compact (`48×48` circular FAB on desktop, expanding only on hover) so primary hero CTAs like `Search Stays` are never covered across `1280×720` – `1440×900` screens.
3. **Mobile Sticky Action Bar**: Keep sticky mobile bottom bars strictly clean (`pb` safe-area inset) with clickable `WhatsApp Host` and `Book Now` actions.
