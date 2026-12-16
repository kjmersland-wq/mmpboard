import "server-only"
import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { env } from "@/lib/env"
import type {
  DailyTraffic, SyncState, DataSource, EventRow, NewEvent, NewRevenueEntry, PageRow,
  RevenueEntry, Site, SourceRow, TrafficTotals,
} from "./types"

type Row = Record<string, unknown>

const toSite = (r: Row): Site => ({
  id: r.id as string,
  name: r.name as string,
  domain: (r.domain as string | null) ?? null,
  siteKey: r.site_key as string,
  color: Number(r.color ?? 1),
  createdAt: r.created_at as string,
})

const toRevenue = (r: Row): RevenueEntry => ({
  id: r.id as string,
  siteId: r.site_id as string,
  amount: Number(r.amount),
  currency: r.currency as string,
  type: r.type as RevenueEntry["type"],
  planName: (r.plan_name as string | null) ?? null,
  date: r.date as string,
  createdAt: r.created_at as string,
  source: (r.source as RevenueEntry["source"]) ?? "manual",
})

function check<T>(res: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (res.error) throw new Error(`Supabase: ${res.error.message}`)
  return res.data as NonNullable<T>
}

export function createSupabaseSource(): DataSource {
  const db: SupabaseClient = createClient(env.supabaseUrl, env.supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  return {
    async listSites() {
      const rows = check(await db.from("sites").select("*").order("created_at"))
      return (rows as Row[]).map(toSite)
    },
    async getSite(id) {
      const rows = check(await db.from("sites").select("*").eq("id", id).limit(1))
      return (rows as Row[])[0] ? toSite((rows as Row[])[0]) : null
    },
    async getSiteByKey(siteKey) {
      const rows = check(await db.from("sites").select("*").eq("site_key", siteKey).limit(1))
      return (rows as Row[])[0] ? toSite((rows as Row[])[0]) : null
    },
    async createSite({ name, domain }) {
      const { count } = await db.from("sites").select("id", { count: "exact", head: true })
      const color = ((count ?? 0) % 8) + 1
      const row = check(await db.from("sites").insert({ name, domain, color }).select("*").single())
      return toSite(row as Row)
    },
    async deleteSite(id) {
      check(await db.from("sites").delete().eq("id", id))
    },

    async trafficDaily(range, siteId) {
      const rows = check(
        await db.rpc("mmp_traffic_daily", {
          p_from: range.from, p_to: range.to, p_site_id: siteId ?? null, p_tz: env.timezone,
        }),
      ) as Row[]
      return rows.map((r): DailyTraffic => ({
        siteId: r.site_id as string,
        day: r.day as string,
        pageviews: Number(r.pageviews),
        visitors: Number(r.visitors),
        clicks: Number(r.clicks),
        customEvents: Number(r.custom_events),
      }))
    },
    async trafficTotals(range, siteId) {
      const rows = check(
        await db.rpc("mmp_traffic_totals", { p_from: range.from, p_to: range.to, p_site_id: siteId ?? null }),
      ) as Row[]
      return rows.map((r): TrafficTotals => ({
        siteId: r.site_id as string,
        pageviews: Number(r.pageviews),
        visitors: Number(r.visitors),
        clicks: Number(r.clicks),
        customEvents: Number(r.custom_events),
      }))
    },
    async uniqueVisitors(range) {
      return Number(check(await db.rpc("mmp_unique_visitors", { p_from: range.from, p_to: range.to })))
    },
    async topPages(siteId, range, limit = 10) {
      const rows = check(
        await db.rpc("mmp_top_pages", { p_site_id: siteId, p_from: range.from, p_to: range.to, p_limit: limit }),
      ) as Row[]
      return rows.map((r): PageRow => ({ path: r.path as string, pageviews: Number(r.pageviews), visitors: Number(r.visitors) }))
    },
    async topSources(siteId, range, limit = 10) {
      const rows = check(
        await db.rpc("mmp_top_referrers", { p_site_id: siteId, p_from: range.from, p_to: range.to, p_limit: limit }),
      ) as Row[]
      return rows.map((r): SourceRow => ({ source: r.source as string, pageviews: Number(r.pageviews), visitors: Number(r.visitors) }))
    },
    async topEvents(siteId, range, limit = 10) {
      const rows = check(
        await db.rpc("mmp_top_events", { p_site_id: siteId, p_from: range.from, p_to: range.to, p_limit: limit }),
      ) as Row[]
      return rows.map((r): EventRow => ({ type: r.type as EventRow["type"], name: r.name as string, total: Number(r.total) }))
    },

    async insertEvent(e: NewEvent) {
      check(
        await db.from("events").insert({
          site_id: e.siteId,
          site_key: e.siteKey,
          type: e.type,
          name: e.name,
          path: e.path,
          referrer: e.referrer,
          referrer_host: e.referrerHost,
          visitor_id: e.visitorId,
          metadata: e.metadata,
        }),
      )
    },

    async listRevenue({ fromDay, toDay, siteId, limit }) {
      let q = db.from("revenue_all").select("*").order("date", { ascending: false }).order("created_at", { ascending: false })
      if (fromDay) q = q.gte("date", fromDay)
      if (toDay) q = q.lte("date", toDay)
      if (siteId) q = q.eq("site_id", siteId)
      if (limit) q = q.limit(limit)
      return (check(await q) as Row[]).map(toRevenue)
    },
    async createRevenue(entry: NewRevenueEntry) {
      const row = check(
        await db
          .from("revenue")
          .insert({
            site_id: entry.siteId,
            amount: entry.amount,
            currency: entry.currency,
            type: entry.type,
            plan_name: entry.planName,
            date: entry.date,
          })
          .select("*")
          .single(),
      )
      return toRevenue(row as Row)
    },
    async deleteRevenue(id) {
      check(await db.from("revenue").delete().eq("id", id))
    },

    async listPolarProducts() {
      const res = await db.from("polar_products").select("*").order("name")
      // The table is missing until the schema has been applied: treat as "no products".
      if (res.error) return []
      return (res.data as Row[]).map((r) => ({
        id: r.id as string,
        name: r.name as string,
        isRecurring: Boolean(r.is_recurring),
        isArchived: Boolean(r.is_archived),
        siteId: (r.site_id as string | null) ?? null,
      }))
    },
    async setPolarProductSite(productId, siteId) {
      check(await db.from("polar_products").update({ site_id: siteId }).eq("id", productId))
    },
    async getSyncState(key) {
      const res = await db.from("sync_state").select("value").eq("key", key).limit(1)
      if (res.error || !res.data?.[0]) return null
      return (res.data[0] as Row).value as SyncState
    },
  }
}
