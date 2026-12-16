"use client"

import { useActionState, useEffect, useRef } from "react"
import { Loader2Icon, PlusIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createSite, type SiteFormState } from "./actions"

export function SiteForm() {
  const [state, action, pending] = useActionState<SiteFormState, FormData>(createSite, {})
  const ref = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state.ok) {
      toast.success("Nettstedet er opprettet")
      ref.current?.reset()
    }
  }, [state])

  return (
    <form ref={ref} action={action} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="name" className="text-xs">Navn</Label>
        <Input id="name" name="name" placeholder="Min app" required maxLength={80} />
      </div>
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <Label htmlFor="domain" className="text-xs">Domene</Label>
          <span className="text-[11px] text-muted-foreground">Valgfritt</span>
        </div>
        <Input id="domain" name="domain" placeholder="minapp.no" />
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Når dette er fylt ut, godtas bare hendelser fra nettlesere på dette domenet (og underdomener) med denne nøkkelen.
        </p>
      </div>
      {state.error && <p className="text-xs text-destructive">{state.error}</p>}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? <Loader2Icon className="animate-spin" /> : <PlusIcon />}
        Opprett nettsted
      </Button>
    </form>
  )
}
