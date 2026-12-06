# Mac Setup — WhatsApp Gateway (Backup / Local Mode)

By default the CRM uses the 24x7 Raspberry Pi (`https://wa.uniquehavenhomesstay.com`).
Use this Mac Local option (`http://localhost:3000`) whenever the Raspberry Pi is offline:

1. **Quick Run (Double-Click):**
   Double-click `start-mac.command` (or run `bash whatsapp-bot/start-mac.command` in Terminal).
   *(First time on macOS, if Gatekeeper asks: Right-click `start-mac.command` -> **Open**.)*
2. **Optional 24x7 Background Service on Mac:**
   Run `bash whatsapp-bot/setup-service.sh` in Terminal to install the `launchd` background service.
3. **Link / Verify WhatsApp:**
   If QR is needed, open `http://localhost:3000/qr` or use **WhatsApp Hub -> Scan QR / Switch Number** in the CRM.

> **Important:** Do not run the Raspberry Pi, Windows, and Mac bots simultaneously on `+91 9194109911`. Stop the Pi service (`pm2 stop tuhh-whatsapp`) before starting local backup if Pi is already online.
