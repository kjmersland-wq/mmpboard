// Applies supabase/schema.sql before each build when a Postgres connection
// string is available (the Vercel Supabase integration provides one).
// The schema is idempotent, so running it again changes nothing.
// Never fails the build: if it can't connect, run schema.sql by hand instead.
import { readFile } from "node:fs/promises"
import pg from "pg"

const names = ["POSTGRES_URL_NON_POOLING", "POSTGRES_URL", "DATABASE_URL"]

function findUrl() {
  for (const name of names) {
    if (process.env[name]) return { name, value: process.env[name] }
  }
  for (const name of names) {
    const key = Object.keys(process.env).find((k) => k.endsWith(`_${name}`) && process.env[k])
    if (key) return { name: key, value: process.env[key] }
  }
  return null
}

const found = findUrl()
if (!found) {
  console.log("[setup-db] No Postgres connection string found, skipping schema setup.")
  process.exit(0)
}

let connectionString = found.value.trim().replace(/^["']|["']$/g, "")
let local = false
try {
  const u = new URL(connectionString)
  local = ["localhost", "127.0.0.1"].includes(u.hostname)
  u.searchParams.delete("sslmode")
  u.searchParams.delete("supa")
  connectionString = u.toString()
} catch {
  // leave as-is
}

const client = new pg.Client({ connectionString, ssl: local ? false : { rejectUnauthorized: false }, connectionTimeoutMillis: 10_000 })
try {
  const sql = await readFile(new URL("../supabase/schema.sql", import.meta.url), "utf8")
  await client.connect()
  await client.query(sql)
  console.log(`[setup-db] Database schema is up to date (via ${found.name}).`)
} catch (error) {
  console.warn(`[setup-db] Could not apply the schema (${error.message}). Run supabase/schema.sql in the Supabase SQL editor instead.`)
} finally {
  await client.end().catch(() => {})
}
