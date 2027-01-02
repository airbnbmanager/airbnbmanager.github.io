'use strict';
/**
 * WhatsApp bot safety limits — anti-restriction guardrails.
 *
 * Context (2026-12-31): the bot number was restricted repeatedly, the
 * session logged out, and the old reconnect logic cleared auth keys and
 * re-generated QR codes in a loop (1851 QR generations in one day).
 * Direct-adding guests to stay groups is a suspected trigger.
 *
 * This module is the single choke point for:
 *  1. QR only when the owner arms it from CRM (force-QR / Reset
 *     Session): one 10-min window, max 10 QR rotations inside it,
 *     then HALT. No QR is ever generated on its own (2027-01-02:
 *     the old 30-min cooldown still produced QR batches all night).
 *     Reconnect: exponential backoff from 5 min, max 5 attempts,
 *     then HALT — no automatic retry loop. Owner action required.
 *  2. Send pacing — one serial queue, random 45–90 s gap between sends,
 *     max 20 NEW chats/day (IST), queue cap 10 pending.
 *  3. Direct guest add to groups — REMOVED. No toggle can re-enable
 *     it; stay groups are staff-only and guests get an invite link.
 *  4. New-chat initiation — OFF by default (reply-only to existing
 *     chats). Sole exception: one invite-link message to a verified
 *     CRM booking guest, via guest-invite-queue.js (11:00+ IST,
 *     3–5 min gap, daily cap) — see enqueueSend opts.guestInvite.
 *  5. Restriction / logout / send-failure circuit breaker — a
 *     restriction-style send error trips it immediately, 3 consecutive
 *     send failures trip it too. Tripped = automation halted, queues
 *     paused via onHalt, sends refused, no reconnect, no QR, auth keys
 *     never cleared. Owner recovers manually from CRM after checking
 *     the number in the WhatsApp app.
 *
 * Owner toggle (config.json, read live on every send — no restart):
 *   allow_new_chat_initiation: true   (default: absent/false = OFF)
 * Env equivalent (VPS .env only): WA_ALLOW_NEW_CHATS=1.
 * Rollback: WA_SAFETY_ENABLED=0 (owner decision only).
 *
 * Zero dependencies. All limits env-tunable within safe floors.
 */
const fs = require('fs');
const path = require('path');

function numEnv(env, key, def, min, max) {
  const v = Number(env && env[key]);
  if (!Number.isFinite(v)) return def;
  return Math.min(max, Math.max(min, v));
}

function istDateStr(ts) {
  // IST = UTC+5:30, no DST.
  return new Date(ts + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

function jidKind(jid) {
  const s = String(jid || '');
  if (s.endsWith('@g.us')) return 'group';
  if (s.endsWith('@lid')) return 'lid'; // privacy id: only reachable via an existing chat
  if (s.endsWith('@broadcast') || s.endsWith('@newsletter') || s === 'status@broadcast') return 'broadcast';
  if (s.endsWith('@s.whatsapp.net')) return 'user';
  return 'unknown';
}

function phone10Of(jid) {
  const digits = String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
}

// Baileys DisconnectReason codes that mean "stop, a human must look".
// 401 loggedOut, 403 forbidden (restriction/ban signal), 405 not
// authorised (registration/restriction), 500 badSession.
const HALT_CODES = new Set([401, 403, 405, 500]);
const RESTART_REQUIRED = 515; // expected right after QR pairing — reconnect fast, do not count

class SafetyLimits {
  constructor(opts = {}) {
    this.env = opts.env || process.env;
    this.now = opts.now || (() => Date.now());
    this.random = opts.random || Math.random;
    this.logger = opts.logger || console;
    this.getConfig = opts.getConfig || (() => ({}));
    this.isExistingChat = opts.isExistingChat || (() => false);
    this.isInternalPhone = opts.isInternalPhone || (() => false);
    this.onHalt = opts.onHalt || null;
    this.stateFile = opts.stateFile || null;
    this.setTimeoutFn = opts.setTimeoutFn || setTimeout;
    this.clearTimeoutFn = opts.clearTimeoutFn || clearTimeout;

    const e = this.env;
    this.enabled = e.WA_SAFETY_ENABLED !== '0';
    this.maxReconnectAttempts = numEnv(e, 'WA_SAFETY_MAX_RECONNECT_ATTEMPTS', 5, 1, 10);
    this.maxQrPerSession = numEnv(e, 'WA_SAFETY_MAX_QR', 10, 1, 20);
    this.qrWindowMs = numEnv(e, 'WA_SAFETY_QR_WINDOW_MS', 10 * 60 * 1000, 60 * 1000, 60 * 60 * 1000);
    this.maxConsecutiveSendFailures = numEnv(e, 'WA_SAFETY_MAX_SEND_FAILURES', 3, 1, 10);
    this.backoffBaseMs = numEnv(e, 'WA_SAFETY_BACKOFF_BASE_MS', 5 * 60 * 1000, 1000, 60 * 60 * 1000);
    this.cooldownMs = numEnv(e, 'WA_SAFETY_COOLDOWN_MS', 30 * 60 * 1000, 1000, 24 * 3600 * 1000);
    this.minGapMs = numEnv(e, 'WA_SAFETY_MIN_GAP_MS', 45 * 1000, 0, 3600 * 1000);
    this.maxGapMs = Math.max(this.minGapMs, numEnv(e, 'WA_SAFETY_MAX_GAP_MS', 90 * 1000, 0, 3600 * 1000));
    this.maxNewChatsPerDay = numEnv(e, 'WA_SAFETY_MAX_NEW_CHATS_PER_DAY', 20, 0, 200);
    this.queueCap = numEnv(e, 'WA_SAFETY_QUEUE_CAP', 10, 1, 200);

    this.attempts = 0;          // consecutive failed reconnect attempts
    this.qrCount = 0;           // QR codes emitted since last open
    this.halted = null;         // { reason, statusCode, at } — owner action required
    this.cooldownUntil = 0;     // legacy field, kept for snapshot compat; halts replace cooldowns
    this.qrArmedUntil = 0;      // epoch ms; QR allowed only inside owner-armed window
    this.consecutiveSendFailures = 0;
    this.lastSendAt = 0;
    this.queue = [];            // pending { jid, fn, priority, resolve, reject }
    this.sending = false;
    this._timer = null;
    this.consented = new Map(); // phone10 -> expiry (OTP the user just requested)
    this.newChats = { date: istDateStr(this.now()), phones: [] };
    this.stats = { sent: 0, blockedNewChat: 0, blockedQueueFull: 0, blockedDailyCap: 0, qrStops: 0, halts: 0 };
    this._loadState();
  }

  // ── persisted new-chat counter (survives restart, else cap is useless)
  _loadState() {
    if (!this.stateFile) return;
    try {
      const data = JSON.parse(fs.readFileSync(this.stateFile, 'utf8'));
      if (data && data.newChats && data.newChats.date === istDateStr(this.now()) && Array.isArray(data.newChats.phones)) {
        this.newChats = { date: data.newChats.date, phones: data.newChats.phones.slice(0, 500) };
      }
    } catch (e) { /* first run */ }
  }

  _saveState() {
    if (!this.stateFile) return;
    try {
      fs.mkdirSync(path.dirname(this.stateFile), { recursive: true });
      const tmp = this.stateFile + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify({ newChats: this.newChats }));
      fs.renameSync(tmp, this.stateFile);
    } catch (e) {
      this.logger.warn('[WA-SAFETY] state save failed:', e.message);
    }
  }

  _cfg() {
    try { return this.getConfig() || {}; } catch (e) { return {}; }
  }

  allowNewChats() {
    return this.env.WA_ALLOW_NEW_CHATS === '1' || this._cfg().allow_new_chat_initiation === true;
  }

  directAddAllowed() {
    // Removed 2026-12-31 owner decision: guest direct-add caused the
    // restriction risk. No config/env toggle can turn it back on;
    // guests join via invite link only (guest-invite-queue.js).
    return false;
  }

  // ── reconnect / QR guard ─────────────────────────────────────────────
  /** Call before every startWhatsApp(). */
  canConnect() {
    if (!this.enabled) return { ok: true };
    if (this.halted && !this.halted.soft) return { ok: false, halted: true, reason: this.halted.reason, retryAfterMs: null };
    const wait = this.cooldownUntil - this.now();
    if (wait > 0) return { ok: false, halted: false, reason: 'cooldown', retryAfterMs: wait };
    return { ok: true };
  }

  qrArmed() {
    return this.qrArmedUntil > this.now();
  }

  /**
   * QR gate. A QR may exist ONLY inside the owner-armed window
   * (CRM Reset Session / force-QR). Outside it, or past the rotation
   * cap, the breaker halts: socket must close, no timer, no retry.
   * Returns { ok } or { ok:false, halt:true, reason }.
   */
  onQr() {
    if (!this.enabled) return { ok: true, qrCount: 0 };
    if (!this.qrArmed()) {
      this.stats.qrStops += 1;
      this._halt('qr_waiting_owner', null,
        'QR requested without owner arming — refusing. No QR loop; owner must press Reset Session / Show QR in CRM when ready to scan.');
      return { ok: false, halt: true, pauseMs: null, reason: 'qr_waiting_owner' };
    }
    this.qrCount += 1;
    if (this.qrCount > this.maxQrPerSession) {
      this.stats.qrStops += 1;
      this.qrArmedUntil = 0;
      this._halt('qr_cap_waiting_owner', null,
        `QR cap hit (${this.maxQrPerSession}) inside owner window without a link — halting. Owner: press Reset Session / Show QR in CRM again when ready to scan.`);
      return { ok: false, halt: true, pauseMs: null, reason: 'qr_cap_waiting_owner' };
    }
    return { ok: true, qrCount: this.qrCount };
  }

  _halt(reason, statusCode, message, opts = {}) {
    const already = !!this.halted;
    // Soft halt (2027-01-02): group-create rate-overlimit pauses risky
    // automation (group create / guest invite / campaign / new chats)
    // but must NOT block investor group sends or replies in existing
    // chats — owner priority. Hard halts (401/403/restriction send)
    // still stop everything.
    this.halted = { reason, statusCode: statusCode == null ? null : Number(statusCode), at: new Date(this.now()).toISOString(), soft: opts.soft === true };
    if (!already) this.stats.halts += 1;
    this.qrArmedUntil = 0;
    this.logger.error(`[WA-SAFETY] STOP (${reason}): ${message || 'automation halted, owner action required.'}`);
    if (!already && this.onHalt) {
      try { this.onHalt(this.halted); } catch (e) { /* queue pause is best-effort */ }
    }
    return this.halted;
  }

  /**
   * Trip the breaker from outside the send path (e.g. groupCreate
   * returned account_reachout_restricted / rate-overlimit).
   */
  tripCircuitBreaker(reason, err) {
    if (!this.enabled) return null;
    const msg = String((err && err.message) || err || '');
    return this._halt(reason || 'restriction_error', null,
      `restriction signal${msg ? ` (${msg})` : ''} — automation halted, no retry. Owner: check the number in the WhatsApp app, then recover from CRM.`,
      { soft: reason === 'group_create_restriction' });
  }

  static isRestrictionError(err) {
    const text = `${(err && err.code) || ''} ${(err && err.message) || err || ''}`.toLowerCase();
    return /account_reachout_restricted|rate-overlimit|rate_overlimit|forbidden|not.?authori[sz]ed|logged.?out|restriction|banned|401|403|405/.test(text);
  }

  /**
   * Decide what to do after connection === 'close'.
   * Returns { action: 'halt'|'reconnect'|'cooldown', delayMs, attempt, reason }
   */
  onClose(statusCode) {
    const code = Number(statusCode) || 0;
    if (!this.enabled) return { action: 'reconnect', delayMs: 5000, attempt: 0, reason: 'safety_disabled' };

    if (code === RESTART_REQUIRED) {
      // Normal after QR pairing; creds are saved, reconnect promptly.
      return { action: 'reconnect', delayMs: 1500, attempt: this.attempts, reason: 'restart_required' };
    }

    if (HALT_CODES.has(code)) {
      const reason = code === 403 || code === 405 ? 'restricted_or_forbidden' : 'logged_out_or_bad_session';
      this._halt(reason, code,
        `disconnect ${code}. NOT clearing auth, NOT reconnecting, NOT generating QR. Owner: check the number in the WhatsApp app (restriction?), then recover manually from CRM (Reset Session / Show QR).`);
      return { action: 'halt', delayMs: null, attempt: this.attempts, reason };
    }

    this.attempts += 1;
    if (this.attempts >= this.maxReconnectAttempts) {
      const attempt = this.attempts;
      this._halt('reconnect_cap', code || null,
        `reconnect cap hit (${attempt} attempts) — halting instead of retrying forever. Owner action required from CRM.`);
      return { action: 'halt', delayMs: null, attempt, reason: 'reconnect_cap' };
    }
    const delayMs = Math.min(this.cooldownMs, this.backoffBaseMs * Math.pow(2, this.attempts - 1))
      + Math.floor(this.random() * 30000);
    return { action: 'reconnect', delayMs, attempt: this.attempts, reason: 'backoff' };
  }

  onOpen() {
    this.attempts = 0;
    this.qrCount = 0;
    this.cooldownUntil = 0;
    this.qrArmedUntil = 0;
    this.consecutiveSendFailures = 0;
    if (this.halted) {
      // Connected again after owner recovery: clear the halt so the
      // fast lane (investor/AI replies) works. Campaign stays on its
      // own owner hold regardless.
      this.logger.warn(`[WA-SAFETY] Connected — clearing halt (${this.halted.reason}).`);
      this.halted = null;
    }
  }

  /**
   * Owner-initiated QR recovery (CRM Reset Session / force-QR).
   * Arms ONE QR window; never called automatically.
   */
  resetByOwner(source) {
    this.halted = null;
    this.attempts = 0;
    this.qrCount = 0;
    this.cooldownUntil = 0;
    this.consecutiveSendFailures = 0;
    this.qrArmedUntil = this.now() + this.qrWindowMs;
    this.logger.warn(`[WA-SAFETY] Owner reset (${source || 'manual'}) — halt cleared, QR armed for ${Math.round(this.qrWindowMs / 60000)} min only.`);
  }

  /** Owner resumes automation after a send-failure halt, no QR/logout. */
  resumeByOwner(source) {
    this.halted = null;
    this.consecutiveSendFailures = 0;
    this.logger.warn(`[WA-SAFETY] Owner resumed automation (${source || 'manual'}) — halt cleared, QR NOT armed.`);
  }

  // ── send pacing / new-chat gate ──────────────────────────────────────
  /** Mark a number that just requested an OTP (consent) for one send. */
  markConsented(jidOrPhone) {
    const p10 = phone10Of(jidOrPhone) || String(jidOrPhone || '').replace(/\D/g, '').slice(-10);
    if (p10) this.consented.set(p10, this.now() + 3 * 60 * 1000);
  }

  _takeConsent(p10) {
    const exp = this.consented.get(p10);
    if (!exp) return false;
    this.consented.delete(p10);
    return exp > this.now();
  }

  _rollNewChatDay() {
    const today = istDateStr(this.now());
    if (this.newChats.date !== today) {
      this.newChats = { date: today, phones: [] };
      this._saveState();
    }
  }

  classify(jid) {
    const kind = jidKind(jid);
    if (kind !== 'user') return kind; // group | lid | broadcast | unknown
    const p10 = phone10Of(jid);
    if (p10 && this.isInternalPhone(p10)) return 'internal';
    if (p10 && this.isExistingChat(p10)) return 'existing';
    return 'new';
  }

  _gate(jid, opts = {}) {
    const kind = this.classify(jid);
    if (kind === 'broadcast' || kind === 'unknown') {
      return { ok: false, code: 'WA_SAFETY_BLOCKED_TARGET', kind, message: `Refusing to send to ${kind} target` };
    }
    if (kind !== 'new') return { ok: true, kind };
    const p10 = phone10Of(jid);
    if (this._takeConsent(p10)) return { ok: true, kind: 'consented' };
    // Narrow owner-approved exception: one stay-group invite link to a
    // verified CRM booking guest. Caller (guest-invite-queue) enforces
    // 11:00+ IST window, 3–5 min gap, invite daily cap, opt-out and
    // one-invite-per-stay; the new-chat daily cap below still applies.
    const isBookingInvite = opts.guestInvite === true && opts.bookingVerified === true;
    if (!isBookingInvite && !this.allowNewChats()) {
      this.stats.blockedNewChat += 1;
      return { ok: false, code: 'WA_SAFETY_NEW_CHAT_DISABLED', kind, message: 'New-chat initiation is OFF (reply-only mode). Owner toggle allow_new_chat_initiation required.' };
    }
    this._rollNewChatDay();
    if (!this.newChats.phones.includes(p10)) {
      if (this.newChats.phones.length >= this.maxNewChatsPerDay) {
        this.stats.blockedDailyCap += 1;
        return { ok: false, code: 'WA_SAFETY_NEW_CHAT_DAILY_CAP', kind, message: `New-chat daily cap (${this.maxNewChatsPerDay}/day IST) reached` };
      }
      this.newChats.phones.push(p10);
      this._saveState();
    }
    return { ok: true, kind };
  }

  /**
   * Run one outbound send through pacing + gates.
   * fn() must perform the actual Baileys send and return its result.
   * Rejects with err.code WA_SAFETY_* when blocked — callers already
   * treat send failures as non-fatal in scheduler/watcher paths.
   */
  enqueueSend(jid, fn, opts = {}) {
    if (!this.enabled) return Promise.resolve().then(fn);
    if (this.halted) {
      const kind0 = this.classify(jid);
      const softFast = this.halted.soft && ['group', 'existing', 'internal', 'lid'].includes(kind0);
      if (!softFast) {
        const err = new Error(`WhatsApp automation halted (${this.halted.reason}). Owner action required.`);
        err.code = 'WA_SAFETY_HALTED';
        return Promise.reject(err);
      }
      // soft halt: investor group / existing-chat reply goes through pacing below
    }
    const gate = this._gate(jid, opts);
    if (!gate.ok) {
      const err = new Error(gate.message);
      err.code = gate.code;
      this.logger.warn(`[WA-SAFETY] Send blocked (${gate.code}) to ${String(jid).replace(/(\d{4})\d+(@|$)/, '$1…$2')}`);
      return Promise.reject(err);
    }
    // Replies in existing chats and consented OTP jump ahead of
    // proactive/scheduler sends, but still respect the gap (OTP excepted:
    // the user is waiting on a code they just requested).
    const priority = gate.kind === 'existing' || gate.kind === 'lid' || gate.kind === 'consented' || gate.kind === 'internal';
    const skipGap = gate.kind === 'consented';
    return new Promise((resolve, reject) => {
      if (this.queue.length >= this.queueCap) {
        this.stats.blockedQueueFull += 1;
        const err = new Error(`Send queue full (cap ${this.queueCap}) — dropping to avoid a burst`);
        err.code = 'WA_SAFETY_QUEUE_FULL';
        this.logger.warn('[WA-SAFETY] Send dropped: queue full.');
        reject(err);
        return;
      }
      const item = { jid, fn, priority, skipGap, kind: gate.kind, resolve, reject };
      if (priority) {
        const idx = this.queue.findIndex(q => !q.priority);
        if (idx === -1) this.queue.push(item); else this.queue.splice(idx, 0, item);
      } else {
        this.queue.push(item);
      }
      this._pump();
    });
  }

  _nextGapMs(item) {
    if (!this.lastSendAt) return 0;
    // Existing chats/groups/internal: short human gap. Cold new chats keep 45-90s.
    const fast = item && ['existing','group','internal','lid'].includes(item.kind);
    const gap = fast ? (3000 + this.random()*3000)
      : this.minGapMs + this.random() * (this.maxGapMs - this.minGapMs);
    return Math.max(0, this.lastSendAt + gap - this.now());
  }

  _pump() {
    if (this.sending || this._timer) return;
    const item = this.queue[0];
    if (!item) return;
    const wait = item.skipGap ? 0 : this._nextGapMs(item);
    if (wait > 0) {
      this._timer = this.setTimeoutFn(() => { this._timer = null; this._pump(); }, wait);
      if (this._timer && this._timer.unref) this._timer.unref();
      return;
    }
    this.queue.shift();
    this.sending = true;
    // A hung Baileys send must never block the whole queue (AI replies,
    // investor alerts, campaign) forever: 60s timeout, then move on.
    Promise.race([
      Promise.resolve().then(item.fn),
      new Promise((_, rej) => setTimeout(() => { const e = new Error('wa_send_timeout_60s'); e.code = 'WA_SEND_TIMEOUT'; rej(e); }, 60000))
    ])
      .then(res => { this.stats.sent += 1; this.consecutiveSendFailures = 0; item.resolve(res); })
      .catch(err => {
        this.consecutiveSendFailures += 1;
        if (SafetyLimits.isRestrictionError(err)) {
          this._halt('send_restriction_error', null,
            `send failed with restriction signal (${String(err && err.message || err)}) — automation halted, no retry.`);
        } else if (this.consecutiveSendFailures >= this.maxConsecutiveSendFailures) {
          this._halt('send_failure_circuit_breaker', null,
            `${this.consecutiveSendFailures} consecutive send failures — automation halted, no retry. Owner action required.`);
        }
        if (this.halted && this.queue.length) {
          const keep = [];
          for (const q of this.queue.splice(0, this.queue.length)) {
            const softFast = this.halted.soft && ['group', 'existing', 'internal', 'lid'].includes(q.kind);
            if (softFast) { keep.push(q); continue; }
            const e = new Error(`WhatsApp automation halted (${this.halted.reason}). Owner action required.`);
            e.code = 'WA_SAFETY_HALTED';
            q.reject(e);
          }
          this.queue.push(...keep);
        }
        item.reject(err);
      })
      .finally(() => {
        this.lastSendAt = this.now();
        this.sending = false;
        this._pump();
      });
  }

  snapshot() {
    this._rollNewChatDay();
    return {
      enabled: this.enabled,
      halted: this.halted,
      cooldownUntil: this.cooldownUntil > this.now() ? new Date(this.cooldownUntil).toISOString() : null,
      reconnectAttempts: this.attempts,
      qrCount: this.qrCount,
      qrArmed: this.qrArmed(),
      qrArmedUntil: this.qrArmed() ? new Date(this.qrArmedUntil).toISOString() : null,
      consecutiveSendFailures: this.consecutiveSendFailures,
      queuePending: this.queue.length,
      queueCap: this.queueCap,
      gapSec: [Math.round(this.minGapMs / 1000), Math.round(this.maxGapMs / 1000)],
      allowNewChats: this.allowNewChats(),
      directAddAllowed: this.directAddAllowed(),
      newChatsToday: this.newChats.phones.length,
      maxNewChatsPerDay: this.maxNewChatsPerDay,
      stats: { ...this.stats }
    };
  }
}

module.exports = { SafetyLimits, HALT_CODES, RESTART_REQUIRED, istDateStr, jidKind, phone10Of };
