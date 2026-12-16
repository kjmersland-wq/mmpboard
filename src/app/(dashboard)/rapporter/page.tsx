import { Suspense } from "react"
import type { Metadata } from "next"
import { PanelSkeleton } from "@/components/dashboard/skeletons"
import { PageHeader } from "@/components/layout/page-header"
import { db } from "@/lib/data"
import { ReportBuilder } from "./report-builder"

export const metadata: Metadata = { title: "Rapporter" }

export default function ReportsPage() {
  return (
    <>
      <PageHeader title="Rapporter" description="Lag en ryddig PDF-rapport for én app eller alle sammen." />
      <Suspense fallback={<PanelSkeleton height={200} />}>
        <Builder />
      </Suspense>
    </>
  )
}

async function Builder() {
  const sites = await db().listSites()
  return <ReportBuilder sites={sites.map((s) => ({ id: s.id, name: s.name }))} />
}
