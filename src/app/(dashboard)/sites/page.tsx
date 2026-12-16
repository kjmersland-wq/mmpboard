import { Suspense } from "react"
import type { Metadata } from "next"
import { headers } from "next/headers"
import { CopyButton } from "@/components/copy-button"
import { Panel } from "@/components/dashboard/panel"
import { PanelSkeleton } from "@/components/dashboard/skeletons"
import { PageHeader } from "@/components/layout/page-header"
import { seriesVar } from "@/lib/colors"
import { db } from "@/lib/data"
import { DeleteSiteButton } from "./delete-site"
import { SiteForm } from "./site-form"

export const metadata: Metadata = { title: "Sites & tracking" }

export default function SitesPage() {
  return (
    <>
      <PageHeader title="Sites & tracking" description="Each app has its own site key. Add the snippet to start collecting pageviews, clicks and events." />
      <div className="grid items-start gap-6 lg:grid-cols-[340px_1fr]">
        <Panel title="New site" className="lg:sticky lg:top-8">
          <SiteForm />
        </Panel>
        <Suspense fallback={<PanelSkeleton height={260} />}>
          <SiteList />
        </Suspense>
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
        No sites yet. Create one to get a site key.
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
          description={s.domain ?? "Any domain"}
          action={<DeleteSiteButton id={s.id} name={s.name} />}
        >
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 text-xs font-medium text-muted-foreground">Site key</div>
              <div className="flex items-center gap-1 rounded-lg border bg-muted/40 py-1 pr-1 pl-3.5">
                <code className="flex-1 truncate font-mono text-[13px]">{s.siteKey}</code>
                <CopyButton value={s.siteKey} label="Copy site key" />
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-xs font-medium text-muted-foreground">Script tag, in the &lt;head&gt; of every page</div>
              <Code>{`<script defer src="${origin}/t.js" data-site="${s.siteKey}"></script>`}</Code>
            </div>
            <details className="group/d">
              <summary className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground">
                Custom events, clicks and the raw API
              </summary>
              <div className="mt-3 space-y-3 text-xs text-muted-foreground">
                <p>Send a custom event from your app:</p>
                <Code>{`window.mmp("signup_completed", { plan: "pro" })`}</Code>
                <p>Track clicks on any element (links to other sites are tracked automatically):</p>
                <Code>{`<button data-mmp-click="Start free trial">Start free trial</button>`}</Code>
                <p>Or call the API directly from a server:</p>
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
