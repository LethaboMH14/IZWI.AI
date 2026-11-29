"use client";
// Protect: "Blur a region (preview)". A manual rectangle the creator draws, not face detection. Preview only: it never
// becomes a postable output and does not replace consent. Shown only when the server flag answers (GET returns 200).
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { media } from "@/lib/format";
import type { TabProps } from "./types";

type Rect = { x: number; y: number; w: number; h: number };
const MIN = 0.05;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const fix = (r: Rect): Rect => {
  const w = clamp(r.w, MIN, 1), h = clamp(r.h, MIN, 1);
  return { w, h, x: clamp(r.x, 0, 1 - w), y: clamp(r.y, 0, 1 - h) };
};
const pct = (n: number) => String(Math.round(n * 100));

export function RegionBlurPanel({ state }: Pick<TabProps, "state">) {
  const pid = state.project.id;
  const [on, setOn] = useState(false);
  const [rect, setRect] = useState<Rect>({ x: 0.3, y: 0.3, w: 0.3, h: 0.25 });
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => { api(`/api/projects/${pid}/blur-preview`).then(() => setOn(true)).catch(() => setOn(false)); }, [pid]);

  const src = state.proxy ?? state.source;
  if (!on || !state.source || !state.source.mime.startsWith("video/")) return null;

  const at01 = (e: React.PointerEvent) => {
    const b = box.current!.getBoundingClientRect();
    return { x: clamp((e.clientX - b.left) / b.width, 0, 1), y: clamp((e.clientY - b.top) / b.height, 0, 1) };
  };
  const down = (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = at01(e); setRect({ ...drag.current, w: MIN, h: MIN }); };
  const move = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const p = at01(e), s = drag.current;
    setRect(fix({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) }));
  };
  const up = () => { drag.current = null; };
  const num = (k: keyof Rect) => (e: React.ChangeEvent<HTMLInputElement>) => { const v = Number(e.target.value) / 100; if (Number.isFinite(v)) setRect(fix({ ...rect, [k]: v })); };

  const make = async () => {
    setBusy(true); setErr(null); setPreview(null);
    try {
      const r = await api<{ url: string }>(`/api/projects/${pid}/blur-preview`, { method: "POST", body: { rect, at } });
      setPreview(`${r.url}&_=${Date.now()}`);
    } catch (e) { setErr(e instanceof Error ? e.message : "Could not make the preview."); } finally { setBusy(false); }
  };

  return (
    <section className="st-card" aria-labelledby="pr-blur">
      <h2 id="pr-blur">Blur a region (preview)</h2>
      <p className="fine">Manual region, not face detection. A preview only: it does not replace consent, and held renders stay held.</p>
      <div ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} style={{ position: "relative", touchAction: "none", cursor: "crosshair", maxWidth: 560, background: "var(--ivory, var(--z-ivory-1))" }}>
        <video ref={video} src={media(src!.id)} muted preload="metadata" onLoadedMetadata={(e) => { e.currentTarget.currentTime = at; }} style={{ display: "block", width: "100%", pointerEvents: "none" }} aria-label="Source video frame" />
        <div aria-hidden style={{ position: "absolute", left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.w * 100}%`, height: `${rect.h * 100}%`, border: "2px solid var(--amber, var(--z-amber))", background: "rgba(233,162,27,0.18)", pointerEvents: "none" }} />
      </div>
      <p className="fine">Drag over the picture to choose the area, or type the numbers (percent of the frame).</p>
      <div className="st-row" style={{ flexWrap: "wrap", gap: 8 }}>
        {(["x", "y", "w", "h"] as const).map((k) => (
          <label key={k}>{{ x: "Left", y: "Top", w: "Width", h: "Height" }[k]} %{" "}
            <input type="number" min={0} max={100} step={1} value={pct(rect[k])} onChange={num(k)} style={{ width: 70 }} />
          </label>
        ))}
        <label>Time (seconds){" "}
          <input type="number" min={0} step={0.5} value={at} onChange={(e) => { const v = Math.max(0, Number(e.target.value) || 0); setAt(v); if (video.current) video.current.currentTime = v; }} style={{ width: 80 }} />
        </label>
      </div>
      <div className="st-row">
        <button type="button" className="btn btn-gold" disabled={busy} onClick={make}>{busy ? "Making preview" : "Make blur preview"}</button>
      </div>
      {err && <p role="alert" className="fine">{err}</p>}
      {preview && (
        <div>
          <video src={preview} controls autoPlay muted loop style={{ maxWidth: 560, width: "100%" }} aria-label="Blur preview" />
          <p className="fine">Preview only. Up to 4 seconds, 720p, no sound. It is not saved as an output and cannot be posted.</p>
        </div>
      )}
    </section>
  );
}
