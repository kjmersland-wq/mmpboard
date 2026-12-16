import { isDemoMode, supabaseConfigProblem } from "@/lib/data"

export function DemoBanner() {
  if (!isDemoMode) return null
  if (supabaseConfigProblem) {
    return (
      <div className="border-b border-destructive/30 bg-destructive/10 px-6 py-2 text-center text-xs text-foreground">
        Viser demodata: {supabaseConfigProblem}. Rett miljøvariabelen og kjør en ny deploy.
      </div>
    )
  }
  return (
    <div className="border-b bg-muted/50 px-6 py-2 text-center text-xs text-muted-foreground">
      Viser genererte demodata. Legg inn Supabase-nøklene i miljøvariablene for å se ekte tall.
    </div>
  )
}
