import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Link2, Plus, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { errMessage } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  emailApi,
  type OptInFormDesign,
  type SubscriptionForm,
} from "@/services/email";

const defaultDesign: OptInFormDesign = {
  headline: "Join Our Newsletter",
  subheadline: "Get the latest tips and updates delivered to your inbox.",
  headlineColor: "#0f172a",
  headlineSize: "24px",
  subheadlineColor: "#64748b",
  subheadlineSize: "15px",
  buttonText: "Subscribe Now",
  buttonColor: "#0284c7",
  buttonTextColor: "#ffffff",
  formBackground: "#ffffff",
  inputBackground: "#f8fafc",
  cornerRadius: "16px",
};

const SIZE_OPTIONS = ["14px", "15px", "16px", "18px", "20px", "24px", "28px", "32px"];
const RADIUS_OPTIONS = ["0px", "8px", "12px", "16px", "20px", "24px", "999px"];

function mergeDesign(design?: Partial<OptInFormDesign> | null): OptInFormDesign {
  return { ...defaultDesign, ...(design ?? {}) };
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-semibold text-ink-soft">{label}</span>
      <div className="flex items-center gap-2 rounded-2xl border border-line bg-paper px-2.5 py-2">
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#000000"}
          onChange={(e) => onChange(e.target.value)}
          className="h-8 w-10 cursor-pointer rounded-lg border-0 bg-transparent p-0"
        />
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none"
        />
      </div>
    </label>
  );
}

function SizeSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-semibold text-ink-soft">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-2xl border border-line bg-paper px-3.5 py-2.5 text-ink outline-none transition hover:border-line-strong focus:border-accent focus:bg-surface"
      >
        {SIZE_OPTIONS.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </label>
  );
}

function FormPreview({
  design,
  buttonText,
}: {
  design: OptInFormDesign;
  buttonText: string;
}) {
  const radius = design.cornerRadius;
  return (
    <div
      className="mx-auto w-full max-w-md border border-line p-6 shadow-[var(--shadow-sm)]"
      style={{
        background: design.formBackground || "#fff",
        borderRadius: radius,
      }}
    >
      <div className="grid gap-4 text-center">
        <h3
          className="font-semibold leading-tight"
          style={{
            color: design.headlineColor,
            fontSize: design.headlineSize,
          }}
        >
          {design.headline || "Join Our Newsletter"}
        </h3>
        <p
          className="leading-relaxed"
          style={{
            color: design.subheadlineColor,
            fontSize: design.subheadlineSize,
          }}
        >
          {design.subheadline}
        </p>
        {(["First Name", "Last Name", "Email Address"] as const).map((ph) => (
          <input
            key={ph}
            disabled
            placeholder={ph}
            className="w-full border border-line px-3.5 py-2.5 text-left text-sm outline-none"
            style={{
              background: design.inputBackground || "#f8fafc",
              borderRadius: radius,
            }}
          />
        ))}
        <button
          type="button"
          disabled
          className="w-full px-4 py-3 text-sm font-semibold"
          style={{
            background: design.buttonColor,
            color: design.buttonTextColor,
            borderRadius: radius,
          }}
        >
          {buttonText || "Subscribe Now"}
        </button>
        <p className="text-xs text-ink-muted">
          We respect your privacy. Unsubscribe at any time.
        </p>
      </div>
    </div>
  );
}

export function OptInFormsPanel({ onBack }: { onBack: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [view, setView] = useState<"list" | "editor">("list");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("New Opt-in Form");
  const [successMessage, setSuccessMessage] = useState("Thank you for subscribing!");
  const [isActive, setIsActive] = useState(true);
  const [design, setDesign] = useState<OptInFormDesign>(defaultDesign);
  const [savedPublicKey, setSavedPublicKey] = useState<string | null>(null);

  const forms = useQuery({
    queryKey: ["email", "forms"],
    queryFn: emailApi.listForms,
  });

  const patchDesign = <K extends keyof OptInFormDesign>(
    key: K,
    value: OptInFormDesign[K],
  ) => setDesign((d) => ({ ...d, [key]: value }));

  const openNew = () => {
    setEditingId(null);
    setName("New Opt-in Form");
    setSuccessMessage("Thank you for subscribing!");
    setIsActive(true);
    setDesign(defaultDesign);
    setSavedPublicKey(null);
    setView("editor");
  };

  const openEdit = (form: SubscriptionForm) => {
    setEditingId(form.id);
    setName(form.name);
    setSuccessMessage(form.successMessage ?? "Thank you for subscribing!");
    setIsActive(form.isActive !== false);
    setDesign(mergeDesign(form.design));
    setSavedPublicKey(form.publicKey);
    setView("editor");
  };

  const save = useMutation({
    mutationFn: async () => {
      const body = {
        name: name.trim() || "New Opt-in Form",
        successMessage: successMessage.trim() || "Thank you for subscribing!",
        isActive,
        requireConsent: true,
        design,
      };
      if (editingId) return emailApi.updateForm(editingId, body);
      return emailApi.createForm(body);
    },
    onSuccess: (data) => {
      setEditingId(data.form.id);
      setSavedPublicKey(data.form.publicKey);
      toast.success("Form saved.", "Opt-in Forms");
      void qc.invalidateQueries({ queryKey: ["email", "forms"] });
    },
    onError: (e) => {
      toast.error(errMessage(e, "Could not save form"));
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => emailApi.deleteForm(id),
    onSuccess: async () => {
      toast.success("Form deleted.", "Opt-in Forms");
      await qc.invalidateQueries({ queryKey: ["email", "forms"] });
      setView("list");
    },
    onError: (e) => toast.error(errMessage(e, "Could not delete form")),
  });

  const embedSnippet = useMemo(() => {
    if (!savedPublicKey) return null;
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://yoursite.com";
    return `<iframe src="${origin}/subscribe/${savedPublicKey}" style="width:100%;max-width:420px;border:0;min-height:420px;" title="Subscribe"></iframe>`;
  }, [savedPublicKey]);

  useEffect(() => {
    if (view === "list") return;
  }, [view]);

  if (view === "list") {
    return (
      <div className="grid gap-5" data-testid="optin-forms">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft transition hover:text-ink"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Email
            </button>
            <h2 className="font-display text-3xl font-bold text-ink">Opt-in Forms</h2>
            <p className="mt-1 text-sm text-ink-soft">
              Create and customize forms to collect subscribers.
            </p>
          </div>
          <Button data-testid="optin-new" onClick={openNew}>
            <Plus className="h-4 w-4" aria-hidden />
            New Opt-in Form
          </Button>
        </div>

        <Card className="grid gap-0 overflow-hidden p-0">
          {forms.isLoading ? (
            <p className="p-5 text-sm text-ink-soft">Loading forms…</p>
          ) : forms.data?.items.length ? (
            <ul className="divide-y divide-line">
              {forms.data.items.map((f) => (
                <li
                  key={f.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div>
                    <p className="font-medium text-ink">{f.name}</p>
                    <p className="text-xs text-ink-soft">{f.publicKey}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{f.isActive === false ? "Inactive" : "Active"}</Badge>
                    <Button variant="secondary" onClick={() => openEdit(f)}>
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        if (!window.confirm("Delete this form?")) return;
                        remove.mutate(f.id);
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="grid place-items-center gap-3 p-10 text-center">
              <p className="font-display text-xl font-semibold text-ink">
                No opt-in forms yet
              </p>
              <p className="text-sm text-ink-soft">
                Build a branded subscribe form with a live preview.
              </p>
              <Button onClick={openNew}>
                <Plus className="h-4 w-4" aria-hidden />
                New Opt-in Form
              </Button>
            </div>
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="grid gap-5" data-testid="optin-form-editor">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={() => setView("list")}
            className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft transition hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            All Forms
          </button>
          <h2 className="font-display text-3xl font-bold text-ink">
            {editingId ? "Edit Opt-in Form" : "New Opt-in Form"}
          </h2>
        </div>
        <Button
          data-testid="optin-save"
          loading={save.isPending}
          onClick={() => save.mutate()}
        >
          <Save className="h-4 w-4" aria-hidden />
          Save Form
        </Button>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.95fr)]">
        <Card className="grid gap-5 content-start" padding="lg">
          <Input
            label="Form name"
            data-testid="optin-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          <div className="grid gap-3">
            <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-soft">
              Form design
            </h3>
            <Input
              label="Headline"
              value={design.headline}
              onChange={(e) => patchDesign("headline", e.target.value)}
            />
            <Textarea
              label="Subheadline"
              rows={2}
              value={design.subheadline}
              onChange={(e) => patchDesign("subheadline", e.target.value)}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <ColorField
                label="Headline color"
                value={design.headlineColor}
                onChange={(v) => patchDesign("headlineColor", v)}
              />
              <SizeSelect
                label="Headline size"
                value={design.headlineSize}
                onChange={(v) => patchDesign("headlineSize", v)}
              />
              <ColorField
                label="Subheadline color"
                value={design.subheadlineColor}
                onChange={(v) => patchDesign("subheadlineColor", v)}
              />
              <SizeSelect
                label="Subheadline size"
                value={design.subheadlineSize}
                onChange={(v) => patchDesign("subheadlineSize", v)}
              />
            </div>
            <Input
              label="Button text"
              value={design.buttonText}
              onChange={(e) => patchDesign("buttonText", e.target.value)}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <ColorField
                label="Button color"
                value={design.buttonColor}
                onChange={(v) => patchDesign("buttonColor", v)}
              />
              <ColorField
                label="Button text color"
                value={design.buttonTextColor}
                onChange={(v) => patchDesign("buttonTextColor", v)}
              />
              <ColorField
                label="Form background"
                value={design.formBackground}
                onChange={(v) => patchDesign("formBackground", v)}
              />
              <ColorField
                label="Input background"
                value={design.inputBackground}
                onChange={(v) => patchDesign("inputBackground", v)}
              />
            </div>
            <label className="grid gap-1.5 text-sm">
              <span className="font-semibold text-ink-soft">Corner rounding</span>
              <select
                value={design.cornerRadius}
                onChange={(e) => patchDesign("cornerRadius", e.target.value)}
                className="rounded-2xl border border-line bg-paper px-3.5 py-2.5 text-ink outline-none"
              >
                {RADIUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <Input
            label="Success message"
            value={successMessage}
            onChange={(e) => setSuccessMessage(e.target.value)}
          />

          <label className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-paper px-4 py-3">
            <span className="text-sm font-semibold text-ink">Form is active</span>
            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              data-testid="optin-active"
              onClick={() => setIsActive((v) => !v)}
              className={cn(
                "relative h-7 w-12 rounded-full transition",
                isActive ? "bg-accent" : "bg-line-strong",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition",
                  isActive ? "left-5" : "left-0.5",
                )}
              />
            </button>
          </label>

          <Button
            loading={save.isPending}
            onClick={() => save.mutate()}
          >
            <Save className="h-4 w-4" aria-hidden />
            Save Form
          </Button>
        </Card>

        <div className="grid gap-4 content-start">
          <Card className="grid gap-4 bg-mist/40" padding="lg">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-soft">
              Live preview
            </p>
            <FormPreview design={design} buttonText={design.buttonText} />
          </Card>

          <Card className="grid gap-2 border-dashed" padding="lg">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Link2 className="h-4 w-4 text-accent" aria-hidden />
              Embed
            </div>
            {embedSnippet ? (
              <pre className="overflow-x-auto rounded-2xl bg-paper p-3 text-xs text-ink-soft whitespace-pre-wrap">
                {embedSnippet}
              </pre>
            ) : (
              <p className="text-sm text-ink-soft">
                Save your form to generate the embed code.
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
