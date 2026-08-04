"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createRequestAction } from "@/app/actions/requests";

interface VenueOption {
  id: string;
  name: string;
  capacity: number;
  amenities: string[];
}

interface BusyRange {
  starts_at: string;
  ends_at: string;
}

interface NewRequestFormProps {
  venues: VenueOption[];
  busyByVenue?: Record<string, BusyRange[]>;
  connectedVenueIds?: string[];
}

type Availability = "unconnected" | "clear" | "conflict";

function checkAvailability(
  venueId: string,
  startDate: string,
  endDate: string,
  busyByVenue: Record<string, BusyRange[]>,
  connected: Set<string>,
): Availability | null {
  if (!connected.has(venueId)) return "unconnected";
  if (!startDate || !endDate) return null;
  const reqStart = new Date(startDate).getTime();
  const reqEnd = new Date(endDate).getTime();
  const blocks = busyByVenue[venueId] ?? [];
  const overlaps = blocks.some((b) => {
    const busyStart = new Date(b.starts_at).getTime();
    const busyEnd = new Date(b.ends_at).getTime();
    return reqStart <= busyEnd && busyStart <= reqEnd;
  });
  return overlaps ? "conflict" : "clear";
}

const AVAILABILITY_BADGE: Record<Availability, { label: string; className: string }> = {
  unconnected: { label: "No calendar connected", className: "bg-slate-100 text-slate-600" },
  clear: { label: "No known conflicts", className: "bg-green-50 text-green-700" },
  conflict: { label: "Likely busy those dates", className: "bg-amber-50 text-amber-700" },
};

export function NewRequestForm({ venues, busyByVenue = {}, connectedVenueIds = [] }: NewRequestFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const connected = new Set(connectedVenueIds);

  function toggle(id: string) {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const input = {
      event_name: String(fd.get("event_name") ?? ""),
      event_type: String(fd.get("event_type") ?? ""),
      start_date: String(fd.get("start_date") ?? ""),
      end_date: String(fd.get("end_date") ?? ""),
      attendee_count: Number(fd.get("attendee_count") ?? 0),
      venue_ids: Array.from(picked),
    };

    startTransition(async () => {
      const r = await createRequestAction(input);
      if (r.error) {
        setError(r.error);
        return;
      }
      if (r.request_id) {
        router.push(`/planner/requests/${r.request_id}`);
        router.refresh();
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="event_name" className="label">Event name</label>
          <input
            id="event_name"
            name="event_name"
            required
            className="input"
            placeholder="Spring Robotics Showcase"
          />
        </div>
        <div>
          <label htmlFor="event_type" className="label">Event type</label>
          <select id="event_type" name="event_type" required className="input">
            <option value="">Select...</option>
            <option value="Conference">Conference</option>
            <option value="Sports">Sports</option>
            <option value="Concert">Concert</option>
            <option value="Festival">Festival</option>
            <option value="Corporate Meeting">Corporate Meeting</option>
            <option value="Wedding">Wedding</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div>
          <label htmlFor="attendee_count" className="label">Attendee count</label>
          <input
            id="attendee_count"
            name="attendee_count"
            type="number"
            min={1}
            required
            className="input"
            placeholder="250"
          />
        </div>
        <div>
          <label htmlFor="start_date" className="label">Start date</label>
          <input
            id="start_date"
            name="start_date"
            type="date"
            required
            className="input"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="end_date" className="label">End date</label>
          <input
            id="end_date"
            name="end_date"
            type="date"
            required
            className="input"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
      </div>

      <fieldset>
        <legend className="label">
          Venues <span className="text-rose-600">*</span>{" "}
          <span className="font-normal text-slate-500">(pick one or more)</span>
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {venues.map((v) => {
            const isPicked = picked.has(v.id);
            const availability = checkAvailability(v.id, startDate, endDate, busyByVenue, connected);
            const badge = availability ? AVAILABILITY_BADGE[availability] : null;
            return (
              <label
                key={v.id}
                className={[
                  "cursor-pointer rounded-md border p-3 text-sm transition-colors",
                  isPicked
                    ? "border-brand-500 bg-brand-50 ring-1 ring-brand-500"
                    : "border-slate-300 hover:bg-slate-50",
                ].join(" ")}
              >
                <div className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={isPicked}
                    onChange={() => toggle(v.id)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium text-slate-900">{v.name}</span>
                      {badge && (
                        <span className={["rounded-full px-2 py-0.5 text-[11px] font-medium", badge.className].join(" ")}>
                          {badge.label}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-600">
                      Capacity {v.capacity.toLocaleString()} - {v.amenities.join(", ")}
                    </div>
                  </div>
                </div>
              </label>
            );
          })}
          {venues.length === 0 && (
            <p className="text-sm text-slate-500">No venues available yet.</p>
          )}
        </div>
        <p className="mt-2 text-xs text-slate-500">Selected: {picked.size}</p>
      </fieldset>

      {error && (
        <p className="text-sm text-red-600" role="alert">{error}</p>
      )}

      <div className="flex justify-end gap-2">
        <button
          type="submit"
          disabled={pending || picked.size === 0}
          className="btn-primary"
        >
          {pending ? "Submitting..." : "Submit request"}
        </button>
      </div>
    </form>
  );
}
