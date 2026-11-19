import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DEFAULT_ACCESS_REQUEST_EMAIL } from "@aas/shared";
import { Mail } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { errMessage } from "@/lib/format";
import * as adminApi from "@/services/admin";
import {
  AdminPageHeader,
  AdminPanel,
  adminFieldClass,
  adminLabelClass,
} from "./admin-ui";

export function AdminSettingsPage() {
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const settings = useQuery({
    queryKey: ["admin", "access-request-email"],
    queryFn: ({ signal }) => adminApi.getAccessRequestEmail(signal),
  });

  useEffect(() => {
    if (settings.data?.email) setEmail(settings.data.email);
  }, [settings.data?.email]);

  const saveMutation = useMutation({
    mutationFn: () => adminApi.updateAccessRequestEmail(email),
    onSuccess: async (data) => {
      setError(null);
      setSaved(true);
      setEmail(data.email);
      await qc.invalidateQueries({
        queryKey: ["admin", "access-request-email"],
      });
      await qc.invalidateQueries({
        queryKey: ["public-access-request-email"],
      });
    },
    onError: (err) => {
      setSaved(false);
      setError(errMessage(err));
    },
  });

  return (
    <div className="grid gap-7" data-testid="admin-settings-page">
      <AdminPageHeader
        eyebrow="Platform"
        title="Settings"
        description="Platform options that power the public sales experience."
        actions={
          <Button
            variant="secondary"
            className="border-line bg-surface text-ink-soft hover:bg-mist hover:text-ink"
            loading={settings.isFetching}
            onClick={() => void settings.refetch()}
          >
            Refresh
          </Button>
        }
      />

      <AdminPanel>
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-mist text-accent-strong">
            <Mail className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold tracking-tight text-ink">
              Access request email
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              Sales page “Request access” opens the visitor’s mail app with this
              address prefilled. Default is {DEFAULT_ACCESS_REQUEST_EMAIL}.
            </p>

            <form
              className="mt-6 grid max-w-xl gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                setSaved(false);
                saveMutation.mutate();
              }}
            >
              <label className="grid gap-1.5">
                <span className={adminLabelClass}>Destination email</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setSaved(false);
                  }}
                  placeholder={DEFAULT_ACCESS_REQUEST_EMAIL}
                  className={adminFieldClass}
                  data-testid="access-request-email-input"
                />
              </label>

              {error ? <Alert tone="error">{error}</Alert> : null}
              {saved ? (
                <Alert tone="success">Access request email saved.</Alert>
              ) : null}
              {settings.isError ? (
                <Alert tone="error">{errMessage(settings.error)}</Alert>
              ) : null}

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="submit"
                  loading={saveMutation.isPending}
                  disabled={!email.trim()}
                  data-testid="access-request-email-save"
                >
                  Save email
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="border-line bg-surface text-ink-soft hover:bg-mist hover:text-ink"
                  disabled={saveMutation.isPending}
                  onClick={() => {
                    setEmail(DEFAULT_ACCESS_REQUEST_EMAIL);
                    setSaved(false);
                  }}
                >
                  Reset to default
                </Button>
              </div>
            </form>
          </div>
        </div>
      </AdminPanel>
    </div>
  );
}
