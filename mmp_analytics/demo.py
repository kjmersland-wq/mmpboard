"""Generated Polar data for demo mode (no database), matching the demo apps in the UI."""

from __future__ import annotations

import random
from datetime import datetime, timedelta, timezone

DEMO_PRODUCTS = {
    "prod_atlas_pro": {"id": "prod_atlas_pro", "name": "Pro", "site_id": "demo-atlas", "price": 900, "interval": "month"},
    "prod_atlas_team": {"id": "prod_atlas_team", "name": "Team", "site_id": "demo-atlas", "price": 2900, "interval": "month"},
    "prod_atlas_year": {"id": "prod_atlas_year", "name": "Pro årlig", "site_id": "demo-atlas", "price": 9000, "interval": "year"},
    "prod_pulse_starter": {"id": "prod_pulse_starter", "name": "Starter", "site_id": "demo-pulse", "price": 1500, "interval": "month"},
    "prod_pulse_business": {"id": "prod_pulse_business", "name": "Business", "site_id": "demo-pulse", "price": 4900, "interval": "month"},
    "prod_ledger_solo": {"id": "prod_ledger_solo", "name": "Solo", "site_id": "demo-ledger", "price": 1200, "interval": "month"},
}


def generate(now: datetime | None = None):
    now = now or datetime.now(timezone.utc)
    rng = random.Random(42)
    subs: list[dict] = []
    orders: list[dict] = []
    start = now - timedelta(days=330)
    for pid, p in DEMO_PRODUCTS.items():
        weight = {"month": 0.5, "year": 0.12}[p["interval"]] * (2.0 if p["price"] < 2000 else 0.6)
        day = start
        n = 0
        while day < now:
            # More signups over time
            rate = weight * (0.35 + 0.9 * (day - start).days / 330)
            if rng.random() < rate:
                n += 1
                sid = f"sub_{pid}_{n}"
                trial = rng.random() < 0.4
                trial_end = day + timedelta(days=14) if trial else None
                paying_from = trial_end or day
                converted = not trial or rng.random() < 0.55
                lifetime_days = rng.expovariate(1 / (900 if p["interval"] == "year" else 600))
                ended = None
                if not converted:
                    ended = trial_end
                elif paying_from + timedelta(days=lifetime_days) < now:
                    ended = paying_from + timedelta(days=lifetime_days)
                status = "active"
                if ended:
                    status = "canceled"
                elif trial_end and trial_end > now:
                    status = "trialing"
                elif rng.random() < 0.03:
                    status = "past_due"
                cancel_soon = status == "active" and rng.random() < 0.04
                subs.append({
                    "id": sid, "product_id": pid, "customer_id": f"cus_{pid}_{n}", "status": status,
                    "amount": p["price"], "currency": "usd" if pid.startswith("prod_pulse") else "eur",
                    "recurring_interval": p["interval"], "recurring_interval_count": 1,
                    "started_at": day.isoformat(), "created_at": day.isoformat(),
                    "trial_start": day.isoformat() if trial else None,
                    "trial_end": trial_end.isoformat() if trial_end else None,
                    "cancel_at_period_end": cancel_soon,
                    "canceled_at": ended.isoformat() if ended else None,
                    "ended_at": ended.isoformat() if ended else None,
                })
                # Orders for each billing cycle
                if converted:
                    step = timedelta(days=30 if p["interval"] == "month" else 365)
                    t = paying_from
                    while t < (ended or now):
                        orders.append({
                            "id": f"ord_{sid}_{t.date()}", "product_id": pid, "subscription_id": sid, "customer_id": f"cus_{pid}_{n}",
                            "status": "paid", "billing_reason": "subscription_cycle", "net_amount": p["price"],
                            "refunded_amount": p["price"] if rng.random() < 0.01 else 0,
                            "currency": "usd" if pid.startswith("prod_pulse") else "eur", "product_name": p["name"],
                            "created_at": t.isoformat(),
                        })
                        t += step
            day += timedelta(days=1)
    return DEMO_PRODUCTS, subs, orders
