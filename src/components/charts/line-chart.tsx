"use client"

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { ChartTooltip } from "./chart-tooltip"
import { axisProps, formatAxisValue, tickDay, type ValueFormat } from "./chart-utils"
import { ChartLegend } from "./legend"

export interface LineSeries {
  key: string
  name: string
  color: string
}

/**
 * Trend over time: 2px lines with a faint wash under the first series only,
 * recessive grid, crosshair + tooltip on hover.
 */
export function TrendChart({
  data,
  series,
  format = { kind: "number" },
  height = 280,
  showLegend = series.length > 1,
  fill = true,
}: {
  data: Record<string, unknown>[]
  series: LineSeries[]
  format?: ValueFormat
  height?: number
  showLegend?: boolean
  fill?: boolean
}) {
  const id = series.map((s) => s.key).join("-").replace(/[^a-z0-9-]/gi, "")
  return (
    <div className="space-y-4">
      {showLegend && <ChartLegend items={series} />}
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
            <defs>
              {series.map((s) => (
                <linearGradient key={s.key} id={`fill-${id}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity={0.18} />
                  <stop offset="100%" stopColor={s.color} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="day" {...axisProps} tickFormatter={tickDay} minTickGap={32} tickMargin={10} />
            <YAxis {...axisProps} width={48} tickFormatter={(v: number) => formatAxisValue(v, format)} allowDecimals={false} />
            <Tooltip
              cursor={{ stroke: "var(--chart-axis)", strokeWidth: 1 }}
              content={<ChartTooltip format={format} />}
            />
            {series.map((s, i) => (
              <Area
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.name}
                stroke={s.color}
                strokeWidth={2}
                fill={fill && i === 0 ? `url(#fill-${id}-${s.key})` : "transparent"}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
