from __future__ import annotations

import base64
import binascii
import hashlib
import hmac
import json
import logging
import os
import threading
import time
from dataclasses import dataclass, field
from typing import Annotated, Any

import httpx
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec, ed25519, padding, rsa
from cryptography.hazmat.primitives.asymmetric.utils import encode_dss_signature
from fastapi import Header, HTTPException

from supabase_config import get_public_supabase_config

logger = logging.getLogger(__name__)

JWKS_CACHE_TTL_SEC = 300.0
JWKS_UNKNOWN_KID_REFRESH_MIN_INTERVAL_SEC = 5.0
AUTH_HTTP_TIMEOUT_SEC = 6.0
CLOCK_SKEW_LEEWAY_SEC = 0  # Strictly reject expired tokens (`exp <= now`)
NBF_LEEWAY_SEC = 30

_jwks_lock = threading.Lock()
_jwks_cache: dict[str, Any] = {
    "url": None,
    "keys": [],
    "fetched_at": 0.0,
}


class TokenVerificationUnavailableError(Exception):
    """Raised when Supabase token verification infrastructure is unavailable or misconfigured."""


@dataclass(frozen=True)
class AuthenticatedUser:
    user_id: str
    email: str | None = None
    role: str = "authenticated"
    claims: dict[str, Any] = field(default_factory=dict)


def _unauthorized(detail: str = "Authentication required.") -> HTTPException:
    return HTTPException(
        status_code=401,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def _service_unavailable(detail: str = "Authentication verification is temporarily unavailable.") -> HTTPException:
    return HTTPException(
        status_code=503,
        detail=detail,
    )


def _b64url_decode(segment: str) -> bytes:
    if not isinstance(segment, str) or not segment:
        raise ValueError("Empty base64url segment.")
    padded = segment + "=" * ((4 - len(segment) % 4) % 4)
    return base64.urlsafe_b64decode(padded.encode("ascii"))


def _decode_json_segment(segment: str, label: str) -> dict[str, Any]:
    try:
        raw = _b64url_decode(segment)
        data = json.loads(raw.decode("utf-8"))
    except (ValueError, UnicodeDecodeError, json.JSONDecodeError, binascii.Error) as exc:
        raise ValueError(f"Invalid JWT {label}.") from exc
    if not isinstance(data, dict):
        raise ValueError(f"JWT {label} must be a JSON object.")
    return data


def _extract_bearer_token(authorization: str | None) -> str:
    if not authorization or not isinstance(authorization, str):
        raise _unauthorized("Authentication required.")

    parts = authorization.strip().split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise _unauthorized("Invalid authorization scheme.")

    token = parts[1].strip()
    if not token or any(ch.isspace() for ch in token):
        raise _unauthorized("Invalid bearer token format.")

    if len(token.split(".")) != 3:
        raise _unauthorized("Invalid authentication token.")

    return token


def _reset_jwks_cache() -> None:
    """Clear the cached JWKS keys (primarily used by automated tests)."""
    with _jwks_lock:
        _jwks_cache["url"] = None
        _jwks_cache["keys"] = []
        _jwks_cache["fetched_at"] = 0.0


def _fetch_jwks(jwks_url: str, force_refresh: bool = False) -> list[dict[str, Any]]:
    now = time.monotonic()
    with _jwks_lock:
        cache_matches_url = _jwks_cache["url"] == jwks_url
        cache_age = now - float(_jwks_cache["fetched_at"])
        cached_keys = list(_jwks_cache["keys"])

        if cache_matches_url and cached_keys and not force_refresh and cache_age < JWKS_CACHE_TTL_SEC:
            return cached_keys

        if (
            cache_matches_url
            and cached_keys
            and force_refresh
            and cache_age < JWKS_UNKNOWN_KID_REFRESH_MIN_INTERVAL_SEC
        ):
            return cached_keys

        try:
            with httpx.Client(timeout=AUTH_HTTP_TIMEOUT_SEC) as client:
                resp = client.get(jwks_url)
            if resp.status_code != 200:
                raise TokenVerificationUnavailableError(
                    f"Supabase JWKS endpoint returned HTTP {resp.status_code}."
                )
            payload = resp.json()
            keys = payload.get("keys") if isinstance(payload, dict) else None
            if not isinstance(keys, list) or not keys:
                raise TokenVerificationUnavailableError("Supabase JWKS response contains no signing keys.")
        except httpx.HTTPError as exc:
            if cache_matches_url and cached_keys and cache_age < JWKS_CACHE_TTL_SEC * 2:
                logger.warning("Failed to refresh Supabase JWKS; using short grace cache.")
                return cached_keys
            raise TokenVerificationUnavailableError("Could not reach Supabase JWKS endpoint.") from exc
        except ValueError as exc:
            raise TokenVerificationUnavailableError("Malformed JWKS JSON from Supabase.") from exc

        _jwks_cache["url"] = jwks_url
        _jwks_cache["keys"] = keys
        _jwks_cache["fetched_at"] = now
        return list(keys)


def _select_jwk_candidates(
    keys: list[dict[str, Any]],
    kid: str | None,
    alg: str,
) -> list[dict[str, Any]]:
    candidates: list[dict[str, Any]] = []
    for jwk in keys:
        if not isinstance(jwk, dict):
            continue
        use = jwk.get("use")
        if use is not None and use != "sig":
            continue
        jwk_alg = jwk.get("alg")
        if jwk_alg is not None and jwk_alg != alg:
            continue
        if kid is not None:
            if jwk.get("kid") == kid:
                candidates.append(jwk)
        else:
            candidates.append(jwk)
    return candidates


def _verify_ec_signature(jwk: dict[str, Any], alg: str, signing_input: bytes, signature: bytes) -> bool:
    ec_spec = {
        "ES256": ("P-256", ec.SECP256R1(), hashes.SHA256(), 32),
        "ES384": ("P-384", ec.SECP384R1(), hashes.SHA384(), 48),
        "ES512": ("P-521", ec.SECP521R1(), hashes.SHA512(), 66),
    }.get(alg)
    if ec_spec is None or jwk.get("kty") != "EC":
        return False

    expected_crv, curve, hash_alg, coord_len = ec_spec
    if jwk.get("crv") != expected_crv:
        return False

    if len(signature) != coord_len * 2:
        return False

    try:
        x = int.from_bytes(_b64url_decode(str(jwk.get("x", ""))), "big")
        y = int.from_bytes(_b64url_decode(str(jwk.get("y", ""))), "big")
        public_key = ec.EllipticCurvePublicNumbers(x, y, curve).public_key()
        r = int.from_bytes(signature[:coord_len], "big")
        s = int.from_bytes(signature[coord_len:], "big")
        der_sig = encode_dss_signature(r, s)
        public_key.verify(der_sig, signing_input, ec.ECDSA(hash_alg))
        return True
    except (ValueError, TypeError, binascii.Error, InvalidSignature):
        return False


def _verify_rsa_signature(jwk: dict[str, Any], alg: str, signing_input: bytes, signature: bytes) -> bool:
    hash_map = {
        "RS256": (hashes.SHA256(), False),
        "RS384": (hashes.SHA384(), False),
        "RS512": (hashes.SHA512(), False),
        "PS256": (hashes.SHA256(), True),
        "PS384": (hashes.SHA384(), True),
        "PS512": (hashes.SHA512(), True),
    }.get(alg)
    if hash_map is None or jwk.get("kty") != "RSA":
        return False

    hash_alg, is_pss = hash_map
    try:
        n = int.from_bytes(_b64url_decode(str(jwk.get("n", ""))), "big")
        e = int.from_bytes(_b64url_decode(str(jwk.get("e", ""))), "big")
        public_key = rsa.RSAPublicNumbers(e, n).public_key()
        pad = (
            padding.PSS(mgf=padding.MGF1(hash_alg), salt_length=hash_alg.digest_size)
            if is_pss
            else padding.PKCS1v15()
        )
        public_key.verify(signature, signing_input, pad, hash_alg)
        return True
    except (ValueError, TypeError, binascii.Error, InvalidSignature):
        return False


def _verify_okp_signature(jwk: dict[str, Any], alg: str, signing_input: bytes, signature: bytes) -> bool:
    if alg != "EdDSA" or jwk.get("kty") != "OKP" or jwk.get("crv") != "Ed25519":
        return False
    try:
        raw_x = _b64url_decode(str(jwk.get("x", "")))
        public_key = ed25519.Ed25519PublicKey.from_public_bytes(raw_x)
        public_key.verify(signature, signing_input)
        return True
    except (ValueError, TypeError, binascii.Error, InvalidSignature):
        return False


def _verify_with_jwk(jwk: dict[str, Any], alg: str, signing_input: bytes, signature: bytes) -> bool:
    kty = jwk.get("kty")
    if kty == "EC":
        return _verify_ec_signature(jwk, alg, signing_input, signature)
    if kty == "RSA":
        return _verify_rsa_signature(jwk, alg, signing_input, signature)
    if kty == "OKP":
        return _verify_okp_signature(jwk, alg, signing_input, signature)
    return False


def _verify_hs_signature(secret: str, alg: str, signing_input: bytes, signature: bytes) -> bool:
    digest_cls = {
        "HS256": hashlib.sha256,
        "HS384": hashlib.sha384,
        "HS512": hashlib.sha512,
    }.get(alg)
    if digest_cls is None:
        return False
    expected = hmac.new(secret.encode("utf-8"), signing_input, digest_cls).digest()
    return hmac.compare_digest(expected, signature)


def _verify_via_supabase_user_endpoint(supabase_url: str, publishable_key: str, token: str, expected_sub: str) -> None:
    if not publishable_key:
        raise TokenVerificationUnavailableError("Supabase publishable key is unavailable for HS token verification.")
    user_url = f"{supabase_url.rstrip('/')}/auth/v1/user"
    try:
        with httpx.Client(timeout=AUTH_HTTP_TIMEOUT_SEC) as client:
            resp = client.get(
                user_url,
                headers={
                    "apikey": publishable_key,
                    "Authorization": f"Bearer {token}",
                },
            )
    except httpx.HTTPError as exc:
        raise TokenVerificationUnavailableError("Could not reach Supabase Auth user verification endpoint.") from exc

    if resp.status_code in (401, 403):
        raise _unauthorized("Invalid or expired authentication token.")
    if resp.status_code != 200:
        raise TokenVerificationUnavailableError(f"Supabase Auth returned HTTP {resp.status_code}.")

    try:
        user_data = resp.json()
    except ValueError as exc:
        raise TokenVerificationUnavailableError("Malformed user payload from Supabase Auth.") from exc

    verified_id = user_data.get("id") if isinstance(user_data, dict) else None
    if not verified_id or verified_id != expected_sub:
        raise _unauthorized("Authentication token subject mismatch.")


def _validate_claims(claims: dict[str, Any], expected_issuer: str) -> AuthenticatedUser:
    sub = claims.get("sub")
    if not isinstance(sub, str) or not sub.strip():
        raise _unauthorized("Authentication token is missing subject claim.")

    exp = claims.get("exp")
    if not isinstance(exp, (int, float)) or isinstance(exp, bool):
        raise _unauthorized("Authentication token is missing expiration claim.")

    now = time.time()
    if now >= float(exp) + CLOCK_SKEW_LEEWAY_SEC:
        raise _unauthorized("Authentication token has expired.")

    nbf = claims.get("nbf")
    if nbf is not None:
        if not isinstance(nbf, (int, float)) or isinstance(nbf, bool):
            raise _unauthorized("Invalid token nbf claim.")
        if now + NBF_LEEWAY_SEC < float(nbf):
            raise _unauthorized("Authentication token is not yet valid.")

    iss = claims.get("iss")
    if not isinstance(iss, str) or iss.rstrip("/") != expected_issuer.rstrip("/"):
        raise _unauthorized("Invalid token issuer.")

    aud = claims.get("aud")
    valid_aud = (isinstance(aud, str) and aud == "authenticated") or (
        isinstance(aud, list) and "authenticated" in aud
    )
    if not valid_aud:
        raise _unauthorized("Invalid token audience.")

    role = claims.get("role")
    if role is not None and role != "authenticated":
        raise _unauthorized("Insufficient token role.")

    email = claims.get("email")
    if email is not None and not isinstance(email, str):
        email = None

    return AuthenticatedUser(
        user_id=sub.strip(),
        email=email,
        role=role if isinstance(role, str) else "authenticated",
        claims=claims,
    )


def verify_supabase_jwt(token: str) -> AuthenticatedUser:
    """Verify a Supabase Auth access token and return the authenticated user's verified claims."""
    parts = token.split(".")
    if len(parts) != 3:
        raise _unauthorized("Invalid authentication token.")

    header_b64, payload_b64, sig_b64 = parts
    try:
        header = _decode_json_segment(header_b64, "header")
        claims = _decode_json_segment(payload_b64, "payload")
        signature = _b64url_decode(sig_b64)
    except (ValueError, binascii.Error) as exc:
        raise _unauthorized("Invalid authentication token.") from exc

    alg = header.get("alg")
    if not isinstance(alg, str) or not alg or alg.lower() == "none":
        raise _unauthorized("Unsupported token signing algorithm.")

    cfg = get_public_supabase_config()
    supabase_url = cfg.get("url") if cfg else None
    publishable_key = cfg.get("publishable_key") if cfg else None
    if not supabase_url:
        raise _service_unavailable("Supabase authentication is not configured on the server.")

    expected_issuer = f"{supabase_url.rstrip('/')}/auth/v1"
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")

    try:
        if alg in ("ES256", "ES384", "ES512", "RS256", "RS384", "RS512", "PS256", "PS384", "PS512", "EdDSA"):
            jwks_url = f"{expected_issuer}/.well-known/jwks.json"
            kid = header.get("kid") if isinstance(header.get("kid"), str) else None
            keys = _fetch_jwks(jwks_url, force_refresh=False)
            candidates = _select_jwk_candidates(keys, kid, alg)

            if not candidates and kid is not None:
                keys = _fetch_jwks(jwks_url, force_refresh=True)
                candidates = _select_jwk_candidates(keys, kid, alg)

            if not candidates:
                logger.warning("Rejected token: signing key not found in Supabase JWKS.")
                raise _unauthorized("Invalid authentication token.")

            if not any(_verify_with_jwk(jwk, alg, signing_input, signature) for jwk in candidates):
                logger.warning("Rejected token: cryptographic signature verification failed.")
                raise _unauthorized("Invalid authentication token.")

        elif alg in ("HS256", "HS384", "HS512"):
            jwt_secret = (os.getenv("SUPABASE_JWT_SECRET") or "").strip()
            if jwt_secret:
                if not _verify_hs_signature(jwt_secret, alg, signing_input, signature):
                    logger.warning("Rejected token: HMAC signature verification failed.")
                    raise _unauthorized("Invalid authentication token.")
            else:
                # Validate basic claims before forwarding to Supabase Auth API
                user = _validate_claims(claims, expected_issuer)
                _verify_via_supabase_user_endpoint(supabase_url, publishable_key or "", token, user.user_id)
                return user
        else:
            raise _unauthorized("Unsupported token signing algorithm.")
    except TokenVerificationUnavailableError as exc:
        logger.error("Token verification unavailable: %s", exc)
        raise _service_unavailable() from exc

    return _validate_claims(claims, expected_issuer)


def get_current_user(
    authorization: Annotated[str | None, Header(alias="Authorization")] = None,
) -> AuthenticatedUser:
    """FastAPI dependency enforcing valid Supabase Bearer JWT authentication."""
    token = _extract_bearer_token(authorization)
    return verify_supabase_jwt(token)
