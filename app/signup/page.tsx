import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SignupForm } from "./signup-form";

export default async function SignupPage() {
  // Server-load the venue list so the venue_manager can pick one in the form.
  const supabase = createClient();
  const { data: venues } = await supabase
    .from("venues")
    .select("id, name, capacity")
    .order("name", { ascending: true });

  return (
    <main className="flex-1 flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-slate-900">Create account</h1>
          <p className="mt-1 text-sm text-slate-600">
            Pick the role that best describes how you&apos;ll use the dashboard.
          </p>
        </div>
        <div className="card">
          <SignupForm venues={venues ?? []} />
        </div>
        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-brand-600 hover:text-brand-700">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
