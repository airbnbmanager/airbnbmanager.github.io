'use strict';
/**
 * Guest stay-group invite queue — invite-link only, never direct-add.
 *
 * Owner-approved flow (2026-12-31):
 *  - Stay group is created with staff only; guest receives one invite
 *    message with the group invite link and may join or ignore it.
 *  - Invites are queued and sent only after 11:00 IST (and not after
 *    21:00 IST by default), one at a time, random 3–5 minute gap.
 *  - Only a CRM booking guest (booking ids + phone from guest_register)
 *    can be queued; one invite per stay; daily cap (default 20).
 *  - STOP / opt-out permanently stops invites to that number.
 *  - Restriction/logout (or any external pause signal) auto-pauses the
 *    queue; nothing retries in a loop. Owner resumes manually.
 *
 * State is persisted (queue, sent keys, opt-outs, daily count) so a
 * restart can never re-send. An item claimed as "sending" before a
 * crash is marked failed_unknown on load and is never resent.
 * Zero dependencies; clock/timers/random injectable for dry-run tests.
 */
const fs = require('fs');
const path = require('path');

const DEFAULT_INVITE_TEMPLATE =
  'Namaste *{guest_name} ji*, *{property}* ({check_in} – {check_out}) ke liye aapka Support Group ready hai.\n\n' +
  'Join karne ke liye link open karein:\n{invite_link}\n\n' +
  'Kisi bhi help ke liye please isi group me message karein. Join karna bilkul aapki marzi hai.';

const OPT_OUT_RE = /^\s*(stop|stop karo|band karo|opt[\s-]?out|unsubscribe|message mat karo|msg mat karo|report|block)\b/i;

function istParts(ts) {
  const d = new Date(ts + 5.5 * 3600 * 1000);
  return {
    dateStr: d.toISOString().slice(0, 10),
    minutes: d.getUTCHours() * 60 + d.getUTCMinutes()
  };
}

function parseHHMM(raw, defMin) {
  const m = String(raw || '').match(/^(\d{1,2}):(\d{2})/);
  if (!m) return defMin;
  const h = Math.min(23, Math.max(0, Number(m[1])));
  const min = Math.min(59, Math.max(0, Number(m[2])));
  return h * 60 + min;
}

function phone10Of(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
}

function isOptOutText(text) {
  return OPT_OUT_RE.test(String(text || ''));
}

/** Render owner template; falls back to default if it lacks {invite_link}. */
function renderInviteTemplate(template, vars = {}) {
  let tpl = String(template || '').trim();
  if (!tpl || !tpl.includes('{invite_link}') || tpl.length > 1500) tpl = DEFAULT_INVITE_TEMPLATE;
  const values = {
    guest_name: vars.guestName || 'Guest',
    property: vars.property || 'The Unique Haven Homes',
    check_in: vars.checkIn || '',
    check_out: vars.checkOut || '',
    invite_link: vars.inviteLink || '',
    wifi_password: vars.wifiPassword || ''
  };
  return tpl.replace(/\{(\w+)\}/g, (whole, key) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : whole);
}

class GuestInviteQueue {
  constructor(opts = {}) {
    this.now = opts.now || (() => Date.now());
    this.random = opts.random || Math.random;
    this.logger = opts.logger || console;
    this.getConfig = opts.getConfig || (() => ({}));
    this.stateFile = opts.stateFile || null;
    this.setTimeoutFn = opts.setTimeoutFn || setTimeout;
    this.clearTimeoutFn = opts.clearTimeoutFn || clearTimeout;
    this.onStatus = opts.onStatus || (() => {});
    this.minGapMs = 3 * 60 * 1000;
    this.maxGapMs = 5 * 60 * 1000;
    this.queue = [];            // pending items (FIFO)
    this.sentKeys = new Set();  // stayKey + phone10_checkIn dedupe
    this.optOuts = new Set();   // phone10
    this.daily = { date: istParts(this.now()).dateStr, count: 0 };
    this.lastSentAt = 0;
    this.paused = null;         // { reason, at }
    this.sending = false;
    this._timer = null;
    this._sendFn = null;
    this._canSend = null;
    this.stats = { queued: 0, sent: 0, deduped: 0, optOutBlocked: 0, capDeferred: 0, failed: 0, pauses: 0 };
    this._loadState();
  }

  _cfg() { try { return this.getConfig() || {}; } catch (e) { return {}; } }

  dailyCap() {
    const v = Number(this._cfg().stay_group_invite_daily_cap);
    return Number.isFinite(v) ? Math.min(20, Math.max(1, Math.floor(v))) : 20;
  }

  /** Send window in IST minutes; start is floored at 11:00 by owner rule. */
  window() {
    const cfg = this._cfg();
    const start = Math.max(11 * 60, parseHHMM(cfg.stay_group_after_time, 11 * 60));
    let end = parseHHMM(cfg.stay_group_invite_until_time, 21 * 60);
    if (end <= start) end = 21 * 60;
    return { start, end };
  }

  _loadState() {
    if (!this.stateFile) return;
    try {
      const data = JSON.parse(fs.readFileSync(this.stateFile, 'utf8'));
      if (Array.isArray(data.queue)) {
        // Claimed-but-unconfirmed sends are never resent (one invite only).
        this.queue = data.queue.filter(i => i && i.status === 'queued');
      }
      if (Array.isArray(data.sentKeys)) this.sentKeys = new Set(data.sentKeys.slice(-2000));
      if (Array.isArray(data.optOuts)) this.optOuts = new Set(data.optOuts.slice(-2000));
      if (data.daily && data.daily.date === istParts(this.now()).dateStr) this.daily = data.daily;
      this.lastSentAt = Number(data.lastSentAt || 0);
      this.paused = data.paused || null;
    } catch (e) { /* first run */ }
  }

  _saveState() {
    if (!this.stateFile) return;
    try {
      fs.mkdirSync(path.dirname(this.stateFile), { recursive: true });
      const tmp = this.stateFile + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify({
        queue: this.queue,
        sentKeys: [...this.sentKeys].slice(-2000),
        optOuts: [...this.optOuts].slice(-2000),
        daily: this.daily,
        lastSentAt: this.lastSentAt,
        paused: this.paused
      }));
      fs.renameSync(tmp, this.stateFile);
    } catch (e) {
      this.logger.warn('[GUEST-INVITE] state save failed:', e.message);
    }
  }

  _rollDay() {
    const today = istParts(this.now()).dateStr;
    if (this.daily.date !== today) { this.daily = { date: today, count: 0 }; this._saveState(); }
  }

  _dedupeKeys(item) {
    return [item.stayKey, `${item.guestPhone10}_${item.checkIn}`].filter(Boolean);
  }

  /**
   * Queue one invite. item: { stayKey, bookingIds[], guestPhone,
   * guestName, property, checkIn, checkOut, inviteLink, wifiPassword }
   * Returns { ok, status } — never throws for policy rejections.
   */
  enqueue(item = {}) {
    const guestPhone10 = phone10Of(item.guestPhone);
    const bookingIds = Array.isArray(item.bookingIds) ? item.bookingIds.filter(Boolean) : [];
    if (!bookingIds.length || !guestPhone10) return { ok: false, status: 'not_crm_booking_guest' };
    if (!/^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+$/.test(String(item.inviteLink || ''))) {
      return { ok: false, status: 'missing_invite_link' };
    }
    if (this._cfg().stay_group_invite_enabled === false) return { ok: false, status: 'disabled' };
    if (this.optOuts.has(guestPhone10)) {
      this.stats.optOutBlocked += 1;
      return { ok: false, status: 'opted_out' };
    }
    const entry = {
      stayKey: String(item.stayKey || `${guestPhone10}_${item.checkIn || ''}`),
      bookingIds,
      guestPhone: String(item.guestPhone),
      guestPhone10,
      guestName: String(item.guestName || 'Guest'),
      property: String(item.property || ''),
      checkIn: String(item.checkIn || ''),
      checkOut: String(item.checkOut || ''),
      inviteLink: String(item.inviteLink),
      wifiPassword: String(item.wifiPassword || ''),
      status: 'queued',
      queuedAt: new Date(this.now()).toISOString(),
      attempts: 0
    };
    const keys = this._dedupeKeys(entry);
    if (keys.some(k => this.sentKeys.has(k)) ||
        this.queue.some(q => this._dedupeKeys(q).some(k => keys.includes(k)))) {
      this.stats.deduped += 1;
      return { ok: true, status: 'already_queued_or_sent' };
    }
    this.queue.push(entry);
    this.stats.queued += 1;
    this._saveState();
    this._pump();
    return { ok: true, status: 'queued', position: this.queue.length };
  }

  markOptOut(phone, reason = 'guest_stop') {
    const p10 = phone10Of(phone);
    if (!p10) return false;
    this.optOuts.add(p10);
    const before = this.queue.length;
    this.queue = this.queue.filter(q => q.guestPhone10 !== p10);
    this._saveState();
    this.logger.warn(`[GUEST-INVITE] Opt-out recorded (${reason}); removed ${before - this.queue.length} queued invite(s).`);
    return true;
  }

  isOptedOut(phone) { return this.optOuts.has(phone10Of(phone)); }

  pause(reason) {
    if (!this.paused) {
      this.paused = { reason: String(reason || 'paused'), at: new Date(this.now()).toISOString() };
      this.stats.pauses += 1;
      this.logger.error(`[GUEST-INVITE] Queue auto-paused: ${this.paused.reason}. Owner resume required.`);
      this._saveState();
    }
  }

  resumeByOwner(source) {
    this.paused = null;
    this._saveState();
    this.logger.warn(`[GUEST-INVITE] Owner resumed queue (${source || 'manual'}).`);
    this._pump();
  }

  /**
   * Start processing. sendFn(item, text) performs the real send.
   * canSend() returns { ok } or { ok:false, reason, halt?:true } —
   * halt:true (restriction/logout) auto-pauses until owner resumes.
   */
  start(sendFn, canSend) {
    this._sendFn = sendFn;
    this._canSend = canSend || (() => ({ ok: true }));
    this._pump();
  }

  _nextGapMs() {
    if (!this.lastSentAt) return 0;
    const gap = this.minGapMs + this.random() * (this.maxGapMs - this.minGapMs);
    return Math.max(0, this.lastSentAt + gap - this.now());
  }

  _windowWaitMs() {
    const { start, end } = this.window();
    const mins = istParts(this.now()).minutes;
    if (mins < start) return (start - mins) * 60000;
    if (mins >= end) return (24 * 60 - mins + start) * 60000;
    return 0;
  }

  _schedule(ms) {
    if (this._timer) return;
    this._timer = this.setTimeoutFn(() => { this._timer = null; this._pump(); }, ms);
    if (this._timer && this._timer.unref) this._timer.unref();
  }

  _pump() {
    if (!this._sendFn || this.sending || this._timer) return;
    const item = this.queue[0];
    if (!item) return;
    if (this.paused) return;
    const gate = this._canSend();
    if (!gate.ok) {
      if (gate.halt) { this.pause(gate.reason || 'restriction_detected'); return; }
      this._schedule(60 * 1000);
      return;
    }
    const windowWait = this._windowWaitMs();
    if (windowWait > 0) { this._schedule(Math.min(windowWait, 15 * 60 * 1000)); return; }
    this._rollDay();
    if (this.daily.count >= this.dailyCap()) {
      this.stats.capDeferred += 1;
      this._schedule(15 * 60 * 1000);
      return;
    }
    const gapWait = this._nextGapMs();
    if (gapWait > 0) { this._schedule(gapWait); return; }
    if (this.optOuts.has(item.guestPhone10)) {
      this.queue.shift();
      this.stats.optOutBlocked += 1;
      this._saveState();
      this._notify(item, 'opted_out');
      this._pump();
      return;
    }
    // Claim before sending: persisted sent-keys make a crash safe.
    this.queue.shift();
    item.status = 'sending';
    item.attempts += 1;
    this._dedupeKeys(item).forEach(k => this.sentKeys.add(k));
    this.sending = true;
    this._saveState();
    const text = renderInviteTemplate(this._cfg().stay_group_invite_message_template, item);
    Promise.resolve()
      .then(() => this._sendFn(item, text))
      .then(() => {
        this.daily.count += 1;
        this.lastSentAt = this.now();
        this.stats.sent += 1;
        item.status = 'sent';
        this._saveState();
        this._notify(item, 'sent');
      })
      .catch((err) => {
        this.stats.failed += 1;
        item.status = 'failed';
        const code = Number(err && (err.statusCode || err.code)) || 0;
        if ([401, 403, 405, 500].includes(code) || /restricted|forbidden|logged.?out/i.test(String(err && err.message))) {
          this.pause(`send_restriction_${code || 'detected'}`);
        }
        this._saveState();
        this._notify(item, 'failed', err);
      })
      .finally(() => {
        this.sending = false;
        this._pump();
      });
  }

  _notify(item, status, err) {
    try { this.onStatus(item, status, err); } catch (e) { /* listener only */ }
  }

  /** Dry-run plan: planned send times, no state mutation, no sends. */
  dryRunPlan() {
    const { start, end } = this.window();
    let cursor = this.now();
    const mins = istParts(cursor).minutes;
    if (mins < start) cursor += (start - mins) * 60000;
    if (this.lastSentAt) cursor = Math.max(cursor, this.lastSentAt + this.minGapMs);
    return this.queue.map((item, i) => {
      const at = cursor;
      cursor += this.minGapMs + this.random() * (this.maxGapMs - this.minGapMs);
      return {
        position: i + 1,
        stayKey: item.stayKey,
        guestName: item.guestName,
        property: item.property,
        plannedAtIST: new Date(at + 5.5 * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 16),
        withinWindow: istParts(at).minutes >= start && istParts(at).minutes < end,
        text: renderInviteTemplate(this._cfg().stay_group_invite_message_template, item)
      };
    });
  }

  snapshot() {
    this._rollDay();
    const { start, end } = this.window();
    const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    return {
      queued: this.queue.length,
      sentToday: this.daily.count,
      dailyCap: this.dailyCap(),
      gapMin: [3, 5],
      windowIST: `${fmt(start)}-${fmt(end)}`,
      paused: this.paused,
      optOuts: this.optOuts.size,
      stats: { ...this.stats }
    };
  }
}

module.exports = { GuestInviteQueue, DEFAULT_INVITE_TEMPLATE, renderInviteTemplate, isOptOutText, istParts };
