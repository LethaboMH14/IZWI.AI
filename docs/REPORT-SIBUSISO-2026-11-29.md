# Sibusiso's checks, 29 November 2026

Branch `submit/final-2026-11-29`, built on `combined/ui-creator-journey` (`8bc2fbb`). Nothing merged; `main` untouched.
Screenshots: `docs/qa/2026-11-29/` (each feature at 1440 and 375 px; file names end in `-1440.png` and `-375.png`).

**Labels:** Works = exercised in the browser on the rebuilt app. Fixed = was broken, fixed here and rechecked. Partial = some of it works, the gap is named. Not tested.

## How it was tested

| | |
|---|---|
| Build | `npm run build` on this branch, served with `next start` on `127.0.0.1:4341` (port 4340 still runs the older build; stopping it was refused, so the new build runs beside it) |
| Data | The local test database (PGlite stand-in on 127.0.0.1:54329), the local owner test account, every `IZWI_FLAG_*` on. Not evidence about a real Postgres server or Vercel |
| Browser | Headless Chrome through Playwright at exactly 1440×900 and 375×812, plus the desktop app's built-in browser for clicking. The capture script signs in through the real auth route; the login is read from a local file and is never printed |
| Test data added | One story "Readiness check (QA)" with no recording; one suggested scene dropped on "Taxi rank interview" (then brought back in the test). The test account's saved theme was reset from High contrast to the approved look |

## 1. Codex features through password reset

| Feature | Result | How it was checked | Screenshot |
|---|---|---|---|
| Settings: connections guide | Works | Opened `?tab=connections`; guided provider form, routing and the budget note render | `05-settings-connections-guide` |
| Settings: appearance preferences | Fixed, works | Was: unstyled native selects, a 56 px tick box, black buttons, and the page used 62rem of a 1440 px screen. Now styled controls, 18 px tick box, amber primary actions, full width. "Larger" text size was identical to "Large"; now Large is 18 px and Larger 20 px | `03-settings-appearance` |
| Settings: greeting languages | Fixed, works | **Bug:** with isiZulu + English chosen, Home said "Hello" (the day's pick fell on English, which every account starts with). Now a chosen South African language always wins over the default English. Saved isiZulu + English through the Languages API; Home says "Sawubona, Naledi QA", with a tooltip "isiZulu greeting. Needs native-speaker review." Test: `web/tests/languages.test.ts` | `04-settings-greeting-languages`, `01-home-greeting-attention-sort` |
| Settings: creator type, seasonal looks | Works | Opened both tabs | `06-…`, `07-…` |
| Spatial: restore dropped scenes | Works | Dropped a scene via the API, opened Spatial Canvas, "Dropped scenes" listed it, clicked **Bring back**: the scene returned as `suggested` and the list emptied | `08-spatial-restore-dropped` |
| Publish: policy pre-check | Works | Panel renders with its sources and "limited pre-check" label | `09-publish-policy-precheck` |
| Publish: manual post exports | Works | Schedule/export form renders; it exports, it does not post | `10-publish-manual-post-export` |
| Studio: starter templates | Works | Shown on Publish and Home | `12-publish-starter-templates`, `02-home-tips-seasonal-templates` |
| Studio: design mock-up stage | Works | `/design` stage tab opens | `13-studio-design-mockup-stage` |
| Home: niche tips, seasonal looks | Fixed, works | **Bug:** both rendered below a full-height Stories panel, so they were off screen and unstyled. Now inside the Stories panel, in a card grid, styled | `02-home-tips-seasonal-templates` |
| UI pass: type scale, palette, Helvetica stack | Works | Design-system page specimen | `16-type-scale-palette-helvetica` |
| UI pass: waveform | Works | Stories card envelopes; transcript line waves in the studio | `01-…`, `14-studio-waveform-transcript` |
| UI pass: readiness checklist | Works | Shown only for a story without a transcript, which is why it had not been seen. Made an empty story: "Getting this story ready" lists Recording, Transcript, Scenes as To do | `15-studio-readiness-checklist` |
| UI pass: Stories attention sort | Works | "2 need you. Listed first."; the story with no recording is first | `01-home-greeting-attention-sort` |
| UI pass: Publish table | Works | "Your renders" table with format, captions, status, posted to | `11-publish-table` |
| Contrast fixes | Fixed further | See section 3 | |
| Email password reset | Works (screens) | "Forgot your password?" form on sign-in, and the new-password page. **Not tested:** sending a real email (needs the mail provider key) | `19-password-reset-request`, `20-password-reset-new-password` |
| Preview origin fix | Works (tests) | Covered by the existing auth tests in the full suite; not checkable on a local build because it applies to Vercel preview hosts. **Not tested** on a real preview deployment | |

## 2. Spacing pass

| Was | Now | Evidence |
|---|---|---|
| After visiting Settings or Publish, Stories inherited a 62rem cap and card padding. Cause: `settings.css`, `stages.css` and `stories.css` all defined `.st-page`, `.st-card`, `.st-grid`, `.st-actions`, and Next.js keeps a page's stylesheet after client navigation | Stories board classes renamed to `sb-`; a test fails if they collide again | `web/tests/css-scope.test.ts` |
| Stories: the detail panel stretched full height with empty space under it | Detail panel is sticky and only as tall as its content | `01-…-1440.png` |
| Settings: content 62rem wide at 1440 px | Up to 90rem | `03-…-1440.png` |
| Localise, Protect, Publish, Earn: one 62rem column and a ~340 px empty band at 1440 px | Two balanced columns from 1280 px | `17-localise-1440.png`, `18-protect-1440.png` |
| Phone studio: 32 px empty band above the tab bar; transcript edit buttons on their own left-aligned row | 12 px; buttons right-aligned under the line with no extra row gap | `14-studio-waveform-transcript-375.png` |

## 3. Contrast

A new audit (`docs/qa/2026-11-29/contrast-audit.json`) measures what is actually painted behind every visible piece of text: it hides all text, screenshots the page, and samples the pixels under each text box (worst 10% of samples), so text on gradients, photos and translucent panels is measured instead of skipped. It scrolls the page and inner scrollers, with motion reduced. 24 routes at 1440 and 375 px.

| Clash found | Fix |
|---|---|
| Default "amber" accent set `--gold` to dark brown: gold buttons ("Ask a reviewer", "Ask again") were dark text on dark brown (about 2.4:1) | `--gold` stays light in the amber accent |
| Timeline clip names over video thumbnails (2.45:1) | Dark backing behind the name |
| Hero "Play the sample episode" over the decorative ribbon (2.42:1) | Ivory ground behind the link |
| React Flow attribution on the dark canvas (2.43:1) | Dark ground, light link |
| Landing caption player: not-yet-spoken words at 38% white over the photo (2.5–2.9:1, large text) | 62% white with a soft shadow. Rechecked on the final build: landing, sign-in and Publish at 1440 and 375 px, 0 failing |

After the fixes: 0 failing text elements across the 24 routes at both widths (the caption-player words were the last, rechecked on the final build). Earlier "ratio 1" readings on the landing and design-system pages were from smooth scrolling and reveal animations moving boxes mid-capture; the audit now turns those off.

## 4. Backend and API

| Check | Result |
|---|---|
| New tests | `web/tests/voice.test.ts` (key confinement, 60 s limit, upload deleted on success and failure, disk folder cleaned), `web/tests/env.test.ts` (master key, URLs, limits), `web/tests/assistant-store.test.ts` (30-day retention, cascade on project delete), `web/tests/provider-fallback.test.ts`, voice-only case in `web/tests/rights-gate.test.ts`, `web/tests/css-scope.test.ts` |
| Bug fixed: consent scope ignored | The rights gate read only "granted", so a **voice-only** yes cleared a render that shows the person's face. Now a voice-only yes releases the render with the whole picture blurred, and the output note says so. See the Lethabo report |
| API matrix | `web/tests/api-routes.test.ts` covers every route file, including the new `GET /api/dub` (401 signed out; `{ enabled: false }` when the flag is off) |
| Full suite, lint, typecheck, build | See the final QA section of `docs/REPORT-LETHABO-2026-11-29.md` |

## Not done

- Real email delivery for password reset, a real Vercel preview deployment, real phones: not tested.
- Old server on port 4340 still serves the earlier build; use 4341, or restart 4340 from `start-combined.mjs`.
- Playwright suite that presses every control for owner, admin and member: still not built.
- The THREE.Clock warning and the hydration mismatch from the earlier report: not reworked.

## 5. Later on 29 Nov: themes, skyline, dub, live recording

| Check | Result |
|---|---|
| `npm run ci` after the design pass and dub | Passed: 66 files, 530 tests; typecheck, lint and build clean |
| New tests | `web/tests/dub.test.ts`: refusals for draft, held, no key, empty or long scene; timing fit; filter graph; WAV header; 429 retry honouring `retryDelay`; give-up message. Creator-theme pairs and a no-purple check in `web/tests/contrast.test.ts`; theme saves in `web/tests/preferences.test.ts` |
| Migration 17 | Widens the `user_preferences.theme` CHECK. Applied to the scratch database when 4341 restarted. Older builds only refuse a database that is behind, so 4340 and the old worker keep running |
| Gemini TTS quota | Both workspace Gemini keys are one Google project. Free tier: 10 TTS requests per day per model, now used up. Probe output named `GenerateRequestsPerDayPerProjectPerModel-FreeTier` with a retry in about 3.3 h |
| Two workers on one database | The `IZWI.AI-qa` worker (old code) and this branch's worker both claim jobs. Dub jobs need this branch's worker. Ask before stopping the old one |
| Theme pixel audit | See `docs/qa/2026-11-29/themes-contrast-1440.json` and `-375.json` |

## 6. Showcase build checks (29 Nov, 11:00–12:00)

| Check | Result |
|---|---|
| `npm run ci` | Passed: 69 files, 558 tests (first run failed on two literal colours in the new blur panel; replaced with tokens) |
| New tests | `youtube.test.ts` (8), `region-blur.test.ts` (7, includes a real ffmpeg run), `presets.test.ts`, Spatial platform nodes in `spatial-layout.test.ts`; new routes added to `api-routes.test.ts` |
| Consent before render | Co-host answered their own link on 4341: granted, voice only. Render checked frame by frame for the whole-frame blur |
| Old worker | Stopped with your approval after it rendered without blur; that render was withdrawn, never posted |
| Not checked | Real Google OAuth sign-in and upload; a listener check of the narration; the Setswana wording by a fluent speaker |
