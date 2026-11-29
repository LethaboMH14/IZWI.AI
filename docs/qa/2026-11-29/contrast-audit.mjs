// Contrast audit that measures what is actually painted behind each piece of text.
// For every visible text element: read its colour from CSS, then hide all text on the page, screenshot the viewport,
// and sample the pixels under the element's box. The worst 10% of samples is the background it is judged against,
// so text on gradients, photos and translucent panels is measured instead of skipped.
// Usage: node contrast.mjs <out.json> <width> <routes.json>
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire("C:/Users/Dell Latitude/Documents/Nemisa-Izwi AI/IZWI.AI-combined/web/package.json");
const { chromium } = require("playwright");
const [outFile, width, routesFile] = process.argv.slice(2);
const BASE = process.env.IZWI_URL || "http://127.0.0.1:4341";
const login = readFileSync(process.env.IZWI_LOGIN, "utf8");
const email = login.match(/Email:\s*(\S+)/)[1];
const password = login.match(/Password:\s*(\S+)/)[1];
const routes = JSON.parse(readFileSync(routesFile, "utf8"));
const W = Number(width), H = W < 600 ? 812 : 900;
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: W < 600, hasTouch: W < 600, reducedMotion: "reduce" });
const page = await ctx.newPage();
await page.request.post(BASE + "/api/auth/sign-in/email", { data: { email, password }, headers: { origin: BASE } });
const results = [];
for (const r of routes) {
  await page.goto(BASE + r.path, { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(r.wait ?? 1200);
  await page.addStyleTag({ content: "html,*{scroll-behavior:auto!important;animation-duration:0s!important;animation-delay:0s!important;transition:none!important}" }).catch(() => {});
  if (r.js) await page.evaluate(r.js).catch(() => {});
  // Find scrollers so content below the fold is measured too.
  const steps = await page.evaluate((h) => {
    const sc = [...document.querySelectorAll("*")].filter((e) => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.clientHeight > 200);
    const main = sc.sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)[0];
    window.__scroller = main || document.scrollingElement;
    const total = (main || document.scrollingElement).scrollHeight;
    return Math.min(8, Math.ceil(total / (h * 0.8)));
  }, H);
  const seen = new Set();
  let measured = 0, failures = [];
  for (let step = 0; step < steps; step++) {
    await page.evaluate(([s, h]) => { window.__scroller.scrollTop = s * h * 0.8; window.scrollTo(0, s * h * 0.8); }, [step, H]);
    await page.waitForTimeout(600);
    const items = await page.evaluate(() => {
      const out = [];
      const all = [...document.querySelectorAll("body *")];
      all.forEach((el, i) => {
        if (el.closest("svg, canvas, video, [aria-hidden='true']")) return;
        const direct = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(" ");
        if (!direct) return;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) < 0.1) return;
        // Use the text's own box, not the element's padding box.
        const range = document.createRange();
        const tn = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
        range.selectNodeContents(tn);
        const b = range.getBoundingClientRect();
        if (b.width < 2 || b.height < 2 || b.bottom <= 0 || b.top >= innerHeight || b.right <= 0 || b.left >= innerWidth) return;
        if (b.top < 0 || b.bottom > innerHeight) return; // measured on another step
        // Clipped by an ancestor? skip.
        let a = el, clipped = false;
        while (a && a !== document.body) { const s = getComputedStyle(a); if (/hidden|clip|auto|scroll/.test(s.overflow)) { const ab = a.getBoundingClientRect(); if (b.top < ab.top || b.bottom > ab.bottom + 1 || b.left < ab.left - 1 || b.right > ab.right + 1) { clipped = true; break; } } a = a.parentElement; }
        if (clipped) return;
        let op = 1; for (let p = el; p; p = p.parentElement) op *= Number(getComputedStyle(p).opacity);
        out.push({ i, text: direct.slice(0, 50), tag: el.tagName, cls: String(el.className).slice(0, 60), color: cs.color, size: parseFloat(cs.fontSize), weight: parseInt(cs.fontWeight, 10), opacity: op, disabled: !!el.closest(":disabled,[aria-disabled='true']"), box: [b.left, b.top, b.width, b.height].map(Math.round) });
      });
      return out;
    });
    const fresh = items.filter((x) => !seen.has(x.i + "|" + x.text));
    if (!fresh.length) continue;
    // Hide all text, keep layout, then screenshot the painted background.
    await page.addStyleTag({ content: "*{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important;text-decoration-color:transparent!important} *::placeholder{color:transparent!important}", }).then((h) => page.evaluate((el) => el.id = "__hide", h));
    await page.waitForTimeout(80);
    const shot = (await page.screenshot({ type: "png" })).toString("base64");
    await page.evaluate(() => document.getElementById("__hide")?.remove());
    const verdicts = await page.evaluate(async ([png, list]) => {
      const img = new Image(); img.src = "data:image/png;base64," + png; await img.decode();
      const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d"); g.drawImage(img, 0, 0);
      const lum = (r, gg, b) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b); };
      return list.map((x) => {
        const m = x.color.match(/rgba?\(([^)]+)\)/); const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);
        const a = (p.length > 3 ? p[3] : 1) * x.opacity;
        const [L, T, Wd, Hd] = x.box; const d = g.getImageData(Math.max(0, L), Math.max(0, T), Math.max(1, Math.min(Wd, c.width - L)), Math.max(1, Math.min(Hd, c.height - T))).data;
        const ratios = [];
        const stride = Math.max(1, Math.floor(d.length / 4 / 400));
        for (let k = 0; k < d.length / 4; k += stride) {
          const br = d[k * 4], bg = d[k * 4 + 1], bb = d[k * 4 + 2];
          const fr = p[0] * a + br * (1 - a), fg = p[1] * a + bg * (1 - a), fb = p[2] * a + bb * (1 - a);
          const l1 = lum(fr, fg, fb), l2 = lum(br, bg, bb);
          ratios.push((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05));
        }
        ratios.sort((u, v) => u - v);
        const worst = ratios[Math.floor(ratios.length * 0.1)] ?? 21;
        const large = x.size >= 24 || (x.size >= 18.66 && x.weight >= 700);
        return { ...x, ratio: Math.round(worst * 100) / 100, min: large ? 3 : 4.5 };
      });
    }, [shot, fresh]);
    for (const v of verdicts) { seen.add(v.i + "|" + v.text); measured++; if (v.ratio < v.min && !v.disabled) failures.push(v); }
  }
  results.push({ route: r.name, path: r.path, width: W, measured, failures });
  console.log(`${r.name} @${W}: measured ${measured}, failing ${failures.length}`);
  for (const f of failures.slice(0, 12)) console.log(`   ${f.ratio} < ${f.min}  ${f.tag}.${f.cls.split(" ")[0]} "${f.text}" ${f.color}`);
}
writeFileSync(outFile, JSON.stringify(results, null, 2));
await browser.close();
