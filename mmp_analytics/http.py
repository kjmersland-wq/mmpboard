"""Shared helpers for the BaseHTTPRequestHandler based Vercel functions."""

from __future__ import annotations

import json
from http.server import BaseHTTPRequestHandler

from . import config


def send_json(h: BaseHTTPRequestHandler, status: int, payload: dict) -> None:
    body = json.dumps(payload, ensure_ascii=False, default=str).encode()
    h.send_response(status)
    h.send_header("Content-Type", "application/json; charset=utf-8")
    h.send_header("Cache-Control", "no-store")
    h.send_header("Content-Length", str(len(body)))
    h.end_headers()
    h.wfile.write(body)


def authorized(h: BaseHTTPRequestHandler) -> bool:
    if config.is_authorized(h.headers.get("Authorization")):
        return True
    send_json(h, 401, {"error": "Ikke autorisert"})
    return False


def read_json(h: BaseHTTPRequestHandler) -> dict:
    length = int(h.headers.get("Content-Length") or 0)
    if not length:
        return {}
    return json.loads(h.rfile.read(min(length, 2_000_000)))
