import { expect, test, type Page } from "@playwright/test";
import { clickAppNav } from "./helpers/nav";
import { createReadyPersonalVoiceViaApi } from "./helpers/personal-voice";

/**
 * Phase 9.12 Voice Training Studio — personal voice only (mock providers).
 */

function uniqueUser() {
  const stamp = `${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
  return {
    email: `e2e912_${stamp}@example.com`,
    password: "Secret123",
    fullName: "Voice Studio Tester",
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

test("Phase 9.12 personal voice studio (no built-in AI voices)", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const user = uniqueUser();
  await register(page, user);

  await clickAppNav(page, "Voice Training");
  await expect(page.getByTestId("voice-studio")).toBeVisible();
  await expect(page.getByTestId("recording-session")).toBeVisible();
  await expect(page.getByTestId("training-script")).toBeVisible();
  await expect(page.getByTestId("start-recording")).toBeVisible();
  await expect(page.getByTestId("builtin-voice-panel")).toHaveCount(0);
  await expect(page.getByTestId("cloning-deferred")).toBeVisible();
  await expect(page.getByTestId("style-professional")).toBeVisible();
  await expect(page.getByTestId("preview-text")).toBeVisible();

  await page.getByTestId("voice-consent").check();
  await page.getByTestId("personal-profile-name").fill("E2E Personal Voice");
  await page.getByTestId("create-personal-profile").click();
  await expect(page.getByTestId("voice-success")).toBeVisible({
    timeout: 20_000,
  });

  const voiceId = await createReadyPersonalVoiceViaApi(page, "E2E Trained Voice");
  await page.reload();
  await expect(page.getByTestId(`voice-item-${voiceId}`)).toBeVisible({
    timeout: 20_000,
  });
  await page.getByTestId(`voice-item-${voiceId}`).click();
  await expect(page.getByTestId("voice-status")).toContainText(/READY/i);

  await page.getByTestId("preview-text").fill(
    "Hello from the Test Your Voice section.",
  );
  await page.getByTestId("generate-preview").click();
  await expect(
    page.getByTestId("preview-audio").or(page.getByTestId("preview-unavailable")),
  ).toBeVisible({ timeout: 60_000 });
});
