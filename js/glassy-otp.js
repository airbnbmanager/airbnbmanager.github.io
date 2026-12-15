/**
 * ═══════════════════════════════════════════════════════════════════════════
 * THE UNIQUE HAVEN HOMES (TUHH) — GLASSY DARK-GOLD OTP VERIFICATION UI
 * Inspired by Instagram Reel DdWWd8OTBoO (Chamfered Obsidian Glass +
 * Champagne Gold Caret + Orbital Verification Morph + Emerald Security Lock)
 * ═══════════════════════════════════════════════════════════════════════════
 */

(function (window) {
  'use strict';

  const STYLE_ID = 'tuhh-glassy-otp-styles';
  const OVERLAY_ID = 'tuhhGlassyOtpOverlay';

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatCountdown(secs) {
    const s = Math.max(0, Math.floor(secs || 0));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .go-overlay {
        position: fixed;
        inset: 0;
        z-index: 100020;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        background:
          radial-gradient(circle at 22% 18%, rgba(212, 175, 55, 0.16), transparent 48%),
          radial-gradient(circle at 80% 82%, rgba(92, 18, 42, 0.28), transparent 52%),
          rgba(7, 5, 4, 0.84);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        font-family: 'Plus Jakarta Sans', 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif;
        opacity: 0;
        transition: opacity 0.26s ease;
      }
      .go-overlay.go-open {
        opacity: 1;
      }

      .go-shell {
        position: relative;
        width: 100%;
        max-width: 416px;
        transform: translate3d(0, 18px, 0) scale(0.96);
        transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .go-overlay.go-open .go-shell {
        transform: translate3d(0, 0, 0) scale(1);
      }

      /* Detached beveled corner glass triangles (DdWWd8OTBoO signature detail) */
      .go-corner-tl,
      .go-corner-br {
        position: absolute;
        width: 40px;
        height: 40px;
        pointer-events: none;
        z-index: 2;
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        transition: opacity 0.3s ease, filter 0.3s ease;
      }
      .go-corner-tl {
        top: 0;
        left: 0;
        clip-path: polygon(0 0, 100% 0, 0 100%);
        background: linear-gradient(135deg, rgba(255, 255, 255, 0.14), rgba(24, 17, 13, 0.92));
        border-top-left-radius: 6px;
        filter: drop-shadow(0 0 1px rgba(212, 175, 55, 0.45));
      }
      .go-corner-br {
        bottom: 0;
        right: 0;
        clip-path: polygon(100% 0, 100% 100%, 0 100%);
        background: linear-gradient(315deg, rgba(255, 255, 255, 0.14), rgba(24, 17, 13, 0.92));
        border-bottom-right-radius: 6px;
        filter: drop-shadow(0 0 1px rgba(212, 175, 55, 0.45));
      }
      .go-shell.is-verified .go-corner-tl,
      .go-shell.is-verified .go-corner-br {
        filter: drop-shadow(0 0 1px rgba(34, 197, 94, 0.55));
      }

      .go-bevel-border {
        position: relative;
        padding: 1.5px;
        background: linear-gradient(135deg, rgba(234, 179, 8, 0.52) 0%, rgba(255, 255, 255, 0.14) 48%, rgba(234, 179, 8, 0.45) 100%);
        clip-path: polygon(
          48px 0,
          calc(100% - 16px) 0,
          100% 16px,
          100% calc(100% - 48px),
          calc(100% - 48px) 100%,
          16px 100%,
          0 calc(100% - 16px),
          0 48px
        );
        box-shadow: 0 28px 70px rgba(0, 0, 0, 0.68);
        transition: background 0.35s ease;
      }
      .go-shell.is-verified .go-bevel-border {
        background: linear-gradient(135deg, rgba(34, 197, 94, 0.65) 0%, rgba(16, 185, 129, 0.25) 50%, rgba(34, 197, 94, 0.6) 100%);
      }

      .go-card {
        position: relative;
        padding: 32px 24px 26px;
        background:
          linear-gradient(155deg, rgba(30, 21, 16, 0.96) 0%, rgba(14, 10, 8, 0.98) 58%, rgba(22, 13, 18, 0.98) 100%);
        backdrop-filter: blur(22px);
        -webkit-backdrop-filter: blur(22px);
        clip-path: polygon(
          47px 0,
          calc(100% - 15px) 0,
          100% 15px,
          100% calc(100% - 47px),
          calc(100% - 47px) 100%,
          15px 100%,
          0 calc(100% - 15px),
          0 47px
        );
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
        color: #F8FAFC;
        overflow: hidden;
        transition: background 0.45s ease;
      }

      /* Subtle diagonal champagne-gold sheen behind card surface */
      .go-card::before {
        content: '';
        position: absolute;
        inset: -35%;
        background: linear-gradient(
          118deg,
          transparent 34%,
          rgba(234, 179, 8, 0.11) 48%,
          rgba(253, 230, 138, 0.05) 52%,
          transparent 66%
        );
        pointer-events: none;
        transition: opacity 0.4s ease;
      }

      /* Emerald wash upon verification */
      .go-shell.is-verified .go-card {
        background:
          radial-gradient(circle at 50% 0%, rgba(34, 197, 94, 0.20), transparent 62%),
          linear-gradient(160deg, rgba(16, 36, 24, 0.95) 0%, rgba(11, 15, 13, 0.97) 100%);
      }
      .go-shell.is-verified .go-card::before {
        opacity: 0.15;
      }

      /* Outer beveled border replaces fixed SVG path cleanly at any height */

      .go-close {
        position: absolute;
        top: 14px;
        right: 16px;
        z-index: 5;
        width: 32px;
        height: 32px;
        border-radius: 10px;
        border: 1px solid rgba(255, 255, 255, 0.10);
        background: rgba(255, 255, 255, 0.04);
        color: #CBD5E1;
        font-size: 15px;
        font-weight: 700;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.18s ease;
      }
      .go-close:hover {
        background: rgba(234, 179, 8, 0.14);
        border-color: rgba(234, 179, 8, 0.38);
        color: #FDE68A;
      }

      .go-header {
        position: relative;
        z-index: 4;
        text-align: center;
      }
      .go-badge {
        width: 48px;
        height: 48px;
        margin: 0 auto 14px;
        border-radius: 14px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(234, 179, 8, 0.09);
        border: 1px solid rgba(234, 179, 8, 0.34);
        box-shadow: 0 0 24px rgba(234, 179, 8, 0.16);
        color: #EAB308;
        transition: all 0.35s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .go-shell.is-verified .go-badge {
        background: rgba(34, 197, 94, 0.14);
        border-color: rgba(34, 197, 94, 0.45);
        box-shadow: 0 0 28px rgba(34, 197, 94, 0.25);
        color: #22C55E;
        transform: scale(1.04);
      }

      .go-title {
        margin: 0 0 6px;
        font-size: 21px;
        font-weight: 800;
        letter-spacing: -0.02em;
        color: #FFFFFF;
      }
      .go-title .go-accent {
        color: #EAB308;
        transition: color 0.3s ease;
      }
      .go-shell.is-verified .go-title .go-accent {
        color: #22C55E;
      }
      .go-subtitle {
        margin: 0;
        font-size: 12.5px;
        line-height: 1.5;
        color: #A8A29E;
      }

      .go-status {
        position: relative;
        z-index: 4;
        margin: 14px auto 0;
        padding: 7px 12px;
        border-radius: 10px;
        font-size: 11.5px;
        font-weight: 600;
        text-align: center;
        border: 1px solid rgba(212, 175, 55, 0.22);
        background: rgba(234, 179, 8, 0.08);
        color: #FDE68A;
        transition: all 0.25s ease;
      }
      .go-status.tone-info {
        border-color: rgba(212, 175, 55, 0.22);
        background: rgba(234, 179, 8, 0.08);
        color: #FDE68A;
      }
      .go-status.tone-ok {
        border-color: rgba(34, 197, 94, 0.32);
        background: rgba(34, 197, 94, 0.10);
        color: #86EFAC;
      }
      .go-status.tone-warn {
        border-color: rgba(245, 158, 11, 0.36);
        background: rgba(245, 158, 11, 0.12);
        color: #FCD34D;
      }
      .go-status.tone-err {
        border-color: rgba(239, 68, 68, 0.42);
        background: rgba(239, 68, 68, 0.14);
        color: #FCA5A5;
      }

      /* Interactive Stage (Zero-CLS morph between Row -> Orbit -> Success) */
      .go-stage {
        position: relative;
        z-index: 4;
        height: 146px;
        margin: 10px 0 6px;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .go-tiles {
        position: relative;
        width: 100%;
        height: 100%;
        --tile-w: 44px;
        --tile-h: 52px;
        --tile-gap: 52px;
        transition: transform 0.35s ease;
      }
      @media (max-width: 400px) {
        .go-card {
          padding: 28px 16px 22px;
        }
        .go-tiles {
          --tile-w: 39px;
          --tile-h: 48px;
          --tile-gap: 45px;
        }
      }

      .go-tile {
        position: absolute;
        left: 50%;
        top: 50%;
        width: var(--tile-w);
        height: var(--tile-h);
        margin-left: calc(var(--tile-w) / -2);
        margin-top: calc(var(--tile-h) / -2);
        transform: translate3d(calc((var(--i) - var(--mid)) * var(--tile-gap)), 0, 0);
        transition: transform 0.44s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.28s ease;
      }

      .go-tile-inner {
        position: relative;
        width: 100%;
        height: 100%;
        border-radius: 12px;
        background: rgba(23, 18, 15, 0.94);
        border: 1.5px solid rgba(255, 255, 255, 0.14);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05);
        display: flex;
        align-items: center;
        justify-content: center;
        transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease, transform 0.2s ease;
      }

      .go-tile.is-filled .go-tile-inner {
        border-color: rgba(234, 179, 8, 0.48);
        background: rgba(30, 23, 17, 0.98);
      }

      .go-tile.is-focused .go-tile-inner {
        border-color: #EAB308;
        box-shadow: 0 0 20px rgba(234, 179, 8, 0.28), inset 0 0 8px rgba(234, 179, 8, 0.12);
        background: rgba(32, 24, 16, 0.98);
      }

      .go-shell.has-error .go-tile .go-tile-inner {
        border-color: rgba(239, 68, 68, 0.85);
        box-shadow: 0 0 16px rgba(239, 68, 68, 0.25);
      }

      .go-input {
        width: 100% !important;
        height: 100% !important;
        min-width: 0 !important;
        padding: 0 !important;
        margin: 0 !important;
        border: none !important;
        outline: none !important;
        background: transparent !important;
        text-align: center !important;
        font-family: 'Outfit', 'Plus Jakarta Sans', monospace !important;
        font-size: 21px !important;
        font-weight: 800 !important;
        color: #FFFFFF !important;
        caret-color: transparent !important;
        font-variant-numeric: tabular-nums !important;
        box-shadow: none !important;
      }

      .go-caret {
        position: absolute;
        width: 2px;
        height: 22px;
        border-radius: 2px;
        background: #EAB308;
        box-shadow: 0 0 10px rgba(234, 179, 8, 0.75);
        pointer-events: none;
        opacity: 0;
      }
      .go-tile.is-focused:not(.is-filled) .go-caret {
        animation: goCaretBlink 1.05s infinite ease-in-out;
      }
      @keyframes goCaretBlink {
        0%, 100% { opacity: 0.15; transform: scaleY(0.88); }
        50% { opacity: 1; transform: scaleY(1); }
      }

      /* Orbital Spinner State (matches Reel DdWWd8OTBoO frames f_03 & f_05) */
      .go-shell.is-verifying .go-tiles {
        animation: goOrbitSpin 1.6s linear infinite;
      }
      .go-shell.is-verifying .go-tile {
        transform:
          rotate(calc(var(--i) * (360deg / var(--total))))
          translateY(-50px)
          rotate(calc(-1 * var(--i) * (360deg / var(--total))))
          scale(0.84);
      }
      .go-shell.is-verifying .go-tile-inner {
        border-color: rgba(234, 179, 8, 0.65);
        box-shadow: 0 0 14px rgba(234, 179, 8, 0.25);
        animation: goCounterSpin 1.6s linear infinite;
      }
      .go-shell.is-verifying .go-caret {
        display: none;
      }
      @keyframes goOrbitSpin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      @keyframes goCounterSpin {
        from { transform: rotate(0deg); }
        to { transform: rotate(-360deg); }
      }

      /* Converge & Emerald Verified Ring (matches frame f_07) */
      .go-shell.is-verified .go-tile {
        transform: translate3d(0, 0, 0) scale(0.35);
        opacity: 0;
        pointer-events: none;
      }

      .go-success-box {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 58px;
        height: 58px;
        margin-left: -29px;
        margin-top: -29px;
        border-radius: 15px;
        background: rgba(15, 23, 18, 0.96);
        border: 2px solid #22C55E;
        box-shadow: 0 0 32px rgba(34, 197, 94, 0.4);
        display: flex;
        align-items: center;
        justify-content: center;
        color: #FFFFFF;
        opacity: 0;
        transform: scale(0.55);
        pointer-events: none;
        transition: transform 0.38s cubic-bezier(0.22, 1, 0.36, 1) 0.1s, opacity 0.25s ease 0.1s;
      }
      .go-shell.is-verified .go-success-box {
        opacity: 1;
        transform: scale(1);
      }
      .go-check-path {
        stroke-dasharray: 36;
        stroke-dashoffset: 36;
        transition: stroke-dashoffset 0.38s ease 0.22s;
      }
      .go-shell.is-verified .go-check-path {
        stroke-dashoffset: 0;
      }

      @keyframes goShake {
        0%, 100% { transform: translate3d(0, 0, 0); }
        20% { transform: translate3d(-8px, 0, 0); }
        40% { transform: translate3d(8px, 0, 0); }
        60% { transform: translate3d(-5px, 0, 0); }
        80% { transform: translate3d(5px, 0, 0); }
      }
      .go-shell.go-shake .go-stage {
        animation: goShake 0.38s cubic-bezier(0.36, 0.07, 0.19, 0.97);
      }

      .go-error {
        position: relative;
        z-index: 4;
        display: none;
        margin: 0 auto 12px;
        padding: 7px 12px;
        border-radius: 10px;
        background: rgba(239, 68, 68, 0.14);
        border: 1px solid rgba(239, 68, 68, 0.35);
        color: #FCA5A5;
        font-size: 12px;
        font-weight: 700;
        text-align: center;
      }

      .go-resend-row {
        position: relative;
        z-index: 4;
        text-align: center;
        margin: 2px 0 18px;
        font-size: 12px;
        color: #9CA3AF;
        font-weight: 500;
      }
      .go-resend-timer {
        color: #EAB308;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
      }
      .go-resend-btn {
        background: none;
        border: none;
        color: #EAB308;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        padding: 0;
        text-decoration: underline;
      }
      .go-resend-btn:hover {
        color: #FDE68A;
      }

      .go-cta {
        position: relative;
        z-index: 4;
        width: 100%;
        min-height: 46px;
        border: none;
        border-radius: 13px;
        background: linear-gradient(135deg, #EAB308 0%, #C4951C 100%);
        color: #140B04;
        font-size: 14px;
        font-weight: 800;
        letter-spacing: 0.01em;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        box-shadow: 0 10px 26px rgba(234, 179, 8, 0.25);
        transition: all 0.25s ease;
      }
      .go-cta:hover:not(:disabled) {
        transform: translateY(-1px);
        box-shadow: 0 14px 30px rgba(234, 179, 8, 0.35);
      }
      .go-cta:disabled {
        opacity: 0.88;
        cursor: default;
      }
      .go-shell.is-verified .go-cta {
        background: linear-gradient(135deg, #22C55E 0%, #10B981 100%);
        color: #042F1E;
        box-shadow: 0 12px 30px rgba(34, 197, 94, 0.34);
      }

      .go-btn-spin {
        width: 15px;
        height: 15px;
        border-radius: 50%;
        border: 2px solid rgba(20, 11, 4, 0.25);
        border-top-color: #140B04;
        animation: goOrbitSpin 0.75s linear infinite;
      }

      .go-foot-help {
        position: relative;
        z-index: 4;
        margin-top: 13px;
        text-align: center;
      }
      .go-foot-help a {
        color: #86EFAC;
        font-size: 12px;
        font-weight: 700;
        text-decoration: none;
        opacity: 0.92;
      }
      .go-foot-help a:hover {
        text-decoration: underline;
        opacity: 1;
      }
    `;
    document.head.appendChild(style);
  }

  const KEY_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg>`;
  const SHIELD_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`;

  const GlassyOtp = {
    close: function () {
      const existing = document.getElementById(OVERLAY_ID);
      if (existing) {
        if (typeof existing._cleanup === 'function') existing._cleanup();
        existing.remove();
      }
    },

    open: function (opts) {
      injectStyles();
      this.close();

      const cfg = Object.assign({
        length: 6,
        titleHighlight: 'OTP',
        subtitle: 'Enter the 6-digit security code sent to your device',
        initialStatus: '',
        statusTone: 'info',
        resendSeconds: 55,
        ctaLabel: 'Verify & Proceed →',
        helpHref: '',
        helpLabel: '',
        onSend: null,
        onVerify: null,
        onSuccess: null,
        onCancel: null
      }, opts || {});

      const total = Math.max(4, Math.min(8, Number(cfg.length) || 6));
      const mid = (total - 1) / 2;

      const overlay = document.createElement('div');
      overlay.id = OVERLAY_ID;
      overlay.className = 'go-overlay';

      let tilesHtml = '';
      for (let i = 0; i < total; i++) {
        tilesHtml += `
          <div class="go-tile" data-idx="${i}" style="--i:${i};--mid:${mid};--total:${total};">
            <div class="go-tile-inner">
              <input
                type="text"
                maxlength="1"
                class="go-input"
                inputmode="numeric"
                pattern="[0-9]*"
                autocomplete="${i === 0 ? 'one-time-code' : 'off'}"
                aria-label="OTP digit ${i + 1}"
              />
              <span class="go-caret" aria-hidden="true"></span>
            </div>
          </div>
        `;
      }

      overlay.innerHTML = `
        <div class="go-shell" id="goShell">
          <div class="go-corner-tl" aria-hidden="true"></div>
          <div class="go-corner-br" aria-hidden="true"></div>

          <div class="go-bevel-border">
          <div class="go-card">
            <button type="button" class="go-close" id="goCloseBtn" aria-label="Close">✕</button>

            <div class="go-header">
              <div class="go-badge" id="goBadge">${KEY_SVG}</div>
              <h3 class="go-title" id="goTitle">Verify <span class="go-accent">${escHtml(cfg.titleHighlight)}</span></h3>
              <p class="go-subtitle" id="goSubtitle">${cfg.subtitle}</p>
            </div>

            <div class="go-status tone-${escHtml(cfg.statusTone)}" id="goStatus" style="${cfg.initialStatus ? '' : 'display:none;'}">${escHtml(cfg.initialStatus)}</div>

            <div class="go-stage">
              <div class="go-tiles" id="goTiles">${tilesHtml}</div>
              <div class="go-success-box" aria-hidden="true">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
                  <path class="go-check-path" d="M5 13l4 4L19 7" />
                </svg>
              </div>
            </div>

            <div class="go-error" id="goError"></div>

            <div class="go-resend-row" id="goResendRow">
              Didn't receive the code?
              <span class="go-resend-timer" id="goTimerText">Resend in ${formatCountdown(cfg.resendSeconds)}</span>
              <button type="button" class="go-resend-btn" id="goResendBtn" style="display:none;">Resend OTP</button>
            </div>

            <button type="button" class="go-cta" id="goVerifyBtn">${escHtml(cfg.ctaLabel)}</button>

            ${cfg.helpHref ? `
              <div class="go-foot-help">
                <a href="${escHtml(cfg.helpHref)}" target="_blank" rel="noopener">${escHtml(cfg.helpLabel || 'Need help? Contact Host on WhatsApp')}</a>
              </div>
            ` : ''}
          </div>
          </div>
        </div>
      `;

      document.body.appendChild(overlay);
      requestAnimationFrame(() => overlay.classList.add('go-open'));

      const shell = overlay.querySelector('#goShell');
      const badgeEl = overlay.querySelector('#goBadge');
      const titleEl = overlay.querySelector('#goTitle');
      const subtitleEl = overlay.querySelector('#goSubtitle');
      const statusEl = overlay.querySelector('#goStatus');
      const errorEl = overlay.querySelector('#goError');
      const timerEl = overlay.querySelector('#goTimerText');
      const resendBtn = overlay.querySelector('#goResendBtn');
      const resendRow = overlay.querySelector('#goResendRow');
      const verifyBtn = overlay.querySelector('#goVerifyBtn');
      const closeBtn = overlay.querySelector('#goCloseBtn');
      const tiles = Array.from(overlay.querySelectorAll('.go-tile'));
      const inputs = tiles.map(t => t.querySelector('.go-input'));

      let closed = false;
      let busy = false;
      let timerId = null;
      let secondsLeft = Number(cfg.resendSeconds) || 55;

      function setStatus(message, tone) {
        if (!statusEl) return;
        if (!message) {
          statusEl.style.display = 'none';
          return;
        }
        statusEl.className = `go-status tone-${tone || 'info'}`;
        statusEl.textContent = message;
        statusEl.style.display = 'block';
      }

      function setError(message) {
        if (!errorEl) return;
        if (!message) {
          errorEl.style.display = 'none';
          shell.classList.remove('has-error');
          return;
        }
        errorEl.textContent = message;
        errorEl.style.display = 'block';
        shell.classList.add('has-error');
        shell.classList.remove('go-shake');
        void shell.offsetWidth;
        shell.classList.add('go-shake');
      }

      function syncTileStates() {
        inputs.forEach((inp, idx) => {
          const tile = tiles[idx];
          tile.classList.toggle('is-filled', Boolean(inp.value));
        });
      }

      function startCountdown() {
        clearInterval(timerId);
        secondsLeft = Number(cfg.resendSeconds) || 55;
        if (timerEl) {
          timerEl.style.display = 'inline';
          timerEl.textContent = `Resend in ${formatCountdown(secondsLeft)}`;
        }
        if (resendBtn) resendBtn.style.display = 'none';

        timerId = setInterval(() => {
          secondsLeft--;
          if (secondsLeft <= 0) {
            clearInterval(timerId);
            if (timerEl) timerEl.style.display = 'none';
            if (resendBtn) resendBtn.style.display = 'inline';
          } else if (timerEl) {
            timerEl.textContent = `Resend in ${formatCountdown(secondsLeft)}`;
          }
        }, 1000);
      }

      async function triggerSend() {
        startCountdown();
        if (typeof cfg.onSend !== 'function') return;
        setStatus('Sending verification code...', 'info');
        try {
          const res = await cfg.onSend();
          if (closed) return;
          if (res && res.ok === false) {
            setStatus(res.message || 'Could not deliver OTP right now.', res.tone || 'warn');
          } else if (res && res.message) {
            setStatus(res.message, res.tone || 'ok');
          } else {
            setStatus('Security code sent! Check your messages.', 'ok');
          }
        } catch (err) {
          if (closed) return;
          setStatus(err?.message || 'Unable to send verification code.', 'err');
        }
      }

      function getCode() {
        return inputs.map(i => i.value || '').join('');
      }

      async function submitVerification() {
        if (busy || closed) return;
        const code = getCode();
        if (code.length < total) {
          setError(`Please enter all ${total} digits.`);
          const firstEmpty = inputs.findIndex(i => !i.value);
          (inputs[firstEmpty >= 0 ? firstEmpty : 0])?.focus();
          return;
        }

        busy = true;
        setError('');
        shell.classList.add('is-verifying');
        verifyBtn.disabled = true;
        verifyBtn.innerHTML = `<span class="go-btn-spin"></span><span>Verifying Code...</span>`;

        const minAnimDelay = new Promise(r => setTimeout(r, 680));
        let result = { success: true };

        try {
          const verifyPromise = typeof cfg.onVerify === 'function'
            ? Promise.resolve(cfg.onVerify(code))
            : Promise.resolve({ success: true });
          const [res] = await Promise.all([verifyPromise, minAnimDelay]);
          result = res || { success: false, error: 'Verification failed.' };
        } catch (err) {
          await minAnimDelay;
          result = { success: false, error: err?.message || 'Verification failed.' };
        }

        if (closed) return;

        shell.classList.remove('is-verifying');

        if (result.success) {
          clearInterval(timerId);
          shell.classList.add('is-verified');
          if (badgeEl) badgeEl.innerHTML = SHIELD_SVG;
          if (titleEl) titleEl.innerHTML = `Verified <span class="go-accent">Successfully</span>`;
          if (subtitleEl) subtitleEl.textContent = 'Your security verification code has been confirmed.';
          if (statusEl) statusEl.style.display = 'none';
          if (resendRow) resendRow.style.visibility = 'hidden';
          verifyBtn.innerHTML = `${SHIELD_SVG.replace('width="20" height="20"', 'width="16" height="16"')}<span>Verified &amp; Secured</span>`;

          setTimeout(async () => {
            GlassyOtp.close();
            if (typeof cfg.onSuccess === 'function') {
              await cfg.onSuccess(result);
            }
          }, 820);
        } else {
          busy = false;
          verifyBtn.disabled = false;
          verifyBtn.innerHTML = escHtml(cfg.ctaLabel);
          setError(result.error || 'Invalid OTP code. Please try again.');
          inputs[total - 1]?.focus();
        }
      }

      inputs.forEach((inp, idx) => {
        inp.addEventListener('focus', () => {
          tiles.forEach((t, j) => t.classList.toggle('is-focused', j === idx));
          setTimeout(() => inp.select(), 0);
        });
        inp.addEventListener('blur', () => {
          tiles[idx].classList.remove('is-focused');
        });
        inp.addEventListener('input', (e) => {
          if (busy) return;
          setError('');
          const raw = (e.target.value || '').replace(/\D/g, '');
          if (raw.length > 1) {
            for (let k = 0; k < total; k++) {
              inputs[k].value = raw[k] || '';
            }
            syncTileStates();
            const nextIdx = Math.min(raw.length, total - 1);
            inputs[nextIdx]?.focus();
            if (getCode().length === total) submitVerification();
            return;
          }
          e.target.value = raw ? raw[0] : '';
          syncTileStates();
          if (raw && idx < total - 1) {
            inputs[idx + 1].focus();
          } else if (getCode().length === total) {
            submitVerification();
          }
        });
        inp.addEventListener('keydown', (e) => {
          if (busy) { e.preventDefault(); return; }
          if (e.key === 'Backspace') {
            if (!inp.value && idx > 0) {
              inputs[idx - 1].value = '';
              syncTileStates();
              inputs[idx - 1].focus();
            } else {
              setTimeout(syncTileStates, 0);
            }
          } else if (e.key === 'ArrowLeft' && idx > 0) {
            inputs[idx - 1].focus();
          } else if (e.key === 'ArrowRight' && idx < total - 1) {
            inputs[idx + 1].focus();
          } else if (e.key === 'Enter') {
            submitVerification();
          } else if (e.key === 'Escape') {
            closeBtn.click();
          }
        });
        inp.addEventListener('paste', (e) => {
          if (busy) return;
          e.preventDefault();
          const pasted = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '');
          if (!pasted) return;
          for (let k = 0; k < total; k++) {
            inputs[k].value = pasted[k] || '';
          }
          syncTileStates();
          inputs[Math.min(pasted.length, total) - 1]?.focus();
          if (getCode().length === total) submitVerification();
        });
      });

      resendBtn.onclick = () => {
        if (busy) return;
        setError('');
        inputs.forEach(i => { i.value = ''; });
        syncTileStates();
        inputs[0]?.focus();
        triggerSend();
      };

      verifyBtn.onclick = submitVerification;

      const handleCancel = () => {
        GlassyOtp.close();
        if (typeof cfg.onCancel === 'function') cfg.onCancel();
      };
      closeBtn.onclick = handleCancel;
      overlay.onclick = (e) => {
        if (e.target === overlay && !busy) handleCancel();
      };

      overlay._cleanup = () => {
        closed = true;
        clearInterval(timerId);
      };

      setTimeout(() => inputs[0]?.focus(), 80);
      triggerSend();

      return {
        setStatus,
        setError,
        close: () => GlassyOtp.close()
      };
    }
  };

  window.GlassyOtp = GlassyOtp;
})(window);
