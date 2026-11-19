import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { BonusDeliveryType, BonusType, UpdateBonusInput } from "@aas/shared";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/studio/status-badge";
import {
  errMessage,
  formatDateTime,
  formatMoney,
  labelize,
  nullIfBlank,
  parseOptionalNumber,
} from "@/lib/format";
import { resolveApiUrl } from "@/services/api";
import * as bonusesApi from "@/services/bonuses";
import type { BonusDetail } from "@/services/bonuses";
import { uploadFile } from "@/services/uploads";

type ResourceForm = {
  key: string;
  title: string;
  description: string;
  resourceType: string;
  fileUrl: string;
  fileAssetId: string | null;
  externalUrl: string;
};

type FormState = {
  name: string;
  shortDescription: string;
  detailedDescription: string;
  category: string;
  coverImageUrl: string;
  coverAssetId: string | null;
  bonusValue: string;
  originalValue: string;
  bonusType: BonusType;
  deliveryType: BonusDeliveryType;
  benefits: string[];
  targetAudience: string;
  instructions: string;
  callToAction: string;
  externalUrl: string;
  resources: ResourceForm[];
};

let resourceKeySeq = 0;
const nextKey = () => `res-${(resourceKeySeq += 1)}`;

function toForm(b: BonusDetail): FormState {
  return {
    name: b.name,
    shortDescription: b.shortDescription ?? "",
    detailedDescription: b.detailedDescription ?? "",
    category: b.category ?? "",
    coverImageUrl: b.coverImageUrl ?? "",
    coverAssetId: b.coverAssetId,
    bonusValue: b.bonusValue === null ? "" : String(b.bonusValue),
    originalValue: b.originalValue === null ? "" : String(b.originalValue),
    bonusType: b.bonusType,
    deliveryType: b.deliveryType,
    benefits: b.benefits,
    targetAudience: b.targetAudience ?? "",
    instructions: b.instructions ?? "",
    callToAction: b.callToAction ?? "",
    externalUrl: b.externalUrl ?? "",
    resources: b.resources.map((r) => ({
      key: nextKey(),
      title: r.title,
      description: r.description ?? "",
      resourceType: r.resourceType ?? "",
      fileUrl: r.fileUrl ?? "",
      fileAssetId: r.fileAssetId,
      externalUrl: r.externalUrl ?? "",
    })),
  };
}

function toPayload(f: FormState): UpdateBonusInput {
  return {
    name: f.name.trim(),
    shortDescription: nullIfBlank(f.shortDescription),
    detailedDescription: nullIfBlank(f.detailedDescription),
    category: nullIfBlank(f.category),
    coverImageUrl: nullIfBlank(f.coverImageUrl),
    coverAssetId: nullIfBlank(f.coverImageUrl) ? f.coverAssetId : null,
    bonusValue: parseOptionalNumber(f.bonusValue),
    originalValue: parseOptionalNumber(f.originalValue),
    bonusType: f.bonusType,
    deliveryType: f.deliveryType,
    benefits: f.benefits.map((b) => b.trim()).filter(Boolean),
    targetAudience: nullIfBlank(f.targetAudience),
    instructions: nullIfBlank(f.instructions),
    callToAction: nullIfBlank(f.callToAction),
    externalUrl: nullIfBlank(f.externalUrl),
    resources: f.resources.map((r, i) => ({
      title: r.title.trim(),
      description: nullIfBlank(r.description),
      resourceType: nullIfBlank(r.resourceType),
      fileUrl: nullIfBlank(r.fileUrl),
      fileAssetId: nullIfBlank(r.fileUrl) ? r.fileAssetId : null,
      externalUrl: nullIfBlank(r.externalUrl),
      sortOrder: i,
    })),
  };
}

export function BonusEditorPage() {
  const { bonusId = "" } = useParams();
  const query = useQuery({
    queryKey: ["bonuses", "detail", bonusId],
    queryFn: () => bonusesApi.getBonus(bonusId),
    enabled: Boolean(bonusId),
  });

  if (query.isLoading) {
    return (
      <p className="text-sm text-ink-soft" data-testid="bonus-editor-loading">
        Loading bonus…
      </p>
    );
  }
  if (query.isError || !query.data) {
    const message = errMessage(query.error, "Bonus not found");
    const gone =
      /not found/i.test(message) ||
      /404/.test(message) ||
      (query.error instanceof Error && /404|not found/i.test(query.error.message));
    return (
      <div className="grid gap-4" data-testid="bonus-editor-error">
        <Alert tone="error">
          {gone
            ? "This bonus no longer exists (it may have been deleted)."
            : message}
        </Alert>
        <div>
          <Link to="/app/bonuses">
            <Button variant="secondary">Back to Bonus Studio</Button>
          </Link>
        </div>
      </div>
    );
  }
  return <BonusEditorForm key={query.data.id} bonus={query.data} />;
}

function BonusEditorForm({ bonus }: { bonus: BonusDetail }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(() => toForm(bonus));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [coverHeadline, setCoverHeadline] = useState(bonus.name);
  const [coverText, setCoverText] = useState(bonus.shortDescription ?? "");
  const [coverPrompt, setCoverPrompt] = useState("");
  const [genWay, setGenWay] = useState<"details" | "prompt">("details");
  const [referenceAssetId, setReferenceAssetId] = useState<string | null>(null);
  const [referencePreviewUrl, setReferencePreviewUrl] = useState<string | null>(null);
  const referenceInput = useRef<HTMLInputElement>(null);

  const [baseline, setBaseline] = useState(() => JSON.stringify(toPayload(toForm(bonus))));
  const payload = useMemo(() => toPayload(form), [form]);
  const dirty = JSON.stringify(payload) !== baseline;

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const applyServer = (next: BonusDetail) => {
    qc.setQueryData(["bonuses", "detail", bonus.id], next);
    void qc.invalidateQueries({ queryKey: ["bonuses", "list"] });
    void qc.invalidateQueries({ queryKey: ["bonuses", "stats"] });
  };

  function validate(): string | null {
    if (!form.name.trim()) return "Name is required.";
    if (form.resources.some((r) => !r.title.trim())) {
      return "Every resource needs a title.";
    }
    for (const field of ["bonusValue", "originalValue"] as const) {
      if (form[field].trim() && parseOptionalNumber(form[field]) === null) {
        return "Values must be valid numbers.";
      }
    }
    return null;
  }

  const saveMutation = useMutation({
    mutationFn: () => bonusesApi.updateBonus(bonus.id, payload),
    onSuccess: (next) => {
      setNotice("Saved.");
      applyServer(next);
      const nextForm = toForm(next);
      setForm(nextForm);
      setBaseline(JSON.stringify(toPayload(nextForm)));
    },
    onError: (e) => setError(errMessage(e, "Save failed")),
  });

  const statusMutation = useMutation({
    mutationFn: async (action: "publish" | "unpublish" | "archive") => {
      if (dirty) await bonusesApi.updateBonus(bonus.id, payload);
      if (action === "publish") return bonusesApi.publishBonus(bonus.id);
      if (action === "unpublish") return bonusesApi.unpublishBonus(bonus.id);
      return bonusesApi.archiveBonus(bonus.id);
    },
    onSuccess: (next) => {
      setNotice(`Status is now ${next.status}.`);
      applyServer(next);
      const nextForm = toForm(next);
      setForm(nextForm);
      setBaseline(JSON.stringify(toPayload(nextForm)));
    },
    onError: (e) => setError(errMessage(e, "Status change failed")),
  });

  const duplicateMutation = useMutation({
    mutationFn: () => bonusesApi.duplicateBonus(bonus.id),
    onSuccess: (copy) => {
      void qc.invalidateQueries({ queryKey: ["bonuses"] });
      navigate(`/app/bonuses/${copy.id}`);
    },
    onError: (e) => setError(errMessage(e, "Duplicate failed")),
  });

  const deleteMutation = useMutation({
    mutationFn: () => bonusesApi.deleteBonus(bonus.id),
    onSuccess: () => {
      // Drop detail cache first so invalidate does not refetch the deleted bonus (404).
      qc.removeQueries({ queryKey: ["bonuses", "detail", bonus.id] });
      void qc.invalidateQueries({ queryKey: ["bonuses", "list"] });
      void qc.invalidateQueries({ queryKey: ["bonuses", "stats"] });
      navigate("/app/bonuses", { replace: true });
    },
    onError: (e) => setError(errMessage(e, "Delete failed")),
  });

  const generateCoverMutation = useMutation({
    mutationFn: () =>
      bonusesApi.generateBonusCover(
        bonus.id,
        genWay === "prompt"
          ? { prompt: nullIfBlank(coverPrompt) ?? undefined }
          : {
              headline: nullIfBlank(coverHeadline) ?? undefined,
              text: nullIfBlank(coverText) ?? undefined,
              referenceAssetId: referenceAssetId ?? undefined,
            },
      ),
    onSuccess: (result) => {
      setForm((f) => ({
        ...f,
        coverImageUrl: result.image.url,
        coverAssetId: result.image.assetId,
      }));
      setBaseline((prev) => {
        const parsed = JSON.parse(prev) as UpdateBonusInput;
        return JSON.stringify({
          ...parsed,
          coverImageUrl: result.image.url,
          coverAssetId: result.image.assetId,
        });
      });
      qc.setQueryData(["bonuses", "detail", bonus.id], (prev: BonusDetail | undefined) =>
        prev
          ? {
              ...prev,
              coverImageUrl: result.bonus.coverImageUrl,
              coverAssetId: result.bonus.coverAssetId,
              updatedAt: result.bonus.updatedAt,
            }
          : result.bonus,
      );
      void qc.invalidateQueries({ queryKey: ["bonuses", "list"] });
      setNotice(
        result.placeholder || result.image.placeholder
          ? "OpenAI rate limit — temporary placeholder shown (not a real AI cover). Wait a few minutes and generate again for high-quality results."
          : result.creditCost > 0
            ? `High-quality cover generated (−${result.creditCost} credits).`
            : "High-quality cover generated.",
      );
      setError(null);
    },
    onError: (e) => setError(errMessage(e, "Cover generation failed")),
  });

  async function handleUpload(
    file: File | undefined,
    target: "reference" | { resourceKey: string },
  ) {
    if (!file) return;
    setError(null);
    const uploadKey =
      target === "reference" ? "reference" : target.resourceKey;
    setUploading(uploadKey);
    try {
      const asset = await uploadFile(file);
      if (target === "reference") {
        setReferenceAssetId(asset.id);
        setReferencePreviewUrl(asset.url);
      } else {
        setForm((f) => ({
          ...f,
          resources: f.resources.map((r) =>
            r.key === target.resourceKey
              ? {
                  ...r,
                  fileUrl: asset.url,
                  fileAssetId: asset.id,
                  title: r.title || file.name,
                }
              : r,
          ),
        }));
      }
    } catch (e) {
      setError(errMessage(e, "Upload failed"));
    } finally {
      setUploading(null);
    }
  }

  const busy =
    saveMutation.isPending || statusMutation.isPending || generateCoverMutation.isPending;
  const canGenerateCover =
    genWay === "prompt"
      ? Boolean(coverPrompt.trim())
      : Boolean(coverHeadline.trim()) ||
        Boolean(coverText.trim()) ||
        Boolean(referenceAssetId);

  return (
    <div className="grid gap-6" data-testid="bonus-editor">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line/70 pb-5">
        <div>
          <Link
            to="/app/bonuses"
            className="text-sm font-medium text-ink-soft transition hover:text-accent hover:underline"
          >
            ← Bonus Studio
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h2 className="font-display text-4xl text-ink">{form.name || "Untitled Bonus"}</h2>
            <StatusBadge status={bonus.status} />
            {dirty ? <Badge tone="warn">Unsaved changes</Badge> : null}
          </div>
          <p className="mt-1 text-xs text-ink-soft">
            Created {formatDateTime(bonus.createdAt)} · updated {formatDateTime(bonus.updatedAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {bonus.status !== "PUBLISHED" ? (
            <Button
              data-testid="bonus-publish"
              disabled={busy}
              onClick={() => {
                const v = validate();
                if (v) return setError(v);
                setError(null);
                statusMutation.mutate("publish");
              }}
            >
              Publish
            </Button>
          ) : (
            <Button
              variant="secondary"
              data-testid="bonus-unpublish"
              disabled={busy}
              onClick={() => statusMutation.mutate("unpublish")}
            >
              Unpublish
            </Button>
          )}
          {bonus.status !== "ARCHIVED" ? (
            <Button
              variant="secondary"
              data-testid="bonus-archive"
              disabled={busy}
              onClick={() => statusMutation.mutate("archive")}
            >
              Archive
            </Button>
          ) : null}
          <Button
            variant="secondary"
            data-testid="bonus-duplicate"
            loading={duplicateMutation.isPending}
            onClick={() => duplicateMutation.mutate()}
          >
            Duplicate
          </Button>
          <Button
            variant="danger"
            data-testid="bonus-delete"
            loading={deleteMutation.isPending}
            onClick={() => {
              if (confirm(`Delete "${bonus.name}"? This cannot be undone.`)) {
                deleteMutation.mutate();
              }
            }}
          >
            Delete
          </Button>
        </div>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {notice ? (
        <Alert tone={/placeholder|rate limit/i.test(notice) ? "info" : "success"}>
          {notice}
        </Alert>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid gap-6">
          <Card
            className="grid gap-5 overflow-hidden border-0 bg-gradient-to-br from-surface via-surface to-mist/50 p-0 shadow-[var(--shadow-sm)]"
            data-testid="bonus-cover-studio"
          >
            <div className="grid gap-1 border-b border-line/60 px-6 py-5">
              <h3 className="font-display text-2xl text-ink">Create bonus image</h3>
              <p className="text-sm text-ink-soft">
                Generate in two ways: from title, concept &amp; reference — or from a prompt / concept.
              </p>
            </div>

            <div className="grid gap-5 px-6 pb-6">
              <div className="overflow-hidden rounded-2xl border border-line bg-mist">
                <div className="aspect-[16/9] w-full">
                  {form.coverImageUrl ? (
                    <img
                      src={resolveApiUrl(form.coverImageUrl)}
                      alt=""
                      className="h-full w-full object-cover"
                      data-testid="bonus-cover-preview"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-1 px-6 text-center">
                      <p className="text-sm font-medium text-ink-soft">No image yet</p>
                      <p className="text-xs text-ink-soft">
                        Generated covers appear here
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div
                className="flex gap-1 rounded-xl border border-line/80 bg-mist/60 p-1"
                role="tablist"
                aria-label="How to generate"
                data-testid="bonus-gen-way"
              >
                {(
                  [
                    ["details", "Title, concept & reference"],
                    ["prompt", "Prompt / concept"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={genWay === id}
                    data-testid={`bonus-gen-way-${id}`}
                    onClick={() => setGenWay(id)}
                    className={
                      genWay === id
                        ? "flex-1 rounded-lg bg-surface px-3 py-2 text-sm font-medium text-ink shadow-xs"
                        : "flex-1 rounded-lg px-3 py-2 text-sm font-medium text-ink-soft hover:bg-surface/70 hover:text-ink"
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>

              {genWay === "details" ? (
                <div className="grid gap-4" data-testid="bonus-essentials">
                  <Input
                    label="Title"
                    data-testid="bonus-cover-headline"
                    value={coverHeadline}
                    maxLength={120}
                    placeholder="e.g. Affiliate Launch Checklist"
                    onChange={(e) => {
                      const next = e.target.value;
                      setCoverHeadline(next);
                      update("name", next || form.name);
                    }}
                  />
                  <Textarea
                    label="Concept"
                    rows={4}
                    data-testid="bonus-cover-text"
                    value={coverText}
                    maxLength={500}
                    placeholder="Describe the bonus concept or the text that should appear on the image"
                    onChange={(e) => {
                      const next = e.target.value;
                      setCoverText(next);
                      update("shortDescription", next);
                    }}
                  />
                  <input type="hidden" data-testid="bonus-name" value={form.name} readOnly />
                  <div className="grid gap-3 rounded-2xl border border-dashed border-line bg-paper/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-ink">Reference image</p>
                        <p className="text-xs text-ink-soft">
                          Optional. Match this image’s style and layout.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          ref={referenceInput}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          data-testid="bonus-reference-file"
                          onChange={(e) => {
                            void handleUpload(e.target.files?.[0], "reference");
                            e.target.value = "";
                          }}
                        />
                        <Button
                          variant="secondary"
                          loading={uploading === "reference"}
                          onClick={() => referenceInput.current?.click()}
                        >
                          {referenceAssetId ? "Replace reference" : "Upload reference"}
                        </Button>
                        {referenceAssetId ? (
                          <Button
                            variant="ghost"
                            onClick={() => {
                              setReferenceAssetId(null);
                              setReferencePreviewUrl(null);
                            }}
                          >
                            Clear
                          </Button>
                        ) : null}
                      </div>
                    </div>
                    {referencePreviewUrl ? (
                      <div className="h-28 w-44 overflow-hidden rounded-xl border border-line bg-mist">
                        <img
                          src={resolveApiUrl(referencePreviewUrl)}
                          alt=""
                          className="h-full w-full object-cover"
                          data-testid="bonus-reference-preview"
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="grid gap-4" data-testid="bonus-prompt-way">
                  <Textarea
                    label="Prompt or concept"
                    rows={5}
                    data-testid="bonus-cover-prompt"
                    value={coverPrompt}
                    maxLength={2000}
                    placeholder="Enter a prompt or concept for the full image — style, layout, colors, and any text on the cover"
                    onChange={(e) => setCoverPrompt(e.target.value)}
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  data-testid="bonus-generate-cover"
                  disabled={!canGenerateCover || busy}
                  loading={generateCoverMutation.isPending}
                  onClick={() => {
                    setError(null);
                    setNotice(null);
                    generateCoverMutation.mutate();
                  }}
                >
                  Generate image
                </Button>
                <p className="text-xs text-ink-soft">
                  {genWay === "prompt"
                    ? "Uses your prompt or concept only."
                    : "Uses title, concept, and/or the reference image."}
                </p>
              </div>
            </div>
          </Card>

          <Card className="grid gap-6 p-5" data-testid="bonus-details">
              <div className="grid gap-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-ink">Benefits</h4>
                  <Button
                    variant="secondary"
                    onClick={() => update("benefits", [...form.benefits, ""])}
                  >
                    Add benefit
                  </Button>
                </div>
                {form.benefits.length === 0 ? (
                  <p className="text-sm text-ink-soft">No benefits listed yet.</p>
                ) : null}
                {form.benefits.map((b, i) => (
                  <div key={i} className="flex items-end gap-2">
                    <div className="flex-1">
                      <Input
                        label={`Benefit ${i + 1}`}
                        value={b}
                        onChange={(e) =>
                          update(
                            "benefits",
                            form.benefits.map((x, j) => (j === i ? e.target.value : x)),
                          )
                        }
                      />
                    </div>
                    <Button
                      variant="ghost"
                      onClick={() =>
                        update(
                          "benefits",
                          form.benefits.filter((_, j) => j !== i),
                        )
                      }
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>

              <div className="grid gap-4" data-testid="bonus-resources">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-ink">Resources</h4>
                  <Button
                    variant="secondary"
                    data-testid="bonus-add-resource"
                    onClick={() =>
                      update("resources", [
                        ...form.resources,
                        {
                          key: nextKey(),
                          title: "",
                          description: "",
                          resourceType: "",
                          fileUrl: "",
                          fileAssetId: null,
                          externalUrl: "",
                        },
                      ])
                    }
                  >
                    Add resource
                  </Button>
                </div>
                {form.resources.length === 0 ? (
                  <p className="text-sm text-ink-soft">
                    Attach downloadable files or external links delivered with this bonus.
                  </p>
                ) : null}
                {form.resources.map((r, i) => (
                  <ResourceEditor
                    key={r.key}
                    index={i}
                    resource={r}
                    uploading={uploading === r.key}
                    onChange={(next) =>
                      update(
                        "resources",
                        form.resources.map((x) => (x.key === r.key ? next : x)),
                      )
                    }
                    onRemove={() =>
                      update(
                        "resources",
                        form.resources.filter((x) => x.key !== r.key),
                      )
                    }
                    onUpload={(file) => void handleUpload(file, { resourceKey: r.key })}
                  />
                ))}
              </div>
          </Card>
        </div>

        <aside className="grid content-start gap-4 xl:sticky xl:top-4 xl:self-start">
          <Card className="grid gap-3" data-testid="bonus-save-panel">
            <Button
              data-testid="bonus-save"
              disabled={!dirty}
              loading={saveMutation.isPending}
              onClick={() => {
                const v = validate();
                if (v) return setError(v);
                setError(null);
                setNotice(null);
                saveMutation.mutate();
              }}
            >
              Save changes
            </Button>
            <p className="text-xs text-ink-soft">
              {dirty ? "You have unsaved changes." : "All changes saved."}
            </p>
          </Card>
          <BonusPreview form={form} />
        </aside>
      </div>
    </div>
  );
}

function ResourceEditor({
  index,
  resource,
  uploading,
  onChange,
  onRemove,
  onUpload,
}: {
  index: number;
  resource: ResourceForm;
  uploading: boolean;
  onChange: (next: ResourceForm) => void;
  onRemove: () => void;
  onUpload: (file: File | undefined) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  return (
    <div
      className="grid gap-3 rounded-2xl border border-line/70 bg-paper p-4"
      data-testid="bonus-resource"
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-ink">Resource {index + 1}</p>
        <Button variant="ghost" onClick={onRemove}>
          Remove
        </Button>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Input
          label="Title"
          value={resource.title}
          onChange={(e) => onChange({ ...resource, title: e.target.value })}
        />
        <Input
          label="Type (e.g. PDF, Notion template)"
          value={resource.resourceType}
          onChange={(e) => onChange({ ...resource, resourceType: e.target.value })}
        />
      </div>
      <Input
        label="Description"
        value={resource.description}
        onChange={(e) => onChange({ ...resource, description: e.target.value })}
      />
      <div className="grid gap-3 md:grid-cols-2">
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Input
              label="File URL"
              value={resource.fileUrl}
              placeholder="Upload or paste a URL"
              onChange={(e) =>
                onChange({ ...resource, fileUrl: e.target.value, fileAssetId: null })
              }
            />
          </div>
          <input
            ref={fileInput}
            type="file"
            className="hidden"
            onChange={(e) => {
              onUpload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Button
            variant="secondary"
            loading={uploading}
            onClick={() => fileInput.current?.click()}
          >
            Upload
          </Button>
        </div>
        <Input
          label="External link"
          value={resource.externalUrl}
          placeholder="https://"
          onChange={(e) => onChange({ ...resource, externalUrl: e.target.value })}
        />
      </div>
    </div>
  );
}

function BonusPreview({ form }: { form: FormState }) {
  const value = parseOptionalNumber(form.bonusValue);
  const original = parseOptionalNumber(form.originalValue);
  const benefits = form.benefits.map((b) => b.trim()).filter(Boolean);
  const resources = form.resources.filter((r) => r.title.trim());
  return (
    <Card className="grid gap-3 overflow-hidden p-0" data-testid="bonus-preview">
      <div className="aspect-[16/9] w-full bg-mist">
        {form.coverImageUrl ? (
          <img
            src={resolveApiUrl(form.coverImageUrl)}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs uppercase tracking-wide text-ink-soft">
            No cover image
          </div>
        )}
      </div>
      <div className="grid gap-3 p-5">
        <p className="eyebrow">Preview</p>
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{labelize(form.bonusType)}</Badge>
          {form.category ? <Badge tone="muted">{form.category}</Badge> : null}
        </div>
        <h4 className="font-display text-2xl text-ink">{form.name || "Untitled Bonus"}</h4>
        {form.shortDescription ? (
          <p className="text-sm text-ink-soft">{form.shortDescription}</p>
        ) : null}
        {value !== null || original !== null ? (
          <p className="text-sm">
            {original !== null && original !== value ? (
              <span className="mr-2 text-ink-soft line-through">{formatMoney(original)}</span>
            ) : null}
            {value !== null ? (
              <span className="font-semibold text-accent-strong">{formatMoney(value)} value</span>
            ) : null}
          </p>
        ) : null}
        {benefits.length > 0 ? (
          <ul className="grid gap-1 text-sm text-ink">
            {benefits.map((b, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-accent">✓</span>
                <span>{b}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {resources.length > 0 ? (
          <p className="text-xs text-ink-soft">
            Includes {resources.length} resource{resources.length === 1 ? "" : "s"}:{" "}
            {resources.map((r) => r.title).join(", ")}
          </p>
        ) : null}
        {form.callToAction ? (
          <div className="rounded-xl bg-accent px-4 py-2.5 text-center text-sm font-semibold text-surface">
            {form.callToAction}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
