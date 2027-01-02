/**
 * TUHH WhatsApp Automation Gateway & AI Agent
 * THE UNIQUE HAVEN HOMES PRIVATE LIMITED (Lucknow)
 * Powered by Baileys (Headless WhatsApp Web Protocol)
 */

const fs = require('fs');
const path = require('path');

// Load VPS/local .env cleanly without external dependencies (existing process.env wins)
(function loadDotEnv() {
  try {
    const envPath = path.join(__dirname, '.env');
    if (!fs.existsSync(envPath)) return;
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key && process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch (e) {
    console.warn('⚠️ .env loader notice:', e.message);
  }
})();

const express = require('express');
const cors = require('cors');
const qrcode = require('qrcode-terminal');
const QRCodeNode = require('qrcode');
const pino = require('pino');
const https = require('https');
const os = require('os');
const crypto = require('crypto');
let webpush = null;
try { webpush = require('web-push'); } catch (e) { console.warn('web-push not installed yet (run npm install inside whatsapp-bot):', e.message); }
const {
  getRelevantContext,
  STATIC_PROPERTIES,
  GLOBAL_FAQS,
  findPropertyMatch,
  findAllPropertyMatches,
  getPropertyPdfPath,
  getPropertyDirectoryText
} = require('./knowledge-rag');
const { parseImageWithGemini } = require('./vision-parser');
const { SafetyLimits } = require('./safety-limits');
const { GuestInviteQueue, isOptOutText } = require('./guest-invite-queue');
const { CampaignQueue } = require('./campaign-queue');
let _baileysModPromise = null;
async function getBaileys() {
  if (!_baileysModPromise) {
    _baileysModPromise = import('@whiskeysockets/baileys').then(m => ({
      makeWASocket: m.default || m.makeWASocket,
      useMultiFileAuthState: m.useMultiFileAuthState,
      DisconnectReason: m.DisconnectReason,
      fetchLatestBaileysVersion: m.fetchLatestBaileysVersion,
      fetchLatestWaWebVersion: m.fetchLatestWaWebVersion,
      Browsers: m.Browsers,
      downloadMediaMessage: m.downloadMediaMessage,
      downloadContentFromMessage: m.downloadContentFromMessage
    }));
  }
  return _baileysModPromise;
}

const app = express();
const ALLOWED_ORIGIN_RE = /^https?:\/\/((www\.)?uniquehavenhomesstay\.com|airbnbmanager\.github\.io|localhost(:\d+)?|127\.0\.0\.1(:\d+)?|tuhh-gw\.103-169-176-42\.sslip\.io)$/i;

app.use((req, res, next) => {
  const origin = req.headers.origin;
  const reqPath = String(req.path || '').replace(/\/+$/, '') || '/';
  const isPublicCorsPath = reqPath === '/health' || reqPath === '/status' || reqPath.startsWith('/api/public/') || reqPath === '/api/otp/send' || reqPath === '/api/otp/verify' || reqPath === '/api/leads/website-inquiry' || reqPath === '/api/push/vapid-key';
  if (origin && ALLOWED_ORIGIN_RE.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  } else if (isPublicCorsPath && !origin) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Secret, apikey');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});
app.use(cors({
  origin: (origin, cb) => (!origin || ALLOWED_ORIGIN_RE.test(origin)) ? cb(null, true) : cb(null, false)
}));
app.use(express.json({
  limit: '15mb',
  verify: (req, res, buf) => { req.rawBody = buf; }
}));

const BOT_ASSETS_DIR = path.join(__dirname, 'assets');
const FIROZ_PAYMENT_QR_PATH = path.join(BOT_ASSETS_DIR, 'firoz-payment-qr.png');
const COMPANY_PAYMENT_QR_PATH = path.join(BOT_ASSETS_DIR, 'company-payment-qr.png');
const BRAND_PREVIEW_PATH = path.join(__dirname, '..', 'assets', 'og-tuhh-preview.jpg');
const BRAND_LOGO_PATH = path.join(__dirname, '..', 'assets', 'logo.png');
const BRAND_PREVIEW_URL = 'https://uniquehavenhomesstay.com/assets/og-tuhh-preview.jpg';
const FIROZ_UPI_ID = '8299600709@ybl';
const FIROZ_UPI_PHONE = '+91 82996 00709';

function resolveBrandLogoFile() {
  if (fs.existsSync(BRAND_PREVIEW_PATH)) return BRAND_PREVIEW_PATH;
  if (fs.existsSync(BRAND_LOGO_PATH)) return BRAND_LOGO_PATH;
  return null;
}
if (fs.existsSync(BOT_ASSETS_DIR)) {
  app.use('/assets', express.static(BOT_ASSETS_DIR));
}

const PORT = process.env.PORT || 3000;
const BOT_VERSION = 'v677';
const DEFAULT_LEADS_GROUP_ID = '120363431219140163@g.us'; // 🎯 TUHH — Follow-up Leads (Praveen, Firoz & Shahanshah)
const LIVE_LOCATIONS_FILE = path.join(__dirname, 'auth_session', 'live_locations.json');
const GATEWAY_BASE_LABEL =
  os.platform() === 'darwin'
    ? 'Mac Local'
    : os.platform() === 'win32'
      ? 'Windows Local'
      : (os.arch() === 'x64' || os.arch() === 'amd64')
        ? 'Cloud VPS'
        : 'Raspberry Pi';

function getConnectedPhoneLabel() {
  try {
    const rawId = String(sock?.user?.id || '');
    const digits = rawId.split('@')[0].split(':')[0].replace(/\D/g, '');
    if (digits.length >= 12 && digits.startsWith('91')) {
      return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
    }
    if (digits.length >= 10) return `+${digits}`;
  } catch (e) {}
  return null;
}

function getHostLabel() {
  const num = getConnectedPhoneLabel();
  return num ? `${GATEWAY_BASE_LABEL} (${num})` : `${GATEWAY_BASE_LABEL} (QR Pending)`;
}
const AUTH_FOLDER = path.join(__dirname, 'auth_session');
const CHATS_FILE = path.join(AUTH_FOLDER, 'chats_store.json');
const AUDIT_FILE = path.join(AUTH_FOLDER, 'audit_logs.json');
const CONFIG_FILE = path.join(AUTH_FOLDER, 'config.json');
const DAILY_DISPATCH_FILE = path.join(AUTH_FOLDER, 'daily_1pm_sent.json');
const DISPATCHED_BOOKINGS_FILE = path.join(AUTH_FOLDER, 'dispatched_bookings.json');
const STAY_SUPPORT_GROUPS_FILE = path.join(AUTH_FOLDER, 'stay_support_groups.json');
const LEADS_FILE = path.join(AUTH_FOLDER, 'leads_store.json');
const TV_STORE_FILE = path.join(AUTH_FOLDER, 'tv_welcome_store.json');
const PRICING_RULES_FILE = path.join(AUTH_FOLDER, 'pricing_rules.json');
const RUNTIME_LOG_FILE = path.join(AUTH_FOLDER, 'bot_runtime.log');
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://vxxmigdzimnrbbmkjzoa.supabase.co';
const SUPABASE_PUBLIC_ANON_KEY = 'sb_publishable_ZgssvBczAg9TPv4ihN8IfQ_FPcEnq1F';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || SUPABASE_PUBLIC_ANON_KEY;
const GUEST_AUTH_SECRET = process.env.GUEST_AUTH_SECRET || process.env.ADMIN_SECRET || crypto.createHash('sha256').update(SUPABASE_KEY + '|tuhh-otp-session').digest('hex');

function getSupabaseServiceHeaders(extra = {}, overrideJwt = null) {
  const headers = { apikey: SUPABASE_KEY, ...(extra || {}) };
  if (overrideJwt) {
    headers.Authorization = `Bearer ${overrideJwt}`;
  } else if (SUPABASE_KEY && !String(SUPABASE_KEY).startsWith('sb_')) {
    headers.Authorization = `Bearer ${SUPABASE_KEY}`;
  }
  return headers;
}

function upsertVpsEnvVars(updates = {}) {
  try {
    const envPath = path.join(__dirname, '.env');
    const existingMap = {};
    if (fs.existsSync(envPath)) {
      for (const rawLine of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
        const s = rawLine.trim();
        if (!s || s.startsWith('#')) continue;
        const eq = s.indexOf('=');
        if (eq > 0) existingMap[s.slice(0, eq).trim()] = s.slice(eq + 1).trim();
      }
    }
    for (const [k, v] of Object.entries(updates || {})) {
      if (v === null || v === '') {
        delete existingMap[k];
        delete process.env[k];
      } else if (v !== undefined) {
        const cleanV = String(v).replace(/[\r\n]/g, '').trim();
        existingMap[k] = cleanV;
        process.env[k] = cleanV;
      }
    }
    const outLines = ['# TUHH WhatsApp Gateway Private Environment Secrets (Do NOT commit to git)'];
    for (const k of Object.keys(existingMap).sort()) {
      if (existingMap[k]) outLines.push(`${k}=${existingMap[k]}`);
    }
    fs.writeFileSync(envPath, outLines.join('\n') + '\n', 'utf8');
    try { fs.chmodSync(envPath, 0o600); } catch {}
    return true;
  } catch (e) {
    console.warn('⚠️ .env sync notice:', e.message);
    return false;
  }
}

if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
  console.warn('⚠️ [Security] SUPABASE_SERVICE_ROLE_KEY not set in env — falling back to SUPABASE_KEY. Add service_role key before enabling strict RLS.');
}

// ─── CENTRALIZED GATEWAY AUTH & RATE-LIMIT MIDDLEWARE ───
const CRM_MANAGER_ROLES = new Set(['owner', 'admin', 'developer', 'manager', 'moderator', 'subowner']);
const CRM_STAFF_ROLES = new Set(['owner', 'admin', 'developer', 'manager', 'moderator', 'subowner', 'caretaker', 'investor', 'accountant']);
const _crmBearerCache = new Map();
const _ipRateBuckets = new Map();

function safeConstantTimeEqual(a, b) {
  const s1 = Buffer.from(String(a || ''), 'utf8');
  const s2 = Buffer.from(String(b || ''), 'utf8');
  if (s1.length === 0 || s1.length !== s2.length) return false;
  try { return crypto.timingSafeEqual(s1, s2); } catch { return false; }
}

function getClientIp(req) {
  return String(
    req.headers['cf-connecting-ip'] ||
    String(req.headers['x-forwarded-for'] || '').split(',')[0] ||
    req.socket?.remoteAddress ||
    'unknown'
  ).trim();
}

function checkRateLimit(req, bucketKey, windowMs, maxHits) {
  const now = Date.now();
  const key = `${bucketKey}|${getClientIp(req)}`;
  let entry = _ipRateBuckets.get(key);
  if (!entry || now - entry.start > windowMs) {
    entry = { start: now, count: 0 };
  }
  entry.count += 1;
  _ipRateBuckets.set(key, entry);
  if (_ipRateBuckets.size > 4000) {
    for (const [k, v] of _ipRateBuckets.entries()) {
      if (now - v.start > windowMs) _ipRateBuckets.delete(k);
    }
  }
  return entry.count <= maxHits;
}

async function verifyCrmStaffBearer(req, opts = {}) {
  const allowAllStaff = opts.allowAllApprovedStaff === true;
  const adminSecret = String(req.headers['x-admin-secret'] || '').trim();
  if (process.env.ADMIN_SECRET && adminSecret && safeConstantTimeEqual(adminSecret, process.env.ADMIN_SECRET)) {
    return { ok: true, token: null, role: 'admin', uid: 'secret', name: 'Server Admin' };
  }
  const authHeader = String(req.headers.authorization || '').trim();
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) return { ok: false, status: 401, error: 'Missing CRM session token.' };

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const cached = _crmBearerCache.get(tokenHash);
  if (cached && Date.now() < cached.expiresAt) {
    const allowedSet = allowAllStaff ? CRM_STAFF_ROLES : CRM_MANAGER_ROLES;
    if (!allowedSet.has(cached.result.role)) {
      return { ok: false, status: 403, error: 'Staff manager/admin permission required.' };
    }
    return cached.result;
  }

  try {
    const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` }
    });
    if (!userRes.ok) {
      return { ok: false, status: 401, error: 'Expired or invalid CRM session.' };
    }
    const user = await userRes.json();
    if (!user || !user.id) {
      return { ok: false, status: 401, error: 'Invalid user session.' };
    }
    const profRes = await fetch(`${SUPABASE_URL}/rest/v1/profiles?user_id=eq.${encodeURIComponent(user.id)}&select=role,display_name,is_approved&limit=1`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` }
    });
    if (!profRes.ok) {
      const errTxt = await profRes.text().catch(() => '');
      return { ok: false, status: profRes.status === 401 ? 401 : 403, error: `Profile role check failed (${profRes.status}): ${errTxt || 'RLS or schema error'}` };
    }
    const profRows = await profRes.json().catch(() => []);
    const prof = profRows?.[0] || null;
    if (!prof || prof.is_approved === false) {
      return { ok: false, status: 403, error: 'Account pending approval.' };
    }
    const rawRole = String(prof.role || '').toLowerCase().trim();
    const baseRole = rawRole.split(':')[0].split('|')[0].trim();
    if (!baseRole || !CRM_STAFF_ROLES.has(baseRole)) {
      return { ok: false, status: 403, error: 'Staff role permission required.' };
    }
    const result = { ok: true, token, role: baseRole, uid: user.id, name: prof.display_name || user.email || 'CRM Staff' };
    _crmBearerCache.set(tokenHash, { result, expiresAt: Date.now() + 60 * 1000 });
    if (_crmBearerCache.size > 500) {
      for (const [k, v] of _crmBearerCache.entries()) {
        if (Date.now() > v.expiresAt) _crmBearerCache.delete(k);
      }
    }
    const allowedSet = allowAllStaff ? CRM_STAFF_ROLES : CRM_MANAGER_ROLES;
    if (!allowedSet.has(baseRole)) {
      return { ok: false, status: 403, error: 'Staff manager/admin permission required.' };
    }
    return result;
  } catch (err) {
    return { ok: false, status: 500, error: err.message || 'Auth verification error' };
  }
}

const PUBLIC_GATEWAY_ROUTES = new Set([
  'GET /',
  'GET /health',
  'GET /status',
  'GET /qr',
  'GET /preview',
  'GET /api/push/vapid-key',
  'GET /api/whatsapp/webhook',
  'POST /api/whatsapp/webhook',
  'GET /webhook',
  'POST /webhook',
  'POST /api/otp/send',
  'POST /api/otp/verify',
  'POST /api/leads/website-inquiry',
  'GET /api/public/tv-studio-config',
  'GET /api/public/tv-screen',
  'GET /api/public/tv-connected-ping',
  'POST /api/public/tv-connected-ping',
  'GET /api/public/pricing-rules',
  'GET /api/public/welcome-card',
  'GET /api/public/availability',
  'GET /api/public/guest-bookings',
  'GET /api/public/guest-booking-by-id',
  'GET /api/public/guest-id-url',
  'POST /api/public/guest-id-upload',
  'POST /api/public/guest-id-delete',
  'POST /api/airbnb-gmail-sync',
  'GET /api/public/pay-status',
  'POST /api/public/submit-utr'
]);

const STAFF_GATEWAY_ROUTES = new Set([
  'POST /send-message',
  'POST /send-group',
  'POST /api/booking-updated',
  'POST /api/push/subscribe',
  'POST /api/push/preferences',
  'POST /api/push/unsubscribe',
  'POST /api/push/event',
  'POST /api/push/test',
  'GET /api/live-locations',
  'POST /api/staff-location',
  'GET /api/caretaker-call-briefing'
]);

app.use(async (req, res, next) => {
  const normPath = String(req.path || '').replace(/\/+$/, '') || '/';
  const routeKey = `${String(req.method || 'GET').toUpperCase()} ${normPath}`;

  if (normPath === '/api/otp/send' && !checkRateLimit(req, 'otp_send', 15 * 60 * 1000, 12)) {
    return res.status(429).json({ ok: false, error: 'Too many OTP requests from this network. Please retry in 15 minutes.' });
  }
  if (normPath === '/api/otp/verify' && !checkRateLimit(req, 'otp_verify', 15 * 60 * 1000, 25)) {
    return res.status(429).json({ ok: false, error: 'Too many OTP verification attempts. Please wait a few minutes.' });
  }
  if (normPath === '/api/leads/website-inquiry' && !checkRateLimit(req, 'web_lead', 15 * 60 * 1000, 15)) {
    return res.status(429).json({ ok: false, error: 'Too many inquiries sent briefly. Please wait a moment or call +91 94500 55554.' });
  }
  if (normPath === '/api/public/submit-utr' && !checkRateLimit(req, 'utr_sub', 15 * 60 * 1000, 20)) {
    return res.status(429).json({ ok: false, error: 'Too many UTR attempts. Please message +91 9194109911 on WhatsApp.' });
  }
  if (normPath.startsWith('/api/public/') && !checkRateLimit(req, 'pub_api', 60 * 1000, 120)) {
    return res.status(429).json({ ok: false, error: 'Rate limit exceeded. Slow down briefly.' });
  }

  if (PUBLIC_GATEWAY_ROUTES.has(routeKey) || (req.method === 'GET' && /^\/api\/public\/investor-report\/[a-f0-9]{32}(\.pdf)?$/.test(normPath))) {
    return next();
  }
  // Campaign control is loopback-only (campaignLocalOnly guards route)
  if (normPath.startsWith('/api/campaign/newyear/')) {
    const ip=String(req.ip||req.socket?.remoteAddress||'');
    if (ip.includes('127.0.0.1')||ip.includes('::1')) return next();
  }

  res.setHeader('Cache-Control', 'no-store');
  const allowAllApprovedStaff = STAFF_GATEWAY_ROUTES.has(routeKey);
  const auth = await verifyCrmStaffBearer(req, { allowAllApprovedStaff });
  if (!auth.ok) {
    return res.status(auth.status || 401).json({ ok: false, error: auth.error || 'CRM authentication required.' });
  }
  req.crmAuth = auth;
  return next();
});

// Tee console output to bot_runtime.log for cross-platform diagnostics (Windows/Mac/Pi)
(function setupRuntimeLogTee() {
  try {
    fs.mkdirSync(AUTH_FOLDER, { recursive: true });
    if (fs.existsSync(RUNTIME_LOG_FILE) && fs.statSync(RUNTIME_LOG_FILE).size > 512 * 1024) {
      fs.writeFileSync(RUNTIME_LOG_FILE, '', 'utf8');
    }
    const util = require('util');
    for (const method of ['log', 'warn', 'error']) {
      const orig = console[method].bind(console);
      console[method] = (...args) => {
        orig(...args);
        try {
          const line = `[${new Date().toISOString()}] [${method.toUpperCase()}] ${util.format(...args)}\n`;
          fs.appendFileSync(RUNTIME_LOG_FILE, line, 'utf8');
        } catch (e) {}
      };
    }
  } catch (e) {}
})();

function loadPersistentConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    }
  } catch (e) {
    console.error('Error reading config file:', e);
  }
  return null;
}

function savePersistentConfig(cfg) {
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf8');
  } catch (e) {
    console.error('Error saving config file:', e);
  }
}

function getPaymentQrConfig() {
  const cfg = (typeof loadPersistentConfig === 'function') ? (loadPersistentConfig() || {}) : {};
  const pCfg = cfg.payment_qr || {};
  const hasFirozQr = fs.existsSync(FIROZ_PAYMENT_QR_PATH);
  const hasCompanyQrFile = fs.existsSync(COMPANY_PAYMENT_QR_PATH);
  const companyQrUrl = String(pCfg.companyQrUrl || '').trim() || (hasCompanyQrFile ? 'https://uniquehavenhomesstay.com/whatsapp-bot/assets/company-payment-qr.png' : null);
  const companyQrEnabled = pCfg.companyQrEnabled !== false && (hasCompanyQrFile || Boolean(String(pCfg.companyQrUrl || '').trim()));
  const rawGstMode = String(pCfg.gstMode || 'tbd').toLowerCase();
  const gstMode = ['including', 'excluding', 'tbd'].includes(rawGstMode) ? rawGstMode : 'tbd';
  const activeQrMode = (pCfg.activeQrMode === 'company' && companyQrEnabled) ? 'company' : 'firoz';
  return {
    activeQrMode,
    firozQrPath: hasFirozQr ? FIROZ_PAYMENT_QR_PATH : null,
    firozQrUrl: pCfg.firozQrPublicUrl || 'https://uniquehavenhomesstay.com/whatsapp-bot/assets/firoz-payment-qr.png',
    firozPhone: FIROZ_UPI_PHONE,
    firozUpiId: String(pCfg.firozUpiId || FIROZ_UPI_ID).trim(),
    firozAccountName: String(pCfg.firozAccountName || 'Firoz Ahmad').trim(),
    companyQrPath: (companyQrEnabled && hasCompanyQrFile) ? COMPANY_PAYMENT_QR_PATH : null,
    companyQrUrl: companyQrEnabled ? companyQrUrl : null,
    companyQrAvailable: Boolean(companyQrEnabled),
    companyUpiId: String(pCfg.companyUpiId || 'M/S THE UNIQUE HAVEN HOMES (ICICI)').trim(),
    companyAccountName: String(pCfg.companyAccountName || 'M/S. THE UNIQUE HAVEN HOMES PRIVATE LIMITED').trim(),
    companyMobile: String(pCfg.companyMobile || '').trim(),
    gstMode
  };
}

let sock = null;
let connectionStatus = 'disconnected'; // 'disconnected' | 'connecting' | 'connected'
let lastQr = null;
let lastDisconnectReason = null;
let consecutiveCloseCount = 0;

// 🛡️ Anti-restriction safety limits (2026-12-31 incident: repeated
// restriction + logout + 1851 QR generations in a day). Defaults:
// reconnect/QR cap 5 then 30 min pause, backoff 5min+, send gap
// 45-90s random, queue cap 10, max 20 new chats/day, direct group-add
// OFF, new-chat initiation OFF (reply-only) until owner toggle ON,
// restriction/logout = auto-stop (no auth clear, no QR loop).
// See safety-limits.js + SAFETY-LIMITS.md.
const waSafety = new SafetyLimits({
  stateFile: path.join(AUTH_FOLDER, 'safety_state.json'),
  getConfig: () => loadPersistentConfig() || {},
  isExistingChat: (phone10) => Boolean(findChatEntryByPhone(phone10)),
  isInternalPhone: (phone10) => getInternalPhoneExclusionSet().has(phone10),
  // Circuit breaker: any halt pauses guest invites + campaign at once.
  // (Queues are defined below; this only runs after startup.)
  onHalt: (halted) => {
    try { guestInviteQueue.pause(`safety_halt_${halted.reason}`); } catch (e) {}
    try { campaignQueue.pause(`safety_halt_${halted.reason}`); } catch (e) {}
  }
});

// 👥 Guest stay-group invite queue (owner flow 2026-12-31): group is
// staff-only, guest is NEVER direct-added. One invite-link message per
// CRM booking stay, queued after 11:00 IST, 3–5 min random gap, daily
// cap, opt-out stop, restriction auto-pause. See guest-invite-queue.js.
const guestInviteQueue = new GuestInviteQueue({
  stateFile: path.join(AUTH_FOLDER, 'guest_invite_queue.json'),
  getConfig: () => loadPersistentConfig() || {},
  onStatus: (item, status) => {
    try {
      const store = loadStaySupportGroupsStore();
      const rec = store.groups?.[item.stayKey];
      if (!rec) return;
      rec.dmInviteStatus = status;
      if (status === 'sent') { rec.dmInviteSent = true; rec.dmInviteSentAt = new Date().toISOString(); }
      if (status === 'opted_out') rec.dmInviteSkipped = 'opted_out';
      store.groups[item.stayKey] = rec;
      saveStaySupportGroupsStore(store);
    } catch (e) { /* status mirror only */ }
  }
});

function startGuestInviteQueue() {
  guestInviteQueue.start(
    async (item, text) => {
      const guestJid = formatJid(item.guestPhone);
      // Narrow safety exception: verified CRM booking invite only.
      const sentDm = await waSafety.enqueueSend(guestJid, async () => {
        global._waInviteSendInFlight = true;
        try { return await sock.sendMessage(guestJid, { text }); }
        finally { global._waInviteSendInFlight = false; }
      }, { guestInvite: true, bookingVerified: true });
      appendOutgoingToChatStore(item.guestPhone, item.guestName, sentDm?.key?.id, text);
      recordAuditLog({
        id: sentDm?.key?.id, to: guestJid, isGroup: false, text,
        type: 'stay_group_invite', bookingId: item.bookingIds?.[0] || null,
        guestName: item.guestName, propertyName: item.property,
        status: 'sent', gateway: 'Stay Group Invite Queue (11AM+, 3-5min gap)'
      });
      return sentDm;
    },
    () => {
      const cfg = loadPersistentConfig() || {};
      if (cfg.auto_send_enabled === false || cfg.send_stay_support_groups === false ||
          cfg.stay_group_invite_enabled === false) {
        return { ok: false, reason: 'automation_paused' };
      }
      const snap = waSafety.snapshot();
      if (snap.halted) return { ok: false, halt: true, reason: snap.halted.reason };
      if (typeof campaignQueue !== 'undefined' && campaignQueue.isActiveWindow()) return { ok: false, reason: 'campaign_batch_active_invite_paused' };
      if (connectionStatus !== 'connected' || !sock) return { ok: false, reason: 'whatsapp_disconnected' };
      return { ok: true };
    }
  );
}

// 🎉 New Year poster campaign — CANCELLED PERMANENTLY by owner
// 2027-01-02 ("o sab hata do new year wala"). Queue cleared, seed /
// start / resume / test all refuse. Kabhi resume nahi hoga.
const CAMPAIGN_CANCELLED = true;
const campaignQueue = new CampaignQueue({
  stateFile: path.join(AUTH_FOLDER, 'campaign_newyear_queue.json'),
  onStatus: (item, status) => console.log(`[CAMPAIGN] ${status} countToday=${campaignQueue.snapshot().sentToday} queued=${campaignQueue.snapshot().queued}`)
});
const CAMPAIGN_POSTER = path.join(__dirname, 'assets', 'new-year-poster.jpg');
function campaignCaption(name) {
  const first = String(name || 'Guest').trim().split(/\s+/)[0] || 'Guest';
  return `Namaste ${first} ji 🙏 Happy New Year 2027! ✨\nThe Unique Haven Homes me rukne ke liye dil se dhanyavaad. Naya saal, nayi yaadein! Lucknow aayein to direct booking pe special discount milega ❤️\n📸 Instagram follow + like karein: https://www.instagram.com/theuniquehavenhomes/\nAgar aapko hamari service pasand aayi, toh bas 30 seconds nikal kar apna 5-star review zaroor share karein — isse hamari local team ko bahut support milta hai: https://maps.app.goo.gl/4cwJy5yz4EtEa1e97\n📞 Shahanshah: 94500 55554 • Firoz: 82996 00709\n🌐 uniquehavenhomesstay.com\n(Messages band karne ke liye STOP likhein)`;
}
async function campaignSendOne(item) {
  const jid = formatJid(item.phone10);
  const caption = campaignCaption(item.name);
  const sent = await Promise.race([
    waSafety.enqueueSend(jid, async () => {
      global._waInviteSendInFlight = true;
      try { return await sock.sendMessage(jid, { image: fs.readFileSync(CAMPAIGN_POSTER), caption }); }
      finally { global._waInviteSendInFlight = false; }
    }, { guestInvite: true, bookingVerified: true }),
    new Promise((_, rej) => setTimeout(() => { const e = new Error('campaign_send_timeout_240s'); e.code = 'SEND_TIMEOUT'; rej(e); }, 240000))
  ]);
  appendOutgoingToChatStore(item.phone10, item.name, sent?.key?.id, caption);
  recordAuditLog({ id: sent?.key?.id, to: jid, isGroup: false, text: caption, type: 'newyear_campaign',
    guestName: item.name, status: 'sent', gateway: 'NewYear Campaign Queue (3-5min gap)' });
  return sent;
}
function startCampaignQueue() {
  if (CAMPAIGN_CANCELLED) { console.log('🛑 [CAMPAIGN] New Year campaign owner-cancelled permanent — queue empty, kabhi resume nahi.'); return; }
  campaignQueue.start(campaignSendOne, () => {
    const cfg = loadPersistentConfig() || {};
    // Owner hold (2027-01-02 safe start): poster campaign queue stays
    // held until owner explicitly resumes it. Never auto-resume.
    if (cfg.campaign_hold === true) return { ok: false, reason: 'campaign_owner_hold' };
    if (cfg.auto_send_enabled === false) return { ok: false, reason: 'automation_paused' };
    const snap = waSafety.snapshot();
    if (snap.halted) return { ok: false, halt: true, reason: snap.halted.reason };
    if (connectionStatus !== 'connected' || !sock) return { ok: false, reason: 'whatsapp_disconnected' };
    return { ok: true };
  });
}
async function seedCampaignFromCrm() {
  if (CAMPAIGN_CANCELLED) return 0;
  let rows = [];
  for (let off = 0; off < 3000; off += 1000) {
    const page = await fetchSupabaseJson(`guest_register?select=guest_name,phone,check_out,is_cancelled&order=check_out.desc&limit=1000&offset=${off}`);
    rows = rows.concat(page || []);
    if (!page || page.length < 1000) break;
  }
  const today = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
  const internal = getInternalPhoneExclusionSet();
  const recips = [];
  for (const r of rows || []) {
    if (r.is_cancelled || !r.check_out || String(r.check_out).slice(0, 10) > today) continue;
    const p10 = String(r.phone || '').replace(/\D/g, '').slice(-10);
    if (p10.length !== 10 || internal.has(p10)) continue;
    recips.push({ phone: p10, name: r.guest_name, lastCheckout: String(r.check_out).slice(0, 10) });
  }
  return campaignQueue.seed(recips);
}

function clearBaileysAuthKeysOnly() {
  try {
    if (!fs.existsSync(AUTH_FOLDER)) return;
    const preserve = new Set([
      'config.json',
      'audit_logs.json',
      'chats_store.json',
      'daily_1pm_sent.json',
      'dispatched_bookings.json',
      'stay_support_groups.json',
      'leads_store.json',
      'live_locations.json',
      'tv_welcome_store.json',
      'safety_state.json',
      'guest_invite_queue.json',
      'campaign_newyear_queue.json',
      'pricing_rules.json',
      'vapid_keys.json',
      'bot_runtime.log'
    ]);
    for (const f of fs.readdirSync(AUTH_FOLDER)) {
      if (preserve.has(f)) continue;
      fs.rmSync(path.join(AUTH_FOLDER, f), { recursive: true, force: true });
    }
  } catch (e) {
    console.warn('⚠️ clearBaileysAuthKeysOnly error:', e.message);
  }
}
const sentMessageStore = new Map();
function rememberSentMessage(res) {
  try {
    if (res?.key?.id && res?.message) {
      sentMessageStore.set(res.key.id, res.message);
      if (sentMessageStore.size > 500) {
        const firstKey = sentMessageStore.keys().next().value;
        if (firstKey) sentMessageStore.delete(firstKey);
      }
    }
  } catch (e) {}
}

let isStarting = false;
let botBootTimestamp = Math.floor(Date.now() / 1000); // 🛡️ Timestamp barrier: ignores ALL previous/backlog messages!

// ─── AUDIT LOG STORE (Zero-loss persistent tracking of all automated & manual WhatsApp messages) ───
let auditLogs = [];

function loadAuditLogs() {
  try {
    if (fs.existsSync(AUDIT_FILE)) {
      auditLogs = JSON.parse(fs.readFileSync(AUDIT_FILE, 'utf8')) || [];
      console.log(`📜 Loaded ${auditLogs.length} persistent WhatsApp delivery audit logs.`);
    }
  } catch (err) {
    auditLogs = [];
  }
}

function saveAuditLogs() {
  try {
    if (!fs.existsSync(AUTH_FOLDER)) fs.mkdirSync(AUTH_FOLDER, { recursive: true });
    fs.writeFileSync(AUDIT_FILE, JSON.stringify(auditLogs.slice(0, 500), null, 2));
  } catch (err) {
    console.warn('⚠️ Could not save audit logs:', err.message);
  }
}

function recordAuditLog({ id, to, isGroup, text, type, bookingId, guestName, propertyName, status, error, gateway }) {
  const isGrp = !!isGroup || String(to).includes('@g.us');
  const cleanPhone = String(to).replace(/\D/g, '');

  let detectedName = guestName;
  if (!detectedName && text) {
    const m = text.match(/Dear\s+\*?([^*\n\r]+)\*?/i) || text.match(/Namaste\s+\*?([^*\n\r]+)\*?/i);
    if (m && m[1]) detectedName = m[1].replace(/ji$/i, '').trim();
  }

  let detectedProp = propertyName;
  if (!detectedProp && text) {
    const pm = text.match(/Property:\*?\s+([^\n\r]+)/i);
    if (pm && pm[1]) detectedProp = pm[1].trim();
  }

  let detectedType = type;
  if (!detectedType && text) {
    if (text.includes('BOOKING CONFIRMED — THE UNIQUE HAVEN HOMES') || text.includes('BOOKING CONFIRMED')) {
      detectedType = 'guest_confirmation';
    } else if (text.includes('Booking Data') || text.includes('BOOKING CONFIRMED — GROUP')) {
      detectedType = 'new_booking_group';
    } else if (text.includes('Investor')) {
      detectedType = 'investor_report';
    } else if (text.includes('Housekeeping') || text.includes('Checkout Alert')) {
      detectedType = 'housekeeping_checkout';
    } else if (text.includes('Advance Paid') || text.includes('Receipt')) {
      detectedType = 'booking_receipt';
    } else {
      detectedType = isGrp ? 'group_alert' : 'direct_message';
    }
  }

  const entry = {
    id: id || ('walog_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6)),
    booking_id: bookingId || (text ? (text.match(/B\d{10,}/) || [])[0] : null),
    guest_name: detectedName || (isGrp ? 'WhatsApp Group' : 'Guest'),
    property_name: detectedProp || null,
    phone: isGrp ? to : (cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone),
    template_name: detectedType || 'guest_confirmation',
    message_preview: text || '',
    triggered_by: 'automation',
    status: status || 'sent',
    error_message: error || null,
    gateway_used: gateway || getHostLabel(),
    sent_at: new Date().toISOString()
  };

  auditLogs.unshift(entry);
  if (auditLogs.length > 500) auditLogs.pop();
  saveAuditLogs();
  return entry;
}

loadAuditLogs();

// ─── META OFFICIAL CLOUD API CONFIGURATION (Loaded from VPS .env — zero hardcoded tokens in git) ───
let META_WABA_ID = process.env.META_WABA_ID || '';
let META_PHONE_NUMBER_ID = process.env.META_PHONE_NUMBER_ID || '';
let META_ACCESS_TOKEN = process.env.META_ACCESS_TOKEN || '';
let META_VERIFY_TOKEN = process.env.META_VERIFY_TOKEN || '';
let META_APP_SECRET = process.env.META_APP_SECRET || '';

async function sendMetaMessage(to, text) {
  if (!META_ACCESS_TOKEN || !META_PHONE_NUMBER_ID) {
    throw new Error('Meta Cloud API credentials missing');
  }
  const cleanPhone = String(to).replace(/\D/g, '');
  const url = `https://graph.facebook.com/v21.0/${META_PHONE_NUMBER_ID}/messages`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${META_ACCESS_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: cleanPhone,
      type: 'text',
      text: { preview_url: true, body: text }
    })
  });
  const data = await res.json();
  if (data.error) {
    throw new Error(data.error.message || 'Failed sending via Meta API');
  }
  return data;
}

async function sendMetaImageMessage(to, imageUrl, caption = '') {
  if (!META_ACCESS_TOKEN || !META_PHONE_NUMBER_ID) {
    throw new Error('Meta Cloud API credentials missing');
  }
  if (!imageUrl) {
    throw new Error('Image URL is required for Meta media message');
  }
  const cleanPhone = String(to).replace(/\D/g, '');
  const url = `https://graph.facebook.com/v21.0/${META_PHONE_NUMBER_ID}/messages`;
  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: cleanPhone,
    type: 'image',
    image: { link: imageUrl }
  };
  if (caption) payload.image.caption = String(caption).slice(0, 1024);
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${META_ACCESS_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (data.error) {
    throw new Error(data.error.message || 'Failed sending image via Meta API');
  }
  return data;
}

// ─── CHAT SESSIONS & AI/HUMAN MODE STORE ───
const chatsStore = new Map(); // phone -> { phone, name, mode: 'ai'|'human', channel: 'meta'|'baileys', lastMessage, lastTime, history: [] }
const userLastReply = new Map(); // phone -> timestamp of last auto-reply (anti-spam cooldown)

const NON_HUMAN_NAME_WORDS = new Set([
  'user', 'admin', 'owner', 'manager', 'caretaker', 'whatsapp', 'business', 'unknown', 'test', 'none', 'null',
  'hi', 'hii', 'hiii', 'hello', 'hlo', 'hey', 'heyy', 'namaste', 'namaskar', 'salam', 'ji', 'ok', 'okay', 'okk',
  'dot', 'me', 'chalo', 'chlo', 'chaliye', 'wait', 'pending', 'urgent', 'busy', 'available', 'khali', 'book',
  'booked', 'booking', 'cancel', 'confirm', 'confirmed', 'done', 'acha', 'accha', 'achha', 'theek', 'thik', 'thk',
  'bolo', 'btao', 'batao', 'suno', 'dekho', 'haan', 'han', 'haa', 'yes', 'nahi', 'nhi', 'no', 'kya', 'kyu', 'kyon',
  'kab', 'kaha', 'kahan', 'abhi', 'kal', 'aaj', 'parso', 'bhai', 'bhaiya', 'bro', 'sir', 'madam', 'mam', 'boss',
  'dear', 'friend', 'guest', 'customer', 'stay', 'room', 'flat', 'villa', 'home', 'homes', 'lucknow', 'property',
  'inquiry', 'enquiry', 'call', 'message', 'msg', 'photo', 'photos', 'pic', 'pics', 'video', 'location', 'map', 'pdf',
  'bhootnath', 'bhoothnath', 'indira', 'gomti', 'lulu', 'na', 'ne', 'ye', 'yeh', 'wo', 'woh', 'bhi', 'toh', 'to', 'hai', 'hain', 'ho'
]);

function isPlausibleHumanName(rawName) {
  const s = String(rawName || '').trim();
  if (!s || /^guest\b/i.test(s) || /^[\d+\s\-().]+$/.test(s)) return false;
  const cleaned = s.replace(/[^\p{L}\s.]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return false;
  const lettersOnly = cleaned.replace(/[\s.]/g, '');
  if (lettersOnly.length < 2 || lettersOnly.length > 40) return false;
  // Reject generic placeholders & common Hindi/English conversational words (e.g. "Chalo", "Ok", "Wait")
  const tokens = cleaned.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0 || tokens.every(t => NON_HUMAN_NAME_WORDS.has(t))) return false;
  if (/^(hi+|hello+|ji+|ok+|ha+n+|hmm+)$/i.test(lettersOnly)) return false;
  // Reject repeating character spam (e.g. "aaaa", "xxxx") or keyboard-mash consonant strings (e.g. "gdgbsbvxbxhhdb")
  if (/(.)\1{3,}/i.test(lettersOnly)) return false;
  if (/^[a-zA-Z]+$/.test(lettersOnly)) {
    if (/[bcdfghjklmnpqrstvwxyz]{5,}/i.test(lettersOnly)) return false;
    const vowels = (lettersOnly.match(/[aeiouy]/gi) || []).length;
    if (lettersOnly.length >= 5 && (vowels / lettersOnly.length) < 0.16) return false;
  }
  return true;
}

function sanitizeWhatsAppDisplayName(rawName, phone = '') {
  const clean10 = String(phone || '').replace(/\D/g, '').slice(-10);
  const fallback = `Guest ${clean10 ? clean10.slice(-4) : '0000'}`;
  const raw = String(rawName || '').replace(/\s+/g, ' ').trim();
  if (!isPlausibleHumanName(raw)) return fallback;
  return raw;
}

function findChatEntryByPhone(phone) {
  const raw = String(phone || '').replace(/\D/g, '');
  if (!raw) return null;
  if (chatsStore.has(raw)) return chatsStore.get(raw);
  const p10 = raw.slice(-10);
  const isIndiaOrBare10 = raw.length === 10 || (raw.length === 12 && raw.startsWith('91')) || (raw.length === 11 && raw.startsWith('0'));
  if (p10.length >= 10) {
    if (isIndiaOrBare10 && chatsStore.has('91' + p10)) return chatsStore.get('91' + p10);
    if (isIndiaOrBare10 && chatsStore.has(p10)) return chatsStore.get(p10);
    for (const c of chatsStore.values()) {
      const cDigits = String(c?.phone || '').replace(/\D/g, '');
      if (cDigits === raw) return c;
      if (isIndiaOrBare10 && cDigits.slice(-10) === p10 && (cDigits.length === 10 || cDigits.startsWith('91'))) return c;
    }
  }
  return null;
}

function loadChatsStore() {
  try {
    if (fs.existsSync(CHATS_FILE)) {
      const data = JSON.parse(fs.readFileSync(CHATS_FILE, 'utf8'));
      let unlocked = 0;
      for (const c of data) {
        if (!c) continue;
        // Clean gibberish or non-name conversational words (e.g. "gdgbsbvxbxhhdb", "Chalo")
        if (c.inquiryProfile?.guestName && !isPlausibleHumanName(c.inquiryProfile.guestName)) {
          c.inquiryProfile.guestName = null;
          c.nameVerified = false;
          unlocked++;
        }
        if (c.name && !isPlausibleHumanName(c.name)) {
          c.name = sanitizeWhatsAppDisplayName('', c.phone);
          c.nameVerified = false;
          unlocked++;
        }
        // Auto-release temporary human pause/lock on boot unless explicitly permanently locked
        if (c.manualPauseActive || (c.mode === 'human' && c.permanentHumanLock !== true)) {
          c.mode = 'ai';
          c.manualHumanOverride = false;
          c.manualPauseActive = false;
          unlocked++;
        }
        chatsStore.set(c.phone, c);
      }
      if (unlocked > 0) saveChatsStore();
      console.log(`📂 Loaded ${chatsStore.size} saved WhatsApp conversation(s)${unlocked ? ` (auto-resumed ${unlocked} AI chat(s))` : ''}.`);
    }
  } catch (err) {
    console.warn('⚠️ Could not load chats store:', err.message);
  }
}

function saveChatsStore() {
  try {
    if (!fs.existsSync(AUTH_FOLDER)) {
      fs.mkdirSync(AUTH_FOLDER, { recursive: true });
    }
    const arr = Array.from(chatsStore.values()).slice(-200); // keep last 200 active chats
    fs.writeFileSync(CHATS_FILE, JSON.stringify(arr, null, 2));
  } catch (err) {
    console.warn('⚠️ Could not save chats store:', err.message);
  }
}

loadChatsStore();

// ─── 🎯 WHATSAPP AI LEADS & INQUIRY TRACKER STORE ───
const leadsStore = new Map(); // key: phone10 -> lead object
let leadsCloudSyncTimer = null;

function parseCalendarDateIsoFromText(rawStr = '') {
  const s = String(rawStr || '').trim();
  if (!s) return null;
  const isoM = s.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoM) return isoM[1];
  const dmyM = s.match(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(20\d{2})\b/i);
  if (dmyM) {
    const monMap = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
    const mm = monMap[dmyM[2].slice(0, 3).toLowerCase()];
    const dd = String(parseInt(dmyM[1], 10)).padStart(2, '0');
    if (mm) return `${dmyM[3]}-${mm}-${dd}`;
  }
  const slashM = s.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d{2})\b/);
  if (slashM) {
    return `${slashM[3]}-${String(parseInt(slashM[2], 10)).padStart(2, '0')}-${String(parseInt(slashM[1], 10)).padStart(2, '0')}`;
  }
  return null;
}

function isExpiredLeadDateText(rawDateStr = '') {
  const iso = parseCalendarDateIsoFromText(rawDateStr);
  if (!iso) return false;
  try {
    const todayIst = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
    return iso < todayIst;
  } catch {
    return false;
  }
}

function loadLeadsStore() {
  try {
    if (fs.existsSync(LEADS_FILE)) {
      const data = JSON.parse(fs.readFileSync(LEADS_FILE, 'utf8'));
      let cleanedCount = 0;
      for (const l of (Array.isArray(data) ? data : [])) {
        if (l && (l.phone10 || l.phone)) {
          const p10 = l.phone10 || String(l.phone).replace(/\D/g, '').slice(-10);
          if (l.name && !/^Guest\s+\d+$/i.test(String(l.name).trim()) && !isPlausibleHumanName(l.name)) {
            l.name = sanitizeWhatsAppDisplayName('', p10);
            cleanedCount++;
          }
          if (l.requestedDate && isExpiredLeadDateText(l.requestedDate)) {
            l.requestedDate = null;
            l.requestedTime = null;
            l.lastGroupSharedDigest = '';
            cleanedCount++;
          }
          leadsStore.set(p10, l);
        }
      }
      if (cleanedCount > 0) saveLeadsStore(false);
      console.log(`🎯 Loaded ${leadsStore.size} tracked WhatsApp lead(s)${cleanedCount ? ` (scrubbed ${cleanedCount} stale field(s))` : ''}.`);
    }
  } catch (err) {
    console.warn('⚠️ Could not load leads store:', err.message);
  }
}

function scheduleLeadsCloudSync() {
  if (leadsCloudSyncTimer) clearTimeout(leadsCloudSyncTimer);
  leadsCloudSyncTimer = setTimeout(async () => {
    try {
      const list = Array.from(leadsStore.values())
        .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
        .slice(0, 150);
      await fetch(`${SUPABASE_URL}/rest/v1/app_settings?on_conflict=key`, {
        method: 'POST',
        headers: getSupabaseServiceHeaders({
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal'
        }),
        body: JSON.stringify({
          key: 'tuhh_whatsapp_leads',
          value: JSON.stringify(list),
          updated_at: new Date().toISOString()
        })
      });
    } catch (err) {
      console.warn('⚠️ Leads cloud sync failed:', err.message);
    }
  }, 1500);
}

function saveLeadsStore(syncCloud = true) {
  try {
    if (!fs.existsSync(AUTH_FOLDER)) {
      fs.mkdirSync(AUTH_FOLDER, { recursive: true });
    }
    const arr = Array.from(leadsStore.values())
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
      .slice(0, 250);
    fs.writeFileSync(LEADS_FILE, JSON.stringify(arr, null, 2));
    if (syncCloud) scheduleLeadsCloudSync();
  } catch (err) {
    console.warn('⚠️ Could not save leads store:', err.message);
  }
}

function upsertWhatsAppLead(phone, patch = {}) {
  const digits = String(phone || '').replace(/\D/g, '');
  const phone10 = digits.length >= 10 ? digits.slice(-10) : digits;
  if (!phone10) return null;
  const fullPhone = digits.length === 10 ? ('91' + digits) : digits;
  const nowIso = new Date().toISOString();
  const prev = leadsStore.get(phone10) || {
    phone: fullPhone,
    phone10,
    name: 'Guest ' + phone10.slice(-4),
    category: null,
    location: null,
    roomId: null,
    propertyName: null,
    requestedDate: null,
    requestedTime: null,
    guestsCount: null,
    stage: 'new',
    isBookedGuest: false,
    notes: '',
    lastMessage: '',
    lastBotReply: '',
    followUpCount: 0,
    lastFollowUpAt: null,
    createdAt: nowIso,
    updatedAt: nowIso
  };
  const next = { ...prev };
  if (next.name && !/^Guest\s+\d+$/i.test(String(next.name).trim()) && !isPlausibleHumanName(next.name)) {
    next.name = 'Guest ' + phone10.slice(-4);
  }
  if (next.requestedDate && isExpiredLeadDateText(next.requestedDate)) {
    next.requestedDate = null;
    next.requestedTime = null;
  }
  if (Array.isArray(patch._clearFields)) {
    for (const field of patch._clearFields) {
      next[field] = null;
    }
  }
  for (const [k, v] of Object.entries(patch)) {
    if (k === '_clearFields') continue;
    if (k === 'requestedDate' && v && isExpiredLeadDateText(v)) continue;
    if (k === 'name' && v && !/^Guest\s+\d+$/i.test(String(v).trim()) && !isPlausibleHumanName(v)) continue;
    if (v !== undefined && v !== null && v !== '') {
      next[k] = v;
    }
  }
  if (!next.phone && fullPhone) next.phone = fullPhone;
  next.phone10 = phone10;
  next.updatedAt = nowIso;
  leadsStore.set(phone10, next);
  saveLeadsStore(true);
  return next;
}

loadLeadsStore();

const INTERNAL_LEAD_SKIP_PHONES = new Set([
  '8299600709', '9450055554', '8957725081', '8467080284',
  '9214246820', '8858034382', '7398004157', '7307298408', '9194109911'
]);

function buildShortLeadShareText(lead = {}, opts = {}) {
  const p10 = String(lead.phone10 || lead.phone || '').replace(/\D/g, '').slice(-10);
  const rawName = String(lead.name || '').trim();
  const displayName = (!rawName || /^Guest\s+\d+$/i.test(rawName) || !isPlausibleHumanName(rawName)) ? 'WhatsApp Guest' : rawName;

  let propText = String(lead.propertyName || '').trim();
  if (!propText && lead.roomId && typeof STATIC_PROPERTIES !== 'undefined') {
    const found = STATIC_PROPERTIES.find(p => p.roomId.toLowerCase() === String(lead.roomId).toLowerCase());
    if (found) propText = found.name + (found.area ? ` (${found.area})` : '');
  }
  if (!propText) {
    const catLoc = [lead.category, lead.location].filter(Boolean).join(' · ');
    propText = catLoc || 'Exploring Stays';
  } else if (lead.location && !propText.toLowerCase().includes(String(lead.location).toLowerCase())) {
    propText = `${propText} (${lead.location})`;
  }

  const validReqDate = (lead.requestedDate && !isExpiredLeadDateText(lead.requestedDate)) ? lead.requestedDate : null;
  const dateParts = [validReqDate, validReqDate ? lead.requestedTime : null].filter(Boolean);
  const dateStr = dateParts.join(' · ');

  const stageNames = {
    new: 'New Inquiry',
    browsing: 'Browsing',
    pdf_sent: 'PDF Sent',
    visit_or_booking_requested: '🔥 Hot (Visit / Dates)',
    follow_up_needed: '🤝 Follow-Up Needed',
    follow_up_sent: 'Follow-Up Sent',
    website_request: '🌐 Website Request'
  };
  const stageLabel = stageNames[lead.stage] || 'New Inquiry';
  const sourceLabel = opts.source || lead.source || 'WhatsApp';
  const msgSample = String(opts.userText || lead.lastMessage || '').replace(/\s+/g, ' ').trim().slice(0, 110);

  const rawLeadDigits = String(lead.phone || lead.phone10 || '').replace(/\D/g, '');
  const fullWa = rawLeadDigits.length === 10 ? ('91' + rawLeadDigits) : rawLeadDigits;
  const lines = [
    opts.isUpdate ? '🔄 *Lead Update — Follow-up*' : '🔥 *New Lead — Follow-up*',
    `👤 *Name:* ${displayName}`,
    fullWa ? `📱 *Mo No:* +${fullWa} · wa.me/${fullWa}` : `📱 *Mo No:* Unknown`,
    `🏡 *Property:* ${propText}`
  ];
  if (dateStr) lines.push(`📅 *Dates:* ${dateStr}`);
  if (lead.guestsCount) lines.push(`👥 *Guests:* ${lead.guestsCount}`);
  if (lead.stayedBefore && lead.returningGuestPhone) {
    lines.push(`⭐ *Returning Guest:* Old No +91 ${lead.returningGuestPhone}`);
  } else if (lead.stayedBefore === true) {
    lines.push(`⭐ *Returning Guest:* Yes`);
  }
  lines.push(`📌 *Stage:* ${stageLabel} · _${sourceLabel}_`);
  if (msgSample) lines.push(`💬 *Msg:* "${msgSample}"`);
  return lines.join('\n');
}

const LEAD_GROUP_UPDATE_COOLDOWN_MS = 10 * 60 * 1000;
const LEAD_GROUP_FRESH_SESSION_MS = 6 * 3600 * 1000;
const pendingLeadShareLocks = new Set();

function getLeadShareDigest(lead = {}) {
  const rawName = String(lead.name || '').trim();
  const realName = (rawName && !/^Guest\s+\d+$/i.test(rawName) && isPlausibleHumanName(rawName)) ? rawName.toLowerCase() : '';
  const prop = String(lead.roomId || lead.propertyName || lead.category || lead.location || '').toLowerCase().trim();
  const validReqDate = (lead.requestedDate && !isExpiredLeadDateText(lead.requestedDate)) ? lead.requestedDate : '';
  const dt = String(validReqDate || (validReqDate ? lead.requestedTime : '') || '').toLowerCase().trim();
  // Only treat genuine visit/handover escalations as stage transitions (do not resend just for browsing <-> pdf_sent)
  const hot = (lead.stage === 'visit_or_booking_requested' || lead.stage === 'follow_up_needed') ? lead.stage : '';
  return [realName, prop, dt, hot].join('|');
}

async function shareLeadToFollowupGroup(lead, opts = {}) {
  if (!lead) return { ok: false, reason: 'missing_lead' };
  if (connectionStatus !== 'connected' || !sock) return { ok: false, reason: 'whatsapp_not_connected' };
  const cfg = (typeof loadPersistentConfig === 'function') ? (loadPersistentConfig() || {}) : {};
  const targetGroup = String(cfg.leads_group_id || DEFAULT_LEADS_GROUP_ID).trim();
  if (!targetGroup || !targetGroup.endsWith('@g.us')) return { ok: false, reason: 'invalid_leads_group_id' };

  const p10 = String(lead.phone10 || lead.phone || '').replace(/\D/g, '').slice(-10);
  if (p10 && pendingLeadShareLocks.has(p10)) {
    return { ok: false, skipped: true, reason: 'in_flight_dedup' };
  }
  const digestNow = opts.digest || getLeadShareDigest(lead);
  const propNow = String(lead.roomId || lead.propertyName || '').toLowerCase().trim();
  const nowIso = new Date().toISOString();
  const prevDigestSaved = lead.lastGroupSharedDigest;
  const prevAtSaved = lead.lastGroupSharedAt;
  const prevPropSaved = lead.lastGroupSharedProp;

  if (p10) {
    pendingLeadShareLocks.add(p10);
    // Lock/mark digest BEFORE awaiting sock.sendMessage so concurrent messages cannot race & duplicate
    upsertWhatsAppLead(p10, {
      lastGroupSharedDigest: digestNow,
      lastGroupSharedAt: nowIso,
      ...(propNow ? { lastGroupSharedProp: propNow } : {})
    });
  }

  try {
    const text = buildShortLeadShareText(lead, opts);
    const sent = await sock.sendMessage(targetGroup, { text });
    recordBotSentId(sent?.key?.id);
    recordAuditLog({
      id: sent?.key?.id,
      to: targetGroup,
      isGroup: true,
      text,
      type: 'lead_group_share',
      guestName: lead.name || p10,
      status: 'sent',
      gateway: `${GATEWAY_BASE_LABEL} (Follow-up Leads)`
    });
    return { ok: true, groupId: targetGroup, messageId: sent?.key?.id || null, text };
  } catch (err) {
    if (p10) {
      const clr = [];
      if (!prevDigestSaved) clr.push('lastGroupSharedDigest');
      if (!prevAtSaved) clr.push('lastGroupSharedAt');
      if (!prevPropSaved) clr.push('lastGroupSharedProp');
      upsertWhatsAppLead(p10, {
        _clearFields: clr,
        ...(prevDigestSaved ? { lastGroupSharedDigest: prevDigestSaved } : {}),
        ...(prevAtSaved ? { lastGroupSharedAt: prevAtSaved } : {}),
        ...(prevPropSaved ? { lastGroupSharedProp: prevPropSaved } : {})
      });
    }
    throw err;
  } finally {
    if (p10) pendingLeadShareLocks.delete(p10);
  }
}

function hasNewBookingLeadIntent(userText = '', decision = {}, crmCtx = null, chat = {}) {
  const raw = String(userText || '').trim();
  if (!raw) return false;
  const lower = raw.toLowerCase();
  const action = String(decision?.action || 'none');

  // Exclude pure current-stay support questions unless paired with new booking intent
  const isCurrentStaySupportOnly = /\b(wifi|wi-fi|password|caretaker|guard|key|chabi|chaabi|car\s*(?:no|number)|vehicle|aadhaa?r|id\s*proof|blanket|towel|motor|water|geyser|ac\s*(?:nahi|not)|tv|complaint|refund|balance)\b/i.test(lower)
    && !/\b(new\s*booking|another\s*(?:room|flat|villa|stay)|available|khali|milega|rate|price|rent|tariff|bhk|villa|flat)\b/i.test(lower);
  if (isCurrentStaySupportOnly) return false;

  const booking = crmCtx?.primaryBooking || null;
  const livePool = crmCtx?.allRooms || STATIC_PROPERTIES;
  const explicitProp = findPropertyMatch(raw, livePool);
  const cat = detectCategoryPreference(raw);
  const loc = detectLocationPreference(raw);
  const parsedRange = parseStayDateRange(raw, crmCtx, chat);
  const hasExplicitNewDates = Boolean(
    parsedRange?.explicitDateProvided &&
    !parsedRange.fromMemory &&
    (!booking?.checkin || parsedRange.checkIn !== String(booking.checkin).slice(0, 10))
  );
  const hasDifferentProp = Boolean(
    booking && explicitProp && String(explicitProp.roomId).toLowerCase() !== String(booking.room_id).toLowerCase()
  );
  const hasBookingWords = /\b(book|booking|reserve|availab|khali|milega|milegi|rate|rates|price|pricing|rent|charge|charges|tariff|budget|discount|quote|visit|site\s*visit|night|nights|chahiye|chahie|dekh\s*rahe|chahiye\s*tha|pdf|brochure|photo|photos)\b/i.test(lower);

  // If guest already has an active/upcoming booking, ONLY treat as new lead if they ask about new dates, another property, or room/rate/availability inquiry
  if (booking) {
    return Boolean(
      hasExplicitNewDates ||
      hasDifferentProp ||
      cat ||
      loc ||
      /\b(new\s*booking|ek\s*aur|another|next\s*(?:stay|month|week)|availab|khali|rate|price|rent|tariff|chahiye)\b/i.test(lower)
    );
  }

  // Unbooked contact: still require genuine new-booking / property / rate / visit inquiry (skip plain "Hi", "Ok", "Thanks", random chat)
  if (explicitProp || cat || loc || hasExplicitNewDates || hasBookingWords) return true;
  if (['send_pdf', 'send_pdf_and_location', 'ask_pdf_property', 'human_handover'].includes(action)) return true;
  const st = String(decision?.funnelMeta?.leadStage || '');
  if (['pdf_sent', 'visit_or_booking_requested', 'follow_up_needed'].includes(st)) return true;
  if (['send_payment_qr', 'send_company_payment_qr'].includes(action)) return true;
  return false;
}

async function maybeShareLeadToFollowupGroup(lead, opts = {}) {
  try {
    if (!lead) return { ok: false, skipped: true, reason: 'no_lead' };
    const cfg = (typeof loadPersistentConfig === 'function') ? (loadPersistentConfig() || {}) : {};
    if (cfg.auto_send_enabled === false) return { ok: false, skipped: true, reason: 'master_automation_paused' };
    if (cfg.send_leads_group === false) return { ok: false, skipped: true, reason: 'leads_group_disabled' };

    const p10 = String(lead.phone10 || lead.phone || '').replace(/\D/g, '').slice(-10);
    if (!p10 || INTERNAL_LEAD_SKIP_PHONES.has(p10)) return { ok: false, skipped: true, reason: 'internal_team' };

    if (!opts.force) {
      const bookingIntentOk = hasNewBookingLeadIntent(opts.userText || lead.lastMessage || '', opts.decision || {}, opts.crmCtx || null, opts.chat || {});
      if (!bookingIntentOk) {
        return { ok: false, skipped: true, reason: 'not_a_new_booking_inquiry' };
      }
    }

    const digest = getLeadShareDigest(lead);
    const prevDigest = String(lead.lastGroupSharedDigest || '');
    const lastAt = lead.lastGroupSharedAt ? new Date(lead.lastGroupSharedAt).getTime() : 0;
    const isFirstShare = !lastAt;
    const cooldownMins = Number(cfg.lead_update_cooldown_min);
    const cooldownMs = (Number.isFinite(cooldownMins) && cooldownMins >= 1 && cooldownMins <= 180)
      ? cooldownMins * 60 * 1000
      : LEAD_GROUP_UPDATE_COOLDOWN_MS;

    if (!opts.force && !isFirstShare) {
      const elapsedMs = Date.now() - lastAt;
      const isFreshSession = elapsedMs > LEAD_GROUP_FRESH_SESSION_MS;
      if (!isFreshSession && digest === prevDigest) {
        return { ok: false, skipped: true, reason: 'duplicate_digest' };
      }
      if (elapsedMs < cooldownMs) {
        const curPropKey = String(lead.roomId || lead.propertyName || '').toLowerCase().trim();
        const prevPropKey = String(lead.lastGroupSharedProp || '').toLowerCase().trim();
        const switchedProperty = Boolean(curPropKey && prevPropKey && curPropKey !== prevPropKey);
        const escalatedHot = lead.stage === 'visit_or_booking_requested' || lead.stage === 'follow_up_needed';
        const prevWasHot = prevDigest.endsWith('|visit_or_booking_requested') || prevDigest.endsWith('|follow_up_needed');
        if (!switchedProperty && !(escalatedHot && !prevWasHot)) {
          return { ok: false, skipped: true, reason: 'cooldown_active' };
        }
      }
    }

    return await shareLeadToFollowupGroup(lead, {
      ...opts,
      digest,
      isUpdate: !isFirstShare && !opts.forceNewHeader && (Date.now() - lastAt <= LEAD_GROUP_FRESH_SESSION_MS)
    });
  } catch (err) {
    console.warn('⚠️ Follow-up group lead share error:', err.message);
    return { ok: false, error: err.message };
  }
}

// ─── HELPER: Clean & Close Socket ───
async function cleanupSocket() {
  if (sock) {
    try {
      sock.ev.removeAllListeners();
      sock.end(undefined);
    } catch (e) {}
    sock = null;
  }
  // Wait a short moment to release WebSocket handles & file locks
  await new Promise(r => setTimeout(r, 400));
}

// ─── START BAILEYS WHATSAPP CLIENT ───
async function startWhatsApp() {
  if (isStarting) {
    console.log('⏳ startWhatsApp already in progress, skipping duplicate call.');
    return;
  }
  const safetyGate = waSafety.canConnect();
  if (!safetyGate.ok) {
    // Halted = no timer, no retry, no QR. Owner recovers from CRM
    // (Reset Session / Show QR) when ready to scan.
    if (global._waReconnectTimer) { clearTimeout(global._waReconnectTimer); global._waReconnectTimer = null; }
    console.error(`🛑 [WA-SAFETY] Connect halted (${safetyGate.reason}). No auto-retry. Owner action required — check the number in the WhatsApp app, then Reset Session / Show QR in CRM.`);
    connectionStatus = 'disconnected';
    lastQr = null;
    return;
  }
  isStarting = true;

  try {
    await cleanupSocket();

    if (!fs.existsSync(AUTH_FOLDER)) {
      fs.mkdirSync(AUTH_FOLDER, { recursive: true });
    }

    const {
      makeWASocket,
      useMultiFileAuthState,
      DisconnectReason,
      fetchLatestBaileysVersion,
      fetchLatestWaWebVersion,
      Browsers
    } = await getBaileys();
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_FOLDER);
    const withTimeout = (p, ms) => Promise.race([
      Promise.resolve(p).catch(() => null),
      new Promise(resolve => setTimeout(() => resolve(null), ms))
    ]);
    let verInfo = null;
    if (typeof fetchLatestWaWebVersion === 'function') {
      verInfo = await withTimeout(fetchLatestWaWebVersion({}), 4500);
    }
    if (!verInfo || !verInfo.isLatest) {
      verInfo = await withTimeout(fetchLatestBaileysVersion(), 4500);
    }
    const version = verInfo?.version || [2, 3000, 1057625226];
    const isLatest = !!verInfo?.isLatest;
    console.log(`📡 Starting WhatsApp Client (Baileys v${version.join('.')}, isLatest: ${isLatest})...`);

    sock = makeWASocket({
      version,
      auth: state,
      logger: pino({ level: 'silent' }),
      printQRInTerminal: false,
      // 🛡️ Use standard stable macOS Desktop browser tuple (prevents WhatsApp desktop protocol drops)
      browser: Browsers.macOS('Desktop'),
      keepAliveIntervalMs: 15_000,
      connectTimeoutMs: 90_000,
      defaultQueryTimeoutMs: 90_000,
      emitOwnEvents: false,
      syncFullHistory: false,
      markOnlineOnConnect: true,
      retryRequestDelayMs: 250,
      generateHighQualityLinkPreview: false,
      getMessage: async (key) => {
        // NEVER return { conversation: '' } — returning empty string sends blank tick bubbles on signal retry!
        if (key?.id && sentMessageStore.has(key.id)) {
          return sentMessageStore.get(key.id);
        }
        return undefined;
      }
    });

    // Ensure EVERY outbound Baileys send from server.js records its ID so manual vs bot messages are distinguishable 100%
    const rawBaileysSend = sock.sendMessage.bind(sock);
    sock.sendMessage = async (...args) => {
      // Invite queue already entered waSafety.enqueueSend with the
      // verified-booking exception; its inner call is flagged so it is
      // paced once, not re-gated as a cold new chat.
      if (global._waInviteSendInFlight) {
        const sendRes = await rawBaileysSend(...args);
        recordBotSentId(sendRes?.key?.id);
        rememberSentMessage(sendRes);
        return sendRes;
      }
      return waSafety.enqueueSend(args[0], async () => {
        const sendRes = await rawBaileysSend(...args);
        recordBotSentId(sendRes?.key?.id);
        rememberSentMessage(sendRes);
        return sendRes;
      });
    };

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        const qrGate = waSafety.onQr();
        if (!qrGate.ok) {
          // QR not owner-armed (or cap hit): close socket, NO timer,
          // NO new QR. Owner presses Reset Session / Show QR in CRM
          // when ready to scan — only then one QR window opens.
          lastQr = null;
          connectionStatus = 'disconnected';
          console.warn(`🛑 [WA-SAFETY] QR refused (${qrGate.reason}) — closing socket. QR sirf owner ke CRM Reset dabane par banega.`);
          if (global._waReconnectTimer) { clearTimeout(global._waReconnectTimer); global._waReconnectTimer = null; }
          cleanupSocket().catch(() => {});
          return;
        }
        lastQr = qr;
        connectionStatus = 'connecting';
        console.log('📱 [WhatsApp QR Ready] Scan via browser: http://localhost:' + PORT + '/qr');
      }

      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const errMsg = lastDisconnect?.error?.message || '';
        const isLoggedOut = statusCode === DisconnectReason.loggedOut;
        consecutiveCloseCount += 1;
        lastDisconnectReason = {
          statusCode: statusCode || null,
          message: errMsg,
          at: new Date().toISOString()
        };
        console.log(`❌ WhatsApp connection closed (Reason: ${statusCode}, attempt #${consecutiveCloseCount}). Logged out: ${isLoggedOut}`);

        connectionStatus = 'disconnected';
        lastQr = null;

        // 🛡️ Safety decision: restriction/logout/bad-session HALTS
        // reconnect (auth keys are NOT cleared, no QR loop — that loop
        // is what generated 1851 QRs on 2026-12-31). Other drops get
        // exponential backoff from 5 min, max 5 attempts, then 30 min
        // cooldown. Owner recovers a halt via force-QR / restart.
        // Already halted (e.g. QR refused): stay down, no reconnect timer.
        const _haltSnap = waSafety.snapshot().halted;
        if (_haltSnap && !_haltSnap.soft) {
          console.error('🛑 [WA-SAFETY] Already halted — staying disconnected. Owner: CRM se Reset Session / Show QR dabao jab scan karna ho.');
          return;
        }
        // soft halt (group-create) par reconnect decision neeche hoga;
        // 401/403 aaya to onClose hard halt kar dega.
        const decision = waSafety.onClose(statusCode);
        consecutiveCloseCount = decision.attempt;
        if (decision.action === 'halt') {
          guestInviteQueue.pause(`restriction_${decision.reason}_${statusCode}`);
          campaignQueue.pause(`restriction_${decision.reason}_${statusCode}`);
          console.error(`🛑 [WA-SAFETY] Auto-stopped reconnect (${decision.reason}, code ${statusCode}). Bot stays down until owner checks the number and recovers manually.`);
        } else {
          console.log(`🔄 [WA-SAFETY] Reconnect in ${Math.round(decision.delayMs / 1000)}s (${decision.reason}, attempt #${decision.attempt})...`);
          if (global._waReconnectTimer) clearTimeout(global._waReconnectTimer);
          global._waReconnectTimer = setTimeout(() => { global._waReconnectTimer = null; startWhatsApp(); }, decision.delayMs);
        }
      } else if (connection === 'open') {
        connectionStatus = 'connected';
        lastQr = null;
        lastDisconnectReason = null;
        consecutiveCloseCount = 0;
        waSafety.onOpen();
        // 🛡️ CRITICAL: Set boot timestamp right at connection so NO historical backlog messages get replied to!
        botBootTimestamp = Math.floor(Date.now() / 1000);
        console.log('✅ WHATSAPP CONNECTED SUCCESSFULLY!');
        global._waConnectedAt = Date.now();
        // Investor queue pehle flush (fast lane), baaki automation quiet period ke baad
        setTimeout(() => { flushInvestorSendQueue().catch(e => console.warn('Investor queue flush notice:', e.message)); }, 4000);
        startGuestInviteQueue();
        // Owner QR scan = owner decision to restart: guest invites
        // resume under pacing (11AM+, 3-5min gap, cap 20). Poster
        // campaign does NOT resume — it stays on owner hold.
        try {
          if (guestInviteQueue.snapshot().paused) guestInviteQueue.resumeByOwner('connected_after_owner_qr');
        } catch (e) {}
        // New Year campaign owner-cancelled permanent (2027-01-02) — start hi nahi hoga
        console.log('🛑 [CAMPAIGN] New Year campaign cancelled permanent, queued=0.');
        console.log('👤 Connected as:', sock.user?.id || sock.user?.name);
        // Quiet period (2027-01-02): connect ke turant baad watcher/
        // scheduler burst ne group-create rate-overlimit + 401 logout
        // karwaya tha. Investor flush upar 4s par hai; baaki 3-5 min baad.
        setTimeout(() => {
          runDailySchedulerTick().catch(e => console.warn('Scheduler tick notice:', e.message));
        }, 5 * 60 * 1000);
        setTimeout(() => {
          seedKnownBookingsOnBoot().then(() => runNewBookingWatcherTick()).catch(e => console.warn('Booking watcher boot notice:', e.message));
          runCrmEventsPushWatcherTick().catch(e => console.warn('CRM push watcher boot notice:', e.message));
        }, 3 * 60 * 1000);
      }
    });

    sock.ev.on('creds.update', async () => {
      try {
        await saveCreds();
      } catch (err) {
        console.warn('⚠️ Error saving WhatsApp creds:', err.message);
      }
    });

    // ─── Incoming Message Smart Bot & AI Handler ───
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') return;

      for (const msg of messages) {
        if (!msg.message) continue;
        const from = msg.key.remoteJid;
        if (from && from.endsWith('@g.us')) {
          const msgTimeGrp = Number(msg.messageTimestamp || 0);
          if (!botBootTimestamp || !msgTimeGrp || msgTimeGrp >= (botBootTimestamp - 5)) {
            handleIncomingStayGroupMessage(msg, from).catch(() => {});
          }
          continue;
        }
        if (!from || from === 'status@broadcast' || from.endsWith('@broadcast') || from.endsWith('@newsletter')) continue; // Ignore channels, broadcasts and status

        // 🛡️ STRICT RULE 1: Never act on historical backlog (with 5s handshake grace)
        const msgTime = Number(msg.messageTimestamp || 0);
        if (botBootTimestamp && msgTime > 0 && msgTime < (botBootTimestamp - 5)) {
          continue;
        }

        // Resolve real phone (needed for both fromMe manual reply cancellation & incoming)
        let senderPhone = from.replace(/[^0-9]/g, '');
        let replyJid = from;
        const altJid = msg.key?.remoteJidAlt || msg.key?.senderPn || '';
        if (altJid && altJid.includes('@s.whatsapp.net')) {
          senderPhone = altJid.replace(/[^0-9]/g, '');
          replyJid = altJid;
        } else if (from.endsWith('@lid')) {
          try {
            const pn = await sock?.signalRepository?.lidMapping?.getPNForLID?.(from);
            if (pn) {
              senderPhone = String(pn).replace(/[^0-9]/g, '');
              if (senderPhone.length >= 10) replyJid = formatJid(senderPhone);
            }
          } catch {}
        }

        const innerMsg =
          msg.message.ephemeralMessage?.message ||
          msg.message.viewOnceMessage?.message ||
          msg.message.viewOnceMessageV2?.message ||
          msg.message.documentWithCaptionMessage?.message ||
          msg.message;

        if (msg.key.fromMe) {
          const msgId = msg.key?.id;
          if (!msgId || !botSentMsgIds.has(msgId)) {
            const manualText = textFromInner(innerMsg) ||
              (innerMsg?.audioMessage ? '[Voice Note]' :
              (innerMsg?.documentMessage ? `[Document: ${innerMsg.documentMessage.fileName || 'File'}]` :
              (innerMsg?.imageMessage ? (innerMsg.imageMessage.caption || '[Image]') : '')));
            markHumanTakeover(senderPhone, manualText, { fromJid: replyJid, channel: 'baileys', msgId });
          }
          continue;
        }

        // 🛡️ STRICT RULE 2: Ignore stale incoming messages older than 90 seconds
        const nowSec = Math.floor(Date.now() / 1000);
        if (msgTime > 0 && (nowSec - msgTime > 90)) {
          continue;
        }

        const senderName = sanitizeWhatsAppDisplayName(msg.pushName, senderPhone);

        // 📍 Capture shared WhatsApp Location Pins / Live Location into Live Map Tracker
        const locMsg = innerMsg?.locationMessage || innerMsg?.liveLocationMessage || null;
        if (locMsg && Number.isFinite(Number(locMsg.degreesLatitude)) && Number.isFinite(Number(locMsg.degreesLongitude))) {
          try {
            const locRec = await handleIncomingWhatsAppLocationPin(replyJid, senderPhone, senderName, locMsg, msgTime || nowSec);
            if (locRec && !textFromInner(innerMsg)) {
              continue;
            }
          } catch (locErr) {
            console.warn('⚠️ Live location capture warning:', locErr.message);
          }
        }

        const text = textFromInner(innerMsg);
        if (text && isInvestorReportRequest(text) && /investor/i.test(text) && (loadPersistentConfig() || {}).investor_group_report_enabled === true) {
          try {
            const sentR = await sock.sendMessage(replyJid, { text: 'Namaste ji 🙏 Investor report sirf aapke investor WhatsApp group me milti hai, direct chat pe nahi bheji jaati. Kripya group me *report* likhein, report wahin aa jayegi.' });
            rememberSentMessage(sentR);
          } catch {}
          continue;
        }
        if (text && isOptOutText(text)) {
          guestInviteQueue.markOptOut(senderPhone, 'guest_stop_message');
          campaignQueue.markOptOut(senderPhone);
          console.log('🛑 [GUEST-INVITE] Opt-out received; invites stopped for this number.');
          continue;
        }
        const hasImage = Boolean(innerMsg?.imageMessage);
        const hasDocument = Boolean(innerMsg?.documentMessage);
        if (text) {
          const vehSaved = await saveVehicleReplyToCrm(normalizePhoneDigits10(senderPhone), text).catch(() => null);
          if (vehSaved) {
            const ack = vehSaved.hasVehicle
              ? `Dhanyavaad ji, aapki gaadi ki details CRM me save ho gayi hain${vehSaved.vehicleName ? ` (${vehSaved.vehicleName}` : ' ('}${vehSaved.vehicleNumber}). Parking arrange kar di jayegi.`
              : 'Dhanyavaad ji, note kar liya hai ki aapke paas gaadi nahi hai. Parking ka message dobara nahi aayega.';
            try { const sentV = await sock.sendMessage(replyJid, { text: ack }); rememberSentMessage(sentV); } catch {}
            continue;
          }
          await handleGuestMessage(replyJid, senderPhone, senderName, text, msgTime || nowSec, 'baileys', { hasImage, hasDocument, rawRemoteJid: from });
          continue;
        }
        if (hasImage && !innerMsg?.audioMessage) {
          const existingChat = findChatEntryByPhone(senderPhone);
          if (existingChat && wasPaymentQrSentRecently(existingChat, 3 * 3600 * 1000)) {
            await handleGuestMessage(replyJid, senderPhone, senderName, '[Payment screenshot image sent]', msgTime || nowSec, 'baileys', { hasImage: true, rawRemoteJid: from });
            continue;
          }
        }

        const audioMsg = innerMsg?.audioMessage || null;
        if (audioMsg) {
          try {
            const durationSec = Number(audioMsg.seconds || 0);
            if (durationSec > 180) {
              await handleGuestMessage(replyJid, senderPhone, senderName, '', msgTime || nowSec, 'baileys', {
                isVoiceNote: true,
                voiceTooLong: true,
                rawRemoteJid: from
              });
              continue;
            }
            const audioBuf = await downloadBaileysAudioBuffer(msg, audioMsg);
            await handleIncomingVoiceNoteBuffer(
              replyJid,
              senderPhone,
              senderName,
              audioBuf,
              audioMsg.mimetype || 'audio/ogg',
              msgTime || nowSec,
              'baileys',
              from
            );
          } catch (audErr) {
            console.warn('⚠️ Voice note processing error:', audErr.message);
            await handleGuestMessage(replyJid, senderPhone, senderName, '', msgTime || nowSec, 'baileys', {
              isVoiceNote: true,
              voiceUnclear: true,
              voiceReason: audErr.message,
              rawRemoteJid: from
            });
          }
        }
      }
    });

    // ─── Night Missed Call Listener (11:00 PM – 10:00 AM IST -> 2-Min Grace -> Caretaker / Firoz / Shahanshah) ───
    sock.ev.on('call', async (calls) => {
      if (!Array.isArray(calls)) return;
      const internalSet = getInternalPhoneExclusionSet();
      for (const call of calls) {
        if (!call || call.isGroup) continue;
        const callJid = call.chatId || call.from;
        if (!callJid || callJid.endsWith('@g.us') || callJid === 'status@broadcast') continue;

        let callerPhone = String(callJid).split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
        if (callJid.endsWith('@lid')) {
          try {
            const pn = await sock?.signalRepository?.lidMapping?.getPNForLID?.(callJid);
            if (pn) callerPhone = String(pn).split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
          } catch {}
        }
        const caller10 = callerPhone.length >= 10 ? callerPhone.slice(-10) : callerPhone;
        if (caller10 && internalSet.has(caller10)) continue;

        if (call.status === 'offer' && call.id) {
          activeIncomingCalls.set(call.id, { callJid, callerPhone, isVideo: call.isVideo === true, offeredAt: Date.now() });
          continue;
        }
        if (call.status === 'accept') {
          if (call.id) activeIncomingCalls.delete(call.id);
          markOwnerReplied(callerPhone);
          continue;
        }
        // Trigger on timeout, terminate (missed/offline), or reject (declined/DND)
        if (!['timeout', 'terminate', 'reject'].includes(call.status)) continue;
        if (call.id) activeIncomingCalls.delete(call.id);

        const callTs = call.date ? Math.floor(new Date(call.date).getTime() / 1000) : Math.floor(Date.now() / 1000);
        if (botBootTimestamp && callTs < (botBootTimestamp - 10)) continue;

        handleNightMissedCall(callJid, callerPhone, call.id, call.isVideo === true);
      }
    });

  } catch (err) {
    console.error('❌ startWhatsApp error:', err);
    const decision = waSafety.onClose(0);
    if (decision.action !== 'halt') {
      if (global._waReconnectTimer) clearTimeout(global._waReconnectTimer);
      global._waReconnectTimer = setTimeout(() => { global._waReconnectTimer = null; startWhatsApp(); }, decision.delayMs);
    }
  } finally {
    isStarting = false;
  }
}

function getGeminiApiKey() {
  const cfg = (typeof loadPersistentConfig === 'function') ? (loadPersistentConfig() || {}) : {};
  return String(process.env.GEMINI_API_KEY || cfg.gemini_api_key || '').trim();
}

let crmRoomsCache = { ts: 0, rooms: [], pdfGuides: {} };

async function getCachedRoomsAndGuides() {
  const now = Date.now();
  if (crmRoomsCache.rooms.length > 0 && (now - crmRoomsCache.ts) < 15000) {
    return crmRoomsCache;
  }
  try {
    const [rooms, settings] = await Promise.all([
      fetchSupabaseJson('rooms?select=room_id,property_name,address,unit_type,floor,floor_info,rent_per_night,max_guests,map_link,caretaker_name,caretaker_phone,wifi_ssid,wifi_password,directions,landmarks,lock_type,mode,bookable&order=room_id'),
      fetchSupabaseJson('app_settings?key=eq.property_pdf_guides&select=key,value')
    ]);
    let guides = {};
    if (Array.isArray(settings) && settings[0]?.value) {
      try { guides = typeof settings[0].value === 'string' ? JSON.parse(settings[0].value) : settings[0].value; } catch {}
    }
    crmRoomsCache = {
      ts: now,
      rooms: Array.isArray(rooms) ? rooms : [],
      pdfGuides: guides || {}
    };
  } catch (err) {
    console.warn('⚠️ CRM rooms cache fetch failed:', err.message);
  }
  return crmRoomsCache;
}

function addDaysIsoSafe(iso, days = 1) {
  const [y, m, d] = String(iso || '').slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return String(iso || '');
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function getPinkSplitPartFromNotes(notes) {
  const m = String(notes || '').match(/\[PINK_SPLIT:\s*([^\]]+)\]/i) || String(notes || '').match(/\[PINK_UNIT:\s*([^\]]+)\]/i);
  if (!m) return null;
  const raw = m[1].trim();
  if (/white\s*house|2\s*bhk|3rd/i.test(raw)) return 'Whitehouse 2 BHK (3rd Floor)';
  if (/pink|3\s*bhk|2nd/i.test(raw)) return 'Pink 3 BHK (2nd Floor)';
  return raw;
}

function isBookingOccupyingCalendar(b) {
  if (!b) return false;
  if (b.is_cancelled === true || b.is_cancelled === 'true') return false;
  const vst = String(b.verification_status || '').trim().toLowerCase();
  if (vst === 'rejected' || vst === 'pending' || vst === 'phone_verified') return false;
  if (/^cancel(l)?ed$/i.test(String(b.payment_status || '').trim())) return false;
  if (b.is_review_booking === true) return false;
  // Note: Confirmed bookings AND manual/iCal blocks (BLK_*, Offline-Blocked, Not available) ALL occupy the calendar for availability!
  return true;
}

function getRoomAvailabilityForRange(roomId, reqCi, reqCo, crmCtx, opts = {}) {
  const roomsPool = crmCtx?.allRooms || STATIC_PROPERTIES;
  const room = roomsPool.find(r => String(r.roomId || '').toLowerCase() === String(roomId || '').toLowerCase()) || null;
  if (room && room.bookable === false) {
    return { available: false, reason: 'unavailable', conflicts: [], occupiedUntil: null, nextAvailableDate: null };
  }
  if (!crmCtx || crmCtx.hasLiveCalendarData === false) {
    return { available: null, reason: 'calendar_unavailable', conflicts: [], occupiedUntil: null, nextAvailableDate: null };
  }

  const ridKey = room ? room.roomId : roomId;
  const occList = (crmCtx.calendarByRoom && crmCtx.calendarByRoom[ridKey]) || [];
  const ci = String(reqCi || crmCtx.todayStr).slice(0, 10);
  const co = (reqCo && String(reqCo) > ci) ? String(reqCo).slice(0, 10) : addDaysIsoSafe(ci, 1);

  const splitIntent = opts.splitIntent || null;
  const conflicts = occList.filter(o => {
    if (!(o.check_in < co && o.check_out > ci)) return false;
    if (String(ridKey).toUpperCase() === 'VIL-103' && splitIntent && o.pinkSplit) {
      if (splitIntent === 'whitehouse' && /pink\s*3/i.test(o.pinkSplit)) return false;
      if (splitIntent === 'pink3' && /white\s*house|2\s*bhk/i.test(o.pinkSplit)) return false;
    }
    return true;
  });

  if (conflicts.length === 0) {
    return { available: true, reason: 'free', conflicts: [], occupiedUntil: null, nextAvailableDate: ci };
  }

  let maxCheckout = conflicts.reduce((mx, c) => (c.check_out > mx ? c.check_out : mx), ci);
  // Advance past back-to-back occupancies within the loaded calendar window to find true next check-in date
  for (let guard = 0; guard < 15; guard++) {
    const nextCoTarget = addDaysIsoSafe(maxCheckout, 1);
    const hit = occList.find(o => {
      if (!(o.check_in < nextCoTarget && o.check_out > maxCheckout)) return false;
      if (String(ridKey).toUpperCase() === 'VIL-103' && splitIntent && o.pinkSplit) {
        if (splitIntent === 'whitehouse' && /pink\s*3/i.test(o.pinkSplit)) return false;
        if (splitIntent === 'pink3' && /white\s*house|2\s*bhk/i.test(o.pinkSplit)) return false;
      }
      return true;
    });
    if (!hit || hit.check_out <= maxCheckout) break;
    maxCheckout = hit.check_out;
  }

  return {
    available: false,
    reason: conflicts.some(c => c.isBlocked) ? 'blocked' : 'booked',
    conflicts,
    occupiedUntil: conflicts.reduce((mx, c) => (c.check_out > mx ? c.check_out : mx), ci),
    nextAvailableDate: maxCheckout
  };
}

function parseStayDateRange(userText = '', crmCtx = null, chat = {}) {
  const todayStr = crmCtx?.todayStr || getHotelISTParts(11).dateStr;
  const tomorrowStr = crmCtx?.tomorrowStr || addDaysIsoSafe(todayStr, 1);
  const s = String(userText || '').toLowerCase();
  const [curY] = todayStr.split('-').map(Number);

  const monthMap = {
    jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
    may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
    sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
  };
  const found = [];
  const pushValid = (iso, idx) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
    const [yy, mm, dd] = iso.split('-').map(Number);
    const dt = new Date(Date.UTC(yy, mm - 1, dd));
    if (dt.getUTCFullYear() === yy && dt.getUTCMonth() === mm - 1 && dt.getUTCDate() === dd) {
      found.push({ iso, idx });
    }
  };

  for (const m of s.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) {
    pushValid(`${m[1]}-${m[2]}-${m[3]}`, m.index);
  }
  for (const m of s.matchAll(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/g)) {
    const d = parseInt(m[1], 10);
    const mo = parseInt(m[2], 10);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      let y = m[3] ? parseInt(m[3], 10) : curY;
      if (y < 100) y += 2000;
      let iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (!m[3] && iso < addDaysIsoSafe(todayStr, -15)) {
        iso = `${curY + 1}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      }
      pushValid(iso, m.index);
    }
  }
  for (const m of s.matchAll(/\b(\d{1,2})\s*(?:st|nd|rd|th)?\s*(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s*,?\s*(\d{2,4}))?\b/gi)) {
    const d = parseInt(m[1], 10);
    const mo = monthMap[m[2].toLowerCase()];
    if (mo && d >= 1 && d <= 31) {
      let y = m[3] ? parseInt(m[3], 10) : curY;
      if (y < 100) y += 2000;
      let iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (!m[3] && iso < addDaysIsoSafe(todayStr, -15)) {
        iso = `${curY + 1}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      }
      pushValid(iso, m.index);
    }
  }
  for (const m of s.matchAll(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*,?\s*(\d{2,4}))?\b/gi)) {
    const mo = monthMap[m[1].toLowerCase()];
    const d = parseInt(m[2], 10);
    if (mo && d >= 1 && d <= 31) {
      let y = m[3] ? parseInt(m[3], 10) : curY;
      if (y < 100) y += 2000;
      let iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (!m[3] && iso < addDaysIsoSafe(todayStr, -15)) {
        iso = `${curY + 1}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      }
      pushValid(iso, m.index);
    }
  }
  // Range shorthand like "20 se 22 dec" where first number lacks month
  const shRange = s.match(/\b(\d{1,2})\s*(?:se|to|-)\s*(\d{1,2})\s*(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s*,?\s*(\d{2,4}))?\b/i);
  if (shRange) {
    const d1 = parseInt(shRange[1], 10);
    const mo = monthMap[shRange[3].toLowerCase()];
    let y = shRange[4] ? parseInt(shRange[4], 10) : curY;
    if (y < 100) y += 2000;
    let iso1 = `${y}-${String(mo).padStart(2, '0')}-${String(d1).padStart(2, '0')}`;
    if (!shRange[4] && iso1 < addDaysIsoSafe(todayStr, -15)) {
      iso1 = `${curY + 1}-${String(mo).padStart(2, '0')}-${String(d1).padStart(2, '0')}`;
    }
    pushValid(iso1, shRange.index);
  }
  for (const m of s.matchAll(/\b(today|aaj|abhi)\b/gi)) pushValid(todayStr, m.index);
  for (const m of s.matchAll(/\b(tomorrow|kal)\b/gi)) pushValid(tomorrowStr, m.index);
  for (const m of s.matchAll(/\b(parso)\b/gi)) pushValid(addDaysIsoSafe(todayStr, 2), m.index);

  // Bare day numbers in booking context without month word (e.g. "26, 27, 28 aur 29 ko check out karenge" / "26 se 29 tak")
  if (found.length === 0 && /\b(check[\s\-]?in|check[\s\-]?out|night|nights|din|tarikh|tareekh|date|ko|tak|se)\b/i.test(s)) {
    const [, curM, curD] = todayStr.split('-').map(Number);
    for (const m of s.matchAll(/\b([1-9]|[12]\d|3[01])\b/g)) {
      const before = s.slice(Math.max(0, m.index - 18), m.index);
      const after = s.slice(m.index + m[0].length, m.index + m[0].length + 18);
      if (/^\s*(?:bhk|bed|beds|room|rooms|guest|guests|log|logo|people|person|adult|adults|am|pm|baje|floor|sector|flat|rs|rupee|rupees|inr|k)\b/i.test(after)) continue;
      if (/\b(?:rs\.?|₹|inr|sector|flat|plot|b-|room)\s*$/i.test(before)) continue;
      const dayNum = parseInt(m[1], 10);
      let mo = curM;
      let yr = curY;
      if (dayNum < curD) {
        mo += 1;
        if (mo > 12) { mo = 1; yr += 1; }
      }
      pushValid(`${yr}-${String(mo).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`, m.index);
    }
  }

  if (found.length === 0 && /\bweekend\b/i.test(s)) {
    const [ty, tm, td] = todayStr.split('-').map(Number);
    const dow = new Date(Date.UTC(ty, tm - 1, td)).getUTCDay();
    const daysToSat = (6 - dow + 7) % 7 || (/\bnext\s+weekend\b/i.test(s) ? 7 : 0);
    const sat = addDaysIsoSafe(todayStr, daysToSat);
    return {
      checkIn: sat,
      checkOut: addDaysIsoSafe(sat, 1),
      nights: 1,
      explicitDateProvided: true,
      label: `weekend (${fmtShortDate(sat)})`
    };
  }

  found.sort((a, b) => a.idx - b.idx);
  const uniq = [];
  for (const f of found) {
    if (!uniq.includes(f.iso)) uniq.push(f.iso);
  }

  if (uniq.length >= 2 && uniq[uniq.length - 1] > uniq[0]) {
    const firstIso = uniq[0];
    const lastIso = uniq[uniq.length - 1];
    const nights = Math.max(1, Math.round((new Date(lastIso) - new Date(firstIso)) / 86400000));
    return {
      checkIn: firstIso,
      checkOut: lastIso,
      nights,
      explicitDateProvided: true,
      label: `${fmtShortDate(firstIso)} - ${fmtShortDate(lastIso)}`
    };
  }
  if (uniq.length >= 1) {
    const ci = uniq[0];
    const co = addDaysIsoSafe(ci, 1);
    const isToday = ci === todayStr;
    const isTom = ci === tomorrowStr;
    return {
      checkIn: ci,
      checkOut: co,
      nights: 1,
      explicitDateProvided: true,
      label: isToday ? `aaj (${fmtShortDate(ci)})` : (isTom ? `kal (${fmtShortDate(ci)})` : fmtShortDate(ci))
    };
  }

  // Carry recent stay dates from active booking conversation if present
  if (chat?.pendingCheckIn && chat.pendingCheckIn >= todayStr) {
    const ci = chat.pendingCheckIn;
    const co = (chat.pendingCheckOut && chat.pendingCheckOut > ci) ? chat.pendingCheckOut : addDaysIsoSafe(ci, 1);
    return {
      checkIn: ci,
      checkOut: co,
      nights: Math.max(1, Math.round((new Date(co) - new Date(ci)) / 86400000)),
      explicitDateProvided: true,
      fromMemory: true,
      label: ci === todayStr ? `aaj (${fmtShortDate(ci)})` : `${fmtShortDate(ci)}`
    };
  }

  return {
    checkIn: todayStr,
    checkOut: tomorrowStr,
    nights: 1,
    explicitDateProvided: false,
    label: `aaj (${fmtShortDate(todayStr)})`
  };
}

function inferClusterFromRoom(dbRoom, staticProp) {
  if (staticProp?.cluster) return staticProp.cluster;
  const txt = `${dbRoom?.address || ''} ${dbRoom?.building_name || ''} ${dbRoom?.nickname || ''} ${dbRoom?.property_name || ''}`.toLowerCase();
  if (/indira\s*nagar|bhooth?nath|gurukul|b-?1023/.test(txt)) return 'indira';
  if (/vishesh/.test(txt)) return 'vishesh';
  if (/vikalp|blossom|chinhat/.test(txt)) return 'vikalp';
  if (/lulu|medanta|golf|madhav|shaheed|omaxe|ekana/.test(txt)) return 'lulu';
  return 'other';
}

function mergePropertyWithDb(propOrId, dbRooms = [], pdfGuides = {}) {
  const idStr = typeof propOrId === 'string' ? propOrId : (propOrId?.roomId || propOrId?.room_id || '');
  const staticProp = STATIC_PROPERTIES.find(p => p.roomId.toLowerCase() === String(idStr).toLowerCase()) ||
    (typeof propOrId === 'object' ? propOrId : null);
  const dbRoom = (dbRooms || []).find(r => String(r.room_id || '').toLowerCase() === String(idStr).toLowerCase());
  if (!staticProp && !dbRoom) return null;
  const rid = staticProp?.roomId || dbRoom?.room_id;
  const dispName = staticProp?.name || dbRoom?.nickname || dbRoom?.property_name || rid;
  const addrStr = (dbRoom?.address && dbRoom.address !== 'TBD') ? dbRoom.address : (staticProp?.address || staticProp?.area || 'Lucknow');
  const notePdfMatch = String(dbRoom?.notes || '').match(/\[PDF_URL:\s*(https?:\/\/[^\]\s]+)\s*\]/i);
  return {
    ...(staticProp || {}),
    roomId: rid,
    name: dispName,
    type: staticProp?.type || dbRoom?.unit_type || 'Luxury Homestay',
    cluster: inferClusterFromRoom(dbRoom, staticProp),
    bedrooms: staticProp?.bedrooms || null,
    beds: staticProp?.beds || null,
    baths: staticProp?.baths || null,
    floor: dbRoom?.floor_info || dbRoom?.floor || staticProp?.floor || '',
    area: staticProp?.area || addrStr || 'Lucknow',
    address: addrStr,
    rent: Number(dbRoom?.rent_per_night || staticProp?.rent || 5200),
    maxGuests: Number(dbRoom?.max_guests || staticProp?.maxGuests || 6),
    bookable: dbRoom ? (dbRoom.bookable !== false && String(dbRoom.mode || 'On').toLowerCase() !== 'off') : true,
    map: dbRoom?.map_link || staticProp?.map || '',
    lat: staticProp?.lat || null,
    lng: staticProp?.lng || null,
    wifi: {
      ssid: dbRoom?.wifi_ssid || staticProp?.wifi?.ssid || 'UniqueHaven',
      pass: dbRoom?.wifi_password || staticProp?.wifi?.pass || 'Airbnb.in1'
    },
    caretaker: {
      name: dbRoom?.caretaker_name || staticProp?.caretaker?.name || 'Host Concierge',
      phone: (String(rid).toUpperCase() === 'VIL-102' && (!dbRoom?.caretaker_phone || dbRoom.caretaker_phone === '9194109911' || dbRoom.caretaker_phone === '7355323771'))
        ? '7398004157 / 7307298408'
        : (dbRoom?.caretaker_phone || staticProp?.caretaker?.phone || '9194109911')
    },
    driveUrl: (pdfGuides && pdfGuides[rid]) || (notePdfMatch && notePdfMatch[1]) || staticProp?.driveUrl || '',
    pdfFile: staticProp?.pdfFile || `${String(rid).replace(/\s+/g, '_')}.pdf`,
    pdfTitle: staticProp?.pdfTitle || `${dispName} - TUHH.pdf`,
    features: staticProp?.features || `${dbRoom?.unit_type || 'Luxury Homestay'} at ${addrStr}`
  };
}

async function enrichBookingRowsWithPayments(rawRows, dbRooms = {}, pdfGuides = {}) {
  const { dateStr: todayStr } = getHotelISTParts(11);
  const validGuestRows = (Array.isArray(rawRows) ? rawRows : []).filter(isValidDispatchBooking);
  const paymentsByBooking = {};
  if (validGuestRows.length > 0) {
    const ids = validGuestRows.map(b => b.booking_id).filter(Boolean).slice(0, 12);
    if (ids.length > 0) {
      try {
        const pays = await fetchSupabaseJson(`payment_history?booking_id=in.(${ids.map(encodeURIComponent).join(',')})&select=booking_id,amount`);
        for (const p of (Array.isArray(pays) ? pays : [])) {
          paymentsByBooking[p.booking_id] = (paymentsByBooking[p.booking_id] || 0) + Number(p.amount || 0);
        }
      } catch {}
    }
  }

  return validGuestRows.map(b => {
    const paidHist = paymentsByBooking[b.booking_id] || 0;
    const totalAmt = Number(b.total_amount || 0);
    const isMarkedPaid = String(b.payment_status || '').toLowerCase() === 'paid';
    const paidAmt = paidHist > 0 ? paidHist : (isMarkedPaid ? totalAmt : 0);
    const pendingDue = Math.max(0, totalAmt - paidAmt);
    const prop = mergePropertyWithDb(b.room_id, dbRooms, pdfGuides);
    const isCheckedInOrToday = b.check_in <= todayStr && b.check_out >= todayStr;
    const isUpcoming = b.check_in > todayStr;
    let nights = 1;
    try {
      const d1 = new Date(`${String(b.check_in).slice(0, 10)}T00:00:00Z`);
      const d2 = new Date(`${String(b.check_out).slice(0, 10)}T00:00:00Z`);
      const diff = Math.round((d2 - d1) / 86400000);
      if (diff >= 1) nights = diff;
    } catch {}
    return {
      booking_id: b.booking_id,
      room_id: b.room_id,
      guest_name: b.guest_name,
      mobile: b.phone,
      checkin: b.check_in,
      checkout: b.check_out,
      checkinFmt: fmtShortDate(b.check_in),
      checkoutFmt: fmtShortDate(b.check_out),
      nights,
      total_amount: totalAmt,
      paid_amount: paidAmt,
      pending_due: pendingDue,
      total_guests: Number(b.guests || 2),
      stay_type: b.booking_mode || 'Direct',
      id_proof_status: b.verification_status || '',
      state: isCheckedInOrToday ? 'active' : (isUpcoming ? 'upcoming' : 'past'),
      property: prop
    };
  });
}

async function fetchReturningGuestHistoryByPhone(rawPhone, dbRoomsArg = null, pdfGuidesArg = null) {
  const phone10 = String(rawPhone || '').replace(/\D/g, '').slice(-10);
  if (phone10.length < 10) {
    return { phone10: '', found: false, guestName: null, bookings: [], pastBookings: [], latestBooking: null };
  }

  const selectCols = 'booking_id,room_id,guest_name,phone,check_in,check_out,total_amount,guests,booking_mode,payment_status,is_cancelled,verification_status,check_in_time,check_out_time,notes';
  let rows = null;
  try {
    rows = await fetchSupabaseJson(`guest_register?or=(phone.ilike.*${encodeURIComponent(phone10)}*,notes.ilike.*${encodeURIComponent(phone10)}*)&order=check_in.desc&limit=12&select=${selectCols}`);
  } catch {}
  if (!Array.isArray(rows)) {
    rows = await fetchSupabaseJson(`guest_register?phone=ilike.*${encodeURIComponent(phone10)}*&order=check_in.desc&limit=12&select=${selectCols}`);
  }
  let dbRooms = dbRoomsArg;
  let pdfGuides = pdfGuidesArg;
  if (!dbRooms || !pdfGuides) {
    const cached = await getCachedRoomsAndGuides();
    if (!dbRooms) dbRooms = cached.rooms;
    if (!pdfGuides) pdfGuides = cached.pdfGuides;
  }

  const bookings = await enrichBookingRowsWithPayments(rows, dbRooms, pdfGuides);
  const pastBookings = bookings.filter(b => b.state === 'past');
  return {
    phone10,
    found: bookings.length > 0,
    guestName: bookings[0]?.guest_name || null,
    bookings,
    pastBookings,
    latestBooking: pastBookings[0] || bookings[0] || null
  };
}

async function fetchGuestCrmContext(phone) {
  const phoneDigits = String(phone || '').replace(/\D/g, '');
  const phone10 = phoneDigits.slice(-10);
  const { dateStr: todayStr } = getHotelISTParts(11);
  const tomorrowStr = addDaysIsoSafe(todayStr, 1);
  const dayAfterStr = addDaysIsoSafe(todayStr, 2);
  const horizonStr = addDaysIsoSafe(todayStr, 60);

  const { rooms: dbRooms, pdfGuides } = await getCachedRoomsAndGuides();
  let guestBookings = [];
  const calendarByRoom = {};
  let hasLiveCalendarData = false;

  try {
    // Query 60-day live occupancy window (confirmed stays + blocked calendar slots; unapproved website pending requests excluded)
    const windowQuery = `guest_register?check_out=gt.${todayStr}&check_in=lte.${horizonStr}&select=booking_id,room_id,guest_name,check_in,check_out,booking_mode,payment_status,verification_status,is_cancelled,is_review_booking,notes&order=check_in.asc`;
    const selectCols = 'booking_id,room_id,guest_name,phone,check_in,check_out,total_amount,guests,booking_mode,payment_status,is_cancelled,verification_status,check_in_time,check_out_time,notes';
    const guestQuery = phone10.length >= 10
      ? `guest_register?or=(phone.ilike.*${encodeURIComponent(phone10)}*,notes.ilike.*${encodeURIComponent(phone10)}*)&order=check_in.desc&limit=12&select=${selectCols}`
      : null;

    const [windowRows, matchedRows] = await Promise.all([
      fetchSupabaseJson(windowQuery),
      guestQuery ? fetchSupabaseJson(guestQuery) : Promise.resolve([])
    ]);
    hasLiveCalendarData = Array.isArray(windowRows);

    for (const b of (Array.isArray(windowRows) ? windowRows : [])) {
      if (!isBookingOccupyingCalendar(b)) continue;
      const rid = String(b.room_id || '').trim();
      if (!rid) continue;
      const bid = String(b.booking_id || '');
      const gname = String(b.guest_name || '');
      const isBlocked = bid.startsWith('BLK_') || /blocked/i.test(String(b.booking_mode || '')) || /blocked|not\s*available/i.test(gname) || gname.includes('🔒');
      const pinkSplit = rid.toUpperCase() === 'VIL-103' ? getPinkSplitPartFromNotes(b.notes) : null;
      if (!calendarByRoom[rid]) calendarByRoom[rid] = [];
      calendarByRoom[rid].push({
        check_in: String(b.check_in || '').slice(0, 10),
        check_out: String(b.check_out || '').slice(0, 10),
        isBlocked,
        pinkSplit
      });
    }

    let finalMatchedRows = matchedRows;
    if (guestQuery && !Array.isArray(finalMatchedRows)) {
      finalMatchedRows = await fetchSupabaseJson(`guest_register?phone=ilike.*${encodeURIComponent(phone10)}*&order=check_in.desc&limit=12&select=${selectCols}`);
    }
    guestBookings = await enrichBookingRowsWithPayments(finalMatchedRows, dbRooms, pdfGuides);
  } catch (err) {
    console.warn('⚠️ CRM guest context lookup failed:', err.message);
  }

  // Primary booking: prefer active first, then nearest upcoming, then most recent past
  const active = guestBookings.find(b => b.state === 'active');
  const upcoming = [...guestBookings].filter(b => b.state === 'upcoming').sort((a, b) => a.checkin.localeCompare(b.checkin))[0];
  const past = guestBookings.find(b => b.state === 'past');
  const primaryBooking = active || upcoming || null;

  const tempCtx = { todayStr, tomorrowStr, calendarByRoom, hasLiveCalendarData };
  const staticIdsLower = new Set(STATIC_PROPERTIES.map(p => String(p.roomId).toLowerCase()));
  const dynamicExtraRooms = (Array.isArray(dbRooms) ? dbRooms : []).filter(r =>
    r?.room_id &&
    !staticIdsLower.has(String(r.room_id).toLowerCase()) &&
    !/^flat\s*(402|502)$/i.test(r.room_id) &&
    r.bookable !== false &&
    String(r.mode || 'On').toLowerCase() !== 'off'
  );
  const combinedSource = [...STATIC_PROPERTIES, ...dynamicExtraRooms];
  const allRoomsMerged = combinedSource.map(p => {
    const merged = mergePropertyWithDb(p, dbRooms, pdfGuides);
    if (!merged) return null;
    tempCtx.allRooms = [merged];
    const stToday = getRoomAvailabilityForRange(merged.roomId, todayStr, tomorrowStr, tempCtx);
    const stTom = getRoomAvailabilityForRange(merged.roomId, tomorrowStr, dayAfterStr, tempCtx);
    const todayStatusText = !hasLiveCalendarData
      ? 'CHECK REQUIRED'
      : (stToday.available
          ? 'AVAILABLE TODAY'
          : `BOOKED/UNAVAILABLE today till ${fmtShortDate(stToday.occupiedUntil)} (next free ${fmtShortDate(stToday.nextAvailableDate)})`);
    return {
      ...merged,
      availableToday: stToday.available === true,
      availableTomorrow: stTom.available === true,
      todayAvailability: stToday,
      tomorrowAvailability: stTom,
      todayStatusText,
      upcomingOccupancies: calendarByRoom[merged.roomId] || []
    };
  }).filter(Boolean);

  return {
    todayStr,
    tomorrowStr,
    horizonStr,
    phone10,
    guestBookings,
    primaryBooking,
    pastBooking: past || null,
    pastBookingsList: guestBookings.filter(b => b.state === 'past'),
    allRooms: allRoomsMerged,
    availableToday: allRoomsMerged.filter(r => r.availableToday),
    unavailableToday: allRoomsMerged.filter(r => !r.availableToday),
    availableTomorrow: allRoomsMerged.filter(r => r.availableTomorrow),
    calendarByRoom,
    hasLiveCalendarData,
    dbRooms,
    pdfGuides
  };
}

function buildCrmContextPrompt(crmCtx, chat = {}, userText = '') {
  const lines = [];
  lines.push(`Current Hotel Date (IST 11AM rollover): ${crmCtx.todayStr} | Tomorrow: ${crmCtx.tomorrowStr}`);
  const profile = chat?.inquiryProfile || {};
  const returningList = profile.returningMatchConfirmed && Array.isArray(profile.matchedPastBookings) && profile.matchedPastBookings.length > 0
    ? profile.matchedPastBookings
    : (crmCtx.pastBookingsList || (crmCtx.pastBooking ? [crmCtx.pastBooking] : []));
  if (crmCtx.primaryBooking) {
    const b = crmCtx.primaryBooking;
    const p = b.property || {};
    lines.push(
      `=== EXISTING GUEST BOOKING (INTERNAL REFERENCE — NEVER MENTION CRM OR DATABASE TO GUEST) ===\n` +
      `Guest Name: ${b.guest_name} | Booking State: ${b.state.toUpperCase()} (${b.booking_id})\n` +
      `Booked Property: ${p.name || b.room_id} (${b.room_id}) — Floor: ${p.floor || 'Standard'} — ${p.address || ''}\n` +
      `Check-in: ${b.checkinFmt} (${b.checkin}, 2:00 PM) | Check-out: ${b.checkoutFmt} (${b.checkout}, 11:00 AM)\n` +
      `Guests: ${b.total_guests} | Source: ${b.stay_type} | Total: ₹${b.total_amount} | Paid: ₹${b.paid_amount} | Balance Due: ₹${b.pending_due}\n` +
      `Wi-Fi: SSID "${p.wifi?.ssid || 'UniqueHaven'}" | Password "${p.wifi?.pass || 'Airbnb.in1'}"\n` +
      `Caretaker: ${p.caretaker?.name || 'Staff'} (${p.caretaker?.phone || '9194109911'})\n` +
      `Map Link: ${p.map || 'Available'}`
    );
  } else if (returningList.length > 0) {
    const b = returningList[0];
    lines.push(
      `=== RETURNING PAST GUEST (STRICT CONFIDENTIALITY: NEVER SHARE RUPEE AMOUNTS WITH GUEST) ===\n` +
      `Guest Name: ${profile.guestName || b.guest_name}\n` +
      `Confirmed Previous Stay: ${b.property?.name || b.room_id} (${b.checkinFmt} to ${b.checkoutFmt})\n` +
      `Rule: Welcome them back warmly and confirm they stayed with us before, WITHOUT telling them any past bill or tariff figure.`
    );
  } else {
    lines.push(
      `=== NEW / UNBOOKED INQUIRY ===\n` +
      `Known Name: ${profile.guestName || 'Not collected yet'} | Stayed Before: ${profile.stayedBefore === true ? 'Yes' : (profile.stayedBefore === false ? 'No (First time)' : 'Not asked yet')}\n` +
      `No active booking under this phone number.`
    );
  }

  const req = parseStayDateRange(userText, crmCtx, chat);
  const pricingStore = loadPricingRulesStore();
  const guestsMentionedM = String(userText || '').match(/\b(\d{1,2})\s*(?:guests?|pax|people|log|members?|adults?|persons?)\b/i);
  const reqGuestsCount = guestsMentionedM ? Math.min(30, Math.max(1, parseInt(guestsMentionedM[1], 10))) : null;

  if (crmCtx.hasLiveCalendarData) {
    const reqAvail = [];
    const reqBooked = [];
    for (const r of (crmCtx.allRooms || [])) {
      const st = getRoomAvailabilityForRange(r.roomId, req.checkIn, req.checkOut, crmCtx);
      const spec = `${r.bedrooms || 3}BHK/${r.beds || 3}Beds`;
      const q = calculateStayQuoteWithRules(r.rent, r.roomId, r.type, req.checkIn, req.checkOut, reqGuestsCount, pricingStore);
      const rateBadge = q.nights > 1 || q.extraGuests > 0 || q.effectiveNightlyRate !== r.rent
        ? `Base ₹${r.rent} | Est. ₹${q.effectiveNightlyRate}/nt${q.extraGuests > 0 ? ` incl ${q.extraGuests} extra guest @ ₹${q.extraGuestRateUsed}` : ''}`
        : `₹${r.rent}`;
      if (st.available) {
        reqAvail.push(`${r.roomId} ${r.name} [${spec}, ${rateBadge}, ${r.area}]`);
      } else {
        reqBooked.push(`${r.roomId} ${r.name} [${spec}] -> BOOKED/UNAVAILABLE till ${fmtShortDate(st.occupiedUntil)} (Next check-in free: ${fmtShortDate(st.nextAvailableDate)})`);
      }
    }
    const schedLines = [];
    for (const r of (crmCtx.allRooms || [])) {
      if (Array.isArray(r.upcomingOccupancies) && r.upcomingOccupancies.length > 0) {
        const ranges = r.upcomingOccupancies.slice(0, 6).map(o => `${o.check_in} to ${o.check_out}${o.pinkSplit ? ` (${o.pinkSplit})` : ''}`).join(', ');
        schedLines.push(`• ${r.roomId} (${r.name}): ${ranges}`);
      }
    }
    lines.push(
      `=== LIVE CALENDAR AVAILABILITY FOR ${req.checkIn} to ${req.checkOut} (${req.label}) ===\n` +
      `AVAILABLE (${reqAvail.length}): ${reqAvail.join(' | ') || 'NONE'}\n` +
      `BOOKED / BLOCKED / UNAVAILABLE (${reqBooked.length} — STRICTLY DO NOT SAY AVAILABLE OR OFFER BOOKING!): ${reqBooked.join(' | ') || 'None'}\n` +
      `Available Tomorrow (${crmCtx.tomorrowStr}): ${crmCtx.availableTomorrow.map(r => `${r.roomId} ${r.name}`).join(' | ') || 'None'}\n` +
      `Upcoming 60-Day Booked/Blocked Windows:\n${schedLines.join('\n') || 'None'}`
    );
  } else {
    lines.push('=== LIVE CALENDAR UNAVAILABLE RIGHT NOW ===\nLive availability check failed temporarily — DO NOT claim any property is available; ask guest for check-in dates and say team will confirm shortly.');
  }

  if (chat?.lastPropertyId || chat?.pendingIntent || chat?.pendingCheckIn) {
    lines.push(`Conversation Memory: lastPropertyId=${chat.lastPropertyId || 'none'}, pendingIntent=${chat.pendingIntent || 'none'}, pendingCheckIn=${chat.pendingCheckIn || 'none'}, pendingCheckOut=${chat.pendingCheckOut || 'none'}`);
  }
  lines.push(
    `[TUHH STAY POLICIES & DYNAMIC PRICING]:\n` +
    `• Included Base Occupancy: 1BHK (LUL-101) includes up to ${pricingStore.oneBhkIncludedGuests} guests; all 2/3/4/5/6BHK flats & villas include up to ${pricingStore.multiBhkIncludedGuests} guests.\n` +
    `• Extra Guest Surcharge: Above included guests, ₹${pricingStore.extraGuestDefaultRate}/guest/night default applies (or seasonal custom rate on peak dates).\n` +
    `• Security Deposit (Refundable at Check-Out): ₹${pricingStore.staySecurityDeposit} for peaceful stays · ₹${pricingStore.partySecurityDeposit} for celebrations/gatherings.\n` +
    `• Music & Drinks/Smoking Etiquette: Moderate indoor music allowed till 11:00 PM in Vikalp Khand & residential flats, soft low volume only after 11:00 PM (loud speakers strictly disallowed). Responsible smoking/drinking permitted indoors with ashtrays/coasters & zero linen/furniture damage — never sound lax or invite nuisance.`
  );
  const addrMeta = getGuestAddressing(crmCtx, chat);
  if (addrMeta.rawFirst && !addrMeta.useName) {
    lines.push(`Addressing Note: Guest name "${addrMeta.rawFirst}" was ALREADY used in a recent reply — DO NOT start this reply with their name or repeat "${addrMeta.rawFirst}" again.`);
  }
  return lines.join('\n\n');
}

function enforceRichMediaDecision(decision, userText, crmCtx, chat) {
  if (!decision || typeof decision !== 'object') return decision;
  const replyLower = String(decision.reply || '').toLowerCase();
  const userLower = String(userText || '').toLowerCase().trim();
  const bookingRoomId = crmCtx?.primaryBooking?.room_id || null;

  // Never override explicit ask_* clarification or human_handover
  if (String(decision.action || '').startsWith('ask_') || decision.action === 'human_handover') {
    return decision;
  }

  // Never auto-send PDF/location on simple acknowledgements or casual chat ("ji", "ok", "thanks", "kaise ho") unless explicitly asked
  const isBareAck = /^(ji|haan|han|ok|okay|okk|hmm|hm|hi+|hy+|hlo|hello|hey+|namaste|नमस्ते|जी|हां|thank(\s*you)?|thanks(\s*a\s*lot)?|thnx|tysm|shukriya|dhanyawad|welcome|bye+|good\s*(morning|afternoon|evening|night)|gm|gn|nice|great|awesome|mast|badhiya|super|perfect|cool|got it|noted|samajh\s*gaya|thk|theek(\s*hai)?|kaise\s*ho|how\s*are\s*you)\b[!.\s🙏👍❤️😊]*$/i.test(userLower);
  if (isBareAck && decision.action === 'none') {
    return decision;
  }

  const replyIsMenuQuestion = /\?/.test(decision.reply || '') && /(inme se|kis\b|kaun|jaise|or\b|ya\b)/i.test(replyLower);

  const resolveSingleRoomId = (allowMemoryOnMenu = false) => {
    const livePool = crmCtx?.allRooms || STATIC_PROPERTIES;
    if (decision.roomId && livePool.some(p => p.roomId.toLowerCase() === String(decision.roomId).toLowerCase())) {
      return livePool.find(p => p.roomId.toLowerCase() === String(decision.roomId).toLowerCase()).roomId;
    }
    const fromUser = findPropertyMatch(userText, livePool);
    if (fromUser) return fromUser.roomId;
    if (!replyIsMenuQuestion) {
      const fromReply = findPropertyMatch(decision.reply || '', livePool);
      if (fromReply) return fromReply.roomId;
    }
    if (chat?.lastPropertyId && (allowMemoryOnMenu || !replyIsMenuQuestion)) return chat.lastPropertyId;
    if (bookingRoomId) return bookingRoomId;
    return null;
  };

  const clusterQuery = !findPropertyMatch(userText) && Boolean(detectLocationPreference(userText));

  const replyPromisesPdf = !replyIsMenuQuestion && /\b(pdf|brochure)\b/.test(replyLower) && /(bhej raha|bhej deta|aa raha|check kij|neeche|send kar)/.test(replyLower);
  const recentBotTexts = (Array.isArray(chat?.history) ? chat.history : [])
    .filter(m => m && m.fromMe && m.text)
    .slice(-2)
    .map(m => String(m.text || '').toLowerCase());
  const prevTurnPromisedPdf = recentBotTexts.some(t => /\b(pdf|brochure)\b/.test(t) && /(bhej raha|bhej deta|aa raha)/.test(t));
  const userWaitingOnMedia = /\b(kya\s*hua|wait|waiting|aaya\s*nahi|nahi\s*aaya|mila\s*nahi|nahi\s*mila|abhi\s*tak|kaha\s*hai|bheja\s*nahi|send\s*nahi|resend|dobara\s*bhej)\b/.test(userLower)
    && prevTurnPromisedPdf
    && (!chat?.lastPdfSentAt || (Date.now() - Number(chat.lastPdfSentAt)) > 120000);
  const userAskedPdf = (/\b(pdf|fline|photo|photos|pic|pics|picture|pictures|image|images|brochure|catalogue|catalog|video|aaya nahi|nahi aaya|dobara bhej)\b/.test(userLower) || userWaitingOnMedia) && !clusterQuery;

  const replyPromisesLocation = /maps\.app\.goo\.gl|google\.com\/maps/.test(replyLower) || (!replyIsMenuQuestion && /\b(location|map|pin)\b/.test(replyLower) && /(ye rahi|bhej raha|bhej deta|pin neeche|dono ek sath)/.test(replyLower));
  const userAskedLocation = /\b(location|map|maps|pin|direction|rasta)\b/.test(userLower) && !clusterQuery;

  if (decision.action === 'send_payment_qr' || decision.action === 'send_company_payment_qr') {
    const payIntent = detectPaymentOrGstIntent(userText, { chat });
    if (isPaymentProofOrCompleted(userText, { chat }) || wasPaymentQrSentRecently(chat, 20 * 60 * 1000)) {
      const { jiName } = getGuestAddressing(crmCtx, chat);
      decision.action = 'none';
      if (isPaymentProofOrCompleted(userText, { chat })) {
        decision.reply = `Dhanyavaad ${jiName}, aapka payment screenshot mil gaya hai. Hamari team verify karke booking update kar rahi hai, kisi bhi help ke liye yahin message kar sakte hain.`;
      }
      return decision;
    }
    if (!payIntent.wantsPaymentQr && !payIntent.wantsGstBill) {
      decision.action = 'none';
      return decision;
    }
    const pCfg = getPaymentQrConfig();
    if (payIntent.wantsGstBill || pCfg.activeQrMode === 'company') {
      decision.action = pCfg.companyQrAvailable ? 'send_company_payment_qr' : 'send_payment_qr';
    }
    return decision;
  }

  const replyPromisesPaymentQr = !replyIsMenuQuestion && /(qr\s*code|scanner|branded\s*qr|82996\s*00709|8299600709@ybl)/.test(replyLower) && /(bhej raha|bhej deta|neeche|send kar)/.test(replyLower);
  if (decision.action === 'none' && replyPromisesPaymentQr && !isPaymentProofOrCompleted(userText, { chat }) && !wasPaymentQrSentRecently(chat, 20 * 60 * 1000)) {
    const pCfg = getPaymentQrConfig();
    const { wantsGstBill } = detectPaymentOrGstIntent(userText);
    decision.action = (wantsGstBill || pCfg.activeQrMode === 'company')
      ? (pCfg.companyQrAvailable ? 'send_company_payment_qr' : 'send_payment_qr')
      : 'send_payment_qr';
    return decision;
  }

  const livePoolForNames = crmCtx?.allRooms || STATIC_PROPERTIES;

  // If previous turn just sent Location for this same room and user is waiting on the promised PDF, resend PDF only (don't spam duplicate location pin)
  if (userWaitingOnMedia && !userAskedLocation) {
    const rid = resolveSingleRoomId(true);
    if (rid) {
      const propObj = livePoolForNames.find(p => p.roomId.toLowerCase() === rid.toLowerCase());
      decision.action = 'send_pdf';
      decision.roomId = rid;
      const fallbackOrLoc = replyIsMenuQuestion || (/location/i.test(decision.reply || '') && chat?.lastLocRoomId === rid);
      if (fallbackOrLoc) {
        const { jiName } = getGuestAddressing(crmCtx, chat);
        decision.reply = `Sorry wait karane ke liye ${jiName}, ${propObj ? propObj.name : 'property'} ki photos aur details wali PDF abhi bhej raha hoon.`;
      }
      return decision;
    }
  }

  // If guest asked for BOTH PDF and Location/Map OR bot reply explicitly promised BOTH together, send BOTH cleanly
  const explicitReplyBoth =
    replyPromisesPdf &&
    !replyIsMenuQuestion &&
    /\b(pdf|brochure|photos?)\b.{0,30}\b(location|map|pin)\b|\b(location|map|pin)\b.{0,30}\b(pdf|brochure|photos?)\b/i.test(replyLower) &&
    /(bhej raha|bhej deta|dono|ek sath|send kar|aa raha)/i.test(replyLower);
  const wantsBothMedia =
    (userAskedPdf && userAskedLocation) ||
    explicitReplyBoth ||
    (decision.action === 'send_location' && (userAskedPdf || replyPromisesPdf)) ||
    (decision.action === 'send_pdf' && userAskedLocation);
  if (wantsBothMedia) {
    const rid = resolveSingleRoomId();
    if (rid) {
      decision.action = 'send_pdf_and_location';
      decision.roomId = rid;
      return decision;
    }
  }

  // Location takes explicit priority when guest asks "Location bhi" / "Map bhejo" without asking for PDF again
  if (decision.action === 'send_location' || (userAskedLocation && !userAskedPdf && (decision.action === 'none' || decision.action === 'send_pdf')) || (decision.action === 'none' && replyPromisesLocation && !userAskedPdf)) {
    const rid = resolveSingleRoomId();
    if (rid) {
      decision.action = 'send_location';
      decision.roomId = rid;
      // Clean up misleading "aur photos wali PDF bhej raha hoon" text if Gemini echoed PDF while guest asked only for Location
      if (userAskedLocation && !userAskedPdf && /pdf|brochure/i.test(decision.reply || '')) {
        const livePool = crmCtx?.allRooms || STATIC_PROPERTIES;
        const propObj = livePool.find(p => p.roomId.toLowerCase() === rid.toLowerCase());
        decision.reply = `Bilkul ji, ye rahi ${propObj ? propObj.name : 'property'} ki exact Google Maps location.`;
      }
      return decision;
    }
  }

  if (decision.action === 'send_pdf' || (decision.action === 'none' && (userAskedPdf || (replyPromisesPdf && !userAskedLocation)))) {
    const rid = resolveSingleRoomId();
    if (rid) {
      decision.action = 'send_pdf';
      decision.roomId = rid;
      return decision;
    }
  }

  return decision;
}

function wasPaymentQrSentRecently(chat, windowMs = 30 * 60 * 1000) {
  if (!chat) return false;
  const now = Date.now();
  if (chat.lastPaymentQrSentAt && (now - Number(chat.lastPaymentQrSentAt)) < windowMs) return true;
  const hist = Array.isArray(chat.history) ? chat.history : [];
  for (let i = hist.length - 1; i >= 0; i--) {
    const h = hist[i];
    if (!h?.fromMe) continue;
    const t = h.time ? new Date(h.time).getTime() : 0;
    if (t && (now - t) > windowMs) break;
    if (/(payment qr neeche|8299600709@ybl|official company payment qr)/i.test(String(h.text || ''))) {
      return true;
    }
  }
  return false;
}

function isPaymentProofOrCompleted(userText = '', { hasImage = false, chat = null } = {}) {
  const lower = String(userText || '').toLowerCase();
  if (!lower && !hasImage) return false;
  const explicitlyAskingQrAgain = /\b(qr\s*(?:bhej|send|do|dobara|phir|nahi)|scanner\s*(?:bhej|send)|kis\s*(?:no|number)\s*(?:pe|par)\s*pay|kaise\s*pay\s*kar)\b/i.test(lower);
  if (explicitlyAskingQrAgain) return false;

  const receiptKeywords = /\b(money\s*sent|paid\s*successfully|payment\s*successful|transaction\s*successful|txn\s*successful|transfer\s*successful|amount\s*paid|paid\s*via|sent\s*via|p\.paytm\.me|paytm\.me|upi\s*payments|ref\s*no|ref\s*id|upi\s*ref|utr|txnid|transaction\s*id|debited|screenshot\s*(?:bhej|send|le|share|attached|hai)|ss\s*(?:bhej|send|le|share)|payment\s*(?:screenshot|receipt|proof|done|ho\s*gaya|ho\s*gayi|kar\s*diya|kar\s*di|bhej\s*diya|bhej\s*di|de\s*diya)|paid\s*already|already\s*paid|kar\s*diya\s*(?:hai|payment|advance)|bhej\s*diya\s*(?:hai|payment|advance|screenshot)|check\s*(?:kijiye|karo|kar\s*lijiye)|verify\s*(?:kijiye|karo|kar\s*lo)|\[payment screenshot image sent\])\b/i.test(lower);
  if (receiptKeywords) return true;

  if (hasImage && (/\b(paytm|gpay|phonepe|upi|bhim|cred|amazon\s*pay|paid|sent|bank|rupees|inr|rs\.?)\b/i.test(lower) || /₹/.test(userText) || wasPaymentQrSentRecently(chat, 3 * 3600 * 1000))) {
    return true;
  }
  return false;
}

function detectPaymentOrGstIntent(userText = '', opts = {}) {
  const lower = String(userText || '').toLowerCase();
  const isReceiptClaim = isPaymentProofOrCompleted(userText, { hasImage: opts?.hasImage === true, chat: opts?.chat || null });
  if (isReceiptClaim) {
    return { wantsGstBill: false, wantsPaymentQr: false, isReceiptProof: true };
  }
  const noGst = /\b(without\s*gst|bina\s*gst|no\s*gst|non[\s\-]?gst)\b/i.test(lower);
  const wantsGstBill = !noGst && /\b(gst(?:\s*bill|\s*invoice)?|tax\s*invoice|pakka\s*bill|company\s*(?:qr|account|upi|bill)|billing\s+with\s+gst|online\s+gst)\b/i.test(lower);
  const hasPayWord = /\b(qr|qr\s*code|scanner|upi|gpay|google\s*pay|phonepe|phone\s*pe|paytm|scan\s+and\s+pay|payment\s*(?:kar|karni|karna|bhej|link|mode|detail|details|number|no\.?)|advance\s*(?:payment|bhej|pay)|token\s*(?:amount|payment|bhej|pay)|pay\s*(?:kar|karni|karna|kaise|kahan|kaha|kis\s*(?:no|number))|kis\s*number\s*(?:pe|par)\s*pay)\b/i.test(lower)
    || (/\b(payment|pay|upi|qr)\b/i.test(lower) && /\b(send|bhej|share|de\s*do|dijiye|kijiye|number|no\.?|kaise|kahan|kaha|confirm)\b/i.test(lower));
  return { wantsGstBill, wantsPaymentQr: hasPayWord, isReceiptProof: false };
}

function resolvePaymentAndGstDecision(userText, crmCtx = null, chat = {}) {
  const { wantsGstBill, wantsPaymentQr } = detectPaymentOrGstIntent(userText);
  if (!wantsGstBill && !wantsPaymentQr) return null;

  const { booking, jiName, jiOpen } = getGuestAddressing(crmCtx, chat);
  const lower = String(userText || '').toLowerCase();
  const explicitProp = findPropertyMatch(userText);
  const ctxProp = explicitProp || booking?.property || (chat?.lastPropertyId ? STATIC_PROPERTIES.find(p => p.roomId === chat.lastPropertyId) : null) || null;
  const activePropId = ctxProp?.roomId || booking?.room_id || null;

  const parsedStay = parseStayDateRange(userText, crmCtx, chat);
  const effectiveCi = (parsedStay?.explicitDateProvided && !parsedStay.fromMemory) ? parsedStay.checkIn : (chat?.pendingCheckIn || null);
  const isNewStayInquiry = Boolean(
    (effectiveCi && booking?.checkin && effectiveCi !== String(booking.checkin).slice(0, 10)) ||
    (booking && ctxProp && String(booking.room_id).toLowerCase() !== String(ctxProp.roomId).toLowerCase())
  );

  // Never share payment QR to book a specific unit/date that is currently occupied in live calendar
  const isGuestOwnBookedUnit = Boolean(!isNewStayInquiry && booking && activePropId && String(booking.room_id).toLowerCase() === String(activePropId).toLowerCase());
  if (!isGuestOwnBookedUnit && ctxProp && crmCtx?.hasLiveCalendarData) {
    const splitIntent = /\b(white\s*house|2\s*bhk|2bhk)\b/i.test(lower) ? 'whitehouse' : (/\bpink\s*3\s*bhk\b/i.test(lower) ? 'pink3' : null);
    const st = getRoomAvailabilityForRange(ctxProp.roomId, parsedStay.checkIn, parsedStay.checkOut, crmCtx, { splitIntent });
    if (st.available === false) {
      return null;
    }
  }

  const pCfg = getPaymentQrConfig();
  const useCompanyDefault = pCfg.activeQrMode === 'company' && pCfg.companyQrAvailable;

  if (wantsGstBill || useCompanyDefault) {
    const gstRuleLine = pCfg.gstMode === 'including'
      ? 'Company QR par online GST bill lene par amount me GST included rahega.'
      : (pCfg.gstMode === 'excluding'
          ? 'Company QR par online GST bill lene par room tariff ke upar applicable GST alag se add hoga.'
          : 'Company QR par online GST bill lene par applicable GST lagega (including ya excluding GST final billing team confirm kar degi).');

    if (pCfg.companyQrAvailable) {
      return {
        reply: wantsGstBill
          ? `${jiOpen}, online GST bill ke liye payment hamare Company account par lena hota hai.\n${gstRuleLine}\n\nCompany Payment QR neeche bhej raha hoon${pCfg.companyUpiId ? ` (${pCfg.companyUpiId})` : ''}${pCfg.companyMobile ? `, mobile number: ${pCfg.companyMobile}` : ''}. Exact bill details ke liye Mr. Firoz Khan (+91 82996 00709) ya Mr. Shahanshah (+91 94500 55554) se bhi connect kar sakte hain.`
          : `${jiOpen}, booking payment ke liye hamara Official Company Payment QR (${pCfg.companyAccountName} - ICICI Bank) neeche bhej raha hoon. Payment complete hone ke baad screenshot yahin share kar dijiyega${ctxProp ? ` (${ctxProp.name})` : ''}.`,
        action: 'send_company_payment_qr',
        roomId: activePropId,
        funnelMeta: { leadStage: (booking && !isNewStayInquiry) ? 'booked_guest' : 'visit_or_booking_requested' }
      };
    }

    return {
      reply: `${jiOpen}, online GST bill ke liye payment hamare Company account QR par lena hota hai aur uspar GST apply hota hai.\nCompany payment QR aur exact GST bill share karne ke liye aap Mr. Firoz Khan (+91 82996 00709) ya Mr. Shahanshah (+91 94500 55554) se connect kar sakte hain, hamari team turant company QR send kar degi.`,
      action: 'none',
      roomId: activePropId,
      funnelMeta: { leadStage: 'follow_up_needed' }
    };
  }

  const dueLine = (!isNewStayInquiry && booking && booking.pending_due > 0)
    ? ` Aapka remaining balance ₹${booking.pending_due.toLocaleString('en-IN')} hai.`
    : '';
  return {
    reply: `${jiOpen}, booking payment ke liye hamara Payment QR neeche bhej raha hoon (${pCfg.firozAccountName} - Kotak Bank).${dueLine}\nAgar aap PhonePe, Google Pay ya Paytm mobile number se pay karna chahein toh is number par kar sakte hain:\nMobile / UPI Number: ${pCfg.firozPhone}\nUPI ID: ${pCfg.firozUpiId}\n\nPayment complete hone ke baad screenshot yahin share kar dijiyega${ctxProp ? ` (${ctxProp.name})` : ''}.`,
    action: 'send_payment_qr',
    roomId: activePropId,
    funnelMeta: { leadStage: (booking && !isNewStayInquiry) ? 'booked_guest' : 'visit_or_booking_requested' }
  };
}

function getInternalPhoneExclusionSet() {
  const cfg = (typeof loadPersistentConfig === 'function') ? (loadPersistentConfig() || {}) : {};
  const saved = cfg?.cluster_caretakers || {};
  const set = new Set([
    '9194109911', '8299600709', '9450055554', '9454470872',
    '8467080284', '8957725081', '9214246820', '8858034382',
    '7398004157', '7307298408'
  ]);
  Object.values(saved).forEach(v => {
    String(v || '').replace(/\D/g, ' ').trim().split(/\s+/).forEach(d => {
      if (d.length >= 10) set.add(d.slice(-10));
    });
  });
  return set;
}

function extractAlternatePhone10FromText(userText = '') {
  const matches = String(userText || '').match(/(?:\+?91[\s\-]*)?([6-9]\d{4}[\s\-]?\d{5})\b/g) || [];
  if (matches.length === 0) return null;
  const exclude = getInternalPhoneExclusionSet();
  for (const raw of matches) {
    const d10 = raw.replace(/\D/g, '').slice(-10);
    if (d10.length === 10 && !exclude.has(d10)) {
      return d10;
    }
  }
  return null;
}

function extractYesNoFromText(userText = '', { allowBare = false } = {}) {
  const lower = String(userText || '').toLowerCase().trim();
  if (!lower) return null;
  const noPat = /\b(nahi|nhi|nope|never|first\s*time|pehli\s*baar|pahli\s*bar|pahli\s*baar|pehli\s*bar|kabhi\s*nahi|kabhi\s*nhi|new\s*guest)\b/i;
  const yesPat = /\b(pehle\s*(?:bhi\s*)?(?:ruka|ruke|stay|raha|rahe|aa\s*chuke|aaya)|pahle\s*(?:bhi\s*)?(?:ruka|ruke|stay|raha|rahe|aa\s*chuke|aaya)|stayed\s*before|visited\s*before|booked\s*before|pichli\s*baar|last\s*time|haan\s*ruka|haan\s*pehle)\b/i;
  if (noPat.test(lower)) return false;
  if (yesPat.test(lower)) return true;
  if (allowBare) {
    if (/\b(haan+|han+|haa+|yes|yep|yeah|yup|ji\s*haan|ji\s*ha)\b/i.test(lower)) return true;
    if (/\b(no+|nah|na)\b/i.test(lower) && !/\bno\.\b|\bmobile\s*no\b|\bphone\s*no\b/i.test(lower)) return false;
  }
  return null;
}

function extractGuestNameFromText(userText = '', { allowBareName = false } = {}) {
  const raw = String(userText || '').trim();
  if (!raw || raw.length > 1500) return null;
  const cleanCandidate = (s) => {
    let out = String(s || '')
      .replace(/\*+/g, '')
      .replace(/\b(hai|hain|h|hoon|hu|ji|sir|ma'?am|madam|bro|bhai|pls|please|haan|han|haa|yes|nahi|nhi|no|pehle|pahle|ruka|ruke|ruki|chuka|chuke|chuki|stay|stayed|booked|tha|the|thi|se|aur|and|flat|villa|room|booking|number|no|mobile|phone|property|dates?|guests?|check[\s\-]?in|check[\s\-]?out|raha|rahi|rahe|aaya|aayi|aa|kiya|kar)\b.*$/i, '')
      .replace(/[^a-zA-Z\s.]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const words = out.split(/\s+/).filter(Boolean);
    if (words.length === 0 || words.length > 4) return null;
    const joinedLower = words.join(' ').toLowerCase();
    const stopWords = new Set([
      'hi', 'hii', 'hey', 'hello', 'hlo', 'namaste', 'ji', 'ok', 'okay', 'haan', 'han', 'haa', 'yes',
      'nahi', 'nhi', 'no', 'nope', 'sir', 'madam', 'bhai', 'bhaiya', 'bro', 'boss', 'friend', 'dear',
      'good', 'morning', 'evening', 'night', 'chalo', 'chlo', 'chaliye', 'wait', 'pending', 'abhi', 'yaar',
      'bolo', 'btao', 'batao', 'suno', 'dekho', 'done', 'acha', 'accha', 'achha', 'theek', 'thik', 'thk',
      'flat', 'flats', 'villa', 'villas', 'room', 'rooms', 'stay', 'stayed', 'hotel', 'booking', 'book', 'rate',
      'price', 'rent', 'cost', 'pdf', 'photo', 'photos', 'pic', 'pics', 'location', 'map', 'caretaker', 'wifi', 'qr',
      'payment', 'pay', 'upi', 'gst', 'invoice', 'bill', 'lucknow', 'gomti', 'nagar', 'lulu', 'mall',
      'medanta', 'ekana', 'chinhat', 'vikalp', 'vishesh', 'madhav', 'bhootnath', 'bhoothnath', 'indira',
      'available', 'khali', 'today', 'tomorrow', 'kal', 'aaj', 'parso', 'first', 'time', 'pehle', 'pahle',
      'pehli', 'pahli', 'baar', 'bar', 'ruka', 'ruke', 'chuka', 'chuke', 'raha', 'rahi', 'rahe', 'aa',
      'aaya', 'aayi', 'kiya', 'kar', 'main', 'mein', 'hum', 'aap', 'yaha', 'yahan', 'waha', 'guest',
      'thanks', 'thank', 'shukriya', 'dhanyawad', 'please', 'pls', 'kaise', 'kya', 'kaun', 'phonepe',
      'gpay', 'paytm', 'never', 'new', 'tuhh', 'team', 'proceed', 'unique', 'haven', 'homes', 'yellow', 'green', 'pink'
    ]);
    if (words.some(w => stopWords.has(w.toLowerCase()) || !isPlausibleHumanName(w) || w.length < 2)) return null;
    if (/^\d+$/.test(joinedLower)) return null;
    return words.map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
  };

  // 1. Structured line-by-line labels FIRST (handles Website Concierge & pasted booking forms of any length)
  const lines = raw.split(/\r?\n/).map(l => l.replace(/^[\s•\-*·▪►]+/, '').trim()).filter(Boolean);
  for (const line of lines) {
    const cleanLine = line.replace(/\*+/g, '').trim();
    const labelMatch = cleanLine.match(/^(?:guest\s*name|full\s*name|booking\s*name|your\s*name|name|naam)\s*[:\-–=]\s*(.+)$/i);
    if (labelMatch && labelMatch[1]) {
      const cleaned = cleanCandidate(labelMatch[1]);
      if (cleaned) return cleaned;
    }
  }

  // 2. Inline conversational name phrases across sentences
  const explicitPatterns = [
    /(?:mera\s+naam|my\s+name\s+is|name\s*[:\-]|naam\s*[:\-]|myself|i\s+am|i'm|this\s+is)\s+([a-zA-Z]+(?:\s+[a-zA-Z]+){0,3})/i,
    /^([a-zA-Z]+(?:\s+[a-zA-Z]+)?)\s+(?:here|this\s+side|bol\s+raha|bol\s+rhi|bol\s+rahi)\b/i
  ];
  for (const pat of explicitPatterns) {
    const m = raw.match(pat);
    if (m && m[1]) {
      const cleaned = cleanCandidate(m[1]);
      if (cleaned) return cleaned;
    }
  }

  // 3. Bare reply name only when short and explicitly expected
  if (allowBareName && raw.length <= 65 && !raw.includes('?') && !/\d{4,}/.test(raw)) {
    const chunks = raw.split(/[,;\n]+/).map(c => c.trim()).filter(Boolean);
    for (const ch of chunks) {
      const strippedLead = ch.replace(/^(?:(?:ji\s+)?(?:haan+|han+|haa+|yes|yep|yeah|nahi|nhi|no|nope|first\s*time|pehli\s*baar|pahli\s*bar|pehle\s*bhi|pahle\s*bhi|aa\s+raha|aa\s+chuka)\b[,.\-\s]*)+/i, '').trim();
      const cleaned = strippedLead ? cleanCandidate(strippedLead) : null;
      if (cleaned) return cleaned;
    }
  }
  return null;
}

function buildReturningGuestTeamAlertText({ currentPhone, guestName, matchedPhone10, bookings = [], userText = '', matchedInDb = false }) {
  const cur10 = String(currentPhone || '').replace(/\D/g, '').slice(-10);
  const lines = [];
  lines.push('TUHH Returning Guest Inquiry Alert');
  lines.push(`Guest Name: ${guestName || (bookings[0]?.guest_name) || 'Not Mentioned'}`);
  lines.push(`Current WhatsApp: ${cur10 ? `+91 ${cur10}` : (currentPhone || 'Unknown')}`);
  lines.push(`Previous Booking Mobile: ${matchedPhone10 ? `+91 ${matchedPhone10}${matchedPhone10 === cur10 ? ' (Same Number)' : ''}` : 'Not Provided'}`);
  if (userText) {
    lines.push(`Guest Message: "${String(userText).trim().slice(0, 180)}"`);
  }
  if (matchedInDb && Array.isArray(bookings) && bookings.length > 0) {
    lines.push('');
    lines.push(`Previous Stay History (${bookings.length} booking${bookings.length > 1 ? 's' : ''}) — For Best Rate Closing:`);
    bookings.slice(0, 4).forEach((b, idx) => {
      const pName = b.property?.name || b.room_id;
      lines.push(`${idx + 1}. ${pName} (${b.room_id}) | ${b.checkinFmt} - ${b.checkoutFmt} (${b.nights || 1}N, ${b.total_guests || 2}G, ${b.stay_type || 'Direct'})`);
      lines.push(`   Total: ₹${Number(b.total_amount || 0).toLocaleString('en-IN')} | Paid: ₹${Number(b.paid_amount || 0).toLocaleString('en-IN')} | Balance: ₹${Number(b.pending_due || 0).toLocaleString('en-IN')}`);
    });
  } else {
    lines.push('');
    lines.push('Note: Guest ne bataya hai ki pehle is mobile number se stay kar chuke hain, par exact entry register me match nahi hui — kripya manual check karke best rate quote karein.');
  }
  lines.push('');
  lines.push('Privacy Note: Guest ko koi bhi purana amount ya tariff nahi bataya gaya hai.');
  return lines.join('\n');
}

async function sendInternalTeamWhatsApp(phone10, text) {
  const clean10 = String(phone10 || '').replace(/\D/g, '').slice(-10);
  if (clean10.length < 10 || !text) return { ok: false, reason: 'invalid_phone_or_text' };
  const jid = formatJid(clean10);
  if (connectionStatus === 'connected' && sock) {
    try {
      const sent = await sock.sendMessage(jid, { text });
      recordBotSentId(sent?.key?.id);
      recordAuditLog(clean10, text, 'sent', null, `${GATEWAY_BASE_LABEL} (Team Alert)`, null, 'Returning Guest Alert', 'returning_guest_alert', null);
      return { ok: true, via: 'baileys', id: sent?.key?.id || null };
    } catch (e) {
      console.warn(`⚠️ Baileys team alert failed for ${clean10}:`, e.message);
    }
  }
  if (META_ACCESS_TOKEN && META_PHONE_NUMBER_ID) {
    try {
      const metaRes = await sendMetaMessage('91' + clean10, text);
      recordBotSentId(metaRes?.messages?.[0]?.id);
      recordAuditLog(clean10, text, 'sent', null, 'Meta Cloud API (Team Alert)', null, 'Returning Guest Alert', 'returning_guest_alert', null);
      return { ok: true, via: 'meta', id: metaRes?.messages?.[0]?.id || null };
    } catch (e) {
      return { ok: false, reason: e.message };
    }
  }
  return { ok: false, reason: 'no_gateway_connected' };
}

function ensureInquiryProfile(chat = {}) {
  const cur = (chat && chat.inquiryProfile && typeof chat.inquiryProfile === 'object') ? chat.inquiryProfile : {};
  const merged = {
    askedNameAndPast: false,
    askedPastPhone: false,
    awaitingField: null,
    guestName: null,
    stayedBefore: null,
    pastPhone10: null,
    returningMatchConfirmed: false,
    teamAlertedKey: null,
    ...cur
  };
  if (chat && typeof chat === 'object') chat.inquiryProfile = merged;
  return merged;
}

async function notifyManagerAndOwnersReturningGuest({ currentPhone, guestName, matchedPhone10, bookings = [], userText = '', matchedInDb = false, chat = {}, dryRun = false }) {
  const profile = ensureInquiryProfile(chat);
  const alertKey = `${matchedPhone10 || String(currentPhone || '').replace(/\D/g, '').slice(-10)}:${bookings[0]?.booking_id || (matchedInDb ? 'matched' : 'unmatched')}`;
  if (profile.teamAlertedKey === alertKey) {
    return { alreadyAlerted: true, alertKey };
  }

  const cfg = (typeof loadPersistentConfig === 'function') ? (loadPersistentConfig() || {}) : {};
  const saved = cfg?.cluster_caretakers || {};
  const recipientMap = new Map();
  const addRec = (role, name, rawPhone) => {
    const p10 = String(rawPhone || '').replace(/\D/g, '').slice(-10);
    if (p10.length === 10 && !recipientMap.has(p10)) {
      recipientMap.set(p10, { role, name, phone: p10 });
    }
  };
  addRec('Manager', 'Praveen Singh', saved.manager_praveen || '9454470872');
  addRec('Owner', 'Mr. Firoz Khan', saved.owner_firoz || '8299600709');
  addRec('Owner', 'Mr. Shahanshah', saved.owner_shahanshah || '9450055554');
  const recipients = Array.from(recipientMap.values());

  const message = buildReturningGuestTeamAlertText({ currentPhone, guestName, matchedPhone10, bookings, userText, matchedInDb });
  profile.teamAlertedKey = alertKey;
  profile.teamAlertSentAt = new Date().toISOString();

  if (dryRun) {
    return { sent: false, dryRun: true, alertKey, recipients, message };
  }

  const deliveries = [];
  for (const r of recipients) {
    const res = await sendInternalTeamWhatsApp(r.phone, message);
    deliveries.push({ ...r, ...res });
  }
  console.log(`🔔 [Returning Guest Alert] Notified Manager & Owners for ${guestName || matchedPhone10 || currentPhone}:`, deliveries.map(d => `${d.name}:${d.ok}`).join(', '));
  return { sent: true, alertKey, recipients, deliveries, message };
}

async function handleInquiryOnboardingTurn(userText, crmCtx = null, chat = {}, opts = {}) {
  if (crmCtx?.primaryBooking) return null; // Already has active or upcoming booking
  const profile = ensureInquiryProfile(chat);
  const curPhone = opts.phone || chat.phone || crmCtx?.phone10 || '';
  const curPhone10 = String(curPhone || '').replace(/\D/g, '').slice(-10);
  const dryRun = Boolean(opts.dryRun);

  // Case A: Current WhatsApp number already matches past stay(s) in guest_register
  const samePhonePast = Array.isArray(crmCtx?.pastBookingsList) && crmCtx.pastBookingsList.length > 0
    ? crmCtx.pastBookingsList
    : (crmCtx?.pastBooking ? [crmCtx.pastBooking] : []);
  if (samePhonePast.length > 0) {
    profile.guestName = profile.guestName || samePhonePast[0].guest_name;
    if (profile.guestName) chat.name = profile.guestName;
    profile.stayedBefore = true;
    profile.returningMatchConfirmed = true;
    profile.matchedPastBookings = samePhonePast;
    profile.askedNameAndPast = true;
    profile.awaitingField = null;
    const alertRes = await notifyManagerAndOwnersReturningGuest({
      currentPhone: curPhone,
      guestName: profile.guestName,
      matchedPhone10: curPhone10,
      bookings: samePhonePast,
      userText,
      matchedInDb: true,
      chat,
      dryRun
    });
    if (alertRes && !alertRes.alreadyAlerted) {
      opts._teamAlertPreview = alertRes;
    }
    return null;
  }

  // Case B: Unbooked inquiry — extract Name, Yes/No, or Alternate Previous Mobile No.
  const awaiting = profile.awaitingField || null;
  const payIntent = detectPaymentOrGstIntent(userText);
  const lower = String(userText || '').toLowerCase().trim();
  const hasExplicitTopic = Boolean(
    hasExplicitHospitalityIntent(userText) ||
    findPropertyMatch(userText) ||
    payIntent.wantsPaymentQr ||
    payIntent.wantsGstBill ||
    /\b(flat|flats|villa|villas|1\s*bhk|2\s*bhk|3\s*bhk|4\s*bhk|6\s*bhk|1bhk|2bhk|3bhk|4bhk|6bhk|room|rooms|kal|aaj|parso|tomorrow|today|weekend|rate|price|rent|cost|availab|khali|lulu|medanta|ekana|gomti|vikalp|vishesh|madhav|discount|human|manager|agent)\b/i.test(lower)
  );

  const detectedPhone10 = extractAlternatePhone10FromText(userText);
  const detectedYesNo = extractYesNoFromText(userText, { allowBare: Boolean(awaiting && ['name_and_past', 'past_status', 'past_phone'].includes(awaiting)) });
  const detectedName = extractGuestNameFromText(userText, { allowBareName: Boolean(awaiting && ['name_and_past', 'name', 'past_status'].includes(awaiting) && !detectedPhone10 && !hasExplicitTopic) });

  if (detectedName) {
    profile.guestName = detectedName;
    chat.name = detectedName;
    chat.nameVerified = true;
  }
  const gMatch = String(userText || '').match(/\bguests?\s*[:\-]\s*(\d{1,2})\b/i) || String(userText || '').match(/\b(\d{1,2})\s*(?:guests?|log|people)\b/i);
  if (gMatch) chat.lastGuestsCount = parseInt(gMatch[1], 10) || chat.lastGuestsCount;

  // Subcase B1: Guest shared an alternate mobile number for past stay verification
  const phoneLookupTrigger = Boolean(detectedPhone10 && (awaiting === 'past_phone' || profile.stayedBefore === true || /\b(pehle|pahle|booking|booked|number|no\.?|mobile|phone|stay|ruka)\b/i.test(lower) || lower.replace(/\D/g, '').length >= 10));
  if (phoneLookupTrigger) {
    let history = { phone10: detectedPhone10, found: false, guestName: null, bookings: [], latestBooking: null };
    try {
      history = await fetchReturningGuestHistoryByPhone(detectedPhone10, crmCtx?.dbRooms, crmCtx?.pdfGuides);
    } catch (e) {
      console.warn('⚠️ Alternate phone lookup error:', e.message);
    }
    profile.stayedBefore = true;
    profile.pastPhone10 = detectedPhone10;
    profile.askedNameAndPast = true;
    profile.askedPastPhone = true;
    profile.awaitingField = null;

    if (history.found) {
      profile.returningMatchConfirmed = true;
      profile.matchedPastBookings = history.bookings;
      if (!profile.guestName && history.guestName) {
        profile.guestName = history.guestName;
        chat.name = history.guestName;
      }
      const alertRes = await notifyManagerAndOwnersReturningGuest({
        currentPhone: curPhone,
        guestName: profile.guestName,
        matchedPhone10: detectedPhone10,
        bookings: history.bookings,
        userText,
        matchedInDb: true,
        chat,
        dryRun
      });
      if (alertRes && !alertRes.alreadyAlerted) opts._teamAlertPreview = alertRes;

      const gName = profile.guestName ? `${profile.guestName.split(/\s+/)[0]} ji` : 'ji';
      const recent = history.latestBooking;
      const stayRef = recent ? ` (${recent.property?.name || recent.room_id}, ${recent.checkinFmt})` : '';
      if (!hasExplicitTopic) {
        return {
          reply: `Ji bilkul ${gName}, welcome back to The Unique Haven Homes! Haan aap pehle bhi hamare saath${stayRef} stay kar chuke hain, dobara aane ke liye shukriya.\nBatayein is baar kis date aur kaunsi property dekh rahe hain, hum aapke liye best arrangement kar denge.`,
          action: 'none',
          roomId: null,
          teamAlertPreview: opts._teamAlertPreview || undefined,
          funnelMeta: { pendingIntent: 'reel_ask_category', leadStage: 'browsing' }
        };
      }
      opts._returningConfirmLine = `Welcome back ${gName}! Haan aap pehle bhi hamare saath${stayRef} stay kar chuke hain.`;
      return null;
    }

    const alertRes = await notifyManagerAndOwnersReturningGuest({
      currentPhone: curPhone,
      guestName: profile.guestName,
      matchedPhone10: detectedPhone10,
      bookings: [],
      userText,
      matchedInDb: false,
      chat,
      dryRun
    });
    if (alertRes && !alertRes.alreadyAlerted) opts._teamAlertPreview = alertRes;

    const gName = profile.guestName ? `${profile.guestName.split(/\s+/)[0]} ji` : 'ji';
    if (!hasExplicitTopic) {
      return {
        reply: `Shukriya ${gName}, aapka number note kar liya hai aur hamari team ko bhi update kar diya hai.\nBatayein is baar kis date aur area (Gomti Nagar ya Lulu Mall) me stay dekh rahe hain?`,
        action: 'none',
        roomId: null,
        teamAlertPreview: opts._teamAlertPreview || undefined,
        funnelMeta: { pendingIntent: 'reel_ask_category', leadStage: 'browsing' }
      };
    }
    return null;
  }

  // Subcase B2: Answering onboarding prompt directly without shifting to another topic
  if (awaiting && !hasExplicitTopic) {
    const gName = profile.guestName ? `${profile.guestName.split(/\s+/)[0]} ji` : 'ji';
    if (detectedYesNo === true) {
      profile.stayedBefore = true;
      profile.askedNameAndPast = true;
      profile.askedPastPhone = true;
      profile.awaitingField = 'past_phone';
      const askNameAlso = !profile.guestName ? ' aur aapka shubh naam kya hai' : '';
      return {
        reply: `Shukriya ${gName}, jaankar accha laga ki aap pehle bhi hamare saath stay kar chuke hain. Batayein aapki pichli booking kis mobile number par thi${askNameAlso}?`,
        action: 'none',
        roomId: null,
        funnelMeta: { pendingIntent: 'onboarding_past_phone' }
      };
    }
    if (detectedYesNo === false) {
      profile.stayedBefore = false;
      profile.askedNameAndPast = true;
      if (!profile.guestName) {
        profile.awaitingField = 'name';
        return {
          reply: `Bahut swagat hai ji, The Unique Haven Homes me first time judne ke liye shukriya! Aapka shubh naam kya hai, aur kis date ya area (Gomti Nagar / Lulu Mall) ke liye stay dekh rahe hain?`,
          action: 'none',
          roomId: null,
          funnelMeta: { pendingIntent: 'reel_ask_category', leadStage: 'new' }
        };
      }
      profile.awaitingField = null;
      return {
        reply: `Bahut swagat hai ${gName}, The Unique Haven Homes me first time judne ke liye shukriya! Batayein kis date, area (Gomti Nagar ya Lulu Mall) aur kitne guests ke liye stay dekh rahe hain?`,
        action: 'none',
        roomId: null,
        funnelMeta: { pendingIntent: 'reel_ask_category', leadStage: 'new' }
      };
    }
    if (detectedName) {
      if (profile.stayedBefore == null) {
        profile.askedNameAndPast = true;
        profile.awaitingField = 'past_status';
        return {
          reply: `Dhanyawad ${detectedName.split(/\s+/)[0]} ji, kya aap pehle bhi hamare yaha The Unique Haven Homes me stay kar chuke hain?`,
          action: 'none',
          roomId: null,
          funnelMeta: { pendingIntent: 'onboarding_past_status' }
        };
      }
      if (profile.stayedBefore === true && !profile.pastPhone10) {
        profile.askedPastPhone = true;
        profile.awaitingField = 'past_phone';
        return {
          reply: `Dhanyawad ${detectedName.split(/\s+/)[0]} ji, batayein aapki pichli booking kis mobile number par thi?`,
          action: 'none',
          roomId: null,
          funnelMeta: { pendingIntent: 'onboarding_past_phone' }
        };
      }
      profile.awaitingField = null;
      return {
        reply: `Dhanyawad ${detectedName.split(/\s+/)[0]} ji! Batayein kis date aur kis area me stay dekh rahe hain?`,
        action: 'none',
        roomId: null,
        funnelMeta: { pendingIntent: 'reel_ask_category', leadStage: 'browsing' }
      };
    }
  }

  return null;
}

function applyInquiryOnboardingIfNeeded(decision, userText, crmCtx = null, chat = {}, opts = {}) {
  if (!decision || typeof decision !== 'object') return decision;
  if (opts._teamAlertPreview) {
    decision.teamAlertPreview = opts._teamAlertPreview;
  }
  if (crmCtx?.primaryBooking) return decision;

  const profile = ensureInquiryProfile(chat);
  const samePhonePast = Array.isArray(crmCtx?.pastBookingsList) && crmCtx.pastBookingsList.length > 0
    ? crmCtx.pastBookingsList
    : (crmCtx?.pastBooking ? [crmCtx.pastBooking] : []);

  // Prepend warm returning-guest note if matched cleanly on alternate phone or first turn on same phone, without rupees
  if (opts._returningConfirmLine && decision.reply && !/pehle\s+(?:bhi\s+)?(?:stay|ruke|ruka)/i.test(decision.reply)) {
    decision.reply = `${opts._returningConfirmLine}\n\n${decision.reply}`;
  } else if (samePhonePast.length > 0 && decision.reply && !chat._welcomedPastGuest && !/dobara|welcome\s*back|pehle\s+(?:bhi\s+)?(?:stay|ruke|ruka)/i.test(decision.reply)) {
    const b = samePhonePast[0];
    const gFirst = (profile.guestName || b.guest_name || '').split(/\s+/)[0];
    const gJi = gFirst ? `${gFirst} ji` : 'ji';
    decision.reply = `Welcome back ${gJi}! Haan aap pehle bhi hamare saath ${b.property?.name || b.room_id} me stay kar chuke hain.\n\n${decision.reply}`;
    chat._welcomedPastGuest = true;
  }

  // Ask every new unbooked inquiry for their Name + whether they stayed before (unless already returning or already asked or escalating)
  if (!profile.returningMatchConfirmed && samePhonePast.length === 0 && decision.action !== 'human_handover') {
    const replyLower = String(decision.reply || '').toLowerCase();
    const alreadyAskingNameAndPast = /naam/.test(replyLower) && /(pehle|pahle).*(stay|ruke|ruka)/.test(replyLower);

    if (profile.stayedBefore === true && !profile.pastPhone10 && !profile.askedPastPhone) {
      const gPart = profile.guestName ? 'aapki pichli booking kis mobile number par thi?' : 'aapka naam kya hai aur aapki pichli booking kis mobile number par thi?';
      decision.reply = `${decision.reply}\n\nWaise ${gPart}`;
      profile.askedNameAndPast = true;
      profile.askedPastPhone = true;
      profile.awaitingField = 'past_phone';
    } else if (!profile.askedNameAndPast && !alreadyAskingNameAndPast) {
      if (profile.guestName && profile.stayedBefore == null) {
        decision.reply = `${decision.reply}\n\nWaise kya aap pehle bhi hamare yaha stay kar chuke hain?`;
        profile.askedNameAndPast = true;
        profile.awaitingField = 'past_status';
      } else if (!profile.guestName && profile.stayedBefore === false) {
        decision.reply = `${decision.reply}\n\nWaise aapka naam jaan sakta hoon?`;
        profile.askedNameAndPast = true;
        profile.awaitingField = 'name';
      } else if (!profile.guestName && profile.stayedBefore == null) {
        decision.reply = `${decision.reply}\n\nWaise aapka naam kya hai, aur kya aap pehle bhi hamare yaha stay kar chuke hain?`;
        profile.askedNameAndPast = true;
        profile.awaitingField = 'name_and_past';
      }
    }
  }

  if (decision.reply) {
    decision.reply = sanitizeGuestReplyText(decision.reply);
  }
  return decision;
}

function extractReplyTextSafely(rawText) {
  const s = String(rawText || '').trim();
  if (!s) return null;
  if (!s.startsWith('{') && !/"reply"\s*:/.test(s)) return s;
  try {
    const parsed = JSON.parse(s);
    if (parsed && typeof parsed.reply === 'string' && parsed.reply.trim()) {
      return { reply: parsed.reply.trim(), action: parsed.action || 'none', roomId: parsed.roomId || null };
    }
  } catch {
    const m = s.match(/"reply"\s*:\s*"((?:\\.|[^"\\])*)"?/);
    if (m && m[1]) {
      const recovered = m[1]
        .replace(/\\n/g, '\n')
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\')
        .trim();
      const actM = s.match(/"action"\s*:\s*"([^"]*)"/);
      const ridM = s.match(/"roomId"\s*:\s*"([^"]*)"/);
      if (recovered && !recovered.startsWith('{')) {
        return {
          reply: recovered,
          action: (actM && actM[1] && ['none', 'send_pdf', 'send_location', 'send_pdf_and_location', 'send_payment_qr', 'send_company_payment_qr', 'ask_pdf_property', 'ask_location_property', 'ask_caretaker_property', 'ask_wifi_property', 'human_handover'].includes(actM[1])) ? actM[1] : 'none',
          roomId: (ridM && ridM[1]) ? ridM[1] : null
        };
      }
    }
  }
  return null;
}

// Sanitize every outgoing guest message: zero emojis, zero CRM/database jargon, clean human WhatsApp Hinglish
function sanitizeGuestReplyText(rawText) {
  let out = String(rawText || '');
  if (!out.trim()) return '';
  out = out
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{200D}\u{20E3}\u{E0020}-\u{E007F}\u203C\u2049\u2139\u2194-\u21AA\u24C2\u25AA-\u25FF\u2934-\u2935\u3030\u303D\u3297\u3299]/gu, '')
    .replace(/haath\s+jod\s+kar\s+maafi[^.!?\n]*[.!?]?/gi, '')
    .replace(/peak\s+wedding\s*\(?lagan\)?\s*season\s+ke\s+kaaran/gi, 'abhi high demand ke kaaran')
    .replace(/\b(?:hamare\s+)?(?:live\s+|standard\s+)?crm\s+(?:standard\s+|fixed\s+)?(?:tariff|tariffs|rate|rates|price|pricing)\b/gi, 'hamare fixed rates')
    .replace(/\bcrm\s*(?:se|ke|me|mein|par|pe)\s*(?:data\s*)?(?:pick|pic|fetch|check|nazar|record)?/gi, '')
    .replace(/\b(?:hamare\s+)?crm\s+(?:record|data|database|system|list)\b/gi, 'hamari details')
    .replace(/\b(?:from|in|via|on)\s+(?:our\s+|the\s+)?(?:crm|supabase|database|rag\s+system)\b/gi, '')
    .replace(/\b(?:crm|supabase)\b/gi, '')
    .replace(/\b(?:standard\s+)?tariff\b/gi, 'rate')
    .replace(/\(\s*undefined\s*(?:se|to|-|–|—)\s*undefined\s*\)/gi, '')
    .replace(/\bundefined\s*(?:se|to|-|–|—)\s*undefined\b/gi, '')
    .replace(/\bundefined\b/gi, '')
    .replace(/\*\*([^*\n]+)\*\*/g, '*$1*')
    .replace(/₹?\s*\b(\d[\d,]{2,})\s*rupees\b/gi, '₹$1')
    .replace(/\b(Ji|Haanji|Bilkul|Zaroor|Namaste)\s+ji\b/g, '$1')
    .replace(/\s+\bji([.!?,])/g, (full, punc, offset, str) => {
      const prefix = str.slice(0, offset);
      return /\b(?:Namaste|Ji|Haanji)\b[^.!?\n]{0,40}\bji\b/i.test(prefix) ? punc : full;
    });

  out = out
    .split('\n')
    .map(line => line.replace(/[ \t]{2,}/g, ' ').replace(/ +([,!.?:])/g, '$1').trim())
    .filter((line, idx, arr) => {
      if (!line && idx > 0 && !arr[idx - 1]) return false;
      if (/^[•\-–]+$/.test(line)) return false;
      return true;
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return out;
}

// ─── DETERMINISTIC VERIFIED CARETAKER DESK & ANTI-HALLUCINATION GUARD ───
function getVerifiedPhoneWhitelist(crmCtx) {
  const cfg = (typeof loadPersistentConfig === 'function') ? (loadPersistentConfig() || {}) : {};
  const saved = cfg?.cluster_caretakers || {};
  const set = new Set([
    '8467080284', '8957725081', '9214246820', '8858034382',
    '7398004157', '7307298408', '9194109911', '9450055554', '8299600709', '9454470872'
  ]);
  Object.values(saved).forEach(v => {
    String(v || '').replace(/\D/g, ' ').trim().split(/\s+/).forEach(d => { if (d.length >= 10) set.add(d.slice(-10)); });
  });
  const rooms = (crmCtx?.allRooms && crmCtx.allRooms.length) ? crmCtx.allRooms : STATIC_PROPERTIES;
  rooms.forEach(r => {
    String(r?.caretaker?.phone || r?.caretaker_phone || '').replace(/\D/g, ' ').trim().split(/\s+/).forEach(d => {
      if (d.length >= 10) set.add(d.slice(-10));
    });
  });
  return set;
}

function assertVerifiedPhonesInReply(replyText, crmCtx) {
  const matches = String(replyText || '').match(/(?:\+?91[\s-]*)?[6-9]\d{4}[\s-]?\d{5}\b/g) || [];
  if (matches.length === 0) return true;
  const whitelist = getVerifiedPhoneWhitelist(crmCtx);
  for (const raw of matches) {
    const d10 = raw.replace(/\D/g, '').slice(-10);
    if (d10.length === 10 && !whitelist.has(d10)) {
      console.warn(`🛡️ [Hallucination Blocked] Unverified phone "${raw}" detected in AI reply — falling back to verified desk.`);
      return false;
    }
  }
  return true;
}

function fixPropertySpecsInReply(replyText) {
  let out = String(replyText || '');
  if (!out) return '';
  // Guard against known BHK vs Beds confusions even if AI slips
  if (/\b(?:starlight|pent\s*house|gom-?501)\b/i.test(out)) {
    out = out.replace(/\b4\s*-?\s*bhk\b/gi, '3BHK (4 Beds)').replace(/\b4\s*(?:ac\s+)?bedrooms?\b/gi, '3 AC bedrooms (4 Beds)');
  }
  if (/\b(?:celebrity\s*garden|lul-?402)\b/i.test(out)) {
    out = out.replace(/\b5\s*-?\s*(?:bhk|bedrooms?)\b/gi, '4BHK (5 Beds)');
  }
  return out;
}

function pickAvailableAlternatives(category, location, reqCi, reqCo, crmCtx, excludeRoomIds = []) {
  const excl = new Set((excludeRoomIds || []).map(x => String(x || '').toLowerCase()));
  const pool = (crmCtx?.allRooms && crmCtx.allRooms.length > 0) ? crmCtx.allRooms : STATIC_PROPERTIES;
  const availPool = pool.filter(r => {
    if (excl.has(String(r.roomId || '').toLowerCase())) return false;
    const st = getRoomAvailabilityForRange(r.roomId, reqCi, reqCo, crmCtx);
    return st.available === true;
  });

  const filterByCat = (list, cat) => {
    if (cat === '1bhk') return list.filter(p => p.roomId === 'LUL-101');
    if (cat === '2bhk') return list.filter(p => p.roomId === 'VIL-103');
    if (cat === 'villa') return list.filter(p => p.roomId.startsWith('VIL-') || p.roomId === 'LUL-402');
    if (cat === 'flat') return list.filter(p => p.roomId.startsWith('GOM-') || p.roomId === 'Flat 402' || p.roomId === 'LUL-101');
    return list;
  };
  const filterByLoc = (list, loc) => {
    if (loc === 'indira') return list.filter(p => p.cluster === 'indira' || p.roomId === 'VIL-110');
    if (loc === 'madhavkunj') return list.filter(p => ['VIL-106', 'VIL-107', 'VIL-108'].includes(p.roomId));
    if (loc === 'vishesh') return list.filter(p => p.cluster === 'vishesh');
    if (loc === 'vikalp') return list.filter(p => p.cluster === 'vikalp');
    if (loc === 'lulu') return list.filter(p => p.cluster === 'lulu');
    if (loc === 'gomti') return list.filter(p => p.cluster === 'vikalp' || p.cluster === 'vishesh');
    return list;
  };

  let picks = filterByLoc(filterByCat(availPool, category), location);
  if (picks.length === 0 && (location === 'vikalp' || location === 'vishesh')) {
    // Same hub fallback: Gomti Nagar (Vishesh Khand <-> Vikalp Khand)
    picks = filterByLoc(availPool, location === 'vikalp' ? 'vishesh' : 'vikalp');
    if (picks.length === 0) picks = filterByLoc(availPool, 'gomti');
  }
  if (picks.length === 0 && category) {
    picks = filterByCat(availPool, category);
  }
  // If looking for 3BHK flats in Gomti Nagar and Vikalp Khand is full, prioritize Vishesh Khand 3 & Madhav Kunj 3BHK floors
  if (picks.length === 0) {
    picks = availPool.filter(p => (p.bedrooms || 3) >= 3);
  }
  if (picks.length === 0) picks = availPool;
  return picks.slice(0, 4);
}

function formatUnavailablePropertyReply({ targetProp = null, occStatus = null, requestedLoc = null, category = null, dateLabel = 'aaj', reqCi, reqCo, crmCtx, jiName = 'ji' }) {
  const alts = pickAvailableAlternatives(category, requestedLoc, reqCi, reqCo, crmCtx, targetProp ? [targetProp.roomId] : []);
  const altLines = alts.map(p => `- ${p.name} (${p.bedrooms || 3}BHK, ${p.beds || 3} Beds, ${p.area.split(',')[0]}) - ₹${Number(p.rent).toLocaleString('en-IN')}/night`);

  const nextStr = occStatus?.nextAvailableDate ? `${fmtShortDate(occStatus.nextAvailableDate)} (2:00 PM check-in)` : 'aage ki dates';
  let leadLine = '';
  if (targetProp) {
    const specTxt = `${targetProp.bedrooms ? targetProp.bedrooms + 'BHK' : targetProp.type}, ${targetProp.beds || 3} Beds`;
    leadLine = `Maaf kijiye ${jiName}, ${targetProp.name} (${targetProp.roomId} - ${specTxt}) ${dateLabel} ke liye available nahi hai — yeh ${nextStr} tak already booked hai.`;
  } else {
    const locName = requestedLoc === 'indira' ? 'Indira Nagar (Bhoothnath Market)' : (requestedLoc === 'vikalp' ? 'Vikalp Khand (Blossom Skyline)' : (requestedLoc === 'vishesh' ? 'Vishesh Khand 3' : (requestedLoc === 'madhavkunj' ? 'Madhav Kunj' : (requestedLoc === 'lulu' ? 'Lulu Mall side' : 'is location'))));
    leadLine = `Maaf kijiye ${jiName}, ${dateLabel} ke liye ${locName} ki sabhi matching properties abhi booked hain.`;
  }

  if (altLines.length > 0) {
    return `${leadLine}\n\n${dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1)} ke liye yeh options abhi available hain:\n${altLines.join('\n')}\n\nBatayein inme se kisi ki photos PDF bhejoon, ya ${targetProp ? 'kisi aur date ke liye check karna hai?' : 'date change karni hai?'}`;
  }
  return `${leadLine}\n\n${dateLabel} ke liye abhi sabhi properties full hain ji. Agar aap koi aur check-in date dekhna chahein toh date bata dein ya direct call karein: Mr. Firoz Khan (+91 82996 00709) / Mr. Shahanshah (+91 94500 55554).`;
}

function enforceLiveAvailabilityGuard(decision, userText, crmCtx, chat = {}) {
  if (!decision || typeof decision !== 'object') return decision;
  if (decision.reply) {
    decision.reply = fixPropertySpecsInReply(decision.reply);
  }
  if (!crmCtx) return decision;
  if (String(decision.action || '').startsWith('ask_') || decision.action === 'human_handover') {
    return decision;
  }

  const userLower = String(userText || '').toLowerCase();
  const replyText = String(decision.reply || '');
  const booking = crmCtx.primaryBooking || null;

  // Never interfere when an existing booked guest is simply asking about THEIR OWN confirmed property
  const isExistingGuestOwnBooking = Boolean(booking && decision.roomId && String(booking.room_id).toLowerCase() === String(decision.roomId).toLowerCase());
  const isAskingAvailabilityOrBook = /\b(availab|khali|mil\s*jayeg|mil\s*jaeg|mileg|book|reserve|block|advance|payment|pay|upi|qr|check[\s\-]?in|date|aaj|kal|today|tomorrow|weekend)\b/i.test(userLower)
    || /\b(availab|khali|mil\s*jayeg|mil\s*jaeg|book\s*(?:kar|kijiye|karein|confirm)|block\s*kar|advance\s*payment|token\s*amount|upi|qr\s*code)\b/i.test(replyText);

  if (isExistingGuestOwnBooking && !/\b(doosra|dusra|another|extend|available|khali)\b/i.test(userLower)) {
    return decision;
  }

  const req = parseStayDateRange(userText, crmCtx, chat);
  const { jiName } = getGuestAddressing(crmCtx, chat);
  const catPref = detectCategoryPreference(userText) || chat?.preferredCategory || null;
  const locPref = detectLocationPreference(userText) || null;
  const splitIntent = /\b(white\s*house|2\s*bhk|2bhk)\b/i.test(userLower) ? 'whitehouse' : (/\bpink\s*3\s*bhk\b/i.test(userLower) ? 'pink3' : null);

  if (!crmCtx.hasLiveCalendarData && isAskingAvailabilityOrBook) {
    decision.reply = `Ji ${jiName}, kripya apni exact check-in aur check-out date bata dein, hamari team live availability check karke turant confirm karegi (direct help: Mr. Firoz Khan +91 82996 00709).`;
    decision.action = 'none';
    decision.roomId = null;
    return decision;
  }

  if (!crmCtx.hasLiveCalendarData) return decision;

  const explicitUserProp = findPropertyMatch(userText);
  const ctxProp = explicitUserProp || (chat?.lastPropertyId ? STATIC_PROPERTIES.find(p => p.roomId === chat.lastPropertyId) : null);

  // 1. Check if guest is asking to book / pay / check availability for a specific property that IS OCCUPIED in [reqCi, reqCo)
  const wantsBookOrAvailDirect = /\b(availab|khali|mil\s*jayeg|mil\s*jaeg|mileg|book|reserve|block|payment|pay|upi|qr)\b/i.test(userLower);
  const bookedNegativePat = /\b(not\s*available|unavailable|already\s*booked|booked\s*hai|booked\s*rahegi|tak\s*booked|full\s*hai|occupied|blocked|available\s*nahi|available\s*nhi|khali\s*nahi|khali\s*nhi|nahi\s*hai|nhi\s*hai)\b/i;

  if (wantsBookOrAvailDirect && ctxProp && (!booking || String(booking.room_id).toLowerCase() !== String(ctxProp.roomId).toLowerCase())) {
    const st = getRoomAvailabilityForRange(ctxProp.roomId, req.checkIn, req.checkOut, crmCtx, { splitIntent });
    if (st.available === false) {
      const replyAdmitsBooked = bookedNegativePat.test(replyText) && !/\b(upi|qr\s*code|advance\s*payment|30%|50%|book\s*kar\s*det|block\s*kar\s*det)\b/i.test(replyText);
      if (!replyAdmitsBooked) {
        console.warn(`🛡️ [Availability Guard] Blocked false availability/booking for occupied room ${ctxProp.roomId} (${req.checkIn}..${req.checkOut})`);
        return {
          reply: formatUnavailablePropertyReply({
            targetProp: ctxProp,
            occStatus: st,
            requestedLoc: locPref || ctxProp.cluster,
            category: catPref,
            dateLabel: req.label,
            reqCi: req.checkIn,
            reqCo: req.checkOut,
            crmCtx,
            jiName
          }),
          action: 'none',
          roomId: null,
          availabilityBlocked: true,
          funnelMeta: { pendingIntent: 'reel_choose_property', leadStage: 'browsing' }
        };
      }
    }
  }

  // 2. Clause-level inspection: Catch ANY occupied property wrongly named alongside positive availability/booking text
  const positiveClaimPat = /\b(available|khali|mil\s*jayeg|mil\s*jaeg|mil\s*sakt|book\s*(?:kar|kijiye|karein|confirm)|block\s*kar|advance\s*payment|token\s*amount|upi|qr\s*code)\b/i;
  const clauses = replyText.split(/(?:[.!?\n]+|\b(?:par|lekin|but|however|instead|waise|iske\s+alawa)\b)/i).map(c => c.trim()).filter(Boolean);
  let violatedProp = null;
  let violatedStatus = null;
  for (const clause of clauses) {
    if (!positiveClaimPat.test(clause) || bookedNegativePat.test(clause)) continue;
    const mentionedProps = findAllPropertyMatches(clause);
    for (const mp of mentionedProps) {
      if (booking && String(booking.room_id).toLowerCase() === String(mp.roomId).toLowerCase()) continue;
      const st = getRoomAvailabilityForRange(mp.roomId, req.checkIn, req.checkOut, crmCtx, { splitIntent });
      if (st.available === false) {
        violatedProp = mp;
        violatedStatus = st;
        break;
      }
    }
    if (violatedProp) break;
  }

  // Also catch cluster false-availability like "Vikalp Khand me 3BHK flats mil jayenge" when ALL Vikalp Khand flats are occupied!
  if (!violatedProp && positiveClaimPat.test(replyText) && !bookedNegativePat.test(replyText)) {
    const mentionsVikalpInPos = clauses.some(c => positiveClaimPat.test(c) && !bookedNegativePat.test(c) && /\b(vikalp\s*khand|blossom\s*skyline)\b/i.test(c));
    if (mentionsVikalpInPos) {
      const vikalpPool = (crmCtx.allRooms || []).filter(r => r.cluster === 'vikalp');
      const vikalpFree = vikalpPool.some(r => getRoomAvailabilityForRange(r.roomId, req.checkIn, req.checkOut, crmCtx).available === true);
      if (!vikalpFree) {
        console.warn(`🛡️ [Availability Guard] Blocked false Vikalp Khand cluster availability for ${req.checkIn}..${req.checkOut}`);
        return {
          reply: formatUnavailablePropertyReply({
            targetProp: null,
            occStatus: null,
            requestedLoc: 'vikalp',
            category: catPref || 'flat',
            dateLabel: req.label,
            reqCi: req.checkIn,
            reqCo: req.checkOut,
            crmCtx,
            jiName
          }),
          action: 'none',
          roomId: null,
          availabilityBlocked: true,
          funnelMeta: { pendingIntent: 'reel_choose_property', leadStage: 'browsing' }
        };
      }
    }
  }

  if (violatedProp) {
    console.warn(`🛡️ [Availability Guard] Replaced reply falsely claiming booked room ${violatedProp.roomId} is available (${req.checkIn}..${req.checkOut})`);
    return {
      reply: formatUnavailablePropertyReply({
        targetProp: explicitUserProp || violatedProp,
        occStatus: violatedStatus,
        requestedLoc: locPref || (explicitUserProp || violatedProp).cluster,
        category: catPref,
        dateLabel: req.label,
        reqCi: req.checkIn,
        reqCo: req.checkOut,
        crmCtx,
        jiName
      }),
      action: 'none',
      roomId: null,
      availabilityBlocked: true,
      funnelMeta: { pendingIntent: 'reel_choose_property', leadStage: 'browsing' }
    };
  }

  return decision;
}

function resolveVerifiedCaretakerReply(userText, crmCtx, chat) {
  const lower = String(userText || '').toLowerCase().trim();
  const cfg = (typeof loadPersistentConfig === 'function') ? (loadPersistentConfig() || {}) : {};
  const saved = cfg?.cluster_caretakers || {};
  const booking = crmCtx?.primaryBooking || crmCtx?.pastBooking || null;
  const guestFirst = booking?.guest_name ? booking.guest_name.split(/\s+/)[0] : '';
  const jiOpen = guestFirst ? `Ji ${guestFirst} ji` : 'Ji bilkul';

  // 0a. If guest says a caretaker is NOT picking up ("Aniket phone nahi utha raha"), escalate immediately to Owners (NEVER echo Praveen's bot number)
  const mentionsStaffName = /\b(sarvan|sarwan|shrwan|shravan|aniket|arman|shuaib|shoaib|kanchan)\b/.test(lower);
  const notPickingUp = /\b(nahi\s*utha|nhi\s*utha|to\s*uthao|uthao|not\s*(pick|ans|reach|connect)|busy|switch\s*off|kisko\s*call|unreachable|missed\s*call)\b/.test(lower);
  if (mentionsStaffName && notPickingUp) {
    return {
      reply: `Maaf kijiye ${guestFirst ? guestFirst + ' ji' : 'ji'}, agar caretaker call nahi utha pa rahe hain toh aap abhi in numbers par call kar lijiye, turant help mil jayegi:\nMr. Firoz Khan: +91 82996 00709\nMr. Shahanshah: +91 94500 55554`,
      action: 'human_handover',
      roomId: booking?.room_id || null,
      funnelMeta: { leadStage: 'follow_up_needed' }
    };
  }

  // 0b. Unanswered Call on Praveen's WhatsApp Business line -> Share ONLY Firoz & Shahanshah
  const mentionsCallPickIssue =
    /\b(phone|call|fon)\b/.test(lower) &&
    /\b(uthao|utha|pick|receive|answer|attend|missed|uthaya|uthaye|uthate|uthaiye|connect|lag)\b/.test(lower) &&
    !mentionsStaffName;
  if (mentionsCallPickIssue) {
    const recentHist = Array.isArray(chat?.history) ? chat.history.slice(-4).map(h => h.text || '').join(' ') : '';
    const alreadyGaveFiroz = recentHist.includes('82996') || /\b(firoz|firoj)\b/i.test(lower);
    return {
      reply: alreadyGaveFiroz
        ? `Maaf kijiye ${guestFirst ? guestFirst + ' ji' : 'ji'}, agar Firoz ji se connect nahi ho paya toh aap Mr. Shahanshah ji (+91 94500 55554) ko call kar lijiye, woh abhi dekh lenge.`
        : `Maaf kijiye ${guestFirst ? guestFirst + ' ji' : 'ji'}, call abhi uth nahi payi. Urgent help ke liye aap direct in numbers par baat kar sakte hain:\nMr. Firoz Khan: +91 82996 00709\nMr. Shahanshah: +91 94500 55554`,
      action: 'human_handover',
      roomId: booking?.room_id || null,
      funnelMeta: { leadStage: 'follow_up_needed' }
    };
  }

  // 1. Direct Caretaker / Staff Name Match (e.g. "Sarvan ka no share kijiye", "Aniket ka number do")
  const asksNumberOrDirectStaff = mentionsStaffName && (/\b(no\.?|number|num|phone|call|contact|share|bhej|do|de|bata|kijiye|dijiye|caretaker)\b/.test(lower) || lower.split(/\s+/).length <= 3);
  if (asksNumberOrDirectStaff) {
    if (/\b(sarvan|sarwan|shrwan|shravan)\b/.test(lower)) {
      const p10 = (saved.sarvan || '8858034382').replace(/\D/g, '').slice(-10);
      return {
        reply: `${jiOpen}, Sarvan / Shrwan ji (Madhav Kunj, Golf City, The Luxe Haven & Celebrity Garden) ka number yeh hai: +91 ${p10}. Check-in ya kisi bhi help ke liye inhe call kar sakte hain.`,
        action: 'none',
        roomId: booking?.room_id || null,
        funnelMeta: { pendingIntent: null }
      };
    }
    if (/\b(aniket)\b/.test(lower)) {
      const p10 = (saved.aniket || '9214246820').replace(/\D/g, '').slice(-10);
      return {
        reply: `${jiOpen}, Aniket ji (Vishesh Khand 3 - Pink House, Green House, Yellow House & Gomti Grand Villa) ka number yeh hai: +91 ${p10}.`,
        action: 'none',
        roomId: 'VIL-103',
        funnelMeta: { pendingIntent: null }
      };
    }
    if (/\b(arman)\b/.test(lower)) {
      const p10 = (saved.arman || '8467080284').replace(/\D/g, '').slice(-10);
      return {
        reply: `${jiOpen}, Arman Commandar ji (Chinhat / Vikalp Khand / Blossom Skyline) ka number yeh hai: +91 ${p10}.`,
        action: 'none',
        roomId: null,
        funnelMeta: { pendingIntent: null }
      };
    }
    if (/\b(shuaib|shoaib)\b/.test(lower)) {
      const p10 = (saved.shuaib || '8957725081').replace(/\D/g, '').slice(-10);
      return {
        reply: `${jiOpen}, Shuaib ji (Chinhat / Vikalp Khand / Blossom Skyline) ka number yeh hai: +91 ${p10}.`,
        action: 'none',
        roomId: null,
        funnelMeta: { pendingIntent: null }
      };
    }
    if (/\b(kanchan)\b/.test(lower)) {
      const k1 = (saved.kanchan || '7398004157').replace(/\D/g, '').slice(-10);
      const k2 = (saved.kanchan_alt || '7307298408').replace(/\D/g, '').slice(-10);
      return {
        reply: `${jiOpen}, Kanchan ji (Royal White House) ka number yeh hai: +91 ${k1} / +91 ${k2}.`,
        action: 'none',
        roomId: 'VIL-102',
        funnelMeta: { pendingIntent: null }
      };
    }
  }

  const asksCaretaker = /\b(caretaker|care\s*taker|caretkr|guard|chabi|keeper)\b/.test(lower) ||
    ((lower.includes('staff') || lower.includes('bhaiya') || lower.includes('key') || /\bno\.?\b|number/.test(lower)) && (chat?.pendingIntent === 'ask_caretaker_property' || /\b(vishesh\s*khand|visheshkhand|chinhat|vikalp\s*khand|blossom|madhav\s*kunj|madhavkunj|lulu|golf\s*city|white\s*house|grand\s*villa|celebrity)\b/.test(lower)));
  if (!asksCaretaker && chat?.pendingIntent !== 'ask_caretaker_property') return null;

  const explicitProp = findPropertyMatch(userText);
  const alsoWantsMap = /\b(location|loc|map|maps|pin|direction|directions|address)\b/.test(lower);

  // 1B. Specific property match first
  if (explicitProp) {
    const live = (crmCtx?.allRooms || STATIC_PROPERTIES).find(r => r.roomId === explicitProp.roomId) || explicitProp;
    const rawPhone = String(live.caretaker?.phone || '9194109911').split('/').map(p => {
      const d = p.replace(/\D/g, '');
      return d.length === 10 ? `+91 ${d}` : p.trim();
    }).join(' / ');
    return {
      reply: `${jiOpen}, ${live.name} (${live.roomId}) ke caretaker ${live.caretaker?.name || 'Staff'} hain - ${rawPhone}.${alsoWantsMap ? '\nSaath me Google Maps location bhi bhej raha hoon.' : '\nCheck-in, keys ya kisi bhi help ke liye inhe direct call kar sakte hain.'}`,
      action: alsoWantsMap ? 'send_location' : 'none',
      roomId: live.roomId,
      funnelMeta: { pendingIntent: null }
    };
  }

  // 2. Cluster match
  if (/\b(vishesh\s*khand|visheshkhand|gomti\s*grand)\b/.test(lower)) {
    const aniketPhone = saved.aniket || '9214246820';
    return {
      reply: `${jiOpen}, Vishesh Khand 3 (The Pink House, Green House, Yellow House) aur Gomti Grand Villa ke caretaker Aniket ji hain: +91 ${aniketPhone.replace(/\D/g, '').slice(-10)}. Check-in ya kisi bhi help ke liye direct call kar sakte hain.`,
      action: 'none',
      roomId: 'VIL-103',
      funnelMeta: { pendingIntent: null }
    };
  }
  if (/\b(chinhat|vikalp\s*khand|vikalp|blossom)\b/.test(lower)) {
    const armanPhone = saved.arman || '8467080284';
    const shuaibPhone = saved.shuaib || '8957725081';
    return {
      reply: `${jiOpen}, Chinhat / Vikalp Khand (Blossom Skyline flats) ke caretakers:\nArman Commandar: +91 ${armanPhone.replace(/\D/g, '').slice(-10)}\nShuaib: +91 ${shuaibPhone.replace(/\D/g, '').slice(-10)}\nCheck-in ya flat help ke liye inhe call kar sakte hain.`,
      action: 'none',
      roomId: null,
      funnelMeta: { pendingIntent: null }
    };
  }
  if (/\b(madhav\s*kunj|madhavkunj|lulu|golf\s*city|medanta|ekana|celebrity)\b/.test(lower)) {
    const sarvanPhone = saved.sarvan || '8858034382';
    return {
      reply: `${jiOpen}, Madhav Kunj / Lulu Mall / Golf City side properties ke caretaker Shrwan / Sarvan ji hain: +91 ${sarvanPhone.replace(/\D/g, '').slice(-10)}. Kisi bhi check-in ya support ke liye seedhe inhe call kar sakte hain.`,
      action: 'none',
      roomId: null,
      funnelMeta: { pendingIntent: null }
    };
  }
  if (/\b(royal\s*white|omaxe|vil-102)\b/.test(lower)) {
    const k1 = saved.kanchan || '7398004157';
    const k2 = saved.kanchan_alt || '7307298408';
    return {
      reply: `${jiOpen}, Royal White House (VIL-102) ke caretaker Kanchan ji hain: +91 ${k1.replace(/\D/g, '').slice(-10)} / +91 ${k2.replace(/\D/g, '').slice(-10)}.${alsoWantsMap ? ' Saath me Google Maps pin bhi bhej raha hoon.' : ''}`,
      action: alsoWantsMap ? 'send_location' : 'none',
      roomId: 'VIL-102',
      funnelMeta: { pendingIntent: null }
    };
  }

  return null;
}

function hasExplicitHospitalityIntent(text = '') {
  const lower = String(text || '').toLowerCase().trim();
  if (!lower) return false;
  if (findPropertyMatch(text)) return true;
  if (detectCategoryPreference(text) || detectLocationPreference(text)) return true;
  const textWithoutTimeGreet = text.replace(/\bgood\s*(morning|afternoon|evening|night)\b/gi, '').trim();
  if (extractDateFromText(textWithoutTimeGreet) || extractTimeFromText(textWithoutTimeGreet)) return true;
  return /\b(pdf|photo|photos|pic|pics|picture|brochure|catalogue|catalog|location|loc|map|maps|pin|direction|directions|address|rasta|route|wifi|wi-fi|password|internet|caretaker|care\s*taker|guard|chabi|keeper|price|rate|rent|cost|charge|charges|kitna|kitne|budget|discount|book|booking|reserve|reschedule|visit|site\s*visit|availab|khali|room|rooms|stay|flats?|villas?|bhk|check[\s\-]?in|check[\s\-]?out|balance|due|pending|payment|paid|bill|invoice|gst|refund|complaint|cancel|cancellation|aadhaar|aadhar|couple|kitchen|cooking|parking|owner|firoz|shahanshah|praveen|manager|human|agent|number|phone|call)\b/i.test(lower);
}

function extractCleanGuestFirst(rawName) {
  const parts = String(rawName || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  if (parts[0].replace(/[^A-Za-z]/g, '').length <= 1) {
    if (parts[1] && parts[1].replace(/[^A-Za-z]/g, '').length >= 2) return parts[1];
    return '';
  }
  return parts[0];
}

function hasAddressedGuestByNameRecently(chat, firstName, lookbackMsgs = 3, windowMs = 2 * 3600 * 1000) {
  const first = String(firstName || '').trim();
  if (!first || first.length < 2) return false;
  const hist = Array.isArray(chat?.history) ? chat.history : [];
  const now = Date.now();
  const esc = first.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
  const rx = new RegExp(`\\b${esc}\\b`, 'i');
  let botChecked = 0;
  for (let i = hist.length - 1; i >= 0 && botChecked < lookbackMsgs; i--) {
    const h = hist[i];
    if (!h?.fromMe) continue;
    const ts = h.time ? new Date(h.time).getTime() : 0;
    if (ts && (now - ts) > windowMs) break;
    botChecked++;
    if (rx.test(String(h.text || ''))) return true;
  }
  return false;
}

function stripRedundantRepeatedGuestName(replyText, guestFirstName, allowName) {
  let out = String(replyText || '');
  if (!out || allowName || !guestFirstName || guestFirstName.length < 2) return out;
  const esc = guestFirstName.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
  out = out
    .replace(new RegExp(`^(Namaste|Hi|Hello|Ji|Haanji|Bilkul|Zaroor|Theek hai|Dhanyava?ad|Shukriya|Most welcome)\\s+${esc}(?:\\s+ji)?([,!.]?)\\s*`, 'i'), '$1$2 ')
    .replace(new RegExp(`\\b(?:Ji|Haanji)\\s+${esc}(?:\\s+ji)?\\b`, 'gi'), 'Ji')
    .replace(new RegExp(`\\b${esc}\\s+ji\\b`, 'gi'), 'ji')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,!.?])/g, '$1')
    .trim();
  return out;
}

function getGuestAddressing(crmCtx, chat) {
  const booking = crmCtx?.primaryBooking || null;
  const past = crmCtx?.pastBooking || null;
  const rawProfileName = chat?.inquiryProfile?.guestName || '';
  const profileName = isPlausibleHumanName(rawProfileName) ? rawProfileName : '';
  const chatSafeName = (chat?.name && isPlausibleHumanName(chat.name)) ? String(chat.name) : '';
  const rawFirst = extractCleanGuestFirst(booking?.guest_name)
    || extractCleanGuestFirst(profileName)
    || extractCleanGuestFirst(past?.guest_name)
    || extractCleanGuestFirst(chatSafeName)
    || '';
  const useName = Boolean(rawFirst) && !hasAddressedGuestByNameRecently(chat, rawFirst, 3, 2 * 3600 * 1000);
  const first = useName ? rawFirst : '';
  return {
    booking,
    past,
    first,
    rawFirst,
    useName,
    jiName: first ? `${first} ji` : 'ji',
    jiOpen: first ? `Ji ${first}` : 'Ji',
    haanjiOpen: first ? `Haanji ${first},` : 'Haanji,'
  };
}

// Detects whether a guest message is written in English rather than Hindi/Hinglish (treats honorifics like "ji" as language-neutral)
function isLikelyEnglishGuestMsg(rawText) {
  const txt = String(rawText || '').trim();
  if (!txt) return false;
  if (/[\u0900-\u097F]/.test(txt)) return false;
  const clean = txt.toLowerCase().replace(/[^\p{L}\p{N}\s']/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return false;
  // Treat bare global greetings/acks ("hi", "hello", "hey", "ok", "thanks") as Hinglish-default so replies stay natural Hinglish
  if (/^(?:hi+|hii+|hello+|hlo+|he+y+|gm|ok+|okay+|thanks?|thank\s*you)(?:\s+ji)?$/i.test(clean)) return false;
  const hasHinglishCue = /\b(kya|hai|hain|kaise|kaisa|kaisi|ho|h|bhej|bhejo|bhejiye|chahiye|chahte|aap|aapka|aapki|apna|apni|apne|nahi|nhi|haan|han|haanji|hanji|karo|karna|karoon|karu|batayein|batao|batana|bata|kab|kaha|kahan|kidhar|kitna|kitne|kaun|kon|kisi|kuch|koi|shukriya|dhanyawad|dhanyavad|namaste|namaskar|assalam|aslam|salam|bhai|bhaiya|yaar|accha|achha|acha|thik|theek|thk|samajh|chalta|chalte|badhiya|badiya|abhi|bilkul|zaroor|zaroori|matlab|liye|me|mein|par|pe|se|ko|ka|ki|ke|wala|wali|wale)\b/i.test(clean);
  if (hasHinglishCue) return false;
  return /[a-z]/i.test(clean);
}

// Handles natural everyday conversation (thanks, greetings, how are you, presence checks, acks, compliments, goodbyes, apologies)
function resolveGeneralConversationReply(userText, crmCtx = null, chat = {}, { preGeminiOnly = false } = {}) {
  const raw = String(userText || '').trim();
  if (!raw) return null;
  const lower = raw.toLowerCase().replace(/\s+/g, ' ').trim();
  const clean = lower.replace(/[^\p{L}\p{N}\s?]/gu, ' ').replace(/\s+/g, ' ').trim();
  const wordCount = clean ? clean.split(/\s+/).length : 0;
  const isEng = isLikelyEnglishGuestMsg(raw);
  const { booking, first, jiName, jiOpen } = getGuestAddressing(crmCtx, chat);
  const lastProp = chat?.lastPropertyId
    ? STATIC_PROPERTIES.find(p => p.roomId.toLowerCase() === String(chat.lastPropertyId).toLowerCase())
    : null;
  const ctxProp = booking?.property || lastProp || null;
  const ctxPropName = ctxProp?.name || booking?.room_id || '';
  const pendingPropAsk = ['ask_pdf_property', 'ask_location_property', 'ask_caretaker_property', 'ask_wifi_property', 'ask_visit_property'].includes(chat?.pendingIntent || '');

  // If guest wrote a specific hospitality/property request alongside chat, let the AI/property handlers handle it
  // (ignore host names used purely as polite salutations like "Ok Praveen ji" / "Thanks Firoz bhai")
  const textForIntentCheck = raw.replace(/\b(?:praveen|firoz|shahanshah)(?:\s+(?:ji|bhai|sir))?\b/gi, ' ').replace(/\s+/g, ' ').trim();
  if (textForIntentCheck && hasExplicitHospitalityIntent(textForIntentCheck)) return null;

  // 1. Gratitude / Thanks
  const isPureThanks =
    (!raw.includes('?') && wordCount <= 8 && /\b(thank\s*you|thanks|thankyou|thank\s*u|thnx+|thx+|tysm|tyvm|shukriya|dhanyawad|dhanyavad|appreciated|appreciate\s+it)\b/i.test(clean)) ||
    /^[🙏🤝👍👌❤️💕]+$/.test(raw);
  if (isPureThanks) {
    const propMention = ctxPropName ? ` ${ctxPropName} me` : '';
    const reply = isEng
      ? (booking
          ? `Most welcome ${jiName}, let us know if you need anything else during your stay.`
          : `Most welcome ${jiName}, feel free to message anytime if you need help with stays or bookings.`)
      : (booking
          ? `Most welcome ${jiName},${propMention} koi bhi help chahiye ho toh message kar dijiyega.`
          : `Most welcome ${jiName}, stay ya booking ke liye jab bhi help chahiye ho toh message kar dijiyega.`);
    return {
      reply,
      action: 'none',
      roomId: ctxProp?.roomId || null,
      funnelMeta: { pendingIntent: null }
    };
  }

  // 2. Presence / "Where did you go?" pings
  const isPresencePing =
    /\b(kaha|kahan|kidhar)\s+(chale\s+ja(?:te|ti)?|chale\s+gaye|gaye|rehte|reh\s+gaye|ho\s+aap|gaya)\b/i.test(clean) ||
    /^(?:are\s+you\s+there|u\s+there|koi\s+hai|reply(?:\s+do|\s+karo|\s+plz|\s+please)?|sun\s+rahe\s+ho|busy\s+ho(?:\s+kya)?|hello\?+|bolo(?:\s+bhai|\s+ji)?|wake\s+up)\?*$/i.test(clean);
  if (isPresencePing) {
    return {
      reply: isEng
        ? `Yes ${jiName}, I'm right here! How can I help you?`
        : `${first ? `Haanji ${jiName}` : 'Haanji'}, yahin hoon ji, thoda busy tha. Batayein kya help karoon?`,
      action: 'none',
      roomId: ctxProp?.roomId || null
    };
  }

  // 3. Goodbyes & Good Night
  const isGoodNight = !raw.includes('?') && wordCount <= 5 && /\b(good\s*night|gn|gud\s*nyt|shubh\s*ratri)\b/i.test(clean);
  if (isGoodNight) {
    return {
      reply: isEng
        ? `Good night ${jiName}, rest well and message anytime if you need anything.`
        : `Good night ${jiName}, koi zaroorat ho toh message kar dijiyega.`,
      action: 'none',
      roomId: ctxProp?.roomId || null,
      funnelMeta: { pendingIntent: null }
    };
  }
  const isGoodbye = !raw.includes('?') && wordCount <= 7 && /\b(bye+|bye\s*bye|see\s+(?:you|u)|talk\s+(?:to\s+you\s+)?later|ttyl|take\s+care|chalta\s+hoon|chalte\s+hain)\b/i.test(clean);
  if (isGoodbye) {
    return {
      reply: isEng
        ? `Take care ${jiName}, message anytime if you need anything.`
        : `Ji bilkul ${jiName}, jab bhi zaroorat ho message kar dijiyega. Take care.`,
      action: 'none',
      roomId: ctxProp?.roomId || null,
      funnelMeta: { pendingIntent: null }
    };
  }

  // 4. How are you / Identity
  const isHowAreYou = wordCount <= 8 && /\b(how\s+(?:are|r)\s+(?:you|u)|how\s+(?:you|u)\s+doing|hru|kaise\s+(?:ho|hain)|kya\s+(?:haal|hal)|sab\s+badhiya|aur\s+batao|what'?s\s+up|wassup)\b/i.test(clean);
  if (isHowAreYou) {
    return {
      reply: isEng
        ? `I'm doing great ${jiName}, thank you! How can I help you today?`
        : `Main bilkul badhiya hoon ${jiName}, aap batayein kaise hain? Koi stay ya booking dekh rahe hain kya?`,
      action: 'none',
      roomId: ctxProp?.roomId || null
    };
  }
  const isWhoAreYou = wordCount <= 8 && /\b(who\s+(?:are|r)\s+(?:you|u)|aap\s+kaun|kaun\s+(?:bol\s+raha|hai)|bot\s+ho\s+kya|kya\s+kaam\s+karte\s+ho)\b/i.test(clean);
  if (isWhoAreYou) {
    return {
      reply: isEng
        ? `Hi ${jiName}, this is The Unique Haven Homes, Lucknow. How can I assist you with your stay or booking?`
        : `Namaste ${jiName}, The Unique Haven Homes, Lucknow se baat ho rahi hai. Batayein aapko stay, photos ya booking ke baare me kya help chahiye?`,
      action: 'none',
      roomId: ctxProp?.roomId || null
    };
  }

  // 5. Bare / Time-of-day Greetings (keep natural, concise, no robotic booking summary or IVR menu dumps)
  const isBareGreeting =
    !pendingPropAsk &&
    wordCount <= 6 &&
    /^(?:(?:ji|haan|han)\s+)?(?:ji|haan|han|hi+|hy+|hlo|hello+|he+y+|namaste|namaskar|नमस्ते|जी|हां|good\s*(?:morning|afternoon|evening)|gm|assalam(?:u\s*alaikum)?|aslam\s*alaikum|walaikum\s*assalam|salam|radhe\s*radhe|jai\s*shri\s*ram|ram\s*ram|sat\s*sri\s*akal|har\s*har\s*mahadev)(?:\s+(?:ji|sir|ma'?am|bro|bhai|everyone|all))*\?*$/i.test(clean);
  if (isBareGreeting) {
    if (/assalam|aslam|salam/.test(clean)) {
      return {
        reply: booking
          ? `Walaikum Assalam ${jiName}, batayein kaise help kar sakta hoon?`
          : `Walaikum Assalam ${jiName}, The Unique Haven Homes, Lucknow me aapka swagat hai. Batayein kaise help karoon?`,
        action: 'none',
        roomId: booking?.room_id || null
      };
    }
    const timeGreet = /good\s*morning|^gm\b/.test(clean)
      ? 'Good morning'
      : (/good\s*afternoon/.test(clean)
          ? 'Good afternoon'
          : (/good\s*evening/.test(clean) ? 'Good evening' : (isEng ? 'Hi' : 'Namaste')));
    if (booking) {
      return {
        reply: isEng
          ? `${timeGreet} ${jiName}, how can I help you?`
          : `${timeGreet} ${jiName}, batayein kaise help karoon?`,
        action: 'none',
        roomId: booking.room_id
      };
    }
    return {
      reply: isEng
        ? `${timeGreet} ${jiName}, thanks for messaging The Unique Haven Homes, Lucknow. How can I help you today?`
        : `${timeGreet} ${jiName}, The Unique Haven Homes Lucknow se baat ho rahi hai. Batayein stay ya booking me kya help karoon?`,
      action: 'none',
      roomId: null
    };
  }

  // 6. Bare Acknowledgements ("ok", "ok Praveen ji", "got it", "noted")
  const isBareAck =
    !pendingPropAsk &&
    !raw.includes('?') &&
    wordCount <= 5 &&
    /^(?:ok+|okay+|kk|k|hmm+|hm+|aha+|achha|acha|accha|thik(?:\s*hai)?|theek(?:\s*hai)?|thk(?:\s*hai)?|samajh\s*gaya|got\s*it|noted|sure|alright|fine|done|np|no\s*problem|no\s*worries|koi\s*baat\s*nahi|welcome|you'?re\s*welcome|my\s*pleasure)(?:\s+[a-z\u0900-\u097F]+)?(?:\s+(?:ji|bro|bhai|sir))*\s*$/i.test(clean);
  if (isBareAck) {
    return {
      reply: isEng
        ? `Sure ${jiName}, let us know anytime if you need anything!`
        : (ctxPropName
            ? `Ji bilkul ${jiName}, ${ctxPropName} ya kisi aur cheez ke baare me kuch poochna ho toh message kar dijiyega.`
            : `Ji bilkul ${jiName}, jab bhi koi details ya booking help chahiye ho toh message kar dena.`),
      action: 'none',
      roomId: ctxProp?.roomId || null
    };
  }

  // 7. Compliments & Apologies
  const isCompliment = !raw.includes('?') && wordCount <= 6 && /^(?:(?:it(?:'?s|\s+is)|that(?:'?s|\s+was)|very|so|really|bahut|bohot|looking|looks|sounds)\s+)*(?:nice|great|awesome|amazing|superb?|good|mast|badhiya|shandar|wonderful|fantastic|loved\s+it|cool|perfect|helpful)(?:\s+(?:ji|bro|bhai|sir|place|service))*$/i.test(clean);
  if (isCompliment) {
    return {
      reply: isEng
        ? `Thank you so much ${jiName}! Glad to hear that. Let us know anytime if you need anything.`
        : `Shukriya ${jiName}, sun kar accha laga. Jab bhi photos ya booking dates check karni hon bas message kar dijiyega.`,
      action: 'none',
      roomId: ctxProp?.roomId || null
    };
  }
  const isSorry = wordCount <= 8 && /\b(sorry|sry|my\s*bad|by\s*mistake|galti\s*se|wrong\s*message|oops)\b/i.test(clean);
  if (isSorry) {
    return {
      reply: isEng
        ? `No worries at all ${jiName}, let me know if I can help with anything.`
        : `Arrey koi baat nahi ${jiName}, tension mat lijiye. Batayein agar kisi cheez me help chahiye ho.`,
      action: 'none',
      roomId: ctxProp?.roomId || null
    };
  }

  if (preGeminiOnly) return null;

  if (!clean && raw.length <= 12) {
    return {
      reply: `Ji ${jiName}, batayein kya help kar sakta hoon - stay booking, photos, location ya caretaker support?`,
      action: 'none',
      roomId: ctxProp?.roomId || null
    };
  }

  return null;
}

// ─── 🧠 THE UNIQUE HAVEN HOMES HUMAN-STYLE CONCIERGE (GEMINI + SMART FALLBACK) ───
async function generateTuhhConciergeDecision(userText, chatHistory = [], crmCtx = null, chat = {}, opts = {}) {
  const lowerTrim = String(userText || '').toLowerCase().trim();
  const booking = crmCtx?.primaryBooking || null;

  // LATE_CHECKOUT_RULE + EXTENSION_RULE (owner 2027-01-01): deterministic, Gemini bypass
  const isLateCheckoutAsk = /(late\s*check\s*-?\s*out|check\s*-?\s*out.*(late|der|extend|badh)|der se (check|nikal|khali)|11:30 ke baad|12 baje tak ruk|1 baje tak ruk|2 baje tak ruk)/i.test(lowerTrim);
  const isExtendAsk = /(extend|extension|ek din aur|1 din aur|aur rukna|stay badh|booking badh|checkout badh)/i.test(lowerTrim) && !isLateCheckoutAsk;
  if (isLateCheckoutAsk) {
    return { reply: `Ji, late check-out allow nahi hai. Check-out 11:00 AM hai, zyada se zyada 11:30 AM tak hi ruk sakte hain.\n\nUsse late rukne ke liye please pehle inse baat kar lein, late check-out ka charge wahi batayenge:\nMr. Firoz: +91 82996 00709\nMr. Shahanshah: +91 94500 55554`,
      action:'none', roomId: booking?.room_id || chat?.lastPropertyId || null, engine:'late_checkout_rule' };
  }
  if (isExtendAsk) {
    const pool = crmCtx?.allRooms || [];
    const curRoomId = booking?.room_id || chat?.lastPropertyId || null;
    const fromDate = booking?.checkout || crmCtx?.todayStr;
    const toDate = fromDate ? addDaysIsoSafe(fromDate, 1) : null;
    let curAvail = null;
    if (curRoomId && fromDate && crmCtx?.hasLiveCalendarData) {
      curAvail = getRoomAvailabilityForRange(curRoomId, fromDate, toDate, crmCtx).available;
    }
    if (curAvail === false) {
      const khali = pool.filter(r => r.roomId !== curRoomId && getRoomAvailabilityForRange(r.roomId, fromDate, toDate, crmCtx).available === true).slice(0,5);
      const lines = khali.map((r,i)=>`${i+1}. ${r.name} (${r.bedrooms||3}BHK, ${r.area||'Lucknow'}) - ₹${r.rent}/night`);
      return { reply: `Ji, aapki property us din already booked hai, isliye wahi extend nahi ho payegi.\n\n${lines.length ? 'Us din ye properties khali hain:\n'+lines.join('\n')+'\n\n' : ''}Booking ke liye please Mr. Firoz se sampark karein: +91 82996 00709`,
        action:'none', roomId: curRoomId, engine:'extension_rule' };
    }
    return { reply: `Ji, extension ke liye please Mr. Firoz se sampark karein: +91 82996 00709\nWahi availability aur charge confirm karke booking extend kar denge.`,
      action:'none', roomId: curRoomId, engine:'extension_rule' };
  }

  // Fast deterministic PDF/location: no Gemini wait
  if (isPropertyPdfOrMapRequest(userText, chat)) {
    const pool = crmCtx?.allRooms || STATIC_PROPERTIES;
    const prop = findPropertyMatch(userText, pool) || pool.find(x=>x.roomId===chat?.lastPropertyId) || pool.find(x=>x.roomId===booking?.room_id);
    if (prop) {
      const wantsPdf=/\b(pdf|photo|photos|pic|brochure|catalog)/i.test(lowerTrim);
      const wantsLoc=/\b(location|map|pin|direction|address|rasta)/i.test(lowerTrim);
      return { reply: wantsPdf&&wantsLoc?`Ji, ${prop.name} ki PDF aur location bhej raha hoon.`:(wantsLoc?`Ji, ${prop.name} ki location bhej raha hoon.`:`Ji, ${prop.name} ki PDF bhej raha hoon.`),
        action: wantsPdf&&wantsLoc?'send_pdf_and_location':(wantsLoc?'send_location':'send_pdf'), roomId: prop.roomId, engine:'fast_media' };
    }
  }
  // Step 0A: Inquiry onboarding & returning-guest lookup + Manager/Owner silent alert
  const onboardingDirect = await handleInquiryOnboardingTurn(userText, crmCtx, chat, opts);
  if (onboardingDirect) {
    if (onboardingDirect.reply) onboardingDirect.reply = sanitizeGuestReplyText(onboardingDirect.reply);
    return onboardingDirect;
  }

  // Guard 0: Fast natural reply for pure greetings, thanks, acknowledgements, presence checks & casual closes
  const fastGeneral = resolveGeneralConversationReply(userText, crmCtx, chat, { preGeminiOnly: true });
  if (fastGeneral) {
    return applyInquiryOnboardingIfNeeded(fastGeneral, userText, crmCtx, chat, opts);
  }

  // Guard 1: Standalone "2 BHK / 2BHK" query -> Whitehouse 2 BHK (VIL-103 3rd Floor in Vishesh Khand 3)
  if (/\b(2\s*bhk|2bhk|two\s*bhk)\b/i.test(lowerTrim) && !/\b(3\s*bhk|4\s*bhk|1\s*bhk)\b/i.test(lowerTrim)) {
    const req2 = parseStayDateRange(userText, crmCtx, chat);
    const st2 = crmCtx ? getRoomAvailabilityForRange('VIL-103', req2.checkIn, req2.checkOut, crmCtx, { splitIntent: 'whitehouse' }) : { available: null };
    const availNote = st2.available === false
      ? `Abhi ${req2.label} ke liye Whitehouse 2 BHK booked hai (next available ${fmtShortDate(st2.nextAvailableDate)}), kisi aur date ya 3BHK option ke liye batayein.`
      : (st2.available === true
          ? `Whitehouse 2 BHK ${req2.label} ke liye available hai! Batayein iski photos PDF bhejoon ya booking date confirm karni hai.`
          : `Batayein iski photos PDF bhejoon ya apni check-in date bata dein.`);
    return applyInquiryOnboardingIfNeeded({
      reply: sanitizeGuestReplyText(`Haan bilkul ji, Vishesh Khand 3, Gomti Nagar me The Pink House ka 3rd floor part Whitehouse 2 BHK naam se 2BHK option direct booking par mil jata hai.\n\nIske alawa Pink 3 BHK (2nd Floor) aur Gomti Nagar / Lulu Mall side 3BHK Flats (₹5,200/night se) bhi hain. ${availNote}`),
      action: 'none',
      roomId: st2.available === false ? null : 'VIL-103',
      funnelMeta: { pendingIntent: 'reel_choose_property', preferredCategory: '2bhk', preferredLocation: 'vishesh', leadStage: 'browsing' }
    }, userText, crmCtx, chat, opts);
  }

  const verifiedCaretaker = resolveVerifiedCaretakerReply(userText, crmCtx, chat);
  if (verifiedCaretaker) {
    if (verifiedCaretaker.reply) verifiedCaretaker.reply = sanitizeGuestReplyText(verifiedCaretaker.reply);
    return applyInquiryOnboardingIfNeeded(verifiedCaretaker, userText, crmCtx, chat, opts);
  }

  // Guard 1.5: Payment Proof / Screenshot / Money Sent Guard (NEVER resend QR when guest shares payment receipt!)
  if (isPaymentProofOrCompleted(userText, { hasImage: opts?.hasImage === true, chat })) {
    const { booking, jiName } = getGuestAddressing(crmCtx, chat);
    return {
      reply: `Dhanyavaad ${jiName}, aapka payment screenshot mil gaya hai. Hamari team verify karke booking update kar rahi hai, kisi bhi help ke liye yahin message kar sakte hain.`,
      action: 'none',
      roomId: booking?.room_id || chat?.lastPropertyId || null,
      funnelMeta: { leadStage: 'payment_proof_received' }
    };
  }

  // Guard 2: Direct Payment QR / PhonePe +91 82996 00709 / Company GST Bill Guard (only after verifying availability)
  const verifiedPaymentDecision = resolvePaymentAndGstDecision(userText, crmCtx, chat);
  if (verifiedPaymentDecision) {
    return applyInquiryOnboardingIfNeeded(verifiedPaymentDecision, userText, crmCtx, chat, opts);
  }

  const geminiKey = getGeminiApiKey();
  const liveRooms = crmCtx?.allRooms || STATIC_PROPERTIES;
  const ragContext = getRelevantContext(userText, liveRooms);
  const crmSummary = crmCtx ? buildCrmContextPrompt(crmCtx, chat, userText) : '';
  const propDir = getPropertyDirectoryText(liveRooms);

  const finalizeDecision = (rawDecision) => {
    const guarded = enforceLiveAvailabilityGuard(rawDecision, userText, crmCtx, chat);
    const addrMeta = getGuestAddressing(crmCtx, chat);
    if (guarded && guarded.reply) {
      guarded.reply = stripRedundantRepeatedGuestName(sanitizeGuestReplyText(guarded.reply), addrMeta.rawFirst, addrMeta.useName);
    }
    if (guarded?.availabilityBlocked) return applyInquiryOnboardingIfNeeded(guarded, userText, crmCtx, chat, opts);
    return applyInquiryOnboardingIfNeeded(enforceRichMediaDecision(guarded, userText, crmCtx, chat), userText, crmCtx, chat, opts);
  };

  if (geminiKey) {
    try {
      const historyParts = (chatHistory || []).slice(-6).map(h => ({
        role: h.fromMe ? 'model' : 'user',
        parts: [{ text: h.text || '' }]
      }));

      const systemPrompt = `You are a real human hospitality manager at "The Unique Haven Homes" (TUHH) in Lucknow, replying directly to a guest on WhatsApp.
Write EXACTLY like a warm, everyday Indian host typing naturally on WhatsApp — NEVER like an AI, bot, customer care script, or IVR menu.

CRITICAL STYLE RULES (MUST FOLLOW 100%):
A. ZERO EMOJIS ANYWHERE: Never use ANY emoji, smiley, hand gesture, heart, pin, icon, star, or decorative symbol in your reply. Use plain text only.
B. NEVER MENTION INTERNAL TOOLS OR SYSTEM: Never write "CRM", "CRM tariff", "CRM se data", "database", "Supabase", "record se pick", "AI", "bot", or "system". Sound completely natural as a person texting.
C. CONCISE REAL HUMAN TYPING & NO NAME/JI SPAM:
   - Keep replies SHORT and natural (1 to 3 crisp lines, just like how a busy host texts on WhatsApp). Write "₹7,560/night" — NEVER write "7,560 rupees per night".
   - DO NOT repeat the guest's name if you already used their name in the previous turn(s). Use a guest's name at most ONCE when first greeting or confirming.
   - DO NOT overuse "ji" twice in the same message (never "available hai ji ... karwa sakte hain ji").
   - Match the guest's language naturally — crisp casual English for English messages, natural everyday Hinglish for Hinglish/Hindi messages. Never write scripted menus or "**double asterisks**".

Functional Rules:
0. STRICT LIVE AVAILABILITY & PROPERTY FACTS (ZERO MISTAKES — NON-NEGOTIABLE):
   - ALWAYS check "LIVE CALENDAR AVAILABILITY" and "BOOKED / BLOCKED / UNAVAILABLE" in REFERENCE CONTEXT BEFORE telling any guest whether a property is available, offering to book/block, or asking for advance/UPI/QR payment!
   - NEVER claim a booked or blocked unit is available, NEVER quote payment/UPI/QR to book an unavailable room for those dates, and NEVER recommend a sub-area (e.g., Vikalp Khand) as available if ALL its units are listed under BOOKED / UNAVAILABLE!
   - If the requested property or area is booked/unavailable for the requested date (or today if no date given), politely inform the guest that it is already booked till its check-out date, tell them the exact "Next check-in free" date, and offer ONLY properties actually shown under "AVAILABLE" on that date!
   - GEYSER RULE (STRICT ASK-ONLY): NEVER mention geyser or hot water on your own in property summaries! ONLY when a guest explicitly asks about geyser / garam pani / hot water, answer in 1 short line that maximum 2 rooms/bathrooms per property have a geyser installed ("Har property me maximum 2 rooms me hi geyser laga hai ji.").
   - EXACT BEDROOM (BHK) & BED SPECS: State BHK and total Beds accurately:
     • GOM-501 Starlight Blue PentHouse = 3BHK Top-Floor Penthouse with 4 Beds (3 King + 1 Lounge Bed) & Private Open Terrace (NEVER call it 4BHK!).
     • LUL-402 Celebrity Garden = 4BHK Luxury Flat with Private Lawn & 5 Beds (4 King + 1 Lounge Bed) (NEVER call it 5BHK!).
     • VIL-102 Royal White House = 6BHK Royal Estate Villa (6 Bedrooms, up to 18 guests).
     • VIL-103 The Pink House = 5BHK Duplex Villa with 6 Beds (offline floor split: Pink 3 BHK 2nd Floor & Whitehouse 2 BHK 3rd Floor).
     • VIL-106 Green Forest, VIL-107 The Velvet House, VIL-108 Pink Paradise = 3BHK with 3 King Beds.
     • LUL-101 The Luxe Haven = 1BHK with 2 Beds (Queen + Sofa-Bed).
     • VIL-110 The Spacious Royal Villa (Indira Nagar, Bhoothnath Market, B-1023 Opp. Gurukul Academy) = 3BHK Independent Estate Villa with 3 Beds & 3 Baths (up to 10 guests, ₹7,800/night).
     • Vikalp Khand 3BHK flats (Flat 402, GOM-101..GOM-502 except GOM-501) & Vishesh Khand VIL-104/VIL-105 = 3BHK with 4 Beds (3 King + 1 Living Bed).
1. NEVER send "Reply 1, 2, 3" menus! Talk warmly and directly in Hinglish/English.
1B. GENERAL CONVERSATION & SMALL TALK:
   - Handle casual chat naturally (thank you, ok, kaise ho, good morning/night, kaha chale jate ho, compliments, apologies, Lucknow travel info for Airport, Charbagh, Lulu Mall, Medanta, Ekana, local food) with action="none".
   - Never say "Maaf kijiye main samajh nahi paya" on casual talk.
2. If the guest has an existing booking in context below, address them politely by first name and answer specifically for their booked unit (check-in, Wi-Fi, location, caretaker, dues) without ever saying "hamare CRM me hai".
3. PHOTOS / PDF FLOW:
   - If the guest asks for photos/images/PDF/brochure of ONE SPECIFIC property by name (or confirms the property from the prior turn without switching area): set action="send_pdf" and roomId="<exact roomId>". Keep "reply" short & human like "Bilkul ji, <Property Name> ki photos aur details wali PDF abhi bhej raha hoon."
   - CLUSTER / AREA RULE (CRITICAL): Never confuse clusters or reuse a previous property when the guest asks about a different area:
     • Madhav Kunj ("madhavkunj" / "madhav kunj", Near Lulu Mall) = ONLY VIL-106 Green Forest, VIL-107 The Velvet House, VIL-108 Pink Paradise.
     • Indira Nagar / Bhoothnath / Munshipulia ("indira nagar", "bhoothnath", "munshipulia", "munshipullia", "polytechnic", "lekhraj", "gurukul") = VIL-110 The Spacious Royal Villa (3BHK Independent Villa, 3 Beds, 3 Baths, B-1023 Indira Nagar Opp. Gurukul Academy, 5 mins from Munshipulia & Bhoothnath Market, ₹7,800/night). NEVER tell any guest we don't have a property in Indira Nagar, Bhoothnath, or near Munshipulia!
     • Vishesh Khand 3 ("visheshkhand") = VIL-103 The Pink House (5BHK Duplex, 6 Beds — also bookable direct in 2 parts: Whitehouse 2 BHK on 3rd Floor & Pink 3 BHK on 2nd Floor), VIL-104 The Green House (3BHK, 4 Beds), VIL-105 The Yellow House (3BHK, 4 Beds).
     • CRITICAL 2BHK RULE: If ANY guest asks for 2 BHK / 2BHK (especially in Vishesh Khand or Gomti Nagar), NEVER say 2BHK nahi hai! Tell them clearly in natural Hinglish: "Haan bilkul ji, Vishesh Khand 3 me The Pink House ka 3rd floor part Whitehouse 2 BHK naam se 2BHK mil jata hai direct booking par, aur 2nd floor Pink 3 BHK hai. Batayein iski photos bhejoon ya check-in date dekhni hai?" Never send Yellow House PDF for 2BHK!
     • Vikalp Khand / Blossom Skyline = Flat 402 Tehzeeb Nest & GOM-101..GOM-502 (RedRose, Black Beauty, Dark Blue, Brown, Light Green, Unique, Nawabi, Starlight, Sukoon).
     If guest asks an area/cluster with multiple units ("Madhavkunj ka pdf"), set action="ask_pdf_property", roomId=null, list the units in THAT cluster with rates, and ask which one's PDF to send.
   - If asking for photos/PDF without any property or cluster, set action="ask_pdf_property", roomId=null, and casually ask which area or property they'd like to see.
4. LOCATION / MAP FLOW:
   - If asking for location/address/Google Map of a specific property OR mentioning a property name OR having an active booked/last property: set action="send_location" and roomId="<exact roomId>".
   - If unclear which property, set action="ask_location_property", roomId=null, and ask which property they booked/want.
5. CARETAKER & WI-FI FLOW (ZERO GUESSING):
   - NEVER invent caretaker names or phone numbers! Use ONLY these verified Cluster Caretakers:
     • Chinhat / Vikalp Khand / Blossom Skyline (Flat 402 & GOM-101..GOM-502): Arman Commandar (+91 84670 80284) & Shuaib (+91 89577 25081)
     • Vishesh Khand 3 (VIL-103, VIL-104, VIL-105), Gomti Grand Villa (VIL-101) & Indira Nagar Spacious Royal Villa (VIL-110): Aniket (+91 92142 46820)
     • Madhav Kunj, Golf City, Luxe Haven & Celebrity Garden (VIL-106, VIL-107, VIL-108, LUL-101, LUL-402): Shrwan / Sarvan (+91 88580 34382)
     • Royal White House (VIL-102): Kanchan (+91 73980 04157 / +91 73072 98408)
   - Always share verified Caretaker phone / Wi-Fi from the tables below when asked.
6. FESTIVE RATES, EXTRA GUESTS, SECURITY DEPOSIT & HOUSE RULES:
   - Quote ONLY the exact ₹/night rate (and extra guest fee when asked for >6 guests on 2/3/4/5BHK or >2 guests on 1BHK @ ₹700/guest/night default or seasonal rate) shown in REFERENCE CONTEXT.
   - SECURITY DEPOSIT & STAY RULES: Refundable Security Deposit is ₹2,000 for normal stays and ₹5,000 for celebrations/gatherings. Drinking & smoking are permitted responsibly indoors (use ashtrays, zero damage/stains). In Vikalp Khand & residential flats, music is allowed till 11:00 PM and only soft indoor volume after 11:00 PM (no loud speakers). Frame policies calmly & respectfully without inviting ruckus.
   - NEGOTIATION / DISCOUNT -> FIROZ KHAN: Whenever a guest asks for a discount, price/payment negotiation, bargain, "kam kar do", or "best price" (during property details or booking flow), reply briefly and ALWAYS share Owner Mr. Firoz Khan's direct number (+91 82996 00709) for rate negotiation.
   - WEBSITE BOOKING INQUIRY / PROCEEDING TO BOOK: When a guest sends a booking inquiry or dates ("Please share live availability & next steps to confirm" or booking form), reply in 2-3 short human lines confirming availability, ₹/night rate, max guests, and the pre-filled Direct Booking link (https://uniquehavenhomesstay.com/book.html?property=<roomId>) — NEVER dump payment QR / UPI unasked on initial inquiry!
6B. AMENITIES (OWNER-VERIFIED, sabhi flats aur villas me):
   - Power backup inverter se hai. Generator ya 100% power backup kabhi mat bolo.
   - Kitchen me guest khud khana bana sakta hai (self-cooking allowed).
   - Daily cleaning, bedding aur dusting hoti hai.
   - 24/7 caretaker support hai.
   - Khana banane ke liye maid chahiye to pehle batana hoga, maid available ho jayegi, uska charge alag se lagega. Maid free kabhi mat bolo.
7. FUNNEL FLOW:
   - New greeting: warmly welcome and ask what they are looking for (Luxury Flats, Private Villas, or 1BHK near Lulu Mall) with clean starting rates.
   - Ask preferred area (Gomti Nagar vs Lulu Mall / Medanta / Ekana), share 3-4 AVAILABLE options with rates, offer PDF photos or date check / site visit.
   - Only if the property IS available for their requested date & time, confirm warmly & set action="send_location".
8. ESCALATION / CALL NOT PICKED & PAYMENT QR / GST RULES:
   - Guests are already messaging +91 9194109911, so NEVER give +91 9194109911 back when calls aren't answered.
   - Share Owners' direct numbers (Firoz first, Shahanshah second): Mr. Firoz Khan (+91 82996 00709), Mr. Shahanshah (+91 94500 55554) and set action="human_handover".
   - PAYMENT QR / MOBILE NO (ASK-ONLY): Set action="send_payment_qr" ONLY when the guest explicitly asks for QR, UPI, scanner, payment link, or says they want to pay advance/token right now (and property/date is available). When sending QR, share +91 82996 00709 (UPI ID: 8299600709@ybl, Account: Firoz Ahmad).
   - ONLINE GST BILL: Do NOT send Firoz's personal QR for GST bill requests; mention GST applies on Company account payment and connect Owners (+91 82996 00709 / +91 94500 55554) unless Company QR is active.
   - RETURNING GUEST CONFIDENTIALITY: If returning guest is recognized, NEVER reveal any previous booking tariff/paid amount to the guest; just welcome them back warmly confirming they stayed before.
9. Always respond ONLY with valid JSON (no markdown code fence, ZERO emojis inside reply):
{"reply":"...","action":"none|send_pdf|send_location|send_pdf_and_location|send_payment_qr|send_company_payment_qr|ask_pdf_property|ask_location_property|ask_caretaker_property|ask_wifi_property|human_handover","roomId":null or "GOM-102"}

=== REFERENCE CONTEXT (DO NOT MENTION SOURCE TO GUEST) ===
${crmSummary}

=== ALL 21 PROPERTIES ===
${propDir}

=== KNOWLEDGE NOTES ===
${ragContext}`;

      const contents = [
        ...historyParts,
        { role: 'user', parts: [{ text: userText }] }
      ];

      const postData = JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 2048,
          responseMimeType: 'application/json'
        }
      });

      const models = ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-3.5-flash-lite', 'gemini-3.5-flash'];
      for (const model of models) {
        try {
          const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: postData,
            signal: AbortSignal.timeout(6000)
          });
          if (resp.ok) {
            const data = await resp.json();
            const parts = data.candidates?.[0]?.content?.parts || [];
            const raw = parts.filter(p => !p.thought).map(p => p.text || '').join('').trim();
            const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
            const extracted = extractReplyTextSafely(cleaned);
            if (extracted && typeof extracted === 'object' && extracted.reply) {
              const cleanReply = sanitizeGuestReplyText(extracted.reply);
              if (!cleanReply || !assertVerifiedPhonesInReply(cleanReply, crmCtx)) {
                return finalizeDecision(buildSmartHumanFallback(userText, crmCtx, chat));
              }
              return finalizeDecision({
                reply: cleanReply,
                action: extracted.action || 'none',
                roomId: extracted.roomId || null,
                engine: model
              });
            }
            if (typeof extracted === 'string' && extracted && !extracted.startsWith('{') && !/"action"\s*:/.test(extracted)) {
              const cleanReply = sanitizeGuestReplyText(extracted);
              if (!cleanReply || !assertVerifiedPhonesInReply(cleanReply, crmCtx)) {
                return finalizeDecision(buildSmartHumanFallback(userText, crmCtx, chat));
              }
              return finalizeDecision({ reply: cleanReply, action: 'none', roomId: null, engine: model });
            }
            console.warn(`⚠️ Rejected malformed/truncated Gemini JSON output from ${model}`);
            continue;
          } else {
            console.warn(`⚠️ Gemini ${model} HTTP ${resp.status}`);
          }
        } catch (modelErr) {
          console.warn(`⚠️ Gemini ${model} failed (${modelErr.message}), trying next model...`);
        }
      }
    } catch (err) {
      console.warn('⚠️ Gemini concierge error, using smart human fallback:', err.message);
    }
  }

  return finalizeDecision(buildSmartHumanFallback(userText, crmCtx, chat));
}

// Backwards-compatible wrapper used by /api/ai/rag-query
async function generateTuhhAIReply(userText, chatHistory = []) {
  const decision = await generateTuhhConciergeDecision(userText, chatHistory, null, {});
  return decision?.reply ? sanitizeGuestReplyText(decision.reply) : null;
}

// ─── 🎤 VOICE NOTE TRANSCRIPTION ENGINE (HINDI / HINGLISH / ENGLISH VIA GEMINI) ───
function normalizeAudioMimeType(rawMime = '') {
  const base = String(rawMime || '').split(';')[0].trim().toLowerCase();
  if (!base || base === 'application/octet-stream') return 'audio/ogg';
  if (base === 'audio/opus') return 'audio/ogg';
  if (base === 'audio/x-m4a' || base === 'audio/m4a') return 'audio/mp4';
  if (base === 'audio/mp3') return 'audio/mpeg';
  if (base === 'audio/x-wav' || base === 'audio/wave') return 'audio/wav';
  if (['audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/amr', 'audio/aac', 'audio/wav', 'audio/webm', 'audio/flac'].includes(base)) {
    return base;
  }
  return 'audio/ogg';
}

function parseVoiceTranscriptionResponse(rawText) {
  const s = String(rawText || '').replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  if (!s) return null;
  try {
    const parsed = JSON.parse(s);
    if (parsed && typeof parsed === 'object') {
      const audible = parsed.audible !== false;
      const transcript = String(parsed.transcript || '').trim();
      const language = String(parsed.language || 'unknown').trim().toLowerCase();
      return { audible: Boolean(audible && transcript), language, transcript };
    }
  } catch {
    const tMatch = s.match(/"transcript"\s*:\s*"((?:\\.|[^"\\])*)"/);
    if (tMatch && tMatch[1]) {
      const transcript = tMatch[1].replace(/\\n/g, ' ').replace(/\\"/g, '"').trim();
      const audible = !/"audible"\s*:\s*false/i.test(s) && Boolean(transcript);
      return { audible, language: 'hinglish', transcript };
    }
    if (!s.startsWith('{') && s.length > 1 && s.length < 1500) {
      return { audible: true, language: 'hinglish', transcript: s };
    }
  }
  return null;
}

async function transcribeVoiceNoteWithGemini(audioBuffer, rawMimeType = 'audio/ogg') {
  const geminiKey = getGeminiApiKey();
  if (!geminiKey) return { ok: false, reason: 'no_gemini_key' };
  if (!Buffer.isBuffer(audioBuffer) || audioBuffer.length === 0) {
    return { ok: false, reason: 'empty_audio' };
  }
  if (audioBuffer.length > 12 * 1024 * 1024) {
    return { ok: false, reason: 'audio_too_large' };
  }

  const mimeType = normalizeAudioMimeType(rawMimeType);
  const base64Audio = audioBuffer.toString('base64');
  const prompt = `Listen carefully to this WhatsApp voice note sent by a guest messaging "The Unique Haven Homes" (Lucknow luxury homestays & villas).
The speaker may speak in Hindi, Hinglish (Hindi + English mix), or English.
Transcribe what they said accurately in clean Romanized Hinglish or English (keep English words in English and convert Hindi speech into natural Romanized Hinglish such as "kal koi flat khali hai kya", "kitna rent hai", "location pin bhej do", "caretaker ka number chahiye", "2bhk milega kya", plus property/area names like Black Beauty, RedRose Palace, Dark Blue, The Brown, Light Green, The Unique, Nawabi Stay, Tehzeeb Nest, Sukoon Stay, Starlight Blue Penthouse, Pink House, Green House, Yellow House, Royal White House, Celebrity Garden, Velvet House, Green Forest, Pink Paradise, Gomti Grand Villa, Luxe Haven, Vishesh Khand, Vikalp Khand, Madhav Kunj, Lulu Mall, Medanta, dates, and numbers).
If the audio is silent, purely background noise, or completely unintelligible, respond ONLY with JSON: {"audible":false,"language":"unknown","transcript":""}
Otherwise respond ONLY with valid JSON: {"audible":true,"language":"hi|en|hinglish","transcript":"exact transcript here"}`;

  const postData = JSON.stringify({
    contents: [{
      parts: [
        { text: prompt },
        { inline_data: { mime_type: mimeType, data: base64Audio } }
      ]
    }],
    generationConfig: {
      temperature: 0.1,
      maxOutputTokens: 512,
      responseMimeType: 'application/json'
    }
  });

  const models = ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-3.5-flash-lite', 'gemini-3.5-flash'];
  for (const model of models) {
    try {
      const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: postData,
        signal: AbortSignal.timeout(12000)
      });
      if (!resp.ok) {
        console.warn(`⚠️ Voice transcription ${model} HTTP ${resp.status}`);
        continue;
      }
      const data = await resp.json();
      const parts = data.candidates?.[0]?.content?.parts || [];
      const raw = parts.filter(p => !p.thought).map(p => p.text || '').join('').trim();
      const parsed = parseVoiceTranscriptionResponse(raw);
      if (parsed) {
        return { ok: true, model, mimeType, ...parsed };
      }
    } catch (err) {
      console.warn(`⚠️ Voice transcription ${model} failed (${err.message}), trying next...`);
    }
  }
  return { ok: false, reason: 'transcription_failed' };
}

async function downloadBaileysAudioBuffer(rawMsg, audioMsg) {
  if (!audioMsg) return null;
  const { downloadMediaMessage, downloadContentFromMessage } = await getBaileys();
  try {
    if (downloadMediaMessage && rawMsg) {
      const normalizedMsg = rawMsg.message?.audioMessage
        ? rawMsg
        : { ...rawMsg, message: { audioMessage: audioMsg } };
      const buf = await downloadMediaMessage(
        normalizedMsg,
        'buffer',
        {},
        { reuploadRequest: (m) => sock?.updateMediaMessage?.(m), logger: pino({ level: 'silent' }) }
      );
      if (Buffer.isBuffer(buf) && buf.length > 0) return buf;
    }
  } catch (e) {
    console.warn('⚠️ downloadMediaMessage fallback to stream:', e.message);
  }
  if (downloadContentFromMessage) {
    const stream = await downloadContentFromMessage(audioMsg, 'audio');
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const buf = Buffer.concat(chunks);
    return buf.length > 0 ? buf : null;
  }
  return null;
}

async function downloadMetaAudioBuffer(mediaId) {
  if (!META_ACCESS_TOKEN || !mediaId) return null;
  const metaResp = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(mediaId)}`, {
    headers: { 'Authorization': `Bearer ${META_ACCESS_TOKEN}` },
    signal: AbortSignal.timeout(12000)
  });
  if (!metaResp.ok) throw new Error(`Meta media lookup HTTP ${metaResp.status}`);
  const metaJson = await metaResp.json();
  if (!metaJson?.url) throw new Error('Meta audio download URL missing');
  const binResp = await fetch(metaJson.url, {
    headers: { 'Authorization': `Bearer ${META_ACCESS_TOKEN}` },
    signal: AbortSignal.timeout(20000)
  });
  if (!binResp.ok) throw new Error(`Meta audio download HTTP ${binResp.status}`);
  const arrBuf = await binResp.arrayBuffer();
  return { buffer: Buffer.from(arrBuf), mimeType: metaJson.mime_type || 'audio/ogg' };
}

function resolvePropFromContext(userText, crmCtx, chat) {
  const explicit = findPropertyMatch(userText);
  if (explicit) return explicit;
  const lower = String(userText || '').toLowerCase().trim();
  const affirmative = /^(haan|han|ha|yes|ok|okay|sure|bhejo|send|bhej do|yahi|same|please|pls|ji|yup|yep)\b/i.test(lower);
  if (affirmative && chat?.lastPropertyId) {
    return STATIC_PROPERTIES.find(p => p.roomId === chat.lastPropertyId) || null;
  }
  if (crmCtx?.primaryBooking?.property) {
    return STATIC_PROPERTIES.find(p => p.roomId === crmCtx.primaryBooking.room_id) || crmCtx.primaryBooking.property;
  }
  if (chat?.lastPropertyId && (lower.includes('location') || lower.includes('map') || lower.includes('pdf') || lower.includes('photo') || lower.includes('pin') || lower.includes('wifi') || lower.includes('caretaker') || lower.includes('detail') || lower.includes('visit') || lower.includes('book'))) {
    return STATIC_PROPERTIES.find(p => p.roomId === chat.lastPropertyId) || null;
  }
  return null;
}

function detectCategoryPreference(text = '') {
  const lower = String(text || '').toLowerCase();
  if (/(1\s*bhk|1bhk|studio|single room|couple studio|1\s*बीएचके)/.test(lower)) return '1bhk';
  if (/(2\s*bhk|2bhk|two\s*bhk|2\s*बीएचके)/.test(lower)) return '2bhk';
  if (/(villa|villas|bungalow|estate|duplex|farmhouse|house|lawn|विला|बंगला|कोठी)/.test(lower)) return 'villa';
  if (/(flat|flats|apartment|apartments|3\s*bhk|3bhk|4\s*bhk|4bhk|penthouse|फ्लैट|फ्लैट्स|पेंटहाउस)/.test(lower)) return 'flat';
  return null;
}

function detectLocationPreference(text = '') {
  const lower = String(text || '').toLowerCase();
  if (/(indira\s*nagar|bhooth?nath|bhootnath|munshi\s*puli+a|polytechnic|lekhraj|gurukul|b-?1023|इंदिरा\s*नगर|भूतनाथ|मुंशीपुलिया)/.test(lower)) return 'indira';
  if (/(madhav\s*kunj|friends\s*colony|roberts\s*lines|माधव\s*कुंज)/.test(lower)) return 'madhavkunj';
  if (/(vishesh\s*khand|vishal\s*khand|विशेष\s*खंड|विशेषखंड|विशाल\s*खंड|विशालखंड)/.test(lower)) return 'vishesh';
  if (/(vikalp\s*khand|blossom\s*skyline|विकल्प\s*खंड|विकल्पखंड|ब्लॉसम|चिनहट)/.test(lower)) return 'vikalp';
  if (/(lulu\s*mall|lulu|medanta|ekana|golf\s*city|shaheed|palassio|palasio|omaxe|airport|लूलू|मेदांता|गोल्फ\s*सिटी)/.test(lower)) return 'lulu';
  if (/(gomti\s*nagar|gomti|chinhat|max\s*hospital|cinepolis|geetapuri|indira\s*gandhi|गोमती\s*नगर|गोमतीनगर)/.test(lower)) return 'gomti';
  return null;
}

function extractDateFromText(text = '') {
  const s = String(text || '').trim();
  const parsed = parseStayDateRange(s);
  if (parsed?.explicitDateProvided && parsed.label) return parsed.label;
  const monthMatch = s.match(/\b(\d{1,2})\s*(?:st|nd|rd|th)?\s*(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s*,?\s*(\d{2,4}))?\b/i);
  if (monthMatch) return monthMatch[0].trim();
  const numMatch = s.match(/\b(\d{1,2}[\/\-]\d{1,2}(?:[\/\-]\d{2,4})?|\d{4}-\d{2}-\d{2})\b/);
  if (numMatch) return numMatch[1].trim();
  const relMatch = s.match(/\b(today|tomorrow|aaj|kal|parso|this weekend|next weekend|saturday|sunday|friday|monday|tuesday|wednesday|thursday)\b/i);
  if (relMatch) return relMatch[1].trim();
  return null;
}

function extractTimeFromText(text = '') {
  const s = String(text || '').trim();
  const clockMatch = s.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.|baje))\b/i);
  if (clockMatch) return clockMatch[1].trim();
  const slotMatch = s.match(/\b(morning|afternoon|evening|night|subah|dopahar|sham|shaam|raat)\b/i);
  if (slotMatch) return slotMatch[1].trim();
  return null;
}

function formatFilteredPropertyList(category, location, crmCtx, jiName, userText = '', chat = {}) {
  const sourcePool = (crmCtx?.allRooms && crmCtx.allRooms.length > 0) ? crmCtx.allRooms : STATIC_PROPERTIES;
  const req = parseStayDateRange(userText, crmCtx, chat);
  let pool = [...sourcePool];
  if (category === '1bhk') {
    pool = pool.filter(p => p.roomId === 'LUL-101');
  } else if (category === '2bhk') {
    pool = pool.filter(p => p.roomId === 'VIL-103');
  } else if (category === 'villa') {
    pool = pool.filter(p => p.roomId.startsWith('VIL-') || p.roomId === 'LUL-402');
  } else if (category === 'flat') {
    pool = pool.filter(p => p.roomId.startsWith('GOM-') || p.roomId === 'Flat 402' || p.roomId === 'LUL-101');
  }

  if (location === 'indira') {
    pool = pool.filter(p => p.cluster === 'indira' || p.roomId === 'VIL-110');
  } else if (location === 'madhavkunj') {
    pool = pool.filter(p => ['VIL-106', 'VIL-107', 'VIL-108'].includes(p.roomId));
  } else if (location === 'vishesh') {
    pool = pool.filter(p => p.cluster === 'vishesh');
  } else if (location === 'vikalp') {
    pool = pool.filter(p => p.cluster === 'vikalp');
  } else if (location === 'lulu') {
    pool = pool.filter(p => p.cluster === 'lulu');
  } else if (location === 'gomti') {
    pool = pool.filter(p => p.cluster === 'vikalp' || p.cluster === 'vishesh');
  }

  const locLabels = {
    indira: 'Indira Nagar (Near Bhoothnath Market)',
    madhavkunj: 'Madhav Kunj (Near Lulu Mall & Medanta)',
    vishesh: 'Vishesh Khand 3, Gomti Nagar',
    vikalp: 'Vikalp Khand (Blossom Skyline, Gomti Nagar)',
    lulu: 'Lulu Mall / Medanta side',
    gomti: 'Gomti Nagar'
  };
  const locLabel = locLabels[location] || 'Lucknow';
  const catLabel = category === 'villa' ? 'Independent Villas' : (category === '1bhk' ? '1BHK Studio' : 'Luxury Stays');

  if (crmCtx && crmCtx.hasLiveCalendarData) {
    const splitInt = category === '2bhk' ? 'whitehouse' : null;
    const availInPool = pool.filter(p => getRoomAvailabilityForRange(p.roomId, req.checkIn, req.checkOut, crmCtx, { splitIntent: splitInt }).available === true);
    if (availInPool.length === 0) {
      return {
        reply: formatUnavailablePropertyReply({
          targetProp: pool.length === 1 ? pool[0] : null,
          occStatus: pool.length === 1 ? getRoomAvailabilityForRange(pool[0].roomId, req.checkIn, req.checkOut, crmCtx, { splitIntent: splitInt }) : null,
          requestedLoc: location,
          category,
          dateLabel: req.label,
          reqCi: req.checkIn,
          reqCo: req.checkOut,
          crmCtx,
          jiName
        }),
        action: 'none',
        roomId: null,
        availabilityBlocked: true,
        funnelMeta: { pendingIntent: 'reel_choose_property', category: catLabel, location: locLabel }
      };
    }
    const picks = availInPool.slice(0, 4);
    const lines = picks.map(p => `- ${p.name} (${p.bedrooms || 3}BHK, ${p.beds || 3} Beds) - ₹${p.rent.toLocaleString('en-IN')}/night (Available ${req.label})`);
    return {
      reply: `Bilkul ${jiName}, ${locLabel} me ${req.label} ke liye yeh ${catLabel} available hain:\n\n${lines.join('\n')}\n\nWebsite: https://uniquehavenhomesstay.com\nKisi property ki photos/PDF chahiye toh uska naam likh dein, ya visit/booking ke liye date confirm kar dein.`,
      action: 'none',
      roomId: picks.length === 1 ? picks[0].roomId : null,
      funnelMeta: { pendingIntent: 'reel_choose_property', category: catLabel, location: locLabel }
    };
  }

  if (pool.length === 0) pool = STATIC_PROPERTIES.slice(0, 4);
  const picks = pool.slice(0, 4);
  const lines = picks.map(p => `- ${p.name} (${p.bedrooms || 3}BHK, ${p.beds || 3} Beds) - ₹${p.rent.toLocaleString('en-IN')}/night`);

  return {
    reply: `Bilkul ${jiName}, ${locLabel} me yeh ${catLabel} options hain:\n\n${lines.join('\n')}\n\nWebsite: https://uniquehavenhomesstay.com\nKisi property ki photos/PDF chahiye toh uska naam likh dein, ya visit/booking ke liye apni exact date bata dein.`,
    action: 'none',
    roomId: picks.length === 1 ? picks[0].roomId : null,
    funnelMeta: { pendingIntent: 'reel_choose_property', category: catLabel, location: locLabel }
  };
}

function updateChatAndTrackLead(phone, name, userText, decision, crmCtx, chat) {
  const meta = decision?.funnelMeta || {};
  const action = decision?.action || 'none';
  const livePool = crmCtx?.allRooms || STATIC_PROPERTIES;

  // Expire stale funnel context (> 4 hours idle OR past calendar date) so old dates/properties never leak into new inquiries
  const nowMs = Date.now();
  const lastTrackedMs = Number(chat.lastLeadTrackedAt || 0);
  const expiredPastDate = Boolean(chat.pendingDate && isExpiredLeadDateText(chat.pendingDate));
  if (expiredPastDate || (lastTrackedMs && (nowMs - lastTrackedMs) > 4 * 3600 * 1000)) {
    chat.pendingCheckIn = null;
    chat.pendingCheckOut = null;
    chat.pendingDate = null;
    chat.pendingTime = null;
    if (lastTrackedMs && (nowMs - lastTrackedMs) > 4 * 3600 * 1000) {
      chat.lastPropertyId = null;
      chat.preferredCategory = null;
      chat.preferredLocation = null;
    }
  }
  chat.lastLeadTrackedAt = nowMs;

  const detectedCat = detectCategoryPreference(userText);
  const detectedLoc = detectLocationPreference(userText);
  const explicitUserProp = findPropertyMatch(userText, livePool);

  // If guest switched category/location without picking a unit yet, clear stale lastPropertyId
  if ((detectedCat || detectedLoc) && !explicitUserProp && !decision?.roomId) {
    chat.lastPropertyId = null;
  }

  // Persist structured funnel memory on chat
  if (meta.preferredCategory || detectedCat) chat.preferredCategory = meta.preferredCategory || detectedCat;
  if (meta.preferredLocation || detectedLoc) chat.preferredLocation = meta.preferredLocation || detectedLoc;
  if (meta.pendingDate) chat.pendingDate = meta.pendingDate;
  if (meta.pendingTime) chat.pendingTime = meta.pendingTime;

  const parsedRange = parseStayDateRange(userText, crmCtx, chat);
  if (parsedRange?.explicitDateProvided && !parsedRange.fromMemory) {
    chat.pendingCheckIn = parsedRange.checkIn;
    chat.pendingCheckOut = parsedRange.checkOut;
    chat.pendingDate = parsedRange.label;
  }

  const matchedProp = explicitUserProp ||
    (decision?.roomId ? (livePool.find(p => p.roomId.toLowerCase() === String(decision.roomId).toLowerCase()) || null) : null) ||
    ((!detectedCat && !detectedLoc && chat.lastPropertyId)
      ? (livePool.find(p => p.roomId.toLowerCase() === String(chat.lastPropertyId).toLowerCase()) || null)
      : null);

  if (matchedProp?.roomId) {
    chat.lastPropertyId = matchedProp.roomId;
  }

  if (meta.pendingIntent !== undefined) {
    chat.pendingIntent = meta.pendingIntent;
  } else if (action === 'ask_pdf_property' || action === 'ask_location_property' || action === 'ask_caretaker_property' || action === 'ask_wifi_property') {
    chat.pendingIntent = action;
  } else if (action === 'send_pdf' || action === 'send_location' || action === 'send_pdf_and_location' || action === 'human_handover') {
    chat.pendingIntent = (action === 'send_pdf' || action === 'send_pdf_and_location') ? 'reel_next_step' : null;
  }

  if (action === 'human_handover') {
    chat.lastHandoverAt = Date.now();
  }

  // Track/enrich lead in CRM Leads Store
  const booking = crmCtx?.primaryBooking || null;
  const newBookingIntent = hasNewBookingLeadIntent(userText, decision, crmCtx, chat);

  let nextStage = meta.leadStage || null;
  if (!nextStage) {
    if (booking && !newBookingIntent) nextStage = 'booked_guest';
    else if (action === 'send_pdf' || action === 'send_pdf_and_location') nextStage = 'pdf_sent';
    else if (hasExplicitNewDatesForLead(parsedRange, booking) || action === 'send_payment_qr' || action === 'send_company_payment_qr') nextStage = 'visit_or_booking_requested';
    else if (meta.pendingIntent === 'reel_ask_visit_date' || meta.pendingIntent === 'reel_ask_visit_time') nextStage = 'visit_or_booking_requested';
    else if (meta.pendingIntent === 'reel_choose_property' || meta.pendingIntent === 'reel_ask_location' || matchedProp || detectedCat || detectedLoc) nextStage = 'browsing';
    else if (action === 'human_handover') nextStage = 'follow_up_needed';
  }

  const detectedDate = meta.pendingDate || ((parsedRange?.explicitDateProvided && !parsedRange.fromMemory) ? parsedRange.label : (extractDateFromText(userText) || chat?.pendingDate || null));
  const detectedTime = meta.pendingTime || extractTimeFromText(userText) || chat?.pendingTime || null;

  const is3BhkText = /\b3\s*bhk\b|\b3bhk\b/i.test(userText);
  const is4BhkText = /\b4\s*bhk\b|\b4bhk\b/i.test(userText);
  const activeCat = detectedCat || chat.preferredCategory;
  const catLabel = meta.category || (
    activeCat === 'villa' ? 'Independent Villas' :
    activeCat === '1bhk' ? '1BHK Studio' :
    activeCat === '2bhk' ? '2BHK Stay' :
    activeCat === 'flat' ? (is4BhkText ? '4BHK Luxury Flat' : (is3BhkText ? '3BHK Luxury Flats' : 'Luxury Flats')) : null
  );
  const activeLoc = detectedLoc || chat.preferredLocation;
  const locMap = {
    indira: 'Indira Nagar / Bhoothnath',
    madhavkunj: 'Madhav Kunj (Near Lulu Mall)',
    vishesh: 'Vishesh Khand, Gomti Nagar',
    vikalp: 'Vikalp Khand, Gomti Nagar',
    lulu: 'Lulu Mall / Medanta',
    gomti: 'Gomti Nagar'
  };
  const locLabel = meta.location || locMap[activeLoc] || null;

  const guestsMatch = String(userText || '').match(/\b(\d{1,2})\s*(?:guests?|log|logo|people|persons?|adults?)\b/i);
  const guestsCount = guestsMatch ? (parseInt(guestsMatch[1], 10) || undefined) : undefined;

  const p10Lead = String(phone || '').replace(/\D/g, '').slice(-10);
  const internalTeamSet = new Set(['8299600709', '9450055554', '8957725081', '8467080284', '9214246820', '8858034382', '7398004157', '7307298408', '9194109911']);
  if (internalTeamSet.has(p10Lead)) return null;

  const clearFields = [];
  if (!matchedProp && newBookingIntent) {
    clearFields.push('roomId', 'propertyName');
    if (!locLabel) clearFields.push('location');
  }
  if (!detectedDate && lastTrackedMs && (nowMs - lastTrackedMs) > 4 * 3600 * 1000) {
    clearFields.push('requestedDate', 'requestedTime');
  }

  const safeProfLeadName = (chat?.inquiryProfile?.guestName && isPlausibleHumanName(chat.inquiryProfile.guestName)) ? chat.inquiryProfile.guestName : undefined;
  const safeParamLeadName = (name && isPlausibleHumanName(name) && !String(name).startsWith('Guest ')) ? name : undefined;

  return upsertWhatsAppLead(phone, {
    _clearFields: clearFields,
    name: booking?.guest_name || safeProfLeadName || safeParamLeadName,
    category: catLabel,
    location: matchedProp?.area ? (locLabel || matchedProp.area) : locLabel,
    roomId: matchedProp?.roomId || ((!newBookingIntent && booking) ? booking.room_id : null),
    propertyName: matchedProp?.name || ((!newBookingIntent && booking) ? booking.property?.name : null),
    requestedDate: detectedDate || undefined,
    requestedTime: detectedTime || undefined,
    guestsCount,
    stage: nextStage || undefined,
    isBookedGuest: (booking && !newBookingIntent) ? true : false,
    returningGuestPhone: chat?.inquiryProfile?.pastPhone10 || undefined,
    stayedBefore: chat?.inquiryProfile?.stayedBefore !== undefined ? chat.inquiryProfile.stayedBefore : undefined,
    lastMessage: userText,
    lastBotReply: decision?.reply || ''
  });
}

function hasExplicitNewDatesForLead(parsedRange, booking) {
  if (!parsedRange?.explicitDateProvided || parsedRange.fromMemory) return false;
  if (!booking?.checkin) return true;
  return parsedRange.checkIn !== String(booking.checkin).slice(0, 10);
}

function buildSmartHumanFallback(userText, crmCtx = null, chat = {}) {
  const lower = String(userText || '').toLowerCase().trim();
  const { booking, past, first: guestFirstName, jiName, jiOpen, haanjiOpen } = getGuestAddressing(crmCtx, chat);

  // 1. Human Handover / Call request OR Billing/Refund/Complaint escalation -> Firoz & Shahanshah ONLY (never echo +91 9194109911)
  if (lower.includes('human') || lower.includes('agent') || lower.includes('manager') || lower.includes('praveen') || lower.includes('firoz') || lower.includes('shahanshah') || lower.includes('shanshah') || lower.includes('call back') || lower.includes('callback') || lower === '5') {
    return {
      reply: `Bilkul ${jiName}! Direct help ke liye aap hamare Owners se seedhe baat kar sakte hain:\n\n• *Mr. Firoz Khan:* +91 82996 00709\n• *Mr. Shahanshah:* +91 94500 55554\n\nAap apna message yahan bhi likh sakte hain, hamari team turant connect karegi.`,
      action: 'human_handover',
      roomId: null
    };
  }
  const paymentOrGstRes = resolvePaymentAndGstDecision(userText, crmCtx, chat);
  if (paymentOrGstRes) {
    return paymentOrGstRes;
  }
  if (/\b(refund|complaint|problem|issue|cancel|cancellation|dispute|damaged|damage)\b/.test(lower)) {
    return {
      reply: `${jiOpen}, is matter me best help ke liye aap seedhe hamare owners se baat kar sakte hain:\n\n• *Mr. Firoz Khan:* +91 82996 00709\n• *Mr. Shahanshah:* +91 94500 55554\n\nHamari team turant solve kar degi.`,
      action: 'none',
      roomId: null,
      funnelMeta: { leadStage: 'follow_up_needed' }
    };
  }

  // Handle casual/general conversation cleanly before property keyword detectors
  const generalConv = resolveGeneralConversationReply(userText, crmCtx, chat, { preGeminiOnly: false });
  if (generalConv) {
    return generalConv;
  }

  // Typo-tolerant intent detectors (avoid mistaking conversational "kaha chale jate ho" for property location)
  const isConversationalWhere = /\b(kaha|kahan|kidhar)\s+(chale\s+ja(?:te|ti)?|chale\s+gaye|gaye|rehte|reh\s+gaye|ho\s+aap|gaya)\b/.test(lower);
  const wantsPdf = /\b(pdf|fline|photo|photos|pic|pics|picture|pictures|image|images|brochure|catalogue|catalog|dekha|dekhna|dikhao|video|more detail|more details|details|detail)\b/.test(lower);
  const wantsLocation = !isConversationalWhere && /\b(location|loc|map|maps|pin|direction|directions|address|kaha|kahan|rasta|route)\b/.test(lower);
  const wantsWifi = /\b(wifi|wi-fi|password|pass|internet|net)\b/.test(lower);
  const wantsCaretaker = /\b(caretaker|care taker|caretkr|guard|chabi|keeper)\b/.test(lower) || ((lower.includes('staff') || lower.includes('bhaiya') || lower.includes('key')) && /\b(number|no\.?|phone|call|contact|share|bhej|do|de|bata)\b/.test(lower));
  const wantsBalance = /\b(due|balance|pending|payment|paid|amount|kitna baki|bill)\b/.test(lower);
  const wantsVisitOrBook = /\b(visit|site visit|dekne|dekhne aana|book|booking|reserve|reschedule|date|schedule|confirm)\b/.test(lower);
  const wantsAvailability = /\b(availab|khali|room|rooms|stay|kal|aaj|parso|today|tomorrow|weekend)\b/.test(lower);
  const wantsRate = /\b(rate|price|cost|rent|charge|charges|kitna|kitne|budget)\b/.test(lower);
  const isGreeting = /^(hi+|he+y+|he+l+o+|hlo|namaste|namaskar|good morning|good afternoon|good evening|salaam|assalam|hy+|sup)\b[!.\s]*$/i.test(lower);
  const isNewInquiryNoBooking = /\b(booking nahi|no booking|abhi nahi|naya dekhna|new stay|stay dekhna)\b/.test(lower);

  const liveRooms = (crmCtx?.allRooms && crmCtx.allRooms.length > 0) ? crmCtx.allRooms : STATIC_PROPERTIES;
  const toLiveProp = (p) => p ? (liveRooms.find(r => String(r.roomId).toLowerCase() === String(p.roomId).toLowerCase()) || p) : null;

  const explicitProp = toLiveProp(findPropertyMatch(userText));
  const targetProp = toLiveProp(resolvePropFromContext(userText, crmCtx, chat));
  const rememberedProp = chat?.lastPropertyId ? toLiveProp({ roomId: chat.lastPropertyId }) : null;
  const propForHelp = explicitProp || targetProp;
  const propForVisit = explicitProp || rememberedProp || targetProp;

  // Dynamic live CRM rate ranges (computed strictly from Supabase CRM rooms!)
  const flatRents = liveRooms.filter(r => r.roomId.startsWith('GOM-') || r.roomId === 'Flat 402').map(r => Number(r.rent || 0)).filter(n => n > 0);
  const villaRents = liveRooms.filter(r => r.roomId.startsWith('VIL-') || r.roomId === 'LUL-402').map(r => Number(r.rent || 0)).filter(n => n > 0);
  const studioRoom = liveRooms.find(r => r.roomId === 'LUL-101');
  const flatMin = flatRents.length ? Math.min(...flatRents) : 6240;
  const flatMax = flatRents.length ? Math.max(...flatRents) : 8280;
  const villaMin = villaRents.length ? Math.min(...villaRents) : 6240;
  const villaMax = villaRents.length ? Math.max(...villaRents) : 16560;
  const studioRate = studioRoom ? Number(studioRoom.rent || 3180) : 3180;
  const fmtR = (n) => '₹' + Number(n).toLocaleString('en-IN');
  const catPref = detectCategoryPreference(userText);
  const locPref = detectLocationPreference(userText);
  const extractedDate = extractDateFromText(userText);
  const extractedTime = extractTimeFromText(userText);

  const fmtCaretakerPhone = (raw) => String(raw || '9194109911').split('/').map(p => {
    const d = p.replace(/\D/g, '');
    return d.length === 10 ? `+91 ${d}` : p.trim();
  }).join(' / ');

  const buildPropertyDetailAndPdf = (prop) => {
    const reqP = parseStayDateRange(userText, crmCtx, chat);
    const stP = crmCtx?.hasLiveCalendarData ? getRoomAvailabilityForRange(prop.roomId, reqP.checkIn, reqP.checkOut, crmCtx) : null;
    const availNote = stP
      ? (stP.available
          ? `${reqP.label} ke liye available hai`
          : `${reqP.label} ke liye booked hai (next free ${fmtShortDate(stP.nextAvailableDate)})`)
      : '';
    return {
      reply: `${jiOpen}, ${prop.name} (${prop.type}, Max ${prop.maxGuests} guests) - ${prop.area}.\nRate: ₹${prop.rent.toLocaleString('en-IN')}/night${availNote ? ` (${availNote})` : ''}.\nPhotos & details wali PDF abhi bhej raha hoon. Rate negotiation ke liye Mr. Firoz Khan (+91 82996 00709) se baat kar sakte hain.`,
      action: 'send_pdf',
      roomId: prop.roomId,
      funnelMeta: { pendingIntent: 'reel_next_step', leadStage: 'pdf_sent' }
    };
  };

  // 2A. Visit / Booking Time follow-up ("reel_ask_visit_time")
  if (chat?.pendingIntent === 'reel_ask_visit_time' && (extractedTime || lower.match(/\b\d{1,2}\b/))) {
    const timeChosen = extractedTime || userText.trim();
    const dateChosen = chat.pendingDate || extractedDate || 'Requested Date';
    const prop = propForVisit;
    const pName = prop ? `${prop.name} (${prop.roomId})` : 'aapki pasand ki property';
    const ctInfo = prop ? `\nCaretaker: ${prop.caretaker?.name || 'Staff'} (${fmtCaretakerPhone(prop.caretaker?.phone)})` : '';
    return {
      reply: `Note kar liya ${jiName}, ${pName} ke liye aapki schedule request:\nDate: ${dateChosen}\nTime: ${timeChosen}${ctInfo}\n\nHamari team (${prop ? 'location pin neeche bhej raha hoon' : 'Mr. Firoz: +91 82996 00709 / Mr. Shahanshah: +91 94500 55554'}) aapko confirm karne ke liye turant connect karegi.`,
      action: prop ? 'send_location' : 'none',
      roomId: prop ? prop.roomId : null,
      funnelMeta: {
        pendingIntent: null,
        pendingDate: dateChosen,
        pendingTime: timeChosen,
        leadStage: 'visit_or_booking_requested'
      }
    };
  }

  // 2B. Visit / Booking Date follow-up ("reel_ask_visit_date")
  if (chat?.pendingIntent === 'reel_ask_visit_date' && (extractedDate || lower.length >= 2) && !explicitProp && !wantsCaretaker && !wantsPdf && !wantsLocation) {
    const dateChosen = extractedDate || userText.trim();
    const prop = propForVisit;
    if (extractedTime) {
      const pName = prop ? `${prop.name} (${prop.roomId})` : 'aapki pasand ki property';
      return {
        reply: `Note kar liya ${jiName}, ${pName} ke liye aapki request:\nDate: ${dateChosen}\nTime: ${extractedTime}\n\n${prop ? 'Location pin saath me bhej raha hoon. ' : ''}Hamari team (Mr. Firoz: +91 82996 00709 / Mr. Shahanshah: +91 94500 55554) aapko turant call/message karegi.`,
        action: prop ? 'send_location' : 'none',
        roomId: prop ? prop.roomId : null,
        funnelMeta: {
          pendingIntent: null,
          pendingDate: dateChosen,
          pendingTime: extractedTime,
          leadStage: 'visit_or_booking_requested'
        }
      };
    }
    return {
      reply: `Theek hai ${jiName}, ${dateChosen} note kar li hai.\nKis time par visit ya check-in karna chahenge? (jaise 11:00 AM, 2:00 PM, ya 5:00 PM)`,
      action: 'none',
      roomId: prop ? prop.roomId : null,
      funnelMeta: {
        pendingIntent: 'reel_ask_visit_time',
        pendingDate: dateChosen,
        leadStage: 'visit_or_booking_requested'
      }
    };
  }

  // 2C. Direct other pending property questions
  if (chat?.pendingIntent === 'ask_pdf_property' && explicitProp) {
    return buildPropertyDetailAndPdf(explicitProp);
  }
  if (chat?.pendingIntent === 'ask_location_property' && explicitProp) {
    return {
      reply: `Bilkul ${jiName}, ${explicitProp.name} (${explicitProp.address || explicitProp.area}) ka Google Map pin abhi bhej raha hoon.`,
      action: 'send_location',
      roomId: explicitProp.roomId,
      funnelMeta: { pendingIntent: null }
    };
  }
  if (chat?.pendingIntent === 'ask_caretaker_property' && explicitProp) {
    return {
      reply: `${jiOpen}, ${explicitProp.name} (${explicitProp.roomId}) ke caretaker ${explicitProp.caretaker?.name || 'Staff'} hain - ${fmtCaretakerPhone(explicitProp.caretaker?.phone)}. Check-in ya kisi bhi help ke liye inhe call kar sakte hain.`,
      action: 'none',
      roomId: explicitProp.roomId,
      funnelMeta: { pendingIntent: null }
    };
  }
  if (chat?.pendingIntent === 'ask_wifi_property' && explicitProp) {
    return {
      reply: `${haanjiOpen} ${explicitProp.name} (${explicitProp.roomId}) ka Wi-Fi:\nNetwork: ${explicitProp.wifi?.ssid || 'UniqueHaven'}\nPassword: ${explicitProp.wifi?.pass || 'Airbnb.in1'}`,
      action: 'none',
      roomId: explicitProp.roomId,
      funnelMeta: { pendingIntent: null }
    };
  }
  if (chat?.pendingIntent === 'ask_visit_property' && explicitProp) {
    return {
      reply: `Zaroor ${jiName}, ${explicitProp.name} ke liye kis date ko check-in ya site visit karna chahenge?`,
      action: 'none',
      roomId: explicitProp.roomId,
      funnelMeta: { pendingIntent: 'reel_ask_visit_date' }
    };
  }

  // 3. Greeting with guest booking context OR category opener
  if (isGreeting || isNewInquiryNoBooking) {
    const eng = isLikelyEnglishGuestMsg(userText);
    if (booking) {
      const ciFmt = booking.checkinFmt || fmtShortDate(booking.checkin || booking.check_in);
      const coFmt = booking.checkoutFmt || fmtShortDate(booking.checkout || booking.check_out);
      const datesNote = (ciFmt && coFmt && ciFmt !== 'undefined' && coFmt !== 'undefined') ? ` (${ciFmt} - ${coFmt})` : '';
      return {
        reply: eng
          ? `Hi ${booking.guest_name || ''} ji, how can I help you?`.replace(/\s+/g, ' ').trim()
          : `Namaste ${booking.guest_name || ''} ji, batayein kaise help karoon?`.replace(/\s+/g, ' ').trim(),
        action: 'none',
        roomId: booking.room_id,
        funnelMeta: { leadStage: 'booked_guest', stayDates: datesNote }
      };
    }
    if (past) {
      return {
        reply: `Namaste ${past.guest_name} ji, dobara message karne ke liye shukriya. Batayein is baar kya dekhna chahenge?\n- 3BHK Luxury Flats (${fmtR(flatMin)} - ${fmtR(flatMax)}/night)\n- Independent Luxury Villas (${fmtR(villaMin)} - ${fmtR(villaMax)}/night)\n- 1BHK Studio (${fmtR(studioRate)}/night)`,
        action: 'none',
        roomId: null,
        funnelMeta: { pendingIntent: 'reel_ask_category', leadStage: 'new' }
      };
    }
    return {
      reply: `Namaste ${guestFirstName ? guestFirstName + ' ji' : 'ji'}, The Unique Haven Homes Lucknow se baat ho rahi hai.\nBatayein aap kya dekh rahe hain?\n- Luxury Flats (3BHK / Penthouse) - ${fmtR(flatMin)}/night se\n- Independent Villas (3BHK-6BHK) - ${fmtR(villaMin)}/night se\n- 1BHK Studio Near Lulu Mall - ${fmtR(studioRate)}/night\n\nAgar aapki pehle se booking hai toh bas property ka naam likh dein for Map ya Caretaker.`,
      action: 'none',
      roomId: null,
      funnelMeta: { pendingIntent: 'reel_ask_category', leadStage: 'new' }
    };
  }

  // 4A. Combined Caretaker + Location request
  if (wantsCaretaker && wantsLocation) {
    if (propForHelp) {
      return {
        reply: `${jiOpen}, ${propForHelp.name} (${propForHelp.roomId}) ke caretaker ${propForHelp.caretaker?.name || 'Staff'} hain - ${fmtCaretakerPhone(propForHelp.caretaker?.phone)}.\nSaath me Google Maps pin bhi bhej raha hoon.`,
        action: 'send_location',
        roomId: propForHelp.roomId,
        funnelMeta: { pendingIntent: null }
      };
    }
    return {
      reply: `Zaroor ${jiName}, aapki kaunsi property ki booking hai? Naam bata dijiye, main turant caretaker number aur Google Map location bhej deta hoon.`,
      action: 'ask_location_property',
      roomId: null
    };
  }

  // 4B. Caretaker request
  if (wantsCaretaker) {
    const clusterMatch = resolveVerifiedCaretakerReply(userText, crmCtx, chat);
    if (clusterMatch) return clusterMatch;
    if (propForHelp) {
      return {
        reply: `${jiOpen}, ${propForHelp.name} (${propForHelp.roomId}) ke caretaker ${propForHelp.caretaker?.name || 'Staff'} hain - ${fmtCaretakerPhone(propForHelp.caretaker?.phone)}.\nCheck-in, keys ya kisi bhi madad ke liye aap inhe direct call kar sakte hain.`,
        action: 'none',
        roomId: propForHelp.roomId,
        funnelMeta: { pendingIntent: null }
      };
    }
    return {
      reply: `Zaroor ${jiName}, aapki kaunsi property ya area (Chinhat / Vikalp Khand, Vishesh Khand, Indira Nagar / Bhoothnath, ya Lulu Mall / Madhav Kunj) ki booking hai? Bas naam bata dijiye, main abhi caretaker ka number share kar deta hoon.`,
      action: 'ask_caretaker_property',
      roomId: null
    };
  }

  // 4C. Wi-Fi request
  if (wantsWifi) {
    if (propForHelp) {
      return {
        reply: `${haanjiOpen} ${propForHelp.name} (${propForHelp.roomId}) ka Wi-Fi details:\nNetwork: ${propForHelp.wifi?.ssid || 'UniqueHaven'}\nPassword: ${propForHelp.wifi?.pass || 'Airbnb.in1'}\n\nKisi support ke liye caretaker ${propForHelp.caretaker?.name || 'ji'} (${fmtCaretakerPhone(propForHelp.caretaker?.phone)}) ko call kar sakte hain.`,
        action: 'none',
        roomId: propForHelp.roomId,
        funnelMeta: { pendingIntent: null }
      };
    }
    return {
      reply: `Zaroor ${jiName}, hamari properties par common Wi-Fi password Airbnb.in1 hai. Agar specific flat ka Wi-Fi network naam chahiye toh property ka naam bata dijiye.`,
      action: 'ask_wifi_property',
      roomId: null
    };
  }

  // 4D. Payment balance
  if (booking && wantsBalance) {
    const p = booking.property || {};
    const dueLine = booking.pending_due > 0
      ? `Remaining balance ₹${booking.pending_due.toLocaleString('en-IN')} check-in ke time clear karna hoga.`
      : `Aapki full payment ₹${booking.paid_amount.toLocaleString('en-IN')} received hai.`;
    return {
      reply: `Ji ${booking.guest_name} ji, ${p.name || booking.room_id} (${booking.checkinFmt} - ${booking.checkoutFmt}) ka details:\nTotal: ₹${booking.total_amount.toLocaleString('en-IN')} | Paid: ₹${booking.paid_amount.toLocaleString('en-IN')}\n${dueLine}`,
      action: 'none',
      roomId: booking.room_id
    };
  }

  // 5. Explicit Property Details / PDF / Photos request
  if (wantsPdf) {
    if (explicitProp) {
      return buildPropertyDetailAndPdf(explicitProp);
    }
    if (catPref && locPref) {
      return formatFilteredPropertyList(catPref, locPref, crmCtx, jiName, userText, chat);
    }
    if (locPref) {
      const listRes = formatFilteredPropertyList(null, locPref, crmCtx, jiName, userText, chat);
      if (!listRes.availabilityBlocked) listRes.funnelMeta.pendingIntent = 'ask_pdf_property';
      return listRes;
    }
    if (catPref) {
      return formatFilteredPropertyList(catPref, null, crmCtx, jiName, userText, chat);
    }
    if (chat?.lastPropertyId && (!booking || !booking.property || chat?.pendingIntent === 'reel_next_step' || chat?.pendingIntent === 'reel_choose_property')) {
      const remembered = (crmCtx?.allRooms || STATIC_PROPERTIES).find(p => p.roomId.toLowerCase() === String(chat.lastPropertyId).toLowerCase());
      if (remembered) return buildPropertyDetailAndPdf(remembered);
    }
    if (booking && booking.property) {
      return {
        reply: `Zaroor ${jiName}, aapko apni booked property ${booking.property.name} ka PDF bhejoon ya kisi aur flat/villa ka? Naam bata dijiye.`,
        action: 'ask_pdf_property',
        roomId: booking.room_id
      };
    }
    return {
      reply: `Zaroor ${jiName}, hamare paas Gomti Nagar (Black Beauty, Nawabi Stay, Starlight Penthouse, Yellow House), Indira Nagar / Bhoothnath (The Spacious Royal Villa), aur Lulu Mall / Medanta side (The Luxe Haven 1BHK, Velvet House, Celebrity Garden) properties hain.\nAapko kis area ya kaunsi property ka PDF/photos bhejoon?`,
      action: 'ask_pdf_property',
      roomId: null
    };
  }

  // 6. Location / Map request
  if (wantsLocation && !catPref && chat?.pendingIntent !== 'reel_ask_location') {
    if (targetProp) {
      return {
        reply: `Bilkul ${jiName}, ${targetProp.name} (${targetProp.address || targetProp.area}) ka Google Map pin abhi bhej raha hoon.`,
        action: 'send_location',
        roomId: targetProp.roomId,
        funnelMeta: { pendingIntent: null }
      };
    }
    return {
      reply: `Zaroor ${jiName}, hamari properties Lucknow me Gomti Nagar (Vikalp Khand / Vishesh Khand 3), Indira Nagar (Bhoothnath Market: The Spacious Royal Villa), aur Lulu Mall / Medanta (Golf City / Omaxe City) side hain.\nBatayein kaunsi property ka Google Maps pin bhejoon?`,
      action: 'ask_location_property',
      roomId: null
    };
  }

  // 7. Booking / Site Visit Scheduling (Check Live Calendar Availability First!)
  if (wantsVisitOrBook && !catPref && !locPref) {
    const visitProp = explicitProp || (chat?.lastPropertyId ? toLiveProp({ roomId: chat.lastPropertyId }) : null) || null;
    const reqV = parseStayDateRange(userText, crmCtx, chat);
    if (visitProp && crmCtx?.hasLiveCalendarData) {
      const stV = getRoomAvailabilityForRange(visitProp.roomId, reqV.checkIn, reqV.checkOut, crmCtx);
      if (stV.available === false) {
        return {
          reply: formatUnavailablePropertyReply({
            targetProp: visitProp,
            occStatus: stV,
            requestedLoc: locPref || visitProp.cluster,
            category: catPref,
            dateLabel: reqV.label,
            reqCi: reqV.checkIn,
            reqCo: reqV.checkOut,
            crmCtx,
            jiName
          }),
          action: 'none',
          roomId: null,
          availabilityBlocked: true,
          funnelMeta: { pendingIntent: 'reel_choose_property', leadStage: 'browsing' }
        };
      }
    }
    const wantsProceedBook = !lower.includes('visit') && /\b(proceed\s*(?:for|to|with)?\s*book|book\s*(?:karna|karni|kar\s*do|confirm)|confirm\s*book|finalize\s*book|lock\s*(?:this|kar)|reserve\s*kar|how\s*to\s*book|kaise\s*book|next\s*steps\s*to\s*confirm)\b/i.test(lower);
    if (wantsProceedBook && visitProp) {
      const bp = new URLSearchParams();
      bp.set('property', visitProp.roomId);
      if (reqV?.checkIn) bp.set('checkin', reqV.checkIn);
      if (reqV?.checkOut) bp.set('checkout', reqV.checkOut);
      if (chat?.lastGuestsCount) bp.set('guests', String(chat.lastGuestsCount));
      const directBookLink = `https://uniquehavenhomesstay.com/book.html?${bp.toString()}`;
      return {
        reply: `${haanjiOpen} ${visitProp.name} ${reqV?.label || 'aapke dates'} ke liye available hai (₹${Number(visitProp.rent || 0).toLocaleString('en-IN')}/night, max ${visitProp.maxGuests || 10} guests).\nConfirm karne ke liye is link par request bhej dein: ${directBookLink}\nKoi negotiation ya question ho toh bata dein.`,
        action: 'none',
        roomId: visitProp.roomId,
        funnelMeta: { pendingIntent: 'reel_choose_property', pendingDate: reqV?.label || extractedDate || null, leadStage: 'visit_or_booking_requested' }
      };
    }
    if (extractedDate && extractedTime && visitProp) {
      return {
        reply: `Theek hai ${jiName}, ${visitProp.name} ke liye aapki schedule request note ho gayi hai:\nDate: ${extractedDate}\nTime: ${extractedTime}\n\nLocation pin saath me bhej raha hoon. Hamari team (Mr. Firoz: +91 82996 00709 / Mr. Shahanshah: +91 94500 55554) aapko confirm karne ke liye turant connect karegi.`,
        action: 'send_location',
        roomId: visitProp.roomId,
        funnelMeta: { pendingIntent: null, pendingDate: extractedDate, pendingTime: extractedTime, leadStage: 'visit_or_booking_requested' }
      };
    }
    if (extractedDate && visitProp) {
      return {
        reply: `Theek hai ${jiName}, ${visitProp.name} ke liye ${extractedDate} note kar li hai.\nKis time par visit ya check-in karna chahenge? (jaise 11:00 AM, 2:00 PM, ya 5:00 PM)`,
        action: 'none',
        roomId: visitProp.roomId,
        funnelMeta: { pendingIntent: 'reel_ask_visit_time', pendingDate: extractedDate, leadStage: 'visit_or_booking_requested' }
      };
    }
    if (visitProp) {
      return {
        reply: `Zaroor ${jiName}, ${visitProp.name} ke liye kis date ko site visit ya check-in karna chahenge?`,
        action: 'none',
        roomId: visitProp.roomId,
        funnelMeta: { pendingIntent: 'reel_ask_visit_date', leadStage: 'visit_or_booking_requested' }
      };
    }
    if (lower.includes('visit')) {
      return {
        reply: `Zaroor ${jiName}, kis property ki site visit schedule karni hai? (jaise Black Beauty, Nawabi Stay, Yellow House, Celebrity Garden) - naam likh dein.`,
        action: 'none',
        roomId: null,
        funnelMeta: { pendingIntent: 'ask_visit_property', leadStage: 'browsing' }
      };
    }
  }

  // 8. Specific property selected by name
  if (explicitProp) {
    if (wantsAvailability && crmCtx?.hasLiveCalendarData) {
      const reqE = parseStayDateRange(userText, crmCtx, chat);
      const stE = getRoomAvailabilityForRange(explicitProp.roomId, reqE.checkIn, reqE.checkOut, crmCtx);
      if (stE.available === false) {
        return {
          reply: formatUnavailablePropertyReply({
            targetProp: explicitProp,
            occStatus: stE,
            requestedLoc: locPref || explicitProp.cluster,
            category: catPref,
            dateLabel: reqE.label,
            reqCi: reqE.checkIn,
            reqCo: reqE.checkOut,
            crmCtx,
            jiName
          }),
          action: 'none',
          roomId: null,
          availabilityBlocked: true,
          funnelMeta: { pendingIntent: 'reel_choose_property', leadStage: 'browsing' }
        };
      }
    }
    return buildPropertyDetailAndPdf(explicitProp);
  }

  // 9. Interactive Category & Location Funnel
  if (catPref && locPref) {
    return formatFilteredPropertyList(catPref, locPref, crmCtx, jiName, userText, chat);
  }
  if (chat?.pendingIntent === 'reel_ask_location' && locPref) {
    return formatFilteredPropertyList(chat.preferredCategory || 'flat', locPref, crmCtx, jiName, userText, chat);
  }
  if (catPref) {
    if (catPref === '2bhk') {
      return {
        reply: `Haan bilkul ${jiName}, Vishesh Khand 3, Gomti Nagar me The Pink House ka 3rd Floor part Whitehouse 2 BHK ke roop me 2BHK unit direct booking par mil jata hai.\n\nAgar aapko iska PDF & photos dekhna hai ya date & rate confirm karna hai, toh apni check-in date bata dein ya direct baat kar lein:\nMr. Firoz Khan: +91 82996 00709\nMr. Shahanshah: +91 94500 55554`,
        action: 'none',
        roomId: 'VIL-103',
        funnelMeta: { pendingIntent: 'reel_choose_property', preferredCategory: '2bhk', preferredLocation: 'vishesh', leadStage: 'browsing' }
      };
    }
    if (catPref === '1bhk') {
      const luxe = toLiveProp(STATIC_PROPERTIES.find(p => p.roomId === 'LUL-101'));
      const req1 = parseStayDateRange(userText, crmCtx, chat);
      const st1 = crmCtx?.hasLiveCalendarData ? getRoomAvailabilityForRange('LUL-101', req1.checkIn, req1.checkOut, crmCtx) : { available: null };
      if (st1.available === false) {
        return {
          reply: formatUnavailablePropertyReply({
            targetProp: luxe,
            occStatus: st1,
            requestedLoc: 'lulu',
            category: '1bhk',
            dateLabel: req1.label,
            reqCi: req1.checkIn,
            reqCo: req1.checkOut,
            crmCtx,
            jiName
          }),
          action: 'none',
          roomId: null,
          availabilityBlocked: true,
          funnelMeta: { pendingIntent: 'reel_choose_property', preferredCategory: '1bhk', preferredLocation: 'lulu', leadStage: 'browsing' }
        };
      }
      return {
        reply: `Bilkul ${jiName}, Lulu Mall & Medanta Hospital ke paas hamare paas 1BHK hai:\n${luxe.name} (Golf City) - ₹${luxe.rent.toLocaleString('en-IN')}/night (1BHK, 2 Beds, Max 3 guests, modular kitchen, Wi-Fi)${st1.available === true ? ` — ${req1.label} ke liye available hai.` : ''}\n\nWebsite: https://uniquehavenhomesstay.com\nAgar iski photos aur details chahiye toh "PDF bhejo" likh dein, ya visit/booking ke liye date bata dein.`,
        action: 'none',
        roomId: 'LUL-101',
        funnelMeta: { pendingIntent: 'reel_choose_property', preferredCategory: '1bhk', preferredLocation: 'lulu', leadStage: 'browsing' }
      };
    }
    const catNice = catPref === 'villa' ? 'Independent Luxury Villas' : '3BHK Luxury Flats';
    return {
      reply: `Bilkul ${jiName}, aapko ${catNice} kis location me dekhne hain?\n- Gomti Nagar (Vikalp Khand / Vishesh Khand - Max Hospital ke paas)\n- Lulu Mall / Medanta / Ekana (Golf City / Omaxe City)\n\nBas location ka naam likh dein, main live availability ke saath options share karta hoon.`,
      action: 'none',
      roomId: null,
      funnelMeta: { pendingIntent: 'reel_ask_location', preferredCategory: catPref, leadStage: 'browsing' }
    };
  }
  if (locPref) {
    return formatFilteredPropertyList(chat?.preferredCategory || null, locPref, crmCtx, jiName, userText, chat);
  }

  // 10. Live Availability inquiry
  if (wantsAvailability) {
    const reqA = parseStayDateRange(userText, crmCtx, chat);
    if (!crmCtx || !crmCtx.hasLiveCalendarData) {
      return {
        reply: `Ji ${jiName}, kripya apni check-in aur check-out date bata dein, hamari team live availability check karke turant batayegi.`,
        action: 'none',
        roomId: null,
        funnelMeta: { pendingIntent: 'reel_ask_visit_date', leadStage: 'browsing' }
      };
    }
    const picks = pickAvailableAlternatives(catPref, locPref, reqA.checkIn, reqA.checkOut, crmCtx, []);
    if (picks.length === 0) {
      return {
        reply: `Maaf kijiye ${jiName}, ${reqA.label} ke liye abhi sabhi properties booked hain. Kripya koi aur check-in date bata dein ya direct call karein: Mr. Firoz Khan (+91 82996 00709) / Mr. Shahanshah (+91 94500 55554).`,
        action: 'none',
        roomId: null,
        availabilityBlocked: true,
        funnelMeta: { pendingIntent: 'reel_choose_property', leadStage: 'browsing' }
      };
    }
    const lines = picks.map(p => `- ${p.name} (${p.bedrooms || 3}BHK, ${p.beds || 3} Beds, ${p.area.split(',')[0]}) - ₹${Number(p.rent).toLocaleString('en-IN')}/night`);
    return {
      reply: `${haanjiOpen} ${reqA.label} ke liye abhi yeh properties available hain:\n${lines.join('\n')}\n\nDirect book karne par aapko Airbnb wali extra service fee nahi lagti.\nKisi property ki photos PDF chahiye toh naam likh dein, ya location batayein.`,
      action: 'none',
      roomId: null,
      funnelMeta: { pendingIntent: 'reel_choose_property', leadStage: 'browsing' }
    };
  }

  // 10b. Discount / Rate Negotiation inquiry -> Always share Owner Mr. Firoz Khan's direct number (+91 82996 00709)
  const wantsDiscount = /\b(discount|discound|bargain|negotiate|negotiation|kam\s*kar|thoda\s*kam|kuch\s*kam|rate\s*kam|price\s*kam|payment\s*kam|less\s*kar|adjust|chhoot|concession|final\s*rate|final\s*price|best\s*price|best\s*rate|offer\s*rate)\b/i.test(lower);
  if (wantsDiscount) {
    const propMention = propForVisit ? ` (${propForVisit.name})` : '';
    return {
      reply: `${jiOpen}, direct booking par koi extra Airbnb fee nahi lagti${propMention}.\nRate ya payment negotiation ke liye aap direct hamare Owner Mr. Firoz Khan (+91 82996 00709) se call ya WhatsApp par baat kar sakte hain, woh best help kar denge.`,
      action: 'none',
      roomId: propForVisit?.roomId || null,
      funnelMeta: { leadStage: 'negotiating' }
    };
  }

  // 10c. Geyser / Hot Water inquiry (Ask-only rule: max 2 rooms per property have geyser installed)
  if (/\b(g[ey]+s[ea]r|g[ey]+z[ea]r|gyser|hot\s*water|garam\s*pani|gram\s*pani|water\s*heater)\b/i.test(lower)) {
    return {
      reply: `${jiOpen}, har property me maximum 2 rooms/bathrooms me hi geyser installed hai.`,
      action: 'none',
      roomId: propForVisit?.roomId || null
    };
  }

  // 11. Pricing / FAQ / Policy general
  if (wantsRate) {
    return {
      reply: `${jiOpen}, hamare direct booking rates yeh hain (koi extra Airbnb fee nahi lagti):\n- 1BHK Flat (Near Lulu Mall): ${fmtR(studioRate)}/night\n- Luxury Flats & Penthouse: ${fmtR(flatMin)} - ${fmtR(flatMax)}/night\n- Villas & Private Estates: ${fmtR(villaMin)} - ${fmtR(villaMax)}/night\n\nRates fixed rehte hain ji aur advance token se booking confirm hoti hai. Batayein kaunsi category (Flat / Villa) aur area dekhna hai?`,
      action: 'none',
      roomId: null,
      funnelMeta: { pendingIntent: 'reel_ask_category', leadStage: 'browsing' }
    };
  }

  const ragAnswer = getRelevantContext(userText, liveRooms);
  if (ragAnswer && !ragAnswer.startsWith('[GENERAL OVERVIEW]')) {
    return {
      reply: `${jiOpen} - ${ragAnswer.replace(/\[[^\]]+\]:?\s*/g, '')}\n\nKuch aur poochna ho ya kisi property ka PDF/location chahiye toh batayein.`,
      action: 'none',
      roomId: null
    };
  }

  return {
    reply: `Ji ${jiName}, thoda clear batayein aap kis cheez ke baare me pooch rahe hain - stay booking, photos/PDF, location ya caretaker help?\nUrgent call ke liye: Mr. Firoz Khan (+91 82996 00709) / Mr. Shahanshah (+91 94500 55554)`,
    action: 'none',
    roomId: null
  };
}

// ─── NIGHT MISSED-CALL FALLBACK (11:00 PM – 10:00 AM IST · CALLS ONLY) & 3–5 MIN HUMAN HANDOFF ───
const NIGHT_CALL_GRACE_MS = 2.5 * 60 * 1000; // Wait ~2.5 mins on night missed calls in case Praveen wakes up / replies manually
const NIGHT_CALL_COOLDOWN_MS = 15 * 60 * 1000; // Ignore rapid repeat rings within 15 mins
const NIGHT_CALL_NO_REPEAT_MS = 6 * 60 * 60 * 1000; // Never send the same night missed-call notice repeatedly in one night
const MANUAL_HUMAN_HOLD_MS = 4 * 60 * 1000; // Pause AI ~4 mins (3–5 min window) when Praveen replies manually, then auto-resume
const BOT_REPEAT_TEXT_WINDOW_MS = 15 * 60 * 1000; // Do not resend identical text message twice within 15 mins

const botSentMsgIds = new Set();
const lastOwnerReplyAt = new Map();
const pendingNightTimers = new Map();
const pendingAutoResumeTimers = new Map();
const nightEscalationState = new Map(); // Retained only for night missed-call deduplication
const handledNightCallIds = new Set();
const nightCallCooldown = new Map();

function recordBotSentId(id) {
  if (!id) return;
  botSentMsgIds.add(id);
  if (botSentMsgIds.size > 800) {
    const first = botSentMsgIds.values().next().value;
    if (first) botSentMsgIds.delete(first);
  }
}

function getISTHour(date = new Date()) {
  try {
    const hStr = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      hour12: false
    }).format(date);
    return parseInt(hStr, 10) % 24;
  } catch {
    const utcMins = date.getUTCHours() * 60 + date.getUTCMinutes() + 330;
    return Math.floor((utcMins % 1440) / 60);
  }
}

function parseTimeToHHMM(raw, defH = 0, defM = 0) {
  const m = String(raw || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) {
    return {
      hour: defH,
      minute: defM,
      totalMin: defH * 60 + defM,
      str: `${String(defH).padStart(2, '0')}:${String(defM).padStart(2, '0')}`
    };
  }
  const hour = Math.min(23, Math.max(0, parseInt(m[1], 10)));
  const minute = Math.min(59, Math.max(0, parseInt(m[2], 10)));
  return {
    hour,
    minute,
    totalMin: hour * 60 + minute,
    str: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  };
}

function isWithinDailyScheduleWindow(ist, rawTime, defH, defM, windowMin = 65) {
  const t = parseTimeToHHMM(rawTime, defH, defM);
  const curMin = ist.hour * 60 + ist.minute;
  const diff = (curMin - t.totalMin + 1440) % 1440;
  return diff >= 0 && diff < windowMin;
}

function isNightSleepWindowIST(date = new Date(), cfg = null) {
  const c = cfg || ((typeof loadPersistentConfig === 'function') ? (loadPersistentConfig() || {}) : {});
  const start = parseTimeToHHMM(c?.night_call_start_time, 23, 0);
  const end = parseTimeToHHMM(c?.night_call_end_time, 10, 0);
  const ist = getISTParts(date);
  const curMin = ist.hour * 60 + ist.minute;
  if (start.totalMin === end.totalMin) return false;
  if (start.totalMin > end.totalMin) {
    return curMin >= start.totalMin || curMin < end.totalMin;
  }
  return curMin >= start.totalMin && curMin < end.totalMin;
}

function getHumanPauseWindowMs(cfg = null) {
  const c = cfg || ((typeof loadPersistentConfig === 'function') ? (loadPersistentConfig() || {}) : {});
  const mins = Number(c?.human_pause_minutes);
  if (Number.isFinite(mins) && mins >= 1 && mins <= 60) {
    return Math.round(mins * 60 * 1000);
  }
  return MANUAL_HUMAN_HOLD_MS;
}

function isPropertyPdfOrMapRequest(userText = '', chat = {}) {
  const lower = String(userText || '').toLowerCase().trim();
  if (!lower) return false;
  const isConversationalWhere = /\b(kaha|kahan|kidhar)\s+(chale\s+ja(?:te|ti)?|chale\s+gaye|gaye|rehte|reh\s+gaye|ho\s+aap|gaya)\b/.test(lower);
  const asksPdf = /\b(pdf|fline|photo|photos|pic|pics|picture|pictures|image|images|brochure|catalogue|catalog|video)\b/i.test(lower)
    || (/\b(dekha|dekhna|dikhao)\b/i.test(lower) && Boolean(findPropertyMatch(userText)) && !/\b(rate|price|cost|rent)\b/i.test(lower))
    || (chat?.pendingIntent === 'ask_pdf_property' && Boolean(findPropertyMatch(userText)));
  const asksMap = (!isConversationalWhere && /\b(location|loc|map|maps|pin|direction|directions|address|rasta|route)\b/i.test(lower))
    || (chat?.pendingIntent === 'ask_location_property' && Boolean(findPropertyMatch(userText)));
  return Boolean(asksPdf || asksMap);
}

function isBareAcknowledgementOrClosing(userText = '') {
  const clean = String(userText || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return true;
  if (clean.split(/\s+/).length > 5) return false;
  return /^(ji|haan|han|ok+|okay+|kk|k|hmm+|hm+|aha+|achha|acha|accha|thik(?:\s*hai)?|theek(?:\s*hai)?|thk(?:\s*hai)?|samajh\s*gaya|got\s*it|noted|sure|alright|fine|done|thank\s*you|thanks|thnx|tysm|shukriya|dhanyawad|bye+|good\s*night|gn|good\s*morning|gm|take\s*care|welcome)$/i.test(clean);
}

function markOwnerReplied(phone) {
  const digits = String(phone || '').split('@')[0].split(':')[0].replace(/\D/g, '');
  const key = (digits.length >= 10 ? digits.slice(-10) : digits) || String(phone || '');
  if (!key) return;
  lastOwnerReplyAt.set(key, Date.now());
  const pending = pendingNightTimers.get(key);
  if (pending) {
    clearTimeout(pending.timer);
    pendingNightTimers.delete(key);
    console.log(`👤 [Night Call Fallback Cancelled] Praveen replied manually to ${key}.`);
  }
  const resumePending = pendingAutoResumeTimers.get(key);
  if (resumePending) {
    clearTimeout(resumePending.timer);
    pendingAutoResumeTimers.delete(key);
  }
}

function markHumanTakeover(phone, manualText = '', { fromJid = null, channel = 'baileys', msgId = null } = {}) {
  const cleanPhone = String(phone || '').replace(/\D/g, '');
  const key10 = cleanPhone.slice(-10);
  if (!cleanPhone) return null;
  const now = Date.now();
  markOwnerReplied(cleanPhone);

  let chat = findChatEntryByPhone(cleanPhone);
  if (!chat) {
    const storeKey = key10.length === 10 ? '91' + key10 : cleanPhone;
    chat = {
      phone: storeKey,
      name: sanitizeWhatsAppDisplayName('', storeKey),
      mode: 'human',
      manualHumanOverride: true,
      manualPauseActive: true,
      permanentHumanLock: false,
      humanPausedAt: now,
      lastManualReplyAt: now,
      channel,
      lastMessage: String(manualText || '').trim(),
      lastTime: new Date(now).toISOString(),
      pendingIntent: null,
      lastPropertyId: null,
      history: []
    };
    chatsStore.set(storeKey, chat);
  } else {
    chat.mode = 'human';
    chat.manualHumanOverride = true;
    chat.manualPauseActive = true;
    chat.humanPausedAt = now;
    chat.lastManualReplyAt = now;
    if (channel) chat.channel = channel;
    if (manualText) {
      chat.lastMessage = String(manualText).trim();
      chat.lastTime = new Date(now).toISOString();
    }
  }

  const trimmed = String(manualText || '').trim();
  if (trimmed) {
    const propMentioned = findPropertyMatch(trimmed);
    if (propMentioned) {
      chat.lastPropertyId = propMentioned.roomId;
    }
    const alreadyLogged = msgId && chat.history.some(h => h.id === msgId);
    if (!alreadyLogged) {
      chat.history.push({
        id: msgId || ('manual_' + now),
        fromMe: true,
        manual: true,
        text: trimmed,
        time: new Date(now).toISOString()
      });
      if (chat.history.length > 50) chat.history.shift();
    }
  }
  saveChatsStore();
  console.log(`👤 [Human Active Pause ~4m] Praveen manually replied to ${key10 || cleanPhone}${trimmed ? ` ("${trimmed.slice(0, 60)}")` : ''} — bot paused for ${Math.round(getHumanPauseWindowMs() / 60000)} mins (PDF/Map still active).`);
  return chat;
}

function scheduleAutoResumeCheck(fromJid, phone, chat, channel, holdMs) {
  const key = String(phone || '').replace(/\D/g, '').slice(-10) || String(phone || '');
  if (!key || !chat) return;
  const lastManualTs = Math.max(Number(chat.lastManualReplyAt || 0), Number(chat.humanPausedAt || 0));
  if (!lastManualTs) return;
  const remainingMs = Math.max(1500, (lastManualTs + holdMs + 1500) - Date.now());

  const existing = pendingAutoResumeTimers.get(key);
  if (existing) clearTimeout(existing.timer);

  const timer = setTimeout(async () => {
    pendingAutoResumeTimers.delete(key);
    try {
      const latestChat = findChatEntryByPhone(phone) || chat;
      if (!latestChat || latestChat.permanentHumanLock === true) return;
      const latestCfg = (typeof loadPersistentConfig === 'function') ? (loadPersistentConfig() || {}) : {};
      if (latestCfg.ai_auto_reply_enabled !== true) return;
      const latestHold = getHumanPauseWindowMs(latestCfg);
      const curManualTs = Math.max(Number(latestChat.lastManualReplyAt || 0), Number(latestChat.humanPausedAt || 0));
      if (curManualTs && (Date.now() - curManualTs < latestHold)) {
        // Praveen replied again during pause — push check forward without interrupting
        scheduleAutoResumeCheck(fromJid, phone, latestChat, channel, latestHold);
        return;
      }

      // Resume AI cleanly
      latestChat.mode = 'ai';
      latestChat.manualHumanOverride = false;
      latestChat.manualPauseActive = false;

      // Check if guest left unanswered non-trivial question(s) after Praveen's last reply
      const hist = Array.isArray(latestChat.history) ? latestChat.history : [];
      const unanswered = [];
      for (let i = hist.length - 1; i >= 0; i--) {
        if (hist[i].fromMe) break;
        if (hist[i].text) unanswered.unshift(hist[i].text);
      }
      saveChatsStore();

      const combinedPending = unanswered.join(' ').replace(/\[Voice Note\]:\s*/gi, '').trim();
      if (!combinedPending || isBareAcknowledgementOrClosing(combinedPending)) {
        console.log(`🤖 [Auto-Resume Ready] ${key} human pause expired after ${Math.round(latestHold / 60000)}m inactivity — AI ready for next message.`);
        return;
      }

      console.log(`🤖 [Auto-Resume Answering] ${key} silent > ${Math.round(latestHold / 60000)}m — AI naturally replying to pending query: "${combinedPending.slice(0, 80)}"`);
      await handleGuestMessage(fromJid, phone, latestChat.name, combinedPending, Math.floor(Date.now() / 1000), channel, { isAutoResumeFlush: true });
    } catch (err) {
      console.warn(`⚠️ Auto-resume timer warning for ${key}:`, err.message);
    }
  }, remainingMs);

  pendingAutoResumeTimers.set(key, { timer, scheduledAt: Date.now() });
}

// Text/voice messages should NEVER send automated "late night unavailable" escalation — only missed calls at night trigger owner helpline once.
function scheduleNightSleepFallback() {
  return false;
}

function handleNightMissedCall(fromJid, phone, callId, isVideo = false) {
  const cfg = (typeof loadPersistentConfig === 'function') ? (loadPersistentConfig() || {}) : {};
  if (cfg.auto_send_enabled === false || cfg.night_missed_call_enabled === false) return false;
  if (!isNightSleepWindowIST(new Date(), cfg)) return false;
  if (callId) {
    if (handledNightCallIds.has(callId)) return false;
    handledNightCallIds.add(callId);
    if (handledNightCallIds.size > 300) {
      const first = handledNightCallIds.values().next().value;
      if (first) handledNightCallIds.delete(first);
    }
  }

  const digits = String(phone || '').split('@')[0].split(':')[0].replace(/\D/g, '');
  const key = (digits.length >= 10 ? digits.slice(-10) : digits) || String(phone || '');
  if (key && getInternalPhoneExclusionSet().has(key)) return false;
  const now = Date.now();
  const prevAt = nightCallCooldown.get(key) || 0;
  if (now - prevAt < NIGHT_CALL_COOLDOWN_MS) return false;

  // Never send the same night missed-call notice repeatedly in one night window
  const prevNightEsc = nightEscalationState.get(key);
  if (prevNightEsc && (now - prevNightEsc.lastSentAt < NIGHT_CALL_NO_REPEAT_MS)) {
    return false;
  }

  nightCallCooldown.set(key, now);
  const triggeredAt = now;
  const callKind = isVideo ? 'video call' : 'call';
  const graceSec = Number(cfg.night_call_grace_sec);
  const graceMs = (Number.isFinite(graceSec) && graceSec >= 10 && graceSec <= 600)
    ? graceSec * 1000
    : NIGHT_CALL_GRACE_MS;
  console.log(`📞 [Night Missed Call] Detected missed ${callKind} from ${phone} — waiting ${Math.round(graceMs / 1000)}s for Praveen reply...`);

  const existing = pendingNightTimers.get(key);
  if (existing) clearTimeout(existing.timer);

  const timer = setTimeout(async () => {
    pendingNightTimers.delete(key);
    const liveCfg = (typeof loadPersistentConfig === 'function') ? (loadPersistentConfig() || {}) : {};
    if (liveCfg.auto_send_enabled === false || liveCfg.night_missed_call_enabled === false) return;
    const manualTs = lastOwnerReplyAt.get(key) || 0;
    if (manualTs >= triggeredAt) return;
    const repeatGuard = nightEscalationState.get(key);
    if (repeatGuard && (Date.now() - repeatGuard.lastSentAt < NIGHT_CALL_NO_REPEAT_MS)) return;

    let crmCtx = null;
    try { crmCtx = await Promise.race([fetchGuestCrmContext(phone), new Promise(r=>setTimeout(()=>r(null),5000))]); } catch {}
    const booking = crmCtx?.primaryBooking || null;
    const past = crmCtx?.pastBooking || null;
    const chat = findChatEntryByPhone(phone) || chatsStore.get(phone);
    const rawGuest = booking?.guest_name || past?.guest_name || chat?.inquiryProfile?.guestName || '';
    const guestFirst = isPlausibleHumanName(rawGuest) ? rawGuest.split(/\s+/)[0] : '';
    const jiOpen = guestFirst ? `${guestFirst} ji` : 'ji';

    let msgText;
    if (booking) {
      const pName = booking.property?.name || booking.room_id || 'Stay';
      const ct = booking.property?.caretaker || {};
      const ctLine = ct.phone
        ? `- Caretaker (${ct.name || 'Property Staff'}): ${fmtCaretakerPhone(ct.phone)}\n`
        : '';
      msgText = `Namaste ${jiOpen}, abhi aapki ${callKind} receive nahi ho payi.\n\n${pName} ke liye kisi bhi urgent help par aap inhe call kar sakte hain:\n${ctLine}- Mr. Firoz Khan: +91 82996 00709\n- Mr. Shahanshah: +91 94500 55554`;
    } else {
      msgText = `Namaste ${jiOpen}, abhi aapki ${callKind} receive nahi ho payi. Urgent stay ya booking baat karne ke liye aap Mr. Firoz Khan (+91 82996 00709) ya Mr. Shahanshah (+91 94500 55554) se call ya WhatsApp par baat kar sakte hain.`;
    }

    nightEscalationState.set(key, { stage: 'sent_once', lastSentAt: Date.now() });
    try {
      if (sock) {
        const sent = await sock.sendMessage(fromJid, { text: msgText });
        recordBotSentId(sent?.key?.id);
      }
      if (chat) {
        chat.history.push({ id: 'nightcall_' + Date.now(), fromMe: true, text: msgText, time: new Date().toISOString() });
        if (chat.history.length > 50) chat.history.shift();
        saveChatsStore();
      }
      console.log(`📞🌙 [Night Missed Call Auto-Reply Sent Once] to ${phone}`);
      sendBackgroundWebPush({
        title: `📞 Missed Night Call · ${guestFirst || phone}`,
        body: booking ? `${booking.property?.name || booking.room_id} • Caretaker, Firoz & Shahanshah shared` : `Shared Firoz & Shahanshah helpline`,
        category: 'whatsapp',
        roomId: booking?.room_id || null,
        page: 'whatsapp-hub',
        entityId: booking?.booking_id || key,
        entityType: 'whatsapp',
        tag: `nightcall-${key}`
      }).catch(() => {});
    } catch (err) {
      console.warn(`⚠️ Failed to send Night Missed Call reply to ${phone}:`, err.message);
    }
  }, graceMs);

  pendingNightTimers.set(key, { timer, triggeredAt, targetStage: 'missed_call' });
  return true;
}

// Anti-ban randomized human pacing helper between outbound batch sends
function humanPaceDelay(minMs = 1800, maxMs = 3800) {
  const span = Math.max(0, maxMs - minMs);
  const ms = minMs + Math.floor(Math.random() * (span + 1));
  return new Promise(r => setTimeout(r, ms));
}

function isRecentDuplicateBotReply(chat, replyText, now = Date.now()) {
  const norm = String(replyText || '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (!norm || !chat || !Array.isArray(chat.history)) return false;
  for (let i = chat.history.length - 1; i >= 0; i--) {
    const h = chat.history[i];
    if (!h || !h.fromMe || !h.text) continue;
    const hTs = h.time ? Date.parse(h.time) : 0;
    if (hTs && (now - hTs > BOT_REPEAT_TEXT_WINDOW_MS)) break;
    const hNorm = String(h.text).toLowerCase().replace(/\s+/g, ' ').trim();
    if (hNorm === norm) return true;
  }
  return false;
}

async function ensurePropertyPdfPath(prop) {
  const existing = getPropertyPdfPath(prop);
  if (existing) return existing;
  const rawDrive = String(prop?.driveUrl || '').trim();
  const idMatch = rawDrive.match(/\/d\/([a-zA-Z0-9_-]+)/) || rawDrive.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (!idMatch || !prop?.pdfFile) return null;
  const fileId = idMatch[1];
  const destPath = path.join(PDF_DIR, prop.pdfFile);
  try {
    fs.mkdirSync(PDF_DIR, { recursive: true });
    const dlUrl = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
    const res = await fetch(dlUrl, { redirect: 'follow', signal: AbortSignal.timeout(12000) });
    if (!res.ok) return null;
    const len = Number(res.headers.get('content-length') || 0);
    if (len > 22 * 1024 * 1024) return null; // avoid huge multi-10s-of-MB blocking downloads during live chat
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1024 || buf.length > 22 * 1024 * 1024 || !buf.slice(0, 5).toString('ascii').startsWith('%PDF-')) {
      return null;
    }
    fs.writeFileSync(destPath, buf);
    console.log(`📥 Cached property PDF from Drive: ${prop.pdfFile} (${(buf.length / (1024 * 1024)).toFixed(2)} MB)`);
    return destPath;
  } catch (e) {
    console.warn(`⚠️ Drive PDF auto-cache skipped for ${prop.roomId}:`, e.message);
    return null;
  }
}

// ─── TYPING INDICATOR + HUMAN CONCIERGE DISPATCHER ───
function startTypingPulse(jidTargets = []) {
  if (!sock || connectionStatus !== 'connected') return { stop: async () => {} };
  const jids = [...new Set(
    (Array.isArray(jidTargets) ? jidTargets : [jidTargets])
      .map(j => String(j || '').trim())
      .filter(j => j && (j.endsWith('@s.whatsapp.net') || j.endsWith('@lid')))
  )];
  if (!jids.length) return { stop: async () => {} };

  let stopped = false;
  const sendComposing = async () => {
    if (stopped || !sock || connectionStatus !== 'connected') return;
    try { await sock.sendPresenceUpdate('available'); } catch {}
    for (const j of jids) {
      try { await sock.presenceSubscribe(j); } catch {}
      try { await sock.sendPresenceUpdate('composing', j); } catch {}
    }
  };
  sendComposing();
  const interval = setInterval(sendComposing, 4000);
  const clearPresence = async () => {
    if (sock && connectionStatus === 'connected') {
      for (const j of jids) { try { await sock.sendPresenceUpdate('paused', j); } catch {} }
    }
  };
  const safetyTimer = setTimeout(() => {
    if (!stopped) { stopped = true; clearInterval(interval); clearPresence(); }
  }, 20000);
  return {
    stop: async () => {
      const wasStopped = stopped;
      stopped = true;
      clearInterval(interval);
      clearTimeout(safetyTimer);
      await clearPresence();
    }
  };
}

function waSendWithTimeout(promise, ms, label) {
  return Promise.race([promise, new Promise((_, rej) => setTimeout(() => { const e = new Error(label); e.code='WA_SEND_TIMEOUT'; rej(e); }, ms))]);
}
async function sendHumanWhatsAppReply(fromJid, phone, rawReplyText, extraAction, channel, chat, opts = {}) {
  let sentId = null;
  const now = Date.now();
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let replyText = sanitizeGuestReplyText(rawReplyText) || 'Namaste ji, batayein kya help chahiye aapko?';
  const duplicateText = isRecentDuplicateBotReply(chat, replyText, now);
  if (duplicateText && !extraAction) {
    console.log(`🛡️ [No Repeat Guard] Skipped duplicate message to ${phone} within ${Math.round(BOT_REPEAT_TEXT_WINDOW_MS / 60000)}m.`);
    return { skippedDuplicate: true };
  }

  const wantsPdfPreCheck = (extraAction?.type === 'send_pdf' || extraAction?.type === 'send_pdf_and_location') && extraAction.prop;
  const preResolvedPdfPath = wantsPdfPreCheck ? await ensurePropertyPdfPath(extraAction.prop) : null;
  if (wantsPdfPreCheck && !preResolvedPdfPath && !extraAction.prop?.driveUrl && /\b(pdf|brochure)\b/i.test(replyText)) {
    const p = extraAction.prop;
    replyText = `Ji, ${p.name} (${p.area || 'Lucknow'}) ke details: ${p.type || ''}, Rate ₹${Number(p.rent || 0).toLocaleString('en-IN')}/night. Photos abhi direct bhejwa rahe hain, rate negotiation ya urgent help ke liye Mr. Firoz Khan (+91 82996 00709) se baat kar sakte hain.`;
  }

  if (channel === 'meta') {
    if (!duplicateText) {
      const metaRes = await sendMetaMessage(phone, replyText);
      sentId = metaRes?.messages?.[0]?.id;
      recordBotSentId(sentId);
    }
    const wantsPdfAction = extraAction?.type === 'send_pdf' || extraAction?.type === 'send_pdf_and_location';
    const wantsLocAction = extraAction?.type === 'send_location' || extraAction?.type === 'send_pdf_and_location';
    if (wantsPdfAction && extraAction.prop?.driveUrl) {
      await sendMetaMessage(phone, `${extraAction.prop.name} Brochure & Photos:\n${extraAction.prop.driveUrl}`);
    }
    if (wantsLocAction && extraAction.prop?.map) {
      await sendMetaMessage(phone, `${extraAction.prop.name} Map:\n${extraAction.prop.map}`);
    }
    if (extraAction?.type === 'send_payment_qr' || extraAction?.type === 'send_company_payment_qr') {
      const pCfg = extraAction.paymentQr || getPaymentQrConfig();
      const isCompany = extraAction.type === 'send_company_payment_qr';
      const qrUrl = isCompany ? pCfg.companyQrUrl : pCfg.firozQrUrl;
      const qrCap = isCompany
        ? `${pCfg.companyAccountName} - GST Payment QR${pCfg.companyUpiId ? `\nUPI ID: ${pCfg.companyUpiId}` : ''}${pCfg.companyMobile ? `\nMobile: ${pCfg.companyMobile}` : ''}`
        : `Payment QR - The Unique Haven Homes\nPayee: ${pCfg.firozAccountName} (Kotak Bank)\nPhonePe / GPay / Paytm No: ${pCfg.firozPhone}\nUPI ID: ${pCfg.firozUpiId}`;
      if (qrUrl) {
        await sendMetaImageMessage(phone, qrUrl, qrCap).catch(async () => {
          await sendMetaMessage(phone, qrCap);
        });
      } else {
        await sendMetaMessage(phone, qrCap);
      }
    }
  } else if (sock) {
    let activeJid = fromJid;
    const pnJid = formatJid(phone);
    const presenceJids = [...new Set([fromJid, opts?.rawRemoteJid, pnJid].filter(j => j && (j.endsWith('@s.whatsapp.net') || j.endsWith('@lid'))))];
    if (!duplicateText) {
      // Keep realistic human typing indicator visible across primary & LID/PN JIDs right up to dispatch
      try { await sock.sendPresenceUpdate('available'); } catch {}
      for (const j of presenceJids) {
        try { await sock.presenceSubscribe(j); } catch {}
        try { await sock.sendPresenceUpdate('composing', j); } catch {}
      }
      const typingDelayMs = Math.min(1500, Math.max(600, 500 + Math.round(String(replyText || '').length * 6)));
      await sleep(typingDelayMs);
      for (const j of presenceJids) {
        try { await sock.sendPresenceUpdate('paused', j); } catch {}
      }

      let sent = null;
      try {
        sent = await waSendWithTimeout(sock.sendMessage(activeJid, { text: replyText }), 30000, 'wa_text_timeout_30s');
      } catch (sendErr) {
        const fallbackJid = pnJid;
        if (fallbackJid && fallbackJid !== activeJid) {
          activeJid = fallbackJid;
          sent = await waSendWithTimeout(sock.sendMessage(activeJid, { text: replyText }), 30000, 'wa_text_timeout_30s');
        } else {
          throw sendErr;
        }
      }
      sentId = sent?.key?.id;
      recordBotSentId(sentId);
    }

    const wantsPdfAction = (extraAction?.type === 'send_pdf' || extraAction?.type === 'send_pdf_and_location') && extraAction.prop;
    const wantsLocAction = (extraAction?.type === 'send_location' || extraAction?.type === 'send_pdf_and_location') && extraAction.prop;

    // Optional rich media follow-up: Compressed PDF and/or Native Location Pin
    if (wantsPdfAction) {
      const prop = extraAction.prop;
      const pdfPath = preResolvedPdfPath || getPropertyPdfPath(prop);
      if (pdfPath) {
        try { await sock.sendPresenceUpdate('composing', activeJid); } catch {}
        await sleep(750);
        try { await sock.sendPresenceUpdate('paused', activeJid); } catch {}
        let pdfSent;
        try {
          pdfSent = await waSendWithTimeout(sock.sendMessage(activeJid, {
            document: fs.readFileSync(pdfPath),
            mimetype: 'application/pdf',
            fileName: prop.pdfTitle || `${prop.name} - TUHH.pdf`,
            caption: `${prop.name} (${prop.area})\nIs PDF me saare rooms ki photos aur details hain ji.`
          }), 45000, 'wa_pdf_timeout_45s');
        } catch (pdfErr) {
          console.warn(`⚠️ PDF send failed/timeout (${prop.roomId}): ${pdfErr.message}; sending link fallback`);
          const fbText = prop.driveUrl ? `${prop.name} Photos & PDF Guide:\n${prop.driveUrl}` : `${prop.name} ki PDF thodi der me bhej rahe hain ji.`;
          pdfSent = await waSendWithTimeout(sock.sendMessage(activeJid, { text: fbText }), 30000, 'wa_pdf_fallback_timeout_30s');
        } finally {
          try { await sock.sendPresenceUpdate('paused', activeJid); } catch {}
        }
        recordBotSentId(pdfSent?.key?.id);
        if (chat) {
          chat.lastPdfSentAt = Date.now();
          chat.lastPdfRoomId = prop.roomId;
        }
        console.log(`📄 Sent Property PDF (${prop.roomId}) to ${phone}`);
      } else if (prop.driveUrl) {
        const drvSent = await sock.sendMessage(activeJid, {
          text: `${prop.name} Photos & PDF Guide:\n${prop.driveUrl}`
        });
        recordBotSentId(drvSent?.key?.id);
        if (chat) {
          chat.lastPdfSentAt = Date.now();
          chat.lastPdfRoomId = prop.roomId;
        }
      }
    }
    if (wantsLocAction) {
      const prop = extraAction.prop;
      if (prop.lat && prop.lng) {
        try { await sock.sendPresenceUpdate('composing', activeJid); } catch {}
        await sleep(600);
        try { await sock.sendPresenceUpdate('paused', activeJid); } catch {}
        const locSent = await waSendWithTimeout(sock.sendMessage(activeJid, {
          location: {
            degreesLatitude: Number(prop.lat),
            degreesLongitude: Number(prop.lng),
            name: `${prop.name} — The Unique Haven Homes`,
            address: prop.address || prop.area || 'Lucknow'
          }
        }), 30000, 'wa_location_timeout_30s');
        recordBotSentId(locSent?.key?.id);
        if (chat) {
          chat.lastLocSentAt = Date.now();
          chat.lastLocRoomId = prop.roomId;
        }
        console.log(`📍 Sent Native Location Pin (${prop.roomId}) to ${phone}`);
      }
      if (prop.map && (duplicateText || !replyText.includes(prop.map))) {
        const mapSent = await sock.sendMessage(activeJid, {
          text: `Google Maps Link: ${prop.map}\nAddress: ${prop.address || prop.area}`
        });
        recordBotSentId(mapSent?.key?.id);
        if (chat) {
          chat.lastLocSentAt = Date.now();
          chat.lastLocRoomId = prop.roomId;
        }
      }
    }
    if (extraAction?.type === 'send_payment_qr' || extraAction?.type === 'send_company_payment_qr') {
      const pCfg = extraAction.paymentQr || getPaymentQrConfig();
      const isCompany = extraAction.type === 'send_company_payment_qr';
      const qrFilePath = isCompany ? pCfg.companyQrPath : pCfg.firozQrPath;
      const qrCaption = isCompany
        ? `${pCfg.companyAccountName} - Online GST Payment QR${pCfg.companyUpiId ? `\nUPI ID: ${pCfg.companyUpiId}` : ''}${pCfg.companyMobile ? `\nMobile: ${pCfg.companyMobile}` : ''}`
        : `The Unique Haven Homes - Official Payment QR\nPayee: ${pCfg.firozAccountName} (Kotak Bank)\nPhonePe / GPay / Paytm No: ${pCfg.firozPhone}\nUPI ID: ${pCfg.firozUpiId}`;
      if (qrFilePath && fs.existsSync(qrFilePath)) {
        try { await sock.sendPresenceUpdate('composing', activeJid); } catch {}
        await sleep(700);
        try { await sock.sendPresenceUpdate('paused', activeJid); } catch {}
        const qrSent = await sock.sendMessage(activeJid, {
          image: fs.readFileSync(qrFilePath),
          caption: qrCaption
        });
        recordBotSentId(qrSent?.key?.id);
        if (chat) chat.lastPaymentQrSentAt = Date.now();
        console.log(`💳 Sent ${isCompany ? 'Company GST' : 'Branded Firoz'} Payment QR image to ${phone}`);
      } else {
        const fallbackSent = await sock.sendMessage(activeJid, { text: qrCaption });
        recordBotSentId(fallbackSent?.key?.id);
        if (chat) chat.lastPaymentQrSentAt = Date.now();
      }
    }
  }

  userLastReply.set(phone, now);

  if (!duplicateText) {
    chat.history.push({
      id: sentId || ('out_' + Date.now()),
      fromMe: true,
      text: replyText,
      time: new Date().toISOString()
    });
    if (chat.history.length > 50) chat.history.shift();
  }
  saveChatsStore();
}

// Shared Baileys + Meta voice note pipeline -> transcribes Hindi/English audio then routes through Concierge
async function handleIncomingVoiceNoteBuffer(fromJid, phone, name, audioBuf, mimeType, msgTime, channel = 'baileys', rawRemoteJid = null) {
  if (!Buffer.isBuffer(audioBuf) || audioBuf.length === 0) {
    await handleGuestMessage(fromJid, phone, name, '', msgTime, channel, {
      isVoiceNote: true,
      voiceUnclear: true,
      voiceReason: 'empty_buffer',
      rawRemoteJid
    });
    return { ok: false, reason: 'empty_buffer' };
  }
  if (audioBuf.length > 12 * 1024 * 1024) {
    await handleGuestMessage(fromJid, phone, name, '', msgTime, channel, {
      isVoiceNote: true,
      voiceTooLong: true,
      rawRemoteJid
    });
    return { ok: false, reason: 'audio_too_large' };
  }
  const tr = await transcribeVoiceNoteWithGemini(audioBuf, mimeType || 'audio/ogg');
  if (tr?.ok && tr.audible && tr.transcript) {
    console.log(`🎤 [Voice Note (${tr.language})] ${phone}: "${tr.transcript}"`);
    await handleGuestMessage(fromJid, phone, name, tr.transcript, msgTime, channel, {
      isVoiceNote: true,
      voiceLanguage: tr.language,
      rawRemoteJid
    });
    return { ok: true, ...tr };
  }
  console.warn(`🎤 [Voice Note Unclear] ${phone}: reason=${tr?.reason || 'inaudible'}`);
  await handleGuestMessage(fromJid, phone, name, '', msgTime, channel, {
    isVoiceNote: true,
    voiceUnclear: true,
    voiceReason: tr?.reason || 'inaudible',
    rawRemoteJid
  });
  return { ok: false, reason: tr?.reason || 'inaudible' };
}

// ─── SMART AI AGENT FOR THE UNIQUE HAVEN HOMES ───
async function handleGuestMessage(fromJid, phone, name, text, msgTime, channel = 'baileys', opts = {}) {
  const isVoiceNote = Boolean(opts?.isVoiceNote);
  const isAutoResumeFlush = Boolean(opts?.isAutoResumeFlush);
  const queryText = String(text || '').trim();
  const safeDisplayName = sanitizeWhatsAppDisplayName(name, phone);
  const historyText = isVoiceNote
    ? (queryText ? `[Voice Note]: ${queryText}` : '[Voice Note - Audio unclear]')
    : queryText;
  console.log(`📩 ${isAutoResumeFlush ? 'Auto-Resume Check' : 'Incoming WhatsApp'} from ${phone} (${safeDisplayName}) via ${channel.toUpperCase()}: "${historyText}"`);

  // 1. Get or create conversation record
  const persistentConfig = (typeof loadPersistentConfig === 'function') ? (loadPersistentConfig() || {}) : {};
  const isAiGlobalEnabled = persistentConfig.ai_auto_reply_enabled === true; // Default is strictly OFF unless explicitly enabled!

  let chat = findChatEntryByPhone(phone);
  if (!chat) {
    chat = {
      phone,
      name: safeDisplayName,
      nameVerified: false,
      mode: 'ai',
      manualHumanOverride: false,
      manualPauseActive: false,
      channel,
      lastMessage: historyText,
      lastTime: new Date(msgTime * 1000).toISOString(),
      pendingIntent: null,
      lastPropertyId: null,
      history: []
    };
    chatsStore.set(phone, chat);
  } else {
    if (chat.inquiryProfile?.guestName && !isPlausibleHumanName(chat.inquiryProfile.guestName)) {
      chat.inquiryProfile.guestName = null;
      chat.nameVerified = false;
    }
    if (chat.name && !isPlausibleHumanName(chat.name)) {
      chat.nameVerified = false;
    }
    if (!chat.nameVerified && (!isPlausibleHumanName(chat.name) || safeDisplayName !== `Guest ${String(phone).replace(/\D/g, '').slice(-4)}`)) {
      chat.name = isPlausibleHumanName(safeDisplayName) ? safeDisplayName : (isPlausibleHumanName(chat.name) ? chat.name : safeDisplayName);
    }
    chat.channel = channel || chat.channel;
    if (!isAutoResumeFlush) {
      chat.lastMessage = historyText;
      chat.lastTime = new Date(msgTime * 1000).toISOString();
    }
  }

  // Cancel any pending night call escalation when guest interacts? Only owner reply cancels night call; text queries stay normal AI.
  if (!isAutoResumeFlush) {
    chat.history.push({
      id: 'in_' + Date.now(),
      fromMe: false,
      text: historyText,
      time: new Date().toISOString()
    });
    if (chat.history.length > 50) chat.history.shift();
    saveChatsStore();
  }

  // 1.5 CHECK GLOBAL AI AUTO-REPLY MASTER SWITCH (Do NOT schedule night call fallback on chat messages)
  if (!isAiGlobalEnabled) {
    console.log(`🤖 [Global AI Auto-Reply is OFF] Muted automated reply for ${phone}. Staff will reply manually.`);
    return;
  }

  // 2. CHECK HUMAN TAKEOVER PAUSE (~4 min window) vs HARD CRM LOCK
  if (chat.permanentHumanLock === true) {
    console.log(`🔒 [Permanent Human Lock Active] AI reply muted for ${phone}.`);
    return;
  }

  const holdMs = getHumanPauseWindowMs(persistentConfig);
  const lastManualTs = Math.max(Number(chat.lastManualReplyAt || 0), Number(chat.humanPausedAt || 0));
  const pausedAgeMs = lastManualTs ? (Date.now() - lastManualTs) : Infinity;
  const isTemporaryHumanPause = Boolean((chat.manualPauseActive || (chat.mode === 'human' && chat.manualHumanOverride === true)) && lastManualTs && pausedAgeMs < holdMs);

  let bypassPauseForPdfOrMap = false;
  if (isTemporaryHumanPause) {
    // Remember any property mentioned even during manual chat so a follow-up "iska pdf aur map bhejo" knows which property
    const mentionedDuringPause = findPropertyMatch(queryText);
    if (mentionedDuringPause) {
      chat.lastPropertyId = mentionedDuringPause.roomId;
      saveChatsStore();
    }

    if (isPropertyPdfOrMapRequest(queryText, chat)) {
      bypassPauseForPdfOrMap = true;
      console.log(`📄📍 [Human Pause PDF/Map Bypass] Praveen active (${Math.round(pausedAgeMs / 1000)}s ago), sending requested property PDF/Map for ${phone} while keeping human pause active.`);
    } else {
      console.log(`👤 [Human Pause Active] Praveen replied ${Math.round(pausedAgeMs / 1000)}s ago (< ${Math.round(holdMs / 60000)}m) — staying quiet for ${phone}.`);
      scheduleAutoResumeCheck(fromJid, phone, chat, channel, holdMs);
      return;
    }
  } else if (chat.manualPauseActive || chat.mode === 'human') {
    chat.mode = 'ai';
    chat.manualHumanOverride = false;
    chat.manualPauseActive = false;
    saveChatsStore();
  }

  // 3. Debounce rapid identical messages (2 seconds debounce to prevent accidental double-tap)
  const lastReply = userLastReply.get(phone) || 0;
  const now = Date.now();
  if (!isAutoResumeFlush && now - lastReply < 2000) {
    console.log(`⏳ Rapid message debounce active for ${phone}. Skipping.`);
    return;
  }

  // Capture any explicit structured/conversational guest name immediately (e.g. "• Name: Priyanshi Singh")
  const explicitMsgName = extractGuestNameFromText(queryText, { allowBareName: false });
  if (explicitMsgName) {
    if (!chat.inquiryProfile || typeof chat.inquiryProfile !== 'object') chat.inquiryProfile = {};
    chat.inquiryProfile.guestName = explicitMsgName;
    chat.name = explicitMsgName;
    chat.nameVerified = true;
  }
  const explicitGuestCnt = queryText.match(/\bguests?\s*[:\-]\s*(\d{1,2})\b/i);
  if (explicitGuestCnt) chat.lastGuestsCount = parseInt(explicitGuestCnt[1], 10) || chat.lastGuestsCount;

  // 3.5 Handle unclear / overly long voice note gracefully in natural Hinglish
  if (opts?.voiceTooLong || opts?.voiceUnclear || !queryText) {
    const clarifyReply = opts?.voiceTooLong
      ? 'Ji aapka voice note thoda lamba tha, kya aap chhota voice note ya message me likh kar bata denge kya help chahiye?'
      : 'Ji aapka voice note clear nahi sun paya, kya aap dobara bol kar ya type karke bata denge?';
    try {
      await sendHumanWhatsAppReply(fromJid, phone, clarifyReply, null, channel, chat, opts);
    } catch (err) {
      console.error(`❌ Failed to send voice clarification to ${phone}:`, err.message);
    }
    return;
  }

  // Start immediate live "typing..." presence pulse while checking calendar & crafting reply
  const typingPulse = (channel === 'baileys')
    ? startTypingPulse([fromJid, opts?.rawRemoteJid, formatJid(phone)])
    : null;

  let crmCtx = null;
  let decision = null;
  try {
    // 4. CRM LOOKUP + LIVE AVAILABILITY + CONCIERGE REASONING
    try {
      crmCtx = await fetchGuestCrmContext(phone);
      if (crmCtx?.primaryBooking?.guest_name && isPlausibleHumanName(crmCtx.primaryBooking.guest_name)) {
        chat.name = crmCtx.primaryBooking.guest_name;
        chat.nameVerified = true;
      } else if (crmCtx?.pastBooking?.guest_name && isPlausibleHumanName(crmCtx.pastBooking.guest_name)) {
        chat.name = crmCtx.pastBooking.guest_name;
        chat.nameVerified = true;
      }
    } catch (err) {
      console.warn('⚠️ CRM lookup failed during incoming message:', err.message);
    }

    decision = await generateTuhhConciergeDecision(queryText, chat.history.slice(0, -1), crmCtx, chat, { phone, dryRun: false, hasImage: Boolean(opts?.hasImage) });
  } finally {
    if (typingPulse) await typingPulse.stop(true).catch(() => {});
  }

  if (chat.inquiryProfile?.guestName && isPlausibleHumanName(chat.inquiryProfile.guestName)) {
    chat.name = chat.inquiryProfile.guestName;
    chat.nameVerified = true;
  }
  const addrFinal = getGuestAddressing(crmCtx, chat);
  const rawFinalReply = sanitizeGuestReplyText(decision?.reply || 'Namaste ji, The Unique Haven Homes me aapka swagat hai. Batayein kaise help kar sakta hoon?');
  const replyText = stripRedundantRepeatedGuestName(rawFinalReply, addrFinal.rawFirst, addrFinal.useName);
  const action = decision?.action || 'none';
  const targetRoomId = decision?.roomId || null;

  let targetProp = null;
  if (targetRoomId && crmCtx) {
    targetProp = crmCtx.allRooms.find(r => r.roomId.toLowerCase() === String(targetRoomId).toLowerCase()) || mergePropertyWithDb(targetRoomId, crmCtx.dbRooms, crmCtx.pdfGuides);
  } else if (targetRoomId) {
    targetProp = STATIC_PROPERTIES.find(p => p.roomId.toLowerCase() === String(targetRoomId).toLowerCase()) || null;
  }

  // Keep human pause state intact if this reply was only a PDF/Map bypass during Praveen's active session
  const savedPaused = bypassPauseForPdfOrMap
    ? { mode: chat.mode, manualHumanOverride: chat.manualHumanOverride, manualPauseActive: chat.manualPauseActive, humanPausedAt: chat.humanPausedAt, lastManualReplyAt: chat.lastManualReplyAt }
    : null;

  // Update chat memory & log/enrich CRM WhatsApp Lead + auto-share short card to Follow-up Leads group
  const trackedLead = updateChatAndTrackLead(phone, chat.name, queryText, decision, crmCtx, chat);
  if (savedPaused) Object.assign(chat, savedPaused);
  saveChatsStore();
  if (trackedLead) {
    maybeShareLeadToFollowupGroup(trackedLead, {
      userText: queryText,
      decision,
      crmCtx,
      chat,
      source: channel === 'meta' ? 'WhatsApp (Cloud)' : 'WhatsApp'
    }).catch(() => {});
  }

  const extraAction = (action === 'send_payment_qr' || action === 'send_company_payment_qr')
    ? { type: action, paymentQr: getPaymentQrConfig(), prop: targetProp }
    : ((action === 'send_pdf' || action === 'send_location' || action === 'send_pdf_and_location') && targetProp
        ? { type: action, prop: targetProp }
        : null);

  // 5. Send Human-Style Reply with Typing Indicator & Rich Media
  try {
    await sendHumanWhatsAppReply(fromJid, phone, replyText, extraAction, channel, chat, opts);
    console.log(`🤖 Human Concierge replied to ${phone} [${action}${targetProp ? ':' + targetProp.roomId : ''}] via ${channel.toUpperCase()}`);
    if (decision?.funnelMeta?.leadStage === 'payment_proof_received') {
      sendBackgroundWebPush({
        title: `💸 Payment Screenshot · ${chat.name || phone}`,
        body: queryText.slice(0, 110) || 'Guest shared UPI payment screenshot — verify in CRM',
        category: 'payment',
        roomId: targetProp?.roomId || null,
        page: 'bookings',
        entityId: crmCtx?.primaryBooking?.booking_id || phone,
        entityType: 'booking'
      }).catch(() => {});
    }
    if (action === 'human_handover' || decision?.funnelMeta?.leadStage === 'visit_or_booking_requested') {
      sendBackgroundWebPush({
        title: `💬 WhatsApp Hot Lead · ${chat.name || phone}`,
        body: String(queryText || '').slice(0, 120),
        category: 'whatsapp',
        roomId: targetProp?.roomId || null,
        page: 'whatsapp-hub',
        entityId: phone,
        entityType: 'whatsapp',
        tag: `lead-${phone}`
      }).catch(() => {});
    }
  } catch (err) {
    console.error(`❌ Failed to send Concierge reply to ${phone} via ${channel}:`, err.message);
  }
}

// ─── HELPER: Format recipient JID ───
function formatJid(target) {
  let clean = String(target || '').trim();
  if (clean.includes('@g.us') || clean.includes('@s.whatsapp.net')) {
    return clean;
  }
  if (clean.includes('-') || clean.length >= 18) {
    return clean + '@g.us';
  }
  clean = clean.replace(/\D/g, '');
  if (clean.length === 10) clean = '91' + clean;
  return clean + '@s.whatsapp.net';
}

// ═══════════════════════════════════════════════════════════
// 🌐 REST API ENDPOINTS
// ═══════════════════════════════════════════════════════════

// 0. Root & Health (Sanitized public summary; detailed meta/WA identity only when authenticated)
app.get('/', async (req, res) => {
  const auth = req.headers.authorization || req.headers['x-admin-secret']
    ? await verifyCrmStaffBearer(req, { allowAllApprovedStaff: true })
    : { ok: false };
  res.json({
    name: 'TUHH WhatsApp AI & Automation Gateway',
    botVersion: BOT_VERSION,
    status: connectionStatus,
    connected: connectionStatus === 'connected',
    metaConfigured: !!(META_ACCESS_TOKEN && META_PHONE_NUMBER_ID),
    ...(auth.ok ? { metaPhoneNumberId: META_PHONE_NUMBER_ID, metaWabaId: META_WABA_ID, activeChats: chatsStore.size } : {}),
    bootTime: new Date(botBootTimestamp * 1000).toISOString(),
    time: new Date().toISOString()
  });
});

// ─── 📍 LIVE USER / STAFF / WHATSAPP LOCATION TRACKING ENGINE ───
const activeIncomingCalls = new Map();

function textFromInner(innerMsg) {
  return (
    innerMsg?.conversation ||
    innerMsg?.extendedTextMessage?.text ||
    innerMsg?.imageMessage?.caption ||
    innerMsg?.videoMessage?.caption ||
    innerMsg?.buttonsResponseMessage?.selectedDisplayText ||
    innerMsg?.listResponseMessage?.title ||
    ''
  ).trim();
}

function loadLiveLocationsStore() {
  try {
    if (fs.existsSync(LIVE_LOCATIONS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LIVE_LOCATIONS_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (e) {}
  return {};
}

function saveLiveLocationsStore(store) {
  try {
    if (!fs.existsSync(AUTH_FOLDER)) fs.mkdirSync(AUTH_FOLDER, { recursive: true });
    fs.writeFileSync(LIVE_LOCATIONS_FILE, JSON.stringify(store || {}, null, 2));
  } catch (e) {}
}

function listLiveLocations() {
  const store = loadLiveLocationsStore();
  return Object.values(store)
    .filter(x => x && Number.isFinite(Number(x.lat)) && Number.isFinite(Number(x.lng)))
    .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
}

async function syncLiveLocationsToSupabase(list) {
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/app_settings?on_conflict=key`, {
      method: 'POST',
      headers: getSupabaseServiceHeaders({
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal'
      }),
      body: JSON.stringify([{ key: 'tuhh_live_locations', value: JSON.stringify((list || []).slice(0, 60)) }])
    });
  } catch (e) {}
}

function upsertLiveLocation(entry = {}) {
  const lat = Number(entry.lat);
  const lng = Number(entry.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const store = loadLiveLocationsStore();
  const cleanId = String(entry.id || entry.userId || entry.phone || `loc_${Date.now()}`).trim();
  const prev = store[cleanId] || {};
  const record = {
    id: cleanId,
    kind: entry.kind || prev.kind || 'staff',
    name: String(entry.name || prev.name || 'User').trim(),
    role: String(entry.role || prev.role || 'staff').trim(),
    phone: String(entry.phone || prev.phone || '').trim(),
    email: String(entry.email || prev.email || '').trim(),
    propertyName: String(entry.propertyName || prev.propertyName || '').trim(),
    label: String(entry.label || entry.address || prev.label || '').trim(),
    deviceType: String(entry.deviceType || prev.deviceType || '').trim(),
    installedApp: !!(entry.installedApp !== undefined ? entry.installedApp : prev.installedApp),
    lat: Math.round(lat * 1e6) / 1e6,
    lng: Math.round(lng * 1e6) / 1e6,
    accuracy: Number.isFinite(Number(entry.accuracy)) ? Math.round(Number(entry.accuracy)) : null,
    isLive: !!entry.isLive,
    source: String(entry.source || prev.source || 'crm_gps').trim(),
    mapsUrl: `https://maps.google.com/?q=${lat},${lng}`,
    updatedAt: entry.updatedAt || new Date().toISOString()
  };
  store[cleanId] = record;
  // Cap store at 60 latest markers
  const all = Object.values(store).sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)).slice(0, 60);
  const trimmed = {};
  for (const x of all) trimmed[x.id] = x;
  saveLiveLocationsStore(trimmed);
  syncLiveLocationsToSupabase(all).catch(() => {});
  return record;
}

function identifyKnownStaffByPhone(phone) {
  const p10 = String(phone || '').replace(/\D/g, '').slice(-10);
  const cfg = (typeof loadPersistentConfig === 'function') ? (loadPersistentConfig() || {}) : {};
  const saved = cfg.cluster_caretakers || {};
  const staffRoster = [
    { name: 'Arman Commandar', role: 'caretaker', propertyName: 'Vikalp Khand / Blossom Skyline', phone: String(saved.arman || '8467080284').replace(/\D/g, '').slice(-10) },
    { name: 'Shuaib', role: 'caretaker', propertyName: 'Vikalp Khand / Blossom Skyline', phone: String(saved.shuaib || '8957725081').replace(/\D/g, '').slice(-10) },
    { name: 'Aniket', role: 'caretaker', propertyName: 'Vishesh Khand 3 & Gomti Grand', phone: String(saved.aniket || '9214246820').replace(/\D/g, '').slice(-10) },
    { name: 'Sarvan / Shrwan', role: 'caretaker', propertyName: 'Madhavkunj & Celebrity Garden', phone: String(saved.sarvan || '8858034382').replace(/\D/g, '').slice(-10) },
    { name: 'Kanchan', role: 'caretaker', propertyName: 'Royal White House (VIL-102)', phone: String(saved.kanchan || '7398004157').replace(/\D/g, '').slice(-10) },
    { name: 'Kanchan (Alt)', role: 'caretaker', propertyName: 'Royal White House (VIL-102)', phone: '7307298408' },
    { name: 'Mr. Firoz Khan', role: 'owner', propertyName: 'TUHH Owner Desk', phone: String(saved.owner_firoz || '8299600709').replace(/\D/g, '').slice(-10) },
    { name: 'Mr. Shahanshah', role: 'owner', propertyName: 'TUHH Owner Desk', phone: String(saved.owner_shahanshah || '9450055554').replace(/\D/g, '').slice(-10) },
    { name: 'Praveen Singh', role: 'admin', propertyName: 'TUHH Manager', phone: '9454470872' }
  ];
  return staffRoster.find(s => s.phone === p10) || null;
}

async function handleIncomingWhatsAppLocationPin(fromJid, senderPhone, senderName, locMsg, msgTs) {
  const lat = Number(locMsg?.degreesLatitude);
  const lng = Number(locMsg?.degreesLongitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const p10 = String(senderPhone || '').replace(/\D/g, '').slice(-10);
  const staffMatch = identifyKnownStaffByPhone(p10);
  let booking = null;
  if (!staffMatch) {
    try {
      const ctx = await fetchGuestCrmContext(senderPhone);
      booking = ctx?.primaryBooking || ctx?.pastBooking || null;
    } catch (e) {}
  }
  const kind = staffMatch ? (staffMatch.role === 'caretaker' ? 'caretaker' : 'staff') : 'guest';
  const displayName = staffMatch?.name || booking?.guest_name || senderName || `WhatsApp ${p10.slice(-4)}`;
  const propLabel = staffMatch?.propertyName || booking?.property?.name || booking?.room_id || '';
  const locText = [locMsg?.name, locMsg?.address].filter(Boolean).join(' — ');
  const isLive = !!locMsg?.isLive || !!locMsg?.sequenceNumber || !!(locMsg?.speedInMps !== undefined);

  const rec = upsertLiveLocation({
    id: `wa:${p10 || fromJid}`,
    kind,
    name: displayName,
    role: staffMatch?.role || (booking ? 'guest' : 'inquiry'),
    phone: p10,
    propertyName: propLabel,
    label: locText || (isLive ? 'WhatsApp Live Location' : 'WhatsApp Location Pin'),
    lat,
    lng,
    accuracy: Number.isFinite(Number(locMsg?.accuracyInMeters)) ? Number(locMsg.accuracyInMeters) : null,
    isLive,
    source: isLive ? 'whatsapp_live_location' : 'whatsapp_pin',
    updatedAt: msgTs ? new Date(msgTs * 1000).toISOString() : new Date().toISOString()
  });

  if (rec) {
    console.log(`📍 [Live Location Captured] ${rec.name} (${rec.kind}) -> ${rec.lat}, ${rec.lng} (${rec.source})`);
    sendBackgroundWebPush({
      title: `📍 Location Shared: ${rec.name}`,
      body: `${propLabel ? propLabel + ' · ' : ''}${locText || `${rec.lat}, ${rec.lng}`}`,
      category: 'whatsapp',
      roomId: propLabel || null,
      page: 'whatsapp-hub',
      entityId: p10,
      entityType: 'whatsapp',
      tag: `loc-${p10}`
    }).catch(() => {});

    // Send brief acknowledgment when guest/caretaker sends a standalone pin without caption text
    const replyText = `Dhanyawad ${displayName} ji, aapki location pin update ho gayi hai${propLabel ? ` (${propLabel})` : ''}.`;
    try {
      if (sock) {
        const sent = await sock.sendMessage(fromJid, { text: replyText });
        recordBotSentId(sent?.key?.id);
        appendOutgoingToChatStore(senderPhone, displayName, sent?.key?.id, replyText);
      }
    } catch (e) {}
  }
  return rec;
}

// ─── 24x7 BACKGROUND WEB PUSH ENGINE (App-Closed Push Notifications via VAPID) ───
const PUSH_DATA_DIR = process.env.TUHH_PUSH_DATA_DIR ? path.resolve(process.env.TUHH_PUSH_DATA_DIR) : path.join(__dirname, 'auth_session');
const VAPID_FILE = path.join(PUSH_DATA_DIR, 'vapid_keys.json');
const PUSH_SUBS_FILE = path.join(PUSH_DATA_DIR, 'push_subscriptions.json');
let _vapidConfigured = false;
let _vapidKeysCache = null;
const _pushRecentTags = new Map();

function resolvePushCategory(payload = {}) {
  const raw = String(payload.category || payload.type || payload.entityType || payload.page || '').toLowerCase().trim();
  if (!raw) return 'system';
  if (raw.includes('payment') || raw === 'upi' || raw === 'receipt' || raw === 'due') return 'payment';
  if (raw === 'checkin' || raw === 'arrival') return 'checkin';
  if (raw === 'checkout' || raw === 'departure') return 'checkout';
  if (raw === 'hr' || raw.includes('attendance') || raw.includes('advance') || raw.includes('petrol') || raw === 'salary' || raw === 'shift' || raw === 'employees') return 'hr';
  if (raw.includes('maint') || raw === 'repair' || raw === 'issue') return 'maintenance';
  if (raw === 'task' || raw === 'tasks' || raw === 'housekeeping') return 'task';
  if (raw.includes('whatsapp') || raw === 'wa' || raw === 'lead' || raw === 'missed_call' || raw === 'location') return 'whatsapp';
  if (raw === 'reminder' || raw === 'system' || raw === 'info' || raw === 'reminders') return 'system';
  if (raw.includes('book') || raw.includes('pending') || raw.includes('cancel') || raw.includes('approve') || raw.includes('reject')) return 'booking';
  return 'booking';
}

function normalizeAssignedRoomsList(rooms) {
  if (Array.isArray(rooms)) return rooms.map(r => String(r?.room_id || r || '').trim().toUpperCase()).filter(Boolean);
  if (typeof rooms === 'string') return rooms.split(',').map(r => r.trim().toUpperCase()).filter(Boolean);
  return [];
}

function isSubscriberEligibleForPush(subRecord, payload = {}, cat = 'booking') {
  if (!subRecord || !subRecord.subscription || !subRecord.subscription.endpoint) return false;
  const prefs = subRecord.preferences && typeof subRecord.preferences === 'object' ? subRecord.preferences : {};
  // 🧺 Laundry payment: sirf Owner role, prefs/master toggle se upar (owner ko hamesha mile)
  if (payload.laundryPayment === true) return String(subRecord.role || '').toLowerCase().trim() === 'owner';
  if (prefs.master === false || prefs.push === false) return false;
  if (prefs[cat] === false) return false;

  const role = String(subRecord.role || '').toLowerCase().trim();
  const userId = String(subRecord.userId || '').trim();
  const empId = String(subRecord.empId || '').trim();
  const assignedRooms = normalizeAssignedRoomsList(subRecord.assignedRooms);
  const payloadRoom = String(payload.roomId || payload.room_id || '').trim().toUpperCase();

  // Optional targeted user/role filters
  if (Array.isArray(payload.targetUserIds) && payload.targetUserIds.length > 0) {
    const allowedUsers = new Set(payload.targetUserIds.map(x => String(x || '').trim()).filter(Boolean));
    const supervisorOk = !payload.strictTargetOnly && (role === 'admin' || role === 'developer' || role === 'manager');
    if (!supervisorOk && (!userId || !allowedUsers.has(userId))) return false;
  }
  if (Array.isArray(payload.targetEmpIds) && payload.targetEmpIds.length > 0) {
    const allowedEmps = new Set(payload.targetEmpIds.map(x => String(x || '').trim()).filter(Boolean));
    const supervisorOk = !payload.strictTargetOnly && (role === 'admin' || role === 'developer' || role === 'manager');
    if (!supervisorOk && (!empId || !allowedEmps.has(empId))) return false;
  }
  if (Array.isArray(payload.targetRoles) && payload.targetRoles.length > 0) {
    const allowedRoles = new Set(payload.targetRoles.map(x => String(x || '').toLowerCase().trim()).filter(Boolean));
    if (!role || !allowedRoles.has(role)) return false;
  }

  // Owner-only financial/management rule
  if (payload.ownerOnly === true) {
    if (role && !['admin', 'developer', 'owner', 'manager'].includes(role)) return false;
    if (!role) return false;
  }

  // Strict per-role boundaries (matches CRM UI and client notifications.js)
  if (role === 'owner') {
    if (['task', 'hr', 'whatsapp'].includes(cat)) return false;
  } else if (role === 'caretaker') {
    if (!['booking', 'checkin', 'checkout', 'task', 'maintenance', 'system'].includes(cat)) return false;
    // Owner 2027-01-02: jis property ki booking, sirf usi property ke
    // caretaker ko notification jaye. Assigned rooms khali hon to sab
    // properties ka push bilkul nahi jayega (rooms server par employees/
    // profiles se bhar liye jate hain — enrichCaretakerAssignedRooms).
    if (payloadRoom && ['booking', 'checkin', 'checkout'].includes(cat)) {
      if (!assignedRooms.includes(payloadRoom)) return false;
    } else if (payloadRoom && assignedRooms.length > 0 && !assignedRooms.includes(payloadRoom)) return false;
  } else if (role === 'employee' || role === 'staff') {
    if (!['task', 'hr', 'maintenance', 'system'].includes(cat)) return false;
  }

  return true;
}

function ensureVapidKeys() {
  if (!webpush) return null;
  if (_vapidKeysCache) return _vapidKeysCache;
  try {
    if (fs.existsSync(VAPID_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf8'));
      if (parsed && parsed.publicKey && parsed.privateKey) {
        _vapidKeysCache = parsed;
      }
    }
  } catch {}
  if (!_vapidKeysCache) {
    _vapidKeysCache = webpush.generateVAPIDKeys();
    try {
      fs.mkdirSync(path.dirname(VAPID_FILE), { recursive: true });
      fs.writeFileSync(VAPID_FILE, JSON.stringify(_vapidKeysCache, null, 2));
    } catch (e) { console.warn('Could not persist VAPID keys:', e.message); }
  }
  if (!_vapidConfigured && _vapidKeysCache) {
    try {
      webpush.setVapidDetails('mailto:hello@uniquehavenhomesstay.com', _vapidKeysCache.publicKey, _vapidKeysCache.privateKey);
      _vapidConfigured = true;
    } catch (e) { console.warn('VAPID setup error:', e.message); }
  }
  return _vapidKeysCache;
}

function loadPushSubscriptions() {
  try {
    if (fs.existsSync(PUSH_SUBS_FILE)) {
      const list = JSON.parse(fs.readFileSync(PUSH_SUBS_FILE, 'utf8'));
      if (Array.isArray(list)) return list;
    }
  } catch {}
  return [];
}

function savePushSubscriptions(list) {
  try {
    fs.mkdirSync(path.dirname(PUSH_SUBS_FILE), { recursive: true });
    fs.writeFileSync(PUSH_SUBS_FILE, JSON.stringify(list, null, 2));
  } catch (e) { console.warn('Could not persist push subscriptions:', e.message); }
}

// Force IPv4 & disable keepAlive for Web Push so Apple APNs / FCM never hit IPv6 ENETUNREACH AggregateErrors
const _webPushAgent = new https.Agent({ keepAlive: false, family: 4 });

function formatWebPushError(err) {
  if (!err) return 'Unknown error';
  const status = err.statusCode ? `HTTP ${err.statusCode}` : '';
  const code = err.code || err.name || '';
  const msg = String(err.message || '').trim();
  const subErrs = Array.isArray(err.errors) && err.errors.length
    ? err.errors.map(e => [e.code, e.address, e.message].filter(Boolean).join(':')).slice(0, 3).join('; ')
    : '';
  const body = err.body ? String(err.body).replace(/\s+/g, ' ').slice(0, 120) : '';
  return [status, code, msg, subErrs, body].filter(Boolean).join(' | ') || String(err);
}

// Owner push master toggle (CRM Settings > Notifications). Default ON.
// OFF hai to kisi staff ko push nahi jayegi. 15s cache, error par fail-open (ON).
let _pushMasterCache = { on: true, at: 0 };
async function isPushMasterOn() {
  if (Date.now() - _pushMasterCache.at < 15000) return _pushMasterCache.on;
  try {
    const rows = await fetchSupabaseJson('app_settings?select=value&key=eq.push_master_toggle&limit=1');
    let on = true;
    if (rows && rows[0] && rows[0].value) {
      const v = typeof rows[0].value === 'string' ? JSON.parse(rows[0].value) : rows[0].value;
      if (v && v.enabled === false) on = false;
    }
    _pushMasterCache = { on, at: Date.now() };
    return on;
  } catch (e) { return true; }
}

// Caretaker subscription me assignedRooms khali reh sakte hain (purani
// subscription / rooms baad me assign hue). Booking push se pehle
// employees.assigned_rooms aur profiles role (caretaker:rooms=...) se
// bhar lo, taaki sahi property ke caretaker ko hi notification jaye.
let _caretakerRoomsCache = { at: 0, byEmp: new Map(), byUser: new Map() };
async function enrichCaretakerAssignedRooms(subs) {
  const need = subs.filter(s => String(s?.role || '').toLowerCase().trim() === 'caretaker'
    && normalizeAssignedRoomsList(s.assignedRooms).length === 0);
  if (!need.length) return;
  if (Date.now() - _caretakerRoomsCache.at > 5 * 60 * 1000) {
    try {
      const [emps, profs] = await Promise.all([
        fetchSupabaseJson('employees?select=emp_id,assigned_rooms&limit=200').catch(() => []),
        fetchSupabaseJson('profiles?select=user_id,role,emp_id&limit=200').catch(() => [])
      ]);
      const byEmp = new Map();
      for (const e of (Array.isArray(emps) ? emps : [])) {
        if (e?.emp_id) byEmp.set(String(e.emp_id).trim(), normalizeAssignedRoomsList(e.assigned_rooms));
      }
      const byUser = new Map();
      for (const p of (Array.isArray(profs) ? profs : [])) {
        if (!p?.user_id) continue;
        const roleStr = String(p.role || '');
        const m = roleStr.match(/rooms=([A-Za-z0-9,\-_ ]+)/i);
        let rooms = m ? normalizeAssignedRoomsList(m[1]) : [];
        if (!rooms.length && p.emp_id) rooms = byEmp.get(String(p.emp_id).trim()) || [];
        if (rooms.length) byUser.set(String(p.user_id).trim(), rooms);
      }
      _caretakerRoomsCache = { at: Date.now(), byEmp, byUser };
    } catch (e) { /* fail-safe: rooms khali rahenge, galat caretaker ko push nahi jayega */ }
  }
  for (const s of need) {
    const rooms = (s.empId && _caretakerRoomsCache.byEmp.get(String(s.empId).trim()))
      || (s.userId && _caretakerRoomsCache.byUser.get(String(s.userId).trim()))
      || [];
    if (rooms.length) s.assignedRooms = rooms;
  }
}

async function sendBackgroundWebPush(payload = {}) {
  // 🔒 Laundry entry/add + owner private task push PERMANENT OFF.
  // 🧺 Sirf laundry PAYMENT par owner ko push jayegi (master toggle OFF ho tab bhi), staff ko kabhi nahi.
  const isLaundryPayment = payload.laundryPayment === true;
  if (!isLaundryPayment && (payload.private === true || payload.ownerPrivate === true)) return { sent: 0, skipped: 0, total: 0, reason: 'private_no_push' };
  if (!isLaundryPayment && (String(payload.page||'').toLowerCase() === 'laundry' || String(payload.category||payload.type||payload.entityType||'').toLowerCase() === 'laundry')) return { sent: 0, skipped: 0, total: 0, reason: 'laundry_no_push' };
  if (!isLaundryPayment && !(await isPushMasterOn())) return { sent: 0, skipped: 0, total: 0, reason: 'push_master_off' };
  const keys = ensureVapidKeys();
  if (!webpush || !keys) return { sent: 0, skipped: 0, total: 0, reason: 'webpush_unavailable' };
  const subs = loadPushSubscriptions();
  if (!subs.length) return { sent: 0, skipped: 0, total: 0, reason: 'no_subscribers' };

  const cat = resolvePushCategory(payload);
  if ((payload.roomId || payload.room_id) && ['booking', 'checkin', 'checkout'].includes(cat)) {
    await enrichCaretakerAssignedRooms(subs);
  }
  const now = Date.now();
  const tag = String(payload.tag || (`tuhh-${cat}-${payload.entityId || now}`));

  // Server-side 30s duplicate suppression by canonical tag (unless forced test)
  if (!payload.force) {
    const lastSent = _pushRecentTags.get(tag);
    if (lastSent && (now - lastSent < 30000)) {
      return { sent: 0, skipped: subs.length, total: subs.length, deduplicated: true, tag };
    }
    _pushRecentTags.set(tag, now);
    if (_pushRecentTags.size > 200) {
      for (const [k, ts] of _pushRecentTags.entries()) {
        if (now - ts > 120000) _pushRecentTags.delete(k);
      }
    }
  }

  const keep = [];
  let sentCount = 0;
  let skippedCount = 0;

  for (const item of subs) {
    if (!item || !item.subscription || !item.subscription.endpoint) continue;
    if (!isSubscriberEligibleForPush(item, payload, cat)) {
      keep.push(item);
      skippedCount++;
      continue;
    }
    const prefs = item.preferences && typeof item.preferences === 'object' ? item.preferences : {};
    const bodyStr = JSON.stringify({
      title: payload.title || 'The Unique Haven Homes',
      body: payload.body || payload.message || 'New CRM Alert',
      icon: payload.icon || '/assets/icon-192.png',
      badge: '/assets/logo.png',
      timestamp: payload.timestamp || now,
      category: cat,
      roomId: payload.roomId || payload.room_id || null,
      page: payload.page || (cat === 'task' ? 'tasks' : (cat === 'hr' ? 'employees' : (cat === 'maintenance' ? 'maintenance' : (cat === 'whatsapp' ? 'whatsapp-hub' : (cat === 'system' ? 'reminders' : 'bookings'))))),
      entityId: payload.entityId || null,
      entityType: payload.entityType || cat,
      tag,
      sound: prefs.sound !== false,
      vibrate: prefs.vibrate !== false
    });

    try {
      await webpush.sendNotification(item.subscription, bodyStr, { TTL: 3600, timeout: 12000, agent: _webPushAgent });
      keep.push(item);
      sentCount++;
    } catch (err) {
      const code = Number(err?.statusCode || 0);
      if (code === 404 || code === 410) {
        console.log('🧹 Pruning expired Web Push subscription:', item.subscription.endpoint.slice(0, 48));
      } else {
        keep.push(item);
        console.warn('Web Push send error:', formatWebPushError(err), '| endpoint:', item.subscription.endpoint.slice(0, 42));
      }
    }
  }
  if (keep.length !== subs.length) savePushSubscriptions(keep);
  return { sent: sentCount, skipped: skippedCount, total: keep.length, category: cat, tag };
}

app.get('/api/push/vapid-key', (req, res) => {
  const keys = ensureVapidKeys();
  if (!keys) return res.status(503).json({ ok: false, error: 'web-push not installed on server yet' });
  res.json({ ok: true, publicKey: keys.publicKey, subscribers: loadPushSubscriptions().length });
});

app.post('/api/push/subscribe', (req, res) => {
  const b = req.body || {};
  const sub = b.subscription;
  if (!sub || !sub.endpoint) {
    return res.status(400).json({ ok: false, error: 'Missing push subscription object' });
  }
  ensureVapidKeys();
  const list = loadPushSubscriptions().filter(x => x?.subscription?.endpoint !== sub.endpoint);
  list.push({
    subscription: sub,
    deviceLabel: b.deviceLabel || 'TUHH Device',
    userId: b.userId ? String(b.userId).trim() : null,
    role: b.role ? String(b.role).toLowerCase().trim() : null,
    empId: b.empId ? String(b.empId).trim() : null,
    assignedRooms: normalizeAssignedRoomsList(b.assignedRooms),
    preferences: b.preferences && typeof b.preferences === 'object' ? b.preferences : { master: true, push: true },
    updatedAt: new Date().toISOString()
  });
  savePushSubscriptions(list.slice(-60));
  res.json({ ok: true, totalSubscribers: Math.min(60, list.length) });
});

app.post('/api/push/preferences', (req, res) => {
  const b = req.body || {};
  const endpoint = String(b.endpoint || '').trim();
  const userId = String(b.userId || '').trim();
  if (!endpoint && !userId) {
    return res.status(400).json({ ok: false, error: 'Missing endpoint or userId' });
  }
  const list = loadPushSubscriptions();
  let updated = 0;
  for (const item of list) {
    const matchEndpoint = endpoint && item?.subscription?.endpoint === endpoint;
    const matchUser = userId && item?.userId && String(item.userId) === userId;
    if (matchEndpoint || matchUser) {
      if (b.preferences && typeof b.preferences === 'object') {
        item.preferences = { ...(item.preferences || {}), ...b.preferences };
      }
      if (b.role !== undefined) item.role = b.role ? String(b.role).toLowerCase().trim() : item.role;
      if (b.empId !== undefined) item.empId = b.empId ? String(b.empId).trim() : item.empId;
      if (b.assignedRooms !== undefined) item.assignedRooms = normalizeAssignedRoomsList(b.assignedRooms);
      item.updatedAt = new Date().toISOString();
      updated++;
    }
  }
  if (updated > 0) savePushSubscriptions(list);
  res.json({ ok: true, updated });
});

app.post('/api/push/unsubscribe', (req, res) => {
  const endpoint = String(req.body?.endpoint || '').trim();
  if (!endpoint) return res.status(400).json({ ok: false, error: 'Missing endpoint' });
  const before = loadPushSubscriptions();
  const after = before.filter(x => x?.subscription?.endpoint !== endpoint);
  savePushSubscriptions(after);
  res.json({ ok: true, removed: before.length - after.length, totalSubscribers: after.length });
});

app.post('/api/push/test', async (req, res) => {
  const b = req.body || {};
  const result = await sendBackgroundWebPush({
    title: '🔔 TUHH Background Push Active!',
    body: 'Ab app band hone par bhi naye bookings, payments, check-ins aur alerts milenge.',
    category: 'system',
    page: 'bookings',
    targetUserIds: b.userId ? [b.userId] : undefined,
    strictTargetOnly: Boolean(b.userId),
    tag: 'tuhh-push-test-' + Date.now(),
    force: true
  });
  res.json({ ok: true, ...result });
});

// Instant CRM-triggered Background Web Push (Bookings, Approvals, Payments, Check-in/Out, Tasks, HR, Maintenance)
app.post('/api/push/event', async (req, res) => {
  try {
    const b = req.body || {};
    const title = String(b.title || 'TUHH Update').trim();
    const body = String(b.body || b.message || 'CRM activity recorded').trim();
    const result = await sendBackgroundWebPush({
      title,
      body,
      icon: b.icon || '/assets/icon-192.png',
      category: b.category || resolvePushCategory(b),
      roomId: b.roomId || b.room_id || null,
      ownerOnly: Boolean(b.ownerOnly),
      laundryPayment: Boolean(b.laundryPayment),
      targetRoles: Array.isArray(b.targetRoles) ? b.targetRoles : undefined,
      targetUserIds: Array.isArray(b.targetUserIds) ? b.targetUserIds : undefined,
      targetEmpIds: Array.isArray(b.targetEmpIds) ? b.targetEmpIds : undefined,
      strictTargetOnly: Boolean(b.strictTargetOnly),
      page: b.page || undefined,
      entityId: b.entityId || null,
      entityType: b.entityType || undefined,
      timestamp: b.timestamp || Date.now(),
      tag: b.tag || (`tuhh-ev-${b.entityId || Date.now()}`),
      force: Boolean(b.force)
    });
    res.json({ ok: true, botVersion: BOT_VERSION, ...result });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', connected: connectionStatus === 'connected' });
});

// 1. Connection Status (Includes Host, Uptime, PID & Default Gateway Telemetry; sensitive WA user JID only for CRM staff)
app.get('/status', async (req, res) => {
  const auth = (req.headers.authorization || req.headers['x-admin-secret'])
    ? await verifyCrmStaffBearer(req, { allowAllApprovedStaff: true })
    : { ok: false };
  const cfg = loadPersistentConfig() || {};
  res.json({
    botVersion: BOT_VERSION,
    status: connectionStatus,
    connected: connectionStatus === 'connected',
    hostLabel: auth.ok ? getHostLabel() : GATEWAY_BASE_LABEL,
    uptimeSec: Math.round(process.uptime()),
    bootTime: new Date(botBootTimestamp * 1000).toISOString(),
    aiAutoReply: cfg.ai_auto_reply_enabled === true,
    ...(auth.ok ? {
      platform: os.platform(),
      arch: os.arch(),
      hostname: os.hostname(),
      pid: process.pid,
      staySupportGroups: {
        enabled: cfg.send_stay_support_groups !== false,
        startDate: cfg.stay_group_start_date || DEFAULT_STAY_GROUP_START_DATE,
        afterHour: Number.isFinite(Number(cfg.stay_group_after_hour)) ? Number(cfg.stay_group_after_hour) : DEFAULT_STAY_GROUP_AFTER_HOUR,
        afterTime: parseTimeToHHMM(cfg.stay_group_after_time, Number.isFinite(Number(cfg.stay_group_after_hour)) ? Number(cfg.stay_group_after_hour) : DEFAULT_STAY_GROUP_AFTER_HOUR, 0).str,
        totalCreated: Object.keys(loadStaySupportGroupsStore().groups || {}).length
      },
      schedules: {
        humanPauseMinutes: Number(cfg.human_pause_minutes || 4),
        preCheckinHoursBefore: Number(cfg.pre_checkin_hours_before ?? 5),
        leadCooldownMin: Number(cfg.lead_update_cooldown_min || 10),
        nightCallEnabled: cfg.night_missed_call_enabled !== false,
        nightCallWindow: `${parseTimeToHHMM(cfg.night_call_start_time, 23, 0).str}-${parseTimeToHHMM(cfg.night_call_end_time, 10, 0).str}`,
        checkoutListTime: parseTimeToHHMM(cfg.checkout_list_time, 9, 30).str,
        checkout10AmEnabled: cfg.send_10am_checkout_reminder !== false,
        checkout10AmTime: parseTimeToHHMM(cfg.checkout_10am_reminder_time, 10, 0).str,
        checkoutReviewTime: parseTimeToHHMM(cfg.checkout_review_time, 11, 15).str,
        caretakerAlertsEnabled: cfg.caretaker_alerts_enabled !== false,
        caretakerMorningTime: parseTimeToHHMM(cfg.caretaker_morning_time, 9, 0).str,
        caretakerKioskTime: parseTimeToHHMM(cfg.caretaker_kiosk_time, 12, 30).str,
        caretakerNightTime: parseTimeToHHMM(cfg.caretaker_night_time, 21, 0).str,
        daily1PmCheckinTime: parseTimeToHHMM(cfg.daily_1pm_checkin_time, 13, 0).str,
        carRegTime: parseTimeToHHMM(cfg.car_reg_time, 14, 30).str,
        carRegDelayMin: Number(cfg.car_reg_delay_min || 30),
        caretakerContactsTime: parseTimeToHHMM(cfg.caretaker_contacts_time, 14, 0).str,
        motorIntervalHours: Number(cfg.motor_interval_hours || 3),
        motorStartHour: Number(cfg.motor_start_hour ?? 0),
        pendingPayIdTime: parseTimeToHHMM(cfg.pending_pay_id_time, 20, 0).str,
        carPhotoReminderTime: parseTimeToHHMM(cfg.car_photo_reminder_time, 22, 0).str,
        investorReminderTime: parseTimeToHHMM(cfg.investor_reminder_time, 23, 0).str,
        investorAutoTime: parseTimeToHHMM(cfg.investor_auto_time, 23, 59).str,
        investorMorningTime: parseTimeToHHMM(cfg.investor_morning_time, 10, 0).str
      },
      user: sock?.user || null,
      activeChats: chatsStore.size,
      authExists: fs.existsSync(AUTH_FOLDER),
      hasCreds: fs.existsSync(path.join(AUTH_FOLDER, 'creds.json')),
      lastDisconnectReason,
      waSafety: waSafety.snapshot(),
      guestInviteQueue: guestInviteQueue.snapshot(),
    newYearCampaign: campaignQueue.snapshot(),
      isStarting
    } : {})
  });
});

// 1b. Clean 1-Click Server Restart + GitHub Self-Updater (PM2 / systemd auto-respawns cleanly without losing WhatsApp QR session)
const BOT_COMMIT_SHA_FILE = path.join(__dirname, 'auth_session', 'bot_commit_sha.txt');
let _autoUpdateInProgress = false;

async function checkAndApplyBotSelfUpdate({ force = false, restartOnUpdate = true } = {}) {
  if (_autoUpdateInProgress || process.env.SKIP_WA_CONNECT === '1' || process.env.AUTO_UPDATE_BOT === '0') return { ok: false, skipped: true };
  // Batch deploy guard (2027-01-02): auto-update must never restart
  // the bot while WhatsApp is halted/disconnected/QR-armed, and at
  // most one auto-restart per 6 hours. Deploys go in one batch.
  if (!force) {
    try {
      const snap = waSafety.snapshot();
      if (snap.halted || snap.qrArmed || connectionStatus !== 'connected') {
        return { ok: false, skipped: 'wa_not_stable_connected' };
      }
      const shaStat = fs.statSync(BOT_COMMIT_SHA_FILE);
      if (Date.now() - shaStat.mtimeMs < 6 * 3600 * 1000) {
        return { ok: false, skipped: 'auto_update_batch_window_6h' };
      }
    } catch (e) { /* first run: no sha file yet */ }
  }
  // Only auto-apply in Linux Cloud VPS / Pi production or when explicitly enabled
  const autoAllowed = process.platform === 'linux' || process.env.AUTO_UPDATE_BOT === '1' || force;
  if (!autoAllowed) return { ok: false, skipped: 'dev_environment' };
  _autoUpdateInProgress = true;
  try {
    const apiRes = await fetch('https://api.github.com/repos/airbnbmanager/airbnbmanager.github.io/commits?path=whatsapp-bot&per_page=1', {
      headers: { 'User-Agent': 'TUHH-WhatsApp-Bot' }
    });
    if (!apiRes.ok) return { ok: false, error: `GitHub API ${apiRes.status}` };
    const commits = await apiRes.json();
    const latestSha = commits?.[0]?.sha || '';
    if (!latestSha) return { ok: false, error: 'No commit SHA returned' };

    let curSha = '';
    try { curSha = fs.readFileSync(BOT_COMMIT_SHA_FILE, 'utf8').trim(); } catch {}
    if (!force && curSha && curSha === latestSha) {
      return { ok: true, updated: false, sha: latestSha };
    }

    // Download & syntax-verify updated whatsapp-bot code files atomically before replacing
    const filesToSync = [
      { rel: 'server.js', isJs: true },
      { rel: 'knowledge-rag.js', isJs: true },
      { rel: 'vision-parser.js', isJs: true },
      { rel: 'safety-limits.js', isJs: true },
      { rel: 'guest-invite-queue.js', isJs: true },
      { rel: 'campaign-queue.js', isJs: true },
      { rel: 'package.json', isJs: false }
    ];
    const staged = [];
    for (const f of filesToSync) {
      const rawUrl = `https://raw.githubusercontent.com/airbnbmanager/airbnbmanager.github.io/${latestSha}/whatsapp-bot/${f.rel}`;
      const r = await fetch(rawUrl, { headers: { 'User-Agent': 'TUHH-WhatsApp-Bot' } });
      if (!r.ok) throw new Error(`Download failed for ${f.rel} (${r.status})`);
      const txt = await r.text();
      if (!txt || txt.length < 200) throw new Error(`Downloaded ${f.rel} looks truncated`);
      const tmpPath = path.join(__dirname, `.update_tmp_${f.rel}`);
      fs.writeFileSync(tmpPath, txt, 'utf8');
      if (f.isJs) {
        const chk = require('child_process').spawnSync(process.execPath, ['--check', tmpPath], { encoding: 'utf8' });
        if (chk.status !== 0) {
          throw new Error(`Syntax check failed for ${f.rel}: ${chk.stderr}`);
        }
      }
      staged.push({ tmpPath, destPath: path.join(__dirname, f.rel), rel: f.rel });
    }

    for (const s of staged) {
      fs.renameSync(s.tmpPath, s.destPath);
    }
    fs.mkdirSync(path.dirname(BOT_COMMIT_SHA_FILE), { recursive: true });
    fs.writeFileSync(BOT_COMMIT_SHA_FILE, latestSha, 'utf8');
    console.log(`✅ [AUTO-UPDATE] Synced whatsapp-bot to commit ${latestSha.slice(0, 7)}`);

    if (restartOnUpdate) {
      try { saveChatsStore(); saveAuditLogs(); saveLeadsStore(); } catch {}
      setTimeout(() => {
        try { sock?.end?.(); } catch {}
        process.exit(0);
      }, 600);
    }
    return { ok: true, updated: true, sha: latestSha };
  } catch (err) {
    console.warn('⚠️ [AUTO-UPDATE] Check skipped:', err.message);
    return { ok: false, error: err.message };
  } finally {
    _autoUpdateInProgress = false;
  }
}

app.post('/api/server/auto-update', async (req, res) => {
  const result = await checkAndApplyBotSelfUpdate({ force: req.body?.force === true, restartOnUpdate: true });
  res.json(result);
});

app.post('/api/server/restart', async (req, res) => {
  let updResult = null;
  try {
    updResult = await Promise.race([
      checkAndApplyBotSelfUpdate({ force: false, restartOnUpdate: false }),
      new Promise(r => setTimeout(() => r({ ok: false, timeout: true }), 5000))
    ]);
  } catch {}
  try {
    saveChatsStore();
    saveAuditLogs();
    saveLeadsStore();
  } catch (e) {}
  console.log(`🔄 [RESTART REQUESTED] Exiting cleanly so PM2 respawns fresh ${BOT_VERSION} worker (PID ${process.pid})...`);
  res.json({
    ok: true,
    restarting: true,
    autoUpdate: updResult,
    pid: process.pid,
    botVersion: BOT_VERSION,
    hostLabel: getHostLabel(),
    message: updResult?.updated ? 'Updated from GitHub & restarting (2-3 seconds)...' : 'Server is restarting via process manager (1-3 seconds)...'
  });
  setTimeout(() => {
    try { sock?.end?.(); } catch (e) {}
    process.exit(0);
  }, 450);
});

// 2. JSON QR Status & Data (For In-CRM QR Modal)
app.get('/qr-data', async (req, res) => {
  let qrImage = null;
  if (lastQr) {
    try {
      qrImage = await QRCodeNode.toDataURL(lastQr, { margin: 2, width: 320 });
    } catch(e) {
      qrImage = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(lastQr)}`;
    }
  }
  res.json({
    connected: connectionStatus === 'connected',
    status: connectionStatus,
    user: sock?.user || null,
    qr: lastQr || null,
    qrImage,
    hasCreds: fs.existsSync(path.join(AUTH_FOLDER, 'creds.json')),
    lastDisconnectReason,
    isStarting
  });
});

// 3. Disconnect / Reset Session & Generate Fresh QR (Preserves config, chats, leads & logs)
app.post(['/logout', '/api/wa/force-qr'], async (req, res) => {
  try {
    console.log('🔄 Logout / Force Fresh QR requested. Unlinking & clearing Baileys auth keys...');
    if (global._waReconnectTimer) {
      clearTimeout(global._waReconnectTimer);
      global._waReconnectTimer = null;
    }
    if (sock && connectionStatus === 'connected') {
      try {
        await Promise.race([
          sock.logout().catch(() => {}),
          new Promise(r => setTimeout(r, 2000))
        ]);
      } catch (e) {}
    }
    lastQr = null;
    lastDisconnectReason = null;
    consecutiveCloseCount = 0;
    waSafety.resetByOwner('force_qr');
    connectionStatus = 'disconnected';
    await cleanupSocket();
    clearBaileysAuthKeysOnly();
    isStarting = false;

    setTimeout(() => {
      startWhatsApp().catch(err => console.error('Restart after logout error:', err));
    }, 600);

    res.json({ ok: true, message: 'Session cleared cleanly. Fresh QR code generating...' });
  } catch (err) {
    console.error('Logout error:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 4. Web QR & Pairing Code Viewer
app.post('/api/pairing-code', async (req, res) => {
  try {
    let cleanPhone = String(req.body?.phone || '9194109911').replace(/\D/g, '');
    if (cleanPhone.length === 10) {
      cleanPhone = '91' + cleanPhone;
    }
    if (!sock) {
      await startWhatsApp();
      await new Promise(r => setTimeout(r, 2000));
    }
    if (!sock) {
      return res.status(500).json({ ok: false, error: 'WhatsApp client is initializing. Please retry in 3 seconds.' });
    }
    const code = await sock.requestPairingCode(cleanPhone);
    console.log(`🔑 [Pairing Code Generated] for ${cleanPhone}: ${code}`);
    res.json({ ok: true, code, phone: cleanPhone });
  } catch (err) {
    console.error('Pairing code error:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/qr', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Link WhatsApp — The Unique Haven Homes</title>
      <meta name="viewport" content="width=device-width, initial-scale=1">
    </head>
    <body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#FAF7F2;margin:0;padding:24px;color:#0F172A;">
      <div style="max-width:460px;margin:auto;background:#FFFFFF;border-radius:20px;border:1px solid #EAE2D7;box-shadow:0 12px 32px rgba(20,11,4,0.08);padding:28px 24px;text-align:center;">
        <div style="display:inline-flex;align-items:center;gap:8px;background:#ECFDF5;border:1px solid #A7F3D0;color:#065F46;padding:6px 14px;border-radius:20px;font-size:12px;font-weight:700;margin-bottom:14px;">
          <span>The Unique Haven Homes Gateway</span>
        </div>
        <div id="qrAuthBox">
          <h2 style="margin:0 0 6px 0;font-size:20px;color:#140B04;">Admin Sign-In Required</h2>
          <p style="margin:0 0 16px 0;color:#64748B;font-size:13px;">Sign in with your TUHH Manager / Admin CRM account to link or switch WhatsApp.</p>
          <form onsubmit="return gwSignIn(event)" style="text-align:left;">
            <input id="gwEmail" type="email" required placeholder="CRM Email" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #CBD5E1;border-radius:10px;margin-bottom:10px;font-size:14px;" />
            <input id="gwPass" type="password" required placeholder="Password" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #CBD5E1;border-radius:10px;margin-bottom:12px;font-size:14px;" />
            <div id="gwErr" style="color:#DC2626;font-size:12px;margin-bottom:10px;display:none;"></div>
            <button id="gwLoginBtn" type="submit" style="width:100%;background:#5E1438;color:#fff;border:none;padding:11px;border-radius:10px;font-weight:700;font-size:14px;cursor:pointer;">Sign In &amp; Open WhatsApp Link</button>
          </form>
        </div>
        <div id="qrMainBox" style="display:none;">
          <h2 id="qrHeading" style="margin:0 0 6px 0;font-size:22px;color:#140B04;">Scan QR to Link WhatsApp</h2>
          <p id="qrSub" style="margin:0 0 18px 0;color:#64748B;font-size:13px;line-height:1.5;">Loading device status...</p>
          <div id="qrImgWrap" style="display:inline-block;padding:14px;background:#fff;border:2px solid #CBD5E1;border-radius:14px;box-shadow:0 4px 14px rgba(0,0,0,0.06);margin-bottom:14px;">
            <div id="qrLoadingBox" style="width:260px;height:260px;display:flex;align-items:center;justify-content:center;color:#64748B;font-size:13px;">Loading...</div>
          </div>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:8px;">
            <button type="button" id="btnResetQr" onclick="resetAndFreshQr()" style="background:#5E1438;color:#fff;border:none;padding:10px 18px;border-radius:10px;font-weight:700;font-size:13px;cursor:pointer;">Reset &amp; Fresh QR</button>
            <button type="button" onclick="gwSignOut()" style="background:#F8FAFC;color:#334155;border:1px solid #CBD5E1;padding:10px 14px;border-radius:10px;font-weight:700;font-size:13px;cursor:pointer;">Lock Page</button>
          </div>
        </div>
      </div>
      <script>
        const SB_URL = '${SUPABASE_URL}';
        const SB_ANON = '${SUPABASE_PUBLIC_ANON_KEY}';
        const TOK_KEY = 'tuhh_gw_staff_token';
        function getTok(){ return sessionStorage.getItem(TOK_KEY) || ''; }
        function hdrs(){ const t = getTok(); return t ? { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' }; }
        function gwSignOut(){ sessionStorage.removeItem(TOK_KEY); document.getElementById('qrMainBox').style.display='none'; document.getElementById('qrAuthBox').style.display='block'; }
        async function gwSignIn(e){
          e.preventDefault();
          const btn=document.getElementById('gwLoginBtn'), err=document.getElementById('gwErr');
          btn.disabled=true; err.style.display='none';
          try {
            const r = await fetch(SB_URL + '/auth/v1/token?grant_type=password', {
              method:'POST', headers:{ apikey: SB_ANON, 'Content-Type':'application/json' },
              body: JSON.stringify({ email: document.getElementById('gwEmail').value.trim(), password: document.getElementById('gwPass').value })
            });
            const d = await r.json();
            if(!r.ok || !d.access_token) throw new Error(d.error_description || d.msg || 'Sign-in failed');
            sessionStorage.setItem(TOK_KEY, d.access_token);
            document.getElementById('qrAuthBox').style.display='none';
            document.getElementById('qrMainBox').style.display='block';
            await pollQr();
          } catch(ex){ err.textContent = ex.message; err.style.display='block'; }
          finally { btn.disabled=false; }
        }
        async function resetAndFreshQr(){
          if(!confirm('Disconnect current WhatsApp session and generate a fresh QR?')) return;
          const btn=document.getElementById('btnResetQr'); btn.disabled=true; btn.textContent='Resetting...';
          try { await fetch('/api/wa/force-qr', { method:'POST', headers: hdrs() }); } catch(e){}
          setTimeout(()=>{ btn.disabled=false; btn.textContent='Reset & Fresh QR'; pollQr(); }, 1500);
        }
        async function pollQr(){
          if(!getTok()) return;
          try {
            const r = await fetch('/qr-data', { headers: hdrs() });
            if(r.status === 401 || r.status === 403){ gwSignOut(); return; }
            const d = await r.json();
            const wrap = document.getElementById('qrImgWrap');
            if(d.connected){
              const num = (d.user?.id || '').split(':')[0] || (d.user?.id || '').split('@')[0] || 'Connected';
              document.getElementById('qrHeading').textContent = 'WhatsApp Connected';
              document.getElementById('qrSub').innerHTML = 'Connected Number: <b>+' + num + '</b>';
              wrap.innerHTML = '<div style="padding:28px;color:#15803D;font-weight:800;">Live 24x7</div>';
            } else if(d.qrImage){
              document.getElementById('qrHeading').textContent = 'Scan QR to Link WhatsApp';
              document.getElementById('qrSub').textContent = 'WhatsApp -> Linked Devices -> Link a device';
              wrap.innerHTML = '<img src="' + d.qrImage + '" alt="QR" style="width:260px;height:260px;display:block;" />';
            } else {
              wrap.innerHTML = '<div style="width:260px;height:260px;display:flex;align-items:center;justify-content:center;color:#64748B;">Generating Fresh QR...</div>';
            }
          } catch(e){}
        }
        if(getTok()){ document.getElementById('qrAuthBox').style.display='none'; document.getElementById('qrMainBox').style.display='block'; pollQr(); }
        setInterval(pollQr, 3000);
      </script>
    </body>
    </html>
  `);
});

// ═══════════════════════════════════════════════════════════
// 🤖 AI & HUMAN CHAT DASHBOARD API (As shown in video!)
// ═══════════════════════════════════════════════════════════

// 5. Get All Conversations (with Mode: 'ai' or 'human')
app.get('/api/chats', (req, res) => {
  const list = Array.from(chatsStore.values()).map(c => ({
    phone: c.phone,
    name: c.name,
    mode: c.mode || 'ai',
    lastMessage: c.lastMessage || '',
    lastTime: c.lastTime || '',
    messageCount: c.history?.length || 0
  })).sort((a, b) => new Date(b.lastTime) - new Date(a.lastTime));

  res.json({ ok: true, count: list.length, chats: list });
});

// 6. Get Chat History for a Specific Guest
app.get('/api/chat/:phone', (req, res) => {
  const phone = req.params.phone.replace(/\D/g, '');
  const chat = chatsStore.get(phone);
  if (!chat) {
    return res.status(404).json({ ok: false, error: 'Chat not found for this phone' });
  }
  res.json({ ok: true, chat });
});

// 6.5 AI Auto-Reply Master Toggle Endpoints
app.get('/api/ai-status', (req, res) => {
  const cfg = loadPersistentConfig() || {};
  res.json({ ok: true, ai_auto_reply_enabled: cfg.ai_auto_reply_enabled === true });
});

app.post('/api/ai-toggle', (req, res) => {
  const { enabled } = req.body;
  const cfg = loadPersistentConfig() || {};
  cfg.ai_auto_reply_enabled = !!enabled;
  savePersistentConfig(cfg);
  if (cfg.ai_auto_reply_enabled) {
    let unlocked = 0;
    for (const c of chatsStore.values()) {
      if (c && c.mode === 'human' && c.manualHumanOverride !== true) {
        c.mode = 'ai';
        unlocked++;
      }
    }
    if (unlocked > 0) saveChatsStore();
  }
  console.log(`🤖 [AI Auto-Reply Master Toggle] Updated to: ${cfg.ai_auto_reply_enabled ? 'ENABLED (ON)' : 'DISABLED (OFF)'}`);
  res.json({ ok: true, ai_auto_reply_enabled: cfg.ai_auto_reply_enabled });
});

// 7. Toggle Mode: AI Mode vs Human Mode!
app.post('/api/chat/mode', (req, res) => {
  const { phone, mode } = req.body;
  if (!phone || !['ai', 'human'].includes(mode)) {
    return res.status(400).json({ ok: false, error: 'Valid phone and mode ("ai" | "human") required.' });
  }
  const cleanPhone = String(phone).replace(/\D/g, '');
  let chat = chatsStore.get(cleanPhone);
  if (!chat) {
    chat = {
      phone: cleanPhone,
      name: 'Guest ' + cleanPhone.slice(-4),
      mode,
      manualHumanOverride: mode === 'human',
      permanentHumanLock: mode === 'human',
      humanPausedAt: mode === 'human' ? Date.now() : 0,
      lastMessage: '',
      lastTime: new Date().toISOString(),
      history: []
    };
    chatsStore.set(cleanPhone, chat);
  } else {
    chat.mode = mode;
    chat.manualHumanOverride = mode === 'human';
    chat.permanentHumanLock = mode === 'human';
    chat.manualPauseActive = false;
    chat.humanPausedAt = mode === 'human' ? Date.now() : 0;
  }
  saveChatsStore();
  console.log(`🔀 Switched chat for ${cleanPhone} to [${mode.toUpperCase()} MODE]`);
  res.json({ ok: true, phone: cleanPhone, mode: chat.mode });
});

app.post('/api/chats/unlock-all', (req, res) => {
  let unlocked = 0;
  for (const c of chatsStore.values()) {
    if (c && (c.mode === 'human' || c.manualPauseActive)) {
      c.mode = 'ai';
      c.manualHumanOverride = false;
      c.manualPauseActive = false;
      c.permanentHumanLock = false;
      unlocked++;
    }
  }
  if (unlocked > 0) saveChatsStore();
  res.json({ ok: true, unlocked, total: chatsStore.size });
});

// 8. Staff Manual Reply from Dashboard (Human Mode)
app.post('/api/chat/send', async (req, res) => {
  const { to, message, keepAIMode, channel } = req.body;
  if (!to || !message) {
    return res.status(400).json({ ok: false, error: 'Recipient "to" and "message" are required.' });
  }

  const cleanPhone = String(to).replace(/\D/g, '');
  let sentVia = 'baileys';
  let messageId = null;

  try {
    // Determine channel: send via Meta if requested, or if Baileys is not connected, or if channel is meta
    const existingChat = chatsStore.get(cleanPhone);
    const targetChannel = channel || existingChat?.channel || (META_ACCESS_TOKEN && connectionStatus !== 'connected' ? 'meta' : 'baileys');

    if (targetChannel === 'meta' && META_ACCESS_TOKEN) {
      const resMeta = await sendMetaMessage(cleanPhone, message);
      sentVia = 'meta';
      messageId = resMeta?.messages?.[0]?.id;
      recordBotSentId(messageId);
    } else if (sock && connectionStatus === 'connected') {
      const jid = formatJid(cleanPhone);
      const result = await sock.sendMessage(jid, { text: message });
      rememberSentMessage(result);
      sentVia = 'baileys';
      messageId = result?.key?.id;
      recordBotSentId(messageId);
    } else if (META_ACCESS_TOKEN) {
      const resMeta = await sendMetaMessage(cleanPhone, message);
      sentVia = 'meta';
      messageId = resMeta?.messages?.[0]?.id;
      recordBotSentId(messageId);
    } else {
      return res.status(503).json({ ok: false, error: 'Neither Meta WhatsApp Cloud API nor QR connection is active.' });
    }
    let chat = findChatEntryByPhone(cleanPhone);
    if (!keepAIMode) {
      chat = markHumanTakeover(cleanPhone, message, { channel: sentVia, msgId: messageId });
    } else {
      if (!chat) {
        chat = {
          phone: cleanPhone,
          name: 'Guest ' + cleanPhone.slice(-4),
          mode: 'ai',
          channel: sentVia,
          lastMessage: message,
          lastTime: new Date().toISOString(),
          history: []
        };
        chatsStore.set(cleanPhone, chat);
      }
      chat.channel = sentVia;
      chat.lastMessage = message;
      chat.lastTime = new Date().toISOString();
      chat.history.push({
        id: messageId || ('out_' + Date.now()),
        fromMe: true,
        text: message,
        time: new Date().toISOString()
      });
      if (chat.history.length > 50) chat.history.shift();
      saveChatsStore();
    }

    res.json({
      ok: true,
      messageId,
      phone: cleanPhone,
      mode: chat.mode,
      sentVia
    });
  } catch (err) {
    console.error(`❌ Error sending manual reply to ${to}:`, err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── META WEBHOOK VERIFICATION (GET) ───
app.get(['/api/whatsapp/webhook', '/webhook'], (req, res) => {
  const mode = req.query['hub.mode'];
  const token = String(req.query['hub.verify_token'] || '');
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && META_VERIFY_TOKEN && safeConstantTimeEqual(token, META_VERIFY_TOKEN)) {
    console.log('✅ Meta Webhook challenge verified successfully!');
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// ─── META INCOMING MESSAGE WEBHOOK (POST) ───
app.post(['/api/whatsapp/webhook', '/webhook'], async (req, res) => {
  if (META_APP_SECRET) {
    const sigHeader = String(req.headers['x-hub-signature-256'] || '').trim();
    const expected = 'sha256=' + crypto.createHmac('sha256', META_APP_SECRET).update(req.rawBody || Buffer.from('')).digest('hex');
    if (!safeConstantTimeEqual(sigHeader, expected)) {
      console.warn('🛑 Rejected Meta webhook request with invalid X-Hub-Signature-256');
      return res.sendStatus(403);
    }
  }
  res.sendStatus(200); // Meta expects 200 fast

  try {
    const entry = req.body?.entry?.[0];
    const change = entry?.changes?.[0];
    const val = change?.value;
    const statuses = val?.statuses;
    if (statuses && statuses.length) {
      for (const s of statuses) {
        console.log(`📊 [Meta Delivery Status] ID: ${s.id} | Status: ${s.status} | Recipient: ${s.recipient_id}`, s.errors ? JSON.stringify(s.errors) : '');
      }
    }

    const messages = val?.messages;
    if (!messages || !messages.length) return;

    for (const m of messages) {
      const from = m.from; // Sender phone number
      const contact = val?.contacts?.find(c => c.wa_id === from);
      const name = sanitizeWhatsAppDisplayName(contact?.profile?.name, from);
      const msgTime = parseInt(m.timestamp, 10) || Math.floor(Date.now() / 1000);

      let text = '';
      if (m.type === 'text') {
        text = m.text?.body || '';
      } else if (m.type === 'interactive') {
        text = m.interactive?.button_reply?.title || m.interactive?.list_reply?.title || '';
      } else if (m.type === 'image') {
        const metaChat = findChatEntryByPhone(from);
        text = m.image?.caption || ((metaChat && wasPaymentQrSentRecently(metaChat, 3 * 3600 * 1000)) ? '[Payment screenshot image sent]' : '');
      } else if (m.type === 'button') {
        text = m.button?.text || '';
      } else if (m.type === 'audio' && m.audio?.id) {
        try {
          const metaAudio = await downloadMetaAudioBuffer(m.audio.id);
          await handleIncomingVoiceNoteBuffer(
            `meta_${from}`,
            from,
            name,
            metaAudio?.buffer,
            m.audio.mime_type || metaAudio?.mimeType || 'audio/ogg',
            msgTime,
            'meta'
          );
        } catch (metaAudErr) {
          console.warn('⚠️ Meta voice note processing error:', metaAudErr.message);
          await handleGuestMessage(`meta_${from}`, from, name, '', msgTime, 'meta', {
            isVoiceNote: true,
            voiceUnclear: true,
            voiceReason: metaAudErr.message
          });
        }
        continue;
      }

      text = text.trim();
      if (!text) continue;

      console.log(`📡 [Meta Webhook] Incoming message from ${from} (${name}): "${text}"`);
      await handleGuestMessage(`meta_${from}`, from, name, text, msgTime, 'meta', { hasImage: m.type === 'image' });
    }
  } catch (err) {
    console.error('❌ Error handling Meta webhook message:', err);
  }
});

// ─── META DIRECT SEND API ───
app.post('/api/whatsapp/send-meta', async (req, res) => {
  const { to, message } = req.body;
  if (!to || !message) {
    return res.status(400).json({ ok: false, error: 'Recipient "to" and "message" are required.' });
  }
  try {
    const result = await sendMetaMessage(to, message);
    res.json({ ok: true, result });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ==================== GATEWAY AUTOMATION FIREWALL ====================
// Strict server-side enforcement of CRM settings (prevents disabled alerts from ever leaving the server)
const recentDispatches = new Map();

function isDuplicateDispatch(to, text, bookingId) {
  const key = `${to}_${bookingId || (text ? text.substring(0, 50) : '')}`;
  const now = Date.now();
  const lastTime = recentDispatches.get(key);
  if (lastTime && (now - lastTime) < 45000) { // 45 seconds debounce
    return true;
  }
  recentDispatches.set(key, now);
  if (recentDispatches.size > 200) {
    for (const [k, t] of recentDispatches.entries()) {
      if (now - t > 60000) recentDispatches.delete(k);
    }
  }
  return false;
}

function verifyGatewayFirewall(to, text, type, isGroupMsg, meta = {}) {
  if (!text || !String(text).trim()) {
    return { allowed: false, reason: 'empty_message_blocked' };
  }

  const cfg = loadPersistentConfig();
  if (!cfg) return { allowed: true };

  if (type === 'laptop_startup_status' || type === 'manual_chat' || type === 'whatsapp_otp') {
    return { allowed: true };
  }

  // 1. MASTER AUTOMATION CHECK
  if (cfg.auto_send_enabled === false) {
    return { allowed: false, reason: 'master_automation_paused' };
  }

  const reqType = String(type || '').toLowerCase();

  // 2. BOOKING DATA GROUP ALERT CHECK (ON unless explicitly disabled)
  const isBookingGroupTarget = String(to).includes('120363425834560086') ||
                               String(to) === String(cfg.booking_group_id) ||
                               reqType === 'new_booking_group' ||
                               reqType === 'booking_group_alert' ||
                               (reqType === '' && text && text.includes('BOOKING DATA'));

  if (isBookingGroupTarget) {
    if (reqType === 'motor_reminder_3h') {
      return cfg.motor_reminder_3h_enabled === false ? { allowed: false, reason: 'motor_reminder_disabled' } : { allowed: true };
    }
    if (reqType === 'daily_checkout_list') {
      return cfg.send_daily_checkout_list === false ? { allowed: false, reason: 'daily_checkout_list_disabled' } : { allowed: true };
    }
    if (reqType === 'pending_pay_id_8pm') {
      return cfg.pending_pay_id_8pm_enabled === false ? { allowed: false, reason: 'pending_pay_id_8pm_disabled' } : { allowed: true };
    }
    if (reqType === 'car_photo_10pm') {
      return cfg.car_photo_10pm_enabled === false ? { allowed: false, reason: 'car_photo_10pm_disabled' } : { allowed: true };
    }
    if (cfg.send_booking_group === false || cfg.send_booking_group === 'disabled' || cfg.send_booking_group === 'off') {
      return { allowed: false, reason: 'booking_data_group_alerts_disabled' };
    }
    // Enforce configurable Pre-Check-in hours window at gateway firewall too
    const preHours = Number.isFinite(Number(cfg.pre_checkin_hours_before)) ? Math.max(0, Number(cfg.pre_checkin_hours_before)) : 5;
    if (!meta.force && preHours > 0 && (reqType === 'new_booking_group' || reqType === 'booking_group_alert' || (text && text.includes('NEW BOOKING CONFIRMED')))) {
      let ciDate = meta.checkIn ? String(meta.checkIn).slice(0, 10) : '';
      let ciTime = meta.checkInTime || '14:00';
      if (!ciDate && text) {
        const m = String(text).match(/Check-in:\*?\s*([0-9]{1,2}\s+[A-Za-z]{3}\s+[0-9]{4})(?:\s*\(([0-9]{1,2}:[0-9]{2})\))?/i);
        if (m) {
          const parsed = Date.parse(m[1] + ' 00:00:00 GMT+0530');
          if (Number.isFinite(parsed)) ciDate = new Date(parsed + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
          if (m[2]) ciTime = m[2];
        }
      }
      if (/^\d{4}-\d{2}-\d{2}$/.test(ciDate)) {
        const ciMs = getCheckInIstEpochMs(ciDate, ciTime);
        if (ciMs && (ciMs - Date.now()) / 3600000 > preHours) {
          return { allowed: false, reason: `deferred_until_pre_checkin_${preHours}h` };
        }
      }
    }
    return { allowed: true };
  }

  // 2B. FOLLOW-UP LEADS GROUP CHECK
  if (reqType === 'lead_group_share' || String(to) === String(cfg.leads_group_id || DEFAULT_LEADS_GROUP_ID)) {
    if (!meta.force && cfg.send_leads_group === false) {
      return { allowed: false, reason: 'leads_group_disabled' };
    }
    return { allowed: true };
  }

  // 3. INVESTOR GROUP ALERT CHECK (Instant per-booking auto-trigger)
  const isInvestorTarget = reqType === 'new_booking_investor' ||
                           reqType === 'investor_report' ||
                           (isGroupMsg && text && (text.includes('Investor Statement') || text.includes('INVESTOR')));

  if (isInvestorTarget) {
    if (!meta.force && cfg.send_investor_booking !== true) {
      return { allowed: false, reason: 'investor_group_alerts_disabled' };
    }
  }
  if (reqType === 'auto_1159pm_investor' && !meta.force && cfg.auto_1159pm_investor_enabled === false) {
    return { allowed: false, reason: 'auto_1159pm_investor_disabled' };
  }
  if (reqType.startsWith('investor_reminder') && !meta.force && cfg.investor_reminder_11pm_enabled === false) {
    return { allowed: false, reason: 'investor_reminder_disabled' };
  }

  // 4. PROPERTY-WISE INVESTOR GROUP CHECK
  if (isGroupMsg && cfg.investor_groups) {
    for (const [propKey, mappedTarget] of Object.entries(cfg.investor_groups)) {
      if (mappedTarget === 'disabled' || mappedTarget === 'off' || mappedTarget === '') {
        if (text && text.toLowerCase().includes(propKey.toLowerCase())) {
          return { allowed: false, reason: `property_${propKey}_alerts_silenced` };
        }
      }
    }
  }

  // 5. DAILY AUTOMATION SUB-TOGGLE ENFORCEMENT
  if (reqType === 'daily_1pm_guest_checkin') {
    if (!meta.force && cfg.send_daily_1pm_checkin !== true) {
      return { allowed: false, reason: 'daily_1pm_checkin_disabled' };
    }
    return { allowed: true };
  }
  if (reqType === 'daily_6pm_vehicle' || reqType === 'post_booking_30m_vehicle') {
    if (!meta.force && cfg.send_daily_6pm_vehicle === false) {
      return { allowed: false, reason: 'daily_6pm_vehicle_disabled' };
    }
    return { allowed: true };
  }
  if (reqType === 'daily_7pm_guest_details') {
    if (!meta.force && cfg.send_daily_7pm_guest_details === false) {
      return { allowed: false, reason: 'daily_7pm_guest_details_disabled' };
    }
    return { allowed: true };
  }
  if (reqType.startsWith('caretaker_') && !meta.force && cfg.caretaker_alerts_enabled === false) {
    return { allowed: false, reason: 'caretaker_alerts_disabled' };
  }
  if (reqType === 'checkout_google_review' && !meta.force && cfg.send_checkout_review === false) {
    return { allowed: false, reason: 'checkout_review_disabled' };
  }
  if (reqType === 'pre_checkin_4h_reminder' && !meta.force && cfg.send_welcome === false) {
    return { allowed: false, reason: 'guest_pass_disabled' };
  }
  if (reqType === 'night_missed_call' && !meta.force && cfg.night_missed_call_enabled === false) {
    return { allowed: false, reason: 'night_missed_call_disabled' };
  }
  if (reqType === 'laptop_reminder_1230' || reqType === 'laptop_startup_status' || reqType === 'manual_chat') {
    return { allowed: true };
  }

  // 6. GUEST CONFIRMATION PASS CHECK (Blocks guest passes when send_welcome === false unless forced)
  const isGuestPass = !isGroupMsg && (
    reqType === 'guest_welcome' ||
    reqType === 'guest_confirmation' ||
    (text && (
      text.includes('THE UNIQUE HAVEN HOMES') ||
      text.includes('BOOKING CONFIRMED') ||
      text.includes('Thank you for booking') ||
      text.includes('Welcome to *')
    ))
  );
  if (isGuestPass) {
    if (!meta.force && cfg.send_welcome === false) {
      return { allowed: false, reason: 'guest_pass_disabled' };
    }
  }

  return { allowed: true };
}

// 9. Standard Send Message API (With Smart Dual-Engine Fallback)
app.post('/send-message', async (req, res) => {
  const { to, message, isGroup } = req.body;
  if (!to || !message) {
    return res.status(400).json({ ok: false, error: 'Target (to) and message text are required.' });
  }

  const isGroupMsg = !!isGroup || String(to).includes('@g.us') || String(to).includes('-');

  // 🛡️ GATEWAY FIREWALL ENFORCEMENT (Stops disabled or premature alerts at hardware/server level)
  const firewall = verifyGatewayFirewall(to, message, req.body.type, isGroupMsg, {
    checkIn: req.body.checkIn,
    checkInTime: req.body.checkInTime,
    force: !!req.body.force
  });
  if (!firewall.allowed) {
    console.log(`🛑 [GATEWAY FIREWALL BLOCKED] Target: ${to} | Reason: ${firewall.reason}`);
    return res.json({
      ok: false,
      blocked: true,
      reason: firewall.reason,
      message: `Blocked by WhatsApp Hub automation settings (${firewall.reason})`
    });
  }

  // 🛡️ Persistent Booking-Level Dedup Guard (prevents double sends between CRM browser & VPS auto-watcher)
  const bookingSlot = getBookingDispatchSlot(req.body.type, isGroupMsg, to);
  if (!req.body.force && req.body.bookingId && bookingSlot && isBookingEventAlreadyDispatched(req.body.bookingId, bookingSlot)) {
    console.log(`⏭️ [BOOKING DEDUP] Skipped duplicate ${bookingSlot} for ${to} (${req.body.bookingId})`);
    return res.json({
      ok: true,
      deduplicated: true,
      recipient: to,
      message: `Already dispatched ${bookingSlot} for booking ${req.body.bookingId}`
    });
  }

  // 🛡️ Deduplication Guard (Prevents multi-tab / duplicate events)
  if (isDuplicateDispatch(to, message, req.body.bookingId)) {
    console.log(`⏭️ [GATEWAY DEBOUNCE] Dropped duplicate message for ${to} (${req.body.bookingId})`);
    return res.json({
      ok: true,
      deduplicated: true,
      recipient: to,
      message: 'Duplicate message already sent in last 45s'
    });
  }

  const shouldAttachLogo = !isGroupMsg && (
    req.body.includeLogo === true ||
    req.body.type === 'guest_welcome' ||
    req.body.type === 'guest_confirmation' ||
    req.body.type === 'guest_pass_manual'
  );

  // 🛡️ DUAL-ENGINE FALLBACK: If Baileys is offline and recipient is a guest/individual phone:
  if (!isGroupMsg && (connectionStatus !== 'connected' || !sock) && META_ACCESS_TOKEN) {
    try {
      console.log(`🔀 Baileys offline. Smart failover: Sending guest message to ${to} via Meta Cloud API...`);
      const metaRes = shouldAttachLogo
        ? await sendMetaImageMessage(to, BRAND_PREVIEW_URL, message).catch(() => sendMetaMessage(to, message))
        : await sendMetaMessage(to, message);
      const metaId = metaRes?.messages?.[0]?.id;
      if (req.body.bookingId && bookingSlot) markBookingEventDispatched(req.body.bookingId, bookingSlot);
      recordAuditLog({
        id: metaId,
        to,
        isGroup: false,
        text: message,
        type: req.body.type,
        bookingId: req.body.bookingId,
        guestName: req.body.guestName,
        status: 'sent',
        gateway: 'Meta Cloud API'
      });
      return res.json({
        ok: true,
        messageId: metaId,
        sentVia: 'meta_fallback',
        recipient: to,
        timestamp: new Date().toISOString()
      });
    } catch(mErr) {
      console.warn('⚠️ Meta fallback attempt error:', mErr.message);
    }
  }

  if (connectionStatus !== 'connected' || !sock) {
    recordAuditLog({
      to,
      isGroup: isGroupMsg,
      text: message,
      type: req.body.type,
      bookingId: req.body.bookingId,
      guestName: req.body.guestName,
      status: 'failed',
      error: 'WhatsApp sender is not connected',
      gateway: getHostLabel()
    });
    return res.status(503).json({ ok: false, error: 'WhatsApp sender is not connected. Please scan QR in WhatsApp Hub.' });
  }

  try {
    const jid = formatJid(to);
    const logoFile = shouldAttachLogo ? resolveBrandLogoFile() : null;
    const result = logoFile
      ? await sock.sendMessage(jid, { image: fs.readFileSync(logoFile), caption: message })
      : await sock.sendMessage(jid, { text: message });
    rememberSentMessage(result);
    const msgId = result?.key?.id;
    if (req.body.bookingId && bookingSlot) markBookingEventDispatched(req.body.bookingId, bookingSlot);

    recordAuditLog({
      id: msgId,
      to,
      isGroup: isGroupMsg,
      text: message,
      type: req.body.type,
      bookingId: req.body.bookingId,
      guestName: req.body.guestName,
      status: 'sent',
      gateway: getHostLabel()
    });

    appendOutgoingToChatStore(String(to).replace(/\D/g, ''), req.body.guestName, msgId, message);

    res.json({
      ok: true,
      messageId: msgId,
      recipient: jid,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error(`❌ Failed sending message to ${to}:`, err);
    recordAuditLog({
      to,
      isGroup: isGroupMsg,
      text: message,
      type: req.body.type,
      bookingId: req.body.bookingId,
      guestName: req.body.guestName,
      status: 'failed',
      error: err.message,
      gateway: getHostLabel()
    });

    // Secondary fallback for individual phone if Baileys threw socket error
    if (!isGroupMsg && META_ACCESS_TOKEN) {
      try {
        console.log(`🔀 Secondary fallback: Retrying ${to} via Meta Cloud API...`);
        const metaRes = await sendMetaMessage(to, message);
        return res.json({
          ok: true,
          messageId: metaRes?.messages?.[0]?.id,
          sentVia: 'meta_fallback',
          recipient: to,
          timestamp: new Date().toISOString()
        });
      } catch (e) {}
    }

    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── 9B. WHATSAPP OTP VERIFICATION ENGINE (Guest Portal & Direct Booking) ───
const _waOtpStore = new Map();
const _waOtpSessions = new Map();

function normalizeOtpPhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 10) d = '91' + d;
  return d;
}

app.post('/api/otp/send', async (req, res) => {
  try {
    let phone = normalizeOtpPhone(req.body?.phone);
    const rawBookingId = String(req.body?.bookingId || '').trim();
    let matchedBookingId = '';

    // Support secure lookup by Booking ID without leaking phone/guest details before OTP check
    if ((!phone || phone.length < 10) && rawBookingId) {
      const cleanBid = rawBookingId.replace(/[,()]/g, '').trim();
      const rows = await fetchSupabaseJson(
        `guest_register?select=booking_id,airbnb_confirmation_code,phone,guest_name,is_cancelled,booking_mode&or=(booking_id.ilike.${encodeURIComponent('%' + cleanBid + '%')},airbnb_confirmation_code.ilike.${encodeURIComponent('%' + cleanBid + '%')})&limit=8`
      );
      const bk = (Array.isArray(rows) ? rows : []).find(r =>
        r?.is_cancelled !== true &&
        !/^offline-blocked$/i.test(r.booking_mode || '') &&
        !/blocked slot|🔒/i.test(r.guest_name || '')
      ) || (Array.isArray(rows) ? rows[0] : null);
      if (!bk) {
        return res.status(404).json({ ok: false, error: 'Booking ID not found. Please check your ID or use your registered mobile number.' });
      }
      phone = normalizeOtpPhone(bk.phone);
      matchedBookingId = bk.booking_id || cleanBid;
      if (!phone || phone.length < 10) {
        return res.status(400).json({ ok: false, noPhone: true, error: 'No WhatsApp mobile number is registered on this Booking ID. Please contact Host Desk (+91 9194109911).' });
      }
    }

    if (!phone || phone.length < 10 || phone.length > 15) {
      return res.status(400).json({ ok: false, error: 'Valid 10-digit mobile number or Booking ID required.' });
    }

    const now = Date.now();
    const prev = _waOtpStore.get(phone);
    const windowStart = now - 15 * 60 * 1000;
    const recentSends = (prev?.sentTimestamps || []).filter(ts => ts > windowStart);
    if (recentSends.length >= 3) {
      return res.status(429).json({ ok: false, error: 'Too many OTP requests. Please wait 15 minutes before requesting again.' });
    }
    if (recentSends.length > 0 && (now - recentSends[recentSends.length - 1]) < 35 * 1000) {
      return res.status(429).json({ ok: false, error: 'Please wait 35 seconds before resending OTP.' });
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const guestName = String(req.body?.guestName || 'Guest').trim().slice(0, 60);
    const purpose = String(req.body?.purpose || 'Direct Stay Booking').trim().slice(0, 60);
    const otpText =
      `🔐 *THE UNIQUE HAVEN HOMES*\n` +
      `Namaste ${guestName},\n\n` +
      `Your verification OTP for *${purpose}* is:\n` +
      `*${code}*\n\n` +
      `⏱️ Valid for 5 minutes. Never share this code with anyone.`;

    const createOtpSession = () => {
      const otpSessionId = crypto.randomBytes(16).toString('hex');
      _waOtpSessions.set(otpSessionId, {
        phone,
        bookingId: matchedBookingId || '',
        expiresAt: now + 10 * 60 * 1000
      });
      // Purge stale sessions occasionally
      if (_waOtpSessions.size > 500) {
        for (const [k, v] of _waOtpSessions.entries()) {
          if (Date.now() > v.expiresAt) _waOtpSessions.delete(k);
        }
      }
      return otpSessionId;
    };
    const phoneMasked = '+91 ******' + phone.slice(-4);

    // 1. Primary: Controlled Baileys WhatsApp OTP when gateway is connected (fast, reliable, rate-limited 3 per 15m)
    if (sock && connectionStatus === 'connected') {
      waSafety.markConsented(phone); // user just requested this OTP — consent, not a cold new chat
      const sent = await sock.sendMessage(formatJid(phone), { text: otpText });
      _waOtpStore.set(phone, {
        code,
        expiresAt: now + 5 * 60 * 1000,
        attempts: 0,
        sentTimestamps: [...recentSends, now]
      });
      const otpSessionId = createOtpSession();
      recordAuditLog({
        id: sent?.key?.id,
        to: phone,
        isGroup: false,
        text: `[OTP] Booking verification OTP sent (${purpose})`,
        type: 'whatsapp_otp',
        guestName,
        status: 'sent',
        gateway: 'Baileys Web'
      });
      return res.json({
        ok: true,
        channel: 'whatsapp_baileys',
        ...(matchedBookingId ? {} : { phone }),
        phoneMasked,
        otpSessionId,
        expiresIn: 300
      });
    }

    // 2. Fallback: Official Meta Cloud API if Baileys is disconnected and valid token exists
    if (META_ACCESS_TOKEN && META_PHONE_NUMBER_ID) {
      try {
        const metaRes = await sendMetaMessage(phone, otpText);
        _waOtpStore.set(phone, {
          code,
          expiresAt: now + 5 * 60 * 1000,
          attempts: 0,
          sentTimestamps: [...recentSends, now]
        });
        const otpSessionId = createOtpSession();
        recordAuditLog({
          id: metaRes?.messages?.[0]?.id,
          to: phone,
          isGroup: false,
          text: `[OTP] Verification code sent via Meta (${purpose})`,
          type: 'whatsapp_otp',
          guestName,
          status: 'sent',
          gateway: 'Meta Cloud API'
        });
        return res.json({
          ok: true,
          channel: 'whatsapp_meta',
          ...(matchedBookingId ? {} : { phone }),
          phoneMasked,
          otpSessionId,
          expiresIn: 300
        });
      } catch (metaErr) {
        console.warn('⚠️ Meta OTP send failed:', metaErr?.message || metaErr);
      }
    }

    return res.status(503).json({
      ok: false,
      error: 'WhatsApp Gateway is currently offline. Please continue manually or retry shortly.'
    });
  } catch (err) {
    console.error('❌ /api/otp/send error:', err);
    return res.status(500).json({ ok: false, error: err.message || 'Failed to send WhatsApp OTP' });
  }
});

app.post('/api/otp/verify', async (req, res) => {
  try {
    let phone = normalizeOtpPhone(req.body?.phone);
    let sessionBookingId = '';
    const sid = String(req.body?.otpSessionId || '').trim();
    if ((!phone || phone.length < 10) && sid) {
      const sess = _waOtpSessions.get(sid);
      if (!sess || Date.now() > sess.expiresAt) {
        _waOtpSessions.delete(sid);
        return res.status(400).json({ ok: false, verified: false, error: 'OTP session expired. Please request a fresh OTP.' });
      }
      phone = sess.phone;
      sessionBookingId = sess.bookingId || '';
    }
    const entered = String(req.body?.otp || '').replace(/\D/g, '').trim();
    if (!phone || entered.length !== 6) {
      return res.status(400).json({ ok: false, verified: false, error: 'Enter the 6-digit OTP.' });
    }

    const record = _waOtpStore.get(phone);
    if (!record) {
      return res.status(400).json({ ok: false, verified: false, error: 'OTP expired or not requested. Please resend.' });
    }
    if (Date.now() > record.expiresAt) {
      _waOtpStore.delete(phone);
    if (sid) _waOtpSessions.delete(sid);
      return res.status(400).json({ ok: false, verified: false, error: 'OTP expired. Please request a new code.' });
    }

    record.attempts += 1;
    if (record.attempts > 5) {
      _waOtpStore.delete(phone);
    if (sid) _waOtpSessions.delete(sid);
      return res.status(429).json({ ok: false, verified: false, error: 'Too many wrong attempts. Request a fresh OTP.' });
    }

    if (entered !== record.code) {
      return res.status(400).json({ ok: false, verified: false, error: 'Invalid OTP code. Please check WhatsApp & retry.' });
    }

    _waOtpStore.delete(phone);
    if (sid) _waOtpSessions.delete(sid);

    // Securely look up returning guest in guest_register AFTER OTP verification passes
    let found = false;
    let guest = null;
    try {
      const last10 = phone.slice(-10);
      if (last10.length === 10) {
        const rows = await fetchSupabaseJson(
          `guest_register?select=guest_name,phone,notes,check_in,booking_mode&phone=ilike.*${last10}&is_cancelled=neq.true&order=check_in.desc&limit=10`
        );
        const match = (Array.isArray(rows) ? rows : []).find(r =>
          r?.guest_name && !/blocked slot|🔒/i.test(r.guest_name) && !/^offline-blocked$/i.test(r.booking_mode || '')
        );
        if (match) {
          found = true;
          const notes = String(match.notes || '');
          const locMatch = notes.match(/Guest Location:\s*([^|]+)/i)?.[1]?.trim() || '';
          let city = '';
          let country = 'India';
          if (locMatch) {
            const parts = locMatch.split(',').map(s => s.trim()).filter(Boolean);
            if (parts.length > 1) {
              country = parts[parts.length - 1];
              city = parts.slice(0, -1).join(', ');
            } else if (parts.length === 1) {
              city = parts[0];
            }
          }
          const purposeRaw = notes.match(/Purpose:\s*([^|]+)/i)?.[1]?.trim().toLowerCase() || '';
          let purpose = 'leisure';
          if (purposeRaw.includes('family')) purpose = 'family';
          else if (purposeRaw.includes('business') || purposeRaw.includes('corp')) purpose = 'business';
          else if (purposeRaw.includes('wedding')) purpose = 'wedding';
          else if (purposeRaw.includes('medical')) purpose = 'medical';
          else if (purposeRaw.includes('other')) purpose = 'other';

          guest = {
            guest_name: String(match.guest_name || '').trim(),
            phone: last10,
            city,
            country: country || 'India',
            purpose,
            last_stay: match.check_in || ''
          };
        }
        if (!guest) {
          const mgmtNames = {
            '9194109911': 'Praveen Singh',
            '9454470872': 'Praveen Singh',
            '9450055554': 'Shahanshah',
            '8299600709': 'Firoz Khan'
          };
          if (mgmtNames[last10]) {
            found = true;
            guest = { guest_name: mgmtNames[last10], phone: last10, city: 'Lucknow', country: 'India', purpose: 'business', last_stay: '' };
          } else {
            const empRows = await fetchSupabaseJson(`employees?select=name,phone,role&phone=ilike.*${last10}&limit=3`).catch(() => []);
            const empMatch = (Array.isArray(empRows) ? empRows : []).find(e => e?.name && isPlausibleHumanName(e.name));
            if (empMatch) {
              found = true;
              guest = { guest_name: String(empMatch.name).trim(), phone: last10, city: 'Lucknow', country: 'India', purpose: 'business', last_stay: '' };
            } else {
              const chatEntry = findChatEntryByPhone(last10);
              if (chatEntry?.name && isPlausibleHumanName(chatEntry.name)) {
                found = true;
                guest = { guest_name: String(chatEntry.name).trim(), phone: last10, city: '', country: 'India', purpose: 'leisure', last_stay: '' };
              }
            }
          }
        }
      }
    } catch (lookupErr) {
      console.warn('⚠️ Guest lookup after OTP verify failed:', lookupErr.message);
    }

    const guestAuthToken = createGuestAuthToken(phone, sessionBookingId);
    return res.json({ ok: true, verified: true, phone, bookingId: sessionBookingId || undefined, guestAuthToken, found, guest });
  } catch (err) {
    return res.status(500).json({ ok: false, verified: false, error: err.message || 'Verification failed' });
  }
});

function createGuestAuthToken(phone, bookingId = '') {
  const payload = Buffer.from(JSON.stringify({
    p: normalizeOtpPhone(phone).slice(-10),
    b: String(bookingId || ''),
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', GUEST_AUTH_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyGuestAuthToken(token) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expected = crypto.createHmac('sha256', GUEST_AUTH_SECRET).update(payload).digest('base64url');
    if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!decoded || !decoded.p || Date.now() > Number(decoded.exp || 0)) return null;
    return decoded;
  } catch (e) {
    return null;
  }
}

function sanitizeFirstName(rawName) {
  const clean = String(rawName || '').replace(/\s+/g, ' ').trim();
  if (!clean) return 'Guest';
  const parts = clean.split(' ').filter(Boolean);
  let f = parts[0] || 'Guest';
  if (/^(mr|mrs|ms|dr|shri|smt)\.?$/i.test(f) && parts[1]) {
    f = `${f.replace(/\.$/, '')}. ${parts[1]}`;
  }
  return f;
}

// ─── 9C. HARDENED READ-ONLY PUBLIC ENDPOINTS (Zero PII Exposed) ───
function normTvRoomKey(rid) {
  const clean = String(rid || '').replace(/[\s\-_]/g, '').toUpperCase();
  if (!clean) return '';
  if (/^(FLAT)?(101|102|201|202|301|302|401|402|501|502)$/.test(clean)) return 'GOM' + clean.replace(/^FLAT/, '');
  return clean;
}

function loadTvWelcomeStore() {
  try {
    if (fs.existsSync(TV_STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(TV_STORE_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (e) {}
  return {
    tv_welcome_settings: null,
    tv_welcome_devices: null,
    settings_updated_at: null,
    devices_updated_at: null
  };
}

function saveTvWelcomeStore(store) {
  try {
    if (!fs.existsSync(AUTH_FOLDER)) fs.mkdirSync(AUTH_FOLDER, { recursive: true });
    fs.writeFileSync(TV_STORE_FILE, JSON.stringify(store, null, 2));
    return true;
  } catch (err) {
    console.warn('⚠️ Could not save TV welcome store:', err.message);
    return false;
  }
}

function parseMaybeJsonObj(raw, fallback = null) {
  if (!raw) return fallback;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(String(raw));
  } catch (e) {
    return fallback;
  }
}

function sanitizeHouseRulesList(list) {
  if (!Array.isArray(list)) return list;
  return list.map(rule => {
    if (!rule || typeof rule !== 'object') return rule;
    const t = String(rule.title || '');
    const d = String(rule.desc || '');
    if (/no\s*indoor\s*smoking/i.test(t) || /smoking is only permitted on open balconies/i.test(d)) {
      return {
        icon: '🍷',
        title: 'Responsible Stay & Smoking (18+)',
        desc: 'Private drinks & smoking permitted responsibly with ashtrays/coasters. Damage or stains are billed to deposit.'
      };
    }
    if (/quiet hours/i.test(t) && !/11/i.test(t)) {
      return {
        icon: '🎶',
        title: 'Music Till 11 PM · Soft Volume After',
        desc: 'Moderate indoor music welcome until 11:00 PM; strictly soft/low indoor volume afterwards. Zero loud speakers.'
      };
    }
    return rule;
  });
}

function mergeTvSettingsLayers(sbSettingsRaw, vpsSettingsRaw) {
  const sbSet = parseMaybeJsonObj(sbSettingsRaw, {}) || {};
  const vpsSet = parseMaybeJsonObj(vpsSettingsRaw, {}) || {};
  const sbOv = (sbSet.overrides && typeof sbSet.overrides === 'object') ? sbSet.overrides : {};
  const vpsOv = (vpsSet.overrides && typeof vpsSet.overrides === 'object') ? vpsSet.overrides : {};
  const merged = {
    ...sbSet,
    ...vpsSet,
    overrides: { ...sbOv, ...vpsOv }
  };
  if (Array.isArray(merged.houseRules)) {
    merged.houseRules = sanitizeHouseRulesList(merged.houseRules);
  }
  return merged;
}

function resolveMergedTvDevices(sbDevicesRaw, vpsDevicesRaw) {
  const sbParsed = parseMaybeJsonObj(sbDevicesRaw, null);
  const vpsParsed = parseMaybeJsonObj(vpsDevicesRaw, null);
  const extractList = (d) => Array.isArray(d?.devices) ? d.devices : (Array.isArray(d) ? d : []);
  if (vpsParsed !== null) return extractList(vpsParsed);
  return extractList(sbParsed);
}

app.get('/api/public/tv-studio-config', (req, res) => {
  const store = loadTvWelcomeStore();
  return res.json({
    ok: true,
    tv_welcome_settings: store.tv_welcome_settings || null,
    tv_welcome_devices: store.tv_welcome_devices || null,
    settings_updated_at: store.settings_updated_at || null,
    devices_updated_at: store.devices_updated_at || null
  });
});

app.post('/api/public/tv-settings', async (req, res) => {
  try {
    const auth = await verifyCrmStaffBearer(req);
    if (!auth.ok) {
      return res.status(auth.status || 401).json({ ok: false, error: auth.error });
    }
    const key = String(req.body?.key || '').trim();
    if (!['tv_welcome_settings', 'tv_welcome_devices'].includes(key)) {
      return res.status(400).json({ ok: false, error: 'Invalid setting key.' });
    }
    const parsedVal = parseMaybeJsonObj(req.body?.value, null);
    if (!parsedVal || typeof parsedVal !== 'object') {
      return res.status(400).json({ ok: false, error: 'Invalid JSON setting payload.' });
    }

    const store = loadTvWelcomeStore();
    const nowIso = new Date().toISOString();
    store[key] = parsedVal;
    if (key === 'tv_welcome_settings') store.settings_updated_at = nowIso;
    if (key === 'tv_welcome_devices') store.devices_updated_at = nowIso;
    saveTvWelcomeStore(store);

    // Best-effort sync to Supabase app_settings using staff JWT or service_role
    let supabaseSynced = false;
    try {
      const valStr = JSON.stringify(parsedVal);
      const userJwt = (!process.env.SUPABASE_SERVICE_ROLE_KEY && auth.token) ? auth.token : null;
      const sbUp = await fetch(`${SUPABASE_URL}/rest/v1/app_settings?on_conflict=key`, {
        method: 'POST',
        headers: getSupabaseServiceHeaders({
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=representation'
        }, userJwt),
        body: JSON.stringify({ key, value: valStr, updated_at: nowIso })
      });
      if (sbUp.ok) {
        const rows = await sbUp.json().catch(() => []);
        if (Array.isArray(rows) && rows.length > 0) supabaseSynced = true;
      }
    } catch (e) {}

    return res.json({
      ok: true,
      key,
      persisted: supabaseSynced ? 'vps_and_supabase' : 'vps_only',
      updated_at: nowIso
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'TV settings save error' });
  }
});

const _tvConnectedPingThrottle = new Map();
async function handleTvConnectedPing(req, res) {
  try {
    const rawRoom = String((req.query?.room || req.body?.room || req.body?.room_id || '')).trim();
    const targetNorm = normTvRoomKey(rawRoom);
    const todayIst = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

    const [roomsRows, bksRows] = await Promise.all([
      fetchSupabaseJson('rooms?select=room_id,nickname,unit_no,wifi_ssid,wifi_password,caretaker_name,caretaker_phone').catch(() => []),
      fetchSupabaseJson(`guest_register?select=booking_id,room_id,guest_name,check_in,check_out,is_cancelled,verification_status&check_in=lte.${todayIst}&check_out=gte.${todayIst}&is_cancelled=neq.true&limit=60`).catch(() => [])
    ]);

    const room = (Array.isArray(roomsRows) ? roomsRows : []).find(r => normTvRoomKey(r.room_id) === targetNorm) || null;
    const roomId = room ? room.room_id : (rawRoom || 'TUHH Property');
    const propLabel = room ? `${room.nickname || room.room_id}${room.unit_no ? ` (${room.unit_no})` : ''}` : roomId;
    const bk = (Array.isArray(bksRows) ? bksRows : []).find(b =>
      normTvRoomKey(b.room_id) === targetNorm &&
      !['rejected', 'pending'].includes(String(b.verification_status || '').toLowerCase())
    ) || null;
    const guestFirst = bk ? sanitizeFirstName(bk.guest_name) : 'Guest';

    const tvStore = loadTvWelcomeStore();
    const tvCfg = parseMaybeJsonObj(tvStore.tv_welcome_settings, {}) || {};
    const throttleKey = targetNorm || 'GLOBAL';
    const lastPingAt = _tvConnectedPingThrottle.get(throttleKey) || 0;
    const nowMs = Date.now();
    let pingSent = false;

    if (nowMs - lastPingAt > 15 * 60 * 1000) {
      _tvConnectedPingThrottle.set(throttleKey, nowMs);
      pingSent = true;

      sendBackgroundWebPush({
        title: `📶 Room Arrival / Connect Alert · ${propLabel}`,
        body: `${guestFirst} scanned the room Welcome / Check-In QR in ${propLabel}.`,
        category: 'booking',
        roomId: room ? room.room_id : null,
        page: 'welcome-tv',
        tag: `tv-connect-${throttleKey}`
      }).catch(() => {});

      const cfg = loadPersistentConfig() || {};
      if (tvCfg.connectAlertWhatsapp !== false && connectionStatus === 'connected' && sock) {
        const alertMsg = `*📶 Room Connect / Arrival Ping*\n🏠 *Property:* ${propLabel}\n👤 *Guest:* ${guestFirst}\n🕒 *Time:* ${new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true })} IST\n\n_Guest scanned the TV Welcome Connect QR inside the room._`;
        const targetJid = formatJid(cfg.booking_group_id || '120363425834560086@g.us');
        sock.sendMessage(targetJid, { text: alertMsg }).catch(() => {});
      }
    }

    const wantsJson = req.method === 'POST' || String(req.query?.format || '').toLowerCase() === 'json' || /application\/json/i.test(String(req.headers.accept || ''));
    if (wantsJson) {
      return res.json({ ok: true, roomId, property: propLabel, guest: guestFirst, pingSent });
    }

    const escHtml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const waUrl = `https://wa.me/919194109911?text=${encodeURIComponent(`Hi! We have arrived & connected in ${propLabel}.`)}`;
    return res.send(`<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connected · The Unique Haven Homes</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;background:#1F0A10;color:#FBF7EF;font-family:system-ui,-apple-system,sans-serif;} .card{max-width:400px;width:100%;background:rgba(255,255,255,0.08);border:1px solid rgba(227,180,90,0.4);border-radius:20px;padding:26px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,0.4);} h1{font-size:22px;margin:10px 0 6px;color:#E3B45A;} p{font-size:14px;line-height:1.5;color:rgba(251,247,239,0.86);margin:0 0 18px;} .pill{display:inline-block;padding:8px 14px;border-radius:10px;background:rgba(16,185,129,0.16);border:1px solid rgba(110,231,183,0.4);color:#6EE7B7;font-weight:700;font-size:13px;margin-bottom:16px;} a.btn{display:block;padding:12px 16px;border-radius:12px;background:#16A34A;color:#fff;font-weight:800;text-decoration:none;font-size:14px;margin-bottom:10px;} a.sub{display:block;padding:10px 14px;border-radius:12px;background:rgba(255,255,255,0.1);color:#FBF7EF;font-weight:700;text-decoration:none;font-size:13px;}</style></head><body><div class="card"><div class="pill">✅ Host Notified Successfully</div><h1>Welcome, ${escHtml(guestFirst)}!</h1><p>Our 24/7 host team knows you are settled into <strong>${escHtml(propLabel)}</strong>. Need fresh towels, water, or help anytime?</p><a class="btn" href="${escHtml(waUrl)}">💬 Message 24/7 WhatsApp Butler</a><a class="sub" href="https://uniquehavenhomesstay.com/guest.html">🪪 Open Digital Stay Pass</a></div></body></html>`);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Connect ping error' });
  }
}
app.get('/api/public/tv-connected-ping', handleTvConnectedPing);
app.post('/api/public/tv-connected-ping', handleTvConnectedPing);

app.get('/api/public/tv-screen', async (req, res) => {
  try {
    const reqRoom = String(req.query?.room || '').trim();
    const reqMode = String(req.query?.mode || '').trim().toLowerCase();
    const reqCode = String(req.query?.code || '').trim().toUpperCase();
    const todayIst = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const tomorrowIst = new Date(Date.now() + 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

    const [roomsRows, setRows, bksRows] = await Promise.all([
      fetchSupabaseJson('rooms?select=room_id,nickname,property_name,unit_no,unit_type,wifi_ssid,wifi_password,caretaker_name,caretaker_phone,map_link,address,directions,landmarks,lock_type,rent_per_night,max_guests,notes,floor_info&order=unit_no').catch(() => []),
      fetchSupabaseJson('app_settings?select=key,value&key=in.(tv_welcome_devices,tv_welcome_settings,brand_name,google_review_link,checkin_time,checkout_time,manager_phone,website_url)').catch(() => []),
      fetchSupabaseJson(`guest_register?select=booking_id,room_id,guest_name,check_in,check_out,check_in_time,check_out_time,guests,booking_mode,is_cancelled,verification_status&check_in=lte.${tomorrowIst}&check_out=gte.${todayIst}&is_cancelled=neq.true&limit=80`).catch(() => [])
    ]);

    const sMap = {};
    (Array.isArray(setRows) ? setRows : []).forEach(r => { sMap[r.key] = r.value; });
    const tvStore = loadTvWelcomeStore();

    let pairedRoomId = '';
    let tvName = '';
    const mergedDevices = resolveMergedTvDevices(sMap.tv_welcome_devices, tvStore.tv_welcome_devices);
    if (reqCode && mergedDevices.length) {
      const hit = mergedDevices.find(d => String(d.code || '').toUpperCase() === reqCode);
      if (hit && hit.room_id) {
        pairedRoomId = hit.room_id;
        tvName = hit.tv_name || 'Living Room TV';
      }
    }

    const settings = mergeTvSettingsLayers(sMap.tv_welcome_settings, tvStore.tv_welcome_settings);

    const allRooms = Array.isArray(roomsRows) ? roomsRows : [];
    const targetRoomId = reqRoom || pairedRoomId;
    const isReception = reqMode === 'reception' || String(targetRoomId || '').toUpperCase() === 'RECEPTION';
    const targetNorm = normTvRoomKey(targetRoomId);
    const matchedRoom = (!isReception && targetNorm)
      ? (allRooms.find(r => normTvRoomKey(r.room_id) === targetNorm) || null)
      : null;

    // Strictly isolate guest property TVs to their own residence & active booking; Office Reception TV receives all 21 properties
    const scopedRooms = isReception ? allRooms : (matchedRoom ? [matchedRoom] : []);
    const sanitizedBookings = (Array.isArray(bksRows) ? bksRows : [])
      .filter(b => !['rejected', 'pending', 'phone_verified'].includes(String(b.verification_status || '').toLowerCase()))
      .filter(b => isReception || (targetNorm && normTvRoomKey(b.room_id) === targetNorm))
      .map(b => ({
        booking_id: b.booking_id,
        room_id: b.room_id,
        guest_name: sanitizeFirstName(b.guest_name),
        check_in: b.check_in,
        check_out: b.check_out,
        check_in_time: b.check_in_time,
        check_out_time: b.check_out_time,
        guests: b.guests,
        booking_mode: b.booking_mode,
        is_cancelled: b.is_cancelled,
        verification_status: b.verification_status
      }));

    return res.json({
      ok: true,
      isReception,
      rooms: scopedRooms,
      room: matchedRoom,
      pairedRoomId,
      tvName,
      settings,
      brandSettings: {
        brand_name: sMap.brand_name || 'The Unique Haven Homes',
        google_review_link: sMap.google_review_link || 'https://g.page/r/CULu3L6UlTelEBM/review',
        checkin_time: sMap.checkin_time || '1:00 PM',
        checkout_time: sMap.checkout_time || '11:00 AM',
        manager_phone: sMap.manager_phone || '9194109911',
        website_url: sMap.website_url || 'https://uniquehavenhomesstay.com'
      },
      activeBookings: sanitizedBookings
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'TV screen data error' });
  }
});

// ─── 9D. DYNAMIC PRICING RULES & MOBILE WELCOME SCREEN API ───
const DEFAULT_PRICING_RULES_STORE = {
  extraGuestDefaultRate: 700,
  oneBhkIncludedGuests: 2,
  multiBhkIncludedGuests: 6,
  staySecurityDeposit: 2000,
  partySecurityDeposit: 5000,
  rules: [],
  updated_at: null
};

function loadPricingRulesStore() {
  try {
    if (fs.existsSync(PRICING_RULES_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(PRICING_RULES_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        return {
          ...DEFAULT_PRICING_RULES_STORE,
          ...parsed,
          rules: Array.isArray(parsed.rules) ? parsed.rules : []
        };
      }
    }
  } catch (e) {}
  return { ...DEFAULT_PRICING_RULES_STORE, rules: [] };
}

function savePricingRulesStore(store) {
  try {
    if (!fs.existsSync(AUTH_FOLDER)) fs.mkdirSync(AUTH_FOLDER, { recursive: true });
    fs.writeFileSync(PRICING_RULES_FILE, JSON.stringify(store, null, 2));
    return true;
  } catch (e) {
    console.warn('⚠️ Could not save pricing rules store:', e.message);
    return false;
  }
}

function isOneBhkForPricing(roomId, roomType = '') {
  const idClean = String(roomId || '').trim().toUpperCase();
  const typeClean = String(roomType || '').trim();
  if (idClean === 'LUL-101' || idClean === 'LUL101') return true;
  return /\b1\s*bhk\b/i.test(typeClean);
}

function pricingClusterOfRoom(roomId) {
  const k = normTvRoomKey(roomId);
  if (k.startsWith('GOM') || k === 'FLAT402' || k === 'FLAT502') return 'vikalp';
  if (['VIL103', 'VIL104', 'VIL105'].includes(k)) return 'vishesh';
  if (['VIL106', 'VIL107', 'VIL108', 'LUL101', 'LUL402'].includes(k)) return 'lulu';
  return 'villas';
}

function ruleMatchesRoomServer(rule, roomId) {
  const targets = Array.isArray(rule?.roomIds) ? rule.roomIds : ['ALL'];
  if (!targets.length || targets.includes('ALL')) return true;
  if (!roomId) return targets.includes('ALL');
  const normId = normTvRoomKey(roomId);
  const cluster = pricingClusterOfRoom(roomId);
  return targets.some(t => {
    const clean = String(t || '').trim();
    if (!clean) return false;
    if (clean === 'CLUSTER:' + cluster) return true;
    return normTvRoomKey(clean) === normId || clean.toUpperCase() === String(roomId).toUpperCase();
  });
}

function calculateStayQuoteWithRules(baseRate, roomId, roomType, checkInStr, checkOutStr, guests, store) {
  const cfg = store || loadPricingRulesStore();
  const base = Number(baseRate) || 4500;
  const oneBhk = isOneBhkForPricing(roomId, roomType);
  const includedGuests = oneBhk ? Number(cfg.oneBhkIncludedGuests || 2) : Number(cfg.multiBhkIncludedGuests || 6);
  const gCount = Number(guests || includedGuests);
  const extraGuests = Math.max(0, gCount - includedGuests);

  const start = checkInStr ? new Date(checkInStr + 'T12:00:00Z') : null;
  const end = checkOutStr ? new Date(checkOutStr + 'T12:00:00Z') : null;
  const nights = (start && end && !isNaN(start.getTime()) && !isNaN(end.getTime()))
    ? Math.max(1, Math.round((end - start) / 86400000))
    : 1;

  let roomTotal = 0;
  let extraGuestTotal = 0;
  let lastExtraRate = Number(cfg.extraGuestDefaultRate || 700);
  const activeRules = (cfg.rules || []).filter(r => r && r.active !== false);

  for (let i = 0; i < nights; i++) {
    const dIso = start && !isNaN(start.getTime())
      ? new Date(start.getTime() + i * 86400000).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    let pct = 0;
    let nightExtraRate = Number(cfg.extraGuestDefaultRate || 700);
    for (const r of activeRules) {
      if (r.startDate && r.endDate && dIso >= r.startDate && dIso <= r.endDate && ruleMatchesRoomServer(r, roomId)) {
        pct = Number(r.pctChange || 0);
        if (r.extraGuestRate !== '' && r.extraGuestRate !== null && r.extraGuestRate !== undefined && !isNaN(Number(r.extraGuestRate))) {
          nightExtraRate = Number(r.extraGuestRate);
        }
      }
    }
    const nightRoomRate = pct !== 0 ? Math.round((base * (1 + pct / 100)) / 50) * 50 : base;
    roomTotal += nightRoomRate;
    extraGuestTotal += extraGuests * nightExtraRate;
    lastExtraRate = nightExtraRate;
  }

  const totalBase = roomTotal + extraGuestTotal;
  const effectiveNightlyRate = Math.round(totalBase / nights);
  return {
    nights,
    includedGuests,
    extraGuests,
    extraGuestRateUsed: lastExtraRate,
    roomTotal,
    extraGuestTotal,
    totalBase,
    effectiveNightlyRate
  };
}

app.get('/api/public/pricing-rules', async (req, res) => {
  try {
    let store = loadPricingRulesStore();
    if ((!store.rules || store.rules.length === 0) && !store.updated_at) {
      const rows = await fetchSupabaseJson('app_settings?select=key,value&key=eq.tuhh_pricing_rules&limit=1').catch(() => []);
      if (Array.isArray(rows) && rows[0] && rows[0].value) {
        const parsed = parseMaybeJsonObj(rows[0].value, null);
        if (parsed && typeof parsed === 'object') {
          store = { ...DEFAULT_PRICING_RULES_STORE, ...parsed, rules: Array.isArray(parsed.rules) ? parsed.rules : [] };
        }
      }
    }
    return res.json({ ok: true, ...store });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Pricing rules fetch error' });
  }
});

app.post('/api/public/pricing-rules', async (req, res) => {
  try {
    const auth = await verifyCrmStaffBearer(req);
    if (!auth.ok) return res.status(auth.status || 401).json({ ok: false, error: auth.error });
    const body = parseMaybeJsonObj(req.body, null);
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ ok: false, error: 'Invalid pricing rules payload.' });
    }
    const nowIso = new Date().toISOString();
    const store = {
      extraGuestDefaultRate: Math.max(0, Number(body.extraGuestDefaultRate ?? 700)),
      oneBhkIncludedGuests: Math.max(1, Number(body.oneBhkIncludedGuests ?? 2)),
      multiBhkIncludedGuests: Math.max(1, Number(body.multiBhkIncludedGuests ?? 6)),
      staySecurityDeposit: Math.max(0, Number(body.staySecurityDeposit ?? 2000)),
      partySecurityDeposit: Math.max(0, Number(body.partySecurityDeposit ?? 5000)),
      rules: Array.isArray(body.rules) ? body.rules.slice(0, 60) : [],
      updated_at: nowIso,
      updated_by: auth.name || auth.uid
    };
    savePricingRulesStore(store);

    let supabaseSynced = false;
    try {
      const userJwt = (!process.env.SUPABASE_SERVICE_ROLE_KEY && auth.token) ? auth.token : null;
      const sbUp = await fetch(`${SUPABASE_URL}/rest/v1/app_settings?on_conflict=key`, {
        method: 'POST',
        headers: getSupabaseServiceHeaders({
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=representation'
        }, userJwt),
        body: JSON.stringify({ key: 'tuhh_pricing_rules', value: JSON.stringify(store), updated_at: nowIso })
      });
      if (sbUp.ok) {
        const rows = await sbUp.json().catch(() => []);
        if (Array.isArray(rows) && rows.length > 0) supabaseSynced = true;
      }
    } catch (e) {}

    return res.json({ ok: true, persisted: supabaseSynced ? 'vps_and_supabase' : 'vps_only', ...store });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Pricing rules save error' });
  }
});

app.get('/api/public/welcome-card', async (req, res) => {
  try {
    const reqBookingId = String(req.query?.b || req.query?.bookingId || '').trim();
    const reqRoom = String(req.query?.room || '').trim();
    let booking = null;
    if (reqBookingId) {
      const bRows = await fetchSupabaseJson(
        `guest_register?select=booking_id,room_id,guest_name,check_in,check_out,check_in_time,check_out_time,guests,booking_mode,is_cancelled,verification_status&booking_id=eq.${encodeURIComponent(reqBookingId)}&limit=1`
      ).catch(() => []);
      if (Array.isArray(bRows) && bRows[0] && bRows[0].is_cancelled !== true) {
        const raw = bRows[0];
        booking = {
          booking_id: raw.booking_id,
          room_id: raw.room_id,
          guest_first_name: sanitizeFirstName(raw.guest_name),
          check_in: raw.check_in,
          check_out: raw.check_out,
          check_in_time: raw.check_in_time || '2:00 PM',
          check_out_time: raw.check_out_time || '11:00 AM',
          guests: raw.guests || 2
        };
      }
    }

    const targetRoomId = (booking && booking.room_id) || reqRoom || 'GOM-501';
    const [roomsRows, setRows] = await Promise.all([
      fetchSupabaseJson('rooms?select=room_id,nickname,property_name,unit_no,unit_type,wifi_ssid,wifi_password,caretaker_name,caretaker_phone,map_link,address,directions,landmarks,lock_type,key_number,notes,floor_info&order=unit_no').catch(() => []),
      fetchSupabaseJson('app_settings?select=key,value&key=in.(tv_welcome_settings,brand_name,google_review_link,checkin_time,checkout_time,manager_phone,website_url)').catch(() => [])
    ]);

    const sMap = {};
    (Array.isArray(setRows) ? setRows : []).forEach(r => { sMap[r.key] = r.value; });
    const tvStore = loadTvWelcomeStore();
    const pricingStore = loadPricingRulesStore();
    const tvSettings = mergeTvSettingsLayers(sMap.tv_welcome_settings, tvStore.tv_welcome_settings);
    const targetNorm = normTvRoomKey(targetRoomId);
    const room = (Array.isArray(roomsRows) ? roomsRows : []).find(r => normTvRoomKey(r.room_id) === targetNorm) || null;
    const cfg = loadPersistentConfig() || {};
    const cluster = resolveClusterContacts(room ? room.room_id : targetRoomId, room, cfg);

    return res.json({
      ok: true,
      booking,
      room,
      pricingPolicies: {
        staySecurityDeposit: pricingStore.staySecurityDeposit || 2000,
        partySecurityDeposit: pricingStore.partySecurityDeposit || 5000,
        extraGuestDefaultRate: pricingStore.extraGuestDefaultRate || 700,
        oneBhkIncludedGuests: pricingStore.oneBhkIncludedGuests || 2,
        multiBhkIncludedGuests: pricingStore.multiBhkIncludedGuests || 6
      },
      clusterCaretakers: cluster ? cluster.caretakers : [],
      tvSettings,
      brandSettings: {
        brand_name: sMap.brand_name || 'The Unique Haven Homes',
        google_review_link: sMap.google_review_link || 'https://g.page/r/CULu3L6UlTelEBM/review',
        checkin_time: sMap.checkin_time || '2:00 PM',
        checkout_time: sMap.checkout_time || '11:00 AM',
        manager_phone: sMap.manager_phone || '9194109911',
        website_url: sMap.website_url || 'https://uniquehavenhomesstay.com'
      }
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Welcome card error' });
  }
});

app.get('/api/public/availability', async (req, res) => {
  try {
    const room = String(req.query?.room || '').trim();
    const todayIst = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    let rows = null;
    try {
      const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_public_room_availability`, {
        method: 'POST',
        headers: getSupabaseServiceHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ ...(room ? { p_room_id: room } : {}), p_from_date: todayIst })
      });
      if (rpcRes.ok) {
        const rpcData = await rpcRes.json();
        if (Array.isArray(rpcData)) rows = rpcData;
      }
    } catch {}

    if (!Array.isArray(rows)) {
      const roomFilter = room ? `&room_id=eq.${encodeURIComponent(room)}` : '';
      rows = await fetchSupabaseJson(
        `guest_register?select=room_id,check_in,check_out,check_in_time,check_out_time,is_cancelled,verification_status&check_out=gte.${todayIst}&is_cancelled=neq.true${roomFilter}&limit=200`
      );
    }
    const bookedRanges = (Array.isArray(rows) ? rows : [])
      .filter(r => !['rejected', 'pending', 'phone_verified'].includes(String(r.verification_status || '').toLowerCase()))
      .map(r => ({
        room_id: r.room_id,
        check_in: r.check_in,
        check_out: r.check_out,
        check_in_time: r.check_in_time || '1:00 PM',
        check_out_time: r.check_out_time || '11:00 AM'
      }));
    return res.json({ ok: true, bookedRanges });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Availability lookup failed' });
  }
});

// ─── SECURE PUBLIC PAY-STATUS & PENDING UTR BRIDGE (Prevents unverified 'Paid' spoofing) ───
const PENDING_UTR_FILE = path.join(AUTH_FOLDER, 'pending_utr_submissions.json');

function loadPendingUtrs() {
  try {
    if (fs.existsSync(PENDING_UTR_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(PENDING_UTR_FILE, 'utf8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function savePendingUtrs(list) {
  try {
    if (!fs.existsSync(AUTH_FOLDER)) fs.mkdirSync(AUTH_FOLDER, { recursive: true });
    fs.writeFileSync(PENDING_UTR_FILE, JSON.stringify((list || []).slice(-250), null, 2));
  } catch {}
}

app.get('/api/public/pay-status', async (req, res) => {
  try {
    const bookingId = String(req.query?.bookingId || '').trim();
    if (!bookingId || bookingId.length < 2) {
      return res.status(400).json({ ok: false, error: 'bookingId required' });
    }
    const payRows = await fetchSupabaseJson(
      `payment_history?select=booking_id,amount,paid_at,verification_status,received_by&booking_id=eq.${encodeURIComponent(bookingId)}&verification_status=eq.verified&order=id.desc&limit=5`
    ).catch(() => []);
    if (Array.isArray(payRows) && payRows.length > 0) {
      const match = payRows[0];
      return res.json({
        ok: true,
        verified: true,
        payment: {
          booking_id: match.booking_id,
          amount: Number(match.amount || 0),
          received_by: match.received_by || 'TUHH Account'
        }
      });
    }
    return res.json({ ok: true, verified: false });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Payment check error' });
  }
});

app.post('/api/public/submit-utr', async (req, res) => {
  try {
    const bookingId = String(req.body?.bookingId || '').trim().slice(0, 64);
    const utr = String(req.body?.utr || '').replace(/[^0-9]/g, '').slice(0, 24);
    const amount = Math.max(0, Number(req.body?.amount || 0));
    const guestName = String(req.body?.guestName || 'Guest').trim().slice(0, 80);
    const roomName = String(req.body?.roomName || '').trim().slice(0, 80);
    const payeeLabel = String(req.body?.payeeLabel || 'TUHH Account').trim().slice(0, 60);

    if (!utr || utr.length < 8) {
      return res.status(400).json({ ok: false, error: 'Valid 12-digit UTR / UPI Reference required.' });
    }

    // 1. Check if UTR is already confirmed/verified in Supabase bank sync
    const existingVerified = await fetchSupabaseJson(
      `payment_history?select=booking_id,amount,received_by,verification_status&notes=ilike.*${encodeURIComponent(utr)}*&verification_status=eq.verified&limit=1`
    ).catch(() => []);
    if (Array.isArray(existingVerified) && existingVerified[0]) {
      return res.json({
        ok: true,
        verified: true,
        payment: {
          booking_id: existingVerified[0].booking_id || bookingId,
          amount: Number(existingVerified[0].amount || amount),
          received_by: existingVerified[0].received_by || payeeLabel
        }
      });
    }

    // 2. Record STRICTLY as pending verification (never auto-mark booking Paid without staff confirmation)
    const entry = {
      bookingId: bookingId || null,
      utr,
      amount,
      guestName,
      roomName,
      payeeLabel,
      submittedAt: new Date().toISOString()
    };
    const pendingList = loadPendingUtrs();
    if (!pendingList.some(x => x.utr === utr && x.bookingId === entry.bookingId)) {
      pendingList.push(entry);
      savePendingUtrs(pendingList);
    }

    if (bookingId) {
      await mutateSupabaseJson('payment_history', 'POST', {
        booking_id: bookingId,
        amount,
        paid_at: entry.submittedAt,
        payment_mode: 'UPI',
        received_by: 'UHHS-OD',
        notes: `Guest Submitted UTR (Pending Verify): ${utr} (${guestName}${roomName ? ' - ' + roomName : ''})`,
        verification_status: 'pending'
      }).catch(() => {});
    }

    // 3. Alert Admin & Owners via Web Push + WhatsApp Notification
    sendBackgroundWebPush({
      title: `💳 UTR Submitted for Verification (₹${amount.toLocaleString('en-IN')})`,
      body: `${guestName}${roomName ? ' · ' + roomName : ''} · UTR ${utr}${bookingId ? ' · #' + bookingId : ''}`,
      category: 'payment',
      page: 'bookings',
      entityId: bookingId || utr,
      entityType: 'payment',
      tag: `utr-${utr}`
    }).catch(() => {});

    try {
      const cfg = loadPersistentConfig() || {};
      const bookingGrp = cfg.booking_group_id || '120363425834560086@g.us';
      if (sock && connectionStatus === 'connected' && bookingGrp) {
        const alertMsg =
          `💳 *Guest Payment UTR Submitted — Verify in Bank*\n` +
          `• Booking: ${bookingId || 'Direct Link'}\n` +
          `• Guest: ${guestName}${roomName ? ` (${roomName})` : ''}\n` +
          `• Amount Claimed: ₹${amount.toLocaleString('en-IN')}\n` +
          `• UTR / Ref: *${utr}*\n` +
          `• Payee: ${payeeLabel}\n` +
          `_Please confirm bank credit before marking booking Paid._`;
        await sock.sendMessage(formatJid(bookingGrp), { text: alertMsg }).catch(() => {});
      }
    } catch {}

    return res.json({
      ok: true,
      verified: false,
      pendingVerification: true,
      message: 'UTR recorded and sent for instant verification.'
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'UTR submission failed' });
  }
});

app.get('/api/public/guest-bookings', async (req, res) => {
  try {
    const authHeader = String(req.headers.authorization || '');
    const token = authHeader.replace(/^Bearer\s+/i, '').trim() || String(req.query?.token || '').trim();
    const decoded = verifyGuestAuthToken(token);
    if (!decoded || !decoded.p) {
      return res.status(401).json({ ok: false, error: 'WhatsApp OTP session required.' });
    }
    const p10 = decoded.p;
    const rows = await fetchSupabaseJson(
      `guest_register?select=booking_id,room_id,guest_name,phone,check_in,check_out,check_in_time,check_out_time,guests,per_day_rate,total_amount,payment_status,booking_mode,verification_status,is_cancelled,id_proof_front_paths,id_proof_back_paths,id_proof_photo_paths,id_proof_photo_path,notes,rooms(nickname,property_name,unit_no,wifi_ssid,wifi_password,map_link,address)&phone=ilike.*${encodeURIComponent(p10)}&is_cancelled=neq.true&order=check_in.desc&limit=25`
    );
    const filtered = (Array.isArray(rows) ? rows : []).filter(r =>
      !/^offline-blocked$/i.test(r.booking_mode || '') && !/blocked slot|🔒/i.test(r.guest_name || '')
    );
    const paidByBk = {};
    const ids = filtered.map(b => b.booking_id).filter(Boolean);
    if (ids.length > 0) {
      const inList = ids.map(id => encodeURIComponent(id)).join(',');
      const payRows = await fetchSupabaseJson(
        `payment_history?select=booking_id,amount,verification_status&booking_id=in.(${inList})&verification_status=neq.rejected`
      ).catch(() => []);
      (Array.isArray(payRows) ? payRows : []).forEach(p => {
        if (p?.booking_id) paidByBk[p.booking_id] = (paidByBk[p.booking_id] || 0) + (Number(p.amount) || 0);
      });
    }
    const bookings = filtered.map(r => {
      const tot = Number(r.total_amount || 0);
      const paid = Number(paidByBk[r.booking_id] || 0);
      const frontPath = r.id_proof_front_paths || r.id_proof_photo_paths || r.id_proof_photo_path || null;
      return {
        ...r,
        booking_amount: tot,
        amount_paid: paid,
        balance_due: Math.max(0, tot - paid),
        id_front_url: Array.isArray(frontPath) ? (frontPath[0] || null) : frontPath
      };
    });
    return res.json({ ok: true, phone: p10, bookings });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Guest booking lookup failed' });
  }
});

async function resolveVerifiedGuestBooking(req, targetBookingId) {
  const authHeader = String(req.headers.authorization || '');
  const token = authHeader.replace(/^Bearer\s+/i, '').trim() || String(req.query?.token || '').trim();
  const decoded = verifyGuestAuthToken(token);
  if (!decoded || !decoded.p) {
    return { ok: false, status: 401, error: 'WhatsApp OTP session required.' };
  }
  const cleanId = String(targetBookingId || '').replace(/[,()]/g, '').trim();
  if (!cleanId) return { ok: false, status: 400, error: 'bookingId is required.' };
  const rows = await fetchSupabaseJson(
    `guest_register?select=booking_id,room_id,guest_name,phone,check_in,check_out,check_in_time,check_out_time,guests,per_day_rate,total_amount,payment_status,booking_mode,verification_status,is_cancelled,airbnb_confirmation_code,id_proof_front_paths,id_proof_back_paths,id_proof_photo_paths,id_proof_photo_path,notes,rooms(nickname,property_name,unit_no,wifi_ssid,wifi_password,map_link,address)&or=(booking_id.eq.${encodeURIComponent(cleanId)},booking_id.ilike.*${encodeURIComponent(cleanId)}*,airbnb_confirmation_code.ilike.*${encodeURIComponent(cleanId)}*)&limit=1`
  ).catch(() => []);
  const bk = Array.isArray(rows) ? rows[0] : null;
  if (!bk) return { ok: false, status: 404, error: 'Booking not found.' };
  const bkPh10 = String(bk.phone || '').replace(/\D/g, '').slice(-10);
  const tokenBid = String(decoded.b || '').trim();
  const owns = (bkPh10 && bkPh10 === decoded.p) || (tokenBid && (bk.booking_id === tokenBid || String(bk.airbnb_confirmation_code || '').toUpperCase() === tokenBid.toUpperCase()));
  if (!owns) return { ok: false, status: 403, error: 'OTP verification does not match this booking.' };
  return { ok: true, booking: bk, decoded };
}

function collectBookingIdPaths(bk) {
  const seen = new Set();
  for (const field of [bk.id_proof_photo_paths, bk.id_proof_front_paths, bk.id_proof_back_paths, bk.id_proof_photo_path]) {
    if (!field) continue;
    const raw = String(field).trim();
    if (raw.startsWith('[')) {
      try {
        JSON.parse(raw).forEach(x => { if (x && String(x).trim()) seen.add(String(x).trim()); });
        continue;
      } catch {}
    }
    raw.split(',').forEach(x => { if (x && x.trim()) seen.add(x.trim()); });
  }
  return Array.from(seen);
}

app.get('/api/public/guest-booking-by-id', async (req, res) => {
  try {
    const check = await resolveVerifiedGuestBooking(req, req.query?.bookingId);
    if (!check.ok) return res.status(check.status).json({ ok: false, error: check.error });
    return res.json({ ok: true, booking: check.booking });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Lookup failed' });
  }
});

app.get('/api/public/guest-id-url', async (req, res) => {
  try {
    const check = await resolveVerifiedGuestBooking(req, req.query?.bookingId);
    if (!check.ok) return res.status(check.status).json({ ok: false, error: check.error });
    const reqPath = String(req.query?.path || '').trim().replace(/^\/+/, '');
    const allowedPaths = collectBookingIdPaths(check.booking);
    if (!reqPath || !allowedPaths.includes(reqPath)) {
      return res.status(403).json({ ok: false, error: 'Requested ID path does not belong to this verified stay.' });
    }
    const signRes = await fetch(`${SUPABASE_URL}/storage/v1/object/sign/id-proofs/${reqPath.split('/').map(encodeURIComponent).join('/')}`, {
      method: 'POST',
      headers: getSupabaseServiceHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ expiresIn: 3600 })
    });
    if (!signRes.ok) {
      return res.status(signRes.status).json({ ok: false, error: 'Could not sign ID preview URL' });
    }
    const sJson = await signRes.json();
    const rawRel = sJson?.signedURL || sJson?.signedUrl || '';
    const fullUrl = rawRel.startsWith('http') ? rawRel : `${SUPABASE_URL}/storage/v1${rawRel.startsWith('/') ? '' : '/'}${rawRel}`;
    return res.json({ ok: true, signedUrl: fullUrl });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Signed URL error' });
  }
});

app.post('/api/public/guest-id-upload', async (req, res) => {
  try {
    const check = await resolveVerifiedGuestBooking(req, req.body?.bookingId);
    if (!check.ok) return res.status(check.status).json({ ok: false, error: check.error });
    const bk = check.booking;
    const rawB64 = String(req.body?.base64 || '').replace(/^data:[^;]+;base64,/i, '').trim();
    if (!rawB64) return res.status(400).json({ ok: false, error: 'File content required' });
    const fileBuf = Buffer.from(rawB64, 'base64');
    if (fileBuf.length > 8 * 1024 * 1024) {
      return res.status(413).json({ ok: false, error: 'ID photo must be under 8 MB.' });
    }
    const rawExt = String(req.body?.filename || 'id.jpg').split('.').pop().replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    const ext = ['jpg', 'jpeg', 'png', 'webp', 'pdf'].includes(rawExt) ? rawExt : 'jpg';
    const contentType = String(req.body?.contentType || 'image/jpeg').slice(0, 80);
    const storagePath = `guest-passes/${bk.booking_id}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${ext}`;

    const upRes = await fetch(`${SUPABASE_URL}/storage/v1/object/id-proofs/${storagePath.split('/').map(encodeURIComponent).join('/')}`, {
      method: 'POST',
      headers: getSupabaseServiceHeaders({ 'Content-Type': contentType, 'x-upsert': 'true' }),
      body: fileBuf
    });
    if (!upRes.ok) {
      const errTxt = await upRes.text().catch(() => '');
      return res.status(upRes.status).json({ ok: false, error: `Storage upload failed: ${errTxt}` });
    }

    const nextPaths = [...collectBookingIdPaths(bk), storagePath];
    await mutateSupabaseJson(`guest_register?booking_id=eq.${encodeURIComponent(bk.booking_id)}`, 'PATCH', {
      id_proof_photo_paths: nextPaths.join(','),
      id_proof_front_paths: nextPaths[0] || null,
      id_proof_back_paths: nextPaths[1] || null,
      id_proof_photo_path: nextPaths[0] || null,
      id_proof_type: 'Aadhaar Card'
    });
    return res.json({ ok: true, storagePath, paths: nextPaths });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Upload failed' });
  }
});

app.post('/api/public/guest-id-delete', async (req, res) => {
  try {
    const check = await resolveVerifiedGuestBooking(req, req.body?.bookingId);
    if (!check.ok) return res.status(check.status).json({ ok: false, error: check.error });
    const bk = check.booking;
    const reqPath = String(req.body?.path || '').trim().replace(/^\/+/, '');
    const curPaths = collectBookingIdPaths(bk);
    if (!reqPath || !curPaths.includes(reqPath)) {
      return res.status(403).json({ ok: false, error: 'ID path does not belong to this booking.' });
    }
    await fetch(`${SUPABASE_URL}/storage/v1/object/id-proofs/${reqPath.split('/').map(encodeURIComponent).join('/')}`, {
      method: 'DELETE',
      headers: getSupabaseServiceHeaders()
    }).catch(() => {});
    const nextPaths = curPaths.filter(p => p !== reqPath);
    await mutateSupabaseJson(`guest_register?booking_id=eq.${encodeURIComponent(bk.booking_id)}`, 'PATCH', {
      id_proof_photo_paths: nextPaths.join(',') || null,
      id_proof_front_paths: nextPaths[0] || null,
      id_proof_back_paths: nextPaths[1] || null,
      id_proof_photo_path: nextPaths[0] || null
    });
    return res.json({ ok: true, paths: nextPaths });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Delete failed' });
  }
});

app.post('/api/airbnb-gmail-sync', async (req, res) => {
  try {
    const expected = String(process.env.AIRBNB_SYNC_SECRET || '').trim();
    const got = String(req.headers['x-sync-secret'] || '').trim();
    if (!expected || !got || !safeConstantTimeEqual(got, expected)) {
      return res.status(401).json({ ok: false, error: 'Invalid or missing X-Sync-Secret.' });
    }
    const { action, bookingId, confirmationCode, patch, insert, filter } = req.body || {};
    if (action === 'get_bookings') {
      const rows = await fetchSupabaseJson(
        'guest_register?check_in=gte.2025-01-01&or=(booking_mode.eq.Online-Airbnb,airbnb_confirmation_code.not.is.null)&select=booking_id,airbnb_confirmation_code,guest_name,guests,phone,total_amount,airbnb_net_payout,payment_status,booked_by,is_cancelled,room_id,check_in,check_out,notes&order=check_in.desc&limit=1000'
      );
      return res.json({ ok: true, rows });
    }
    if (action === 'get_recent_reviews') {
      const since = String(req.body?.sinceDate || new Date(Date.now() - 45 * 86400000).toISOString().slice(0, 10));
      const rows = await fetchSupabaseJson(
        `guest_register?select=booking_id,guest_name,airbnb_confirmation_code,check_out,client_rating,booking_mode&check_out=gte.${encodeURIComponent(since)}&is_cancelled=eq.false&booking_mode=eq.Online-Airbnb`
      );
      return res.json({ ok: true, rows });
    }
    if (action === 'patch' && bookingId && patch && typeof patch === 'object') {
      const qFilter = filter ? `&${filter}` : '';
      const out = await mutateSupabaseJson(`guest_register?booking_id=eq.${encodeURIComponent(bookingId)}${qFilter}`, 'PATCH', patch);
      return res.json({ ok: true, rows: out });
    }
    if (action === 'insert' && insert && typeof insert === 'object') {
      const out = await mutateSupabaseJson('guest_register', 'POST', insert);
      return res.json({ ok: true, rows: out });
    }
    if (action === 'find' && confirmationCode) {
      const rows = await fetchSupabaseJson(
        `guest_register?select=booking_id,airbnb_confirmation_code,total_amount,airbnb_net_payout,payment_status,is_cancelled&airbnb_confirmation_code=eq.${encodeURIComponent(confirmationCode)}&limit=1`
      );
      return res.json({ ok: true, rows });
    }
    return res.status(400).json({ ok: false, error: 'Unsupported Gmail sync action.' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Gmail sync error' });
  }
});

// 10. Send Group Message

// ─── Investor/group send persistent queue (2027-01-02) ───
// Disconnected/halted par investor message 503 se lost nahi hoga:
// queue me hold, connect hote hi fast lane flush, dedup key se
// duplicate kabhi nahi. Sent keys persist rehte hain.
const INVESTOR_QUEUE_FILE = path.join(AUTH_FOLDER, 'investor_send_queue.json');
let _investorQueueFlushing = false;
function loadInvestorQueue() {
  try {
    const d = JSON.parse(fs.readFileSync(INVESTOR_QUEUE_FILE, 'utf8'));
    return { queue: Array.isArray(d.queue) ? d.queue : [], sentKeys: Array.isArray(d.sentKeys) ? d.sentKeys : [] };
  } catch (e) { return { queue: [], sentKeys: [] }; }
}
function saveInvestorQueue(st) {
  try {
    fs.mkdirSync(path.dirname(INVESTOR_QUEUE_FILE), { recursive: true });
    const tmp = INVESTOR_QUEUE_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ queue: st.queue, sentKeys: st.sentKeys.slice(-1000) }));
    fs.renameSync(tmp, INVESTOR_QUEUE_FILE);
  } catch (e) { console.warn('[INVESTOR-QUEUE] save failed:', e.message); }
}
function investorQueueKey(to, message, bookingId) {
  return crypto.createHash('sha256').update(String(to) + '|' + String(bookingId || '') + '|' + String(message)).digest('hex');
}
function enqueueInvestorGroupSend(item) {
  const st = loadInvestorQueue();
  const key = investorQueueKey(item.to, item.message, item.bookingId);
  if (st.sentKeys.includes(key) || st.queue.some(q => q.key === key)) return { deduplicated: true, queued: st.queue.length };
  st.queue.push({ key, to: item.to, message: item.message, type: item.type || 'group_alert', bookingId: item.bookingId || '', groupName: item.groupName || 'Staff Group', queuedAt: new Date().toISOString(), attempts: 0 });
  saveInvestorQueue(st);
  console.log(`📥 [INVESTOR-QUEUE] Hold kiya (queued=${st.queue.length}) — connect hote hi jayega.`);
  return { deduplicated: false, queued: st.queue.length };
}
async function flushInvestorSendQueue() {
  if (_investorQueueFlushing) return;
  if (connectionStatus !== 'connected' || !sock) return;
  _investorQueueFlushing = true;
  try {
    for (;;) {
      const st = loadInvestorQueue();
      const item = st.queue[0];
      if (!item) break;
      if (st.sentKeys.includes(item.key)) { st.queue.shift(); saveInvestorQueue(st); continue; }
      try {
        const result = await sock.sendMessage(item.to, { text: item.message });
        const slot = getBookingDispatchSlot(item.type, true, item.to);
        if (item.bookingId && slot) markBookingEventDispatched(item.bookingId, slot);
        recordAuditLog({ id: result?.key?.id, to: item.to, isGroup: true, text: item.message, type: item.type, bookingId: item.bookingId, guestName: item.groupName, status: 'sent', gateway: getHostLabel() + ' (investor queue flush)' });
        const st2 = loadInvestorQueue();
        st2.queue = st2.queue.filter(q => q.key !== item.key);
        if (!st2.sentKeys.includes(item.key)) st2.sentKeys.push(item.key);
        saveInvestorQueue(st2);
        console.log(`📤 [INVESTOR-QUEUE] Bhej diya, baaki queued=${st2.queue.length}`);
      } catch (err) {
        const st2 = loadInvestorQueue();
        const q = st2.queue.find(x => x.key === item.key);
        if (q) { q.attempts = (q.attempts || 0) + 1; q.lastError = String(err && err.message || err).slice(0, 160); }
        saveInvestorQueue(st2);
        console.warn(`⚠️ [INVESTOR-QUEUE] Flush ruk gaya (${err && err.message}) — baaki hold rahenge, duplicate nahi jayega.`);
        break;
      }
      await new Promise(r => setTimeout(r, 3000));
    }
  } finally { _investorQueueFlushing = false; }
}

app.post('/send-group', async (req, res) => {
  const { groupId, message } = req.body;
  if (!groupId || !message) {
    return res.status(400).json({ ok: false, error: 'groupId and message are required.' });
  }

  const to = groupId.includes('@g.us') ? groupId : (groupId + '@g.us');

  // 🛡️ GATEWAY FIREWALL ENFORCEMENT
  const firewall = verifyGatewayFirewall(to, message, req.body.type || 'group_alert', true);
  if (!firewall.allowed) {
    console.log(`🛑 [GATEWAY FIREWALL BLOCKED] Group: ${to} | Reason: ${firewall.reason}`);
    return res.json({
      ok: false,
      blocked: true,
      reason: firewall.reason,
      message: `Blocked by WhatsApp Hub automation settings (${firewall.reason})`
    });
  }

  const bookingSlot = getBookingDispatchSlot(req.body.type || 'group_alert', true, to);
  if (!req.body.force && req.body.bookingId && bookingSlot && isBookingEventAlreadyDispatched(req.body.bookingId, bookingSlot)) {
    console.log(`⏭️ [BOOKING DEDUP] Skipped duplicate group ${bookingSlot} for ${to} (${req.body.bookingId})`);
    return res.json({
      ok: true,
      deduplicated: true,
      recipient: to,
      message: `Already dispatched ${bookingSlot} for booking ${req.body.bookingId}`
    });
  }

  // Deduplication guard
  if (isDuplicateDispatch(to, message, req.body.bookingId)) {
    console.log(`⏭️ [GATEWAY DEBOUNCE] Dropped duplicate group message for ${to} (${req.body.bookingId})`);
    return res.json({
      ok: true,
      deduplicated: true,
      recipient: to,
      message: 'Duplicate group message already sent in last 45s'
    });
  }

  if (connectionStatus !== 'connected' || !sock) {
    const q = enqueueInvestorGroupSend({ to, message, type: req.body.type || 'group_alert', bookingId: req.body.bookingId || '', groupName: req.body.groupName || 'Staff Group' });
    return res.status(202).json({ ok: true, queued: true, deduplicated: q.deduplicated, recipient: to, message: 'WhatsApp abhi disconnected hai — message queue me hold hai, connect hote hi fast lane se jayega. Dobara bhejne ki zaroorat nahi.' });
  }
  try {
    const result = await sock.sendMessage(to, { text: message });
    const msgId = result?.key?.id;
    if (req.body.bookingId && bookingSlot) markBookingEventDispatched(req.body.bookingId, bookingSlot);

    recordAuditLog({
      id: msgId,
      to,
      isGroup: true,
      text: message,
      type: req.body.type || 'group_alert',
      bookingId: req.body.bookingId,
      guestName: req.body.groupName || 'Staff Group',
      status: 'sent',
      gateway: getHostLabel()
    });

    res.json({
      ok: true,
      messageId: msgId,
      recipient: to,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error(`❌ Failed sending group message to ${to}:`, err);
    recordAuditLog({
      to,
      isGroup: true,
      text: message,
      type: req.body.type || 'group_alert',
      bookingId: req.body.bookingId,
      guestName: req.body.groupName || 'Staff Group',
      status: 'failed',
      error: err.message,
      gateway: getHostLabel()
    });
    res.status(500).json({ ok: false, error: err.message });
  }
});

function sanitizeConfigForClient(cfg) {
  if (!cfg || typeof cfg !== 'object') return cfg;
  const gem = String(cfg.gemini_api_key || process.env.GEMINI_API_KEY || '').trim();
  const metaTok = String(cfg.meta_access_token || META_ACCESS_TOKEN || '').trim();
  const metaVer = String(cfg.meta_verify_token || META_VERIFY_TOKEN || '').trim();
  return {
    ...cfg,
    gemini_api_key: '',
    meta_access_token: '',
    meta_verify_token: '',
    has_gemini_api_key: Boolean(gem),
    gemini_key_hint: gem ? ('••••' + gem.slice(-4)) : '',
    has_meta_access_token: Boolean(metaTok),
    meta_token_hint: metaTok ? ('••••' + metaTok.slice(-4)) : '',
    has_meta_verify_token: Boolean(metaVer)
  };
}

// 11. Delivery Audit Logs & Persistent Config API (For Live Automation & Message Tracking Panel)
app.get('/api/config', (req, res) => {
  const cfg = loadPersistentConfig();
  res.json({ ok: true, config: sanitizeConfigForClient(cfg) });
});

app.post('/api/config', (req, res) => {
  const rawBody = req.body || {};
  const forceSave = rawBody.forceSave === true;
  const incoming = { ...rawBody };
  delete incoming.forceSave;
  delete incoming.has_gemini_api_key;
  delete incoming.gemini_key_hint;
  delete incoming.has_meta_access_token;
  delete incoming.meta_token_hint;
  delete incoming.has_meta_verify_token;
  const existing = loadPersistentConfig() || {};
  const clientVer = Number(incoming.config_client_version || 0);
  const inTs = incoming.updated_at ? Date.parse(incoming.updated_at) : 0;
  const exTs = existing.updated_at ? Date.parse(existing.updated_at) : 0;
  if (!forceSave && clientVer < 669 && exTs && (!inTs || inTs < exTs)) {
    return res.json({ ok: true, ignored_stale: true, config: existing });
  }
  if (clientVer < 589 && existing && Object.keys(existing).length > 0) {
    // Prevent older cached CRM tabs/phones from reverting protected toggles or gateway URL
    const protectedKeys = [
      'auto_send_enabled', 'send_welcome', 'send_booking_group', 'send_leads_group',
      'allow_new_chat_initiation', 'stay_group_invite_enabled', 'stay_group_invite_message_template', 'stay_group_invite_daily_cap', 'stay_group_invite_until_time',
      'send_daily_1pm_checkin', 'send_daily_6pm_vehicle', 'send_daily_7pm_guest_details',
      'send_stay_support_groups', 'stay_group_start_date', 'stay_group_after_hour', 'stay_group_after_time',
      'caretaker_alerts_enabled', 'motor_reminder_3h_enabled', 'send_daily_checkout_list',
      'send_10am_checkout_reminder', 'checkout_10am_reminder_time',
      'send_checkout_review', 'pending_pay_id_8pm_enabled', 'car_photo_10pm_enabled',
      'auto_1159pm_investor_enabled', 'auto_10am_investor_enabled', 'investor_reminder_11pm_enabled',
      'night_missed_call_enabled',
      'gateway_mode', 'gateway_url', 'gemini_api_key', 'config_client_version'
    ];
    for (const k of protectedKeys) {
      if (existing[k] !== undefined) incoming[k] = existing[k];
    }
    console.log(`🛡️ [CONFIG GUARD] Ignored legacy flag overwrite (clientVer=${clientVer}), preserved send_booking_group=${existing.send_booking_group}`);
  }
  // Never wipe saved API secrets with an empty or masked value from CRM UI
  const envPatch = {};
  if (rawBody.clear_meta_app === true) {
    incoming.meta_access_token = '';
    incoming.meta_phone_number_id = '';
    incoming.meta_waba_id = '';
    incoming.meta_verify_token = '';
    META_ACCESS_TOKEN = '';
    META_PHONE_NUMBER_ID = '';
    META_WABA_ID = '';
    META_VERIFY_TOKEN = '';
    envPatch.META_ACCESS_TOKEN = null;
    envPatch.META_PHONE_NUMBER_ID = null;
    envPatch.META_WABA_ID = null;
    envPatch.META_VERIFY_TOKEN = null;
    envPatch.META_APP_SECRET = null;
  } else {
    const inMetaTok = String(incoming.meta_access_token || '').trim();
    if ((!inMetaTok || inMetaTok.startsWith('••••')) && String(existing.meta_access_token || '').trim()) {
      incoming.meta_access_token = existing.meta_access_token;
    } else if (inMetaTok && !inMetaTok.startsWith('••••')) {
      META_ACCESS_TOKEN = inMetaTok;
      envPatch.META_ACCESS_TOKEN = inMetaTok;
    }
    const inMetaVer = String(incoming.meta_verify_token || '').trim();
    if ((!inMetaVer || inMetaVer.startsWith('••••')) && String(existing.meta_verify_token || '').trim()) {
      incoming.meta_verify_token = existing.meta_verify_token;
    } else if (inMetaVer && !inMetaVer.startsWith('••••')) {
      META_VERIFY_TOKEN = inMetaVer;
      envPatch.META_VERIFY_TOKEN = inMetaVer;
    }
    if (incoming.meta_phone_number_id) {
      META_PHONE_NUMBER_ID = String(incoming.meta_phone_number_id).trim();
      envPatch.META_PHONE_NUMBER_ID = META_PHONE_NUMBER_ID;
    }
    if (incoming.meta_waba_id) {
      META_WABA_ID = String(incoming.meta_waba_id).trim();
      envPatch.META_WABA_ID = META_WABA_ID;
    }
  }
  const inGem = String(incoming.gemini_api_key || '').trim();
  if ((!inGem || inGem.startsWith('••••')) && String(existing.gemini_api_key || '').trim()) {
    incoming.gemini_api_key = existing.gemini_api_key;
  } else if (inGem && !inGem.startsWith('••••')) {
    envPatch.GEMINI_API_KEY = inGem;
  }
  delete incoming.clear_meta_app;
  if (Object.keys(envPatch).length > 0) upsertVpsEnvVars(envPatch);

  // Stamp authoritative server save timestamp so laptop/phone clock differences never drop explicit edits
  incoming.server_saved_at = Date.now();
  incoming.updated_at = new Date().toISOString();

  // If user changed a daily scheduled time to a NEW future time today, unlock that slot for today's run
  try {
    const ist = getISTParts();
    const hotelIst = getHotelISTParts();
    const curMin = ist.hour * 60 + ist.minute;
    const slotTimeChecks = [
      { field: 'checkout_list_time', defH: 9, defM: 30, day: ist.dateStr, flag: 'checkoutListSent' },
      { field: 'checkout_10am_reminder_time', defH: 10, defM: 0, day: ist.dateStr, flag: 'checkout10AmRemindersReset' },
      { field: 'checkout_review_time', defH: 11, defM: 15, day: ist.dateStr, flag: 'checkoutReviewsReset' },
      { field: 'caretaker_morning_time', defH: 9, defM: 0, day: ist.dateStr, flag: 'caretakerMorningSent' },
      { field: 'caretaker_kiosk_time', defH: 12, defM: 30, day: ist.dateStr, flag: 'caretakerKioskSent' },
      { field: 'caretaker_night_time', defH: 21, defM: 0, day: ist.dateStr, flag: 'caretakerNightSent' },
      { field: 'daily_1pm_checkin_time', defH: 13, defM: 0, day: hotelIst.dateStr, flag: 'daily1pmGuestsDone' },
      { field: 'car_reg_time', defH: 14, defM: 30, day: hotelIst.dateStr, flag: 'carBatchDone' },
      { field: 'caretaker_contacts_time', defH: 14, defM: 0, day: hotelIst.dateStr, flag: 'contactsBatchDone' },
      { field: 'pending_pay_id_time', defH: 20, defM: 0, day: hotelIst.dateStr, flag: 'pendingPayId8pmSent' },
      { field: 'car_photo_reminder_time', defH: 22, defM: 0, day: hotelIst.dateStr, flag: 'carPhoto10pmSent' },
      { field: 'investor_reminder_time', defH: 23, defM: 0, day: hotelIst.dateStr, flag: 'reminded11pmInvestor' },
      { field: 'investor_auto_time', defH: 23, defM: 59, day: hotelIst.dateStr, flag: 'auto1159pmInvestorDone' },
      { field: 'investor_morning_time', defH: 10, defM: 0, day: hotelIst.dateStr, flag: 'auto10amInvestorDone' },
      { field: 'investor_morning_reminder_time', defH: 10, defM: 0, day: hotelIst.dateStr, flag: 'reminded10amInvestor' }
    ];
    for (const sc of slotTimeChecks) {
      if (incoming[sc.field] === undefined) continue;
      const prevStr = parseTimeToHHMM(existing[sc.field], sc.defH, sc.defM).str;
      const nextParsed = parseTimeToHHMM(incoming[sc.field], sc.defH, sc.defM);
      if (prevStr !== nextParsed.str && nextParsed.totalMin >= curMin) {
        updateDailyLedger(l => {
          if (!l[sc.day]) return;
          if (sc.flag === 'checkout10AmRemindersReset') {
            delete l[sc.day].checkout10AmReminders;
          } else if (sc.flag !== 'checkoutReviewsReset') {
            delete l[sc.day][sc.flag];
          }
        });
      }
    }
    const prevMotorInt = Number(existing.motor_interval_hours || 3);
    const nextMotorInt = Number(incoming.motor_interval_hours || 3);
    const prevMotorStart = Number(existing.motor_start_hour ?? 0);
    const nextMotorStart = Number(incoming.motor_start_hour ?? 0);
    if (prevMotorInt !== nextMotorInt || prevMotorStart !== nextMotorStart) {
      updateDailyLedger(l => {
        if (l[ist.dateStr]) l[ist.dateStr].motorSlots = [];
        l._lastMotorSentTs = 0;
      });
    }
  } catch (e) {}

  savePersistentConfig(incoming);

  // Sync AI auto-reply side effects consistently without needing a separate racing /api/ai-toggle call
  if (incoming.ai_auto_reply_enabled === true && existing.ai_auto_reply_enabled !== true) {
    let unlocked = 0;
    for (const c of chatsStore.values()) {
      if (c && c.mode === 'human' && c.manualHumanOverride !== true) {
        c.mode = 'ai';
        unlocked++;
      }
    }
    if (unlocked > 0) saveChatsStore();
  } else if (incoming.ai_auto_reply_enabled === false) {
    for (const [k, rec] of pendingAutoResumeTimers.entries()) {
      if (rec?.timer) clearTimeout(rec.timer);
      pendingAutoResumeTimers.delete(k);
    }
  }

  res.json({ ok: true, config: sanitizeConfigForClient(incoming) });
});

// 11B. Payment QR & GST Mode Config (Supports future Company QR upload + including/excluding GST toggle)
app.get('/api/config/payment-qr', (req, res) => {
  res.json({ ok: true, paymentQr: getPaymentQrConfig() });
});

app.post('/api/config/payment-qr', (req, res) => {
  try {
    const body = req.body || {};
    const existing = loadPersistentConfig() || {};
    const prevQr = existing.payment_qr || {};
    if (body.companyQrBase64) {
      const cleanB64 = String(body.companyQrBase64).replace(/^data:image\/[a-zA-Z0-9+.\-]+;base64,/i, '').trim();
      if (!fs.existsSync(BOT_ASSETS_DIR)) fs.mkdirSync(BOT_ASSETS_DIR, { recursive: true });
      fs.writeFileSync(COMPANY_PAYMENT_QR_PATH, Buffer.from(cleanB64, 'base64'));
    }
    const nextQr = {
      ...prevQr,
      ...(body.activeQrMode !== undefined ? { activeQrMode: body.activeQrMode === 'company' ? 'company' : 'firoz' } : {}),
      ...(body.gstMode !== undefined ? { gstMode: body.gstMode } : {}),
      ...(body.companyQrEnabled !== undefined ? { companyQrEnabled: Boolean(body.companyQrEnabled) } : {}),
      ...(body.companyQrUrl !== undefined ? { companyQrUrl: String(body.companyQrUrl || '').trim() } : {}),
      ...(body.companyUpiId !== undefined ? { companyUpiId: String(body.companyUpiId || '').trim() } : {}),
      ...(body.companyAccountName !== undefined ? { companyAccountName: String(body.companyAccountName || '').trim() } : {}),
      ...(body.companyMobile !== undefined ? { companyMobile: String(body.companyMobile || '').trim() } : {}),
      updatedAt: new Date().toISOString()
    };
    savePersistentConfig({ ...existing, payment_qr: nextQr });
    res.json({ ok: true, paymentQr: getPaymentQrConfig() });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 11C. Real-Time Booking Edit Sync (Invalidates AI calendar cache, cleans stale queues & updates Booking Data group if already alerted)
app.post('/api/booking-updated', async (req, res) => {
  try {
    const bid = String(req.body?.booking_id || req.body?.bookingId || '').trim();
    if (!bid) return res.status(400).json({ ok: false, error: 'booking_id is required' });
    const changes = Array.isArray(req.body?.changes) ? req.body.changes : [];
    const resendGroupUpdate = req.body?.resendGroupUpdate !== false;
    const resendGuestUpdate = req.body?.resendGuestUpdate === true;

    // 1. Immediately bust live AI room/calendar cache so concierge reads fresh dates/rooms right away
    crmRoomsCache.ts = 0;

    // 2. Fetch fresh row, room & payments from Supabase
    const freshRows = await fetchSupabaseJson(`guest_register?select=*&booking_id=eq.${encodeURIComponent(bid)}&limit=1`).catch(() => []);
    const fresh = Array.isArray(freshRows) && freshRows[0] ? freshRows[0] : null;
    if (!fresh) {
      updateDailyLedger(l => {
        if (Array.isArray(l._pendingVehicleQueue)) {
          l._pendingVehicleQueue = l._pendingVehicleQueue.filter(x => x && x.booking_id !== bid);
        }
      });
      return res.json({ ok: true, deletedOrMissing: true, cacheCleared: true });
    }

    const [roomRows, payRows] = await Promise.all([
      fresh.room_id ? fetchSupabaseJson(`rooms?select=*&room_id=eq.${encodeURIComponent(fresh.room_id)}&limit=1`).catch(() => []) : Promise.resolve([]),
      fetchSupabaseJson(`payment_history?booking_id=eq.${encodeURIComponent(bid)}&verification_status=neq.rejected&select=amount`).catch(() => [])
    ]);
    const room = Array.isArray(roomRows) && roomRows[0] ? roomRows[0] : null;
    const paidAmt = (Array.isArray(payRows) ? payRows : []).reduce((s, p) => s + Number(p.amount || 0), 0);

    // 3. Clean stale pending vehicle queue entries if booking cancelled, has vehicle, or moved away from active window
    const hotelToday = getHotelISTParts().dateStr;
    const calToday = getISTParts().dateStr;
    const ci = String(fresh.check_in || '').slice(0, 10);
    const co = String(fresh.check_out || '').slice(0, 10);
    const stillActiveOrToday = !fresh.is_cancelled && ((ci && co && ci <= hotelToday && co > hotelToday) || ci === calToday);
    updateDailyLedger(l => {
      if (Array.isArray(l._pendingVehicleQueue)) {
        l._pendingVehicleQueue = l._pendingVehicleQueue.filter(x => {
          if (!x || x.booking_id !== bid) return true;
          return stillActiveOrToday && !(fresh.vehicle_number && String(fresh.vehicle_number).trim());
        });
      }
    });

    const cfg = loadPersistentConfig() || {};
    const bookingGroupId = cfg.booking_group_id || '120363425834560086@g.us';
    const wasGroupAlreadySent = isBookingEventAlreadyDispatched(bid, 'groupSent');
    let groupUpdatedSent = false;
    let guestUpdatedSent = false;

    if (connectionStatus === 'connected' && sock && cfg.auto_send_enabled !== false) {
      if (fresh.is_cancelled === true || fresh.is_cancelled === 'true') {
        if (wasGroupAlreadySent && cfg.send_booking_group !== false && !isBookingEventAlreadyDispatched(bid, 'cancelledSent')) {
          const cancelTxt = buildVpsBookingCancelledGroupAlertText(fresh, room);
          await sock.sendMessage(formatJid(bookingGroupId), { text: cancelTxt });
          markBookingEventDispatched(bid, 'cancelledSent');
          recordAuditLog({
            to: bookingGroupId,
            isGroup: true,
            text: cancelTxt,
            type: 'booking_cancelled_group',
            bookingId: bid,
            guestName: fresh.guest_name || 'Guest',
            propertyName: room?.nickname || fresh.room_id,
            status: 'sent',
            gateway: `Real-time Booking Sync (${getHostLabel()})`
          });
          groupUpdatedSent = true;
        }
      } else if (isValidDispatchBooking(fresh)) {
        const hasSubstantiveChanges = changes.length > 0;
        if (wasGroupAlreadySent && resendGroupUpdate && hasSubstantiveChanges && cfg.send_booking_group !== false) {
          const updTxt = buildVpsBookingUpdatedGroupAlertText(fresh, room, paidAmt, changes);
          await sock.sendMessage(formatJid(bookingGroupId), { text: updTxt });
          recordAuditLog({
            to: bookingGroupId,
            isGroup: true,
            text: updTxt,
            type: 'booking_updated_group',
            bookingId: bid,
            guestName: fresh.guest_name || 'Guest',
            propertyName: room?.nickname || fresh.room_id,
            status: 'sent',
            gateway: `Real-time Booking Sync (${getHostLabel()})`
          });
          groupUpdatedSent = true;
        } else if (!wasGroupAlreadySent && isWithinPreCheckinWindow(fresh, Number.isFinite(Number(cfg.pre_checkin_hours_before)) ? Math.max(0, Number(cfg.pre_checkin_hours_before)) : 5)) {
          await runPreCheckin4h5hSchedulerTick(cfg).catch(() => {});
        }

        const guestPhone = resolveBookingContactDigits(fresh);
        if (resendGuestUpdate && guestPhone && cfg.send_welcome !== false) {
          const updatedPass = sanitizeGuestReplyText(buildVpsGuestConfirmationText(fresh, room, cfg));
          const guestTxt = `*BOOKING UPDATED — THE UNIQUE HAVEN HOMES*\n\n${updatedPass}`;
          const logoFile = resolveBrandLogoFile();
          const sentGuest = logoFile
            ? await sock.sendMessage(formatJid(guestPhone), { image: fs.readFileSync(logoFile), caption: guestTxt })
            : await sock.sendMessage(formatJid(guestPhone), { text: guestTxt });
          rememberSentMessage(sentGuest);
          recordAuditLog({
            id: sentGuest?.key?.id,
            to: guestPhone,
            isGroup: false,
            text: guestTxt,
            type: 'guest_welcome_updated',
            bookingId: bid,
            guestName: fresh.guest_name || 'Guest',
            propertyName: room?.nickname || fresh.room_id,
            status: 'sent',
            gateway: `Real-time Booking Sync (${getHostLabel()})`
          });
          appendOutgoingToChatStore(guestPhone, fresh.guest_name || 'Guest', sentGuest?.key?.id, guestTxt);
          guestUpdatedSent = true;
        }
      }
    }

    let staySupportGroupResult = null;
    if (connectionStatus === 'connected' && sock && cfg.auto_send_enabled !== false && !fresh.is_cancelled && isValidDispatchBooking(fresh)) {
      const hasPhoneChange = Array.isArray(req.body?.changes) && req.body.changes.some(ch => /phone|mobile/i.test(String(ch)));
      const livePhoneNow = resolveBookingContactDigits(fresh);
      if (livePhoneNow) {
        const dStore = loadDispatchedBookingsStore();
        if (!dStore.phoneKnownIds.includes(bid)) {
          dStore.phoneKnownIds.push(bid);
          saveDispatchedBookingsStore(dStore);
        }
      }
      staySupportGroupResult = await checkStaySupportGroupForBooking(fresh, cfg, {
        fromBookingUpdatedApi: true,
        phoneNewlyUpdated: hasPhoneChange || req.body?.phoneNewlyUpdated === true
      }).catch(err => ({ ok: false, error: err.message }));
    }

    console.log(`🔄 [Booking Updated Sync] ${bid} (${fresh.guest_name}) | cacheCleared=true | groupUpdatedSent=${groupUpdatedSent} | guestUpdatedSent=${guestUpdatedSent}${staySupportGroupResult?.created ? ' | stayGroupCreated=' + staySupportGroupResult.groupId : ''}`);
    res.json({
      ok: true,
      booking_id: bid,
      cacheCleared: true,
      staySupportGroup: staySupportGroupResult,
      wasGroupAlreadySent,
      groupUpdatedSent,
      guestUpdatedSent
    });
  } catch (err) {
    console.warn('⚠️ /api/booking-updated error:', err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 11C. Direct QR Send Endpoint (Respects Company vs Firoz Toggle or Explicit Mode)
app.post('/api/send-payment-qr', async (req, res) => {
  try {
    const toRaw = String(req.body?.to || '').trim();
    if (!toRaw) return res.status(400).json({ ok: false, error: 'Recipient phone or group is required.' });
    if (connectionStatus !== 'connected' || !sock) {
      return res.status(503).json({ ok: false, error: 'WhatsApp gateway is not connected.' });
    }
    const pCfg = getPaymentQrConfig();
    const mode = req.body?.qrMode === 'company'
      ? 'company'
      : (req.body?.qrMode === 'firoz' ? 'firoz' : pCfg.activeQrMode);
    const isCompany = mode === 'company' && pCfg.companyQrAvailable;
    const qrFilePath = isCompany ? pCfg.companyQrPath : pCfg.firozQrPath;
    if (!qrFilePath || !fs.existsSync(qrFilePath)) {
      return res.status(404).json({ ok: false, error: `QR image missing for mode: ${mode}` });
    }
    const guestName = String(req.body?.guestName || 'Guest').trim();
    const customNote = String(req.body?.caption || '').trim();
    const caption = customNote || (isCompany
      ? `*THE UNIQUE HAVEN HOMES PRIVATE LIMITED*\nOfficial Company Payment QR (ICICI Bank)\n${pCfg.companyUpiId ? `Account/UPI: ${pCfg.companyUpiId}\n` : ''}Please share payment screenshot after transfer.`
      : `*THE UNIQUE HAVEN HOMES*\nPayment QR — ${pCfg.firozAccountName} (Kotak Bank)\nPhonePe / GPay / Paytm: ${pCfg.firozPhone}\nUPI ID: ${pCfg.firozUpiId}\nPlease share payment screenshot after transfer.`);

    const jid = formatJid(toRaw);
    const sent = await sock.sendMessage(jid, {
      image: fs.readFileSync(qrFilePath),
      caption
    });
    rememberSentMessage(sent);
    recordAuditLog({
      id: sent?.key?.id,
      to: toRaw,
      isGroup: jid.endsWith('@g.us'),
      text: `[QR: ${isCompany ? 'Company' : 'Firoz'}] ${caption}`,
      type: isCompany ? 'send_company_payment_qr' : 'send_payment_qr',
      guestName,
      status: 'sent',
      gateway: getHostLabel()
    });
    res.json({ ok: true, qrMode: isCompany ? 'company' : 'firoz', messageId: sent?.key?.id || null });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/audit-logs', (req, res) => {
  res.json({
    ok: true,
    total: auditLogs.length,
    sender: 'The Unique Haven Homes (+91 9194109911)',
    gatewayStatus: connectionStatus,
    logs: auditLogs
  });
});

app.post('/api/audit-logs/clear', (req, res) => {
  auditLogs = [];
  saveAuditLogs();
  res.json({ ok: true, message: 'All audit logs cleared successfully' });
});

app.post('/api/audit-logs/retry', async (req, res) => {
  const { logId } = req.body;
  const target = auditLogs.find(l => l.id === logId);
  if (!target) return res.status(404).json({ ok: false, error: 'Audit log not found' });

  try {
    const jid = formatJid(target.phone);
    const result = await sock.sendMessage(jid, { text: target.message_preview });
    target.status = 'sent';
    target.sent_at = new Date().toISOString();
    target.error_message = null;
    saveAuditLogs();
    res.json({ ok: true, messageId: result?.key?.id });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 12. List WhatsApp Groups
app.get('/groups', async (req, res) => {
  if (connectionStatus !== 'connected' || !sock) {
    return res.status(503).json({ ok: false, error: 'WhatsApp is not connected yet.' });
  }
  try {
    const includeParticipants = req.query?.participants === '1';
    const groupData = await sock.groupFetchAllParticipating();
    const myLid = String(sock?.user?.lid || '').split(':')[0].split('@')[0];
    const groups = Object.values(groupData).map(g => {
      const me = (g.participants || []).find(p => String(p.id || '').startsWith(myLid));
      const out = {
        id: g.id,
        subject: g.subject,
        desc: g.desc || '',
        restrict: !!g.restrict,
        botIsAdmin: !!(me && (me.admin === 'admin' || me.admin === 'superadmin')),
        size: g.participants?.length || 0,
        creation: g.creation,
        owner: g.owner
      };
      if (includeParticipants) {
        out.participants = (g.participants || []).map(p => ({
          id: p.id || '',
          phone: String(p.phoneNumber || p.id || '').split('@')[0].split(':')[0].replace(/\D/g, ''),
          admin: p.admin || null
        }));
      }
      return out;
    });
    res.json({ ok: true, count: groups.length, groups });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/create-group', async (req, res) => {
  if (connectionStatus !== 'connected' || !sock) {
    return res.status(503).json({ ok: false, error: 'WhatsApp is not connected yet.' });
  }
  try {
    const subject = String(req.body?.subject || '').trim();
    const rawParticipants = Array.isArray(req.body?.participants) ? req.body.participants : [];
    const description = String(req.body?.description || '').trim();
    const promoteAdmins = Array.isArray(req.body?.promote) ? req.body.promote : [];
    if (!subject || !rawParticipants.length) {
      return res.status(400).json({ ok: false, error: 'subject and non-empty participants array required.' });
    }
    const allJids = [...new Set(rawParticipants.map(p => String(p).includes('@') ? String(p).trim() : formatJid(p)))];
    // 🛡️ Direct-add REMOVED (owner decision 2026-12-31): groups are
    // created with internal/staff numbers only; everyone else gets
    // the invite link. No toggle can re-enable direct-add.
    const internalSet = getInternalPhoneExclusionSet();
    const jids = allJids.filter(j => internalSet.has(String(j).split('@')[0].replace(/\D/g, '').slice(-10)));
    const skippedParticipants = allJids.filter(j => !jids.includes(j));
    if (!jids.length) {
      return res.status(403).json({ ok: false, error: 'Direct group-add is removed. Create the group with staff numbers and share the invite link.', skippedParticipants });
    }
    const group = await sock.groupCreate(subject, jids);
    const groupId = group.id;
    if (description) {
      await sock.groupUpdateDescription(groupId, description).catch(() => {});
    }
    let inviteLink = '';
    try {
      const code = await sock.groupInviteCode(groupId);
      if (code) inviteLink = `https://chat.whatsapp.com/${code}`;
    } catch (e) {}
    if (promoteAdmins.length) {
      const adminJids = promoteAdmins.map(p => String(p).includes('@') ? String(p).trim() : formatJid(p))
        .filter(j => internalSet.has(String(j).split('@')[0].replace(/\D/g, '').slice(-10)));
      await sock.groupParticipantsUpdate(groupId, adminJids, 'promote').catch(() => {});
    }
    res.json({ ok: true, id: groupId, subject: group.subject || subject, inviteLink, participants: group.participants || jids, skippedParticipants });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/update-group-info', async (req, res) => {
  if (connectionStatus !== 'connected' || !sock) {
    return res.status(503).json({ ok: false, error: 'WhatsApp is not connected yet.' });
  }
  const groupId = String(req.body?.groupId || '').trim();
  const subject = req.body?.subject ? String(req.body.subject).trim() : null;
  const description = req.body?.description !== undefined ? String(req.body.description).trim() : null;
  if (!groupId) {
    return res.status(400).json({ ok: false, error: 'groupId is required.' });
  }
  const out = { ok: true, groupId, subjectUpdated: false, descriptionUpdated: false, errors: [] };
  if (subject) {
    try {
      await sock.groupUpdateSubject(groupId, subject);
      out.subjectUpdated = true;
    } catch (err) {
      out.errors.push(`subject: ${err.message}`);
    }
  }
  if (description !== null) {
    try {
      await sock.groupUpdateDescription(groupId, description);
      out.descriptionUpdated = true;
    } catch (err) {
      out.errors.push(`description: ${err.message}`);
    }
  }
  out.ok = out.errors.length === 0;
  res.json(out);
});

// ─── 12. MULTIMODAL VISION AI (PAYMENT & ID PARSER) ───
app.post('/api/ai/vision-parse', async (req, res) => {
  try {
    const { imageBase64, mimeType, apiKey } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ ok: false, error: 'imageBase64 string is required.' });
    }
    const result = await parseImageWithGemini(imageBase64, mimeType || 'image/jpeg', apiKey || getGeminiApiKey());
    res.json({ ok: true, result });
  } catch (err) {
    console.error('Vision parse endpoint error:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── 13. SMART RAG QUERY ENDPOINT ───
app.post('/api/ai/rag-query', async (req, res) => {
  try {
    const { query, history } = req.body;
    if (!query) {
      return res.status(400).json({ ok: false, error: 'query text is required.' });
    }
    const context = getRelevantContext(query);
    const answer = await generateTuhhAIReply(query, history || []);
    res.json({ ok: true, answer, context });
  } catch (err) {
    console.error('RAG query endpoint error:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── 13B. DRY-RUN CONCIERGE TEST ENDPOINT (NO WHATSAPP SENT) ───
app.post('/api/ai/test-concierge', async (req, res) => {
  try {
    const { phone, text, history, chat, saveLead, pushName } = req.body || {};
    if (!text) return res.status(400).json({ ok: false, error: 'text is required' });
    const simChat = {
      ...(chat || {}),
      ...(chat?.inquiryProfile ? { inquiryProfile: { ...chat.inquiryProfile } } : {})
    };
    if (pushName !== undefined) {
      simChat.name = sanitizeWhatsAppDisplayName(pushName, phone);
    } else if (simChat.name && !simChat.nameVerified && !isPlausibleHumanName(simChat.name)) {
      simChat.name = sanitizeWhatsAppDisplayName(simChat.name, phone);
    }
    const holdMs = getHumanPauseWindowMs();
    const lastManualTs = Math.max(Number(simChat.lastManualReplyAt || 0), Number(simChat.humanPausedAt || 0));
    const pausedAgeMs = lastManualTs ? (Date.now() - lastManualTs) : Infinity;
    const isTemporaryHumanPause = Boolean((simChat.manualPauseActive || (simChat.mode === 'human' && simChat.manualHumanOverride === true)) && lastManualTs && pausedAgeMs < holdMs);
    const pdfOrMapBypass = isPropertyPdfOrMapRequest(text, simChat);
    const pausedWithoutReply = Boolean(simChat.permanentHumanLock === true || (isTemporaryHumanPause && !pdfOrMapBypass));
    const crmCtx = phone ? await fetchGuestCrmContext(phone) : null;
    const decision = pausedWithoutReply
      ? { reply: null, action: 'paused_for_human', roomId: null, pausedForHuman: true, pauseRemainingSec: Math.max(0, Math.round((holdMs - pausedAgeMs) / 1000)) }
      : await generateTuhhConciergeDecision(text, history || [], crmCtx, simChat, { phone, dryRun: true });
    if (decision && decision.reply) decision.reply = sanitizeGuestReplyText(decision.reply);
    let trackedLead = null;
    if (!pausedWithoutReply && saveLead === true && phone) {
      trackedLead = updateChatAndTrackLead(phone, simChat.name || 'Test Guest', text, decision, crmCtx, simChat);
    } else if (!pausedWithoutReply) {
      // Simulate next chat state for multi-turn test verification
      const meta = decision?.funnelMeta || {};
      if (meta.preferredCategory) simChat.preferredCategory = meta.preferredCategory;
      if (meta.preferredLocation) simChat.preferredLocation = meta.preferredLocation;
      if (meta.pendingDate) simChat.pendingDate = meta.pendingDate;
      if (meta.pendingTime) simChat.pendingTime = meta.pendingTime;
      if (decision?.roomId) simChat.lastPropertyId = decision.roomId;
      if (meta.pendingIntent !== undefined) simChat.pendingIntent = meta.pendingIntent;
      const simRange = parseStayDateRange(text, crmCtx, simChat);
      if (simRange?.explicitDateProvided && !simRange.fromMemory) {
        simChat.pendingCheckIn = simRange.checkIn;
        simChat.pendingCheckOut = simRange.checkOut;
      }
    }
    const prop = decision?.roomId
      ? (crmCtx?.allRooms?.find(r => r.roomId === decision.roomId) || STATIC_PROPERTIES.find(p => p.roomId === decision.roomId) || null)
      : null;
    res.json({
      ok: true,
      hasGeminiKey: Boolean(getGeminiApiKey()),
      crmRecognized: crmCtx?.primaryBooking ? {
        guest_name: crmCtx.primaryBooking.guest_name,
        room_id: crmCtx.primaryBooking.room_id,
        state: crmCtx.primaryBooking.state,
        pending_due: crmCtx.primaryBooking.pending_due
      } : null,
      returningRecognized: Boolean(simChat?.inquiryProfile?.returningMatchConfirmed || crmCtx?.pastBooking),
      humanPauseState: {
        holdMs,
        isTemporaryHumanPause,
        pdfOrMapBypass,
        pausedWithoutReply
      },
      availableTodayCount: crmCtx?.availableToday?.length ?? null,
      decision,
      nextChatState: simChat,
      trackedLead,
      paymentQrConfigured: getPaymentQrConfig(),
      pdfExists: prop ? Boolean(getPropertyPdfPath(prop)) : false,
      coordinates: prop?.lat ? { lat: prop.lat, lng: prop.lng } : null
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── 13B-2. DRY-RUN VOICE NOTE TRANSCRIPTION + CONCIERGE TEST (NO WHATSAPP SENT) ───
app.post('/api/ai/test-voice', async (req, res) => {
  try {
    const { audioBase64, mimeType, phone, history, chat } = req.body || {};
    if (!audioBase64) return res.status(400).json({ ok: false, error: 'audioBase64 is required' });
    const cleanB64 = String(audioBase64).replace(/^data:audio\/[^;]+;base64,/i, '').trim();
    const audioBuffer = Buffer.from(cleanB64, 'base64');
    const transcription = await transcribeVoiceNoteWithGemini(audioBuffer, mimeType || 'audio/ogg');
    if (!transcription?.ok || !transcription.audible || !transcription.transcript) {
      return res.json({
        ok: true,
        transcription,
        decision: {
          reply: sanitizeGuestReplyText('Ji aapka voice note clear nahi sun paya, kya aap dobara bol kar ya type karke bata denge?'),
          action: 'none',
          roomId: null
        }
      });
    }
    const simChat = {
      ...(chat || {}),
      ...(chat?.inquiryProfile ? { inquiryProfile: { ...chat.inquiryProfile } } : {})
    };
    const crmCtx = phone ? await fetchGuestCrmContext(phone) : null;
    const decision = await generateTuhhConciergeDecision(transcription.transcript, history || [], crmCtx, simChat, { phone, dryRun: true });
    if (decision && decision.reply) decision.reply = sanitizeGuestReplyText(decision.reply);
    res.json({ ok: true, transcription, decision, nextChatState: simChat });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});
app.get('/api/leads', (req, res) => {
  const leads = Array.from(leadsStore.values())
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  res.json({ ok: true, total: leads.length, leads });
});

app.post('/api/leads/update', (req, res) => {
  const { phone, stage, notes, requestedDate, requestedTime, roomId, propertyName } = req.body || {};
  if (!phone) return res.status(400).json({ ok: false, error: 'phone is required' });
  const updated = upsertWhatsAppLead(phone, { stage, notes, requestedDate, requestedTime, roomId, propertyName });
  res.json({ ok: true, lead: updated });
});

app.post('/api/leads/followup', async (req, res) => {
  try {
    const { phone, message, sendPdfRoomId } = req.body || {};
    if (!phone || !message) {
      return res.status(400).json({ ok: false, error: 'phone and message are required' });
    }
    if (connectionStatus !== 'connected' || !sock) {
      return res.status(503).json({ ok: false, error: 'WhatsApp gateway is not connected.' });
    }
    const jid = formatJid(phone);
    try { await sock.sendPresenceUpdate('composing', jid); } catch {}
    await new Promise(r => setTimeout(r, 1200));
    try { await sock.sendPresenceUpdate('paused', jid); } catch {}

    const cleanLeadMsg = sanitizeGuestReplyText(message) || String(message).trim();
    const sent = await sock.sendMessage(jid, { text: cleanLeadMsg });
    rememberSentMessage(sent);

    if (sendPdfRoomId) {
      const prop = STATIC_PROPERTIES.find(p => p.roomId === sendPdfRoomId);
      const pdfPath = getPropertyPdfPath(prop);
      if (prop && pdfPath) {
        await sock.sendMessage(jid, {
          document: fs.readFileSync(pdfPath),
          mimetype: 'application/pdf',
          fileName: prop.pdfTitle || `${prop.name} - TUHH.pdf`,
          caption: `${prop.name} (${prop.area}) - Photos & Details`
        });
      }
    }

    const digits = String(phone).replace(/\D/g, '').slice(-10);
    const existing = leadsStore.get(digits);
    const updated = upsertWhatsAppLead(phone, {
      stage: 'follow_up_sent',
      followUpCount: Number(existing?.followUpCount || 0) + 1,
      lastFollowUpAt: new Date().toISOString(),
      lastBotReply: message
    });
    recordAuditLog({
      type: 'lead_followup',
      recipient: digits,
      recipientName: updated?.name || digits,
      message,
      status: 'sent'
    });
    res.json({ ok: true, lead: updated });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/leads/share-group', async (req, res) => {
  try {
    const { phone, shareRecentUnshared } = req.body || {};
    if (shareRecentUnshared) {
      const candidates = Array.from(leadsStore.values())
        .filter(l => !l.isBookedGuest && !['booked_guest', 'converted', 'closed'].includes(l.stage) && !l.lastGroupSharedAt && !INTERNAL_LEAD_SKIP_PHONES.has(l.phone10))
        .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
        .slice(0, 8);
      const shared = [];
      for (const lead of candidates) {
        const out = await shareLeadToFollowupGroup(lead, { source: lead.source || 'WhatsApp', forceNewHeader: true });
        if (out.ok) shared.push(lead.phone10);
        await new Promise(r => setTimeout(r, 700));
      }
      return res.json({ ok: true, sharedCount: shared.length, phones: shared });
    }
    if (!phone) return res.status(400).json({ ok: false, error: 'phone or shareRecentUnshared is required' });
    const digits = String(phone).replace(/\D/g, '').slice(-10);
    const lead = leadsStore.get(digits);
    if (!lead) return res.status(404).json({ ok: false, error: 'Lead not found for ' + digits });
    const out = await shareLeadToFollowupGroup(lead, { source: lead.source || 'WhatsApp', forceNewHeader: true });
    if (!out.ok) return res.status(500).json({ ok: false, error: out.reason || 'Failed to share lead' });
    res.json({ ok: true, groupId: out.groupId, messageId: out.messageId });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/leads/website-inquiry', async (req, res) => {
  try {
    const { name, phone, countryCode, fullPhone, email, roomId, propertyName, checkIn, checkOut, guests, notes, bookingId } = req.body || {};
    const digits = String(phone || '').replace(/\D/g, '').slice(-10);
    if (!digits || digits.length < 7) {
      return res.status(400).json({ ok: false, error: 'Valid phone number is required' });
    }
    const ccDigits = String(countryCode || '91').replace(/\D/g, '') || '91';
    const e164Phone = String(fullPhone || `+${ccDigits}${digits}`);
    const ciShort = checkIn ? fmtShortDate(checkIn) : '';
    const coShort = checkOut ? fmtShortDate(checkOut) : '';
    const dateRange = (ciShort && coShort) ? `${ciShort} - ${coShort}` : (ciShort || checkIn || '');
    const cleanName = String(name || '').trim() || undefined;
    const msgSummary = bookingId
      ? `Website Booking Req ${bookingId}${notes ? ' · ' + notes : ''}`
      : (notes || `Website WhatsApp Booking${email ? ' · ' + email : ''}`);
    const lead = upsertWhatsAppLead(digits, {
      name: cleanName,
      fullPhone: e164Phone,
      email: email ? String(email).trim() : undefined,
      roomId: roomId || undefined,
      propertyName: propertyName || undefined,
      requestedDate: dateRange || undefined,
      guestsCount: guests ? parseInt(guests, 10) || undefined : undefined,
      stage: 'visit_or_booking_requested',
      source: 'Website Direct',
      lastMessage: msgSummary
    });
    const out = await maybeShareLeadToFollowupGroup(lead, {
      userText: lead.lastMessage,
      source: 'Website Direct',
      force: true,
      forceNewHeader: true
    });
    sendBackgroundWebPush({
      title: `💬 New Website WhatsApp Booking Lead`,
      body: `${cleanName || digits} (${e164Phone}) • ${propertyName || roomId || 'Needs property help'}${dateRange ? ' · ' + dateRange : ''}`,
      category: 'whatsapp',
      roomId: roomId || null,
      page: 'whatsapp-hub',
      entityId: digits,
      entityType: 'whatsapp',
      tag: `web-wa-${digits}`
    }).catch(() => {});
    res.json({ ok: true, lead, shared: out });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── 14. PROPERTY KNOWLEDGE BASE DIRECTORY ───
app.get('/api/knowledge-base', (req, res) => {
  res.json({
    ok: true,
    total_properties: STATIC_PROPERTIES.length,
    properties: STATIC_PROPERTIES,
    faqs: GLOBAL_FAQS
  });
});

// ═══════════════════════════════════════════════════════════
// 🕐 DAILY 1:00 PM GUEST CHECK-IN & INVESTOR DISPATCHER + 12:30 PM REMINDER
// ═══════════════════════════════════════════════════════════
const DEFAULT_INVESTOR_GROUPS_BOT = {
  // Owners Group (8 Properties: Visheshkhand 3, Madhavkunj 4, Celebrity Garden 1)
  'LUL-101': '120363427551867491@g.us',
  'LUL-402': '120363427551867491@g.us',
  'VIL-103': '120363427551867491@g.us',
  'VIL-104': '120363427551867491@g.us',
  'VIL-105': '120363427551867491@g.us',
  'VIL-106': '120363427551867491@g.us',
  'VIL-107': '120363427551867491@g.us',
  'VIL-108': '120363427551867491@g.us',
  'TUHH Owners Group': '120363427551867491@g.us',
  'UHHS Owners Group': '120363427551867491@g.us',

  // Blossom Skyline (Same Property, 2 Listings -> Dedicated Investor Group: TUHH — Firoz Khan)
  'Flat 402': '120363433396490743@g.us',
  'GOM-402': '120363433396490743@g.us',
  'GOM-502': '120363433396490743@g.us',
  'The Tehzeeb Nest': '120363433396490743@g.us',
  'Sukoon Stay': '120363433396490743@g.us',
  'TUHH — Firoz Khan': '120363433396490743@g.us',
  'Firoz Khan': '120363433396490743@g.us',

  // Dedicated Investor Groups (10 Properties)
  'VIL-101': '120363412244446528@g.us',
  'VIL-102': '120363412244446528@g.us',
  'GOM-102': '120363427249232463@g.us',
  'GOM-302': '120363427249232463@g.us',
  'GOM-201': '120363430510952329@g.us',
  'GOM-101': '120363411536897935@g.us',
  'GOM-202': '120363412078246077@g.us',
  'GOM-301': '120363409825792343@g.us',
  'GOM-401': '120363426678446574@g.us',
  'GOM-501': '120363411439466222@g.us',
  'TUHH — Sabir Bhai': '120363430510952329@g.us',
  'UHHS — Sabir Bhai': '120363430510952329@g.us',
  'TUHH — Afzal & Hazi Group': '120363412244446528@g.us',
  'UHHS — Afzal & Hazi Group': '120363412244446528@g.us',
  'TUHH — Alam Sahab': '120363427249232463@g.us',
  'UHHS — Alam Sahab': '120363427249232463@g.us',
  'TUHH — Sanaul Mustafa': '120363426678446574@g.us',
  'UHHS — Sanaul Mustafa': '120363426678446574@g.us',
  'TUHH — Afzal Khan': '120363411536897935@g.us',
  'UHHS — Afzal Khan': '120363411536897935@g.us',
  'TUHH — Ammy Papa': '120363412078246077@g.us',
  'UHHS — Ammy Papa': '120363412078246077@g.us',
  'TUHH — Shanu Bhaijaan': '120363409825792343@g.us',
  'UHHS — Shanu Bhaijaan': '120363409825792343@g.us',
  'TUHH — Shahil Khan': '120363411439466222@g.us',
  'UHHS — Shahil Khan': '120363411439466222@g.us'
};

function getISTParts(dateInput = new Date()) {
  const now = dateInput instanceof Date ? dateInput : new Date();
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  const parts = {};
  fmt.formatToParts(now).forEach(p => { parts[p.type] = p.value; });
  const dateStr = `${parts.year}-${parts.month}-${parts.day}`;
  const monthKey = `${parts.year}-${parts.month}`;
  const monthStart = `${monthKey}-01`;
  const nextM = Number(parts.month) === 12 ? 1 : Number(parts.month) + 1;
  const nextY = Number(parts.month) === 12 ? Number(parts.year) + 1 : Number(parts.year);
  const monthEndExclusive = `${nextY}-${String(nextM).padStart(2, '0')}-01`;
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLabel = `${monthNames[parseInt(parts.month, 10) - 1]} ${parts.year}`;
  const dayLabel = `${parseInt(parts.day, 10)} ${monthNames[parseInt(parts.month, 10) - 1]} ${parts.year}`;
  return {
    dateStr,
    monthKey,
    monthStart,
    monthEndExclusive,
    monthLabel,
    dayLabel,
    hour: parseInt(parts.hour, 10),
    minute: parseInt(parts.minute, 10)
  };
}

// Hotel Business Day (11:00 AM IST Rollover):
// Between 00:00 AM and 10:59 AM IST, operational stay date stays on previous day (check-out is 11:00 AM).
function getHotelISTParts(cutoffHour = 11) {
  const shifted = new Date(Date.now() - (cutoffHour * 3600 * 1000));
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  const parts = {};
  fmt.formatToParts(shifted).forEach(p => { parts[p.type] = p.value; });
  const dateStr = `${parts.year}-${parts.month}-${parts.day}`;
  const monthKey = `${parts.year}-${parts.month}`;
  const monthStart = `${monthKey}-01`;
  const nextM = Number(parts.month) === 12 ? 1 : Number(parts.month) + 1;
  const nextY = Number(parts.month) === 12 ? Number(parts.year) + 1 : Number(parts.year);
  const monthEndExclusive = `${nextY}-${String(nextM).padStart(2, '0')}-01`;
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLabel = `${monthNames[parseInt(parts.month, 10) - 1]} ${parts.year}`;
  const dayLabel = `${parseInt(parts.day, 10)} ${monthNames[parseInt(parts.month, 10) - 1]} ${parts.year}`;
  return {
    dateStr,
    monthKey,
    monthStart,
    monthEndExclusive,
    monthLabel,
    dayLabel,
    cutoffHour
  };
}

function fmtShortDate(dt) {
  if (!dt) return '';
  const parts = String(dt).slice(0, 10).split('-');
  if (parts.length !== 3) return dt;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${parseInt(parts[2], 10)} ${months[parseInt(parts[1], 10) - 1] || parts[1]} ${parts[0]}`;
}

function loadDailyLedger() {
  try {
    if (fs.existsSync(DAILY_DISPATCH_FILE)) {
      return JSON.parse(fs.readFileSync(DAILY_DISPATCH_FILE, 'utf8')) || {};
    }
  } catch (e) {}
  return {};
}

function saveDailyLedger(ledger) {
  try {
    if (!fs.existsSync(AUTH_FOLDER)) fs.mkdirSync(AUTH_FOLDER, { recursive: true });
    // Always preserve all '_' metadata keys + latest 14 date keys
    const metaKeys = Object.keys(ledger).filter(k => k.startsWith('_'));
    const dateKeys = Object.keys(ledger).filter(k => !k.startsWith('_')).sort().slice(-14);
    const trimmed = {};
    dateKeys.forEach(k => { trimmed[k] = ledger[k]; });
    metaKeys.forEach(k => { trimmed[k] = ledger[k]; });
    fs.writeFileSync(DAILY_DISPATCH_FILE, JSON.stringify(trimmed, null, 2), 'utf8');
  } catch (e) {
    console.warn('⚠️ Could not save daily_1pm_sent.json:', e.message);
  }
}

// Atomic read-modify-write so concurrent or chained dispatches NEVER overwrite each other's flags
function updateDailyLedger(mutatorFn) {
  const fresh = loadDailyLedger();
  mutatorFn(fresh);
  saveDailyLedger(fresh);
  return fresh;
}

// ─── VPS AUTONOMOUS NEW-BOOKING WATCHER & UNIFIED DEDUPLICATION ───
const _bookingWatcherState = {
  seeded: false,
  seededAt: null,
  lastPollAt: null,
  lastError: null,
  knownCount: 0,
  recentAutoDispatches: []
};
const _candidateFirstSeenAt = new Map();
let _isRunningBookingWatcher = false;

function loadDispatchedBookingsStore() {
  try {
    if (fs.existsSync(DISPATCHED_BOOKINGS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DISPATCHED_BOOKINGS_FILE, 'utf8'));
      return {
        seededAt: parsed?.seededAt || null,
        knownIds: Array.isArray(parsed?.knownIds) ? parsed.knownIds : [],
        phoneKnownIds: Array.isArray(parsed?.phoneKnownIds) ? parsed.phoneKnownIds : null,
        pendingIds: Array.isArray(parsed?.pendingIds) ? parsed.pendingIds : [],
        events: parsed?.events && typeof parsed.events === 'object' ? parsed.events : {}
      };
    }
  } catch (e) {}
  return { seededAt: null, knownIds: [], phoneKnownIds: null, pendingIds: [], events: {} };
}

function saveDispatchedBookingsStore(store) {
  try {
    if (!fs.existsSync(AUTH_FOLDER)) fs.mkdirSync(AUTH_FOLDER, { recursive: true });
    if (Array.isArray(store.knownIds) && store.knownIds.length > 8000) {
      store.knownIds = store.knownIds.slice(-8000);
    }
    if (Array.isArray(store.phoneKnownIds) && store.phoneKnownIds.length > 8000) {
      store.phoneKnownIds = store.phoneKnownIds.slice(-8000);
    }
    if (Array.isArray(store.pendingIds) && store.pendingIds.length > 500) {
      store.pendingIds = store.pendingIds.slice(-500);
    }
    const evKeys = Object.keys(store.events || {});
    if (evKeys.length > 600) {
      const nextEv = {};
      evKeys.slice(-600).forEach(k => { nextEv[k] = store.events[k]; });
      store.events = nextEv;
    }
    fs.writeFileSync(DISPATCHED_BOOKINGS_FILE, JSON.stringify(store, null, 2), 'utf8');
  } catch (e) {
    console.warn('⚠️ Could not save dispatched_bookings.json:', e.message);
  }
}

function getBookingDispatchSlot(type, isGroupMsg, to) {
  const t = String(type || '').toLowerCase();
  if (t === 'new_booking_group' || t === 'booking_group_alert' || (isGroupMsg && String(to || '').includes('120363425834560086'))) {
    return 'groupSent';
  }
  if (!isGroupMsg && (t === 'guest_welcome' || t === 'guest_confirmation')) {
    return 'welcomeSent';
  }
  return null;
}

function isBookingEventAlreadyDispatched(bookingId, slot) {
  if (!bookingId || !slot) return false;
  const store = loadDispatchedBookingsStore();
  return store.events?.[String(bookingId)]?.[slot] === true;
}

function markBookingEventDispatched(bookingId, slot) {
  if (!bookingId || !slot) return;
  const bid = String(bookingId);
  const store = loadDispatchedBookingsStore();
  if (!store.events[bid]) store.events[bid] = {};
  store.events[bid][slot] = true;
  store.events[bid].updatedAt = new Date().toISOString();
  if (!store.knownIds.includes(bid)) store.knownIds.push(bid);
  store.pendingIds = store.pendingIds.filter(id => id !== bid);
  saveDispatchedBookingsStore(store);
}

function appendOutgoingToChatStore(cleanPhone, guestName, msgId, text) {
  if (!cleanPhone || cleanPhone.length < 10) return;
  const norm = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;
  let chat = chatsStore.get(norm) || chatsStore.get(cleanPhone);
  if (!chat && guestName) {
    chat = {
      phone: norm,
      name: guestName,
      mode: 'ai',
      manualHumanOverride: false,
      channel: 'baileys',
      lastMessage: text,
      lastTime: new Date().toISOString(),
      pendingIntent: null,
      lastPropertyId: null,
      history: []
    };
    chatsStore.set(norm, chat);
  }
  if (chat) {
    chat.lastMessage = text;
    chat.lastTime = new Date().toISOString();
    chat.history.push({
      id: msgId || ('out_' + Date.now()),
      fromMe: true,
      text,
      time: new Date().toISOString()
    });
    if (chat.history.length > 50) chat.history.shift();
    saveChatsStore();
  }
}

function extractPinkSplitPart(bOrNotes) {
  const n = typeof bOrNotes === 'string' ? bOrNotes : (bOrNotes?.notes || '');
  const m = String(n).match(/\[PINK_UNIT:\s*([^\]]+)\]/i);
  if (!m) return null;
  const raw = m[1].trim();
  if (/white\s*house|2\s*bhk|3rd/i.test(raw)) return 'Whitehouse 2 BHK (3rd Floor)';
  if (/pink|3\s*bhk|2nd/i.test(raw)) return 'Pink 3 BHK (2nd Floor)';
  return raw;
}

function hasUploadedIdProof(b) {
  if (!b) return false;
  if (b.id_proof_photo_path && String(b.id_proof_photo_path).trim() && String(b.id_proof_photo_path).trim() !== 'null') return true;
  const rawAll = String(b.id_proof_photo_paths || '').trim();
  if (rawAll) {
    try {
      const arr = rawAll.startsWith('[') ? JSON.parse(rawAll) : rawAll.split(',');
      if (Array.isArray(arr) && arr.some(x => x && String(x).trim() && String(x).trim() !== 'null')) return true;
    } catch (e) {
      if (rawAll !== '[]' && rawAll !== 'null') return true;
    }
  }
  for (const col of [b.id_proof_front_paths, b.id_proof_back_paths]) {
    const s = String(col || '').trim();
    if (!s) continue;
    try {
      const arr = JSON.parse(s);
      if (Array.isArray(arr) && arr.some(x => x && String(x).trim() && String(x).trim() !== 'null')) return true;
    } catch (e) {}
  }
  return false;
}

function buildVpsBookingGroupAlertText(b, room, paidAmt) {
  const rawNick = String(room?.nickname || b.room_name || b.room_id || 'Apartment').replace(/\s*\(₹\s*[\d,]+\/night\)/gi, '').trim();
  const unit = String(room?.unit_no || '').trim();
  const pinkPart = (String(b?.room_id || '').toUpperCase() === 'VIL-103') ? extractPinkSplitPart(b) : null;
  const needsUnit = !pinkPart && unit && !rawNick.toLowerCase().includes(unit.toLowerCase());
  const rentNum = Number(room?.rent_per_night || 0);
  const rateTag = rentNum > 0 ? ` (₹${rentNum}/night)` : '';
  const roomName = `${rawNick}${pinkPart ? ' — ' + pinkPart : (needsUnit ? ' (' + unit + ')' : '')}${rateTag}`;

  const guest = (b.guest_name || 'Guest').trim();
  const phone = b.phone || '-';
  const ciDateOnly = String(b.check_in || '').slice(0, 10);
  const coDateOnly = String(b.check_out || '').slice(0, 10);
  const isSameDay = Boolean(ciDateOnly && coDateOnly && ciDateOnly === coDateOnly);
  let nights = 1;
  if (ciDateOnly && coDateOnly) {
    const d1 = new Date(ciDateOnly + 'T00:00:00');
    const d2 = new Date(coDateOnly + 'T00:00:00');
    const diff = Math.round((d2 - d1) / 86400000);
    if (Number.isFinite(diff) && diff >= 0) nights = isSameDay ? 0 : Math.max(1, diff);
  }
  const durationLabel = isSameDay
    ? `Same-Day Stay (${b.check_in_time || '14:00'} - ${b.check_out_time || '11:00'})`
    : `${nights} Night${nights > 1 ? 's' : ''}`;
  const tot = Number(b.total_amount || 0);
  const adv = Number.isFinite(Number(paidAmt)) ? Number(paidAmt) : 0;
  const due = Math.max(0, tot - adv);

  const sourceShiftLine = (b.source_room_id && b.source_room_id !== b.room_id)
    ? `🔄 *Shifted From:* ${b.source_room_id} (Stayed at ${roomName})\n`
    : '';

  return (
    `🛎️ *NEW BOOKING CONFIRMED — 📒BOOKING DATA*\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `🏠 *Property:* ${roomName}\n` +
    sourceShiftLine +
    `👤 *Guest:* ${guest}\n` +
    `📞 *Phone:* ${phone}\n` +
    `📅 *Check-in:* ${fmtShortDate(b.check_in)} (${b.check_in_time || '14:00'})\n` +
    `📅 *Check-out:* ${fmtShortDate(b.check_out)} (${b.check_out_time || '11:00'})\n` +
    `🌙 *Duration:* ${durationLabel}\n` +
    `💰 *Total:* ₹${tot.toLocaleString('en-IN')} | Paid: ₹${adv.toLocaleString('en-IN')} | Due: ₹${due.toLocaleString('en-IN')}\n` +
    `🌐 *Source:* ${b.booking_mode || 'Offline'}\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `Caretaker: Please prepare property.`
  );
}

function buildVpsBookingUpdatedGroupAlertText(b, room, paidAmt, changes = []) {
  const newMsg = buildVpsBookingGroupAlertText(b, room, paidAmt)
    .replace('🛎️ *NEW BOOKING CONFIRMED — 📒BOOKING DATA*', '✏️ *BOOKING UPDATED — 📒BOOKING DATA*')
    .replace('Caretaker: Please prepare property.', 'Caretaker: Please note the updated booking details.');
  if (!Array.isArray(changes) || changes.length === 0) return newMsg;
  const changeLine = `📝 *Updated:* ${changes.join(' | ')}`;
  return newMsg.replace('Caretaker: Please note the updated booking details.', `${changeLine}\nCaretaker: Please note the updated booking details.`);
}

function buildVpsBookingCancelledGroupAlertText(b, room) {
  const rawNick = (room?.nickname || b.room_name || b.room_id || 'Apartment').replace(/\s*\(₹\s*[\d,]+\/night\)/gi, '').trim();
  const unit = (room?.unit_no || '').trim();
  const needsUnit = unit && !rawNick.toLowerCase().includes(unit.toLowerCase());
  const roomName = `${rawNick}${needsUnit ? ' (' + unit + ')' : ''}`;
  return (
    `❌ *BOOKING CANCELLED — 📒BOOKING DATA*\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `🏠 *Property:* ${roomName}\n` +
    `👤 *Guest:* ${(b.guest_name || 'Guest').trim()}\n` +
    `📅 *Dates:* ${fmtShortDate(b.check_in)} to ${fmtShortDate(b.check_out)}\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `Caretaker: Slot ab free hai.`
  );
}

function buildVpsGuestConfirmationText(b, room, cfg) {
  const propName = (room?.nickname || b.room_name || b.room_id || 'Apartment').trim();
  const flatNo = (room?.unit_no || b.room_id || '-').trim();
  const floorVal = (room?.floor || '').trim();
  const floorStr = (floorVal && !flatNo.toLowerCase().includes('floor') && !flatNo.toLowerCase().includes(floorVal.toLowerCase())) ? ` (${floorVal} floor)` : '';
  const addr = room?.address || 'Vikalp Khand, Gomti Nagar, Lucknow';
  const mapLink = resolveBotMapLink(room, b.room_id);
  const mapStr = mapLink ? `\nMap: ${mapLink}` : '';

  const isWhiteHouse = String(b.room_id || '').toUpperCase() === 'VIL-102' || propName.toLowerCase().includes('white house');
  const rawRoomPhone = String(room?.caretaker_phone || '').trim();
  const roomCareDigits = rawRoomPhone.replace(/\D/g, '');
  const hasValidDirectRoomCt = !!(
    room?.caretaker_name &&
    room.caretaker_name !== 'Pending' &&
    room.caretaker_name !== 'Unassigned' &&
    roomCareDigits.length >= 10 &&
    !(isWhiteHouse && (roomCareDigits === '9194109911' || roomCareDigits === '7355323771'))
  );

  let ctName, ctPhone;
  if (hasValidDirectRoomCt) {
    ctName = room.caretaker_name.trim();
    ctPhone = rawRoomPhone;
  } else {
    const cluster = resolveClusterContacts(b.room_id, room, cfg);
    ctName = cluster.caretakers.map(c => c.name).join(' & ');
    ctPhone = cluster.caretakers.map(c => c.phone).join(' / ');
  }
  const ctLabel = (ctName.includes('&') || ctPhone.includes('/')) ? 'Caretakers' : 'Caretaker';
  const keyNo = room?.key_number || 'With Caretaker';
  const lockType = room?.lock_type
    ? ` (${String(room.lock_type).includes('Lock') ? room.lock_type : room.lock_type + ' Lock'})`
    : ' (Physical Lock)';
  const wifiPass = room?.wifi_password || 'Airbnb.in1';
  const wifiSsid = room?.wifi_ssid || ('UniqueHaven_' + propName.replace(/[^A-Za-z0-9]/g, '').slice(0, 14));
  const guest = (b.guest_name || 'Guest').trim();
  const pricingStore = loadPricingRulesStore();
  const mobileWelcomeUrl = b.booking_id
    ? `https://uniquehavenhomesstay.com/welcome.html?b=${encodeURIComponent(b.booking_id)}`
    : `https://uniquehavenhomesstay.com/welcome.html?room=${encodeURIComponent(b.room_id || 'GOM-501')}`;

  return (
    `*THE UNIQUE HAVEN HOMES*\n` +
    `Namaste ${guest} ji,\n` +
    `Aapki booking confirm ho gayi hai. Stay ki sabhi details neeche hain:\n\n` +
    `*Property:* ${propName}\n` +
    `*Flat / Unit:* ${flatNo}${floorStr}\n` +
    `*Address:* ${addr}${mapStr}\n\n` +
    `*Check-In:* ${fmtShortDate(b.check_in)} (${b.check_in_time || '14:00'})\n` +
    `*Check-Out:* ${fmtShortDate(b.check_out)} (by ${b.check_out_time || '11:00'})\n` +
    `*Key / Lock:* ${keyNo}${lockType}\n` +
    `*Wi-Fi:* ${wifiSsid} | Pass: ${wifiPass}\n\n` +
    `*${ctLabel}:* ${ctName} (${ctPhone})\n` +
    `*Host Support (10 AM–9 PM):* Praveen Singh (9194109911)\n` +
    `*Owners:* Shahanshah (9450055554) | Firoz Khan (8299600709)\n\n` +
    `*Mobile Welcome Card (Photos, Map, Wi-Fi & Guide):*\n${mobileWelcomeUrl}\n\n` +
    `*Quick House Guidelines:*\n` +
    `• Check-in par sabhi guests ki Govt Photo ID zaroori hai\n` +
    `• Raat 11 PM ke baad slow indoor music hi rakhein (loud speakers allow nahi hain)\n` +
    `• Ashtrays/coasters use karein & furniture clean rakhein\n` +
    `• Refundable Security Deposit: ₹${Number(pricingStore.staySecurityDeposit || 2000).toLocaleString('en-IN')} (Stay) · ₹${Number(pricingStore.partySecurityDeposit || 5000).toLocaleString('en-IN')} (Celebration/Gathering)`
  );
}

async function seedKnownBookingsOnBoot() {
  const store = loadDispatchedBookingsStore();
  if (store.seededAt && store.knownIds.length > 0 && Array.isArray(store.phoneKnownIds)) {
    _bookingWatcherState.seeded = true;
    _bookingWatcherState.seededAt = store.seededAt;
    _bookingWatcherState.knownCount = store.knownIds.length;
    console.log(`👀 [Booking Watcher] Resumed ledger (${store.knownIds.length} known, ${store.phoneKnownIds.length} phoned, seeded ${store.seededAt}).`);
    return true;
  }

  try {
    const knownSet = new Set(store.knownIds);
    const phoneKnownSet = new Set(Array.isArray(store.phoneKnownIds) ? store.phoneKnownIds : []);
    const pendingSet = new Set(store.pendingIds);
    const hotelToday = getHotelISTParts().dateStr;
    for (let offset = 0; offset < 10000; offset += 1000) {
      const chunk = await fetchSupabaseJson(`guest_register?select=booking_id,verification_status,check_in,check_out,phone,notes&order=booking_id.asc&limit=1000&offset=${offset}`);
      if (!Array.isArray(chunk) || chunk.length === 0) break;
      for (const row of chunk) {
        if (!row?.booking_id) continue;
        const bid = String(row.booking_id);
        const vst = String(row.verification_status || '').toLowerCase();
        const hasRealPhone = Boolean(resolveBookingContactDigits(row));
        const co = String(row.check_out || '').slice(0, 10);
        if ((vst === 'pending' || vst === 'phone_verified') && row.check_in && String(row.check_in) >= hotelToday) {
          pendingSet.add(bid);
        } else {
          knownSet.add(bid);
          // Mark past bookings OR active bookings that ALREADY had a phone at boot as phone-known so newly added phones trigger later!
          if ((co && co < hotelToday) || hasRealPhone) {
            phoneKnownSet.add(bid);
          }
        }
      }
      if (chunk.length < 1000) break;
    }

    store.seededAt = store.seededAt || new Date().toISOString();
    store.knownIds = Array.from(knownSet);
    store.phoneKnownIds = Array.from(phoneKnownSet);
    store.pendingIds = Array.from(pendingSet);
    saveDispatchedBookingsStore(store);

    _bookingWatcherState.seeded = true;
    _bookingWatcherState.seededAt = store.seededAt;
    _bookingWatcherState.knownCount = store.knownIds.length;
    console.log(`👀 [Booking Watcher] Initialized baseline (${store.knownIds.length} bookings, ${store.phoneKnownIds.length} phoned, ${store.pendingIds.length} pending web).`);
    return true;
  } catch (err) {
    _bookingWatcherState.lastError = 'Seed error: ' + err.message;
    console.warn('⚠️ [Booking Watcher] Seed failed (will retry):', err.message);
    return false;
  }
}

function getCheckInIstEpochMs(checkInStr, checkInTimeStr) {
  const ciDate = String(checkInStr || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ciDate)) return null;
  let hh = 14, mm = 0;
  const tm = String(checkInTimeStr || '14:00').trim().match(/^(\d{1,2}):(\d{2})/);
  if (tm) {
    hh = Math.min(23, Math.max(0, parseInt(tm[1], 10)));
    mm = Math.min(59, Math.max(0, parseInt(tm[2], 10)));
  }
  const iso = `${ciDate}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00+05:30`;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

function isWithinPreCheckinWindow(b, hoursBefore = 5) {
  const ciMs = getCheckInIstEpochMs(b?.check_in, b?.check_in_time);
  if (!ciMs) return true;
  const diffHours = (ciMs - Date.now()) / 3600000;
  // Send immediately if check-in is within `hoursBefore` hours (or already checked in / active today)
  return diffHours <= hoursBefore;
}

async function dispatchNewBookingAutoMessages(b, cfg) {
  const bid = String(b.booking_id);
  const [freshRows, roomRows, payRows] = await Promise.all([
    fetchSupabaseJson(`guest_register?select=*&booking_id=eq.${encodeURIComponent(bid)}&limit=1`).catch(() => []),
    b.room_id ? fetchSupabaseJson(`rooms?select=*&room_id=eq.${encodeURIComponent(b.room_id)}&limit=1`).catch(() => []) : Promise.resolve([]),
    fetchSupabaseJson(`payment_history?booking_id=eq.${encodeURIComponent(bid)}&verification_status=neq.rejected&select=amount`).catch(() => [])
  ]);

  const fresh = (Array.isArray(freshRows) && freshRows[0]) ? freshRows[0] : b;
  const room = (Array.isArray(roomRows) && roomRows[0]) ? roomRows[0] : null;
  if (!isValidDispatchBooking(fresh)) return;

  const store = loadDispatchedBookingsStore();
  if (!store.knownIds.includes(bid)) store.knownIds.push(bid);
  if (!Array.isArray(store.phoneKnownIds)) store.phoneKnownIds = [];
  const hasRealPhoneNow = Boolean(resolveBookingContactDigits(fresh));
  if (hasRealPhoneNow && !store.phoneKnownIds.includes(bid)) store.phoneKnownIds.push(bid);
  store.pendingIds = store.pendingIds.filter(id => id !== bid);
  saveDispatchedBookingsStore(store);

  if (cfg.auto_send_enabled === false) {
    console.log(`⏸️ [Booking Watcher] Skipped ${bid} (auto_send_enabled=false)`);
    return;
  }

  const paidAmt = (Array.isArray(payRows) ? payRows : []).reduce((s, p) => s + Number(p.amount || 0), 0);
  const evRec = { booking_id: bid, guest_name: fresh.guest_name, room_id: fresh.room_id, at: new Date().toISOString(), groupSent: false, welcomeSent: false };

  // 1. Booking Data Group Alert: ONLY send immediately if within configured pre-check-in hours;
  // otherwise defer until N hours before check-in (handled by runPreCheckin4h5hSchedulerTick).
  const bookingGroupId = cfg.booking_group_id || '120363425834560086@g.us';
  const preCheckinHours = Number.isFinite(Number(cfg.pre_checkin_hours_before)) ? Math.max(0, Number(cfg.pre_checkin_hours_before)) : 5;
  const sendGroupNow = preCheckinHours <= 0 || isWithinPreCheckinWindow(fresh, preCheckinHours);
  if (!sendGroupNow) {
    console.log(`⏳ [Booking Watcher] Deferred Booking Data group alert for ${bid} (${fresh.check_in} ${fresh.check_in_time || '14:00'}) until ${preCheckinHours} hrs before check-in.`);
  }
  if (sendGroupNow && cfg.send_booking_group !== false && bookingGroupId && !isBookingEventAlreadyDispatched(bid, 'groupSent')) {
    try {
      const grpText = buildVpsBookingGroupAlertText(fresh, room, paidAmt);
      const sentGrp = await sock.sendMessage(formatJid(bookingGroupId), { text: grpText });
      rememberSentMessage(sentGrp);
      markBookingEventDispatched(bid, 'groupSent');
      evRec.groupSent = true;
      recordAuditLog({
        id: sentGrp?.key?.id,
        to: bookingGroupId,
        isGroup: true,
        text: grpText,
        type: 'new_booking_group',
        bookingId: bid,
        guestName: fresh.guest_name || 'Guest',
        propertyName: room?.nickname || fresh.room_id,
        status: 'sent',
        gateway: `VPS Auto Booking Watcher (${getHostLabel()})`
      });
      console.log(`🛎️ [Booking Watcher] Sent Booking Data group alert for ${bid} (${fresh.guest_name})`);
    } catch (err) {
      console.error(`❌ [Booking Watcher] Group alert failed for ${bid}:`, err.message);
    }
  }

  // 2. Guest Booking Confirmation Pass (ALWAYS immediate with brand logo!)
  const guestPhone = resolveBookingContactDigits(fresh);
  if (cfg.send_welcome !== false && guestPhone && !isBookingEventAlreadyDispatched(bid, 'welcomeSent')) {
    try {
      await new Promise(r => setTimeout(r, 800));
      const welcomeText = sanitizeGuestReplyText(buildVpsGuestConfirmationText(fresh, room, cfg));
      const logoFile = resolveBrandLogoFile();
      // Verified CRM booking confirmation pass: same narrow safety
      // exception as the stay-group invite (one transactional message
      // to a booked guest; daily new-chat cap + pacing still apply).
      // Without this, reply-only mode blocked every new guest pass.
      const guestJid = formatJid(guestPhone);
      const sentGuest = await waSafety.enqueueSend(guestJid, async () => {
        global._waInviteSendInFlight = true;
        try {
          return logoFile
            ? await sock.sendMessage(guestJid, { image: fs.readFileSync(logoFile), caption: welcomeText })
            : await sock.sendMessage(guestJid, { text: welcomeText });
        } finally { global._waInviteSendInFlight = false; }
      }, { guestInvite: true, bookingVerified: true });
      rememberSentMessage(sentGuest);
      markBookingEventDispatched(bid, 'welcomeSent');
      evRec.welcomeSent = true;
      recordAuditLog({
        id: sentGuest?.key?.id,
        to: guestPhone,
        isGroup: false,
        text: welcomeText,
        type: 'guest_welcome',
        bookingId: bid,
        guestName: fresh.guest_name || 'Guest',
        propertyName: room?.nickname || fresh.room_id,
        status: 'sent',
        gateway: `VPS Auto Booking Watcher (${getHostLabel()})`
      });
      appendOutgoingToChatStore(guestPhone, fresh.guest_name || 'Guest', sentGuest?.key?.id, welcomeText);
      console.log(`🏨 [Booking Watcher] Sent Guest Confirmation (with Logo) for ${bid} to ${guestPhone}`);
    } catch (err) {
      console.error(`❌ [Booking Watcher] Guest pass failed for ${bid}:`, err.message);
    }
  }

  if (evRec.groupSent || evRec.welcomeSent) {
    _bookingWatcherState.recentAutoDispatches.unshift(evRec);
    if (_bookingWatcherState.recentAutoDispatches.length > 25) _bookingWatcherState.recentAutoDispatches.length = 25;
  }

  // 3. Queue Car Registration Message ONLY AFTER check-in time (strictly after 2:00 PM IST / +30 min post check-in)
  try {
    const ci = String(fresh.check_in || '').slice(0, 10);
    const co = String(fresh.check_out || '').slice(0, 10);
    const hotelToday = getHotelISTParts().dateStr;
    const calToday = getISTParts().dateStr;
    const isActiveOrToday = (ci && co && co > ci && (ci === hotelToday || ci === calToday)); // parking prompt ONLY on check-in day, never daily mid-stay
    const hasVeh = !!(fresh.vehicle_number && String(fresh.vehicle_number).trim());
    if (isActiveOrToday && guestPhone && !hasVeh && cfg.send_daily_6pm_vehicle !== false) {
      const delayMins = (Number.isFinite(Number(cfg.car_reg_delay_min)) && Number(cfg.car_reg_delay_min) >= 1 && Number(cfg.car_reg_delay_min) <= 360)
        ? Number(cfg.car_reg_delay_min)
        : 30;
      const carBatch = parseTimeToHHMM(cfg.car_reg_time, 14, 30);
      const ciMs = getCheckInIstEpochMs(fresh.check_in, fresh.check_in_time || '14:00') || Date.now();
      const batchFloorMs = getCheckInIstEpochMs(ci, carBatch.str) || Date.now();
      const dueAt = Math.max(Date.now() + (delayMins * 60 * 1000), ciMs + (delayMins * 60 * 1000), batchFloorMs);
      updateDailyLedger(l => {
        if (!Array.isArray(l._pendingVehicleQueue)) l._pendingVehicleQueue = [];
        if (!Array.isArray(l._askedVehicleIds)) l._askedVehicleIds = [];
        if (!l._askedVehicleIds.includes(bid) && !l._pendingVehicleQueue.some(x => x && x.booking_id === bid)) {
          l._pendingVehicleQueue.push({
            booking_id: bid,
            phone: guestPhone,
            guest_name: fresh.guest_name || 'Guest',
            room_id: fresh.room_id || '',
            dueAt
          });
          if (l._pendingVehicleQueue.length > 100) l._pendingVehicleQueue = l._pendingVehicleQueue.slice(-100);
        }
      });
      console.log(`🚗 [Car Alert Queued Post-2PM] Scheduled Car Registration prompt for ${bid} (${fresh.guest_name}) for ${new Date(dueAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}.`);
    }
  } catch (vehQErr) {
    console.warn('Vehicle 30-min queue warning:', vehQErr.message);
  }

  // 4. Trigger Stay Support Group if eligible (>= start_date OR newly phoned active stay)
  try {
    await checkStaySupportGroupForBooking(fresh, cfg, { phoneNewlyUpdated: Boolean(guestPhone) });
  } catch (sgErr) {
    console.warn('Stay group post-booking check warning:', sgErr.message);
  }
}

async function runNewBookingWatcherTick() {
  if (_isRunningBookingWatcher) return;
  if (connectionStatus !== 'connected' || !sock) return;
  if (global._waConnectedAt && Date.now() - global._waConnectedAt < 3 * 60 * 1000) return; // quiet period after connect
  _isRunningBookingWatcher = true;
  try {
    if (!_bookingWatcherState.seeded) {
      const ok = await seedKnownBookingsOnBoot();
      if (!ok) return;
    }

    const store = loadDispatchedBookingsStore();
    const knownSet = new Set(store.knownIds);
    const phoneKnownSet = new Set(Array.isArray(store.phoneKnownIds) ? store.phoneKnownIds : []);
    const pendingSet = new Set(store.pendingIds);

    const istYest = new Date(Date.now() - 36 * 3600 * 1000).toISOString().slice(0, 10);
    const [recentEpochRows, upcomingRows] = await Promise.all([
      fetchSupabaseJson('guest_register?select=*&booking_id=like.B*&order=booking_id.desc&limit=50'),
      fetchSupabaseJson(`guest_register?select=*&check_in=gte.${istYest}&limit=250`)
    ]);

    const byId = new Map();
    const upcomingMap = new Map();
    for (const r of (Array.isArray(upcomingRows) ? upcomingRows : [])) {
      if (r?.booking_id) {
        const bid = String(r.booking_id);
        byId.set(bid, r);
        upcomingMap.set(bid, r);
      }
    }
    for (const r of (Array.isArray(recentEpochRows) ? recentEpochRows : [])) {
      if (r?.booking_id) byId.set(String(r.booking_id), r);
    }

    // Detect external booking deletions / cancellations in upcoming window
    const cfg = loadPersistentConfig() || {};
    const bookingGroupId = cfg.booking_group_id || '120363425834560086@g.us';
    const hotelToday = getHotelISTParts().dateStr;
    if (global._tuhhUpcomingSnapshot instanceof Map) {
      for (const [oldId, oldRow] of global._tuhhUpcomingSnapshot.entries()) {
        const stillThere = upcomingMap.get(oldId);
        const wasActive = oldRow && oldRow.is_cancelled !== true && oldRow.is_cancelled !== 'true'
          && oldRow.booking_mode !== 'Offline-Blocked' && oldRow.guest_name !== '🔒 Blocked Slot';
        const deletedOrCancelled = !stillThere || stillThere.is_cancelled === true || stillThere.is_cancelled === 'true';
        if (wasActive && deletedOrCancelled) {
          sendBackgroundWebPush({
            title: `🗑️ Booking ${!stillThere ? 'Deleted' : 'Cancelled'}: ${oldRow.guest_name || 'Guest'}`,
            body: `${oldRow.room_id || 'Unit'} · ${oldRow.check_in || ''} to ${oldRow.check_out || ''}`,
            category: 'booking',
            roomId: oldRow.room_id || null,
            page: 'bookings',
            entityId: oldId,
            entityType: 'booking',
            tag: `del-${oldId}`
          }).catch(() => {});

          const cancelTargetRow = stillThere || oldRow;
          const isCurrentOrFuture = String(cancelTargetRow.check_out || cancelTargetRow.check_in || '') >= hotelToday;
          const shouldAlertGroup = isCurrentOrFuture
            && cfg.auto_send_enabled !== false
            && cfg.send_booking_group !== false
            && !isBookingEventAlreadyDispatched(oldId, 'cancelledSent')
            && (isBookingEventAlreadyDispatched(oldId, 'groupSent')
              || String(oldRow.booking_mode || '').includes('Airbnb')
              || String(oldId).startsWith('BK_ABNB_'));

          if (shouldAlertGroup) {
            try {
              const roomRows = cancelTargetRow.room_id
                ? await fetchSupabaseJson(`rooms?select=*&room_id=eq.${encodeURIComponent(cancelTargetRow.room_id)}&limit=1`).catch(() => [])
                : [];
              const roomObj = Array.isArray(roomRows) && roomRows[0] ? roomRows[0] : null;
              const cancelTxt = buildVpsBookingCancelledGroupAlertText(cancelTargetRow, roomObj);
              const sentCancel = await sock.sendMessage(formatJid(bookingGroupId), { text: cancelTxt });
              rememberSentMessage(sentCancel);
              markBookingEventDispatched(oldId, 'cancelledSent');
              recordAuditLog({
                id: sentCancel?.key?.id,
                to: bookingGroupId,
                isGroup: true,
                text: cancelTxt,
                type: 'booking_cancelled_group',
                bookingId: oldId,
                guestName: cancelTargetRow.guest_name || 'Guest',
                propertyName: roomObj?.nickname || cancelTargetRow.room_id,
                status: 'sent',
                gateway: `External Cancellation Sync (${getHostLabel()})`
              });
              console.log(`❌ [Booking Watcher] Sent Group Cancellation Alert for ${oldId} (${cancelTargetRow.guest_name})`);
            } catch (cancelErr) {
              console.warn(`⚠️ Cancel group alert error for ${oldId}:`, cancelErr.message);
            }
          }

          updateDailyLedger(l => {
            if (Array.isArray(l._pendingVehicleQueue)) {
              l._pendingVehicleQueue = l._pendingVehicleQueue.filter(x => x && x.booking_id !== oldId);
            }
          });
        }
      }
    }
    global._tuhhUpcomingSnapshot = new Map(upcomingMap);

    if (pendingSet.size > 0) {
      const missingPending = Array.from(pendingSet).filter(id => !byId.has(id)).slice(0, 30);
      if (missingPending.length > 0) {
        const pRows = await fetchSupabaseJson(`guest_register?select=*&booking_id=in.(${missingPending.map(encodeURIComponent).join(',')})`).catch(() => []);
        for (const r of (Array.isArray(pRows) ? pRows : [])) {
          if (r?.booking_id) byId.set(String(r.booking_id), r);
        }
      }
    }

    let storeDirty = false;
    const now = Date.now();
    let retryDispatchedThisTick = false;

    for (const [bid, b] of byId.entries()) {
      const vst = String(b.verification_status || '').trim().toLowerCase();
      if (b.is_cancelled !== true && b.is_cancelled !== 'true' && (vst === 'pending' || vst === 'phone_verified')) {
        if (!knownSet.has(bid) && !pendingSet.has(bid)) {
          pendingSet.add(bid);
          storeDirty = true;
          sendBackgroundWebPush({
            title: '🌐 Website Booking Approval Needed!',
            body: `${b.guest_name || 'Guest'} · ${b.room_id || 'Stay'} (${b.check_in || ''})`,
            category: 'booking',
            roomId: b.room_id || null,
            page: 'pendingApprovals',
            entityId: b.booking_id,
            entityType: 'booking',
            tag: `pending-${bid}`
          }).catch(() => {});
        }
        continue;
      }
      if (!isValidDispatchBooking(b)) {
        pendingSet.delete(bid);
        if (!knownSet.has(bid)) { knownSet.add(bid); storeDirty = true; }
        continue;
      }
      const phoneDigits = resolveBookingContactDigits(b);
      if (Number(b.total_amount || 0) === 0 && !phoneDigits) {
        // Keep current/future un-enriched bookings out of knownSet so they dispatch once amount or unmasked phone arrives
        if (String(b.check_in || '') < hotelToday && !knownSet.has(bid)) {
          knownSet.add(bid);
          storeDirty = true;
        }
        continue;
      }
      if (b.synced_from_ical === true && !phoneDigits && /not available|reserved|blocked/i.test(String(b.guest_name || ''))) {
        if (!knownSet.has(bid)) { knownSet.add(bid); storeDirty = true; }
        continue;
      }

      if (knownSet.has(bid) && !pendingSet.has(bid)) {
        // Detect late phone additions on previously synced Airbnb/online bookings that had no unmasked phone earlier!
        if (phoneDigits && !phoneKnownSet.has(bid)) {
          const co = String(b.check_out || '').slice(0, 10);
          phoneKnownSet.add(bid);
          store.phoneKnownIds = Array.from(phoneKnownSet);
          saveDispatchedBookingsStore(store);
          if (co && co > hotelToday && cfg.auto_send_enabled !== false) {
            console.log(`📱 [Booking Watcher] Newly updated guest phone detected for ${bid} (${b.guest_name}): +${phoneDigits} → Triggering Stay Support Group!`);
            try {
              await checkStaySupportGroupForBooking(b, cfg, { phoneNewlyUpdated: true });
            } catch (sgUpdErr) {
              console.warn(`Stay group phone-update trigger warning for ${bid}:`, sgUpdErr.message);
            }
            if (cfg.send_welcome !== false && !isBookingEventAlreadyDispatched(bid, 'welcomeSent')) {
              await dispatchNewBookingAutoMessages(b, cfg);
            }
          }
        }
        // Aage se auto: nayi booking (v677 ke baad bani) ka dispatch fail
        // ho jaye (bot band/blocked) to retry hoga. Purani booking kabhi
        // retry nahi hogi — owner: purane message mat bhejo.
        // Ek tick me ek hi retry, pacing queue slow bhejti hai.
        if (!retryDispatchedThisTick && cfg.auto_send_enabled !== false) {
          const epochMs = /^B(\d{13})$/.test(bid) ? Number(bid.slice(1)) : 0;
          const coRetry = String(b.check_out || '').slice(0, 10);
          const groupMissing = cfg.send_booking_group !== false
            && isWithinPreCheckinWindow(b, Number(cfg.pre_checkin_hours_before) || 5)
            && !isBookingEventAlreadyDispatched(bid, 'groupSent');
          const welcomeMissing = cfg.send_welcome !== false && !!phoneDigits
            && !isBookingEventAlreadyDispatched(bid, 'welcomeSent');
          if (epochMs > 1798884979694 && now - epochMs < 24 * 3600 * 1000
              && coRetry > hotelToday && (groupMissing || welcomeMissing)) {
            retryDispatchedThisTick = true;
            console.log(`[Booking Watcher] Retrying failed dispatch for ${bid}`);
            await dispatchNewBookingAutoMessages(b, cfg);
          }
        }
        continue;
      }

      if (!_candidateFirstSeenAt.has(bid)) {
        _candidateFirstSeenAt.set(bid, now);
        continue; // Give CRM browser 20s head start if open
      }
      if (now - _candidateFirstSeenAt.get(bid) < 18000) continue;

      _candidateFirstSeenAt.delete(bid);
      knownSet.add(bid);
      if (phoneDigits) phoneKnownSet.add(bid);
      pendingSet.delete(bid);
      storeDirty = true;

      store.knownIds = Array.from(knownSet);
      store.phoneKnownIds = Array.from(phoneKnownSet);
      store.pendingIds = Array.from(pendingSet);
      saveDispatchedBookingsStore(store);
      storeDirty = false;

      await dispatchNewBookingAutoMessages(b, cfg);
      sendBackgroundWebPush({
        title: `🏠 New Booking · ${b.guest_name || 'Guest'}`,
        body: `${b.room_id || 'Unit'} · ${b.check_in || ''} to ${b.check_out || ''} · ₹${Number(b.total_amount || 0).toLocaleString('en-IN')}`,
        category: 'booking',
        roomId: b.room_id || null,
        page: 'bookings',
        entityId: b.booking_id,
        entityType: 'booking',
        tag: `booking-${bid}`
      }).catch(() => {});
    }

    if (storeDirty) {
      store.knownIds = Array.from(knownSet);
      store.phoneKnownIds = Array.from(phoneKnownSet);
      store.pendingIds = Array.from(pendingSet);
      saveDispatchedBookingsStore(store);
    }
    _bookingWatcherState.knownCount = store.knownIds.length;
    _bookingWatcherState.lastPollAt = new Date().toISOString();
    _bookingWatcherState.lastError = null;
  } catch (err) {
    _bookingWatcherState.lastError = err.message;
    console.warn('⚠️ [Booking Watcher] Poll error:', err.message);
  } finally {
    _isRunningBookingWatcher = false;
  }
}

async function fetchSupabaseJson(relUrl) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${relUrl}`, {
    headers: getSupabaseServiceHeaders(), signal: AbortSignal.timeout(8000)
  });
  if (!res.ok) {
    throw new Error(`Supabase REST ${res.status}: ${await res.text()}`);
  }
  return await res.json();
}

async function mutateSupabaseJson(relUrl, method = 'PATCH', payloadObj = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${relUrl}`, {
    method,
    headers: getSupabaseServiceHeaders({
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    }),
    body: JSON.stringify(payloadObj)
  });
  if (!res.ok) {
    throw new Error(`Supabase ${method} ${res.status}: ${await res.text()}`);
  }
  return await res.json().catch(() => []);
}

function parseAirbnbIcalEventsVps(icalText) {
  if (!icalText || !icalText.includes('BEGIN:VCALENDAR')) return [];
  const unfolded = icalText.replace(/\r?\n[ \t]/g, '');
  const blocks = unfolded.split('BEGIN:VEVENT').slice(1);
  const fmt = d => (d && d.length >= 8) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : null;

  return blocks.map(ev => {
    const startRaw = ev.match(/DTSTART[^:]*:(\d{8})/)?.[1];
    const endRaw = ev.match(/DTEND[^:]*:(\d{8})/)?.[1];
    const summary = ev.match(/SUMMARY:([^\r\n]+)/)?.[1]?.trim() || 'Reserved';
    const uid = ev.match(/UID:([^\r\n]+)/)?.[1]?.trim() || '';
    const checkIn = fmt(startRaw);
    const checkOut = fmt(endRaw);
    const codeMatch = ev.match(/\b(HM[A-Z0-9]{8,12})\b/);
    const confirmationCode = codeMatch ? codeMatch[1] : null;
    const phoneMatch = ev.match(/Phone Number[^:]*:\s*(\d{4})/i);
    const phoneEnd = phoneMatch ? phoneMatch[1] : null;
    const sLow = summary.toLowerCase();
    const isBlocked = sLow.includes('not available') || sLow.includes('unavailable') || sLow.includes('blocked') || (!confirmationCode && sLow === 'reserved');
    return { checkIn, checkOut, summary, uid, confirmationCode, phoneEnd, isBlocked };
  }).filter(e => e.checkIn && e.checkOut && e.uid);
}

let _isRunningAirbnbIcalBg = false;
async function runAirbnbIcalBackgroundSync() {
  if (_isRunningAirbnbIcalBg || !SUPABASE_URL || !SUPABASE_KEY) return { ok: false, skipped: true };
  _isRunningAirbnbIcalBg = true;
  const stats = { roomsScanned: 0, created: 0, phoneEnriched: 0, cancelled: 0, errors: [] };
  try {
    const hotelToday = getHotelISTParts().dateStr;
    const [rooms, activeBookings] = await Promise.all([
      fetchSupabaseJson('rooms?select=room_id,unit_no,nickname,airbnb_ical_url&airbnb_ical_url=not.is.null').catch(() => []),
      fetchSupabaseJson('guest_register?select=booking_id,room_id,guest_name,phone,check_in,check_out,check_in_time,total_amount,booking_mode,is_cancelled,ical_uid,airbnb_confirmation_code,booked_by,synced_from_ical,notes&is_cancelled=neq.true&order=check_in.desc&limit=500').catch(() => [])
    ]);
    if (!Array.isArray(rooms) || rooms.length === 0) return { ok: true, ...stats };

    for (const room of rooms) {
      const icalUrl = String(room.airbnb_ical_url || '').trim();
      if (!icalUrl.startsWith('http')) continue;
      stats.roomsScanned++;
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 12000);
        const resp = await fetch(icalUrl, {
          signal: ctrl.signal,
          headers: { 'User-Agent': 'TUHH-Calendar-Sync/1.0', Accept: 'text/calendar,text/plain,*/*' }
        }).finally(() => clearTimeout(timer));
        if (!resp.ok) {
          stats.errors.push(`${room.room_id}: HTTP ${resp.status}`);
          continue;
        }
        const icalText = await resp.text();
        if (!icalText.includes('BEGIN:VCALENDAR')) continue;

        const events = parseAirbnbIcalEventsVps(icalText);
        const realEvents = events.filter(e => !e.isBlocked && e.confirmationCode);
        const roomBookings = (Array.isArray(activeBookings) ? activeBookings : []).filter(b =>
          b.room_id === room.room_id && !b.is_cancelled && !String(b.booking_id || '').startsWith('BLK_')
        );

        // 1. Upsert newly confirmed real Airbnb bookings / enrich missing masked last-4 phone
        for (const ev of realEvents) {
          if (ev.checkOut < hotelToday) continue;
          const byCode = roomBookings.find(b =>
            b.airbnb_confirmation_code === ev.confirmationCode || b.booking_id === `BK_ABNB_${ev.confirmationCode}`
          );
          if (byCode) {
            const patch = {};
            if (ev.phoneEnd && !byCode.phone) patch.phone = `+91 XXXXX ${ev.phoneEnd}`;
            if (!byCode.airbnb_confirmation_code) patch.airbnb_confirmation_code = ev.confirmationCode;
            if (!byCode.ical_uid && ev.uid) patch.ical_uid = ev.uid;
            if (Object.keys(patch).length > 0) {
              await mutateSupabaseJson(`guest_register?booking_id=eq.${encodeURIComponent(byCode.booking_id)}`, 'PATCH', patch).catch(() => {});
              if (patch.phone) stats.phoneEnriched++;
            }
            continue;
          }
          const overlap = roomBookings.some(b => b.check_in === ev.checkIn && b.check_out === ev.checkOut);
          if (overlap) continue;

          const newId = `BK_ABNB_${ev.confirmationCode}`;
          await mutateSupabaseJson('guest_register', 'POST', [{
            booking_id: newId,
            room_id: room.room_id,
            source_room_id: room.room_id,
            guest_name: `🏨 Airbnb (${ev.confirmationCode})`,
            check_in: ev.checkIn,
            check_out: ev.checkOut,
            check_in_time: '14:00',
            check_out_time: '11:00',
            checkout_confirmed: true,
            total_amount: 0,
            per_day_rate: 0,
            booking_mode: 'Online-Airbnb',
            payment_status: 'Pending CSV Payout',
            verification_status: 'verified',
            guests: null,
            ical_uid: ev.uid,
            airbnb_confirmation_code: ev.confirmationCode,
            phone: ev.phoneEnd ? `+91 XXXXX ${ev.phoneEnd}` : null,
            synced_from_ical: true,
            booked_by: 'VPS iCal Sync',
            notes: `Airbnb reservation auto-synced 24x7. Code: ${ev.confirmationCode}.`
          }]).then(() => { stats.created++; }).catch(() => {});
        }

        // 2. Auto-cancel upcoming un-checked-in Airbnb bookings removed from live iCal (Gmail Sync OR iCal Sync)
        const validCodes = new Set(realEvents.map(e => e.confirmationCode).filter(Boolean));
        const validUids = new Set(realEvents.map(e => e.uid).filter(Boolean));
        const goneBookings = roomBookings.filter(b => {
          if (!b.check_in || b.check_in < hotelToday) return false;
          if (b.check_in_time && b.check_in_time !== '14:00' && b.check_in <= hotelToday) return false;
          const isAirbnb = b.booking_mode === 'Online-Airbnb'
            && (String(b.booking_id || '').startsWith('BK_ABNB_') || String(b.booking_id || '').startsWith('BK_SYNC_') || !!b.airbnb_confirmation_code);
          if (!isAirbnb) return false;
          if (b.ical_uid && validUids.has(b.ical_uid)) return false;
          if (b.airbnb_confirmation_code && validCodes.has(b.airbnb_confirmation_code)) return false;
          if (realEvents.some(ev => ev.checkIn === b.checkIn && ev.checkOut === b.checkOut)) return false;
          return true;
        });

        for (const gone of goneBookings) {
          const nextNote = ((gone.notes || '').trim() + ` [Auto-cancelled 24x7: removed from Airbnb iCal on ${hotelToday}]`).trim();
          await mutateSupabaseJson(`guest_register?booking_id=eq.${encodeURIComponent(gone.booking_id)}`, 'PATCH', {
            is_cancelled: true,
            cancelled_at: new Date().toISOString(),
            cancellation_reason: 'Cancelled on Airbnb (removed from live iCal feed)',
            total_amount: 0,
            per_day_rate: 0,
            payment_status: 'Cancelled',
            notes: nextNote
          }).then(() => {
            stats.cancelled++;
            console.log(`🧹 [VPS iCal] Auto-cancelled ${gone.booking_id} (${gone.guest_name}, ${gone.room_id} ${gone.check_in}→${gone.check_out})`);
          }).catch(() => {});
        }
      } catch (roomErr) {
        stats.errors.push(`${room.room_id}: ${roomErr.message}`);
      }
    }
    if (stats.created > 0 || stats.cancelled > 0 || stats.phoneEnriched > 0) {
      console.log(`📅 [VPS iCal Sync] Scanned=${stats.roomsScanned} | Created=${stats.created} | Phones=${stats.phoneEnriched} | Cancelled=${stats.cancelled}`);
    }
    return { ok: true, ...stats };
  } finally {
    _isRunningAirbnbIcalBg = false;
  }
}

app.post('/api/airbnb-ical-sync', async (req, res) => {
  try {
    const out = await runAirbnbIcalBackgroundSync();
    res.json(out);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

function isValidDispatchBooking(b) {
  if (!b) return false;
  if (b.is_cancelled === true || b.is_cancelled === 'true') return false;
  const vst = String(b.verification_status || '').trim().toLowerCase();
  if (vst === 'rejected' || vst === 'pending' || vst === 'phone_verified') return false;
  if (/^cancel(l)?ed$/i.test((b.payment_status || '').trim())) return false;
  if (b.is_review_booking === true) return false;
  if (b.is_blocked === true || b.is_blocked === 'true') return false;
  const bid = String(b.booking_id || '');
  const gname = String(b.guest_name || '');
  const mode = String(b.booking_mode || '');
  const src = String(b.source || '');
  // Note: Only-blocked slots must always be treated as Khali/vacant for Desk Sheet & Investor updates
  if (
    bid.startsWith('BLK_') ||
    /blocked/i.test(mode) ||
    /blocked/i.test(src) ||
    /blocked|not\s*available/i.test(gname) ||
    gname.includes('🔒')
  ) {
    return false;
  }
  return true;
}

function resolveBotMapLink(room, roomId) {
  if (room && room.map_link) return room.map_link;
  const rid = `${roomId || ''} ${room?.nickname || ''} ${room?.property_name || ''}`.toUpperCase();
  if (rid.includes('VIL-102') || rid.includes('WHITE HOUSE') || rid.includes('ROYAL WHITE')) return 'https://maps.app.goo.gl/oHSaUjbBXr5Qaxc47';
  if (rid.includes('VIL-101') || rid.includes('GRAND VILLA') || rid.includes('KHARGAPUR')) return 'https://maps.app.goo.gl/aX1bimVPmSDapdk67';
  if (rid.includes('LUL-402') || rid.includes('CELEBRITY')) return 'https://maps.app.goo.gl/Sev89di4cKGBuR289';
  if (rid.includes('VIL-106') || rid.includes('VIL-107') || rid.includes('VIL-108') || rid.includes('LUL-101') || rid.includes('VELVET') || rid.includes('GREEN FOREST') || rid.includes('PINK PARADISE') || rid.includes('LUXE')) return 'https://maps.app.goo.gl/Fd3KmnT9PLYrRtTX9';
  if (rid.includes('VIL-103') || rid.includes('VIL-104') || rid.includes('VIL-105') || rid.includes('PINK HOUSE') || rid.includes('GREEN HOUSE') || rid.includes('YELLOW HOUSE')) return 'https://maps.app.goo.gl/hCYdm2zNrfsK7yN78';
  return 'https://maps.app.goo.gl/7ULuctS1cwQSUFdW7';
}

function normalizeGroupTargets(raw) {
  if (!raw || raw === 'disabled' || raw === 'off' || raw === false) return [];
  const arr = Array.isArray(raw) ? raw : String(raw).split(',');
  const out = [];
  const seen = new Set();
  for (const item of arr) {
    const t = String(item || '').trim();
    if (!t || t === 'disabled' || t === 'off' || t === 'false') continue;
    if (!seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  }
  return out;
}

function resolveBotInvestorGroups(room, roomId, cfg) {
  const map = { ...DEFAULT_INVESTOR_GROUPS_BOT, ...(cfg?.investor_groups || {}) };
  const nick = (room?.nickname || '').trim();
  const wgName = (room?.whatsapp_group_name || '').trim();
  const wgAlt = wgName.replace(/^UHHS\s*[—-]\s*/i, 'TUHH — ');

  if (map[roomId] === 'disabled' || map[roomId] === 'off' || map[roomId] === false || map[roomId] === '') {
    return [];
  }

  let rawTarget = map[roomId];
  if (!rawTarget || normalizeGroupTargets(rawTarget).length === 0) {
    rawTarget = map[nick] || map[wgName] || map[wgAlt];
  }
  if (!rawTarget || normalizeGroupTargets(rawTarget).length === 0) {
    for (const [k, gid] of Object.entries(map)) {
      if (k && ((nick && nick.toLowerCase().includes(k.toLowerCase())) || (roomId && roomId.toLowerCase() === k.toLowerCase()))) {
        rawTarget = gid;
        break;
      }
    }
  }
  return normalizeGroupTargets(rawTarget);
}

function resolveBotInvestorGroup(room, roomId, cfg) {
  return resolveBotInvestorGroups(room, roomId, cfg)[0] || null;
}

function resolveClusterContacts(roomId, room, cfg) {
  const rid = String(roomId || '').trim().toUpperCase();
  const nick = String(room?.nickname || room?.property_name || '').toLowerCase();
  const saved = cfg?.cluster_caretakers || {};
  const liveRoomPhone = String(room?.caretaker_phone || '').trim();
  const owners = [
    { name: 'Firoz', phone: saved.owner_firoz || '8299600709' },
    { name: 'Shahanshah', phone: saved.owner_shahanshah || '9450055554' }
  ];

  // 1. Vikalp Khand (10 Properties: Flat 402, GOM-101..502)
  if (rid.startsWith('GOM-') || rid === 'FLAT 402' || rid === 'FLAT402' || nick.includes('tehzeeb') || nick.includes('sukoon')) {
    return {
      clusterKey: 'vikalpkhand',
      clusterLabel: 'Vikalp Khand',
      caretakers: [
        { name: 'Shuaib', phone: saved.shuaib || '8957725081' },
        { name: 'Arman', phone: saved.arman || '8467080284' }
      ],
      owners
    };
  }

  // 2. White House (VIL-102 Royal White House)
  if (rid === 'VIL-102' || nick.includes('white house') || nick.includes('royal white')) {
    const staleKanchan = new Set(['9194109911', '7355323771']);
    const k1 = (saved.kanchan && !staleKanchan.has(saved.kanchan)) ? saved.kanchan : '7398004157';
    const k2 = (saved.kanchan_alt && !staleKanchan.has(saved.kanchan_alt)) ? saved.kanchan_alt : '7307298408';
    const kanchanDisplay = k1.includes('/') ? k1 : (k2 && !k1.includes(k2) ? `${k1} / ${k2}` : k1);
    return {
      clusterKey: 'whitehouse',
      clusterLabel: 'Royal White House',
      caretakers: [
        { name: 'Kanchan', phone: kanchanDisplay }
      ],
      owners
    };
  }

  // 3. Vishesh Khand (3 Villas: VIL-103,104,105) & Khargapur / Royal Villa (VIL-101 Gomti Grand Villa, VIL-110 Spacious Royal Villa)
  if (rid === 'VIL-101' || rid === 'VIL-103' || rid === 'VIL-104' || rid === 'VIL-105' || rid === 'VIL-110' ||
      nick.includes('pink house') || nick.includes('green house') || nick.includes('yellow house') || nick.includes('grand villa') || nick.includes('spacious royal')) {
    return {
      clusterKey: 'vishesh_khargapur',
      clusterLabel: 'Vishesh Khand & Khargapur',
      caretakers: [
        { name: 'Aniket', phone: saved.aniket || '9214246820' }
      ],
      owners
    };
  }

  // 4. Madhavkunj (4 Flats: LUL-101, VIL-106,107,108) & Celebrity Garden (LUL-402)
  if (rid === 'LUL-101' || rid === 'LUL-402' || rid === 'VIL-106' || rid === 'VIL-107' || rid === 'VIL-108' ||
      nick.includes('madhav') || nick.includes('celebrity') || nick.includes('luxe haven') ||
      nick.includes('velvet') || nick.includes('green forest') || nick.includes('pink paradise')) {
    return {
      clusterKey: 'madhavkunj_celebrity',
      clusterLabel: 'Madhavkunj & Celebrity Garden',
      caretakers: [
        { name: 'Sarvan', phone: saved.sarvan || '8858034382' }
      ],
      owners
    };
  }

  return {
    clusterKey: 'general_' + rid,
    clusterLabel: 'Property Support',
    caretakers: [
      { name: room?.caretaker_name || 'Caretaker', phone: liveRoomPhone || '8467080284' }
    ],
    owners
  };
}

function normalizePhoneDigits10(rawPhone) {
  const first = String(rawPhone || '').split(/[,/\n;|]+/)[0].trim();
  if (!first || /x/i.test(first)) return null;
  let d = first.replace(/\D/g, '');
  if (first.startsWith('00') && d.length > 11) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length < 10) return null;
  return d.length === 10 ? '91' + d : d;
}

function resolveBookingContactDigits(booking) {
  if (!booking) return null;
  const primary = normalizePhoneDigits10(booking.phone);
  if (primary) return primary;
  const altMatch = String(booking.notes || '').match(/\[ALT_PHONE:\s*([^\]]+)\]/i);
  if (altMatch && altMatch[1]) {
    const alt = normalizePhoneDigits10(altMatch[1]);
    if (alt) return alt;
  }
  return null;
}


function parseVehicleReply(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  if (/^(no vehicle|no car|koi gaadi nahi|gaadi nahi hai|car nahi hai|bike nahi|nahi hai gaadi)\b/i.test(raw)) {
    return { hasVehicle: false, vehicleName: '', vehicleNumber: '' };
  }
  const plateRe = /\b([A-Z]{2})[\s-]?(\d{1,2})[\s-]?([A-Z]{1,3})[\s-]?(\d{4})\b/i;
  const m = raw.match(plateRe);
  if (!m) return null;
  const plate = `${m[1].toUpperCase()}${m[2]}${m[3].toUpperCase()}${m[4]}`;
  let model = raw.replace(m[0], ' ').replace(/^(car|vehicle|gaadi|gadi|bike|model|number|no\.?|registration|reg\.?)\s*[:\-]?\s*/i, '')
    .replace(/[\-:|,]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (model.length > 40 || /^(hai|hai ji|ji|please|parking)$/i.test(model)) model = '';
  return { hasVehicle: true, vehicleName: model, vehicleNumber: plate };
}

async function saveVehicleReplyToCrm(phone10, text, bookingIdsHint = []) {
  const parsed = parseVehicleReply(text);
  if (!parsed) return null;
  const today = getISTParts().dateStr;
  let rows = [];
  if (Array.isArray(bookingIdsHint) && bookingIdsHint.length) {
    const ids = bookingIdsHint.map(id => `"${String(id).replace(/"/g, '')}"`).join(',');
    rows = await fetchSupabaseJson(`guest_register?select=booking_id,guest_name,phone,check_in,check_out,is_cancelled,vehicle_number&booking_id=in.(${encodeURIComponent(ids)})`).catch(() => []);
  }
  if (!rows.length) {
    const active = await fetchSupabaseJson(`guest_register?select=booking_id,guest_name,phone,check_in,check_out,is_cancelled,vehicle_number&check_in=lte.${today}&check_out=gt.${today}&limit=200`).catch(() => []);
    rows = (active || []).filter(b => resolveBookingContactDigits(b) === phone10);
  }
  rows = (rows || []).filter(b => b && b.is_cancelled !== true);
  if (!rows.length) return null;
  const savedIds = [];
  for (const b of rows) {
    await mutateSupabaseJson(`guest_register?booking_id=eq.${encodeURIComponent(b.booking_id)}`, 'PATCH', {
      has_vehicle: parsed.hasVehicle,
      vehicle_name: parsed.vehicleName || null,
      vehicle_number: parsed.vehicleNumber || null
    });
    savedIds.push(b.booking_id);
  }
  // Mark asked so parking prompt never repeats for these bookings
  updateDailyLedger(l => {
    if (!Array.isArray(l._askedVehicleIds)) l._askedVehicleIds = [];
    savedIds.forEach(id => { if (!l._askedVehicleIds.includes(id)) l._askedVehicleIds.push(id); });
    if (Array.isArray(l._pendingVehicleQueue)) l._pendingVehicleQueue = l._pendingVehicleQueue.filter(x => x && !savedIds.includes(x.booking_id));
  });
  console.log(`🚗 [Vehicle CRM Save] ${savedIds.length} booking(s) updated, hasVehicle=${parsed.hasVehicle}`);
  return { ...parsed, bookingIds: savedIds };
}

function buildVehicleRequestMessage(guestName, propList) {
  const gName = (guestName || 'Guest').trim();
  const prop = (propList || 'Stay').trim();
  return sanitizeGuestReplyText(
`Parking Arrangement - The Unique Haven Homes

Namaste ${gName} ji,
Aapke ${prop} stay par parking arrange karne ke liye agar aap car/bike se aa rahe hain toh kripya apni gaadi ka model aur registration number isi message par reply kar dein (jaise: Swift Dzire - UP32 XX 1234).

Agar koi gaadi nahi hai toh "No Vehicle" reply kar dein. Dhanyavaad.
The Unique Haven Homes`
  );
}

async function build6PmVehiclePlan(targetDate, cfg) {
  const ist = getHotelISTParts();
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(targetDate || '')) ? String(targetDate) : ist.dateStr;
  // Check-in Date ONLY (never repeat daily for multi-day stays)
  const [activeRaw, roomsRaw] = await Promise.all([
    fetchSupabaseJson(`guest_register?select=*&check_in=eq.${dateStr}&check_out=gt.${dateStr}`),
    fetchSupabaseJson(`rooms?select=room_id,unit_no,nickname,property_name,caretaker_name,caretaker_phone`)
  ]);
  const roomMap = {};
  (roomsRaw || []).forEach(r => { roomMap[r.room_id] = r; });

  const ledger = loadDailyLedger();
  const sentTodayPhones = new Set(ledger[dateStr]?.vehicles || []);
  const askedLifetimeIds = new Set(ledger._askedVehicleIds || []);

  const byPhone = new Map();
  for (const b of (activeRaw || [])) {
    if (!isValidDispatchBooking(b)) continue;
    if (String(b.check_in || '').slice(0, 10) !== dateStr) continue;
    const digits = resolveBookingContactDigits(b);
    if (!digits) continue;
    const room = roomMap[b.room_id] || {};
    const propName = buildDailyPropDisplay(room, b.room_id);
    const hasVehAlready = !!(b.vehicle_number && String(b.vehicle_number).trim());
    // Send ONLY on Check-in Date unless already sent for this booking/phone or vehicle already recorded in CRM
    const alreadyAsked = sentTodayPhones.has(digits) || askedLifetimeIds.has(b.booking_id) || hasVehAlready;

    if (!byPhone.has(digits)) {
      byPhone.set(digits, {
        phone: digits,
        guest_name: (b.guest_name || 'Guest').trim(),
        booking_ids: [b.booking_id],
        properties: [propName],
        alreadySent: alreadyAsked,
        hasVehicleAlready: hasVehAlready
      });
    } else {
      const cur = byPhone.get(digits);
      cur.booking_ids.push(b.booking_id);
      if (!cur.properties.includes(propName)) cur.properties.push(propName);
      if (!alreadyAsked) cur.alreadySent = false;
    }
  }

  const items = Array.from(byPhone.values()).map(entry => {
    const propList = entry.properties.join(' & ');
    const message = buildVehicleRequestMessage(entry.guest_name, propList);
    return { ...entry, property: propList, message };
  });

  return { dateStr, dateLabel: fmtShortDate(dateStr), items };
}

async function build7PmGuestContactsPlan(targetDate, cfg) {
  const ist = getHotelISTParts();
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(targetDate || '')) ? String(targetDate) : ist.dateStr;
  // Check-in Date ONLY (never repeat daily for multi-day stays)
  const [activeRaw, roomsRaw] = await Promise.all([
    fetchSupabaseJson(`guest_register?select=*&check_in=eq.${dateStr}&check_out=gt.${dateStr}`),
    fetchSupabaseJson(`rooms?select=room_id,unit_no,nickname,property_name,caretaker_name,caretaker_phone`)
  ]);
  const roomMap = {};
  (roomsRaw || []).forEach(r => { roomMap[r.room_id] = r; });

  const ledger = loadDailyLedger();
  const sentTodayKeys = new Set(ledger[dateStr]?.guestContacts7pm || []);
  const sentLifetimeContactIds = new Set(ledger._sentGuestContactsIds || []);

  // Group by phone + clusterKey so guests with multiple flats in same cluster receive 1 clean combined message
  const grouped = new Map();
  for (const b of (activeRaw || [])) {
    if (!isValidDispatchBooking(b)) continue;
    if (String(b.check_in || '').slice(0, 10) !== dateStr) continue;
    const digits = resolveBookingContactDigits(b);
    if (!digits) continue;
    const room = roomMap[b.room_id] || {};
    const cluster = resolveClusterContacts(b.room_id, room, cfg);
    const propName = buildDailyPropDisplay(room, b.room_id);
    const key = `${digits}::${cluster.clusterKey}`;
    const bookingAlreadySent = sentTodayKeys.has(key) || sentTodayKeys.has(b.booking_id) || sentLifetimeContactIds.has(b.booking_id);

    if (!grouped.has(key)) {
      grouped.set(key, {
        key,
        phone: digits,
        guest_name: (b.guest_name || 'Guest').trim(),
        cluster,
        booking_ids: [b.booking_id],
        properties: [propName],
        alreadySent: bookingAlreadySent
      });
    } else {
      const cur = grouped.get(key);
      cur.booking_ids.push(b.booking_id);
      if (!cur.properties.includes(propName)) cur.properties.push(propName);
      if (!bookingAlreadySent) cur.alreadySent = false;
    }
  }

  const items = Array.from(grouped.values()).map(entry => {
    const propList = entry.properties.join(' & ');
    const ctLabel = entry.cluster.caretakers.length > 1 ? 'Caretakers' : 'Caretaker';
    const ctLines = entry.cluster.caretakers.map(c => `- ${c.name}: ${c.phone}`).join('\n');
    const ownLines = entry.cluster.owners.map(o => `- ${o.name}: ${o.phone}`).join('\n');
    const message =
`Namaste ${entry.guest_name} ji,
${propList} me aapka swagat hai.

Stay ke dauran kisi bhi help ke liye in numbers par contact kar sakte hain:

${ctLabel}:
${ctLines}

Owners:
${ownLines}

Koi bhi zaroorat ho toh message kar dijiyega.
The Unique Haven Homes`;
    return {
      key: entry.key,
      phone: entry.phone,
      guest_name: entry.guest_name,
      booking_ids: entry.booking_ids,
      property: propList,
      clusterLabel: entry.cluster.clusterLabel,
      alreadySent: entry.alreadySent,
      message
    };
  });

  return { dateStr, dateLabel: fmtShortDate(dateStr), items };
}

let _isRunning6PmVehicle = false;
async function runDaily6PmVehicleDispatch({ force = false, triggerSource = 'auto_6pm_ist' } = {}) {
  if (_isRunning6PmVehicle) return { ok: false, reason: 'already_running' };
  if (connectionStatus !== 'connected' || !sock) return { ok: false, reason: 'whatsapp_disconnected' };
  const cfg = loadPersistentConfig() || {};
  if (!force && cfg.auto_send_enabled === false) return { ok: false, reason: 'master_automation_paused' };
  if (!force && cfg.send_daily_6pm_vehicle === false) return { ok: false, reason: 'daily_6pm_vehicle_disabled' };

  _isRunning6PmVehicle = true;
  let sentCount = 0, skippedCount = 0;
  const errors = [];
  try {
    const plan = await build6PmVehiclePlan(null, cfg);
    const ledger = loadDailyLedger();
    if (!ledger[plan.dateStr]) ledger[plan.dateStr] = { guests: [], investors: [], investorStatus: {}, vehicles: [], guestContacts7pm: [] };
    if (!Array.isArray(ledger[plan.dateStr].vehicles)) ledger[plan.dateStr].vehicles = [];
    if (!Array.isArray(ledger._askedVehicleIds)) ledger._askedVehicleIds = [];

    for (const item of plan.items) {
      if (!force && item.alreadySent) { skippedCount++; continue; }
      try {
        const cleanMsg = sanitizeGuestReplyText(item.message) || item.message;
        const stayGrp = findActiveStayGroupForBookingOrPhone(item.booking_ids, item.phone);
        const destJid = stayGrp?.groupId || formatJid(item.phone);
        const isGrpDest = Boolean(stayGrp?.groupId);
        const sent = await sock.sendMessage(destJid, { text: cleanMsg });
        rememberSentMessage(sent);
        if (!ledger[plan.dateStr].vehicles.includes(item.phone)) ledger[plan.dateStr].vehicles.push(item.phone);
        item.booking_ids.forEach(bid => {
          if (!ledger._askedVehicleIds.includes(bid)) ledger._askedVehicleIds.push(bid);
        });
        if (ledger._askedVehicleIds.length > 500) ledger._askedVehicleIds = ledger._askedVehicleIds.slice(-500);
        saveDailyLedger(ledger);
        recordAuditLog({
          id: sent?.key?.id,
          to: isGrpDest ? stayGrp.groupId : item.phone,
          isGroup: isGrpDest,
          text: item.message,
          type: 'daily_6pm_vehicle',
          bookingId: item.booking_ids[0],
          guestName: item.guest_name,
          propertyName: item.property,
          status: 'sent',
          gateway: isGrpDest ? 'Stay Group · Car Registration (+91 9194109911)' : '2:00 PM Vehicle Collection (+91 9194109911)'
        });
        if (!isGrpDest) appendOutgoingToChatStore(item.phone, item.guest_name, sent?.key?.id, item.message);
        sentCount++;
        await humanPaceDelay(2000, 4200);
      } catch (err) {
        errors.push(`${item.guest_name}: ${err.message}`);
      }
    }
    return { ok: true, dateStr: plan.dateStr, triggerSource, sentCount, skippedCount, errors };
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    _isRunning6PmVehicle = false;
  }
}

let _isRunning7PmGuestContacts = false;
async function runDaily7PmGuestDetailsDispatch({ force = false, triggerSource = 'auto_2pm_ist' } = {}) {
  if (_isRunning7PmGuestContacts) return { ok: false, reason: 'already_running' };
  if (connectionStatus !== 'connected' || !sock) return { ok: false, reason: 'whatsapp_disconnected' };
  const cfg = loadPersistentConfig() || {};
  if (!force && cfg.auto_send_enabled === false) return { ok: false, reason: 'master_automation_paused' };
  if (!force && cfg.send_daily_7pm_guest_details === false) return { ok: false, reason: 'daily_7pm_guest_details_disabled' };

  _isRunning7PmGuestContacts = true;
  let sentCount = 0, skippedCount = 0;
  const errors = [];
  try {
    const plan = await build7PmGuestContactsPlan(null, cfg);
    const ledger = loadDailyLedger();
    if (!ledger[plan.dateStr]) ledger[plan.dateStr] = { guests: [], investors: [], investorStatus: {}, vehicles: [], guestContacts7pm: [] };
    if (!Array.isArray(ledger[plan.dateStr].guestContacts7pm)) ledger[plan.dateStr].guestContacts7pm = [];
    if (!Array.isArray(ledger._sentGuestContactsIds)) ledger._sentGuestContactsIds = [];

    for (const item of plan.items) {
      if (!force && item.alreadySent) { skippedCount++; continue; }
      const stayGrp = findActiveStayGroupForBookingOrPhone(item.booking_ids, item.phone);
      // If a Stay Support Group already introduced Caretakers & Owners with Wi-Fi details, skip redundant DM on auto ticks
      if (!force && stayGrp?.groupId && stayGrp?.rec?.welcomeMsgId) {
        if (!ledger[plan.dateStr].guestContacts7pm.includes(item.key)) ledger[plan.dateStr].guestContacts7pm.push(item.key);
        item.booking_ids.forEach(bid => {
          if (!ledger[plan.dateStr].guestContacts7pm.includes(bid)) ledger[plan.dateStr].guestContacts7pm.push(bid);
          if (!ledger._sentGuestContactsIds.includes(bid)) ledger._sentGuestContactsIds.push(bid);
        });
        saveDailyLedger(ledger);
        skippedCount++;
        continue;
      }
      try {
        const cleanMsg = sanitizeGuestReplyText(item.message) || item.message;
        const isGrpDest = Boolean(stayGrp?.groupId);
        const destJid = stayGrp?.groupId || formatJid(item.phone);
        const sent = await sock.sendMessage(destJid, { text: cleanMsg });
        rememberSentMessage(sent);
        if (!ledger[plan.dateStr].guestContacts7pm.includes(item.key)) ledger[plan.dateStr].guestContacts7pm.push(item.key);
        item.booking_ids.forEach(bid => {
          if (!ledger[plan.dateStr].guestContacts7pm.includes(bid)) ledger[plan.dateStr].guestContacts7pm.push(bid);
          if (!ledger._sentGuestContactsIds.includes(bid)) ledger._sentGuestContactsIds.push(bid);
        });
        if (ledger._sentGuestContactsIds.length > 500) ledger._sentGuestContactsIds = ledger._sentGuestContactsIds.slice(-500);
        saveDailyLedger(ledger);
        recordAuditLog({
          id: sent?.key?.id,
          to: isGrpDest ? stayGrp.groupId : item.phone,
          isGroup: isGrpDest,
          text: item.message,
          type: 'daily_7pm_guest_details',
          bookingId: item.booking_ids[0],
          guestName: item.guest_name,
          propertyName: item.property,
          status: 'sent',
          gateway: isGrpDest ? 'Stay Group · Guest Contacts (+91 9194109911)' : '2:00 PM Guest Contacts (+91 9194109911)'
        });
        if (!isGrpDest) appendOutgoingToChatStore(item.phone, item.guest_name, sent?.key?.id, item.message);
        sentCount++;
        await humanPaceDelay(2000, 4200);
      } catch (err) {
        errors.push(`${item.guest_name}: ${err.message}`);
      }
    }
    return { ok: true, dateStr: plan.dateStr, triggerSource, sentCount, skippedCount, errors };
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    _isRunning7PmGuestContacts = false;
  }
}

function buildDailyPropDisplay(room, roomId) {
  const propName = (room?.nickname || room?.property_name || roomId || 'Property').trim();
  const unitNo = (room?.unit_no || '').trim();
  if (!unitNo || propName.toLowerCase().includes(unitNo.toLowerCase())) {
    return propName;
  }
  return `${propName} (${unitNo})`;
}

async function buildInvestorDispatchPlan(targetDate, cfg) {
  const ist = getHotelISTParts();
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(targetDate || '')) ? String(targetDate) : ist.dateStr;
  const dateLabel = fmtShortDate(dateStr);

  const [todayActiveRaw, roomsRaw, groupData, maintTodayRaw] = await Promise.all([
    fetchSupabaseJson(`guest_register?select=*&check_in=lte.${dateStr}&check_out=gt.${dateStr}`),
    fetchSupabaseJson(`rooms?select=room_id,unit_no,nickname,property_name,caretaker_name,caretaker_phone,map_link,whatsapp_group_name&order=room_id`),
    (connectionStatus === 'connected' && sock) ? Promise.race([sock.groupFetchAllParticipating(), new Promise(r=>setTimeout(()=>r({}),8000))]).catch(() => ({})) : Promise.resolve({}),
    fetchSupabaseJson(`maintenance_log?select=room_id,issue_type,description,status,reported_date&or=(reported_date.eq.${dateStr},status.neq.Resolved)`).catch(() => [])
  ]);
  const maintByRoom = new Map();
  for (const m of (Array.isArray(maintTodayRaw) ? maintTodayRaw : [])) {
    if (!m?.room_id || m.status === 'Verified') continue;
    if (!maintByRoom.has(m.room_id)) maintByRoom.set(m.room_id, []);
    maintByRoom.get(m.room_id).push(m);
  }

  const roomMap = {};
  (roomsRaw || []).forEach(r => { roomMap[r.room_id] = r; });
  const groupSubjectById = {};
  Object.values(groupData || {}).forEach(g => { if (g && g.id) groupSubjectById[g.id] = g.subject || g.id; });
  const joinedGroupIds = new Set(Object.keys(groupData || {}));

  const activeToday = (todayActiveRaw || []).filter(b => isValidDispatchBooking(b) && b.show_to_investor !== false);
  const bksByRoom = new Map();
  for (const b of activeToday) {
    if (!bksByRoom.has(b.room_id)) bksByRoom.set(b.room_id, []);
    bksByRoom.get(b.room_id).push(b);
  }

  const ledger = loadDailyLedger();
  const dayLedger = ledger[dateStr] || { guests: [], investors: [], investorStatus: {} };
  const sentToday = new Set(dayLedger.investors || []);
  const investorStatus = dayLedger.investorStatus || {};

  const items = [];
  const unmappedBookings = [];

  for (const room of (roomsRaw || [])) {
    const rid = room.room_id;
    const roomBks = bksByRoom.get(rid) || [];
    const allTargets = resolveBotInvestorGroups(room, rid, cfg);
    const joinedTargets = joinedGroupIds.size ? allTargets.filter(gid => joinedGroupIds.has(gid)) : allTargets;
    const propDisplay = buildDailyPropDisplay(room, rid);

    if (!joinedTargets.length) {
      for (const b of roomBks) {
        unmappedBookings.push({
          booking_id: b.booking_id,
          room_id: rid,
          property: propDisplay,
          guest_name: (b.guest_name || 'Guest').trim(),
          check_in: b.check_in,
          check_out: b.check_out,
          total_amount: Number(b.total_amount || 0),
          reason: allTargets.length ? 'bot_not_in_group' : 'no_group_mapped'
        });
      }
      continue;
    }

    if (roomBks.length > 0) {
      for (const b of roomBks) {
        const guestName = (b.guest_name || 'Guest').trim();
        const nights = (b.check_in && b.check_out)
          ? Math.max(1, Math.round((new Date(b.check_out) - new Date(b.check_in)) / 86400000))
          : 1;
        const amtNum = Number(b.total_amount || 0);
        const amt = amtNum.toLocaleString('en-IN');
        const pinkPartInv = (String(rid || '').toUpperCase() === 'VIL-103') ? extractPinkSplitPart(b) : null;
        const bookingPropDisplay = pinkPartInv ? `${room?.nickname || 'The Pink House'} — ${pinkPartInv}` : propDisplay;
        const hasShiftOrigin = !!(b.source_room_id && String(b.source_room_id).trim() && String(b.source_room_id).trim() !== rid);
        const srcRoomObj = hasShiftOrigin ? (roomMap[b.source_room_id] || {}) : null;
        const srcRoomDisplay = hasShiftOrigin ? buildDailyPropDisplay(srcRoomObj, b.source_room_id) : '';
        const shiftNoteLine = hasShiftOrigin
          ? `\n🔄 *Shift Note:* Online booking ${srcRoomDisplay} par thi — stay aur 13 Dec ka revenue yahan (${bookingPropDisplay}) shift hua hai`
          : '';
        const roomMaintList = maintByRoom.get(rid) || [];
        const maintNoteLine = roomMaintList.length
          ? `\n🔧 *Maintenance Update:* ${roomMaintList.slice(0, 2).map(m => `${m.issue_type || 'Issue'} (${m.reported_date || dateStr}): ${m.description || ''}`).join(' | ')}`
          : '';

        const message =
`📌 *Booking Update (${dateLabel})*
🏠 *Property:* ${bookingPropDisplay}
👤 *Guest Name:* ${guestName}
📅 *Check-in Date:* ${fmtShortDate(b.check_in)}
📅 *Check-out Date:* ${fmtShortDate(b.check_out)} (${nights}N)
💰 *Total Booking Amount:* ₹${amt}${shiftNoteLine}${maintNoteLine}

_The Unique Haven Homes_`;

        const statusKey = `booked:${b.booking_id}`;
        for (const targetGroup of joinedTargets) {
          const invKey = `${rid}_${b.booking_id}_${targetGroup}`;
          const legacyKey = `${rid}_${b.booking_id}`;
          const stateMapKey = `${rid}_${targetGroup}`;
          const prevState = investorStatus[stateMapKey] || '';
          const upgradedFromKhali = prevState === 'khali';
          const alreadySentBooked = (
            prevState === statusKey ||
            (typeof prevState === 'string' && prevState.startsWith('booked:') && prevState.slice(7).split(',').includes(String(b.booking_id))) ||
            sentToday.has(invKey) ||
            (joinedTargets.length === 1 && sentToday.has(legacyKey))
          );
          const alreadySent = !upgradedFromKhali && alreadySentBooked;

          items.push({
            invKey,
            statusKey,
            stateMapKey,
            isKhali: false,
            upgradedFromKhali,
            booking_id: b.booking_id,
            room_id: rid,
            property: propDisplay,
            guest_name: guestName,
            check_in: b.check_in,
            check_out: b.check_out,
            nights,
            total_amount: amtNum,
            isZeroAmount: amtNum <= 0,
            booking_mode: b.booking_mode || 'Offline',
            targetGroup,
            groupSubject: groupSubjectById[targetGroup] || targetGroup,
            alreadySent,
            message
          });
        }
      }
    } else {
      // Property is NOT booked for dateStr -> Khali message
      const shiftedOutBookings = activeToday.filter(
        sb => sb.source_room_id && String(sb.source_room_id).trim() === rid && String(sb.room_id || '').trim() !== rid
      );
      let khaliNote = 'Khali (Abhi tak khali hai — Aaj koi booking nahi aayi / Vacant)';
      if (shiftedOutBookings.length > 0) {
        const destLabels = shiftedOutBookings.map(sb => {
          const dRoom = roomMap[sb.room_id] || {};
          return buildDailyPropDisplay(dRoom, sb.room_id);
        });
        khaliNote = `Khali (Abhi tak khali hai — Yahan ki booking ${destLabels.join(' & ')} shift hui hai, aaj yahan koi stay/revenue nahi hai)`;
      } else if (rid === 'GOM-502' && (bksByRoom.get('Flat 402')?.length > 0)) {
        khaliNote = 'Khali (Abhi tak koi alag booking nahi — Same flat occupied via The Tehzeeb Nest)';
      } else if (rid === 'Flat 402' && (bksByRoom.get('GOM-502')?.length > 0)) {
        khaliNote = 'Khali (Abhi tak koi alag booking nahi — Same flat occupied via Sukoon Stay)';
      }

      const roomMaintList = maintByRoom.get(rid) || [];
      const maintNoteLine = roomMaintList.length
        ? `\n🔧 *Maintenance Issue (${dateLabel}):* ${roomMaintList.slice(0, 2).map(m => `${m.issue_type || 'Maintenance'} (${m.reported_date || dateStr}): ${m.description || ''}`).join(' | ')}`
        : '';

      const message =
`📌 *Booking Update (${dateLabel})*
🏠 *Property:* ${propDisplay}
📌 *Status:* ${khaliNote}${maintNoteLine}

_The Unique Haven Homes_`;

      const shiftTag = shiftedOutBookings.length > 0
        ? `khali_shifted:${shiftedOutBookings.map(x => x.booking_id).join(',')}`
        : 'khali';
      const statusKey = shiftTag;
      for (const targetGroup of joinedTargets) {
        const invKey = `${rid}_${shiftedOutBookings.length > 0 ? 'KHALI_SHIFTED' : 'KHALI'}_${dateStr}_${targetGroup}`;
        const stateMapKey = `${rid}_${targetGroup}`;
        const prevState = investorStatus[stateMapKey] || '';
        const needsShiftNotify = shiftedOutBookings.length > 0 && prevState !== shiftTag;
        const alreadySent = !needsShiftNotify && (!!prevState || sentToday.has(invKey));

        items.push({
          invKey,
          statusKey,
          stateMapKey,
          isKhali: true,
          upgradedFromKhali: false,
          booking_id: `KHALI_${rid}_${dateStr}`,
          room_id: rid,
          property: propDisplay,
          guest_name: 'Khali / Vacant',
          check_in: dateStr,
          check_out: dateStr,
          nights: 0,
          total_amount: 0,
          isZeroAmount: false,
          booking_mode: 'Vacant',
          targetGroup,
          groupSubject: groupSubjectById[targetGroup] || targetGroup,
          alreadySent,
          message
        });
      }
    }
  }

  // Sort: Pending updates first (upgraded Khali->Booked first, then Booked, then Khali), Already Sent last
  items.sort((a, b) => {
    if (a.alreadySent !== b.alreadySent) return a.alreadySent ? 1 : -1;
    if (a.upgradedFromKhali !== b.upgradedFromKhali) return a.upgradedFromKhali ? -1 : 1;
    if (a.isKhali !== b.isKhali) return a.isKhali ? 1 : -1;
    return String(a.property).localeCompare(String(b.property));
  });

  return {
    dateStr,
    dateLabel,
    items,
    unmappedBookings,
    totalRooms: (roomsRaw || []).length,
    totalActive: activeToday.length,
    totalBooked: items.filter(x => !x.isKhali).length,
    totalKhali: items.filter(x => x.isKhali).length,
    totalPending: items.filter(x => !x.alreadySent && !x.isZeroAmount).length
  };
}

let _isRunningDaily1Pm = false;

async function runDaily1PmDispatch({ force = false, triggerSource = 'auto_1pm', investorsOnly = false, guestsOnly = false } = {}) {
  if (_isRunningDaily1Pm) {
    return { ok: false, reason: 'already_running' };
  }
  if (connectionStatus !== 'connected' || !sock) {
    return { ok: false, reason: 'whatsapp_disconnected' };
  }

  const cfg = loadPersistentConfig() || {};
  if (!force && cfg.auto_send_enabled === false) {
    return { ok: false, reason: 'master_automation_paused' };
  }

  _isRunningDaily1Pm = true;
  const ist = getISTParts();
  const hotelIst = getHotelISTParts();
  const today = hotelIst.dateStr;
  const ledger = loadDailyLedger();
  if (!ledger[today]) {
    ledger[today] = { guests: [], investors: [], reminded1230: false };
  }

  const summary = {
    ok: true,
    date: today,
    triggerSource,
    guestsSent: 0,
    guestsSkipped: 0,
    investorsSent: 0,
    investorsSkipped: 0,
    errors: []
  };

  try {
    const [todayActiveRaw, roomsRaw, groupData] = await Promise.all([
      fetchSupabaseJson(`guest_register?select=*&check_in=lte.${today}&check_out=gt.${today}`),
      fetchSupabaseJson(`rooms?select=room_id,unit_no,nickname,property_name,caretaker_name,caretaker_phone,map_link,whatsapp_group_name`),
      sock.groupFetchAllParticipating().catch(() => ({}))
    ]);

    const roomMap = {};
    (roomsRaw || []).forEach(r => { roomMap[r.room_id] = r; });
    const joinedGroupIds = new Set(Object.keys(groupData || {}));

    const activeToday = (todayActiveRaw || []).filter(isValidDispatchBooking);
    const arrivalsToday = activeToday.filter(b => String(b.check_in || '').slice(0, 10) === today);

    // ─── PART A: 1:00 PM SHORT CHECK-IN MESSAGE (CARETAKER + MAPS) — CHECK-IN DAY ONLY ───
    const sendGuestsEnabled = !investorsOnly && (force || cfg.send_daily_1pm_checkin === true);
    if (sendGuestsEnabled) {
      if (!Array.isArray(ledger._sentGuestCheckinIds)) ledger._sentGuestCheckinIds = [];
      for (const b of arrivalsToday) {
        if (!force && (ledger[today].guests.includes(b.booking_id) || ledger._sentGuestCheckinIds.includes(b.booking_id))) {
          summary.guestsSkipped++;
          continue;
        }
        const rawPhone = String(b.phone || '').trim();
        if (!rawPhone || /x/i.test(rawPhone)) {
          summary.guestsSkipped++;
          continue;
        }
        const digits = rawPhone.replace(/\D/g, '');
        if (digits.length < 10) {
          summary.guestsSkipped++;
          continue;
        }

        const room = roomMap[b.room_id] || {};
        const propName = room.nickname || room.property_name || b.room_id || 'TUHH Homestay';
        const unitLabel = room.unit_no ? ` (${room.unit_no})` : '';
        const careName = (room.caretaker_name && room.caretaker_name !== 'Pending') ? room.caretaker_name : 'Arman & Shuaib';
        const carePhone = (room.caretaker_phone && room.caretaker_phone.trim()) ? room.caretaker_phone.trim() : '8467080284 / 8957725081';
        const mapLink = resolveBotMapLink(room, b.room_id);
        const guestName = (b.guest_name || 'Guest').trim();

        const shortGuestMsg =
`Namaste ${guestName} ji,
${propName}${unitLabel} me aapka swagat hai. Aaj aapka check-in 2:00 PM se hai.

Google Maps: ${mapLink}
Caretaker: ${careName} (${carePhone})
Support: 9450055554 / 8299600709

Koi bhi help chahiye ho toh message kar dijiyega.
The Unique Haven Homes`;

        try {
          const cleanShortMsg = sanitizeGuestReplyText(shortGuestMsg) || shortGuestMsg;
          const stayGrp = findActiveStayGroupForBookingOrPhone([b.booking_id], digits, b.check_in);
          const isGrpDest = Boolean(stayGrp?.groupId);
          const jid = stayGrp?.groupId || formatJid(digits);
          const sent = await sock.sendMessage(jid, { text: cleanShortMsg });
          rememberSentMessage(sent);
          ledger[today].guests.push(b.booking_id);
          if (!ledger._sentGuestCheckinIds.includes(b.booking_id)) ledger._sentGuestCheckinIds.push(b.booking_id);
          if (ledger._sentGuestCheckinIds.length > 500) ledger._sentGuestCheckinIds = ledger._sentGuestCheckinIds.slice(-500);
          saveDailyLedger(ledger);
          recordAuditLog({
            id: sent?.key?.id,
            to: isGrpDest ? stayGrp.groupId : digits,
            isGroup: isGrpDest,
            text: shortGuestMsg,
            type: 'daily_1pm_guest_checkin',
            bookingId: b.booking_id,
            guestName,
            propertyName: propName,
            status: 'sent',
            gateway: isGrpDest ? 'Stay Group · Check-in Pass (+91 9194109911)' : 'Auto 1:00 PM Scheduler (+91 9194109911)'
          });
          summary.guestsSent++;
          await new Promise(r => setTimeout(r, 1200));
        } catch (err) {
          summary.errors.push(`Guest ${b.booking_id}: ${err.message}`);
        }
      }
    }

    // ─── PART B: INVESTOR / OWNER REPORT (STRICTLY WHEN send_investor_booking === true OR MANUAL APPROVAL) ───
    const sendInvestorsEnabled = !guestsOnly && (force || cfg.send_investor_booking === true);
    if (sendInvestorsEnabled) {
      const plan = await buildInvestorDispatchPlan(today, cfg);
      const requirePreview = (cfg.require_investor_preview !== false) && triggerSource !== 'manual_approved';
      const roundKey = ist.hour >= 23 ? 'previewNotified11pm' : 'previewNotified';

      if (requirePreview) {
        summary.investorsSkipped += plan.items.length;
        const unsentItems = plan.items.filter(x => !x.alreadySent);
        if (unsentItems.length > 0 && !ledger[today][roundKey] && !ledger[today].reminded11pmInvestor) {
          const phones = String(cfg.reminder_phones || '919454470872')
            .split(',')
            .map(s => s.replace(/\D/g, ''))
            .filter(s => s.length >= 10);
          const zeroCount = unsentItems.filter(x => x.isZeroAmount).length;
          const timeTag = '11:00 PM Night';
          const gwPublic = (cfg.gateway_url && !cfg.gateway_url.includes('localhost') && !cfg.gateway_url.includes('onrender.com') ? cfg.gateway_url : 'https://wa.uniquehavenhomesstay.com').replace(/\/+$/, '');
          const prevAlert =
`⏰ *TUHH Investor Report Reminder (${timeTag} — ${plan.dateLabel})*
Aaj ke *${unsentItems.length}* pending Investor/Owner updates review & share karne ke liye ready hain${zeroCount ? ` (${zeroCount} bookings me ₹0 amount check karein)` : ''}.
CRM me *"Send to Investors"* kholein ya preview dekhein:
🔗 ${gwPublic}/preview
*(Bina aapke approve kiye koi message send nahi hoga.)*`;
          for (const ph of phones) {
            try {
              const sent = await sock.sendMessage(formatJid(ph), { text: prevAlert });
              recordAuditLog({
                id: sent?.key?.id,
                to: ph,
                isGroup: false,
                text: prevAlert,
                type: 'investor_reminder_11pm',
                guestName: 'Admin 11:00 PM Investor Reminder',
                status: 'sent',
                gateway: 'Auto 11:00 PM Scheduler (+91 9194109911)'
              });
            } catch (e) {}
          }
          ledger[today][roundKey] = true;
          ledger[today].reminded11pmInvestor = true;
          saveDailyLedger(ledger);
        }
      } else {
        for (const item of plan.items) {
          if (!force && item.alreadySent) {
            summary.investorsSkipped++;
            continue;
          }
          try {
            const sent = await Promise.race([sock.sendMessage(item.targetGroup, { text: item.message }), new Promise((_,rej)=>setTimeout(()=>rej(new Error("investor_send_timeout_120s")),120000))]);
            rememberSentMessage(sent);
            if (!ledger[today].investors.includes(item.invKey)) ledger[today].investors.push(item.invKey);
            if (!ledger[today].investorStatus) ledger[today].investorStatus = {};
            const stKey = item.stateMapKey || `${item.room_id}_${item.targetGroup}`;
            ledger[today].investorStatus[stKey] = item.statusKey || (item.isKhali ? 'khali' : `booked:${item.booking_id || ''}`);
            saveDailyLedger(ledger);
            recordAuditLog({
              id: sent?.key?.id,
              to: item.targetGroup,
              isGroup: true,
              text: item.message,
              type: 'new_booking_investor',
              bookingId: item.booking_id,
              guestName: `Investor (${item.property})`,
              propertyName: item.property,
              status: 'sent',
              gateway: 'Approved Per-Day Investor Update (+91 9194109911)'
            });
            summary.investorsSent++;
            await new Promise(r => setTimeout(r, 1200));
          } catch (err) {
            summary.errors.push(`Investor ${item.room_id} (${item.targetGroup}): ${err.message}`);
          }
        }
      }
    }
  } catch (err) {
    summary.ok = false;
    summary.errors.push(err.message);
    console.error('❌ [Daily 1 PM Dispatch Error]:', err);
  } finally {
    _isRunningDaily1Pm = false;
  }

  console.log('🕐 [Daily 1 PM Dispatch Summary]:', JSON.stringify(summary));
  return summary;
}

// ─── DAILY CHECKOUT LIST ("Aaj Checkout Hai"), 8 PM PENDING PAY/ID, 10 PM CAR PHOTO REMINDER ───
const CHECKOUT_SHORT_LABEL_MAP = {
  'GOM-101': { cluster: 'Chinhat', label: '101', order: 101 },
  'GOM-102': { cluster: 'Chinhat', label: '102', order: 102 },
  'GOM-201': { cluster: 'Chinhat', label: '201', order: 201 },
  'GOM-202': { cluster: 'Chinhat', label: '202', order: 202 },
  'GOM-301': { cluster: 'Chinhat', label: '301', order: 301 },
  'GOM-302': { cluster: 'Chinhat', label: '302', order: 302 },
  'GOM-401': { cluster: 'Chinhat', label: '401', order: 401 },
  'Flat 402': { cluster: 'Chinhat', label: '402 (Tehzeeb)', order: 402 },
  'GOM-501': { cluster: 'Chinhat', label: '501', order: 501 },
  'GOM-502': { cluster: 'Chinhat', label: '502', order: 502 },
  'VIL-104': { cluster: 'Visheshkhand', label: 'Green', order: 1 },
  'VIL-105': { cluster: 'Visheshkhand', label: 'Yellow', order: 2 },
  'VIL-103': { cluster: 'Visheshkhand', label: 'Pink', order: 3 },
  'VIL-101': { cluster: 'Villa & Whitehouse', label: 'Gomti Grand Villa', order: 1 },
  'VIL-102': { cluster: 'Villa & Whitehouse', label: 'Royal White House', order: 2 },
  'LUL-101': { cluster: 'Madhavkunj / Lulu', label: 'The Luxe Haven (101)', order: 1 },
  'VIL-107': { cluster: 'Madhavkunj / Lulu', label: 'Velvet House (1st Floor)', order: 2 },
  'VIL-106': { cluster: 'Madhavkunj / Lulu', label: 'Green Forest (2nd Floor)', order: 3 },
  'VIL-108': { cluster: 'Madhavkunj / Lulu', label: 'Pink Paradise (3rd Floor)', order: 4 },
  'LUL-402': { cluster: 'Madhavkunj / Lulu', label: 'Celebrity Garden (402)', order: 5 }
};

async function buildDailyCheckoutListPlan(targetDate, cfg) {
  const ist = getISTParts();
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(targetDate || '')) ? String(targetDate) : ist.dateStr;
  const dateLabel = fmtShortDate(dateStr);

  const [checkoutsRaw, roomsRaw] = await Promise.all([
    fetchSupabaseJson(`guest_register?select=*&check_out=eq.${dateStr}`),
    fetchSupabaseJson(`rooms?select=room_id,unit_no,nickname,property_name`)
  ]);
  const roomMap = {};
  (roomsRaw || []).forEach(r => { roomMap[r.room_id] = r; });

  const grouped = { Chinhat: [], Visheshkhand: [], 'Villa & Whitehouse': [], 'Madhavkunj / Lulu': [], Other: [] };
  const items = [];

  for (const b of (checkoutsRaw || [])) {
    if (!isValidDispatchBooking(b)) continue;
    if (String(b.check_out || '').slice(0, 10) !== dateStr) continue;
    const rid = b.room_id;
    const mapped = CHECKOUT_SHORT_LABEL_MAP[rid];
    const room = roomMap[rid] || {};
    const cluster = mapped ? mapped.cluster : 'Other';
    let label = mapped ? mapped.label : buildDailyPropDisplay(room, rid);
    if (String(rid || '').toUpperCase() === 'VIL-103') {
      const pPart = extractPinkSplitPart(b);
      if (pPart) {
        const shortSplit = /white\s*house/i.test(pPart) ? 'Whitehouse 2 BHK' : 'Pink 3 BHK';
        label = `Pink (${shortSplit})`;
      }
    }
    const order = mapped ? mapped.order : 999;
    grouped[cluster].push({ room_id: rid, label, order, guest_name: (b.guest_name || 'Guest').trim(), booking_id: b.booking_id });
    items.push({ booking_id: b.booking_id, room_id: rid, cluster, label, guest_name: (b.guest_name || 'Guest').trim() });
  }

  const sectionOrder = ['Chinhat', 'Visheshkhand', 'Villa & Whitehouse', 'Madhavkunj / Lulu', 'Other'];
  const sections = [];
  for (const sec of sectionOrder) {
    if (!grouped[sec].length) continue;
    grouped[sec].sort((a, b) => a.order - b.order);
    const uniqueLines = [];
    const seen = new Set();
    for (const x of grouped[sec]) {
      const key = `${x.room_id}::${x.label}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueLines.push(x.label);
      }
    }
    sections.push(`${sec}\n${uniqueLines.join('\n')}`);
  }

  const message = sections.length > 0
    ? `*Aaj Checkout Hai* (${dateLabel})\n\n${sections.join('\n\n')}`
    : `*Aaj Checkout Hai* (${dateLabel})\nAaj kisi flat/property ka checkout nahi hai.`;

  return { dateStr, dateLabel, count: items.length, items, message };
}

let _isRunningDailyCheckoutList = false;
async function runDailyCheckoutListDispatch({ force = false, triggerSource = 'auto_930am_ist' } = {}) {
  if (_isRunningDailyCheckoutList) return { ok: false, reason: 'already_running' };
  if (connectionStatus !== 'connected' || !sock) return { ok: false, reason: 'whatsapp_disconnected' };
  const cfg = loadPersistentConfig() || {};
  if (!force && cfg.auto_send_enabled === false) return { ok: false, reason: 'master_automation_paused' };
  if (!force && cfg.send_daily_checkout_list === false) return { ok: false, reason: 'daily_checkout_list_disabled' };

  const targetGroup = String(cfg.booking_group_id || '120363425834560086@g.us').trim();
  if (!targetGroup || !targetGroup.endsWith('@g.us')) return { ok: false, reason: 'invalid_booking_group_id' };

  const ist = getISTParts();
  const ledger = loadDailyLedger();
  if (!ledger[ist.dateStr]) ledger[ist.dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
  if (!force && ledger[ist.dateStr].checkoutListSent) {
    return { ok: true, skipped: true, reason: 'already_sent_today' };
  }

  _isRunningDailyCheckoutList = true;
  try {
    const plan = await buildDailyCheckoutListPlan(ist.dateStr, cfg);
    if (!force && plan.count === 0) {
      updateDailyLedger(l => {
        if (!l[ist.dateStr]) l[ist.dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
        l[ist.dateStr].checkoutListSent = true;
      });
      return { ok: true, skipped: true, reason: 'no_checkouts_today', dateStr: plan.dateStr };
    }
    // Claim lock synchronously BEFORE send to guarantee no double-send
    if (!force) {
      updateDailyLedger(l => {
        if (!l[ist.dateStr]) l[ist.dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
        l[ist.dateStr].checkoutListSent = true;
      });
    }
    const sent = await sock.sendMessage(targetGroup, { text: plan.message });
    rememberSentMessage(sent);
    updateDailyLedger(l => {
      if (!l[ist.dateStr]) l[ist.dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
      l[ist.dateStr].checkoutListSent = true;
    });
    recordAuditLog({
      id: sent?.key?.id,
      to: targetGroup,
      isGroup: true,
      text: plan.message,
      type: 'daily_checkout_list',
      guestName: `Aaj Checkout List (${plan.count})`,
      propertyName: '📒Booking Data',
      status: 'sent',
      gateway: `Daily Checkout List (${triggerSource})`
    });
    return { ok: true, dateStr: plan.dateStr, count: plan.count, messageId: sent?.key?.id || null };
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    _isRunningDailyCheckoutList = false;
  }
}

async function fetchLiveReviewUrls() {
  let googleReviewUrl = '';
  let airbnbReviewUrl = '';
  try {
    const sets = await fetchSupabaseJson('app_settings?select=key,value&key=in.(google_review_link,airbnb_review_link)').catch(() => []);
    for (const row of (sets || [])) {
      const val = String(row.value || '').trim();
      if (row.key === 'google_review_link' && val && !val.includes('YOUR_GOOGLE_ID')) googleReviewUrl = val;
      if (row.key === 'airbnb_review_link' && val) airbnbReviewUrl = val;
    }
    if (!googleReviewUrl) {
      const cfgRows = await fetchSupabaseJson('company_config?select=google_review_url,airbnb_host_url&id=eq.1&limit=1').catch(() => []);
      const row = (cfgRows || [])[0];
      if (row?.google_review_url && !String(row.google_review_url).includes('YOUR_GOOGLE_ID')) {
        googleReviewUrl = String(row.google_review_url).trim();
      }
      if (!airbnbReviewUrl && row?.airbnb_host_url) airbnbReviewUrl = String(row.airbnb_host_url).trim();
    }
  } catch {}
  return { googleReviewUrl, airbnbReviewUrl };
}

async function buildCheckoutReviewPlan(targetDate) {
  const ist = getISTParts();
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(targetDate || '')) ? String(targetDate) : ist.dateStr;
  const dateLabel = fmtShortDate(dateStr);

  const [checkoutsRaw, roomsRaw, links] = await Promise.all([
    fetchSupabaseJson(`guest_register?select=*&check_out=eq.${dateStr}`),
    fetchSupabaseJson(`rooms?select=room_id,unit_no,nickname,property_name`),
    fetchLiveReviewUrls()
  ]);

  const roomMap = {};
  (roomsRaw || []).forEach(r => { roomMap[r.room_id] = r; });

  const items = [];
  for (const b of (checkoutsRaw || [])) {
    if (!isValidDispatchBooking(b)) continue;
    if (String(b.check_out || '').slice(0, 10) !== dateStr) continue;
    const phone = resolveBookingContactDigits(b);
    if (!phone) continue;

    const rm = roomMap[b.room_id] || {};
    const stProp = STATIC_PROPERTIES.find(p => p.roomId === b.room_id) || {};
    const propName = rm.nickname || rm.property_name || stProp.name || b.room_id || 'The Unique Haven Homes';
    const guestFirst = String(b.guest_name || 'Guest').trim().split(/\s+/)[0] || 'Guest';
    const portalUrl = `https://uniquehavenhomesstay.com/review.html?b=${encodeURIComponent(b.booking_id || '')}&guest=${encodeURIComponent(guestFirst)}&prop=${encodeURIComponent(propName)}`;
    const directGoogleUrl = links.googleReviewUrl || 'https://g.page/r/CULu3L6UlTelEBM/review';
    const directGoogleLine = `\n\n🌟 *Direct Google Review / Maps Profile:* ${directGoogleUrl}`;

    const message =
      `Namaste ${guestFirst} ji! 🙏\n\n` +
      `*${propName}* (The Unique Haven Homes, Lucknow) me hamare saath stay karne ke liye dil se shukriya! Ummeed hai aapka stay comfortable aur memorable raha.\n\n` +
      `Agar aapko hamari service pasand aayi, toh bas 30 seconds nikal kar apna 5-star review zaroor share karein — isse hamari local team ko bahut support milta hai:\n\n` +
      `⭐ *Quick 5-Star Review & 10% Next-Stay Gift:*\n${portalUrl}` +
      directGoogleLine +
      `\n\nNext visit ke liye coupon *REPEAT10* use karke direct 10% OFF paayein. Safe travels!`;

    items.push({
      booking_id: b.booking_id,
      phone,
      guest_name: b.guest_name || guestFirst,
      property: propName,
      portalUrl,
      message
    });
  }

  return { dateStr, dateLabel, count: items.length, googleReviewUrl: links.googleReviewUrl || '', items };
}

let _isRunningCheckoutReviews = false;
async function runDailyCheckoutReviewDispatch({ force = false, triggerSource = 'auto_1115am_ist' } = {}) {
  if (_isRunningCheckoutReviews) return { ok: false, reason: 'already_running' };
  if (connectionStatus !== 'connected' || !sock) return { ok: false, reason: 'whatsapp_disconnected' };
  const cfg = loadPersistentConfig() || {};
  if (!force && cfg.auto_send_enabled === false) return { ok: false, reason: 'master_automation_paused' };
  if (!force && cfg.send_checkout_review === false) return { ok: false, reason: 'checkout_review_disabled' };

  const ist = getISTParts();
  _isRunningCheckoutReviews = true;
  try {
    const plan = await buildCheckoutReviewPlan(ist.dateStr);
    if (plan.count === 0) return { ok: true, sent: 0, skipped: 0, reason: 'no_checkouts_with_phone' };

    const ledger = loadDailyLedger();
    const alreadySent = new Set(Array.isArray(ledger[ist.dateStr]?.checkoutReviews) ? ledger[ist.dateStr].checkoutReviews : []);
    const logoFile = resolveBrandLogoFile();
    let sentCount = 0;
    let skippedCount = 0;

    for (const item of plan.items) {
      if (!force && alreadySent.has(item.booking_id)) {
        skippedCount++;
        continue;
      }
      // Lock synchronously before send so no double delivery happens
      alreadySent.add(item.booking_id);
      updateDailyLedger(l => {
        if (!l[ist.dateStr]) l[ist.dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
        l[ist.dateStr].checkoutReviews = Array.from(alreadySent);
      });
      try {
        const stayGrp = findActiveStayGroupForBookingOrPhone([item.booking_id], item.phone);
        const isGrpDest = Boolean(stayGrp?.groupId);
        const jid = stayGrp?.groupId || formatJid(item.phone);
        const sent = logoFile
          ? await sock.sendMessage(jid, { image: fs.readFileSync(logoFile), caption: item.message })
          : await sock.sendMessage(jid, { text: item.message });
        rememberSentMessage(sent);
        sentCount++;
        recordAuditLog({
          id: sent?.key?.id,
          to: isGrpDest ? stayGrp.groupId : item.phone,
          isGroup: isGrpDest,
          text: item.message,
          type: 'checkout_google_review',
          guestName: item.guest_name,
          propertyName: item.property,
          status: 'sent',
          gateway: isGrpDest ? `Stay Group · Post-Checkout Review (${triggerSource})` : `Post-Checkout Review (${triggerSource})`
        });
        await humanPaceDelay(1800, 3200);
      } catch (e) {
        console.warn(`⚠️ Checkout review failed for ${item.booking_id}:`, e.message);
      }
    }
    return { ok: true, dateStr: plan.dateStr, sent: sentCount, skipped: skippedCount };
  } finally {
    _isRunningCheckoutReviews = false;
  }
}

async function build10AmCheckoutReminderPlan(targetDate) {
  const ist = getISTParts();
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(targetDate || '')) ? String(targetDate) : ist.dateStr;
  const dateLabel = fmtShortDate(dateStr);

  const [checkoutsRaw, roomsRaw] = await Promise.all([
    fetchSupabaseJson(`guest_register?select=*&check_out=eq.${dateStr}`),
    fetchSupabaseJson(`rooms?select=room_id,unit_no,nickname,property_name`)
  ]);

  const roomMap = {};
  (roomsRaw || []).forEach(r => { roomMap[r.room_id] = r; });

  const items = [];
  for (const b of (checkoutsRaw || [])) {
    if (!isValidDispatchBooking(b)) continue;
    if (String(b.check_out || '').slice(0, 10) !== dateStr) continue;
    const phone = resolveBookingContactDigits(b);
    const stayGrp = findActiveStayGroupForBookingOrPhone([b.booking_id], phone, b.check_in);
    if (!phone && !stayGrp?.groupId) continue;

    const rm = roomMap[b.room_id] || {};
    const stProp = STATIC_PROPERTIES.find(p => p.roomId === b.room_id) || {};
    const propName = rm.nickname || rm.property_name || stProp.name || b.room_id || 'The Unique Haven Homes';
    const guestFirst = String(b.guest_name || 'Guest').trim().split(/\s+/)[0] || 'Guest';
    const wherePhrase = stayGrp?.groupId ? 'isi group me bata dein' : 'isi chat par bata dein';

    const message =
      `Namaste *${guestFirst} ji*,\n\n` +
      `Aapka *${propName}* ka checkout aaj subah *11:00 AM* par hai.\n\n` +
      `Agar aap apna stay aage extend karna chahte hain, toh kripya *${wherePhrase}* — hum availability check karke payment QR share kar denge.\n\n` +
      `Checkout me kisi bhi help ke liye please isi ${stayGrp?.groupId ? 'group' : 'chat'} me message karein.`;

    items.push({
      booking_id: b.booking_id,
      room_id: b.room_id,
      phone: phone || null,
      groupId: stayGrp?.groupId || null,
      dedupeKey: stayGrp?.groupId || b.booking_id,
      guest_name: b.guest_name || guestFirst,
      property: propName,
      message
    });
  }

  return { dateStr, dateLabel, count: items.length, items };
}

let _isRunning10AmCheckoutReminders = false;
async function runDaily10AmCheckoutReminderDispatch({ force = false, triggerSource = 'auto_10am_ist' } = {}) {
  if (_isRunning10AmCheckoutReminders) return { ok: false, reason: 'already_running' };
  if (connectionStatus !== 'connected' || !sock || !sock.user?.id) return { ok: false, reason: 'whatsapp_disconnected' };
  const cfg = loadPersistentConfig() || {};
  if (!force && cfg.auto_send_enabled === false) return { ok: false, reason: 'master_automation_paused' };
  if (!force && cfg.send_10am_checkout_reminder === false) return { ok: false, reason: 'checkout_10am_disabled' };

  const ist = getISTParts();
  _isRunning10AmCheckoutReminders = true;
  try {
    const plan = await build10AmCheckoutReminderPlan(ist.dateStr);
    if (plan.count === 0) return { ok: true, dateStr: plan.dateStr, sent: 0, skipped: 0, reason: 'no_checkouts_today' };

    const ledger = loadDailyLedger();
    const alreadySent = new Set(Array.isArray(ledger[ist.dateStr]?.checkout10AmReminders) ? ledger[ist.dateStr].checkout10AmReminders : []);
    const sentGroupKeysThisRun = new Set();
    let sentCount = 0;
    let skippedCount = 0;

    for (const item of plan.items) {
      if (!force && (alreadySent.has(item.booking_id) || (item.groupId && sentGroupKeysThisRun.has(item.groupId)))) {
        skippedCount++;
        continue;
      }
      alreadySent.add(item.booking_id);
      if (item.groupId) sentGroupKeysThisRun.add(item.groupId);
      updateDailyLedger(l => {
        if (!l[ist.dateStr]) l[ist.dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
        l[ist.dateStr].checkout10AmReminders = Array.from(alreadySent);
      });
      try {
        const isGrpDest = Boolean(item.groupId);
        const jid = item.groupId || formatJid(item.phone);
        const sent = await sock.sendMessage(jid, { text: item.message });
        rememberSentMessage(sent);
        sentCount++;
        recordAuditLog({
          id: sent?.key?.id,
          to: isGrpDest ? item.groupId : item.phone,
          isGroup: isGrpDest,
          text: item.message,
          type: 'checkout_10am_reminder',
          bookingId: item.booking_id,
          guestName: item.guest_name,
          propertyName: item.property,
          status: 'sent',
          gateway: isGrpDest ? `Stay Group · 10 AM Checkout Reminder (${triggerSource})` : `10 AM Checkout Reminder (${triggerSource})`
        });
        await humanPaceDelay(1800, 3200);
      } catch (e) {
        console.warn(`⚠️ 10 AM checkout reminder failed for ${item.booking_id}:`, e.message);
      }
    }
    return { ok: true, dateStr: plan.dateStr, sent: sentCount, skipped: skippedCount };
  } finally {
    _isRunning10AmCheckoutReminders = false;
  }
}

async function build8PmPendingPayIdPlan(targetDate, cfg) {
  const ist = getHotelISTParts();
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(targetDate || '')) ? String(targetDate) : ist.dateStr;
  const dateLabel = fmtShortDate(dateStr);

  const [activeRaw, roomsRaw] = await Promise.all([
    fetchSupabaseJson(`guest_register?select=*&check_in=lte.${dateStr}&check_out=gt.${dateStr}`),
    fetchSupabaseJson(`rooms?select=room_id,unit_no,nickname,property_name`)
  ]);
  const roomMap = {};
  (roomsRaw || []).forEach(r => { roomMap[r.room_id] = r; });

  const validBookings = (activeRaw || []).filter(isValidDispatchBooking);
  const ids = validBookings.map(b => b.booking_id).filter(Boolean);
  let payByBooking = {};
  let payTableReadable = false;
  if (ids.length > 0) {
    try {
      const pays = await fetchSupabaseJson(`payment_history?booking_id=in.(${ids.map(encodeURIComponent).join(',')})&verification_status=neq.rejected&select=booking_id,amount`);
      if (Array.isArray(pays)) {
        payTableReadable = true;
        for (const p of pays) {
          payByBooking[p.booking_id] = (payByBooking[p.booking_id] || 0) + Number(p.amount || 0);
        }
      }
    } catch (e) {
      payTableReadable = false;
    }
  }

  const items = [];
  for (const b of validBookings) {
    const room = roomMap[b.room_id] || {};
    const baseProp = buildDailyPropDisplay(room, b.room_id);
    const pinkPart = (String(b.room_id || '').toUpperCase() === 'VIL-103') ? extractPinkSplitPart(b) : null;
    const propName = pinkPart ? `${room.nickname || 'The Pink House'} — ${pinkPart}` : baseProp;

    const totalAmt = Number(b.total_amount || 0);
    const isOnlineOta = String(b.booking_mode || '').toLowerCase().includes('online') || !!b.airbnb_confirmation_code;
    const isMarkedPaid = String(b.payment_status || '').toLowerCase() === 'paid';
    const paidHist = payByBooking[b.booking_id] || 0;
    const paidAmt = payTableReadable
      ? (paidHist > 0 ? paidHist : (isMarkedPaid ? totalAmt : 0))
      : (isMarkedPaid ? totalAmt : 0);

    const pendingAmt = isOnlineOta ? 0 : Math.max(0, Math.round(totalAmt - paidAmt));
    const hasPayPending = pendingAmt > 1 || (!isOnlineOta && !payTableReadable && ['unpaid', 'partial'].includes(String(b.payment_status || '').toLowerCase()));
    const hasIdPending = !hasUploadedIdProof(b);

    if (hasPayPending || hasIdPending) {
      items.push({
        booking_id: b.booking_id,
        room_id: b.room_id,
        property: propName,
        guest_name: (b.guest_name || 'Guest').trim(),
        phone: b.phone || '-',
        total_amount: totalAmt,
        paid_amount: paidAmt,
        pending_amount: pendingAmt,
        hasPayPending,
        hasIdPending
      });
    }
  }

  let message = '';
  if (items.length > 0) {
    const lines = items.map((x, idx) => {
      const tags = [];
      if (x.hasPayPending) tags.push(x.pending_amount > 0 ? `💰 Payment Pending: ₹${x.pending_amount.toLocaleString('en-IN')}` : `💰 Payment Pending`);
      if (x.hasIdPending) tags.push(`🪪 ID Pending`);
      return `${idx + 1}. 🏠 *${x.property}* — ${x.guest_name} (${x.phone})\n   ⚠️ ${tags.join(' | ')}`;
    });
    message = `⚠️ *8:00 PM Pending Payment & ID Update (${dateLabel})*\n\n*Jis guest ka payment aur ID pending hai ja ke le lo aur group me update karo.*\n\n${lines.join('\n')}`;
  } else {
    message = `✅ *8:00 PM Pending Check (${dateLabel}):* Sabhi active guests ka payment aur ID clear hai! 👍`;
  }

  return { dateStr, dateLabel, count: items.length, items, message };
}

let _isRunning8PmPendingPayId = false;
async function run8PmPendingPayIdDispatch({ force = false, triggerSource = 'auto_8pm_ist' } = {}) {
  if (_isRunning8PmPendingPayId) return { ok: false, reason: 'already_running' };
  if (connectionStatus !== 'connected' || !sock) return { ok: false, reason: 'whatsapp_disconnected' };
  const cfg = loadPersistentConfig() || {};
  if (!force && cfg.auto_send_enabled === false) return { ok: false, reason: 'master_automation_paused' };
  if (!force && cfg.pending_pay_id_8pm_enabled === false) return { ok: false, reason: 'pending_pay_id_8pm_disabled' };

  const targetGroup = String(cfg.booking_group_id || '120363425834560086@g.us').trim();
  if (!targetGroup || !targetGroup.endsWith('@g.us')) return { ok: false, reason: 'invalid_booking_group_id' };

  const hotelIst = getHotelISTParts();
  const ledger = loadDailyLedger();
  if (!ledger[hotelIst.dateStr]) ledger[hotelIst.dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
  if (!force && ledger[hotelIst.dateStr].pendingPayId8pmSent) {
    return { ok: true, skipped: true, reason: 'already_sent_today' };
  }

  _isRunning8PmPendingPayId = true;
  try {
    const plan = await build8PmPendingPayIdPlan(hotelIst.dateStr, cfg);
    if (!force && plan.count === 0) {
      updateDailyLedger(l => {
        if (!l[hotelIst.dateStr]) l[hotelIst.dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
        l[hotelIst.dateStr].pendingPayId8pmSent = true;
      });
      return { ok: true, skipped: true, reason: 'no_pending_pay_or_id', dateStr: plan.dateStr };
    }
    if (!force) {
      updateDailyLedger(l => {
        if (!l[hotelIst.dateStr]) l[hotelIst.dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
        l[hotelIst.dateStr].pendingPayId8pmSent = true;
      });
    }
    const sent = await sock.sendMessage(targetGroup, { text: plan.message });
    rememberSentMessage(sent);
    updateDailyLedger(l => {
      if (!l[hotelIst.dateStr]) l[hotelIst.dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
      l[hotelIst.dateStr].pendingPayId8pmSent = true;
    });
    recordAuditLog({
      id: sent?.key?.id,
      to: targetGroup,
      isGroup: true,
      text: plan.message,
      type: 'pending_pay_id_8pm',
      guestName: `Pending Pay/ID (${plan.count})`,
      propertyName: '📒Booking Data',
      status: 'sent',
      gateway: `8:00 PM Pending Pay & ID Alert (${triggerSource})`
    });
    return { ok: true, dateStr: plan.dateStr, count: plan.count, messageId: sent?.key?.id || null };
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    _isRunning8PmPendingPayId = false;
  }
}

let _isRunning10PmCarPhoto = false;
async function run10PmCarPhotoReminderDispatch({ force = false, triggerSource = 'auto_10pm_ist' } = {}) {
  if (_isRunning10PmCarPhoto) return { ok: false, reason: 'already_running' };
  if (connectionStatus !== 'connected' || !sock) return { ok: false, reason: 'whatsapp_disconnected' };
  const cfg = loadPersistentConfig() || {};
  if (!force && cfg.auto_send_enabled === false) return { ok: false, reason: 'master_automation_paused' };
  if (!force && cfg.car_photo_10pm_enabled === false) return { ok: false, reason: 'car_photo_10pm_disabled' };

  const targetGroup = String(cfg.booking_group_id || '120363425834560086@g.us').trim();
  if (!targetGroup || !targetGroup.endsWith('@g.us')) return { ok: false, reason: 'invalid_booking_group_id' };

  const hotelIst = getHotelISTParts();
  const ledger = loadDailyLedger();
  if (!ledger[hotelIst.dateStr]) ledger[hotelIst.dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
  if (!force && ledger[hotelIst.dateStr].carPhoto10pmSent) {
    return { ok: true, skipped: true, reason: 'already_sent_today' };
  }

  _isRunning10PmCarPhoto = true;
  try {
    const [activeRaw, roomsRaw] = await Promise.all([
      fetchSupabaseJson(`guest_register?select=booking_id,room_id,guest_name,booking_mode,is_cancelled,verification_status,vehicle_number,vehicle_photo_path,notes&check_in=lte.${hotelIst.dateStr}&check_out=gt.${hotelIst.dateStr}`).catch(() => []),
      fetchSupabaseJson(`rooms?select=room_id,unit_no,nickname,property_name`).catch(() => [])
    ]);
    const roomMap = {};
    (roomsRaw || []).forEach(r => { roomMap[r.room_id] = r; });
    const active = (activeRaw || []).filter(isValidDispatchBooking);
    const activeLines = active.map(b => {
      const room = roomMap[b.room_id] || {};
      const pinkPart = (String(b.room_id || '').toUpperCase() === 'VIL-103') ? extractPinkSplitPart(b) : null;
      const propName = pinkPart ? `${room.nickname || 'The Pink House'} — ${pinkPart}` : buildDailyPropDisplay(room, b.room_id);
      const hasPhoto = !!(b.vehicle_photo_path && String(b.vehicle_photo_path).trim());
      return `• ${propName} — ${(b.guest_name || 'Guest').trim()} ${hasPhoto ? '✅' : '📸'}`;
    });

    const carMsg =
`🚗 *10:00 PM Daily Car Photo Reminder*

*Aniket, Shuaib & Arman* — Sabhi guest ke car ki photo group me daal dijiye.` +
      (activeLines.length ? `\n\n📋 *Active Properties (${activeLines.length}):*\n${activeLines.join('\n')}` : '');

    if (!force) {
      updateDailyLedger(l => {
        if (!l[hotelIst.dateStr]) l[hotelIst.dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
        l[hotelIst.dateStr].carPhoto10pmSent = true;
      });
    }
    const sent = await sock.sendMessage(targetGroup, { text: carMsg });
    rememberSentMessage(sent);
    updateDailyLedger(l => {
      if (!l[hotelIst.dateStr]) l[hotelIst.dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
      l[hotelIst.dateStr].carPhoto10pmSent = true;
    });
    recordAuditLog({
      id: sent?.key?.id,
      to: targetGroup,
      isGroup: true,
      text: carMsg,
      type: 'car_photo_10pm',
      guestName: 'Aniket, Shuaib & Arman (Car Photos)',
      propertyName: '📒Booking Data',
      status: 'sent',
      gateway: `10:00 PM Car Photo Reminder (${triggerSource})`
    });
    return { ok: true, dateStr: hotelIst.dateStr, activeCount: activeLines.length, messageId: sent?.key?.id || null };
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    _isRunning10PmCarPhoto = false;
  }
}

let _isRunningMotor3h = false;
async function runMotorReminder3hDispatch({ force = false, triggerSource = 'auto_3h_ist' } = {}) {
  if (_isRunningMotor3h) return { ok: false, reason: 'already_running' };
  if (connectionStatus !== 'connected' || !sock) return { ok: false, reason: 'whatsapp_disconnected' };
  const cfg = loadPersistentConfig() || {};
  if (!force && cfg.auto_send_enabled === false) return { ok: false, reason: 'master_automation_paused' };
  if (!force && cfg.motor_reminder_3h_enabled === false) return { ok: false, reason: 'motor_reminder_disabled' };

  const targetGroup = String(cfg.booking_group_id || '120363425834560086@g.us').trim();
  if (!targetGroup || !targetGroup.endsWith('@g.us')) return { ok: false, reason: 'invalid_booking_group_id' };

  const ist = getISTParts();
  const intervalHoursRaw = Number(cfg.motor_interval_hours || 3);
  const intervalHours = [1, 2, 3, 4, 6, 8, 12].includes(intervalHoursRaw) ? intervalHoursRaw : 3;
  const startHourRaw = Number(cfg.motor_start_hour ?? 0);
  const startHour = (Number.isFinite(startHourRaw) && startHourRaw >= 0 && startHourRaw <= 23) ? Math.floor(startHourRaw) : 0;
  const diffFromStart = (ist.hour - startHour + 24) % 24;
  const slot = `${startHour}:${intervalHours}:${Math.floor(diffFromStart / intervalHours)}`;
  const ledger = loadDailyLedger();
  if (!ledger[ist.dateStr]) ledger[ist.dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
  if (!Array.isArray(ledger[ist.dateStr].motorSlots)) ledger[ist.dateStr].motorSlots = [];

  if (!force) {
    if (ledger[ist.dateStr].motorSlots.includes(slot)) return { ok: true, skipped: true, reason: 'slot_already_sent', slot };
    if (diffFromStart % intervalHours !== 0) return { ok: true, skipped: true, reason: 'waiting_for_motor_interval', hour: ist.hour, startHour, intervalHours };
    const elapsedMs = Date.now() - Number(ledger._lastMotorSentTs || 0);
    const minCooldownMs = Math.min(20, Math.max(5, intervalHours * 30)) * 60 * 1000;
    if (elapsedMs < minCooldownMs) return { ok: true, skipped: true, reason: 'cooldown', elapsedMin: Math.round(elapsedMs / 60000) };
  }

  _isRunningMotor3h = true;
  try {
    const motorMsg = `🚿 *Paani / Motor Reminder*\nMotor on kar do jiski bhi duty hai! Agar pehle se motor on hai toh bata dein ki paani bhara hai ya nahi.`;
    // Claim motor slot + timestamp SYNCHRONOUSLY BEFORE awaiting sendMessage so concurrent/subsequent ticks NEVER re-fire
    const claimedTs = Date.now();
    updateDailyLedger(l => {
      if (!l[ist.dateStr]) l[ist.dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
      if (!Array.isArray(l[ist.dateStr].motorSlots)) l[ist.dateStr].motorSlots = [];
      if (!l[ist.dateStr].motorSlots.includes(slot)) l[ist.dateStr].motorSlots.push(slot);
      l._lastMotorSentTs = claimedTs;
    });
    const sent = await sock.sendMessage(targetGroup, { text: motorMsg });
    rememberSentMessage(sent);
    recordAuditLog({
      id: sent?.key?.id,
      to: targetGroup,
      isGroup: true,
      text: motorMsg,
      type: 'motor_reminder_3h',
      guestName: 'Staff Motor Duty Group',
      propertyName: '📒Booking Data',
      status: 'sent',
      gateway: `3-Hourly Motor Reminder (${triggerSource})`
    });
    return { ok: true, dateStr: ist.dateStr, slot, targetGroup, messageId: sent?.key?.id || null };
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    _isRunningMotor3h = false;
  }
}

let _isRunningAuto1159PmInvestors = false;
async function runAuto1159PmPendingInvestorsDispatch({ force = false, triggerSource = 'auto_1159pm_ist' } = {}) {
  if (_isRunningAuto1159PmInvestors) return { ok: false, reason: 'already_running' };
  if (connectionStatus !== 'connected' || !sock) return { ok: false, reason: 'whatsapp_disconnected' };
  const cfg = loadPersistentConfig() || {};
  if (!force && cfg.auto_send_enabled === false) return { ok: false, reason: 'master_automation_paused' };
  if (!force && cfg.auto_1159pm_investor_enabled === false) return { ok: false, reason: 'auto_1159pm_investor_disabled' };

  const hotelIst = getHotelISTParts();
  const dateStr = hotelIst.dateStr;
  const ledger = loadDailyLedger();
  if (!ledger[dateStr]) ledger[dateStr] = { guests: [], investors: [], investorStatus: {}, reminded1230: false };

  _isRunningAuto1159PmInvestors = true;
  if (!force) {
    updateDailyLedger(l => {
      if (!l[dateStr]) l[dateStr] = { guests: [], investors: [], investorStatus: {}, reminded1230: false };
      l[dateStr].auto1159pmInvestorDone = true;
    });
  }
  let sentCount = 0;
  let skippedSent = 0;
  let skippedZero = 0;
  const errors = [];
  try {
    const plan = await buildInvestorDispatchPlan(dateStr, cfg);
    for (const item of (plan.items || [])) {
      if (item.alreadySent) { skippedSent++; continue; }
      if (!item.isKhali && item.isZeroAmount) { skippedZero++; continue; }
      try {
        const sent = await Promise.race([sock.sendMessage(item.targetGroup, { text: item.message }), new Promise((_,rej)=>setTimeout(()=>rej(new Error("investor_send_timeout_120s")),120000))]);
        rememberSentMessage(sent);
        const stKey = item.stateMapKey || `${item.room_id}_${item.targetGroup}`;
        const newStatus = item.statusKey || (item.isKhali ? 'khali' : `booked:${item.booking_id || ''}`);
        updateDailyLedger(l => {
          if (!l[dateStr]) l[dateStr] = { guests: [], investors: [], investorStatus: {}, reminded1230: false };
          if (!Array.isArray(l[dateStr].investors)) l[dateStr].investors = [];
          if (!l[dateStr].investors.includes(item.invKey)) l[dateStr].investors.push(item.invKey);
          if (!l[dateStr].investorStatus) l[dateStr].investorStatus = {};
          l[dateStr].investorStatus[stKey] = newStatus;
          l[dateStr].auto1159pmInvestorDone = true;
        });
        recordAuditLog({
          id: sent?.key?.id,
          to: item.targetGroup,
          isGroup: true,
          text: item.message,
          type: 'auto_1159pm_investor',
          bookingId: item.booking_id || null,
          guestName: `Investor (${item.property})`,
          propertyName: item.property,
          status: 'sent',
          gateway: `Auto 11:59 PM Pending Investor Dispatch (${triggerSource})`
        });
        sentCount++;
        await new Promise(r => setTimeout(r, 1200));
      } catch (err) {
        errors.push(`${item.property}: ${err.message}`);
      }
    }
    updateDailyLedger(l => {
      if (!l[dateStr]) l[dateStr] = { guests: [], investors: [], investorStatus: {}, reminded1230: false };
      l[dateStr].auto1159pmInvestorDone = true;
    });

    if (skippedZero > 0) {
      const phones = String(cfg.reminder_phones || '919454470872').split(',').map(s => s.replace(/\D/g, '')).filter(s => s.length >= 10);
      const warnTxt = `⚠️ *11:59 PM Auto Investor Summary (${plan.dateLabel}):*\n✅ Sent Pending: *${sentCount}*\n⏭️ Already Sent: *${skippedSent}*\n⚠️ Skipped (₹0 Amount): *${skippedZero}* — Kripya CRM me amount update karke send karein.`;
      for (const ph of phones) {
        try { await sock.sendMessage(formatJid(ph), { text: warnTxt }); } catch (e) {}
      }
    }
    return { ok: true, dateStr, sentCount, skippedSent, skippedZero, errors };
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    _isRunningAuto1159PmInvestors = false;
  }
}

// ─── 👷 AUTOMATED PROPERTY-WISE CARETAKER NOTIFICATIONS (CHECKOUT + CHECK-IN KIOSK + NIGHT PAYMENT DUE) ───
function addDaysDateStr(dateStr, days = 1) {
  const m = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateStr;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + Number(days)));
  return d.toISOString().slice(0, 10);
}

async function buildCaretakerAlertsPlan(slot = 'kiosk_checkin', targetDate = null, cfg = {}) {
  const validSlot = ['morning_checkout', 'kiosk_checkin', 'night_due'].includes(slot) ? slot : 'kiosk_checkin';
  const ist = getISTParts();
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(targetDate || '')) ? String(targetDate) : ist.dateStr;
  const tomorrowStr = addDaysDateStr(dateStr, 1);
  const dateLabel = fmtShortDate(dateStr);
  const tomorrowLabel = fmtShortDate(tomorrowStr);

  const [bookingsRaw, roomsRaw] = await Promise.all([
    fetchSupabaseJson(`guest_register?select=*&check_in=lte.${tomorrowStr}&check_out=gte.${dateStr}`),
    fetchSupabaseJson(`rooms?select=room_id,unit_no,nickname,property_name,caretaker_name,caretaker_phone`)
  ]);

  const roomMap = {};
  (roomsRaw || []).forEach(r => { roomMap[r.room_id] = r; });

  const validBookings = (bookingsRaw || []).filter(isValidDispatchBooking);
  const ids = validBookings.map(b => b.booking_id).filter(Boolean);
  const payByBooking = {};
  let payTableReadable = false;
  if (ids.length > 0) {
    try {
      const pays = await fetchSupabaseJson(`payment_history?booking_id=in.(${ids.map(encodeURIComponent).join(',')})&verification_status=neq.rejected&select=booking_id,amount`);
      if (Array.isArray(pays)) {
        payTableReadable = true;
        for (const p of pays) {
          payByBooking[p.booking_id] = (payByBooking[p.booking_id] || 0) + Number(p.amount || 0);
        }
      }
    } catch (e) {
      payTableReadable = false;
    }
  }

  const byCaretaker = new Map();

  for (const b of validBookings) {
    const ci = String(b.check_in || '').slice(0, 10);
    const co = String(b.check_out || '').slice(0, 10);
    const room = roomMap[b.room_id] || {};
    const baseProp = buildDailyPropDisplay(room, b.room_id);
    const pinkPart = (String(b.room_id || '').toUpperCase() === 'VIL-103') ? extractPinkSplitPart(b) : null;
    const propName = pinkPart ? `${room.nickname || 'The Pink House'} — ${pinkPart}` : baseProp;

    const totalAmt = Number(b.total_amount || 0);
    const isOnlineOta = String(b.booking_mode || '').toLowerCase().includes('online') || !!b.airbnb_confirmation_code;
    const isMarkedPaid = String(b.payment_status || '').toLowerCase() === 'paid';
    const paidHist = payByBooking[b.booking_id] || 0;
    const paidAmt = payTableReadable
      ? (paidHist > 0 ? paidHist : (isMarkedPaid ? totalAmt : 0))
      : (isMarkedPaid ? totalAmt : 0);
    const pendingAmt = isOnlineOta ? 0 : Math.max(0, Math.round(totalAmt - paidAmt));
    const hasPayPending = pendingAmt > 1 || (!isOnlineOta && !payTableReadable && ['unpaid', 'partial'].includes(String(b.payment_status || '').toLowerCase()));
    const hasIdPending = !hasUploadedIdProof(b);
    const guestsCount = Number(b.guests_count || b.total_guests || 1);

    const cluster = resolveClusterContacts(b.room_id, room, cfg);
    const caretakers = (cluster?.caretakers || []).filter(c => c && c.phone);
    if (!caretakers.length) continue;

    const isCheckingOutToday = co === dateStr;
    const isCheckingInToday = ci === dateStr;
    const isAlreadyInHouseMorning = ci < dateStr && co > dateStr;
    const isActiveTonight = ci <= dateStr && co > dateStr;
    const isCheckingOutTomorrow = co === tomorrowStr;

    let bucket = null;
    if (validSlot === 'morning_checkout') {
      if (isCheckingOutToday) bucket = 'checkout_today';
      else if (isAlreadyInHouseMorning && hasPayPending) bucket = 'inhouse_due';
    } else if (validSlot === 'kiosk_checkin') {
      if (isCheckingInToday) bucket = 'checkin_today';
    } else if (validSlot === 'night_due') {
      if (isActiveTonight && (hasPayPending || hasIdPending)) bucket = 'due_tonight';
      else if (isCheckingOutTomorrow) bucket = 'checkout_tomorrow';
    }
    if (!bucket) continue;

    const itemObj = {
      bucket,
      booking_id: b.booking_id,
      room_id: b.room_id,
      property: propName,
      clusterLabel: cluster.clusterLabel || '',
      guest_name: (b.guest_name || 'Guest').trim(),
      phone: b.phone || '-',
      guestsCount,
      check_in: ci,
      check_out: co,
      isOnlineOta,
      total_amount: totalAmt,
      paid_amount: paidAmt,
      pending_amount: pendingAmt,
      hasPayPending,
      hasIdPending
    };

    for (const ct of caretakers) {
      const p10 = String(ct.phone).split('/')[0].replace(/\D/g, '').slice(-10);
      if (p10.length !== 10) continue;
      if (!byCaretaker.has(p10)) {
        byCaretaker.set(p10, {
          caretakerName: ct.name,
          phone: p10,
          clusterLabel: cluster.clusterLabel || '',
          items: []
        });
      }
      byCaretaker.get(p10).items.push(itemObj);
    }
  }

  const slotTitles = {
    morning_checkout: { title: `9:00 AM Checkout & Payment Due Alert (${dateLabel})`, icon: '☀️' },
    kiosk_checkin: { title: `12:30 PM Check-In Kiosk Alert (${dateLabel})`, icon: '🛎️' },
    night_due: { title: `9:00 PM Night Payment Due & Tomorrow Prep (${dateLabel})`, icon: '🌙' }
  };
  const meta = slotTitles[validSlot];

  const dispatches = [];
  for (const entry of byCaretaker.values()) {
    const seenKeys = new Set();
    const uniqueItems = entry.items.filter(x => {
      const k = `${x.bucket}:${x.booking_id}`;
      if (seenKeys.has(k)) return false;
      seenKeys.add(k);
      return true;
    });
    if (!uniqueItems.length) continue;

    const blocks = [];
    if (validSlot === 'morning_checkout') {
      const checkouts = uniqueItems.filter(x => x.bucket === 'checkout_today');
      const dues = uniqueItems.filter(x => x.bucket === 'inhouse_due');
      if (checkouts.length) {
        blocks.push(`*🚪 Aaj 11:00 AM Checkout Hai:*`);
        checkouts.forEach((x, i) => {
          const payStr = x.hasPayPending ? `💰 *Pending Due: ₹${x.pending_amount.toLocaleString('en-IN')}* (Checkout se pehle le lein)` : `✅ Payment Clear`;
          blocks.push(`${i + 1}. 🏠 *${x.property}*\n   👤 Guest: ${x.guest_name} (${x.guestsCount} Guests)\n   ${payStr}`);
        });
      }
      if (dues.length) {
        blocks.push(`*💰 Active Flats Payment Pending:*`);
        dues.forEach((x, i) => {
          blocks.push(`${i + 1}. 🏠 *${x.property}* — ${x.guest_name}\n   💰 Pending: *₹${x.pending_amount.toLocaleString('en-IN')}*`);
        });
      }
    } else if (validSlot === 'kiosk_checkin') {
      blocks.push(`*📋 Aaj 2:00 PM Check-In Kiosk Properties (${uniqueItems.length}):*`);
      uniqueItems.forEach((x, i) => {
        const payStr = x.isOnlineOta
          ? '💳 Online Prepaid'
          : (x.hasPayPending ? `💰 *Payment Due: ₹${x.pending_amount.toLocaleString('en-IN')}*` : '✅ Paid');
        const idStr = x.hasIdPending ? ' | 🪪 *ID Pending (Aadhaar zaroor lein)*' : ' | 🪪 ID Uploaded';
        blocks.push(`${i + 1}. 🏠 *${x.property}*\n   👤 Guest: ${x.guest_name} (${x.guestsCount} Guests)\n   📅 Stay: ${fmtShortDate(x.check_in)} → ${fmtShortDate(x.check_out)}\n   ${payStr}${idStr}`);
      });
    } else if (validSlot === 'night_due') {
      const nightDues = uniqueItems.filter(x => x.bucket === 'due_tonight');
      const tomCheckouts = uniqueItems.filter(x => x.bucket === 'checkout_tomorrow');
      if (nightDues.length) {
        blocks.push(`*⚠️ Aaj Raat Payment / ID Collect Karein:*`);
        nightDues.forEach((x, i) => {
          const tags = [];
          if (x.hasPayPending) tags.push(`💰 *Due: ₹${x.pending_amount.toLocaleString('en-IN')}*`);
          if (x.hasIdPending) tags.push(`🪪 *ID Pending*`);
          blocks.push(`${i + 1}. 🏠 *${x.property}* — ${x.guest_name}\n   ${tags.join(' | ')}`);
        });
      }
      if (tomCheckouts.length) {
        blocks.push(`*⏰ Kal Subah (${tomorrowLabel}) 11:00 AM Checkout Prep:*`);
        tomCheckouts.forEach((x, i) => {
          const payStr = x.hasPayPending ? `💰 *Pending: ₹${x.pending_amount.toLocaleString('en-IN')}*` : `✅ Clear`;
          blocks.push(`${i + 1}. 🏠 *${x.property}* — ${x.guest_name} (${payStr})`);
        });
      }
    }

    const message = `${meta.icon} *${meta.title}*\n*Hi ${entry.caretakerName} (${entry.clusterLabel}):*\n\n${blocks.join('\n\n')}\n\n_Kripya checkout / check-in ke time flat condition aur balance verify karke Booking Data group me update karein._`;

    dispatches.push({
      caretakerName: entry.caretakerName,
      phone: entry.phone,
      clusterLabel: entry.clusterLabel,
      count: uniqueItems.length,
      items: uniqueItems,
      message
    });
  }

  return { ok: true, slot: validSlot, dateStr, dateLabel, count: dispatches.length, dispatches };
}

let _isRunningCaretakerAlerts = false;
async function runCaretakerAlertsDispatch({ slot = 'kiosk_checkin', force = false, triggerSource = 'auto_scheduler' } = {}) {
  if (_isRunningCaretakerAlerts) return { ok: false, reason: 'already_running' };
  if (connectionStatus !== 'connected' || !sock) return { ok: false, reason: 'whatsapp_disconnected' };
  const cfg = loadPersistentConfig() || {};
  if (!force && cfg.auto_send_enabled === false) return { ok: false, reason: 'master_automation_paused' };
  if (!force && cfg.caretaker_alerts_enabled === false) return { ok: false, reason: 'caretaker_alerts_disabled' };

  const validSlot = ['morning_checkout', 'kiosk_checkin', 'night_due'].includes(slot) ? slot : 'kiosk_checkin';
  const ledgerKey = validSlot === 'morning_checkout'
    ? 'caretakerMorningSent'
    : (validSlot === 'kiosk_checkin' ? 'caretakerKioskSent' : 'caretakerNightSent');

  const ist = getISTParts();
  const dateStr = ist.dateStr;
  if (!force && loadDailyLedger()[dateStr]?.[ledgerKey]) {
    return { ok: true, skipped: true, reason: `already_sent_${validSlot}`, dateStr };
  }

  _isRunningCaretakerAlerts = true;
  if (!force) {
    updateDailyLedger(l => {
      if (!l[dateStr]) l[dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
      l[dateStr][ledgerKey] = true;
    });
  }

  try {
    const plan = await buildCaretakerAlertsPlan(validSlot, dateStr, cfg);
    let sentCount = 0;
    const sentNames = [];
    const errors = [];

    for (const d of (plan.dispatches || [])) {
      try {
        const sent = await sock.sendMessage(formatJid(d.phone), { text: d.message });
        rememberSentMessage(sent);
        recordBotSentId(sent?.key?.id);
        appendOutgoingToChatStore(d.phone, d.caretakerName, sent?.key?.id, d.message);
        recordAuditLog({
          id: sent?.key?.id,
          to: d.phone,
          isGroup: false,
          text: d.message,
          type: `caretaker_${validSlot}`,
          guestName: `Caretaker ${d.caretakerName}`,
          propertyName: d.clusterLabel,
          status: 'sent',
          gateway: `Caretaker Alert ${validSlot} (${triggerSource})`
        });
        sentCount++;
        sentNames.push(`${d.caretakerName} (${d.count})`);
        await new Promise(r => setTimeout(r, 900));
      } catch (err) {
        errors.push(`${d.caretakerName}: ${err.message}`);
      }
    }

    updateDailyLedger(l => {
      if (!l[dateStr]) l[dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
      l[dateStr][ledgerKey] = true;
    });

    if (sentCount > 0) {
      const slotNames = {
        morning_checkout: '9:00 AM Checkout + Due',
        kiosk_checkin: '12:30 PM Check-In Kiosk',
        night_due: '9:00 PM Night Due + Prep'
      };
      sendBackgroundWebPush({
        title: `👷 Caretaker Alerts Sent (${slotNames[validSlot]})`,
        body: `Notified: ${sentNames.join(', ')}`,
        category: 'whatsapp',
        page: 'whatsapp-hub',
        tag: `caretaker-${validSlot}-${dateStr}`
      }).catch(() => {});
    }

    return { ok: true, slot: validSlot, dateStr, sentCount, sentNames, errors };
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    _isRunningCaretakerAlerts = false;
  }
}

let _isRunningPostBookingVehicle = false;
async function runPendingPostBookingVehicleDispatches() {
  if (_isRunningPostBookingVehicle) return { ok: false, reason: 'already_running' };
  if (connectionStatus !== 'connected' || !sock) return { ok: false, reason: 'whatsapp_disconnected' };
  const cfg = loadPersistentConfig() || {};
  if (cfg.auto_send_enabled === false || cfg.send_daily_6pm_vehicle === false) return { ok: true, skipped: true };

  const ledgerPre = loadDailyLedger();
  const q = Array.isArray(ledgerPre._pendingVehicleQueue) ? ledgerPre._pendingVehicleQueue : [];
  if (!q.length) return { ok: true, processed: 0 };

  const now = Date.now();
  const dueItems = q.filter(x => x && x.booking_id && now >= Number(x.dueAt || 0));
  if (!dueItems.length) return { ok: true, processed: 0 };

  _isRunningPostBookingVehicle = true;
  let sentCount = 0;
  try {
    const roomsRaw = await fetchSupabaseJson(`rooms?select=room_id,unit_no,nickname,property_name`).catch(() => []);
    const roomMap = {};
    (roomsRaw || []).forEach(r => { roomMap[r.room_id] = r; });
    const hotelToday = getHotelISTParts().dateStr;

    for (const item of dueItems) {
      const bid = String(item.booking_id);
      // Remove from pending queue immediately so it never retries infinitely
      updateDailyLedger(l => {
        if (Array.isArray(l._pendingVehicleQueue)) {
          l._pendingVehicleQueue = l._pendingVehicleQueue.filter(x => x && x.booking_id !== bid);
        }
      });

      const rows = await fetchSupabaseJson(`guest_register?select=*&booking_id=eq.${encodeURIComponent(bid)}&limit=1`).catch(() => []);
      const b = Array.isArray(rows) && rows[0] ? rows[0] : null;
      if (!b || !isValidDispatchBooking(b)) continue;
      const bCi = String(b.check_in || '').slice(0, 10);
      if (bCi !== hotelToday && bCi !== getISTParts().dateStr) continue; // stale/mid-stay queue entry: never send parking prompt after check-in day
      if (b.vehicle_number && String(b.vehicle_number).trim()) continue;
      const digits = resolveBookingContactDigits(b) || normalizePhoneDigits10(item.phone);
      if (!digits) continue;

      const curL = loadDailyLedger();
      const sentTodayPhones = new Set(curL[hotelToday]?.vehicles || []);
      const askedLifetimeIds = new Set(curL._askedVehicleIds || []);
      if (sentTodayPhones.has(digits) || askedLifetimeIds.has(bid)) continue;

      const room = roomMap[b.room_id] || {};
      const propName = buildDailyPropDisplay(room, b.room_id);
      const guestName = (b.guest_name || item.guest_name || 'Guest').trim();
      const message = buildVehicleRequestMessage(guestName, propName);

      try {
        const stayGrp = findActiveStayGroupForBookingOrPhone([bid], digits, b.check_in);
        const isGrpDest = Boolean(stayGrp?.groupId);
        const destJid = stayGrp?.groupId || formatJid(digits);
        const sent = await sock.sendMessage(destJid, { text: message });
        rememberSentMessage(sent);
        recordBotSentId(sent?.key?.id);
        updateDailyLedger(l => {
          if (!l[hotelToday]) l[hotelToday] = { guests: [], investors: [], investorStatus: {}, vehicles: [], guestContacts7pm: [] };
          if (!Array.isArray(l[hotelToday].vehicles)) l[hotelToday].vehicles = [];
          if (!l[hotelToday].vehicles.includes(digits)) l[hotelToday].vehicles.push(digits);
          if (!Array.isArray(l._askedVehicleIds)) l._askedVehicleIds = [];
          if (!l._askedVehicleIds.includes(bid)) l._askedVehicleIds.push(bid);
        });
        recordAuditLog({
          id: sent?.key?.id,
          to: isGrpDest ? stayGrp.groupId : digits,
          isGroup: isGrpDest,
          text: message,
          type: 'post_booking_30m_vehicle',
          bookingId: bid,
          guestName,
          propertyName: propName,
          status: 'sent',
          gateway: isGrpDest ? 'Stay Group · Car Prompt (+91 9194109911)' : '30m Post-Booking Vehicle Alert (+91 9194109911)'
        });
        if (!isGrpDest) appendOutgoingToChatStore(digits, guestName, sent?.key?.id, message);
        sentCount++;
      } catch (e) {
        console.warn(`⚠️ 30m post-booking vehicle failed for ${bid}:`, e.message);
      }
    }
    return { ok: true, processed: dueItems.length, sentCount };
  } finally {
    _isRunningPostBookingVehicle = false;
  }
}

// ─── 🛡️ AUTO STAY SUPPORT WHATSAPP GROUPS (PER BOOKING · AFTER 11 AM IST · FROM 2026-12-27) ───
const DEFAULT_STAY_GROUP_START_DATE = '2026-12-27';
const DEFAULT_STAY_GROUP_AFTER_HOUR = 11;
const STAY_GROUP_COOLDOWN_MS = 90 * 1000;
let _isRunningStaySupportGroups = false;
let _stayGroupCreationMutex = false;

function loadStaySupportGroupsStore() {
  try {
    if (fs.existsSync(STAY_SUPPORT_GROUPS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STAY_SUPPORT_GROUPS_FILE, 'utf8'));
      return {
        groups: parsed?.groups && typeof parsed.groups === 'object' ? parsed.groups : {},
        byGroupJid: parsed?.byGroupJid && typeof parsed.byGroupJid === 'object' ? parsed.byGroupJid : {},
        attempted: parsed?.attempted && typeof parsed.attempted === 'object' ? parsed.attempted : {},
        lastGroupCreatedAt: Number(parsed?.lastGroupCreatedAt || 0)
      };
    }
  } catch (e) {}
  return { groups: {}, byGroupJid: {}, attempted: {}, lastGroupCreatedAt: 0 };
}

function saveStaySupportGroupsStore(store) {
  try {
    if (!fs.existsSync(AUTH_FOLDER)) fs.mkdirSync(AUTH_FOLDER, { recursive: true });
    const gKeys = Object.keys(store.groups || {});
    if (gKeys.length > 400) {
      const trimmed = {};
      const nextByJid = {};
      gKeys.slice(-400).forEach(k => {
        trimmed[k] = store.groups[k];
        if (store.groups[k]?.groupId) nextByJid[store.groups[k].groupId] = k;
      });
      store.groups = trimmed;
      store.byGroupJid = nextByJid;
    }
    const aKeys = Object.keys(store.attempted || {});
    if (aKeys.length > 400) {
      const nextAtt = {};
      aKeys.slice(-400).forEach(k => { nextAtt[k] = store.attempted[k]; });
      store.attempted = nextAtt;
    }
    fs.writeFileSync(STAY_SUPPORT_GROUPS_FILE, JSON.stringify(store, null, 2), 'utf8');
  } catch (e) {
    console.warn('⚠️ Could not save stay_support_groups.json:', e.message);
  }
}

function getStaySupportGroupByJid(groupJid) {
  if (!groupJid) return null;
  const store = loadStaySupportGroupsStore();
  const stayKey = store.byGroupJid?.[groupJid];
  if (stayKey && store.groups?.[stayKey]) return store.groups[stayKey];
  return Object.values(store.groups || {}).find(g => g && g.groupId === groupJid) || null;
}

function formatStayGroupPropTitle(room, roomId) {
  let raw = String(room?.nickname || room?.property_name || roomId || 'TUHH Stay')
    .replace(/\s*\(₹\s*[\d,]+\/night\)/gi, '')
    .replace(/^The\s+/i, '')
    .trim();
  const unit = String(room?.unit_no || '').trim();
  if (unit && /^(FLAT\s*\d+|101|110)$/i.test(unit) && !raw.toLowerCase().includes(unit.toLowerCase())) {
    raw = `${raw} ${unit}`;
  }
  return raw.slice(0, 38).trim();
}

function buildStayGroupSubject(propTitles, guestName, checkIn) {
  const firstProp = propTitles.length > 1
    ? `${propTitles[0]} +${propTitles.length - 1}`
    : (propTitles[0] || 'TUHH Stay');
  const firstName = String(guestName || 'Guest').trim().split(/\s+/)[0].replace(/[^A-Za-z0-9'.-]/g, '') || 'Guest';
  let dtPart = String(checkIn || '').slice(5);
  try {
    const parts = fmtShortDate(checkIn).split(/\s+/);
    if (parts.length >= 2) dtPart = `${parts[0]} ${parts[1]}`;
  } catch {}
  return `🏠 ${firstProp} · ${firstName} (${dtPart})`.slice(0, 68);
}

function resolveStayParticipantsForRooms(roomIds, roomMap, guestPhone, cfg) {
  const saved = cfg?.cluster_caretakers || {};
  const myDigits = String(getConnectedPhoneLabel() || sock?.user?.id || '').split('@')[0].split(':')[0].replace(/\D/g, '');
  const my10 = myDigits.length >= 10 ? myDigits.slice(-10) : '';
  const guest10 = String(guestPhone || '').replace(/\D/g, '').slice(-10);

  const praveenRaw = String(saved.manager_praveen || '9194109911').trim();
  const shahanRaw = String(saved.owner_shahanshah || '9450055554').trim();
  const firozRaw = String(saved.owner_firoz || '8299600709').trim();
  const praveen10 = (normalizePhoneDigits10(praveenRaw) || '9194109911').slice(-10);
  const shahan10 = (normalizePhoneDigits10(shahanRaw) || '9450055554').slice(-10);
  const firoz10 = (normalizePhoneDigits10(firozRaw) || '8299600709').slice(-10);

  const staffMap = new Map();
  const allMembers = [];
  const addMember = (name, rawPhone, role = 'Caretaker') => {
    String(rawPhone || '').split(/[,/\n;|]+/).forEach(part => {
      const digits = normalizePhoneDigits10(part);
      if (!digits) return;
      const p10 = digits.slice(-10);
      if (p10 === guest10) return;
      if (!allMembers.some(m => m.p10 === p10)) {
        allMembers.push({
          name: String(name || role).trim(),
          digits,
          p10,
          role,
          isConnectedSender: p10 === my10
        });
      }
      if (p10 === my10) return; // Connected sender (9194109911) is auto-included as Group Creator & Admin
      if (!staffMap.has(p10)) {
        staffMap.set(p10, { name: String(name || role).trim(), digits, p10, role });
      }
    });
  };

  for (const rid of roomIds) {
    const room = roomMap[rid] || {};
    const cluster = resolveClusterContacts(rid, room, cfg);
    (cluster?.caretakers || []).forEach(c => {
      if (c && c.phone) addMember(c.name || 'Caretaker', c.phone, 'Caretaker');
    });
    const isWhiteHouse = String(rid || '').toUpperCase() === 'VIL-102' || String(room?.nickname || '').toLowerCase().includes('white house');
    const rawDirectDigits = String(room?.caretaker_phone || '').replace(/\D/g, '');
    const direct10 = rawDirectDigits.length >= 10 ? rawDirectDigits.slice(-10) : '';
    const isGenericMgmtPhone = (direct10 === '9194109911' || direct10 === praveen10 || direct10 === shahan10 || direct10 === firoz10);
    if (rawDirectDigits.length >= 10 && !isGenericMgmtPhone && !(isWhiteHouse && rawDirectDigits === '7355323771')) {
      addMember(room?.caretaker_name || 'Caretaker', room.caretaker_phone, 'Caretaker');
    }
  }

  // Always include Praveen (9194109911) + Owners Shahanshah (9450055554) & Firoz (8299600709)
  addMember('Praveen Singh', praveen10, 'Manager');
  addMember('Mr. Shahanshah', shahan10, 'Owner');
  addMember('Mr. Firoz Khan', firoz10, 'Owner');

  const staffList = Array.from(staffMap.values());
  const caretakersOnly = allMembers.filter(x => x.role === 'Caretaker');
  const caretakerDisplay = caretakersOnly.length
    ? caretakersOnly.map(c => `${c.name} (+91 ${c.p10})`).join(' | ')
    : 'Property Caretaker Desk';
  const participantsSummary = [
    `Guest (+${guestPhone})`,
    ...caretakersOnly.map(c => `${c.name} (+91 ${c.p10})`),
    `Praveen (+91 ${praveen10})`,
    `Shahanshah (+91 ${shahan10})`,
    `Firoz (+91 ${firoz10})`
  ];

  return {
    staffList,
    caretakersOnly,
    allMembers,
    participantsSummary,
    praveen10,
    shahan10,
    firoz10,
    trustedJids: staffList.map(x => formatJid(x.digits)),
    ownerMgrJids: staffList.filter(x => x.role !== 'Caretaker').map(x => formatJid(x.digits)),
    staffPhones10: [...new Set(allMembers.map(x => x.p10))],
    caretakerDisplay
  };
}

const _stayGroupAutoReplyTs = new Map();

function findActiveStayGroupForBookingOrPhone(bookingIds = [], phone = '', checkInDate = '') {
  const store = loadStaySupportGroupsStore();
  const idList = (Array.isArray(bookingIds) ? bookingIds : [bookingIds]).filter(Boolean).map(String);
  const pNorm = normalizePhoneDigits10(phone || '');
  const p10 = pNorm ? pNorm.slice(-10) : '';
  const ci = String(checkInDate || '').slice(0, 10);
  const hotelToday = getHotelISTParts(11).dateStr;

  const groups = Object.values(store.groups || {});
  if (idList.length) {
    const byId = groups.find(g => g?.groupId && Array.isArray(g.bookingIds) && idList.some(id => g.bookingIds.includes(id)));
    if (byId) return { groupId: byId.groupId, rec: byId };
  }
  if (pNorm && ci) {
    const rec = store.groups?.[`${pNorm}_${ci}`];
    if (rec?.groupId) return { groupId: rec.groupId, rec };
  }
  if (p10) {
    const matches = groups.filter(g => {
      if (!g?.groupId) return false;
      const g10 = String(g.guestPhone || '').replace(/\D/g, '').slice(-10);
      if (g10 !== p10) return false;
      return !g.checkOut || String(g.checkOut).slice(0, 10) >= hotelToday;
    }).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    if (matches[0]) return { groupId: matches[0].groupId, rec: matches[0] };
  }
  return null;
}

function fmtCompactStayRange(ci, co) {
  const s = fmtShortDate(ci);
  const e = fmtShortDate(co);
  const sParts = String(s || '').split(' ');
  const eParts = String(e || '').split(' ');
  if (sParts.length === 3 && eParts.length === 3 && sParts[2] === eParts[2]) {
    if (sParts[1] === eParts[1]) {
      return `${sParts[0]} - ${eParts[0]}\u00A0${eParts[1]}\u00A0${eParts[2]}`;
    }
    return `${sParts[0]}\u00A0${sParts[1]} - ${eParts[0]}\u00A0${eParts[1]}\u00A0${eParts[2]}`;
  }
  return `${s} - ${e}`;
}

function buildStayGroupWelcomeText(item, participantsInfo) {
  const guestFirst = String(item.guestName || 'Guest').trim().split(/\s+/)[0] || 'Guest';
  const praveen10 = participantsInfo?.praveen10 || '9194109911';
  const shahan10 = participantsInfo?.shahan10 || '9450055554';
  const firoz10 = participantsInfo?.firoz10 || '8299600709';
  const wifiNet = String(item.wifiSsid || '').trim();
  const wifiPass = String(item.wifiPassword || 'Airbnb.in1').trim() || 'Airbnb.in1';
  const stayDates = fmtCompactStayRange(item.checkIn, item.checkOut);
  const wifiBlock = wifiNet
    ? `*Wi-Fi:* ${wifiNet}\n*Password:* ${wifiPass}`
    : `*Wi-Fi Password:* ${wifiPass}`;
  const ctList = Array.isArray(participantsInfo?.caretakersOnly) && participantsInfo.caretakersOnly.length
    ? participantsInfo.caretakersOnly.map(c => `- ${c.name} (Caretaker): +91\u00A0${c.p10}`)
    : [`- Caretaker: ${participantsInfo?.caretakerDisplay || 'Property Desk'}`];
  return (
    `Namaste *${guestFirst}\u00A0ji*,\n` +
    `*${item.propDisplay}* (${stayDates}) me aapka swagat hai!\n\n` +
    `Stay ke dauran kisi bhi help ya issue ke liye *isi group me message karein* taaki caretaker aur team sab dekh kar turant solve kar sakein.\n\n` +
    `${wifiBlock}\n\n` +
    `*Support Team:*\n` +
    `${ctList.join('\n')}\n` +
    `- Praveen Singh: +91\u00A0${praveen10}\n` +
    `- Mr. Shahanshah: +91\u00A0${shahan10}\n` +
    `- Mr. Firoz Khan: +91\u00A0${firoz10}`
  );
}


// Investor report PDF download links (token, 7 din expiry)
const _investorPdfStore = new Map();
const _investorPdfDir = path.join(AUTH_FOLDER, 'investor-pdfs');
function saveInvestorPdf(token, rec) {
  _investorPdfStore.set(token, rec);
  try { fs.mkdirSync(_investorPdfDir, { recursive: true }); fs.writeFileSync(path.join(_investorPdfDir, token + '.pdf'), rec.buf); fs.writeFileSync(path.join(_investorPdfDir, token + '.json'), JSON.stringify({ filename: rec.filename, exp: rec.exp })); } catch (e) { console.warn('Investor PDF persist:', e.message); }
}
function loadInvestorPdf(token) {
  let rec = _investorPdfStore.get(token);
  if (rec) return rec;
  try {
    const meta = JSON.parse(fs.readFileSync(path.join(_investorPdfDir, token + '.json'), 'utf8'));
    if (meta.exp < Date.now()) return null;
    rec = { buf: fs.readFileSync(path.join(_investorPdfDir, token + '.pdf')), filename: meta.filename, exp: meta.exp };
    _investorPdfStore.set(token, rec);
    return rec;
  } catch { return null; }
}
function makeSimplePdf(title, bodyLines) {
  const esc = t => String(t).replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)').replace(/[^\x20-\x7E]/g,'');
  const lines=[title,'The Unique Haven Homes','',...bodyLines];
  let content='BT /F1 16 Tf 50 800 Td ';
  lines.forEach((l,i)=>{ content+=`${i===0?'':'0 -22 Td '}/F1 ${i===0?16:12} Tf (${esc(l)}) Tj `; });
  content+='ET';
  const objs=[`<< /Type /Catalog /Pages 2 0 R >>`,`<< /Type /Pages /Kids [3 0 R] /Count 1 >>`,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>`,`<< /Length ${content.length} >>\nstream\n${content}\nendstream`,`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`];
  let pdf='%PDF-1.4\n'; const offs=[];
  objs.forEach((o,i)=>{offs.push(pdf.length); pdf+=`${i+1} 0 obj\n${o}\nendobj\n`;});
  const xref=pdf.length;
  pdf+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+offs.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer << /Size ${objs.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf,'latin1');
}
app.get('/api/public/investor-report/:token', (req,res)=>{
  const rec=loadInvestorPdf(String(req.params.token||'').replace(/\.pdf$/,''));
  if(!rec || rec.exp < Date.now()) return res.status(404).send('Link expired. Group me dobara report maangein.');
  res.setHeader('Content-Type','application/pdf');
  res.setHeader('Content-Disposition',`attachment; filename="${rec.filename}"`);
  res.send(rec.buf);
});
function investorAllowedMonths(cfg){
  const a=cfg && cfg.investor_report_allowed_months;
  return Array.isArray(a) && a.length ? a.map(String) : ['2026-12'];
}

// ─── Investor group report request: report sirf usi group me, Dec 2026 se hi (Nov band, owner 2027-01-01) ───
const _investorReportCooldown = new Map();
const INVESTOR_REPORT_MIN_MONTH = '2026-12';
function parseInvestorReportMonth(text) {
  const t = String(text || '').toLowerCase();
  const ist = getISTParts();
  const [cy, cm] = ist.monthKey.split('-').map(Number);
  const prev = new Date(cy, cm - 2, 1);
  const prevKey = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
  if (/last month|pichl[ae] mahina|previous month/.test(t)) return prevKey;
  if (/this month|is mahine|current month/.test(t)) return ist.monthKey;
  const names = { jan:1, january:1, feb:2, february:2, mar:3, march:3, apr:4, april:4, may:5, jun:6, june:6, jul:7, july:7, aug:8, august:8, sep:9, sept:9, september:9, oct:10, october:10, nov:11, november:11, dec:12, december:12 };
  for (const [name, num] of Object.entries(names)) {
    const m = t.match(new RegExp('\\b' + name + '\\b\\s*(20\\d{2})?'));
    if (m) {
      let year = m[1] ? Number(m[1]) : cy;
      if (!m[1] && num > cm) year = cy - 1;
      return `${year}-${String(num).padStart(2, '0')}`;
    }
  }
  const mm = t.match(/\b(0?[1-9]|1[0-2])[\/\-](20\d{2})\b/);
  if (mm) return `${mm[2]}-${String(Number(mm[1])).padStart(2, '0')}`;
  return prevKey;
}
function isInvestorReportRequest(text) {
  return /\b(report|statement|hisab|hisaab|earning|earnings|profit|p&l|pnl|settlement|revenue)\b/i.test(String(text || ''));
}
async function handleInvestorGroupReportRequest(msg, groupJid) {
  try {
    if (msg.key?.fromMe) return false;
    const cfg = loadPersistentConfig() || {};
    const map = { ...DEFAULT_INVESTOR_GROUPS_BOT, ...(cfg.investor_groups || {}) };
    const roomIds = Object.entries(map)
      .filter(([k, v]) => normalizeGroupTargets(v).includes(groupJid) && (/^[A-Z]{3}-\d+$/.test(k) || k === 'Flat 402'))
      .map(([k]) => k);
    if (!roomIds.length) return false;
    const msgTime = Number(msg.messageTimestamp || 0);
    const nowSec = Math.floor(Date.now() / 1000);
    if (msgTime > 0 && (nowSec - msgTime > 120)) return true;
    const innerMsg = msg.message?.ephemeralMessage?.message || msg.message?.documentWithCaptionMessage?.message || msg.message;
    const text = textFromInner(innerMsg) || '';
    if (!isInvestorReportRequest(text)) return true;
    if (cfg.investor_group_report_enabled !== true) return true; // Admin approval toggle OFF = report nahi jayegi
    const allowedGroups = Array.isArray(cfg.investor_report_allowed_groups) && cfg.investor_report_allowed_groups.length ? cfg.investor_report_allowed_groups : ['120363412244446528@g.us'];
    if (!allowedGroups.includes(groupJid)) return true; // Abhi sirf Gomti Grand group test
    if (cfg.auto_send_enabled === false || connectionStatus !== 'connected' || !sock) return true;
    const last = Number(_investorReportCooldown.get(groupJid) || 0);
    if (Date.now() - last < 60 * 1000) return true;
    _investorReportCooldown.set(groupJid, Date.now());
    const sendGroup = async (txt) => {
      const sent = await sock.sendMessage(groupJid, { text: txt }, { quoted: msg });
      rememberSentMessage(sent);
      recordAuditLog({ id: sent?.key?.id, to: groupJid, isGroup: true, text: txt.slice(0, 300), type: 'investor_group_report', status: 'sent', gateway: 'Investor Group Report' });
    };
    const selMonth = parseInvestorReportMonth(text);
    if (selMonth < INVESTOR_REPORT_MIN_MONTH) {
      await sendGroup('Namaste ji 🙏 December 2026 se pehle ki report ke liye kripya Manager / Developer se sampark karein. December 2026 se aage ki report aap yahin group me maang sakte hain, jaise: *Dec report*');
      return true;
    }
    if (selMonth > getISTParts().monthKey) {
      await sendGroup('Namaste ji 🙏 Ye month abhi aaya nahi hai. Pichhle month ki report ke liye *report* likh dein.');
      return true;
    }
    if (!investorAllowedMonths(cfg).includes(selMonth)) {
      await sendGroup(`Namaste ji 🙏 *${selMonth}* ki report abhi share ke liye allow nahi hai — expense proper dalne ke baad hi bheji jayegi. Abhi allow month: *${investorAllowedMonths(cfg).join(', ')}*. Us month ke liye jaise *Dec report* likhein.`);
      return true;
    }
    const [y, mo] = selMonth.split('-').map(Number);
    const monthStart = selMonth + '-01';
    const lastDay = new Date(y, mo, 0).getDate();
    const monthEnd = `${selMonth}-${String(lastDay).padStart(2, '0')}`;
    const monthLabel = new Date(y, mo - 1, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' });
    const monthShort = new Date(y, mo - 1, 1).toLocaleString('en-IN', { month: 'short', year: 'numeric' }).replace(' ', '-');
    const inList = roomIds.map(r => `"${r}"`).join(',');
    const [rooms, bookings, expenses, defaults] = await Promise.all([
      fetchSupabaseJson(`rooms?select=room_id,nickname,property_name&room_id=in.(${inList})`).catch(() => []),
      fetchSupabaseJson(`guest_register?select=booking_id,room_id,guest_name,check_in,check_out,total_amount,booking_mode,is_cancelled,show_to_investor,verification_status,notes&room_id=in.(${inList})&check_in=lte.${monthEnd}&check_out=gt.${monthStart}`).catch(() => []),
      fetchSupabaseJson(`expenses?select=room_id,amount&room_id=in.(${inList})&month=eq.${encodeURIComponent(monthShort)}`).catch(() => []),
      fetchSupabaseJson(`property_default_expenses?select=room_id,default_amount&room_id=in.(${inList})`).catch(() => [])
    ]);
    const bkIds = (bookings || []).map(b => b.booking_id).filter(Boolean);
    let payments = [];
    if (bkIds.length) {
      payments = await fetchSupabaseJson(`payment_history?select=booking_id,amount,verification_status&booking_id=in.(${bkIds.map(id => `"${id}"`).join(',')})`).catch(() => []) || [];
    }
    const pm = {};
    (payments || []).forEach(p => {
      if (String(p.verification_status || '').trim().toLowerCase() === 'rejected') return;
      pm[p.booking_id] = (pm[p.booking_id] || 0) + (Number(p.amount) || 0);
    });
    const excl = ['(friends)', '(complimentary)', '(comp)', '(free)', '(owner)', '(family)'];
    const isExcluded = (b) => {
      if (!b || b.is_cancelled === true || b.is_cancelled === 'true') return true;
      const vst = String(b.verification_status || '').trim().toLowerCase();
      if (['rejected', 'pending', 'phone_verified'].includes(vst)) return true;
      if (b.show_to_investor === false) return true;
      const mode = String(b.booking_mode || '').toLowerCase();
      const name = String(b.guest_name || '').toLowerCase();
      if (String(b.booking_id || '').startsWith('BLK_') || mode.includes('blocked') || name.includes('blocked') || name.includes('🔒')) return true;
      return excl.some(k => name.includes(k) || String(b.notes || '').toLowerCase().includes(k));
    };
    const prorated = (b, paid) => {
      const ci = String(b.check_in || '').slice(0, 10), co = String(b.check_out || '').slice(0, 10);
      if (!ci || !co) return { nights: 0, rev: 0 };
      const total = Math.max(1, Math.round((new Date(co) - new Date(ci)) / 86400000));
      let mn = 0;
      for (let i = 0; i < total; i++) {
        const d = new Date(ci + 'T00:00:00'); d.setDate(d.getDate() + i);
        if (`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` === selMonth) mn++;
      }
      return { nights: mn, rev: mn ? Math.round(paid * mn / total) : 0 };
    };
    const roomName = {};
    (rooms || []).forEach(r => { roomName[r.room_id] = r.nickname || r.property_name || r.room_id; });
    let lines = [], totRev = 0, totExp = 0, totNights = 0;
    for (const rid of roomIds) {
      const bks = (bookings || []).filter(b => b.room_id === rid && !isExcluded(b));
      let rev = 0, nights = 0;
      bks.forEach(b => {
        const paid = pm[b.booking_id] > 0 ? pm[b.booking_id] : (Number(b.total_amount) || 0);
        const p = prorated(b, paid); rev += p.rev; nights += p.nights;
      });
      const expRows = (expenses || []).filter(e => e.room_id === rid);
      // Actual month expense if entered, else property defaults (Nov proper report jaisa)
      const exp = expRows.length
        ? expRows.reduce((s, e) => s + (Number(e.amount) || 0), 0)
        : (defaults || []).filter(d => d.room_id === rid).reduce((s, d) => s + (Number(d.default_amount) || 0), 0);
      const profit = rev - exp;
      const pool = profit - Math.round(profit * 30 / 100);
      totRev += rev; totExp += exp; totNights += nights;
      lines.push(`🏠 *${roomName[rid] || rid}*\n• Booked nights: ${nights} · Revenue: ₹${rev.toLocaleString('en-IN')}\n• Expenses: ₹${exp.toLocaleString('en-IN')} · Profit: ₹${profit.toLocaleString('en-IN')}\n• Investor pool (70%): ₹${pool.toLocaleString('en-IN')}`);
    }
    const totProfit = totRev - totExp;
    const totPool = totProfit - Math.round(totProfit * 30 / 100);
    const report = `📊 *Investor Report — ${monthLabel}*\nThe Unique Haven Homes\n━━━━━━━━━━━━━━\n${lines.join('\n\n')}\n━━━━━━━━━━━━━━\n*Total:* ${totNights} nights · Revenue ₹${totRev.toLocaleString('en-IN')} · Expenses ₹${totExp.toLocaleString('en-IN')}\n*Profit:* ₹${totProfit.toLocaleString('en-IN')} · *Investor pool (70%):* ₹${totPool.toLocaleString('en-IN')}\n\nDetail PDF report CRM se milegi. Dhanyavaad 🙏`;
    const token = require('crypto').randomBytes(16).toString('hex');
    const plain = report.replace(/\*/g,'').split('\n').filter(l=>l && !l.includes('━'));
    saveInvestorPdf(token,{buf:makeSimplePdf(`Investor Report - ${monthLabel}`,plain.slice(2)),filename:`Investor-Report-${monthShort}.pdf`,exp:Date.now()+7*864e5});
    await sendGroup(report.replace('Detail PDF report CRM se milegi.',`PDF download (7 din valid): https://tuhh-gw.103-169-176-42.sslip.io/api/public/investor-report/${token}.pdf`));
    return true;
  } catch (err) {
    console.warn('Investor group report warning:', err.message);
    return true;
  }
}


// 🔧 VENDOR QUERY — sirf Booking Data (staff) group me. Guest/stay/investor group me kabhi nahi.
const _vendorQueryCooldown = new Map();
function parseVendorQuery(text) {
  const t = String(text || '').toLowerCase();
  const cats = [
    ['plumber', /\b(plumber|plumbing|nal|pipeline|geyser leak|tap|flush|cistern)\b/],
    ['electrician', /\b(electrician|bijli|electric|inverter|switchboard|power trip|ac repair|ac service)\b/],
    ['carpenter', /\b(carpenter|badhai|badhaai|furniture|door lock|almirah)\b/],
    ['cleaning', /\b(cleaning|deep clean|sofa clean|sofa wash|safai)\b/]
  ];
  const cat = cats.find(([, re]) => re.test(t));
  if (!cat) return null;
  let cluster = null, areaLabel = 'sab area';
  if (/\b(chinhat|vikalp|blossom)\b/.test(t)) { cluster = 'vikalp'; areaLabel = 'Chinhat / Vikalp Khand'; }
  else if (/\b(vishesh|vishek|gomti nagar)\b/.test(t)) { cluster = 'vishesh'; areaLabel = 'Vishesh Khand, Gomti Nagar'; }
  else if (/\b(madhav|lulu|golf city|shaheed|celebrity)\b/.test(t)) { cluster = 'shaheed'; areaLabel = 'Madhav Kunj / Lulu Mall side'; }
  return { category: cat[0], cluster, areaLabel };
}
async function handleVendorQueryInBookingGroup(msg, groupJid) {
  try {
    const cfg = loadPersistentConfig() || {};
    const bookingGroupId = String(cfg.booking_group_id || '120363425834560086@g.us').trim();
    if (!bookingGroupId || groupJid !== bookingGroupId) return false; // pakki pehchan nahi to reply nahi
    if (msg.key?.fromMe) return true;
    const msgTime = Number(msg.messageTimestamp || 0);
    const nowSec = Math.floor(Date.now() / 1000);
    if (msgTime > 0 && (nowSec - msgTime > 120)) return true;
    const innerMsg = msg.message?.ephemeralMessage?.message || msg.message?.documentWithCaptionMessage?.message || msg.message;
    const text = textFromInner(innerMsg) || '';
    const q = parseVendorQuery(text);
    if (!q) return false;
    if (cfg.auto_send_enabled === false || connectionStatus !== 'connected' || !sock) return true;
    const last = Number(_vendorQueryCooldown.get(groupJid) || 0);
    if (Date.now() - last < 30 * 1000) return true;
    _vendorQueryCooldown.set(groupJid, Date.now());
    const rows = await fetchSupabaseJson('app_settings?key=eq.tuhh_vendors_directory&select=value').catch(() => []);
    let list = [];
    try { list = typeof rows?.[0]?.value === 'string' ? JSON.parse(rows[0].value) : (rows?.[0]?.value || []); } catch {}
    if (!Array.isArray(list)) list = [];
    const catWord = { plumber: 'plumber', electrician: 'electrician', carpenter: 'carpenter', cleaning: 'clean' }[q.category];
    const matched = list.filter(v => String(v.category || '').toLowerCase().includes(catWord) && (!q.cluster || v.cluster === q.cluster));
    const areaName = { vikalp: 'Chinhat / Vikalp Khand', vishesh: 'Vishesh Khand', shaheed: 'Madhav Kunj / Lulu side' };
    let reply;
    if (!matched.length) {
      reply = `🔧 *${q.category} — ${q.areaLabel}*\nIs area/category ka vendor CRM list me abhi nahi hai. Owner ko naam + number de dein, list me add ho jayega.`;
    } else {
      const lines = matched.map(v => `• *${v.name}* (${areaName[v.cluster] || v.cluster})\n  📞 ${v.phone || v.whatsapp || ''}${v.meta ? `\n  ${v.meta}` : ''}`);
      reply = `🔧 *${q.category.charAt(0).toUpperCase() + q.category.slice(1)} — ${q.areaLabel}*\n${lines.join('\n')}`;
    }
    const sent = await sock.sendMessage(groupJid, { text: reply }, { quoted: msg });
    rememberSentMessage(sent);
    recordAuditLog({ id: sent?.key?.id, to: groupJid, isGroup: true, text: reply.slice(0, 300), type: 'vendor_query_reply', status: 'sent', gateway: 'Vendor Query' });
    return true;
  } catch (err) {
    console.warn('Vendor query warning:', err.message);
    return true;
  }
}

async function handleIncomingStayGroupMessage(msg, groupJid) {
  try {
    if (await handleVendorQueryInBookingGroup(msg, groupJid)) return;
    if (await handleInvestorGroupReportRequest(msg, groupJid)) return;
    const rec = getStaySupportGroupByJid(groupJid);
    if (!rec) return;
    if (msg.key?.fromMe) return;

    const msgTime = Number(msg.messageTimestamp || 0);
    const nowSec = Math.floor(Date.now() / 1000);
    if (msgTime > 0 && (nowSec - msgTime > 120)) return;

    const rawSenderJid = msg.key?.participantAlt || msg.key?.participant || '';
    let sender10 = String(rawSenderJid || '').replace(/[^0-9]/g, '').slice(-10);
    if (rawSenderJid.endsWith('@lid') && sender10.length !== 10) {
      try {
        const pn = await sock?.signalRepository?.lidMapping?.getPNForLID?.(rawSenderJid);
        if (pn) sender10 = String(pn).replace(/\D/g, '').slice(-10);
      } catch {}
    }

    const internalSet = getInternalPhoneExclusionSet();
    if (Array.isArray(rec.staffPhones10)) {
      rec.staffPhones10.forEach(p => { if (p && p.length === 10) internalSet.add(p); });
    }
    if (sender10 && internalSet.has(sender10)) {
      return;
    }

    const innerMsg =
      msg.message?.ephemeralMessage?.message ||
      msg.message?.viewOnceMessage?.message ||
      msg.message?.viewOnceMessageV2?.message ||
      msg.message?.documentWithCaptionMessage?.message ||
      msg.message;

    const snippet = textFromInner(innerMsg) ||
      (innerMsg?.imageMessage ? (innerMsg.imageMessage.caption || '[Photo shared by guest]') :
      (innerMsg?.videoMessage ? (innerMsg.videoMessage.caption || '[Video shared by guest]') :
      (innerMsg?.audioMessage ? '[Voice note shared by guest]' : '[Message in Stay Group]')));

    recordAuditLog({
      id: msg.key?.id,
      to: groupJid,
      isGroup: true,
      text: snippet,
      type: 'stay_group_guest_msg',
      bookingId: rec.bookingIds?.[0] || null,
      guestName: rec.guestName || 'Guest',
      propertyName: rec.propDisplay || rec.subject,
      status: 'received',
      gateway: `Stay Support Group (${getHostLabel()})`
    });

    await sendBackgroundWebPush({
      title: `💬 Guest Issue/Msg · ${rec.subject}`,
      body: `${rec.guestName || 'Guest'}: ${snippet.slice(0, 110)}`,
      category: 'whatsapp',
      roomId: rec.roomIds?.[0] || null,
      page: 'bookings',
      entityId: rec.bookingIds?.[0] || groupJid,
      entityType: 'booking',
      tag: `staygrp-${groupJid}-${msgTime || nowSec}`
    }).catch(() => {});

    // ─── Automated Guest Utility Replies inside Stay Support Group (Wi-Fi & Stay Extension QR) ───
    const cfg = loadPersistentConfig() || {};
    if (cfg.auto_send_enabled === false || connectionStatus !== 'connected' || !sock) return;

    const textLower = String(snippet || '').toLowerCase();
    const isGrpReceiptProof = isPaymentProofOrCompleted(snippet, { hasImage: Boolean(innerMsg?.imageMessage), chat: null });
    if (isGrpReceiptProof) {
      const lastReplyAtGrp = Number(_stayGroupAutoReplyTs.get(groupJid) || 0);
      if (Date.now() - lastReplyAtGrp >= 30 * 1000) {
        const guestFirstGrp = extractCleanGuestFirst(rec.guestName) || 'Guest';
        _stayGroupAutoReplyTs.set(groupJid, Date.now());
        const ackSent = await sock.sendMessage(groupJid, {
          text: `Dhanyavaad *${guestFirstGrp} ji*, payment screenshot mil gaya hai. Hamari team verify karke stay details update kar rahi hai.`
        });
        rememberSentMessage(ackSent);
      }
      return;
    }

    const vehSavedGrp = await saveVehicleReplyToCrm(sender10, snippet, rec.bookingIds || []).catch(() => null);
    if (vehSavedGrp) {
      try {
        const ackG = vehSavedGrp.hasVehicle
          ? `Dhanyavaad ji, gaadi ki details CRM me save ho gayi hain (${vehSavedGrp.vehicleNumber}). Parking arrange kar di jayegi.`
          : 'Dhanyavaad ji, note kar liya hai ki gaadi nahi hai.';
        const sentVG = await sock.sendMessage(groupJid, { text: ackG }); rememberSentMessage(sentVG);
      } catch {}
      return;
    }
    const wantsWifi = /\b(wi[\s\-]?fi|wifi|password|passwd|passcode|internet|hotspot|network\s*name)\b/i.test(textLower);
    const wantsExtend = /\b(extend|extension|aur\s*ruk|extra\s*(day|night|din|raat)|one\s*more\s*(day|night|din)|1\s*more\s*(day|night)|kal\s*tak|stay\s*badh|aage\s*badh|late\s*check[\s\-]?out|continue\s*stay|book\s*for\s*today|rukna\s*hai)\b/i.test(textLower);

    if (!wantsWifi && !wantsExtend) return;
    const lastReplyAt = Number(_stayGroupAutoReplyTs.get(groupJid) || 0);
    if (Date.now() - lastReplyAt < 45 * 1000) return;

    const guestFirst = String(rec.guestName || 'Guest').trim().split(/\s+/)[0] || 'Guest';
    const primaryRoomId = rec.roomIds?.[0] || '';
    const primaryBid = rec.bookingIds?.[0] || '';
    let roomObj = null;
    if (primaryRoomId) {
      const rRows = await fetchSupabaseJson(`rooms?select=room_id,nickname,property_name,wifi_ssid,wifi_password,rent_per_night&room_id=eq.${encodeURIComponent(primaryRoomId)}&limit=1`).catch(() => []);
      if (Array.isArray(rRows) && rRows[0]) roomObj = rRows[0];
    }

    if (wantsWifi) {
      const wifiSsid = String(roomObj?.wifi_ssid || rec.wifiSsid || '').trim();
      const wifiPass = String(roomObj?.wifi_password || rec.wifiPassword || 'Airbnb.in1').trim() || 'Airbnb.in1';
      const wifiReply = wifiSsid
        ? `Namaste *${guestFirst} ji*, *${rec.propDisplay}* ka Wi-Fi:\n📶 *Network:* ${wifiSsid}\n🔑 *Password:* *${wifiPass}*`
        : `Namaste *${guestFirst} ji*, *${rec.propDisplay}* ka Wi-Fi Password: *${wifiPass}*`;
      _stayGroupAutoReplyTs.set(groupJid, Date.now());
      const sentW = await sock.sendMessage(groupJid, { text: wifiReply });
      rememberSentMessage(sentW);
      recordAuditLog({
        id: sentW?.key?.id,
        to: groupJid,
        isGroup: true,
        text: wifiReply,
        type: 'stay_group_wifi_reply',
        bookingId: primaryBid || null,
        guestName: rec.guestName || 'Guest',
        propertyName: rec.propDisplay || rec.subject,
        status: 'sent',
        gateway: `Stay Group · Wi-Fi Auto-Reply`
      });
      return;
    }

    if (wantsExtend) {
      const nMatch = textLower.match(/\b([1-7])\s*(?:day|days|din|night|nights|raat)\b/i);
      const extraNights = nMatch ? parseInt(nMatch[1], 10) : 1;
      const extFrom = String(rec.checkOut || getISTParts().dateStr).slice(0, 10);
      const extTo = addDaysIsoSafe(extFrom, extraNights);

      // Check real-time DB availability for extFrom -> extTo
      let isAvailable = true;
      let conflictGuest = '';
      if (primaryRoomId && extFrom && extTo) {
        const overlapping = await fetchSupabaseJson(
          `guest_register?select=booking_id,guest_name,check_in,check_out,booking_mode,is_cancelled&room_id=eq.${encodeURIComponent(primaryRoomId)}&check_in=lt.${extTo}&check_out=gt.${extFrom}&is_cancelled=neq.true`
        ).catch(() => []);
        const realConflict = (Array.isArray(overlapping) ? overlapping : []).find(o => {
          if (!o || o.booking_id === primaryBid) return false;
          if (/^offline-blocked$/i.test(o.booking_mode || '')) return false;
          return !/blocked slot|🔒/i.test(o.guest_name || '');
        });
        if (realConflict) {
          isAvailable = false;
          conflictGuest = realConflict.guest_name || 'another guest';
        }
      }

      let perNightRate = Number(roomObj?.rent_per_night || 0);
      if (primaryBid) {
        const bRows = await fetchSupabaseJson(`guest_register?select=per_day_rate,total_amount,check_in,check_out&booking_id=eq.${encodeURIComponent(primaryBid)}&limit=1`).catch(() => []);
        if (Array.isArray(bRows) && bRows[0]) {
          const bk = bRows[0];
          if (Number(bk.per_day_rate) > 0) perNightRate = Number(bk.per_day_rate);
          else if (Number(bk.total_amount) > 0 && bk.check_in && bk.check_out) {
            const n = Math.max(1, Math.round((new Date(bk.check_out) - new Date(bk.check_in)) / 86400000));
            perNightRate = Math.round(Number(bk.total_amount) / n);
          }
        }
      }

      _stayGroupAutoReplyTs.set(groupJid, Date.now());
      if (!isAvailable) {
        const unavailMsg =
          `Namaste *${guestFirst} ji*, *${rec.propDisplay}* me ${fmtShortDate(extFrom)} se aage already ek booked arrival hai.\n\n` +
          `Agar aap chahein toh hamari team aapko kisi dusre available stay me shift karne me help kar sakti hai — kripya yahan batayein ya +91 9194109911 par call karein.`;
        const sentU = await sock.sendMessage(groupJid, { text: unavailMsg });
        rememberSentMessage(sentU);
        return;
      }

      const estTotal = perNightRate > 0 ? (perNightRate * extraNights) : 0;
      const rateLine = estTotal > 0
        ? `💰 *Extension Charge (${extraNights} Night):* ₹${estTotal.toLocaleString('en-IN')} (₹${perNightRate.toLocaleString('en-IN')}/night)\n`
        : '';
      const pCfg = getPaymentQrConfig();
      const caption =
        `Ji *${guestFirst} ji*, *${rec.propDisplay}* ${fmtShortDate(extFrom)} – ${fmtShortDate(extTo)} ke liye *available hai*!\n\n` +
        `${rateLine}` +
        `Stay extend confirm karne ke liye kripya neeche diye Firoz ji ke QR ya number par payment karke screenshot isi group me share kar dein:\n` +
        `📲 *UPI / PhonePe / GPay:* ${pCfg.firozPhone} (${pCfg.firozUpiId})`;

      let sentExt = null;
      if (fs.existsSync(FIROZ_PAYMENT_QR_PATH)) {
        sentExt = await sock.sendMessage(groupJid, { image: fs.readFileSync(FIROZ_PAYMENT_QR_PATH), caption });
      } else {
        sentExt = await sock.sendMessage(groupJid, { text: caption });
      }
      rememberSentMessage(sentExt);
      recordAuditLog({
        id: sentExt?.key?.id,
        to: groupJid,
        isGroup: true,
        text: caption,
        type: 'stay_group_extension_qr',
        bookingId: primaryBid || null,
        guestName: rec.guestName || 'Guest',
        propertyName: rec.propDisplay || rec.subject,
        status: 'sent',
        gateway: 'Stay Group · Extension Firoz QR'
      });
      await sendBackgroundWebPush({
        title: `⏰ Stay Extension Request · ${rec.guestName || 'Guest'}`,
        body: `${rec.propDisplay} (${extFrom} → ${extTo}) — Firoz QR shared in group`,
        category: 'booking',
        roomId: primaryRoomId || null,
        page: 'bookings',
        entityId: primaryBid || groupJid,
        entityType: 'booking'
      }).catch(() => {});
    }
  } catch (err) {
    console.warn('Stay group incoming message handler warning:', err.message);
  }
}

async function buildStaySupportGroupsPlan(targetDate = null, cfg = {}) {
  const ist = getISTParts();
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(targetDate || '')) ? String(targetDate) : ist.dateStr;
  const startDate = /^\d{4}-\d{2}-\d{2}$/.test(String(cfg.stay_group_start_date || ''))
    ? String(cfg.stay_group_start_date)
    : DEFAULT_STAY_GROUP_START_DATE;
  const defAfterH = Number.isFinite(Number(cfg.stay_group_after_hour))
    ? Number(cfg.stay_group_after_hour)
    : DEFAULT_STAY_GROUP_AFTER_HOUR;
  const afterTime = parseTimeToHHMM(cfg.stay_group_after_time, defAfterH, 0);
  const afterHour = afterTime.hour;
  const isDefaultToday = (dateStr === ist.dateStr);
  const curIstMin = ist.hour * 60 + ist.minute;
  const isAfter11Am = !isDefaultToday || curIstMin >= afterTime.totalMin;

  const [bookingsRaw, roomsRaw] = await Promise.all([
    fetchSupabaseJson(`guest_register?select=*&check_in=lte.${dateStr}&check_out=gt.${dateStr}&is_cancelled=neq.true`).catch(() => []),
    fetchSupabaseJson(`rooms?select=room_id,unit_no,nickname,property_name,caretaker_name,caretaker_phone,wifi_ssid,wifi_password`).catch(() => [])
  ]);

  const roomMap = {};
  (roomsRaw || []).forEach(r => { roomMap[r.room_id] = r; });

  const store = loadStaySupportGroupsStore();
  const internalSet = getInternalPhoneExclusionSet();
  const grouped = new Map();
  const blockedSummary = [];

  for (const b of (Array.isArray(bookingsRaw) ? bookingsRaw : [])) {
    if (!isValidDispatchBooking(b)) continue;
    const ci = String(b.check_in || '').slice(0, 10);
    const co = String(b.check_out || '').slice(0, 10);
    if (!ci || !co || ci > dateStr || co <= dateStr) continue;

    const room = roomMap[b.room_id] || {};
    const propName = buildDailyPropDisplay(room, b.room_id);
    const guestDigits = resolveBookingContactDigits(b);
    const guest10 = guestDigits ? guestDigits.slice(-10) : '';

    if (ci < startDate) {
      blockedSummary.push({
        booking_id: b.booking_id,
        guest_name: b.guest_name || 'Guest',
        property: propName,
        check_in: ci,
        reason: `before_start_date (${startDate})`
      });
      continue;
    }

    if (!guestDigits || !guest10) {
      blockedSummary.push({
        booking_id: b.booking_id,
        guest_name: b.guest_name || 'Guest',
        property: propName,
        check_in: ci,
        reason: 'missing_or_masked_phone'
      });
      continue;
    }

    if (internalSet.has(guest10)) {
      blockedSummary.push({
        booking_id: b.booking_id,
        guest_name: b.guest_name || 'Guest',
        property: propName,
        check_in: ci,
        reason: 'internal_staff_phone'
      });
      continue;
    }

    const stayKey = `${guestDigits}_${ci}`;
    if (!grouped.has(stayKey)) {
      grouped.set(stayKey, {
        stayKey,
        guestPhone: guestDigits,
        guestPhone10: guest10,
        guestName: String(b.guest_name || 'Guest').trim(),
        checkIn: ci,
        checkOut: co,
        bookingIds: [],
        roomIds: [],
        propDisplays: [],
        shortPropTitles: []
      });
    }
    const g = grouped.get(stayKey);
    if (!g.bookingIds.includes(b.booking_id)) g.bookingIds.push(b.booking_id);
    if (b.room_id && !g.roomIds.includes(b.room_id)) {
      g.roomIds.push(b.room_id);
      g.propDisplays.push(propName);
      g.shortPropTitles.push(formatStayGroupPropTitle(room, b.room_id));
      if (!g.wifiSsid && room?.wifi_ssid) g.wifiSsid = String(room.wifi_ssid).trim();
      if (!g.wifiPassword || g.wifiPassword === 'Airbnb.in1') g.wifiPassword = String(room?.wifi_password || 'Airbnb.in1').trim() || 'Airbnb.in1';
    }
    if (co > g.checkOut) g.checkOut = co;
  }

  const items = [];
  for (const item of grouped.values()) {
    item.propDisplay = item.propDisplays.join(' + ');
    item.subject = buildStayGroupSubject(item.shortPropTitles, item.guestName, item.checkIn);
    const participantsInfo = resolveStayParticipantsForRooms(item.roomIds, roomMap, item.guestPhone, cfg);
    item.caretakerDisplay = participantsInfo.caretakerDisplay;
    item.participantsSummary = participantsInfo.participantsSummary;
    item.staffCount = participantsInfo.staffList.length;

    const existing = store.groups?.[item.stayKey] ||
      Object.values(store.groups || {}).find(r =>
        r && Array.isArray(r.bookingIds) && item.bookingIds.some(id => r.bookingIds.includes(id))
      );

    if (existing && existing.groupId) {
      item.status = 'created';
      item.groupId = existing.groupId;
      item.existingSubject = existing.subject;
      item.inviteLink = existing.inviteLink || null;
      item.eligibleNow = false;
    } else if (!isAfter11Am) {
      item.status = 'waiting_for_11am';
      item.eligibleNow = false;
    } else {
      item.status = 'ready';
      item.eligibleNow = true;
    }
    items.push(item);
  }

  return {
    ok: true,
    dateStr,
    startDate,
    afterHour,
    afterTime: afterTime.str,
    isAfter11Am,
    istHour: ist.hour,
    istMinute: ist.minute,
    readyCount: items.filter(x => x.eligibleNow).length,
    createdCount: items.filter(x => x.status === 'created').length,
    waiting11AmCount: items.filter(x => x.status === 'waiting_for_11am').length,
    missingPhoneCount: blockedSummary.filter(x => x.reason === 'missing_or_masked_phone').length,
    items,
    blockedSummary
  };
}

async function completeStaySupportGroupSetup(record, item, participantsInfo, opts = {}) {
  if (connectionStatus !== 'connected' || !sock || !sock.user?.id) {
    return { ok: false, reason: 'whatsapp_disconnected' };
  }
  const groupId = record?.groupId;
  if (!groupId) return { ok: false, reason: 'missing_group_id' };

  const store = loadStaySupportGroupsStore();
  const guestJid = formatJid(item.guestPhone || record.guestPhone);

  await humanPaceDelay(1200, 2000);
  const desc =
    `The Unique Haven Homes · Stay Support Group\n` +
    `Guest: ${item.guestName} | Property: ${item.propDisplay}\n` +
    `Stay: ${fmtShortDate(item.checkIn)} to ${fmtShortDate(item.checkOut)}\n` +
    `Wi-Fi: ${item.wifiSsid || 'Property Wi-Fi'} | Password: ${item.wifiPassword || 'Airbnb.in1'}\n` +
    `Booking ID: ${(item.bookingIds || []).join(', ')}\n` +
    `Caretaker: ${participantsInfo.caretakerDisplay}\n` +
    `Team: +91 ${participantsInfo.praveen10} | +91 ${participantsInfo.shahan10} | +91 ${participantsInfo.firoz10}`;
  await sock.groupUpdateDescription(groupId, desc).catch(() => {});

  if (participantsInfo.ownerMgrJids.length) {
    await sock.groupParticipantsUpdate(groupId, participantsInfo.ownerMgrJids, 'promote').catch(() => {});
  }

  // 🛡️ Guest is NEVER direct-added (removed 2026-12-31). Group stays
  // staff-only; guest gets one invite-link message via the paced
  // invite queue (11:00+ IST, 3–5 min gap, daily cap, opt-out stop).
  let inviteLink = record.inviteLink || '';
  if (!inviteLink) {
    try {
      const code = await sock.groupInviteCode(groupId);
      if (code) inviteLink = `https://chat.whatsapp.com/${code}`;
      record.inviteLink = inviteLink || null;
    } catch {}
  }

  const welcomeText = buildStayGroupWelcomeText(item, participantsInfo);
  if (!record.welcomeMsgId) {
    await humanPaceDelay(1000, 1500);
    const sentGrp = await sock.sendMessage(groupId, { text: welcomeText });
    rememberSentMessage(sentGrp);
    record.welcomeMsgId = sentGrp?.key?.id || null;
    if (record.welcomeMsgId) {
      recordAuditLog({
        id: record.welcomeMsgId,
        to: groupId,
        isGroup: true,
        text: welcomeText,
        type: 'stay_support_group_created',
        bookingId: item.bookingIds?.[0] || null,
        guestName: item.guestName,
        propertyName: item.propDisplay,
        status: 'sent',
        gateway: `Auto Stay Support Group (${opts.triggerSource || 'auto_11am_ist'})`
      });
    }
  }

  if (!record.dmInviteSent && inviteLink) {
    const q = guestInviteQueue.enqueue({
      stayKey: record.stayKey,
      bookingIds: item.bookingIds || record.bookingIds || [],
      guestPhone: item.guestPhone || record.guestPhone,
      guestName: item.guestName,
      property: item.propDisplay,
      checkIn: item.checkIn,
      checkOut: item.checkOut,
      inviteLink,
      wifiPassword: item.wifiPassword
    });
    record.dmInviteStatus = q.status;
    if (q.status === 'opted_out') record.dmInviteSkipped = 'opted_out';
    else delete record.dmInviteSkipped;
    console.log(`👥 [Stay Group] Invite ${q.status} for stay ${record.stayKey} (queue position ${q.position || '-'})`);
  }

  store.groups[record.stayKey] = record;
  store.byGroupJid[groupId] = record.stayKey;
  delete store.attempted[record.stayKey];
  saveStaySupportGroupsStore(store);

  console.log(`👥 [Stay Group Ready] ${record.subject} (${groupId}) | Guest=${item.guestPhone} | InviteStatus=${record.dmInviteStatus || '-'} | DmInviteSent=${record.dmInviteSent} | Welcome=${Boolean(record.welcomeMsgId)}`);
  return { ok: true, created: opts.isNewCreation === true, repaired: opts.isNewCreation !== true, ...record };
}

async function repairIncompleteStaySupportGroups(cfg = {}, { stayKeys = null, limit = 5, triggerSource = 'auto_repair' } = {}) {
  if (connectionStatus !== 'connected' || !sock || !sock.user?.id) {
    return { ok: false, reason: 'whatsapp_disconnected' };
  }
  const store = loadStaySupportGroupsStore();
  const hotelToday = getHotelISTParts(11).dateStr;
  const keyFilter = Array.isArray(stayKeys) && stayKeys.length ? new Set(stayKeys.map(String)) : null;

  const targets = Object.values(store.groups || {}).filter(g => {
    if (!g?.groupId || !g.stayKey) return false;
    if (keyFilter && !keyFilter.has(g.stayKey)) return false;
    if (g.checkOut && String(g.checkOut).slice(0, 10) < hotelToday) return false;
    return !g.welcomeMsgId || (!g.dmInviteSent && g.dmInviteStatus !== 'queued' && g.dmInviteStatus !== 'opted_out' && g.dmInviteStatus !== 'already_queued_or_sent');
  }).slice(0, Math.max(1, Number(limit || 5)));

  if (!targets.length) return { ok: true, repairedCount: 0, results: [] };

  const roomsRaw = await fetchSupabaseJson(`rooms?select=room_id,unit_no,nickname,property_name,caretaker_name,caretaker_phone,wifi_ssid,wifi_password`).catch(() => []);
  const roomMap = {};
  (roomsRaw || []).forEach(r => { roomMap[r.room_id] = r; });

  const results = [];
  for (let i = 0; i < targets.length; i++) {
    const rec = targets[i];
    if (i > 0) await humanPaceDelay(2500, 4000);
    const primaryRoom = roomMap[rec.roomIds?.[0]] || {};
    const wifiSsid = String(rec.wifiSsid || primaryRoom.wifi_ssid || '').trim();
    const wifiPassword = String(rec.wifiPassword || primaryRoom.wifi_password || 'Airbnb.in1').trim() || 'Airbnb.in1';
    rec.wifiSsid = wifiSsid;
    rec.wifiPassword = wifiPassword;

    const item = {
      stayKey: rec.stayKey,
      guestPhone: rec.guestPhone,
      guestName: rec.guestName,
      checkIn: rec.checkIn,
      checkOut: rec.checkOut,
      bookingIds: rec.bookingIds || [],
      roomIds: rec.roomIds || [],
      propDisplay: rec.propDisplay || buildDailyPropDisplay(primaryRoom, rec.roomIds?.[0]),
      wifiSsid,
      wifiPassword
    };
    const participantsInfo = resolveStayParticipantsForRooms(item.roomIds, roomMap, item.guestPhone, cfg);
    rec.caretakerDisplay = participantsInfo.caretakerDisplay;
    rec.staffPhones10 = participantsInfo.staffPhones10;
    const out = await completeStaySupportGroupSetup(rec, item, participantsInfo, { triggerSource, isNewCreation: false });
    results.push(out);
  }
  return { ok: true, repairedCount: results.filter(r => r?.ok).length, results };
}

async function createStaySupportGroupForItem(item, roomMap, cfg = {}, opts = {}) {
  // Auto group creation band (2027-01-02 restriction): sirf owner ke
  // manual force par bane, scheduler/watcher se kabhi nahi.
  if (!opts.force && cfg.allow_stay_group_creation !== true) {
    return { ok: false, skipped: 'group_creation_disabled_guard' };
  }
  if (_stayGroupCreationMutex) return { ok: false, reason: 'mutex_busy' };
  if (connectionStatus !== 'connected' || !sock || !sock.user?.id) return { ok: false, reason: 'whatsapp_disconnected' };

  const store = loadStaySupportGroupsStore();
  const existingRec = store.groups?.[item.stayKey];
  if (existingRec?.groupId) {
    if (!existingRec.welcomeMsgId || (!existingRec.dmInviteSent && existingRec.dmInviteStatus !== 'queued' && existingRec.dmInviteStatus !== 'opted_out')) {
      const participantsInfo = resolveStayParticipantsForRooms(item.roomIds, roomMap, item.guestPhone, cfg);
      existingRec.wifiSsid = existingRec.wifiSsid || item.wifiSsid || '';
      existingRec.wifiPassword = existingRec.wifiPassword || item.wifiPassword || 'Airbnb.in1';
      return await completeStaySupportGroupSetup(existingRec, item, participantsInfo, { ...opts, isNewCreation: false });
    }
    return { ok: true, alreadyCreated: true, groupId: existingRec.groupId };
  }

  if (!opts.force) {
    const elapsed = Date.now() - Number(store.lastGroupCreatedAt || 0);
    if (elapsed < STAY_GROUP_COOLDOWN_MS) {
      return { ok: true, deferred: 'pacing_cooldown', waitSec: Math.ceil((STAY_GROUP_COOLDOWN_MS - elapsed) / 1000) };
    }
    const prevAtt = store.attempted?.[item.stayKey];
    if (prevAtt) {
      const retryAfterMs = prevAtt.reason === 'not_on_whatsapp' ? (6 * 3600 * 1000) : (2 * 3600 * 1000);
      if (Date.now() - Number(prevAtt.lastAttemptAt || 0) < retryAfterMs) {
        return { ok: true, skipped: true, reason: prevAtt.reason || 'recent_attempt_cooldown' };
      }
    }
  }

  _stayGroupCreationMutex = true;
  try {
    const guestJid = formatJid(item.guestPhone);
    let hasWhatsApp = true;
    try {
      const checkArr = await sock.onWhatsApp(guestJid);
      if (Array.isArray(checkArr) && checkArr.length > 0 && checkArr[0]?.exists === false) {
        hasWhatsApp = false;
      }
    } catch {}

    if (!hasWhatsApp) {
      store.attempted[item.stayKey] = {
        lastAttemptAt: Date.now(),
        tries: (store.attempted?.[item.stayKey]?.tries || 0) + 1,
        reason: 'not_on_whatsapp',
        guestPhone: item.guestPhone
      };
      saveStaySupportGroupsStore(store);
      return { ok: false, skipped: true, reason: 'not_on_whatsapp', guestPhone: item.guestPhone };
    }

    const participantsInfo = resolveStayParticipantsForRooms(item.roomIds, roomMap, item.guestPhone, cfg);
    if (!participantsInfo.trustedJids.length) {
      return { ok: false, reason: 'no_trusted_staff_jids' };
    }

    // Reserve pacing slot BEFORE groupCreate so crashes/restarts NEVER double-create
    if (connectionStatus !== 'connected' || !sock || !sock.user?.id) {
      return { ok: false, reason: 'whatsapp_disconnected' };
    }
    store.lastGroupCreatedAt = Date.now();
    store.attempted[item.stayKey] = {
      lastAttemptAt: Date.now(),
      tries: (store.attempted?.[item.stayKey]?.tries || 0) + 1,
      reason: 'creating'
    };
    saveStaySupportGroupsStore(store);

    const created = await sock.groupCreate(item.subject, participantsInfo.trustedJids);
    const groupId = created?.id;
    if (!groupId) throw new Error('groupCreate did not return a group id');

    const record = {
      stayKey: item.stayKey,
      groupId,
      subject: created.subject || item.subject,
      guestName: item.guestName,
      guestPhone: item.guestPhone,
      roomIds: item.roomIds,
      propDisplay: item.propDisplay,
      bookingIds: item.bookingIds,
      checkIn: item.checkIn,
      checkOut: item.checkOut,
      wifiSsid: item.wifiSsid || '',
      wifiPassword: item.wifiPassword || 'Airbnb.in1',
      staffPhones10: participantsInfo.staffPhones10,
      caretakerDisplay: participantsInfo.caretakerDisplay,
      guestAddedDirectly: false,
      dmInviteSent: false,
      inviteLink: null,
      welcomeMsgId: null,
      createdAt: new Date().toISOString()
    };
    store.groups[item.stayKey] = record;
    store.byGroupJid[groupId] = item.stayKey;
    delete store.attempted[item.stayKey];
    saveStaySupportGroupsStore(store);

    return await completeStaySupportGroupSetup(record, item, participantsInfo, { ...opts, isNewCreation: true });
  } catch (err) {
    console.warn(`⚠️ [Stay Group] Create failed for ${item.stayKey}:`, err.message);
    if (SafetyLimits.isRestrictionError(err)) {
      // Restriction signal: trip breaker, pause automation, no retry.
      waSafety.tripCircuitBreaker('group_create_restriction', err);
    }
    const freshStore = loadStaySupportGroupsStore();
    freshStore.attempted[item.stayKey] = {
      lastAttemptAt: Date.now(),
      tries: (freshStore.attempted?.[item.stayKey]?.tries || 0) + 1,
      reason: err.message
    };
    saveStaySupportGroupsStore(freshStore);
    return { ok: false, error: err.message };
  } finally {
    _stayGroupCreationMutex = false;
  }
}

async function checkStaySupportGroupForBooking(b, cfg = {}, opts = {}) {
  if (!b || !isValidDispatchBooking(b)) return { ok: false, skipped: 'invalid_booking' };
  if (cfg.auto_send_enabled === false || cfg.send_stay_support_groups === false) return { ok: false, skipped: 'disabled' };
  // 2027-01-02: group-create par rate-overlimit + session logout hua.
  // Auto group creation band hai jab tak owner khud allow na kare.
  // Investor/AI/existing-group send isse affect nahi hota.
  if (cfg.allow_stay_group_creation !== true) return { ok: false, skipped: 'group_creation_disabled_guard' };
  if (connectionStatus !== 'connected' || !sock) return { ok: false, skipped: 'whatsapp_disconnected' };

  const ist = getISTParts();
  const hotelToday = getHotelISTParts(11).dateStr;
  const startDate = /^\d{4}-\d{2}-\d{2}$/.test(String(cfg.stay_group_start_date || ''))
    ? String(cfg.stay_group_start_date)
    : DEFAULT_STAY_GROUP_START_DATE;
  const defAfterH = Number.isFinite(Number(cfg.stay_group_after_hour))
    ? Number(cfg.stay_group_after_hour)
    : DEFAULT_STAY_GROUP_AFTER_HOUR;
  const afterTime = parseTimeToHHMM(cfg.stay_group_after_time, defAfterH, 0);

  const ci = String(b.check_in || '').slice(0, 10);
  const co = String(b.check_out || '').slice(0, 10);
  // Allow newly phoned active overnight stays (checking out after hotelToday rollover, e.g. Dec 26–27) to trigger cleanly!
  const allowRecentLivePhone = opts.phoneNewlyUpdated === true || opts.fromBookingUpdatedApi === true;
  if (!ci || (!allowRecentLivePhone && ci < startDate)) return { ok: true, deferred: 'before_start_date', startDate };
  if (allowRecentLivePhone && ci < '2026-12-26') return { ok: true, deferred: 'before_start_date', startDate };
  if (ci > ist.dateStr || co <= hotelToday) return { ok: true, deferred: 'not_active_stay_day', checkIn: ci, checkOut: co, hotelToday };
  if (!opts.force && (ist.hour * 60 + ist.minute) < afterTime.totalMin) {
    return { ok: true, deferred: 'waiting_for_start_time', afterTime: afterTime.str };
  }

  const guestPhone = resolveBookingContactDigits(b);
  const guest10 = guestPhone ? guestPhone.slice(-10) : '';
  if (!guestPhone || !guest10) return { ok: true, deferred: 'missing_or_masked_phone' };
  if (getInternalPhoneExclusionSet().has(guest10)) return { ok: true, skipped: 'internal_staff_phone' };

  const store = loadStaySupportGroupsStore();
  const stayKey = `${guestPhone}_${ci}`;
  const existing = store.groups?.[stayKey] ||
    Object.values(store.groups || {}).find(r => r && Array.isArray(r.bookingIds) && r.bookingIds.includes(b.booking_id));
  if (existing?.groupId) return { ok: true, alreadyCreated: true, groupId: existing.groupId };

  // Check active group plan for hotelToday if overnight booking from yesterday is still in-house before 11 AM
  const targetPlanDate = (ci <= hotelToday && co > hotelToday) ? hotelToday : ist.dateStr;
  const plan = await buildStaySupportGroupsPlan(targetPlanDate, cfg);
  let matchItem = (plan.items || []).find(it =>
    it.guestPhone === guestPhone && (it.bookingIds.includes(b.booking_id) || it.checkIn === ci)
  );

  const roomsRaw = await fetchSupabaseJson(`rooms?select=room_id,unit_no,nickname,property_name,caretaker_name,caretaker_phone,wifi_ssid,wifi_password`).catch(() => []);
  const roomMap = {};
  (roomsRaw || []).forEach(r => { roomMap[r.room_id] = r; });

  if (!matchItem && allowRecentLivePhone) {
    const room = roomMap[b.room_id] || {};
    const shortTitle = formatStayGroupPropTitle(room, b.room_id);
    matchItem = {
      stayKey,
      guestPhone,
      guestPhone10: guest10,
      guestName: String(b.guest_name || 'Guest').trim(),
      checkIn: ci,
      checkOut: co,
      bookingIds: [b.booking_id],
      roomIds: [b.room_id],
      propDisplay: buildDailyPropDisplay(room, b.room_id),
      shortPropTitles: [shortTitle],
      wifiSsid: String(room?.wifi_ssid || '').trim(),
      wifiPassword: String(room?.wifi_password || 'Airbnb.in1').trim() || 'Airbnb.in1',
      subject: buildStayGroupSubject([shortTitle], String(b.guest_name || 'Guest').trim(), ci),
      eligibleNow: true
    };
  }
  if (!matchItem) return { ok: true, skipped: 'not_in_plan' };
  if (!allowRecentLivePhone && !matchItem.eligibleNow) return { ok: true, status: matchItem.status, groupId: matchItem.groupId || null };

  return await createStaySupportGroupForItem(matchItem, roomMap, cfg, { triggerSource: allowRecentLivePhone ? 'realtime_booking_or_phone' : 'auto_scheduler' });
}

async function runStaySupportGroupsTick(cfg = {}, { force = false, triggerSource = 'auto_scheduler_11am' } = {}) {
  if (_isRunningStaySupportGroups) return { ok: false, reason: 'already_running' };
  if (connectionStatus !== 'connected' || !sock) return { ok: false, reason: 'whatsapp_disconnected' };
  if (!force && (cfg.auto_send_enabled === false || cfg.send_stay_support_groups === false)) {
    return { ok: true, skipped: true, reason: 'stay_support_groups_disabled' };
  }
  if (!force && cfg.allow_stay_group_creation !== true) {
    return { ok: true, skipped: true, reason: 'group_creation_disabled_guard' };
  }

  const ist = getISTParts();
  const defAfterH = Number.isFinite(Number(cfg.stay_group_after_hour))
    ? Number(cfg.stay_group_after_hour)
    : DEFAULT_STAY_GROUP_AFTER_HOUR;
  const afterTime = parseTimeToHHMM(cfg.stay_group_after_time, defAfterH, 0);
  if (!force && (ist.hour * 60 + ist.minute) < afterTime.totalMin) {
    return { ok: true, skipped: true, reason: 'waiting_for_start_time', afterTime: afterTime.str };
  }

  _isRunningStaySupportGroups = true;
  try {
    const plan = await buildStaySupportGroupsPlan(ist.dateStr, cfg);
    const readyItems = (plan.items || []).filter(x => x.eligibleNow);
    if (!readyItems.length) {
      await repairIncompleteStaySupportGroups(cfg, { limit: 1, triggerSource }).catch(() => {});
      return { ok: true, created: 0, waiting11Am: plan.waiting11AmCount, missingPhone: plan.missingPhoneCount };
    }

    const roomsRaw = await fetchSupabaseJson(`rooms?select=room_id,unit_no,nickname,property_name,caretaker_name,caretaker_phone,wifi_ssid,wifi_password`).catch(() => []);
    const roomMap = {};
    (roomsRaw || []).forEach(r => { roomMap[r.room_id] = r; });

    // On automatic background ticks, create AT MOST 1 group per 60s tick (anti-ban stagger!)
    const toProcess = force ? readyItems : readyItems.slice(0, 1);
    const results = [];
    for (let i = 0; i < toProcess.length; i++) {
      if (i > 0) await humanPaceDelay(45000, 60000);
      const r = await createStaySupportGroupForItem(toProcess[i], roomMap, cfg, { force: force && toProcess.length === 1, triggerSource });
      results.push(r);
    }
    return {
      ok: true,
      processed: results.length,
      created: results.filter(x => x?.created).length,
      remainingInQueue: Math.max(0, readyItems.length - toProcess.length),
      results
    };
  } finally {
    _isRunningStaySupportGroups = false;
  }
}

let _isRunningPreCheckin4h5h = false;
async function runPreCheckin4h5hSchedulerTick(cfg) {
  if (_isRunningPreCheckin4h5h) return;
  if (connectionStatus !== 'connected' || !sock) return;
  if (!cfg || cfg.auto_send_enabled === false) return;
  const preHours = Number.isFinite(Number(cfg.pre_checkin_hours_before)) ? Math.max(1, Number(cfg.pre_checkin_hours_before)) : 5;
  _isRunningPreCheckin4h5h = true;
  try {
    const ist = getISTParts();
    const todayStr = ist.dateStr;
    const tomorrowStr = new Date(Date.now() + 24 * 3600 * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const [upcomingRaw, roomsRaw] = await Promise.all([
      fetchSupabaseJson(`guest_register?select=*&check_in=gte.${todayStr}&check_in=lte.${tomorrowStr}&is_cancelled=neq.true`).catch(() => []),
      fetchSupabaseJson(`rooms?select=*`).catch(() => [])
    ]);
    const roomMap = {};
    (roomsRaw || []).forEach(r => { roomMap[r.room_id] = r; });
    const bookingGroupId = cfg.booking_group_id || '120363425834560086@g.us';

    for (const b of (Array.isArray(upcomingRaw) ? upcomingRaw : [])) {
      if (!isValidDispatchBooking(b)) continue;
      const bid = String(b.booking_id);
      const ciMs = getCheckInIstEpochMs(b.check_in, b.check_in_time || '14:00');
      if (!ciMs) continue;
      const hoursLeft = (ciMs - Date.now()) / 3600000;
      // Trigger window: configured preHours before check-in up to 4 hours after check-in time
      if (hoursLeft > preHours || hoursLeft < -4) continue;

      const room = roomMap[b.room_id] || null;
      const propName = room?.nickname || room?.property_name || b.room_id || 'TUHH Homestay';
      const ciTimeLabel = b.check_in_time || '2:00 PM';

      // 1) Send deferred Booking Data Group alert (4-5h before check-in)
      if (cfg.send_booking_group !== false && bookingGroupId && !isBookingEventAlreadyDispatched(bid, 'groupSent')) {
        try {
          const payRows = await fetchSupabaseJson(`payment_history?booking_id=eq.${encodeURIComponent(bid)}&verification_status=neq.rejected&select=amount`).catch(() => []);
          const paidAmt = (Array.isArray(payRows) ? payRows : []).reduce((s, p) => s + Number(p.amount || 0), 0);
          const grpText = buildVpsBookingGroupAlertText(b, room, paidAmt);
          const sentGrp = await sock.sendMessage(formatJid(bookingGroupId), { text: grpText });
          rememberSentMessage(sentGrp);
          markBookingEventDispatched(bid, 'groupSent');
          recordAuditLog({
            id: sentGrp?.key?.id,
            to: bookingGroupId,
            isGroup: true,
            text: grpText,
            type: 'new_booking_group',
            bookingId: bid,
            guestName: b.guest_name || 'Guest',
            propertyName: propName,
            status: 'sent',
            gateway: `4-5h Pre-Checkin Group Scheduler (${getHostLabel()})`
          });
          await humanPaceDelay(1200, 2200);
        } catch (e) {
          console.warn(`⚠️ 4-5h Pre-Checkin group alert failed for ${bid}:`, e.message);
        }
      }

      // 2) Send Same-Day Pre-Checkin Guest Reminder ("Aaj aapki booking hai, check-in 2 PM par hai")
      const guestPhone = resolveBookingContactDigits(b);
      if (cfg.send_welcome !== false && guestPhone && !isBookingEventAlreadyDispatched(bid, 'preCheckinReminderSent')) {
        try {
          const mapLink = resolveBotMapLink(room, b.room_id);
          const cluster = resolveClusterContacts(b.room_id, room, cfg);
          const ctNames = cluster.caretakers.map(c => c.name).join(' & ');
          const ctPhones = cluster.caretakers.map(c => c.phone).join(' / ');
          const remMsg = sanitizeGuestReplyText(
`*THE UNIQUE HAVEN HOMES*
Namaste ${(b.guest_name || 'Guest').trim()} ji,
Yaad dilane ke liye message kar rahe hain — aapki *aaj* (${fmtShortDate(b.check_in)}) *${propName}* me booking hai!

Check-in Time: *${ciTimeLabel}*
Google Maps: ${mapLink}
Caretaker: ${ctNames} (${ctPhones})
Support: 9450055554 / 8299600709

Pahunchne se 15-20 min pehle caretaker ko call kar lein taaki keys & flat ready rahe. Happy Stay!`
          );
          const logoFile = resolveBrandLogoFile();
          const sentRem = logoFile
            ? await sock.sendMessage(formatJid(guestPhone), { image: fs.readFileSync(logoFile), caption: remMsg })
            : await sock.sendMessage(formatJid(guestPhone), { text: remMsg });
          rememberSentMessage(sentRem);
          markBookingEventDispatched(bid, 'preCheckinReminderSent');
          recordAuditLog({
            id: sentRem?.key?.id,
            to: guestPhone,
            isGroup: false,
            text: remMsg,
            type: 'pre_checkin_4h_reminder',
            bookingId: bid,
            guestName: b.guest_name || 'Guest',
            propertyName: propName,
            status: 'sent',
            gateway: `4-5h Pre-Checkin Guest Reminder (${getHostLabel()})`
          });
          appendOutgoingToChatStore(guestPhone, b.guest_name || 'Guest', sentRem?.key?.id, remMsg);
          await humanPaceDelay(1500, 2600);
        } catch (e) {
          console.warn(`⚠️ 4-5h Pre-Checkin guest reminder failed for ${bid}:`, e.message);
        }
      }
    }
  } finally {
    _isRunningPreCheckin4h5h = false;
  }
}

let _isRunningDailySchedulerTick = false;
async function runDailySchedulerTick() {
  if (_isRunningDailySchedulerTick) return;
  if (connectionStatus !== 'connected' || !sock) return;
  if (global._waConnectedAt && Date.now() - global._waConnectedAt < 5 * 60 * 1000) return; // quiet period after connect
  const cfg = loadPersistentConfig() || {};
  if (cfg.auto_send_enabled === false) return;

  _isRunningDailySchedulerTick = true;
  try {
    const ist = getISTParts();
    const hotelIst = getHotelISTParts();
    updateDailyLedger(l => {
      if (!l[ist.dateStr]) l[ist.dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
      if (!l[hotelIst.dateStr]) l[hotelIst.dateStr] = { guests: [], investors: [], investorStatus: {}, reminded1230: false, motorSlots: [] };
    });

    // -1) 4-5 Hours Pre-Checkin Dispatcher (Deferred Booking Data Group + Same-day Guest Check-in Reminder)
    await runPreCheckin4h5hSchedulerTick(cfg).catch(() => {});

    // -0.5) Auto Stay Support WhatsApp Groups (From configured date & after configured time IST · Staggered Anti-Ban Safe)
    await runStaySupportGroupsTick(cfg, { force: false, triggerSource: 'auto_11am_ist' }).catch(() => {});

    // 0) Periodic Motor Duty Reminder in 📒Booking Data Group (default every 3h starting 00:00 IST)
    if (cfg.motor_reminder_3h_enabled !== false) {
      await runMotorReminder3hDispatch({ force: false, triggerSource: 'auto_3h_ist' });
    }

    // 0b) Daily "Aaj Checkout Hai" List in 📒Booking Data Group (default 09:30 IST)
    if (isWithinDailyScheduleWindow(ist, cfg.checkout_list_time, 9, 30, 75) && cfg.send_daily_checkout_list !== false && !loadDailyLedger()[ist.dateStr]?.checkoutListSent) {
      await runDailyCheckoutListDispatch({ force: false, triggerSource: 'auto_930am_ist' });
    }

    // 0b-1.5) 10:00 AM Checkout Reminder + Stay Extension & Firoz QR Prompt (inside Guest Stay Group / DM fallback)
    if (isWithinDailyScheduleWindow(ist, cfg.checkout_10am_reminder_time, 10, 0, 70) && cfg.send_10am_checkout_reminder !== false) {
      await runDaily10AmCheckoutReminderDispatch({ force: false, triggerSource: 'auto_10am_ist' });
    }

    // 0b-2) Post-Checkout Thank-You & 5-Star Google Review Link to Checked-out Guests (default 11:15 IST)
    if (isWithinDailyScheduleWindow(ist, cfg.checkout_review_time, 11, 15, 75) && cfg.send_checkout_review !== false) {
      await runDailyCheckoutReviewDispatch({ force: false, triggerSource: 'auto_1115am_ist' });
    }

    // 0c) Property-Wise Individual Caretaker Notifications (default 09:00 Checkout+Due, 12:30 Check-In Kiosk, 21:00 Night Due+Prep)
    if (cfg.caretaker_alerts_enabled !== false) {
      if (isWithinDailyScheduleWindow(ist, cfg.caretaker_morning_time, 9, 0, 75) && !loadDailyLedger()[ist.dateStr]?.caretakerMorningSent) {
        await runCaretakerAlertsDispatch({ slot: 'morning_checkout', force: false, triggerSource: 'auto_9am_ist' });
      }
      if (isWithinDailyScheduleWindow(ist, cfg.caretaker_kiosk_time, 12, 30, 75) && !loadDailyLedger()[ist.dateStr]?.caretakerKioskSent) {
        await runCaretakerAlertsDispatch({ slot: 'kiosk_checkin', force: false, triggerSource: 'auto_1230pm_ist' });
      }
      if (isWithinDailyScheduleWindow(ist, cfg.caretaker_night_time, 21, 0, 75) && !loadDailyLedger()[ist.dateStr]?.caretakerNightSent) {
        await runCaretakerAlertsDispatch({ slot: 'night_due', force: false, triggerSource: 'auto_9pm_ist' });
      }
    }

    // 1) Optional 12:30 PM Reminder ONLY if 1:00 PM auto guest check-in pass is enabled
    if (cfg.send_daily_1pm_checkin === true && cfg.laptop_reminder_1230_enabled !== false && ist.hour === 12 && ist.minute >= 30 && !loadDailyLedger()[ist.dateStr]?.reminded1230) {
      updateDailyLedger(l => {
        if (!l[ist.dateStr]) l[ist.dateStr] = { guests: [], investors: [], reminded1230: false, motorSlots: [] };
        l[ist.dateStr].reminded1230 = true;
      });
      const phones = String(cfg.reminder_phones || '919454470872')
        .split(',')
        .map(s => s.replace(/\D/g, ''))
        .filter(s => s.length >= 10);
      if (phones.length) {
        const remText = `💻 *TUHH Reminder (12:30 PM):* 30 mins me aaj ke Guests ko Caretaker & Maps auto-send honge. Kripya WhatsApp Gateway ON rakhein!`;
        for (const ph of phones) {
          try {
            const sent = await sock.sendMessage(formatJid(ph), { text: remText });
            recordAuditLog({
              id: sent?.key?.id,
              to: ph,
              isGroup: false,
              text: remText,
              type: 'laptop_reminder_1230',
              guestName: 'Admin 12:30 Reminder',
              status: 'sent',
              gateway: 'Auto 12:30 PM Scheduler (+91 9194109911)'
            });
          } catch (e) {}
        }
      }
    }

    // 2) Daily Guest Check-in Pass Batch (Strictly opt-in: default 13:00 IST)
    if (cfg.send_daily_1pm_checkin === true && isWithinDailyScheduleWindow(ist, cfg.daily_1pm_checkin_time, 13, 0, 120) && !loadDailyLedger()[hotelIst.dateStr]?.daily1pmGuestsDone) {
      updateDailyLedger(l => {
        if (!l[hotelIst.dateStr]) l[hotelIst.dateStr] = { guests: [], investors: [], reminded1230: false };
        l[hotelIst.dateStr].daily1pmGuestsDone = true;
      });
      await runDaily1PmDispatch({ force: false, triggerSource: 'auto_1pm_ist', guestsOnly: true });
    }

    // 3) Daily Vehicle Collection Batch (default 14:30 IST) + Post-Booking Delayed Car Prompt
    const carBatchT = parseTimeToHHMM(cfg.car_reg_time, 14, 30);
    const curMinIst = ist.hour * 60 + ist.minute;
    const isAfterCarBatchStart = curMinIst >= carBatchT.totalMin && ist.hour < 22;
    if (cfg.send_daily_6pm_vehicle !== false && isAfterCarBatchStart) {
      await runPendingPostBookingVehicleDispatches().catch(() => {});
      if (isWithinDailyScheduleWindow(ist, cfg.car_reg_time, 14, 30, 90) && !loadDailyLedger()[hotelIst.dateStr]?.carBatchDone) {
        updateDailyLedger(l => {
          if (!l[hotelIst.dateStr]) l[hotelIst.dateStr] = { guests: [], investors: [], reminded1230: false };
          l[hotelIst.dateStr].carBatchDone = true;
        });
        await runDaily6PmVehicleDispatch({ force: false, triggerSource: 'auto_post2pm_ist' });
      }
    }

    // 4) Daily Caretaker + Owners Contacts to All Active Guests (default 14:00 IST)
    if (cfg.send_daily_7pm_guest_details !== false && isWithinDailyScheduleWindow(ist, cfg.caretaker_contacts_time, 14, 0, 75) && !loadDailyLedger()[hotelIst.dateStr]?.contactsBatchDone) {
      updateDailyLedger(l => {
        if (!l[hotelIst.dateStr]) l[hotelIst.dateStr] = { guests: [], investors: [], reminded1230: false };
        l[hotelIst.dateStr].contactsBatchDone = true;
      });
      await runDaily7PmGuestDetailsDispatch({ force: false, triggerSource: 'auto_2pm_ist' });
    }

    // 4b) Daily Pending Payment & ID Collection Alert in 📒Booking Data Group (default 20:00 IST)
    if (isWithinDailyScheduleWindow(ist, cfg.pending_pay_id_time, 20, 0, 65) && cfg.pending_pay_id_8pm_enabled !== false && !loadDailyLedger()[hotelIst.dateStr]?.pendingPayId8pmSent) {
      await run8PmPendingPayIdDispatch({ force: false, triggerSource: 'auto_8pm_ist' });
    }

    // 4c) Daily Car Photo Reminder (Aniket, Shuaib & Arman) in 📒Booking Data Group (default 22:00 IST)
    if (isWithinDailyScheduleWindow(ist, cfg.car_photo_reminder_time, 22, 0, 65) && cfg.car_photo_10pm_enabled !== false && !loadDailyLedger()[hotelIst.dateStr]?.carPhoto10pmSent) {
      await run10PmCarPhotoReminderDispatch({ force: false, triggerSource: 'auto_10pm_ist' });
    }

    // 5) Night Investor Report Reminder & Instant Dispatch (default 23:00 IST)
    if (isWithinDailyScheduleWindow(ist, cfg.investor_reminder_time, 23, 0, 58)) {
      if (cfg.send_investor_booking === true && cfg.require_investor_preview !== true) {
        await runDaily1PmDispatch({ force: false, triggerSource: 'auto_23h_investor', investorsOnly: true });
      } else if (cfg.investor_reminder_11pm_enabled !== false && !loadDailyLedger()[hotelIst.dateStr]?.reminded11pmInvestor) {
        updateDailyLedger(l => {
          if (!l[hotelIst.dateStr]) l[hotelIst.dateStr] = { guests: [], investors: [], investorStatus: {}, reminded1230: false };
          l[hotelIst.dateStr].reminded11pmInvestor = true;
        });
        try {
          const plan = await buildInvestorDispatchPlan(hotelIst.dateStr, cfg);
          const unsentItems = (plan.items || []).filter(x => !x.alreadySent);
          if (unsentItems.length > 0) {
            const phones = String(cfg.reminder_phones || '919454470872')
              .split(',')
              .map(s => s.replace(/\D/g, ''))
              .filter(s => s.length >= 10);
            const gwPublic = (cfg.gateway_url && !cfg.gateway_url.includes('localhost') && !cfg.gateway_url.includes('onrender.com') ? cfg.gateway_url : 'https://wa.uniquehavenhomesstay.com').replace(/\/+$/, '');
            const remT = parseTimeToHHMM(cfg.investor_reminder_time, 23, 0).str;
            const remText =
`⏰ *TUHH ${remT} Investor Reminder (${plan.dateLabel})*
Aaj ke *${unsentItems.length}* Investor/Owner groups (Booked + Khali) share karna baaki hai.
*(Late-night guests ke liye morning catch-up reminder bhi set hai.)*
CRM me *"Send to Investors"* kholein ya preview dekhein:
🔗 ${gwPublic}/preview`;
            for (const ph of phones) {
              try {
                const sent = await sock.sendMessage(formatJid(ph), { text: remText });
                recordAuditLog({
                  id: sent?.key?.id,
                  to: ph,
                  isGroup: false,
                  text: remText,
                  type: 'investor_reminder_11pm',
                  guestName: 'Admin Investor Reminder',
                  status: 'sent',
                  gateway: `Auto ${remT} Scheduler (+91 9194109911)`
                });
              } catch (e) {}
            }
          }
        } catch (e) {
          console.warn('Night Investor reminder check error:', e.message);
        }
      }
    }

    // 5b) Scheduled Auto-Send Any Unsent / Pending Investor Updates (default 23:59 IST with 10-min rollover window)
    if (isWithinDailyScheduleWindow(ist, cfg.investor_auto_time, 23, 59, 10) && cfg.auto_1159pm_investor_enabled !== false && !loadDailyLedger()[hotelIst.dateStr]?.auto1159pmInvestorDone) {
      await runAuto1159PmPendingInvestorsDispatch({ force: false, triggerSource: 'auto_1159pm_ist' });
    }

    // 6) Morning Catch-up Investor Auto-Send / Check (Before 11:00 AM Hotel Rollover · default 10:00 IST)
    if (cfg.auto_1159pm_investor_enabled !== false && cfg.auto_10am_investor_enabled !== false && isWithinDailyScheduleWindow(ist, cfg.investor_morning_time, 10, 0, 55) && !loadDailyLedger()[hotelIst.dateStr]?.auto10amInvestorDone) {
      updateDailyLedger(l => {
        if (!l[hotelIst.dateStr]) l[hotelIst.dateStr] = { guests: [], investors: [], investorStatus: {}, reminded1230: false };
        l[hotelIst.dateStr].auto10amInvestorDone = true;
      });
      await runAuto1159PmPendingInvestorsDispatch({ force: false, triggerSource: 'auto_10am_ist' });
    } else if (cfg.investor_reminder_11pm_enabled !== false && (cfg.auto_1159pm_investor_enabled === false || cfg.auto_10am_investor_enabled === false) && isWithinDailyScheduleWindow(ist, cfg.investor_morning_reminder_time, 10, 0, 55) && !loadDailyLedger()[hotelIst.dateStr]?.reminded10amInvestor) {
      updateDailyLedger(l => {
        if (!l[hotelIst.dateStr]) l[hotelIst.dateStr] = { guests: [], investors: [], investorStatus: {}, reminded1230: false };
        l[hotelIst.dateStr].reminded10amInvestor = true;
      });
      try {
        const plan = await buildInvestorDispatchPlan(hotelIst.dateStr, cfg);
        const unsentItems = (plan.items || []).filter(x => !x.alreadySent);
        const upgradedCount = unsentItems.filter(x => x.upgradedFromKhali).length;
        if (unsentItems.length > 0) {
          const phones = String(cfg.reminder_phones || '919454470872')
            .split(',')
            .map(s => s.replace(/\D/g, ''))
            .filter(s => s.length >= 10);
          const gwPublic = (cfg.gateway_url && !cfg.gateway_url.includes('localhost') && !cfg.gateway_url.includes('onrender.com') ? cfg.gateway_url : 'https://wa.uniquehavenhomesstay.com').replace(/\/+$/, '');
          const mRemT = parseTimeToHHMM(cfg.investor_morning_reminder_time, 10, 0).str;
          const remText =
`☀️ *TUHH ${mRemT} Morning Investor Check (${plan.dateLabel})*
Kal raat ke late-night / pending *${unsentItems.length}* Investor updates${upgradedCount ? ` (*${upgradedCount}* Pehle Khali → Ab Booked)` : ''} share karne ke liye ready hain!
🔗 ${gwPublic}/preview`;
          for (const ph of phones) {
            try {
              const sent = await sock.sendMessage(formatJid(ph), { text: remText });
              recordAuditLog({
                id: sent?.key?.id,
                to: ph,
                isGroup: false,
                text: remText,
                type: 'investor_reminder_10am',
                guestName: 'Admin Morning Investor Check',
                status: 'sent',
                gateway: `Auto ${mRemT} Morning Scheduler (+91 9194109911)`
              });
            } catch (e) {}
          }
        }
      } catch (e) {
        console.warn('Morning Investor catch-up check error:', e.message);
      }
    }
  } finally {
    _isRunningDailySchedulerTick = false;
  }
}

app.get('/preview', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const ist = getISTParts();
  const hotelIst = getHotelISTParts();
  const isRolloverWindow = hotelIst.dateStr !== ist.dateStr;
  const reqDate = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query?.date || '')) ? String(req.query.date) : hotelIst.dateStr;
  res.send(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TUHH — Investor Message Preview</title>
<style>
  body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#F1F5F9;margin:0;padding:18px;color:#0F172A;}
  .wrap{max-width:860px;margin:0 auto;}
  .top{background:#0F172A;color:#fff;padding:16px 20px;border-radius:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:14px;}
  .controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap;}
  input[type=date]{padding:7px 10px;border-radius:8px;border:none;font-weight:700;}
  .btn{padding:8px 14px;border:none;border-radius:8px;font-weight:800;cursor:pointer;}
  .btn-blue{background:#2563EB;color:#fff;}
  .btn-green{background:#16A34A;color:#fff;}
  .card{background:#fff;border:1.5px solid #CBD5E1;border-radius:12px;padding:14px;margin-bottom:10px;}
  .card.warn{background:#FFFBEB;border-color:#F59E0B;}
  .head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;}
  .badge{font-size:11px;padding:3px 9px;border-radius:999px;font-weight:800;}
  textarea{width:100%;box-sizing:border-box;font-family:ui-monospace,Consolas,monospace;font-size:12.5px;padding:9px;border:1px solid #CBD5E1;border-radius:8px;background:#F8FAFC;}
</style></head><body><div class="wrap">
  <div id="pvAuthCard" class="card" style="max-width:400px;margin:40px auto;padding:24px;">
    <h2 style="margin:0 0 8px 0;font-size:18px;">Admin Sign-In — Investor Preview</h2>
    <p style="margin:0 0 14px 0;font-size:12.5px;color:#64748B;">Sign in with your TUHH Manager CRM credentials to load &amp; approve today's investor dispatches.</p>
    <form onsubmit="return pvSignIn(event)">
      <input id="pvEmail" type="email" required placeholder="CRM Email" style="width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #CBD5E1;border-radius:8px;margin-bottom:8px;" />
      <input id="pvPass" type="password" required placeholder="Password" style="width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #CBD5E1;border-radius:8px;margin-bottom:10px;" />
      <div id="pvErr" style="color:#DC2626;font-size:12px;margin-bottom:8px;display:none;"></div>
      <button id="pvLoginBtn" type="submit" class="btn btn-green" style="width:100%;">Sign In &amp; Load Preview</button>
    </form>
  </div>
  <div id="pvMain" style="display:none;">
    <div class="top">
      <div>
        <div style="font-size:17px;font-weight:900;">📤 TUHH Send to Investors (Booked + Khali)</div>
        <div style="font-size:12px;color:#CBD5E1;margin-top:2px;">Jo property book nahi hai unhe Khali jayega · Dobara send karne par sirf Pehle-Khali → Ab-Booked groups me jayega${isRolloverWindow ? ` · <span style="color:#FDE047;font-weight:800;">🏨 Hotel Day: ${hotelIst.dayLabel} (11 AM tak same date)</span>` : ''}</div>
      </div>
      <div class="controls">
        <input type="date" id="dt" value="${reqDate}" onchange="loadPlan()" />
        <button class="btn btn-blue" onclick="document.getElementById('dt').value='${hotelIst.dateStr}';loadPlan()">Today</button>
        <button class="btn btn-green" id="sendBtn" onclick="sendSelected()">🚀 Send Pending Updates</button>
      </div>
    </div>
    <div id="summary" style="margin-bottom:10px;font-size:13px;font-weight:700;color:#334155;">Loading preview...</div>
    <div id="list"></div>
  </div>
</div>
<script>
const SB_URL = '${SUPABASE_URL}';
const SB_ANON = '${SUPABASE_PUBLIC_ANON_KEY}';
const TOK_KEY = 'tuhh_gw_staff_token';
let plan = null;
function esc(s){return String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function getTok(){ return sessionStorage.getItem(TOK_KEY) || ''; }
function authHdrs(){ const t=getTok(); return t ? { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' }; }
function pvSignOut(){ sessionStorage.removeItem(TOK_KEY); document.getElementById('pvMain').style.display='none'; document.getElementById('pvAuthCard').style.display='block'; }
async function pvSignIn(e){
  e.preventDefault();
  const btn=document.getElementById('pvLoginBtn'), err=document.getElementById('pvErr');
  btn.disabled=true; err.style.display='none';
  try{
    const r = await fetch(SB_URL + '/auth/v1/token?grant_type=password', {
      method:'POST', headers:{ apikey: SB_ANON, 'Content-Type':'application/json' },
      body: JSON.stringify({ email: document.getElementById('pvEmail').value.trim(), password: document.getElementById('pvPass').value })
    });
    const d = await r.json();
    if(!r.ok || !d.access_token) throw new Error(d.error_description || d.msg || 'Sign-in failed');
    sessionStorage.setItem(TOK_KEY, d.access_token);
    document.getElementById('pvAuthCard').style.display='none';
    document.getElementById('pvMain').style.display='block';
    await loadPlan();
  } catch(ex){ err.textContent = ex.message; err.style.display='block'; }
  finally { btn.disabled=false; }
}
async function loadPlan(){
  if(!getTok()) return;
  const d = document.getElementById('dt').value;
  document.getElementById('summary').textContent = '⏳ Loading ' + d + '...';
  const resp = await fetch('/api/preview-daily-1pm?date=' + encodeURIComponent(d), { headers: authHdrs() });
  if(resp.status === 401 || resp.status === 403){ pvSignOut(); return; }
  const r = await resp.json();
  plan = r;
  if(!r.ok){ document.getElementById('summary').textContent = '❌ ' + (r.error||'Error'); return; }
  document.getElementById('summary').innerHTML = 'Date: <b>' + esc(r.dateLabel) + '</b> · Booked: <b>' + (r.totalBooked||0) + '</b> · Khali: <b>' + (r.totalKhali||0) + '</b> · Pending: <b style="color:#4F46E5;">' + (r.totalPending||0) + '</b>';
  document.getElementById('list').innerHTML = (r.items||[]).map((it,i)=>\`
    <div class="card \${it.isZeroAmount && !it.isKhali?'warn':''}" style="opacity:\${it.alreadySent?0.7:1}">
      <div class="head">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:800;">
          <input type="checkbox" class="chk" data-i="\${i}" \${it.alreadySent||(it.isZeroAmount&&!it.isKhali)?'':'checked'} style="width:17px;height:17px;" />
          <span>\${i+1}. 🏠 \${esc(it.property)}</span>
          <span class="badge" style="background:#EEF2FF;color:#4338CA;">💬 \${esc(it.groupSubject)}</span>
        </label>
        <div>
          \${it.isKhali?'<span class="badge" style="background:#FFEDD5;color:#C2410C;">⚪ Khali (Vacant)</span>':'<span class="badge" style="background:#DCFCE7;color:#15803D;">🟢 Booked</span>'}
          \${it.upgradedFromKhali?'<span class="badge" style="background:#FEF08A;color:#854D0E;">🔄 Khali → Booked</span>':''}
          \${it.isZeroAmount && !it.isKhali?'<span class="badge" style="background:#FEF3C7;color:#B45309;">⚠️ ₹0 Airbnb (Check/Edit)</span>':''}
          \${it.alreadySent?'<span class="badge" style="background:#E2E8F0;color:#475569;">✓ Already Sent (Skipped)</span>':''}
        </div>
      </div>
      <textarea id="txt_\${i}" rows="7">\${esc(it.message)}</textarea>
    </div>\`).join('') || '<div class="card">No active bookings for this date.</div>';
}
async function sendSelected(){
  if(!plan) return;
  const items=[];
  document.querySelectorAll('.chk').forEach(cb=>{
    if(cb.checked){ const i=Number(cb.dataset.i); const orig=plan.items[i]; const msg=document.getElementById('txt_'+i).value.trim(); if(orig&&msg) items.push({...orig,message:msg}); }
  });
  if(!items.length){ alert('Select at least 1 message!'); return; }
  if(!confirm('Send ' + items.length + ' approved messages to WhatsApp groups?')) return;
  const b=document.getElementById('sendBtn'); b.disabled=true; b.textContent='⏳ Sending...';
  try{
    const res = await fetch('/api/send-approved-investor-batch',{method:'POST',headers:authHdrs(),body:JSON.stringify({date:plan.dateStr,items})}).then(r=>r.json());
    alert(res.ok ? ('✅ Sent ' + res.sentCount + ' of ' + items.length + ' messages!') : ('❌ ' + res.error));
    await loadPlan();
  } finally { b.disabled=false; b.textContent='🚀 Approve & Send Selected'; }
}
if(getTok()){ document.getElementById('pvAuthCard').style.display='none'; document.getElementById('pvMain').style.display='block'; loadPlan(); }
</script></body></html>`);
});

app.get('/api/daily-1pm-status', (req, res) => {
  const ist = getISTParts();
  const hotelIst = getHotelISTParts();
  const ledger = loadDailyLedger();
  res.json({
    ok: true,
    istDate: ist.dateStr,
    hotelDate: hotelIst.dateStr,
    hotelDateLabel: hotelIst.dayLabel,
    rolloverHour: 11,
    istTime: `${String(ist.hour).padStart(2, '0')}:${String(ist.minute).padStart(2, '0')} IST`,
    todayLedger: ledger[hotelIst.dateStr] || { guests: [], investors: [], reminded1230: false }
  });
});

app.get('/api/preview-daily-1pm', async (req, res) => {
  try {
    const cfg = loadPersistentConfig() || {};
    const plan = await buildInvestorDispatchPlan(req.query?.date, cfg);
    res.json({ ok: true, ...plan });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/send-approved-investor-batch', async (req, res) => {
  if (connectionStatus !== 'connected' || !sock) {
    return res.status(503).json({ ok: false, error: 'WhatsApp is not connected yet.' });
  }
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  if (!items.length) {
    return res.status(400).json({ ok: false, error: 'No approved messages selected.' });
  }
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.date || '')) ? String(req.body.date) : getHotelISTParts().dateStr;
  const ledger = loadDailyLedger();
  if (!ledger[dateStr]) ledger[dateStr] = { guests: [], investors: [], investorStatus: {}, reminded1230: false };
  if (!ledger[dateStr].investorStatus) ledger[dateStr].investorStatus = {};

  const results = [];
  for (const item of items) {
    if (!item.targetGroup || !item.message || !String(item.message).trim()) continue;
    const stMapKey = item.stateMapKey || `${item.room_id}_${item.targetGroup}`;
    const newSt = item.statusKey || (item.isKhali ? 'khali' : `booked:${item.booking_id || ''}`);
    const prevSt = ledger[dateStr].investorStatus[stMapKey] || '';

    // Prevent duplicate re-send unless upgrading from 'khali' -> 'booked:*' or explicitly forced
    if (!req.body?.forceResend) {
      if (item.isKhali && prevSt) {
        results.push({ ok: true, skipped: true, room_id: item.room_id, group: item.groupSubject || item.targetGroup, reason: 'already_sent' });
        continue;
      }
      if (!item.isKhali && prevSt === newSt) {
        results.push({ ok: true, skipped: true, room_id: item.room_id, group: item.groupSubject || item.targetGroup, reason: 'already_sent' });
        continue;
      }
    }

    try {
      const sent = await Promise.race([sock.sendMessage(item.targetGroup, { text: item.message }), new Promise((_,rej)=>setTimeout(()=>rej(new Error("investor_send_timeout_120s")),120000))]);
      rememberSentMessage(sent);
      if (item.invKey && !ledger[dateStr].investors.includes(item.invKey)) {
        ledger[dateStr].investors.push(item.invKey);
      }
      ledger[dateStr].investorStatus[stMapKey] = newSt;
      saveDailyLedger(ledger);
      recordAuditLog({
        id: sent?.key?.id,
        to: item.targetGroup,
        isGroup: true,
        text: item.message,
        type: 'new_booking_investor',
        bookingId: item.booking_id,
        guestName: `Investor (${item.property || item.room_id || ''})`,
        propertyName: item.property || item.room_id,
        status: 'sent',
        gateway: 'Send to Investors (+91 9194109911)'
      });
      results.push({ ok: true, room_id: item.room_id, isKhali: !!item.isKhali, upgradedFromKhali: prevSt === 'khali' && !item.isKhali, group: item.groupSubject || item.targetGroup, messageId: sent?.key?.id });
      await humanPaceDelay(1500, 3000);
    } catch (err) {
      results.push({ ok: false, room_id: item.room_id, group: item.groupSubject || item.targetGroup, error: err.message });
    }
  }
  res.json({ ok: true, sentCount: results.filter(r => r.ok && !r.skipped).length, skippedCount: results.filter(r => r.skipped).length, results });
});

let _investorSendRunning=false;
app.post('/api/send-investors-smart', async (req, res) => {
  if (_investorSendRunning) return res.status(409).json({ok:false,error:'investor_send_already_running'});
  _investorSendRunning=true;
  res.on('finish',()=>{_investorSendRunning=false;});
  if (connectionStatus !== 'connected' || !sock) {
    return res.status(503).json({ ok: false, error: 'WhatsApp is not connected yet.' });
  }
  try {
    const cfg = loadPersistentConfig() || {};
    const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.date || '')) ? String(req.body.date) : getHotelISTParts().dateStr;
    const plan = await buildInvestorDispatchPlan(dateStr, cfg);
    const ledger = loadDailyLedger();
    if (!ledger[dateStr]) ledger[dateStr] = { guests: [], investors: [], investorStatus: {}, reminded1230: false };
    if (!ledger[dateStr].investorStatus) ledger[dateStr].investorStatus = {};

    const toSend = (plan.items || []).filter(it => !it.alreadySent && !it.isZeroAmount);
    const skippedCount = (plan.items || []).filter(it => it.alreadySent).length;
    const results = [];

    for (const item of toSend) {
      if (!item.targetGroup || !item.message || !String(item.message).trim()) continue;
      try {
        const sent = await Promise.race([sock.sendMessage(item.targetGroup, { text: item.message }), new Promise((_,rej)=>setTimeout(()=>rej(new Error("investor_send_timeout_120s")),120000))]);
        rememberSentMessage(sent);
        if (item.invKey && !ledger[dateStr].investors.includes(item.invKey)) {
          ledger[dateStr].investors.push(item.invKey);
        }
        ledger[dateStr].investorStatus[item.stateMapKey] = item.statusKey;
        saveDailyLedger(ledger);
        recordAuditLog({
          id: sent?.key?.id,
          to: item.targetGroup,
          isGroup: true,
          text: item.message,
          type: 'new_booking_investor',
          bookingId: item.booking_id,
          guestName: `Investor (${item.property || item.room_id || ''})`,
          propertyName: item.property || item.room_id,
          status: 'sent',
          gateway: '1-Click Send to Investors (+91 9194109911)'
        });
        results.push({ ok: true, room_id: item.room_id, isKhali: !!item.isKhali, upgradedFromKhali: !!item.upgradedFromKhali, group: item.groupSubject || item.targetGroup, messageId: sent?.key?.id });
        await humanPaceDelay(1500, 3000);
      } catch (err) {
        results.push({ ok: false, room_id: item.room_id, isKhali: !!item.isKhali, group: item.groupSubject || item.targetGroup, error: err.message });
      }
    }

    const okRows = results.filter(r => r.ok);
    res.json({
      ok: true,
      dateStr: plan.dateStr,
      dateLabel: plan.dateLabel,
      sentCount: okRows.length,
      bookedSent: okRows.filter(r => !r.isKhali).length,
      khaliSent: okRows.filter(r => r.isKhali).length,
      upgradedSent: okRows.filter(r => r.upgradedFromKhali).length,
      skippedCount,
      results
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/run-daily-1pm', async (req, res) => {
  const force = !!req.body?.force;
  const investorsOnly = !!req.body?.investorsOnly;
  const triggerSource = req.body?.approved ? 'manual_approved' : 'manual_trigger';
  const result = await runDaily1PmDispatch({ force, triggerSource, investorsOnly });
  res.json(result);
});

app.get('/api/preview-6pm-vehicle', async (req, res) => {
  try {
    const cfg = loadPersistentConfig() || {};
    const plan = await build6PmVehiclePlan(req.query?.date, cfg);
    res.json({ ok: true, ...plan });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/run-6pm-vehicle', async (req, res) => {
  const force = !!req.body?.force;
  const result = await runDaily6PmVehicleDispatch({ force, triggerSource: 'manual_trigger' });
  res.json(result);
});

app.post('/api/send-approved-6pm-vehicle', async (req, res) => {
  if (connectionStatus !== 'connected' || !sock) {
    return res.status(503).json({ ok: false, error: 'WhatsApp is not connected yet.' });
  }
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  if (!items.length) return res.status(400).json({ ok: false, error: 'No guests selected.' });
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.date || '')) ? String(req.body.date) : getHotelISTParts().dateStr;
  const ledger = loadDailyLedger();
  if (!ledger[dateStr]) ledger[dateStr] = { guests: [], investors: [], investorStatus: {}, vehicles: [], guestContacts7pm: [] };
  if (!Array.isArray(ledger[dateStr].vehicles)) ledger[dateStr].vehicles = [];
  if (!Array.isArray(ledger._askedVehicleIds)) ledger._askedVehicleIds = [];

  let sentCount = 0;
  const results = [];
  for (const item of items) {
    if (!item.phone || !item.message || !String(item.message).trim()) continue;
    try {
      const sent = await sock.sendMessage(formatJid(item.phone), { text: item.message });
      rememberSentMessage(sent);
      if (!ledger[dateStr].vehicles.includes(item.phone)) ledger[dateStr].vehicles.push(item.phone);
      (item.booking_ids || []).forEach(bid => {
        if (!ledger._askedVehicleIds.includes(bid)) ledger._askedVehicleIds.push(bid);
      });
      if (ledger._askedVehicleIds.length > 500) ledger._askedVehicleIds = ledger._askedVehicleIds.slice(-500);
      saveDailyLedger(ledger);
      recordAuditLog({
        id: sent?.key?.id,
        to: item.phone,
        isGroup: false,
        text: item.message,
        type: 'daily_6pm_vehicle',
        bookingId: (item.booking_ids || [])[0] || null,
        guestName: item.guest_name,
        propertyName: item.property,
        status: 'sent',
        gateway: 'Approved 6 PM Vehicle Msg (+91 9194109911)'
      });
      sentCount++;
      results.push({ ok: true, guest: item.guest_name, phone: item.phone });
      await humanPaceDelay(2000, 4200);
    } catch (err) {
      results.push({ ok: false, guest: item.guest_name, phone: item.phone, error: err.message });
    }
  }
  res.json({ ok: true, sentCount, results });
});

app.get('/api/preview-7pm-guest-details', async (req, res) => {
  try {
    const cfg = loadPersistentConfig() || {};
    const plan = await build7PmGuestContactsPlan(req.query?.date, cfg);
    res.json({ ok: true, ...plan });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/run-7pm-guest-details', async (req, res) => {
  const force = !!req.body?.force;
  const result = await runDaily7PmGuestDetailsDispatch({ force, triggerSource: 'manual_trigger' });
  res.json(result);
});

app.post('/api/send-approved-7pm-guest-details', async (req, res) => {
  if (connectionStatus !== 'connected' || !sock) {
    return res.status(503).json({ ok: false, error: 'WhatsApp is not connected yet.' });
  }
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  if (!items.length) return res.status(400).json({ ok: false, error: 'No guests selected.' });
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.date || '')) ? String(req.body.date) : getHotelISTParts().dateStr;
  const ledger = loadDailyLedger();
  if (!ledger[dateStr]) ledger[dateStr] = { guests: [], investors: [], investorStatus: {}, vehicles: [], guestContacts7pm: [] };
  if (!Array.isArray(ledger[dateStr].guestContacts7pm)) ledger[dateStr].guestContacts7pm = [];

  let sentCount = 0;
  const results = [];
  for (const item of items) {
    if (!item.phone || !item.message || !String(item.message).trim()) continue;
    try {
      const sent = await sock.sendMessage(formatJid(item.phone), { text: item.message });
      rememberSentMessage(sent);
      if (item.key && !ledger[dateStr].guestContacts7pm.includes(item.key)) ledger[dateStr].guestContacts7pm.push(item.key);
      if (!Array.isArray(ledger._sentGuestContactsIds)) ledger._sentGuestContactsIds = [];
      (item.booking_ids || []).forEach(bid => {
        if (!ledger[dateStr].guestContacts7pm.includes(bid)) ledger[dateStr].guestContacts7pm.push(bid);
        if (!ledger._sentGuestContactsIds.includes(bid)) ledger._sentGuestContactsIds.push(bid);
      });
      if (ledger._sentGuestContactsIds.length > 500) ledger._sentGuestContactsIds = ledger._sentGuestContactsIds.slice(-500);
      saveDailyLedger(ledger);
      recordAuditLog({
        id: sent?.key?.id,
        to: item.phone,
        isGroup: false,
        text: item.message,
        type: 'daily_7pm_guest_details',
        bookingId: (item.booking_ids || [])[0] || null,
        guestName: item.guest_name,
        propertyName: item.property,
        status: 'sent',
        gateway: 'Approved 2 PM Contacts Msg (+91 9194109911)'
      });
      appendOutgoingToChatStore(item.phone, item.guest_name, sent?.key?.id, item.message);
      sentCount++;
      results.push({ ok: true, guest: item.guest_name, phone: item.phone });
      await humanPaceDelay(2000, 4200);
    } catch (err) {
      results.push({ ok: false, guest: item.guest_name, phone: item.phone, error: err.message });
    }
  }
  res.json({ ok: true, sentCount, results });
});

app.post('/api/run-motor-reminder', async (req, res) => {
  const force = req.body?.force !== false;
  const result = await runMotorReminder3hDispatch({ force, triggerSource: 'manual_trigger' });
  res.json(result);
});

app.get('/api/preview-checkout-list', async (req, res) => {
  try {
    const cfg = loadPersistentConfig() || {};
    const plan = await buildDailyCheckoutListPlan(req.query?.date, cfg);
    res.json({ ok: true, ...plan });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/run-daily-checkout-list', async (req, res) => {
  const force = req.body?.force !== false;
  const result = await runDailyCheckoutListDispatch({ force, triggerSource: 'manual_trigger' });
  res.json(result);
});

app.get('/api/preview-checkout-reviews', async (req, res) => {
  try {
    const plan = await buildCheckoutReviewPlan(req.query?.date);
    res.json({ ok: true, ...plan });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/preview-10am-checkout-reminders', async (req, res) => {
  try {
    const plan = await build10AmCheckoutReminderPlan(req.query?.date);
    res.json({ ok: true, ...plan });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/run-10am-checkout-reminders', async (req, res) => {
  const force = req.body?.force !== false;
  const result = await runDaily10AmCheckoutReminderDispatch({ force, triggerSource: 'manual_trigger' });
  res.json(result);
});

app.post('/api/run-checkout-reviews', async (req, res) => {
  const force = req.body?.force !== false;
  const result = await runDailyCheckoutReviewDispatch({ force, triggerSource: 'manual_trigger' });
  res.json(result);
});

app.get('/api/preview-8pm-pending-pay-id', async (req, res) => {
  try {
    const cfg = loadPersistentConfig() || {};
    const plan = await build8PmPendingPayIdPlan(req.query?.date, cfg);
    res.json({ ok: true, ...plan });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/run-8pm-pending-pay-id', async (req, res) => {
  const force = req.body?.force !== false;
  const result = await run8PmPendingPayIdDispatch({ force, triggerSource: 'manual_trigger' });
  res.json(result);
});

app.post('/api/run-10pm-car-photo', async (req, res) => {
  const force = req.body?.force !== false;
  const result = await run10PmCarPhotoReminderDispatch({ force, triggerSource: 'manual_trigger' });
  res.json(result);
});

app.post('/api/run-auto-1159pm-investors', async (req, res) => {
  const force = !!req.body?.force;
  const result = await runAuto1159PmPendingInvestorsDispatch({ force, triggerSource: 'manual_trigger' });
  res.json(result);
});

app.post('/api/cache/refresh-rooms', async (req, res) => {
  try {
    crmRoomsCache = { ts: 0, text: '', rooms: [], allRooms: [] };
    const ctx = await loadCrmLiveContext();
    res.json({ ok: true, count: (ctx?.allRooms || []).length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/stay-support-groups/preview', async (req, res) => {
  try {
    const cfg = loadPersistentConfig() || {};
    const plan = await buildStaySupportGroupsPlan(req.query?.date || null, cfg);
    res.json(plan);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/stay-support-groups/repair', async (req, res) => {
  try {
    const cfg = loadPersistentConfig() || {};
    const stayKeys = Array.isArray(req.body?.stayKeys) ? req.body.stayKeys : null;
    const limit = Number(req.body?.limit || 10);
    const out = await repairIncompleteStaySupportGroups(cfg, { stayKeys, limit, triggerSource: 'manual_repair' });
    res.status(out?.ok ? 200 : (out?.reason === 'whatsapp_disconnected' ? 503 : 400)).json(out);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/run-stay-support-groups', async (req, res) => {
  try {
    if (connectionStatus !== 'connected' || !sock || !sock.user?.id) {
      return res.status(503).json({
        ok: false,
        reason: 'whatsapp_disconnected',
        status: connectionStatus,
        error: 'WhatsApp gateway is not connected (QR scan pending at /qr).'
      });
    }
    const cfg = loadPersistentConfig() || {};
    const force = req.body?.force === true;
    const bookingId = req.body?.booking_id ? String(req.body.booking_id).trim() : null;
    if (bookingId) {
      const rows = await fetchSupabaseJson(`guest_register?select=*&booking_id=eq.${encodeURIComponent(bookingId)}&limit=1`).catch(() => []);
      if (!Array.isArray(rows) || !rows[0]) {
        return res.status(404).json({ ok: false, error: 'Booking not found' });
      }
      if (force) {
        const b = rows[0];
        const guestPhone = resolveBookingContactDigits(b);
        if (!guestPhone) return res.status(400).json({ ok: false, error: 'Valid 10-digit unmasked mobile number required.' });
        const roomsRaw = await fetchSupabaseJson(`rooms?select=room_id,unit_no,nickname,property_name,caretaker_name,caretaker_phone,wifi_ssid,wifi_password`).catch(() => []);
        const roomMap = {};
        (roomsRaw || []).forEach(r => { roomMap[r.room_id] = r; });
        const room = roomMap[b.room_id] || {};
        const item = {
          stayKey: `${guestPhone}_${String(b.check_in || '').slice(0, 10)}`,
          guestPhone,
          guestPhone10: guestPhone.slice(-10),
          guestName: String(b.guest_name || 'Guest').trim(),
          checkIn: String(b.check_in || '').slice(0, 10),
          checkOut: String(b.check_out || '').slice(0, 10),
          bookingIds: [b.booking_id],
          roomIds: [b.room_id],
          propDisplay: buildDailyPropDisplay(room, b.room_id),
          shortPropTitles: [formatStayGroupPropTitle(room, b.room_id)],
          wifiSsid: String(room?.wifi_ssid || '').trim(),
          wifiPassword: String(room?.wifi_password || 'Airbnb.in1').trim() || 'Airbnb.in1'
        };
        item.subject = buildStayGroupSubject(item.shortPropTitles, item.guestName, item.checkIn);
        const out = await createStaySupportGroupForItem(item, roomMap, cfg, { force: true, triggerSource: 'manual_booking_create' });
        return res.json(out);
      }
      const out = await checkStaySupportGroupForBooking(rows[0], cfg, { fromBookingUpdatedApi: true, phoneNewlyUpdated: req.body?.phoneNewlyUpdated === true });
      return res.json(out);
    }
    const out = await runStaySupportGroupsTick(cfg, { force, triggerSource: force ? 'manual_crm_run' : 'api_tick' });
    res.json(out);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/booking-watcher-status', (req, res) => {
  res.json({ ok: true, botVersion: BOT_VERSION, ..._bookingWatcherState });
});

const campaignLocalOnly = (req, res, next) => {
  const ip = String(req.ip || req.socket?.remoteAddress || '');
  if (ip.includes('127.0.0.1') || ip.includes('::1')) return next();
  return res.status(403).json({ ok: false, error: 'local_only' });
};
app.get('/api/campaign/newyear/status', campaignLocalOnly, (req, res) => res.json({ ok: true, connected: connectionStatus === 'connected', campaign: campaignQueue.snapshot() }));
app.post('/api/campaign/newyear/start', campaignLocalOnly, async (req, res) => {
  if (CAMPAIGN_CANCELLED) return res.status(410).json({ ok: false, cancelled: true, error: 'New Year campaign owner-cancelled permanent. Kabhi resume nahi hoga.', campaign: campaignQueue.snapshot() });
  try {
    if (connectionStatus !== 'connected' || !sock) return res.status(503).json({ ok: false, error: 'whatsapp_disconnected' });
    const seeded = await seedCampaignFromCrm();
    startCampaignQueue();
    if (req.body?.skipOwnerTest) { campaignQueue.ownerTestSent=true; campaignQueue._save(); }
    if (!campaignQueue.ownerTestSent) {
      await campaignSendOne({ phone10: '9450055554', name: 'Shahanshah (Owner Test)' });
      campaignQueue.ownerTestSent = true; campaignQueue._save();
      campaignQueue.lastSentAt = Date.now(); campaignQueue._save();
    }
    campaignQueue.begin(2);
    res.json({ ok: true, seeded, campaign: campaignQueue.snapshot() });
  } catch (e) { campaignQueue.pause('start_failed_' + e.message); res.status(500).json({ ok: false, error: e.message, campaign: campaignQueue.snapshot() }); }
});
app.post('/api/campaign/newyear/test-firoz', campaignLocalOnly, async (req,res)=>{
  if (CAMPAIGN_CANCELLED) return res.status(410).json({ ok: false, cancelled: true, error: 'New Year campaign owner-cancelled permanent.', campaign: campaignQueue.snapshot() });
  try{ startCampaignQueue(); const sent=await campaignSendOne({phone10:'8299600709',name:'Firoz'});
    campaignQueue.lastSentAt=Date.now(); campaignQueue._save();
    res.json({ok:true,messageId:sent?.key?.id||null,campaign:campaignQueue.snapshot()});
  }catch(e){res.status(500).json({ok:false,error:e.message,campaign:campaignQueue.snapshot()});}
});
app.post('/api/campaign/newyear/pause', campaignLocalOnly, (req, res) => { campaignQueue.pause('owner_manual_pause'); res.json({ ok: true, campaign: campaignQueue.snapshot() }); });
app.post('/api/campaign/newyear/resume', campaignLocalOnly, (req, res) => {
  if (CAMPAIGN_CANCELLED) return res.status(410).json({ ok: false, cancelled: true, error: 'New Year campaign owner-cancelled permanent. Kabhi resume nahi hoga.', campaign: campaignQueue.snapshot() });
  // Explicit owner resume only: clear the safe-start hold, then resume.
  try { const cfg = loadPersistentConfig() || {}; cfg.campaign_hold = false; savePersistentConfig(cfg); } catch (e) {}
  startCampaignQueue(); campaignQueue.resumeByOwner(); res.json({ ok: true, campaign: campaignQueue.snapshot() });
});

app.get('/api/automation-health', (req, res) => {
  const cfg = loadPersistentConfig() || {};
  const ledger = loadDailyLedger();
  const ist = getISTParts();
  const hotelIst = getHotelISTParts();
  res.json({
    ok: true,
    botVersion: BOT_VERSION,
    connected: connectionStatus === 'connected',
    istNow: ist,
    hotelDate: hotelIst.dateStr,
    masterEnabled: cfg.auto_send_enabled !== false,
    waSafety: waSafety.snapshot(),
    guestInviteQueue: guestInviteQueue.snapshot(),
    aiAutoReply: cfg.ai_auto_reply_enabled === true,
    staySupportGroups: {
      enabled: cfg.send_stay_support_groups !== false,
      startDate: cfg.stay_group_start_date || DEFAULT_STAY_GROUP_START_DATE,
      afterHour: Number.isFinite(Number(cfg.stay_group_after_hour)) ? Number(cfg.stay_group_after_hour) : DEFAULT_STAY_GROUP_AFTER_HOUR,
      afterTime: parseTimeToHHMM(cfg.stay_group_after_time, Number.isFinite(Number(cfg.stay_group_after_hour)) ? Number(cfg.stay_group_after_hour) : DEFAULT_STAY_GROUP_AFTER_HOUR, 0).str,
      totalCreated: Object.keys(loadStaySupportGroupsStore().groups || {}).length
    },
    schedules: {
      humanPauseMinutes: Number(cfg.human_pause_minutes || 4),
      preCheckinHoursBefore: Number(cfg.pre_checkin_hours_before ?? 5),
      leadCooldownMin: Number(cfg.lead_update_cooldown_min || 10),
      nightCallEnabled: cfg.night_missed_call_enabled !== false,
      nightCallWindow: `${parseTimeToHHMM(cfg.night_call_start_time, 23, 0).str}-${parseTimeToHHMM(cfg.night_call_end_time, 10, 0).str}`,
      checkoutListTime: parseTimeToHHMM(cfg.checkout_list_time, 9, 30).str,
      checkout10AmEnabled: cfg.send_10am_checkout_reminder !== false,
      checkout10AmTime: parseTimeToHHMM(cfg.checkout_10am_reminder_time, 10, 0).str,
      checkoutReviewTime: parseTimeToHHMM(cfg.checkout_review_time, 11, 15).str,
      caretakerAlertsEnabled: cfg.caretaker_alerts_enabled !== false,
      caretakerMorningTime: parseTimeToHHMM(cfg.caretaker_morning_time, 9, 0).str,
      caretakerKioskTime: parseTimeToHHMM(cfg.caretaker_kiosk_time, 12, 30).str,
      caretakerNightTime: parseTimeToHHMM(cfg.caretaker_night_time, 21, 0).str,
      daily1PmCheckinTime: parseTimeToHHMM(cfg.daily_1pm_checkin_time, 13, 0).str,
      carRegTime: parseTimeToHHMM(cfg.car_reg_time, 14, 30).str,
      carRegDelayMin: Number(cfg.car_reg_delay_min || 30),
      caretakerContactsTime: parseTimeToHHMM(cfg.caretaker_contacts_time, 14, 0).str,
      motorIntervalHours: Number(cfg.motor_interval_hours || 3),
      motorStartHour: Number(cfg.motor_start_hour ?? 0),
      pendingPayIdTime: parseTimeToHHMM(cfg.pending_pay_id_time, 20, 0).str,
      carPhotoReminderTime: parseTimeToHHMM(cfg.car_photo_reminder_time, 22, 0).str,
      investorReminderTime: parseTimeToHHMM(cfg.investor_reminder_time, 23, 0).str,
      investorAutoTime: parseTimeToHHMM(cfg.investor_auto_time, 23, 59).str,
      investorMorningTime: parseTimeToHHMM(cfg.investor_morning_time, 10, 0).str
    },
    todayLedger: ledger[ist.dateStr] || {},
    hotelLedger: ledger[hotelIst.dateStr] || {},
    pendingVehicle30mCount: Array.isArray(ledger._pendingVehicleQueue) ? ledger._pendingVehicleQueue.length : 0,
    investorMode: {
      instantOnBooking: cfg.send_investor_booking === true,
      auto1159pm: cfg.auto_1159pm_investor_enabled !== false,
      auto10am: cfg.auto_10am_investor_enabled !== false
    }
  });
});

app.get('/api/live-locations', (req, res) => {
  res.json({ ok: true, botVersion: BOT_VERSION, locations: listLiveLocations() });
});

app.post('/api/staff-location', (req, res) => {
  try {
    const body = req.body || {};
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ ok: false, error: 'Valid lat & lng required' });
    }
    const staffId = String(body.userId || body.email || body.phone || body.name || 'user').trim().toLowerCase();
    const item = upsertLiveLocation({
      id: `staff:${staffId}`,
      kind: body.kind || (String(body.role || '').toLowerCase().includes('care') ? 'caretaker' : 'staff'),
      name: body.name || 'CRM User',
      role: body.role || 'staff',
      phone: body.phone || '',
      email: body.email || '',
      propertyName: body.propertyName || '',
      label: body.label || 'CRM Browser GPS',
      deviceType: body.deviceType || '',
      installedApp: !!body.installedApp,
      lat,
      lng,
      accuracy: body.accuracy,
      isLive: true,
      source: body.source || 'crm_gps'
    });
    res.json({ ok: true, item, total: listLiveLocations().length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/preview-caretaker-alerts', async (req, res) => {
  try {
    const cfg = loadPersistentConfig() || {};
    const slot = String(req.query?.slot || 'kiosk_checkin');
    const plan = await buildCaretakerAlertsPlan(slot, req.query?.date, cfg);
    res.json(plan);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/run-caretaker-alerts', async (req, res) => {
  try {
    const slot = String(req.body?.slot || 'kiosk_checkin');
    const force = req.body?.force !== false;
    const result = await runCaretakerAlertsDispatch({ slot, force, triggerSource: 'manual_trigger' });
    res.json(result);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = d => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

const PROPERTY_CLUSTER_COORDS = {
  vikalp: { lat: 26.8768, lng: 81.0315, label: 'Vikalp Khand / Blossom' },
  vishesh: { lat: 26.8548, lng: 81.0132, label: 'Vishesh Khand 3' },
  madhav: { lat: 26.7834, lng: 80.9855, label: 'Madhav Kunj / Lulu Mall' },
  whitehouse: { lat: 26.8605, lng: 81.0195, label: 'Royal White House' },
  gomti_grand: { lat: 26.8355, lng: 81.0169, label: 'Gomti Grand Villa' }
};

function getClusterCoords(roomId = '') {
  const u = String(roomId || '').toUpperCase();
  if (u === 'VIL-102') return PROPERTY_CLUSTER_COORDS.whitehouse;
  if (u === 'VIL-101') return PROPERTY_CLUSTER_COORDS.gomti_grand;
  if (['VIL-103', 'VIL-104', 'VIL-105'].includes(u)) return PROPERTY_CLUSTER_COORDS.vishesh;
  if (['VIL-106', 'VIL-107', 'VIL-108', 'LUL-101', 'LUL-402'].includes(u)) return PROPERTY_CLUSTER_COORDS.madhav;
  return PROPERTY_CLUSTER_COORDS.vikalp;
}

async function buildNearestCaretakerBriefings(cfg) {
  const plan = await buildCaretakerAlertsPlan('kiosk_checkin', null, cfg);
  const liveLocs = listLiveLocations().filter(x => Number.isFinite(Number(x.lat)) && Number.isFinite(Number(x.lng)));
  const liveCaretakers = liveLocs.filter(x => x.kind === 'caretaker' && x.phone);

  const briefings = (plan.items || []).map(entry => {
    const firstRoomId = entry.items?.[0]?.room_id || '';
    const coords = getClusterCoords(firstRoomId);
    let nearestGps = null;
    let minKm = Infinity;
    for (const ct of liveCaretakers) {
      const km = haversineKm(coords.lat, coords.lng, Number(ct.lat), Number(ct.lng));
      if (km < minKm) {
        minKm = km;
        nearestGps = ct;
      }
    }
    const targetName = nearestGps?.name || entry.caretakerName || 'Caretaker';
    const targetPhone = nearestGps?.phone || entry.phone || '';
    const checkIns = (entry.items || []).filter(i => i.isCheckInToday);
    const checkOuts = (entry.items || []).filter(i => i.isCheckOutToday);
    const dues = (entry.items || []).filter(i => Number(i.pendingAmt || 0) > 0);

    const parts = [];
    if (checkOuts.length) {
      parts.push(`${checkOuts.length} check-out: ${checkOuts.map(i => `${i.property} se ${i.guest_name}`).join(', ')}`);
    }
    if (checkIns.length) {
      parts.push(`${checkIns.length} check-in: ${checkIns.map(i => `${i.property} me ${i.guest_name}`).join(', ')}`);
    }
    if (dues.length) {
      parts.push(`Payment collection: ${dues.map(i => `${i.property} (${i.guest_name}) se ${i.pendingAmt} rupaye`).join(', ')}`);
    } else {
      parts.push('Koi payment pending nahi hai');
    }

    const voiceScript = `Namaste ${targetName} ji, The Unique Haven Homes se aapka aaj ka duty briefing. ${parts.join('. ')}. Dhanyavaad.`;
    return {
      clusterKey: entry.clusterKey,
      clusterLabel: entry.clusterLabel,
      caretakerName: targetName,
      phone: targetPhone,
      nearestByGps: Boolean(nearestGps),
      distanceKm: Number.isFinite(minKm) ? Math.round(minKm * 10) / 10 : null,
      checkInsCount: checkIns.length,
      checkOutsCount: checkOuts.length,
      totalDue: dues.reduce((s, d) => s + Number(d.pendingAmt || 0), 0),
      items: entry.items || [],
      voiceScript
    };
  });

  const telephonyConfigured = Boolean(
    (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER) ||
    process.env.CARETAKER_CALL_WEBHOOK_URL ||
    cfg.caretaker_call_webhook_url
  );
  return { ok: true, dateStr: plan.dateStr, telephonyConfigured, briefings };
}

app.get('/api/caretaker-call-briefing', async (req, res) => {
  try {
    const cfg = loadPersistentConfig() || {};
    const data = await buildNearestCaretakerBriefings(cfg);
    res.json(data);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/trigger-caretaker-calls', async (req, res) => {
  try {
    const cfg = loadPersistentConfig() || {};
    const data = await buildNearestCaretakerBriefings(cfg);
    const webhookUrl = String(process.env.CARETAKER_CALL_WEBHOOK_URL || cfg.caretaker_call_webhook_url || '').trim();
    const twSid = process.env.TWILIO_ACCOUNT_SID;
    const twTok = process.env.TWILIO_AUTH_TOKEN;
    const twFrom = process.env.TWILIO_FROM_NUMBER;

    if (!webhookUrl && !(twSid && twTok && twFrom)) {
      return res.json({
        ok: false,
        telephonyConfigured: false,
        message: 'Automatic PSTN phone calls require Twilio Voice credentials (TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN/TWILIO_FROM_NUMBER) or a CARETAKER_CALL_WEBHOOK_URL (Exotel/Vapi/ElevenLabs). Use the CRM Voice Preview / Call / WhatsApp briefing buttons meanwhile.',
        briefings: data.briefings
      });
    }

    const results = [];
    for (const b of data.briefings) {
      if (!b.phone) continue;
      const toE164 = '+' + (String(b.phone).replace(/\D/g, '').length === 10 ? '91' + String(b.phone).replace(/\D/g, '') : String(b.phone).replace(/\D/g, ''));
      if (webhookUrl) {
        const r = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ to: toE164, caretakerName: b.caretakerName, script: b.voiceScript, cluster: b.clusterLabel })
        });
        results.push({ phone: toE164, status: r.status, ok: r.ok });
      } else if (twSid && twTok && twFrom) {
        const twiml = `<Response><Say language="hi-IN">${b.voiceScript.replace(/[<>&"]/g, '')}</Say></Response>`;
        const bodyParams = new URLSearchParams({ To: toE164, From: twFrom, Twiml: twiml });
        const auth = Buffer.from(`${twSid}:${twTok}`).toString('base64');
        const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twSid}/Calls.json`, {
          method: 'POST',
          headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: bodyParams.toString()
        });
        results.push({ phone: toE164, status: r.status, ok: r.ok });
      }
    }
    res.json({ ok: true, telephonyConfigured: true, results, briefings: data.briefings });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── 24x7 CRM EVENTS PUSH WATCHER (Payments, Check-in/Out, Tasks, HR, Maintenance, Due Reminders) ───
const _crmPushWatcherState = {
  seeded: false,
  paymentIds: new Set(),
  taskIds: new Set(),
  attKeys: new Set(),
  advIds: new Set(),
  maintIds: new Set(),
  remIds: new Set(),
  stayFlags: new Map()
};
let _isRunningCrmPushWatcher = false;

async function runCrmEventsPushWatcherTick() {
  if (_isRunningCrmPushWatcher) return;
  if (!SUPABASE_URL || !SUPABASE_KEY) return;
  const subs = loadPushSubscriptions();
  if (!subs.length) return;
  _isRunningCrmPushWatcher = true;
  try {
    const todayStr = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
    const nowIso = new Date().toISOString();
    const [pays, tasks, atts, advs, maints, rems, stays] = await Promise.all([
      fetchSupabaseJson('payment_history?select=id,booking_id,amount,payment_mode,received_by&order=id.desc&limit=30').catch(() => []),
      fetchSupabaseJson('employee_tasks?select=id,emp_id,room_id,task_type,task_description,priority,status&order=id.desc&limit=30').catch(() => []),
      fetchSupabaseJson(`attendance_log?select=id,emp_id,att_date,status&att_date=eq.${todayStr}&limit=60`).catch(() => []),
      fetchSupabaseJson('advance_tracker?select=id,emp_id,advance_amount,reason,paid_by&order=id.desc&limit=25').catch(() => []),
      fetchSupabaseJson('maintenance_log?select=id,room_id,issue_type,description,priority,assigned_to,status&order=id.desc&limit=25').catch(() => []),
      fetchSupabaseJson(`reminders?select=id,booking_id,reminder_type,reminder_time,reminder_note,amount,assigned_to&is_resolved=eq.false&reminder_time=lte.${encodeURIComponent(nowIso)}&limit=25`).catch(() => []),
      fetchSupabaseJson(`guest_register?select=booking_id,guest_name,room_id,check_in,check_out,check_in_time,check_out_time,checkout_confirmed,verification_status,is_cancelled&check_out=gte.${todayStr}&limit=120`).catch(() => [])
    ]);

    if (!_crmPushWatcherState.seeded) {
      for (const p of (Array.isArray(pays) ? pays : [])) if (p?.id) _crmPushWatcherState.paymentIds.add(String(p.id));
      for (const t of (Array.isArray(tasks) ? tasks : [])) if (t?.id) _crmPushWatcherState.taskIds.add(String(t.id));
      for (const a of (Array.isArray(atts) ? atts : [])) if (a?.id) _crmPushWatcherState.attKeys.add(`${a.id}:${a.status}`);
      for (const av of (Array.isArray(advs) ? advs : [])) if (av?.id) _crmPushWatcherState.advIds.add(String(av.id));
      for (const m of (Array.isArray(maints) ? maints : [])) if (m?.id) _crmPushWatcherState.maintIds.add(String(m.id));
      for (const s of (Array.isArray(stays) ? stays : [])) {
        if (s?.booking_id) {
          _crmPushWatcherState.stayFlags.set(String(s.booking_id), {
            checkedIn: Boolean(s.check_in_time),
            checkedOut: Boolean(s.check_out_time) || s.checkout_confirmed === true,
            vst: String(s.verification_status || '').toLowerCase()
          });
        }
      }
      _crmPushWatcherState.seeded = true;
      return;
    }

    for (const p of (Array.isArray(pays) ? pays : [])) {
      const pid = p?.id ? String(p.id) : '';
      if (!pid || _crmPushWatcherState.paymentIds.has(pid)) continue;
      _crmPushWatcherState.paymentIds.add(pid);
      await sendBackgroundWebPush({
        title: `💰 Payment Received: ₹${Number(p.amount || 0).toLocaleString('en-IN')}`,
        body: `${p.payment_mode || 'Payment'}${p.received_by ? ' • By ' + p.received_by : ''}${p.booking_id ? ' • ' + p.booking_id : ''}`,
        category: 'payment',
        ownerOnly: true,
        page: 'bookings',
        entityId: p.booking_id || pid,
        entityType: 'payment',
        tag: `pay-${pid}`
      });
    }

    for (const t of (Array.isArray(tasks) ? tasks : [])) {
      const tid = t?.id ? String(t.id) : '';
      if (!tid || _crmPushWatcherState.taskIds.has(tid)) continue;
      _crmPushWatcherState.taskIds.add(tid);
      await sendBackgroundWebPush({
        title: `🧰 New Task Assigned${t.room_id ? ': ' + t.room_id : ''}`,
        body: `${t.task_description || t.task_type || 'Property task'}${t.priority === 'High' || t.priority === 'Urgent' ? ' • ' + t.priority : ''}`,
        category: 'task',
        roomId: t.room_id || null,
        targetEmpIds: t.emp_id ? [String(t.emp_id)] : undefined,
        page: 'tasks',
        entityId: tid,
        entityType: 'task',
        tag: `task-${tid}`
      });
    }

    for (const a of (Array.isArray(atts) ? atts : [])) {
      const key = a?.id ? `${a.id}:${a.status}` : '';
      if (!key || _crmPushWatcherState.attKeys.has(key)) continue;
      _crmPushWatcherState.attKeys.add(key);
      await sendBackgroundWebPush({
        title: `🪪 Staff Attendance: ${a.status || 'Marked'}`,
        body: `Staff ID ${a.emp_id || '-'} marked ${a.status || '-'} (${a.att_date || todayStr})`,
        category: 'hr',
        targetEmpIds: a.emp_id ? [String(a.emp_id)] : undefined,
        page: 'employees',
        entityId: String(a.id),
        entityType: 'hr',
        tag: `att-${a.id}-${a.status}`
      });
    }

    for (const av of (Array.isArray(advs) ? advs : [])) {
      const avid = av?.id ? String(av.id) : '';
      if (!avid || _crmPushWatcherState.advIds.has(avid)) continue;
      _crmPushWatcherState.advIds.add(avid);
      await sendBackgroundWebPush({
        title: `🧾 Staff Advance / Expense: ₹${Number(av.advance_amount || 0).toLocaleString('en-IN')}`,
        body: `${av.emp_id || 'Staff'}${av.reason ? ' • ' + av.reason : ''}`,
        category: 'hr',
        targetEmpIds: av.emp_id ? [String(av.emp_id)] : undefined,
        page: 'employees',
        entityId: avid,
        entityType: 'hr',
        tag: `adv-${avid}`
      });
    }

    for (const m of (Array.isArray(maints) ? maints : [])) {
      const mid = m?.id ? String(m.id) : '';
      if (!mid || _crmPushWatcherState.maintIds.has(mid)) continue;
      _crmPushWatcherState.maintIds.add(mid);
      await sendBackgroundWebPush({
        title: `🔧 Maintenance Alert${m.room_id ? ': ' + m.room_id : ''}`,
        body: `${m.issue_type || 'Issue'}: ${m.description || 'Check maintenance log'}`,
        category: 'maintenance',
        roomId: m.room_id || null,
        targetEmpIds: m.assigned_to ? [String(m.assigned_to)] : undefined,
        page: 'maintenance',
        entityId: mid,
        entityType: 'maintenance',
        tag: `maint-${mid}`
      });
    }

    for (const r of (Array.isArray(rems) ? rems : [])) {
      const rid = r?.id ? String(r.id) : '';
      if (!rid || _crmPushWatcherState.remIds.has(rid)) continue;
      _crmPushWatcherState.remIds.add(rid);
      await sendBackgroundWebPush({
        title: `⏰ Due Reminder: ${String(r.reminder_type || 'Task').toUpperCase()}${Number(r.amount || 0) > 0 ? ' · ₹' + Number(r.amount).toLocaleString('en-IN') : ''}`,
        body: r.reminder_note || (r.booking_id ? `Follow up on ${r.booking_id}` : 'Scheduled reminder due now'),
        category: 'system',
        targetEmpIds: Array.isArray(r.assigned_to) && r.assigned_to.length ? r.assigned_to.map(String) : undefined,
        page: r.booking_id ? 'bookings' : 'reminders',
        entityId: r.booking_id || rid,
        entityType: r.booking_id ? 'booking' : 'reminder',
        tag: `rem-${rid}`
      });
    }

    for (const s of (Array.isArray(stays) ? stays : [])) {
      const bid = s?.booking_id ? String(s.booking_id) : '';
      if (!bid) continue;
      const prev = _crmPushWatcherState.stayFlags.get(bid);
      const cur = {
        checkedIn: Boolean(s.check_in_time),
        checkedOut: Boolean(s.check_out_time) || s.checkout_confirmed === true,
        vst: String(s.verification_status || '').toLowerCase()
      };
      if (prev) {
        if (!prev.checkedIn && cur.checkedIn) {
          await sendBackgroundWebPush({
            title: `✅ Guest Checked-in: ${s.guest_name || 'Guest'} (${s.room_id || 'Stay'})`,
            body: `Arrived at ${s.check_in_time || 'property'} • Ready in CRM`,
            category: 'checkin',
            roomId: s.room_id || null,
            page: 'bookings',
            entityId: bid,
            entityType: 'booking',
            tag: `checkin-${bid}`
          });
        }
        if (!prev.checkedOut && cur.checkedOut) {
          await sendBackgroundWebPush({
            title: `📤 Guest Checked-out: ${s.guest_name || 'Guest'} (${s.room_id || 'Stay'})`,
            body: `Departed • Turnover & cleaning required`,
            category: 'checkout',
            roomId: s.room_id || null,
            page: 'bookings',
            entityId: bid,
            entityType: 'booking',
            tag: `checkout-${bid}`
          });
        }
        if ((prev.vst === 'pending' || prev.vst === 'phone_verified') && cur.vst === 'verified') {
          await sendBackgroundWebPush({
            title: `✅ Booking Approved: ${s.guest_name || 'Guest'}`,
            body: `${s.room_id || 'Stay'} • ${s.check_in || ''} to ${s.check_out || ''}`,
            category: 'booking',
            roomId: s.room_id || null,
            page: 'bookings',
            entityId: bid,
            entityType: 'booking',
            tag: `approve-${bid}`
          });
        }
      }
      _crmPushWatcherState.stayFlags.set(bid, cur);
    }
  } catch (err) {
    console.warn('⚠️ [CRM Push Watcher] Tick error:', err.message);
  } finally {
    _isRunningCrmPushWatcher = false;
  }
}

if (process.env.SKIP_WA_CONNECT !== '1') {
  setInterval(() => {
    runDailySchedulerTick().catch(e => console.warn('Daily scheduler tick warning:', e.message));
  }, 60 * 1000);

  setInterval(() => {
    runNewBookingWatcherTick().catch(e => console.warn('Booking watcher tick notice:', e.message));
  }, 20 * 1000);

  setInterval(() => {
    runCrmEventsPushWatcherTick().catch(e => console.warn('CRM push watcher notice:', e.message));
  }, 35 * 1000);

  // 24/7 Airbnb iCal Poller (catches new bookings, masked last-4 phone & cancellations every 15 min)
  setTimeout(() => {
    runAirbnbIcalBackgroundSync().catch(e => console.warn('Airbnb iCal boot sync warning:', e.message));
  }, 60 * 1000);
  setInterval(() => {
    runAirbnbIcalBackgroundSync().catch(e => console.warn('Airbnb iCal periodic sync warning:', e.message));
  }, 15 * 60 * 1000);

  // Auto-check GitHub for new whatsapp-bot updates every 15 minutes (active on Linux VPS/Pi)
  setTimeout(() => {
    checkAndApplyBotSelfUpdate({ force: false, restartOnUpdate: true }).catch(() => {});
  }, 45 * 1000);
  setInterval(() => {
    checkAndApplyBotSelfUpdate({ force: false, restartOnUpdate: true }).catch(() => {});
  }, 15 * 60 * 1000);
}

// ─── START SERVER & DAEMON ───
const BIND_HOST = process.env.BIND_HOST || '127.0.0.1';
const httpServer = app.listen(PORT, BIND_HOST, () => {
  console.log(`\n🚀 TUHH WhatsApp AI Gateway (${BOT_VERSION}) running on http://${BIND_HOST}:${PORT}`);
  if (process.env.SKIP_WA_CONNECT === '1') {
    console.log('🧪 [TEST MODE] SKIP_WA_CONNECT=1 active — Baileys & schedulers disabled.');
    return;
  }
  console.log(`👉 Open http://localhost:${PORT}/qr to scan QR code in browser\n`);
  startWhatsApp().catch(err => console.error('Startup error:', err));
});

httpServer.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.error(`⚠️ Port ${PORT} is already in use by another process — exiting cleanly to prevent duplicate WhatsApp session conflicts.`);
    process.exit(1);
  }
  console.error('HTTP Server error:', err);
});
