# WhatsApp Bot Safety Limits — anti-restriction patch

**Status: branch/PR only. NOT deployed. Production bot untouched.**
Kill-switch (`auto_send_enabled=false`) and the stopped VPS bot stay as-is
until the owner reviews this PR and decides a deploy window.

## Why
2026-12-31: number restricted repeatedly, session logged out, and the old
reconnect logic cleared auth keys and regenerated QR codes in a loop
(1851 QR generations in one day). Direct-adding guests to stay groups is
a suspected trigger. This patch removes every automatic behaviour that
looks like bulk/automated abuse to WhatsApp.

## What changed (`safety-limits.js` + small `server.js` wiring)
1. **QR/reconnect loop cap** — max 5 QR codes and max 5 reconnect
   attempts, then a 30 min pause. Exponential backoff from 5 min
   (5 → 10 → 20 → 30 min). `515` restart-required (normal right after
   QR pairing) reconnects in 1.5 s and does not count as an attempt.
2. **Send pacing** — every Baileys send goes through one serial queue:
   random 45–90 s gap between sends, queue cap 10 pending (excess
   dropped with `WA_SAFETY_QUEUE_FULL`, never burst), max 20 **new**
   chats/day (IST, persisted in `auth_session/safety_state.json` so a
   restart cannot reset it). Replies in existing chats jump ahead of
   proactive/scheduler sends but still respect the gap. OTP the user
   just requested is consent (not a cold chat) and skips the gap.
3. **Direct guest add REMOVED** (owner decision 2026-12-31) — no
   toggle/env can re-enable it. Stay groups are created staff-only
   (caretaker + manager + owners); `/api/create-group` likewise keeps
   only internal numbers and returns `skippedParticipants` + invite
   link. The guest is never added by the bot.
4. **Guest invite queue** (`guest-invite-queue.js`) — one invite-link
   message per CRM booking stay, only to the booking guest number in
   CRM, queued and sent **after 11:00 IST** (default till 21:00),
   one at a time with **random 3–5 min gap**, **daily cap 10**
   (CRM-editable 1–20), dedupe persisted across restarts (crash-safe:
   claimed sends never resent), **STOP/opt-out** permanently stops
   that number, and restriction/logout **auto-pauses** the queue
   until owner resumes. Message template is owner-editable in CRM
   WhatsApp Hub settings (`stay_group_invite_message_template`,
   placeholders `{guest_name} {property} {check_in} {check_out}
   {invite_link} {wifi_password}`; template without `{invite_link}`
   falls back to the safe default). Guest may join or ignore — no
   follow-up invite is ever sent for that stay.
5. **New-chat initiation OFF by default (reply-only)** — sends to a
   number with no existing chat are blocked
   (`WA_SAFETY_NEW_CHAT_DISABLED`) until owner toggle
   `allow_new_chat_initiation=true` (then the 20/day cap applies).
   Sole exception: the verified CRM booking invite above. Groups,
   internal/staff numbers, existing chats and `@lid` replies are
   unaffected. Broadcast/newsletter targets are always refused.
6. **Restriction/logout auto-stop** — disconnect 401/403/405/500 halts
   reconnecting completely: auth keys are NOT cleared, no QR is
   generated, the process stays up (API/health) but WhatsApp stays
   down. Recovery is manual only: owner checks the number in the
   WhatsApp app, then force-QR (`/logout`) or restart.
   `/status` (staff) and `/api/automation-health` expose `waSafety`
   and `guestInviteQueue` snapshots (halted/paused, queued, sent
   today/cap, window, opt-outs, blocked counts).

Toggles are read live from `config.json` on every send (no restart) and
are protected from stale CRM clients overwriting them. CRM toggle UI is
a follow-up; until then set them via config API/file. Env equivalents:
`WA_ALLOW_NEW_CHATS=1`, `WA_ALLOW_DIRECT_GROUP_ADD=1`.
Rollback: `WA_SAFETY_ENABLED=0` + restart (owner decision only).

## Known behaviour changes to accept before deploy
- Multi-message replies (text + payment QR image) now arrive 45–90 s
  apart; a scheduler dispatch of 10 messages takes ~11 min.
- Welcome DMs to guests who never messaged stay blocked until the
  owner turns new-chat initiation ON; the stay-group invite link is
  the one approved exception (11:00+ IST, 3–5 min gap, cap 10/day).
  Invites queued after 21:00 IST wait for next day 11:00.
- A transient network drop now means ≥5 min offline (was ~3–5 s).
- Existing-chat detection uses `chats_store.json` (last 200 chats);
  older contacts count as "new" — conservative on purpose.

## Deploy gate (do NOT skip)
1. Bot self-updater still pulls `whatsapp-bot/` from the OLD public
   repo every 15 min. Repoint it to this private repo or disable it
   BEFORE deploying, otherwise this patch is overwritten and merging
   here deploys nothing.
2. Restriction must be lifted and the number checked in the app first.
3. Deploy in a quiet window with `auto_send_enabled=false`, QR-scan
   once (max 5 QRs, then it pauses 30 min — scan promptly), verify
   `/status` → `waSafety`, one owner-number test, one OTP test, then
   enable auto-send and watch the first scheduler dispatch.
4. Tests: `node whatsapp-bot/safety-limits.test.js` (7 groups) and `node whatsapp-bot/guest-invite-queue.test.js` (7 groups, dry-run) and
   `node --check whatsapp-bot/server.js`.

Note: PR #4 (`bot/alert-pacing`, logout alert + lighter pacing) overlaps
the pacing idea with much smaller gaps. This patch supersedes its pacing
numbers; the logout-alert part of #4 is still worth wiring separately.
