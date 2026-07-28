import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RoleNav } from "@/components/RoleNav";
import { NewRequestForm } from "./new-request-form";

export default async function PlannerNew() {
  const user = await requireRole("planner");
  const supabase = createClient();
  const { data: venues } = await supabase
    .from("venues")
    .select("id, name, capacity, amenities")
    .eq("status", "active")
    .order("name", { ascending: true });

  return (
    <>
      <RoleNav email={user.email} role="planner" />
      <main className="mx-auto w-full max-w-3xl px-6 py-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">Planner · New</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Submit a booking request</h1>
        <p className="mt-1 text-sm text-slate-600">
          Pick one or more venues and we&apos;ll route the request to each venue manager.
        </p>
        <div className="card mt-6">
          <NewRequestForm venues={venues ?? []} />
        </div>
      </main>
    </>
  );
}
