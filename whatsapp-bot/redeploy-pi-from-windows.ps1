<#
.SYNOPSIS
  1-Command Automatic Raspberry Pi WhatsApp Gateway Recovery / Redeploy (from Windows).
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\whatsapp-bot\redeploy-pi-from-windows.ps1
  powershell -ExecutionPolicy Bypass -File .\whatsapp-bot\redeploy-pi-from-windows.ps1 -PiHost 10.129.10.25 -PiUser praveen
#>
param(
  [string]$PiHost = '',
  [string]$PiUser = 'praveen',
  [string]$CertPath = ''
)

$ErrorActionPreference = 'Stop'
$BotDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $BotDir

Write-Host "================================================================" -ForegroundColor Cyan
Write-Host "  TUHH Raspberry Pi Auto-Installer & Session Recovery (Windows)" -ForegroundColor Cyan
Write-Host "================================================================" -ForegroundColor Cyan

# 1. Discover Pi IP / hostname if not specified
if (-not $PiHost) {
  foreach ($candidate in @('tuhh.local', 'raspberrypi.local', 'tuhh')) {
    try {
      $tcp = New-Object System.Net.Sockets.TcpClient
      $iar = $tcp.BeginConnect($candidate, 22, $null, $null)
      if ($iar.AsyncWaitHandle.WaitOne(1200, $false) -and $tcp.Connected) {
        $tcp.Close()
        $PiHost = $candidate
        break
      }
      $tcp.Close()
    } catch {}
  }
}

if (-not $PiHost) {
  Write-Host "[INFO] Scanning local Wi-Fi/LAN subnet for SSH port 22..." -ForegroundColor Yellow
  $scanScript = @'
const os = require('os'), net = require('net');
const pfxs = new Set();
for (const ifs of Object.values(os.networkInterfaces())) {
  for (const x of ifs) {
    if (x.family === 'IPv4' && !x.internal && !x.address.startsWith('169.254.')) {
      pfxs.add(x.address.split('.').slice(0, 3).join('.'));
    }
  }
}
(async () => {
  for (const pfx of pfxs) {
    const ips = Array.from({ length: 254 }, (_, i) => `${pfx}.${i + 1}`);
    const hits = (await Promise.all(ips.map(ip => new Promise(res => {
      const s = new net.Socket(); let done = false;
      const fin = ok => { if (!done) { done = true; s.destroy(); res(ok ? ip : null); } };
      s.setTimeout(700); s.on('connect', () => fin(true)); s.on('timeout', () => fin(false)); s.on('error', () => fin(false));
      s.connect(22, ip);
    })))).filter(Boolean);
    for (const h of hits) console.log(h);
  }
})();
'@
  $foundIps = @($scanScript | node - 2>$null | Where-Object { $_ -match '^\d+\.\d+\.\d+\.\d+$' })
  if ($foundIps.Count -eq 1) {
    $PiHost = $foundIps[0]
  } elseif ($foundIps.Count -gt 1) {
    Write-Host "Multiple SSH hosts found: $($foundIps -join ', ')" -ForegroundColor Yellow
    $PiHost = Read-Host "Enter Raspberry Pi IP/hostname"
  }
}

if (-not $PiHost) {
  throw "Could not find Raspberry Pi on network. Make sure Pi is powered on, on the same Wi-Fi, and pass -PiHost <IP>."
}
Write-Host "[OK] Target Raspberry Pi: $PiUser@$PiHost" -ForegroundColor Green

# 2. Ensure SSH key is present & installed on Pi
$sshDir = Join-Path $env:USERPROFILE '.ssh'
$keyPath = Join-Path $sshDir 'id_ed25519'
if (-not (Test-Path $keyPath)) {
  New-Item -ItemType Directory -Force -Path $sshDir | Out-Null
  ssh-keygen -t ed25519 -N '""' -f $keyPath | Out-Null
}
$pubKey = (Get-Content "$keyPath.pub" -Raw).Trim()

ssh -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=5 "$PiUser@$PiHost" "echo KEY_OK" 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
  ssh-keygen -R "$PiHost" 2>$null | Out-Null
  Write-Host "[AUTH] Installing SSH public key on Pi (enter Pi user password once when prompted)..." -ForegroundColor Yellow
  ssh -o StrictHostKeyChecking=accept-new "$PiUser@$PiHost" "mkdir -p ~/.ssh && chmod 700 ~/.ssh && grep -qxF '$pubKey' ~/.ssh/authorized_keys 2>/dev/null || echo '$pubKey' >> ~/.ssh/authorized_keys; chmod 600 ~/.ssh/authorized_keys"
  if ($LASTEXITCODE -ne 0) { throw "SSH key installation failed." }
}

# 3. Stop local Windows bot & prevent auto-Startup collision (Reason: 440)
Write-Host "[HANDOFF] Stopping any running Windows local WhatsApp bot..." -ForegroundColor Yellow
Get-CimInstance Win32_Process | Where-Object {
  ($_.Name -eq 'cmd.exe' -and $_.CommandLine -like '*start-windows*') -or
  ($_.Name -eq 'node.exe' -and $_.CommandLine -like '*server.js*')
} | ForEach-Object {
  Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
}
$startupLnk = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Startup\TUHH_WhatsApp_Gateway.lnk'
$desktopLnk = Join-Path $env:USERPROFILE 'Desktop\TUHH_WhatsApp_Gateway_Backup.lnk'
if (Test-Path $startupLnk) {
  Move-Item -Path $startupLnk -Destination $desktopLnk -Force
  Write-Host "[OK] Moved Windows Startup shortcut to Desktop backup so it won't conflict on reboot." -ForegroundColor Green
}

# 4. Locate Cloudflare tunnel origin cert (optional, needed only to provision HTTPS tunnel)
if (-not $CertPath) {
  $certCandidates = @()
  $dl = Join-Path $env:USERPROFILE 'Downloads'
  if (Test-Path $dl) {
    $certCandidates += Get-ChildItem -Path $dl -Filter 'cert*.pem' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending
  }
  $cfLocal = Join-Path $env:USERPROFILE '.cloudflared\cert.pem'
  if (Test-Path $cfLocal) { $certCandidates += Get-Item $cfLocal }
  if ($certCandidates.Count -gt 0) { $CertPath = $certCandidates[0].FullName }
}

# 5. Package whatsapp-bot + auth_session (excluding node_modules) and upload
$tmpTar = Join-Path $env:TEMP ("tuhh-wb-" + [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() + ".tar.gz")
tar --exclude="node_modules" -czf "$tmpTar" -C "$RepoRoot" whatsapp-bot
if ($LASTEXITCODE -ne 0) { throw "Failed to archive whatsapp-bot directory." }

try {
  scp -o BatchMode=yes "$tmpTar" "${PiUser}@${PiHost}:/tmp/wb.tar.gz"
  if ($LASTEXITCODE -ne 0) { throw "SCP upload of whatsapp-bot failed." }

  if ($CertPath -and (Test-Path $CertPath)) {
    Write-Host "[TUNNEL] Uploading Cloudflare cert: $CertPath" -ForegroundColor Cyan
    ssh -o BatchMode=yes "${PiUser}@${PiHost}" "mkdir -p ~/.cloudflared"
    scp -o BatchMode=yes "$CertPath" "${PiUser}@${PiHost}:~/.cloudflared/cert.pem"
    if ($LASTEXITCODE -ne 0) { throw "SCP upload of Cloudflare cert failed." }
  } else {
    Write-Host "[WARN] No cert*.pem found in Downloads. Bot will run locally on Pi; add cert.pem later to enable HTTPS tunnel." -ForegroundColor Yellow
  }
} finally {
  Remove-Item $tmpTar -Force -ErrorAction SilentlyContinue
}

# 6. Extract and run install-pi-auto.sh on Raspberry Pi
Write-Host "[INSTALL] Running install-pi-auto.sh on Raspberry Pi (takes ~2-4 mins on fresh OS)..." -ForegroundColor Cyan
$remoteExec = @'
set -e
rm -rf ~/whatsapp-bot.bak
[ -d ~/whatsapp-bot ] && mv ~/whatsapp-bot ~/whatsapp-bot.bak
tar -xzf /tmp/wb.tar.gz -C ~
rm -f /tmp/wb.tar.gz
sed -i 's/\r$//' ~/whatsapp-bot/install-pi-auto.sh ~/whatsapp-bot/start-mac.command ~/whatsapp-bot/setup-service.sh 2>/dev/null || true
chmod +x ~/whatsapp-bot/install-pi-auto.sh
bash ~/whatsapp-bot/install-pi-auto.sh
'@ -replace "`r`n", "`n"
$b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($remoteExec))
ssh -o BatchMode=yes -o ServerAliveInterval=10 "${PiUser}@${PiHost}" "echo $b64 | base64 -d | bash"
if ($LASTEXITCODE -ne 0) { throw "Pi setup script exited with error." }

# 7. Verify public endpoint
Start-Sleep -Seconds 3
try {
  $st = Invoke-RestMethod "https://wa.uniquehavenhomesstay.com/status" -TimeoutSec 12
  Write-Host "================================================================" -ForegroundColor Green
  Write-Host "  PUBLIC HTTPS LIVE: https://wa.uniquehavenhomesstay.com" -ForegroundColor Green
  Write-Host "  Connected: $($st.connected) | Status: $($st.status)" -ForegroundColor Green
  Write-Host "================================================================" -ForegroundColor Green
} catch {
  Write-Host "[INFO] Public HTTPS check returned: $($_.Exception.Message)" -ForegroundColor Yellow
  Write-Host "Wait ~15s and check: https://wa.uniquehavenhomesstay.com/status" -ForegroundColor Yellow
}
