# 💻 Fresh Windows / PC Setup & Reset Checklist (TUHH CRM + WhatsApp Gateway)

> **Important:** Your WhatsApp Bot runs **24×7 independently on Raspberry Pi 400 (`https://wa.uniquehavenhomesstay.com`)**, so resetting or reinstalling Windows will **NOT** stop WhatsApp automation as long as your Pi remains powered on & connected to Wi-Fi.

---

## 📦 Step 1: Copy These 3 Local Folders/Files BEFORE Resetting Windows

GitHub does **not** store private credentials (`.gitignore` excludes them). Copy these to a USB pen drive / Google Drive before formatting C: drive:

1. **Cloudflare Origin Certificate (for Pi HTTPS Tunnel recovery):**
   - `C:\Users\Praveen singh\Downloads\cert (2).pem`
2. **SSH Keys (for passwordless access to Raspberry Pi):**
   - `C:\Users\Praveen singh\.ssh\id_ed25519`
   - `C:\Users\Praveen singh\.ssh\id_ed25519.pub`
3. **WhatsApp Session & Config (for local Windows/Mac backup):**
   - `C:\airbnbmanager.github.io\whatsapp-bot\auth_session\` (entire folder)

---

## 🛠️ Step 2: Fresh Windows Install Recommendations (Prevent Reboot / BSOD `0x9F`)

- Install **stable Windows 11 Home/Pro** (avoid Insider Canary/Dev builds).
- Right after Windows setup, run **Windows Update + HP Support Assistant** so these 2020 drivers get updated properly:
  - **Realtek PCIE CardReader (`RTS525A`)**
  - **Intel(R) Wi-Fi 6 AX201 160MHz**
  - **Intel(R) Iris(R) Xe Graphics**
- **Tip:** Do not leave faulty/unreadable microSD cards sitting inside the laptop's SD card slot — `Realtek PCIE CardReader` power-sleep bug (`0x0000009f DRIVER_POWER_STATE_FAILURE`) triggers instant BSOD reboots when a card stalls power transitions.

---

## ⚡ Step 3: Post-Reset Restore (5 Minutes)

1. Install **Git for Windows** (`https://git-scm.com/download/win`) and **Node.js 20+ LTS** (`https://nodejs.org`).
2. Clone the repository in PowerShell:
   ```powershell
   git clone https://github.com/airbnbmanager/airbnbmanager.github.io.git C:\airbnbmanager.github.io
   ```
3. Paste your backed-up files from Step 1 back into:
   - `C:\Users\Praveen singh\Downloads\cert (2).pem`
   - `C:\Users\Praveen singh\.ssh\`
   - `C:\airbnbmanager.github.io\whatsapp-bot\auth_session\`
4. Install Windows startup health checker & backup dependencies (only installs packages; startup script keeps Pi default and auto-starts Windows only if Pi is offline):
   ```powershell
   cd C:\airbnbmanager.github.io\whatsapp-bot
   npm install --omit=dev
   powershell -ExecutionPolicy Bypass -File C:\airbnbmanager.github.io\whatsapp-bot\install-windows-startup.ps1
   ```
5. Verify Raspberry Pi gateway is live:
   ```powershell
   Invoke-RestMethod https://wa.uniquehavenhomesstay.com/status
   ```
6. Open CRM (`https://airbnbmanager.github.io/admin.html`) -> sign in -> WhatsApp Hub automatically connects to Raspberry Pi (`https://wa.uniquehavenhomesstay.com`).
   - If you ever need **Windows Backup** when Pi is offline, just double-click `C:\airbnbmanager.github.io\whatsapp-bot\start-windows.bat` (make sure Pi bot is stopped first!).
   - If you ever need to **re-deploy Raspberry Pi from fresh PC**, run:
     ```powershell
     powershell -ExecutionPolicy Bypass -File C:\airbnbmanager.github.io\whatsapp-bot\redeploy-pi-from-windows.ps1
     ```
