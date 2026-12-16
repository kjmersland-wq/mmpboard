import { jwtVerify, SignJWT } from "jose"

/** Session token helpers. Edge-safe: used by both the proxy and server code. */

export const SESSION_COOKIE = "mmp_session"
export const SESSION_MAX_AGE = 60 * 60 * 24 * 14 // 14 days

function secret() {
  const s = process.env.AUTH_SECRET
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set to at least 32 characters")
  return new TextEncoder().encode(s)
}

export async function createSessionToken(email: string) {
  return new SignJWT({ sub: email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secret())
}

export async function verifySessionToken(token: string | undefined): Promise<string | null> {
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] })
    const allowed = (process.env.ADMIN_EMAIL ?? "").toLowerCase()
    return payload.sub && payload.sub.toLowerCase() === allowed ? payload.sub : null
  } catch {
    return null
  }
}
