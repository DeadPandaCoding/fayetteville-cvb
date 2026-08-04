import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RoleNav } from "@/components/RoleNav";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateRange } from "@/lib/utils";
import { respondToVenueAction } from "@/app/actions/requests";

interface PageProps {
  params: {
    id: string;
  };
}

export default async function VenueRequestDetailPage({ params }: PageProps) {
  const user = await requireRole("venue_manager");

  if (!user.profile.venue_id) {
    redirect("/venue");
  }

  const requestId = params.id;
  const supabase = createClient();

  const { data: request, error: reqError } = await supabase
    .from("requests")
    .select("*")
    .eq("id", requestId)
    .single();

  if (reqError || !request) {
    notFound();
  }

  const { data: requestVenue } = await supabase
    .from("request_venues")
    .select("*")
    .eq("request_id", requestId)
    .eq("venue_id", user.profile.venue_id)
    .single();

  let planner: { full_name: string | null; email: string; company_name?: string | null; phone?: string | null } | null = null;
  if (request.planner_id) {
    const { data: plannerData } = await supabase
      .from("profiles")
      .select("full_name, email, company_name, phone")
      .eq("id", request.planner_id)
      .single();

    planner = plannerData;
  }

  const venueStatus = requestVenue?.status ?? "pending";

  return (
    <>
      <RoleNav email={user.email} role="venue_manager" />
      <main className="mx-auto w-full max-w-5xl px-6 py-8">
        <div className="mb-6">
          <Link href="/venue" className="text-xs font-semibold text-brand-600 hover:underline">
            &larr; Back to Inbox
          </Link>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{request.event_name}</h1>
              <p className="mt-1 text-sm text-slate-600">
                {request.event_type} &bull; {formatDateRange(request.start_date, request.end_date)}
              </p>
            </div>
            <StatusBadge status={venueStatus} />
          </div>
        </div>

        <div className="space-y-6">
          <div className="card space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 border-b pb-2">Event Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-xs font-medium text-slate-500 block">Attendee Count</span>
                <span className="font-medium text-slate-900">{request.attendee_count?.toLocaleString()} guests</span>
              </div>
              <div>
                <span className="text-xs font-medium text-slate-500 block">Event Dates</span>
                <span className="font-medium text-slate-900">{formatDateRange(request.start_date, request.end_date)}</span>
              </div>
              <div>
                <span className="text-xs font-medium text-slate-500 block">Event Type</span>
                <span className="font-medium text-slate-900">{request.event_type}</span>
              </div>
            </div>
          </div>

          <div className="card space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 border-b pb-2">Planner Contact Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-xs font-medium text-slate-500 block">Full Name</span>
                <span className="font-medium text-slate-900">{planner?.full_name ?? "N/A"}</span>
              </div>
              <div>
                <span className="text-xs font-medium text-slate-500 block">Email Address</span>
                <span className="font-medium text-slate-900">{planner?.email ?? "N/A"}</span>
              </div>
              {planner?.company_name && (
                <div>
                  <span className="text-xs font-medium text-slate-500 block">Company</span>
                  <span className="font-medium text-slate-900">{planner.company_name}</span>
                </div>
              )}
              {planner?.phone && (
                <div>
                  <span className="text-xs font-medium text-slate-500 block">Phone</span>
                  <span className="font-medium text-slate-900">{planner.phone}</span>
                </div>
              )}
            </div>
          </div>

          {venueStatus === "pending" && (
            <div className="card bg-slate-50 border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Respond to Request</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Accept or decline outright, or place a tentative hold if you need more time to check
                  before committing either way.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <form action={async () => {
                  "use server";
                  await respondToVenueAction({
                    request_id: requestId,
                    venue_id: user.profile.venue_id!,
                    response: "declined",
                  });
                }}>
                  <button type="submit" className="btn-danger text-xs px-4 py-2">Decline Request</button>
                </form>
                <form action={async () => {
                  "use server";
                  await respondToVenueAction({
                    request_id: requestId,
                    venue_id: user.profile.venue_id!,
                    response: "tentative",
                  });
                }}>
                  <button type="submit" className="btn-secondary text-xs px-4 py-2">Place Tentative Hold</button>
                </form>
                <form action={async () => {
                  "use server";
                  await respondToVenueAction({
                    request_id: requestId,
                    venue_id: user.profile.venue_id!,
                    response: "accepted",
                  });
                }}>
                  <button type="submit" className="btn-primary text-xs px-4 py-2">Accept Request</button>
                </form>
              </div>
            </div>
          )}

          {venueStatus === "tentative" && (
            <div className="card bg-amber-50 border-amber-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Tentative hold in place</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  This date is being held but not yet finalized. Confirm once you're sure, or release the
                  hold if it's no longer needed.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <form action={async () => {
                  "use server";
                  await respondToVenueAction({
                    request_id: requestId,
                    venue_id: user.profile.venue_id!,
                    response: "declined",
                  });
                }}>
                  <button type="submit" className="btn-danger text-xs px-4 py-2">Release Hold / Decline</button>
                </form>
                <form action={async () => {
                  "use server";
                  await respondToVenueAction({
                    request_id: requestId,
                    venue_id: user.profile.venue_id!,
                    response: "accepted",
                  });
                }}>
                  <button type="submit" className="btn-primary text-xs px-4 py-2">Confirm Booking</button>
                </form>
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}