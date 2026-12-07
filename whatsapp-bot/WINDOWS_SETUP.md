# 🪟 Windows Setup — WhatsApp Gateway
Identity: The Unique Haven Homes (+91 9194109911)

### Quick Start (Manual Backup):
1. Double click `start-windows.bat`.
2. Open `http://localhost:3000/qr` to link your WhatsApp.
3. Open CRM `#whatsapp-hub` to verify connection!

### Auto Startup Check + WhatsApp Notification (`9454470872`):
Run once in PowerShell to auto-check gateway on every laptop boot/unlock, auto-launch `start-windows.bat` only when Pi is offline, and send status to WhatsApp:
```powershell
powershell -ExecutionPolicy Bypass -File .\whatsapp-bot\install-windows-startup.ps1
```

Full recovery guide: See root file `FRESH_PC_SETUP.md` and `whatsapp-bot/RASPBERRY_PI_SETUP.md`.
