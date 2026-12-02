/**
 * Waylo Supabase Configuration & Client Initialization Module
 *
 * Uses Supabase JS v2 (`window.supabase.createClient`) for static Vanilla JS.
 * Enter your public Supabase Project URL and Publishable key below (or in
 * `backend/.env` via `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`).
 *
 * SECURITY: Never place service_role keys, secret keys (`sb_secret_...`),
 * or PostgreSQL database passwords in frontend files.
 */
(function (global) {
  'use strict';

  const WAYLO_SUPABASE_CONFIG = {
    // 1. Supabase Project URL (e.g. "https://xyzcompany.supabase.co")
    url: 'YOUR_SUPABASE_URL',
    // 2. Supabase Publishable key (safe client-side public key ONLY)
    publishableKey: 'YOUR_SUPABASE_PUBLISHABLE_KEY'
  };

  const DEFAULT_BACKEND_CONFIG_URL = 'http://127.0.0.1:8000/api/supabase/config';

  let activeConfig = {
    url: WAYLO_SUPABASE_CONFIG.url,
    publishableKey: WAYLO_SUPABASE_CONFIG.publishableKey
  };
  let supabaseClientInstance = null;
  let lastInitError = null;
  let backendConfigLoaded = false;

  function isPlaceholder(val) {
    if (typeof val !== 'string') return true;
    const trimmed = val.trim();
    if (!trimmed) return true;
    const upper = trimmed.toUpperCase();
    return (
      upper.startsWith('YOUR_SUPABASE_') ||
      upper === 'YOUR_URL' ||
      upper === 'YOUR_KEY' ||
      trimmed === 'https://your-project-ref.supabase.co'
    );
  }

  function isValidSupabaseUrl(url) {
    if (isPlaceholder(url)) return false;
    try {
      const parsed = new URL(url.trim());
      if (parsed.protocol === 'https:') return Boolean(parsed.hostname);
      if (
        parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
      ) {
        return true;
      }
      return false;
    } catch (_e) {
      return false;
    }
  }

  function isDisallowedSecretKey(key) {
    if (typeof key !== 'string') return false;
    const trimmed = key.trim();
    if (!trimmed) return false;
    if (trimmed.startsWith('sb_secret_')) return true;

    // Inspect legacy JWT payload claim without accepting service_role secrets
    const parts = trimmed.split('.');
    if (parts.length === 3) {
      try {
        const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
        const payload = JSON.parse(atob(padded));
        if (payload && String(payload.role || '').toLowerCase() === 'service_role') {
          return true;
        }
      } catch (_e) {
        // Non-JWT publishable keys (e.g. sb_publishable_...) are allowed
      }
    }
    return false;
  }

  function isValidPublishableKey(key) {
    if (isPlaceholder(key)) return false;
    if (isDisallowedSecretKey(key)) return false;
    return typeof key === 'string' && key.trim().length >= 16;
  }

  function isConfigured() {
    return (
      isValidSupabaseUrl(activeConfig.url) &&
      isValidPublishableKey(activeConfig.publishableKey)
    );
  }

  function getConfig() {
    const configured = isConfigured();
    return {
      url: configured ? activeConfig.url.trim() : null,
      publishableKey: configured ? activeConfig.publishableKey.trim() : null,
      configured
    };
  }

  function configure(nextConfig = {}) {
    const nextUrl = typeof nextConfig.url === 'string' ? nextConfig.url.trim() : activeConfig.url;
    const nextKey = typeof nextConfig.publishableKey === 'string'
      ? nextConfig.publishableKey.trim()
      : activeConfig.publishableKey;

    if (isDisallowedSecretKey(nextKey)) {
      lastInitError = 'Refused secret/service_role key in frontend Supabase configuration.';
      console.error('[WayloSupabase]', lastInitError);
      return false;
    }

    const changed = nextUrl !== activeConfig.url || nextKey !== activeConfig.publishableKey;
    activeConfig = { url: nextUrl, publishableKey: nextKey };
    if (changed) {
      supabaseClientInstance = null;
      lastInitError = null;
    }
    return true;
  }

  function init() {
    if (supabaseClientInstance) {
      return supabaseClientInstance;
    }

    if (isDisallowedSecretKey(activeConfig.publishableKey)) {
      lastInitError = 'Secret/service_role keys are not allowed in frontend code.';
      console.error('[WayloSupabase]', lastInitError);
      return null;
    }

    if (!isConfigured()) {
      lastInitError = 'Supabase URL or publishable key is still set to placeholder values.';
      return null;
    }

    if (!global.supabase || typeof global.supabase.createClient !== 'function') {
      lastInitError = 'Supabase JS v2 SDK (`window.supabase.createClient`) is not loaded.';
      console.warn('[WayloSupabase]', lastInitError);
      return null;
    }

    try {
      supabaseClientInstance = global.supabase.createClient(
        activeConfig.url.trim(),
        activeConfig.publishableKey.trim(),
        {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true
          }
        }
      );
      lastInitError = null;
      return supabaseClientInstance;
    } catch (err) {
      lastInitError = err && err.message ? err.message : 'Failed to initialize Supabase client.';
      console.warn('[WayloSupabase] Initialization failed:', lastInitError);
      supabaseClientInstance = null;
      return null;
    }
  }

  function getClient() {
    return supabaseClientInstance || init();
  }

  async function loadConfigFromBackend(configEndpoint = DEFAULT_BACKEND_CONFIG_URL) {
    if (isConfigured()) {
      return { configured: true, source: 'frontend', client: init() };
    }
    if (backendConfigLoaded && !isConfigured()) {
      return { configured: false, source: 'none', client: null };
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;
    try {
      const fetchOpts = { method: 'GET', headers: { Accept: 'application/json' } };
      if (controller) fetchOpts.signal = controller.signal;
      const res = await fetch(configEndpoint, fetchOpts);
      backendConfigLoaded = true;
      if (!res.ok) {
        return { configured: false, source: 'backend', client: null };
      }
      const data = await res.json();
      if (data && data.configured && data.url && data.publishable_key) {
        const accepted = configure({ url: data.url, publishableKey: data.publishable_key });
        if (accepted) {
          return { configured: true, source: 'backend', client: init() };
        }
      }
      return { configured: false, source: 'backend', client: null };
    } catch (_err) {
      return { configured: false, source: 'unreachable', client: null };
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  async function initAsync(configEndpoint = DEFAULT_BACKEND_CONFIG_URL) {
    const inlineClient = init();
    if (inlineClient) return inlineClient;
    const loaded = await loadConfigFromBackend(configEndpoint);
    return loaded.client || null;
  }

  async function checkConnectivity() {
    const client = await initAsync();
    if (!client) {
      return {
        ok: false,
        configured: isConfigured(),
        initialized: false,
        authReachable: false,
        rlsEnforced: null,
        hasSession: false,
        error: lastInitError || 'Supabase client is not configured yet.'
      };
    }

    try {
      const sessionRes = await client.auth.getSession();
      const authError = sessionRes && sessionRes.error ? sessionRes.error.message : null;
      const hasSession = Boolean(sessionRes && sessionRes.data && sessionRes.data.session);

      // Verify REST connectivity using the publishable key without bypassing RLS.
      // Because `anon` has no access on `profiles`, an unauthenticated request
      // returns a permission/RLS rejection while proving live DB/REST reachability.
      const rlsProbe = await client
        .from('profiles')
        .select('user_id', { head: true, count: 'exact' });

      const probeErr = rlsProbe ? rlsProbe.error : null;
      const probeStatus = rlsProbe ? rlsProbe.status : null;
      const rlsBlockedAnon =
        !hasSession &&
        Boolean(probeErr) &&
        (probeStatus === 401 ||
          probeStatus === 403 ||
          String(probeErr.code || '') === '42501' ||
          /permission denied|row-level security/i.test(String(probeErr.message || '')));

      const ok = !authError && (hasSession ? !probeErr : (rlsBlockedAnon || !probeErr));

      return {
        ok,
        configured: true,
        initialized: true,
        authReachable: !authError,
        hasSession,
        rlsEnforced: !hasSession ? rlsBlockedAnon : true,
        restStatus: probeStatus,
        error: authError || (!ok && probeErr ? probeErr.message : null)
      };
    } catch (err) {
      return {
        ok: false,
        configured: true,
        initialized: true,
        authReachable: false,
        hasSession: false,
        rlsEnforced: null,
        error: err && err.message ? err.message : 'Supabase connectivity check failed.'
      };
    }
  }

  global.WayloSupabase = Object.freeze({
    isConfigured,
    getConfig,
    configure,
    init,
    initAsync,
    getClient,
    loadConfigFromBackend,
    checkConnectivity,
    getLastError: () => lastInitError
  });

  // Safe eager initialization when SDK & inline config are present; stays quiet when placeholders remain.
  if (isConfigured()) {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
