import { addDays, differenceInCalendarDays, format, isValid, parseISO } from "date-fns"
import { capitalize, formatDate } from "@/lib/format"

export type PeriodKey = "7d" | "30d" | "90d" | "custom"

export interface Period {
  key: PeriodKey
  /** Inclusive first day, yyyy-MM-dd */
  from: string
  /** Inclusive last day, yyyy-MM-dd */
  to: string
  days: number
  label: string
}

export const PERIOD_PRESETS: { key: Exclude<PeriodKey, "custom">; label: string; days: number }[] = [
  { key: "7d", label: "7 dager", days: 7 },
  { key: "30d", label: "30 dager", days: 30 },
  { key: "90d", label: "90 dager", days: 90 },
]

const ymd = (d: Date) => format(d, "yyyy-MM-dd")

export type SearchParams = Record<string, string | string[] | undefined>

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v
}

/** Resolve a period from URL search params (?period=7d|30d|90d|custom&from=&to=). */
export function resolvePeriod(params: SearchParams, today = new Date()): Period {
  const key = one(params.period) as PeriodKey | undefined

  if (key === "custom") {
    const from = parseISO(one(params.from) ?? "")
    const to = parseISO(one(params.to) ?? "")
    if (isValid(from) && isValid(to) && from <= to) {
      const days = differenceInCalendarDays(to, from) + 1
      return {
        key: "custom",
        from: ymd(from),
        to: ymd(to),
        days,
        label: `${formatDate(from, "d. MMM yyyy")} – ${formatDate(to, "d. MMM yyyy")}`,
      }
    }
  }

  const preset = PERIOD_PRESETS.find((p) => p.key === key) ?? PERIOD_PRESETS[1]
  const to = today
  const from = addDays(to, -(preset.days - 1))
  return { key: preset.key, from: ymd(from), to: ymd(to), days: preset.days, label: `Siste ${preset.label}` }
}

/** Monthly period for a given yyyy-MM month. */
export function monthPeriod(month: string): Period {
  const start = parseISO(`${month}-01`)
  const next = new Date(start.getFullYear(), start.getMonth() + 1, 1)
  const end = addDays(next, -1)
  return {
    key: "custom",
    from: ymd(start),
    to: ymd(end),
    days: differenceInCalendarDays(end, start) + 1,
    label: capitalize(formatDate(start, "MMMM yyyy")),
  }
}

/** The period of equal length right before the given one. */
export function previousPeriod(p: Period): Period {
  // A full calendar month compares with the calendar month before it.
  const start = parseISO(p.from)
  const end = parseISO(p.to)
  if (start.getDate() === 1 && addDays(end, 1).getDate() === 1 && start.getMonth() === end.getMonth()) {
    const prev = monthPeriod(format(addDays(start, -1), "yyyy-MM"))
    return { ...prev, label: "Forrige måned" }
  }
  const to = addDays(parseISO(p.from), -1)
  const from = addDays(to, -(p.days - 1))
  return { key: "custom", from: ymd(from), to: ymd(to), days: p.days, label: "Forrige periode" }
}

/** Every day in the period, yyyy-MM-dd. */
export function eachDay(p: Period): string[] {
  const start = parseISO(p.from)
  return Array.from({ length: p.days }, (_, i) => ymd(addDays(start, i)))
}

/** Query string for links that keep the current period. */
export function periodQuery(p: Pick<Period, "key" | "from" | "to">) {
  return p.key === "custom" ? `?period=custom&from=${p.from}&to=${p.to}` : `?period=${p.key}`
}
