import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RoleNav } from "@/components/RoleNav";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateRange } from "@/lib/utils";

interface PageProps { params: { id: string }; }

export default async function PlannerRequestDetail({ params }: PageProps) {
  const user = await requireRole("planner");
  const supabase = createClient();
  const { data: request } = await supabase
    .from("requests")
    .select("id, event_name, event_type, start_date, end_date, attendee_count, status, created_at, planner_id, request_venues(status, responded_at, venue:venues(id, name, capacity))")
    .eq("id", params.id)
    .maybeSingle();

  if (!request || request.planner_id !== user.id) notFound();

  const rvs = ((request.request_venues ?? []) as unknown) as Array<{
    status: "pending" | "accepted" | "declined" | "tentative";
    responded_at: string | null;
    venue: { id: string; name: string; capacity: number } | null;
  }>;

  return (
    <>
      <RoleNav email={user.email} role="planner" />
      <main className="mx-auto w-full max-w-4xl px-6 py-8">
        <Link href="/planner" className="text-sm text-brand-600 hover:text-brand-700">Back to all requests</Link>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">Planner - Request</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">{request.event_name}</h1>
            <p className="mt-1 text-sm text-slate-600">
              {request.event_type} - {formatDateRange(request.start_date, request.end_date)} - {request.attendee_count.toLocaleString()} attendees
            </p>
          </div>
          <StatusBadge status={request.status} />
        </div>
        <div className="card mt-6">
          <h2 className="text-sm font-semibold text-slate-900">Per-venue responses</h2>
          <ul className="mt-4 divide-y divide-slate-200">
            {rvs.map((rv, idx) => (
              <li key={idx} className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">{rv.venue?.name ?? "Unknown venue"}</p>
                  <p className="text-xs text-slate-500">
                    {rv.responded_at ? "Responded " + formatDate(rv.responded_at) : "Awaiting response"}
                  </p>
                </div>
                <StatusBadge status={rv.status} />
              </li>
            ))}
          </ul>
        </div>
      </main>
    </>
  );
}

function formatDate(s: string) {
  return new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
