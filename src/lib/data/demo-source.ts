import "server-only"
import { addDays, format, parseISO } from "date-fns"
import { env } from "@/lib/env"
import type {
  DailyTraffic, DataSource, PolarProduct, NewRevenueEntry, Range, RevenueEntry, Site, TrafficTotals,
} from "./types"

/**
 * Demo data so the dashboard is explorable before Supabase is connected.
 * Numbers are generated deterministically from the site and the day, so
 * refreshing never changes them. Writes are kept in memory until restart.
 */

const SITES: Site[] = [
  { id: "demo-atlas", name: "Atlas Notes", domain: "atlasnotes.app", siteKey: "mmp_demo_atlas", color: 1, createdAt: "2026-01-04T09:00:00Z" },
  { id: "demo-pulse", name: "Pulse Forms", domain: "pulseforms.io", siteKey: "mmp_demo_pulse", color: 2, createdAt: "2026-02-11T09:00:00Z" },
  { id: "demo-ledger", name: "Ledgerly", domain: "ledgerly.co", siteKey: "mmp_demo_ledger", color: 3, createdAt: "2026-04-20T09:00:00Z" },
]

/** Same products as the Python demo data (mmp_analytics/demo.py). */
const DEMO_POLAR: PolarProduct[] = [
  { id: "prod_atlas_pro", name: "Pro", isRecurring: true, isArchived: false, siteId: "demo-atlas" },
  { id: "prod_atlas_team", name: "Team", isRecurring: true, isArchived: false, siteId: "demo-atlas" },
  { id: "prod_atlas_year", name: "Pro årlig", isRecurring: true, isArchived: false, siteId: "demo-atlas" },
  { id: "prod_pulse_starter", name: "Starter", isRecurring: true, isArchived: false, siteId: "demo-pulse" },
  { id: "prod_pulse_business", name: "Business", isRecurring: true, isArchived: false, siteId: "demo-pulse" },
  { id: "prod_ledger_solo", name: "Solo", isRecurring: true, isArchived: false, siteId: "demo-ledger" },
]

const PROFILE: Record<string, { base: number; growth: number; clickRate: number; pages: [string, number][]; sources: [string, number][]; events: [string, number][] }> = {
  "demo-atlas": {
    base: 1450, growth: 0.0021, clickRate: 0.34,
    pages: [["/", 30], ["/pricing", 14], ["/features", 11], ["/blog/second-brain", 9], ["/templates", 8], ["/login", 7], ["/signup", 6], ["/blog/zettelkasten", 5], ["/changelog", 3], ["/about", 2]],
    sources: [["Direct", 34], ["google.com", 29], ["news.ycombinator.com", 11], ["twitter.com", 8], ["reddit.com", 7], ["producthunt.com", 5], ["bing.com", 3], ["duckduckgo.com", 3]],
    events: [["click:Start free trial", 40], ["custom:signup_completed", 18], ["click:Download app", 15], ["custom:template_used", 12], ["click:Pricing toggle", 9]],
  },
  "demo-pulse": {
    base: 820, growth: 0.0034, clickRate: 0.41,
    pages: [["/", 26], ["/templates", 18], ["/pricing", 13], ["/integrations", 10], ["/f/customer-feedback", 9], ["/docs", 8], ["/signup", 7], ["/blog/nps-guide", 5], ["/login", 3], ["/security", 1]],
    sources: [["google.com", 38], ["Direct", 27], ["linkedin.com", 10], ["g2.com", 9], ["youtube.com", 6], ["bing.com", 5], ["twitter.com", 5]],
    events: [["click:Create form", 44], ["custom:form_published", 21], ["click:Book demo", 11], ["custom:upgrade_clicked", 9], ["click:Integrations tab", 7]],
  },
  "demo-ledger": {
    base: 390, growth: 0.0052, clickRate: 0.29,
    pages: [["/", 33], ["/pricing", 17], ["/invoice-generator", 15], ["/signup", 9], ["/features/expenses", 8], ["/blog/vat-guide", 7], ["/login", 6], ["/help", 5]],
    sources: [["google.com", 46], ["Direct", 24], ["reddit.com", 10], ["indiehackers.com", 8], ["facebook.com", 7], ["bing.com", 5]],
    events: [["click:Generate invoice", 38], ["custom:invoice_sent", 25], ["click:Start trial", 14], ["custom:bank_connected", 8]],
  },
}

const PLANS: Record<string, { plan: string; price: number; subs: number; subsGrowth: number }[]> = {
  "demo-atlas": [{ plan: "Pro", price: 9, subs: 210, subsGrowth: 6 }, { plan: "Team", price: 29, subs: 34, subsGrowth: 1.5 }],
  "demo-pulse": [{ plan: "Starter", price: 15, subs: 96, subsGrowth: 5 }, { plan: "Business", price: 49, subs: 21, subsGrowth: 1.2 }],
  "demo-ledger": [{ plan: "Solo", price: 12, subs: 38, subsGrowth: 4 }],
}

/** Small deterministic hash -> [0, 1) */
function rand(seed: string) {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  h ^= h >>> 13
  h = Math.imul(h, 0x5bd1e995)
  h ^= h >>> 15
  return (h >>> 0) / 4294967296
}

const EPOCH = parseISO("2026-01-01")

function dayStats(site: Site, day: string): DailyTraffic {
  const p = PROFILE[site.id]
  const d = parseISO(day)
  const t = (d.getTime() - EPOCH.getTime()) / 86_400_000
  const weekday = d.getDay()
  const weekly = weekday === 0 || weekday === 6 ? 0.74 : 1 + (weekday === 2 ? 0.08 : 0)
  const noise = 0.82 + rand(`${site.id}:${day}`) * 0.36
  const spike = rand(`${site.id}:spike:${day}`) > 0.97 ? 1.9 : 1
  const pageviews = Math.round(p.base * Math.exp(p.growth * t) * weekly * noise * spike)
  const visitors = Math.round(pageviews * (0.42 + rand(`${site.id}:v:${day}`) * 0.08))
  const clicks = Math.round(pageviews * p.clickRate * (0.9 + rand(`${site.id}:c:${day}`) * 0.2))
  const customEvents = Math.round(visitors * 0.06 * (0.8 + rand(`${site.id}:e:${day}`) * 0.4))
  return { siteId: site.id, day, pageviews, visitors, clicks, customEvents }
}

function daysIn(range: Range) {
  const out: string[] = []
  const today = format(new Date(), "yyyy-MM-dd")
  for (let d = parseISO(range.fromDay); format(d, "yyyy-MM-dd") <= range.toDay; d = addDays(d, 1)) {
    const s = format(d, "yyyy-MM-dd")
    if (s > today) break
    out.push(s)
  }
  return out
}

function seededRevenue(): RevenueEntry[] {
  const entries: RevenueEntry[] = []
  const today = new Date()
  for (const site of SITES) {
    const start = parseISO(site.createdAt.slice(0, 10))
    for (let m = new Date(start.getFullYear(), start.getMonth(), 1); m <= today; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
      const monthIndex = (m.getFullYear() - start.getFullYear()) * 12 + m.getMonth() - start.getMonth()
      const billingDay = format(new Date(m.getFullYear(), m.getMonth(), 1), "yyyy-MM-dd")
      for (const plan of PLANS[site.id]) {
        const subs = Math.round(plan.subs * 0.35 + plan.subsGrowth * monthIndex * 1.6)
        entries.push({
          id: `rev-${site.id}-${plan.plan}-${billingDay}`,
          siteId: site.id,
          amount: subs * plan.price,
          currency: env.baseCurrency,
          type: "subscription",
          planName: plan.plan,
          date: billingDay,
          createdAt: `${billingDay}T08:00:00Z`,
          source: "manual",
        })
      }
      // A few one-time purchases each month
      const n = 2 + Math.floor(rand(`${site.id}:ot:${billingDay}`) * 4)
      for (let i = 0; i < n; i++) {
        const day = Math.min(28, 1 + Math.floor(rand(`${site.id}:otd:${billingDay}:${i}`) * 28))
        const date = format(new Date(m.getFullYear(), m.getMonth(), day), "yyyy-MM-dd")
        if (parseISO(date) > today) continue
        entries.push({
          id: `rev-${site.id}-ot-${date}-${i}`,
          siteId: site.id,
          amount: [49, 79, 99, 149, 199][Math.floor(rand(`${site.id}:ota:${date}:${i}`) * 5)],
          currency: env.baseCurrency,
          type: "one_time",
          planName: ["Livstidstilgang", "Malpakke", "Oppsettstjeneste"][i % 3],
          date,
          createdAt: `${date}T12:00:00Z`,
          source: "manual",
        })
      }
    }
  }
  return entries
}

type DemoState = { sites: Site[]; revenue: RevenueEntry[]; events: number; polar: PolarProduct[] }
const globalForDemo = globalThis as unknown as { __mmpDemo?: DemoState }

function state(): DemoState {
  if (!globalForDemo.__mmpDemo) {
    globalForDemo.__mmpDemo = { sites: [...SITES], revenue: seededRevenue(), events: 0, polar: DEMO_POLAR.map((p) => ({ ...p })) }
  }
  return globalForDemo.__mmpDemo
}

function scaleRows<T extends { pageviews: number; visitors: number }>(
  weights: [string, number][], total: number, make: (key: string, pv: number, v: number) => T, limit: number,
) {
  const sum = weights.reduce((a, [, w]) => a + w, 0)
  return weights.slice(0, limit).map(([key, w]) => {
    const pv = Math.round((total * w) / sum)
    return make(key, pv, Math.round(pv * 0.58))
  })
}

export function createDemoSource(): DataSource {
  const sitesFor = (siteId?: string) => state().sites.filter((s) => PROFILE[s.id] && (!siteId || s.id === siteId))

  const source: DataSource = {
    async listSites() { return state().sites },
    async getSite(id) { return state().sites.find((s) => s.id === id) ?? null },
    async getSiteByKey(key) { return state().sites.find((s) => s.siteKey === key) ?? null },
    async createSite({ name, domain }) {
      const s = state()
      const id = `demo-${crypto.randomUUID().slice(0, 8)}`
      const site: Site = { id, name, domain, siteKey: `mmp_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`, color: (s.sites.length % 8) + 1, createdAt: new Date().toISOString() }
      s.sites.push(site)
      return site
    },
    async deleteSite(id) {
      const s = state()
      s.sites = s.sites.filter((x) => x.id !== id)
      s.revenue = s.revenue.filter((r) => r.siteId !== id)
    },

    async trafficDaily(range, siteId) {
      const days = daysIn(range)
      return sitesFor(siteId).flatMap((site) => days.map((d) => dayStats(site, d)))
    },
    async trafficTotals(range, siteId) {
      const rows = await source.trafficDaily(range, siteId)
      const bySite = new Map<string, TrafficTotals>()
      for (const r of rows) {
        const t = bySite.get(r.siteId) ?? { siteId: r.siteId, pageviews: 0, visitors: 0, clicks: 0, customEvents: 0 }
        t.pageviews += r.pageviews
        t.visitors += r.visitors
        t.clicks += r.clicks
        t.customEvents += r.customEvents
        bySite.set(r.siteId, t)
      }
      // Distinct visitors over a period are fewer than the sum of daily visitors.
      for (const t of bySite.values()) t.visitors = Math.round(t.visitors * 0.74)
      return [...bySite.values()]
    },
    async uniqueVisitors(range) {
      const totals = await source.trafficTotals(range)
      return totals.reduce((a, t) => a + t.visitors, 0)
    },
    async topPages(siteId, range, limit = 10) {
      const p = PROFILE[siteId]
      if (!p) return []
      const [t] = await source.trafficTotals(range, siteId)
      return scaleRows(p.pages, t?.pageviews ?? 0, (path, pageviews, visitors) => ({ path, pageviews, visitors }), limit)
    },
    async topSources(siteId, range, limit = 10) {
      const p = PROFILE[siteId]
      if (!p) return []
      const [t] = await source.trafficTotals(range, siteId)
      return scaleRows(p.sources, t?.pageviews ?? 0, (src, pageviews, visitors) => ({ source: src, pageviews, visitors }), limit)
    },
    async topEvents(siteId, range, limit = 10) {
      const p = PROFILE[siteId]
      if (!p) return []
      const [t] = await source.trafficTotals(range, siteId)
      const total = (t?.clicks ?? 0) * 0.6 + (t?.customEvents ?? 0)
      const sum = p.events.reduce((a, [, w]) => a + w, 0)
      return p.events.slice(0, limit).map(([key, w]) => {
        const [type, name] = key.split(":")
        return { type: type as "click" | "custom", name, total: Math.round((total * w) / sum) }
      })
    },

    async insertEvent() { state().events++ },

    async listRevenue({ fromDay, toDay, siteId, limit }) {
      const rows = state().revenue
        .filter((r) => (!fromDay || r.date >= fromDay) && (!toDay || r.date <= toDay) && (!siteId || r.siteId === siteId))
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      return limit ? rows.slice(0, limit) : rows
    },
    async createRevenue(entry: NewRevenueEntry) {
      const row: RevenueEntry = { ...entry, id: crypto.randomUUID(), createdAt: new Date().toISOString(), source: "manual" }
      state().revenue.push(row)
      return row
    },
    async deleteRevenue(id) {
      const s = state()
      s.revenue = s.revenue.filter((r) => r.id !== id)
    },

    async listPolarProducts() { return state().polar },
    async setPolarProductSite(productId, siteId) {
      const p = state().polar.find((x) => x.id === productId)
      if (p) p.siteId = siteId
    },
    async getSyncState() {
      return { ok: true, at: new Date(Date.now() - 12 * 60_000).toISOString(), counts: { products: DEMO_POLAR.length, subscriptions: 0, orders: 0 } }
    },
  }
  return source
}
