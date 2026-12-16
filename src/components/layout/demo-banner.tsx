import { Suspense } from "react"
import Link from "next/link"
import { io } from "next/cache"
import { isDemoMode, supabaseConfigProblem } from "@/lib/data"

/** Rendered at request time, so it always reflects the deployment's real environment. */
export function DemoBanner() {
  return (
    <Suspense>
      <Banner />
    </Suspense>
  )
}

async function Banner() {
  await io()
  if (!isDemoMode) return null
  return (
    <div className="border-b border-destructive/30 bg-destructive/10 px-6 py-2 text-center text-xs text-foreground">
      <strong className="font-semibold">Demomodus, ingenting blir lagret.</strong> Supabase er ikke koblet til: {supabaseConfigProblem}.{" "}
      <Link href="/hjelp#feilsoking" className="underline underline-offset-2">
        Slik retter du det
      </Link>
    </div>
  )
}
