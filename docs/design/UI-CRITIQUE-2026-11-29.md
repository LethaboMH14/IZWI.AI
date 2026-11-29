# IZWI AI: UI and graphic design critique, 29 Nov 2026

**Sources:** the 4341 build, the 29 Nov screenshots in `docs/qa/2026-11-29/` (1440 and 375 px), the contrast audit (`docs/qa/2026-11-29/contrast-audit.mjs`) and `docs/design/DESIGN-SYSTEM.md`.
**Written by:** Claude, for Team Sonar. It is a design opinion, not user research.

## What works
- **Structure.** Charcoal shell (rail, header, stage bar, project panel) around ivory working panels. Story, stage and detail read in that order, left to right. The five pillars sit in one stage bar with live counts ("5 scenes", "25/25", "3 ready"), so the product reads as more than a podcast tool.
- **Type.** Fraunces for titles, Helvetica for UI and a mono face for timecodes. Story titles feel editorial, and the controls stay quiet.
- **Colour.** Amber is used for one job only: selection and the primary action. Status colours (moss for ready, clay for held, amber for draft) agree across screens.
- **Honesty is visible.** "Nothing changes until you approve", "1 transcript line held back", the consent states and the "Applied" chips. Trust is designed in, not added at the end.

## What holds it back
| Area | Observation | Severity |
|---|---|---|
| Hierarchy | Flat Studio shows four columns of equal weight (project, preview, transcript, agent). The eye has no single first stop, and the preview player is smaller than the agent card. | Medium |
| Density | Meta text at 12 px in muted ink (scene times, "edited just now") is legible but tiring at 1440. On 375 the stage bar scrolls sideways and the counts are cut. | Medium |
| Empty states | A story with no recording shows a large near-black "P" tile. It is the heaviest block on the Stories board and says nothing. | Low |
| Motion | Hover lifts exist, but panels and cards appear without an entrance, so the app feels static next to the Spatial Canvas. | Low |
| Brand expression | The approved look is calm and safe, but it says little about South African creator culture. Only the Spatial Canvas skyline carries place. | Medium (for a creatives hackathon) |
| Spatial Canvas | The Jozi skyline photo is strong but static. The grid floor is drawn but does not move. | Low |
| Contrast | All measured text pairs pass AA (29 Nov audit). Caption-player text was fixed on 29 Nov. | Resolved |

## Fixed now (29 Nov)
- **One motion language.** Story cards rise in once with a short stagger (`web/src/app/stories.css`, `sb-rise`). Off under reduced motion and the in-app "Reduce motion" setting.
- **Animated skyline** on the Spatial Canvas, over the Jozi photo:
  - twinkling windows;
  - amber and red light trails;
  - a drifting haze;
  - a grid floor that rolls toward the camera.

  It is CSS and SVG only, so it also runs without WebGL. It stops under reduced motion, save-data and the static-scene switch (`components/scene3d/Backdrop.tsx`, `app/scene3d.css`).
- **Three optional creator themes** in Settings → Preferences. The approved look stays the default. Working panels stay light in every theme, so the "no dark Flat Studio" rule holds; only the shell and accents change. There is no purple, and a test enforces it.
  - **Kasi Neon:** deeper charcoal shell, electric amber plus a teal glow, and a neon underline on the active stage and rail item.
  - **Ndebele band:** near-black shell, warm ivory panels, and a header band of red, yellow, blue, green and white blocks outlined in black. The band is drawn with CSS gradients only and is inspired by Ndebele wall painting, not copied from a specific work. Red as the strong accent.
  - **Golden Hour:** sienna shell with a sunset gradient across header and rail, cream panels and a coral accent.

  Each theme's text pairs are tested at WCAG AA in `web/tests/contrast.test.ts`. The DB constraint was widened in migration 17.

## Recommended next (not done)
1. **Flat Studio hierarchy:** make the preview the hero (about 40% width at 1440). Collapse the agent into a drawer until it has a suggestion.
2. **Mobile stage bar:** replace it with a segmented control of icons plus a count dot.
3. **Empty-story tile:** an ivory tile with an upload prompt and waveform motif instead of the dark "P".
4. **Meta text:** raise it to 13 px and use `--z-ink` at 70% instead of the muted token on ivory-2.
5. **Theme credits:** ask a Ndebele artist or cultural advisor to review the Ndebele band before it ships beyond the demo, and credit them.
