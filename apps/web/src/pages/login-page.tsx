import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoginSchema, type LoginInput } from "@aas/shared";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  WlBtnLabel,
  WlSafeLink,
  useWlEdit,
} from "@/components/whitelabel/wl-editable";
import { useAuth } from "@/app/auth-context";
import { ApiClientError } from "@/services/api";
import * as authApi from "@/services/auth";

type LoginPageProps = {
  /** Whitelabel studio — no real submit / redirects. */
  preview?: boolean;
};

export function LoginPage({ preview = false }: LoginPageProps) {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const wl = useWlEdit();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<LoginInput>({
    resolver: zodResolver(LoginSchema),
    defaultValues: { email: "", password: "" },
  });
  const btn = (id: string, fallback: string) =>
    wl?.draft.menuLabels[`__btn.${id}`]?.trim() || fallback;

  return (
    <div
      className="auth-rise auth-rise-delay-2 relative"
      data-testid={preview ? "login-page-preview" : "login-page"}
    >
      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-accent">
        Welcome back
      </p>
      <h2 className="mt-2 font-display text-[2rem] font-extrabold tracking-tight text-ink sm:text-[2.15rem]">
        Sign in
      </h2>
      <p className="mt-2 text-sm leading-6 text-ink-soft">
        Access your studios, campaigns, and credit ledger.
      </p>

      <form
        className="mt-7 grid gap-4"
        onSubmit={form.handleSubmit(async (values) => {
          if (preview) return;
          setError(null);
          try {
            const data = await authApi.login(values);
            if (data.user.role === "ADMIN") {
              await authApi.logout();
              setUser(null);
              setError(
                "Admin accounts use a separate login. Go to Admin sign in.",
              );
              return;
            }
            setUser(data.user);
            navigate("/app");
          } catch (err) {
            setError(
              err instanceof ApiClientError ? err.message : "Unable to sign in",
            );
          }
        })}
      >
        {error ? <Alert tone="error">{error}</Alert> : null}
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          disabled={preview}
          error={form.formState.errors.email?.message}
          {...form.register("email")}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          disabled={preview}
          error={form.formState.errors.password?.message}
          {...form.register("password")}
        />
        <div className="flex items-center justify-between text-sm">
          <WlSafeLink
            className="font-semibold text-accent transition hover:text-accent-strong"
            to="/forgot-password"
          >
            <WlBtnLabel id="loginForgot">
              {btn("loginForgot", "Forgot password?")}
            </WlBtnLabel>
          </WlSafeLink>
          <WlSafeLink
            className="font-medium text-ink-soft transition hover:text-ink"
            to="/"
          >
            <WlBtnLabel id="loginPlans">
              {btn("loginPlans", "View plans")}
            </WlBtnLabel>
          </WlSafeLink>
        </div>
        <Button
          type="submit"
          loading={!preview && form.formState.isSubmitting}
          className="mt-1 h-12 w-full text-[0.95rem] shadow-[0_10px_24px_rgba(47,107,255,0.28)]"
          disabled={preview}
        >
          <WlBtnLabel id="loginSubmit">
            {btn("loginSubmit", "Sign in")}
          </WlBtnLabel>
        </Button>
        <div className="mt-1 grid gap-2.5 border-t border-line/80 pt-5 text-center text-sm text-ink-soft">
          <p>Registration is invite-only. Ask your admin for a link.</p>
        </div>
      </form>
    </div>
  );
}
