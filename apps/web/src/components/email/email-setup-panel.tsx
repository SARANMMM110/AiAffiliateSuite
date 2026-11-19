import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Mail,
  Send,
  Server,
  Settings,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { errMessage } from "@/lib/format";
import { cn } from "@/lib/utils";
import { emailApi, type EmailEncryption } from "@/services/email";

type FormState = {
  fromName: string;
  fromEmail: string;
  replyToEmail: string;
  physicalAddress: string;
  smtpHost: string;
  smtpPort: string;
  smtpUsername: string;
  smtpPassword: string;
  smtpEncryption: EmailEncryption;
  emailsPerMinute: string;
  imapHost: string;
  imapPort: string;
  imapUsername: string;
  imapPassword: string;
  imapEncryption: EmailEncryption;
};

const emptyForm: FormState = {
  fromName: "",
  fromEmail: "",
  replyToEmail: "",
  physicalAddress: "",
  smtpHost: "",
  smtpPort: "587",
  smtpUsername: "",
  smtpPassword: "",
  smtpEncryption: "STARTTLS",
  emailsPerMinute: "30",
  imapHost: "",
  imapPort: "993",
  imapUsername: "",
  imapPassword: "",
  imapEncryption: "SSL/TLS",
};

const ENCRYPTION_OPTIONS: EmailEncryption[] = ["None", "SSL/TLS", "STARTTLS"];

function SectionTitle({
  icon: Icon,
  children,
}: {
  icon: typeof Server;
  children: string;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <Icon className="h-[18px] w-[18px] text-accent" aria-hidden />
      <h3 className="font-display text-[1.35rem] font-semibold tracking-tight text-ink">
        {children}
      </h3>
    </div>
  );
}

function EncryptionPicker({
  value,
  onChange,
  name,
}: {
  value: EmailEncryption;
  onChange: (next: EmailEncryption) => void;
  name: string;
}) {
  return (
    <fieldset className="grid gap-2.5">
      <legend className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
        Encryption
      </legend>
      <div className="flex flex-wrap gap-2.5">
        {ENCRYPTION_OPTIONS.map((option) => {
          const active = value === option;
          return (
            <label
              key={option}
              className={cn(
                "inline-flex cursor-pointer items-center gap-2.5 rounded-2xl border bg-paper px-4 py-2.5 text-sm font-medium transition",
                active
                  ? "border-accent text-ink shadow-[0_0_0_1px_rgba(47,107,255,0.25)]"
                  : "border-line text-ink-soft hover:border-line-strong hover:text-ink",
              )}
            >
              <span
                className={cn(
                  "grid h-4 w-4 place-items-center rounded-full border-2",
                  active ? "border-accent" : "border-line-strong",
                )}
                aria-hidden
              >
                <span
                  className={cn(
                    "h-2 w-2 rounded-full transition",
                    active ? "bg-accent" : "bg-transparent",
                  )}
                />
              </span>
              <input
                type="radio"
                className="sr-only"
                name={name}
                value={option}
                checked={active}
                onChange={() => onChange(option)}
              />
              {option}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function PasswordField({
  label,
  value,
  placeholder,
  onChange,
  testId,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (next: string) => void;
  testId: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex min-w-0 items-end gap-2.5">
      <div className="min-w-0 flex-1">
        <Input
          label={label}
          type={show ? "text" : "password"}
          data-testid={testId}
          value={value}
          placeholder={placeholder}
          autoComplete="new-password"
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="mb-[1px] h-[42px] shrink-0 rounded-2xl px-4"
        onClick={() => setShow((s) => !s)}
      >
        {show ? "Hide" : "Show"}
      </Button>
    </div>
  );
}

function HostPortRow({
  hostLabel,
  hostValue,
  hostPlaceholder,
  hostTestId,
  onHostChange,
  portLabel,
  portValue,
  portPlaceholder,
  portTestId,
  onPortChange,
}: {
  hostLabel: string;
  hostValue: string;
  hostPlaceholder: string;
  hostTestId: string;
  onHostChange: (v: string) => void;
  portLabel: string;
  portValue: string;
  portPlaceholder: string;
  portTestId: string;
  onPortChange: (v: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_6.5rem]">
      <div className="min-w-0">
        <Input
          label={hostLabel}
          data-testid={hostTestId}
          value={hostValue}
          placeholder={hostPlaceholder}
          onChange={(e) => onHostChange(e.target.value)}
        />
      </div>
      <div className="min-w-0 sm:max-w-[6.5rem]">
        <Input
          label={portLabel}
          data-testid={portTestId}
          inputMode="numeric"
          value={portValue}
          placeholder={portPlaceholder}
          onChange={(e) => onPortChange(e.target.value)}
        />
      </div>
    </div>
  );
}

function CredentialsRow({
  username,
  usernamePlaceholder,
  usernameTestId,
  onUsernameChange,
  password,
  passwordPlaceholder,
  passwordTestId,
  onPasswordChange,
}: {
  username: string;
  usernamePlaceholder: string;
  usernameTestId: string;
  onUsernameChange: (v: string) => void;
  password: string;
  passwordPlaceholder: string;
  passwordTestId: string;
  onPasswordChange: (v: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="min-w-0">
        <Input
          label="Username"
          data-testid={usernameTestId}
          value={username}
          placeholder={usernamePlaceholder}
          onChange={(e) => onUsernameChange(e.target.value)}
        />
      </div>
      <div className="min-w-0">
        <PasswordField
          label="Password"
          testId={passwordTestId}
          value={password}
          placeholder={passwordPlaceholder}
          onChange={onPasswordChange}
        />
      </div>
    </div>
  );
}

export function EmailSetupPanel({ onBack }: { onBack?: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [smtpPasswordSet, setSmtpPasswordSet] = useState(false);
  const [imapPasswordSet, setImapPasswordSet] = useState(false);

  const settings = useQuery({
    queryKey: ["email", "settings"],
    queryFn: emailApi.getSettings,
  });

  useEffect(() => {
    const s = settings.data?.settings;
    if (!s) return;
    setForm({
      fromName: s.fromName ?? "",
      fromEmail: s.fromEmail ?? "",
      replyToEmail: s.replyToEmail ?? "",
      physicalAddress: s.physicalAddress ?? "",
      smtpHost: s.smtpHost ?? "",
      smtpPort: String(s.smtpPort ?? 587),
      smtpUsername: s.smtpUsername ?? "",
      smtpPassword: "",
      smtpEncryption: s.smtpEncryption ?? "STARTTLS",
      emailsPerMinute: String(s.emailsPerMinute ?? 30),
      imapHost: s.imapHost ?? "",
      imapPort: String(s.imapPort ?? 993),
      imapUsername: s.imapUsername ?? "",
      imapPassword: "",
      imapEncryption: s.imapEncryption ?? "SSL/TLS",
    });
    setSmtpPasswordSet(s.smtpPasswordSet);
    setImapPasswordSet(s.imapPasswordSet);
  }, [settings.data]);

  const emailsPerHour = useMemo(() => {
    const n = Number(form.emailsPerMinute);
    if (!Number.isFinite(n) || n <= 0) return "—";
    return String(n * 60);
  }, [form.emailsPerMinute]);

  const patch = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const save = useMutation({
    mutationFn: () =>
      emailApi.saveSettings({
        fromName: form.fromName,
        fromEmail: form.fromEmail,
        replyToEmail: form.replyToEmail,
        physicalAddress: form.physicalAddress,
        smtpHost: form.smtpHost,
        smtpPort: Number(form.smtpPort) || 587,
        smtpUsername: form.smtpUsername,
        smtpPassword: form.smtpPassword || undefined,
        smtpEncryption: form.smtpEncryption,
        emailsPerMinute: Number(form.emailsPerMinute) || 30,
        imapHost: form.imapHost,
        imapPort: Number(form.imapPort) || 993,
        imapUsername: form.imapUsername,
        imapPassword: form.imapPassword || undefined,
        imapEncryption: form.imapEncryption,
      }),
    onSuccess: (data) => {
      toast.success("Settings saved.", "Email Setup");
      setSmtpPasswordSet(data.settings.smtpPasswordSet);
      setImapPasswordSet(data.settings.imapPasswordSet);
      setForm((f) => ({ ...f, smtpPassword: "", imapPassword: "" }));
      void qc.invalidateQueries({ queryKey: ["email", "settings"] });
    },
    onError: (e) => {
      toast.error(errMessage(e, "Could not save settings"));
    },
  });

  const testImap = useMutation({
    mutationFn: emailApi.testImap,
    onSuccess: (data) => {
      if (data.ok) {
        toast.success(data.message ?? "IMAP connection OK.", "IMAP");
      } else {
        toast.error(data.error ?? "IMAP test failed.");
      }
    },
    onError: (e) => {
      toast.error(errMessage(e, "IMAP test failed"));
    },
  });

  const sendTest = useMutation({
    mutationFn: () => {
      const to =
        form.fromEmail.trim() ||
        form.replyToEmail.trim() ||
        undefined;
      return emailApi.sendTest(to);
    },
    onSuccess: (data) => {
      if (data.ok) {
        toast.success(data.message ?? "Test email accepted.", "Send Test");
      } else {
        toast.error(data.error ?? "Send test failed.");
      }
    },
    onError: (e) => {
      toast.error(errMessage(e, "Send test failed"));
    },
  });

  return (
    <div
      className="mx-auto grid w-full max-w-4xl min-w-0 gap-7"
      data-testid="email-setup"
    >
      {onBack ? (
        <button
          type="button"
          data-testid="email-setup-back"
          onClick={onBack}
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-ink-soft transition hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Email
        </button>
      ) : null}

      <header className="flex items-center gap-4 rounded-2xl bg-accent px-5 py-5 text-white shadow-[0_10px_28px_rgba(47,107,255,0.28)] sm:px-6">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
          <Settings className="h-6 w-6" aria-hidden />
        </div>
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Email Setup
          </h2>
          <p className="mt-0.5 text-sm text-white/85">
            Configure your sender and delivery settings.
          </p>
        </div>
      </header>

      {settings.isLoading ? (
        <Card className="text-sm text-ink-soft">Loading settings…</Card>
      ) : null}

      <section className="grid gap-3">
        <SectionTitle icon={UserRound}>Sender Identity</SectionTitle>
        <Card className="grid min-w-0 gap-4 overflow-hidden" padding="lg">
          <Input
            label="From name"
            data-testid="setup-from-name"
            value={form.fromName}
            placeholder="Your Brand Name"
            onChange={(e) => patch("fromName", e.target.value)}
          />
          <Input
            label="From email"
            type="email"
            data-testid="setup-from-email"
            value={form.fromEmail}
            placeholder="hello@yourbrand.com"
            onChange={(e) => patch("fromEmail", e.target.value)}
          />
          <Input
            label="Reply-to email"
            type="email"
            data-testid="setup-reply-to"
            value={form.replyToEmail}
            placeholder="support@yourbrand.com"
            onChange={(e) => patch("replyToEmail", e.target.value)}
          />
          <Textarea
            label="Physical address"
            data-testid="setup-physical-address"
            rows={3}
            value={form.physicalAddress}
            placeholder={"123 Main St\nNew York, NY 10001\nUnited States"}
            onChange={(e) => patch("physicalAddress", e.target.value)}
          />
        </Card>
      </section>

      <section className="grid gap-3">
        <SectionTitle icon={Server}>SMTP Configuration</SectionTitle>
        <Card className="grid min-w-0 gap-5 overflow-hidden" padding="lg">
          <HostPortRow
            hostLabel="SMTP host"
            hostValue={form.smtpHost}
            hostPlaceholder="smtp.yourprovider.com"
            hostTestId="setup-smtp-host"
            onHostChange={(v) => patch("smtpHost", v)}
            portLabel="Port"
            portValue={form.smtpPort}
            portPlaceholder="587"
            portTestId="setup-smtp-port"
            onPortChange={(v) => patch("smtpPort", v)}
          />
          <CredentialsRow
            username={form.smtpUsername}
            usernamePlaceholder="SMTP username"
            usernameTestId="setup-smtp-user"
            onUsernameChange={(v) => patch("smtpUsername", v)}
            password={form.smtpPassword}
            passwordPlaceholder={
              smtpPasswordSet ? "••••••••" : "SMTP password"
            }
            passwordTestId="setup-smtp-pass"
            onPasswordChange={(v) => patch("smtpPassword", v)}
          />
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[minmax(0,12rem)_auto] sm:items-end">
            <Input
              label="Emails per minute"
              data-testid="setup-throttle"
              inputMode="numeric"
              value={form.emailsPerMinute}
              onChange={(e) => patch("emailsPerMinute", e.target.value)}
            />
            <p className="pb-2.5 text-sm text-ink-soft sm:whitespace-nowrap">
              Emails per hour: {emailsPerHour}
            </p>
          </div>
          <EncryptionPicker
            name="smtp-encryption"
            value={form.smtpEncryption}
            onChange={(v) => patch("smtpEncryption", v)}
          />
        </Card>
      </section>

      <section className="grid gap-3">
        <SectionTitle icon={Mail}>Bounce Inbox (IMAP)</SectionTitle>
        <Card className="grid min-w-0 gap-5 overflow-hidden" padding="lg">
          <p className="max-w-3xl text-sm leading-relaxed text-ink-soft">
            Configure the inbox where bounce notifications and spam complaints
            are received. This is typically the inbox for your reply-to email
            address. The system scans this inbox to automatically detect and
            record bounces and spam reports.
          </p>
          <HostPortRow
            hostLabel="IMAP host"
            hostValue={form.imapHost}
            hostPlaceholder="imap.yourprovider.com"
            hostTestId="setup-imap-host"
            onHostChange={(v) => patch("imapHost", v)}
            portLabel="Port"
            portValue={form.imapPort}
            portPlaceholder="993"
            portTestId="setup-imap-port"
            onPortChange={(v) => patch("imapPort", v)}
          />
          <CredentialsRow
            username={form.imapUsername}
            usernamePlaceholder="IMAP username"
            usernameTestId="setup-imap-user"
            onUsernameChange={(v) => patch("imapUsername", v)}
            password={form.imapPassword}
            passwordPlaceholder={
              imapPasswordSet ? "••••••••" : "IMAP password"
            }
            passwordTestId="setup-imap-pass"
            onPasswordChange={(v) => patch("imapPassword", v)}
          />
          <EncryptionPicker
            name="imap-encryption"
            value={form.imapEncryption}
            onChange={(v) => patch("imapEncryption", v)}
          />
          <div>
            <Button
              type="button"
              variant="secondary"
              data-testid="setup-test-imap"
              loading={testImap.isPending}
              onClick={() => testImap.mutate()}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden />
              Test IMAP Connection
            </Button>
          </div>
        </Card>
      </section>

      <div className="flex flex-wrap justify-end gap-3 pb-2">
        <Button
          data-testid="setup-save"
          loading={save.isPending}
          onClick={() => save.mutate()}
        >
          Save Settings
        </Button>
        <Button
          variant="secondary"
          data-testid="setup-send-test"
          loading={sendTest.isPending}
          onClick={() => sendTest.mutate()}
        >
          <Send className="h-4 w-4" aria-hidden />
          Send Test
        </Button>
      </div>
    </div>
  );
}
