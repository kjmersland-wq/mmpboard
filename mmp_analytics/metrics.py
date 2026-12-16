"""Subscription metrics, forecasts and anomaly detection.

Pure functions over plain dicts (rows from polar_subscriptions / polar_orders),
so they are easy to test and reuse.
"""

from __future__ import annotations

import math
import statistics
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone

DAYS_PER_MONTH = 365.25 / 12
NEVER_ACTIVE = {"incomplete", "incomplete_expired"}


# ---------------------------------------------------------------------------
# Parsing and money
# ---------------------------------------------------------------------------


def parse_ts(value: str | None) -> datetime | None:
    if not value:
        return None
    v = value.replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(v)
    except ValueError:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


@dataclass
class Money:
    """Converts amounts in cents of any currency into the base currency."""

    base: str
    rates: dict[str, float]  # units per 1 base

    def convert(self, cents: int | float, currency: str) -> float:
        cur = (currency or "").upper()
        amount = float(cents) / 100
        if cur == self.base:
            return amount
        rate = self.rates.get(cur)
        return amount / rate if rate else 0.0


def monthly_cents(sub: dict) -> float:
    """Recurring amount normalised to one month (MRR contribution)."""
    amount = float(sub.get("amount") or 0)
    count = max(1, int(sub.get("recurring_interval_count") or 1))
    interval = (sub.get("recurring_interval") or "month").lower()
    per_month = {"day": DAYS_PER_MONTH, "week": DAYS_PER_MONTH / 7, "month": 1.0, "year": 1 / 12}.get(interval, 1.0)
    return amount * per_month / count


# ---------------------------------------------------------------------------
# Subscription state over time
# ---------------------------------------------------------------------------


def is_paying_at(sub: dict, t: datetime) -> bool:
    """Whether the subscription contributed to MRR at time t (started, out of trial, not ended)."""
    if sub.get("status") in NEVER_ACTIVE:
        return False
    started = parse_ts(sub.get("started_at")) or parse_ts(sub.get("created_at"))
    if not started or started > t:
        return False
    trial_end = parse_ts(sub.get("trial_end"))
    if trial_end and trial_end > t:
        return False
    ended = parse_ts(sub.get("ended_at"))
    if ended and ended <= t:
        return False
    if sub.get("status") in ("canceled", "unpaid") and not ended:
        # Ended without an end date recorded: treat as ended at cancellation.
        canceled = parse_ts(sub.get("canceled_at"))
        if not canceled or canceled <= t:
            return False
    return True


def is_trialing_at(sub: dict, t: datetime) -> bool:
    start = parse_ts(sub.get("trial_start"))
    end = parse_ts(sub.get("trial_end"))
    ended = parse_ts(sub.get("ended_at"))
    return bool(start and end and start <= t < end and not (ended and ended <= t))


def mrr_at(subs: list[dict], t: datetime, money: Money) -> float:
    return sum(money.convert(monthly_cents(s), s.get("currency", "")) for s in subs if is_paying_at(s, t))


def end_of_day(d: date) -> datetime:
    return datetime(d.year, d.month, d.day, 23, 59, 59, tzinfo=timezone.utc)


def month_ends(last: date, count: int) -> list[date]:
    out = []
    y, m = last.year, last.month
    for _ in range(count):
        first_next = date(y + (m == 12), m % 12 + 1, 1)
        out.append(min(first_next - timedelta(days=1), last))
        y, m = (y, m - 1) if m > 1 else (y - 1, 12)
    return list(reversed(out))


# ---------------------------------------------------------------------------
# Statistics helpers
# ---------------------------------------------------------------------------


def linear_fit(ys: list[float]) -> tuple[float, float]:
    """Least squares line through (0, y0), (1, y1), ... Returns (slope, intercept)."""
    n = len(ys)
    if n < 2:
        return 0.0, (ys[0] if ys else 0.0)
    xs = range(n)
    mx = (n - 1) / 2
    my = sum(ys) / n
    sxx = sum((x - mx) ** 2 for x in xs)
    sxy = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    slope = sxy / sxx if sxx else 0.0
    return slope, my - slope * mx


def weekly_growth(values: list[float]) -> float | None:
    """Average growth per week, from a log-linear fit of daily values (in percent)."""
    if len(values) < 14 or sum(values) == 0:
        return None
    slope, _ = linear_fit([math.log1p(v) for v in values])
    return (math.exp(slope * 7) - 1) * 100


def anomalies(series: list[tuple[str, float]], threshold: float = 3.5) -> list[dict]:
    """Days that stand out, using the robust z-score (median and MAD), so one spike
    doesn't hide another. Weekday effects are removed first."""
    if len(series) < 14:
        return []
    by_weekday: dict[int, list[float]] = {}
    for day, v in series:
        by_weekday.setdefault(date.fromisoformat(day).weekday(), []).append(v)
    weekday_median = {k: statistics.median(v) for k, v in by_weekday.items()}
    overall = statistics.median([v for _, v in series]) or 1
    adjusted = [(day, v - weekday_median[date.fromisoformat(day).weekday()] + overall) for day, v in series]

    values = [v for _, v in adjusted]
    med = statistics.median(values)
    mad = statistics.median([abs(v - med) for v in values])
    if mad == 0:
        return []
    out = []
    for (day, v), (_, raw) in zip(adjusted, series):
        z = 0.6745 * (v - med) / mad
        if abs(z) >= threshold:
            out.append({"day": day, "value": raw, "expected": round(med), "z": round(z, 1)})
    return sorted(out, key=lambda a: -abs(a["z"]))[:3]


# ---------------------------------------------------------------------------
# Main computation
# ---------------------------------------------------------------------------


def compute(
    subs: list[dict],
    orders: list[dict],
    products: dict[str, dict],
    start: date,
    end: date,
    money: Money,
    traffic: list[dict] | None = None,
    now: datetime | None = None,
) -> dict:
    now = now or datetime.now(timezone.utc)
    t_end = min(end_of_day(end), now)
    t_start = datetime(start.year, start.month, start.day, tzinfo=timezone.utc)
    days = (end - start).days + 1
    prev_end = t_start - timedelta(seconds=1)
    prev_start = t_start - timedelta(days=days)

    def in_range(ts: str | None, a: datetime, b: datetime) -> bool:
        d = parse_ts(ts)
        return bool(d and a <= d <= b)

    paying_end = [s for s in subs if is_paying_at(s, t_end)]
    paying_start = [s for s in subs if is_paying_at(s, t_start)]
    mrr = sum(money.convert(monthly_cents(s), s["currency"]) for s in paying_end)
    mrr_prev = mrr_at(subs, prev_end, money)

    churned = [s for s in subs if in_range(s.get("ended_at"), t_start, t_end) and is_paying_at(s, parse_ts(s["ended_at"]) - timedelta(seconds=1))]
    churned_prev = [s for s in subs if in_range(s.get("ended_at"), prev_start, prev_end)]
    new = [s for s in subs if s.get("status") not in NEVER_ACTIVE and in_range(s.get("started_at"), t_start, t_end)]
    churn_rate = len(churned) / len(paying_start) * 100 if paying_start else None
    monthly_churn = (churn_rate / 100) * (DAYS_PER_MONTH / days) if churn_rate is not None else None
    churned_mrr = sum(money.convert(monthly_cents(s), s["currency"]) for s in churned)
    new_mrr = sum(money.convert(monthly_cents(s), s["currency"]) for s in new if is_paying_at(s, t_end))

    trialing = [s for s in subs if s.get("status") == "trialing" or is_trialing_at(s, now)]
    trials_ending_soon = [s for s in trialing if (te := parse_ts(s.get("trial_end"))) and now <= te <= now + timedelta(days=7)]
    finished_trials = [s for s in subs if (te := parse_ts(s.get("trial_end"))) and now - timedelta(days=90) <= te <= now]
    converted = [s for s in finished_trials if is_paying_at(s, min(now, parse_ts(s["trial_end"]) + timedelta(days=1)))]
    trial_conversion = len(converted) / len(finished_trials) * 100 if finished_trials else None

    failed = [s for s in subs if s.get("status") in ("past_due", "unpaid")]
    failed_mrr = sum(money.convert(monthly_cents(s), s["currency"]) for s in failed)
    canceling = [s for s in paying_end if s.get("cancel_at_period_end") and not s.get("ended_at")]

    arpu = mrr / len(paying_end) if paying_end else 0.0
    ltv = arpu / monthly_churn if monthly_churn else None

    period_orders = [o for o in orders if in_range(o.get("created_at"), t_start, t_end) and o.get("status") in ("paid", "partially_refunded", "refunded")]
    gross = sum(money.convert(o["net_amount"], o["currency"]) for o in period_orders)
    refunds = sum(money.convert(o["refunded_amount"], o["currency"]) for o in period_orders)

    # MRR per day in the period, and per month for the last 12 months.
    step = max(1, days // 90)
    daily = []
    d = start
    while d <= end and end_of_day(d) <= now + timedelta(days=1):
        daily.append({"day": d.isoformat(), "mrr": round(mrr_at(subs, min(end_of_day(d), now), money), 2)})
        d += timedelta(days=step)
    monthly = [{"month": m.isoformat()[:7], "mrr": round(mrr_at(subs, min(end_of_day(m), now), money), 2)} for m in month_ends(min(end, now.date()), 12)]
    first_nonzero = next((i for i, m in enumerate(monthly) if m["mrr"] > 0), len(monthly))
    monthly = monthly[first_nonzero:] or monthly[-1:]

    # Forecast: linear trend over the last 6 months, 3 months ahead.
    history = [m["mrr"] for m in monthly[-6:]]
    forecast = []
    if len(history) >= 3:
        slope, intercept = linear_fit(history)
        y, mth = int(monthly[-1]["month"][:4]), int(monthly[-1]["month"][5:])
        for i in range(1, 4):
            mth += 1
            if mth > 12:
                y, mth = y + 1, 1
            forecast.append({"month": f"{y}-{mth:02d}", "mrr": round(max(0.0, intercept + slope * (len(history) - 1 + i)), 2)})

    # Plans
    plans: dict[str, dict] = {}
    for s in paying_end:
        name = (products.get(s.get("product_id")) or {}).get("name") or "Ukjent produkt"
        p = plans.setdefault(name, {"plan": name, "subscribers": 0, "mrr": 0.0})
        p["subscribers"] += 1
        p["mrr"] += money.convert(monthly_cents(s), s["currency"])

    # Traffic based signals
    traffic = traffic or []
    pageviews = [(t["day"], float(t.get("pageviews") or 0)) for t in traffic]
    visitors_total = sum(float(t.get("visitors") or 0) for t in traffic)
    growth = weekly_growth([v for _, v in pageviews])
    spikes = anomalies(pageviews)
    conversion = len(new) / visitors_total * 100 if visitors_total else None

    result = {
        "currency": money.base,
        "period": {"from": start.isoformat(), "to": end.isoformat(), "days": days},
        "subscriptions": {
            "mrr": round(mrr, 2),
            "mrr_previous": round(mrr_prev, 2),
            "arr": round(mrr * 12, 2),
            "active": len(paying_end),
            "active_at_start": len(paying_start),
            "new": len(new),
            "new_mrr": round(new_mrr, 2),
            "churned": len(churned),
            "churned_previous": len(churned_prev),
            "churned_mrr": round(churned_mrr, 2),
            "churn_rate": round(churn_rate, 2) if churn_rate is not None else None,
            "monthly_churn_rate": round(monthly_churn * 100, 2) if monthly_churn is not None else None,
            "canceling": len(canceling),
            "trialing": len(trialing),
            "trials_ending_soon": len(trials_ending_soon),
            "trial_conversion": round(trial_conversion, 1) if trial_conversion is not None else None,
            "failed_payments": len(failed),
            "failed_mrr": round(failed_mrr, 2),
            "arpu": round(arpu, 2),
            "ltv": round(ltv, 2) if ltv is not None else None,
        },
        "orders": {"count": len(period_orders), "gross": round(gross, 2), "refunds": round(refunds, 2), "net": round(gross - refunds, 2)},
        "mrr_daily": daily,
        "mrr_monthly": monthly,
        "mrr_forecast": forecast,
        "plans": sorted(({**p, "mrr": round(p["mrr"], 2)} for p in plans.values()), key=lambda p: -p["mrr"]),
        "traffic": {
            "weekly_growth": round(growth, 1) if growth is not None else None,
            "anomalies": spikes,
            "visitor_to_subscriber": round(conversion, 3) if conversion is not None else None,
        },
    }
    result["insights"] = insights(result)
    return result


# ---------------------------------------------------------------------------
# Insights (Norwegian text for the dashboard)
# ---------------------------------------------------------------------------


def _pct(v: float) -> str:
    return f"{v:.1f}".replace(".", ",") + " %"


def _money(v: float, cur: str) -> str:
    whole = f"{round(v):,}".replace(",", " ")
    return f"{whole} {'kr' if cur == 'NOK' else '€' if cur == 'EUR' else '$' if cur == 'USD' else cur}"


def _day(iso: str) -> str:
    months = ["jan.", "feb.", "mars", "apr.", "mai", "juni", "juli", "aug.", "sep.", "okt.", "nov.", "des."]
    d = date.fromisoformat(iso)
    return f"{d.day}. {months[d.month - 1]}"


def insights(r: dict) -> list[dict]:
    s, t, cur = r["subscriptions"], r["traffic"], r["currency"]
    out: list[dict] = []

    if s["failed_payments"]:
        out.append({"level": "critical", "title": "Mislykkede betalinger",
                    "text": f"{s['failed_payments']} abonnement{'er' if s['failed_payments'] != 1 else ''} har betaling som har feilet ({_money(s['failed_mrr'], cur)} i MRR). Polar prøver igjen automatisk, men det kan lønne seg å kontakte kundene."})
    if s["monthly_churn_rate"] is not None and s["monthly_churn_rate"] >= 5:
        out.append({"level": "warning", "title": "Høy churn",
                    "text": f"Omregnet til en måned slutter {_pct(s['monthly_churn_rate'])} av abonnentene. Under 3–5 % regnes som bra for små SaaS-produkter."})
    if s["trials_ending_soon"]:
        conv = f" Til nå har {_pct(s['trial_conversion'])} av prøveperiodene blitt betalende." if s["trial_conversion"] is not None else ""
        out.append({"level": "info", "title": "Prøveperioder som snart går ut",
                    "text": f"{s['trials_ending_soon']} prøveperiode{'r' if s['trials_ending_soon'] != 1 else ''} slutter de neste 7 dagene.{conv}"})
    if s["canceling"]:
        out.append({"level": "warning", "title": "Varslede oppsigelser",
                    "text": f"{s['canceling']} abonnent{'er' if s['canceling'] != 1 else ''} har sagt opp og slutter ved neste fornyelse."})
    if r["mrr_forecast"]:
        f = r["mrr_forecast"][-1]
        change = f["mrr"] - s["mrr"]
        direction = "øke til" if change > 0 else "falle til" if change < 0 else "holde seg på"
        out.append({"level": "good" if change >= 0 else "warning", "title": "Prognose for MRR",
                    "text": f"Med samme utvikling som de siste månedene vil MRR {direction} omtrent {_money(f['mrr'], cur)} om tre måneder."})
    if s["ltv"]:
        out.append({"level": "info", "title": "Kundeverdi (LTV)",
                    "text": f"En gjennomsnittlig abonnent betaler {_money(s['arpu'], cur)} per måned og er verdt omtrent {_money(s['ltv'], cur)} totalt med dagens churn."})
    if t["weekly_growth"] is not None and abs(t["weekly_growth"]) >= 2:
        up = t["weekly_growth"] > 0
        out.append({"level": "good" if up else "warning", "title": "Trafikken " + ("vokser" if up else "faller"),
                    "text": f"Sidevisningene {'øker' if up else 'synker'} med omtrent {_pct(abs(t['weekly_growth']))} per uke i perioden."})
    for a in t["anomalies"][:2]:
        high = a["value"] > a["expected"]
        out.append({"level": "info", "title": f"Uvanlig {'mye' if high else 'lite'} trafikk {_day(a['day'])}",
                    "text": f"{round(a['value']):,} sidevisninger mot normalt rundt {a['expected']:,}. ".replace(",", " ") + ("Sjekk om noe ble delt eller omtalt den dagen." if high else "Sjekk om sporingen eller nettstedet var nede.")})
    if t["visitor_to_subscriber"] is not None and s["new"]:
        out.append({"level": "info", "title": "Konvertering",
                    "text": f"{_pct(t['visitor_to_subscriber'])} av de unike besøkende ble nye abonnenter i perioden ({s['new']} nye)."})
    order = {"critical": 0, "warning": 1, "good": 2, "info": 3}
    return sorted(out, key=lambda i: order[i["level"]])
