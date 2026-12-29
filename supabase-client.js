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
    url: 'https://gbtwylxmdfdlscgnwnxl.supabase.co',
    // 2. Supabase Publishable key (safe client-side public key ONLY)
    publishableKey: 'sb_publishable_KGY_JjHLcux8oksAQcK4qg_yx3ZdHlX'
  };

  // Production API origin (e.g. "https://waylo-0rbg.onrender.com" or "/" for same-origin proxy).
  // Can also be supplied via <meta name="waylo-api-base-url" content="..."> or window.__WAYLO_CONFIG__.apiBaseUrl.
  const WAYLO_DEFAULT_API_BASE_URL = 'https://waylo-0rbg.onrender.com';

  const COLD_START_RETRY_DELAYS_MS = [1500, 3000, 5000, 8000, 12000];
  const COLD_START_ATTEMPT_TIMEOUT_MS = 20000;
  const COLD_START_MAX_TOTAL_MS = 70000;

  let activeConfig = {
    url: WAYLO_SUPABASE_CONFIG.url,
    publishableKey: WAYLO_SUPABASE_CONFIG.publishableKey
  };
  let explicitApiBaseUrl = null;
  let supabaseClientInstance = null;
  let lastInitError = null;
  let lastInitErrorKind = 'none';
  let inFlightConfigPromise = null;
  let inFlightInitPromise = null;
  const statusListeners = new Set();
  let currentInitStatus = {
    phase: 'idle',
    attempt: 0,
    maxAttempts: COLD_START_RETRY_DELAYS_MS.length + 1,
    errorKind: 'none',
    message: ''
  };

  function emitInitStatus(patch = {}) {
    currentInitStatus = Object.assign({}, currentInitStatus, patch);
    const snapshot = Object.assign({}, currentInitStatus);
    statusListeners.forEach((cb) => {
      try {
        cb(snapshot);
      } catch (_err) {
        // Ignore subscriber callback errors
      }
    });
  }

  function onInitStatusChange(cb) {
    if (typeof cb !== 'function') {
      return () => {};
    }
    statusListeners.add(cb);
    return () => {
      statusListeners.delete(cb);
    };
  }

  function readMetaContent(metaName) {
    try {
      if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return '';
      const el = document.querySelector(`meta[name="${metaName}"]`);
      return el && typeof el.content === 'string' ? el.content.trim() : '';
    } catch (_err) {
      return '';
    }
  }

  function isLocalDevHost(hostname) {
    const clean = String(hostname || '').trim().toLowerCase();
    return clean === 'localhost' || clean === '127.0.0.1' || clean === '::1' || clean === '[::1]';
  }

  function isProductionBrowserContext() {
    try {
      if (!global.location) return false;
      const proto = String(global.location.protocol || '').toLowerCase();
      const host = String(global.location.hostname || '').toLowerCase();
      if (proto === 'https:') return true;
      if (proto === 'http:' && host && !isLocalDevHost(host)) return true;
      return false;
    } catch (_err) {
      return false;
    }
  }

  function resolveApiBaseConfig() {
    const runtimeCfg = (global.__WAYLO_CONFIG__ && typeof global.__WAYLO_CONFIG__ === 'object')
      ? global.__WAYLO_CONFIG__
      : null;
    const explicitOverride = (
      (typeof explicitApiBaseUrl === 'string' ? explicitApiBaseUrl : '') ||
      (runtimeCfg && typeof runtimeCfg.apiBaseUrl === 'string' ? runtimeCfg.apiBaseUrl : '')
    ).trim();
    const configuredDefault = (
      readMetaContent('waylo-api-base-url') ||
      WAYLO_DEFAULT_API_BASE_URL
    ).trim();

    const prodContext = isProductionBrowserContext();
    const proto = global.location ? String(global.location.protocol || '').toLowerCase() : '';
    const host = global.location ? String(global.location.hostname || '').toLowerCase() : '';

    // Preserve localhost/127.0.0.1 dev backend unless explicitly overridden at runtime
    if (!explicitOverride && !prodContext && proto === 'http:' && isLocalDevHost(host)) {
      const localHost = host === 'localhost' ? 'localhost' : '127.0.0.1';
      return { ok: true, baseUrl: `http://${localHost}:8000`, source: 'local_dev_default' };
    }

    const rawCandidate = explicitOverride || configuredDefault;

    if (!rawCandidate || /^YOUR_API_BASE_URL$/i.test(rawCandidate)) {
      if (!prodContext && proto === 'http:' && isLocalDevHost(host)) {
        const localHost = host === 'localhost' ? 'localhost' : '127.0.0.1';
        return { ok: true, baseUrl: `http://${localHost}:8000`, source: 'local_dev_default' };
      }
      return {
        ok: false,
        baseUrl: null,
        error: 'API base URL is not configured for this environment.'
      };
    }

    if (rawCandidate === '/' || rawCandidate.toLowerCase() === 'same-origin') {
      if (proto !== 'http:' && proto !== 'https:') {
        return { ok: false, baseUrl: null, error: 'Same-origin API base requires an HTTP(S) origin.' };
      }
      return { ok: true, baseUrl: '', source: 'same_origin' };
    }

    if (rawCandidate.startsWith('/') && !rawCandidate.startsWith('//')) {
      if (proto !== 'http:' && proto !== 'https:') {
        return { ok: false, baseUrl: null, error: 'Relative API base requires an HTTP(S) origin.' };
      }
      return { ok: true, baseUrl: rawCandidate.replace(/\/+$/, ''), source: 'relative_path' };
    }

    try {
      const parsed = new URL(rawCandidate);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { ok: false, baseUrl: null, error: 'API base URL must use HTTPS (or HTTP in local development).' };
      }
      if (prodContext) {
        if (parsed.protocol !== 'https:') {
          return { ok: false, baseUrl: null, error: 'Production API base URL must use HTTPS.' };
        }
        if (isLocalDevHost(parsed.hostname)) {
          return { ok: false, baseUrl: null, error: 'Localhost API URLs are forbidden in production.' };
        }
      }
      const cleanPath = parsed.pathname.replace(/\/+$/, '');
      return {
        ok: true,
        baseUrl: `${parsed.origin}${cleanPath === '/' ? '' : cleanPath}`,
        source: 'configured'
      };
    } catch (_err) {
      return { ok: false, baseUrl: null, error: 'Configured API base URL is invalid.' };
    }
  }

  function buildApiUrl(path) {
    const cleanPath = String(path || '').trim();
    if (!cleanPath.startsWith('/')) return null;
    const resolved = resolveApiBaseConfig();
    if (!resolved.ok || resolved.baseUrl === null) {
      lastInitError = resolved.error || 'API base URL is not configured.';
      return null;
    }
    return `${resolved.baseUrl}${cleanPath}`;
  }

  function configureApiBaseUrl(nextUrl) {
    explicitApiBaseUrl = typeof nextUrl === 'string' ? nextUrl.trim() : null;
    return resolveApiBaseConfig();
  }

  function hydrateInlineConfigFromOverrides() {
    const runtimeCfg = (global.__WAYLO_CONFIG__ && typeof global.__WAYLO_CONFIG__ === 'object')
      ? global.__WAYLO_CONFIG__
      : null;
    const overrideUrl = (
      (runtimeCfg && typeof runtimeCfg.supabaseUrl === 'string' ? runtimeCfg.supabaseUrl : '') ||
      readMetaContent('waylo-supabase-url')
    ).trim();
    const overrideKey = (
      (runtimeCfg && typeof runtimeCfg.supabasePublishableKey === 'string' ? runtimeCfg.supabasePublishableKey : '') ||
      readMetaContent('waylo-supabase-publishable-key')
    ).trim();

    if (overrideUrl || overrideKey) {
      configure({
        url: overrideUrl || activeConfig.url,
        publishableKey: overrideKey || activeConfig.publishableKey
      });
    }
  }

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
      lastInitErrorKind = 'secret_key';
      console.error('[WayloSupabase]', lastInitError);
      return false;
    }

    const changed = nextUrl !== activeConfig.url || nextKey !== activeConfig.publishableKey;
    activeConfig = { url: nextUrl, publishableKey: nextKey };
    if (changed) {
      supabaseClientInstance = null;
      lastInitError = null;
      lastInitErrorKind = 'none';
    }
    return true;
  }

  function init() {
    if (supabaseClientInstance) {
      return supabaseClientInstance;
    }

    if (isDisallowedSecretKey(activeConfig.publishableKey)) {
      lastInitError = 'Secret/service_role keys are not allowed in frontend code.';
      lastInitErrorKind = 'secret_key';
      console.error('[WayloSupabase]', lastInitError);
      return null;
    }

    if (!isConfigured()) {
      lastInitError = 'Supabase URL or publishable key is still set to placeholder values.';
      lastInitErrorKind = 'placeholder';
      return null;
    }

    if (!global.supabase || typeof global.supabase.createClient !== 'function') {
      lastInitError = 'Supabase JS v2 SDK (`window.supabase.createClient`) is not loaded.';
      lastInitErrorKind = 'config_error';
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
      lastInitErrorKind = 'none';
      return supabaseClientInstance;
    } catch (err) {
      lastInitError = err && err.message ? err.message : 'Failed to initialize Supabase client.';
      lastInitErrorKind = 'config_error';
      console.warn('[WayloSupabase] Initialization failed:', lastInitError);
      supabaseClientInstance = null;
      return null;
    }
  }

  function getClient() {
    return supabaseClientInstance || init();
  }

  function delayMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
  }

  function parseConfigOptions(configEndpointOrOptions) {
    if (configEndpointOrOptions && typeof configEndpointOrOptions === 'object') {
      return {
        configEndpoint: typeof configEndpointOrOptions.configEndpoint === 'string'
          ? configEndpointOrOptions.configEndpoint.trim()
          : null,
        retryDelaysMs: Array.isArray(configEndpointOrOptions.retryDelaysMs)
          ? configEndpointOrOptions.retryDelaysMs
          : COLD_START_RETRY_DELAYS_MS,
        attemptTimeoutMs: Number.isFinite(configEndpointOrOptions.attemptTimeoutMs)
          ? Math.max(50, Number(configEndpointOrOptions.attemptTimeoutMs))
          : COLD_START_ATTEMPT_TIMEOUT_MS,
        maxTotalMs: Number.isFinite(configEndpointOrOptions.maxTotalMs)
          ? Math.max(100, Number(configEndpointOrOptions.maxTotalMs))
          : COLD_START_MAX_TOTAL_MS
      };
    }
    return {
      configEndpoint: (typeof configEndpointOrOptions === 'string' && configEndpointOrOptions.trim())
        ? configEndpointOrOptions.trim()
        : null,
      retryDelaysMs: COLD_START_RETRY_DELAYS_MS,
      attemptTimeoutMs: COLD_START_ATTEMPT_TIMEOUT_MS,
      maxTotalMs: COLD_START_MAX_TOTAL_MS
    };
  }

  function isRetryableConfigHttpStatus(status) {
    return status === 408 || status === 425 || status === 429 || status >= 500;
  }

  async function attemptSingleBackendConfigFetch(resolvedEndpoint, timeoutMs) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let timer = null;
    let timedOut = false;
    if (controller) {
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);
    }

    try {
      const fetchOpts = {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      };
      if (controller) {
        fetchOpts.signal = controller.signal;
      }

      const res = await fetch(resolvedEndpoint, fetchOpts);
      if (!res.ok) {
        if (isRetryableConfigHttpStatus(res.status)) {
          return {
            ok: false,
            retryable: true,
            errorKind: 'backend_unavailable',
            error: `Backend is still waking up (HTTP ${res.status}).`
          };
        }
        return {
          ok: false,
          retryable: false,
          errorKind: 'config_error',
          error: `Backend configuration endpoint returned HTTP ${res.status}.`
        };
      }

      let data = null;
      try {
        data = await res.json();
      } catch (_jsonErr) {
        // Waking edge proxies sometimes serve non-JSON HTML with unexpected status
        return {
          ok: false,
          retryable: true,
          errorKind: 'backend_unavailable',
          error: 'Received an incomplete response while the backend is waking up.'
        };
      }

      if (!data || typeof data !== 'object') {
        return {
          ok: false,
          retryable: false,
          errorKind: 'config_error',
          error: 'Backend returned an invalid Supabase configuration payload.'
        };
      }

      if (!data.configured) {
        return {
          ok: false,
          retryable: false,
          errorKind: 'config_error',
          error: 'Authentication is not configured on the backend yet. Please set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.'
        };
      }

      if (!data.url || !data.publishable_key) {
        return {
          ok: false,
          retryable: false,
          errorKind: 'config_error',
          error: 'Backend returned incomplete Supabase configuration.'
        };
      }

      const accepted = configure({ url: data.url, publishableKey: data.publishable_key });
      if (!accepted) {
        return {
          ok: false,
          retryable: false,
          errorKind: lastInitErrorKind || 'secret_key',
          error: lastInitError || 'Refused secret/service_role key in Supabase configuration.'
        };
      }

      if (!isConfigured()) {
        return {
          ok: false,
          retryable: false,
          errorKind: 'config_error',
          error: 'Backend returned an invalid Supabase URL or publishable key.'
        };
      }

      const client = init();
      if (!client) {
        return {
          ok: false,
          retryable: false,
          errorKind: lastInitErrorKind || 'config_error',
          error: lastInitError || 'Failed to initialize Supabase client.'
        };
      }

      return { ok: true, retryable: false, errorKind: 'none', client };
    } catch (err) {
      const isAbort = timedOut || (err && err.name === 'AbortError');
      return {
        ok: false,
        retryable: true,
        errorKind: 'backend_unavailable',
        error: isAbort
          ? 'The server is still waking up from inactivity.'
          : 'Unable to reach the Waylo server right now.'
      };
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  async function loadConfigFromBackend(configEndpointOrOptions = null) {
    hydrateInlineConfigFromOverrides();
    if (isConfigured()) {
      const client = init();
      if (client) {
        lastInitError = null;
        lastInitErrorKind = 'none';
        emitInitStatus({ phase: 'ready', attempt: 0, errorKind: 'none', message: '' });
        return { configured: true, source: 'frontend', errorKind: 'none', client };
      }
      return {
        configured: false,
        source: 'frontend',
        errorKind: lastInitErrorKind || 'config_error',
        client: null
      };
    }

    if (inFlightConfigPromise) {
      return inFlightConfigPromise;
    }

    const opts = parseConfigOptions(configEndpointOrOptions);
    const resolvedEndpoint = opts.configEndpoint || buildApiUrl('/api/supabase/config');
    if (!resolvedEndpoint) {
      lastInitErrorKind = 'config_error';
      lastInitError = lastInitError || 'API base URL is not configured for this environment.';
      emitInitStatus({ phase: 'error', attempt: 0, errorKind: 'config_error', message: lastInitError });
      return { configured: false, source: 'unconfigured_api', errorKind: 'config_error', client: null };
    }

    const maxAttempts = opts.retryDelaysMs.length + 1;
    const startedAt = Date.now();

    inFlightConfigPromise = (async () => {
      let finalResult = null;

      for (let idx = 0; idx < maxAttempts; idx++) {
        if (isConfigured()) {
          const existingClient = init();
          if (existingClient) {
            lastInitError = null;
            lastInitErrorKind = 'none';
            emitInitStatus({ phase: 'ready', attempt: idx, maxAttempts, errorKind: 'none', message: '' });
            return { configured: true, source: 'frontend', errorKind: 'none', client: existingClient };
          }
        }

        const attempt = idx + 1;
        const elapsedBeforeAttempt = Date.now() - startedAt;
        const remainingBudget = opts.maxTotalMs - elapsedBeforeAttempt;
        if (idx > 0 && remainingBudget <= 0) {
          break;
        }

        const attemptTimeout = idx === 0
          ? Math.min(opts.attemptTimeoutMs, opts.maxTotalMs)
          : Math.min(opts.attemptTimeoutMs, Math.max(50, remainingBudget));

        emitInitStatus({
          phase: attempt === 1 ? 'connecting' : 'waking',
          attempt,
          maxAttempts,
          errorKind: 'none',
          message: attempt === 1
            ? 'Connecting to Waylo...'
            : `Server is waking up (attempt ${attempt} of ${maxAttempts})...`
        });

        const res = await attemptSingleBackendConfigFetch(resolvedEndpoint, attemptTimeout);
        finalResult = res;

        if (res.ok && res.client) {
          lastInitError = null;
          lastInitErrorKind = 'none';
          emitInitStatus({ phase: 'ready', attempt, maxAttempts, errorKind: 'none', message: '' });
          return { configured: true, source: 'backend', errorKind: 'none', client: res.client };
        }

        if (!res.retryable) {
          lastInitError = res.error || 'Supabase configuration error.';
          lastInitErrorKind = res.errorKind || 'config_error';
          emitInitStatus({
            phase: 'error',
            attempt,
            maxAttempts,
            errorKind: lastInitErrorKind,
            message: lastInitError
          });
          return {
            configured: false,
            source: 'backend',
            errorKind: lastInitErrorKind,
            client: null
          };
        }

        const elapsedAfterAttempt = Date.now() - startedAt;
        const remainingAfterAttempt = opts.maxTotalMs - elapsedAfterAttempt;
        if (idx >= maxAttempts - 1 || remainingAfterAttempt <= 0) {
          break;
        }

        const plannedDelay = Math.max(0, Number(opts.retryDelaysMs[idx]) || 0);
        const boundedDelay = Math.min(plannedDelay, remainingAfterAttempt);
        if (boundedDelay > 0) {
          emitInitStatus({
            phase: 'waking',
            attempt,
            maxAttempts,
            errorKind: 'none',
            message: `Still waking up your workspace (retrying shortly)...`
          });
          await delayMs(boundedDelay);
        }
      }

      lastInitErrorKind = 'backend_unavailable';
      lastInitError = 'Unable to connect to your workspace right now. The backend may still be waking up from inactivity.';
      emitInitStatus({
        phase: 'error',
        attempt: maxAttempts,
        maxAttempts,
        errorKind: 'backend_unavailable',
        message: lastInitError
      });
      return {
        configured: false,
        source: finalResult && finalResult.errorKind ? 'unreachable' : 'unreachable',
        errorKind: 'backend_unavailable',
        client: null
      };
    })();

    try {
      return await inFlightConfigPromise;
    } finally {
      inFlightConfigPromise = null;
    }
  }

  async function initAsync(configEndpointOrOptions = null) {
    if (supabaseClientInstance) {
      return supabaseClientInstance;
    }

    if (inFlightInitPromise) {
      return inFlightInitPromise;
    }

    inFlightInitPromise = (async () => {
      hydrateInlineConfigFromOverrides();
      if (isConfigured()) {
        return init();
      }
      // Authentication/Supabase must not depend on Render cold starts by default.
      // Only fetch remote config if an explicit endpoint/options argument was supplied.
      if (configEndpointOrOptions) {
        const loaded = await loadConfigFromBackend(configEndpointOrOptions);
        return loaded && loaded.client ? loaded.client : null;
      }
      return init();
    })();

    try {
      return await inFlightInitPromise;
    } finally {
      inFlightInitPromise = null;
    }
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

  global.WayloConfig = Object.freeze({
    getApiBaseUrl: () => {
      const res = resolveApiBaseConfig();
      return res.ok ? res.baseUrl : null;
    },
    resolveApiBaseConfig,
    buildApiUrl,
    configureApiBaseUrl,
    isProductionBrowserContext
  });

  global.WayloSupabase = Object.freeze({
    isConfigured,
    getConfig,
    configure,
    init,
    initAsync,
    getClient,
    loadConfigFromBackend,
    checkConnectivity,
    getLastError: () => lastInitError,
    getLastErrorKind: () => lastInitErrorKind,
    getInitStatus: () => Object.assign({}, currentInitStatus),
    onInitStatusChange
  });

  hydrateInlineConfigFromOverrides();
  // Safe eager initialization when SDK & inline config are present; stays quiet when placeholders remain.
  if (isConfigured()) {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
