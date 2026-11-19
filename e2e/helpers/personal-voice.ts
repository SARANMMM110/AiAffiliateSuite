import type { Page } from "@playwright/test";

/** Create + train a READY personal voice via API (mock provider). No built-in AI voices. */
export async function createReadyPersonalVoiceViaApi(
  page: Page,
  name = "E2E Personal Voice",
): Promise<string> {
  return page.evaluate(async (profileName) => {
    const csrf = document.cookie
      .split(";")
      .map((p) => p.trim())
      .find((p) => p.startsWith("aas_csrf="))
      ?.slice("aas_csrf=".length);
    const csrfHeader = csrf
      ? { "X-CSRF-Token": decodeURIComponent(csrf) }
      : {};

    const created = await fetch("/api/voices", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...csrfHeader,
      },
      body: JSON.stringify({
        name: profileName,
        consentConfirmed: true,
      }),
    }).then(async (r) => {
      const json = await r.json();
      if (!r.ok) {
        throw new Error(json?.error?.message ?? `create voice ${r.status}`);
      }
      return json;
    });

    const voiceId = created.data.voice.id as string;
    const sample = new Uint8Array(12_000);
    sample[0] = 0x52;
    sample[1] = 0x49;
    sample[2] = 0x46;
    sample[3] = 0x46;
    sample[8] = 0x57;
    sample[9] = 0x41;
    sample[10] = 0x56;
    sample[11] = 0x45;
    const form = new FormData();
    form.append("sample", new Blob([sample], { type: "audio/wav" }), "sample.wav");

    const trained = await fetch(`/api/voices/${voiceId}/train`, {
      method: "POST",
      credentials: "include",
      headers: { ...csrfHeader },
      body: form,
    }).then(async (r) => {
      const json = await r.json();
      if (!r.ok) {
        throw new Error(json?.error?.message ?? `train ${r.status}`);
      }
      return json;
    });
    void trained;

    for (let i = 0; i < 60; i += 1) {
      await new Promise((r) => setTimeout(r, 500));
      const status = await fetch(`/api/voices/${voiceId}/training-status`, {
        credentials: "include",
      }).then((r) => r.json());
      if (status?.data?.status === "READY") return voiceId;
      if (status?.data?.status === "FAILED") {
        throw new Error(
          status?.data?.job?.errorMessage ?? "personal voice training failed",
        );
      }
    }
    throw new Error("personal voice training timed out");
  }, name);
}
