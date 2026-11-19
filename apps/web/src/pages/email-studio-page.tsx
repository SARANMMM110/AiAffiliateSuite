import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  FileInput,
  Mail,
  Send,
  Settings,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { EmailSetupPanel } from "@/components/email/email-setup-panel";
import { OptInFormsPanel } from "@/components/email/opt-in-forms-panel";
import { SendEmailPanel } from "@/components/email/send-email-panel";
import { SubscribersPanel } from "@/components/email/subscribers-panel";
import { ApiClientError } from "@/services/api";
import { emailApi } from "@/services/email";

type Tab = "hub" | "setup" | "subscribers" | "forms" | "composer" | "campaigns";

const hubLinks: Array<{
  id: Exclude<Tab, "hub" | "setup" | "campaigns">;
  title: string;
  description: string;
  icon: typeof Users;
}> = [
  {
    id: "subscribers",
    title: "Subscribers",
    description: "View and manage your email subscriber list.",
    icon: Users,
  },
  {
    id: "forms",
    title: "Opt-in Forms",
    description: "Create and customize forms to collect subscribers.",
    icon: FileInput,
  },
  {
    id: "composer",
    title: "Send Email",
    description: "Compose and send emails to your subscribers.",
    icon: Send,
  },
];

function errMessage(error: unknown) {
  if (error instanceof ApiClientError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong";
}

export function EmailStudioPage() {
  const [tab, setTab] = useState<Tab>("hub");
  const toast = useToast();
  const qc = useQueryClient();

  const campaigns = useQuery({
    queryKey: ["email", "campaigns"],
    queryFn: emailApi.listCampaigns,
    enabled: tab === "hub" || tab === "campaigns",
  });

  const [campaignName, setCampaignName] = useState("New campaign");

  const campaignItems = campaigns.data?.items ?? [];
  const campaignsEmpty = Boolean(campaigns.data && campaignItems.length === 0);

  const goHub = () => setTab("hub");

  const invalidateEmail = async () => {
    await qc.invalidateQueries({ queryKey: ["email"] });
  };

  const createCampaign = useMutation({
    mutationFn: () =>
      emailApi.createCampaign({
        name: campaignName,
        subject: campaignName,
        htmlContent:
          "<p>Draft campaign</p><p><a href=\"{{unsubscribe_url}}\">Unsubscribe</a></p>",
        textContent: "Draft campaign\n\nUnsubscribe: {{unsubscribe_url}}",
        audience: {},
      }),
    onSuccess: async () => {
      toast.success(
        "Campaign drafted — open Send Email to compose and deliver.",
        "Campaign",
      );
      await invalidateEmail();
    },
    onError: (e) => toast.error(errMessage(e)),
  });

  const sendCampaign = useMutation({
    mutationFn: (id: string) => emailApi.sendCampaign(id),
    onSuccess: async () => {
      toast.success("Campaign queued via mock delivery provider", "Campaign");
      await invalidateEmail();
    },
    onError: (e) => toast.error(errMessage(e)),
  });

  return (
    <div className="grid gap-6" data-testid="email-studio">
      {tab === "hub" ? (
        <div className="grid gap-6" data-testid="email-hub">
          <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-accent px-5 py-5 text-white shadow-[0_10px_28px_rgba(47,107,255,0.28)] sm:px-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
                <Mail className="h-6 w-6" aria-hidden />
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                  Email
                </h2>
                <p className="mt-0.5 text-sm text-white/85">
                  Manage your subscribers and optin forms
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              data-testid="email-hub-setup"
              className="border-white/30 bg-white/15 text-white hover:border-white/50 hover:bg-white/25"
              onClick={() => setTab("setup")}
            >
              <Settings className="h-4 w-4" aria-hidden />
              Email Setup
            </Button>
          </header>

          <div className="grid gap-4 sm:grid-cols-3">
            {hubLinks.map((link) => {
              const Icon = link.icon;
              return (
                <button
                  key={link.id}
                  type="button"
                  data-testid={`email-hub-${link.id}`}
                  onClick={() => setTab(link.id)}
                  className="group grid gap-4 rounded-2xl border border-line bg-surface p-5 text-left shadow-[var(--shadow-xs)] transition hover:border-accent/40 hover:shadow-[var(--shadow-sm)]"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="grid gap-1">
                    <span className="font-display text-xl font-semibold text-ink">
                      {link.title}
                    </span>
                    <span className="text-sm leading-relaxed text-ink-soft">
                      {link.description}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-accent">
                    Open
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                  </span>
                </button>
              );
            })}
          </div>

          <section className="grid gap-3" data-testid="email-hub-campaigns">
            <div className="flex items-center gap-2">
              <Send className="h-4 w-4 text-accent" aria-hidden />
              <h3 className="font-display text-xl font-semibold text-ink">
                Campaigns
              </h3>
            </div>

            <Card
              className={
                campaignsEmpty || campaigns.isLoading
                  ? "grid min-h-[280px] place-items-center p-8"
                  : "grid gap-4 p-5"
              }
            >
              {campaigns.isLoading ? (
                <p className="text-sm text-ink-soft">Loading campaigns…</p>
              ) : campaignsEmpty ? (
                <div className="grid max-w-md place-items-center gap-4 text-center">
                  <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-mist text-ink-muted">
                    <Mail className="h-8 w-8" aria-hidden />
                  </span>
                  <div className="grid gap-1">
                    <p className="font-display text-xl font-semibold text-ink">
                      No campaigns yet
                    </p>
                    <p className="text-sm text-ink-soft">
                      Compose and send your first email to see it here.
                    </p>
                  </div>
                  <Button
                    data-testid="email-hub-send"
                    onClick={() => setTab("composer")}
                  >
                    <Send className="h-4 w-4" aria-hidden />
                    Send an Email
                  </Button>
                </div>
              ) : (
                <>
                  <ul className="divide-y divide-line">
                    {campaignItems.slice(0, 6).map((c) => (
                      <li
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-3"
                      >
                        <div>
                          <p className="font-medium text-ink">{c.name}</p>
                          <p className="text-xs text-ink-soft">
                            {c.status} · {c.subject}
                          </p>
                        </div>
                        <Badge>{c.status}</Badge>
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => setTab("campaigns")}
                    >
                      View all campaigns
                    </Button>
                    <Button onClick={() => setTab("composer")}>
                      <Send className="h-4 w-4" aria-hidden />
                      Send an Email
                    </Button>
                  </div>
                </>
              )}
            </Card>
          </section>
        </div>
      ) : null}

      {tab === "setup" ? <EmailSetupPanel onBack={goHub} /> : null}

      {tab === "composer" ? (
        <SendEmailPanel
          onBack={goHub}
          onOpenSetup={() => setTab("setup")}
        />
      ) : null}

      {tab === "forms" ? <OptInFormsPanel onBack={goHub} /> : null}

      {tab === "subscribers" ? <SubscribersPanel onBack={goHub} /> : null}

      {tab !== "hub" &&
      tab !== "setup" &&
      tab !== "composer" &&
      tab !== "forms" &&
      tab !== "subscribers" ? (
        <button
          type="button"
          data-testid="email-back-hub"
          onClick={goHub}
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-ink-soft transition hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Email
        </button>
      ) : null}

      {tab === "campaigns" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="grid gap-3">
            <h3 className="font-display text-2xl">Create campaign</h3>
            <Input
              label="Campaign name"
              value={campaignName}
              onChange={(e) => setCampaignName(e.target.value)}
            />
            <p className="text-xs text-ink-soft">
              Prefer Send Email to compose and deliver a full message.
            </p>
            <Button
              data-testid="create-campaign"
              loading={createCampaign.isPending}
              onClick={() => createCampaign.mutate()}
            >
              Save draft campaign
            </Button>
            <Button variant="secondary" onClick={() => setTab("composer")}>
              Open Send Email
            </Button>
          </Card>
          <Card>
            <h3 className="font-display text-2xl">Campaigns</h3>
            {campaigns.isLoading ? (
              <p className="mt-3 text-ink-soft">Loading…</p>
            ) : campaignItems.length ? (
              <ul className="mt-3 divide-y divide-line">
                {campaignItems.map((c) => (
                  <li
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div>
                      <p className="font-medium">{c.name}</p>
                      <p className="text-xs text-ink-soft">
                        {c.status} · {c.subject}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge>{c.status}</Badge>
                      {c.status === "DRAFT" || c.status === "SCHEDULED" ? (
                        <Button
                          loading={sendCampaign.isPending}
                          onClick={() => {
                            if (
                              !window.confirm(
                                "Queue this campaign with the mock delivery provider?",
                              )
                            ) {
                              return;
                            }
                            sendCampaign.mutate(c.id);
                          }}
                        >
                          Send (mock)
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-ink-soft">No campaigns yet.</p>
            )}
          </Card>
        </div>
      ) : null}
    </div>
  );
}
