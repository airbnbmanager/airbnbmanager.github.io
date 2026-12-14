#!/usr/bin/env bash
# TUHH WhatsApp Automation Gateway — macOS Launcher (Apple Silicon & Intel)
set -u
cd "$(dirname "$0")" || exit 1

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if [ -d "$HOME/.nvm/versions/node" ]; then
  LATEST_NVM="$(ls -1d "$HOME/.nvm/versions/node"/v* 2>/dev/null | sort -V | tail -n 1)"
  [ -n "$LATEST_NVM" ] && export PATH="$LATEST_NVM/bin:$PATH"
fi

echo "================================================================"
echo "   THE UNIQUE HAVEN HOMES - WHATSAPP GATEWAY (macOS)"
echo "   Identity: The Unique Haven Homes (+91 9194109911)"
echo "================================================================"
echo ""

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js is not installed!"
  echo "Install via: brew install node   OR   https://nodejs.org"
  read -r -p "Press Enter to exit..."
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "[INFO] First time setup: Installing dependencies..."
  npm install --omit=dev || { echo "[ERROR] npm install failed."; read -r -p "Press Enter to exit..."; exit 1; }
  echo "[SUCCESS] Dependencies installed!"
  echo ""
fi

echo "[INFO] Starting WhatsApp Gateway on http://localhost:3000 ..."
echo "[INFO] To link WhatsApp: Open http://localhost:3000/qr in Chrome/Safari"
echo "[INFO] To stop: Press Ctrl + C"
echo ""

trap 'echo ""; echo "[INFO] Stopping WhatsApp Gateway."; exit 0' INT TERM
while true; do
  node server.js
  echo ""
  echo "[WARNING] WhatsApp Gateway stopped or disconnected. Restarting in 5 seconds..."
  sleep 5
done
