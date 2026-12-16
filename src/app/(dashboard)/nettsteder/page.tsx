import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { headers } from "next/headers"
import { CopyButton } from "@/components/copy-button"
import { Panel } from "@/components/dashboard/panel"
import { PanelSkeleton } from "@/components/dashboard/skeletons"
import { PageHeader } from "@/components/layout/page-header"
import { seriesVar } from "@/lib/colors"
import { db, isDemoMode } from "@/lib/data"
import { env, polarConfigured } from "@/lib/env"
import { ProductSiteSelect, SyncButton } from "./polar-controls"
import { DeleteSiteButton } from "./delete-site"
import { SiteForm } from "./site-form"

export const metadata: Metadata = { title: "Nettsteder og sporing" }

export default function SitesPage() {
  return (
    <>
      <PageHeader title="Nettsteder og sporing" description="Hver app har sin egen nettstedsnøkkel. Legg inn sporingskoden for å samle inn sidevisninger, klikk og hendelser." />
      <div className="grid items-start gap-6 lg:grid-cols-[340px_1fr]">
        <Panel title="Nytt nettsted" className="lg:sticky lg:top-8">
          <SiteForm />
        </Panel>
        <div className="space-y-6">
          <Suspense fallback={<PanelSkeleton height={260} />}>
            <SiteList />
          </Suspense>
          <Suspense fallback={<PanelSkeleton height={160} />}>
            <PolarSection />
          </Suspense>
        </div>
      </div>
    </>
  )
}

function Code({ children }: { children: string }) {
  return (
    <div className="group relative">
      <pre className="overflow-x-auto rounded-lg border bg-muted/40 p-3.5 pr-12 font-mono text-[12px] leading-relaxed text-foreground/90">{children}</pre>
      <div className="absolute top-2 right-2">
        <CopyButton value={children} />
      </div>
    </div>
  )
}

async function SiteList() {
  const h = await headers()
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "mmpboard.com"
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")
  const origin = `${proto}://${host}`
  const sites = await db().listSites()

  if (sites.length === 0) {
    return (
      <div className="rounded-xl border border-dashed bg-card px-6 py-16 text-center text-sm text-muted-foreground">
        Ingen nettsteder ennå. Opprett et for å få en nettstedsnøkkel.
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {sites.map((s) => (
        <Panel
          key={s.id}
          title={
            <span className="flex items-center gap-2">
              <span className="size-2 rounded-full" style={{ background: seriesVar(s.color) }} />
              {s.name}
            </span>
          }
          description={s.domain ?? "Alle domener"}
          action={<DeleteSiteButton id={s.id} name={s.name} />}
        >
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 text-xs font-medium text-muted-foreground">Nettstedsnøkkel (site_key)</div>
              <div className="flex items-center gap-1 rounded-lg border bg-muted/40 py-1 pr-1 pl-3.5">
                <code className="flex-1 truncate font-mono text-[13px]">{s.siteKey}</code>
                <CopyButton value={s.siteKey} label="Kopier nettstedsnøkkel" />
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-xs font-medium text-muted-foreground">Sporingskode, lim inn i &lt;head&gt; på alle sider</div>
              <Code>{`<script defer src="${origin}/t.js" data-site="${s.siteKey}"></script>`}</Code>
            </div>
            <details className="group/d">
              <summary className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground">
                Hendelser, klikk og API
              </summary>
              <div className="mt-3 space-y-3 text-xs text-muted-foreground">
                <p>Send en egendefinert hendelse fra appen:</p>
                <Code>{`window.mmp("registrering_fullfort", { plan: "pro" })`}</Code>
                <p>Spor klikk på et hvilket som helst element (lenker til andre nettsteder spores automatisk):</p>
                <Code>{`<button data-mmp-click="Start prøveperiode">Start prøveperiode</button>`}</Code>
                <p>Eller kall API-et direkte fra en server:</p>
                <Code>{`curl -X POST ${origin}/api/track \\
  -H "Content-Type: application/json" \\
  -d '{"site_key":"${s.siteKey}","type":"custom","name":"invoice_paid","path":"/billing","metadata":{"amount":49}}'`}</Code>
              </div>
            </details>
          </div>
        </Panel>
      ))}
    </div>
  )
}

async function PolarSection() {
  const data = db()
  const [products, sites, state] = await Promise.all([data.listPolarProducts(), data.listSites(), data.getSyncState("polar")])
  const configured = polarConfigured || isDemoMode

  // Keep data fresh without relying on cron: sync in the background after the page is sent
  // when the last sync is more than an hour old.

  const active = products.filter((p) => !p.isArchived || p.siteId)
  const status = state?.at
    ? `${state.ok ? "Sist synkronisert" : "Siste forsøk feilet"} ${new Intl.DateTimeFormat("nb-NO", { timeZone: env.timezone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(state.at))}`
    : "Ikke synkronisert ennå"

  return (
    <section id="polar" className="scroll-mt-8">
      <Panel
        title="Polar"
        description={configured ? `Abonnementer og betalinger hentes automatisk · ${status}` : "Abonnementer og betalinger fra Polar"}
        action={polarConfigured && !isDemoMode ? <SyncButton /> : undefined}
      >
        {!configured ? (
          <p className="text-sm text-muted-foreground">
            Legg inn <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[12px] text-foreground">POLAR_ACCESS_TOKEN</code> i miljøvariablene i Vercel og kjør en ny deploy. Da hentes produkter, abonnementer og ordre automatisk hver time.{" "}
            <Link href="/hjelp#polar" className="underline underline-offset-2">
              Slik gjør du det
            </Link>
          </p>
        ) : (
          <div className="space-y-4">
            {state && !state.ok && state.error && (
              <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs">{state.error}</p>
            )}
            <p className="text-xs text-muted-foreground">
              Velg hvilken app hvert produkt hører til. Bare koblede produkter telles med i MRR, inntekter og rapporter.
            </p>
            {active.length === 0 ? (
              <p className="text-sm text-muted-foreground">Ingen produkter ennå. Trykk «Synk nå» for å hente dem fra Polar.</p>
            ) : (
              <ul className="divide-y rounded-lg border">
                {active.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{p.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {p.isRecurring ? "Abonnement" : "Engangskjøp"}
                        {p.isArchived ? " · arkivert" : ""}
                      </div>
                    </div>
                    <ProductSiteSelect productId={p.id} siteId={p.siteId} sites={sites.map((s) => ({ id: s.id, name: s.name }))} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Panel>
    </section>
  )
}
