/**
 * Where the guide's pictures come from (DATA-1, DATA-4). Every picture exists in English and Danish,
 * in `public/guide/{locale}/`, light theme, 800 × 500 (16:10).
 *
 * - Stramin's own screens are screenshots of the demo, taken with `node scripts/guide-screenshots.mjs`.
 * - Strava's and Garmin's pages and the email are simple drawings without their logos (brand rules,
 *   docs/research/data-sources-2026-12.md). To use a real screenshot instead, save it as
 *   `<id>.png` (personal info blurred) and change its extension here.
 */
export const GUIDE_IMAGES = {
  "strava-order": "svg",
  "garmin-order": "svg",
  email: "svg",
  upload: "png",
  connect: "png",
  calendar: "png",
} as const;

export type GuideImageId = keyof typeof GUIDE_IMAGES;

export const GUIDE_IMAGE_WIDTH = 800;
export const GUIDE_IMAGE_HEIGHT = 500;

export function guideImageSrc(locale: string, id: GuideImageId): string {
  const folder = locale === "da" ? "da" : "en";
  return `/guide/${folder}/${id}.${GUIDE_IMAGES[id]}`;
}
