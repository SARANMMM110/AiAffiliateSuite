import { Link } from "react-router-dom";
import {
  planNameForCode,
  planTierForCode,
  planTierLabel,
} from "@aas/shared";
import { useAuth } from "@/app/auth-context";
import { PageHeader } from "@/components/studio/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export function AccountPage() {
  const { user } = useAuth();
  const canAgency = Boolean(
    user?.planCode &&
      ["AGENCY_50", "AGENCY_100", "AGENCY_250", "WHITELABEL"].includes(
        user.planCode,
      ),
  );

  return (
    <div className="grid gap-6">
      <PageHeader
        eyebrow="Account"
        title="Settings"
        description="Profile details for this workspace."
      />
      <Card className="grid gap-5 md:grid-cols-4">
        <div>
          <p className="eyebrow">Name</p>
          <p className="mt-2 text-lg font-medium text-ink">
            {user?.fullName || "—"}
          </p>
        </div>
        <div>
          <p className="eyebrow">Email</p>
          <p className="mt-2 text-lg font-medium text-ink">{user?.email}</p>
        </div>
        <div>
          <p className="eyebrow">Role</p>
          <p className="mt-2 text-lg font-medium text-ink">{user?.role}</p>
        </div>
        <div>
          <p className="eyebrow">Plan</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {user?.planCode ? (
              <>
                <Badge>
                  {user.planName ||
                    planNameForCode(user.planCode) ||
                    user.planCode}
                </Badge>
                <span className="text-sm text-ink-muted">
                  {planTierLabel(
                    user.planTier || planTierForCode(user.planCode),
                  )}
                </span>
              </>
            ) : (
              "—"
            )}
          </div>
        </div>
      </Card>

      {canAgency ? (
        <Card className="grid gap-3 p-5">
          <p className="font-bold text-ink">Plan tools</p>
          <p className="text-sm text-ink-muted">
            Shortcuts for features included with your tier.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/app/agency"
              className="rounded-full border border-line bg-mist px-4 py-2 text-sm font-semibold text-ink hover:border-accent/40"
            >
              Agency
            </Link>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
