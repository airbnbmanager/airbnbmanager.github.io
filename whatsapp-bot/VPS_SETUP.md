# 24×7 Cloud VPS Setup (Ubuntu 24.04 LTS + PM2 + Caddy HTTPS)

The Unique Haven Homes WhatsApp AI & Automation Gateway runs 24×7 on a headless Ubuntu 24.04 Linux VPS managed via `pm2` and served over HTTPS (`80`/`443`) using **Caddy** (automatic Let's Encrypt TLS).

## Why Caddy Instead of Cloudflare Tunnel on OneHost
- The VPS provider firewall allows inbound/outbound TCP ports `22`, `80`, and `443`, while outbound port `7844` (required by `cloudflared`) is blocked upstream.
- **Caddy** reverse-proxies HTTPS port `443` directly to `http://127.0.0.1:3000` with zero tunnel drops and ~15 MB memory overhead.
- A `1 GB` swap file (`/swapfile`) is enabled on the `1 GB` RAM VPS for safe Node/Baileys headroom, and timezone is set to `Asia/Kolkata`.

## Services Running on VPS
- **WhatsApp Gateway (`pm2`):**
  - App directory: `/root/whatsapp-bot`
  - Process name: `tuhh-whatsapp` (auto-starts on reboot via `pm2-root.service`)
  - Local bind: `http://127.0.0.1:3000`
  - Runtime logs: `/root/whatsapp-bot/auth_session/bot_runtime.log`
  - Autonomous 24×7 workflows running inside `server.js`:
    - Supabase new-booking watcher (every 20s with dedup ledger `auth_session/dispatched_bookings.json`): sends Guest Confirmation (`send_welcome`) and `📒Booking Data` group alert (`send_booking_group`)
    - **6:00 PM IST:** Daily Vehicle / Car Registration collection (`send_daily_6pm_vehicle`)
    - **2:00 PM IST:** Daily Caretaker & Owners contact dispatch (`send_daily_7pm_guest_details`)
    - **11:00 PM IST** (+ **10:00 AM IST** catch-up): Investor Send Preview Reminder to admin phone (`investor_reminder_11pm_enabled`)
    - **24×7 Incoming AI Auto-Reply:** Human Concierge replies (`ai_auto_reply_enabled`)
- **HTTPS Reverse Proxy (`caddy.service`):**
  - Config file: `/etc/caddy/Caddyfile`
  - Proxies `https://<vps-sslip-domain>` and `wa.uniquehavenhomesstay.com` -> `127.0.0.1:3000`

## Common Operations (Run Over SSH as `root@<VPS_IP>`)
```bash
# Check bot & HTTPS status
pm2 ls
systemctl status caddy --no-pager
curl -s http://localhost:3000/status

# Live runtime logs
tail -n 60 /root/whatsapp-bot/auth_session/bot_runtime.log
pm2 logs tuhh-whatsapp --lines 50 --nostream

# Restart WhatsApp bot cleanly
pm2 restart tuhh-whatsapp
```

## Deploy Updated `whatsapp-bot` Code from Windows PowerShell
Ensure your local Windows/Mac bot is **stopped** first (`Reason: 440` conflict occurs if two instances share `auth_session` at the same time):

```powershell
tar --exclude="node_modules" --exclude="auth_session" --exclude="*.log" -czf "$env:TEMP\wb-code.tar.gz" -C C:\airbnbmanager.github.io whatsapp-bot
scp -o BatchMode=yes "$env:TEMP\wb-code.tar.gz" root@<VPS_IP>:/tmp/wb-code.tar.gz
ssh -o BatchMode=yes root@<VPS_IP> "tar -xzf /tmp/wb-code.tar.gz -C /root && rm -f /tmp/wb-code.tar.gz && cd /root/whatsapp-bot && npm install --omit=dev && pm2 restart tuhh-whatsapp"
```

## Optional: Switch `wa.uniquehavenhomesstay.com` DNS to VPS Directly
1. In Cloudflare Dashboard -> `uniquehavenhomesstay.com` -> **DNS** -> **Records**, replace the old `CNAME wa` record with an **A** record:
   - Type: `A`
   - Name: `wa`
   - IPv4 address: `<VPS_IP>`
   - Proxy status: Proxied (with SSL/TLS mode **Full** — Caddy already listens on both `80` and `443`)
2. Caddy immediately serves `https://wa.uniquehavenhomesstay.com` with no extra server changes needed.
