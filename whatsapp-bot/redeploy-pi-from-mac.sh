#!/usr/bin/env bash
# 1-Command Automatic Raspberry Pi WhatsApp Gateway Recovery (from macOS)
# Usage: bash whatsapp-bot/redeploy-pi-from-mac.sh [pi_host] [pi_user] [cert_pem_path]
set -e

PI_HOST="${1:-}"
PI_USER="${2:-praveen}"
CERT_PATH="${3:-}"
BOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$BOT_DIR/.." && pwd)"

echo "================================================================"
echo "  TUHH Raspberry Pi Auto-Installer & Session Recovery (macOS)"
echo "================================================================"

if [ -z "$PI_HOST" ]; then
  for cand in tuhh.local raspberrypi.local tuhh; do
    if nc -z -w 2 "$cand" 22 >/dev/null 2>&1; then
      PI_HOST="$cand"
      break
    fi
  done
fi
if [ -z "$PI_HOST" ]; then
  read -r -p "Enter Raspberry Pi IP or hostname (e.g. tuhh.local): " PI_HOST
fi
[ -n "$PI_HOST" ] || { echo "❌ Pi host is required."; exit 1; }
echo "[OK] Target Raspberry Pi: ${PI_USER}@${PI_HOST}"

if [ ! -f "$HOME/.ssh/id_ed25519" ]; then
  mkdir -p "$HOME/.ssh"
  ssh-keygen -t ed25519 -N "" -f "$HOME/.ssh/id_ed25519"
fi
PUB_KEY="$(tr -d "\r\n" < "$HOME/.ssh/id_ed25519.pub")"

if ! ssh -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=5 "${PI_USER}@${PI_HOST}" "echo KEY_OK" >/dev/null 2>&1; then
  echo "[AUTH] Installing SSH key on Pi (enter Pi password once)..."
  ssh -o StrictHostKeyChecking=accept-new "${PI_USER}@${PI_HOST}" "mkdir -p ~/.ssh && chmod 700 ~/.ssh && grep -qxF '$PUB_KEY' ~/.ssh/authorized_keys 2>/dev/null || echo '$PUB_KEY' >> ~/.ssh/authorized_keys; chmod 600 ~/.ssh/authorized_keys"
fi

# Stop any local Mac WhatsApp bot first so Pi never hits Reason: 440 conflict
launchctl unload "$HOME/Library/LaunchAgents/com.uhhs.whatsappbot.plist" >/dev/null 2>&1 || true
pkill -f "whatsapp-bot/server.js" >/dev/null 2>&1 || true

if [ -z "$CERT_PATH" ]; then
  CERT_PATH="$(ls -t "$HOME"/Downloads/cert*.pem 2>/dev/null | head -n 1 || true)"
  [ -z "$CERT_PATH" ] && [ -f "$HOME/.cloudflared/cert.pem" ] && CERT_PATH="$HOME/.cloudflared/cert.pem"
fi

TMP_TAR="/tmp/tuhh-wb-$$.tar.gz"
trap "rm -f "$TMP_TAR"" EXIT
tar --exclude="node_modules" -czf "$TMP_TAR" -C "$REPO_ROOT" whatsapp-bot
scp -o BatchMode=yes "$TMP_TAR" "${PI_USER}@${PI_HOST}:/tmp/wb.tar.gz"

if [ -n "$CERT_PATH" ] && [ -f "$CERT_PATH" ]; then
  echo "[TUNNEL] Uploading Cloudflare cert: $CERT_PATH"
  ssh -o BatchMode=yes "${PI_USER}@${PI_HOST}" "mkdir -p ~/.cloudflared"
  scp -o BatchMode=yes "$CERT_PATH" "${PI_USER}@${PI_HOST}:~/.cloudflared/cert.pem"
fi

ssh -o BatchMode=yes -o ServerAliveInterval=10 "${PI_USER}@${PI_HOST}" "set -e; rm -rf ~/whatsapp-bot.bak; [ -d ~/whatsapp-bot ] && mv ~/whatsapp-bot ~/whatsapp-bot.bak; tar -xzf /tmp/wb.tar.gz -C ~; rm -f /tmp/wb.tar.gz; sed -i 's/\r$//' ~/whatsapp-bot/install-pi-auto.sh ~/whatsapp-bot/start-mac.command ~/whatsapp-bot/setup-service.sh 2>/dev/null || true; chmod +x ~/whatsapp-bot/install-pi-auto.sh; bash ~/whatsapp-bot/install-pi-auto.sh"

echo "================================================================"
curl -s https://wa.uniquehavenhomesstay.com/status || echo "Check https://wa.uniquehavenhomesstay.com/status in 15s"
echo ""
