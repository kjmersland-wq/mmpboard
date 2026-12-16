"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { requireUser } from "@/lib/auth"
import { db, isDemoMode } from "@/lib/data"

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
