from __future__ import annotations

import logging
import math
import os
import sqlite3
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

import httpx
from fastapi import HTTPException

logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_SQLITE_PATH = BASE_DIR / ".rate_limit_state.sqlite3"
VALID_ENDPOINTS = ("chat", "journey", "habits")


def _env_int(name: str, default: int, min_val: int = 1, max_val: int = 1_000_000) -> int:
    raw = (os.getenv(name) or "").strip()
    if not raw:
        return default
    try:
        parsed = int(raw)
    except ValueError:
        logger.warning("Invalid integer for %s=%r; using default %d", name, raw, default)
        return default
    return max(min_val, min(max_val, parsed))


@dataclass(frozen=True)
class RateLimitConfig:
    chat_per_min: int
    journey_per_min: int
    habits_per_min: int
    daily_per_user: int
    window_seconds: int
    global_per_min: int
    global_daily_limit: int
    backend: str
    sqlite_path: Path

    def endpoint_limit(self, endpoint: str) -> int:
        if endpoint == "chat":
            return self.chat_per_min
        if endpoint == "journey":
            return self.journey_per_min
        if endpoint == "habits":
            return self.habits_per_min
        raise ValueError(f"Unsupported endpoint for rate limit: {endpoint}")


def load_rate_limit_config() -> RateLimitConfig:
    backend = (os.getenv("AI_RATE_LIMIT_BACKEND") or "auto").strip().lower()
    if backend not in ("auto", "sqlite", "supabase_rpc"):
        raise ValueError(f"Unsupported AI_RATE_LIMIT_BACKEND value: {backend!r}")

    raw_sqlite_path = (os.getenv("AI_RATE_LIMIT_SQLITE_PATH") or "").strip()
    sqlite_path = Path(raw_sqlite_path) if raw_sqlite_path else DEFAULT_SQLITE_PATH

    return RateLimitConfig(
        chat_per_min=_env_int("AI_RATE_LIMIT_CHAT_PER_MIN", 10, 1, 10000),
        journey_per_min=_env_int("AI_RATE_LIMIT_JOURNEY_PER_MIN", 3, 1, 10000),
        habits_per_min=_env_int("AI_RATE_LIMIT_HABITS_PER_MIN", 3, 1, 10000),
        daily_per_user=_env_int("AI_RATE_LIMIT_DAILY_PER_USER", 50, 1, 100000),
        window_seconds=_env_int("AI_RATE_LIMIT_WINDOW_SEC", 60, 1, 3600),
        global_per_min=_env_int("AI_GLOBAL_RATE_LIMIT_PER_MIN", 120, 1, 100000),
        global_daily_limit=_env_int("AI_GLOBAL_DAILY_LIMIT", 1500, 1, 1000000),
        backend=backend,
        sqlite_path=sqlite_path,
    )


@dataclass(frozen=True)
class RateLimitDecision:
    allowed: bool
    retry_after_seconds: int = 0
    limit_scope: str | None = None
    remaining_endpoint: int = 0
    remaining_user_daily: int = 0


class SqliteRateLimiter:
    """Durable multi-worker rate limiter backed by SQLite WAL + BEGIN IMMEDIATE locking."""

    def __init__(self, db_path: Path, clock: Callable[[], float] | None = None):
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._clock = clock or time.time
        self._thread_lock = threading.Lock()
        self._initialized = False

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), timeout=10.0, isolation_level=None)
        conn.execute("PRAGMA busy_timeout = 10000")
        if not self._initialized:
            conn.execute("PRAGMA journal_mode = WAL")
            conn.execute("PRAGMA synchronous = NORMAL")
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS ai_rate_limit_counters (
                  bucket_key TEXT NOT NULL,
                  window_start INTEGER NOT NULL,
                  window_seconds INTEGER NOT NULL,
                  request_count INTEGER NOT NULL DEFAULT 0,
                  expires_at INTEGER NOT NULL,
                  PRIMARY KEY (bucket_key, window_start)
                )
                """
            )
            conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_ai_rate_limit_expires
                ON ai_rate_limit_counters (expires_at)
                """
            )
            self._initialized = True
        return conn

    def consume(self, user_id: str, endpoint: str, cfg: RateLimitConfig) -> RateLimitDecision:
        if endpoint not in VALID_ENDPOINTS:
            raise ValueError(f"Unsupported endpoint: {endpoint}")
        if not user_id or not isinstance(user_id, str):
            raise ValueError("Verified user_id is required")

        now = float(self._clock())
        now_sec = int(math.floor(now))
        ep_win = max(1, int(cfg.window_seconds))
        ep_limit = cfg.endpoint_limit(endpoint)

        ep_start = (now_sec // ep_win) * ep_win
        ep_end = ep_start + ep_win
        gmin_start = (now_sec // 60) * 60
        gmin_end = gmin_start + 60
        day_start = (now_sec // 86400) * 86400
        day_end = day_start + 86400

        gday_key = "global:day"
        gmin_key = "global:min"
        uday_key = f"user:{user_id}:day"
        ep_key = f"user:{user_id}:{endpoint}:min"

        buckets = [
            (gday_key, day_start, 86400, day_end),
            (gmin_key, gmin_start, 60, gmin_end),
            (uday_key, day_start, 86400, day_end),
            (ep_key, ep_start, ep_win, ep_end),
        ]

        with self._thread_lock:
            conn = self._connect()
            try:
                conn.execute("BEGIN IMMEDIATE")
                conn.execute(
                    "DELETE FROM ai_rate_limit_counters WHERE bucket_key IN (?, ?, ?, ?) AND expires_at < ?",
                    (gday_key, gmin_key, uday_key, ep_key, now_sec - 3600),
                )
                for b_key, w_start, w_sec, exp_at in buckets:
                    conn.execute(
                        """
                        INSERT OR IGNORE INTO ai_rate_limit_counters
                          (bucket_key, window_start, window_seconds, request_count, expires_at)
                        VALUES (?, ?, ?, 0, ?)
                        """,
                        (b_key, w_start, w_sec, exp_at),
                    )

                counts: dict[str, int] = {}
                for b_key, w_start, _w_sec, _exp_at in buckets:
                    row = conn.execute(
                        "SELECT request_count FROM ai_rate_limit_counters WHERE bucket_key = ? AND window_start = ?",
                        (b_key, w_start),
                    ).fetchone()
                    counts[b_key] = int(row[0]) if row else 0

                gday_count = counts[gday_key]
                gmin_count = counts[gmin_key]
                uday_count = counts[uday_key]
                ep_count = counts[ep_key]

                blocked_scope: str | None = None
                retry_after = 0
                if gday_count >= cfg.global_daily_limit:
                    blocked_scope = "global"
                    retry_after = max(1, int(math.ceil(day_end - now)))
                elif gmin_count >= cfg.global_per_min:
                    blocked_scope = "global"
                    retry_after = max(1, int(math.ceil(gmin_end - now)))
                elif uday_count >= cfg.daily_per_user:
                    blocked_scope = "daily"
                    retry_after = max(1, int(math.ceil(day_end - now)))
                elif ep_count >= ep_limit:
                    blocked_scope = "endpoint"
                    retry_after = max(1, int(math.ceil(ep_end - now)))

                if blocked_scope is not None:
                    conn.execute("COMMIT")
                    return RateLimitDecision(
                        allowed=False,
                        retry_after_seconds=retry_after,
                        limit_scope=blocked_scope,
                        remaining_endpoint=max(0, ep_limit - ep_count),
                        remaining_user_daily=max(0, cfg.daily_per_user - uday_count),
                    )

                for b_key, w_start, _w_sec, _exp_at in buckets:
                    conn.execute(
                        """
                        UPDATE ai_rate_limit_counters
                        SET request_count = request_count + 1
                        WHERE bucket_key = ? AND window_start = ?
                        """,
                        (b_key, w_start),
                    )

                conn.execute("COMMIT")
                return RateLimitDecision(
                    allowed=True,
                    retry_after_seconds=0,
                    limit_scope=None,
                    remaining_endpoint=max(0, ep_limit - (ep_count + 1)),
                    remaining_user_daily=max(0, cfg.daily_per_user - (uday_count + 1)),
                )
            except Exception:
                try:
                    conn.execute("ROLLBACK")
                except sqlite3.Error:
                    pass
                raise
            finally:
                conn.close()

    def consume_global_only(self, cfg: RateLimitConfig) -> RateLimitDecision:
        now = float(self._clock())
        now_sec = int(math.floor(now))
        gmin_start = (now_sec // 60) * 60
        gmin_end = gmin_start + 60
        day_start = (now_sec // 86400) * 86400
        day_end = day_start + 86400

        gday_key = "global:day"
        gmin_key = "global:min"
        buckets = [
            (gday_key, day_start, 86400, day_end),
            (gmin_key, gmin_start, 60, gmin_end),
        ]

        with self._thread_lock:
            conn = self._connect()
            try:
                conn.execute("BEGIN IMMEDIATE")
                for b_key, w_start, w_sec, exp_at in buckets:
                    conn.execute(
                        """
                        INSERT OR IGNORE INTO ai_rate_limit_counters
                          (bucket_key, window_start, window_seconds, request_count, expires_at)
                        VALUES (?, ?, ?, 0, ?)
                        """,
                        (b_key, w_start, w_sec, exp_at),
                    )
                counts: dict[str, int] = {}
                for b_key, w_start, _w_sec, _exp_at in buckets:
                    row = conn.execute(
                        "SELECT request_count FROM ai_rate_limit_counters WHERE bucket_key = ? AND window_start = ?",
                        (b_key, w_start),
                    ).fetchone()
                    counts[b_key] = int(row[0]) if row else 0

                if counts[gday_key] >= cfg.global_daily_limit:
                    conn.execute("COMMIT")
                    return RateLimitDecision(allowed=False, retry_after_seconds=max(1, int(math.ceil(day_end - now))), limit_scope="global")
                if counts[gmin_key] >= cfg.global_per_min:
                    conn.execute("COMMIT")
                    return RateLimitDecision(allowed=False, retry_after_seconds=max(1, int(math.ceil(gmin_end - now))), limit_scope="global")

                for b_key, w_start, _w_sec, _exp_at in buckets:
                    conn.execute(
                        "UPDATE ai_rate_limit_counters SET request_count = request_count + 1 WHERE bucket_key = ? AND window_start = ?",
                        (b_key, w_start),
                    )
                conn.execute("COMMIT")
                return RateLimitDecision(allowed=True)
            except Exception:
                try:
                    conn.execute("ROLLBACK")
                except sqlite3.Error:
                    pass
                raise
            finally:
                conn.close()


class SupabaseRpcRateLimiter:
    """Shared distributed rate limiter calling Supabase consume_ai_rate_limit RPC with service_role."""

    def __init__(self, supabase_url: str, service_role_key: str, timeout_sec: float = 5.0):
        self.rpc_url = f"{supabase_url.rstrip('/')}/rest/v1/rpc/consume_ai_rate_limit"
        self.service_role_key = service_role_key
        self.timeout_sec = timeout_sec

    def consume(self, user_id: str, endpoint: str, cfg: RateLimitConfig) -> RateLimitDecision:
        payload = {
            "p_user_id": user_id,
            "p_endpoint": endpoint,
            "p_endpoint_limit": cfg.endpoint_limit(endpoint),
            "p_endpoint_window_sec": cfg.window_seconds,
            "p_user_daily_limit": cfg.daily_per_user,
            "p_global_min_limit": cfg.global_per_min,
            "p_global_daily_limit": cfg.global_daily_limit,
        }
        headers = {
            "apikey": self.service_role_key,
            "Authorization": f"Bearer {self.service_role_key}",
            "Content-Type": "application/json",
        }
        with httpx.Client(timeout=self.timeout_sec) as client:
            resp = client.post(self.rpc_url, json=payload, headers=headers)
        if resp.status_code != 200:
            raise RuntimeError(f"Supabase rate-limit RPC returned HTTP {resp.status_code}")

        data = resp.json()
        row = data[0] if isinstance(data, list) and data else data
        if not isinstance(row, dict) or "allowed" not in row:
            raise RuntimeError("Malformed rate-limit RPC payload")

        return RateLimitDecision(
            allowed=bool(row["allowed"]),
            retry_after_seconds=max(0, int(row.get("retry_after_seconds") or 0)),
            limit_scope=row.get("limit_scope"),
            remaining_endpoint=max(0, int(row.get("remaining_endpoint") or 0)),
            remaining_user_daily=max(0, int(row.get("remaining_user_daily") or 0)),
        )

    def consume_global_only(self, cfg: RateLimitConfig, user_id: str | None = None) -> RateLimitDecision:
        payload = {
            "p_user_id": user_id,
            "p_endpoint": "global_retry",
            "p_endpoint_limit": 1,
            "p_endpoint_window_sec": 60,
            "p_user_daily_limit": 1,
            "p_global_min_limit": cfg.global_per_min,
            "p_global_daily_limit": cfg.global_daily_limit,
        }
        headers = {
            "apikey": self.service_role_key,
            "Authorization": f"Bearer {self.service_role_key}",
            "Content-Type": "application/json",
        }
        with httpx.Client(timeout=self.timeout_sec) as client:
            resp = client.post(self.rpc_url, json=payload, headers=headers)
        if resp.status_code != 200:
            raise RuntimeError(f"Supabase rate-limit RPC returned HTTP {resp.status_code}")
        data = resp.json()
        row = data[0] if isinstance(data, list) and data else data
        if not isinstance(row, dict) or "allowed" not in row:
            raise RuntimeError("Malformed rate-limit RPC payload")
        return RateLimitDecision(
            allowed=bool(row["allowed"]),
            retry_after_seconds=max(0, int(row.get("retry_after_seconds") or 0)),
            limit_scope=row.get("limit_scope"),
        )


_limiter_lock = threading.Lock()
_cached_limiter: SqliteRateLimiter | SupabaseRpcRateLimiter | None = None
_cached_limiter_key: tuple[str, str, str] | None = None


def get_rate_limiter(cfg: RateLimitConfig | None = None) -> SqliteRateLimiter | SupabaseRpcRateLimiter:
    global _cached_limiter, _cached_limiter_key
    active_cfg = cfg or load_rate_limit_config()
    supabase_url = (os.getenv("SUPABASE_URL") or "").strip()
    service_role_key = (os.getenv("SUPABASE_SERVICE_ROLE_KEY") or "").strip()

    use_supabase = (
        active_cfg.backend == "supabase_rpc"
        or (active_cfg.backend == "auto" and bool(supabase_url) and bool(service_role_key))
    )

    if not use_supabase:
        with _limiter_lock:
            if _cached_limiter is not None and _cached_limiter_key and _cached_limiter_key[0] == "custom":
                return _cached_limiter

    if use_supabase:
        if not supabase_url or not service_role_key:
            raise RuntimeError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for supabase_rpc rate limiting.")
        cache_key = ("supabase_rpc", supabase_url, str(hash(service_role_key)))
        with _limiter_lock:
            if _cached_limiter is None or _cached_limiter_key != cache_key:
                _cached_limiter = SupabaseRpcRateLimiter(supabase_url, service_role_key)
                _cached_limiter_key = cache_key
            return _cached_limiter

    cache_key = ("sqlite", str(active_cfg.sqlite_path), "")
    with _limiter_lock:
        if _cached_limiter is None or _cached_limiter_key != cache_key:
            _cached_limiter = SqliteRateLimiter(active_cfg.sqlite_path)
            _cached_limiter_key = cache_key
        return _cached_limiter


def reset_rate_limiter_for_tests(limiter: SqliteRateLimiter | SupabaseRpcRateLimiter | None = None) -> None:
    global _cached_limiter, _cached_limiter_key
    with _limiter_lock:
        _cached_limiter = limiter
        _cached_limiter_key = ("custom", str(id(limiter)), "") if limiter is not None else None


def _format_wait_hint(seconds: int) -> str:
    secs = max(1, int(seconds))
    if secs < 60:
        return f"{secs} second{'s' if secs != 1 else ''}"
    mins = max(1, math.ceil(secs / 60))
    if mins < 60:
        return f"about {mins} minute{'s' if mins != 1 else ''}"
    hours = max(1, math.ceil(mins / 60))
    return f"about {hours} hour{'s' if hours != 1 else ''}"


def enforce_ai_rate_limit(endpoint: str, user_id: str) -> RateLimitDecision:
    try:
        cfg = load_rate_limit_config()
        limiter = get_rate_limiter(cfg)
        decision = limiter.consume(user_id=user_id, endpoint=endpoint, cfg=cfg)
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Rate limiter infrastructure error for endpoint=%s: %s", endpoint, type(exc).__name__)
        raise HTTPException(
            status_code=503,
            detail="Waylo is temporarily unavailable. Please try again.",
        ) from exc

    if not decision.allowed:
        retry_after = max(1, int(decision.retry_after_seconds or 60))
        wait_hint = _format_wait_hint(retry_after)
        if decision.limit_scope == "daily":
            detail = f"You've reached your daily AI limit ({cfg.daily_per_user} requests/day). Please try again in {wait_hint}."
        elif decision.limit_scope == "global":
            detail = f"Waylo AI is experiencing high demand right now. Please wait {wait_hint} before trying again."
        else:
            detail = f"You're sending requests too quickly. Please wait {wait_hint} and try again."

        raise HTTPException(
            status_code=429,
            detail=detail,
            headers={"Retry-After": str(retry_after)},
        )

    return decision


def enforce_global_gemini_quota() -> RateLimitDecision:
    """Enforce application-wide Gemini quota before internal retries or follow-up model calls."""
    try:
        cfg = load_rate_limit_config()
        limiter = get_rate_limiter(cfg)
        decision = limiter.consume_global_only(cfg=cfg)
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Global quota limiter infrastructure error: %s", type(exc).__name__)
        raise HTTPException(
            status_code=503,
            detail="Waylo is temporarily unavailable. Please try again.",
        ) from exc

    if not decision.allowed:
        retry_after = max(1, int(decision.retry_after_seconds or 60))
        wait_hint = _format_wait_hint(retry_after)
        raise HTTPException(
            status_code=429,
            detail=f"Waylo AI is experiencing high demand right now. Please wait {wait_hint} before trying again.",
            headers={"Retry-After": str(retry_after)},
        )
    return decision
