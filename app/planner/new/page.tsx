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

  const venueIds = (venues ?? []).map((v) => v.id);
  const { data: busyBlocks } = venueIds.length
    ? await supabase
        .from("venue_busy_blocks")
        .select("venue_id, starts_at, ends_at")
        .in("venue_id", venueIds)
    : { data: [] as { venue_id: string; starts_at: string; ends_at: string }[] };

  const { data: feeds } = venueIds.length
    ? await supabase.from("venue_calendar_status").select("venue_id").in("venue_id", venueIds)
    : { data: [] as { venue_id: string }[] };

  const connectedVenueIds = new Set((feeds ?? []).map((f) => f.venue_id));
  const busyByVenue: Record<string, { starts_at: string; ends_at: string }[]> = {};
  for (const b of busyBlocks ?? []) {
    (busyByVenue[b.venue_id] ??= []).push({ starts_at: b.starts_at, ends_at: b.ends_at });
  }

  return (
    <>
      <RoleNav email={user.email} role="planner" />
      <main className="mx-auto w-full max-w-3xl px-6 py-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">Planner · New</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Submit a booking request</h1>
        <p className="mt-1 text-sm text-slate-600">
          Pick one or more venues and we&apos;ll route the request to each venue manager. Availability
          hints below come from each venue&apos;s connected calendar and are a pre-screen only — the
          venue still has to accept before anything is confirmed.
        </p>
        <div className="card mt-6">
          <NewRequestForm
            venues={venues ?? []}
            busyByVenue={busyByVenue}
            connectedVenueIds={Array.from(connectedVenueIds)}
          />
        </div>
      </main>
    </>
  );
}
