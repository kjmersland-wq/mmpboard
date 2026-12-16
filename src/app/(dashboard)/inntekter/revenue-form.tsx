"use client"

import { useActionState, useEffect, useRef, useState } from "react"
import { format } from "date-fns"
import { Loader2Icon, PlusIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { addRevenue, type RevenueFormState } from "./actions"

const CURRENCIES = ["USD", "EUR", "NOK", "GBP", "SEK", "DKK"]

export function RevenueForm({
  sites,
  defaultCurrency,
  defaultSiteId,
}: {
  sites: { id: string; name: string }[]
  defaultCurrency: string
  defaultSiteId?: string
}) {
  const [state, action, pending] = useActionState<RevenueFormState, FormData>(addRevenue, {})
  const formRef = useRef<HTMLFormElement>(null)
  const [type, setType] = useState("subscription")
  const currencies = CURRENCIES.includes(defaultCurrency) ? CURRENCIES : [defaultCurrency, ...CURRENCIES]

  useEffect(() => {
    if (state.ok) {
      toast.success("Inntektsposten er lagt til")
      formRef.current?.querySelector<HTMLInputElement>("input[name=amount]")?.focus()
      const amount = formRef.current?.querySelector<HTMLInputElement>("input[name=amount]")
      if (amount) amount.value = ""
    } else if (state.error && !state.fieldErrors) {
      toast.error(state.error)
    }
  }, [state])

  const err = (k: string) => state.fieldErrors?.[k]

  return (
    <form ref={formRef} action={action} className="space-y-4">
      <Field label="Nettsted" error={err("siteId")}>
        <Select name="siteId" defaultValue={defaultSiteId ?? sites[0]?.id}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Velg et nettsted" />
          </SelectTrigger>
          <SelectContent>
            {sites.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <div className="grid grid-cols-[1fr_96px] gap-3">
        <Field label="Beløp" error={err("amount")}>
          <Input name="amount" type="number" inputMode="decimal" step="0.01" min="0" placeholder="0,00" required aria-invalid={!!err("amount")} />
        </Field>
        <Field label="Valuta" error={err("currency")}>
          <Select name="currency" defaultValue={defaultCurrency}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {currencies.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>

      <Field label="Type">
        <input type="hidden" name="type" value={type} />
        <div className="grid grid-cols-2 gap-1 rounded-lg border bg-muted/40 p-1">
          {[
            { v: "subscription", l: "Abonnement" },
            { v: "one_time", l: "Engangskjøp" },
          ].map((o) => (
            <button
              key={o.v}
              type="button"
              onClick={() => setType(o.v)}
              aria-pressed={type === o.v}
              className={cn(
                "h-7 rounded-md text-xs font-medium text-muted-foreground transition-colors",
                type === o.v && "bg-card text-foreground shadow-xs",
              )}
            >
              {o.l}
            </button>
          ))}
        </div>
      </Field>

      <Field label="Plannavn" hint="Valgfritt">
        <Input name="planName" placeholder={type === "subscription" ? "f.eks. Pro månedlig" : "f.eks. Livstidstilgang"} maxLength={120} />
      </Field>

      <Field label="Dato" error={err("date")}>
        <Input name="date" type="date" defaultValue={format(new Date(), "yyyy-MM-dd")} required />
      </Field>

      <Button type="submit" className="w-full" disabled={pending || sites.length === 0}>
        {pending ? <Loader2Icon className="animate-spin" /> : <PlusIcon />}
        Legg til post
      </Button>
    </form>
  )
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between">
        <Label className="text-xs">{label}</Label>
        {hint && <span className="text-[11px] text-muted-foreground">{hint}</span>}
      </div>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}
