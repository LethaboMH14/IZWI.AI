// Capture: node cap.mjs <outDir> <width> <spec.json>
// spec: [{ path, name, full?, wait?, js?, selector? }]. Signs in from the local login file; never prints it.
import { readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire("C:/Users/Dell Latitude/Documents/Nemisa-Izwi AI/IZWI.AI-combined/web/package.json");
const { chromium } = require("playwright");
const [outDir, width, specFile] = process.argv.slice(2);
const BASE = process.env.IZWI_URL || "http://127.0.0.1:4340";
const login = readFileSync(process.env.IZWI_LOGIN, "utf8");
const email = login.match(/Email:\s*(\S+)/)[1];
const password = login.match(/Password:\s*(\S+)/)[1];
const spec = JSON.parse(readFileSync(specFile, "utf8"));
const W = Number(width);
const H = W < 600 ? 812 : 900;
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: W < 600, hasTouch: W < 600 });
const page = await ctx.newPage();
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
page.on("pageerror", (e) => errors.push("pageerror: " + String(e).slice(0, 300)));
const res = await page.request.post(BASE + "/api/auth/sign-in/email", { data: { email, password }, headers: { origin: BASE } });
if (!res.ok()) { console.log("sign-in failed", res.status()); process.exit(1); }
mkdirSync(outDir, { recursive: true });
for (const s of spec) {
  errors.length = 0;
  const r = await page.goto(BASE + s.path, { waitUntil: "networkidle", timeout: 60000 }).catch((e) => ({ status: () => "ERR " + e.message.slice(0, 80) }));
  await page.waitForTimeout(s.wait ?? 1500);
  let out = null;
  if (s.js) out = await page.evaluate(s.js).catch((e) => "js error: " + e.message.slice(0, 200));
  if (s.wait2) await page.waitForTimeout(s.wait2);
  const file = path.join(outDir, `${s.name}-${W}.png`);
  if (s.selector) {
    const el = page.locator(s.selector).first();
    await el.scrollIntoViewIfNeeded().catch(() => {});
    await el.screenshot({ path: file }).catch(async () => page.screenshot({ path: file }));
  } else await page.screenshot({ path: file, fullPage: !!s.full });
  const sx = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  console.log(JSON.stringify({ name: s.name, status: r?.status?.(), overflowX: sx, out, errors: [...errors] }));
}
await browser.close();
