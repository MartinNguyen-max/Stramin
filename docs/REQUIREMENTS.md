# Stramin – Requirements

> **Status:** Draft v0.5 (2026-11-10)
> **Scope:** first release. See [VISION.md](VISION.md) for the why.

Each requirement has an ID (e.g. `ACC-1`), so the plan, code and tests can refer to it.
**Priority:** `Must` = required for the first release · `Should` = wanted, but the release can ship without it · `Future` = after the first release.

---

## 1. Accounts (ACC)

| ID | Requirement | Priority |
|---|---|---|
| ACC-1 | A user can sign up and log in with a Stramin account using **Google** or **email & password** (with email verification and password reset). See [ADR 0004](decisions/0004-authentication.md). | Must |
| ACC-2 | A user can log out. | Must |
| ACC-3 | A user stays logged in across visits until they log out (the login is kept for 400 days and renewed on every visit). When a saved login exists, **Log in** shows "Continue as {name}" and "Use another account" instead of logging in silently. | Must |
| ACC-5 | **Name:** at sign up the user answers "What should we call you?" (1–30 characters; letters from any language, plus space, `-`, `'` and `.`; must start with a letter; no digits, emojis or links). With Google, the first name is taken from the Google account. The name can be changed in Settings. Validated in the browser **and** on the server. | Must |
| ACC-4 | A user can delete their account, which removes all their data (see PRIV-2). | Must |

## 2. Connections (CON)

| ID | Requirement | Priority |
|---|---|---|
| CON-1 | A user can connect their Strava account (OAuth). It only needs to be done once. | Must |
| CON-2 | A user can disconnect Strava. Stramin then revokes access and deletes the imported Strava data. | Must |
| CON-3 | On first connect, the full activity history is imported. The user sees import progress. | Must |
| CON-4 | New, edited and deleted Strava activities are synced automatically. | Must |
| CON-5 | A user can trigger a manual **Refresh**. "Synced 5 minutes ago" counts on by itself, and the page reloads its data every 5 minutes and when the tab is opened again (owner feedback S1). | Must |
| CON-6 | The data model supports more than one provider per user, so Garmin can be added without a redesign. | Must |
| CON-7 | A user can connect Garmin. New and edited Garmin activities arrive by themselves (Garmin pushes them); right after connecting, Stramin asks Garmin for the last month where Garmin allows it. Disconnecting ends the registration at Garmin and deletes the Garmin data ([ADR 0014](decisions/0014-garmin-sync-and-uploads.md)). | Must |
| CON-8 | Strava data is never kept for more than 7 days without being re-fetched ([ADR 0009](decisions/0009-strava-rolling-cache.md)). | Must |
| CON-10 | **Upload:** the user uploads Strava's or Garmin's data export ZIP, or single workout files (.fit, .gpx, .tcx). The files are read in the browser; only workout summaries are sent. A guide page explains both exports (DATA-1). Uploads stay until the user removes them ([ADR 0014](decisions/0014-garmin-sync-and-uploads.md)). | Must |
| CON-11 | **One workout by hand:** sport, name, date, start time, duration and distance. | Should |
| CON-12 | **Your uploads:** a list of the user's uploads, newest first: "Uploaded 32 workouts", when, the file name and the workouts' date span. Each upload can be undone as a whole (only its workouts are removed); "Remove all uploads" stays. About three show at a time; the list scrolls and loads more (owner feedback 2026-12-17). Strava's `activities.csv` is read in English, Danish and, by column position, any other language. | Must |
| CON-9 | **Duplicate detection:** when the same workout arrives from several sources (Strava, Garmin, uploads), it is shown and counted **once**. Two activities match when the start is within 5 minutes, the sport is the same (or one is "other"), and they overlap in time (durations and distances are not compared: pauses are counted differently, owner feedback 2026-12-17). Garmin's copy is shown first ([ADR 0014](decisions/0014-garmin-sync-and-uploads.md)). | Must |

## 2b. Getting your data (DATA)

*Added 2026-12-17 ([data-sources-2026-12.md](research/data-sources-2026-12.md)).* The default way in: **upload your history once (Strava or Garmin export), connect Garmin Connect for new workouts.** Every explanation is compact by default and opens for more.

> **Changed 2026-12-19 (owner feedback):** far less text. Every explanation says plainly that Strava's and Garmin's rules set the limits, not Stramin (Stramin is still being built, so the owner hasn't paid for Strava's subscription). The Upload page is only for uploading; the short guide moved to Settings → Connections. Nothing inside the app links to the public `/guide` any more (it has the public header, so it looked like being logged out). The info box with the step carousel (old DATA-4) is gone.

| ID | Requirement | Priority |
|---|---|---|
| DATA-1 | **How it works page** (`/guide`), very short: one line on why (Stramin is being built; Strava and Garmin don't let it fetch your history yet), the 3 steps with an image each (order your history, with links to Strava's and Garmin's export pages → upload the ZIP → connect Garmin Connect), and "Why is it done this way?" folded: Strava's subscription and 10-user cap, Strava's 7-day rule, Garmin sends only new workouts. Danish and English. | Must |
| DATA-2 | **Landing page:** a footer link "How Stramin gets your data" → `/guide`, and a short section under the slideshow: "Compatible with Strava and Garmin Connect™", one sentence and a "How it works" button. | Must |
| DATA-3 | **Upload page, only for uploading:** almost no text. Each section (upload your history, add one workout, your uploads) has a title and an ⓘ that explains it. How to get the export is in Settings (the ⓘ links there). | Must |
| DATA-4 | **Empty Home:** the "Connect" card has one line and a "How to do it" link to Settings → Connections. *(Until 2026-12-19: an info box with a step carousel.)* | Must |
| DATA-5 | **Settings → Connections:** one line on why (Strava and Garmin don't let Stramin fetch your history yet), a 3-step guide (order your history at Strava or Garmin → upload the ZIP → connect Garmin below) and an ⓘ "Why?" (Strava's subscription the owner can't pay yet while Stramin is being built; Garmin sends only new workouts). | Must |
| DATA-6 | **Brand rules:** mentions of Strava and Garmin follow their brand guidelines ("Compatible with Strava", "Garmin Connect™"), never more prominent than Stramin's own brand. | Must |

## 3. Sports (SPT)

| ID | Requirement | Priority |
|---|---|---|
| SPT-1 | Every activity is mapped to one of: **Swim, Bike, Run, Strength, Other**. | Must |
| SPT-2 | Default mapping from Strava types (draft): Run/TrailRun/VirtualRun → Run · Ride/VirtualRide/GravelRide/MountainBikeRide → Bike · Swim → Swim · WeightTraining → Strength · everything else (incl. e-bike, CrossFit) → Other. | Must |
| SPT-3 | Run and Bike activities are marked **outdoor** or **indoor** (treadmill, trainer, virtual). | Must |
| SPT-4 | The user can choose to include **both** (default), **outdoor only** or **indoor only** for Run and Bike. The choice applies to stats and best efforts. | Must |

## 4. Home (HOME)

*Rewritten 2026-11-10 after the owner's feedback: Home is a **training calendar**, inspired by Garmin Connect's month view. The old "this week / weeks chart / average week" requirements are covered by HOME-4 and HOME-5.*

| ID | Requirement | Priority |
|---|---|---|
| HOME-1 | **Event countdowns at the top** (see EVT): one card per upcoming event with its title, date and **days left**. Adding, editing and removing an event is quick and done right there. | Must |
| HOME-2 | Below the events: a **training calendar**. By default it shows the **current month**, split into weeks, **Monday–Sunday** (or Sunday–Saturday, SET-2). Each row is a week and shows the **week number**; each day shows its **date** (e.g. 4, 5, 6). | Must |
| HOME-3 | Each day lists the workouts done that day, kept small: **title, distance, pace (speed for bike, pace per 100 m for swim) and time**. Each workout uses its sport color and links to the activity on Strava (ACT-4). | Must |
| HOME-4 | A column on the far right shows the **total for each week**: total **hours first** ("5:50 h"), then per sport its **icon, distance and time** (H4, C1; distance first since 2026-11-12). Totals show swims in km; the calendar days keep meters. | Must |
| HOME-5 | The **average week is the main number** (hours per week, then distance and hours per sport per week); the **period total** comes second (C2). Total and averages count the same **whole weeks** as the rows on screen (owner, 2026-11-12); averages use **finished weeks only** (H6), and the current week is shown on its own line, **"This week so far (day 3 of 7)"**, with its hours and sports (owner, 2026-11-12). | Must |
| HOME-6 | **Period picker:** 1 month, 3 months, 6 months, 1 year, a **custom** period (from–to date) and **all time**. ‹ › always move **one month** (owner feedback H9). | Must |
| HOME-7 | Up to 3 months: the full calendar (H7); on a PC, periods longer than a month show **each month as its own card** under a large month title, with space between the months (owner feedback 2026-12-05; a compact version was tried the same day and dropped). Longer periods: the average week first, then a **card per month** with its **average week** (hours and every sport) and a small bar chart of its weeks (owner, 2026-11-12). Each month can be opened in the 1-month view. | Must |
| HOME-8 | The chosen period type is **remembered** for the next visit (per device). | Must |
| HOME-9 | On phones, the calendar is a **month grid** too (H10), with the **week total on the right** like on PC: hours and distance per sport (owner, 2026-11-12). Tapping a day lists its workouts below. Longer periods show the month cards in one column. | Must |
| HOME-11 | **This week against a target** (owner, 2026-11-17): the weekly goal where set, else the average week of the shown period. An ⓘ in the card's corner says which, and links to the weekly goal. Under the line with what's done, **one short line** always shows what's left per sport ("18 km left") or that it's over the average week. | Must |
| HOME-10 | Only the activities of the shown period are fetched (lazy loading), so the first load is fast. | Must |

## 4b. Activities (ACT)

| ID | Requirement | Priority |
|---|---|---|
| ACT-1 | ~~A list of all activities grouped by week.~~ *Covered by the Home calendar (HOME-2..7) since 2026-11-10.* | – |
| ACT-2 | Filter the calendar by sport. | Future |
| ACT-3 | An activity detail page shows the key stats: sport, date, duration, distance, pace/speed, heart rate, power, elevation. | Should |
| ACT-4 | Every activity links to its original on Strava ("View on Strava", which Strava's brand guidelines require). | Must |

## 5. Best efforts (BE)

Best efforts are shown on the **Profile** page (2026-11-10: the separate "Records" page is merged into Profile).

| ID | Requirement | Priority |
|---|---|---|
| BE-1 | A best effort is the **fastest time** for a given distance. The exact version is the fastest segment inside any activity (e.g. the fastest 5 km inside a 12 km run), computed from streams (M7). | Must |
| BE-2 | Distances: **Run** 1 km, 5 km, 10 km, 21.1 km, 42.2 km · **Bike** 20, 40, 90, 100, 120, 180 km · **Swim** 400 m, 1 km, 1.9 km, 3.8 km. | Must |
| BE-3 | **Bike power:** best average watts over 1, 5, 20 and 60 minutes, and **FTP ≈ 95 % of the best 20 minutes**. Only rides with a power meter ([ADR 0013](decisions/0013-exact-efforts-and-power.md)). | Must |
| BE-4 | Each best effort links to the activity it came from, with its date. | Should |
| BE-5 | Best efforts are recomputed when activities are added, edited or deleted. | Must |
| BE-6 | **First version (estimate):** best efforts are estimated from Strava's activity summaries: the best average pace of any activity at least as long as the distance ([ADR 0011](decisions/0011-best-efforts-v1.md)). Exact for races; on the safe (slower) side for segments inside longer activities. | Must |
| BE-8 | **Runs count pauses** (elapsed time), like Strava. Where possible, Strava's own best efforts are used (exact); otherwise the estimate (ADR 0013). | Must |
| BE-9 | **Predicted race times** with their pace: running (5 km … marathon) from VDOT; **bike** (20/40/90/180 km) and **swim** (400 m/1/1.9/3.8 km) with Riegel's formula from the strongest effort (owner feedback P5). | Must |
| BE-7 | The user can **change a best effort** by hand (e.g. a race done before Strava). A manual value wins over the Strava value and can be reset. | Must |
| BE-8 | The user can **set their own bike power** for 1, 5, 20 and 60 minutes, with an optional date (owner feedback 2026-12-17). An own value wins over the rides' best (so also the FTP), shows "Rides: 228 W" beside it, and can be reset. Rides' power also comes from the workout files in a Strava export (.fit and .tcx), since `activities.csv` has only average watts. | Must |

## 6. Events (EVT)

An event is a date to count down to, e.g. "Ironman Copenhagen, 100 days".

| ID | Requirement | Priority |
|---|---|---|
| EVT-1 | A user can create, edit and delete events with a **title** (max 60 characters), a **date** and a **type** (Triathlon, Run, Bike, Swim, Other; default Triathlon). | Must |
| EVT-2 | A user can add a **background image** to an event (JPEG/PNG/WebP, resized in the browser before upload). Otherwise a background in the brand's zone colors is used, based on the type. | Must |
| EVT-3 | All upcoming events are shown as countdowns on Home, sorted by date. "Today!" on the day, "Tomorrow" the day before. Past events disappear from Home. | Must |
| EVT-4 | Events are managed from Home: tap a card to edit, "+" to add. | Must |
| EVT-5 | Hide an event from Home without deleting it. | Future |

## 7. Goals (GOAL)

A goal is a performance target, e.g. "5 km in 18:00". Goals have their own page. The feedback rules are in [feedback-rules.md](feedback-rules.md).

| ID | Requirement | Priority |
|---|---|---|
| GOAL-1 | A user can create and delete goals: a **sport**, **distance** (from BE-2) and **target time**, or a **quarter, half or full Ironman** triathlon with a time per discipline and optional transitions (owner feedback G1). | Must |
| GOAL-2 | A goal can optionally be linked to an event. | Future |
| GOAL-3 | The goal shows the **gap** between the user's current best effort and the target, with the **pace beside every time** and the gap per km (e.g. "You need 3:47 /km instead of 4:22 /km: 34 s/km faster") (G2, G3). | Must |
| GOAL-4 | The goal shows short, simple **feedback** with tips on how to reach it (e.g. *"Your volume is already good. Add one faster session per week."*), plus matching **workouts from the training catalog**. | Must |
| GOAL-5 | **Suggested targets build on the current best:** when the user picks a distance, Stramin shows their current best and suggests faster targets (about 2 %, 5 % and 10 % faster, rounded). A target slower than the current best is not accepted ("You already did 20:00"). | Must |
| GOAL-6 | **Equivalent performances:** for running goals, Stramin shows what the goal means at another distance (e.g. *"10 km in 40:00 usually needs a 5 km of about 19:15"*) and compares it with the user's own best at that distance. | Must |
| GOAL-8 | A **weekly goal** as a tab of Goals (owner, 2026-11-17): hours per week and, optionally, a **distance or a time** per sport (swim, bike, run). Everything is optional; what's not set falls back to the average week. | Must |
| GOAL-7 | A **pace calculator** as a tab of Goals, for run, bike, swim and triathlon: a pace (or speed) slider gives the finish time, compared with the user's best at that distance (green faster, red slower). "Set as goal" fills in the goal form (owner, 2026-11-12). | Must |

## 8. Training inspiration (TRN)

A catalog of workouts to get ideas from. The first workouts are placeholders written by Claude; the owner reviews and replaces them.

| ID | Requirement | Priority |
|---|---|---|
| TRN-1 | A catalog of workouts per sport. **Run** first (9 workouts); **Bike** and **Swim** get a few placeholders. | Must |
| TRN-2 | A workout consists of steps (e.g. warm-up, intervals, recovery, cool-down). Each step has a heart-rate **zone** (Z1–Z5), shown in the zone colors. | Must |
| TRN-3 | Each running step shows a **personal target pace** (e.g. "12 × 400 m at 1:28, 3:40/km"), calculated from the user's best efforts with the **VDOT** model ([ADR 0010](decisions/0010-pace-model-vdot.md)). Swim steps show a pace per 100 m based on the swim best efforts. | Must |
| TRN-4 | If the user has no best efforts yet, the workout is shown without paces and with an explanation. | Must |
| TRN-5 | The catalog can be filtered by **sport** and by **effort**: Z1–Z2 (easy), Z3 (moderate), Z4–Z5 (hard). | Must |
| TRN-6 | **Create a workout** (owner feedback 2026-11-15): choose a sport, a duration (every 15 min up to 2:30 h, then every 30 min up to 5:30 h; swims up to 2 h) and an effort (easy, moderate, hard or mixed), and get 3–6 suggestions that fill that time. | Must |
| TRN-8 | **Bike targets in % of FTP** (owner, 2026-11-17), the classic power zones (Z1 < 55 %, Z2 56–75 %, Z3 76–90 %, Z4 91–105 %, Z5 106–120 %), shown as one value per step, "about 65 % = 175 W" (the middle of the zone: 50/65/85/100/115 %); the FTP itself (95 % of the best 20 min) is shown once above the workouts. | Must |
| TRN-7 | **Favorites** (owner feedback 2026-11-15): any workout (classic or created) can be starred; all favorites, every sport, are listed together. Every workout card shows its sport icon. | Must |

## 9. Settings (SET)

| ID | Requirement | Priority |
|---|---|---|
| SET-1 | **Units:** metric (default) or imperial. | Must |
| SET-2 | **Week start:** Monday (default) or Sunday. | Must |
| SET-3 | **Language:** English (default) or Danish. | Must |
| SET-4 | **Indoor/outdoor filter** for Run and Bike (SPT-4). | Must |
| SET-5 | Manage connections (connect/disconnect Strava). | Must |
| SET-6 | **Name** (ACC-5). | Must |
| SET-7 | **Time zone** (owner feedback 2026-12-05): **Automatic** (default, the device's own time zone) or a chosen zone (e.g. Europe/Copenhagen). "Today" follows it everywhere: the calendar, this week, goals, progress, event countdowns and best-effort dates. | Must |
| SET-8 | **Workouts from several sources** (owner feedback 2026-12-17): when the same workout comes from both Strava and Garmin (CON-9), the user chooses whose **data** (time, distance, pace, power) shows: Garmin (default) or Strava; and whose **name** shows: Strava (default) or Garmin. What the shown copy lacks (power, best efforts) still comes from the other. | Must |

## 10. Privacy (PRIV)

| ID | Requirement | Priority |
|---|---|---|
| PRIV-1 | A user can export all their data (e.g. JSON). | Must |
| PRIV-2 | Deleting the account permanently deletes all data and revokes Strava access. | Must |
| PRIV-3 | A user can only ever access their own data, which is enforced in the database. | Must |
| PRIV-4 | OAuth tokens are encrypted at rest and never sent to the browser. | Must |
| PRIV-5 | A simple privacy policy page. | Must |
| PRIV-6 | A **Terms of Service** page that users accept, including a way to report abuse. | Must |

## 11. Non-functional (NFR)

| ID | Requirement | Priority |
|---|---|---|
| NFR-1 | Installable as a PWA on iPhone and Android. | Must |
| NFR-2 | Mobile first. Also works on desktop. | Must |
| NFR-3 | Home loads fast: data is read from our database, never from Strava on page view. | Must |
| NFR-4 | Stays within Strava's API rate limits. | Must |
| NFR-5 | Follows Strava's API terms and brand guidelines (e.g. "Connect with Strava" button). | Must |
| NFR-5b | Follows Garmin's API terms and brand guidelines: Garmin data is always shown **with Garmin attribution**. | Must |
| NFR-6 | Runs on free tiers. | Must |
| NFR-7 | Accessible: readable contrast and works with screen readers. | Should |

---

## Open questions (can wait until implementation)

- [x] Pace model for TRN-3: **VDOT** ([ADR 0010](decisions/0010-pace-model-vdot.md)).
- [x] Feedback rules for GOAL-4: [feedback-rules.md](feedback-rules.md).
- [ ] Final swim distances and bike power durations.
- [ ] Heart-rate zones in beats per minute (needs the user's max or threshold heart rate).
