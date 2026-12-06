#!/usr/bin/env bash
# UHHS WhatsApp Gateway Background Service Installer (macOS launchd)
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
NODE_BIN="$(command -v node || true)"
if [ -z "$NODE_BIN" ]; then
  echo "❌ Node.js not found. Install via: brew install node (or nodejs.org)"
  exit 1
fi

if [ ! -d "$DIR/node_modules" ]; then
  echo "📦 Installing npm dependencies in $DIR..."
  (cd "$DIR" && npm install --omit=dev)
fi

mkdir -p "$HOME/Library/LaunchAgents"
TARGET="$HOME/Library/LaunchAgents/com.uhhs.whatsappbot.plist"

echo "📦 Installing UHHS WhatsApp Bot as 24/7 macOS launchd service..."
launchctl unload "$TARGET" 2>/dev/null || true

cat > "$TARGET" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.uhhs.whatsappbot</string>
    <key>ProgramArguments</key>
    <array>
        <string>${NODE_BIN}</string>
        <string>${DIR}/server.js</string>
    </array>
    <key>WorkingDirectory</key>
    <string>${DIR}</string>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>StandardOutPath</key>
    <string>/tmp/uhhs-whatsapp-bot.log</string>
    <key>StandardErrorPath</key>
    <string>/tmp/uhhs-whatsapp-bot.err.log</string>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
        <key>PORT</key>
        <string>3000</string>
    </dict>
</dict>
</plist>
EOF

chmod 644 "$TARGET"
chmod +x "$DIR/start-mac.command"
launchctl load "$TARGET"

echo "✅ macOS service registered and started!"
echo "📡 Checking status on http://localhost:3000..."
sleep 2
if curl -s http://localhost:3000/status >/dev/null 2>&1; then
  echo "🎉 WhatsApp Gateway is LIVE on http://localhost:3000!"
else
  echo "ℹ️ Gateway is starting up, check: curl http://localhost:3000/status"
fi
