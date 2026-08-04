"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { fetchAndParseIcsFeed, guessProvider } from "@/lib/ics";

interface ActionResult {
  error?: string;
  synced_count?: number;
  stats?: {
    total_components: number;
    total_vevents: number;
    skipped_free: number;
    skipped_out_of_window: number;
    skipped_no_dates: number;
    recurrence_instances: number;
  };
}

function resolveTargetVenueId(
  user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>,
  requestedVenueId?: string,
): { venue_id?: string; error?: string } {
  if (user.profile.role === "venue_manager") {
    if (!user.profile.venue_id) return { error: "No venue is linked to your account yet." };
    return { venue_id: user.profile.venue_id };
  }
  if (user.profile.role === "cvb_admin") {
    if (!requestedVenueId) return { error: "venue_id is required for admin sync." };
    return { venue_id: requestedVenueId };
  }
  return { error: "Only venue managers or CVB admins can manage calendar feeds." };
}

export async function saveCalendarFeedAction(input: {
  ics_url: string;
  venue_id?: string;
}): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Not signed in." };

  const target = resolveTargetVenueId(user, input.venue_id);
  if (target.error || !target.venue_id) return { error: target.error };

  const url = input.ics_url?.trim();
  if (!url) return { error: "Paste a calendar link first." };
  try {
    new URL(url);
  } catch {
    return { error: "That doesn't look like a valid URL." };
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("venue_calendar_feeds")
    .upsert(
      {
        venue_id: target.venue_id,
        ics_url: url,
        provider: guessProvider(url),
        last_sync_status: "never_synced",
        last_sync_error: null,
      },
      { onConflict: "venue_id" },
    );

  if (error) return { error: error.message };

  revalidatePath("/venue/calendar");
  revalidatePath("/admin");
  return {};
}

export async function syncVenueCalendarAction(input: {
  venue_id?: string;
}): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Not signed in." };

  const target = resolveTargetVenueId(user, input.venue_id);
  if (target.error || !target.venue_id) return { error: target.error };

  const supabase = createClient();
  const { data: feed, error: feedError } = await supabase
    .from("venue_calendar_feeds")
    .select("*")
    .eq("venue_id", target.venue_id)
    .single();

  if (feedError || !feed) {
    return { error: "No calendar connected for this venue yet." };
  }

  const result = await fetchAndParseIcsFeed(feed.ics_url);

  if (!result.ok) {
    await supabase
      .from("venue_calendar_feeds")
      .update({ last_sync_status: "error", last_sync_error: result.error ?? "Unknown error" })
      .eq("venue_id", target.venue_id);
    revalidatePath("/venue/calendar");
    return { error: result.error ?? "Sync failed.", stats: result.stats };
  }

  const { error: deleteError } = await supabase
    .from("venue_busy_blocks")
    .delete()
    .eq("venue_id", target.venue_id);

  if (deleteError) return { error: deleteError.message };

  if (result.blocks.length > 0) {
    const rows = result.blocks.map((b) => ({
      venue_id: target.venue_id as string,
      starts_at: b.starts_at,
      ends_at: b.ends_at,
      external_uid: b.external_uid,
    }));
    const { error: insertError } = await supabase.from("venue_busy_blocks").insert(rows);
    if (insertError) return { error: insertError.message };
  }

  await supabase
    .from("venue_calendar_feeds")
    .update({
      last_synced_at: new Date().toISOString(),
      last_sync_status: "ok",
      last_sync_error: null,
    })
    .eq("venue_id", target.venue_id);

  revalidatePath("/venue/calendar");
  revalidatePath("/planner/new");
  revalidatePath("/admin");
  return { synced_count: result.blocks.length, stats: result.stats };
}

export async function disconnectCalendarFeedAction(input: {
  venue_id?: string;
}): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Not signed in." };

  const target = resolveTargetVenueId(user, input.venue_id);
  if (target.error || !target.venue_id) return { error: target.error };

  const supabase = createClient();
  await supabase.from("venue_busy_blocks").delete().eq("venue_id", target.venue_id);
  const { error } = await supabase
    .from("venue_calendar_feeds")
    .delete()
    .eq("venue_id", target.venue_id);

  if (error) return { error: error.message };

  revalidatePath("/venue/calendar");
  revalidatePath("/planner/new");
  revalidatePath("/admin");
  return {};
}