import { expect, test, type Page } from "@playwright/test";
import { clickAppNav } from "./helpers/nav";
import path from "node:path";

const downloadDir = path.join(process.cwd(), "e2e", ".downloads");

function uniqueUser() {
  const stamp = `${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
  return {
    email: `e2e_${stamp}@example.com`,
    password: "Secret123",
    fullName: "E2E Tester",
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

async function readCreditBalance(page: Page): Promise<number> {
  const credits = page.locator("header").getByText(/^\d+$/).first();
  await expect(credits).toBeVisible();
  return Number(await credits.textContent());
}

test.describe.configure({ mode: "serial" });

test("Phase 2 browser hardening flow", async ({ page, context }) => {
  const user = uniqueUser();

  // 1. Registration
  await register(page, user);
  await expect(page.getByRole("complementary").getByText(user.email)).toBeVisible();

  // 2. Protected navigation
  await clickAppNav(page, "Pages");
  await expect(page).toHaveURL(/\/app\/pages/);
  await clickAppNav(page, "Write");
  await expect(page).toHaveURL(/\/app\/write/);
  await clickAppNav(page, "Credits");
  await expect(page).toHaveURL(/\/app\/credits/);

  // 3. Pages library
  await clickAppNav(page, "Pages");
  await expect(page.getByRole("heading", { name: "Page library" })).toBeVisible();
  await expect(page.getByText(/No pages yet|Create a blank page/i)).toBeVisible();

  // 4. Create page and open builder
  await page.getByRole("button", { name: "New page" }).click();
  await expect(page).toHaveURL(/\/app\/pages\/.+/);
  await expect(page.getByTestId("page-builder")).toBeVisible();

  await page.getByTestId("page-title").fill("E2E Landing Page");

  // 5. Add / edit elements
  await page.getByTestId("palette-text").click();
  await expect(page.getByTestId("element-inspector")).toBeVisible();
  await page.getByTestId("text-content").fill("Welcome to the E2E offer");
  await page.getByTestId("palette-countdown").click();
  await page.getByTestId("palette-button").click();

  // 6. Save and reload
  await page.getByTestId("save-draft").click();
  await expect(page.getByTestId("builder-success")).toContainText(/Draft saved/i);
  await page.reload();
  await expect(page.getByTestId("page-title")).toHaveValue("E2E Landing Page");
  await expect(page.getByText("Welcome to the E2E offer")).toBeVisible();

  // 7. Publish
  await page.getByTestId("publish-page").click();
  await expect(page.getByTestId("builder-success")).toContainText(/published/i);

  const publicPath = await page.evaluate(async () => {
    const match = window.location.pathname.match(/\/app\/pages\/([^/]+)/);
    const pageId = match?.[1];
    if (!pageId) return null;
    const res = await fetch(`/api/pages/${pageId}`, { credentials: "include" });
    const json = await res.json();
    return `/p/${json.data.page.publicId as string}`;
  });
  expect(publicPath).toBeTruthy();

  // 8. Open public page
  const publicPage = await context.newPage();
  await publicPage.goto(publicPath!);
  await expect(publicPage.getByText("Welcome to the E2E offer")).toBeVisible();
  await expect(publicPage.getByTestId("countdown").first()).toBeVisible();
  await expect(publicPage.getByTestId("countdown-value").first()).toBeVisible();
  await publicPage.close();

  // 9. Export HTML
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export HTML" }).click();
  const download = await downloadPromise;
  const exportPath = path.join(downloadDir, await download.suggestedFilename());
  await download.saveAs(exportPath);
  const fs = await import("node:fs/promises");
  const html = await fs.readFile(exportPath, "utf8");
  expect(html).toContain("<!doctype html>");
  expect(html).toContain("Welcome to the E2E offer");
  expect(html).toContain("viewport");
  expect(html).not.toContain("<script>alert");

  // 10 + 11. Generate AI writing and verify credit change
  await clickAppNav(page, "Write");
  const before = await readCreditBalance(page);
  await page.getByRole("button", { name: "Write Email" }).click();
  await page.getByLabel("Email topic").fill("Announce a limited affiliate offer");
  await page.getByRole("button", { name: "Generate draft" }).click();
  await expect(page.locator("textarea").first()).not.toHaveValue("", {
    timeout: 30_000,
  });
  await expect
    .poll(async () => readCreditBalance(page), { timeout: 20_000 })
    .toBe(before - 1);
  const after = await readCreditBalance(page);
  expect(after).toBe(before - 1);

  // 12. Logout + protected route redirect
  await page.getByRole("banner").getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/app/pages");
  await expect(page).toHaveURL(/\/login/);
});
