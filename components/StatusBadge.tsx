import { cn, statusLabel } from "@/lib/utils";

type Variant = "default" | "success" | "warning" | "danger" | "info";

const STYLES: Record<string, Variant> = {
  // request statuses
  submitted: "info",
  out_for_review: "warning",
  confirmed: "success",
  declined: "danger",
  // request_venue statuses
  pending: "warning",
  accepted: "success",
  tentative: "info",
};

const VARIANT_CLASSES: Record<Variant, string> = {
  default: "bg-slate-100 text-slate-700 ring-slate-200",
  success: "bg-green-50 text-green-700 ring-green-200",
  warning: "bg-amber-50 text-amber-700 ring-amber-200",
  danger: "bg-red-50 text-red-700 ring-red-200",
  info: "bg-brand-50 text-brand-700 ring-brand-200",
};

export function StatusBadge({ status }: { status: string }) {
  const variant = STYLES[status] ?? "default";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        VARIANT_CLASSES[variant],
      )}
    >
      {statusLabel(status)}
    </span>
  );
}