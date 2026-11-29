# Lethabo's list, 29 November 2026

Branch `submit/final-2026-11-29` (pushed; not merged, `main` untouched). Companion report: `docs/REPORT-SIBUSISO-2026-11-29.md`. Screenshots: `docs/qa/2026-11-29/`.

With hours to the deadline, each item was put in one of three groups: **built and demoable now**, **partial** (with an honest label on screen), or **planned**. Nothing below claims a post, a payout, a consent check or a translation quality that did not happen.

## Triage

| # | Ask | Status | What exists, and how it was done or checked |
|---|---|---|---|
| 1 | Model routing across Meta and Gemini, full Meta fallback | **Built** | New `providerChain` and `withFallback` in `web/src/server/providers.ts`. Planning and translation try the routed provider, then every other tested provider with that role, **Meta first**. A fallback is never less private than the first choice (a private local model never falls back to one that may log). The plan shows which model answered and which did not. Tests: `web/tests/provider-fallback.test.ts`. **Browser:** a plan request on the local build answered "Ollama (this computer) · llama3.1:8b (after Meta API did not answer)", so the fallback ran live. Meta itself did not answer in that run (reason not investigated: key, budget or network). Gemini was not connected on this test database. The assistant chat still uses its own provider choice |
| 2 | Face blur when a person consented to voice only | **Built (whole picture), partial (no face detection)** | Found a consent bug first: the rights gate ignored consent scope, so a voice-only yes released a render that showed the person's face. Now `gateFor` reports voice-only people; the render blurs the **whole picture** for them, keeps the audio, and the output note reads "Picture blurred: … agreed to voice only. Whole-frame blur; face-level blur is planned." If consent changes during the render it is discarded. Files: `web/src/server/rights.ts`, `web/src/server/render.ts`, `web/src/server/pipeline.ts`. Test: `web/tests/rights-gate.test.ts`. **Not walked end to end in the browser** (needs a guest consent answer and a render on the worker) |
| 3 | Flags for inappropriate images, video and words against platform policy | **Partial** | The policy pre-check on Publish (`web/src/lib/platform-policy.ts`) lists the rules to review per platform with sources and dates, and blocks TikTok uploads over 10 minutes. It does **not** classify images, video or words; it says so ("limited pre-check"). Planned: an open-weight image and text classifier, results shown as "needs review", never as cleared |
| 4 | Publish connections via OAuth: YouTube first, then TikTok, Instagram, Facebook, WhatsApp | **Planned, behind flags** | Settings → Connections guides AI providers. No platform OAuth is built; it needs the team's developer apps (client id and secret, approved scopes). Publish exports files and a manual post sheet; it never posts or claims a post. The Analytics page says no platform is connected |
| 5 | Earn plus analytics monitoring with suggestions | **Partial** | Earn: licence listing and enquiries work (earlier QA). Analytics: honest empty page, because there is no platform data without item 4. Suggestions from analytics: planned after item 4 |
| 6 | Multi-file upload of long videos, images and music, organised in the project | **Partial** | One video or audio file per story, up to 2 GiB and 3 hours (`IZWI_MAX_UPLOAD_BYTES`, `IZWI_MAX_SOURCE_SECONDS`), resumable upload. Several files at once, images and music beds: planned (needs new asset kinds in the timeline and render) |
| 7 | 2D assistant edits: trim, crop, transitions, effects, background | **Partial** | The assistant proposes trims with an effects preview (captions, consent, renders affected) and nothing changes until the creator approves. Renders letterbox onto a blurred background of the same footage. Crop, transitions and effects as assistant actions: planned |
| 8 | Dubbing and subtitles in local languages, TTS and STT, natural South African voices | **Partial** | STT: whisper.cpp on the device. Subtitles: translation drafts into SA languages that a person approves line by line; nothing renders until approved. Dubbing/TTS: shown in plans as "Planned: no GPU voice service is connected" and gated on the speaker's voice consent. Quality of SA-language translation not evaluated |
| 9 | A clearer Localise flow that works like Protect | **Partial** | Localise now uses the same two-column card layout as Protect at wide widths, and its "Ask a reviewer" buttons are readable again (contrast fix). A step-by-step Localise flow like Protect's: planned |
| 10 | Top-tier agentic Spatial Canvas: clip graph and live output while it works | **Partial** | Spatial Canvas shows source → scenes → languages → outputs as a graph with live statuses (Held, Transcribed), the timeline below, and now **Bring back** for dropped scenes (checked in the browser). A live view of the agent working step by step: planned |

## Changes on this branch (both reports)

- Model fallback (above), voice-only blur and the consent-scope fix (above).
- Home greeting in the chosen language; Home tips, seasonal look and templates visible and styled.
- Class-name collision between Stories, Settings and stage tabs removed (`sb-` prefix) with a regression test.
- Wide-screen layouts for Settings and the stage tabs; phone studio gaps; amber primary actions.
- Contrast: gold buttons, timeline clip names, hero link, React Flow attribution, caption-player words.
- Tests: voice, env, assistant-store, provider fallback, voice-only gate, CSS scope, greeting.

## Final QA

| Check | Result |
|---|---|
| `npm run typecheck` | Passed |
| `npm run lint` | 0 errors, 9 warnings, all in files this branch did not add (unused imports from the merged branches) |
| `npm test` | 65 files, 489 tests, all passed |
| `npm run build` | Passed (the existing `env.ts` tracing warning remains). `npm run ci` exit 0. `scripts/verify_handoff.py` PASS; `scripts/financial_model.py` runs |
| Browser | Stories, Flat Studio, Spatial Canvas, Story Room, Localise, Protect, Publish, Earn, Design stage, Settings (all tabs), Run on, Team, Extensions, Analytics, Trust, Design, Design system, sign-in, password reset, 404: all 200 at 1440 and 375, no sideways scroll, no console errors on the captured routes (owner role only) |
| Contrast audit | `docs/qa/2026-11-29/contrast-audit.json` |

**Not covered:** admin and member roles were not walked in this pass; flags-off was not rewalked; no hosted deployment; no real Postgres server.

## Not done

- Platform OAuth (YouTube, TikTok, Instagram, Facebook, WhatsApp), analytics data and suggestions: need the team's developer apps.
- Face-level blur, image and video content classification, TTS voices beyond the flagged dub, multi-file and image/music uploads, assistant crop/transitions/effects, step-by-step Localise flow, live agent view on the Spatial Canvas.
- Voice-only blur not rendered end to end in the browser.
- The demo follows a script drafted here, not the "Sonke" brief (not found on this laptop). Team to review the wording before submitting.

## Demo video and campaign (priority 4)

| Deliverable | Where | How it was made |
|---|---|---|
| 90-second demo, 1920×1080 H.264/AAC, 90.8 s | `izwi-video/out/izwi-ai-demo-90s.mp4` (105 MB) and `izwi-video/out/izwi-ai-demo-90s-small.mp4` (31 MB) on this laptop; not committed | Opens on Team Sonar's own stream (Take 1, their audio: "Sharp chat, Sawubona, Dumelang, we are live"). Takes 1, 3 and 6 were joined and **uploaded into the local build as a real story**: whisper transcribed it, spellings were taught with Teach spelling, a scene was suggested and kept, Meta's model drafted isiZulu captions (left unapproved), a co-host was added with a voice-only consent request (not answered), so Protect shows the render held. Screens were captured from that story at 1920×1080. Voice-over: Gemini TTS (`gemini-2.5-flash-preview-tts`, voice Charon) with the team's Gemini key from the app; each line checked with whisper for stray words. Captions on screen. Closes on Take 6 ("like and subscribe. Bye!") |
| Three campaign posts, 1080×1350 | `izwi-video/out/campaign-PostStream.png`, `campaign-PostLanguages.png`, `campaign-PostConsent.png`; not committed (they show team members) | Real screens from the same story; copy limited to what the build does |
| Source | `video/` (script, TTS script, Remotion scenes) | No media committed: the recordings are private |

**Labels in the video:** the end card says the screens are a local build, the isiZulu captions are an unreviewed draft, the voice is synthetic, and posting, analytics and payouts are not shown because they are not built. The blur frames in the Protect scene come from IZWI's renderer (whole-frame blur) run on Take 1.

**Not checked:** the voice-over was checked by transcript, not by a listener; "Sawubona" pronunciation and the accent need a team listen. The "Sonke" guidelines were not applied.

## Design pass, creator themes and dubbing (29 Nov, later)

| Item | Status | Evidence |
|---|---|---|
| UI critique | **Done** (opinion, not user research) | `docs/design/UI-CRITIQUE-2026-11-29.md` |
| Three optional creator themes: Kasi Neon, Ndebele band, Golden Hour | **Works**, opt-in. Approved look stays the default; panels stay light; no purple | Theme select in Settings → Preferences. Zod enum and DB constraint widened in migration 17. `web/tests/contrast.test.ts` checks every theme's text pairs at AA and rejects purple; `web/tests/preferences.test.ts` saves each theme. Pixel audit: `docs/qa/2026-11-29/themes-contrast-*.json` |
| Animated Spatial Canvas skyline (twinkling windows, light trails, haze, rolling grid) | **Works**. Off under reduced motion, save-data and the static-scene switch | `web/src/components/scene3d/Backdrop.tsx`, `web/src/app/scene3d.css`; seen moving in the live recording |
| Story cards rise in once (one motion language) | **Works**. Off under reduced motion | `web/src/app/stories.css` |
| Dubbing with a synthetic voice, behind `IZWI_FLAG_DUB` | **Built and unit-tested; not run end to end.** Gemini TTS's free tier allows 10 requests a day per model, and those were used up this morning by the narrator; quota resets about 10:00 SAST | `web/src/server/dub.ts`, `web/tests/dub.test.ts` |

**How the dub works:**
- "Dub this scene" appears in Localise only for an approved track. The render job then:
  - refuses a draft track, a held scene, a missing Gemini connection, or a scene longer than 24 lines;
  - unseals the workspace's own tested Gemini key on the server;
  - voices each caption line with `gemini-2.5-flash-preview-tts` (voice Charon), honouring Gemini's `retryDelay` on 429;
  - fits each line to its slot with `atempo` (0.8–1.6) and places it with `adelay`;
  - ducks the original audio to 15%, mixes the dub in and burns the captions.
- The output note and provenance say: "Dubbed with a synthetic voice (Gemini TTS). Not the speaker's own voice."
- No translation was approved by Claude. The isiZulu drafts on the demo stories are still drafts.

**Assistant budget on 4341:** the 4341 launcher had no `IZWI_USD_ZAR` or assistant budget variables, so the agent said "The workspace assistant budget is unavailable". With the same values as the QA launcher it works (Meta proposed a trim; it was applied).

**Live run-through (Playwright, 1920×1080, visible cursor):** recorded on 4341 against the scratch database.
- Three takes were uploaded as stories and transcribed by whisper.
- Teach spelling fixed "It's a touch at" → "Sharp chat".
- A scene was made with In/Out marks.
- Meta's agent proposed a trim, which was applied. Its claim that the end was "mostly silence" was wrong: the trim cut "Dumelang, we are live". Worth knowing: the agent can be confidently wrong, and the human approval step matters.
- An isiZulu draft was made (2 lines, not approved).
- Protect shows the stream story held for the co-host's voice-only consent. The team's declaration was recorded on Take 1.
- The Spatial Canvas, and the theme switch.

**Not done:**
- **Render and YouTube upload:** not done. Every take shows the co-host, whose consent is only requested, so nothing with them in it was rendered for posting or uploaded.
- **Take 3:** whisper auto-detected Malay for it (spoken language left on "auto"). Choosing the language at upload avoids this.

## Showcase demo: YouTube upload, region blur, Setswana preset (29 Nov, 11:00–12:00)

Sibusiso asked for a 3-minute showcase. One Setswana instruction drives the edit, with a blurred face, Protect, the Spatial graph, YouTube policy and upload, analytics, suggestions, TTS and STT. Four agents built the pieces in parallel; each change is behind a flag and off by default.

| Item | Status | Evidence |
|---|---|---|
| YouTube connect (Google OAuth, PKCE), Unlisted-only upload, real statistics | **Built and unit-tested; not run against Google.** The OAuth client was not set up in time, so nothing was posted | `IZWI_FLAG_YOUTUBE`, migration 18 `platform_connection` (refresh token sealed with `seal()`), `web/src/server/youtube.ts`, `web/src/app/api/youtube/**`, `web/src/components/studio/YouTubeConnect.tsx`, `web/tests/youtube.test.ts`. `privacyStatus` is fixed to `unlisted`; upload refuses held renders and needs `confirm: true` |
| Region blur preview (creator draws a box) | **Works** locally. A manual region, not face detection; the preview is never a postable output | `IZWI_FLAG_REGION_BLUR`, `regionBlurFilter` in `web/src/server/render.ts`, `web/src/app/api/projects/[id]/blur-preview/route.ts`, `RegionBlurPanel.tsx`, `web/tests/region-blur.test.ts` |
| Setswana preset instruction chip with English gloss | **Works**; preset text, not speech recognition (Whisper has no Setswana). Wording drafted by Claude; the team recorded it | `web/src/lib/presets.ts`, `AgentPanel.tsx`, `web/tests/presets.test.ts` |
| What the agent did with it | **Partial.** Meta muse-spark proposed three spelling-list words (Sawubona, Dumelang, Nemisa) and no cut or translation | `plan_run` rows on `prj_c2f5c578640c4133befab0` |
| Spatial Canvas platform nodes | **Works** for outputs recorded as posted; none are invented | `web/src/lib/spatial-layout.ts`, `web/tests/spatial-layout.test.ts` |
| Bug fix: the agent column hid itself on desktop while answering | **Fixed.** The "switched off" rule matched any `.ag-note`; it now matches `.ag-off` only | `web/src/app/flat.css`, `AgentPanel.tsx` |
| `npm run ci` | **Passed**: 69 files, 558 tests; typecheck, lint, build clean | Local run, 29 Nov |

**Consent and the stream story:**
- The co-host's first answer went to another local server and was not recorded on 4341.
- A new link was made on 4341, and the co-host answered it themselves: **granted, voice only**, 11:25 SAST, ledger entry 68.
- The old `IZWI.AI-qa` worker, which runs older code without the voice-only blur, took the first render and produced it **unblurred**. With Sibusiso's approval, that worker was stopped and the render withdrawn: file deleted, output marked failed with a note, audit entry 167. It was never posted.
- The re-render on this branch's worker blurs the whole picture (`out_ac6d43689d5e4c0c9fa87e`).

**Showcase video:** `izwi-video/out/izwi-ai-showcase-3min.mp4` (180 s, not committed).
- **Footage:** live Playwright recordings of 4341. The co-host's face is blurred everywhere, both in IZWI's render and in the app screen recordings, which were blurred with ffmpeg before the edit.
- **Voices:** narration is Gemini TTS (Charon); the opening and the Setswana instruction are Team Sonar's own recordings.
- **Status pill on each beat:** Works, Partial or Planned.
- **Sources:** script `video/voiceover/script-showcase.json`, edit `video/src/motion-showcase.json`.

**Not done:**
- **YouTube:** no real upload, so the stats beat is labelled planned.
- **Dub:** no lines are approved, so no dub was made.
- **Captions:** the isiZulu caption drafts are still unreviewed.
