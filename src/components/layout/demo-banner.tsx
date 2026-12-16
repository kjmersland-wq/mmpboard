import { isDemoMode, supabaseConfigProblem } from "@/lib/data"

export function DemoBanner() {
  if (!isDemoMode) return null
  if (supabaseConfigProblem) {
    return (
      <div className="border-b border-destructive/30 bg-destructive/10 px-6 py-2 text-center text-xs text-foreground">
        Showing demo data: {supabaseConfigProblem}. Fix the environment variable and redeploy.
      </div>
    )
  }
  return (
    <div className="border-b bg-muted/50 px-6 py-2 text-center text-xs text-muted-foreground">
      Showing generated demo data. Add your Supabase keys to the environment variables to see real numbers.
    </div>
  )
}
