# ==============================================================================
# TUHH OFF-VPS BACKUP SYNC (Pulls latest verified backups to Windows PC)
# Usage: powershell -ExecutionPolicy Bypass -File scripts\pull_vps_backup.ps1
# Stores DB + Bot + ID Proof backups cleanly in: C:\tuhh-backups
# ==============================================================================
$ErrorActionPreference = 'Stop'

$DestRoot = 'C:\tuhh-backups'
New-Item -ItemType Directory -Force -Path $DestRoot | Out-Null

Write-Host 'Fetching latest backup filenames from Cloud VPS (103.169.176.42)...' -ForegroundColor Cyan
$latestList = ssh -o ConnectTimeout=10 root@103.169.176.42 "ls -1t /root/backups/supabase-crm-*.json.gz | head -n 1; ls -1t /root/backups/vps-bot-*.tar.gz | head -n 1; ls -1t /root/backups/supabase-storage-*.tar.gz | head -n 1"

foreach ($remotePath in ($latestList -split "`r?`n" | Where-Object { $_.Trim() })) {
  $fileName = Split-Path $remotePath -Leaf
  $localPath = Join-Path $DestRoot $fileName
  if (Test-Path $localPath) {
    Write-Host "Already synced: $fileName" -ForegroundColor DarkGray
    continue
  }
  Write-Host "Downloading $fileName -> $localPath ..." -ForegroundColor Yellow
  scp "root@103.169.176.42:$remotePath" "$localPath"
  Write-Host "Saved: $localPath" -ForegroundColor Green
}

Write-Host "`nAll latest off-VPS backups are safely stored in: $DestRoot" -ForegroundColor Green
Get-ChildItem $DestRoot | Sort-Object LastWriteTime -Descending | Select-Object -First 6 Name,Length,LastWriteTime | Format-Table -AutoSize
