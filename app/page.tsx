import Link from "next/link";
import { getCurrentUser, roleHome } from "@/lib/auth";

export default async function Home() {
  const user = await getCurrentUser();
  return (
    <main className="flex-1 flex items-center justify-center p-6">
      <div className="max-w-2xl text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
          Fayetteville Area CVB
        </p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Booking Request Dashboard
        </h1>
        <p className="mt-5 text-lg text-slate-600">
          Coordinate event venue requests between planners, venue managers, and the CVB.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          {user ? (
            <Link href={roleHome(user.profile.role)} className="btn-primary">
              Continue to {user.profile.role.replace("_", " ")} dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="btn-primary">Sign in</Link>
              <Link href="/signup" className="btn-secondary">Create account</Link>
            </>
          )}
        </div>
        <div className="mt-16 grid grid-cols-1 gap-4 text-left sm:grid-cols-3">
          <div className="card">
            <h3 className="font-semibold text-slate-900">Planner</h3>
            <p className="mt-1 text-sm text-slate-600">
              Submit a request, pick venues, track accept/decline status live.
            </p>
          </div>
          <div className="card">
            <h3 className="font-semibold text-slate-900">Venue Manager</h3>
            <p className="mt-1 text-sm text-slate-600">
              Action incoming requests for your venue in a simple inbox.
            </p>
          </div>
          <div className="card">
            <h3 className="font-semibold text-slate-900">CVB Admin</h3>
            <p className="mt-1 text-sm text-slate-600">
              See the full picture across all requests and venues.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
