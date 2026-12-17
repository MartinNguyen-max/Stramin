# Research – Data sources after the Strava subscription ended

> **Date:** 2026-12-17
> **Related:** [strava-api-terms.md](strava-api-terms.md), [garmin-api.md](garmin-api.md), [ADR 0009](../decisions/0009-strava-rolling-cache.md), [ADR 0014](../decisions/0014-garmin-sync-and-uploads.md)
> This is our reading of the terms, not legal advice.

## What happened

- The owner's Strava subscription ended, so the Strava API stopped answering.
- The Strava history was **not** fetched on every page load. It was stored in `activities` (provider `strava`).
- It was deleted on purpose: Strava's API Policy allows API data to be cached for **at most 7 days** (ADR 0009). The hourly job refreshes Strava data before it turns 7 days old, and `deleteExpired` in `src/features/strava/sync.ts` deletes what could not be refreshed.
- With the subscription gone, nothing could be refreshed, so after 7 days every Strava activity was deleted.
- **Consequence:** "Fetch the history once through the Strava API and keep it" is not allowed. API data can never be stored permanently.

## Why uploads may be kept

- The 7-day rule is part of the **API Agreement/Policy** and covers only data fetched through the API.
- A Strava **account export** (ZIP) is the user's own data, which they are entitled to under GDPR. When the user uploads it to Stramin, it is user-provided content, not API data, so the API terms do not apply.
- GDPR still applies to Stramin: privacy policy for uploads, "Remove all uploads", account deletion (already built in M3.12).
- The export is free and needs no Strava subscription: strava.com → Settings → My Account → Download or delete your account → Request archive.
- **The export is in the account's language** (found 2026-12-17 with the owner's archive): a Danish account gets "Aktivitets-id", "16. dec. 2026, 17.05.34" and "Virtuel cykeltur". The dates are still UTC, and the columns are in the same order as in English (104 columns). About 1 in 10 workouts has no file in `activities/` (strength, typed-in workouts), so `activities.csv` is the only complete list. Stramin reads English and Danish by header name, any other language by column position (CON-12).

## The three ways to use Stramin

| # | Setup | History | New activities | Cost |
|---|---|---|---|---|
| 1 | Strava API | Via API, rolling 7-day cache | Strava webhook | The **developer's** Strava subscription, ongoing |
| 2 | Garmin only | Garmin export / .fit files, uploaded once; on connect Garmin sends about the last month | Garmin webhook | Free |
| 3 | Strava export + Garmin | Strava ZIP, uploaded once, kept permanently | Garmin webhook | Free |

## Strava API limits (2026)

- Since June 2026 the **developer** (not the user) must hold an active Strava subscription for a Standard Tier app. There is no extra API fee on top.
- If the subscription lapses, Strava data disappears after 7 days for **all** users (this incident).
- A new app allows **1 athlete**. The developer can self-upgrade to **10 athletes in total, including themselves**, in the API settings dashboard, without review.
- More than 10 needs a review ("Submit for review" on the rate-limits page). Requirements: comply with the API Agreement, API Policy and Brand Guidelines (official "Connect with Strava" button, "Powered by Strava", "View on Strava" links), and the app must not replicate Strava's own features.
- Strava decides at its discretion and increases are not guaranteed. In 2026 many developers report repeated template declines without feedback, and email requests are not reviewed.

## Garmin

- **Starter (business)** – what Stramin uses (accepted 2026-11-09): push webhooks, no historical data beyond about the last month, limited user count.
- **Personal API key** – new in 2026: a key from Garmin Connect web → Settings → Personal API Key, no approval, pull only, **only the developer's own data**. Not usable for other users.

## Decision / recommendation

- **Option 3 (Strava export + Garmin) is the default.** It is free, needs no subscription and keeps the history permanently.
- Do not count on more than 10 users through the Strava API.
- Consider removing or hiding the Strava connection (option 1) so the app does not depend on the developer's subscription.
- Data deleted by `deleteExpired` cannot be recovered from the database; the owner re-imports it with the Strava export.

## Why not "one button that fetches the Strava archive"?

- Strava's API has **no endpoint** to request or download a user's account archive. It is only ordered on strava.com, and the link arrives by email.
- Automating it would mean logging in as the user or reading their email: against Strava's terms and a security risk.
- If Stramin fetched the history itself through the connection, it would be **API data** and fall under the 7-day rule again. The export may only be kept because the **user** uploads it.
- **So the smartest legal flow is:** order the archive (1 click on Strava) → wait for the email → drag the ZIP into Stramin → connect Garmin for new workouts. Our job is to make that flow obvious and quick.

## Brand check (2026-12-17)

Checked before building the "Make the data flow easy" task below.

- **Strava** ([Brand Guidelines](https://developers.strava.com/guidelines/), rev. 2025-09-29): logos are optional. Plain-text interoperability wording must be **"Compatible with Strava"** or **"Powered by Strava"**; "Works with Strava" is not one of them. The Strava name must not be larger or more prominent than the app's own name, and logos must stay separate from the app's logo and never suggest endorsement. Factual plain-text references ("upload your Strava export") are allowed.
- **Garmin** ([API Brand Guidelines](https://developer.garmin.com/brand-guidelines/overview/), v. 2025-06-30): when presenting the connection, use the full app name **"Garmin Connect™"**, not abbreviated. Marketing should use the badge plus messaging; the badge files are under Garmin's confidentiality terms, and the Garmin tag logo may only be used where Garmin data is shown. Every view or image with Garmin device data needs a "Garmin [device model]" attribution.
- **Decision:** text only, no logos, for now: "Compatible with Strava and Garmin Connect™" on the landing page, in the same size as the text around it. The official "Compatible with Strava" logo and the Garmin Connect badge are added at release (M11 checklist). The guide images use Stramin's demo data (no Garmin data) and simple drawings of Strava's and Garmin's pages without their logos.

## Open tasks

- [ ] Owner: request the Strava archive and upload it on the Upload page; check the calendar for duplicates.
- [ ] Decide whether to remove the Strava connection from Settings and the onboarding.
- [x] Implement "Make the data flow easy" below (**required for the app to work for new users**). *(2026-12-17, M3.13 in [PLAN.md](../PLAN.md))*
- [ ] Owner: replace the drawings of Strava's and Garmin's pages with real screenshots (personal info blurred), if wanted: `public/guide/{da,en}/strava-order.svg`, `garmin-order.svg`, `email.svg`.

---

## Task for the agent: Make the data flow easy

> **Prompt:** Read this file first. Then implement the parts below, in English code and docs, with all user text in `src/messages/en.json` and `src/messages/da.json`. Keep every part **compact by default and expandable for more**. Reuse the existing `/guide` page, `SiteFooter`, the landing slideshow and the upload page instead of building parallel ones. Update `docs/PLAN.md`, `docs/UI_SPEC.md` and `docs/REQUIREMENTS.md` (new requirement IDs) in the same step, and log choices in `docs/REVIEW.md`.

**The message to every user, in one line:** *Upload your history once (Strava or Garmin export), connect Garmin for new workouts. Free, and your data stays yours.*

> **Built 2026-12-17.** Where the build differs from the text below (brand wording "Compatible with" instead of "Works with", drawings for Strava's and Garmin's pages), see "Brand check" above and `docs/REVIEW.md`.

### 1. "How it works" page (extend `/guide`)
- Turn `/guide` into the one page that explains the data flow: the 3-step flow, a Strava section (order archive → email → upload ZIP) and the existing Garmin section.
- A short **"Why is it done this way?"** section: Strava's API rules (7-day limit, no archive endpoint, developer subscription, 10-user cap) in plain words, so users understand it is the smartest legal way and not a shortcut we missed.
- Steps with a screenshot each, in **Danish and English**.

### 2. Landing page
- **Footer:** add a link "How Stramin gets your data" → `/guide`.
- **Right under the screenshot slideshow:** a very short section: "Works with Strava and Garmin" + one sentence (upload once, connect Garmin) + a button "How it works" → `/guide`.

### 3. In the app (logged in)
- **Upload page:** a step guide above the upload field: button "Order your archive at Strava" (opens Strava's export page), text "You get an email within a few hours – drag the ZIP in here", then the drop zone. Same for Garmin.
- **Small info box** (collapsed by default, one line + "Show how") on Upload, Settings and the empty Home calendar.
- When opened: a **swipeable step carousel** (one image + one sentence per step, dots, swipe on mobile, arrows on desktop). Must not take much space.
- **Profile/Settings:** a short explanation of where the data comes from (Strava export, Garmin connection, uploads), with a link to `/guide`.

### 4. Screenshots (da + en)
- Stramin's own screens: take them with Playwright from the demo, in both locales, save as `public/guide/{da,en}/<step>.png` (or `.webp`), light theme.
- Strava's and Garmin's pages (ordering the archive): need a logged-in account, so the **owner takes these**, or use simple illustrations instead. Blur personal info.

### 5. Brand rules
- "Works with Strava": follow Strava's Brand Guidelines (official logos/badges only, never more prominent than Stramin's own brand). Same for Garmin's branding rules. Check both before shipping.

### Done when
- A new user can go from the landing page to a filled calendar without asking anyone.
- Every guide step exists in Danish and English, with images.
- Nothing is open by default except one compact line.
