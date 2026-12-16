"""Environment configuration, mirroring src/lib/env.ts."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import time
from urllib.parse import unquote, urlparse


def _clean(value: str | None) -> str:
    return (value or "").strip().strip("\"'")


def _candidates(*names: str) -> list[str]:
    """Values of variables named exactly `name`, then any `<PREFIX>_name`."""
    out: list[str] = []
    for name in names:
        v = _clean(os.environ.get(name))
        if v:
            out.append(v)
    for name in names:
        for key, raw in os.environ.items():
            if key != name and key.endswith(f"_{name}") and _clean(raw):
                out.append(_clean(raw))
    return out


def _origin(value: str) -> str | None:
    try:
        u = urlparse(value)
    except ValueError:
        return None
    if u.scheme in ("http", "https") and u.netloc:
        return f"{u.scheme}://{u.netloc}"
    return None


def supabase_url() -> str:
    for v in _candidates("SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL"):
        o = _origin(v)
        if o:
            return o
    ref = next(iter(_candidates("SUPABASE_PROJECT_REF")), "")
    if ref.isalnum():
        return f"https://{ref}.supabase.co"
    for v in _candidates("POSTGRES_URL_NON_POOLING", "POSTGRES_URL", "DATABASE_URL"):
        ref = _ref_from_postgres_url(v)
        if ref:
            return f"https://{ref}.supabase.co"
    return ""


def _ref_from_postgres_url(value: str) -> str | None:
    try:
        u = urlparse(value)
    except ValueError:
        return None
    m = re.fullmatch(r"postgres\.([a-z0-9]{15,})", unquote(u.username or "")) or re.fullmatch(r"db\.([a-z0-9]{15,})\.supabase\.co", u.hostname or "")
    return m.group(1) if m else None


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def supabase_key() -> str:
    key = next(iter(_candidates("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_KEY")), "")
    if key:
        return key
    secret = next(iter(_candidates("SUPABASE_JWT_SECRET")), "")
    if not secret:
        return ""
    # Same fallback as src/lib/env.ts: sign a service_role token with the legacy JWT secret.
    now = int(time.time())
    header = _b64url(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    payload = _b64url(json.dumps({"role": "service_role", "iss": "supabase", "iat": now, "exp": now + 3600}, separators=(",", ":")).encode())
    sig = _b64url(hmac.new(secret.encode(), f"{header}.{payload}".encode(), hashlib.sha256).digest())
    return f"{header}.{payload}.{sig}"


def supabase_configured() -> bool:
    return bool(supabase_url() and supabase_key())


def polar_tokens() -> list[str]:
    """One or more organization access tokens, comma separated."""
    raw = ",".join(_candidates("POLAR_ACCESS_TOKEN", "POLAR_ACCESS_TOKENS"))
    seen: list[str] = []
    for t in re.split(r"[,;\s]+", raw):
        t = t.strip().strip("\"'")
        if t and t not in seen:
            seen.append(t)
    return seen


def polar_api_base() -> str:
    server = _clean(os.environ.get("POLAR_SERVER")).lower()
    return "https://sandbox-api.polar.sh/v1" if server == "sandbox" else "https://api.polar.sh/v1"


def internal_token() -> str:
    """Shared secret between the Next.js app and these functions, derived from AUTH_SECRET."""
    secret = _clean(os.environ.get("AUTH_SECRET")).encode()
    if not secret:
        return ""
    return hmac.new(secret, b"mmp-internal", hashlib.sha256).hexdigest()


def is_authorized(authorization_header: str | None) -> bool:
    """Accepts the internal token (from the app) or CRON_SECRET (from Vercel Cron)."""
    if not authorization_header or not authorization_header.startswith("Bearer "):
        return False
    given = authorization_header[len("Bearer "):].strip()
    allowed = [t for t in (internal_token(), _clean(os.environ.get("CRON_SECRET"))) if t]
    return any(hmac.compare_digest(given, t) for t in allowed)
