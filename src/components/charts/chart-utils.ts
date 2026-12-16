import { formatCurrency, formatDay, formatNumber } from "@/lib/format"

export type ValueFormat =
  | { kind: "number" }
  | { kind: "currency"; currency: string; secondary?: { currency: string; rate: number } | null }

export function formatValue(v: number, fmt: ValueFormat, compact = false) {
  if (fmt.kind !== "currency") return formatNumber(v, { compact })
  const main = formatCurrency(v, fmt.currency, { compact })
  return fmt.secondary ? `${main} (${formatCurrency(v * fmt.secondary.rate, fmt.secondary.currency, { compact })})` : main
}

export function formatAxisValue(v: number, fmt: ValueFormat) {
  const abs = Math.abs(v)
  const short = abs >= 1_000_000 ? `${+(v / 1_000_000).toFixed(1)}M` : abs >= 1_000 ? `${+(v / 1_000).toFixed(1)}k` : `${Math.round(v)}`
  if (fmt.kind === "currency") {
    const symbol = formatCurrency(0, fmt.currency).replace(/[\d.,\s]/g, "")
    return `${symbol}${short}`
  }
  return short
}

export const tickDay = (d: string) => formatDay(d)

export const axisProps = {
  tickLine: false,
  axisLine: false,
  tick: { fill: "var(--chart-ink)", fontSize: 11 },
} as const
