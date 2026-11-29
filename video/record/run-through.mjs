// Live run-through recorder for the IZWI AI demo. Records the real local build with Playwright at 1920x1080, with a
// visible cursor and click ripples injected into the page, one WebM per segment, plus a JSON of step timestamps.
//
//   IZWI_LOGIN=<login file> IZWI_URL=http://127.0.0.1:4341 node run-through.mjs <outDir> <segment> [projectId]
//
// Segments: upload transcribe spelling scenes scene agent translate dub protect spatial theme publish
//           preset blur youtube policy analytics
//   upload: several takes in a row, each its own story: IZWI_TAKE_LIST="Take 1.mp4,Take 3.mp4,Take 6.mp4" (files in IZWI_TAKES).
//   preset: opens the agent panel, clicks the "Setswana preset" chip, sends it. IZWI_APPLY=1 also clicks "Apply edit" on the first proposal.
//   blur: Protect tab, "Blur a region (preview)". IZWI_BLUR_RECT="x,y,w,h" as fractions of the video box (default 0.55,0.15,0.3,0.45).
//   youtube: Publish tab. Shows "Connect YouTube" and stops unless IZWI_YT_CONNECTED=1 (a human signs in outside the recording).
//            Connected: shows the channel, opens "Upload to YouTube (Unlisted)" and pauses on the confirm step.
//            IZWI_YT_CONFIRM=1 (a human's yes) clicks "Yes, upload", waits up to 5 min for the youtu.be link, then Refresh on stats.
//   policy: Publish tab, ticks YouTube, "Run policy pre-check", scrolls the findings (a checklist, not an automated review).
//   analytics: /app/analytics, honest empty state or real data.
// The login file is read here and never printed. Segments are small on purpose, so a failed step can be re-recorded
// on its own. Nothing here approves a translation: isiZulu lines are approved by a person on the team.
import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(path.resolve(import.meta.dirname, "../../web/package.json"));
const { chromium } = require("playwright");

const [outDir, segment, projectArg] = process.argv.slice(2);
const BASE = process.env.IZWI_URL || "http://127.0.0.1:4341";
const login = readFileSync(process.env.IZWI_LOGIN, "utf8");
const email = login.match(/Email:\s*(\S+)/)[1], password = login.match(/Password:\s*(\S+)/)[1];
const TAKES = process.env.IZWI_TAKES || "C:/Users/Dell Latitude/Pictures/Camera Roll";
mkdirSync(outDir, { recursive: true });
const statePath = path.join(outDir, "state.json");
const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, "utf8")) : {};
if (projectArg) state.project = projectArg;

const CURSOR = `(() => {
  if (window.__izwiCursor) return; window.__izwiCursor = 1;
  const add = () => {
    const s = document.createElement('style');
    s.textContent = '#izc{position:fixed;z-index:2147483647;left:0;top:0;width:26px;height:26px;margin:-4px 0 0 -4px;pointer-events:none;transition:transform .05s linear;filter:drop-shadow(0 2px 4px rgba(0,0,0,.45))}'
      + '.izr{position:fixed;z-index:2147483646;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;border:3px solid #e79922;pointer-events:none;animation:izr .55s ease-out forwards}'
      + '@keyframes izr{to{transform:scale(4.2);opacity:0}}';
    document.head.appendChild(s);
    const c = document.createElement('div'); c.id = 'izc';
    c.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M3 2l7.5 19 2.6-7.6L21 10.8z" fill="#fff" stroke="#211a14" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.body.appendChild(c);
    addEventListener('mousemove', e => { c.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)'; }, true);
    addEventListener('mousedown', e => { const r = document.createElement('div'); r.className = 'izr'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 700); }, true);
  };
  if (document.body) add(); else addEventListener('DOMContentLoaded', add);
})()`;

const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, recordVideo: { dir: outDir, size: { width: 1920, height: 1080 } }, acceptDownloads: true });
await ctx.addInitScript(CURSOR);
const page = await ctx.newPage();
const t0 = Date.now();
const marks = [];
const mark = (label) => { marks.push({ t: (Date.now() - t0) / 1000, label }); console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${label}`); };
let mouse = { x: 960, y: 540 };
const move = async (x, y) => { const steps = 18; for (let i = 1; i <= steps; i++) { const k = i / steps, e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; await page.mouse.move(mouse.x + (x - mouse.x) * e, mouse.y + (y - mouse.y) * e); await page.waitForTimeout(12); } mouse = { x, y }; };
const click = async (loc, label) => {
  const l = loc.first(); await l.scrollIntoViewIfNeeded().catch(() => {});
  const b = await l.boundingBox(); if (!b) throw new Error("not visible: " + label);
  await move(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(220);
  await page.mouse.down(); await page.mouse.up(); mark(label ?? "click"); await page.waitForTimeout(500);
};
const typeIn = async (loc, text, label) => { await click(loc, label ?? `type ${text}`); await page.keyboard.type(text, { delay: 45 }); };
const btn = (name) => page.getByRole("button", { name });
const until = async (fn, label, timeoutMs = 240_000) => { const end = Date.now() + timeoutMs; while (Date.now() < end) { if (await fn().catch(() => false)) { mark(label); return true; } await page.waitForTimeout(1000); } mark("timeout: " + label); return false; };
const goto = async (p, label) => { await page.goto(BASE + p, { waitUntil: "networkidle", timeout: 60_000 }).catch(() => {}); await page.waitForTimeout(800); mark(label ?? `open ${p}`); };
const proj = () => { if (!state.project) throw new Error("no project id; pass one or run 'upload' first"); return `/app/p/${state.project}`; };

const r = await page.request.post(BASE + "/api/auth/sign-in/email", { data: { email, password }, headers: { origin: BASE } });
if (!r.ok()) { console.log("sign-in failed", r.status()); process.exit(1); }

const SEGMENTS = {
  // 1. Several takes become stories (multi-story upload through the New story form).
  async upload() {
    const takes = (process.env.IZWI_TAKE_LIST || "Take 1.mp4,Take 3.mp4,Take 6.mp4").split(",");
    for (const [i, take] of takes.entries()) {
      await goto("/app", "Stories");
      await click(btn("New story"), "New story");
      const start = btn(/Start a new story/); if (await start.count()) await click(start, "Start a new story");
      await typeIn(page.getByPlaceholder("Episode 4: The taxi rank"), `Sonar live · ${take.replace(/\.mp4$/, "")}`, "Name the story");
      await page.locator('input[type="file"]').first().setInputFiles(path.join(TAKES, take)); mark(`Upload ${take}`);
      await page.waitForURL(/\/app\/p\/prj_/, { timeout: 180_000 }).catch(() => {});
      const id = page.url().match(/prj_[a-z0-9]+/)?.[0]; if (id && i === 0) state.project = id; if (id) (state.projects ??= []).push(id);
      mark(`Story created ${id ?? "?"}`); await page.waitForTimeout(2500);
    }
    await goto("/app", "Stories with the new takes"); await page.waitForTimeout(2500);
  },
  // 2. Transcription runs live; 3. Teach spelling.
  async transcribe() {
    await goto(proj(), "Flat Studio");
    await until(async () => (await page.getByText(/00:0\d/).count()) > 2 && !(await page.getByText(/Listening|Transcribing/i).count()), "Transcript ready");
    await page.waitForTimeout(1500);
  },
  async spelling() {
    await goto(proj(), "Flat Studio");
    await click(btn("Teach spelling"), "Teach spelling");
    const word = process.env.IZWI_WRONG || "Sonar", right = process.env.IZWI_RIGHT || "Sonar";
    const form = page.getByRole("form", { name: "Teach spelling" });
    await form.getByLabel("Spelling").fill(""); await typeIn(form.getByLabel("Spelling"), right, "Spelling");
    await typeIn(form.getByLabel("Heard as"), word, "Heard as");
    await click(btn(/Save spelling/), "Save spelling"); await page.waitForTimeout(3500);
  },
  // 4. Find highlights, keep a scene.
  async scenes() {
    await goto(proj(), "Flat Studio");
    await click(btn(/^Find highlights/), "Find highlights");
    await until(async () => (await btn(/^Keep/).count()) > 0, "Scenes suggested", 180_000);
    await click(btn(/^Keep/), "Keep a scene"); await page.waitForTimeout(2500);
  },
  // 4b. A scene from a transcript selection (short takes have no automatic highlights), then keep it.
  async scene() {
    await goto(proj(), "Flat Studio");
    await click(btn(/^In/), "Mark In at 00:00");
    const ruler = page.getByText("00:07", { exact: true }).last(); const r = await ruler.boundingBox();
    if (r) { await move(r.x + r.width / 2 + 160, r.y + r.height / 2); await page.mouse.down(); await page.mouse.up(); mark("Move playhead"); await page.waitForTimeout(600); }
    await click(btn(/^Out/), "Mark Out");
    await click(btn(/^Add scene$/), "Add scene");
    await page.waitForTimeout(2500);
    const keep = btn(/^Keep/); if (await keep.count()) { await click(keep, "Keep the scene"); await page.waitForTimeout(2500); }
  },
  // 5. Ask the editing agent for a trim, then approve it.
  async agent() {
    await goto(proj(), "Flat Studio");
    const ask = page.getByPlaceholder(/Ask the agent/i);
    await typeIn(ask, "Trim the silence at the end of this scene", "Ask the agent"); await click(btn("Send"), "Send");
    await until(async () => (await btn(/Apply edit|Approve/).count()) > 0, "Agent proposal", 180_000);
    await page.waitForTimeout(2000); await click(btn(/Apply edit|Approve/), "Approve the trim"); await page.waitForTimeout(2500);
  },
  // 6a. Translate to isiZulu (a draft; a person approves it).
  async translate() {
    await goto(`${proj()}/localise`, "Localise");
    const zu = page.getByRole("button", { name: /isiZulu/ }); if (await zu.count()) await click(zu, "Pick isiZulu");
    if (await btn(/^Translate/).count()) {
      await click(btn(/^Translate/), "Translate");
      await until(async () => (await page.getByText(/of \d+ lines approved/).count()) > 1, "isiZulu draft ready", 240_000);
    } else { mark("isiZulu draft already exists (not approved)"); await page.waitForTimeout(3000); await page.mouse.wheel(0, 500); await page.waitForTimeout(3000); }
    await page.waitForTimeout(2500);
  },
  // 6b. Dub an approved track (the button only appears once every line is approved by a person).
  async dub() {
    await goto(`${proj()}/localise`, "Localise");
    await click(btn("Dub this scene"), "Dub this scene");
    await goto(`${proj()}/publish`, "Publish");
    await until(async () => (await page.getByText(/synthetic voice/i).count()) > 0, "Dubbed render ready", 300_000);
    await page.waitForTimeout(2500);
  },
  // 7. Protect.
  // Protect: the stream story is held for a co-host's voice-only consent (asked, not answered); Take 1 gets the team's own declaration.
  async protect() {
    await goto(`/app/p/${process.env.IZWI_HELD_PROJECT}/protect`, "Protect: held for consent"); await page.waitForTimeout(2500); await page.mouse.wheel(0, 500); await page.waitForTimeout(3000);
    await goto(`${proj()}/protect`, "Protect: Take 1");
    const decl = btn("Record my declaration"); if (await decl.count()) { await click(decl, "Record my declaration"); await page.waitForTimeout(3000); }
    await page.mouse.wheel(0, 400); await page.waitForTimeout(2500);
  },
  // 8. Spatial Canvas, live.
  async spatial() { await goto(`${proj()}/spatial`, "Spatial Canvas"); await page.waitForTimeout(3000); await move(1300, 500); await move(700, 600); await page.waitForTimeout(4000); },
  // 9. Theme switch.
  async theme() {
    await goto("/app/settings", "Settings");
    const sel = page.getByLabel("Theme"); await sel.scrollIntoViewIfNeeded();
    for (const t of (process.env.IZWI_THEMES || "kasi-neon,ndebele,golden-hour,approved").split(",")) { await click(sel, "Theme menu"); await sel.selectOption(t); mark(`Theme ${t}`); await page.waitForTimeout(1800); }
  },
  // 10. Publish: pre-check, render, download.
  async publish() {
    await goto(`${proj()}/publish`, "Publish");
    await click(btn(/^Render/), "Render vertical");
    await until(async () => (await page.getByRole("link", { name: /Download/ }).count()) + (await btn(/Download/).count()) > 0, "Render ready", 300_000);
    const check = btn(/Run policy pre-check/); if (await check.count()) { await click(check, "Policy pre-check"); await page.waitForTimeout(3000); }
    const dl = page.getByRole("link", { name: /Download/ });
    if (await dl.count()) { const [d] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }).catch(() => null), click(dl, "Download")]); if (d) { const f = path.join(outDir, d.suggestedFilename()); await d.saveAs(f); mark(`Saved ${path.basename(f)}`); } }
    await page.waitForTimeout(2000);
  },
  // 11. Setswana preset: a chip fills the agent input with a Setswana sentence (English gloss nearby). Partial: text, not speech recognition.
  async preset() {
    await goto(proj(), "Flat Studio");
    await page.getByPlaceholder(/Ask the agent/i).first().waitFor({ timeout: 20_000 }).catch(() => {});
    const chip = btn(/Setswana preset/); await chip.first().waitFor({ timeout: 20_000 }).catch(() => {});
    if (await chip.count()) { await click(chip, "Setswana preset chip"); }
    else { await typeIn(page.getByPlaceholder(/Ask the agent/i), "Rulaganya dibidio tsotlhe, sega dikarolo tse di botlhokwa, tsenya ditlhaloso, o bo o di fetolele mo dipuong tse dingwe.", "Type the Setswana preset"); }
    await page.waitForTimeout(4500);
    await click(btn("Send"), "Send the Setswana instruction");
    await until(async () => (await btn(/Apply edit/).count()) > 0, "Proposal card(s)", 180_000);
    await page.waitForTimeout(4000);
    if (process.env.IZWI_APPLY === "1") { await click(btn(/Apply edit/), "Apply edit (first proposal)"); await page.waitForTimeout(3000); }
  },
  // 12. Blur a region (preview): drag a rectangle over the video, make the preview, play it. Manual region, not face detection.
  async blur() {
    await goto(`${proj()}/protect`, "Protect");
    const head = page.getByText(/Blur a region \(preview\)/).first(); await head.scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(1500);
    const panel = page.locator("section, div, form").filter({ has: head }).filter({ has: page.locator("video") }).last();
    const vid = (await panel.locator("video").count()) ? panel.locator("video").first() : page.locator("video").first();
    const b = await vid.boundingBox(); if (!b) throw new Error("no video box in the blur panel");
    const [fx, fy, fw, fh] = (process.env.IZWI_BLUR_RECT || "0.55,0.15,0.3,0.45").split(",").map(Number);
    const x0 = b.x + b.width * fx, y0 = b.y + b.height * fy, x1 = b.x + b.width * (fx + fw), y1 = b.y + b.height * (fy + fh);
    await move(x0, y0); await page.waitForTimeout(300); await page.mouse.down();
    for (let i = 1; i <= 20; i++) { await page.mouse.move(x0 + (x1 - x0) * i / 20, y0 + (y1 - y0) * i / 20); await page.waitForTimeout(25); }
    await page.mouse.up(); mouse = { x: x1, y: y1 }; mark("Drag the region"); await page.waitForTimeout(1800);
    const n0 = await page.locator("video").count();
    await click(btn(/Make blur preview/), "Make blur preview");
    await until(async () => (await page.locator("video").count()) > n0 || (await page.getByText(/preview ready|Download.*blur/i).count()) > 0, "Preview ready", 240_000);
    const pv = page.locator("video").last(); await pv.scrollIntoViewIfNeeded().catch(() => {});
    await pv.evaluate((v) => { v.muted = true; return v.play(); }).catch(() => {}); mark("Preview playing"); await page.waitForTimeout(4500);
  },
  // 13. YouTube: connect (a person, off camera), confirm step, upload (a person's yes), link, stats.
  async youtube() {
    await goto(`${proj()}/publish`, "Publish");
    const connect = page.getByRole("link", { name: /Connect YouTube/ }).or(btn(/Connect YouTube/));
    if (process.env.IZWI_YT_CONNECTED !== "1") { if (await connect.count()) { await connect.first().scrollIntoViewIfNeeded().catch(() => {}); mark("Connect YouTube shown (not clicked; a person signs in off camera)"); } await page.waitForTimeout(4000); return; }
    const conn = page.getByText(/Connected:/).first(); await conn.waitFor({ timeout: 20_000 }).catch(() => {}); await conn.scrollIntoViewIfNeeded().catch(() => {}); mark("Connected channel shown"); await page.waitForTimeout(3500);
    await click(btn(/Upload to YouTube \(Unlisted\)/), "Upload to YouTube (Unlisted)"); await page.waitForTimeout(4500); mark("Confirm step: file, channel, Unlisted");
    if (process.env.IZWI_YT_CONFIRM === "1") {
      await click(btn(/Yes, upload/), "Yes, upload (a person's yes)");
      await until(async () => (await page.getByText(/youtu\.be\//).count()) > 0, "youtu.be link", 300_000);
      await page.getByText(/youtu\.be\//).first().scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(3000);
      const rf = btn(/Refresh/); if (await rf.count()) { await click(rf, "Refresh stats"); await page.waitForTimeout(4000); }
    } else await page.waitForTimeout(3000);
  },
  // 14. Policy pre-check: a checklist with YouTube policy links, not an automated review.
  async policy() {
    await goto(`${proj()}/publish`, "Publish");
    const yt = page.getByRole("checkbox", { name: /YouTube/ }); if (await yt.count()) await click(yt, "Tick YouTube");
    await click(btn(/Run policy pre-check/), "Run policy pre-check"); await page.waitForTimeout(3000);
    for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 260); await page.waitForTimeout(1600); }
    mark("Findings scrolled"); await page.waitForTimeout(1500);
  },
  // 15. Analytics: honest empty state or real data.
  async analytics() { await goto("/app/analytics", "Analytics"); await page.waitForTimeout(6000); await page.mouse.wheel(0, 400); await page.waitForTimeout(3000); },
};

try { await SEGMENTS[segment](); } catch (e) { mark("error: " + String(e.message ?? e).slice(0, 200)); await page.screenshot({ path: path.join(outDir, `${segment}-error.png`) }); }
const video = page.video();
await ctx.close(); await browser.close();
const raw = await video.path();
const final = path.join(outDir, `${segment}.webm`);
renameSync(raw, final);
writeFileSync(path.join(outDir, `${segment}.json`), JSON.stringify({ segment, project: state.project, marks }, null, 1));
writeFileSync(statePath, JSON.stringify(state, null, 1));
console.log("saved", final);
