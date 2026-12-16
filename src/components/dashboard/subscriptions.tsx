import Link from "next/link"
import { AlertTriangleIcon, CheckCircle2Icon, InfoIcon, OctagonAlertIcon } from "lucide-react"
import { MrrChart } from "@/components/charts/mrr-chart"
import { Panel } from "@/components/dashboard/panel"
import { Button } from "@/components/ui/button"
import { capitalize, formatDate, formatNumber } from "@/lib/format"
import { KpiCard } from "@/components/dashboard/kpi-card"
import { formatMoney, formatMoneyBoth, formatSecondary, type MoneyDisplay } from "@/lib/money"
import type { InsightLevel, PythonResult, SubscriptionAnalytics } from "@/lib/python"
import { cn } from "@/lib/utils"

const pct = (v: number | null | undefined) => (v === null || v === undefined ? "–" : `${v.toFixed(1).replace(".", ",")} %`)

function monthLabel(month: string) {
  return capitalize(formatDate(new Date(`${month}-01T00:00:00`), "MMM yy")).replace(".", "")
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: React.ReactNode; tone?: "positive" | "negative" | "warning" }) {
  return (
    <div className="min-w-0 rounded-lg border bg-muted/30 px-4 py-3">
      <div className="truncate text-xs text-muted-foreground">{label}</div>
      <div
        className={cn(
          "tabular mt-1 text-lg leading-tight font-semibold",
          tone === "positive" && "text-positive",
          tone === "negative" && "text-negative",
          tone === "warning" && "text-warning",
        )}
      >
        {value}
      </div>
      {sub && <div className="tabular mt-0.5 truncate text-xs text-muted-foreground">{sub}</div>}
    </div>
  )
}

const insightIcon: Record<InsightLevel, React.ReactNode> = {
  critical: <OctagonAlertIcon className="text-negative" />,
  warning: <AlertTriangleIcon className="text-warning" />,
  good: <CheckCircle2Icon className="text-positive" />,
  info: <InfoIcon className="text-muted-foreground" />,
}
const insightLabel: Record<InsightLevel, string> = { critical: "Viktig", warning: "Følg med", good: "Bra", info: "Info" }

export function Insights({ items }: { items: SubscriptionAnalytics["insights"] }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">Ingen funn i denne perioden.</p>
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.title} className="flex gap-3">
          <span className="mt-0.5 shrink-0 [&_svg]:size-4" role="img" aria-label={insightLabel[i.level]}>
            {insightIcon[i.level]}
          </span>
          <div className="min-w-0">
            <div className="text-sm font-medium">{i.title}</div>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{i.text}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Subscription metrics from Polar, computed by the Python analytics layer. */
export function SubscriptionsSection({
  result,
  money,
  scope,
}: {
  result: PythonResult<SubscriptionAnalytics>
  money: MoneyDisplay
  scope: "all" | "app"
}) {
  if (!result.ok) {
    return (
      <Panel title="Abonnementer og innsikt" description="Beregnet i Python fra Polar-data">
        <p className="text-sm text-muted-foreground">
          Beregningene er ikke tilgjengelige akkurat nå. {result.error}
        </p>
      </Panel>
    )
  }

  const a = result.data
  if (!a.connected) {
    return (
      <Panel title="Abonnementer og innsikt" description="Beregnet i Python fra Polar-data">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-sm text-muted-foreground">
            {a.polar_configured
              ? scope === "app"
                ? "Ingen Polar-produkter er koblet til denne appen ennå. Velg app for produktene under Nettsteder og sporing."
                : "Polar er koblet til, men ingen produkter er knyttet til en app ennå. Velg app for produktene under Nettsteder og sporing."
              : "Koble til Polar for å se MRR, churn, prøveperioder, mislykkede betalinger og prognoser regnet ut automatisk."}
          </p>
          <Button asChild variant="outline" size="sm">
            <Link href={a.polar_configured ? "/nettsteder#polar" : "/hjelp#polar"}>{a.polar_configured ? "Koble produkter" : "Slik kobler du til"}</Link>
          </Button>
        </div>
      </Panel>
    )
  }

  const s = a.subscriptions
  const m = (v: number) => formatMoney(v, money)
  const chart = [
    ...a.mrr_monthly.slice(-12).map((r) => ({ label: monthLabel(r.month), mrr: r.mrr })),
    ...a.mrr_forecast.map((r) => ({ label: monthLabel(r.month), forecast: r.mrr })),
  ]
  const format = {
    kind: "currency",
    currency: money.base,
    secondary: money.secondary && money.secondaryRate ? { currency: money.secondary, rate: money.secondaryRate } : null,
  } as const

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-5">
        <Panel
          title="Abonnementer"
          description={`Fra Polar, beregnet i Python${a.demo ? " · eksempeldata" : ""}`}
          className="xl:col-span-3"
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat label="Betalende abonnenter" value={formatNumber(s.active)} sub={`${s.active_at_start >= 0 ? formatNumber(s.active_at_start) : "–"} ved periodestart`} />
            <Stat label="Nye" value={formatNumber(s.new)} sub={`+${m(s.new_mrr)} MRR`} tone={s.new > 0 ? "positive" : undefined} />
            <Stat label="Avsluttet" value={formatNumber(s.churned)} sub={`−${m(s.churned_mrr)} MRR`} tone={s.churned > 0 ? "negative" : undefined} />
            <Stat
              label="Churn per måned"
              value={pct(s.monthly_churn_rate)}
              sub={`${pct(s.churn_rate)} i perioden`}
              tone={s.monthly_churn_rate !== null && s.monthly_churn_rate >= 8 ? "warning" : undefined}
            />
            <Stat label="ARPU (snitt per kunde)" value={s.arpu === null ? "–" : m(s.arpu)} sub="per måned" />
            <Stat label="LTV (kundeverdi)" value={s.ltv === null ? "–" : m(s.ltv)} sub="ARPU ÷ churn" />
            <Stat label="Prøveperioder" value={formatNumber(s.trialing)} sub={`${formatNumber(s.trials_ending_soon)} går ut innen 7 dager`} />
            <Stat label="Konvertering fra prøve" value={pct(s.trial_conversion)} sub="prøve → betalende" />
            <Stat
              label="Mislykkede betalinger"
              value={formatNumber(s.failed_payments)}
              sub={s.failed_payments ? `${m(s.failed_mrr)} MRR i fare` : "Ingen"}
              tone={s.failed_payments ? "negative" : undefined}
            />
          </div>
          <div className="mt-4 grid gap-x-6 gap-y-1 text-xs text-muted-foreground sm:grid-cols-2">
            <div className="flex justify-between gap-2">
              <span>ARR (MRR × 12)</span>
              <span className="tabular text-foreground">{formatMoneyBoth(s.arr, money)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Varslet oppsigelse</span>
              <span className="tabular text-foreground">{formatNumber(s.canceling)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Betalinger i perioden (netto)</span>
              <span className="tabular text-foreground">{formatMoneyBoth(a.orders.net, money)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Refusjoner</span>
              <span className="tabular text-foreground">{m(a.orders.refunds)}</span>
            </div>
          </div>
        </Panel>
        <Panel title="Innsikt" description="Funn og varsler fra beregningene" className="xl:col-span-2">
          <Insights items={a.insights.slice(0, 6)} />
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        <Panel
          title="MRR per måned"
          description={`Siste 12 måneder og 3 måneders prognose (lineær trend), i ${money.base}`}
          className="xl:col-span-3"
        >
          <MrrChart data={chart} format={format} />
        </Panel>
        <Panel title="Planer" description="Betalende abonnenter og MRR per plan" className="xl:col-span-2">
          {a.plans.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ingen aktive planer.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="pb-2 font-medium">Plan</th>
                  <th className="pb-2 text-right font-medium">Abonnenter</th>
                  <th className="pb-2 text-right font-medium">MRR</th>
                </tr>
              </thead>
              <tbody>
                {a.plans.slice(0, 8).map((p) => (
                  <tr key={p.plan} className="border-t">
                    <td className="max-w-0 truncate py-2 pr-2">{p.plan}</td>
                    <td className="tabular py-2 text-right">{formatNumber(p.subscribers)}</td>
                    <td className="tabular py-2 text-right">{m(p.mrr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      </div>
    </div>
  )
}

/**
 * MRR card: when real Polar data is connected, MRR comes from the Python
 * calculation (actual subscriptions) plus MRR from manually entered revenue.
 * Otherwise it falls back to the payment-based estimate.
 */
export async function MrrKpi({
  analytics,
  fallback,
  manual,
  money,
  icon,
}: {
  analytics: Promise<PythonResult<SubscriptionAnalytics>>
  fallback: { value: number; previous: number }
  manual: { value: number; previous: number }
  money: MoneyDisplay
  icon: React.ReactNode
}) {
  const r = await analytics
  const live = r.ok && r.data.connected && !r.data.demo
  const value = live ? r.data.subscriptions.mrr + manual.value : fallback.value
  const previous = live ? r.data.subscriptions.mrr_previous + manual.previous : fallback.previous
  return (
    <KpiCard
      label="MRR (per måned)"
      icon={icon}
      value={formatMoney(value, money)}
      secondary={formatSecondary(value, money)}
      current={value}
      previous={previous}
    />
  )
}

export async function SubscriptionsAsync(props: { analytics: Promise<PythonResult<SubscriptionAnalytics>>; money: MoneyDisplay; scope: "all" | "app" }) {
  return <SubscriptionsSection result={await props.analytics} money={props.money} scope={props.scope} />
}
