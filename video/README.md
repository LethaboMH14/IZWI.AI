# Demo video and campaign (29 Nov 2026)

Source for the 90-second demo and the three campaign posts. Built with Remotion 4.0.547 in the local `izwi-video`
project; copy `src/` and `voiceover/` there to render. Media (team recordings, screens, voice files) is not committed:
the team recordings are private media.

- `voiceover/script.json`: the narration, one line per scene. Drafted without the "Sonke" brief, which was not found
  on the laptop. Team to review.
- `voiceover/gemini-tts.mts`: makes one WAV per line with Gemini TTS (synthetic voice; the end card says so).
- `src/Demo.tsx`: the demo. Opens and closes on Team Sonar's own stream with their audio; the middle is the local build
  working on that stream (upload, transcript with taught spellings, isiZulu draft by Meta's model, held render waiting
  on voice-only consent, policy pre-check, Spatial Canvas, Home greeting).
- `src/Campaign.tsx`: three 1080×1350 posts (Create, Localise, Protect).

Render: `npx remotion render src/index.ts IzwiDemo out/izwi-ai-demo-90s.mp4 --codec=h264 --crf=18` and
`npx remotion still src/index.ts PostStream out/campaign-PostStream.png` (likewise PostLanguages, PostConsent).

## Motion demo (29 Nov 2026, later the same morning)

- `record/run-through.mjs`: records the real local build with Playwright at 1920×1080. It injects a visible cursor
  and click ripples, writes one WebM per segment and a JSON of step times, and reads the login file without
  printing it. Segments that were recorded: `upload` (Takes 1, 3 and 6 as three stories), `spelling` (Teach spelling
  fixed "It's a touch at" to "Sharp chat"), `scene` (In/Out marks, Add scene), `agent` (Meta's model proposed a
  trim and it was applied), `translate` (isiZulu draft by Meta, not approved), `protect` (a stream held for a
  co-host's voice-only consent, plus the team's declaration on Take 1), `spatial` (animated skyline) and `theme`
  (the three optional creator themes). Never approves a translation or answers consent.
- `src/Motion.tsx` and `src/motion-edit.json`: composition `IzwiMotion`. Structure:
  - a cold open on Take 1;
  - a kinetic title;
  - a CSS-3D laptop that flies in with the recording playing inside;
  - push-ins and speed ramps (`playbackRate`);
  - slide, wipe and fade transitions with light leaks;
  - on-screen labels for beats without narration;
  - the pillar end card with the honesty line;
  - Take 6 as the outro.
- **Narration:**
  - `voiceover/script-motion.json` is the new script.
  - Gemini TTS's free tier allows 10 requests per day per model, and that ran out after two new lines (`m02`, `m04`).
  - The edit reuses the matching Charon lines from the 90-second demo (`l04`–`l08`, `l10`).
  - The dub, theme and skyline beats are shown as on-screen text instead.
- Render: `npx remotion render src/index.ts IzwiMotion out/izwi-ai-motion.mp4`. Media stays on the laptop
  (`izwi-video/public/rec`, `vo`, `vo-motion`, `team`).
