import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RoleNav } from "@/components/RoleNav";
import { RequestTable, type RequestRow } from "@/components/RequestTable";
import { EmptyState } from "@/components/EmptyState";
import type { VenueResponseStatus } from "@/lib/types";

export default async function PlannerHome() {
  const user = await requireRole("planner");
  const supabase = createClient();

  // Pull the planner's requests along with their per-venue responses.
  const { data: requests } = await supabase
    .from("requests")
    .select(
      "id, event_name, event_type, start_date, end_date, attendee_count, status, created_at, request_venues(status)",
    )
    .eq("planner_id", user.id)
    .order("created_at", { ascending: false });

  const rows: RequestRow[] = (requests ?? []).map((r) => {
    const rvs = (r.request_venues ?? []) as Array<{ status: VenueResponseStatus }>;
    const summary = {
      accepted: rvs.filter((v) => v.status === "accepted").length,
      declined: rvs.filter((v) => v.status === "declined").length,
      pending: rvs.filter((v) => v.status === "pending").length,
      total: rvs.length,
    };
    return {
      id: r.id,
      event_name: r.event_name,
      event_type: r.event_type,
      start_date: r.start_date,
      end_date: r.end_date,
      attendee_count: r.attendee_count,
      status: r.status,
      venue_summary: summary,
      detailHref: `/planner/requests/${r.id}`,
    };
  });

  return (
    <>
      <RoleNav email={user.email} role="planner" />
      <main className="mx-auto w-full max-w-7xl px-6 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">Planner</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">My booking requests</h1>
            <p className="mt-1 text-sm text-slate-600">
              Submit a new request or follow up on the status of existing ones.
            </p>
          </div>
          <Link href="/planner/new" className="btn-primary">New booking request</Link>
        </div>
        <div className="mt-8">
          <RequestTable
            rows={rows}
            emptyState={
              <EmptyState
                title="No requests yet"
                description="When you submit a booking request, it will appear here with live venue responses."
                action={<Link href="/planner/new" className="btn-primary">Submit your first request</Link>}
              />
            }
          />
        </div>
      </main>
    </>
  );
}
