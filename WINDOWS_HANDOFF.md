# 🪟 Windows Laptop Handoff & Continuation Guide — The Unique Haven Homes (TUHH)

> **Version:** `v663` (`sw.js`: `tuhh-live-v663`, `admin.html`: `TARGET = '663'`)  
> **Git Branches:** `main` & `redesign/v2` (synced at latest) · Safety backup tag/branch: `backup-pre-redesign` (`5c30a57`)  
> **Live Website & CRM:** https://uniquehavenhomesstay.com · https://uniquehavenhomesstay.com/admin.html  
> **WhatsApp & Web Push VPS Gateway:** `https://tuhh-gw.103-169-176-42.sslip.io` (`whatsapp-bot/server.js`)  
> **Verified Google Business Profile Maps Link:** https://maps.app.goo.gl/8KWwtV4m2SuKoK7Y9 (`CID: 11905148606067043906`, Shop Code: `09686472802751271859`)

---

## 1. Exact Setup on Your Windows Laptop (First-Time Pull & Local Preview)

Open **PowerShell** or **VS Code Terminal** inside your cloned repository folder on Windows:

```powershell
git fetch origin
git checkout main
git pull origin main
```

Optional local preview server on Windows (same port `4173` used during QA):

```powershell
python -m http.server 4173
# Open http://localhost:4173/index.html or http://localhost:4173/admin.html
```

---

## 2. What to Tell the AI Assistant on Your Windows Laptop

Copy and send this message to the AI assistant on Windows after cloning/pulling `main`:

> Read `WINDOWS_HANDOFF.md` first. Chrome on my Windows laptop is signed into Google Business Profile for **The Unique Haven Homes Private Limited** (https://business.google.com/locations). Remote debugging is enabled (`chrome://inspect/#remote-debugging`). Please finish completing the Google Business Profile using all details and image paths in `WINDOWS_HANDOFF.md`, grab the verified `Ask for reviews` short link (`https://g.page/r/.../review`), save it in CRM Settings → Brand & Contacts, and verify the installed PWA Web Push notifications on my phone/desktop.

*(Tip on Windows Chrome: open `chrome://inspect/#remote-debugging`, check **Allow remote debugging**, and Windows will let the browser agent connect directly to `127.0.0.1:9222` without macOS's `EPERM` block.)*

---

## 3. Verified Google Business Profile (GMB) Checklist & Exact Values

**Status:** Business is **Verified ✓** (`Shop Code: 09686472802751271859`)  
**Do NOT change** the verified business name or street address:
- **Business Name:** `The Unique Haven Homes Private Limited`
- **Registered Address:** `Plot No. 39 & 40, Radhikapuri Colony, Shivaji Puram, Takrohi, Indira Nagar, Lucknow, Uttar Pradesh 226016`
- **Pinned Maps URL:** `https://maps.app.goo.gl/8KWwtV4m2SuKoK7Y9` (`26.897803, 81.01098`)

### A. Edit Profile → Contact, About, Categories, Hours
- **Primary Phone:** `+91 94500 55554`
- **Additional Phone:** `+91 82996 00709`
- **Website:** `https://uniquehavenhomesstay.com`
- **Primary Category:** `Holiday apartment rental` *(already set)*
- **Additional Categories:** `Serviced accommodation`, `Villa`, `Holiday home` *(select closest Flats/Holiday rental categories available in dropdown)*
- **Opening Date:** Leave blank *(not needed per owner)*
- **Hours:** `Open 24 hours` (Monday–Sunday)
- **Business Description (SEO, 750 chars):**
  > The Unique Haven Homes Private Limited offers curated luxury 1BHK boutique studios, 3BHK & 4BHK serviced apartments, private villas & estates up to 10BHK across Lucknow (Gomti Nagar, Lulu Mall, Phoenix Palassio Mall, Omaxe City & Indira Nagar). Verified gated homes with high-speed Wi-Fi, modular kitchens, daily housekeeping, dedicated parking & 24x7 caretaker support — ideal for families, corporate travelers & NRIs. Direct zero-fee bookings at uniquehavenhomesstay.com.

### B. Hotel Details & Amenities
- **Check-in time:** `3:00 PM`
- **Check-out time:** `11:00 AM`
- **Amenities:** Free Wi-Fi, Air conditioning, Kitchen / kitchenette, Free parking, Family-friendly

### C. Edit Services & Areas Served
Add these services in **Edit services**:
1. `Luxury 3BHK & 4BHK Serviced Apartments`
2. `Private Luxury Villas & Family Stays (Up to 10 BHK)`
3. `Corporate & NRI Long-Stay Suites (GST Billing)`
4. `1BHK Boutique Studio Near Lulu Mall`
- **Areas Served:** `Gomti Nagar`, `Lulu Mall`, `Phoenix Palassio Mall`, `Omaxe City`, `Indira Nagar` (Lucknow)

### D. Upload Brand Logo, Cover & Property Photos
Upload from this repository's `assets/` folder under **Google Business Profile → Photos**:
- **Logo:** `assets/logo.png` (or `assets/logo-emblem.png`)
- **Cover Photo:** `assets/properties/royal-white-house/cover.jpg`
- **Office Nameplate / Contact Board:** `assets/tuhh-office-board-contact.jpg`
- **Property Showcase Photos:**
  - `assets/properties/gomti-grand-villa/cover.jpg`
  - `assets/properties/starlight-blue/cover.jpg`
  - `assets/properties/spacious-royal-villa/cover.jpg`
  - `assets/properties/celebrity-garden/cover.jpg`
  - `assets/properties/the-pink-house/cover.jpg`
  - `assets/properties/black-beauty/cover.jpg`
  - `assets/properties/the-luxe-haven/cover.jpg`

### E. Final CRM Link Sync (Live Supabase `app_settings`)
*(Anonymous Supabase writes are blocked by RLS, so this must be saved while logged in as Admin in the CRM UI)*:
1. Inside Google Business Profile click **Ask for reviews** → copy your short link (`https://g.page/r/.../review`).
2. Open https://uniquehavenhomesstay.com/admin.html → **Global Settings → Brand & Contacts**.
3. Confirm **Verified Google Business Profile Maps Link** = `https://maps.app.goo.gl/8KWwtV4m2SuKoK7Y9`.
4. Paste your `https://g.page/r/.../review` URL into **Google Business Review Short Link**.
5. Click **💾 Save Brand Details** (automatically updates checkout WhatsApp review messages & `review.html`).

---

## 4. What Is Already Complete & Live on `main` (`v663`)

- **Public Hospitality Website (31 HTML pages + `css/tuhh-public.css`):**
  - Redesigned Homepage (`index.html`), Properties Discovery (`properties.html`), Booking Engine (`book.html`), 20 individual property pages, Guest Stay Pass (`guest.html`), Payment Portals (`pay.html`, `upi.html`), Review Portal (`review.html`), Staff & Vendor Directories (`staff.html`, `vendors.html`).
  - Added interactive verified **Google Map Embed Band** + enriched `Schema.org` JSON-LD (`hasMap`, `geo`, `areaServed`, 24/7 hours) to `index.html`, plus footer Maps links across `properties.html`, `book.html`, and `review.html`.
- **Website WhatsApp Pre-Chat Concierge Widget (`js/wa-concierge-widget.js`):**
  - Wired across all 31 public pages: captures Guest Name, Country Code + Phone, Property, Dates, Guests & optional Email before opening `wa.me/919194109911`, posts to `POST /api/leads/website-inquiry` (Follow-up Leads group + instant Admin Push Alert), and pre-fills `book.html`.
- **CRM System B UI & Navigation (`css/tuhh-crm.css`, `admin.html`, `js/core.js`, `js/dashboard.js`, `js/calendar.js`):**
  - Grouped sidebar, simplified topbar, Executive Financial Dashboard `(i)` formula tooltips + modal, Calendar `VIL-110` cover fixes, Role-based navigation consistency, Brand Kit `GMB` tab (`js/brand-kit.js`), and working PWA `Clear Cache & Hard Reload`.
- **Role-Scoped Background Web Push & PWA (`whatsapp-bot/server.js`, `js/notifications.js`, `sw.js` `tuhh-live-v663`):**
  - Real VAPID RFC 8291 push endpoints (`/api/push/vapid-key`, `/api/push/subscribe`, `/api/push/preferences`, `/api/push/test`, `/api/push/event`), 24/7 Supabase event watchers (`runCrmEventsPushWatcherTick`), 9 role-scoped categories (`booking`, `payment`, `checkin`, `checkout`, `task`, `hr`, `maintenance`, `whatsapp`, `system`), and cold-start / open-tab notification deep links.
  - **WhatsApp Bot Rules (`whatsapp-bot/server.js`):** Discount/bargain inquiries automatically share **Owner Mr. Firoz Khan's direct number (`+91 82996 00709`)**; "proceed for booking" inquiries send a 1-tap pre-filled `book.html?property=...` URL + token QR option.

---

## 5. Pending Operational Checks After VPS & Windows Setup
1. **VPS Gateway (`103.169.176.42`):** Confirm `whatsapp-bot/server.js` pulled the latest `main` (`checkAndApplyBotSelfUpdate` runs every 15 min, or restart PM2 manually) so `/api/push/preferences`, background push watchers, and `/api/leads/website-inquiry` push alerts are active on `https://tuhh-gw.103-169-176-42.sslip.io`.
2. **Physical Devices (iOS 16.4+ Safari A2HS & Android Chrome PWA):** Open `https://uniquehavenhomesstay.com/admin.html` as installed PWA → **Settings → Notifications & Push → Allow Browser Push** → close app completely → tap **Test Background Push** to confirm real lock-screen push + deep-link opening.
