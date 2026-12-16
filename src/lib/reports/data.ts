import "server-only"
import { baseCurrency, db, getOverview, getSiteDetail, isDemoMode, today, type Site } from "@/lib/data"
import { monthPeriod, resolvePeriod, type Period } from "@/lib/period"
import { format } from "date-fns"

export type ReportType = "traffic" | "revenue" | "monthly"

export const REPORT_TYPES: Record<ReportType, { title: string; description: string }> = {
  traffic: { title: "Traffic report", description: "Pageviews, unique visitors, clicks, top pages and sources." },
  revenue: { title: "Revenue report", description: "Revenue, MRR, subscription mix and revenue by app and plan." },
  monthly: { title: "Combined monthly report", description: "Traffic and revenue for one calendar month, side by side." },
}

export interface ReportInput {
  type: ReportType
  siteId?: string
  from?: string
  to?: string
  month?: string // yyyy-MM, for monthly reports
}

/** Gather everything a PDF report needs into one plain object. */
export async function buildReport(input: ReportInput) {
  const period: Period =
    input.type === "monthly"
      ? monthPeriod(input.month && /^\d{4}-\d{2}$/.test(input.month) ? input.month : format(await today(), "yyyy-MM"))
      : input.from && input.to
        ? resolvePeriod({ period: "custom", from: input.from, to: input.to }, await today())
        : resolvePeriod({ period: "30d" }, await today())

  const site: Site | null = input.siteId ? await db().getSite(input.siteId) : null
  const overview = await getOverview(period)
  const sites = site ? [site] : overview.sites
  const details = await Promise.all(sites.map((s) => getSiteDetail(s, period)))

  const scope = site ? site.name : "All apps"

  // Combined daily traffic across the selected sites
  const traffic = details[0]?.traffic.map((d, i) => ({
    day: d.day,
    pageviews: details.reduce((a, x) => a + x.traffic[i].pageviews, 0),
    visitors: details.reduce((a, x) => a + x.traffic[i].visitors, 0),
    clicks: details.reduce((a, x) => a + x.traffic[i].clicks, 0),
  })) ?? []

  const kpis = site ? details[0].kpis : overview.kpis

  return {
    type: input.type,
    title: REPORT_TYPES[input.type].title,
    scope,
    period,
    currency: baseCurrency,
    money: overview.money,
    fxNote: overview.fxNote,
    generatedAt: new Date(),
    demo: isDemoMode,
    kpis,
    traffic,
    revenueByDay: site ? details[0].revenueByDay : overview.revenueByDay,
    perSite: details.map((d) => ({
      name: d.site.name,
      color: d.site.color,
      pageviews: d.kpis.pageviews.value,
      prevPageviews: d.kpis.pageviews.previous,
      visitors: d.kpis.visitors.value,
      clicks: d.kpis.clicks.value,
      revenue: d.kpis.revenue.value,
      prevRevenue: d.kpis.revenue.previous,
      mrr: d.kpis.mrr.value,
      subscription: d.split.subscription,
      oneTime: d.split.oneTime,
      pages: d.pages.slice(0, site ? 10 : 5),
      sources: d.sources.slice(0, site ? 10 : 5),
      plans: d.plans,
    })),
    split: details.reduce(
      (a, d) => ({ subscription: a.subscription + d.split.subscription, oneTime: a.oneTime + d.split.oneTime }),
      { subscription: 0, oneTime: 0 },
    ),
  }
}

export type ReportData = Awaited<ReturnType<typeof buildReport>>
