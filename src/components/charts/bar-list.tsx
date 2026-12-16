import { formatNumber } from "@/lib/format"

/**
 * Ranked list with an inline proportional bar: compact and readable for
 * top pages and sources. The bar is a quiet wash; numbers carry the detail.
 */
export function BarList({
  rows,
  color = "var(--series-1)",
  valueLabel,
  secondaryLabel,
  empty = "Ingen data i denne perioden ennå.",
}: {
  rows: { label: React.ReactNode; key: string; value: number; secondary?: number }[]
  color?: string
  valueLabel: string
  secondaryLabel?: string
  empty?: string
}) {
  if (rows.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">{empty}</p>
  }
  const max = Math.max(...rows.map((r) => r.value), 1)
  return (
    <div>
      <div className="mb-2 flex items-center justify-end gap-6 px-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {secondaryLabel && <span className="w-16 text-right">{secondaryLabel}</span>}
        <span className="w-16 text-right">{valueLabel}</span>
      </div>
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.key} className="group relative flex h-9 items-center gap-6 px-1 text-sm">
            <div
              className="absolute inset-y-0 left-0 rounded-md opacity-[0.14] transition-opacity group-hover:opacity-25"
              style={{ width: `${Math.max((r.value / max) * 100, 1.5)}%`, background: color }}
            />
            <div className="relative min-w-0 flex-1 truncate pl-2.5">{r.label}</div>
            {secondaryLabel && (
              <span className="tabular relative w-16 text-right text-muted-foreground">{formatNumber(r.secondary ?? 0)}</span>
            )}
            <span className="tabular relative w-16 text-right font-medium">{formatNumber(r.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
