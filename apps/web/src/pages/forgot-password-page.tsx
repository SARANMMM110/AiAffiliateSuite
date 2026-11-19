import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ForgotPasswordSchema, type ForgotPasswordInput } from "@aas/shared";
import { Link } from "react-router-dom";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ApiClientError } from "@/services/api";
import * as authApi from "@/services/auth";

export function ForgotPasswordPage() {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(ForgotPasswordSchema),
    defaultValues: { email: "" },
  });

  return (
    <Card>
      <p className="eyebrow">Account recovery</p>
      <h2 className="mt-2 font-display text-3xl text-ink">Forgot password</h2>
      <p className="mt-2 text-sm text-ink-soft">
        Enter the email on your account and we will issue a reset token. Email
        delivery of reset links depends on how mail is configured for this
        environment.
      </p>
      <form
        className="mt-6 grid gap-4"
        onSubmit={form.handleSubmit(async (values) => {
          setError(null);
          setMessage(null);
          try {
            await authApi.forgotPassword(values.email);
            setMessage(
              "If an account exists for that email, a reset token was issued.",
            );
          } catch (err) {
            setError(
              err instanceof ApiClientError
                ? err.message
                : "Unable to process request",
            );
          }
        })}
      >
        {error ? <Alert tone="error">{error}</Alert> : null}
        {message ? <Alert tone="success">{message}</Alert> : null}
        <Input
          label="Email"
          type="email"
          error={form.formState.errors.email?.message}
          {...form.register("email")}
        />
        <Button type="submit" loading={form.formState.isSubmitting}>
          Send reset link
        </Button>
        <Link className="text-sm text-accent" to="/login">
          Back to sign in
        </Link>
      </form>
    </Card>
  );
}
