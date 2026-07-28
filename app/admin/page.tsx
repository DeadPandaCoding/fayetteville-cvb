import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RoleNav } from "@/components/RoleNav";
import { RequestTable, type RequestRow } from "@/components/RequestTable";
import { EmptyState } from "@/components/EmptyState";
import type { VenueResponseStatus } from "@/lib/types";

export default async function AdminHome() {
  const user = await requireRole("cvb_admin");
  const supabase = createClient();

  const { data: requests } = await supabase
    .from("requests")
    .select("id, event_name, event_type, start_date, end_date, attendee_count, status, created_at, planner:profiles!requests_planner_id_fkey(full_name, email), request_venues(status, venue:venues(name))")
    .order("created_at", { ascending: false });

  const rows: RequestRow[] = (requests ?? []).map((r) => {
    const rvs = ((r.request_venues ?? []) as unknown) as Array<{ status: VenueResponseStatus; venue: { name: string } | null }>;
    return {
      id: r.id,
      event_name: r.event_name,
      event_type: r.event_type,
      start_date: r.start_date,
      end_date: r.end_date,
      attendee_count: r.attendee_count,
      status: r.status,
      venue_summary: {
        accepted: rvs.filter((v) => v.status === "accepted").length,
        declined: rvs.filter((v) => v.status === "declined").length,
        pending: rvs.filter((v) => v.status === "pending").length,
        total: rvs.length,
      },
      detailHref: `/admin/requests/${r.id}`,
    };
  });

  return (
    <>
      <RoleNav email={user.email} role="cvb_admin" />
      <main className="mx-auto w-full max-w-7xl px-6 py-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">CVB Admin</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">All booking requests</h1>
          <p className="mt-1 text-sm text-slate-600">
            Bird&apos;s-eye view of every request, planner, and venue response.
          </p>
        </div>
        <div className="mt-8">
          <RequestTable
            rows={rows}
            emptyState={
              <EmptyState
                title="No requests yet"
                description="When planners submit requests, they will appear here."
              />
            }
          />
        </div>
      </main>
    </>
  );
}
