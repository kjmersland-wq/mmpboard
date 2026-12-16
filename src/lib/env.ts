import "server-only"

export const env = {
  supabaseUrl: process.env.SUPABASE_URL ?? "",
  supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  adminEmail: process.env.ADMIN_EMAIL ?? "",
  adminPassword: process.env.ADMIN_PASSWORD ?? "",
  authSecret: process.env.AUTH_SECRET ?? "",
  timezone: process.env.APP_TIMEZONE || "UTC",
  baseCurrency: (process.env.BASE_CURRENCY || "USD").toUpperCase(),
}

export const isSupabaseConfigured = Boolean(env.supabaseUrl && env.supabaseServiceKey)
