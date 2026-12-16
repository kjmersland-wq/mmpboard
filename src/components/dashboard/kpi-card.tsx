import { ArrowDownRightIcon, ArrowUpRightIcon, MinusIcon } from "lucide-react"
import { formatPercent, percentChange } from "@/lib/format"
import { cn } from "@/lib/utils"

export function Delta({ current, previous, className }: { current: number; previous: number; className?: string }) {
  const change = percentChange(current, previous)
  if (change === null) {
    return <span className={cn("text-xs text-muted-foreground", className)}>Ny</span>
  }
  const flat = Math.abs(change) < 0.05
  const Icon = flat ? MinusIcon : change > 0 ? ArrowUpRightIcon : ArrowDownRightIcon
  return (
    <span
      className={cn(
        "tabular inline-flex shrink-0 items-center gap-0.5 text-xs font-medium whitespace-nowrap",
        flat ? "text-muted-foreground" : change > 0 ? "text-positive" : "text-negative",
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {formatPercent(change)}
    </span>
  )
}

export function KpiCard({
  label,
  value,
  current,
  previous,
  hint,
  icon,
  secondary,
}: {
  label: string
  value: string
  secondary?: string | null
  current: number
  previous: number
  hint?: React.ReactNode
  icon?: React.ReactNode
}) {
  return (
    <div className="rounded-xl border bg-card p-5 shadow-xs">
      <div className="flex items-center justify-between text-muted-foreground">
        <span className="text-[13px] font-medium">{label}</span>
        <span className="[&_svg]:size-4 [&_svg]:opacity-70">{icon}</span>
      </div>
      <div className="mt-3 text-[28px] leading-none font-semibold tracking-tight">{value}</div>
      {secondary && <div className="tabular mt-1.5 text-xs text-muted-foreground">({secondary})</div>}
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
        <Delta current={current} previous={previous} />
        <span>mot forrige periode</span>
      </div>
      {hint && <div className="mt-2 text-xs text-muted-foreground">{hint}</div>}
    </div>
  )
}
