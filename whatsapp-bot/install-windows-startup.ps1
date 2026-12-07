<#
.SYNOPSIS
  Registers Windows logon & unlock auto-check that verifies Pi/Windows WhatsApp gateway
  and sends status to 9454470872 whenever the laptop opens.
#>
$ErrorActionPreference = 'Stop'
$BotDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$VbsPath = Join-Path $BotDir 'run-startup-check.vbs'
if (-not (Test-Path $VbsPath)) { throw "Missing $VbsPath" }

$TaskName = 'TUHH_WhatsApp_Startup_Health'

# Clean any legacy Startup shortcut that blindly forces start-windows.bat even when Pi is online
$legacyStartup = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Startup\TUHH_WhatsApp_Gateway.lnk'
if (Test-Path $legacyStartup) {
  $desktopBackup = Join-Path $env:USERPROFILE 'Desktop\TUHH_WhatsApp_Gateway_Backup.lnk'
  Move-Item -Path $legacyStartup -Destination $desktopBackup -Force
}

$action = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument "`"$VbsPath`"" -WorkingDirectory $BotDir
$tLogon = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME

# Also trigger on SessionUnlock (lid open / wake from sleep & unlock)
$stateChangeClass = Get-CimClass -ClassName MSFT_TaskSessionStateChangeTrigger -Namespace Root/Microsoft/Windows/TaskScheduler
$tUnlock = New-CimInstance -CimClass $stateChangeClass -ClientOnly
$tUnlock.StateChange = 8 # TASK_SESSION_UNLOCK
$tUnlock.UserId = "$env:USERDOMAIN\$env:USERNAME"
$tUnlock.Enabled = $true

$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -StartWhenAvailable `
  -ExecutionTimeLimit (New-TimeSpan -Minutes 3) `
  -MultipleInstances IgnoreNew

Register-ScheduledTask `
  -TaskName $TaskName `
  -Action $action `
  -Trigger @($tLogon, $tUnlock) `
  -Settings $settings `
  -Description 'Checks TUHH Raspberry Pi or Windows WhatsApp gateway on laptop open and sends health report via WhatsApp.' `
  -Force | Out-Null

# Also register interactive on-demand backup task so start-windows.bat opens cleanly as a visible terminal
$LocalTaskName = 'TUHH_WhatsApp_Local_Backup'
$batPath = Join-Path $BotDir 'start-windows.bat'
$localAction = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument "/c `"$batPath`"" -WorkingDirectory $BotDir
$localSettings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -MultipleInstances IgnoreNew

Register-ScheduledTask `
  -TaskName $LocalTaskName `
  -Action $localAction `
  -Settings $localSettings `
  -Description 'Launches visible Windows Local WhatsApp Gateway terminal when Raspberry Pi is offline.' `
  -Force | Out-Null

Write-Host "[OK] Scheduled Tasks '$TaskName' and '$LocalTaskName' registered." -ForegroundColor Green
Get-ScheduledTask -TaskName $TaskName,$LocalTaskName | Select-Object TaskName,State | Format-Table -AutoSize
