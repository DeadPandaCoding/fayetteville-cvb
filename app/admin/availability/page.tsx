import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RoleNav } from "@/components/RoleNav";
import { EmptyState } from "@/components/EmptyState";

const DAYS_AHEAD = 14;

type DayStatus = "open" | "hold" | "booked";

function isoDateOnly(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function rangesOverlapDay(day: Date, startsAt: string, endsAt: string): boolean {
  const dayStart = new Date(day);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(day);
  dayEnd.setHours(23, 59, 59, 999);
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  return start <= dayEnd && end >= dayStart;
}

const STATUS_STYLE: Record<DayStatus, string> = {
  open: "bg-green-500",
  hold: "bg-amber-400",
  booked: "bg-red-500",
};

const STATUS_LABEL: Record<DayStatus, string> = {
  open: "Open",
  hold: "Tentative hold",
  booked: "Booked",
};

export default async function AvailabilityGridPage() {
  const user = await requireRole("cvb_admin");
  const supabase = createClient();

  const { data: venues } = await supabase
    .from("venues")
    .select("id, name")
    .eq("status", "active")
    .order("name", { ascending: true });

  const venueIds = (venues ?? []).map((v) => v.id);

  const [{ data: busyBlocks }, { data: feeds }, { data: requestVenues }] = await Promise.all([
    venueIds.length
      ? supabase.from("venue_busy_blocks").select("venue_id, starts_at, ends_at").in("venue_id", venueIds)
      : Promise.resolve({ data: [] as { venue_id: string; starts_at: string; ends_at: string }[] }),
    venueIds.length
      ? supabase.from("venue_calendar_status").select("venue_id, last_synced_at").in("venue_id", venueIds)
      : Promise.resolve({ data: [] as { venue_id: string; last_synced_at: string | null }[] }),
    venueIds.length
      ? supabase
          .from("request_venues")
          .select("venue_id, status, requests(start_date, end_date)")
          .in("venue_id", venueIds)
          .in("status", ["accepted", "tentative"])
      : Promise.resolve({ data: [] as Array<{ venue_id: string; status: string; requests: { start_date: string; end_date: string } | null }> }),
  ]);

  const connectedVenueIds = new Set((feeds ?? []).map((f) => f.venue_id));

  const days: Date[] = Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + i);
    return d;
  });

  function statusForVenueDay(venueId: string, day: Date): DayStatus {
    const rvRows = (requestVenues ?? []).filter((rv) => rv.venue_id === venueId);
    const accepted = rvRows.filter((rv) => rv.status === "accepted");
    for (const rv of accepted) {
      const r = rv.requests as unknown as { start_date: string; end_date: string } | null;
      if (r && rangesOverlapDay(day, r.start_date, r.end_date)) return "booked";
    }

    const blocks = (busyBlocks ?? []).filter((b) => b.venue_id === venueId);
    for (const b of blocks) {
      if (rangesOverlapDay(day, b.starts_at, b.ends_at)) return "booked";
    }

    const tentative = rvRows.filter((rv) => rv.status === "tentative");
    for (const rv of tentative) {
      const r = rv.requests as unknown as { start_date: string; end_date: string } | null;
      if (r && rangesOverlapDay(day, r.start_date, r.end_date)) return "hold";
    }

    return "open";
  }

  return (
    <>
      <RoleNav email={user.email} role="cvb_admin" />
      <main className="mx-auto w-full max-w-7xl px-6 py-8">
        <Link href="/admin" className="text-xs font-semibold text-brand-600 hover:underline">
          &larr; Back to Dashboard
        </Link>
        <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-brand-600">CVB Admin</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">County-wide availability</h1>
        <p className="mt-1 text-sm text-slate-600">
          Next {DAYS_AHEAD} days across every active venue, combining synced calendars with in-app
          bookings. No calls needed to check who is open.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="h-4 w-4 rounded-sm bg-green-500 ring-1 ring-inset ring-black/10" /> Open
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-4 w-4 rounded-sm bg-amber-400 ring-1 ring-inset ring-black/10" /> Tentative hold
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-4 w-4 rounded-sm bg-red-500 ring-1 ring-inset ring-black/10" /> Booked
          </span>
        </div>

        <div className="mt-6 overflow-x-auto rounded-lg border border-slate-200">
          {!venues || venues.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No active venues yet" description="Add venues to see the availability grid." />
            </div>
          ) : (
            <table className="min-w-full border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50">
                  <th className="sticky left-0 z-10 bg-slate-50 px-3 py-2 text-left text-xs font-semibold text-slate-600">
                    Facility
                  </th>
                  {days.map((d) => (
                    <th key={isoDateOnly(d)} className="px-2 py-2 text-center text-xs font-semibold text-slate-600 whitespace-nowrap">
                      {d.toLocaleDateString(undefined, { weekday: "short", month: "numeric", day: "numeric" })}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-left text-xs font-semibold text-slate-600 whitespace-nowrap">Source</th>
                </tr>
              </thead>
              <tbody>
                {venues.map((venue) => (
                  <tr key={venue.id} className="border-t border-slate-100">
                    <td className="sticky left-0 z-10 bg-white px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                      {venue.name}
                    </td>
                    {days.map((d) => {
                      const status = statusForVenueDay(venue.id, d);
                      return (
                        <td key={isoDateOnly(d)} className="px-1.5 py-2 text-center">
                          <span
                            title={venue.name + " - " + d.toLocaleDateString() + ": " + STATUS_LABEL[status]}
                            className={`inline-block h-7 w-7 rounded-md shadow-sm ring-1 ring-inset ring-black/10 ${STATUS_STYLE[status]}`}
                          />
                        </td>
                      );
                    })}
                    <td className="px-3 py-2 text-xs text-slate-500 whitespace-nowrap">
                      {connectedVenueIds.has(venue.id) ? "Auto-synced (iCal)" : "Manual / inquiry"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>
    </>
  );
}