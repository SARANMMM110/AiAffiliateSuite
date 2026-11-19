import type { Page } from "@playwright/test";

/** Click a primary app sidebar link (avoids colliding with dashboard module cards). */
export async function clickAppNav(page: Page, name: string) {
  await page
    .getByTestId("app-sidebar-nav")
    .getByRole("link", { name, exact: true })
    .click();
}
