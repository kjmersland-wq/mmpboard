import { Suspense } from "react"
import Link from "next/link"
import { EyeIcon, MousePointerClickIcon, RepeatIcon, UsersIcon, WalletIcon } from "lucide-react"
import { CategoryBarChart } from "@/components/charts/bar-chart"
import { TrendChart } from "@/components/charts/line-chart"
import { AppCard } from "@/components/dashboard/app-card"
import { KpiCard } from "@/components/dashboard/kpi-card"
import { Panel } from "@/components/dashboard/panel"
import { DashboardSkeleton, KpiSkeleton, PanelSkeleton } from "@/components/dashboard/skeletons"
import { MrrKpi, SubscriptionsAsync } from "@/components/dashboard/subscriptions"
import { PageHeader } from "@/components/layout/page-header"
import { PeriodPicker } from "@/components/period-picker"
import { Button } from "@/components/ui/button"
import { seriesVar } from "@/lib/colors"
import { getOverview, today } from "@/lib/data"
import { formatMoney, formatSecondary } from "@/lib/money"
import { formatNumber } from "@/lib/format"
import { getSubscriptionAnalytics } from "@/lib/python"
import { periodQuery, resolvePeriod, type SearchParams } from "@/lib/period"

export default function OverviewPage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <PageHeader
        title="Oversikt"
        description={
          <Suspense fallback="Alle apper">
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
  return <>Alle apper · {period.label}</>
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
  // Started here, awaited inside Suspense so the rest of the page doesn't wait for Python.
  const analytics = getSubscriptionAnalytics({ period, fx: data.fx, traffic: data.trafficTotals })

  if (data.sites.length === 0) {
    return (
      <div className="rounded-xl border border-dashed bg-card px-6 py-16 text-center">
        <h2 className="text-base font-semibold">Legg til din første app</h2>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">
          Opprett et nettsted for å få sporingsnøkkelen, og legg sporingskoden inn i appen din. Tallene dukker opp her så snart de første hendelsene kommer inn.
        </p>
        <Button asChild className="mt-6">
          <Link href="/nettsteder">Legg til nettsted</Link>
        </Button>
      </div>
    )
  }

  const siteSeries = data.sites.map((s) => ({ key: s.id, name: s.name, color: seriesVar(s.color) }))

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        <KpiCard label="Sidevisninger" icon={<EyeIcon />} value={formatNumber(kpis.pageviews.value)} current={kpis.pageviews.value} previous={kpis.pageviews.previous} />
        <KpiCard label="Unike besøkende" icon={<UsersIcon />} value={formatNumber(kpis.visitors.value)} current={kpis.visitors.value} previous={kpis.visitors.previous} />
        <KpiCard label="Klikk" icon={<MousePointerClickIcon />} value={formatNumber(kpis.clicks.value)} current={kpis.clicks.value} previous={kpis.clicks.previous} />
        <KpiCard
          label="Inntekter"
          icon={<WalletIcon />}
          value={money(kpis.revenue.value)}
          secondary={second(kpis.revenue.value)}
          current={kpis.revenue.value}
          previous={kpis.revenue.previous}
          hint={data.skippedCurrencies.length ? `Mangler kurs for ${data.skippedCurrencies.join(", ")}, ikke tatt med` : undefined}
        />
        <Suspense fallback={<KpiSkeleton />}>
          <MrrKpi analytics={analytics} fallback={kpis.mrr} manual={data.mrrManual} money={m} icon={<RepeatIcon />} />
        </Suspense>
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        <Panel title="Trafikk" description="Sidevisninger per dag, per app" className="xl:col-span-3">
          <TrendChart data={data.trafficByDay} series={siteSeries} fill={siteSeries.length === 1} />
        </Panel>
        <Panel title="Inntekter" description={`Akkumulert, i ${m.base} · ${data.fxNote}`} className="xl:col-span-2">
          <TrendChart
            data={data.revenueByDay}
            series={[
              { key: "total", name: "Totalt", color: "var(--series-1)" },
              { key: "subscription", name: "Abonnementer", color: "var(--series-3)" },
            ]}
            format={currencyFormat}
          />
        </Panel>
      </div>

      <Suspense fallback={<PanelSkeleton height={220} />}>
        <SubscriptionsAsync analytics={analytics} money={m} scope="all" />
      </Suspense>

      <div>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-sm font-semibold">Apper</h2>
          <span className="text-xs text-muted-foreground">{data.sites.length} spores</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.appCards.map((card) => (
            <AppCard key={card.site.id} card={card} money={m} query={query} />
          ))}
        </div>
      </div>

      {data.sites.length > 1 && (
        <Panel title="Inntekter per app" description={`${period.label}, ${m.base}`}>
          <CategoryBarChart
            data={data.revenueBySite.map((r) => ({ name: r.name, value: r.value, color: seriesVar(r.color) }))}
            categoryKey="name"
            series={[{ key: "value", name: "Inntekter", color: "var(--series-1)" }]}
            format={currencyFormat}
            height={200}
          />
        </Panel>
      )}
    </div>
  )
}
