import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  planNameForCode,
  planTierForCode,
  planTierLabel,
} from "@aas/shared";
import { useAuth } from "@/app/auth-context";
import { PageHeader } from "@/components/studio/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { getAiKeys, updateAiKeys } from "@/services/users";

function errMessage(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback;
}

export function AccountPage() {
  const { user } = useAuth();
  const toast = useToast();
  const canAgency = Boolean(
    user?.planCode &&
      ["AGENCY_50", "AGENCY_100", "AGENCY_250", "WHITELABEL"].includes(
        user.planCode,
      ),
  );

  const [openaiKeyInput, setOpenaiKeyInput] = useState("");
  const [keySet, setKeySet] = useState(false);
  const [keyPreview, setKeyPreview] = useState<string | null>(null);
  const [keyBusy, setKeyBusy] = useState(false);

  useEffect(() => {
    void getAiKeys()
      .then((r) => {
        setKeySet(r.aiKeys.openaiApiKeySet);
        setKeyPreview(r.aiKeys.openaiApiKeyPreview);
      })
      .catch((e) =>
        toast.error(errMessage(e, "Failed to load AI keys"), "Settings"),
      );
  }, [toast]);

  async function saveApiKey(e: FormEvent) {
    e.preventDefault();
    setKeyBusy(true);
    try {
      const r = await updateAiKeys({ openaiApiKey: openaiKeyInput.trim() });
      setKeySet(r.aiKeys.openaiApiKeySet);
      setKeyPreview(r.aiKeys.openaiApiKeyPreview);
      setOpenaiKeyInput("");
      toast.success(
        r.aiKeys.openaiApiKeySet
          ? "OpenAI API key saved. Text and image generation will use your key."
          : "OpenAI API key cleared.",
        "API key",
      );
    } catch (err) {
      toast.error(errMessage(err, "Failed to save key"), "API key");
    } finally {
      setKeyBusy(false);
    }
  }

  async function clearApiKey() {
    setKeyBusy(true);
    try {
      const r = await updateAiKeys({ openaiApiKey: "" });
      setKeySet(r.aiKeys.openaiApiKeySet);
      setKeyPreview(r.aiKeys.openaiApiKeyPreview);
      setOpenaiKeyInput("");
      toast.success("OpenAI API key removed from this account.", "API key");
    } catch (err) {
      toast.error(errMessage(err, "Failed to clear key"), "API key");
    } finally {
      setKeyBusy(false);
    }
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        eyebrow="Account"
        title="Settings"
        description="Profile details and your own AI keys for this workspace."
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

      <Card className="grid gap-4 p-5" data-testid="byok-openai-card">
        <div>
          <p className="font-bold text-ink">OpenAI API key (BYOK)</p>
          <p className="mt-1 text-sm text-ink-muted">
            Use your own OpenAI key for text and image generation (Writes,
            Instant Pages, video scripts, bonus/thumbnail covers). Voice,
            speech, and video render keep using the platform setup.
          </p>
        </div>

        {keySet ? (
          <p className="text-sm text-ink-soft" data-testid="byok-key-status">
            Saved key: <span className="font-mono">{keyPreview}</span>
          </p>
        ) : (
          <p className="text-sm text-amber-700" data-testid="byok-key-missing">
            No key saved yet — add one before generating text or images.
          </p>
        )}

        <form className="grid gap-3 max-w-xl" onSubmit={(e) => void saveApiKey(e)}>
          <Input
            label="OpenAI API key"
            type="password"
            autoComplete="off"
            placeholder="sk-…"
            value={openaiKeyInput}
            onChange={(e) => setOpenaiKeyInput(e.target.value)}
            data-testid="byok-openai-input"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              loading={keyBusy}
              disabled={!openaiKeyInput.trim()}
              data-testid="byok-openai-save"
            >
              Save key
            </Button>
            {keySet ? (
              <Button
                type="button"
                variant="secondary"
                loading={keyBusy}
                onClick={() => void clearApiKey()}
                data-testid="byok-openai-clear"
              >
                Remove key
              </Button>
            ) : null}
          </div>
        </form>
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
