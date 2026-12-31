'use strict';
/* Run: node whatsapp-bot/guest-invite-queue.test.js — dry-run only, no sends to WhatsApp. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { GuestInviteQueue, renderInviteTemplate, isOptOutText } = require('./guest-invite-queue');

const quiet = { log() {}, warn() {}, error() {} };
let passed = 0;
function ok(name) { passed += 1; console.log('PASS', name); }
const tick = () => new Promise(r => setImmediate(r));

// IST helpers: build epoch for a given IST wall time on 2027-01-01.
const istEpoch = (h, m = 0) => Date.UTC(2027, 0, 1, h, m) - 5.5 * 3600 * 1000;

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
    }
  };
}

const item = (n) => ({
  stayKey: `91900000000${n}_2027-01-01`,
  bookingIds: [`B${n}`],
  guestPhone: `91900000000${n}`,
  guestName: `Guest${n}`,
  property: 'The Luxe Haven',
  checkIn: '2027-01-01',
  checkOut: '2027-01-02',
  inviteLink: 'https://chat.whatsapp.com/AbC123xYz'
});

async function main() {
  // 1) Template: custom owner template + fallback when {invite_link} missing
  {
    const custom = renderInviteTemplate('Hi {guest_name}, join {property}: {invite_link}', item(1));
    assert.ok(custom.includes('Hi Guest1') && custom.includes('chat.whatsapp.com'));
    const fallback = renderInviteTemplate('no link placeholder', item(1));
    assert.ok(fallback.includes('chat.whatsapp.com'), 'fallback keeps invite link');
    assert.strictEqual(isOptOutText('STOP'), true);
    assert.strictEqual(isOptOutText('band karo please'), true);
    assert.strictEqual(isOptOutText('Wi-Fi password kya hai?'), false);
    ok('custom template render + fallback + opt-out keywords');
  }

  // 2) Only CRM booking guests; dedupe one invite per stay
  {
    const q = new GuestInviteQueue({ now: () => istEpoch(12), logger: quiet });
    assert.strictEqual(q.enqueue({ ...item(1), bookingIds: [] }).status, 'not_crm_booking_guest');
    assert.strictEqual(q.enqueue({ ...item(1), inviteLink: '' }).status, 'missing_invite_link');
    assert.strictEqual(q.enqueue(item(1)).status, 'queued');
    assert.strictEqual(q.enqueue(item(1)).status, 'already_queued_or_sent');
    assert.strictEqual(q.queue.length, 1);
    ok('CRM-booking-only + one invite per stay dedupe');
  }

  // 3) Window: before 11:00 IST nothing sends; dry-run plan shows 11:00+ times
  {
    const c = fakeClock(istEpoch(9, 30));
    const q = new GuestInviteQueue({
      now: c.now, random: () => 0.5, logger: quiet,
      setTimeoutFn: c.setTimeoutFn, clearTimeoutFn: c.clearTimeoutFn
    });
    q.enqueue(item(1)); q.enqueue(item(2));
    const plan = q.dryRunPlan();
    assert.strictEqual(plan.length, 2);
    assert.ok(plan[0].plannedAtIST.includes('11:00'), plan[0].plannedAtIST);
    assert.ok(plan.every(p => p.withinWindow));
    let sends = 0;
    q.start(async () => { sends += 1; }, () => ({ ok: true }));
    await tick();
    assert.strictEqual(sends, 0, 'no send before 11:00 IST');
    c.advance(90 * 60000); c.fireDue(); await tick(); await tick();
    assert.strictEqual(sends, 1, 'first invite at 11:00');
    ok('11:00 IST window gate + dry-run plan');
  }

  // 4) Gap 3–5 min random between invites
  {
    const c = fakeClock(istEpoch(12));
    const q = new GuestInviteQueue({
      now: c.now, random: () => 0.5, logger: quiet,
      setTimeoutFn: c.setTimeoutFn, clearTimeoutFn: c.clearTimeoutFn
    });
    const sentAt = [];
    q.start(async () => { sentAt.push(c.now()); }, () => ({ ok: true }));
    q.enqueue(item(1)); q.enqueue(item(2));
    await tick(); await tick();
    assert.strictEqual(sentAt.length, 1);
    c.advance(4 * 60000 - 1); c.fireDue(); await tick();
    assert.strictEqual(sentAt.length, 1, 'still inside 4min gap (random 0.5 => 4min)');
    c.advance(1); c.fireDue(); await tick(); await tick();
    assert.strictEqual(sentAt.length, 2);
    const gap = sentAt[1] - sentAt[0];
    assert.ok(gap >= 3 * 60000 && gap <= 5 * 60000, `gap ${gap}ms within 3-5min`);
    ok('invite gap random 3-5 min');
  }

  // 5) Daily cap defers; opt-out removes queued + blocks future
  {
    const c = fakeClock(istEpoch(12));
    const q = new GuestInviteQueue({
      now: c.now, random: () => 0, logger: quiet,
      setTimeoutFn: c.setTimeoutFn, clearTimeoutFn: c.clearTimeoutFn,
      getConfig: () => ({ stay_group_invite_daily_cap: 1 })
    });
    let sends = 0;
    q.start(async () => { sends += 1; }, () => ({ ok: true }));
    q.enqueue(item(1)); q.enqueue(item(2)); q.enqueue(item(3));
    await tick(); await tick();
    assert.strictEqual(sends, 1, 'cap 1/day');
    q.markOptOut('919000000003');
    assert.strictEqual(q.enqueue(item(3)).status, 'opted_out');
    assert.strictEqual(q.queue.length, 1, 'opted-out guest removed from queue');
    ok('daily cap + opt-out stop');
  }

  // 6) Restriction signal auto-pauses; owner resume required; state persists
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wa-invite-'));
    const stateFile = path.join(dir, 'guest_invite_queue.json');
    const c = fakeClock(istEpoch(12));
    const mk = () => new GuestInviteQueue({
      now: c.now, random: () => 0, logger: quiet, stateFile,
      setTimeoutFn: c.setTimeoutFn, clearTimeoutFn: c.clearTimeoutFn
    });
    const q = mk();
    let sends = 0;
    q.start(async () => { sends += 1; }, () => ({ ok: false, halt: true, reason: 'restricted_or_forbidden' }));
    q.enqueue(item(1));
    await tick();
    assert.strictEqual(sends, 0);
    assert.ok(q.snapshot().paused, 'auto-paused on restriction');
    const q2 = mk();
    assert.ok(q2.snapshot().paused, 'pause survives restart');
    assert.strictEqual(q2.queue.length, 1, 'queued invite survives restart');
    q2.start(async () => { sends += 1; }, () => ({ ok: true }));
    await tick();
    assert.strictEqual(sends, 0, 'still paused until owner resumes');
    q2.resumeByOwner('test');
    await tick(); await tick();
    assert.strictEqual(sends, 1);
    assert.strictEqual(q2.enqueue(item(1)).status, 'already_queued_or_sent', 'sent dedupe survives');
    ok('restriction auto-pause + owner resume + persistence');
  }

  // 7) Send failure with restriction code pauses queue, no retry burst
  {
    const c = fakeClock(istEpoch(12));
    const q = new GuestInviteQueue({
      now: c.now, random: () => 0, logger: quiet,
      setTimeoutFn: c.setTimeoutFn, clearTimeoutFn: c.clearTimeoutFn
    });
    let calls = 0;
    q.start(async () => { calls += 1; const e = new Error('forbidden'); e.statusCode = 403; throw e; },
      () => ({ ok: true }));
    q.enqueue(item(1)); q.enqueue(item(2));
    await tick(); await tick(); await tick();
    assert.strictEqual(calls, 1, 'second invite not attempted after restriction');
    assert.ok(q.snapshot().paused);
    ok('restriction on send auto-pauses, no retry');
  }

  console.log(`\nALL PASS (${passed} groups)`);
}

main().catch((e) => { console.error('FAIL', e); process.exit(1); });
