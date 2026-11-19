import { expect, test, type Page } from "@playwright/test";
import { clickAppNav } from "./helpers/nav";
import { createReadyPersonalVoiceViaApi } from "./helpers/personal-voice";

/**
 * Phase 3 voice + video browser flow.
 * Voice Training is personal-voice only; videos require READY personal voice.
 */

function uniqueUser() {
  const stamp = `${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
  return {
    email: `e2e3_${stamp}@example.com`,
    password: "Secret123",
    fullName: "Phase3 Tester",
  };
}

async function register(page: Page, user: ReturnType<typeof uniqueUser>) {
  await page.goto("/register");
  await page.getByLabel("Full name").fill(user.fullName);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/app\/?$/);
}

test.describe.configure({ mode: "serial" });

test("Phase 3 voice + video studio flow (test adapters)", async ({ page }) => {
  test.setTimeout(240_000);
  const user = uniqueUser();
  await register(page, user);

  await clickAppNav(page, "Voice Training");
  await expect(page.getByTestId("voice-studio")).toBeVisible();
  await expect(page.getByTestId("builtin-voice-panel")).toHaveCount(0);

  const voiceId = await createReadyPersonalVoiceViaApi(page, "Phase3 Personal");
  await page.reload();
  await expect(page.getByTestId(`voice-item-${voiceId}`)).toBeVisible({
    timeout: 20_000,
  });
  await page.getByTestId(`voice-item-${voiceId}`).click();
  await expect(page.getByTestId("voice-status")).toContainText(/READY/i);

  await page.getByTestId("preview-text").fill("Editable affiliate narration preview.");
  await page.getByTestId("generate-preview").click();
  await expect(
    page.getByTestId("preview-audio").or(page.getByTestId("preview-unavailable")),
  ).toBeVisible({ timeout: 60_000 });

  await clickAppNav(page, "Videos");
  await expect(page.getByTestId("video-library")).toBeVisible();
  await expect(page.getByTestId("create-new-video")).toBeEnabled();
  await page.getByTestId("create-new-video").click();
  await expect(page.getByTestId("make-new-video")).toBeVisible();

  await page.getByTestId("video-title").fill("E2E Promo Video");
  await page.getByTestId("product-url").fill("https://example.com/widget");
  await page.getByTestId("generate-script-create").click();
  await expect(page.getByTestId("video-editor")).toBeVisible({ timeout: 30_000 });

  await page.evaluate(async () => {
    const id = window.location.pathname.split("/").pop();
    const csrf = document.cookie
      .split(";")
      .map((p) => p.trim())
      .find((p) => p.startsWith("aas_csrf="))
      ?.slice("aas_csrf=".length);
    await fetch(`/api/videos/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(csrf ? { "X-CSRF-Token": decodeURIComponent(csrf) } : {}),
      },
      body: JSON.stringify({
        productName: "Widget Pro",
        productSummary:
          "Title: Widget Pro\n\nDescription: Listing-based demo product.",
      }),
    });
  });

  await page.getByTestId("generate-script").click();
  await expect
    .poll(
      async () => {
        const text = await page.getByTestId("video-jobs").textContent();
        return text ?? "";
      },
      { timeout: 60_000 },
    )
    .toMatch(/SCRIPT_GENERATION · SUCCEEDED/);

  await expect(page.getByText(/Scene 1|Hook|Introduction/i).first()).toBeVisible();

  await page.getByTestId("generate-all").click();
  await expect
    .poll(
      async () => {
        const text = await page.getByTestId("video-jobs").textContent();
        return text ?? "";
      },
      { timeout: 90_000 },
    )
    .toMatch(/BATCH_SCENE_ASSETS · SUCCEEDED/);

  await page.getByTestId("render-video").click();
  await expect
    .poll(
      async () => {
        const jobs = (await page.getByTestId("video-jobs").textContent()) ?? "";
        const status =
          (await page
            .getByTestId("video-editor")
            .locator("p", { hasText: "Status:" })
            .textContent()) ?? "";
        return `${jobs} ${status}`;
      },
      { timeout: 120_000 },
    )
    .toMatch(/VIDEO_RENDER · SUCCEEDED|Status:\s*COMPLETED/);

  await expect(page.getByTestId("download-video")).toBeVisible({
    timeout: 30_000,
  });
});
