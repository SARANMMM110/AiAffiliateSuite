import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { Tier1PlanCode } from "@aas/shared";
import { TIER1_PLAN_CODES } from "@aas/shared";
import { Link2, Mail } from "lucide-react";
import { PageHeader } from "@/components/studio/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { errMessage } from "@/lib/format";
import * as agencyApi from "@/services/agency";

const tier1Options = TIER1_PLAN_CODES.map((code) => ({
  value: code,
  label: code,
}));

export function AgencyTeamPage() {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [linkEmail, setLinkEmail] = useState("");
  const [linkName, setLinkName] = useState("");
  const [linkPlan, setLinkPlan] = useState<Tier1PlanCode>("PERSONAL");
  const [emailInviteEmail, setEmailInviteEmail] = useState("");
  const [emailInviteName, setEmailInviteName] = useState("");
  const [emailInvitePlan, setEmailInvitePlan] =
    useState<Tier1PlanCode>("PERSONAL");
  const [lastInviteUrl, setLastInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const members = useQuery({
    queryKey: ["agency", "members"],
    queryFn: () => agencyApi.listAgencyMembers(),
  });

  const linkInviteMutation = useMutation({
    mutationFn: () =>
      agencyApi.inviteAgencyMember({
        email: linkEmail,
        fullName: linkName || undefined,
        planCode: linkPlan,
        deliveryMethod: "link",
      }),
    onSuccess: (data) => {
      setError(null);
      setSuccess("Registration link created. Share it with your sub-user.");
      setLastInviteUrl(data.inviteUrl);
      setCopied(false);
      setLinkEmail("");
      setLinkName("");
      void qc.invalidateQueries({ queryKey: ["agency", "members"] });
    },
    onError: (e) => {
      setSuccess(null);
      setError(errMessage(e, "Could not create registration link"));
    },
  });

  const emailInviteMutation = useMutation({
    mutationFn: () =>
      agencyApi.inviteAgencyMember({
        email: emailInviteEmail,
        fullName: emailInviteName || undefined,
        planCode: emailInvitePlan,
        deliveryMethod: "email",
      }),
    onSuccess: (data) => {
      setLastInviteUrl(data.inviteUrl);
      setCopied(false);
      setEmailInviteEmail("");
      setEmailInviteName("");
      void qc.invalidateQueries({ queryKey: ["agency", "members"] });
      if (data.emailSent) {
        setError(null);
        setSuccess(
          "Invite email sent. They can register with the link in that message.",
        );
      } else {
        setSuccess(null);
        setError(
          data.emailError
            ? `Invite created, but email failed: ${data.emailError}. Copy the link below and share it manually.`
            : "Invite created, but the email could not be sent. Copy the link below and share it manually.",
        );
      }
    },
    onError: (e) => {
      setSuccess(null);
      setError(errMessage(e, "Could not send invite email"));
    },
  });

  const changePlanMutation = useMutation({
    mutationFn: (args: { id: string; planCode: Tier1PlanCode }) =>
      agencyApi.changeAgencyMemberPlan(args.id, args.planCode),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["agency", "members"] }),
    onError: (e) => setError(errMessage(e, "Could not change plan")),
  });

  async function copyInviteUrl() {
    if (!lastInviteUrl) return;
    try {
      await navigator.clipboard.writeText(lastInviteUrl);
      setCopied(true);
    } catch {
      setCopied(false);
      setError("Could not copy link. Select and copy it manually.");
    }
  }

  return (
    <div className="grid gap-6" data-testid="agency-page">
      <PageHeader
        eyebrow="Agency"
        title="Agency seats"
        description="Invite Tier-1 sub-users with a registration link or by email, then manage their plans."
      />

      {error ? <Alert tone="error">{error}</Alert> : null}
      {success ? <Alert tone="success">{success}</Alert> : null}
      {lastInviteUrl ? (
        <Alert tone="success">
          <p className="font-semibold">Registration link</p>
          <p className="mt-1 break-all text-sm">{lastInviteUrl}</p>
          <div className="mt-3">
            <Button size="sm" variant="secondary" onClick={() => void copyInviteUrl()}>
              {copied ? "Copied" : "Copy link"}
            </Button>
          </div>
        </Alert>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="grid gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl border border-accent/20 bg-accent-soft text-accent">
              <Link2 className="h-5 w-5" />
            </span>
            <div>
              <p className="font-bold text-ink">Invite by registration link</p>
              <p className="mt-1 text-sm text-ink-muted">
                Generate a one-time register URL you can share yourself.
              </p>
            </div>
          </div>
          <Input
            label="Email"
            type="email"
            value={linkEmail}
            onChange={(e) => setLinkEmail(e.target.value)}
            placeholder="creator@example.com"
          />
          <Input
            label="Name (optional)"
            value={linkName}
            onChange={(e) => setLinkName(e.target.value)}
          />
          <Select
            label="Tier 1 plan"
            value={linkPlan}
            options={tier1Options}
            onChange={(e) => setLinkPlan(e.target.value as Tier1PlanCode)}
          />
          <Button
            onClick={() => linkInviteMutation.mutate()}
            loading={linkInviteMutation.isPending}
            disabled={!linkEmail}
          >
            Generate registration link
          </Button>
        </Card>

        <Card className="grid gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl border border-accent/20 bg-accent-soft text-accent">
              <Mail className="h-5 w-5" />
            </span>
            <div>
              <p className="font-bold text-ink">Invite by email</p>
              <p className="mt-1 text-sm text-ink-muted">
                Email the registration link directly to the sub-user.
              </p>
            </div>
          </div>
          <Input
            label="Email"
            type="email"
            value={emailInviteEmail}
            onChange={(e) => setEmailInviteEmail(e.target.value)}
            placeholder="creator@example.com"
          />
          <Input
            label="Name (optional)"
            value={emailInviteName}
            onChange={(e) => setEmailInviteName(e.target.value)}
          />
          <Select
            label="Tier 1 plan"
            value={emailInvitePlan}
            options={tier1Options}
            onChange={(e) => setEmailInvitePlan(e.target.value as Tier1PlanCode)}
          />
          <Button
            onClick={() => emailInviteMutation.mutate()}
            loading={emailInviteMutation.isPending}
            disabled={!emailInviteEmail}
          >
            Send invite email
          </Button>
        </Card>
      </div>

      <Card padding="none" className="overflow-hidden">
        <div className="border-b border-line px-5 py-4 font-bold">Members</div>
        <div className="divide-y divide-line">
          {(members.data?.members ?? []).map((member) => (
            <div
              key={member.id}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
            >
              <div>
                <p className="font-semibold text-ink">
                  {member.fullName || member.email}
                </p>
                <p className="text-sm text-ink-muted">{member.email}</p>
                <div className="mt-2 flex gap-2">
                  <Badge tone="muted">{member.status}</Badge>
                  <Badge>{member.assignedPlanCode}</Badge>
                </div>
              </div>
              <Select
                label="Change plan"
                value={member.assignedPlanCode}
                options={tier1Options}
                onChange={(e) =>
                  changePlanMutation.mutate({
                    id: member.id,
                    planCode: e.target.value as Tier1PlanCode,
                  })
                }
              />
            </div>
          ))}
          {!members.isLoading && (members.data?.members.length ?? 0) === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-ink-soft">
              No sub-users yet. Invite someone with a registration link or email.
            </p>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
