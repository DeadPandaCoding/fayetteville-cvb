import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RoleNav } from "@/components/RoleNav";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateRange } from "@/lib/utils";
import { EmptyState } from "@/components/EmptyState";

interface PageProps { params: { id: string }; }

export default async function AdminRequestDetail({ params }: PageProps) {
  const user = await requireRole("cvb_admin");
  const supabase = createClient();

  const { data: request } = await supabase
    .from("requests")
    .select(
      "id, event_name, event_type, start_date, end_date, attendee_count, status, created_at, planner_id, request_venues(status, responded_at, venue:venues(id, name, capacity))",
    )
    .eq("id", params.id)
    .maybeSingle();

  if (!request) notFound();

  const rvs = ((request.request_venues ?? []) as unknown) as Array<{
    status: "pending" | "accepted" | "declined" | "tentative";
    responded_at: string | null;
    venue: { id: string; name: string; capacity: number } | null;
  }>;

  // Planner info via a second small query, using the explicit FK relation
  // declared in the Database type's Relationships array.
  const { data: planner } = await supabase
    .from("profiles")
    .select("email, full_name")
    .eq("id", request.planner_id)
    .maybeSingle();

  return (
    <>
      <RoleNav email={user.email} role="cvb_admin" />
      <main className="mx-auto w-full max-w-4xl px-6 py-8">
        <Link href="/admin" className="text-sm text-brand-600 hover:text-brand-700">
          Back to all requests
        </Link>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
              CVB Admin - Request
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">{request.event_name}</h1>
            <p className="mt-1 text-sm text-slate-600">
              {request.event_type} - {formatDateRange(request.start_date, request.end_date)} - {request.attendee_count.toLocaleString()} attendees
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Planner: {planner?.full_name ?? planner?.email ?? "Unknown"}
            </p>
          </div>
          <StatusBadge status={request.status} />
        </div>

        <div className="card mt-6">
          <h2 className="text-sm font-semibold text-slate-900">Per-venue responses</h2>
          {rvs.length === 0 ? (
            <div className="mt-4">
              <EmptyState title="No venues on this request" />
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-200">
              {rvs.map((rv, idx) => (
                <li key={idx} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {rv.venue?.name ?? "Unknown venue"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {rv.responded_at
                        ? "Responded " + formatDate(rv.responded_at)
                        : "Awaiting response"}
                    </p>
                  </div>
                  <StatusBadge status={rv.status} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </>
  );
}

function formatDate(s: string) {
  return new Date(s).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
