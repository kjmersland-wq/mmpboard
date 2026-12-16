import Link from "next/link"
import { Button } from "@/components/ui/button"

export default function AppNotFound() {
  return (
    <div className="rounded-xl border border-dashed bg-card px-6 py-16 text-center">
      <h1 className="text-base font-semibold">Fant ikke appen</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">Den kan ha blitt slettet.</p>
      <Button asChild variant="outline" className="mt-6">
        <Link href="/">Tilbake til oversikten</Link>
      </Button>
    </div>
  )
}
