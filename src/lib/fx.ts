import "server-only"
import { cacheLife } from "next/cache"
import { env } from "@/lib/env"
import type { MoneyDisplay } from "@/lib/money"

/**
 * Exchange rates for converting revenue entries into the base currency.
 * Source: the European Central Bank reference rates via the free Frankfurter API
 * (no key, updated every working day). FX_RATES overrides individual rates, and
 * approximate built-in rates are used if the API can't be reached.
 */

export interface Fx {
  base: string
  /** Units of each currency per 1 base unit. */
  rates: Record<string, number>
  date: string | null
  source: "ecb" | "fixed" | "approximate"
}

// Approximate EUR rates, used only when live rates are unavailable.
const APPROX_EUR: Record<string, number> = {
  EUR: 1, USD: 1.08, NOK: 11.7, SEK: 11.3, DKK: 7.46, GBP: 0.85, CHF: 0.94, CAD: 1.5, AUD: 1.65, PLN: 4.3, JPY: 165,
}

function rebase(eurRates: Record<string, number>, base: string) {
  const b = eurRates[base]
  if (!b) return null
  return Object.fromEntries(Object.entries(eurRates).map(([c, r]) => [c, r / b]))
}

function parseFixed(spec: string) {
  const out: Record<string, number> = {}
  for (const part of spec.split(/[,;\s]+/)) {
    const [code, value] = part.split("=")
    const n = Number(value)
    if (/^[A-Za-z]{3}$/.test(code ?? "") && n > 0) out[code.toUpperCase()] = n
  }
  return out
}

async function fetchEcbRates(base: string): Promise<{ rates: Record<string, number>; date: string } | null> {
  "use cache"
  cacheLife("hours")
  try {
    const res = await fetch(`https://api.frankfurter.dev/v1/latest?base=${base}`, { signal: AbortSignal.timeout(4000) })
    if (!res.ok) return null
    const json = (await res.json()) as { rates?: Record<string, number>; date?: string }
    if (!json.rates) return null
    return { rates: { ...json.rates, [base]: 1 }, date: json.date ?? null } as { rates: Record<string, number>; date: string }
  } catch {
    return null
  }
}

export async function getFx(): Promise<Fx> {
  const base = env.baseCurrency
  const fixed = parseFixed(env.fxRates)
  const live = await fetchEcbRates(base)
  const approx = rebase(APPROX_EUR, base) ?? { [base]: 1 }
  const rates = { ...approx, ...(live?.rates ?? {}), ...fixed, [base]: 1 }
  return {
    base,
    rates,
    date: live?.date ?? null,
    source: Object.keys(fixed).length ? "fixed" : live ? "ecb" : "approximate",
  }
}

/** Amount in the base currency, or null if the currency has no known rate. */
export function toBase(amount: number, currency: string, fx: Fx) {
  if (currency === fx.base) return amount
  const r = fx.rates[currency]
  return r ? amount / r : null
}

export function moneyDisplay(fx: Fx): MoneyDisplay {
  const secondary = env.secondaryCurrency && env.secondaryCurrency !== fx.base ? env.secondaryCurrency : null
  return { base: fx.base, secondary, secondaryRate: secondary ? (fx.rates[secondary] ?? null) : null }
}

export function describeFx(fx: Fx) {
  const m = moneyDisplay(fx)
  const pair = m.secondary && m.secondaryRate ? `1 ${fx.base} = ${m.secondaryRate.toFixed(2).replace(".", ",")} ${m.secondary}` : null
  const src =
    fx.source === "ecb"
      ? `ECB-kurs${fx.date ? ` ${fx.date.split("-").reverse().join(".")}` : ""}`
      : fx.source === "fixed"
        ? "fast kurs (FX_RATES)"
        : "omtrentlig kurs"
  return pair ? `${pair}, ${src}` : src
}
