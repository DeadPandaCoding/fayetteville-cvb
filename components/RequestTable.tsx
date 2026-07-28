import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateRange } from "@/lib/utils";
import type { RequestStatus, VenueResponseStatus } from "@/lib/types";

export interface RequestRow {
  id: string;
  event_name: string;
  event_type: string;
  start_date: string;
  end_date: string;
  attendee_count: number;
  status: RequestStatus;
  venue_summary?: {
    accepted: number;
    declined: number;
    pending: number;
    total: number;
  };
  detailHref: string;
}

export function RequestTable({
  rows,
  emptyState,
}: {
  rows: RequestRow[];
  emptyState?: React.ReactNode;
}) {
  if (rows.length === 0) return <>{emptyState}</>;

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <table className="min-w-full divide-y divide-slate-200">
        <thead className="bg-slate-50">
          <tr>
            <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Event</th>
            <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Type</th>
            <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Dates</th>
            <th scope="col" className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-600">Attendees</th>
            <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Venues</th>
            <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Status</th>
            <th scope="col" className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-600">&nbsp;</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50">
              <td className="px-4 py-3 text-sm font-medium text-slate-900">{r.event_name}</td>
              <td className="px-4 py-3 text-sm text-slate-700">{r.event_type}</td>
              <td className="px-4 py-3 text-sm text-slate-700">{formatDateRange(r.start_date, r.end_date)}</td>
              <td className="px-4 py-3 text-sm text-slate-700 text-right tabular-nums">{r.attendee_count.toLocaleString()}</td>
              <td className="px-4 py-3 text-sm">
                {r.venue_summary ? (
                  <VenueSummary
                    accepted={r.venue_summary.accepted}
                    declined={r.venue_summary.declined}
                    pending={r.venue_summary.pending}
                    total={r.venue_summary.total}
                  />
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </td>
              <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
              <td className="px-4 py-3 text-right">
                <Link className="text-sm font-medium text-brand-600 hover:text-brand-700" href={r.detailHref}>
                  View →
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function VenueSummary({ accepted, declined, pending, total }: { accepted: number; declined: number; pending: number; total: number }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      <Pill label={`${accepted} accepted`} variant="success" />
      {declined > 0 && <Pill label={`${declined} declined`} variant="danger" />}
      {pending > 0 && <Pill label={`${pending} pending`} variant="warning" />}
      <span className="text-xs text-slate-500 self-center">{total} total</span>
    </div>
  );
}

function Pill({ label, variant }: { label: string; variant: "success" | "danger" | "warning" }) {
  const map = {
    success: "bg-green-50 text-green-700 ring-green-200",
    danger: "bg-red-50 text-red-700 ring-red-200",
    warning: "bg-amber-50 text-amber-700 ring-amber-200",
  };
  return (
    <span className={"inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset " + map[variant]}>
      {label}
    </span>
  );
}
