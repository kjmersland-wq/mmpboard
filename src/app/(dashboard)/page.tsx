import { Suspense } from "react"
import Link from "next/link"
import { EyeIcon, MousePointerClickIcon, RepeatIcon, UsersIcon, WalletIcon } from "lucide-react"
import { CategoryBarChart } from "@/components/charts/bar-chart"
import { TrendChart } from "@/components/charts/line-chart"
import { AppCard } from "@/components/dashboard/app-card"
import { KpiCard } from "@/components/dashboard/kpi-card"
import { Panel } from "@/components/dashboard/panel"
import { DashboardSkeleton } from "@/components/dashboard/skeletons"
import { PageHeader } from "@/components/layout/page-header"
import { PeriodPicker } from "@/components/period-picker"
import { Button } from "@/components/ui/button"
import { seriesVar } from "@/lib/colors"
import { getOverview, today } from "@/lib/data"
import { formatMoney, formatSecondary } from "@/lib/money"
import { formatNumber } from "@/lib/format"
import { periodQuery, resolvePeriod, type SearchParams } from "@/lib/period"

export default function OverviewPage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <PageHeader
        title="Overview"
        description={
          <Suspense fallback="All apps">
            <PeriodLabel searchParams={searchParams} />
          </Suspense>
        }
        actions={
          <Suspense>
            <PeriodPicker />
          </Suspense>
        }
      />
      <Suspense fallback={<DashboardSkeleton />}>
        <OverviewContent searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function PeriodLabel({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const period = resolvePeriod(await searchParams, await today())
  return <>All apps · {period.label}</>
}

async function OverviewContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const period = resolvePeriod(await searchParams, await today())
  const data = await getOverview(period)
  const { kpis } = data
  const m = data.money
  const money = (v: number) => formatMoney(v, m)
  const second = (v: number) => formatSecondary(v, m)
  const currencyFormat = { kind: "currency", currency: m.base, secondary: m.secondary && m.secondaryRate ? { currency: m.secondary, rate: m.secondaryRate } : null } as const
  const query = periodQuery(period)

  if (data.sites.length === 0) {
    return (
      <div className="rounded-xl border border-dashed bg-card px-6 py-16 text-center">
        <h2 className="text-base font-semibold">Add your first app</h2>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">
          Create a site to get its tracking key, then add the snippet to your app. Numbers show up here as soon as events arrive.
        </p>
        <Button asChild className="mt-6">
          <Link href="/sites">Add a site</Link>
        </Button>
      </div>
    )
  }

  const siteSeries = data.sites.map((s) => ({ key: s.id, name: s.name, color: seriesVar(s.color) }))

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        <KpiCard label="Pageviews" icon={<EyeIcon />} value={formatNumber(kpis.pageviews.value)} current={kpis.pageviews.value} previous={kpis.pageviews.previous} />
        <KpiCard label="Unique visitors" icon={<UsersIcon />} value={formatNumber(kpis.visitors.value)} current={kpis.visitors.value} previous={kpis.visitors.previous} />
        <KpiCard label="Clicks" icon={<MousePointerClickIcon />} value={formatNumber(kpis.clicks.value)} current={kpis.clicks.value} previous={kpis.clicks.previous} />
        <KpiCard
          label="Revenue"
          icon={<WalletIcon />}
          value={money(kpis.revenue.value)}
          secondary={second(kpis.revenue.value)}
          current={kpis.revenue.value}
          previous={kpis.revenue.previous}
          hint={data.skippedCurrencies.length ? `No rate for ${data.skippedCurrencies.join(", ")}, not counted` : undefined}
        />
        <KpiCard label="MRR" icon={<RepeatIcon />} value={money(kpis.mrr.value)} secondary={second(kpis.mrr.value)} current={kpis.mrr.value} previous={kpis.mrr.previous} />
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        <Panel title="Traffic" description="Pageviews per day, by app" className="xl:col-span-3">
          <TrendChart data={data.trafficByDay} series={siteSeries} fill={siteSeries.length === 1} />
        </Panel>
        <Panel title="Revenue" description={`Cumulative, in ${m.base} · ${data.fxNote}`} className="xl:col-span-2">
          <TrendChart
            data={data.revenueByDay}
            series={[
              { key: "total", name: "Total", color: "var(--series-1)" },
              { key: "subscription", name: "Subscriptions", color: "var(--series-3)" },
            ]}
            format={currencyFormat}
          />
        </Panel>
      </div>

      <div>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-sm font-semibold">Apps</h2>
          <span className="text-xs text-muted-foreground">{data.sites.length} tracked</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.appCards.map((card) => (
            <AppCard key={card.site.id} card={card} money={m} query={query} />
          ))}
        </div>
      </div>

      {data.sites.length > 1 && (
        <Panel title="Revenue by app" description={`${period.label}, ${m.base}`}>
          <CategoryBarChart
            data={data.revenueBySite.map((r) => ({ name: r.name, value: r.value, color: seriesVar(r.color) }))}
            categoryKey="name"
            series={[{ key: "value", name: "Revenue", color: "var(--series-1)" }]}
            format={currencyFormat}
            height={200}
          />
        </Panel>
      )}
    </div>
  )
}
