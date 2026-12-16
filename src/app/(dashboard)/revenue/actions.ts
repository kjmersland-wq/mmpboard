"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/data"

const schema = z.object({
  siteId: z.string().min(1, "Choose a site"),
  amount: z.coerce.number().positive("Enter an amount above 0").max(100_000_000),
  currency: z.string().regex(/^[A-Z]{3}$/, "Use a 3-letter currency code"),
  type: z.enum(["subscription", "one_time"]),
  planName: z.string().max(120).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
})

export type RevenueFormState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> }

export async function addRevenue(_prev: RevenueFormState, formData: FormData): Promise<RevenueFormState> {
  await requireUser()
  const parsed = schema.safeParse({
    siteId: formData.get("siteId"),
    amount: formData.get("amount"),
    currency: String(formData.get("currency") ?? "").toUpperCase(),
    type: formData.get("type"),
    planName: String(formData.get("planName") ?? "").trim() || undefined,
    date: formData.get("date"),
  })
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message
    return { error: "Check the highlighted fields.", fieldErrors }
  }
  try {
    await db().createRevenue({ ...parsed.data, planName: parsed.data.planName ?? null })
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save the entry." }
  }
  revalidatePath("/", "layout")
  return { ok: true }
}

export async function deleteRevenue(id: string) {
  await requireUser()
  await db().deleteRevenue(id)
  revalidatePath("/", "layout")
}
