const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 })
const integer = new Intl.NumberFormat("en-US")

export function formatNumber(value: number, opts: { compact?: boolean } = {}) {
  if (opts.compact && Math.abs(value) >= 10_000) return compact.format(value)
  return integer.format(Math.round(value))
}

export function formatCurrency(value: number, currency: string, opts: { compact?: boolean } = {}) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    notation: opts.compact && Math.abs(value) >= 10_000 ? "compact" : "standard",
    // Whole units for large amounts keeps headline numbers calm; cents below 1,000.
    maximumFractionDigits: opts.compact ? 1 : Math.abs(value) >= 1_000 ? 0 : 2,
    minimumFractionDigits: opts.compact || Math.abs(value) >= 1_000 ? 0 : undefined,
  }).format(value)
}

export function formatPercent(value: number) {
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}%`
}

/** Percent change from previous to current. Null when there is no baseline. */
export function percentChange(current: number, previous: number): number | null {
  if (!previous) return current ? null : 0
  return ((current - previous) / previous) * 100
}

export function formatDay(day: string, style: "short" | "long" = "short") {
  const d = new Date(`${day}T00:00:00Z`)
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: style === "long" ? "numeric" : undefined,
    timeZone: "UTC",
  })
}
