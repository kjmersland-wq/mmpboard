import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeftIcon, EyeIcon, FileDownIcon, MousePointerClickIcon, RepeatIcon, UsersIcon, WalletIcon } from "lucide-react"
import { CategoryBarChart } from "@/components/charts/bar-chart"
import { BarList } from "@/components/charts/bar-list"
import { TrendChart } from "@/components/charts/line-chart"
import { KpiCard } from "@/components/dashboard/kpi-card"
import { Panel } from "@/components/dashboard/panel"
import { DashboardSkeleton, KpiSkeleton, PanelSkeleton } from "@/components/dashboard/skeletons"
import { MrrKpi, SubscriptionsAsync } from "@/components/dashboard/subscriptions"
import { PageHeader } from "@/components/layout/page-header"
import { PeriodPicker } from "@/components/period-picker"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { seriesVar } from "@/lib/colors"
import { db, getSiteDetail, today } from "@/lib/data"
import { formatMoney, formatSecondary, type MoneyDisplay } from "@/lib/money"
import { formatCurrency, formatDay, formatNumber } from "@/lib/format"
import { getSubscriptionAnalytics } from "@/lib/python"
import { resolvePeriod, type SearchParams } from "@/lib/period"

export default function AppPage({ params, searchParams }: PageProps<"/apper/[siteId]">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <AppDetail params={params} searchParams={searchParams} />
    </Suspense>
  )
}

function SourceLabel({ source }: { source: string }) {
  if (source === "Direct") return <span className="text-muted-foreground">Direkte / ukjent</span>
  if (!source.includes(".")) return <span>{source}</span>
  return (
    <span className="flex items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`https://icons.duckduckgo.com/ip3/${source}.ico`} alt="" className="size-4 rounded-sm" loading="lazy" />
      {source}
    </span>
  )
}

async function AppDetail({ params, searchParams }: { params: Promise<{ siteId: string }>; searchParams: Promise<SearchParams> }) {
  const [{ siteId }, sp] = await Promise.all([params, searchParams])
  const site = await db().getSite(siteId)
  if (!site) notFound()

  const period = resolvePeriod(sp, await today())
  const d = await getSiteDetail(site, period)
  const analytics = getSubscriptionAnalytics({ siteId: site.id, period, fx: d.fx, traffic: d.traffic })
  const { kpis } = d
  const color = seriesVar(site.color)
  const m = d.money
  const money = (v: number) => formatMoney(v, m)
  const second = (v: number) => formatSecondary(v, m)
  const currency = { kind: "currency", currency: m.base, secondary: m.secondary && m.secondaryRate ? { currency: m.secondary, rate: m.secondaryRate } : null } as const
  const reportHref = `/api/reports/traffic?site=${site.id}&from=${period.from}&to=${period.to}`

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
            <ArrowLeftIcon className="size-3.5" /> Oversikt
          </Link>
        }
        title={
          <span className="flex items-center gap-3">
            <span className="size-2.5 rounded-full" style={{ background: color }} />
            {site.name}
          </span>
        }
        description={`${site.domain ? `${site.domain} · ` : ""}${period.label}`}
        actions={
          <>
            <Button variant="outline" size="sm" className="h-9" asChild>
              <a href={reportHref}>
                <FileDownIcon /> PDF
              </a>
            </Button>
            <Suspense>
              <PeriodPicker />
            </Suspense>
          </>
        }
      />

      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
          <KpiCard label="Sidevisninger" icon={<EyeIcon />} value={formatNumber(kpis.pageviews.value)} current={kpis.pageviews.value} previous={kpis.pageviews.previous} />
          <KpiCard label="Unike besøkende" icon={<UsersIcon />} value={formatNumber(kpis.visitors.value)} current={kpis.visitors.value} previous={kpis.visitors.previous} />
          <KpiCard label="Klikk" icon={<MousePointerClickIcon />} value={formatNumber(kpis.clicks.value)} current={kpis.clicks.value} previous={kpis.clicks.previous} />
          <KpiCard label="Inntekter" icon={<WalletIcon />} value={money(kpis.revenue.value)} secondary={second(kpis.revenue.value)} current={kpis.revenue.value} previous={kpis.revenue.previous} />
          <Suspense fallback={<KpiSkeleton />}>
            <MrrKpi analytics={analytics} fallback={kpis.mrr} manual={d.mrrManual} money={m} icon={<RepeatIcon />} />
          </Suspense>
        </div>

        <Panel title="Trafikk" description="Sidevisninger og unike besøkende per dag">
          <TrendChart
            data={d.traffic}
            series={[
              { key: "pageviews", name: "Sidevisninger", color: "var(--series-1)" },
              { key: "visitors", name: "Unike besøkende", color: "var(--series-2)" },
            ]}
            height={300}
          />
        </Panel>

        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Mest besøkte sider" description="Sidene med flest visninger">
            <BarList
              rows={d.pages.map((p) => ({ key: p.path, label: <span className="font-mono text-[13px]">{p.path}</span>, value: p.pageviews, secondary: p.visitors }))}
              valueLabel="Visninger"
              secondaryLabel="Besøkende"
              color="var(--series-1)"
            />
          </Panel>
          <Panel title="Kilder" description="Hvor de besøkende kommer fra">
            <BarList
              rows={d.sources.map((s) => ({ key: s.source, label: <SourceLabel source={s.source} />, value: s.pageviews, secondary: s.visitors }))}
              valueLabel="Visninger"
              secondaryLabel="Besøkende"
              color="var(--series-3)"
            />
          </Panel>
        </div>

        <Suspense fallback={<PanelSkeleton height={220} />}>
          <SubscriptionsAsync analytics={analytics} money={m} scope="app" />
        </Suspense>

        <div className="grid gap-6 lg:grid-cols-5">
          <Panel title="Inntekter" description={`Akkumulert, i ${m.base} · ${d.fxNote}`} className="lg:col-span-3">
            <TrendChart
              data={d.revenueByDay}
              series={[
                { key: "total", name: "Totalt", color: "var(--series-1)" },
                { key: "subscription", name: "Abonnementer", color: "var(--series-3)" },
              ]}
              format={currency}
              height={260}
            />
          </Panel>
          <Panel title="Fordeling" description="Abonnementer og engangskjøp" className="lg:col-span-2">
            <RevenueSplit subscription={d.split.subscription} oneTime={d.split.oneTime} money={m} />
            <div className="mt-6 border-t pt-4">
              <div className="mb-2 text-xs font-medium text-muted-foreground">Per plan</div>
              {d.plans.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">Ingen inntekter i denne perioden.</p>
              ) : (
                <ul className="space-y-2.5">
                  {d.plans.map((p) => (
                    <li key={p.plan} className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2">
                        {p.plan}
                        <span className="text-xs text-muted-foreground">×{p.count}</span>
                      </span>
                      <span className="tabular font-medium">{money(p.subscription + p.oneTime)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Panel>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {d.plans.length > 0 && (
            <Panel title="Inntekter per plan" description={`${m.base}, fordelt på type`}>
              <CategoryBarChart
                data={d.plans}
                categoryKey="plan"
                series={[
                  { key: "subscription", name: "Abonnement", color: "var(--series-1)" },
                  { key: "oneTime", name: "Engangskjøp", color: "var(--series-2)" },
                ]}
                format={currency}
                height={240}
              />
            </Panel>
          )}
          <Panel title="Klikk og hendelser" description="De vanligste handlingene"> 
            <BarList
              rows={d.events.map((e) => ({
                key: `${e.type}:${e.name}`,
                label: (
                  <span className="flex items-center gap-2">
                    <Badge variant="secondary" className="h-5 px-1.5 text-[10px] font-medium uppercase">{e.type === "click" ? "klikk" : "hendelse"}</Badge>
                    <span className="truncate">{e.name}</span>
                  </span>
                ),
                value: e.total,
              }))}
              valueLabel="Antall"
              color="var(--series-7)"
              empty="Ingen klikk eller hendelser i denne perioden."
            />
          </Panel>
        </div>

        <Panel
          title="Siste inntektsposter"
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/inntekter?site=${site.id}`}>Administrer</Link>
            </Button>
          }
        >
          {d.recentRevenue.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Ingen poster i denne perioden.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dato</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Beløp</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.recentRevenue.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-muted-foreground">{formatDay(r.date, "long")}</TableCell>
                    <TableCell>
                      <span className="flex items-center gap-2">
                        {r.planName ?? "—"}
                        {r.source === "polar" && <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">Polar</Badge>}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-normal">{r.type === "subscription" ? "Abonnement" : "Engangskjøp"}</Badge>
                    </TableCell>
                    <TableCell className="tabular text-right font-medium">{formatCurrency(r.amount, r.currency)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      </div>
    </>
  )
}

function RevenueSplit({ subscription, oneTime, money }: { subscription: number; oneTime: number; money: MoneyDisplay }) {
  const total = subscription + oneTime
  const subPct = total ? (subscription / total) * 100 : 0
  const items = [
    { label: "Abonnementer", value: subscription, pct: subPct, color: "var(--series-1)" },
    { label: "Engangskjøp", value: oneTime, pct: total ? 100 - subPct : 0, color: "var(--series-2)" },
  ]
  return (
    <div>
      <div className="text-2xl font-semibold tracking-tight">{formatMoney(total, money)}</div>
      {formatSecondary(total, money) && <div className="tabular mt-1 text-xs text-muted-foreground">({formatSecondary(total, money)})</div>}
      <div className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted">
        {total > 0 && items.map((i) => <div key={i.label} style={{ width: `${i.pct}%`, background: i.color }} className="first:rounded-l-full last:rounded-r-full" />)}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4">
        {items.map((i) => (
          <div key={i.label}>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="size-2 rounded-full" style={{ background: i.color }} />
              {i.label}
            </div>
            <div className="tabular mt-1 text-sm font-medium">
              {formatMoney(i.value, money)} <span className="font-normal text-muted-foreground">· {i.pct.toFixed(0)}&nbsp;%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
