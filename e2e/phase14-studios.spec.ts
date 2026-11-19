import { expect, test, type Page } from "@playwright/test";
import { clickAppNav } from "./helpers/nav";

/**
 * Phase 14 — Bonus Studio, Thumbnail Studio, Campaign Studio browser journeys.
 * Uses mock/test AI providers only (never inherit paid OpenAI config).
 */

function uniqueUser() {
  const stamp = `${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
  return {
    email: `e2e_p14_${stamp}@example.com`,
    password: "Secret123",
    fullName: "Phase14 E2E Tester",
    stamp,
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

test("Phase 14 studios: bonuses, thumbnails, campaigns", async ({ page }) => {
  const user = uniqueUser();
  await register(page, user);

  // Sidebar entries must not show Soon
  const nav = page.getByTestId("app-sidebar-nav");
  await expect(nav.getByRole("link", { name: "Bonuses" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Thumbnails" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Campaigns" })).toBeVisible();
  await expect(nav.getByText("Soon")).toHaveCount(0);

  // --- Bonus Studio ---
  await clickAppNav(page, "Bonuses");
  await expect(page).toHaveURL(/\/app\/bonuses/);
  await expect(page.getByTestId("bonus-studio")).toBeVisible();
  await page.getByTestId("bonus-create").click();
  await expect(page).toHaveURL(/\/app\/bonuses\/[0-9a-f-]+/i);
  await expect(page.getByTestId("bonus-editor")).toBeVisible();

  const bonusName = `Bonus ${user.stamp}`;
  await page.getByTestId("bonus-name").fill(bonusName);
  await page.getByTestId("bonus-save").click();
  await page.getByTestId("bonus-publish").click();
  await expect(page.getByTestId("bonus-unpublish")).toBeVisible({ timeout: 15_000 });

  await clickAppNav(page, "Bonuses");
  await expect(page.getByTestId("bonus-studio")).toBeVisible();
  await page.getByTestId("bonus-search").fill(bonusName);
  await expect(page.getByText(bonusName).first()).toBeVisible({ timeout: 15_000 });

  // --- Thumbnail Studio ---
  await clickAppNav(page, "Thumbnails");
  await expect(page).toHaveURL(/\/app\/thumbnails/);
  await expect(page.getByTestId("thumbnail-studio")).toBeVisible();
  await page.getByTestId("thumbnail-create").click();
  await expect(page.getByTestId("thumbnail-create-panel")).toBeVisible();
  await page.getByTestId("thumbnail-create-name").fill(`Thumb ${user.stamp}`);
  await page.getByTestId("template-blank").click();
  await page.getByTestId("thumbnail-create-submit").click();
  await expect(page).toHaveURL(/\/app\/thumbnails\/[0-9a-f-]+/i, { timeout: 20_000 });
  await expect(page.getByTestId("thumbnail-editor")).toBeVisible();
  await expect(page.getByTestId("thumbnail-canvas-viewport")).toBeVisible();

  // Dirty the design so Save enables, then persist.
  const nameField = page.getByTestId("thumbnail-name");
  await nameField.fill(`Thumb ${user.stamp} edited`);
  await expect(page.getByTestId("thumbnail-save")).toBeEnabled({ timeout: 10_000 });
  await page.getByTestId("thumbnail-save").click();
  await expect(page.getByTestId("thumbnail-save")).toBeDisabled({ timeout: 15_000 });

  const exportCard = page.getByTestId("thumbnail-export");
  await expect(exportCard).toBeVisible();
  const exportPng = exportCard.getByRole("button", { name: /export.*png|png/i }).first();
  if (await exportPng.isVisible().catch(() => false)) {
    await exportPng.click();
    await page.waitForTimeout(2500);
  }

  // --- Campaign Studio ---
  await clickAppNav(page, "Campaigns");
  await expect(page).toHaveURL(/\/app\/campaigns/);
  await expect(page.getByTestId("campaign-studio")).toBeVisible();
  await page.getByTestId("campaign-create").click();
  await expect(page).toHaveURL(/\/app\/campaigns\/new/);
  await expect(page.getByTestId("campaign-wizard")).toBeVisible();

  const campaignName = `Campaign ${user.stamp}`;
  await page.getByTestId("campaign-name").fill(campaignName);
  await page.getByTestId("wizard-next").click();
  await expect(page.getByTestId("campaign-fields-product")).toBeVisible({ timeout: 20_000 });
  // Wait for URL id assignment after first save without remounting the step.
  await expect(page).toHaveURL(/\/app\/campaigns\/new\?id=/i, { timeout: 20_000 });
  await page.getByTestId("campaign-product-name").fill("Sample Affiliate Product");
  await page.getByTestId("campaign-affiliate-url").fill("https://example.com/offer");
  await page.getByTestId("wizard-next").click();

  // Assets
  await expect(page.getByTestId("campaign-asset-picker")).toBeVisible({ timeout: 15_000 });
  await page.getByTestId("wizard-next").click();

  // Strategy
  await expect(page.getByTestId("campaign-fields-strategy")).toBeVisible({ timeout: 15_000 });
  await page.getByTestId("wizard-next").click();

  // Review → open detail as draft, then status transitions
  await expect(page.getByTestId("wizard-review")).toBeVisible({ timeout: 15_000 });
  await page.getByTestId("wizard-save-draft").click();
  await expect(page).toHaveURL(/\/app\/campaigns\/[0-9a-f-]+/i, { timeout: 15_000 });
  await expect(page.getByTestId("campaign-detail")).toBeVisible();

  const activateBtn = page.getByTestId("campaign-status-ACTIVE");
  if (await activateBtn.count()) {
    await activateBtn.click();
    await expect(page.getByTestId("campaign-status-PAUSED")).toBeVisible({
      timeout: 15_000,
    });
  }
  const pauseBtn = page.getByTestId("campaign-status-PAUSED");
  if (await pauseBtn.count()) {
    await pauseBtn.click();
  }

  await clickAppNav(page, "Campaigns");
  await page.getByTestId("campaign-search").fill(campaignName);
  await expect(page.getByText(campaignName).first()).toBeVisible({ timeout: 15_000 });

  await clickAppNav(page, "Bonuses");
  await expect(page.getByTestId("bonus-studio")).toBeVisible();
  await expect(page.getByTestId("app-sidebar-nav").getByText("Soon")).toHaveCount(0);
});
