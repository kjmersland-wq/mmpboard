import "server-only"
import { createHash, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { env } from "@/lib/env"
import { createSessionToken, SESSION_COOKIE, SESSION_MAX_AGE, verifySessionToken } from "@/lib/session"

function safeEqual(a: string, b: string) {
  // Hash first so the comparison is constant-time regardless of length.
  const ha = createHash("sha256").update(a).digest()
  const hb = createHash("sha256").update(b).digest()
  return timingSafeEqual(ha, hb)
}

export function checkCredentials(email: string, password: string) {
  if (!env.adminEmail || !env.adminPassword) return false
  const emailOk = safeEqual(email.trim().toLowerCase(), env.adminEmail.toLowerCase())
  const passwordOk = safeEqual(password, env.adminPassword)
  return emailOk && passwordOk
}

export async function startSession(email: string) {
  const token = await createSessionToken(email)
  const jar = await cookies()
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  })
}

export async function endSession() {
  const jar = await cookies()
  jar.delete(SESSION_COOKIE)
}

/** For server actions and route handlers: throws a redirect when signed out. */
export async function requireUser() {
  const jar = await cookies()
  const user = await verifySessionToken(jar.get(SESSION_COOKIE)?.value)
  if (!user) redirect("/logg-inn")
  return user
}
