import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RoleNav } from "@/components/RoleNav";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/EmptyState";
import { formatDateRange } from "@/lib/utils";
import { respondToVenueAction } from "@/app/actions/requests";

export default async function VenueInbox() {
  const user = await requireRole("venue_manager");
  if (!user.profile.venue_id) {
    return (
      <>
        <RoleNav email={user.email} role="venue_manager" />
        <main className="mx-auto w-full max-w-3xl px-6 py-12">
          <EmptyState
            title="No venue assigned yet"
            description="Ask a CVB admin to link one of the venues to your account. Once linked, incoming requests will appear here."
          />
        </main>
      </>
    );
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("request_venues")
    .select(`
      id,
      status,
      responded_at,
      request:requests (
        id,
        event_name,
        event_type,
        start_date,
        end_date,
        attendee_count,
        status,
        planner:profiles (
          email,
          full_name
        )
      )
    `)
    .eq("venue_id", user.profile.venue_id)
    .order("responded_at", { ascending: false, nullsFirst: true });

  const items = data ?? [];

  return (
    <>
      <RoleNav email={user.email} role="venue_manager" />
      <main className="mx-auto w-full max-w-7xl px-6 py-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">Venue Manager</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Inbox</h1>
          <p className="mt-1 text-sm text-slate-600">
            Accept or decline incoming booking requests for your venue.
          </p>
        </div>

        {error && <p className="mt-6 text-sm text-red-600">{error.message}</p>}

        <div className="mt-8 space-y-3">
          {items.length === 0 && (
            <EmptyState
              title="Inbox is empty"
              description="When a planner submits a request for your venue, it will appear here."
            />
          )}
          {items.map((row) => {
            const r = row.request as unknown as {
              id: string;
              event_name: string;
              event_type: string;
              start_date: string;
              end_date: string;
              attendee_count: number;
              status: string;
              planner: { email: string; full_name: string | null } | null;
            } | null;

            const planner = r?.planner;

            return (
              <article key={row.id} className="card flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold text-slate-900">{r?.event_name ?? "Untitled"}</h2>
                    <StatusBadge status={row.status} />
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    {r?.event_type} - {formatDateRange(r?.start_date ?? "", r?.end_date ?? "")} - {r?.attendee_count?.toLocaleString()} attendees
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    From {planner?.full_name ?? planner?.email ?? "Unknown planner"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link href={`/venue/requests/${r?.id}`} className="btn-secondary text-xs">View details</Link>
                  {row.status === "pending" && (
                    <form action={async () => {
                      "use server";
                      await respondToVenueAction({ request_id: r!.id, venue_id: user.profile.venue_id!, response: "accepted" });
                    }}>
                      <button className="btn-primary text-xs">Accept</button>
                    </form>
                  )}
                  {row.status === "pending" && (
                    <form action={async () => {
                      "use server";
                      await respondToVenueAction({ request_id: r!.id, venue_id: user.profile.venue_id!, response: "declined" });
                    }}>
                      <button className="btn-danger text-xs">Decline</button>
                    </form>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </main>
    </>
  );
}