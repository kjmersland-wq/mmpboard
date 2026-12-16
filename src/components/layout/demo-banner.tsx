import { isDemoMode } from "@/lib/data"

export function DemoBanner() {
  if (!isDemoMode) return null
  return (
    <div className="border-b bg-muted/50 px-6 py-2 text-center text-xs text-muted-foreground">
      Showing generated demo data. Add your Supabase keys to <code className="font-mono text-foreground">.env.local</code> to see real numbers.
    </div>
  )
}
