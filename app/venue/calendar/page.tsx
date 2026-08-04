import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RoleNav } from "@/components/RoleNav";
import { EmptyState } from "@/components/EmptyState";
import { CalendarFeedForm } from "./calendar-feed-form";
import { formatDateRange } from "@/lib/utils";
import type { VenueBusyBlock, VenueCalendarFeed } from "@/lib/types";

export default async function VenueCalendarPage() {
  const user = await requireRole("venue_manager");

  if (!user.profile.venue_id) {
    return (
      <>
        <RoleNav email={user.email} role="venue_manager" />
        <main className="mx-auto w-full max-w-3xl px-6 py-12">
          <EmptyState
            title="No venue assigned yet"
            description="Ask a CVB admin to link one of the venues to your account before connecting a calendar."
          />
        </main>
      </>
    );
  }

  const supabase = createClient();
  const [{ data: feed }, { data: blocks }] = await Promise.all([
    supabase
      .from("venue_calendar_feeds")
      .select("*")
      .eq("venue_id", user.profile.venue_id)
      .maybeSingle(),
    supabase
      .from("venue_busy_blocks")
      .select("*")
      .eq("venue_id", user.profile.venue_id)
      .order("starts_at", { ascending: true })
      .limit(25),
  ]);

  return (
    <>
      <RoleNav email={user.email} role="venue_manager" />
      <main className="mx-auto w-full max-w-3xl px-6 py-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">Venue Manager</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Calendar sync</h1>
        <p className="mt-1 text-sm text-slate-600">
          Connect the calendar you already keep for this venue — Google Calendar, Apple/iCloud Calendar,
          Outlook, or any other tool that can produce a link ending in <code>.ics</code>. We only read
          busy/free date ranges, never event names or details, and this never auto-confirms a booking —
          you still accept or decline every request yourself in your inbox.
        </p>

        <div className="card mt-6">
          <CalendarFeedForm feed={feed as VenueCalendarFeed | null} />
        </div>

        <div className="mt-8">
          <h2 className="text-sm font-semibold text-slate-900">Upcoming synced busy dates</h2>
          <p className="mt-1 text-xs text-slate-500">
            Showing the next {blocks?.length ?? 0} synced blocks. This is what planners and CVB admins see
            when checking your venue&apos;s availability before submitting a request.
          </p>
          <div className="mt-3 space-y-2">
            {(!blocks || blocks.length === 0) && (
              <EmptyState
                title="No synced dates yet"
                description="Connect a calendar above and hit Sync now to pull in your busy dates."
              />
            )}
            {(blocks as VenueBusyBlock[] | null)?.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              >
                <span className="font-medium text-slate-800">{formatDateRange(b.starts_at, b.ends_at)}</span>
                <span className="text-xs text-slate-500">Busy</span>
              </div>
            ))}
          </div>
        </div>
      </main>
    </>
  );
}
