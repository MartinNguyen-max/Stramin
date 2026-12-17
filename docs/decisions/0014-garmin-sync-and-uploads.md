# 0014 – Garmin sync, uploads and duplicates

- **Status:** Accepted (decided in work mode, to be reviewed by the owner)
- **Date:** 2026-12-11

## Context
The owner no longer has Strava API access (the Strava subscription ended). Strava was mainly used for the training history. Garmin must now be the main source: connect once, and new workouts arrive by themselves. Older workouts (the Strava history, or Garmin workouts from before connecting) must be uploadable, as a whole export or one workout at a time. The same workout must never be counted twice (CON-9).

## Decisions

### 1. Garmin connection (CON-7)
- OAuth2 with PKCE, started from `/api/garmin/connect` (logged-in users only). The verifier, state, user and return page are kept in a short-lived httpOnly cookie. `/api/garmin/callback` stores the tokens **encrypted** in `connections` (provider `garmin`, the Garmin user id as `provider_athlete_id`).
- Garmin **pushes** new and edited activities to `/api/garmin/webhook`. We answer 200 at once and store the activity with `after()`. The summary gives sport, start, duration and distance; the details add moving time and power (best power per duration for rides). GPS positions in the push are never read or stored.
- Right after connecting, Stramin asks Garmin for the last month of activities. Where Garmin doesn't allow it, nothing happens and new workouts still arrive.
- The hourly job refreshes Garmin tokens (the refresh token is replaced on every refresh, so the connection never expires).
- **Disconnect** ends the registration at Garmin and deletes the Garmin workouts (like Strava, CON-2). Uploaded workouts stay.
- A "deregistration" push is checked first: while our token still works, it's ignored. Webhook calls aren't signed, so a fake call must not delete data.
- *Alternatives:* polling Garmin (not available at our access level); storing the raw pushes and processing them in a queue (more moving parts than one user needs today).

### 2. Uploads (CON-10, CON-11)
- One **Upload** page: Strava's export ZIP (`activities.csv`), Garmin's export ZIP (`summarizedActivities.json`), single `.fit` (Garmin's FIT SDK), `.gpx` and `.tcx` files (also gzipped), or one workout typed in by hand.
- **The browser reads the files** (zip.js reads only the parts needed, so a multi-GB export works) and sends only summaries, 400 at a time, to a server action that validates them again (zod). GPS tracks never leave the device, and Vercel's request size limit doesn't matter.
- Stored in `activities` with provider `upload` and id `<source>:<id>` (`strava:123`, `garmin:456`, `file:<start>-<sport>`, `manual:<uuid>`). Uploading the same file again updates the rows instead of adding new ones.
- Strava's export is the user's own file, so Strava's 7-day API cache rule (ADR 0009) doesn't apply to it. Uploads are never deleted by the Strava cleanup.
- "Remove all uploads" undoes a wrong upload.
- *Alternatives:* reading the ZIP on the server (needs storage for large files and sends GPS data to the server); parsing every FIT file in Strava's export (slow; `activities.csv` already has the summaries).

### 3. Duplicates (CON-9)
- **Everything is stored as it arrives; duplicates are hidden when reading.** Nothing is lost, and if one source goes away (e.g. Strava's 7-day cache), the other copy remains.
- Two activities are the same workout when: the start is within **5 minutes**, the sport is the same (or one is "other"), and **they overlap in time** (one didn't end before the other started). *Changed 2026-12-17 (owner feedback):* durations and distances are no longer compared. A paused watch made Strava's copy of a run 24 minutes longer than Garmin's, so the 15 % rule showed it twice; nobody does two workouts of one sport at the same time. Checked on the owner's 914 workouts: 8 duplicates found (4 Strava–Garmin, 4 inside Strava: a trainer app and a watch uploading the same ride), no wrong matches.
- The copy shown, best first: Garmin (API) → Garmin export → file → Strava (API) → Strava export → typed in; from the same source, the copy with the longer distance. *Since 2026-12-17 the user chooses (SET-8):* with "Data: Strava", Strava (API) → Strava export → Garmin → Garmin export → file → typed in. The **name** comes from the source chosen for names (default Strava: the athlete's own names), whichever copy is shown. A hidden copy still gives its exact best efforts and power when the shown one has none.
- `src/lib/analytics/dedupe.ts`, pure and unit tested. The calendar reads one extra day on each side of the period, so a duplicate just outside it is still found.
- *Alternatives:* skipping duplicates when storing (loses data when one source is deleted; the order of arrival would decide); merging into one row (complex, hard to undo).

### 4. Data model
- `activities.provider` can now be `upload`.
- The unique key is now **(user_id, provider, provider_activity_id)** (was provider + id). An upload can never touch another user's row.
- Ids in the app: a Strava activity keeps its plain id (links and pages keep working), others are `garmin:<id>` and `upload:<source>:<id>`. `activityLink()` gives the Strava or Garmin Connect page, or none.

## Consequences
- The app works without Strava: Garmin for new workouts, uploads for history.
- Garmin's push data isn't processed again if storing fails after the 200 (Garmin only retries when we don't answer 200). The summary and the details arrive separately, so one of them usually gets through.
- Very long activities may send details larger than Vercel accepts; the summary still arrives.
- Before release: Garmin's brand guidelines for the button and attribution, and the notice to Garmin (M11 checklist).
