"use client"

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { ChartTooltip } from "./chart-tooltip"
import { axisProps, formatAxisValue, type ValueFormat } from "./chart-utils"
import { ChartLegend } from "./legend"

/** Vertical bars by category. Pass `stack` for stacked series, or a per-row `color` for one series. */
export function CategoryBarChart({
  data,
  categoryKey,
  series,
  format = { kind: "number" },
  height = 260,
}: {
  data: Record<string, unknown>[]
  categoryKey: string
  series: { key: string; name: string; color: string }[]
  format?: ValueFormat
  height?: number
}) {
  const stacked = series.length > 1
  return (
    <div className="space-y-4">
      {stacked && <ChartLegend items={series} />}
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: 0 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey={categoryKey} {...axisProps} tickMargin={10} interval={0} />
            <YAxis {...axisProps} width={52} tickFormatter={(v: number) => formatAxisValue(v, format)} />
            <Tooltip
              cursor={{ fill: "var(--accent)", opacity: 0.6 }}
              content={<ChartTooltip format={format} labelIsDay={false} />}
            />
            {series.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.name}
                stackId={stacked ? "a" : undefined}
                fill={s.color}
                stroke="var(--card)"
                strokeWidth={stacked ? 1 : 0}
                radius={!stacked || i === series.length - 1 ? [4, 4, 0, 0] : 0}
                maxBarSize={56}
                isAnimationActive={false}
              >
                {!stacked && data.map((row, j) => <Cell key={j} fill={(row.color as string) ?? s.color} />)}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
