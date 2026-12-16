"use client"

import { useState, useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { format, parseISO, subDays } from "date-fns"
import type { DateRange } from "react-day-picker"
import { nb } from "react-day-picker/locale"
import { CalendarIcon, Loader2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { formatDate } from "@/lib/format"
import { cn } from "@/lib/utils"

const PRESETS = [
  { key: "7d", label: "7 d" },
  { key: "30d", label: "30 d" },
  { key: "90d", label: "90 d" },
] as const

export function PeriodPicker() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [pending, startTransition] = useTransition()
  const [open, setOpen] = useState(false)

  const current = params.get("period") ?? "30d"
  const from = params.get("from")
  const to = params.get("to")
  const [range, setRange] = useState<DateRange | undefined>(
    from && to ? { from: parseISO(from), to: parseISO(to) } : { from: subDays(new Date(), 29), to: new Date() },
  )

  function go(query: Record<string, string>) {
    const next = new URLSearchParams(params.toString())
    next.delete("from")
    next.delete("to")
    for (const [k, v] of Object.entries(query)) next.set(k, v)
    startTransition(() => router.push(`${pathname}?${next.toString()}`, { scroll: false }))
  }

  const customLabel =
    current === "custom" && from && to
      ? `${formatDate(parseISO(from), "d. MMM")} – ${formatDate(parseISO(to), "d. MMM yyyy")}`
      : "Egendefinert"

  return (
    <div className="flex items-center gap-2">
      {pending && <Loader2Icon className="size-4 animate-spin text-muted-foreground" aria-label="Laster" />}
      <div className="inline-flex h-9 items-center rounded-lg border bg-card p-0.5 shadow-xs">
        {PRESETS.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => go({ period: p.key })}
            aria-pressed={current === p.key}
            className={cn(
              "h-full rounded-md px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground",
              current === p.key && "bg-accent text-foreground shadow-xs",
            )}
          >
            {p.label}
          </button>
        ))}
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-pressed={current === "custom"}
              className={cn(
                "flex h-full items-center gap-1.5 rounded-md px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground",
                current === "custom" && "bg-accent text-foreground shadow-xs",
              )}
            >
              <CalendarIcon className="size-3.5" />
              {customLabel}
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto p-0">
            <Calendar
              mode="range"
              numberOfMonths={2}
              locale={nb}
              selected={range}
              onSelect={setRange}
              defaultMonth={range?.from ? subDays(range.from, 0) : undefined}
              disabled={{ after: new Date() }}
            />
            <div className="flex items-center justify-between gap-3 border-t p-3">
              <span className="text-xs text-muted-foreground">
                {range?.from && range?.to
                  ? `${formatDate(range.from, "d. MMM yyyy")} – ${formatDate(range.to, "d. MMM yyyy")}`
                  : "Velg start- og sluttdato"}
              </span>
              <Button
                size="sm"
                disabled={!range?.from || !range?.to}
                onClick={() => {
                  if (!range?.from || !range?.to) return
                  setOpen(false)
                  go({ period: "custom", from: format(range.from, "yyyy-MM-dd"), to: format(range.to, "yyyy-MM-dd") })
                }}
              >
                Bruk
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  )
}
