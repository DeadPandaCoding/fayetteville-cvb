import Link from "next/link";
import { signOutAction } from "@/app/actions/auth";
import type { UserRole } from "@/lib/types";

const HOME: Record<UserRole, string> = {
  planner: "/planner",
  venue_manager: "/venue",
  cvb_admin: "/admin",
};

const ROLE_LABEL: Record<UserRole, string> = {
  planner: "Planner",
  venue_manager: "Venue Manager",
  cvb_admin: "CVB Admin",
};

export function RoleNav({ email, role }: { email: string; role: UserRole }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
        <div className="flex items-center gap-6">
          <Link href={HOME[role]} className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-md bg-brand-600 text-white text-xs font-bold">CVB</span>
            <span className="text-sm font-semibold text-slate-900">Fayetteville Booking</span>
          </Link>
          <span className="hidden text-xs text-slate-500 sm:inline">
            {String.fromCharCode(183)} {ROLE_LABEL[role]} view
          </span>
          {role === "venue_manager" && (
            <Link href="/venue/calendar" className="text-xs font-medium text-brand-700 hover:underline">
              Calendar sync
            </Link>
          )}
          {role === "cvb_admin" && (
            <Link href="/admin/availability" className="text-xs font-medium text-brand-700 hover:underline">
              Availability grid
            </Link>
          )}
        </div>
        <div className="flex items-center gap-4">
          <span className="hidden text-sm text-slate-600 sm:inline">{email}</span>
          <form action={signOutAction}>
            <button type="submit" className="btn-secondary !py-1.5 !px-3 text-xs">
              Sign out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}