import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoginSchema, type LoginInput } from "@aas/shared";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "@/app/auth-context";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PLATFORM_LOGO_URL } from "@/lib/brand-assets";
import { ApiClientError } from "@/services/api";
import * as authApi from "@/services/auth";
import { adminFieldClass, adminLabelClass } from "./admin-ui";

/** Local/dev test admin — created by ensure-test-admin.mjs */
export const TEST_ADMIN_EMAIL = "5dollarfriday54@gmail.com";
export const TEST_ADMIN_PASSWORD = "password";

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { user, setUser, logout, loading } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<LoginInput>({
    resolver: zodResolver(LoginSchema),
    defaultValues: {
      email: import.meta.env.DEV ? TEST_ADMIN_EMAIL : "",
      password: import.meta.env.DEV ? TEST_ADMIN_PASSWORD : "",
    },
  });

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper text-ink-muted">
        Loading session…
      </div>
    );
  }

  if (user?.role === "ADMIN") {
    return <Navigate to="/admin" replace />;
  }

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-paper px-4 py-10">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(47,107,255,0.12),_transparent_55%)]"
        aria-hidden
      />
      <div
        className="relative w-full max-w-md overflow-hidden rounded-[28px] border border-line bg-surface p-6 shadow-[var(--shadow-shell)] sm:p-8"
        data-testid="admin-login"
      >
        <div>
          <img
            src={PLATFORM_LOGO_URL}
            alt="AI Affiliate Suite"
            className="h-12 w-auto max-w-[14rem] object-contain"
          />
          <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
            Admin login
          </p>
        </div>
        {user ? (
          <Alert tone="error" className="mt-4">
            Signed in as {user.email} ({user.role}). Sign in with an ADMIN
            account below, or{" "}
            <button
              type="button"
              className="underline"
              onClick={async () => {
                await logout();
              }}
            >
              sign out
            </button>{" "}
            first.
          </Alert>
        ) : null}

        <form
          className="mt-6 grid gap-4"
          onSubmit={form.handleSubmit(async (values) => {
            setError(null);
            try {
              if (user) {
                await logout();
              }
              const data = await authApi.login(values);
              if (data.user.role !== "ADMIN") {
                await authApi.logout();
                setUser(null);
                setError("This account is not an administrator.");
                return;
              }
              setUser(data.user);
              navigate("/admin", { replace: true });
            } catch (err) {
              setError(
                err instanceof ApiClientError
                  ? err.message
                  : "Unable to sign in",
              );
            }
          })}
        >
          {error ? <Alert tone="error">{error}</Alert> : null}
          <label className={adminLabelClass}>
            Email
            <input
              className={adminFieldClass}
              type="email"
              autoComplete="username"
              {...form.register("email")}
            />
            {form.formState.errors.email?.message ? (
              <span className="text-xs normal-case tracking-normal text-danger">
                {form.formState.errors.email.message}
              </span>
            ) : null}
          </label>
          <label className={adminLabelClass}>
            Password
            <input
              className={adminFieldClass}
              type="password"
              autoComplete="current-password"
              {...form.register("password")}
            />
            {form.formState.errors.password?.message ? (
              <span className="text-xs normal-case tracking-normal text-danger">
                {form.formState.errors.password.message}
              </span>
            ) : null}
          </label>
          <Button type="submit" loading={form.formState.isSubmitting}>
            Sign in to admin
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-ink-muted">
          Looking for the creator workspace?{" "}
          <Link className="font-medium text-accent hover:underline" to="/login">
            User sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
