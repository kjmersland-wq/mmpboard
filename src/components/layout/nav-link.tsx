"use client"

import { Suspense } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

interface NavLinkProps {
  href: string
  children: React.ReactNode
  exact?: boolean
  className?: string
}

function Base({ href, children, className, active }: NavLinkProps & { active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&_svg]:size-4 [&_svg]:shrink-0",
        active && "bg-accent text-foreground",
        className,
      )}
    >
      {children}
    </Link>
  )
}

function ActiveAware(props: NavLinkProps) {
  const pathname = usePathname()
  const active = props.exact ? pathname === props.href : pathname === props.href || pathname.startsWith(`${props.href}/`)
  return <Base {...props} active={active} />
}

/** Sidebar link that highlights itself on the current route. */
export function NavLink(props: NavLinkProps) {
  return (
    <Suspense fallback={<Base {...props} active={false} />}>
      <ActiveAware {...props} />
    </Suspense>
  )
}
