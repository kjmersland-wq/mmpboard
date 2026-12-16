import { Suspense } from "react"
import type { Metadata } from "next"
import { Logo } from "@/components/logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { LoginForm } from "./login-form"

export const metadata: Metadata = { title: "Logg inn" }

async function Form({ searchParams }: { searchParams: PageProps<"/logg-inn">["searchParams"] }) {
  const params = await searchParams
  const next = typeof params.next === "string" ? params.next : "/"
  return <LoginForm next={next} />
}

export default function LoginPage({ searchParams }: PageProps<"/logg-inn">) {
  return (
    <main className="relative flex min-h-svh items-center justify-center px-6">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_50%_0%,color-mix(in_oklch,var(--series-1)_14%,transparent),transparent)]"
      />
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="relative w-full max-w-sm">
        <Logo className="mb-10 justify-center" />
        <div className="rounded-2xl border bg-card p-7 shadow-xl shadow-black/5">
          <h1 className="text-lg font-semibold tracking-tight">Velkommen tilbake</h1>
          <p className="mt-1 mb-6 text-sm text-muted-foreground">Logg inn på ditt private dashbord.</p>
          <Suspense>
            <Form searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </main>
  )
}
