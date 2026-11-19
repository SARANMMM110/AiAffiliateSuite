import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ResetPasswordSchema, type ResetPasswordInput } from "@aas/shared";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ApiClientError } from "@/services/api";
import * as authApi from "@/services/auth";

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(ResetPasswordSchema),
    defaultValues: {
      token: params.get("token") ?? "",
      password: "",
    },
  });

  return (
    <Card>
      <p className="eyebrow">Account recovery</p>
      <h2 className="mt-2 font-display text-3xl text-ink">Reset password</h2>
      <p className="mt-2 text-sm text-ink-soft">
        Paste your reset token and choose a new password. Use at least 8
        characters with a letter and a number.
      </p>
      <form
        className="mt-6 grid gap-4"
        onSubmit={form.handleSubmit(async (values) => {
          setError(null);
          try {
            await authApi.resetPassword(values.token, values.password);
            navigate("/login");
          } catch (err) {
            setError(
              err instanceof ApiClientError
                ? err.message
                : "Unable to reset password",
            );
          }
        })}
      >
        {error ? <Alert tone="error">{error}</Alert> : null}
        <Input
          label="Reset token"
          error={form.formState.errors.token?.message}
          {...form.register("token")}
        />
        <Input
          label="New password"
          type="password"
          error={form.formState.errors.password?.message}
          {...form.register("password")}
        />
        <Button type="submit" loading={form.formState.isSubmitting}>
          Update password
        </Button>
        <Link className="text-sm text-accent" to="/login">
          Back to sign in
        </Link>
      </form>
    </Card>
  );
}
