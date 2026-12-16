import { renderToBuffer } from "@react-pdf/renderer"
import { NextResponse, type NextRequest } from "next/server"
import { requireUser } from "@/lib/auth"
import { buildReport, REPORT_TYPES, type ReportType } from "@/lib/reports/data"
import { ReportDocument } from "@/lib/reports/pdf"

/** GET /api/reports/traffic|revenue|monthly?site=&from=&to=&month= */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/reports/[type]">) {
  await requireUser()
  const { type } = await ctx.params
  if (!(type in REPORT_TYPES)) return NextResponse.json({ error: "Ukjent rapporttype" }, { status: 404 })

  const q = request.nextUrl.searchParams
  const report = await buildReport({
    type: type as ReportType,
    siteId: q.get("site") || undefined,
    from: q.get("from") || undefined,
    to: q.get("to") || undefined,
    month: q.get("month") || undefined,
  })

  const pdf = await renderToBuffer(<ReportDocument r={report} />)
  const slug = report.scope.toLowerCase().replace(/æ/g, "ae").replace(/ø/g, "o").replace(/å/g, "a").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
  const typeName = { traffic: "trafikk", revenue: "inntekter", monthly: "maned" }[type as ReportType]
  const filename = `mmp-${typeName}-${slug}-${report.type === "monthly" ? report.period.from.slice(0, 7) : `${report.period.from}_${report.period.to}`}.pdf`

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${q.get("inline") ? "inline" : "attachment"}; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  })
}
