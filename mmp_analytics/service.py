"""Loads data for a site (or all sites) and runs the computations."""

from __future__ import annotations

from datetime import date

from . import config, demo, metrics, supabase


def _load(site_id: str | None):
    if not config.supabase_configured():
        products, subs, orders = demo.generate()
        if site_id:
            keep = {pid for pid, p in products.items() if p["site_id"] == site_id}
        else:
            keep = set(products)
        return {k: v for k, v in products.items() if k in keep}, [s for s in subs if s["product_id"] in keep], [o for o in orders if o["product_id"] in keep], True

    params = {"site_id": f"eq.{site_id}"} if site_id else {"site_id": "not.is.null"}
    products = {p["id"]: p for p in supabase.select("polar_products", {**params, "select": "id,name,site_id,is_recurring"})}
    if not products:
        return {}, [], [], False
    ids = ",".join(f'"{pid}"' for pid in products)
    subs = supabase.select("polar_subscriptions", {"product_id": f"in.({ids})"})
    orders = supabase.select("polar_orders", {"product_id": f"in.({ids})", "select": "id,product_id,subscription_id,status,net_amount,refunded_amount,currency,created_at"})
    return products, subs, orders, False


def analytics(body: dict) -> dict:
    site_id = body.get("site_id") or None
    start = date.fromisoformat(body["from"])
    end = date.fromisoformat(body["to"])
    money = metrics.Money(base=(body.get("base") or "EUR").upper(), rates={k.upper(): float(v) for k, v in (body.get("rates") or {}).items() if v})

    products, subs, orders, is_demo = _load(site_id)
    result = metrics.compute(subs, orders, products, start, end, money, traffic=body.get("traffic") or [])
    result["connected"] = bool(products)
    result["demo"] = is_demo
    result["polar_configured"] = bool(config.polar_tokens()) or is_demo
    return result
