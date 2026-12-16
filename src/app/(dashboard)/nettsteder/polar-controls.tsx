"use client"

import { useTransition } from "react"
import { Loader2Icon, RefreshCwIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { setProductSite, syncPolarNow } from "./actions"

export function ProductSiteSelect({
  productId,
  siteId,
  sites,
}: {
  productId: string
  siteId: string | null
  sites: { id: string; name: string }[]
}) {
  const [pending, start] = useTransition()
  return (
    <div className="flex items-center gap-2">
      {pending && <Loader2Icon className="size-3.5 animate-spin text-muted-foreground" />}
      <Select
        defaultValue={siteId ?? "none"}
        disabled={pending}
        onValueChange={(v) =>
          start(async () => {
            try {
              await setProductSite(productId, v === "none" ? null : v)
              toast.success(v === "none" ? "Produktet telles ikke med lenger" : "Produktet er koblet til appen")
            } catch {
              toast.error("Kunne ikke lagre valget")
            }
          })
        }
      >
        <SelectTrigger size="sm" className="w-44" aria-label="App for produktet">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">Ikke koblet</SelectItem>
          {sites.map((s) => (
            <SelectItem key={s.id} value={s.id}>
              {s.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

export function SyncButton() {
  const [pending, start] = useTransition()
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await syncPolarNow()
          if (r.ok) toast.success(r.message)
          else toast.error(r.message)
        })
      }
    >
      {pending ? <Loader2Icon className="animate-spin" /> : <RefreshCwIcon />}
      Synk nå
    </Button>
  )
}
