-- ============================================================================
-- Waylo AI API Shared Rate Limiting Migration
-- File: supabase/migrations/003_ai_rate_limiting.sql
-- Notes:
--   - Provides durable, multi-worker / multi-instance atomic rate limiting
--     for /api/chat, /api/journeys/generate, and /api/habits/generate.
--   - Enforces per-user endpoint per-minute limits, per-user daily combined
--     limits, and application-wide Gemini quota protection in one transaction.
--   - Table and RPC are locked down strictly to service_role (never callable
--     by anon or authenticated clients directly via Supabase REST).
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.ai_rate_limit_counters (
  bucket_key text NOT NULL CHECK (char_length(trim(bucket_key)) > 0 AND char_length(bucket_key) <= 160),
  window_start timestamptz NOT NULL,
  window_seconds integer NOT NULL CHECK (window_seconds > 0 AND window_seconds <= 86400),
  request_count integer NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  expires_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (bucket_key, window_start)
);

CREATE INDEX IF NOT EXISTS idx_ai_rate_limit_counters_expires
  ON public.ai_rate_limit_counters (expires_at);

ALTER TABLE public.ai_rate_limit_counters ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.ai_rate_limit_counters FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.ai_rate_limit_counters TO service_role;

CREATE OR REPLACE FUNCTION public.consume_ai_rate_limit(
  p_user_id uuid,
  p_endpoint text,
  p_endpoint_limit integer,
  p_endpoint_window_sec integer,
  p_user_daily_limit integer,
  p_global_min_limit integer,
  p_global_daily_limit integer
)
RETURNS TABLE (
  allowed boolean,
  retry_after_seconds integer,
  limit_scope text,
  remaining_endpoint integer,
  remaining_user_daily integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_epoch bigint;
  v_endpoint text;
  v_ep_win integer;
  v_ep_start timestamptz;
  v_ep_end timestamptz;
  v_gmin_start timestamptz;
  v_gmin_end timestamptz;
  v_day_start timestamptz;
  v_day_end timestamptz;
  v_gday_key text := 'global:day';
  v_gmin_key text := 'global:min';
  v_uday_key text;
  v_ep_key text;
  v_gday_count integer := 0;
  v_gmin_count integer := 0;
  v_uday_count integer := 0;
  v_ep_count integer := 0;
  v_retry_sec integer := 0;
  v_scope text := NULL;
BEGIN
  v_endpoint := lower(trim(COALESCE(p_endpoint, '')));
  IF v_endpoint NOT IN ('chat', 'journey', 'habits', 'global_retry') THEN
    RAISE EXCEPTION 'Unsupported AI rate-limit endpoint: %', v_endpoint
      USING ERRCODE = '22023';
  END IF;

  IF p_user_id IS NULL AND v_endpoint <> 'global_retry' THEN
    RAISE EXCEPTION 'p_user_id must not be null'
      USING ERRCODE = '22004';
  END IF;

  IF (v_endpoint <> 'global_retry' AND (p_endpoint_limit IS NULL OR p_endpoint_limit <= 0 OR p_user_daily_limit IS NULL OR p_user_daily_limit <= 0))
     OR p_global_min_limit IS NULL OR p_global_min_limit <= 0
     OR p_global_daily_limit IS NULL OR p_global_daily_limit <= 0 THEN
    RAISE EXCEPTION 'Rate limits must be positive integers'
      USING ERRCODE = '22023';
  END IF;

  v_ep_win := GREATEST(1, LEAST(86400, COALESCE(p_endpoint_window_sec, 60)));
  v_epoch := floor(extract(epoch FROM v_now))::bigint;

  v_ep_start := to_timestamp((v_epoch / v_ep_win) * v_ep_win);
  v_ep_end := v_ep_start + make_interval(secs => v_ep_win);
  v_gmin_start := to_timestamp((v_epoch / 60) * 60);
  v_gmin_end := v_gmin_start + interval '60 seconds';
  v_day_start := to_timestamp((v_epoch / 86400) * 86400);
  v_day_end := v_day_start + interval '86400 seconds';

  IF v_endpoint = 'global_retry' THEN
    DELETE FROM public.ai_rate_limit_counters c
    USING (
      SELECT c2.bucket_key, c2.window_start
      FROM public.ai_rate_limit_counters c2
      WHERE c2.bucket_key IN (v_gday_key, v_gmin_key)
        AND c2.expires_at < (v_now - interval '1 hour')
      ORDER BY c2.bucket_key, c2.window_start
      FOR UPDATE SKIP LOCKED
    ) stale
    WHERE c.bucket_key = stale.bucket_key
      AND c.window_start = stale.window_start;

    INSERT INTO public.ai_rate_limit_counters (bucket_key, window_start, window_seconds, request_count, expires_at, updated_at)
    VALUES
      (v_gday_key, v_day_start, 86400, 0, v_day_end, v_now),
      (v_gmin_key, v_gmin_start, 60, 0, v_gmin_end, v_now)
    ON CONFLICT (bucket_key, window_start) DO NOTHING;

    PERFORM 1
    FROM public.ai_rate_limit_counters c
    WHERE (c.bucket_key = v_gday_key AND c.window_start = v_day_start)
       OR (c.bucket_key = v_gmin_key AND c.window_start = v_gmin_start)
    ORDER BY c.bucket_key, c.window_start
    FOR UPDATE;

    SELECT c.request_count INTO v_gday_count
    FROM public.ai_rate_limit_counters c
    WHERE c.bucket_key = v_gday_key AND c.window_start = v_day_start;

    SELECT c.request_count INTO v_gmin_count
    FROM public.ai_rate_limit_counters c
    WHERE c.bucket_key = v_gmin_key AND c.window_start = v_gmin_start;

    IF COALESCE(v_gday_count, 0) >= p_global_daily_limit THEN
      v_scope := 'global';
      v_retry_sec := GREATEST(1, ceil(extract(epoch FROM (v_day_end - v_now)))::integer);
    ELSIF COALESCE(v_gmin_count, 0) >= p_global_min_limit THEN
      v_scope := 'global';
      v_retry_sec := GREATEST(1, ceil(extract(epoch FROM (v_gmin_end - v_now)))::integer);
    END IF;

    IF v_scope IS NOT NULL THEN
      RETURN QUERY SELECT false, v_retry_sec, v_scope, 0, 0;
      RETURN;
    END IF;

    UPDATE public.ai_rate_limit_counters c
    SET request_count = c.request_count + 1,
        updated_at = v_now
    WHERE (c.bucket_key = v_gday_key AND c.window_start = v_day_start)
       OR (c.bucket_key = v_gmin_key AND c.window_start = v_gmin_start);

    RETURN QUERY SELECT true, 0, NULL::text, 0, 0;
    RETURN;
  END IF;

  v_uday_key := 'user:' || p_user_id::text || ':day';
  v_ep_key := 'user:' || p_user_id::text || ':' || v_endpoint || ':min';

  -- Opportunistically prune old expired rows for active keys without blocking/deadlocking
  DELETE FROM public.ai_rate_limit_counters c
  USING (
    SELECT c2.bucket_key, c2.window_start
    FROM public.ai_rate_limit_counters c2
    WHERE c2.bucket_key IN (v_gday_key, v_gmin_key, v_uday_key, v_ep_key)
      AND c2.expires_at < (v_now - interval '1 hour')
    ORDER BY c2.bucket_key, c2.window_start
    FOR UPDATE SKIP LOCKED
  ) stale
  WHERE c.bucket_key = stale.bucket_key
    AND c.window_start = stale.window_start;

  -- Ensure rows exist in deterministic sorted bucket_key order to prevent deadlocks
  INSERT INTO public.ai_rate_limit_counters (bucket_key, window_start, window_seconds, request_count, expires_at, updated_at)
  VALUES
    (v_gday_key, v_day_start, 86400, 0, v_day_end, v_now),
    (v_gmin_key, v_gmin_start, 60, 0, v_gmin_end, v_now),
    (v_uday_key, v_day_start, 86400, 0, v_day_end, v_now),
    (v_ep_key, v_ep_start, v_ep_win, 0, v_ep_end, v_now)
  ON CONFLICT (bucket_key, window_start) DO NOTHING;

  -- Lock all 4 active buckets in deterministic order before evaluating limits
  PERFORM 1
  FROM public.ai_rate_limit_counters c
  WHERE (c.bucket_key = v_gday_key AND c.window_start = v_day_start)
     OR (c.bucket_key = v_gmin_key AND c.window_start = v_gmin_start)
     OR (c.bucket_key = v_uday_key AND c.window_start = v_day_start)
     OR (c.bucket_key = v_ep_key AND c.window_start = v_ep_start)
  ORDER BY c.bucket_key, c.window_start
  FOR UPDATE;

  SELECT c.request_count INTO v_gday_count
  FROM public.ai_rate_limit_counters c
  WHERE c.bucket_key = v_gday_key AND c.window_start = v_day_start;

  SELECT c.request_count INTO v_gmin_count
  FROM public.ai_rate_limit_counters c
  WHERE c.bucket_key = v_gmin_key AND c.window_start = v_gmin_start;

  SELECT c.request_count INTO v_uday_count
  FROM public.ai_rate_limit_counters c
  WHERE c.bucket_key = v_uday_key AND c.window_start = v_day_start;

  SELECT c.request_count INTO v_ep_count
  FROM public.ai_rate_limit_counters c
  WHERE c.bucket_key = v_ep_key AND c.window_start = v_ep_start;

  IF COALESCE(v_gday_count, 0) >= p_global_daily_limit THEN
    v_scope := 'global';
    v_retry_sec := GREATEST(1, ceil(extract(epoch FROM (v_day_end - v_now)))::integer);
  ELSIF COALESCE(v_gmin_count, 0) >= p_global_min_limit THEN
    v_scope := 'global';
    v_retry_sec := GREATEST(1, ceil(extract(epoch FROM (v_gmin_end - v_now)))::integer);
  ELSIF COALESCE(v_uday_count, 0) >= p_user_daily_limit THEN
    v_scope := 'daily';
    v_retry_sec := GREATEST(1, ceil(extract(epoch FROM (v_day_end - v_now)))::integer);
  ELSIF COALESCE(v_ep_count, 0) >= p_endpoint_limit THEN
    v_scope := 'endpoint';
    v_retry_sec := GREATEST(1, ceil(extract(epoch FROM (v_ep_end - v_now)))::integer);
  END IF;

  IF v_scope IS NOT NULL THEN
    RETURN QUERY SELECT
      false,
      v_retry_sec,
      v_scope,
      GREATEST(0, p_endpoint_limit - COALESCE(v_ep_count, 0)),
      GREATEST(0, p_user_daily_limit - COALESCE(v_uday_count, 0));
    RETURN;
  END IF;

  UPDATE public.ai_rate_limit_counters c
  SET request_count = c.request_count + 1,
      updated_at = v_now
  WHERE (c.bucket_key = v_gday_key AND c.window_start = v_day_start)
     OR (c.bucket_key = v_gmin_key AND c.window_start = v_gmin_start)
     OR (c.bucket_key = v_uday_key AND c.window_start = v_day_start)
     OR (c.bucket_key = v_ep_key AND c.window_start = v_ep_start);

  RETURN QUERY SELECT
    true,
    0,
    NULL::text,
    GREATEST(0, p_endpoint_limit - (COALESCE(v_ep_count, 0) + 1)),
    GREATEST(0, p_user_daily_limit - (COALESCE(v_uday_count, 0) + 1));
END;
$$;

REVOKE ALL ON FUNCTION public.consume_ai_rate_limit(uuid, text, integer, integer, integer, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_ai_rate_limit(uuid, text, integer, integer, integer, integer, integer) TO service_role;

COMMIT;
