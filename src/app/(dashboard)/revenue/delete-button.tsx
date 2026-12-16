"use client"

import { useTransition } from "react"
import { Loader2Icon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { deleteRevenue } from "./actions"

export function DeleteRevenueButton({ id }: { id: string }) {
  const [pending, start] = useTransition()
  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-7 text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-destructive focus-visible:opacity-100"
      aria-label="Delete entry"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await deleteRevenue(id)
          toast("Entry deleted")
        })
      }
    >
      {pending ? <Loader2Icon className="animate-spin" /> : <Trash2Icon />}
    </Button>
  )
}
