"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/lib/types";

interface ActionResult {
  error?: string;
}

const ALLOWED_ROLES: readonly UserRole[] = ["planner", "venue_manager", "cvb_admin"];

export async function signInAction(formData: FormData): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Email and password are required." };
  }

  const supabase = createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  return {};
}

// signUpAction intentionally does NOT write `role` to the profile. The
// handle_new_user DB trigger is the single source of truth for role. The RLS
// policy "profiles update self (cannot change role)" prevents a malicious
// client from updating their own role even via raw REST.
export async function signUpAction(formData: FormData): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const fullName = String(formData.get("full_name") ?? "").trim();
  const role = (String(formData.get("role") ?? "") as UserRole) || "planner";
  const venueId = String(formData.get("venue_id") ?? "").trim() || null;

  if (!email || !password || !fullName) {
    return { error: "Please fill in every field." };
  }
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }
  if (!ALLOWED_ROLES.includes(role)) {
    return { error: "Invalid role." };
  }
  if (role === "venue_manager" && !venueId) {
    return { error: "Venue managers must pick a venue." };
  }

  const supabase = createClient();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, role, venue_id: venueId },
    },
  });
  if (error) return { error: error.message };

  // If email confirmation is disabled (which is the dev default), the trigger
  // has already created a profile from raw_user_meta_data. Defensively
  // upsert full_name + venue_id but NEVER role - that is owned by the trigger.
  if (data.user) {
    await supabase
      .from("profiles")
      .upsert(
        {
          id: data.user.id,
          email,
          full_name: fullName,
          venue_id: venueId,
        },
        { onConflict: "id" },
      );
  }

  revalidatePath("/", "layout");
  return {};
}

export async function signOutAction() {
  const supabase = createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
