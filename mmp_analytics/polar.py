"""Polar API client and normalisation of products, subscriptions and orders."""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.request
from typing import Any, Iterator
from urllib.parse import urlencode

from . import config


class PolarError(RuntimeError):
    pass


def _get(token: str, path: str, params: dict[str, Any]) -> dict:
    url = f"{config.polar_api_base()}/{path}?{urlencode(params, doseq=True)}"
    for attempt in range(4):
        req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}", "Accept": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=30) as res:
                return json.loads(res.read())
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < 3:
                time.sleep(float(e.headers.get("Retry-After") or 2 * (attempt + 1)))
                continue
            detail = e.read().decode(errors="replace")[:300]
            if e.code in (401, 403):
                raise PolarError("Polar avviste tilgangsnøkkelen. Sjekk POLAR_ACCESS_TOKEN og at den har tilgang til products, subscriptions og orders.") from e
            raise PolarError(f"Polar {path}: HTTP {e.code} {detail}") from e
    raise PolarError(f"Polar {path}: for mange forespørsler")


def paginate(token: str, path: str, params: dict[str, Any] | None = None, limit: int = 100) -> Iterator[dict]:
    page = 1
    while True:
        data = _get(token, path, {**(params or {}), "page": page, "limit": limit})
        items = data.get("items") or []
        yield from items
        max_page = (data.get("pagination") or {}).get("max_page") or page
        if page >= max_page or not items:
            return
        page += 1


def _cents(v: Any) -> int:
    try:
        return int(v or 0)
    except (TypeError, ValueError):
        return 0


def product_row(p: dict) -> dict:
    return {
        "id": p["id"],
        "organization_id": p.get("organization_id"),
        "name": p.get("name") or "Uten navn",
        "is_recurring": bool(p.get("is_recurring")),
        "is_archived": bool(p.get("is_archived")),
    }


def subscription_row(s: dict) -> dict:
    return {
        "id": s["id"],
        "product_id": s.get("product_id") or (s.get("product") or {}).get("id"),
        "customer_id": s.get("customer_id") or (s.get("customer") or {}).get("id"),
        "status": s.get("status") or "unknown",
        "amount": _cents(s.get("amount")),
        "currency": (s.get("currency") or "usd").lower(),
        "recurring_interval": s.get("recurring_interval"),
        "recurring_interval_count": int(s.get("recurring_interval_count") or 1),
        "started_at": s.get("started_at"),
        "current_period_start": s.get("current_period_start"),
        "current_period_end": s.get("current_period_end"),
        "trial_start": s.get("trial_start"),
        "trial_end": s.get("trial_end"),
        "cancel_at_period_end": bool(s.get("cancel_at_period_end")),
        "canceled_at": s.get("canceled_at"),
        "ends_at": s.get("ends_at"),
        "ended_at": s.get("ended_at"),
        "created_at": s.get("created_at"),
    }


def order_row(o: dict) -> dict:
    product = o.get("product") or {}
    return {
        "id": o["id"],
        "product_id": o.get("product_id") or product.get("id"),
        "subscription_id": o.get("subscription_id"),
        "customer_id": o.get("customer_id"),
        "status": o.get("status") or ("paid" if o.get("paid") else "pending"),
        "billing_reason": o.get("billing_reason"),
        "subtotal_amount": _cents(o.get("subtotal_amount")),
        "discount_amount": _cents(o.get("discount_amount")),
        "net_amount": _cents(o.get("net_amount", o.get("amount"))),
        "tax_amount": _cents(o.get("tax_amount")),
        "refunded_amount": _cents(o.get("refunded_amount")),
        "currency": (o.get("currency") or "usd").lower(),
        "product_name": product.get("name"),
        "created_at": o.get("created_at"),
    }
