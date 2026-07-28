"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import type { RequestStatus, VenueResponseStatus } from "@/lib/types";
interface CreateRequestInput {
  event_name: string;
  event_type: string;
  start_date: string;
  end_date: string;
  attendee_count: number;
  venue_ids: string[];
}
interface ActionResult {
  request_id?: string;
  error?: string;
}
export async function createRequestAction(
  input: CreateRequestInput,
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user || user.profile.role !== "planner") {
    return { error: "Only planners can create booking requests." };
  }
  const eventName = input.event_name?.trim();
  const eventType = input.event_type?.trim();
  if (!eventName) return { error: "Event name is required." };
  if (!eventType) return { error: "Event type is required." };
  if (!input.start_date || !input.end_date) {
    return { error: "Dates are required." };
  }
  if (new Date(input.end_date) < new Date(input.start_date)) {
    return { error: "End date cannot be before start date." };
  }
  if (!Number.isFinite(input.attendee_count) || input.attendee_count <= 0) {
    return { error: "Attendee count must be greater than zero." };
  }
  if (!Array.isArray(input.venue_ids) || input.venue_ids.length === 0) {
    return { error: "Pick at least one venue." };
  }
  const supabase = createClient();
  const { data: request, error: requestError } = await supabase
    .from("requests")
    .insert({
      planner_id: user.id,
      event_name: eventName,
      event_type: eventType,
      start_date: input.start_date,
      end_date: input.end_date,
      attendee_count: input.attendee_count,
      status: "submitted" as RequestStatus,
    })
    .select("id")
    .single();
  if (requestError || !request) {
    return { error: requestError?.message ?? "Could not create request." };
  }
  const rows = input.venue_ids.map((venue_id) => ({
    request_id: request.id,
    venue_id,
    status: "pending" as VenueResponseStatus,
  }));
  const { error: rvError } = await supabase
    .from("request_venues")
    .insert(rows);
  if (rvError) {
    // Roll back the parent request so we don't leave an orphaned row.
    await supabase.from("requests").delete().eq("id", request.id);
    return { error: rvError.message };
  }
  revalidatePath("/planner");
  revalidatePath("/venue");
  revalidatePath("/admin");
  return { request_id: request.id };
}
interface RespondInput {
  request_id: string;
  venue_id: string;
  response: "accepted" | "declined";
}
export async function respondToVenueAction(
  input: RespondInput,
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user || user.profile.role !== "venue_manager") {
    return { error: "Only venue managers can respond to requests." };
  }
  if (user.profile.venue_id !== input.venue_id) {
    return { error: "You can only respond for your own venue." };
  }
  const supabase = createClient();
  const { error: rvError } = await supabase
    .from("request_venues")
    .update({
      status: input.response,
      responded_at: new Date().toISOString(),
    })
    .eq("request_id", input.request_id)
    .eq("venue_id", input.venue_id);
  if (rvError) return { error: rvError.message };
  // Status model:
  //   request_venues.status is the LIVE per-venue response (this is what each
  //   query and the planner-facing UI derive from).
  //   requests.status is auto-derived from all request_venues rows by the
  //   request_venues_status_rollup trigger (see migration 0002). It runs
  //   as security definer, so it can update requests.status on behalf of a
  //   venue manager even though RLS restricts direct UPDATEs on requests to
  //   cvb_admin. No app-layer recompute is needed here.
  revalidatePath("/venue");
  revalidatePath("/admin");
  revalidatePath(`/planner/requests/${input.request_id}`);
  revalidatePath(`/venue/requests/${input.request_id}`);
  return {};
}