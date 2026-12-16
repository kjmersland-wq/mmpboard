import "server-only"
import { io } from "next/cache"
import { env, isSupabaseConfigured } from "@/lib/env"
import { describeFx, getFx, moneyDisplay, toBase, type Fx } from "@/lib/fx"
import { eachDay, previousPeriod, type Period } from "@/lib/period"
import { addDays, format, parseISO, subMonths } from "date-fns"
import { createDemoSource } from "./demo-source"
import { createSupabaseSource } from "./supabase-source"
import type { DataSource, Range, RevenueEntry, Site } from "./types"

export * from "./types"

/**
 * Every call waits for request time first, so pages are never prerendered
 * with database data at build time (and a bad config can't break the build).
 */
function requestTime(source: DataSource): DataSource {
  const wrapped = {} as Record<string, unknown>
  for (const key of Object.keys(source) as (keyof DataSource)[]) {
    const fn = source[key] as (...args: unknown[]) => Promise<unknown>
    wrapped[key] = async (...args: unknown[]) => {
      await io()
      return fn(...args)
    }
  }
  return wrapped as unknown as DataSource
}

let source: DataSource | null = null
export function db(): DataSource {
  source ??= requestTime(isSupabaseConfigured ? createSupabaseSource() : createDemoSource())
  return source
}

export const isDemoMode = !isSupabaseConfigured
export { supabaseConfigProblem } from "@/lib/env"
export const baseCurrency = env.baseCurrency

// ---------------------------------------------------------------------------
// Time ranges
// ---------------------------------------------------------------------------

/** Offset (ms) of a time zone from UTC at a given instant. */
function tzOffset(at: number, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(at))
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value)
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"))
  return asUtc - at
}

/** UTC instant at which the given calendar day starts in the app time zone. */
function dayStart(day: string, tz = env.timezone) {
  const guess = Date.parse(`${day}T00:00:00Z`)
  const first = guess - tzOffset(guess, tz)
  return new Date(guess - tzOffset(first, tz)).toISOString()
}

export function toRange(p: Pick<Period, "from" | "to">): Range {
  const nextDay = format(addDays(parseISO(p.to), 1), "yyyy-MM-dd")
  return { from: dayStart(p.from), to: dayStart(nextDay), fromDay: p.from, toDay: p.to }
}

/** Today's date in the app time zone. */
export async function today() {
  await io()
  return new Date(Date.now() + tzOffset(Date.now(), env.timezone))
}

// ---------------------------------------------------------------------------
// Revenue helpers (everything is converted to the base currency)
// ---------------------------------------------------------------------------

function inBase(e: RevenueEntry, fx: Fx) {
  return toBase(e.amount, e.currency, fx) ?? 0
}

/** Total in the base currency. Entries in currencies without a known rate are listed in `skipped`. */
export function sumRevenue(entries: RevenueEntry[], fx: Fx) {
  let total = 0
  const skipped = new Set<string>()
  for (const e of entries) {
    const v = toBase(e.amount, e.currency, fx)
    if (v === null) skipped.add(e.currency)
    else total += v
  }
  return { total, skipped: [...skipped] }
}

/**
 * MRR = subscription revenue dated within one billing month up to and
 * including `day`, i.e. (day - 1 month, day]. Works whether you log one entry
 * per plan per month or one per customer payment.
 */
function mrrAt(entries: RevenueEntry[], day: string, fx: Fx, siteId?: string, source?: RevenueEntry["source"]) {
  const start = format(subMonths(parseISO(day), 1), "yyyy-MM-dd")
  return entries
    .filter((e) => e.type === "subscription" && e.date > start && e.date <= day && (!siteId || e.siteId === siteId) && (!source || e.source === source))
    .reduce((a, e) => a + inBase(e, fx), 0)
}

function inPeriod(e: RevenueEntry, p: Pick<Period, "from" | "to">) {
  return e.date >= p.from && e.date <= p.to
}

/** Running total per day, for a smooth "revenue over time" line. */
function cumulativeRevenue(entries: RevenueEntry[], days: string[], fx: Fx) {
  const byDay = new Map<string, { subscription: number; oneTime: number }>()
  for (const e of entries) {
    const d = byDay.get(e.date) ?? { subscription: 0, oneTime: 0 }
    if (e.type === "subscription") d.subscription += inBase(e, fx)
    else d.oneTime += inBase(e, fx)
    byDay.set(e.date, d)
  }
  let sub = 0
  let one = 0
  return days.map((day) => {
    const d = byDay.get(day)
    sub += d?.subscription ?? 0
    one += d?.oneTime ?? 0
    return { day, subscription: sub, oneTime: one, total: sub + one, daily: (d?.subscription ?? 0) + (d?.oneTime ?? 0) }
  })
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

export async function getOverview(period: Period) {
  const data = db()
  const prev = previousPeriod(period)
  const range = toRange(period)
  const prevRange = toRange(prev)
  const mrrFrom = format(subMonths(parseISO(prev.to), 1), "yyyy-MM-dd")

  const [fx, sites, totals, prevTotals, daily, visitors, prevVisitors, revenue] = await Promise.all([
    getFx(),
    data.listSites(),
    data.trafficTotals(range),
    data.trafficTotals(prevRange),
    data.trafficDaily(range),
    data.uniqueVisitors(range),
    data.uniqueVisitors(prevRange),
    data.listRevenue({ fromDay: prev.from < mrrFrom ? prev.from : mrrFrom, toDay: period.to }),
  ])

  const sum = (rows: { pageviews: number; clicks: number }[]) =>
    rows.reduce((a, r) => ({ pageviews: a.pageviews + r.pageviews, clicks: a.clicks + r.clicks }), { pageviews: 0, clicks: 0 })

  const cur = sum(totals)
  const before = sum(prevTotals)
  const periodRevenue = revenue.filter((e) => inPeriod(e, period))
  const prevRevenue = revenue.filter((e) => inPeriod(e, prev))
  const days = eachDay(period)

  // Traffic chart: pageviews per app per day
  const trafficByDay = days.map((day) => {
    const row: Record<string, number | string> = { day }
    for (const s of sites) row[s.id] = 0
    return row
  })
  const dayIndex = new Map(days.map((d, i) => [d, i]))
  for (const r of daily) {
    const i = dayIndex.get(r.day)
    if (i !== undefined) trafficByDay[i][r.siteId] = r.pageviews
  }

  const appCards = sites.map((site) => {
    const t = totals.find((x) => x.siteId === site.id)
    const pt = prevTotals.find((x) => x.siteId === site.id)
    const siteRevenue = sumRevenue(periodRevenue.filter((e) => e.siteId === site.id), fx).total
    return {
      site,
      pageviews: t?.pageviews ?? 0,
      prevPageviews: pt?.pageviews ?? 0,
      visitors: t?.visitors ?? 0,
      clicks: t?.clicks ?? 0,
      revenue: siteRevenue,
      mrr: mrrAt(revenue, period.to, fx, site.id),
      spark: trafficByDay.map((d) => ({ day: d.day as string, value: Number(d[site.id] ?? 0) })),
    }
  })

  const totalByDay = new Map<string, { pageviews: number; visitors: number }>()
  for (const r of daily) {
    const t = totalByDay.get(r.day) ?? { pageviews: 0, visitors: 0 }
    t.pageviews += r.pageviews
    t.visitors += r.visitors
    totalByDay.set(r.day, t)
  }

  const cur$ = sumRevenue(periodRevenue, fx)
  return {
    sites,
    fx,
    money: moneyDisplay(fx),
    fxNote: describeFx(fx),
    skippedCurrencies: cur$.skipped,
    kpis: {
      pageviews: { value: cur.pageviews, previous: before.pageviews },
      visitors: { value: visitors, previous: prevVisitors },
      clicks: { value: cur.clicks, previous: before.clicks },
      revenue: { value: cur$.total, previous: sumRevenue(prevRevenue, fx).total },
      mrr: { value: mrrAt(revenue, period.to, fx), previous: mrrAt(revenue, prev.to, fx) },
    },
    /** MRR from manually entered revenue only, added to the Polar MRR computed in Python. */
    mrrManual: { value: mrrAt(revenue, period.to, fx, undefined, "manual"), previous: mrrAt(revenue, prev.to, fx, undefined, "manual") },
    trafficTotals: days.map((day) => ({ day, pageviews: totalByDay.get(day)?.pageviews ?? 0, visitors: totalByDay.get(day)?.visitors ?? 0 })),
    trafficByDay,
    revenueByDay: cumulativeRevenue(periodRevenue, days, fx),
    revenueBySite: sites
      .map((s) => ({ siteId: s.id, name: s.name, color: s.color, value: sumRevenue(periodRevenue.filter((e) => e.siteId === s.id), fx).total }))
      .sort((a, b) => b.value - a.value),
    appCards,
  }
}

export type Overview = Awaited<ReturnType<typeof getOverview>>

// ---------------------------------------------------------------------------
// Per-app detail
// ---------------------------------------------------------------------------

export async function getSiteDetail(site: Site, period: Period) {
  const data = db()
  const prev = previousPeriod(period)
  const range = toRange(period)
  const prevRange = toRange(prev)
  const mrrFrom = format(subMonths(parseISO(prev.to), 1), "yyyy-MM-dd")

  const [fx, daily, [totals], [prevTotals], pages, sources, events, revenue] = await Promise.all([
    getFx(),
    data.trafficDaily(range, site.id),
    data.trafficTotals(range, site.id),
    data.trafficTotals(prevRange, site.id),
    data.topPages(site.id, range, 10),
    data.topSources(site.id, range, 10),
    data.topEvents(site.id, range, 8),
    data.listRevenue({ siteId: site.id, fromDay: prev.from < mrrFrom ? prev.from : mrrFrom, toDay: period.to }),
  ])

  const days = eachDay(period)
  const byDay = new Map(daily.map((d) => [d.day, d]))
  const traffic = days.map((day) => ({
    day,
    pageviews: byDay.get(day)?.pageviews ?? 0,
    visitors: byDay.get(day)?.visitors ?? 0,
    clicks: byDay.get(day)?.clicks ?? 0,
  }))

  const periodRevenue = revenue.filter((e) => inPeriod(e, period))
  const prevRevenue = revenue.filter((e) => inPeriod(e, prev))

  // Revenue by plan (base currency)
  const plans = new Map<string, { plan: string; subscription: number; oneTime: number; count: number }>()
  for (const e of periodRevenue) {
    const key = e.planName || (e.type === "subscription" ? "Abonnement" : "Engangskjøp")
    const p = plans.get(key) ?? { plan: key, subscription: 0, oneTime: 0, count: 0 }
    if (e.type === "subscription") p.subscription += inBase(e, fx)
    else p.oneTime += inBase(e, fx)
    p.count++
    plans.set(key, p)
  }

  const split = periodRevenue.reduce(
    (a, e) => {
      if (e.type === "subscription") a.subscription += inBase(e, fx)
      else a.oneTime += inBase(e, fx)
      return a
    },
    { subscription: 0, oneTime: 0 },
  )

  return {
    site,
    fx,
    money: moneyDisplay(fx),
    fxNote: describeFx(fx),
    kpis: {
      pageviews: { value: totals?.pageviews ?? 0, previous: prevTotals?.pageviews ?? 0 },
      visitors: { value: totals?.visitors ?? 0, previous: prevTotals?.visitors ?? 0 },
      clicks: { value: totals?.clicks ?? 0, previous: prevTotals?.clicks ?? 0 },
      revenue: { value: sumRevenue(periodRevenue, fx).total, previous: sumRevenue(prevRevenue, fx).total },
      mrr: { value: mrrAt(revenue, period.to, fx), previous: mrrAt(revenue, prev.to, fx) },
    },
    mrrManual: { value: mrrAt(revenue, period.to, fx, undefined, "manual"), previous: mrrAt(revenue, prev.to, fx, undefined, "manual") },
    traffic,
    pages,
    sources,
    events,
    revenueByDay: cumulativeRevenue(periodRevenue, days, fx),
    plans: [...plans.values()].sort((a, b) => b.subscription + b.oneTime - (a.subscription + a.oneTime)),
    split,
    recentRevenue: periodRevenue.slice(0, 8),
  }
}

export type SiteDetail = Awaited<ReturnType<typeof getSiteDetail>>
