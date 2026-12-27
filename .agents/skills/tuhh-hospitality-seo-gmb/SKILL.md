---
name: tuhh-hospitality-seo-gmb
description: >-
  Brand, SEO, Google Business Profile (GMB), Social Media Kit, and GitHub Pages deployment runbook for The Unique Haven Homes Private Limited (uniquehavenhomesstay.com). Use when updating public property pages, booking/auth flows, service worker caches, GMB listings, or social banners.
---

# TUHH Brand, GMB, Social & Deployment Runbook

## 1. Verified Corporate & Contact Identity
- **Company**: `THE UNIQUE HAVEN HOMES PRIVATE LIMITED` (CIN: `U55101UP2026PTC244637`)
- **Registered Office**: `Plot No. 39 & 40, Radhikapuri Colony, Takrohi, Indira Nagar, Lucknow, UP 226016`
- **Official Site**: `https://uniquehavenhomesstay.com`
- **Primary Phone**: `+91 94500 55554` (Shahanshah) | **Secondary**: `+91 82996 00709` (Firoz Khan) | **Concierge / Manager**: `+91 91941 09911` / `+91 94544 70872` (Praveen Singh)

---

## 2. The 7 Physical Location Clusters (21 Properties)
1. **Vikalp Khand (`Blossom Skyline`)**: `Flat 402` (`The Tehzeeb Nest`), `GOM-101`..`GOM-502` (10 suites & top-floor penthouse)
2. **Vishesh Khand (`3/64 Villas`)**: `VIL-103` (`The Pink House` — 5BHK / split 3BHK+2BHK), `VIL-104` (`The Green House`), `VIL-105` (`The Yellow House`)
3. **Madhav Kunj (`Friends Colony, Roberts Lines`)**: `VIL-106` (`Green Forest`), `VIL-107` (`The Velvet House`), `VIL-108` (`Pink Paradise`) + `LUL-101` (`The Luxe Haven`, Golf City)
4. **Celebrity Garden (`Sushant Golf City`)**: `LUL-402` (`Celebrity Garden`)
5. **Khargapur (`Gomti Nagar Extension`)**: `VIL-101` (`Gomti Grand Villa`)
6. **Omaxe City (`Raebareli Road`)**: `VIL-102` (`Royal White House`)
7. **Indira Nagar (`B-1023 Opp. Gurukul Academy`)**: `VIL-110` (`The Spacious Royal Villa`)

---

## 3. Google Business Profile & Real Social Asset Rules
- **Naming Rule**: Never put directional phrases like `"Near Lulu Mall"` in Google Business Profile titles (use locality/complex like `"Madhav Kunj (Friends Colony)"`). Google also caps unverified back-to-back profile creation around 5 locations until verified.
- **No Fake Room Content**: Keep property showcase photos and video creatives grounded in real room photography (`assets/properties/...`), using `assets/social-media/` for branded social banners (`YT 2560×1440`, `FB 1640×924`, `LinkedIn 1128×191`, `GMB 1280×720`, `Avatar 1080×1080`, `Hindi IG Poster 1080×1350`).

---

## 4. Public Website & PWA Deployment Checklist
1. Check `guest_register` REST queries never sort by `created_at` (use `check_in` or `booking_id`).
2. Bump `CACHE_NAME` / `RUNTIME_CACHE` in `sw.js` and matching `?v=...` query params on touched HTML/JS/CSS references whenever shipping frontend updates.
3. Run `node --check` on all edited `.js` files, push to `origin/main`, and verify live `https://uniquehavenhomesstay.com/sw.js` updates before confirming deployment.
