import "server-only"
import { createHmac } from "node:crypto"

/**
 * Environment configuration.
 *
 * Supabase settings are read under several names so the app works both with
 * variables you add by hand and with the ones the Vercel Supabase integration
 * creates (SUPABASE_URL / NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY,
 * SUPABASE_PROJECT_REF, optionally behind a custom prefix such as STORAGE_).
 */

function clean(raw: string | undefined) {
  return (raw ?? "").trim().replace(/^["']|["']$/g, "")
}

/** Values of every variable whose name is `name` or ends with `_${name}` (custom prefixes). */
function candidates(...names: string[]) {
  const out: { name: string; value: string }[] = []
  for (const name of names) {
    const exact = clean(process.env[name])
    if (exact) out.push({ name, value: exact })
  }
  for (const name of names) {
    for (const [key, raw] of Object.entries(process.env)) {
      if (key !== name && key.endsWith(`_${name}`) && clean(raw)) out.push({ name: key, value: clean(raw) })
    }
  }
  return out
}

/** Accepts the project URL with or without a path (e.g. ".../rest/v1/") and returns its origin. */
function toOrigin(value: string) {
  try {
    const u = new URL(value)
    return u.protocol === "https:" || u.protocol === "http:" ? u.origin : null
  } catch {
    return null
  }
}

const urlCandidates = candidates("SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL")
const projectRef = candidates("SUPABASE_PROJECT_REF")[0]?.value

/** Project ref from a Supabase Postgres URL: user "postgres.<ref>" (pooler) or host "db.<ref>.supabase.co". */
function refFromPostgresUrl(value: string) {
  try {
    const u = new URL(value)
    const fromUser = /^postgres\.([a-z0-9]{15,})$/.exec(decodeURIComponent(u.username))?.[1]
    const fromHost = /^db\.([a-z0-9]{15,})\.supabase\.co$/.exec(u.hostname)?.[1]
    return fromUser ?? fromHost ?? null
  } catch {
    return null
  }
}
const postgresRef = candidates("POSTGRES_URL_NON_POOLING", "POSTGRES_URL", "DATABASE_URL")
  .map((c) => refFromPostgresUrl(c.value))
  .find(Boolean)

const supabaseUrl =
  urlCandidates.map((c) => toOrigin(c.value)).find(Boolean) ??
  (projectRef && /^[a-z0-9]+$/.test(projectRef) ? `https://${projectRef}.supabase.co` : "")
const derivedUrl = supabaseUrl || (postgresRef ? `https://${postgresRef}.supabase.co` : "")

const b64url = (v: string | Buffer) => Buffer.from(v).toString("base64url")

/**
 * Last resort when no service key is set: the Vercel Supabase integration also
 * provides SUPABASE_JWT_SECRET, which can sign a service_role token (works for
 * projects that still accept the legacy JWT secret).
 */
function serviceKeyFromJwtSecret(secret: string) {
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }))
  const now = Math.floor(Date.now() / 1000)
  const payload = b64url(JSON.stringify({ role: "service_role", iss: "supabase", iat: now, exp: now + 60 * 60 * 24 * 365 }))
  const sig = createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url")
  return `${header}.${payload}.${sig}`
}

const keyCandidates = candidates("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_KEY")
const jwtSecret = candidates("SUPABASE_JWT_SECRET")[0]?.value
const supabaseKey = keyCandidates[0]?.value ?? (jwtSecret ? serviceKeyFromJwtSecret(jwtSecret) : "")

/** Names (never values) of Supabase/Postgres related variables that are set, for troubleshooting. */
export const supabaseEnvNames = Object.keys(process.env)
  .filter((k) => /SUPABASE|POSTGRES|DATABASE_URL/.test(k) && clean(process.env[k]))
  .sort()

function currency(raw: string | undefined, fallback: string) {
  const v = clean(raw).toUpperCase()
  return /^[A-Z]{3}$/.test(v) ? v : fallback
}

export const env = {
  supabaseUrl: derivedUrl,
  supabaseServiceKey: supabaseKey,
  adminEmail: process.env.ADMIN_EMAIL ?? "",
  adminPassword: process.env.ADMIN_PASSWORD ?? "",
  authSecret: process.env.AUTH_SECRET ?? "",
  timezone: process.env.APP_TIMEZONE || "UTC",
  /** Currency every amount is converted to and shown in. */
  baseCurrency: currency(process.env.BASE_CURRENCY, "EUR"),
  /** Optional second currency shown in parentheses. Set to "none" to hide. */
  secondaryCurrency:
    clean(process.env.SECONDARY_CURRENCY).toLowerCase() === "none" ? null : currency(process.env.SECONDARY_CURRENCY, "NOK"),
  /** Optional fixed rates, e.g. "NOK=11.6,USD=1.05" (units per 1 base currency). Override live rates. */
  fxRates: clean(process.env.FX_RATES),
}

/** Polar organization access token(s), comma separated when there are several organizations. */
export const polarConfigured = candidates("POLAR_ACCESS_TOKEN", "POLAR_ACCESS_TOKENS").length > 0

export const isSupabaseConfigured = Boolean(env.supabaseUrl && env.supabaseServiceKey)

/** Set when Supabase variables are present but unusable, so the UI can say why it shows demo data. */
export const supabaseConfigProblem: string | null = (() => {
  if (isSupabaseConfigured) return null
  if (urlCandidates.length && !env.supabaseUrl) {
    return `${urlCandidates[0].name} er ikke en gyldig adresse. Den skal se slik ut: https://dittprosjekt.supabase.co`
  }
  if (env.supabaseUrl && !env.supabaseServiceKey) return "SUPABASE_SERVICE_ROLE_KEY (eller SUPABASE_SECRET_KEY) mangler"
  if (!env.supabaseUrl && env.supabaseServiceKey) return "SUPABASE_URL mangler"
  if (supabaseEnvNames.length) return `fant ${supabaseEnvNames.join(", ")}, men verken SUPABASE_URL eller en service-nøkkel`
  return "fant ingen Supabase-variabler (SUPABASE_URL og SUPABASE_SERVICE_ROLE_KEY) i dette miljøet"
})()
