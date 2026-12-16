"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { requireUser } from "@/lib/auth"
import { db, isDemoMode } from "@/lib/data"
import { runPolarSync } from "@/lib/python"

const schema = z.object({
  name: z.string().trim().min(1, "Gi nettstedet et navn").max(80),
  domain: z
    .string()
    .trim()
    .max(253)
    .transform((v) => v.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "").toLowerCase())
    .refine((v) => v === "" || /^[a-z0-9.-]+\.[a-z]{2,}$/.test(v), "Bruk et domene som minapp.no"),
})

export type SiteFormState = { ok?: boolean; error?: string }

export async function createSite(_prev: SiteFormState, formData: FormData): Promise<SiteFormState> {
  await requireUser()
  if (isDemoMode) return { error: "Demomodus: Supabase er ikke koblet til, så dette ville ikke blitt lagret. Se banneret øverst." }
  const parsed = schema.safeParse({ name: formData.get("name") ?? "", domain: formData.get("domain") ?? "" })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Ugyldig verdi" }
  try {
    await db().createSite({ name: parsed.data.name, domain: parsed.data.domain || null })
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Kunne ikke opprette nettstedet." }
  }
  revalidatePath("/", "layout")
  return { ok: true }
}

export async function deleteSite(id: string) {
  await requireUser()
  await db().deleteSite(id)
  revalidatePath("/", "layout")
}

export async function setProductSite(productId: string, siteId: string | null) {
  await requireUser()
  await db().setPolarProductSite(productId, siteId)
  revalidatePath("/", "layout")
}

export async function syncPolarNow(): Promise<{ ok: boolean; message: string }> {
  await requireUser()
  if (isDemoMode) return { ok: false, message: "Supabase må være koblet til før Polar-data kan lagres." }
  const r = await runPolarSync()
  revalidatePath("/", "layout")
  if (!r.ok) return { ok: false, message: r.error }
  if (!r.data.ok) return { ok: false, message: r.data.error ?? "Synkroniseringen feilet." }
  const c = r.data.counts ?? {}
  return { ok: true, message: `Hentet ${c.products ?? 0} produkter, ${c.subscriptions ?? 0} abonnementer og ${c.orders ?? 0} ordre.` }
}
