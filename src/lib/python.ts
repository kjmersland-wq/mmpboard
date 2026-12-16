import "server-only"
import { createHmac } from "node:crypto"
import { headers } from "next/headers"
import { after } from "next/server"
import { env } from "@/lib/env"
import type { Fx } from "@/lib/fx"
import type { Period } from "@/lib/period"

/**
 * Client for the Python analytics layer (api/mmp/*.py, Vercel Python functions).
 * Subscription metrics, forecasts and insights are computed there.
 */

export type InsightLevel = "critical" | "warning" | "good" | "info"

export interface SubscriptionAnalytics {
  currency: string
  connected: boolean
  demo: boolean
  polar_configured: boolean
  subscriptions: {
    mrr: number
    mrr_previous: number
    arr: number
    active: number
    active_at_start: number
    new: number
    new_mrr: number
    churned: number
    churned_previous: number
    churned_mrr: number
    churn_rate: number | null
    monthly_churn_rate: number | null
    canceling: number
    trialing: number
    trials_ending_soon: number
    trial_conversion: number | null
    failed_payments: number
    failed_mrr: number
    arpu: number | null
    ltv: number | null
  }
  orders: { count: number; gross: number; refunds: number; net: number }
  mrr_daily: { day: string; mrr: number }[]
  mrr_monthly: { month: string; mrr: number }[]
  mrr_forecast: { month: string; mrr: number }[]
  plans: { plan: string; subscribers: number; mrr: number }[]
  traffic: {
    weekly_growth: number | null
    anomalies: { day: string; pageviews: number; expected: number; z: number }[]
    visitor_to_subscriber: number | null
  }
  insights: { level: InsightLevel; title: string; text: string }[]
}

export type PythonResult<T> = { ok: true; data: T } | { ok: false; error: string }

function internalToken() {
  if (!env.authSecret) return ""
  return createHmac("sha256", env.authSecret).update("mmp-internal").digest("hex")
}

export async function pythonBaseUrl() {
  const configured = (process.env.PY_API_URL ?? "").trim().replace(/\/$/, "")
  if (configured) return configured
  const h = await headers()
  const host = h.get("x-forwarded-host") ?? h.get("host")
  if (!host) return null
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https")
  return `${proto}://${host}`
}

export async function callPython<T>(
  name: "analytics" | "polar_sync",
  body: unknown,
  opts: { timeoutMs?: number; base?: string | null } = {},
): Promise<PythonResult<T>> {
  const timeoutMs = opts.timeoutMs ?? 15000
  const base = opts.base !== undefined ? opts.base : await pythonBaseUrl()
  if (!base) return { ok: false, error: "Fant ikke adressen til Python-funksjonene" }
  const token = internalToken()
  if (!token) return { ok: false, error: "AUTH_SECRET mangler" }

  const h: Record<string, string> = { "Content-Type": "application/json", Authorization: `Bearer ${token}` }
  // Lets the call through Vercel deployment protection on preview deployments.
  if (process.env.VERCEL_AUTOMATION_BYPASS_SECRET) h["x-vercel-protection-bypass"] = process.env.VERCEL_AUTOMATION_BYPASS_SECRET

  try {
    const res = await fetch(`${base}/api/mmp/${name}`, {
      method: "POST",
      headers: h,
      body: JSON.stringify(body ?? {}),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    })
    const text = await res.text()
    let json: unknown = null
    try {
      json = JSON.parse(text)
    } catch {
      return { ok: false, error: `Python-funksjonen svarte ikke med JSON (HTTP ${res.status})` }
    }
    if (!res.ok) {
      const msg = (json as { error?: string } | null)?.error
      return { ok: false, error: msg ? `${msg} (HTTP ${res.status})` : `HTTP ${res.status}` }
    }
    return { ok: true, data: json as T }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return { ok: false, error: `Fikk ikke kontakt med Python-funksjonene: ${msg}` }
  }
}

export function getSubscriptionAnalytics(opts: {
  siteId?: string
  period: Pick<Period, "from" | "to">
  fx: Fx
  traffic: { day: string; pageviews: number; visitors: number }[]
}) {
  return callPython<SubscriptionAnalytics>("analytics", {
    site_id: opts.siteId ?? null,
    from: opts.period.from,
    to: opts.period.to,
    base: opts.fx.base,
    rates: opts.fx.rates,
    traffic: opts.traffic,
  })
}

export interface SyncResult {
  ok: boolean
  error?: string
  at?: string
  counts?: Record<string, number>
}

/** Pass `base` when calling outside a request scope (e.g. inside after()). */
export function runPolarSync(base?: string | null) {
  return callPython<SyncResult>("polar_sync", {}, { timeoutMs: 55000, base })
}

const SYNC_EVERY_MS = 60 * 60 * 1000

/** Runs a Polar sync after the response is sent when the last one is more than an hour old. */
export async function syncInBackgroundIfStale(state: { at?: string } | null) {
  const last = state?.at ? Date.parse(state.at) : 0
  if (Date.now() - last <= SYNC_EVERY_MS) return
  const base = await pythonBaseUrl()
  after(() => runPolarSync(base))
}
