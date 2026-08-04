import ical, { type CalendarResponse, type VEvent } from "node-ical";

const SYNC_WINDOW_MONTHS_AHEAD = 18;
const SYNC_WINDOW_DAYS_BEHIND = 3;

export interface ParsedBusyBlock {
  external_uid: string;
  starts_at: string;
  ends_at: string;
}

export interface IcsSyncResult {
  ok: boolean;
  blocks: ParsedBusyBlock[];
  error?: string;
  stats?: {
    total_components: number;
    total_vevents: number;
    skipped_free: number;
    skipped_out_of_window: number;
    skipped_no_dates: number;
    recurrence_instances: number;
  };
}

export async function fetchAndParseIcsFeed(icsUrl: string): Promise<IcsSyncResult> {
  let text: string;
  try {
    const res = await fetch(icsUrl, {
      headers: { Accept: "text/calendar, text/plain, */*" },
      cache: "no-store",
    });
    if (!res.ok) {
      return { ok: false, blocks: [], error: `Feed returned HTTP ${res.status}` };
    }
    text = await res.text();
  } catch (err) {
    return { ok: false, blocks: [], error: err instanceof Error ? err.message : "Could not fetch feed" };
  }

  let parsed: CalendarResponse;
  try {
    parsed = ical.parseICS(text);
  } catch (err) {
    return { ok: false, blocks: [], error: "Feed did not look like a valid .ics calendar" };
  }

  const now = new Date();
  const windowStart = new Date(now.getTime() - SYNC_WINDOW_DAYS_BEHIND * 24 * 60 * 60 * 1000);
  const windowEnd = new Date(now);
  windowEnd.setMonth(windowEnd.getMonth() + SYNC_WINDOW_MONTHS_AHEAD);

  const blocks: ParsedBusyBlock[] = [];
  const stats = {
    total_components: 0,
    total_vevents: 0,
    skipped_free: 0,
    skipped_out_of_window: 0,
    skipped_no_dates: 0,
    recurrence_instances: 0,
  };

  for (const key of Object.keys(parsed)) {
    const item = parsed[key];
    stats.total_components += 1;
    if (!item || item.type !== "VEVENT") continue;
    stats.total_vevents += 1;

    const transparency = (item as { transparency?: string }).transparency;
    if (transparency && transparency.toUpperCase() === "TRANSPARENT") {
      stats.skipped_free += 1;
      continue;
    }

    const start = item.start ? new Date(item.start) : null;
    const end = item.end ? new Date(item.end) : start;
    if (!start || !end) {
      stats.skipped_no_dates += 1;
      continue;
    }
    if (end < windowStart || start > windowEnd) {
      stats.skipped_out_of_window += 1;
      continue;
    }

    blocks.push({
      external_uid: String(item.uid ?? `${key}`),
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
    });

    const recurrences = (item as { recurrences?: Record<string, VEvent> }).recurrences;
    if (recurrences) {
      for (const recKey of Object.keys(recurrences)) {
        const occurrence = recurrences[recKey];
        const occStart = occurrence.start ? new Date(occurrence.start) : null;
        const occEnd = occurrence.end ? new Date(occurrence.end) : occStart;
        if (!occStart || !occEnd) continue;
        if (occEnd < windowStart || occStart > windowEnd) continue;
        blocks.push({
          external_uid: `${item.uid ?? key}-${recKey}`,
          starts_at: occStart.toISOString(),
          ends_at: occEnd.toISOString(),
        });
        stats.recurrence_instances += 1;
      }
    }
  }

  return { ok: true, blocks, stats };
}

export function guessProvider(icsUrl: string): "google" | "apple" | "other" {
  const lower = icsUrl.toLowerCase();
  if (lower.includes("calendar.google.com")) return "google";
  if (lower.includes("icloud.com")) return "apple";
  return "other";
}