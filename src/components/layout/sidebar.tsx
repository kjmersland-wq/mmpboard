import { Suspense } from "react"
import { FileTextIcon, GlobeIcon, LayoutGridIcon, LogOutIcon, WalletIcon } from "lucide-react"
import { logout } from "@/app/login/actions"
import { Logo } from "@/components/logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { Skeleton } from "@/components/ui/skeleton"
import { db } from "@/lib/data"
import { seriesVar } from "@/lib/colors"
import { NavLink } from "./nav-link"

async function AppLinks() {
  const sites = await db().listSites()
  if (sites.length === 0) {
    return <p className="px-2.5 text-xs text-muted-foreground">No apps yet.</p>
  }
  return (
    <>
      {sites.map((s) => (
        <NavLink key={s.id} href={`/apps/${s.id}`}>
          <span className="size-2 shrink-0 rounded-full" style={{ background: seriesVar(s.color) }} />
          <span className="truncate">{s.name}</span>
        </NavLink>
      ))}
    </>
  )
}

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r bg-sidebar px-3 py-5 lg:flex">
      <Logo className="px-2" />

      <nav className="mt-8 space-y-0.5">
        <NavLink href="/" exact>
          <LayoutGridIcon /> Overview
        </NavLink>
        <NavLink href="/revenue">
          <WalletIcon /> Revenue
        </NavLink>
        <NavLink href="/reports">
          <FileTextIcon /> Reports
        </NavLink>
        <NavLink href="/sites">
          <GlobeIcon /> Sites &amp; tracking
        </NavLink>
      </nav>

      <div className="mt-8 px-2.5 text-[11px] font-medium tracking-wider text-muted-foreground/70 uppercase">Apps</div>
      <nav className="mt-2 min-h-0 flex-1 space-y-0.5 overflow-y-auto">
        <Suspense
          fallback={
            <div className="space-y-2 px-2.5 pt-1">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-20" />
            </div>
          }
        >
          <AppLinks />
        </Suspense>
      </nav>

      <div className="flex items-center justify-between border-t px-1 pt-4">
        <form action={logout}>
          <button
            type="submit"
            className="flex h-8 items-center gap-2 rounded-md px-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <LogOutIcon className="size-4" /> Sign out
          </button>
        </form>
        <ThemeToggle />
      </div>
    </aside>
  )
}

/** Compact top bar for small screens. */
export function MobileBar() {
  return (
    <div className="sticky top-0 z-20 flex items-center justify-between border-b bg-background/80 px-4 py-3 backdrop-blur lg:hidden">
      <Logo />
      <div className="flex items-center gap-1">
        <NavLink href="/" exact className="px-2">Overview</NavLink>
        <NavLink href="/revenue" className="px-2">Revenue</NavLink>
        <NavLink href="/reports" className="px-2">Reports</NavLink>
        <ThemeToggle />
      </div>
    </div>
  )
}
