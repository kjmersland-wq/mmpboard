import { Skeleton } from "@/components/ui/skeleton"

export function KpiRowSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-xl border bg-card p-5">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="mt-4 h-7 w-28" />
          <Skeleton className="mt-4 h-3 w-24" />
        </div>
      ))}
    </div>
  )
}

export function PanelSkeleton({ height = 300 }: { height?: number }) {
  return (
    <div className="rounded-xl border bg-card p-5">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="mt-2 h-3 w-48" />
      <Skeleton className="mt-6 w-full" style={{ height }} />
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <KpiRowSkeleton />
      <div className="grid gap-6 xl:grid-cols-5">
        <div className="xl:col-span-3"><PanelSkeleton /></div>
        <div className="xl:col-span-2"><PanelSkeleton /></div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <PanelSkeleton height={120} />
        <PanelSkeleton height={120} />
        <PanelSkeleton height={120} />
      </div>
    </div>
  )
}

export function KpiSkeleton() {
  return (
    <div className="rounded-xl border bg-card p-5">
      <Skeleton className="h-4 w-20" />
      <Skeleton className="mt-4 h-7 w-28" />
      <Skeleton className="mt-4 h-3 w-24" />
    </div>
  )
}
