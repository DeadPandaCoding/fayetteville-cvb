"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { signUpAction } from "@/app/actions/auth";
import type { UserRole } from "@/lib/types";

interface VenueLite {
  id: string;
  name: string;
  capacity: number;
}

export function SignupForm({ venues }: { venues: VenueLite[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState<UserRole>("planner");

  async function handleSubmit(formData: FormData) {
    setError(null);
    formData.set("role", role);
    startTransition(async () => {
      const result = await signUpAction(formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      router.push("/post-login");
      router.refresh();
    });
  }

  return (
    <form action={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="full_name" className="label">Full name</label>
        <input id="full_name" name="full_name" required className="input" />
      </div>
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="input" />
      </div>
      <div>
        <label htmlFor="password" className="label">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="new-password"
          minLength={6}
          className="input"
        />
      </div>
      <fieldset>
        <legend className="label mb-2">Role</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {(["planner", "venue_manager", "cvb_admin"] as UserRole[]).map((r) => (
            <label key={r} className={[
              "cursor-pointer rounded-md border p-3 text-sm",
              role === r ? "border-brand-500 bg-brand-50 ring-1 ring-brand-500" : "border-slate-300 hover:bg-slate-50",
            ].join(" ")}>
              <input
                type="radio"
                name="role_display"
                value={r}
                checked={role === r}
                onChange={() => setRole(r)}
                className="sr-only"
              />
              <span className="font-medium text-slate-900">
                {r === "cvb_admin" ? "CVB Admin" : r === "venue_manager" ? "Venue Manager" : "Planner"}
              </span>
              <span className="block text-xs text-slate-600 mt-0.5">
                {r === "planner" && "Submit booking requests."}
                {r === "venue_manager" && "Respond to venue requests."}
                {r === "cvb_admin" && "See full booking pipeline."}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {role === "venue_manager" && (
        <div>
          <label htmlFor="venue_id" className="label">Your venue</label>
          <select id="venue_id" name="venue_id" required className="input">
            <option value="">Select a venue...</option>
            {venues.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} (cap. {v.capacity})
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-slate-500">
            Don&apos;t see your venue? A CVB admin can add and assign venues.
          </p>
        </div>
      )}
      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? "Creating account..." : "Create account"}
      </button>
    </form>
  );
}
