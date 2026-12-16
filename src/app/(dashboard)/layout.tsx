import { DemoBanner } from "@/components/layout/demo-banner"
import { MobileBar, Sidebar } from "@/components/layout/sidebar"

export default function DashboardLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-svh">
      <Sidebar />
      <div className="min-w-0 flex-1">
        <MobileBar />
        <DemoBanner />
        <main className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 lg:py-10">{children}</main>
      </div>
    </div>
  )
}
