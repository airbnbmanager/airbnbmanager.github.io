# OHSM APP (`@Weareohsm`) — Master Channel & UI Blueprint for TUHH CRM & Website

- **Channel:** `https://www.youtube.com/@Weareohsm` (OHSM — Simplifying Hospitality Operations)
- **Active Development Branch:** `OHSM` (`main` stays clean & untouched until full rollout sign-off)
- **Visual Identity & Design Tokens:**
  - **Brand Surfaces:** Deep Burgundy/Plum (`#5E1138` / `#7C1D4B`) + Obsidian Contrast (`#18202B`) + Warm Alabaster/Ivory (`#FAF8F9` / `#F7F8FA`) + Emerald Primary Actions (`#16A34A`) + Coral Urgent Dots (`#E13C2D`).
  - **UI Rules:** Crisp `1px` borders (`rgba(15, 23, 42, 0.08)`), tabular numbers (`font-variant-numeric: tabular-nums`), segmented pill switches, GPU-only `cubic-bezier(0.16, 1, 0.3, 1)` motion, `44px+` tap targets, and strict `@media print` isolation.

---

## Complete Video-by-Video Audit & Implementation Tracker

### Wave 1 — Inspected & Built (Commits `b9fae83` .. `v604` on `OHSM` branch)
1. **`mtcrZU7cUJo` / `OlkPZLLzm78` — End-to-End Demo (Booking se Hisaab Tak):**
   - Obsidian + Burgundy Hero Cards, 4-tile Quick Actions, Free Rooms vs Booked instant view, 1-tap workflows.
2. **`tq1i83pyshw` — 1-Minute Rate Quotation PDF + Enquiry Tab:**
   - Implemented in `js/ohsm-suite.js` (`window.openOHSMQuotationModal`) with EP/CP/MAP meal plans, GST toggle, WhatsApp Quote send, A4 Quote PDF print, Saved Enquiries list, and 1-Click Confirm Booking.
   - Public Website homepage `#ohsm-direct-flow` (`index.html` + `css/ohsm-website.css`) gives guests an interactive 4-step direct stay walkthrough + instant WhatsApp quotation form.
3. **`CGkLnhynVQE` — Guest Check-Out + Consolidated Folio + GST Invoice WhatsApp:**
   - Implemented `window.openOHSMFolioModal(bookingId)` (`Stay + F&B/Extras + Discount + Inclusive/Exclusive GST + Dynamic Balance UPI QR + Consolidated WA Bill`).
4. **`fL5IpxrSqyg` — GST Settings (Inclusive vs Exclusive & Master GSTIN):**
   - Fixed stale `09ABECT9843K1Z7` across all HTML/CRM files (`billing.html`, `properties.html`, `js/ca-audit-pack.js`, `js/daily-report.js`, `js/airbnb-audit-data.js`, `js/booking-receipt.js`) -> unified to **`09AAMCT8448C1ZX` (`PAN: AAMCT8448C`)**.
   - Added **OHSM Tax Mode (`Inclusive All-In` vs `Exclusive + GST Extra`)** + Discount inside `js/gst-invoice.js`.
5. **`No1pq-MqbHc` — Invoice Settings (UPI QR, Bank Details, Signature Stamp):**
   - Integrated dynamic Balance UPI QR (`upi://pay?...`) inside Folio Settlement + digital signature/stamp uploader in `js/gst-invoice.js`.
6. **`OG0JqGZcNu4` — Expense, Accounting & Profit/Loss:**
   - Audited against `expenses.js` / `claims.js` / `uhhs-od-manager.js`; follow-up enhancement in Wave 3 to mirror clean monthly Donut (`Sales vs Kharche = Profit`) + 1-click Excel export.
7. **`YYelqowsv5s` — Room Availability 2 Tap Mein (`Free Rooms vs Booked`):**
   - Added `window.openOHSMAvailabilityModal()` in `js/ohsm-suite.js`: instant date picker showing **Vacant Properties (`+ Book` / `Quote`)** vs **Booked Properties**, respecting blocked/cancelled slots and parent/split floor logic.
8. **`lth_NbpfhE0` — Nayi Booking 1 Minute Mein (`Occupancy · Meal Plan · Quick Booking`):**
   - Patterns mapped into `openOHSMQuotationModal` and quick-book launcher from Free Units modal.
9. **`jx205qU-n9Y` — Guest Pre Check-in (`ID Proof · Assign Inventory · Block OTA · Early Check-in`):**
   - Added `window.openOHSMPreCheckinModal(bookingId)` in `js/ohsm-suite.js` & Booking Drawer button (`🛂 Pre Check-in`).
10. **`t-ccb_-CvGM` — Rooms + Custom Unit Setup (`Partial Floor vs Full Property`):**
    - Aligns directly with `VIL-103` Pink (`Pink 3 BHK` vs `Whitehouse 2 BHK`) floor-split tracking; expandable for all multi-floor villas in Wave 3.

---

### Wave 2 & 3 — Queued for Step-by-Step Video Analysis Before Merging to `main`
- [ ] **`biGt725Dlk4`** — Live Demo Walkthrough (5m 53s) — micro-interaction & edge-case polish
- [ ] **`GzO_IRa2qjA`** — Room Service Fatafat (Food Order + Extras into Live Running Bill)
- [ ] **`j_fQNjQI9tU` & `X-Haq-D4F5o`** — Guest QR Code Digital Menu & Ordering (`guest.html` Stay Pass integration!)
- [ ] **`SxGGScD7QOM`** — Experiences, Add-Ons & Upselling Guide (`Cab`, `Bonfire`, `Decor`, `Chef` direct guest requests on `guest.html` & `book.html`)
- [ ] **`wztjRVe1mSU`** — Booking Voucher Setup, Cancellation Policy & House Rules Links (Guest Voucher Upgrade in `booking-receipt.js` & `guest.html`)
- [ ] **`aSGFbRr2PNM` & `YJudFClPTtg`** — Admin Settings Hub, Roles, Permissions & Staff/Caretaker Controls
- [ ] **`lhmCvPGDXNg`, `GiGoZme_DDc`, `0VFUEWaJinE`** — Villa vs Suite vs Custom Check-in/Check-out Timing Setup & Market Source Analytics
- [ ] **`UjSX4Hf4fAI`** — Complete Accounting + GST GSTR-1 Monthly Return Pack Polish

---

## Rollout Checklist (Before Merging `OHSM` -> `main`)
1. Complete analysis & implementation of queued OHSM training videos 1-by-1 on branch `OHSM`.
2. Verify every tab across Desktop (`1440×900`) + Mobile PWA (`390×844`) + A4 Print / PDF outputs (`#uhhPrintOverlay`).
3. Confirm user review & sign-off before fast-forward / merge into `main`.
