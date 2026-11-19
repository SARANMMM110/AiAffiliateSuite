import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  Download,
  Mail,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { errMessage } from "@/lib/format";
import { cn } from "@/lib/utils";
import { emailApi, type Subscriber } from "@/services/email";

function formatSubscribedDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

function displayName(s: Subscriber) {
  const full = [s.firstName, s.lastName].filter(Boolean).join(" ").trim();
  return full || s.email.split("@")[0] || "Subscriber";
}

function statusLabel(status: string) {
  if (status === "ACTIVE") return "Subscribed";
  if (status === "UNSUBSCRIBED") return "Unsubscribed";
  return status.charAt(0) + status.slice(1).toLowerCase();
}

function toCsv(rows: Subscriber[]) {
  const header = ["firstName", "lastName", "email", "status", "createdAt", "totalOpens"];
  const lines = rows.map((s) =>
    [
      s.firstName ?? "",
      s.lastName ?? "",
      s.email,
      s.status,
      s.createdAt,
      String(s.totalOpens ?? 0),
    ]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(","),
  );
  return [header.join(","), ...lines].join("\n");
}

function parseCsv(text: string) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const first = lines[0]!.toLowerCase();
  const hasHeader = first.includes("email");
  const start = hasHeader ? 1 : 0;
  const rows: Array<{ email: string; firstName?: string; lastName?: string }> =
    [];
  for (let i = start; i < lines.length; i++) {
    const cols = lines[i]!.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    if (hasHeader) {
      const headers = lines[0]!.split(",").map((h) => h.trim().toLowerCase());
      const emailIdx = headers.findIndex((h) => h.includes("email"));
      const firstIdx = headers.findIndex((h) => h.includes("first"));
      const lastIdx = headers.findIndex((h) => h.includes("last"));
      const email = cols[emailIdx >= 0 ? emailIdx : 0] ?? "";
      if (!email.includes("@")) continue;
      rows.push({
        email,
        firstName: firstIdx >= 0 ? cols[firstIdx] : undefined,
        lastName: lastIdx >= 0 ? cols[lastIdx] : undefined,
      });
    } else {
      const email = cols.find((c) => c.includes("@")) ?? cols[0] ?? "";
      if (!email.includes("@")) continue;
      rows.push({
        email,
        firstName: cols[0]?.includes("@") ? undefined : cols[0],
        lastName: cols[1]?.includes("@") ? undefined : cols[1],
      });
    }
  }
  return rows;
}

export function SubscribersPanel({ onBack }: { onBack: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [consent, setConsent] = useState(true);

  const overview = useQuery({
    queryKey: ["email", "overview"],
    queryFn: emailApi.overview,
  });
  const list = useQuery({
    queryKey: ["email", "subscribers", search],
    queryFn: () =>
      emailApi.listSubscribers(
        `?pageSize=100${search.trim() ? `&q=${encodeURIComponent(search.trim())}` : ""}`,
      ),
  });

  const items = list.data?.items ?? [];
  const activeCount =
    (overview.data?.subscribers as { active?: number } | undefined)?.active ??
    items.filter((s) => s.status === "ACTIVE").length;
  const unsubCount =
    (overview.data?.subscribers as { unsubscribed?: number } | undefined)
      ?.unsubscribed ?? items.filter((s) => s.status === "UNSUBSCRIBED").length;

  const dirtyCount = useMemo(
    () =>
      items.filter((s) =>
        ["BOUNCED", "COMPLAINED", "SUPPRESSED"].includes(s.status),
      ).length,
    [items],
  );

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["email", "subscribers"] });
    void qc.invalidateQueries({ queryKey: ["email", "overview"] });
  };

  const create = useMutation({
    mutationFn: () =>
      emailApi.createSubscriber({
        email: email.trim(),
        firstName: firstName.trim() || undefined,
        lastName: lastName.trim() || undefined,
        marketingConsent: consent,
        consentMethod: consent ? "ui_checkbox" : undefined,
      }),
    onSuccess: () => {
      setEmail("");
      setFirstName("");
      setLastName("");
      setConsent(true);
      setShowAdd(false);
      toast.success("Subscriber added.");
      refresh();
    },
    onError: (e) =>
      toast.error(errMessage(e, "Could not add subscriber")),
  });

  const remove = useMutation({
    mutationFn: (id: string) => emailApi.deleteSubscriber(id),
    onSuccess: () => {
      toast.success("Subscriber removed.");
      refresh();
    },
    onError: (e) =>
      toast.error(errMessage(e, "Could not delete subscriber")),
  });

  const clean = useMutation({
    mutationFn: emailApi.cleanSubscribers,
    onSuccess: (data) => {
      toast.success(
        data.deleted
          ? `Cleaned ${data.deleted} bounced/suppressed contact(s).`
          : "List is already clean.",
      );
      refresh();
    },
    onError: (e) => toast.error(errMessage(e, "Could not clean list")),
  });

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const text = await file.text();
      const rows = parseCsv(text);
      if (!rows.length) throw new Error("No valid emails found in the file.");
      let created = 0;
      let failed = 0;
      for (const row of rows) {
        try {
          await emailApi.createSubscriber({
            email: row.email,
            firstName: row.firstName,
            lastName: row.lastName,
            marketingConsent: true,
            consentMethod: "csv_upload",
            source: "csv_upload",
          });
          created += 1;
        } catch {
          failed += 1;
        }
      }
      return { created, failed };
    },
    onSuccess: (data) => {
      toast.success(
        `Upload finished — added ${data.created}${data.failed ? `, skipped ${data.failed}` : ""}.`,
      );
      refresh();
    },
    onError: (e) => toast.error(errMessage(e, "Upload failed")),
  });

  const downloadList = () => {
    const csv = toCsv(items);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "subscribers.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid gap-5" data-testid="subscribers-panel">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-accent px-5 py-5 text-white shadow-[0_10px_28px_rgba(47,107,255,0.28)] sm:px-6">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
            <Users className="h-6 w-6" aria-hidden />
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Subscribers
            </h2>
            <p className="mt-0.5 text-sm text-white/85">
              View and manage your email subscriber list
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-6">
          <div>
            <p className="font-display text-3xl font-bold tabular-nums">
              {overview.isLoading ? "…" : activeCount}
            </p>
            <p className="text-sm text-white/80">Active</p>
          </div>
          <div>
            <p className="font-display text-3xl font-bold tabular-nums">
              {overview.isLoading ? "…" : unsubCount}
            </p>
            <p className="text-sm text-white/80">Unsubscribed</p>
          </div>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft transition hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to Email
        </button>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={downloadList} disabled={!items.length}>
            <Download className="h-4 w-4" aria-hidden />
            Download List
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) upload.mutate(file);
            }}
          />
          <Button
            variant="secondary"
            loading={upload.isPending}
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="h-4 w-4" aria-hidden />
            Upload Subscribers
          </Button>
          <Button
            variant="secondary"
            className="border-amber-400/60 text-amber-800"
            loading={clean.isPending}
            onClick={() => {
              if (
                !window.confirm(
                  "Remove bounced, complained, and suppressed contacts?",
                )
              ) {
                return;
              }
              clean.mutate();
            }}
          >
            <Sparkles className="h-4 w-4" aria-hidden />
            Clean List{dirtyCount ? ` (${dirtyCount})` : ""}
          </Button>
          <Button
            data-testid="add-subscriber"
            onClick={() => setShowAdd(true)}
          >
            <UserPlus className="h-4 w-4" aria-hidden />
            Add Subscriber
          </Button>
        </div>
      </div>

      {showAdd ? (
        <Card className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" padding="lg">
          <Input
            label="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
          />
          <Input
            label="First name"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
          />
          <Input
            label="Last name"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
          />
          <div className="flex flex-wrap items-end gap-2">
            <label className="mb-2 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              Consent
            </label>
            <Button
              loading={create.isPending}
              disabled={!email.trim()}
              onClick={() => create.mutate()}
            >
              <Plus className="h-4 w-4" aria-hidden />
              Add
            </Button>
            <Button variant="ghost" onClick={() => setShowAdd(false)}>
              Cancel
            </Button>
          </div>
        </Card>
      ) : null}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input
          data-testid="subscribers-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or email..."
          className="w-full rounded-2xl border border-line bg-paper py-2.5 pl-10 pr-3.5 text-sm text-ink outline-none transition placeholder:text-ink-muted hover:border-line-strong focus:border-accent focus:bg-surface focus:shadow-[var(--shadow-focus)]"
        />
      </div>

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-line bg-mist/60 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Date subscribed</th>
                <th className="px-4 py-3">Total opens</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-ink-soft">
                    Loading subscribers…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-ink-soft">
                    No subscribers yet. Add one or upload a CSV.
                  </td>
                </tr>
              ) : (
                items.map((s) => {
                  const name = displayName(s);
                  return (
                    <tr
                      key={s.id}
                      data-testid={`subscriber-row-${s.email}`}
                      className="hover:bg-mist/40"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="grid h-9 w-9 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent">
                            {initials(name)}
                          </span>
                          <div>
                            <p className="font-semibold text-ink">{name}</p>
                            <p className="text-xs text-ink-soft">{name}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-2 text-ink">
                          <Mail className="h-3.5 w-3.5 text-ink-muted" aria-hidden />
                          <span data-testid="subscriber-email">{s.email}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-ink-soft">
                        {formatSubscribedDate(s.createdAt)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-accent">
                        {s.totalOpens ?? 0}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
                            s.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-700"
                              : s.status === "UNSUBSCRIBED"
                                ? "bg-mist text-ink-soft"
                                : "bg-amber-50 text-amber-800",
                          )}
                        >
                          {s.status === "ACTIVE" ? (
                            <Check className="h-3 w-3" aria-hidden />
                          ) : null}
                          {statusLabel(s.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          aria-label={`Delete ${s.email}`}
                          className="rounded-lg p-2 text-ink-muted transition hover:bg-mist hover:text-danger"
                          onClick={() => {
                            if (!window.confirm(`Delete ${s.email}?`)) return;
                            remove.mutate(s.id);
                          }}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <p className="text-center text-sm text-ink-soft">
        Showing {items.length} of {items.length} subscribers
      </p>
    </div>
  );
}
