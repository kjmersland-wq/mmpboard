import Link from "next/link"
import { ArrowUpRightIcon } from "lucide-react"
import { Sparkline } from "@/components/charts/sparkline"
import { seriesVar } from "@/lib/colors"
import { formatNumber } from "@/lib/format"
import type { Overview } from "@/lib/data"
import { formatMoney, type MoneyDisplay } from "@/lib/money"
import { Delta } from "./kpi-card"

export function AppCard({ card, money, query }: { card: Overview["appCards"][number]; money: MoneyDisplay; query: string }) {
  const color = seriesVar(card.site.color)
  const stats = [
    { label: "Besøkende", value: formatNumber(card.visitors, { compact: true }) },
    { label: "Klikk", value: formatNumber(card.clicks, { compact: true }) },
    { label: "Inntekter", value: formatMoney(card.revenue, money, { compact: true }) },
    { label: "MRR", value: formatMoney(card.mrr, money, { compact: true }) },
  ]
  return (
    <Link
      href={`/apper/${card.site.id}${query}`}
      className="group block rounded-xl border bg-card p-5 shadow-xs transition-colors hover:border-foreground/15"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full" style={{ background: color }} />
            <h3 className="truncate text-sm font-semibold">{card.site.name}</h3>
          </div>
          {card.site.domain && <p className="mt-0.5 truncate pl-4 text-xs text-muted-foreground">{card.site.domain}</p>}
        </div>
        <ArrowUpRightIcon className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
      </div>

      <div className="mt-5 flex items-end justify-between gap-4">
        <div>
          <div className="text-2xl font-semibold tracking-tight">{formatNumber(card.pageviews)}</div>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            Sidevisninger <Delta current={card.pageviews} previous={card.prevPageviews} />
          </div>
        </div>
        <div className="h-12 w-32">
          <Sparkline data={card.spark} color={color} id={card.site.id} />
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-4 gap-2 border-t pt-4">
        {stats.map((s) => (
          <div key={s.label}>
            <dt className="text-[11px] text-muted-foreground">{s.label}</dt>
            <dd className="tabular mt-0.5 text-sm font-medium">{s.value}</dd>
          </div>
        ))}
      </dl>
    </Link>
  )
}
