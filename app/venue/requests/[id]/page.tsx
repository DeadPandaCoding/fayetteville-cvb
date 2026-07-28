import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RoleNav } from "@/components/RoleNav";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateRange } from "@/lib/utils";
import { respondToVenueAction } from "@/app/actions/requests";

interface PageProps { params: { id: string }; }

export default async function VenueRequestDetail({ params }: PageProps) {
  const user = await requireRole("venue_manager");
  if (!user.profile.venue_id) notFound();

  const supabase = createClient();
  const { data: rv } = await supabase
    .from("request_venues")
    .select("status, responded_at, request:requests(id, event_name, event_type, start_date, end_date, attendee_count, status), planner:profiles!requests_planner_id_fkey(email, full_name)")
    .eq("request_id", params.id)
    .eq("venue_id", user.profile.venue_id)
    .maybeSingle();

  if (!rv) notFound();

  const r = rv.request as unknown as { id: string; event_name: string; event_type: string; start_date: string; end_date: string; attendee_count: number; status: string };
  const planner = rv.planner as unknown as { email: string; full_name: string | null } | null;

  return (
    <>
      <RoleNav email={user.email} role="venue_manager" />
      <main className="mx-auto w-full max-w-3xl px-6 py-8">
        <Link href="/venue" className="text-sm text-brand-600 hover:text-brand-700">Back to inbox</Link>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">Venue Manager - Request</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">{r.event_name}</h1>
            <p className="mt-1 text-sm text-slate-600">
              {r.event_type} - {formatDateRange(r.start_date, r.end_date)} - {r.attendee_count.toLocaleString()} attendees
            </p>
            <p className="mt-2 text-xs text-slate-500">
              From {planner?.full_name ?? planner?.email ?? "Unknown planner"}
            </p>
          </div>
          <StatusBadge status={rv.status} />
        </div>

        {rv.status === "pending" && (
          <div className="mt-6 flex gap-2">
            <form action={async () => {
              "use server";
              await respondToVenueAction({ request_id: r.id, venue_id: user.profile.venue_id!, response: "accepted" });
              const { redirect } = await import("next/navigation");
              redirect("/venue");
            }}>
              <button className="btn-primary">Accept request</button>
            </form>
            <form action={async () => {
              "use server";
              await respondToVenueAction({ request_id: r.id, venue_id: user.profile.venue_id!, response: "declined" });
              const { redirect } = await import("next/navigation");
              redirect("/venue");
            }}>
              <button className="btn-danger">Decline request</button>
            </form>
          </div>
        )}

        {rv.status !== "pending" && (
          <p className="mt-6 text-sm text-slate-600">
            You responded {rv.responded_at ? new Date(rv.responded_at).toLocaleString() : "recently"}.
          </p>
        )}
      </main>
    </>
  );
}
