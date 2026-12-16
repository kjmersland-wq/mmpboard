export function ChartLegend({ items }: { items: { name: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      {items.map((i) => (
        <span key={i.name} className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="h-0.5 w-3 rounded-full" style={{ background: i.color }} />
          {i.name}
        </span>
      ))}
    </div>
  )
}
