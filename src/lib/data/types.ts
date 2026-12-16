export type EventType = "pageview" | "click" | "custom"
export type RevenueType = "subscription" | "one_time"

export interface Site {
  id: string
  name: string
  domain: string | null
  siteKey: string
  color: number
  createdAt: string
}

export interface DailyTraffic {
  siteId: string
  day: string // yyyy-MM-dd
  pageviews: number
  visitors: number
  clicks: number
  customEvents: number
}

export interface TrafficTotals {
  siteId: string
  pageviews: number
  visitors: number
  clicks: number
  customEvents: number
}

export interface PageRow {
  path: string
  pageviews: number
  visitors: number
}

export interface SourceRow {
  source: string
  pageviews: number
  visitors: number
}

export interface EventRow {
  type: EventType
  name: string
  total: number
}

export interface RevenueEntry {
  id: string
  siteId: string
  amount: number
  currency: string
  type: RevenueType
  planName: string | null
  date: string // yyyy-MM-dd
  createdAt: string
  /** "manual" = added in the app, "polar" = a paid order synced from Polar */
  source: "manual" | "polar"
}

export interface PolarProduct {
  id: string
  name: string
  isRecurring: boolean
  isArchived: boolean
  siteId: string | null
}

export interface SyncState {
  ok: boolean
  at?: string
  error?: string
  counts?: { products: number; subscriptions: number; orders: number }
}

export interface NewRevenueEntry {
  siteId: string
  amount: number
  currency: string
  type: RevenueType
  planName: string | null
  date: string
}

export interface NewEvent {
  siteId: string
  siteKey: string
  type: EventType
  name: string | null
  path: string
  referrer: string | null
  referrerHost: string | null
  visitorId: string | null
  metadata: Record<string, unknown> | null
  createdAt?: string
}

/** Time range in UTC instants: [from, to) */
export interface Range {
  from: string
  to: string
  /** Inclusive day strings, used for date columns */
  fromDay: string
  toDay: string
}

/** Everything the app needs from storage. Implemented by Supabase and by the demo store. */
export interface DataSource {
  listSites(): Promise<Site[]>
  getSite(id: string): Promise<Site | null>
  getSiteByKey(siteKey: string): Promise<Site | null>
  createSite(input: { name: string; domain: string | null }): Promise<Site>
  deleteSite(id: string): Promise<void>

  trafficDaily(range: Range, siteId?: string): Promise<DailyTraffic[]>
  trafficTotals(range: Range, siteId?: string): Promise<TrafficTotals[]>
  uniqueVisitors(range: Range): Promise<number>
  topPages(siteId: string, range: Range, limit?: number): Promise<PageRow[]>
  topSources(siteId: string, range: Range, limit?: number): Promise<SourceRow[]>
  topEvents(siteId: string, range: Range, limit?: number): Promise<EventRow[]>

  insertEvent(event: NewEvent): Promise<void>

  listRevenue(opts: { fromDay?: string; toDay?: string; siteId?: string; limit?: number }): Promise<RevenueEntry[]>
  createRevenue(entry: NewRevenueEntry): Promise<RevenueEntry>
  deleteRevenue(id: string): Promise<void>

  listPolarProducts(): Promise<PolarProduct[]>
  setPolarProductSite(productId: string, siteId: string | null): Promise<void>
  getSyncState(key: string): Promise<SyncState | null>
}
