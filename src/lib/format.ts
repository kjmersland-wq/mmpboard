import { format as dfFormat } from "date-fns"
import { nb } from "date-fns/locale"

/** All numbers, amounts and dates are shown the Norwegian way. */
export const LOCALE = "nb-NO"

const compact = new Intl.NumberFormat(LOCALE, { notation: "compact", maximumFractionDigits: 1 })
const integer = new Intl.NumberFormat(LOCALE)

export function formatNumber(value: number, opts: { compact?: boolean } = {}) {
  if (opts.compact && Math.abs(value) >= 10_000) return compact.format(value)
  return integer.format(Math.round(value))
}

export function formatCurrency(value: number, currency: string, opts: { compact?: boolean } = {}) {
  return new Intl.NumberFormat(LOCALE, {
    style: "currency",
    currency,
    notation: opts.compact && Math.abs(value) >= 10_000 ? "compact" : "standard",
    // Hele beløp over 1 000 holder nøkkeltallene rolige; øre under det.
    maximumFractionDigits: opts.compact ? 1 : Math.abs(value) >= 1_000 ? 0 : 2,
    minimumFractionDigits: opts.compact || Math.abs(value) >= 1_000 ? 0 : undefined,
  }).format(value)
}

export function formatPercent(value: number) {
  return `${value > 0 ? "+" : ""}${value.toFixed(1).replace(".", ",")}\u00a0%`
}

/** Percent change from previous to current. Null when there is no baseline. */
export function percentChange(current: number, previous: number): number | null {
  if (!previous) return current ? null : 0
  return ((current - previous) / previous) * 100
}

/** "16. des." or "16. des. 2026" */
export function formatDay(day: string, style: "short" | "long" = "short") {
  return formatDate(new Date(`${day}T00:00:00`), style === "long" ? "d. MMM yyyy" : "d. MMM")
}

/** date-fns format with Norwegian month and day names. */
export function formatDate(date: Date, pattern: string) {
  return dfFormat(date, pattern, { locale: nb })
}

/** "desember 2026" -> "Desember 2026" */
export function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}
