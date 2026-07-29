import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

export const revalidate = 0; // Ensures fresh data fetch on every request

export default async function VenuePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // 1. Fetch user profile to verify role and get venue_id
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, venue_id")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "venue_manager" && profile?.role !== "cvb_admin") {
    redirect("/planner/dashboard");
  }

  if (!profile?.venue_id) {
    return (
      <div className="container max-w-5xl mx-auto py-10 px-4">
        <div className="mb-6">
          <p className="text-xs font-semibold tracking-wider text-blue-600 uppercase">
            Venue Manager
          </p>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
            Inbox
          </h1>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          <h3 className="font-semibold text-base mb-1">No Venue Assigned</h3>
          <p className="text-sm">
            Your account is registered as a Venue Manager, but no venue has been linked to your profile yet. Please contact a CVB Admin to assign your venue.
          </p>
        </div>
      </div>
    );
  }

  // 2. Fetch requests from the custom database view (bypasses PostgREST relationship errors)
  let requests: any[] = [];
  let fetchError: string | null = null;

  const { data: viewData, error: viewError } = await supabase
    .from("request_venues_details")
    .select("*")
    .eq("venue_id", profile.venue_id)
    .order("request_created_at", { ascending: false });

  if (!viewError && viewData) {
    requests = viewData;
  } else {
    // Fallback query specifying nested requests -> profiles path explicitly
    const { data: fallbackData, error: fbError } = await supabase
      .from("request_venues")
      .select(`
        id,
        status,
        request_id,
        venue_id,
        requests (
          id,
          event_name,
          event_type,
          start_date,
          end_date,
          attendee_count,
          profiles:planner_id (
            full_name,
            email,
            company_name,
            phone
          )
        )
      `)
      .eq("venue_id", profile.venue_id);

    if (fbError) {
      console.error("Error fetching inbox requests:", fbError);
      fetchError = fbError.message;
    } else if (fallbackData) {
      requests = fallbackData.map((item: any) => ({
        request_venue_id: item.id,
        request_id: item.request_id,
        venue_id: item.venue_id,
        venue_response_status: item.status,
        event_name: item.requests?.event_name || "Event",
        event_type: item.requests?.event_type || "General",
        start_date: item.requests?.start_date || "",
        end_date: item.requests?.end_date || "",
        attendee_count: item.requests?.attendee_count || 0,
        planner_email: item.requests?.profiles?.email || "",
        planner_full_name: item.requests?.profiles?.full_name || "Planner",
        planner_company: item.requests?.profiles?.company_name || "",
        planner_phone: item.requests?.profiles?.phone || "",
      }));
    }
  }

  // 3. Server Action to handle Accept / Decline responses
  async function updateRequestStatus(formData: FormData) {
    "use server";
    const requestVenueId = formData.get("requestVenueId") as string;
    const newStatus = formData.get("status") as string;

    if (!requestVenueId || !newStatus) return;

    const supabaseServer = await createClient();
    await supabaseServer
      .from("request_venues")
      .update({
        status: newStatus,
        responded_at: new Date().toISOString(),
      })
      .eq("id", requestVenueId);

    revalidatePath("/venue");
  }

  return (
    <div className="container max-w-5xl mx-auto py-8 px-4">
      {/* Header */}
      <div className="mb-6">
        <p className="text-xs font-semibold tracking-wider text-blue-600 uppercase">
          Venue Manager
        </p>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
          Inbox
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Accept or decline incoming booking requests for your venue.
        </p>
      </div>

      {/* Display error if data fetching failed */}
      {fetchError && (
        <div className="mb-6 rounded-lg bg-red-50 p-4 border border-red-200 text-sm text-red-700 dark:bg-red-950/50 dark:border-red-900 dark:text-red-300">
          <p className="font-semibold">Unable to load requests</p>
          <p className="mt-0.5">{fetchError}</p>
        </div>
      )}

      {/* Empty State */}
      {!fetchError && requests.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-800 bg-white/50 dark:bg-slate-900/50">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 mb-3 text-slate-500">
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
              />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Inbox is empty
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            When a planner submits a request for your venue, it will appear here.
          </p>
        </div>
      ) : (
        /* Booking Requests Cards */
        <div className="space-y-4">
          {requests.map((item) => {
            const isPending = item.venue_response_status === "pending";
            const isAccepted = item.venue_response_status === "accepted";
            const isDeclined = item.venue_response_status === "declined";

            return (
              <div
                key={item.request_venue_id || item.id}
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                      {item.event_name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Event Type:{" "}
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {item.event_type}
                      </span>
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
                      isAccepted
                        ? "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300"
                        : isDeclined
                        ? "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                    }`}
                  >
                    {(item.venue_response_status || "PENDING").toUpperCase()}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg mb-4 text-slate-600 dark:text-slate-300">
                  <div>
                    <span className="font-medium text-slate-900 dark:text-slate-200 block">
                      Dates
                    </span>
                    {item.start_date} to {item.end_date}
                  </div>
                  <div>
                    <span className="font-medium text-slate-900 dark:text-slate-200 block">
                      Attendees
                    </span>
                    {item.attendee_count} Guests
                  </div>
                  <div>
                    <span className="font-medium text-slate-900 dark:text-slate-200 block">
                      Planner Contact
                    </span>
                    {item.planner_full_name} ({item.planner_email})
                  </div>
                </div>

                {isPending && (
                  <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <form action={updateRequestStatus}>
                      <input
                        type="hidden"
                        name="requestVenueId"
                        value={item.request_venue_id}
                      />
                      <input type="hidden" name="status" value="declined" />
                      <button
                        type="submit"
                        className="px-4 py-2 text-xs font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50 dark:bg-slate-900 dark:border-red-900 dark:hover:bg-red-950 transition-colors"
                      >
                        Decline
                      </button>
                    </form>

                    <form action={updateRequestStatus}>
                      <input
                        type="hidden"
                        name="requestVenueId"
                        value={item.request_venue_id}
                      />
                      <input type="hidden" name="status" value="accepted" />
                      <button
                        type="submit"
                        className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
                      >
                        Accept Request
                      </button>
                    </form>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}