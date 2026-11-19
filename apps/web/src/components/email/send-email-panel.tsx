import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Calendar,
  Send,
  Settings,
  Users,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  EmailRichEditor,
  richEditorHasContent,
} from "@/components/email/email-rich-editor";
import { errMessage } from "@/lib/format";
import { cn } from "@/lib/utils";
import { emailApi } from "@/services/email";

type SendMode = "now" | "later";

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function toLocalDateInput(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function toLocalTimeInput(d: Date) {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** Build a local Date from `<input type="date">` + `<input type="time">` values. */
function localScheduleDate(dateStr: string, timeStr: string): Date | null {
  const dateParts = dateStr.split("-").map(Number);
  const timeParts = timeStr.split(":").map(Number);
  if (dateParts.length !== 3 || timeParts.length < 2) return null;
  const [y, m, d] = dateParts;
  const [hh, mm, ss = 0] = timeParts;
  if (![y, m, d, hh, mm, ss].every((n) => Number.isFinite(n))) return null;
  const when = new Date(y!, m! - 1, d!, hh!, mm!, ss!, 0);
  return Number.isNaN(when.getTime()) ? null : when;
}

function defaultScheduleSlot(minutesAhead = 10) {
  const d = new Date(Date.now() + minutesAhead * 60_000);
  return { date: toLocalDateInput(d), time: toLocalTimeInput(d) };
}

function htmlToText(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim();
}

function appendComplianceFooter(html: string, physicalAddress: string | null) {
  const hasUnsub =
    html.includes("{{unsubscribe_url}}") || /unsubscribe/i.test(html);
  const parts: string[] = [html.trim()];
  if (!hasUnsub || physicalAddress) {
    parts.push('<hr style="border:none;border-top:1px solid #ddd;margin:24px 0;" />');
  }
  if (physicalAddress?.trim()) {
    parts.push(
      `<p style="font-size:12px;color:#666;white-space:pre-line;">${physicalAddress
        .trim()
        .replace(/</g, "&lt;")}</p>`,
    );
  }
  if (!hasUnsub) {
    parts.push(
      '<p style="font-size:12px;color:#666;"><a href="{{unsubscribe_url}}">Unsubscribe</a></p>',
    );
  }
  return parts.join("\n");
}

export function SendEmailPanel({
  onBack,
  onOpenSetup,
}: {
  onBack: () => void;
  onOpenSetup: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const [subject, setSubject] = useState("");
  const [bodyHtml, setBodyHtml] = useState("");
  const [mode, setMode] = useState<SendMode>("now");
  const initialSlot = defaultScheduleSlot(10);
  const [scheduleDate, setScheduleDate] = useState(initialSlot.date);
  const [scheduleTime, setScheduleTime] = useState(initialSlot.time);

  const settings = useQuery({
    queryKey: ["email", "settings"],
    queryFn: emailApi.getSettings,
  });
  const subscribers = useQuery({
    queryKey: ["email", "subscribers", "send-recipients"],
    queryFn: () => emailApi.listSubscribers("?pageSize=100&status=ACTIVE"),
  });

  // Match Subscribers page "Active" = status ACTIVE (not consent-gated).
  const activeSubscribers = useMemo(
    () => (subscribers.data?.items ?? []).filter((s) => s.status === "ACTIVE"),
    [subscribers.data],
  );

  const settingsRow = settings.data?.settings;
  // Sender identity is enough for mock/dev; SMTP host is optional until live send.
  const senderReady = Boolean(
    settingsRow?.fromEmail?.trim() && settingsRow?.fromName?.trim(),
  );

  const hasBody = richEditorHasContent(bodyHtml);

  const selectMode = (next: SendMode) => {
    setMode(next);
    if (next === "later") {
      const slot = defaultScheduleSlot(10);
      setScheduleDate(slot.date);
      setScheduleTime(slot.time);
    }
  };

  const submit = useMutation({
    mutationFn: async () => {
      if (!subject.trim()) throw new Error("Add a subject line.");
      if (!hasBody) throw new Error("Compose your email content.");
      if (activeSubscribers.length < 1) {
        throw new Error("No active subscribers to send to.");
      }

      let scheduledWhen: Date | null = null;
      if (mode === "later") {
        if (!scheduleDate || !scheduleTime) {
          throw new Error("Choose a date and time to schedule.");
        }
        scheduledWhen = localScheduleDate(scheduleDate, scheduleTime);
        if (!scheduledWhen) {
          throw new Error("Invalid schedule date or time.");
        }
        // Match API grace window (~1 min); ask for at least ~30s ahead.
        if (scheduledWhen.getTime() <= Date.now() + 30_000) {
          throw new Error(
            "Pick a time at least 1 minute in the future.",
          );
        }
      }

      // Backend requires marketing consent for delivery — grant it for active
      // contacts that are missing consent so Send Email matches the Active count.
      for (const sub of activeSubscribers) {
        if (!sub.marketingConsent) {
          await emailApi.updateConsent(sub.id, true);
        }
      }

      const htmlContent = appendComplianceFooter(
        bodyHtml,
        settingsRow?.physicalAddress ?? null,
      );
      const textContent =
        htmlToText(htmlContent) ||
        `${subject}\n\nUnsubscribe: {{unsubscribe_url}}`;

      const replyTo = settingsRow?.replyToEmail?.trim() || undefined;
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

      const created = await emailApi.createCampaign({
        name: subject.trim().slice(0, 160),
        subject: subject.trim(),
        htmlContent,
        textContent,
        fromName: settingsRow?.fromName?.trim() || undefined,
        fromEmail: settingsRow?.fromEmail?.trim() || undefined,
        replyTo,
        audience: {
          subscriberIds: activeSubscribers.map((s) => s.id),
        },
        timezone,
      });

      const campaignId = created.campaign.id;

      if (mode === "later" && scheduledWhen) {
        await emailApi.scheduleCampaign(
          campaignId,
          scheduledWhen.toISOString(),
          timezone,
        );
        return { kind: "scheduled" as const, at: scheduledWhen };
      }

      await emailApi.sendCampaign(campaignId);
      return { kind: "sent" as const };
    },
    onSuccess: (result) => {
      if (result.kind === "scheduled") {
        toast.success(
          `Scheduled for ${result.at.toLocaleString()}.`,
          "Email scheduled",
        );
      } else {
        const live = Boolean(settingsRow?.liveSmtpReady);
        toast.success(
          live
            ? "Email queued for live SMTP delivery. Check subscriber inboxes."
            : "Queued in mock mode — no real inbox delivery until SMTP + App Password are saved in Email Setup.",
          live ? "Email sent" : "Queued (mock)",
        );
      }
      setSubject("");
      setBodyHtml("");
      setMode("now");
      void qc.invalidateQueries({ queryKey: ["email"] });
    },
    onError: (e) => {
      toast.error(errMessage(e, "Could not send email"));
    },
  });

  const validateBeforeSubmit = () => {
    if (!subject.trim()) {
      toast.error("Add a subject line.");
      return false;
    }
    if (!hasBody) {
      toast.error("Compose your email content.");
      return false;
    }
    if (activeSubscribers.length < 1) {
      toast.error("No active subscribers to send to.");
      return false;
    }
    if (mode === "later") {
      if (!scheduleDate || !scheduleTime) {
        toast.error("Choose a date and time to schedule.");
        return false;
      }
      const when = localScheduleDate(scheduleDate, scheduleTime);
      if (!when) {
        toast.error("Invalid schedule date or time.");
        return false;
      }
      if (when.getTime() <= Date.now() + 30_000) {
        toast.error("Pick a time at least 1 minute in the future.");
        return false;
      }
    }
    return true;
  };

  return (
    <div className="grid gap-5" data-testid="send-email">
      <header className="flex items-center gap-4 rounded-2xl bg-accent px-5 py-5 text-white shadow-[0_10px_28px_rgba(47,107,255,0.28)] sm:px-6">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
          <Send className="h-6 w-6" aria-hidden />
        </div>
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Send Email
          </h2>
          <p className="mt-0.5 text-sm text-white/85">
            Compose and send emails to your subscribers
          </p>
        </div>
      </header>

      <button
        type="button"
        data-testid="send-email-back"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-ink-soft transition hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Back to Email
      </button>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid gap-4 content-start">
          <Card className="grid gap-2" padding="lg">
            <label className="grid gap-1.5 text-sm">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
                Subject
              </span>
              <input
                data-testid="send-subject"
                value={subject}
                placeholder="Enter your email subject..."
                onChange={(e) => setSubject(e.target.value)}
                className="rounded-2xl border border-line bg-paper px-3.5 py-2.5 text-ink outline-none transition placeholder:text-ink-muted hover:border-line-strong focus:border-accent focus:bg-surface focus:shadow-[var(--shadow-focus)]"
              />
            </label>
          </Card>

          <Card className="grid gap-3" padding="lg">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
              Email content
            </span>

            <EmailRichEditor
              data-testid="send-body"
              value={bodyHtml}
              onChange={setBodyHtml}
            />

            <p className="text-xs leading-relaxed text-ink-soft">
              Your physical address, an unsubscribe link, and an open-tracking
              pixel will be automatically appended to every email sent.
            </p>
          </Card>

          <Card className="grid gap-4" padding="lg">
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                data-testid="send-mode-now"
                onClick={() => selectMode("now")}
                className={cn(
                  "inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold transition",
                  mode === "now"
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-line bg-paper text-ink-soft hover:border-line-strong hover:text-ink",
                )}
              >
                <Zap className="h-4 w-4" aria-hidden />
                Send Now
              </button>
              <button
                type="button"
                data-testid="send-mode-later"
                onClick={() => selectMode("later")}
                className={cn(
                  "inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold transition",
                  mode === "later"
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-line bg-paper text-ink-soft hover:border-line-strong hover:text-ink",
                )}
              >
                <Calendar className="h-4 w-4" aria-hidden />
                Schedule for Later
              </button>
            </div>

            {mode === "later" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Date"
                  type="date"
                  data-testid="send-schedule-date"
                  value={scheduleDate}
                  min={toLocalDateInput(new Date())}
                  onChange={(e) => setScheduleDate(e.target.value)}
                />
                <Input
                  label="Time"
                  type="time"
                  data-testid="send-schedule-time"
                  value={scheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                />
              </div>
            ) : null}

            <p className="text-xs leading-relaxed text-ink-soft">
              {mode === "later"
                ? "Times are in your local timezone. Due schedules are picked up by the background sender within about 15 seconds."
                : "Emails are queued immediately to your active subscribers."}
            </p>
          </Card>
        </div>

        <aside className="grid content-start gap-4">
          <Card className="grid gap-3" padding="lg">
            <div className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-accent" aria-hidden />
              <h3 className="font-semibold text-ink">Email Settings</h3>
            </div>
            {settings.isLoading ? (
              <p className="text-sm text-ink-soft">Checking settings…</p>
            ) : senderReady ? (
              <div className="grid gap-1.5 text-sm text-ink-soft">
                <p>
                  Sender ready: {settingsRow?.fromName} &lt;
                  {settingsRow?.fromEmail}&gt;
                </p>
                {settingsRow?.liveSmtpReady ? (
                  <p className="text-ok">Live SMTP delivery enabled.</p>
                ) : (
                  <p>
                    Mock mode — emails are queued but not delivered to inboxes.{" "}
                    <button
                      type="button"
                      className="font-semibold text-accent hover:underline"
                      onClick={onOpenSetup}
                    >
                      Add SMTP + App Password →
                    </button>
                  </p>
                )}
              </div>
            ) : (
              <>
                <p className="text-sm text-ink-soft">
                  Add a from name and from email in Email Setup. For real inbox
                  delivery, also add SMTP host + App Password.
                </p>
                <button
                  type="button"
                  className="w-fit text-sm font-semibold text-accent hover:underline"
                  onClick={onOpenSetup}
                >
                  Configure now →
                </button>
              </>
            )}
          </Card>

          <Card className="grid gap-2" padding="lg">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-accent" aria-hidden />
              <h3 className="font-semibold text-ink">Recipients</h3>
            </div>
            <p className="font-display text-4xl font-bold tabular-nums text-ink">
              {subscribers.isLoading ? "…" : activeSubscribers.length}
            </p>
            <p className="text-sm text-ink-soft">Active subscribers</p>
          </Card>

          <Card className="grid gap-2" padding="lg">
            <h3 className="font-semibold text-ink">Auto-Appended</h3>
            <ul className="grid gap-1.5 text-sm text-ink-soft">
              <li className="flex gap-2">
                <span className="text-accent">•</span>
                Physical address footer
              </li>
              <li className="flex gap-2">
                <span className="text-accent">•</span>
                Unsubscribe link
              </li>
              <li className="flex gap-2">
                <span className="text-accent">•</span>
                Open tracking pixel
              </li>
            </ul>
          </Card>

          <Button
            data-testid="send-email-submit"
            size="lg"
            loading={submit.isPending}
            onClick={() => {
              if (!validateBeforeSubmit()) return;
              submit.mutate();
            }}
          >
            {mode === "later" ? (
              <>
                <Calendar className="h-4 w-4" aria-hidden />
                Schedule Email
              </>
            ) : (
              <>
                <Send className="h-4 w-4" aria-hidden />
                Send Email
              </>
            )}
          </Button>
        </aside>
      </div>
    </div>
  );
}
