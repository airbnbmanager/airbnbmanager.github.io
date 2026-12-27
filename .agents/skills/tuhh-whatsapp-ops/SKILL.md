---
name: tuhh-whatsapp-ops
description: >-
  Operational runbook and guardrails for The Unique Haven Homes (TUHH) WhatsApp AI Gateway (whatsapp-bot/server.js) on Cloud VPS. Use whenever modifying WhatsApp auto-replies, Stay Support Groups, payment QR logic, voice notes, missed-call handlers, schedulers, or deploying bot updates.
---

# TUHH WhatsApp Gateway & Automation Ops

## 1. Guest Tone, Style & Truthfulness Rules (Non-Negotiable)
1. **No Emojis & Short Human Replies**: Keep automated guest replies natural plain Hinglish/English (typically **1–3 crisp human lines**), without emojis, robotic IVR menus (`Reply 1, 2, 3`), `"rupees"` wording (`₹/night` instead), doubled `"ji"`, or dramatic filler.
2. **Never Repeat Guest Name & Never Leak Tools**: Address the guest by name at most **once** on initial greeting/confirmation (`hasAddressedGuestByNameRecently`), omitting repeated names in ongoing turns; never mention `"CRM"`, `"Supabase"`, `"database"`, `"AI"`, `"bot"`, or `"record"` to guests.
3. **Structured Name Capture & Live Typing**: Extract names accurately from multi-line website booking forms (`• Name: ...`) up to 1,500 chars and maintain live Baileys `composing` presence across PN & LID JIDs (`startTypingPulse`) while fetching availability and crafting replies.
4. **Ask-Only Geyser Rule**: Never mention geysers unasked; only when a guest asks about geyser / hot water, confirm concisely that maximum **2 rooms/bathrooms per property** have a geyser installed.
5. **Verified Property Specs, Calendar & Festive Tariffs**:
   - Check live `guest_register` availability before confirming a stay or sharing any payment QR.
   - `GOM-501` Starlight Blue PentHouse = `3BHK` with `4 Beds` (never `4BHK`).
   - `LUL-402` Celebrity Garden = `4BHK` with `5 Beds` (never `5BHK`).
   - `VIL-103` The Pink House = `5BHK Duplex` (`Pink 3 BHK` 2nd floor + `Whitehouse 2 BHK` 3rd floor direct split).
   - Wi-Fi password fallback across all properties is `Airbnb.in1`.
   - Festive session tariffs (+20% across `rooms.rent_per_night`, website static files, and `knowledge-rag.js`) are quoted directly without double-multiplying.
6. **Escalations, Discounts & Ask-Only Payment QR**:
   - Guests message `+91 9194109911`, so never send `+91 9194109911` back on unanswered-call escalation — share **Mr. Firoz Khan (`+91 82996 00709`)** and **Mr. Shahanshah (`+91 94500 55554`)**.
   - Rate/payment negotiation & discount queries (including alongside property details) always route to Owner **Mr. Firoz Khan (`+91 82996 00709`)**.
   - Never send an unsolicited Payment QR on initial availability/booking-form inquiries (`"next steps to confirm"`); trigger `send_payment_qr` only when the guest explicitly asks for QR/scanner/UPI/account details to pay.

---

## 2. Payment QR vs. Payment Screenshot Guard
- **Never resend a Payment QR when a guest shares payment proof**:
  - Image captions from Paytm/PhonePe/GPay (`Money Sent`, `Paid Successfully`, `UPI Ref`, `UTR`, `Txn ID`, `p.paytm.me`) or payment-confirmation messages (`payment done`, `kar diya`, `screenshot bhej diya`) must pass `isPaymentProofOrCompleted()` and be skipped by `detectPaymentOrGstIntent()`.
  - Acknowledge payment proofs warmly (`action: 'none'`), trigger an Admin `payment` Web Push notification, and block duplicate QR sends to the same chat within the anti-repeat window.
- **Stay Extension QR**: Inside Stay Support Groups (`handleIncomingStayGroupMessage`), verify live room availability before sharing Firoz's QR (`assets/firoz-payment-qr.png`).

---

## 3. Stay Support Groups & Daily Schedulers
- **Short Group Welcome**: Ask guests to post any stay issue/help directly in the group so caretakers and owners see and solve it together; keep formatting mobile-clean with non-breaking `+91` numbers (`\u00A0`), no long appliance lists, and include `wifiSsid` + `Airbnb.in1`.
- **Resilience & Anti-Ban Pacing**:
  - Never run two Baileys instances for `+91 9194109911` simultaneously (`440`/`401` conflict logs out the session).
  - Always check `connectionStatus === 'connected' && sock?.user?.id` before calling `sock.groupCreate`.
  - Use `repairIncompleteStaySupportGroups` / `POST /api/stay-support-groups/repair` if a disconnect interrupts guest add or welcome message dispatch.
  - Strip `@domain` and `:device` from JIDs before slicing 10 digits and exclude internal staff (`getInternalPhoneExclusionSet()`) from Night Missed Call auto-replies.

---

## 4. Deploy & Verify on VPS (`103.169.176.42`)
1. Run syntax check locally before commit/push:
   `node --check whatsapp-bot/server.js`
2. Sync to VPS and restart PM2:
   ```powershell
   scp whatsapp-bot/server.js root@103.169.176.42:/root/whatsapp-bot/server.js
   ssh root@103.169.176.42 "node --check /root/whatsapp-bot/server.js && pm2 restart tuhh-whatsapp && sleep 4 && curl -s http://localhost:3000/status"
   ```
3. Verify `connected: true` (or open `https://tuhh-gw.103-169-176-42.sslip.io/qr` if `hasCreds: false`).
