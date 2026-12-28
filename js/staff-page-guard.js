/* ═══════════════════════════════════════════════════════════════════════════
   THE UNIQUE HAVEN HOMES — INTERNAL STAFF PAGE SECURITY GUARD
   Protects standalone CRM utility pages (staff, vendors, calendar, billing,
   rate-manager) so unauthenticated guests/crawlers are immediately redirected.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  // Anti-clickjacking: prevent cross-origin framing
  if (window.top !== window.self) {
    try {
      if (window.top.location.origin !== window.location.origin) {
        window.top.location = window.location.href;
        return;
      }
    } catch (e) {
      window.location.replace('index.html');
      return;
    }
  }

  // Hide page immediately until authenticated Supabase staff session is verified
  try {
    document.documentElement.style.visibility = 'hidden';
  } catch (e) {}

  function redirectGuestHome() {
    try {
      window.location.replace('index.html');
    } catch (e) {
      window.location.href = 'index.html';
    }
  }

  function hasValidCachedSupabaseSession() {
    try {
      const keys = Object.keys(localStorage || {});
      const tokenKey = keys.find(k => /^sb-[a-z0-9]+-auth-token$/i.test(k));
      if (!tokenKey) return false;
      const parsed = JSON.parse(localStorage.getItem(tokenKey) || 'null');
      const accessToken = parsed?.access_token || parsed?.currentSession?.access_token;
      const exp = Number(parsed?.expires_at || parsed?.currentSession?.expires_at || 0);
      if (!accessToken) return false;
      if (exp && exp < Math.floor(Date.now() / 1000) - 30) return false;
      return true;
    } catch (e) {
      return false;
    }
  }

  if (!hasValidCachedSupabaseSession()) {
    redirectGuestHome();
    return;
  }

  function revealIfSessionConfirmed() {
    const sbFactory = window.supabase;
    if (sbFactory && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
      try {
        const client = sbFactory.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
        client.auth.getSession().then(res => {
          if (res?.data?.session?.user) {
            document.documentElement.style.visibility = '';
          } else {
            redirectGuestHome();
          }
        }).catch(() => redirectGuestHome());
        return;
      } catch (e) {
        redirectGuestHome();
        return;
      }
    }
    // Fallback if external SDK loads slightly later
    document.documentElement.style.visibility = '';
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', revealIfSessionConfirmed);
  } else {
    revealIfSessionConfirmed();
  }
})();
