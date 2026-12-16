import { Document, Page, Path, Rect, StyleSheet, Svg, Text, View, Line, G } from "@react-pdf/renderer"
import { seriesHex } from "@/lib/colors"
import {
  formatCurrency as fmtCurrency,
  formatDate,
  formatDay as fmtDay,
  formatNumber as fmtNumber,
  formatPercent as fmtPercent,
  percentChange,
} from "@/lib/format"
import { formatSecondary as fmtSecondary } from "@/lib/money"
import type { ReportData } from "./data"

// The built-in PDF font lacks a few characters Norwegian number formatting uses.
const pdfSafe = (s: string) => s.replace(/\u202f/g, "\u00a0").replace(/\u2212/g, "-")
const formatCurrency = (...a: Parameters<typeof fmtCurrency>) => pdfSafe(fmtCurrency(...a))
const formatNumber = (...a: Parameters<typeof fmtNumber>) => pdfSafe(fmtNumber(...a))
const formatPercent = (...a: Parameters<typeof fmtPercent>) => pdfSafe(fmtPercent(...a))
const formatDay = (...a: Parameters<typeof fmtDay>) => pdfSafe(fmtDay(...a))
const formatSecondary = (...a: Parameters<typeof fmtSecondary>) => {
  const v = fmtSecondary(...a)
  return v ? pdfSafe(v) : v
}

const C = {
  ink: "#16171a",
  muted: "#6b6f76",
  faint: "#9a9ea5",
  line: "#e6e7ea",
  soft: "#f5f6f7",
  blue: "#257de0",
  orange: "#f47230",
  aqua: "#00b894",
  pos: "#006c10",
  neg: "#c42b2c",
}

const s = StyleSheet.create({
  page: { paddingTop: 96, paddingBottom: 56, paddingHorizontal: 44, fontFamily: "Helvetica", fontSize: 9, color: C.ink, lineHeight: 1.35 },
  header: { position: "absolute", top: 36, left: 44, right: 44, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: C.line },
  brand: { flexDirection: "row", alignItems: "center", gap: 6 },
  brandMark: { width: 14, height: 14, borderRadius: 3, backgroundColor: C.ink },
  brandText: { fontFamily: "Helvetica-Bold", fontSize: 10 },
  title: { fontFamily: "Helvetica-Bold", fontSize: 20, lineHeight: 1.2, letterSpacing: -0.3 },
  subtitle: { color: C.muted, marginTop: 6, fontSize: 10, lineHeight: 1.3 },
  meta: { textAlign: "right", color: C.muted, fontSize: 8 },
  section: { marginTop: 22 },
  h2: { fontFamily: "Helvetica-Bold", fontSize: 11, marginBottom: 2 },
  caption: { color: C.muted, fontSize: 8, marginBottom: 10 },
  kpiRow: { flexDirection: "row", gap: 8, marginTop: 18 },
  kpi: { flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 10 },
  kpiLabel: { color: C.muted, fontSize: 7.5, textTransform: "uppercase", letterSpacing: 0.5 },
  kpiValue: { fontFamily: "Helvetica-Bold", fontSize: 15, marginTop: 6, letterSpacing: -0.2 },
  kpiDelta: { fontSize: 7.5, marginTop: 4 },
  table: { borderWidth: 1, borderColor: C.line, borderRadius: 6 },
  tr: { flexDirection: "row", borderTopWidth: 1, borderTopColor: C.line, paddingVertical: 6, paddingHorizontal: 10 },
  th: { flexDirection: "row", paddingVertical: 6, paddingHorizontal: 10, backgroundColor: C.soft, borderTopLeftRadius: 6, borderTopRightRadius: 6 },
  thText: { color: C.muted, fontSize: 7.5, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 0.4 },
  num: { textAlign: "right" },
  legend: { flexDirection: "row", gap: 12, marginBottom: 6 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4, color: C.muted, fontSize: 7.5 },
  footer: { position: "absolute", bottom: 24, left: 44, right: 44, flexDirection: "row", justifyContent: "space-between", color: C.faint, fontSize: 7.5 },
  twoCol: { flexDirection: "row", gap: 14 },
  col: { flex: 1 },
  dot: { width: 6, height: 6, borderRadius: 3 },
})

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

function Delta({ current, previous }: { current: number; previous: number }) {
  const c = percentChange(current, previous)
  if (c === null) return <Text style={[s.kpiDelta, { color: C.muted }]}>Ny denne perioden</Text>
  return (
    <Text style={[s.kpiDelta, { color: Math.abs(c) < 0.05 ? C.muted : c > 0 ? C.pos : C.neg }]}>
      {formatPercent(c)} <Text style={{ color: C.faint }}>mot forrige periode</Text>
    </Text>
  )
}

function Kpi({ label, value, current, previous, secondary }: { label: string; value: string; current: number; previous: number; secondary?: string | null }) {
  return (
    <View style={s.kpi}>
      <Text style={s.kpiLabel}>{label}</Text>
      <Text style={s.kpiValue}>{value}</Text>
      {secondary ? <Text style={[s.kpiDelta, { color: C.muted }]}>({secondary})</Text> : null}
      <Delta current={current} previous={previous} />
    </View>
  )
}

function niceMax(v: number) {
  if (v <= 0) return 1
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p
}

const shortNum = (v: number) => (v >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${+(v / 1e3).toFixed(1)}k` : `${Math.round(v)}`)

/** Simple line chart drawn with SVG primitives. */
function LineChartPdf({
  data,
  series,
  width = 507,
  height = 150,
  currency,
}: {
  data: Record<string, number | string>[]
  series: { key: string; name: string; color: string }[]
  width?: number
  height?: number
  currency?: string
}) {
  const padL = 34
  const padB = 16
  const padT = 8
  const w = width - padL
  const h = height - padB - padT
  const max = niceMax(Math.max(1, ...data.flatMap((d) => series.map((sr) => Number(d[sr.key]) || 0))))
  const x = (i: number) => padL + (data.length <= 1 ? w / 2 : (i / (data.length - 1)) * w)
  const y = (v: number) => padT + h - (v / max) * h
  const ticks = [0, 0.5, 1].map((t) => t * max)
  const labelEvery = Math.max(1, Math.ceil(data.length / 7))
  const prefix = currency ? formatCurrency(0, currency).replace(/[\d.,\s]/g, "") : ""

  return (
    <View>
      {series.length > 1 && (
        <View style={s.legend}>
          {series.map((sr) => (
            <View key={sr.key} style={s.legendItem}>
              <View style={{ width: 10, height: 2, backgroundColor: sr.color }} />
              <Text>{sr.name}</Text>
            </View>
          ))}
        </View>
      )}
      <Svg width={width} height={height}>
        {ticks.map((t) => (
          <G key={t}>
            <Line x1={padL} x2={width} y1={y(t)} y2={y(t)} stroke={C.line} strokeWidth={0.75} />
            <Text x={padL - 5} y={y(t) + 2.5} style={{ fontSize: 6.5, color: C.faint }} textAnchor="end">
              {`${prefix}${shortNum(t)}`}
            </Text>
          </G>
        ))}
        {series.map((sr) => {
          const d = data.map((row, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(Number(row[sr.key]) || 0).toFixed(1)}`).join(" ")
          return <Path key={sr.key} d={d} stroke={sr.color} strokeWidth={1.5} fill="none" />
        })}
        {data.map((row, i) =>
          i % labelEvery === 0 ? (
            <Text key={i} x={x(i)} y={height - 3} style={{ fontSize: 6.5, color: C.faint }} textAnchor="middle">
              {formatDay(String(row.day))}
            </Text>
          ) : null,
        )}
      </Svg>
    </View>
  )
}

/** Horizontal bars with labels, for comparing apps or plans. */
function HBarsPdf({ rows, currency, width = 507 }: { rows: { label: string; value: number; color: string }[]; currency?: string; width?: number }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  const labelW = 110
  const valueW = 70
  const barW = width - labelW - valueW
  return (
    <View>
      {rows.map((r) => (
        <View key={r.label} style={{ flexDirection: "row", alignItems: "center", marginBottom: 5 }}>
          <Text style={{ width: labelW, color: C.ink }}>{r.label}</Text>
          <Svg width={barW} height={10}>
            <Rect x={0} y={1} width={barW} height={8} fill={C.soft} rx={2} />
            <Rect x={0} y={1} width={Math.max(2, (r.value / max) * barW)} height={8} fill={r.color} rx={2} />
          </Svg>
          <Text style={{ width: valueW, textAlign: "right", fontFamily: "Helvetica-Bold" }}>
            {currency ? formatCurrency(r.value, currency) : formatNumber(r.value)}
          </Text>
        </View>
      ))}
    </View>
  )
}

function Table({ head, rows, widths }: { head: string[]; rows: (string | number)[][]; widths: number[] }) {
  return (
    <View style={s.table}>
      <View style={s.th}>
        {head.map((h, i) => (
          <Text key={h} style={[s.thText, { flex: widths[i] }, i > 0 ? s.num : {}]}>{h}</Text>
        ))}
      </View>
      {rows.length === 0 ? (
        <View style={s.tr}><Text style={{ color: C.muted }}>Ingen data i denne perioden.</Text></View>
      ) : (
        rows.map((r, ri) => (
          <View key={ri} style={s.tr} wrap={false}>
            {r.map((cell, i) => (
              <Text key={i} style={[{ flex: widths[i] }, i > 0 ? s.num : {}]}>{String(cell)}</Text>
            ))}
          </View>
        ))
      )}
    </View>
  )
}

function Section({ title, caption, children, break: pageBreak }: { title: string; caption?: string; children: React.ReactNode; break?: boolean }) {
  return (
    <View style={s.section} break={pageBreak}>
      <View wrap={false}>
        <Text style={s.h2}>{title}</Text>
        {caption ? <Text style={s.caption}>{caption}</Text> : <View style={{ height: 8 }} />}
      </View>
      {children}
    </View>
  )
}

// ---------------------------------------------------------------------------
// Report sections
// ---------------------------------------------------------------------------

function TrafficSections({ r }: { r: ReportData }) {
  const single = r.perSite.length === 1
  return (
    <>
      <View style={s.kpiRow}>
        <Kpi label="Sidevisninger" value={formatNumber(r.kpis.pageviews.value)} current={r.kpis.pageviews.value} previous={r.kpis.pageviews.previous} />
        <Kpi label="Unike besøkende" value={formatNumber(r.kpis.visitors.value)} current={r.kpis.visitors.value} previous={r.kpis.visitors.previous} />
        <Kpi label="Klikk" value={formatNumber(r.kpis.clicks.value)} current={r.kpis.clicks.value} previous={r.kpis.clicks.previous} />
      </View>

      <Section title="Trafikk over tid" caption="Sidevisninger og unike besøkende per dag">
        <LineChartPdf
          data={r.traffic}
          series={[
            { key: "pageviews", name: "Sidevisninger", color: C.blue },
            { key: "visitors", name: "Unike besøkende", color: C.orange },
          ]}
        />
      </Section>

      {!single && (
        <Section title="Per app" caption="Trafikk per app, med endring fra forrige periode">
          <Table
            head={["App", "Sidevisninger", "Endring", "Besøkende", "Klikk"]}
            widths={[3, 1.4, 1.2, 1.4, 1.2]}
            rows={r.perSite.map((p) => {
              const c = percentChange(p.pageviews, p.prevPageviews)
              return [p.name, formatNumber(p.pageviews), c === null ? "Ny" : formatPercent(c), formatNumber(p.visitors), formatNumber(p.clicks)]
            })}
          />
        </Section>
      )}

      {r.perSite.map((p) => (
        <View key={p.name} wrap={false} style={s.section}>
          <Text style={s.h2}>{single ? "Mest besøkte sider og kilder" : p.name}</Text>
          <Text style={s.caption}>{single ? "Sidene med flest visninger og hvor de besøkende kom fra" : "Mest besøkte sider og kilder"}</Text>
          <View style={s.twoCol}>
            <View style={s.col}>
              <Table head={["Side", "Visninger"]} widths={[3, 1]} rows={p.pages.map((pg) => [pg.path, formatNumber(pg.pageviews)])} />
            </View>
            <View style={s.col}>
              <Table head={["Kilde", "Visninger"]} widths={[3, 1]} rows={p.sources.map((so) => [so.source === "Direct" ? "Direkte / ukjent" : so.source, formatNumber(so.pageviews)])} />
            </View>
          </View>
        </View>
      ))}
    </>
  )
}

function RevenueSections({ r, breakBefore }: { r: ReportData; breakBefore?: boolean }) {
  const money = (v: number) => formatCurrency(v, r.currency)
  const total = r.split.subscription + r.split.oneTime
  const plans = r.perSite.flatMap((p) => p.plans.map((pl) => ({ ...pl, site: p.name })))
  plans.sort((a, b) => b.subscription + b.oneTime - (a.subscription + a.oneTime))

  return (
    <>
      <View style={s.kpiRow} break={breakBefore}>
        <Kpi label="Inntekter" value={money(r.kpis.revenue.value)} secondary={formatSecondary(r.kpis.revenue.value, r.money)} current={r.kpis.revenue.value} previous={r.kpis.revenue.previous} />
        <Kpi label="MRR (per måned)" value={money(r.kpis.mrr.value)} secondary={formatSecondary(r.kpis.mrr.value, r.money)} current={r.kpis.mrr.value} previous={r.kpis.mrr.previous} />
        <View style={s.kpi}>
          <Text style={s.kpiLabel}>Andel abonnement</Text>
          <Text style={s.kpiValue}>{total ? `${Math.round((r.split.subscription / total) * 100)}%` : "—"}</Text>
          <Text style={[s.kpiDelta, { color: C.muted }]}>
            {money(r.split.subscription)} abonnement · {money(r.split.oneTime)} engangskjøp
          </Text>
        </View>
      </View>

      <Section title="Inntekter over tid" caption={`Akkumulerte inntekter i ${r.currency}`}>
        <LineChartPdf
          data={r.revenueByDay}
          series={[
            { key: "total", name: "Totalt", color: C.blue },
            { key: "subscription", name: "Abonnementer", color: C.aqua },
          ]}
          currency={r.currency}
        />
      </Section>

      {r.perSite.length > 1 && (
        <Section title="Inntekter per app">
          <HBarsPdf
            rows={[...r.perSite].sort((a, b) => b.revenue - a.revenue).map((p) => ({ label: p.name, value: p.revenue, color: seriesHex(p.color) }))}
            currency={r.currency}
          />
          <View style={{ height: 10 }} />
          <Table
            head={["App", "Inntekter", "Endring", "Abonnement", "Engangskjøp", "MRR"]}
            widths={[2.4, 1.3, 1, 1.4, 1.2, 1.2]}
            rows={r.perSite.map((p) => {
              const c = percentChange(p.revenue, p.prevRevenue)
              return [p.name, money(p.revenue), c === null ? "Ny" : formatPercent(c), money(p.subscription), money(p.oneTime), money(p.mrr)]
            })}
          />
        </Section>
      )}

      <Section title="Inntekter per plan" caption="Abonnement og engangskjøp per plan">
        <Table
          head={r.perSite.length > 1 ? ["Plan", "App", "Poster", "Abonnement", "Engangskjøp", "Totalt"] : ["Plan", "Poster", "Abonnement", "Engangskjøp", "Totalt"]}
          widths={r.perSite.length > 1 ? [2, 2, 0.8, 1.3, 1.2, 1.2] : [2.4, 0.8, 1.3, 1.2, 1.2]}
          rows={plans.map((p) =>
            r.perSite.length > 1
              ? [p.plan, p.site, p.count, money(p.subscription), money(p.oneTime), money(p.subscription + p.oneTime)]
              : [p.plan, p.count, money(p.subscription), money(p.oneTime), money(p.subscription + p.oneTime)],
          )}
        />
      </Section>
    </>
  )
}

// ---------------------------------------------------------------------------
// Document
// ---------------------------------------------------------------------------

export function ReportDocument({ r }: { r: ReportData }) {
  const periodText = `${formatDate(new Date(`${r.period.from}T00:00:00`), "d. MMM yyyy")} – ${formatDate(new Date(`${r.period.to}T00:00:00`), "d. MMM yyyy")}`
  return (
    <Document title={`${r.title} · ${r.scope} · ${r.period.label}`} author="MMP Board" creator="MMP Board">
      <Page size="A4" style={s.page}>
        <View style={s.header} fixed>
          <View>
            <View style={s.brand}>
              <View style={s.brandMark} />
              <Text style={s.brandText}>MMP Board</Text>
            </View>
          </View>
          <View>
            <Text style={s.meta}>{r.scope}</Text>
            <Text style={s.meta}>{periodText}</Text>
          </View>
        </View>

        <Text style={s.title}>{r.type === "monthly" ? `Månedsrapport ${r.period.label.toLowerCase()}` : r.title}</Text>
        <Text style={s.subtitle}>
          {r.scope} · {r.type === "monthly" ? "Trafikk og inntekter" : periodText}
          {r.demo ? " · Demodata" : ""}
        </Text>

        {(r.type === "traffic" || r.type === "monthly") && <TrafficSections r={r} />}
        {r.type === "monthly" && <Text style={[s.title, { fontSize: 15 }]} break>Inntekter</Text>}
        {(r.type === "revenue" || r.type === "monthly") && <RevenueSections r={r} />}

        <View style={s.footer} fixed>
          <Text>Laget {formatDate(r.generatedAt, "d. MMM yyyy 'kl.' HH:mm")} · Beløp i {r.currency} ({pdfSafe(r.fxNote)})</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  )
}
