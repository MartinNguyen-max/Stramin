import { expect, test } from "@playwright/test";

test("landing page leads to How it works (DATA-2)", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "How it works" }).click();
  await expect(page).toHaveURL(/\/guide$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "How Stramin gets your data" }),
  ).toBeVisible();
});

test("guide sections are folded until opened (DATA-1)", async ({ page }) => {
  await page.goto("/da/guide");
  const order = page.getByRole("link", { name: "Bestil dit arkiv hos Strava" });
  await expect(order).toBeHidden();
  await page.locator("summary", { hasText: "Fra Strava" }).click();
  await expect(order).toBeVisible();
});

test("info box opens the step carousel (DATA-4)", async ({ page }) => {
  await page.goto("/demo/upload");
  const firstStep = page.getByText(
    "Order a copy of your data from Strava or Garmin.",
    { exact: false },
  );
  await expect(firstStep).toBeHidden();
  await page.getByText("Show how").click();
  await expect(firstStep).toBeVisible();
});
