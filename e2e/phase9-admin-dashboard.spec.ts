import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import path from "node:path";

/**
 * Admin console at /admin with dedicated /admin/login and local test credentials.
 */

const root = path.resolve(__dirname, "..");
const TEST_ADMIN_EMAIL = "5dollarfriday54@gmail.com";
const TEST_ADMIN_PASSWORD = "password";

function uniqueUser(prefix: string) {
  const stamp = `${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
  return {
    email: `${prefix}_${stamp}@example.com`,
    password: "Secret123",
    fullName: `${prefix} Tester`,
  };
}

function ensureTestAdmin() {
  const script = path.join(
    root,
    "apps",
    "api",
    "scripts",
    "ensure-test-admin.mjs",
  );
  const result = execFileSync(process.execPath, [script], {
    cwd: path.join(root, "apps", "api"),
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    env: process.env,
  });
  if (!String(result).includes("TEST_ADMIN_READY")) {
    throw new Error("ensure-test-admin failed");
  }
}

test.describe.configure({ mode: "serial" });

test("Phase 9 admin /admin login, console, and USER denial", async ({
  page,
  context,
}) => {
  test.setTimeout(240_000);
  ensureTestAdmin();

  const target = uniqueUser("e2e_target");
  await page.goto("/register");
  await page.getByLabel("Full name").fill(target.fullName);
  await page.getByLabel("Email").fill(target.email);
  await page.getByLabel("Password").fill(target.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/app\/?$/);
  await page.getByRole("button", { name: "Sign out" }).click();

  // /admin without session → /admin/login
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(page.getByTestId("admin-login")).toBeVisible();

  // USER session hitting /admin → login
  await page.goto("/login");
  await page.getByLabel("Email").fill(target.email);
  await page.getByLabel("Password").fill(target.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app\/?$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
  const forbiddenApi = await page.request.get("/api/admin/users");
  expect(forbiddenApi.status()).toBe(403);

  // Admin login with test credentials
  await page.getByLabel("Email").fill(TEST_ADMIN_EMAIL);
  await page.getByLabel("Password").fill(TEST_ADMIN_PASSWORD);
  await page.getByRole("button", { name: /sign in to admin/i }).click();
  await expect(page).toHaveURL(/\/admin\/?$/);
  await expect(page.getByTestId("admin-overview")).toBeVisible();

  await page.getByRole("link", { name: "Users" }).click();
  await expect(page.getByTestId("admin-users")).toBeVisible();
  await page.getByTestId("admin-user-search").fill(target.email);
  await page.getByRole("button", { name: /^search$/i }).click();
  await expect(page.getByText(target.email)).toBeVisible({ timeout: 20_000 });
  await page.getByRole("link", { name: "Open" }).first().click();
  await expect(page.getByTestId("admin-user-detail")).toBeVisible();

  await page.getByTestId("admin-credit-amount").fill("3");
  await page.getByTestId("admin-credit-reason").fill("E2E admin adjustment");
  await page.getByTestId("admin-credit-review").click();
  await page.getByTestId("admin-credit-confirm-submit").click();
  await expect(page.getByText(/Adjusted by 3/i)).toBeVisible({ timeout: 20_000 });

  await page.getByRole("link", { name: "Jobs" }).click();
  await expect(page.getByTestId("admin-jobs")).toBeVisible();

  await context.clearCookies();
  const unauth = await page.request.get("/api/admin/users");
  expect(unauth.status()).toBe(401);
});
