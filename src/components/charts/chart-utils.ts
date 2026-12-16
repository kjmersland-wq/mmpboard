import { formatCurrency, formatDay, formatNumber, LOCALE } from "@/lib/format"

export type ValueFormat =
  | { kind: "number" }
  | { kind: "currency"; currency: string; secondary?: { currency: string; rate: number } | null }

export function formatValue(v: number, fmt: ValueFormat, compact = false) {
  if (fmt.kind !== "currency") return formatNumber(v, { compact })
  const main = formatCurrency(v, fmt.currency, { compact })
  return fmt.secondary ? `${main} (${formatCurrency(v * fmt.secondary.rate, fmt.secondary.currency, { compact })})` : main
}

export function formatAxisValue(v: number, fmt: ValueFormat) {
  return new Intl.NumberFormat(LOCALE, {
    notation: "compact",
    maximumFractionDigits: 1,
    ...(fmt.kind === "currency" ? { style: "currency", currency: fmt.currency } : {}),
  }).format(v)
}

export const tickDay = (d: string) => formatDay(d)

export const axisProps = {
  tickLine: false,
  axisLine: false,
  tick: { fill: "var(--chart-ink)", fontSize: 11 },
} as const
