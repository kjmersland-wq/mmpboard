"use client"

import { formatDay } from "@/lib/format"
import { formatValue, type ValueFormat } from "./chart-utils"

interface Item {
  dataKey?: string | number
  name?: string | number
  value?: number | string
  color?: string
  payload?: Record<string, unknown>
}

export function ChartTooltip({
  active,
  payload,
  label,
  format,
  labelIsDay = true,
}: {
  active?: boolean
  payload?: Item[]
  label?: string | number
  format: ValueFormat
  labelIsDay?: boolean
}) {
  if (!active || !payload?.length) return null
  const items = [...payload].sort((a, b) => Number(b.value ?? 0) - Number(a.value ?? 0))
  return (
    <div className="min-w-44 rounded-lg border bg-popover/95 px-3 py-2.5 text-xs shadow-xl backdrop-blur">
      <div className="mb-1.5 font-medium text-foreground">
        {labelIsDay && typeof label === "string" ? formatDay(label, "long") : label}
      </div>
      <div className="space-y-1">
        {items.map((item) => (
          <div key={String(item.dataKey)} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2 text-muted-foreground">
              <span className="size-2 rounded-full" style={{ background: item.color }} />
              {item.name}
            </span>
            <span className="tabular font-medium text-foreground">{formatValue(Number(item.value ?? 0), format)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
