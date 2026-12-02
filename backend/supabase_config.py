import base64
import json
import os
from urllib.parse import urlparse

import httpx


def _is_placeholder(value: str | None) -> bool:
    if not value or not isinstance(value, str):
        return True
    cleaned = value.strip()
    if not cleaned:
        return True
    upper = cleaned.upper()
    return (
        upper.startswith("YOUR_SUPABASE_")
        or upper in ("YOUR_URL", "YOUR_KEY")
        or cleaned == "https://your-project-ref.supabase.co"
    )


def _is_secret_key(key: str | None) -> bool:
    if not key or not isinstance(key, str):
        return False
    cleaned = key.strip()
    if cleaned.startswith("sb_secret_"):
        return True
    parts = cleaned.split(".")
    if len(parts) == 3:
        try:
            b64 = parts[1].replace("-", "+").replace("_", "/")
            padded = b64 + "=" * ((4 - len(b64) % 4) % 4)
            payload = json.loads(base64.b64decode(padded).decode("utf-8"))
            if isinstance(payload, dict) and str(payload.get("role", "")).lower() == "service_role":
                return True
        except Exception:
            pass
    return False


def _is_valid_supabase_url(url: str | None) -> bool:
    if _is_placeholder(url):
        return False
    parsed = urlparse(url.strip())
    if parsed.scheme == "https" and bool(parsed.netloc):
        return True
    if parsed.scheme == "http" and parsed.hostname in ("localhost", "127.0.0.1"):
        return True
    return False


def get_public_supabase_config() -> dict:
    """Return non-secret Supabase URL and publishable key from environment variables."""
    raw_url = (os.getenv("SUPABASE_URL") or "").strip()
    raw_key = (
        os.getenv("SUPABASE_PUBLISHABLE_KEY")
        or os.getenv("SUPABASE_ANON_KEY")
        or ""
    ).strip()

    if _is_secret_key(raw_key):
        return {
            "configured": False,
            "url": None,
            "publishable_key": None,
            "error": "Secret/service_role keys must not be exposed as publishable keys.",
        }

    configured = _is_valid_supabase_url(raw_url) and not _is_placeholder(raw_key) and len(raw_key) >= 16
    return {
        "configured": configured,
        "url": raw_url if configured else None,
        "publishable_key": raw_key if configured else None,
    }


def check_supabase_connectivity(timeout_sec: float = 8.0) -> dict:
    """Verify Supabase Auth & REST reachability using only the publishable key (no RLS bypass)."""
    cfg = get_public_supabase_config()
    if not cfg.get("configured"):
        return {
            "configured": False,
            "reachable": False,
            "auth_status": None,
            "rest_status": None,
            "rls_enforced": None,
            "detail": cfg.get("error") or "SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY is not configured.",
        }

    base_url = cfg["url"].rstrip("/")
    pub_key = cfg["publishable_key"]
    headers = {
        "apikey": pub_key,
        "Authorization": f"Bearer {pub_key}",
    }

    try:
        with httpx.Client(timeout=timeout_sec) as client:
            auth_resp = client.get(f"{base_url}/auth/v1/health", headers={"apikey": pub_key})
            rest_resp = client.get(
                f"{base_url}/rest/v1/profiles",
                params={"select": "user_id", "limit": "1"},
                headers=headers,
            )

        rls_enforced = rest_resp.status_code in (401, 403)
        reachable = auth_resp.status_code < 500 and rest_resp.status_code < 500
        return {
            "configured": True,
            "reachable": reachable,
            "auth_status": auth_resp.status_code,
            "rest_status": rest_resp.status_code,
            "rls_enforced": rls_enforced,
            "detail": "Connected to Supabase cleanly." if reachable else "Supabase returned an unexpected status.",
        }
    except httpx.HTTPError:
        return {
            "configured": True,
            "reachable": False,
            "auth_status": None,
            "rest_status": None,
            "rls_enforced": None,
            "detail": "Could not reach the configured Supabase project.",
        }
