"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  saveCalendarFeedAction,
  syncVenueCalendarAction,
  disconnectCalendarFeedAction,
} from "@/app/actions/calendar";
import type { VenueCalendarFeed } from "@/lib/types";

const PROVIDER_LABEL: Record<string, string> = {
  google: "Google Calendar",
  apple: "Apple / iCloud Calendar",
  other: "Other calendar",
};

export function CalendarFeedForm({ feed }: { feed: VenueCalendarFeed | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [url, setUrl] = useState(feed?.ics_url ?? "");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [stats, setStats] = useState<{
    total_components: number;
    total_vevents: number;
    skipped_free: number;
    skipped_out_of_window: number;
    skipped_no_dates: number;
    recurrence_instances: number;
  } | null>(null);

  function onSaveAndSync(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setStats(null);
    startTransition(async () => {
      const saveResult = await saveCalendarFeedAction({ ics_url: url });
      if (saveResult.error) {
        setError(saveResult.error);
        return;
      }
      const syncResult = await syncVenueCalendarAction({});
      if (syncResult.error) {
        setError(`Saved, but sync failed: ${syncResult.error}`);
        setStats(syncResult.stats ?? null);
        return;
      }
      setNotice(`Synced ${syncResult.synced_count ?? 0} upcoming busy date(s).`);
      setStats(syncResult.stats ?? null);
      router.refresh();
    });
  }

  function onSyncNow() {
    setError(null);
    setNotice(null);
    setStats(null);
    startTransition(async () => {
      const syncResult = await syncVenueCalendarAction({});
      if (syncResult.error) {
        setError(syncResult.error);
        setStats(syncResult.stats ?? null);
        return;
      }
      setNotice(`Synced ${syncResult.synced_count ?? 0} upcoming busy date(s).`);
      setStats(syncResult.stats ?? null);
      router.refresh();
    });
  }

  function onDisconnect() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await disconnectCalendarFeedAction({});
      if (result.error) {
        setError(result.error);
        return;
      }
      setUrl("");
      setNotice("Calendar disconnected.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <form onSubmit={onSaveAndSync} className="space-y-3">
        <div>
          <label htmlFor="ics_url" className="label">Calendar link (.ics)</label>
          <input
            id="ics_url"
            name="ics_url"
            type="url"
            required
            className="input"
            placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <p className="mt-1.5 text-xs text-slate-500">
            <span className="font-medium">Google Calendar:</span> Settings → your calendar → &quot;Secret
            address in iCal format.&quot; <span className="font-medium">Apple/iCloud:</span> Calendar app →
            share icon on your calendar → turn on Public Calendar → copy the link (change{" "}
            <code>webcal://</code> to <code>https://</code>).
          </p>
        </div>

        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
        {notice && !error && <p className="text-sm text-green-700">{notice}</p>}

        {stats && (
          <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <div className="font-medium text-slate-800">Sync breakdown</div>
            <ul className="mt-1 space-y-0.5">
              <li>Total calendar items found: {stats.total_components}</li>
              <li>Events (VEVENT) among those: {stats.total_vevents}</li>
              <li>Skipped — marked &quot;Free&quot;, not busy: {stats.skipped_free}</li>
              <li>Skipped — outside the sync window (18 months ahead): {stats.skipped_out_of_window}</li>
              <li>Skipped — missing start/end date: {stats.skipped_no_dates}</li>
              <li>Extra instances from recurring events: {stats.recurrence_instances}</li>
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" disabled={pending || !url.trim()} className="btn-primary text-xs">
            {pending ? "Working..." : feed ? "Save & sync now" : "Connect & sync"}
          </button>
          {feed && (
            <>
              <button
                type="button"
                onClick={onSyncNow}
                disabled={pending}
                className="btn-secondary text-xs"
              >
                Sync now
              </button>
              <button
                type="button"
                onClick={onDisconnect}
                disabled={pending}
                className="btn-danger text-xs"
              >
                Disconnect
              </button>
            </>
          )}
        </div>
      </form>

      {feed && (
        <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <div>
            Provider: <span className="font-medium text-slate-800">{PROVIDER_LABEL[feed.provider] ?? "Other"}</span>
          </div>
          <div>
            Last synced:{" "}
            <span className="font-medium text-slate-800">
              {feed.last_synced_at ? new Date(feed.last_synced_at).toLocaleString() : "Never yet"}
            </span>
          </div>
          {feed.last_sync_status === "error" && (
            <div className="mt-1 text-red-600">Last sync error: {feed.last_sync_error}</div>
          )}
        </div>
      )}
    </div>
  );
}