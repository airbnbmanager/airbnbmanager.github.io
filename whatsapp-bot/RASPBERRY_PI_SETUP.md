# 🍓 Raspberry Pi 400 — Complete Setup & Auto-Recovery Guide

**The Unique Haven Homes WhatsApp Gateway (`+91 9194109911`)** runs 24×7 on a Raspberry Pi 400 and exposes a permanent HTTPS endpoint via Cloudflare Tunnel (`https://wa.uniquehavenhomesstay.com`), with automatic fallback to **Mac / Windows Local (`http://localhost:3000`)**.

---

## 🏗️ System Architecture (What Runs Where)

| Component | Location | Role | Auto-Start / Persistence |
| :--- | :--- | :--- | :--- |
| **CRM Frontend** | `airbnbmanager.github.io` (`js/whatsapp-hub.js`) | Sends alerts & daily updates | GitHub Pages + Service Worker (`sw.js`) |
| **WhatsApp Gateway Bot** | Pi `~/whatsapp-bot/server.js` (Port `3000`) | Baileys WA Web client + schedules | `pm2` (`tuhh-whatsapp`) + `systemd` (`pm2-<user>.service`) |
| **WhatsApp Login Keys** | Pi `~/whatsapp-bot/auth_session/` | Stores linked phone & `config.json` | Backed up in local PC/Mac repo (gitignored!) |
| **Public HTTPS Tunnel** | Pi `cloudflared` tunnel `tuhh-bot` | Routes `https://wa.uniquehavenhomesstay.com` -> `localhost:3000` | `systemd` service (`cloudflared.service`) |
| **Backup Gateway (Optional)** | Mac (`start-mac.command`) or Windows (`start-windows.bat`) | Used when Pi is offline | Manual 1-click launch only |

> **⚠️ GOLDEN RULE (Prevent `Reason: 440` Disconnects):**  
> Never run two copies of the WhatsApp bot on the **same number (`+91 9194109911`)** at the same time (Pi + Windows, or Pi + Mac). Always keep only **ONE** active.

---

## ⚡ Quick Automatic Recovery (When Pi OS Corrupts or MicroSD Is Reflashed)

### Step 1: Flash Fresh 64-bit OS with Raspberry Pi Imager
1. Insert microSD card (`32 GB` recommended) into your Mac/Windows PC and open **Raspberry Pi Imager**.
2. **Device:** `Raspberry Pi 400`
3. **OS:** **Raspberry Pi OS (64-bit)** (Debian Bookworm/Trixie `aarch64` — **64-bit recommended** so modern Node & `cloudflared` arm64 run cleanly).
4. **OS Customisation -> Edit Settings:**
   - **Hostname:** `tuhh` (so `tuhh.local` works automatically)
   - **Username:** `praveen` (with your chosen password)
   - **Wi-Fi / Hotspot:** Your active Wi-Fi or Phone Hotspot SSID + Password (**Country: IN**)
   - **Services:** Enable **SSH** -> **Use password authentication**
   - **Locale:** Timezone `Asia/Kolkata`, Keyboard `us`
5. Flash the card, put it into Raspberry Pi 400, power on, and wait **60–90 seconds** for first boot on the same Wi-Fi network as your laptop/Mac.

---

### Step 2: Run 1-Command Auto-Installer

Choose **ONE** option depending on which laptop you are using right now:

#### Option A — From Windows PC (Recommended, copies your `auth_session` & `cert.pem` too)
Open PowerShell inside `C:\airbnbmanager.github.io` and run:
```powershell
powershell -ExecutionPolicy Bypass -File .\whatsapp-bot\redeploy-pi-from-windows.ps1
```
What it does automatically:
1. Auto-discovers Raspberry Pi (`tuhh.local`, `raspberrypi.local`, or subnet IP).
2. Configures passwordless SSH (`~/.ssh/id_ed25519.pub`) after asking your Pi password once.
3. Stops any running Windows local bot & moves any `Startup` shortcut to Desktop (`TUHH_WhatsApp_Gateway_Backup.lnk`) to avoid session conflicts.
4. Archives & uploads `whatsapp-bot/` + `auth_session/` + Cloudflare `cert*.pem` from `Downloads`.
5. Executes `install-pi-auto.sh` on the Pi and verifies `https://wa.uniquehavenhomesstay.com/status`.

#### Option B — From Mac (Apple Silicon or Intel)
Open Terminal inside your repo folder and run:
```bash
bash whatsapp-bot/redeploy-pi-from-mac.sh
```
*(Optional: pass IP/host explicitly, e.g. `bash whatsapp-bot/redeploy-pi-from-mac.sh tuhh.local praveen`)*

#### Option C — Directly Inside Raspberry Pi Terminal (Fresh Install Without Laptop)
If you only have keyboard/monitor plugged into the Pi itself:
```bash
curl -fsSL https://raw.githubusercontent.com/airbnbmanager/airbnbmanager.github.io/main/whatsapp-bot/install-pi-auto.sh | bash
```
- Then open `http://localhost:3000/qr` (or `http://<pi-ip>:3000/qr`) and scan QR once in WhatsApp -> **Linked Devices**.
- For permanent Cloudflare HTTPS (`wa.uniquehavenhomesstay.com`), copy your Cloudflare Origin Cert (`cert.pem`) to `/home/praveen/.cloudflared/cert.pem` (or run `cloudflared tunnel login` once) and re-run `bash ~/whatsapp-bot/install-pi-auto.sh`.

---

## 🛠️ What `install-pi-auto.sh` Installs & Configures Automatically

1. **System & Timezone:** Sets `timedatectl set-timezone Asia/Kolkata` so all daily automation schedules (`6 PM`, `7 PM`, `11 PM`) run in **IST**.
2. **Broken `dpkg` Self-Heal:** Automatically cleans interrupted `nodejs` installs if a previous apt run was cut mid-way.
3. **Runtime Packages:** Installs `Node.js 20 LTS` (`>=18`), `npm`, `rsync`, `git`, `pm2` (global), and `cloudflared` (`.deb` matching `arm64` / `armhf`).
4. **Bot Service (`pm2`):** Runs `npm install --omit=dev`, checks syntax (`node --check server.js`), starts `tuhh-whatsapp` via `pm2`, enables `systemd` boot startup (`pm2 startup systemd`), and saves process dump (`pm2 save`).
5. **Cloudflare Tunnel (`tuhh-bot`):** If `~/.cloudflared/cert.pem` is present, recreates tunnel `tuhh-bot`, routes DNS `wa.uniquehavenhomesstay.com` (`route dns -f`), writes `/etc/cloudflared/config.yml`, and enables `cloudflared.service` to survive every power outage/reboot.

---

## 🔄 Switching Between Raspberry Pi & Mac / Windows Backup

### Case 1: Pi Stops Working -> Use Mac or Windows Immediately
1. Double-click **`TUHH_WhatsApp_Gateway_Backup`** on Desktop (or `whatsapp-bot/start-windows.bat` on Windows / `whatsapp-bot/start-mac.command` on Mac).
2. If QR code is needed, open **`http://localhost:3000/qr`** (or CRM -> **WhatsApp Hub -> Scan QR**).
3. **Do NOT manually disable Pi mode unless needed:** CRM tries `https://wa.uniquehavenhomesstay.com` first and **automatically fails over** to `http://localhost:3000`, OR you can click **Mac/Win Backup** in the CRM WhatsApp Hub.

### Case 2: Returning Back to Raspberry Pi
1. **First close/stop** the local Windows or Mac terminal window (`Ctrl + C` / `launchctl unload`).
2. Start or verify the Pi service:
   ```bash
   ssh praveen@tuhh.local "pm2 restart tuhh-whatsapp && curl -s http://localhost:3000/status"
   ```
3. In CRM -> WhatsApp Control Panel / Settings, select **Raspberry Pi 400 (Default · 24×7)** and click **Save Automation Settings**.

---

## 🛡️ How to Prevent MicroSD Card Corruption in the Future

1. **Always use an Official/Good 5V 3A USB-C Power Supply** (low-voltage phone chargers cause microSD write errors and boot failures).
2. **Do not pull the power plug suddenly** while Pi is running; whenever restarting/moving the Pi, run:
   ```bash
   ssh praveen@tuhh.local "sudo poweroff"
   ```
   Wait 10 seconds for the green LED to stop blinking before unplugging power.
3. **Keep a safe local backup (never commit to Git):**
   - Your Cloudflare `cert (2).pem` file (keep safely in `Downloads/` or `~/.cloudflared/`).
   - Your `whatsapp-bot/auth_session/` folder on Windows/Mac so you don't even have to re-scan QR after recovery.
4. **Update Bot Code on Pi After Pushing CRM/Bot Changes:**
   ```bash
   scp whatsapp-bot/server.js praveen@tuhh.local:~/whatsapp-bot/ && ssh praveen@tuhh.local "pm2 restart tuhh-whatsapp"
   ```

---

## 🔍 Helpful Health & Debug Commands on Pi

```bash
# Check WhatsApp connection locally & publicly
curl -s http://localhost:3000/status
curl -s https://wa.uniquehavenhomesstay.com/status

# Check pm2 bot logs & uptime
pm2 status
pm2 logs tuhh-whatsapp --lines 50

# Restart bot or Cloudflare tunnel
pm2 restart tuhh-whatsapp
sudo systemctl status cloudflared
sudo systemctl restart cloudflared
```
