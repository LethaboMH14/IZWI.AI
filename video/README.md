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
