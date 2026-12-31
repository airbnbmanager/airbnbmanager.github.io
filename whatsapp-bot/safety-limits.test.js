'use strict';
/* Run: node whatsapp-bot/safety-limits.test.js */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { SafetyLimits } = require('./safety-limits');

const quiet = { log() {}, warn() {}, error() {} };
let passed = 0;
function ok(name) { passed += 1; console.log('PASS', name); }

function fakeClock(start) {
  let t = start;
  const timers = [];
  return {
    now: () => t,
    advance: (ms) => { t += ms; },
    setTimeoutFn: (fn, ms) => { const h = { fn, at: t + ms, unref() {} }; timers.push(h); return h; },
    clearTimeoutFn: () => {},
    fireDue: () => {
      timers.sort((a, b) => a.at - b.at);
      while (timers.length && timers[0].at <= t) timers.shift().fn();
    },
    pendingTimers: () => timers.length
  };
}

async function main() {
  // 1) Reconnect cap + exponential backoff 5min+
  {
    const c = fakeClock(Date.UTC(2026, 11, 31, 12, 0));
    const s = new SafetyLimits({ env: {}, now: c.now, random: () => 0, logger: quiet });
    const delays = [];
    for (let i = 0; i < 4; i++) {
      const d = s.onClose(408);
      assert.strictEqual(d.action, 'reconnect');
      delays.push(d.delayMs);
    }
    assert.deepStrictEqual(delays, [5 * 60000, 10 * 60000, 20 * 60000, 30 * 60000]);
    const fifth = s.onClose(408);
    assert.strictEqual(fifth.action, 'cooldown');
    assert.strictEqual(fifth.delayMs, 30 * 60000);
    assert.strictEqual(s.canConnect().ok, false);
    c.advance(30 * 60000 + 1);
    assert.strictEqual(s.canConnect().ok, true);
    // 515 restart-required: fast, does not count as an attempt
    const d515 = s.onClose(515);
    assert.strictEqual(d515.delayMs, 1500);
    assert.strictEqual(s.attempts, 0);
    ok('reconnect cap 5 + backoff 5/10/20/30min + 30min cooldown + 515 exempt');
  }

  // 2) Restriction/logout halts, no auto-recovery; owner reset recovers
  for (const code of [401, 403, 405, 500]) {
    const s = new SafetyLimits({ env: {}, logger: quiet });
    const d = s.onClose(code);
    assert.strictEqual(d.action, 'halt', String(code));
    assert.strictEqual(s.canConnect().ok, false);
    assert.strictEqual(s.canConnect().halted, true);
    s.resetByOwner('test');
    assert.strictEqual(s.canConnect().ok, true);
  }
  ok('401/403/405/500 halt reconnect; owner reset only');

  // 3) QR cap: 5 QRs ok, 6th pauses 30 min
  {
    const c = fakeClock(Date.UTC(2026, 11, 31, 12, 0));
    const s = new SafetyLimits({ env: {}, now: c.now, logger: quiet });
    for (let i = 0; i < 5; i++) assert.strictEqual(s.onQr().ok, true);
    const sixth = s.onQr();
    assert.strictEqual(sixth.ok, false);
    assert.strictEqual(sixth.pauseMs, 30 * 60000);
    assert.strictEqual(s.canConnect().ok, false);
    s.onOpen();
    assert.strictEqual(s.qrCount, 0);
    ok('QR cap 5 then 30min pause');
  }

  // 4) Send pacing: 45–90s random gap, serial queue
  {
    const c = fakeClock(Date.UTC(2026, 11, 31, 12, 0));
    const s = new SafetyLimits({
      env: {}, now: c.now, random: () => 0.5, logger: quiet,
      setTimeoutFn: c.setTimeoutFn, clearTimeoutFn: c.clearTimeoutFn,
      isExistingChat: () => true
    });
    const sentAt = [];
    const mk = () => async () => { sentAt.push(c.now()); return { key: { id: 'x' } }; };
    const p1 = s.enqueueSend('919999999999@s.whatsapp.net', mk());
    const p2 = s.enqueueSend('919999999999@s.whatsapp.net', mk());
    await p1;
    await new Promise(r => setImmediate(r)); // let queue pump schedule the gap timer
    assert.strictEqual(sentAt.length, 1, 'second send must wait for the gap');
    c.advance(67499); // gap = 45 + 0.5*(90-45) = 67.5s
    c.fireDue();
    await new Promise(r => setImmediate(r));
    assert.strictEqual(sentAt.length, 1, 'still inside the gap');
    c.advance(1);
    c.fireDue();
    await p2;
    assert.strictEqual(sentAt.length, 2);
    assert.ok(sentAt[1] - sentAt[0] >= 45000 && sentAt[1] - sentAt[0] <= 90000, 'gap within 45-90s');
    ok('send pacing gap 45-90s random, serial');
  }

  // 5) Queue cap 10
  {
    const c = fakeClock(Date.UTC(2026, 11, 31, 12, 0));
    const s = new SafetyLimits({
      env: {}, now: c.now, random: () => 0, logger: quiet,
      setTimeoutFn: c.setTimeoutFn, clearTimeoutFn: c.clearTimeoutFn,
      isExistingChat: () => true
    });
    await s.enqueueSend('919999999999@s.whatsapp.net', async () => ({}));
    const pending = [];
    for (let i = 0; i < 10; i++) pending.push(s.enqueueSend('919999999999@s.whatsapp.net', async () => ({})));
    await assert.rejects(
      s.enqueueSend('919999999999@s.whatsapp.net', async () => ({})),
      (e) => e.code === 'WA_SAFETY_QUEUE_FULL'
    );
    pending.forEach(p => p.catch(() => {}));
    ok('queue cap 10 pending, 11th dropped');
  }

  // 6) New-chat gate: default reply-only; toggle ON + 20/day cap; OTP consent; groups/internal/existing pass
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wa-safety-'));
    const stateFile = path.join(dir, 'safety_state.json');
    let cfg = {};
    const mk = () => new SafetyLimits({
      env: { WA_SAFETY_MIN_GAP_MS: '0', WA_SAFETY_MAX_GAP_MS: '0' }, logger: quiet, stateFile,
      getConfig: () => cfg,
      isExistingChat: (p) => p === '9000000001',
      isInternalPhone: (p) => p === '9000000002'
    });
    const s = mk();
    await assert.rejects(
      s.enqueueSend('919000000099@s.whatsapp.net', async () => ({})),
      (e) => e.code === 'WA_SAFETY_NEW_CHAT_DISABLED'
    );
    await s.enqueueSend('919000000001@s.whatsapp.net', async () => ({})); // existing
    await s.enqueueSend('919000000002@s.whatsapp.net', async () => ({})); // internal
    await s.enqueueSend('120363000000000000@g.us', async () => ({}));     // group
    await assert.rejects(
      s.enqueueSend('status@broadcast', async () => ({})),
      (e) => e.code === 'WA_SAFETY_BLOCKED_TARGET'
    );
    // OTP consent: one send to a new number, then gate closes again
    s.markConsented('919000000077');
    await s.enqueueSend('919000000077@s.whatsapp.net', async () => ({}));
    await assert.rejects(
      s.enqueueSend('919000000077@s.whatsapp.net', async () => ({})),
      (e) => e.code === 'WA_SAFETY_NEW_CHAT_DISABLED'
    );
    // Owner toggle ON: 20 distinct new chats allowed, 21st blocked; persists across restart
    cfg = { allow_new_chat_initiation: true };
    for (let i = 0; i < 20; i++) {
      const p = '98100000' + String(i).padStart(2, '0');
      await s.enqueueSend('91' + p + '@s.whatsapp.net', async () => ({}));
    }
    await assert.rejects(
      s.enqueueSend('919820000001@s.whatsapp.net', async () => ({})),
      (e) => e.code === 'WA_SAFETY_NEW_CHAT_DAILY_CAP'
    );
    const s2 = mk();
    assert.strictEqual(s2.snapshot().newChatsToday, 20, 'daily counter survives restart');
    ok('new-chat default OFF, OTP consent, toggle ON + 20/day cap persisted');
  }

  // 7) Direct-add REMOVED: no toggle/env can re-enable; booking-invite exception is narrow
  {
    let cfg = { allow_direct_group_add: true };
    const s = new SafetyLimits({ env: { WA_ALLOW_DIRECT_GROUP_ADD: '1', WA_SAFETY_MIN_GAP_MS: '0', WA_SAFETY_MAX_GAP_MS: '0' }, logger: quiet, getConfig: () => cfg });
    assert.strictEqual(s.directAddAllowed(), false, 'direct-add removed, toggle ignored');
    // Verified CRM booking invite passes even in reply-only mode...
    await s.enqueueSend('919000000055@s.whatsapp.net', async () => ({}), { guestInvite: true, bookingVerified: true });
    // ...but unverified / non-invite new chats stay blocked.
    await assert.rejects(
      s.enqueueSend('919000000056@s.whatsapp.net', async () => ({}), { guestInvite: true }),
      (e) => e.code === 'WA_SAFETY_NEW_CHAT_DISABLED'
    );
    await assert.rejects(
      s.enqueueSend('919000000057@s.whatsapp.net', async () => ({})),
      (e) => e.code === 'WA_SAFETY_NEW_CHAT_DISABLED'
    );
    ok('direct-add removed; verified booking invite exception only');
  }

  console.log(`\nALL PASS (${passed} groups)`);
}

main().catch((e) => { console.error('FAIL', e); process.exit(1); });
