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

### Complete 24-Video Queue (Praveen's Saved Catalog — Ek-Ek Karke Deep Inspection)
1. [ ] `4:35` — **Hotel Management Software Demo: Booking to Accounting in One App | OHSM (English)** — https://www.youtube.com/watch?v=OlkPZLLzm78
2. [ ] `4:47` — **Hotel Management Software Demo (Hindi): Booking se Hisaab Tak, Ek App Mein | OHSM** — https://www.youtube.com/watch?v=mtcrZU7cUJo
3. [ ] `1:56` — **Hotel Quotation Software: Guest Ko Rate PDF WhatsApp Pe Bhejiye | OHSM Training #7 (Hindi)** — https://www.youtube.com/watch?v=tq1i83pyshw
4. [ ] `1:53` — **Hotel Accounting Software: Kharche, Profit & Excel Report | OHSM Training #6 (Hindi)** — https://www.youtube.com/watch?v=OG0JqGZcNu4
5. [ ] `2:17` — **Hotel Billing Software: Guest Check-out + GST Invoice WhatsApp Pe | OHSM Training #5 (Hindi)** — https://www.youtube.com/watch?v=CGkLnhynVQE
6. [ ] `2:39` — **Hotel Food Order & Billing Software: Room Service Fatafat | OHSM Training #4 (Hindi)** — https://www.youtube.com/watch?v=GzO_IRa2qjA
7. [ ] `1:58` — **Hotel Check-in Software: Guest Check-in Kaise Karein (ID Proof + Room Assign) | OHSM Training #3** — https://www.youtube.com/watch?v=jx205qU-n9Y
8. [ ] `2:43` — **Hotel Booking Software: Nayi Booking 1 Minute Mein | OHSM Training #2 (Hindi)** — https://www.youtube.com/watch?v=lth_NbpfhE0
9. [ ] `1:33` — **#1 Hotel Management Software (Hindi): Room Availability 2 Tap Mein | OHSM Training** — https://www.youtube.com/watch?v=YYelqowsv5s
10. [ ] `5:53` — **OHSM App Kaise kaam karta hai (Live Demo Video Tutorial)** — https://www.youtube.com/watch?v=biGt725Dlk4
11. [ ] `1:58` — **GST Settings Setup in OHSM App | GST Details, Stay GST Option & Billing Impact** — https://www.youtube.com/watch?v=fL5IpxrSqyg
12. [ ] `2:46` — **Invoice Settings Setup in OHSM App | UPI QR, Bank Details & GST Billing (Admin Only)** — https://www.youtube.com/watch?v=No1pq-MqbHc
13. [ ] `2:22` — **Booking Voucher Setup, Cancellation Policy & House Rules & Links in OHSM App (Admin Only)** — https://www.youtube.com/watch?v=wztjRVe1mSU
14. [ ] `4:13` — **QR Code Setup & Guest Ordering in OHSM App | Digital Menu & KOT Explained** — https://www.youtube.com/watch?v=j_fQNjQI9tU
15. [ ] `2:21` — **Experience & Merchandise Listing in OHSM App | Activities, Add-Ons & Upselling Guide** — https://www.youtube.com/watch?v=SxGGScD7QOM
16. [ ] `4:04` — **Food Menu Listing & QR Digital Menu Setup in OHSM App | Admin & Manager Guide** — https://www.youtube.com/watch?v=X-Haq-D4F5o
17. [ ] `2:38` — **Unit-Only Stay Setup in OHSM App | Villa, Cottage & Farmhouse Listing (Admin & Manager)** — https://www.youtube.com/watch?v=lhmCvPGDXNg
18. [ ] `3:03` — **Rooms + Custom Unit Setup in OHSM App | Kabhi Room, Kabhi Puri Property Sell Karni Hai?** — https://www.youtube.com/watch?v=t-ccb_-CvGM
19. [ ] `1:53` — **Dorm Listing Setup in OHSM App | Beds & Meal Plans (Admin & Manager)** — https://www.youtube.com/watch?v=GiGoZme_DDc
20. [ ] `4:52` — **Room Only Setup in OHSM App | Check-In Check-Out Time, Market Source (Admin & Manager)** — https://www.youtube.com/watch?v=0VFUEWaJinE
21. [ ] `2:03` — **OHSM App Admin Settings Guide | Profile Edit, GST, Invoice & Booking Voucher Setup** — https://www.youtube.com/watch?v=aSGFbRr2PNM
22. [ ] `4:48` — **OHSM App Roles, Permissions & Login | Hotel Staff & Manager Setup Guide** — https://www.youtube.com/watch?v=YJudFClPTtg
23. [ ] `2:30` — **OHSM App Download & Account Setup | Step-by-Step Guide For Hotel Owners** — https://www.youtube.com/watch?v=137MSrwTUT4
24. [ ] `9:23` — **Stay Billing, Food Ordering, Hotel Accounting Introduction | OHSM** — https://www.youtube.com/watch?v=UjSX4Hf4fAI

### Design & Motion Craft Reference
- **UI & Micro-Interactions:** `https://www.youtube.com/@shivamgupta-cq2yk` (Shivam Gupta / AppCrafting)

---

### Wave 2 & 3 — Queued Priority Summary Before Merging to `main`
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
