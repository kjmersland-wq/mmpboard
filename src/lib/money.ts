import { formatCurrency } from "@/lib/format"

/**
 * How amounts are displayed: in the base currency, optionally followed by a
 * second currency in parentheses. Plain data, safe to pass to client components.
 */
export interface MoneyDisplay {
  base: string
  secondary: string | null
  /** Units of the secondary currency per 1 base unit. */
  secondaryRate: number | null
}

export function formatMoney(value: number, m: MoneyDisplay, opts: { compact?: boolean } = {}) {
  return formatCurrency(value, m.base, opts)
}

/** "NOK 94,519", or null when no second currency is shown. */
export function formatSecondary(value: number, m: MoneyDisplay, opts: { compact?: boolean } = {}) {
  if (!m.secondary || !m.secondaryRate || m.secondary === m.base) return null
  return formatCurrency(value * m.secondaryRate, m.secondary, opts)
}

/** "€8,102 (NOK 94,519)" */
export function formatMoneyBoth(value: number, m: MoneyDisplay, opts: { compact?: boolean } = {}) {
  const second = formatSecondary(value, m, opts)
  return second ? `${formatMoney(value, m, opts)} (${second})` : formatMoney(value, m, opts)
}
