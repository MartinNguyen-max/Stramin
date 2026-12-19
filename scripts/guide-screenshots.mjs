/**
 * Takes the guide's screenshots of Stramin's own screens from the demo (DATA-1, UI_SPEC §9), in English
 * and Danish, light theme, 16:10, into `public/guide/{en,da}/`.
 *
 * Usage: start the app (`pnpm dev`), then `node scripts/guide-screenshots.mjs [base URL]`.
 * The drawings of Strava's and Garmin's pages (`*.svg`) are not touched. `connect.png` (the Garmin Connect
 * button) is kept from an earlier layout: the demo has no Garmin button any more (owner feedback 2026-12-19).
 */
import { chromium } from "@playwright/test";

const BASE = process.argv[2] ?? "http://localhost:3000";
const LOCALES = { en: "", da: "/da" };
const RATIO = 500 / 800;
const OUT_WIDTH = 1600;

/** What to take: the page, the element, and where the element sits in the picture. */
const SHOTS = [
  {
    id: "upload",
    path: "/demo/upload",
    selector: "#upload-history",
    width: 840,
    align: "top",
  },
  {
    id: "calendar",
    path: "/demo",
    selector: "main section[aria-busy]",
    width: 1200,
    align: "top",
  },
];

const browser = await chromium.launch();
try {
  for (const [locale, prefix] of Object.entries(LOCALES)) {
    for (const shot of SHOTS) {
      const context = await browser.newContext({
        viewport: { width: shot.width, height: 1200 },
        deviceScaleFactor: OUT_WIDTH / shot.width,
        colorScheme: "light",
        locale: locale === "da" ? "da-DK" : "en-US",
        timezoneId: "Europe/Copenhagen",
      });
      const page = await context.newPage();
      await page.goto(`${BASE}${prefix}${shot.path}`, {
        waitUntil: "networkidle",
      });
      // The <section> itself, or the section around a heading with that id.
      const element = page
        .locator(
          shot.selector.startsWith("#")
            ? `section[aria-labelledby="${shot.selector.slice(1)}"]`
            : shot.selector,
        )
        .first();
      await element.waitFor();
      const box = await element.boundingBox();
      if (!box) throw new Error(`${shot.id}: ${shot.selector} not visible`);

      const margin = 16;
      const width = Math.min(shot.width, box.width + margin * 2);
      const height = Math.round(width * RATIO);
      const x = Math.max(0, box.x - margin);
      const y =
        shot.align === "top"
          ? Math.max(0, box.y - margin)
          : Math.max(0, box.y + box.height + margin - height);
      await page.setViewportSize({
        width: shot.width,
        height: Math.max(1200, Math.ceil(y + height)),
      });
      const file = `public/guide/${locale}/${shot.id}.png`;
      await page.screenshot({ path: file, clip: { x, y, width, height } });
      console.log(`✓ ${file}`);
      await context.close();
    }
  }
} finally {
  await browser.close();
}
