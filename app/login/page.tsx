import Link from "next/link";
import { LoginForm } from "./login-form";

interface LoginPageProps {
  searchParams: { redirectTo?: string };
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <main className="flex-1 flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-slate-900">Sign in</h1>
          <p className="mt-1 text-sm text-slate-600">
            Welcome back to the CVB booking dashboard.
          </p>
        </div>
        <div className="card">
          <LoginForm redirectTo={searchParams.redirectTo ?? "/post-login"} />
        </div>
        <p className="mt-6 text-center text-sm text-slate-600">
          No account yet?{" "}
          <Link href="/signup" className="font-medium text-brand-600 hover:text-brand-700">
            Create one
          </Link>
        </p>
      </div>
    </main>
  );
}
