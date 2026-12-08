/**
 * TUHH Laptop Startup / Wake WhatsApp Health Notifier
 * - Checks Raspberry Pi (https://wa.uniquehavenhomesstay.com) FIRST.
 * - If Pi is offline, launches local start-windows.bat terminal (Windows) / start-mac.command (Mac)
 *   and waits until localhost:3000 WhatsApp is connected.
 * - Sends automatic status summary to configured reminder phone (default 919454470872).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

const BOT_DIR = __dirname;
const AUTH_DIR = path.join(BOT_DIR, 'auth_session');
const CONFIG_FILE = path.join(AUTH_DIR, 'config.json');
const STATE_FILE = path.join(AUTH_DIR, 'last_startup_notify.json');
const LOCK_FILE = path.join(AUTH_DIR, 'startup_check.lock');
const LOG_FILE = path.join(AUTH_DIR, 'startup_check.log');

const VPS_URL = 'https://tuhh-gw.103-169-176-42.sslip.io';
const PI_URL = 'https://wa.uniquehavenhomesstay.com';
const LOCAL_URL = 'http://localhost:3000';
const SUPABASE_URL = 'https://vxxmigdzimnrbbmkjzoa.supabase.co';
const SUPABASE_KEY = 'sb_publishable_ZgssvBczAg9TPv4ihN8IfQ_FPcEnq1F';
const COOLDOWN_MS = 10 * 60 * 1000; // 10 min cooldown between unlock wakes in same boot
const FORCE = process.argv.includes('--force');

async function getRemoteGatewayCandidates(cfg) {
  const candidates = [];
  const addUrl = (raw) => {
    const u = String(raw || '').trim().replace(/\/+$/, '');
    if (!u || u.includes('localhost') || u.includes('127.0.0.1') || u.includes('onrender.com')) return;
    if (!candidates.includes(u)) candidates.push(u);
  };
  if (cfg && cfg.gateway_mode !== 'local') {
    addUrl(cfg.gateway_url);
  }
  try {
    const supaRes = await fetchJsonTimeout(
      `${SUPABASE_URL}/rest/v1/app_settings?key=eq.whatsapp_hub_config&select=value`,
      { headers: { apikey: SUPABASE_KEY } },
      4500
    );
    if (supaRes.ok && Array.isArray(supaRes.data) && supaRes.data[0]?.value) {
      const parsed = JSON.parse(supaRes.data[0].value);
      if (parsed && parsed.gateway_mode !== 'local') addUrl(parsed.gateway_url);
    }
  } catch (e) {}
  addUrl(VPS_URL);
  addUrl(PI_URL);
  return candidates;
}

function appendLog(msg) {
  try {
    fs.mkdirSync(AUTH_DIR, { recursive: true });
    const line = `[${new Date().toISOString()}] ${msg}\n`;
    fs.appendFileSync(LOG_FILE, line, 'utf8');
  } catch (e) {}
}

function readJsonSafe(file) {
  try {
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {}
  return null;
}

function normalizePhone(raw) {
  const first = String(raw || '919454470872').split(/[,\n/]+/)[0].trim();
  const digits = first.replace(/\D/g, '');
  if (!digits) return '919454470872';
  return digits.length === 10 ? '91' + digits : digits;
}

async function fetchJsonTimeout(url, options = {}, timeoutMs = 6000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: ctrl.signal });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : {}; } catch (e) {}
    return { ok: res.ok, status: res.status, data: json, raw: text };
  } finally {
    clearTimeout(timer);
  }
}

function acquireLock() {
  try {
    fs.mkdirSync(AUTH_DIR, { recursive: true });
    if (fs.existsSync(LOCK_FILE)) {
      const stat = fs.statSync(LOCK_FILE);
      if (Date.now() - stat.mtimeMs < 90000) return false;
    }
    fs.writeFileSync(LOCK_FILE, String(process.pid), 'utf8');
    return true;
  } catch (e) { return true; }
}

function releaseLock() {
  try { fs.unlinkSync(LOCK_FILE); } catch (e) {}
}

function shouldSkipCooldown() {
  if (FORCE) return false;
  const prev = readJsonSafe(STATE_FILE);
  if (!prev || !prev.lastSentAt) return false;
  const currentBootApprox = Date.now() - Math.round(os.uptime() * 1000);
  const sameBoot = prev.bootTimeMs && Math.abs(currentBootApprox - prev.bootTimeMs) < 120000;
  if (!sameBoot) return false; // Always notify after fresh PC boot/reboot
  return (Date.now() - prev.lastSentAt) < COOLDOWN_MS;
}

function launchLocalBotVisible() {
  if (os.platform() === 'win32') {
    try {
      const out = execFileSync('schtasks.exe', ['/Run', '/TN', 'TUHH_WhatsApp_Local_Backup'], {
        encoding: 'utf8',
        windowsHide: true,
        timeout: 8000
      });
      appendLog('Launched TUHH_WhatsApp_Local_Backup task: ' + String(out || '').trim());
      return;
    } catch (e) {
      appendLog('schtasks fallback note: ' + (e.message || e));
    }
    try {
      const batPath = path.join(BOT_DIR, 'start-windows.bat').replace(/'/g, "''");
      const workDir = BOT_DIR.replace(/'/g, "''");
      const psCmd = `Start-Process -FilePath '${batPath}' -WorkingDirectory '${workDir}' -WindowStyle Normal`;
      execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', psCmd], {
        cwd: BOT_DIR,
        windowsHide: true,
        timeout: 8000
      });
      appendLog('Launched start-windows.bat visible terminal via Start-Process');
    } catch (e2) {
      appendLog('ERROR launching start-windows.bat: ' + (e2.message || e2));
    }
  } else if (os.platform() === 'darwin') {
    const cmdPath = path.join(BOT_DIR, 'start-mac.command');
    const child = spawn('open', [cmdPath], { cwd: BOT_DIR, detached: true, stdio: 'ignore' });
    child.unref();
    appendLog('Launched start-mac.command');
  }
}

async function waitForNetwork() {
  for (let i = 0; i < 12; i++) {
    try {
      const r = await fetchJsonTimeout('https://airbnbmanager.github.io/sw.js', { method: 'HEAD' }, 3000);
      if (r.status > 0) return true;
    } catch (e) {}
    await new Promise(r => setTimeout(r, 2500));
  }
  return false;
}

async function main() {
  if (shouldSkipCooldown()) {
    appendLog('Skipped due to 10-min same-boot unlock cooldown');
    return;
  }
  if (!acquireLock()) {
    appendLog('Skipped because another startup check is already in progress');
    return;
  }

  try {
    const cfg = readJsonSafe(CONFIG_FILE) || {};
    const targetPhone = normalizePhone(cfg.reminder_phones);

    await waitForNetwork();

    let activeUrl = null;
    let gatewayLabel = '';
    let noteLine = '';
    let waStatus = null;

    // 1. Check Primary 24x7 Cloud VPS / Raspberry Pi first (from local config, Supabase, then default domain)
    const remoteCandidates = await getRemoteGatewayCandidates(cfg);
    for (const remoteUrl of remoteCandidates) {
      try {
        const remoteRes = await fetchJsonTimeout(remoteUrl + '/status', {}, 6500);
        if (remoteRes.ok && remoteRes.data && remoteRes.data.connected) {
          activeUrl = remoteUrl;
          gatewayLabel = remoteUrl.includes('sslip.io')
            ? '☁️ Cloud VPS 24×7 (Primary)'
            : '☁️ 24×7 Cloud / Pi Gateway (Primary)';
          waStatus = remoteRes.data;
          noteLine = '24×7 Cloud Server online hai (Windows/Mac backup band rakha gaya hai).';
          break;
        }
      } catch (e) {}
    }

    // 2. Fallback to Local Windows / Mac Gateway if remote 24x7 gateway is offline
    if (!activeUrl) {
      let localUp = false;
      try {
        const locCheck = await fetchJsonTimeout(LOCAL_URL + '/status', {}, 2500);
        if (locCheck.ok && locCheck.data) {
          localUp = true;
          if (locCheck.data.connected) {
            activeUrl = LOCAL_URL;
            waStatus = locCheck.data;
          }
        }
      } catch (e) {}

      if (!localUp) {
        launchLocalBotVisible();
      }

      if (!activeUrl) {
        for (let i = 0; i < 22; i++) {
          await new Promise(r => setTimeout(r, 2000));
          try {
            const poll = await fetchJsonTimeout(LOCAL_URL + '/status', {}, 2500);
            if (poll.ok && poll.data && poll.data.connected) {
              activeUrl = LOCAL_URL;
              waStatus = poll.data;
              break;
            }
          } catch (e) {}
        }
      }

      if (activeUrl) {
        const osLabel = os.platform() === 'darwin' ? '💻 Mac Local Server (Backup)' : '💻 Windows Local Server (Backup)';
        gatewayLabel = osLabel;
        noteLine = 'Cloud VPS / Pi offline hai, isliye Local Gateway auto-start / active hai.';
      }
    }

    if (!activeUrl || !waStatus) {
      appendLog('ERROR: Neither Pi nor Local WhatsApp connected within timeout');
      return;
    }

    const rawJid = waStatus.user?.id || '';
    const connectedNum = rawJid.split(':')[0] || rawJid.split('@')[0] || '919194109911';
    const istTime = new Date().toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });

    const text =
      `💻 *TUHH Laptop Startup Status*\n` +
      `✅ Sab kuch proper chal raha hai!\n` +
      `📡 *Active Gateway:* ${gatewayLabel}\n` +
      `📱 *WhatsApp:* Connected (+${connectedNum})\n` +
      `ℹ️ *Note:* ${noteLine}\n` +
      `⏰ *Time:* ${istTime}`;

    const sendRes = await fetchJsonTimeout(activeUrl + '/send-message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: targetPhone,
        message: text,
        isGroup: false,
        type: 'laptop_startup_status',
        guestName: 'Laptop Startup Status'
      })
    }, 10000);

    if (sendRes.ok && sendRes.data?.ok) {
      fs.writeFileSync(STATE_FILE, JSON.stringify({
        lastSentAt: Date.now(),
        bootTimeMs: Date.now() - Math.round(os.uptime() * 1000),
        gateway: gatewayLabel,
        messageId: sendRes.data.messageId || null
      }, null, 2), 'utf8');
      appendLog(`OK: Sent startup report via ${gatewayLabel} to ${targetPhone} (${sendRes.data.messageId})`);
    } else {
      appendLog(`SEND_FAIL: status=${sendRes.status} body=${sendRes.raw}`);
    }
  } finally {
    releaseLock();
  }
}

main().catch(err => {
  appendLog('FATAL: ' + (err && err.stack ? err.stack : err));
  releaseLock();
  process.exit(1);
});
