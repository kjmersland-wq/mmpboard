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
      toast.success("Site created")
      ref.current?.reset()
    }
  }, [state])

  return (
    <form ref={ref} action={action} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="name" className="text-xs">Name</Label>
        <Input id="name" name="name" placeholder="My app" required maxLength={80} />
      </div>
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <Label htmlFor="domain" className="text-xs">Domain</Label>
          <span className="text-[11px] text-muted-foreground">Optional</span>
        </div>
        <Input id="domain" name="domain" placeholder="myapp.com" />
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          When set, only browsers on this domain (and its subdomains) can send events with this key.
        </p>
      </div>
      {state.error && <p className="text-xs text-destructive">{state.error}</p>}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? <Loader2Icon className="animate-spin" /> : <PlusIcon />}
        Create site
      </Button>
    </form>
  )
}
