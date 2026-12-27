---
name: tuhh-whatsapp-ops
description: >-
  Operational runbook and guardrails for The Unique Haven Homes (TUHH) WhatsApp AI Gateway (whatsapp-bot/server.js) on Cloud VPS. Use whenever modifying WhatsApp auto-replies, Stay Support Groups, payment QR logic, voice notes, missed-call handlers, schedulers, or deploying bot updates.
---

# TUHH WhatsApp Gateway & Automation Ops

## 1. Guest Tone, Style & Truthfulness Rules (Non-Negotiable)
1. **No Emojis in Guest Replies**: Keep automated guest replies natural plain Hinglish/English without emojis, robotic IVR menus (`Reply 1, 2, 3`), or dramatic filler.
2. **Never Leak Internal Tools**: Never mention `"CRM"`, `"Supabase"`, `"database"`, `"AI"`, `"bot"`, or `"record"` to guests.
3. **Verified Property Specs & Calendar First**:
   - Check live `guest_register` availability before confirming a stay or sharing any payment QR.
   - `GOM-501` Starlight Blue PentHouse = `3BHK` with `4 Beds` (never `4BHK`).
   - `LUL-402` Celebrity Garden = `4BHK` with `5 Beds` (never `5BHK`).
   - `VIL-103` The Pink House = `5BHK Duplex` (`Pink 3 BHK` 2nd floor + `Whitehouse 2 BHK` 3rd floor direct split).
   - Wi-Fi password fallback across all properties is `Airbnb.in1`.
4. **Escalations & Discounts**:
   - Guests message `+91 9194109911`, so never send `+91 9194109911` back on unanswered-call escalation — share **Mr. Firoz Khan (`+91 82996 00709`)** and **Mr. Shahanshah (`+91 94500 55554`)**.
   - Discount/negotiation queries always route to Owner **Mr. Firoz Khan (`+91 82996 00709`)**.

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
