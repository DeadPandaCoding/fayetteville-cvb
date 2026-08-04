import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { fetchAndParseIcsFeed } from "@/lib/ics";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return false;
  }
  const provided =
    req.headers.get("x-cron-secret") ??
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  return provided === secret;
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();

  const { data: feeds, error: feedsError } = await supabase
    .from("venue_calendar_feeds")
    .select("venue_id, ics_url");

  if (feedsError) {
    return NextResponse.json({ error: feedsError.message }, { status: 500 });
  }

  const results: Array<{
    venue_id: string;
    ok: boolean;
    synced_count?: number;
    error?: string;
  }> = [];

  for (const feed of feeds ?? []) {
    const result = await fetchAndParseIcsFeed(feed.ics_url);

    if (!result.ok) {
      await supabase
        .from("venue_calendar_feeds")
        .update({ last_sync_status: "error", last_sync_error: result.error ?? "Unknown error" })
        .eq("venue_id", feed.venue_id);
      results.push({ venue_id: feed.venue_id, ok: false, error: result.error });
      continue;
    }

    await supabase.from("venue_busy_blocks").delete().eq("venue_id", feed.venue_id);

    if (result.blocks.length > 0) {
      const rows = result.blocks.map((b) => ({
        venue_id: feed.venue_id,
        starts_at: b.starts_at,
        ends_at: b.ends_at,
        external_uid: b.external_uid,
      }));
      const { error: insertError } = await supabase.from("venue_busy_blocks").insert(rows);
      if (insertError) {
        results.push({ venue_id: feed.venue_id, ok: false, error: insertError.message });
        continue;
      }
    }

    await supabase
      .from("venue_calendar_feeds")
      .update({
        last_synced_at: new Date().toISOString(),
        last_sync_status: "ok",
        last_sync_error: null,
      })
      .eq("venue_id", feed.venue_id);

    results.push({ venue_id: feed.venue_id, ok: true, synced_count: result.blocks.length });
  }

  return NextResponse.json({
    synced_at: new Date().toISOString(),
    total_feeds: feeds?.length ?? 0,
    results,
  });
}