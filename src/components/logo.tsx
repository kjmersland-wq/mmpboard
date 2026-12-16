import { cn } from "@/lib/utils"

export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className="grid size-7 place-items-center rounded-lg bg-foreground text-background">
        <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M2 12.5 6 7l3 3 5-6.5" />
        </svg>
      </div>
      <span className="text-[15px] font-semibold tracking-tight">MMP Board</span>
    </div>
  )
}
