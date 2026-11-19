import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { RegisterSchema, type RegisterInput } from "@aas/shared";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/app/auth-context";
import { ApiClientError } from "@/services/api";
import * as authApi from "@/services/auth";

export function RegisterPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const inviteToken = params.get("invite")?.trim() ?? "";
  const { setUser } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [inviteMeta, setInviteMeta] = useState<{
    planName: string;
    planCode: string;
    email: string | null;
  } | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const form = useForm<RegisterInput>({
    resolver: zodResolver(RegisterSchema),
    defaultValues: {
      email: "",
      password: "",
      fullName: "",
      inviteToken,
    },
  });

  useEffect(() => {
    form.setValue("inviteToken", inviteToken);
    if (!inviteToken) {
      setInviteError("Registration requires an admin invite link.");
      setInviteMeta(null);
      return;
    }
    let cancelled = false;
    void authApi
      .previewInvite(inviteToken)
      .then((data) => {
        if (cancelled) return;
        setInviteMeta({
          planName: data.invite.planName,
          planCode: data.invite.planCode,
          email: data.invite.email,
        });
        setInviteError(null);
        if (data.invite.email) {
          form.setValue("email", data.invite.email);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setInviteMeta(null);
        setInviteError(
          err instanceof ApiClientError
            ? err.message
            : "This invite link is invalid or expired.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [inviteToken, form]);

  if (!inviteToken || inviteError) {
    return (
      <Card className="relative overflow-hidden">
        <p className="eyebrow">Invite only</p>
        <h2 className="mt-2 font-display text-3xl text-ink">Registration locked</h2>
        <p className="mt-2 text-sm text-ink-soft">
          {inviteError ?? "You need an admin-generated registration link."}
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link to="/login">
            <Button>Sign in</Button>
          </Link>
          <Link to="/">
            <Button variant="secondary">View plans</Button>
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <Card className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-accent via-[#60a5fa] to-accent-strong"
        aria-hidden
      />
      <p className="eyebrow">Get started</p>
      <h2 className="mt-2 font-display text-3xl text-ink">Create account</h2>
      <p className="mt-2 text-sm text-ink-soft">
        Join with your invite and activate your assigned plan.
      </p>
      {inviteMeta ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge>{inviteMeta.planName}</Badge>
          <span className="text-xs text-ink-muted">{inviteMeta.planCode}</span>
        </div>
      ) : null}
      <form
        className="mt-6 grid gap-4"
        onSubmit={form.handleSubmit(async (values) => {
          setError(null);
          try {
            const data = await authApi.register({
              email: values.email,
              password: values.password,
              fullName: values.fullName || undefined,
              inviteToken: values.inviteToken,
            });
            setUser(data.user);
            navigate("/app");
          } catch (err) {
            setError(
              err instanceof ApiClientError ? err.message : "Unable to register",
            );
          }
        })}
      >
        {error ? <Alert tone="error">{error}</Alert> : null}
        <input type="hidden" {...form.register("inviteToken")} />
        <Input
          label="Full name"
          error={form.formState.errors.fullName?.message}
          {...form.register("fullName")}
        />
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          disabled={Boolean(inviteMeta?.email)}
          error={form.formState.errors.email?.message}
          {...form.register("email")}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          error={form.formState.errors.password?.message}
          {...form.register("password")}
        />
        <p className="text-xs text-ink-soft">
          Use at least 8 characters with a letter and a number.
        </p>
        <Button type="submit" loading={form.formState.isSubmitting}>
          Create account
        </Button>
        <p className="text-sm text-ink-soft">
          Already have an account?{" "}
          <Link className="text-accent" to="/login">
            Sign in
          </Link>
        </p>
      </form>
    </Card>
  );
}
