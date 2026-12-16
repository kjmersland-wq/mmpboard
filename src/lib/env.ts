import "server-only"

/** Accepts the project URL with or without a path (e.g. ".../rest/v1/") and returns its origin. */
function normalizeUrl(raw: string | undefined) {
  const value = (raw ?? "").trim().replace(/^["']|["']$/g, "")
  if (!value) return { url: "", valid: false }
  try {
    const u = new URL(value)
    if (u.protocol !== "https:" && u.protocol !== "http:") return { url: "", valid: false }
    return { url: u.origin, valid: true }
  } catch {
    return { url: "", valid: false }
  }
}

const supabase = normalizeUrl(process.env.SUPABASE_URL)

export const env = {
  supabaseUrl: supabase.url,
  supabaseServiceKey: (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim(),
  adminEmail: process.env.ADMIN_EMAIL ?? "",
  adminPassword: process.env.ADMIN_PASSWORD ?? "",
  authSecret: process.env.AUTH_SECRET ?? "",
  timezone: process.env.APP_TIMEZONE || "UTC",
  baseCurrency: (process.env.BASE_CURRENCY || "USD").toUpperCase(),
}

export const isSupabaseConfigured = Boolean(env.supabaseUrl && env.supabaseServiceKey)

/** Set when Supabase variables are present but unusable, so the UI can say why it shows demo data. */
export const supabaseConfigProblem: string | null =
  process.env.SUPABASE_URL?.trim() && !supabase.valid
    ? "SUPABASE_URL is not a valid URL. It should look like https://your-project.supabase.co"
    : supabase.valid && !env.supabaseServiceKey
      ? "SUPABASE_SERVICE_ROLE_KEY is missing"
      : !process.env.SUPABASE_URL?.trim() && env.supabaseServiceKey
        ? "SUPABASE_URL is missing"
        : null
