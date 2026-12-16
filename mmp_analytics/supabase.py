"""Tiny Supabase (PostgREST) client using only the standard library."""

from __future__ import annotations

import json
import urllib.error
import urllib.request
from typing import Any
from urllib.parse import urlencode

from . import config


class SupabaseError(RuntimeError):
    pass


def _request(method: str, path: str, body: Any = None, headers: dict[str, str] | None = None, timeout: int = 30):
    key = config.supabase_key()
    url = f"{config.supabase_url()}/rest/v1/{path}"
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("apikey", key)
    req.add_header("Authorization", f"Bearer {key}")
    req.add_header("Content-Type", "application/json")
    req.add_header("Accept", "application/json")
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as res:
            raw = res.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")[:500]
        raise SupabaseError(f"Supabase {method} {path.split('?')[0]}: HTTP {e.code} {detail}") from e


def select(table: str, params: dict[str, str] | None = None, page_size: int = 1000) -> list[dict]:
    """All rows matching the PostgREST query params, fetched in pages."""
    rows: list[dict] = []
    offset = 0
    while True:
        q = dict(params or {})
        q.setdefault("select", "*")
        q["limit"] = str(page_size)
        q["offset"] = str(offset)
        batch = _request("GET", f"{table}?{urlencode(q)}") or []
        rows.extend(batch)
        if len(batch) < page_size:
            return rows
        offset += page_size


def upsert(table: str, rows: list[dict], on_conflict: str = "id", chunk: int = 500) -> int:
    for i in range(0, len(rows), chunk):
        _request(
            "POST",
            f"{table}?{urlencode({'on_conflict': on_conflict})}",
            rows[i : i + chunk],
            {"Prefer": "resolution=merge-duplicates,return=minimal"},
        )
    return len(rows)


def update(table: str, match: dict[str, str], values: dict) -> None:
    q = urlencode({k: f"eq.{v}" for k, v in match.items()})
    _request("PATCH", f"{table}?{q}", values, {"Prefer": "return=minimal"})


def delete(table: str, params: dict[str, str]) -> None:
    """Deletes the rows matching the PostgREST filter params. An empty filter is refused."""
    if not params:
        raise ValueError("delete() needs a filter")
    _request("DELETE", f"{table}?{urlencode(params)}", headers={"Prefer": "return=minimal"})
