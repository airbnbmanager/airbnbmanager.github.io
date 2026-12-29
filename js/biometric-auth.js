/* ═══════════════════════════════════════════════════════════════════════════
   THE UNIQUE HAVEN HOMES CRM — WEBAUTHN BIOMETRIC AUTH ENGINE (FIDO2)
   Supports Mac Touch ID, iPad/iPhone Face ID & Touch ID, Android Fingerprint,
   and Windows Hello with cryptographic signature verification + App Lock.
   ═══════════════════════════════════════════════════════════════════════════ */
(function (window) {
  'use strict';

  const STORAGE_KEY = 'tuhh_bio_vault_v1';
  const UNLOCKED_SESSION_KEY = 'tuhh_bio_session_unlocked';
  const LOCK_IDLE_MS = 15 * 60 * 1000;

  let _lastActivityTs = Date.now();
  let _idleWatcherStarted = false;

  function bufToB64u(buf) {
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function b64uToBuf(b64u) {
    const pad = b64u.length % 4 === 0 ? '' : '='.repeat(4 - (b64u.length % 4));
    const b64 = String(b64u).replace(/-/g, '+').replace(/_/g, '/') + pad;
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out.buffer;
  }

  function randomChallenge(len = 32) {
    const arr = new Uint8Array(len);
    crypto.getRandomValues(arr);
    return arr;
  }

  function getDeviceLabel() {
    const ua = navigator.userAgent || '';
    const plat = navigator.platform || '';
    if (/iPad/i.test(ua) || (plat === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'iPad Face ID / Touch ID';
    if (/iPhone|iPod/i.test(ua)) return 'iPhone Face ID / Touch ID';
    if (/Mac/i.test(plat) || /Macintosh/i.test(ua)) return 'Mac Touch ID';
    if (/Android/i.test(ua)) return 'Android Fingerprint';
    if (/Win/i.test(plat) || /Windows/i.test(ua)) return 'Windows Hello';
    return 'Device Biometrics';
  }

  function getButtonLabel() {
    const d = getDeviceLabel();
    if (d.includes('iPad') || d.includes('iPhone')) return 'Face ID / Touch ID';
    if (d.includes('Mac')) return 'Touch ID';
    if (d.includes('Android')) return 'Fingerprint';
    if (d.includes('Windows')) return 'Windows Hello';
    return 'Fingerprint / Face ID';
  }

  function readVault() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return (parsed && parsed.credentialIdB64 && parsed.rpId === window.location.hostname) ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function writeVault(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function clearVault() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      sessionStorage.removeItem(UNLOCKED_SESSION_KEY);
    } catch (e) {}
  }

  function isWebAuthnSupported() {
    return Boolean(
      window.PublicKeyCredential &&
      navigator.credentials &&
      navigator.credentials.create &&
      navigator.credentials.get &&
      window.crypto &&
      window.crypto.subtle &&
      window.isSecureContext
    );
  }

  async function isPlatformAvailable() {
    if (!isWebAuthnSupported()) return false;
    try {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch (e) {
      return false;
    }
  }

  async function deriveAesKey(rawIdBuf, saltBuf) {
    const keyMat = await crypto.subtle.importKey('raw', rawIdBuf, { name: 'PBKDF2' }, false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: saltBuf, iterations: 120000, hash: 'SHA-256' },
      keyMat,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptSecret(plainText, rawIdBuf) {
    const salt = randomChallenge(16);
    const iv = randomChallenge(12);
    const aesKey = await deriveAesKey(rawIdBuf, salt);
    const enc = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      aesKey,
      new TextEncoder().encode(plainText)
    );
    return {
      saltB64: bufToB64u(salt.buffer),
      ivB64: bufToB64u(iv.buffer),
      cipherB64: bufToB64u(enc)
    };
  }

  async function decryptSecret(vaultSecret, rawIdBuf) {
    const salt = b64uToBuf(vaultSecret.saltB64);
    const iv = b64uToBuf(vaultSecret.ivB64);
    const cipher = b64uToBuf(vaultSecret.cipherB64);
    const aesKey = await deriveAesKey(rawIdBuf, salt);
    const dec = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, cipher);
    return new TextDecoder().decode(dec);
  }

  function concatBuffers(a, b) {
    const ua = new Uint8Array(a);
    const ub = new Uint8Array(b);
    const out = new Uint8Array(ua.length + ub.length);
    out.set(ua, 0);
    out.set(ub, ua.length);
    return out.buffer;
  }

  function derToP1363(derBuf, coordLen = 32) {
    const bytes = new Uint8Array(derBuf);
    if (bytes[0] !== 0x30) return derBuf;
    let idx = 2;
    if (bytes[1] & 0x80) idx = 2 + (bytes[1] & 0x7f);
    if (bytes[idx] !== 0x02) return derBuf;
    const rLen = bytes[idx + 1];
    const rStart = idx + 2;
    const rBytes = bytes.slice(rStart, rStart + rLen);
    idx = rStart + rLen;
    if (bytes[idx] !== 0x02) return derBuf;
    const sLen = bytes[idx + 1];
    const sStart = idx + 2;
    const sBytes = bytes.slice(sStart, sStart + sLen);

    const out = new Uint8Array(coordLen * 2);
    const copyPadded = (src, destOffset) => {
      const clean = src.length > coordLen ? src.slice(src.length - coordLen) : src;
      out.set(clean, destOffset + (coordLen - clean.length));
    };
    copyPadded(rBytes, 0);
    copyPadded(sBytes, coordLen);
    return out.buffer;
  }

  async function verifyAssertionResponse(assertion, expectedChallengeB64, vault) {
    if (!assertion || !assertion.response) throw new Error('Invalid biometric response');
    const resp = assertion.response;
    const clientData = JSON.parse(new TextDecoder().decode(resp.clientDataJSON));

    if (clientData.type !== 'webauthn.get') throw new Error('Invalid WebAuthn assertion type');
    if (clientData.challenge !== expectedChallengeB64) throw new Error('Biometric challenge mismatch');
    if (clientData.origin !== window.location.origin) throw new Error('Origin mismatch');
    if (bufToB64u(assertion.rawId) !== vault.credentialIdB64) throw new Error('Credential mismatch');

    const authData = new Uint8Array(resp.authenticatorData);
    if (authData.length < 37) throw new Error('Invalid authenticator data');
    const expectedRpHash = new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(window.location.hostname))
    );
    for (let i = 0; i < 32; i++) {
      if (authData[i] !== expectedRpHash[i]) throw new Error('RP ID hash mismatch');
    }
    const flags = authData[32];
    if ((flags & 0x01) === 0 || (flags & 0x04) === 0) {
      throw new Error('User biometric verification was not completed');
    }

    if (vault.spkiB64 && vault.spkiAlg) {
      const clientHash = await crypto.subtle.digest('SHA-256', resp.clientDataJSON);
      const signedPayload = concatBuffers(resp.authenticatorData, clientHash);
      const spkiBuf = b64uToBuf(vault.spkiB64);

      if (vault.spkiAlg === -7) {
        const pubKey = await crypto.subtle.importKey(
          'spki', spkiBuf, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']
        );
        const ok = await crypto.subtle.verify(
          { name: 'ECDSA', hash: 'SHA-256' }, pubKey, derToP1363(resp.signature, 32), signedPayload
        );
        if (!ok) throw new Error('Biometric signature verification failed');
      } else if (vault.spkiAlg === -257) {
        const pubKey = await crypto.subtle.importKey(
          'spki', spkiBuf, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']
        );
        const ok = await crypto.subtle.verify(
          { name: 'RSASSA-PKCS1-v1_5' }, pubKey, resp.signature, signedPayload
        );
        if (!ok) throw new Error('Biometric RSA signature verification failed');
      }
    }
    return true;
  }

  async function enrollPasskey(opts = {}) {
    const available = await isPlatformAvailable();
    if (!available) {
      throw new Error('This browser/device does not have an active Touch ID, Face ID, or Fingerprint sensor.');
    }

    const session = window.SESSION || {};
    const email = String(opts.email || session.email || '').trim();
    const userId = String(opts.userId || session.userId || email || 'tuhh-staff');
    const displayName = String(opts.displayName || session.displayName || email || 'TUHH Team Member');
    const password = opts.password ? String(opts.password) : null;

    if (!email) throw new Error('Email is required to bind biometric credential.');

    const challenge = randomChallenge(32);
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'The Unique Haven Homes CRM',
          id: window.location.hostname
        },
        user: {
          id: new TextEncoder().encode(userId.slice(0, 64)),
          name: email,
          displayName
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 }
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          residentKey: 'preferred',
          userVerification: 'required'
        },
        timeout: 60000,
        attestation: 'none'
      }
    });

    if (!cred) throw new Error('Biometric registration was cancelled.');

    let spkiB64 = null;
    let spkiAlg = null;
    try {
      if (cred.response && typeof cred.response.getPublicKey === 'function') {
        const pk = cred.response.getPublicKey();
        if (pk) {
          spkiB64 = bufToB64u(pk);
          spkiAlg = typeof cred.response.getPublicKeyAlgorithm === 'function'
            ? cred.response.getPublicKeyAlgorithm()
            : -7;
        }
      }
    } catch (e) {}

    const prev = readVault();
    let encryptedCred = (prev && prev.email === email && prev.encryptedCred) ? prev.encryptedCred : null;
    if (password) {
      encryptedCred = await encryptSecret(JSON.stringify({ email, password }), cred.rawId);
    }

    const record = {
      version: 1,
      rpId: window.location.hostname,
      credentialIdB64: bufToB64u(cred.rawId),
      spkiB64,
      spkiAlg,
      userId,
      email,
      displayName,
      role: String(session.role || opts.role || 'staff'),
      deviceLabel: getDeviceLabel(),
      enrolledAt: new Date().toISOString(),
      appLockEnabled: opts.appLockEnabled !== undefined ? Boolean(opts.appLockEnabled) : true,
      encryptedCred
    };

    writeVault(record);
    try { sessionStorage.setItem(UNLOCKED_SESSION_KEY, '1'); } catch (e) {}
    return record;
  }

  async function verifyBiometricHardwareOnly() {
    const vault = readVault();
    if (!vault) throw new Error('No biometric passkey enrolled on this device yet.');

    const challenge = randomChallenge(32);
    const expectedB64 = bufToB64u(challenge.buffer);
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId: window.location.hostname,
        allowCredentials: [{ type: 'public-key', id: b64uToBuf(vault.credentialIdB64) }],
        userVerification: 'required',
        timeout: 60000
      }
    });

    await verifyAssertionResponse(assertion, expectedB64, vault);
    return { assertion, vault };
  }

  async function loginWithBiometrics() {
    const { assertion, vault } = await verifyBiometricHardwareOnly();
    if (!vault.encryptedCred) {
      throw new Error('Quick-unlock password is not stored yet (Google OAuth login detected). Sign in once via Google or bind Email Password in Preferences.');
    }

    const raw = await decryptSecret(vault.encryptedCred, assertion.rawId);
    const creds = JSON.parse(raw);
    if (!creds || !creds.email || !creds.password) {
      throw new Error('Stored biometric vault was invalid. Please re-enroll once.');
    }

    if (!window.sb || !window.sb.auth) throw new Error('Supabase client unavailable.');
    const { data, error } = await window.sb.auth.signInWithPassword({
      email: creds.email,
      password: creds.password
    });

    if (error || !data || !data.user) {
      if (/invalid|credentials/i.test(error?.message || '')) clearVault();
      throw new Error(error?.message || 'CRM verification failed. Please sign in normally.');
    }

    try { sessionStorage.setItem(UNLOCKED_SESSION_KEY, '1'); } catch (e) {}
    if (typeof window.loadProfile === 'function') {
      await window.loadProfile(data.user.id);
    }
    return data.user;
  }

  function hasEnrolledCredentials() {
    return Boolean(readVault());
  }

  function hasPasswordVault() {
    const v = readVault();
    return Boolean(v && v.encryptedCred);
  }

  function needsSessionUnlock(userId) {
    const vault = readVault();
    if (!vault || !vault.appLockEnabled) return false;
    if (userId && vault.userId && vault.userId !== userId) return false;
    try {
      return sessionStorage.getItem(UNLOCKED_SESSION_KEY) !== '1';
    } catch (e) {
      return true;
    }
  }

  function renderBiometricLockScreen(onUnlocked) {
    const vault = readVault();
    const appEl = document.getElementById('app');
    if (!vault || !appEl) {
      if (typeof onUnlocked === 'function') onUnlocked();
      return;
    }

    document.body.classList.add('auth-logged-out');
    const sensorName = getButtonLabel();

    appEl.innerHTML = `
      <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px 16px;background:radial-gradient(circle at 20% 15%, rgba(181,137,45,0.12), transparent 46%), #FAF5EF;font-family:'Plus Jakarta Sans',sans-serif;">
        <div style="width:100%;max-width:410px;background:#FFFFFF;border:1px solid #E8DFD3;border-radius:24px;padding:34px 28px;text-align:center;box-shadow:0 20px 50px -15px rgba(58,7,30,0.14);">
          <div style="width:74px;height:74px;margin:0 auto 16px;border-radius:20px;background:linear-gradient(135deg,#140B04 0%,#B5892D 100%);padding:3px;box-shadow:0 10px 26px rgba(58,7,30,0.25);">
            <div style="width:100%;height:100%;border-radius:17px;background:#fff;overflow:hidden;display:flex;align-items:center;justify-content:center;">
              <img src="assets/logo-emblem.png?v=629" alt="TUHH" style="width:100%;height:100%;object-fit:cover;" />
            </div>
          </div>
          <div style="display:inline-flex;align-items:center;gap:6px;background:#FFFBEB;border:1px solid #FDE68A;border-radius:999px;padding:4px 12px;font-size:11px;font-weight:800;color:#8C6218;margin-bottom:12px;">
            🔐 CRM PRIVACY LOCK ACTIVE
          </div>
          <h2 style="margin:0 0 6px;font-size:20px;font-weight:800;color:#140B04;">Welcome back, ${window.escapeHtml ? window.escapeHtml(vault.displayName) : vault.displayName}</h2>
          <p style="margin:0 0 22px;font-size:13px;color:#5C4D42;line-height:1.5;">
            Verify your <strong>${sensorName}</strong> to unlock your Unique Haven Homes CRM workspace.
          </p>
          <button type="button" id="bioUnlockBtn" style="width:100%;padding:13px 16px;border-radius:12px;border:1px solid rgba(181,137,45,0.45);background:linear-gradient(135deg,#140B04 0%,#3A071E 100%);color:#FDE68A;font-size:14px;font-weight:800;cursor:pointer;box-shadow:0 6px 18px rgba(58,7,30,0.28);display:flex;align-items:center;justify-content:center;gap:8px;">
            <span>🪪</span> <span>Unlock with ${sensorName}</span>
          </button>
          <div id="bioUnlockErr" style="margin-top:10px;font-size:12.5px;color:#DC2626;font-weight:700;"></div>
          <button type="button" id="bioLockLogoutBtn" style="margin-top:16px;width:100%;padding:10px;border-radius:10px;border:1px solid #E2E8F0;background:#F8FAFC;color:#475569;font-size:12.5px;font-weight:700;cursor:pointer;">
            Sign Out &amp; Switch Account
          </button>
        </div>
      </div>
    `;

    const unlockBtn = document.getElementById('bioUnlockBtn');
    const errEl = document.getElementById('bioUnlockErr');
    const tryUnlock = async () => {
      if (!unlockBtn) return;
      unlockBtn.disabled = true;
      unlockBtn.innerHTML = '<span>⏳</span> <span>Verifying Biometrics...</span>';
      if (errEl) errEl.textContent = '';
      try {
        await verifyBiometricHardwareOnly();
        try { sessionStorage.setItem(UNLOCKED_SESSION_KEY, '1'); } catch (e) {}
        if (typeof onUnlocked === 'function') await onUnlocked();
      } catch (e) {
        if (errEl) errEl.textContent = e?.message || 'Verification cancelled. Tap above to retry.';
        unlockBtn.disabled = false;
        unlockBtn.innerHTML = `<span>🪪</span> <span>Unlock with ${sensorName}</span>`;
      }
    };

    unlockBtn?.addEventListener('click', tryUnlock);
    document.getElementById('bioLockLogoutBtn')?.addEventListener('click', () => {
      if (typeof window.logout === 'function') window.logout();
    });

    startIdleLockWatcher();
  }

  function startIdleLockWatcher() {
    if (_idleWatcherStarted) return;
    _idleWatcherStarted = true;
    ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(evt => {
      window.addEventListener(evt, () => { _lastActivityTs = Date.now(); }, { passive: true });
    });
    setInterval(() => {
      const vault = readVault();
      if (!vault || !vault.appLockEnabled) return;
      if (document.body.classList.contains('auth-logged-out')) return;
      if (Date.now() - _lastActivityTs >= LOCK_IDLE_MS) {
        try { sessionStorage.removeItem(UNLOCKED_SESSION_KEY); } catch (e) {}
        if (window.SESSION?.userId && typeof window.loadProfile === 'function') {
          renderBiometricLockScreen(() => window.loadProfile(window.SESSION.userId));
        }
      }
    }, 60 * 1000);
  }

  function toggleAppLock(enabled) {
    const vault = readVault();
    if (!vault) return false;
    vault.appLockEnabled = Boolean(enabled);
    writeVault(vault);
    if (vault.appLockEnabled) startIdleLockWatcher();
    return vault.appLockEnabled;
  }

  async function openSettingsModal() {
    document.querySelectorAll('.tuhh-bio-modal-overlay').forEach(el => el.remove());
    const available = await isPlatformAvailable();
    const vault = readVault();
    const sensorName = getButtonLabel();
    const session = window.SESSION || {};

    const overlay = document.createElement('div');
    overlay.className = 'notif-panel-overlay show tuhh-bio-modal-overlay';
    overlay.innerHTML = `
      <div class="notif-panel" style="max-width:480px;max-height:90dvh;display:flex;flex-direction:column;">
        <div class="notif-panel-header" style="background:linear-gradient(135deg,#140B04 0%,#3A071E 100%);color:#FDE68A;">
          <div style="display:flex;align-items:center;gap:8px;">
            <button type="button" class="notif-panel-back-btn" onclick="this.closest('.notif-panel-overlay').querySelector('.notif-panel-close')?.click()" title="Back" aria-label="Back" style="background:rgba(255,255,255,0.16) !important;color:#FDE68A !important;border-color:rgba(253,230,138,0.35) !important;">‹</button>
            <h3 style="color:#FDE68A;">🪪 Biometric Passkey (Touch ID / Face ID)</h3>
          </div>
          <button class="notif-panel-close" style="color:#FDE68A;" aria-label="Close">×</button>
        </div>
        <div style="padding:20px;flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column;gap:14px;padding-bottom:calc(28px + env(safe-area-inset-bottom,0px));">
          <div style="padding:12px 14px;border-radius:12px;background:${available ? '#F0FDF4' : '#FEF2F2'};border:1px solid ${available ? '#BBF7D0' : '#FECACA'};color:${available ? '#166534' : '#991B1B'};font-size:12.5px;font-weight:700;">
            ${available
              ? `✅ Hardware Ready: ${getDeviceLabel()}`
              : '⚠️ Platform Biometric Sensor unavailable (use HTTPS/localhost on Touch ID, Face ID, or Fingerprint device)'}
          </div>

          ${vault ? `
            <div style="padding:14px;border-radius:12px;background:#FFFBF7;border:1px solid #E8DFD3;">
              <div style="font-size:11px;font-weight:800;color:#8C6218;text-transform:uppercase;">Enrolled Credential</div>
              <div style="font-size:14px;font-weight:800;color:#140B04;margin-top:3px;">${window.escapeHtml ? window.escapeHtml(vault.displayName) : vault.displayName}</div>
              <div style="font-size:12px;color:#5C4D42;">${window.escapeHtml ? window.escapeHtml(vault.email) : vault.email}</div>
              <div style="font-size:11px;color:#8C6218;margin-top:6px;">
                Quick Sign-In after Logout: <strong>${vault.encryptedCred ? '✅ Active (1-Tap Login)' : '🔒 App Lock Only (Add password below for 1-Tap Login)'}</strong>
              </div>
              <label style="display:flex;align-items:center;justify-content:space-between;margin-top:12px;padding-top:10px;border-top:1px dashed #E8DFD3;font-size:12.5px;font-weight:700;color:#140B04;cursor:pointer;">
                <span>Require ${sensorName} on CRM open / 15m idle</span>
                <input type="checkbox" id="bioModalLockToggle" ${vault.appLockEnabled ? 'checked' : ''} style="width:18px !important;height:18px !important;min-width:18px !important;padding:0 !important;margin:0 !important;border-radius:4px !important;accent-color:#3A071E;cursor:pointer;appearance:checkbox !important;-webkit-appearance:checkbox !important;flex-shrink:0;" />
              </label>
            </div>
          ` : `
            <div style="font-size:13px;color:#475569;line-height:1.5;">
              Register <strong>${sensorName}</strong> on this device so only your fingerprint or face can sign in or unlock this CRM.
            </div>
          `}

          <div style="padding:12px 14px;border-radius:12px;background:#F8FAFC;border:1px solid #E2E8F0;">
            <label style="display:block;font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;margin-bottom:6px;">
              Optional: Confirm CRM Password (For 1-Tap Login After Logout)
            </label>
            <input type="password" id="bioEnrollPasswordInput" placeholder="Leave blank for App Lock only (Google users)" style="width:100%;padding:9px 12px;border:1px solid #CBD5E1;border-radius:8px;font-size:13px;box-sizing:border-box;" />
          </div>

          <div id="bioModalStatus" style="font-size:12px;font-weight:700;"></div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="bioModalEnrollBtn" ${!available ? 'disabled' : ''} style="flex:1;padding:11px 14px;border-radius:10px;border:none;background:linear-gradient(135deg,#140B04 0%,#3A071E 100%);color:#FDE68A;font-weight:800;font-size:13px;cursor:pointer;">
              🪪 ${vault ? 'Re-Enroll' : 'Register'} ${sensorName}
            </button>
            ${vault ? `
              <button type="button" id="bioModalTestBtn" style="padding:11px 14px;border-radius:10px;border:1px solid #B5892D;background:#FFFBEB;color:#3A071E;font-weight:800;font-size:12.5px;cursor:pointer;">
                ✓ Test
              </button>
              <button type="button" id="bioModalLockNowBtn" style="padding:11px 14px;border-radius:10px;border:1px solid #CBD5E1;background:#F1F5F9;color:#0F172A;font-weight:700;font-size:12.5px;cursor:pointer;">
                🔒 Lock Now
              </button>
              <button type="button" id="bioModalRemoveBtn" style="width:100%;padding:9px;border-radius:10px;border:1px solid #FECACA;background:#FEF2F2;color:#DC2626;font-weight:700;font-size:12px;cursor:pointer;">
                Remove Biometric Passkey from This Device
              </button>
            ` : ''}
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    const close = () => { overlay.classList.remove('show'); setTimeout(() => overlay.remove(), 220); };
    overlay.onclick = e => { if (e.target === overlay) close(); };
    overlay.querySelector('.notif-panel-close').onclick = close;

    const statusEl = overlay.querySelector('#bioModalStatus');
    overlay.querySelector('#bioModalLockToggle')?.addEventListener('change', (e) => {
      const state = toggleAppLock(e.target.checked);
      if (statusEl) {
        statusEl.style.color = '#059669';
        statusEl.textContent = state ? '✅ CRM Biometric Lock enabled.' : 'ℹ️ CRM Biometric Lock paused.';
      }
    });

    overlay.querySelector('#bioModalEnrollBtn')?.addEventListener('click', async () => {
      const pw = overlay.querySelector('#bioEnrollPasswordInput')?.value || '';
      if (statusEl) { statusEl.style.color = '#8C6218'; statusEl.textContent = `Waiting for ${sensorName}...`; }
      try {
        if (pw && window.sb?.auth && session.email) {
          const { error: checkErr } = await window.sb.auth.signInWithPassword({ email: session.email, password: pw });
          if (checkErr) throw new Error('Password did not match this account.');
        }
        await enrollPasskey({ password: pw || null });
        if (window.fsn?.success) window.fsn.success('Biometrics Registered', `${sensorName} linked cleanly!`);
        openSettingsModal();
      } catch (e) {
        if (statusEl) { statusEl.style.color = '#DC2626'; statusEl.textContent = e?.message || 'Registration failed.'; }
      }
    });

    overlay.querySelector('#bioModalTestBtn')?.addEventListener('click', async () => {
      if (statusEl) { statusEl.style.color = '#8C6218'; statusEl.textContent = `Touch/Look at ${sensorName}...`; }
      try {
        await verifyBiometricHardwareOnly();
        if (statusEl) { statusEl.style.color = '#059669'; statusEl.textContent = `✅ ${sensorName} hardware + cryptographic signature verified!`; }
      } catch (e) {
        if (statusEl) { statusEl.style.color = '#DC2626'; statusEl.textContent = e?.message || 'Verification failed.'; }
      }
    });

    overlay.querySelector('#bioModalLockNowBtn')?.addEventListener('click', () => {
      close();
      try { sessionStorage.removeItem(UNLOCKED_SESSION_KEY); } catch (e) {}
      if (session.userId && typeof window.loadProfile === 'function') {
        renderBiometricLockScreen(() => window.loadProfile(session.userId));
      }
    });

    overlay.querySelector('#bioModalRemoveBtn')?.addEventListener('click', () => {
      clearVault();
      if (window.fsn?.info) window.fsn.info('Removed', 'Biometric passkey removed from this device.');
      openSettingsModal();
    });
  }

  window.BiometricAuth = {
    isWebAuthnSupported,
    isPlatformAvailable,
    getDeviceLabel,
    getButtonLabel,
    hasEnrolledCredentials,
    hasPasswordVault,
    getEnrolledProfile: readVault,
    enrollPasskey,
    loginWithBiometrics,
    verifyBiometricHardwareOnly,
    needsSessionUnlock,
    renderBiometricLockScreen,
    toggleAppLock,
    startIdleLockWatcher,
    openSettingsModal,
    clearVault
  };
})(window);
