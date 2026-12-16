"use server"

import { redirect } from "next/navigation"
import { checkCredentials, endSession, startSession } from "@/lib/auth"

export type LoginState = { error?: string }

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "")
  const password = String(formData.get("password") ?? "")
  const next = String(formData.get("next") ?? "/")

  if (!checkCredentials(email, password)) {
    // Slow down guessing a little.
    await new Promise((r) => setTimeout(r, 600))
    return { error: "That email and password don't match." }
  }

  await startSession(email.trim().toLowerCase())
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/")
}

export async function logout() {
  await endSession()
  redirect("/login")
}
