import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/lib/types";

export interface CurrentUser {
  id: string;
  email: string;
  profile: Profile;
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error || !profile) return null;

  return {
    id: user.id,
    email: user.email ?? profile.email,
    profile: profile as Profile,
  };
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireRole(role: UserRole): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.profile.role !== role) {
    redirect(roleHome(user.profile.role));
  }
  return user;
}

export function roleHome(role: UserRole): string {
  switch (role) {
    case "planner":
      return "/planner";
    case "venue_manager":
      return "/venue";
    case "cvb_admin":
      return "/admin";
  }
}
