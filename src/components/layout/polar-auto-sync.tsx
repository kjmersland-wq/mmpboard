import { Suspense } from "react"
import { db, isDemoMode } from "@/lib/data"
import { polarConfigured } from "@/lib/env"
import { syncInBackgroundIfStale } from "@/lib/python"

/** Keeps Polar data fresh: renders nothing, starts a background sync when the last one is stale. */
export function PolarAutoSync() {
  if (!polarConfigured || isDemoMode) return null
  return (
    <Suspense>
      <Trigger />
    </Suspense>
  )
}

async function Trigger() {
  await syncInBackgroundIfStale(await db().getSyncState("polar"))
  return null
}
