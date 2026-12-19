import { expect, test } from "@playwright/test";

test("landing page leads to How it works (DATA-2)", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "How it works" }).click();
  await expect(page).toHaveURL(/\/guide$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "How Stramin gets your data" }),
  ).toBeVisible();
});

test("guide links to Strava's and Garmin's export pages (DATA-1)", async ({
  page,
}) => {
  await page.goto("/da/guide");
  await expect(page.getByRole("link", { name: "Strava" })).toHaveAttribute(
    "href",
    /strava\.com/,
  );
  await expect(page.getByRole("link", { name: "Garmin" })).toHaveAttribute(
    "href",
    /garmin\.com/,
  );
});

test("why is folded until opened (DATA-1)", async ({ page }) => {
  await page.goto("/guide");
  const why = page.getByText(
    "Strava: apps may keep your data for 7 days only.",
    {
      exact: false,
    },
  );
  await expect(why).toBeHidden();
  await page
    .locator("summary", { hasText: "Why is it done this way?" })
    .click();
  await expect(why).toBeVisible();
});

test("Upload explains itself behind an info icon (DATA-3)", async ({
  page,
}) => {
  await page.goto("/demo/upload");
  const info = page.getByText("only a summary is sent", { exact: false });
  await expect(info).toBeHidden();
  const button = page.getByRole("button", { name: "More info" });
  // A tap before the page has hydrated does nothing: tap again until it opens.
  await expect(async () => {
    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true", {
      timeout: 1000,
    });
  }).toPass();
  await expect(info).toBeVisible();
});
