import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { PanelSkeleton } from "@/components/dashboard/skeletons"
import { Panel } from "@/components/dashboard/panel"
import { PageHeader } from "@/components/layout/page-header"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { seriesVar } from "@/lib/colors"
import { baseCurrency, db, sumRevenue } from "@/lib/data"
import { describeFx, getFx, moneyDisplay, toBase } from "@/lib/fx"
import { formatMoneyBoth } from "@/lib/money"
import { formatCurrency, formatDay } from "@/lib/format"
import type { SearchParams } from "@/lib/period"
import { cn } from "@/lib/utils"
import { DeleteRevenueButton } from "./delete-button"
import { RevenueForm } from "./revenue-form"

export const metadata: Metadata = { title: "Revenue" }

export default function RevenuePage({ searchParams }: PageProps<"/revenue">) {
  return (
    <>
      <PageHeader title="Revenue" description="Add subscription and one-time payments by hand. They feed revenue, MRR and reports." />
      <Suspense
        fallback={
          <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
            <PanelSkeleton height={380} />
            <PanelSkeleton height={380} />
          </div>
        }
      >
        <RevenueContent searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function RevenueContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams
  const siteFilter = typeof sp.site === "string" ? sp.site : undefined
  const show = Math.min(Math.max(Number(sp.show) || 50, 50), 1000)
  const [sites, fetched, fx] = await Promise.all([db().listSites(), db().listRevenue({ siteId: siteFilter, limit: show + 1 }), getFx()])
  const hasMore = fetched.length > show
  const entries = fetched.slice(0, show)
  const moreHref = `/revenue?${new URLSearchParams({ ...(siteFilter ? { site: siteFilter } : {}), show: String(show + 50) })}`
  const siteById = new Map(sites.map((s) => [s.id, s]))
  const { total } = sumRevenue(entries, fx)
  const m = moneyDisplay(fx)

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[340px_1fr]">
      <Panel title="New entry" className="lg:sticky lg:top-8">
        {sites.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            <Link href="/sites" className="text-foreground underline underline-offset-4">Add a site</Link> first.
          </p>
        ) : (
          <RevenueForm sites={sites.map((s) => ({ id: s.id, name: s.name }))} defaultCurrency={baseCurrency} defaultSiteId={siteFilter} />
        )}
      </Panel>

      <Panel
        title="Entries"
        description={`Latest ${entries.length} entries · ${formatMoneyBoth(total, m)} · ${describeFx(fx)}`}
      >
        <div className="mb-4 flex flex-wrap gap-1.5">
          <FilterChip href="/revenue" active={!siteFilter}>All sites</FilterChip>
          {sites.map((s) => (
            <FilterChip key={s.id} href={`/revenue?site=${s.id}`} active={siteFilter === s.id}>
              <span className="size-1.5 rounded-full" style={{ background: seriesVar(s.color) }} />
              {s.name}
            </FilterChip>
          ))}
        </div>

        {entries.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">No revenue entries yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Site</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((e) => {
                const site = siteById.get(e.siteId)
                return (
                  <TableRow key={e.id} className="group">
                    <TableCell className="tabular text-muted-foreground">{formatDay(e.date, "long")}</TableCell>
                    <TableCell>
                      <span className="flex items-center gap-2">
                        <span className="size-1.5 rounded-full" style={{ background: seriesVar(site?.color ?? 1) }} />
                        {site?.name ?? "Unknown"}
                      </span>
                    </TableCell>
                    <TableCell>{e.planName ?? <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-normal">{e.type === "subscription" ? "Subscription" : "One-time"}</Badge>
                    </TableCell>
                    <TableCell className="tabular text-right">
                      <div className="font-medium">{formatCurrency(e.amount, e.currency)}</div>
                      {e.currency !== m.base && toBase(e.amount, e.currency, fx) !== null && (
                        <div className="text-[11px] text-muted-foreground">≈ {formatCurrency(toBase(e.amount, e.currency, fx)!, m.base)}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <DeleteRevenueButton id={e.id} />
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
        {hasMore && (
          <div className="mt-4 flex justify-center">
            <Link href={moreHref} scroll={false} className="text-xs font-medium text-muted-foreground hover:text-foreground">
              Show more
            </Link>
          </div>
        )}
      </Panel>
    </div>
  )
}

function FilterChip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs text-muted-foreground transition-colors hover:text-foreground",
        active && "border-foreground/20 bg-accent text-foreground",
      )}
    >
      {children}
    </Link>
  )
}
