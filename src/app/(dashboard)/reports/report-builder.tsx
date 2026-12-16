"use client"

import { useMemo, useState } from "react"
import { format, subDays, subMonths } from "date-fns"
import { BarChart3Icon, CalendarRangeIcon, DownloadIcon, ExternalLinkIcon, WalletIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"

type ReportType = "traffic" | "revenue" | "monthly"

const TYPES: { key: ReportType; title: string; description: string; icon: React.ReactNode }[] = [
  { key: "traffic", title: "Traffic report", description: "Pageviews, unique visitors, clicks, top pages and sources.", icon: <BarChart3Icon /> },
  { key: "revenue", title: "Revenue report", description: "Revenue, MRR, subscription mix, by app and by plan.", icon: <WalletIcon /> },
  { key: "monthly", title: "Combined monthly", description: "Traffic and revenue for one calendar month.", icon: <CalendarRangeIcon /> },
]

const RANGES = [
  { key: "7", label: "Last 7 days" },
  { key: "30", label: "Last 30 days" },
  { key: "90", label: "Last 90 days" },
  { key: "custom", label: "Custom range" },
]

export function ReportBuilder({ sites }: { sites: { id: string; name: string }[] }) {
  const now = new Date()
  const [type, setType] = useState<ReportType>("monthly")
  const [site, setSite] = useState("all")
  const [range, setRange] = useState("30")
  const [from, setFrom] = useState(format(subDays(now, 29), "yyyy-MM-dd"))
  const [to, setTo] = useState(format(now, "yyyy-MM-dd"))
  const [month, setMonth] = useState(format(subMonths(now, 1), "yyyy-MM"))

  const months = useMemo(
    () => Array.from({ length: 18 }, (_, i) => subMonths(now, i)).map((d) => ({ value: format(d, "yyyy-MM"), label: format(d, "MMMM yyyy") })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const href = useMemo(() => {
    const q = new URLSearchParams()
    if (site !== "all") q.set("site", site)
    if (type === "monthly") q.set("month", month)
    else if (range === "custom") {
      q.set("from", from)
      q.set("to", to)
    } else {
      q.set("from", format(subDays(now, Number(range) - 1), "yyyy-MM-dd"))
      q.set("to", format(now, "yyyy-MM-dd"))
    }
    return `/api/reports/${type}?${q.toString()}`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, site, range, from, to, month])

  const invalid = type !== "monthly" && range === "custom" && (!from || !to || from > to)

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        {TYPES.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setType(t.key)}
            aria-pressed={type === t.key}
            className={cn(
              "rounded-xl border bg-card p-5 text-left shadow-xs transition-colors hover:border-foreground/20",
              type === t.key && "border-foreground/40 ring-1 ring-foreground/10",
            )}
          >
            <div className={cn("grid size-9 place-items-center rounded-lg bg-muted text-muted-foreground [&_svg]:size-4", type === t.key && "bg-foreground text-background")}>
              {t.icon}
            </div>
            <div className="mt-4 text-sm font-semibold">{t.title}</div>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t.description}</p>
          </button>
        ))}
      </div>

      <div className="rounded-xl border bg-card p-5 shadow-xs">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Apps</Label>
            <Select value={site} onValueChange={setSite}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All apps</SelectItem>
                {sites.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {type === "monthly" ? (
            <div className="space-y-1.5">
              <Label className="text-xs">Month</Label>
              <Select value={month} onValueChange={setMonth}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {months.map((m) => (
                    <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label className="text-xs">Period</Label>
                <Select value={range} onValueChange={setRange}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {RANGES.map((r) => (
                      <SelectItem key={r.key} value={r.key}>{r.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {range === "custom" && (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-xs">From</Label>
                    <Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">To</Label>
                    <Input type="date" value={to} min={from} max={format(now, "yyyy-MM-dd")} onChange={(e) => setTo(e.target.value)} />
                  </div>
                </>
              )}
            </>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t pt-5">
          <Button variant="ghost" asChild disabled={invalid}>
            <a href={`${href}&inline=1`} target="_blank" rel="noreferrer">
              <ExternalLinkIcon /> Preview
            </a>
          </Button>
          <Button asChild disabled={invalid}>
            <a href={href}>
              <DownloadIcon /> Download PDF
            </a>
          </Button>
        </div>
      </div>
    </div>
  )
}
