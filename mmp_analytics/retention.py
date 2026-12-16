"""Deletes tracked events (visits, clicks, custom events) older than the retention period."""

from __future__ import annotations

from datetime import datetime, timezone

from . import config, supabase

# Sites using MMP Board promise this in their privacy policy (EuRoadMap: 25 months).
EVENT_RETENTION_MONTHS = 25


def cutoff(now: datetime, months: int = EVENT_RETENTION_MONTHS) -> datetime:
    """The same day and time `months` calendar months earlier (clamped to the month's last day)."""
    total = now.year * 12 + (now.month - 1) - months
    year, month = divmod(total, 12)
    month += 1
    next_first = datetime(year + (month == 12), month % 12 + 1, 1, tzinfo=now.tzinfo)
    last_day = (next_first - datetime(year, month, 1, tzinfo=now.tzinfo)).days
    return now.replace(year=year, month=month, day=min(now.day, last_day))


def prune_events(now: datetime | None = None) -> dict:
    if not config.supabase_configured():
        return {"ok": False, "error": "Supabase er ikke koblet til."}
    before = cutoff(now or datetime.now(timezone.utc))
    try:
        supabase.delete("events", {"created_at": f"lt.{before.isoformat()}"})
    except supabase.SupabaseError as e:
        return {"ok": False, "error": str(e)}
    return {"ok": True, "deleted_before": before.isoformat(), "months": EVENT_RETENTION_MONTHS}
