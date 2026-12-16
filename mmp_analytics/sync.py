"""Copy products, subscriptions and orders from Polar into Supabase."""

from __future__ import annotations

from datetime import datetime, timezone

from . import config, polar, supabase


def _sync_token(token: str, counts: dict[str, int]) -> None:
    products: dict[str, dict] = {}
    for p in polar.paginate(token, "products/"):
        products[p["id"]] = polar.product_row(p)

    subs = [polar.subscription_row(s) for s in polar.paginate(token, "subscriptions/")]
    orders = [polar.order_row(o) for o in polar.paginate(token, "orders/")]

    # Products only seen through a subscription or order (for example archived ones).
    for row in subs:
        if row["product_id"] and row["product_id"] not in products:
            products[row["product_id"]] = {"id": row["product_id"], "organization_id": None, "name": "Ukjent produkt", "is_recurring": True, "is_archived": True}
    for row in orders:
        if row["product_id"] and row["product_id"] not in products:
            products[row["product_id"]] = {"id": row["product_id"], "organization_id": None, "name": row["product_name"] or "Ukjent produkt", "is_recurring": bool(row["subscription_id"]), "is_archived": True}

    now = datetime.now(timezone.utc).isoformat()
    # Never overwrite the app mapping (site_id) chosen in the dashboard.
    counts["products"] += supabase.upsert("polar_products", [{**p, "updated_at": now} for p in products.values()])
    counts["subscriptions"] += supabase.upsert("polar_subscriptions", [{**s, "synced_at": now} for s in subs])
    counts["orders"] += supabase.upsert("polar_orders", [{**o, "synced_at": now} for o in orders if o["created_at"]])


def run_sync() -> dict:
    """Syncs every configured token (one per Polar organization). One failing token doesn't stop the others."""
    tokens = config.polar_tokens()
    if not tokens:
        return {"ok": False, "error": "POLAR_ACCESS_TOKEN er ikke satt."}
    if not config.supabase_configured():
        return {"ok": False, "error": "Supabase er ikke koblet til."}

    started = datetime.now(timezone.utc)
    counts = {"products": 0, "subscriptions": 0, "orders": 0}
    errors: list[str] = []
    for n, token in enumerate(tokens, start=1):
        try:
            _sync_token(token, counts)
        except (polar.PolarError, supabase.SupabaseError) as e:
            label = f"Token {n} av {len(tokens)}: " if len(tokens) > 1 else ""
            errors.append(label + str(e))

    result: dict = {"ok": not errors, "at": started.isoformat(), "counts": counts, "tokens": len(tokens)}
    if errors:
        result["error"] = " | ".join(errors)
        result["partial"] = len(errors) < len(tokens)

    try:
        supabase.upsert("sync_state", [{"key": "polar", "value": result, "updated_at": datetime.now(timezone.utc).isoformat()}], on_conflict="key")
    except supabase.SupabaseError as e:
        result.setdefault("error", f"Kunne ikke lagre synkstatus: {e}")
    return result
