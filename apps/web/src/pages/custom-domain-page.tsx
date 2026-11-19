import { useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { WhitelabelDomain } from "@aas/shared";
import { Check, Copy, Globe } from "lucide-react";
import { useAuth } from "@/app/auth-context";
import { PageHeader } from "@/components/studio/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { errMessage } from "@/lib/format";
import { cn } from "@/lib/utils";
import * as whitelabelApi from "@/services/whitelabel";

const STEPS = [
  { n: 1, label: "Enter domain" },
  { n: 2, label: "Add DNS records" },
  { n: 3, label: "Verify & connect" },
  { n: 4, label: "Connected" },
] as const;

/** Local/dev placeholders so you can test Whitelabel without real DNS. */
const TEMP_DOMAIN = "brand.demo.local";
const TEMP_DNS_NOTES =
  "Temporary local setup — CNAME brand → platform, TXT _aas-verify=demo (not real DNS).";

function stepFromDomain(domain: WhitelabelDomain | null): number {
  if (!domain) return 1;
  switch (domain.status) {
    case "PENDING":
    case "DNS":
      return 2;
    case "VERIFY":
    case "FAILED":
      return 3;
    case "ACTIVE":
      return 4;
    case "DISABLED":
      return 1;
    default:
      return 1;
  }
}

export function CustomDomainPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canWhitelabel = user?.planCode === "WHITELABEL";
  const [hostname, setHostname] = useState(TEMP_DOMAIN);
  const [notes, setNotes] = useState(TEMP_DNS_NOTES);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [manualStep, setManualStep] = useState<number | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [tempConnecting, setTempConnecting] = useState(false);

  const domains = useQuery({
    queryKey: ["whitelabel", "domains"],
    queryFn: () => whitelabelApi.listWhitelabelDomains(),
    enabled: canWhitelabel,
  });

  const domain =
    (domains.data?.domains ?? []).find((d) => d.status !== "DISABLED") ??
    (domains.data?.domains ?? [])[0] ??
    null;

  const autoStep = stepFromDomain(domain);
  const step = manualStep ?? autoStep;

  const guide = useQuery({
    queryKey: ["whitelabel", "dns-guide", domain?.id],
    queryFn: () => whitelabelApi.fetchDnsGuide(domain!.id),
    enabled: Boolean(domain?.id) && step >= 2,
  });

  useEffect(() => {
    setManualStep(null);
    setNotes(domain?.dnsNotes?.trim() ? domain.dnsNotes : TEMP_DNS_NOTES);
    if (domain?.hostname) setHostname(domain.hostname);
    else setHostname(TEMP_DOMAIN);
  }, [domain?.id, domain?.status, domain?.hostname, domain?.dnsNotes]);

  async function connectTemporaryDomain() {
    setTempConnecting(true);
    setError(null);
    setSuccess(null);
    try {
      setHostname(TEMP_DOMAIN);
      setNotes(TEMP_DNS_NOTES);
      const connected = await whitelabelApi.connectWhitelabelDomain({
        hostname: TEMP_DOMAIN,
      });
      await whitelabelApi.markDnsDone(connected.domain.id, TEMP_DNS_NOTES);
      await whitelabelApi.verifyWhitelabelDomain(connected.domain.id, true);
      setSuccess(
        `Temporary domain ${TEMP_DOMAIN} connected. Open Whitelabel to design your brand.`,
      );
      await qc.invalidateQueries({ queryKey: ["whitelabel"] });
      setManualStep(4);
    } catch (e) {
      setError(errMessage(e, "Could not connect temporary domain"));
    } finally {
      setTempConnecting(false);
    }
  }

  const connectMutation = useMutation({
    mutationFn: () =>
      whitelabelApi.connectWhitelabelDomain({ hostname: hostname.trim() }),
    onSuccess: async () => {
      setError(null);
      setSuccess("Domain saved. Add the DNS records below, then verify.");
      setHostname("");
      await qc.invalidateQueries({ queryKey: ["whitelabel"] });
      setManualStep(2);
    },
    onError: (e) => setError(errMessage(e, "Could not save domain")),
  });

  const dnsDoneMutation = useMutation({
    mutationFn: () => whitelabelApi.markDnsDone(domain!.id, notes),
    onSuccess: async () => {
      setError(null);
      setSuccess("DNS step saved. When records have propagated, verify the domain.");
      await qc.invalidateQueries({ queryKey: ["whitelabel"] });
      setManualStep(3);
    },
    onError: (e) => setError(errMessage(e, "Could not save DNS step")),
  });

  const verifyMutation = useMutation({
    mutationFn: (force: boolean) =>
      whitelabelApi.verifyWhitelabelDomain(domain!.id, force),
    onSuccess: async () => {
      setError(null);
      setSuccess("Domain connected. Configure Whitelabel branding next.");
      await qc.invalidateQueries({ queryKey: ["whitelabel"] });
      setManualStep(4);
    },
    onError: (e) => setError(errMessage(e, "Could not verify domain")),
  });

  const disconnectMutation = useMutation({
    mutationFn: () => whitelabelApi.disconnectWhitelabelDomain(domain!.id),
    onSuccess: async () => {
      setSuccess("Domain disconnected. Branding no longer publishes on that host.");
      await qc.invalidateQueries({ queryKey: ["whitelabel"] });
      setManualStep(1);
    },
    onError: (e) => setError(errMessage(e, "Could not disconnect domain")),
  });

  const records = useMemo(
    () => guide.data?.records ?? [],
    [guide.data?.records],
  );

  async function copyText(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setError("Could not copy — select the value manually.");
    }
  }

  if (!canWhitelabel) {
    return <Navigate to="/app" replace />;
  }

  const live = domain?.status === "ACTIVE";

  return (
    <div className="grid gap-6" data-testid="custom-domain-page">
      <PageHeader
        eyebrow="Branding"
        title="Custom domain"
        description="Connect your own domain — add DNS records, verify ownership, then confirm the connection. SSL is issued in your host panel (Caddy / Nginx / cPanel)."
        actions={
          live ? (
            <Badge tone="ok">Connected · {domain.hostname}</Badge>
          ) : domain ? (
            <Badge tone="muted">Setup in progress</Badge>
          ) : null
        }
      />

      {error ? <Alert tone="error">{error}</Alert> : null}
      {success ? <Alert tone="success">{success}</Alert> : null}
      {domain?.lastVerifyError ? (
        <Alert tone="error">{domain.lastVerifyError}</Alert>
      ) : null}

      {!live ? (
        <Card className="flex flex-wrap items-center justify-between gap-4 border-accent/25 bg-gradient-to-r from-[#eef4ff] to-white p-5">
          <div>
            <p className="font-bold text-ink">Quick local test</p>
            <p className="mt-1 text-sm text-ink-soft">
              Connect temporary domain <code>{TEMP_DOMAIN}</code> with demo DNS
              notes — skips real DNS so you can open Whitelabel.
            </p>
          </div>
          <Button
            loading={tempConnecting}
            onClick={() => void connectTemporaryDomain()}
            data-testid="custom-domain-temp-connect-banner"
          >
            Connect temporary domain
          </Button>
        </Card>
      ) : null}

      <Card className="grid gap-5 p-6">
        <div>
          <h2 className="text-lg font-bold text-ink">Custom domain</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Use a subdomain you control, such as <code>app.example.com</code>.
          </p>
        </div>

        <div
          className="grid gap-2 sm:grid-cols-4"
          role="tablist"
          aria-label="Domain setup steps"
        >
          {STEPS.map((s) => (
            <button
              key={s.n}
              type="button"
              role="tab"
              aria-selected={step === s.n}
              onClick={() => setManualStep(s.n)}
              className={cn(
                "flex items-center gap-2 rounded-2xl border px-3 py-3 text-left text-sm transition",
                step === s.n
                  ? "border-accent bg-accent text-white"
                  : s.n < step
                    ? "border-ok/30 bg-ok-soft text-ink"
                    : "border-line bg-white text-ink-soft",
              )}
            >
              <span
                className={cn(
                  "grid h-6 w-6 place-items-center rounded-full text-xs font-bold",
                  step === s.n ? "bg-white/20" : "bg-mist",
                )}
              >
                {s.n < step ? <Check className="h-3.5 w-3.5" /> : s.n}
              </span>
              <span className="font-semibold">{s.label}</span>
            </button>
          ))}
        </div>

        {step === 1 ? (
          <div className="grid gap-3">
            <h3 className="font-bold text-ink">Step 1 — Enter your domain</h3>
            <Alert tone="info">
              <p className="font-semibold">Temporary local details ready</p>
              <p className="mt-1 text-sm">
                Prefills <code>{TEMP_DOMAIN}</code> so you can test Whitelabel
                without real DNS. Use the one-click button below, or continue
                the normal wizard with your own domain.
              </p>
            </Alert>
            <Input
              label="Custom domain"
              value={hostname || domain?.hostname || TEMP_DOMAIN}
              onChange={(e) => setHostname(e.target.value)}
              placeholder={TEMP_DOMAIN}
              data-testid="custom-domain-hostname"
            />
            <div className="flex flex-wrap gap-3">
              <Button
                onClick={() => connectMutation.mutate()}
                loading={connectMutation.isPending}
                disabled={!(hostname.trim() || domain?.hostname)}
              >
                Continue →
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setHostname(TEMP_DOMAIN);
                  setNotes(TEMP_DNS_NOTES);
                }}
              >
                Fill temporary details
              </Button>
              <Button
                type="button"
                variant="secondary"
                loading={tempConnecting}
                onClick={() => void connectTemporaryDomain()}
                data-testid="custom-domain-temp-connect"
              >
                Connect temporary domain
              </Button>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="grid gap-4">
            <h3 className="font-bold text-ink">Step 2 — Add DNS records</h3>
            {domain ? (
              <>
                <p className="text-sm text-ink-soft">
                  Create these records at your DNS provider for{" "}
                  <code>{domain.hostname}</code>, then continue.
                </p>
                <div className="overflow-hidden rounded-2xl border border-line">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-mist text-ink-muted">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Type</th>
                        <th className="px-4 py-3 font-semibold">Name / Host</th>
                        <th className="px-4 py-3 font-semibold">Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {records.map((r) => (
                        <tr key={`${r.type}-${r.host}-${r.value}`}>
                          <td className="px-4 py-3">
                            <Badge>{r.type}</Badge>
                          </td>
                          <td className="px-4 py-3">
                            <code>{r.host}</code>
                            <button
                              type="button"
                              className="ml-2 inline-flex text-ink-muted hover:text-ink"
                              onClick={() => void copyText(r.host)}
                              aria-label="Copy host"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          </td>
                          <td className="px-4 py-3">
                            <code className="break-all">{r.value}</code>
                            <button
                              type="button"
                              className="ml-2 inline-flex text-ink-muted hover:text-ink"
                              onClick={() => void copyText(r.value)}
                              aria-label="Copy value"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            {r.note ? (
                              <p className="mt-1 text-xs text-ink-muted">{r.note}</p>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {copied ? (
                  <p className="text-xs text-ok">Copied: {copied}</p>
                ) : null}
                {guide.data?.serverIp ? (
                  <p className="text-sm text-ink-soft">
                    Or use an <strong>A record</strong> pointing to{" "}
                    <code>{guide.data.serverIp}</code> if your DNS host requires
                    it instead of a CNAME.
                  </p>
                ) : null}
                <Alert tone="info">
                  <p className="font-semibold">DNS on its own is not enough.</p>
                  <p className="mt-1 text-sm">
                    In cPanel (or your host panel), add{" "}
                    <code>{domain.hostname}</code> as an Addon / Alias and point
                    it at the same AI Affiliate app as{" "}
                    <code>{guide.data?.platformHostname || "this platform"}</code>
                    , then issue an SSL certificate for it.
                  </p>
                </Alert>
                <label className="grid gap-1.5 text-sm">
                  <span className="font-medium text-ink">Optional DNS notes</span>
                  <textarea
                    className="min-h-20 rounded-2xl border border-line bg-white px-3 py-2 text-sm outline-none focus:border-accent"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Internal notes about DNS setup…"
                  />
                </label>
                <div className="flex flex-wrap gap-3">
                  <Button variant="secondary" onClick={() => setManualStep(1)}>
                    ← Back
                  </Button>
                  <Button
                    onClick={() => dnsDoneMutation.mutate()}
                    loading={dnsDoneMutation.isPending}
                  >
                    I&apos;ve added DNS →
                  </Button>
                </div>
              </>
            ) : (
              <p className="text-sm text-ink-soft">Save a domain in step 1 first.</p>
            )}
          </div>
        ) : null}

        {step === 3 ? (
          <div className="grid gap-4">
            <h3 className="font-bold text-ink">Step 3 — Verify &amp; connect</h3>
            {domain ? (
              <>
                <p className="text-sm text-ink-soft">
                  We check that <code>{domain.hostname}</code> resolves here, or
                  that the TXT ownership record is present. Current status:{" "}
                  <strong>{domain.status}</strong>.
                </p>
                <ul className="grid gap-2 text-sm text-ink-soft">
                  <li>• DNS CNAME or A record added</li>
                  <li>• Host panel Addon / Alias points at this app</li>
                  <li>
                    • SSL certificate issued for <code>{domain.hostname}</code>
                  </li>
                  <li>
                    • TXT <code>_aas-verify.{domain.hostname}</code> present
                  </li>
                </ul>
                <div className="flex flex-wrap gap-3">
                  <Button variant="secondary" onClick={() => setManualStep(2)}>
                    ← Back
                  </Button>
                  <Button
                    onClick={() => verifyMutation.mutate(false)}
                    loading={verifyMutation.isPending}
                  >
                    Verify &amp; connect →
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      guide.data?.allowForce
                        ? verifyMutation.mutate(true)
                        : void connectTemporaryDomain()
                    }
                    loading={verifyMutation.isPending || tempConnecting}
                  >
                    Mark as connected (temporary)
                  </Button>
                </div>
              </>
            ) : (
              <p className="text-sm text-ink-soft">Save a domain first.</p>
            )}
          </div>
        ) : null}

        {step === 4 ? (
          <div className="grid gap-4">
            <h3 className="font-bold text-ink">Step 4 — Connected</h3>
            {live && domain ? (
              <>
                <p className="text-sm text-ink-soft">
                  Your portal is live at{" "}
                  <a
                    className="font-semibold text-accent hover:underline"
                    href={`https://${domain.hostname}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    https://{domain.hostname}
                  </a>
                  . Configure Whitelabel branding next — it only appears on this
                  domain.
                </p>
                <div className="flex flex-wrap gap-3">
                  <Link to="/app/whitelabel">
                    <Button>Open Whitelabel</Button>
                  </Link>
                  <a
                    href={`https://${domain.hostname}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Button variant="secondary">Open live site ↗</Button>
                  </a>
                  <Button
                    variant="secondary"
                    onClick={() => disconnectMutation.mutate()}
                    loading={disconnectMutation.isPending}
                  >
                    Disconnect domain
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-ink-soft">
                  Finish verification to mark the domain connected.
                </p>
                <Button variant="secondary" onClick={() => setManualStep(3)}>
                  ← Back to verify
                </Button>
              </>
            )}
          </div>
        ) : null}
      </Card>

      {domain ? (
        <Card className="overflow-hidden p-0">
          <div className="flex items-center gap-2 border-b border-line px-5 py-4 font-medium text-ink">
            <Globe className="h-4 w-4 text-accent" />
            Your connected domains
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div>
              <p className="font-semibold text-ink">
                <code>{domain.hostname}</code>
              </p>
              <div className="mt-1">
                <Badge tone={live ? "ok" : "muted"}>{domain.status}</Badge>
              </div>
            </div>
            <div className="flex gap-2">
              {live ? (
                <a
                  href={`https://${domain.hostname}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-semibold text-accent hover:underline"
                >
                  Open
                </a>
              ) : null}
              <Button
                size="sm"
                variant="secondary"
                onClick={() => disconnectMutation.mutate()}
                loading={disconnectMutation.isPending}
              >
                Disconnect
              </Button>
            </div>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
