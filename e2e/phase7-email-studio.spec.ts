import { expect, test, type Page } from "@playwright/test";
import { clickAppNav } from "./helpers/nav";

/**
 * Phase 7.10 — Browser E2E for Email Studio, published opt-in, unsubscribe, XSS probes.
 * Mock delivery only. Unsubscribe bearer tokens stay inside page.evaluate (never logged).
 */

function uniqueUser() {
  const stamp = `${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
  return {
    email: `e2e_email_${stamp}@example.com`,
    password: "Secret123",
    fullName: "Email E2E Tester",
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

test("Phase 7 Email Studio browser journey", async ({ page, context }) => {
  const user = uniqueUser();
  const subEmail = `sub_${user.stamp}@example.com`;
  const xssName = `<img src=x onerror=window.__xss=1>`;

  await register(page, user);

  // Unauthorized guest cannot stay on Email Studio
  const anon = await context.browser()!.newContext();
  const anonPage = await anon.newPage();
  await anonPage.goto("/app/email");
  await expect(anonPage).not.toHaveURL(/\/app\/email$/);
  await anon.close();

  await clickAppNav(page, "Email");
  await expect(page).toHaveURL(/\/app\/email/);
  await expect(page.getByTestId("email-studio")).toBeVisible();

  // Subscribers: validation + create + XSS name does not execute
  await page.getByTestId("email-tab-subscribers").click();
  await page.getByPlaceholder("Email").fill("not-an-email");
  await page.getByTestId("create-subscriber").click();
  await expect(page.getByTestId("email-studio-error")).toBeVisible({
    timeout: 10_000,
  });

  await page.getByPlaceholder("Email").fill(subEmail);
  await page.getByPlaceholder("First name").fill(xssName);
  await page.getByText("Explicit marketing consent").click();
  await page.getByTestId("create-subscriber").click();
  await expect(page.getByTestId("email-studio-notice")).toContainText(
    /Subscriber created/i,
  );
  await expect(page.getByTestId(`subscriber-row-${subEmail}`)).toBeVisible();
  expect(
    await page.evaluate(() => (window as { __xss?: number }).__xss),
  ).toBeUndefined();
  await expect(page.locator("img[src='x']")).toHaveCount(0);

  await expect(
    page.getByTestId(`subscriber-row-${subEmail}`).getByText(/consent yes/i),
  ).toBeVisible();
  await page
    .getByTestId(`subscriber-row-${subEmail}`)
    .getByRole("button", { name: /Withdraw consent/i })
    .click();
  await expect
    .poll(
      async () =>
        page
          .getByTestId(`subscriber-row-${subEmail}`)
          .getByText(/consent no/i)
          .count(),
      { timeout: 20_000 },
    )
    .toBeGreaterThan(0);
  await page
    .getByTestId(`subscriber-row-${subEmail}`)
    .getByRole("button", { name: /Grant consent/i })
    .click();
  await expect
    .poll(
      async () =>
        page
          .getByTestId(`subscriber-row-${subEmail}`)
          .getByText(/consent yes/i)
          .count(),
      { timeout: 20_000 },
    )
    .toBeGreaterThan(0);

  // Lists / tags / segments / forms
  await page.getByTestId("email-tab-lists").click();
  await page.getByPlaceholder("List name").fill(`List ${user.stamp}`);
  await page.getByTestId("create-list").click();
  await expect(page.getByTestId("email-studio-notice")).toContainText(
    /List created/i,
  );
  await page.getByRole("button", { name: "Select" }).first().click();

  await page.getByTestId("email-tab-tags").click();
  await page.getByPlaceholder("Tag name").fill(`tag-${user.stamp}`);
  await page.getByTestId("create-tag").click();
  await expect(page.getByTestId("email-studio-notice")).toContainText(
    /Tag created/i,
  );

  await page.getByTestId("email-tab-segments").click();
  await page.getByPlaceholder("Segment name").fill(`Seg ${user.stamp}`);
  await page.getByTestId("create-segment").click();
  await expect(page.getByTestId("email-studio-notice")).toContainText(
    /Segment created/i,
  );

  await page.getByTestId("email-tab-forms").click();
  await page.getByTestId("create-subscription-form").click();
  await expect(page.getByTestId("email-studio-notice")).toContainText(
    /subscription form created/i,
  );
  const formPublicKey = (
    await page.getByTestId("form-public-key").first().textContent()
  )?.trim();
  expect(formPublicKey).toBeTruthy();

  // Membership via authenticated API (Studio has no add-member control)
  const membershipOk = await page.evaluate(async () => {
    const csrf = document.cookie
      .split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith("aas_csrf="))
      ?.slice("aas_csrf=".length);
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (csrf) headers["x-csrf-token"] = decodeURIComponent(csrf);
    const lists = await fetch("/api/email/lists", { credentials: "include" }).then(
      (r) => r.json(),
    );
    const subs = await fetch("/api/email/subscribers", {
      credentials: "include",
    }).then((r) => r.json());
    const listId = lists.data?.items?.[0]?.id as string | undefined;
    const subscriberId = subs.data?.items?.[0]?.id as string | undefined;
    if (!listId || !subscriberId) return false;
    const res = await fetch(`/api/email/lists/${listId}/members`, {
      method: "POST",
      credentials: "include",
      headers,
      body: JSON.stringify({ subscriberIds: [subscriberId] }),
    });
    return res.ok;
  });
  expect(membershipOk).toBe(true);

  // Composer blocks + preview sanitization
  await page.getByTestId("email-tab-composer").click();
  // Keep personalization vars case-correct in heading block
  await page
    .locator("li")
    .filter({ has: page.getByText("heading", { exact: true }) })
    .locator("textarea")
    .fill("Hello {{subscriber.firstName}}");
  await page.getByRole("button", { name: "+ Text" }).click();
  await page
    .locator("li")
    .filter({ has: page.getByText("text", { exact: true }) })
    .last()
    .locator("textarea")
    .fill("Hello <script>window.__tpl_xss=1</script>");
  await page.getByRole("button", { name: "Apply blocks to HTML/text" }).click();
  await expect(page.getByTestId("email-studio-notice")).toContainText(
    /Block layout applied/i,
  );
  await page.getByTestId("preview-email").click();
  await expect(page.getByText("Mobile frame")).toBeVisible({ timeout: 15_000 });
  expect(
    await page.evaluate(() => (window as { __tpl_xss?: number }).__tpl_xss),
  ).toBeUndefined();
  await page.getByTestId("save-email-draft").click();
  await expect(page.getByTestId("email-studio-notice")).toContainText(
    /Draft saved/i,
  );

  // Campaign mock send
  await page.getByTestId("email-tab-campaigns").click();
  await page.getByTestId("create-campaign").click();
  await expect(page.getByTestId("email-studio-notice")).toContainText(
    /Campaign drafted/i,
  );
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Send (mock)" }).first().click();
  await expect(page.getByTestId("email-studio-notice")).toContainText(
    /queued via mock/i,
    { timeout: 20_000 },
  );

  // Wait for mock worker delivery (token never printed)
  let unsubPath: string | null = null;
  await expect
    .poll(
      async () => {
        unsubPath = await page.evaluate(async () => {
          const campaignsRes = await fetch("/api/email/campaigns", {
            credentials: "include",
          });
          if (!campaignsRes.ok) return null;
          const campaigns = await campaignsRes.json();
          const campaignId = campaigns.data?.items?.[0]?.id as
            | string
            | undefined;
          if (!campaignId) return null;
          const delRes = await fetch(
            `/api/email/campaigns/${campaignId}/deliveries`,
            { credentials: "include" },
          );
          if (!delRes.ok) return null;
          const del = await delRes.json();
          const item = (
            del.data?.items as Array<{
              status: string;
              unsubscribeToken: string;
            }>
          )?.find((d) => d.unsubscribeToken && d.status !== "QUEUED");
          if (!item?.unsubscribeToken) return null;
          return `/api/public/email/unsubscribe/${item.unsubscribeToken}`;
        });
        return unsubPath;
      },
      { timeout: 45_000, intervals: [1_000, 2_000, 3_000] },
    )
    .toBeTruthy();
  expect(unsubPath).toMatch(/^\/api\/public\/email\/unsubscribe\//);

  const unsubPage = await context.newPage();
  await unsubPage.goto(unsubPath!, { waitUntil: "domcontentloaded" });
  await expect(unsubPage.getByTestId("unsubscribe-confirmed")).toBeVisible();
  await expect(unsubPage.locator('meta[name="referrer"]')).toHaveAttribute(
    "content",
    "no-referrer",
  );
  // Hit API directly — Vite proxy may omit Referrer-Policy on proxied responses.
  const apiUnsub = await page.request.get(
    `http://127.0.0.1:${process.env.E2E_API_PORT ?? 4000}${unsubPath}`,
    { headers: { Accept: "text/html" } },
  );
  expect(apiUnsub.headers()["referrer-policy"] ?? "").toMatch(/no-referrer/i);
  await unsubPage.goto(unsubPath!);
  await expect(unsubPage.getByTestId("unsubscribe-confirmed")).toBeVisible();
  await unsubPage.close();

  // Published opt-in
  await clickAppNav(page, "Pages");
  await page.getByRole("button", { name: "New page" }).click();
  await expect(page.getByTestId("page-builder")).toBeVisible();
  await page.getByTestId("page-title").fill(`Opt-in ${user.stamp}`);
  await page.getByTestId("palette-optin").click();
  await page.getByTestId("optin-form-public-key").fill(formPublicKey!);
  await page.getByTestId("save-draft").click();
  await expect(page.getByTestId("builder-success")).toContainText(/Draft saved/i);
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

  const publicPage = await context.newPage();
  await publicPage.goto(publicPath!);
  await expect(publicPage.getByTestId("public-optin-form")).toBeVisible();

  await publicPage.getByTestId("public-optin-email").fill("bad");
  await publicPage.getByTestId("public-optin-submit").click();
  expect(
    await publicPage
      .getByTestId("public-optin-email")
      .evaluate((el: HTMLInputElement) => el.validity.valid),
  ).toBe(false);

  await publicPage
    .getByTestId("public-optin-email")
    .fill(`optin_${user.stamp}@example.com`);
  await publicPage.getByTestId("public-optin-submit").click();
  expect(
    await publicPage
      .getByTestId("public-optin-consent")
      .evaluate((el: HTMLInputElement) => el.validity.valid),
  ).toBe(false);

  await publicPage.getByTestId("public-optin-consent").check();
  await publicPage.getByTestId("public-optin-submit").click();
  await expect(publicPage.getByTestId("public-optin-success")).toBeVisible({
    timeout: 15_000,
  });
  const successText = await publicPage
    .getByTestId("public-optin-success")
    .textContent();
  expect(successText ?? "").not.toMatch(/subscriberId|userId|password/i);
  await publicPage.close();

  // Unsafe click destination
  const clickProbe = await page.request.get(
    "/api/public/email/t/click/not-a-real-token?u=javascript:alert(1)",
  );
  expect(clickProbe.status()).toBeGreaterThanOrEqual(400);

  await page.goto("/app/email");
  await expect(page.getByText(/Live delivery stays disabled/i)).toBeVisible();
});
