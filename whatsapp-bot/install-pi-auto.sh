#!/usr/bin/env bash
# TUHH WhatsApp Gateway — Full Idempotent Raspberry Pi OS Setup & Recovery Script
# Works on fresh 64-bit Raspberry Pi OS (Debian 12/13 arm64) and handles interrupted dpkg states.
set -e

REPO_URL="https://github.com/airbnbmanager/airbnbmanager.github.io.git"
BOT_DIR="$HOME/whatsapp-bot"
TUNNEL_NAME="${TUNNEL_NAME:-tuhh-bot}"
TUNNEL_HOSTNAME="${TUNNEL_HOSTNAME:-wa.uniquehavenhomesstay.com}"
PI_USER="$(whoami)"
PI_HOME="$HOME"

echo "================================================================"
echo "  TUHH WHATSAPP GATEWAY — RASPBERRY PI AUTO INSTALLER"
echo "  User: $PI_USER | Host: $(hostname) | Arch: $(uname -m)"
echo "================================================================"

# 1. Set IST timezone for accurate 6 PM / 7 PM / 11 PM schedules
if command -v timedatectl >/dev/null 2>&1; then
  echo "[1/6] Setting timezone to Asia/Kolkata..."
  sudo timedatectl set-timezone Asia/Kolkata || true
fi

# 2. Recover interrupted dpkg state if any, then install base packages + Node.js >= 18 + npm
echo "[2/6] Installing Node.js, npm, git, rsync..."
if dpkg -s nodejs 2>/dev/null | grep -q "Status: install ok half-"; then
  sudo dpkg --remove --force-remove-reinstreq nodejs || true
fi
sudo dpkg --configure -a || true
sudo apt-get update -qq
sudo apt-get install -y -qq ca-certificates curl gnupg rsync git psmisc

NEED_NODE_INSTALL=0
if ! command -v node >/dev/null 2>&1; then
  NEED_NODE_INSTALL=1
else
  NODE_MAJ="$(node -v | sed "s/^v//" | cut -d. -f1)"
  if [ "${NODE_MAJ:-0}" -lt 18 ]; then NEED_NODE_INSTALL=1; fi
fi

if [ "$NEED_NODE_INSTALL" -eq 1 ]; then
  if ! sudo apt-get install -y -qq nodejs npm 2>/dev/null; then
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt-get install -y -qq nodejs
  fi
fi
command -v npm >/dev/null 2>&1 || sudo apt-get install -y -qq npm

# 3. Install pm2 & cloudflared
echo "[3/6] Installing pm2 and cloudflared..."
command -v pm2 >/dev/null 2>&1 || sudo npm install -g pm2

if ! command -v cloudflared >/dev/null 2>&1; then
  DPKG_ARCH="$(dpkg --print-architecture)"
  case "$DPKG_ARCH" in
    arm64) CF_DEB="cloudflared-linux-arm64.deb" ;;
    armhf) CF_DEB="cloudflared-linux-armhf.deb" ;;
    amd64) CF_DEB="cloudflared-linux-amd64.deb" ;;
    *) CF_DEB="cloudflared-linux-arm64.deb" ;;
  esac
  curl -fsSL "https://github.com/cloudflare/cloudflared/releases/latest/download/${CF_DEB}" -o /tmp/cloudflared.deb
  sudo dpkg -i /tmp/cloudflared.deb
  rm -f /tmp/cloudflared.deb
fi
echo "  -> NODE=$(node -v) NPM=$(npm -v) PM2=$(pm2 -v) CF=$(cloudflared --version | head -n1)"

# 4. Ensure ~/whatsapp-bot exists (either pre-uploaded with auth_session or cloned from GitHub)
echo "[4/6] Preparing ~/whatsapp-bot..."
if [ ! -f "$BOT_DIR/server.js" ]; then
  TMP_CLONE="/tmp/tuhh-repo-$$"
  rm -rf "$TMP_CLONE"
  git clone --depth 1 --filter=blob:none --sparse "$REPO_URL" "$TMP_CLONE"
  (cd "$TMP_CLONE" && git sparse-checkout set whatsapp-bot)
  mkdir -p "$BOT_DIR"
  rsync -a --exclude="auth_session" --exclude="node_modules" "$TMP_CLONE/whatsapp-bot/" "$BOT_DIR/"
  rm -rf "$TMP_CLONE"
fi

cd "$BOT_DIR"
npm install --omit=dev --no-audit --no-fund
node --check server.js

# 5. Register pm2 service and auto-start on boot
echo "[5/6] Configuring pm2 startup service (tuhh-whatsapp)..."
pm2 delete tuhh-whatsapp >/dev/null 2>&1 || true
pm2 start server.js --name tuhh-whatsapp --time
pm2 save
STARTUP_CMD="$(pm2 startup systemd -u "$PI_USER" --hp "$PI_HOME" | grep -E "^sudo " | tail -n 1 || true)"
if [ -n "$STARTUP_CMD" ]; then
  eval "$STARTUP_CMD" || true
else
  sudo env PATH="$PATH:/usr/bin:/usr/local/bin" pm2 startup systemd -u "$PI_USER" --hp "$PI_HOME" || true
fi
pm2 save

# 6. Configure Cloudflare Tunnel if origin cert.pem is present
echo "[6/6] Configuring Cloudflare HTTPS Tunnel ($TUNNEL_HOSTNAME)..."
CERT_SRC="$PI_HOME/.cloudflared/cert.pem"
if [ -f "$CERT_SRC" ]; then
  chmod 600 "$CERT_SRC"
  sudo cloudflared service uninstall >/dev/null 2>&1 || true
  killall cloudflared >/dev/null 2>&1 || true
  rm -f "$PI_HOME/.cloudflared/"*.json
  cloudflared tunnel cleanup "$TUNNEL_NAME" >/dev/null 2>&1 || true
  cloudflared tunnel delete -f "$TUNNEL_NAME" >/dev/null 2>&1 || true
  OUT="$(cloudflared tunnel create "$TUNNEL_NAME")"
  echo "$OUT"
  TID="$(echo "$OUT" | grep -oE "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}" | head -n 1)"
  if [ -z "$TID" ]; then
    echo "[ERROR] Failed to parse tunnel ID from cloudflared output."
    exit 1
  fi
  cat > "$PI_HOME/.cloudflared/config.yml" <<EOF
tunnel: ${TID}
credentials-file: /etc/cloudflared/${TID}.json

ingress:
  - hostname: ${TUNNEL_HOSTNAME}
    service: http://localhost:3000
  - service: http_status:404
EOF
  sudo mkdir -p /etc/cloudflared
  sudo cp "$PI_HOME/.cloudflared/config.yml" /etc/cloudflared/config.yml
  sudo cp "$PI_HOME/.cloudflared/${TID}.json" "/etc/cloudflared/${TID}.json"
  sudo chmod 600 "/etc/cloudflared/${TID}.json"
  cloudflared tunnel route dns -f "$TUNNEL_NAME" "$TUNNEL_HOSTNAME"
  sudo cloudflared service install
  sudo systemctl enable cloudflared
  sudo systemctl restart cloudflared
else
  echo "[INFO] ~/.cloudflared/cert.pem not found — skipping HTTPS tunnel setup."
  echo "       Copy your Cloudflare Origin cert.pem to ~/.cloudflared/cert.pem and re-run install-pi-auto.sh later."
fi

sleep 8
echo "================================================================"
echo "  INSTALL COMPLETE!"
curl -s http://localhost:3000/status || true
echo ""
pm2 ls --no-color
echo "  If disconnected, open http://$(hostname -I | awk "{print \$1}"):3000/qr to link WhatsApp."
echo "================================================================"
