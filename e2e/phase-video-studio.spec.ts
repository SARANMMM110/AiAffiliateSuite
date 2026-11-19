import { expect, test, type Page } from "@playwright/test";
import { clickAppNav } from "./helpers/nav";
import { createReadyPersonalVoiceViaApi } from "./helpers/personal-voice";

function uniqueUser() {
  const stamp = `${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
  return {
    email: `e2evs_${stamp}@example.com`,
    password: "Secret123",
    fullName: "Video Studio Tester",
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

test("Video Studio gate + blank video + editor (mock providers)", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const user = uniqueUser();
  await register(page, user);

  await clickAppNav(page, "Videos");
  await expect(page.getByTestId("video-library")).toBeVisible();
  await expect(page.getByTestId("voice-gate-notice")).toBeVisible();
  await expect(page.getByTestId("create-new-video")).toBeDisabled();

  await createReadyPersonalVoiceViaApi(page, "VS Personal");
  await page.goto("/app/videos");
  await expect(page.getByTestId("voice-ready-notice")).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByTestId("create-new-video")).toBeEnabled();

  await page.getByTestId("create-new-video").click();
  await expect(page.getByTestId("make-new-video")).toBeVisible();
  await page.getByTestId("make-blank-video").click();
  await expect(page.getByTestId("video-editor")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("editor-voice-status")).toContainText(/READY/i);
  await expect(page.getByTestId("generate-all")).toBeVisible();
  await expect(page.getByTestId("render-video")).toBeVisible();
});
