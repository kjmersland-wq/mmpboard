import { NextResponse, type NextRequest } from "next/server"
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session"

/** Everything is private except the login page, the tracking endpoint and the tracker script. */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const user = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)

  if (pathname === "/logg-inn") {
    return user ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next()
  }

  if (!user) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Ikke innlogget" }, { status: 401 })
    }
    const url = new URL("/logg-inn", request.url)
    if (pathname !== "/") url.searchParams.set("next", pathname + search)
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!api/track|api/mmp|t\\.js|_next/static|_next/image|favicon\\.ico|icon\\.svg|robots\\.txt).*)"],
}
