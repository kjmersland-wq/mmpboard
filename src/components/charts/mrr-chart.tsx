"use client"

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { ChartTooltip } from "./chart-tooltip"
import { axisProps, formatAxisValue, type ValueFormat } from "./chart-utils"

const ACTUAL = "var(--series-1)"

/**
 * MRR per month as bars, followed by forecast months drawn as outlined,
 * faded bars so the projection never reads as actual data.
 */
export function MrrChart({
  data,
  format,
  height = 240,
}: {
  data: { label: string; mrr?: number; forecast?: number }[]
  format: ValueFormat
  height?: number
}) {
  const hasForecast = data.some((d) => d.forecast !== undefined)
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: ACTUAL }} />
          MRR ved månedsslutt
        </span>
        {hasForecast && (
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px] border border-dashed" style={{ borderColor: ACTUAL, background: "color-mix(in oklab, var(--series-1) 25%, transparent)" }} />
            Prognose
          </span>
        )}
      </div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: 0 }} barCategoryGap="24%">
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="label" {...axisProps} tickMargin={10} interval="preserveStartEnd" minTickGap={8} />
            <YAxis {...axisProps} width={52} tickFormatter={(v: number) => formatAxisValue(v, format)} />
            <Tooltip cursor={{ fill: "var(--accent)", opacity: 0.6 }} content={<ChartTooltip format={format} labelIsDay={false} />} />
            <Bar dataKey="mrr" name="MRR" stackId="m" fill={ACTUAL} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
            <Bar
              dataKey="forecast"
              name="Prognose"
              stackId="m"
              fill={ACTUAL}
              fillOpacity={0.25}
              stroke={ACTUAL}
              strokeDasharray="3 3"
              strokeWidth={1}
              radius={[4, 4, 0, 0]}
              maxBarSize={40}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
