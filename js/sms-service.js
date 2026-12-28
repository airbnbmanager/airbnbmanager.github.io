/**
 * ═══════════════════════════════════════════════════════════════════════════
 * THE UNIQUE HAVEN HOMES — 24x7 VPS WHATSAPP OTP & SMS VERIFICATION ENGINE
 * ═══════════════════════════════════════════════════════════════════════════
 * Connects cleanly to our 24x7 Cloud VPS WhatsApp Gateway:
 *   1. Primary: POST /api/otp/send & /api/otp/verify (Server-verified WhatsApp OTP)
 *   2. Safe transition fallback: POST /send-message if VPS is mid-update
 *   3. Optional OpenSMS Android Gateway fallback
 */

(function (window) {
  'use strict';

  const DEFAULT_WA_GATEWAY = 'https://tuhh-gw.103-169-176-42.sslip.io';

  const WA_SVG_SM = '<svg viewBox="0 0 32 32" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M16.001 3C9.373 3 4 8.373 4 15c0 2.634.86 5.08 2.32 7.06L4 29l7.2-2.28A11.93 11.93 0 0 0 16 27c6.627 0 12-5.373 12-12S22.628 3 16.001 3zm0 21.6c-1.98 0-3.84-.55-5.43-1.5l-.39-.23-4.27 1.35 1.39-4.16-.25-.4A9.55 9.55 0 0 1 5.4 15c0-5.85 4.76-10.6 10.6-10.6S26.6 9.15 26.6 15 21.85 24.6 16 24.6zm5.86-7.9c-.32-.16-1.9-.94-2.19-1.05-.29-.11-.5-.16-.72.16-.21.32-.82 1.05-1.01 1.26-.19.21-.37.24-.69.08-.32-.16-1.34-.49-2.55-1.57-.94-.84-1.58-1.87-1.76-2.19-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.55.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.55-.08-.16-.72-1.74-.98-2.38-.26-.63-.53-.54-.72-.55-.19-.01-.4-.01-.61-.01-.21 0-.55.08-.84.4-.29.32-1.1 1.08-1.1 2.63 0 1.55 1.13 3.05 1.29 3.26.16.21 2.22 3.39 5.39 4.76.75.32 1.34.51 1.8.66.76.24 1.44.21 1.99.13.61-.09 1.9-.78 2.17-1.53.27-.75.27-1.39.19-1.53-.08-.13-.29-.21-.61-.37z"/></svg>';
  const WA_SVG_LG = '<svg viewBox="0 0 32 32" width="28" height="28" fill="#FFFFFF" aria-hidden="true"><path d="M16.001 3C9.373 3 4 8.373 4 15c0 2.634.86 5.08 2.32 7.06L4 29l7.2-2.28A11.93 11.93 0 0 0 16 27c6.627 0 12-5.373 12-12S22.628 3 16.001 3zm0 21.6c-1.98 0-3.84-.55-5.43-1.5l-.39-.23-4.27 1.35 1.39-4.16-.25-.4A9.55 9.55 0 0 1 5.4 15c0-5.85 4.76-10.6 10.6-10.6S26.6 9.15 26.6 15 21.85 24.6 16 24.6zm5.86-7.9c-.32-.16-1.9-.94-2.19-1.05-.29-.11-.5-.16-.72.16-.21.32-.82 1.05-1.01 1.26-.19.21-.37.24-.69.08-.32-.16-1.34-.49-2.55-1.57-.94-.84-1.58-1.87-1.76-2.19-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.55.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.55-.08-.16-.72-1.74-.98-2.38-.26-.63-.53-.54-.72-.55-.19-.01-.4-.01-.61-.01-.21 0-.55.08-.84.4-.29.32-1.1 1.08-1.1 2.63 0 1.55 1.13 3.05 1.29 3.26.16.21 2.22 3.39 5.39 4.76.75.32 1.34.51 1.8.66.76.24 1.44.21 1.99.13.61-.09 1.9-.78 2.17-1.53.27-.75.27-1.39.19-1.53-.08-.13-.29-.21-.61-.37z"/></svg>';

  const SMS_CONFIG = {
    waGatewayUrl: (function () {
      try {
        const stored = localStorage.getItem('tuhh_wa_gateway_url');
        if (stored && !stored.includes('localhost')) return stored.replace(/\/+$/, '');
      } catch (e) {}
      return (window.WA_GATEWAY_URL || DEFAULT_WA_GATEWAY).replace(/\/+$/, '');
    })(),
    gatewayUrl: (function () {
      try { return localStorage.getItem('tuhh_opensms_url') || window.OPENSMS_GATEWAY_URL || ''; } catch (e) { return ''; }
    })(),
    gatewayApiKey: (function () {
      try { return localStorage.getItem('tuhh_opensms_key') || window.OPENSMS_API_KEY || ''; } catch (e) { return ''; }
    })(),
    hostWaNumber: '919450055554',
    companyName: 'The Unique Haven Homes',
    // Safe default: Never send OTP messages via personal/business Baileys WhatsApp (prevents spam/ban flags)
    otpEnabled: false,
    allowBaileysOtp: false
  };

  const OTP_EXPIRY_SECONDS = 300;

  const TuhhSmsService = {
    config: SMS_CONFIG,

    cleanPhone: function (raw) {
      if (!raw) return '';
      let digits = String(raw).replace(/\D/g, '');
      if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
      if (digits.length === 10) return '91' + digits;
      if (digits.length === 12 && digits.startsWith('91')) return digits;
      return digits;
    },

    displayPhone: function (phone) {
      const p = this.cleanPhone(phone);
      if (p.length === 12 && p.startsWith('91')) {
        return `+91 ${p.slice(2, 7)} ${p.slice(7)}`;
      }
      return `+${p}`;
    },

    generateOtp: function () {
      if (window.crypto && window.crypto.getRandomValues) {
        const arr = new Uint32Array(1);
        window.crypto.getRandomValues(arr);
        return String(100000 + (arr[0] % 900000));
      }
      return String(Math.floor(100000 + Math.random() * 900000));
    },

    /**
     * Send 6-digit verification code via 24x7 VPS WhatsApp Gateway
     */
    isOtpEnabled: function () {
      return Boolean(SMS_CONFIG.otpEnabled && SMS_CONFIG.gatewayUrl);
    },

    /**
     * Interactive Direct-Booking & Stay-Pass WhatsApp OTP (triggered explicitly by user)
     * Accepts rawPhone OR { phone, bookingId }
     */
    sendBookingWhatsAppOtp: async function (rawPhoneOrOpts, purpose) {
      const opts = (rawPhoneOrOpts && typeof rawPhoneOrOpts === 'object') ? rawPhoneOrOpts : { phone: rawPhoneOrOpts };
      const phone = opts.phone ? this.cleanPhone(opts.phone) : '';
      const bookingId = opts.bookingId ? String(opts.bookingId).trim() : '';
      if ((!phone || phone.length < 10) && !bookingId) {
        return { success: false, error: 'Please enter a valid 10-digit WhatsApp mobile number or Booking ID.' };
      }
      try {
        const resp = await fetch(`${SMS_CONFIG.waGatewayUrl}/api/otp/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...(phone ? { phone } : {}),
            ...(bookingId ? { bookingId } : {}),
            guestName: 'Guest',
            purpose: purpose || 'Direct Stay Booking'
          })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data?.ok) {
          return {
            success: false,
            offline: resp.status === 503 || resp.status === 502 || resp.status === 404,
            error: data?.error || `WhatsApp gateway error (${resp.status})`
          };
        }
        return {
          success: true,
          phone: data.phone || phone,
          phoneMasked: data.phoneMasked || (phone ? '+91 ******' + phone.slice(-4) : ''),
          otpSessionId: data.otpSessionId || '',
          channel: data.channel || 'whatsapp',
          expiresIn: data.expiresIn || 300
        };
      } catch (e) {
        return { success: false, offline: true, error: e?.message || 'WhatsApp gateway unreachable.' };
      }
    },

    verifyBookingWhatsAppOtp: async function (rawPhoneOrOpts, enteredCode) {
      const opts = (rawPhoneOrOpts && typeof rawPhoneOrOpts === 'object') ? rawPhoneOrOpts : { phone: rawPhoneOrOpts };
      const phone = opts.phone ? this.cleanPhone(opts.phone) : '';
      const otpSessionId = opts.otpSessionId ? String(opts.otpSessionId).trim() : '';
      const cleanOtp = String(enteredCode || '').replace(/\D/g, '').trim();
      if ((!phone && !otpSessionId) || cleanOtp.length !== 6) {
        return { success: false, verified: false, error: 'Please enter the 6-digit OTP received on WhatsApp.' };
      }
      try {
        const resp = await fetch(`${SMS_CONFIG.waGatewayUrl}/api/otp/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...(phone ? { phone } : {}),
            ...(otpSessionId ? { otpSessionId } : {}),
            otp: cleanOtp
          })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data?.verified) {
          return { success: false, verified: false, error: data?.error || 'Invalid OTP code. Check WhatsApp and try again.' };
        }
        const verifiedPhone = data.phone || phone;
        if (verifiedPhone) {
          sessionStorage.setItem('tuhh_otp_state_' + verifiedPhone, JSON.stringify({
            phone: verifiedPhone,
            verified: true,
            guestAuthToken: data.guestAuthToken || '',
            expiresAt: Date.now() + (60 * 60 * 1000)
          }));
        }
        if (data.guestAuthToken) {
          try { localStorage.setItem('tuhh_guest_auth_token_v1', String(data.guestAuthToken)); } catch (_) {}
        }
        return {
          success: true,
          verified: true,
          phone: verifiedPhone,
          bookingId: data.bookingId || '',
          guestAuthToken: data.guestAuthToken || '',
          found: Boolean(data.found),
          guest: data.guest || null
        };
      } catch (e) {
        return { success: false, verified: false, error: e?.message || 'Verification server unreachable.' };
      }
    },

    sendOtp: async function (rawPhone, guestName, purpose) {
      if (!this.isOtpEnabled()) {
        const phone = this.cleanPhone(rawPhone);
        return {
          success: true,
          skipped: true,
          phone,
          sentViaWhatsApp: false,
          sentViaGateway: false,
          channel: 'bypassed_safe'
        };
      }
      const phone = this.cleanPhone(rawPhone);
      if (!phone || phone.length < 10) {
        throw new Error('Please enter a valid 10-digit mobile number.');
      }

      const name = (guestName || 'Guest').trim();
      const otpPurpose = purpose || 'Guest Stay Portal';
      let sentViaWhatsApp = false;
      let serverVerifiedMode = false;
      let channel = 'whatsapp';
      let gatewayError = null;

      // 1. Primary: Dedicated VPS WhatsApp OTP Endpoint
      try {
        const resp = await fetch(`${SMS_CONFIG.waGatewayUrl}/api/otp/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone, guestName: name, purpose: otpPurpose })
        });
        if (resp.ok) {
          const data = await resp.json().catch(() => ({}));
          if (data && data.ok) {
            sentViaWhatsApp = true;
            serverVerifiedMode = true;
            channel = data.channel || 'whatsapp';
            sessionStorage.setItem('tuhh_otp_state_' + phone, JSON.stringify({
              phone,
              serverVerifiedMode: true,
              expiresAt: Date.now() + (OTP_EXPIRY_SECONDS * 1000),
              verified: false,
              name
            }));
            return {
              success: true,
              phone,
              sentViaWhatsApp: true,
              serverVerifiedMode: true,
              channel,
              expiresIn: OTP_EXPIRY_SECONDS
            };
          }
          gatewayError = data?.error || `Gateway ${resp.status}`;
        } else if (resp.status !== 404) {
          const errBody = await resp.json().catch(() => ({}));
          gatewayError = errBody?.error || `Gateway returned ${resp.status}`;
        } else {
          gatewayError = 'route_404';
        }
      } catch (e) {
        gatewayError = e?.message || 'WhatsApp VPS unreachable';
      }

      // 2. Client-side Baileys /send-message OTP fallback intentionally disabled to protect +91 9194109911
      const otp = this.generateOtp();
      sessionStorage.setItem('tuhh_otp_state_' + phone, JSON.stringify({
        phone,
        otp,
        serverVerifiedMode: false,
        expiresAt: Date.now() + (OTP_EXPIRY_SECONDS * 1000),
        verified: false,
        name
      }));

      // 3. Optional OpenSMS Android Gateway fallback if configured
      let sentViaGateway = false;
      if (!sentViaWhatsApp && SMS_CONFIG.gatewayUrl) {
        try {
          const endpoint = SMS_CONFIG.gatewayUrl.replace(/\/+$/, '') + '/v1/messages';
          const smsText = `Your ${SMS_CONFIG.companyName} verification code is: ${otp}. Valid for 5 minutes.`;
          const resp = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(SMS_CONFIG.gatewayApiKey ? { 'Authorization': 'Bearer ' + SMS_CONFIG.gatewayApiKey } : {})
            },
            body: JSON.stringify({ phoneNumber: '+' + phone, message: smsText })
          });
          if (resp.ok) {
            sentViaGateway = true;
            channel = 'sms';
          }
        } catch (e) {}
      }

      return {
        success: sentViaWhatsApp || sentViaGateway,
        phone,
        sentViaWhatsApp,
        sentViaGateway,
        serverVerifiedMode,
        channel,
        gatewayError,
        expiresIn: OTP_EXPIRY_SECONDS
      };
    },

    verifyOtp: async function (rawPhone, enteredCode) {
      const phone = this.cleanPhone(rawPhone);
      const cleanInput = String(enteredCode || '').trim().replace(/\D/g, '');
      if (cleanInput.length !== 6) {
        return { success: false, error: 'Please enter all 6 digits of your OTP.' };
      }

      const stored = sessionStorage.getItem('tuhh_otp_state_' + phone);
      if (!stored) {
        return { success: false, error: 'No verification code found. Please tap Resend OTP.' };
      }

      try {
        const state = JSON.parse(stored);
        if (Date.now() > state.expiresAt) {
          sessionStorage.removeItem('tuhh_otp_state_' + phone);
          return { success: false, error: 'OTP has expired. Please request a new code.' };
        }

        if (state.serverVerifiedMode) {
          const resp = await fetch(`${SMS_CONFIG.waGatewayUrl}/api/otp/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone, otp: cleanInput })
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data?.verified) {
            return { success: false, error: data?.error || 'Invalid OTP code. Check WhatsApp & try again.' };
          }
        } else {
          if (cleanInput !== String(state.otp).trim()) {
            return { success: false, error: 'Invalid OTP code. Check your WhatsApp message & try again.' };
          }
        }

        state.verified = true;
        sessionStorage.setItem('tuhh_otp_state_' + phone, JSON.stringify(state));
        localStorage.setItem('tuhh_verified_guest', JSON.stringify({
          phone,
          verifiedAt: new Date().toISOString(),
          name: state.name
        }));
        return { success: true, phone };
      } catch (e) {
        return { success: false, error: 'Verification error: ' + e.message };
      }
    },

    isPhoneVerified: function (rawPhone) {
      const phone = this.cleanPhone(rawPhone);
      if (!phone) return false;
      if (!this.isOtpEnabled()) return phone.length >= 10;

      const stored = sessionStorage.getItem('tuhh_otp_state_' + phone);
      if (stored) {
        try {
          const state = JSON.parse(stored);
          if (state.verified && Date.now() <= state.expiresAt + (3600 * 1000)) return true;
        } catch (e) {}
      }

      const local = localStorage.getItem('tuhh_verified_guest');
      if (local) {
        try {
          const auth = JSON.parse(local);
          if (auth.phone === phone) return true;
        } catch (e) {}
      }
      return false;
    },

    sendBookingConfirmationSms: async function (booking) {
      if (!booking || !booking.phone) return false;
      const phone = this.cleanPhone(booking.phone);
      const guestName = booking.guest_name || 'Guest';
      const bId = booking.booking_id || '';
      const pName = booking.property_name || 'Luxury Stay';
      const ci = booking.check_in || '';
      const portalUrl = `https://uniquehavenhomesstay.com/guest.html?b=${encodeURIComponent(bId)}`;
      const text = `Dear ${guestName}, your reservation #${bId} for ${pName} (${ci}) is confirmed! Access your Digital Stay Pass, WiFi & Tax Receipt here: ${portalUrl} - The Unique Haven Homes`;

      if (SMS_CONFIG.gatewayUrl) {
        try {
          await fetch(SMS_CONFIG.gatewayUrl.replace(/\/+$/, '') + '/v1/messages', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(SMS_CONFIG.gatewayApiKey ? { 'Authorization': 'Bearer ' + SMS_CONFIG.gatewayApiKey } : {})
            },
            body: JSON.stringify({ phoneNumber: '+' + phone, message: text })
          });
          return true;
        } catch (e) {}
      }
      return false;
    },

    /**
     * Dark-Gold Glassy OTP Verification Modal (Delegates to GlassyOtp engine DdWWd8OTBoO)
     */
    showOtpModal: function (phone, guestName, onVerified, purpose) {
      const displayPhone = this.displayPhone(phone);

      if (window.GlassyOtp && typeof window.GlassyOtp.open === 'function') {
        const otpPurpose = purpose || 'Guest Stay Portal';
        return window.GlassyOtp.open({
          length: 6,
          titleHighlight: 'OTP',
          subtitle: `Enter the 6-digit security code sent to<br><strong style="color:#FDE68A;">${displayPhone}</strong>`,
          initialStatus: 'Sending 6-digit code to your WhatsApp...',
          statusTone: 'info',
          resendSeconds: 55,
          ctaLabel: 'Verify & Proceed →',
          helpHref: `https://wa.me/919450055554?text=${encodeURIComponent('Namaste! I need help accessing my stay pass on ' + displayPhone)}`,
          helpLabel: 'Need help? Message Host on WhatsApp',
          onSend: async () => {
            const res = await TuhhSmsService.sendOtp(phone, guestName, otpPurpose);
            if (res.sentViaWhatsApp || res.sentViaGateway) {
              return {
                ok: true,
                tone: 'ok',
                message: res.sentViaWhatsApp
                  ? 'OTP sent on WhatsApp! Check your messages.'
                  : 'OTP sent via SMS to your mobile.'
              };
            }
            return {
              ok: false,
              tone: 'warn',
              message: `Could not reach gateway (${res.gatewayError || 'offline'}). Use Booking ID or tap Help below.`
            };
          },
          onVerify: async (code) => {
            return TuhhSmsService.verifyOtp(phone, code);
          },
          onSuccess: (result) => {
            if (typeof onVerified === 'function') onVerified(result?.phone || phone);
          }
        });
      }

      const existing = document.getElementById('tuhhOtpModalOverlay');
      if (existing) existing.remove();

      const overlay = document.createElement('div');
      overlay.id = 'tuhhOtpModalOverlay';
      overlay.style.cssText = `
        position: fixed; inset: 0; background: rgba(20, 11, 4, 0.72);
        backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
        z-index: 99999; display: flex; align-items: center; justify-content: center;
        padding: 16px; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      `;

      overlay.innerHTML = `
        <div style="background: #FFFFFF; width: 100%; max-width: 430px; border-radius: 24px; padding: 30px 26px; box-shadow: 0 28px 60px rgba(20, 11, 4, 0.28); border: 1px solid #EAE2D7; position: relative;">
          <button type="button" id="tuhhOtpCloseBtn" aria-label="Close" style="position: absolute; top: 16px; right: 16px; background: #FAF5EF; border: 1px solid #EAE2D7; width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 15px; cursor: pointer; color: #5C4D42; font-weight: 700;">✕</button>

          <div style="text-align: center; margin-bottom: 20px;">
            <div style="width: 56px; height: 56px; border-radius: 16px; background: linear-gradient(135deg, #16A34A, #15803D); color: #FFFFFF; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 12px; box-shadow: 0 10px 22px rgba(22, 163, 74, 0.28);">
              ${WA_SVG_LG}
            </div>
            <h3 style="font-family: 'Fraunces', Georgia, serif; font-size: 21px; font-weight: 700; color: #140B04; margin: 0 0 6px 0;">WhatsApp OTP Verification</h3>
            <p style="font-size: 13.5px; color: #6B5C50; margin: 0; line-height: 1.5;">
              We are sending a 6-digit verification code on WhatsApp to<br>
              <strong style="color: #140B04; font-size: 14.5px;">${displayPhone}</strong>
            </p>
          </div>

          <div id="tuhhOtpStatusBanner" style="background: #FFF8F2; border: 1px solid #EAE2D7; border-radius: 12px; padding: 10px 14px; margin-bottom: 18px; font-size: 12.5px; color: #5C4D42; text-align: center; font-weight: 600;">
            Sending verification code to your WhatsApp...
          </div>

          <div style="display: flex; gap: 8px; justify-content: center; margin-bottom: 18px;">
            <input type="text" maxlength="1" class="tuhh-otp-box" inputmode="numeric" style="width: 46px; height: 54px; text-align: center; font-size: 21px; font-weight: 800; border: 1.5px solid #DFD5C8; border-radius: 12px; outline: none; background: #FAF5EF; color: #140B04; transition: all 0.15s ease;" />
            <input type="text" maxlength="1" class="tuhh-otp-box" inputmode="numeric" style="width: 46px; height: 54px; text-align: center; font-size: 21px; font-weight: 800; border: 1.5px solid #DFD5C8; border-radius: 12px; outline: none; background: #FAF5EF; color: #140B04; transition: all 0.15s ease;" />
            <input type="text" maxlength="1" class="tuhh-otp-box" inputmode="numeric" style="width: 46px; height: 54px; text-align: center; font-size: 21px; font-weight: 800; border: 1.5px solid #DFD5C8; border-radius: 12px; outline: none; background: #FAF5EF; color: #140B04; transition: all 0.15s ease;" />
            <input type="text" maxlength="1" class="tuhh-otp-box" inputmode="numeric" style="width: 46px; height: 54px; text-align: center; font-size: 21px; font-weight: 800; border: 1.5px solid #DFD5C8; border-radius: 12px; outline: none; background: #FAF5EF; color: #140B04; transition: all 0.15s ease;" />
            <input type="text" maxlength="1" class="tuhh-otp-box" inputmode="numeric" style="width: 46px; height: 54px; text-align: center; font-size: 21px; font-weight: 800; border: 1.5px solid #DFD5C8; border-radius: 12px; outline: none; background: #FAF5EF; color: #140B04; transition: all 0.15s ease;" />
            <input type="text" maxlength="1" class="tuhh-otp-box" inputmode="numeric" style="width: 46px; height: 54px; text-align: center; font-size: 21px; font-weight: 800; border: 1.5px solid #DFD5C8; border-radius: 12px; outline: none; background: #FAF5EF; color: #140B04; transition: all 0.15s ease;" />
          </div>

          <div id="tuhhOtpError" style="display: none; color: #B91C1C; background: #FEF2F2; border: 1px solid #FECACA; padding: 8px 12px; border-radius: 10px; font-size: 12.5px; font-weight: 700; text-align: center; margin-bottom: 14px;"></div>

          <button type="button" id="tuhhOtpVerifyBtn" style="width: 100%; min-height: 48px; background: linear-gradient(135deg, #FF7B54, #E05A34); color: #FFFFFF; border: none; padding: 13px; border-radius: 14px; font-size: 15px; font-weight: 800; cursor: pointer; box-shadow: 0 8px 20px rgba(224, 90, 52, 0.28);">
            Verify &amp; Continue
          </button>

          <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-top: 16px; font-size: 12.5px; color: #6B5C50;">
            <span id="tuhhOtpTimer">Resend code in <strong>55s</strong></span>
            <button type="button" id="tuhhOtpResendBtn" style="display: none; background: none; border: none; color: #B45309; font-weight: 700; cursor: pointer; text-decoration: underline; padding: 0;">Resend OTP</button>
            <a href="https://wa.me/919450055554?text=${encodeURIComponent('Namaste! I need help accessing my stay pass on ' + displayPhone)}" target="_blank" rel="noopener" style="color: #15803D; font-weight: 700; text-decoration: none; display: inline-flex; align-items: center; gap: 5px;">
              ${WA_SVG_SM} Help from Host
            </a>
          </div>
        </div>
      `;

      document.body.appendChild(overlay);

      const boxes = overlay.querySelectorAll('.tuhh-otp-box');
      boxes[0]?.focus();

      boxes.forEach((box, idx) => {
        box.addEventListener('focus', () => { box.style.borderColor = '#FF7B54'; box.style.background = '#FFFFFF'; });
        box.addEventListener('blur', () => { box.style.borderColor = '#DFD5C8'; box.style.background = '#FAF5EF'; });

        box.addEventListener('input', (e) => {
          const val = e.target.value.replace(/\D/g, '');
          e.target.value = val ? val[0] : '';
          if (val && idx < boxes.length - 1) boxes[idx + 1].focus();
          if (idx === boxes.length - 1 && val) document.getElementById('tuhhOtpVerifyBtn')?.click();
        });

        box.addEventListener('keydown', (e) => {
          if (e.key === 'Backspace' && !box.value && idx > 0) boxes[idx - 1].focus();
        });

        box.addEventListener('paste', (e) => {
          e.preventDefault();
          const pasteData = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '');
          if (pasteData.length >= 6) {
            boxes.forEach((b, i) => { b.value = pasteData[i] || ''; });
            boxes[boxes.length - 1].focus();
            document.getElementById('tuhhOtpVerifyBtn')?.click();
          }
        });
      });

      document.getElementById('tuhhOtpCloseBtn').onclick = () => overlay.remove();
      overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };

      let secondsLeft = 55;
      const timerEl = document.getElementById('tuhhOtpTimer');
      const resendBtn = document.getElementById('tuhhOtpResendBtn');
      const statusBanner = document.getElementById('tuhhOtpStatusBanner');

      let timerInterval = setInterval(() => {
        secondsLeft--;
        if (secondsLeft <= 0) {
          clearInterval(timerInterval);
          if (timerEl) timerEl.style.display = 'none';
          if (resendBtn) resendBtn.style.display = 'inline-block';
        } else if (timerEl) {
          timerEl.innerHTML = `Resend code in <strong>${secondsLeft}s</strong>`;
        }
      }, 1000);

      const doSend = async () => {
        if (statusBanner) {
          statusBanner.style.background = '#FFF8F2';
          statusBanner.style.borderColor = '#EAE2D7';
          statusBanner.style.color = '#5C4D42';
          statusBanner.textContent = 'Sending 6-digit OTP to your WhatsApp...';
        }
        try {
          const res = await TuhhSmsService.sendOtp(phone, guestName, purpose);
          if (res.sentViaWhatsApp || res.sentViaGateway) {
            if (statusBanner) {
              statusBanner.style.background = '#ECFDF5';
              statusBanner.style.borderColor = '#A7F3D0';
              statusBanner.style.color = '#065F46';
              statusBanner.textContent = res.sentViaWhatsApp
                ? 'OTP sent on WhatsApp! Check your messages.'
                : 'OTP sent via SMS to your mobile.';
            }
          } else if (statusBanner) {
            statusBanner.style.background = '#FEF3C7';
            statusBanner.style.borderColor = '#FDE68A';
            statusBanner.style.color = '#92400E';
            statusBanner.innerHTML = `Could not reach WhatsApp right now (${res.gatewayError || 'offline'}). Please use Booking ID or tap <b>Help from Host</b>.`;
          }
        } catch (err) {
          if (statusBanner) {
            statusBanner.style.background = '#FEF2F2';
            statusBanner.style.borderColor = '#FECACA';
            statusBanner.style.color = '#B91C1C';
            statusBanner.textContent = err.message || 'Unable to send OTP right now.';
          }
        }
      };
      doSend();

      resendBtn.onclick = () => {
        resendBtn.style.display = 'none';
        timerEl.style.display = 'inline-block';
        secondsLeft = 55;
        clearInterval(timerInterval);
        timerInterval = setInterval(() => {
          secondsLeft--;
          if (secondsLeft <= 0) {
            clearInterval(timerInterval);
            if (timerEl) timerEl.style.display = 'none';
            if (resendBtn) resendBtn.style.display = 'inline-block';
          } else if (timerEl) {
            timerEl.innerHTML = `Resend code in <strong>${secondsLeft}s</strong>`;
          }
        }, 1000);
        boxes.forEach(b => b.value = '');
        boxes[0]?.focus();
        doSend();
      };

      const verifyBtn = document.getElementById('tuhhOtpVerifyBtn');
      const errorEl = document.getElementById('tuhhOtpError');

      verifyBtn.onclick = async () => {
        let code = '';
        boxes.forEach(b => code += (b.value || ''));
        if (code.length < 6) {
          errorEl.textContent = 'Please enter all 6 digits of the OTP.';
          errorEl.style.display = 'block';
          return;
        }

        verifyBtn.disabled = true;
        verifyBtn.textContent = 'Verifying…';
        errorEl.style.display = 'none';

        const result = await TuhhSmsService.verifyOtp(phone, code);
        if (result.success) {
          clearInterval(timerInterval);
          verifyBtn.textContent = 'Verified ✓';
          verifyBtn.style.background = '#16A34A';
          setTimeout(() => {
            overlay.remove();
            if (typeof onVerified === 'function') onVerified(result.phone);
          }, 350);
        } else {
          verifyBtn.disabled = false;
          verifyBtn.textContent = 'Verify & Continue';
          errorEl.textContent = result.error || 'Invalid OTP.';
          errorEl.style.display = 'block';
          boxes.forEach(b => b.style.borderColor = '#DC2626');
        }
      };
    }
  };

  window.TuhhSmsService = TuhhSmsService;
})(window);
