import { createHash } from "node:crypto"
import { NextResponse, type NextRequest } from "next/server"
import { z } from "zod"
import { db } from "@/lib/data"

/**
 * POST /api/track
 * Body (JSON, or text/plain JSON when sent with navigator.sendBeacon):
 * {
 *   "site_key": "mmp_...",               required
 *   "type": "pageview" | "click" | "custom",  required
 *   "path": "/pricing",                  defaults to "/"
 *   "referrer": "https://google.com/",   optional
 *   "name": "signup_completed",          custom event name or click label
 *   "metadata": { ... },                 optional, any JSON object (max 4 KB)
 *   "visitor_id": "abc123"               optional anonymous id from the tracker
 * }
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
}

const schema = z.object({
  site_key: z.string().min(4).max(64),
  type: z.enum(["pageview", "click", "custom"]),
  path: z.string().max(2048).optional(),
  referrer: z.string().max(2048).nullish(),
  name: z.string().max(200).nullish(),
  metadata: z.record(z.string(), z.unknown()).nullish(),
  visitor_id: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/).nullish(),
})

const BOT_RE = /bot|crawler|spider|crawling|headless|lighthouse|preview|facebookexternalhit|slurp/i

function json(body: unknown, status: number) {
  return NextResponse.json(body, { status, headers: CORS_HEADERS })
}

function hostOf(value: string | null | undefined) {
  if (!value) return null
  try {
    return new URL(value).hostname.replace(/^www\./, "").toLowerCase() || null
  } catch {
    return null
  }
}

function normalizePath(raw: string | undefined) {
  if (!raw) return { path: "/", utmSource: null as string | null }
  try {
    const url = new URL(raw, "http://x")
    return { path: url.pathname || "/", utmSource: url.searchParams.get("utm_source") || url.searchParams.get("ref") }
  } catch {
    return { path: raw.split("?")[0] || "/", utmSource: null }
  }
}

function sameSite(host: string | null, domain: string | null) {
  if (!host || !domain) return false
  const d = domain.replace(/^www\./, "").toLowerCase()
  return host === d || host.endsWith(`.${d}`)
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
}

export async function POST(request: NextRequest) {
  const ua = request.headers.get("user-agent") ?? ""
  if (BOT_RE.test(ua)) return json({ ok: true, ignored: "bot" }, 202)

  const raw = await request.text()
  if (raw.length > 8_192) return json({ error: "For stor forespørsel" }, 413)

  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    return json({ error: "Ugyldig JSON" }, 400)
  }

  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return json({ error: "Ugyldig hendelse", issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, 400)
  }
  const input = parsed.data

  if (input.metadata && JSON.stringify(input.metadata).length > 4_096) {
    return json({ error: "metadata er større enn 4 KB" }, 413)
  }

  const site = await db().getSiteByKey(input.site_key)
  if (!site) return json({ error: "Ukjent site_key" }, 404)

  // When the site has a domain set, browser requests must come from it.
  const originHost = hostOf(request.headers.get("origin"))
  if (site.domain && originHost && originHost !== "localhost" && !sameSite(originHost, site.domain)) {
    return json({ error: "Opprinnelsen er ikke tillatt for denne site_key" }, 403)
  }

  const { path, utmSource } = normalizePath(input.path)
  const refHost = hostOf(input.referrer)
  const referrerHost = utmSource
    ? utmSource.toLowerCase().slice(0, 100)
    : refHost && (sameSite(refHost, site.domain) || refHost === originHost)
      ? "(internal)"
      : refHost

  // Without a tracker-provided id, fall back to a daily rotating hash (no cookies, no raw IPs stored).
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip") ?? ""
  const visitorId =
    input.visitor_id ??
    createHash("sha256")
      .update(`${process.env.AUTH_SECRET ?? ""}:${site.id}:${new Date().toISOString().slice(0, 10)}:${ip}:${ua}`)
      .digest("hex")
      .slice(0, 32)

  await db().insertEvent({
    siteId: site.id,
    siteKey: site.siteKey,
    type: input.type,
    name: input.name ?? null,
    path,
    referrer: input.referrer ?? null,
    referrerHost,
    visitorId,
    metadata: input.metadata ?? null,
  })

  return json({ ok: true }, 202)
}
