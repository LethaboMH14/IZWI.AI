// Creator-drawn region blur PREVIEW. A manual rectangle, not face detection. The preview is a short scaled-down file
// kept under the project's storage; it is never an asset or an output, so it cannot be posted, and it does not touch
// the consent gate. Off (404) unless IZWI_FLAG_REGION_BLUR=1.
import { existsSync } from "node:fs";
import { z } from "zod";
import { body, fail, route } from "@/server/http";
import { requireCtx, projectOf } from "@/server/guard";
import { newId, one } from "@/server/db";
import { regionBlurEnabled } from "@/server/flags";
import { makeRegionBlurPreview, normalizeBlurRect } from "@/server/render";
import { absPath, localCopy, storageKey, streamFile } from "@/server/storage";
import { ToolError } from "@/server/media";

export const runtime = "nodejs";
type P = { id: string };
const Make = z.object({
  rect: z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() }).strict(),
  at: z.number().min(0).max(86_400).default(0), // seconds into the source
  still: z.boolean().optional(),
}).strict();
const NAME = /^bp_[a-z0-9]{6,40}\.(mp4|jpg)$/;
function enabled() { if (!regionBlurEnabled()) fail(404, "Not found."); }

export const POST = route<P>(async (req, { id }) => {
  enabled(); const ctx = await requireCtx(); const project = await projectOf(ctx, id); const b = await body(req, Make);
  const rect = normalizeBlurRect(b.rect) ?? fail(400, "Draw a blur rectangle at least 5% wide and tall, inside the picture.");
  const src = await one<{ storage_key: string; mime: string }>(`SELECT storage_key, mime FROM asset WHERE project_id = ? AND workspace_id = ? AND kind = 'source' ORDER BY created_at DESC LIMIT 1`, project.id, ctx.workspaceId) ?? fail(404, "This project has no source media.");
  if (!src.mime.startsWith("video/")) fail(400, "Blur preview needs a video source.");
  const name = `${newId("bp").replace(/[^a-z0-9_]/gi, "").toLowerCase()}.${b.still ? "jpg" : "mp4"}`;
  const key = storageKey(ctx.workspaceId, project.id, `blur-preview/${name}`);
  try {
    await makeRegionBlurPreview({ src: await localCopy(src.storage_key), out: absPath(key), rect, atSec: b.at, still: b.still, signal: req.signal });
  } catch (e) { if (e instanceof ToolError) fail(422, e.message); throw e; }
  return { name, url: `/api/projects/${project.id}/blur-preview?f=${name}`, rect, at: b.at, kind: b.still ? "image" : "video", note: "Preview only. It is not a postable output and does not replace consent." };
});

export const GET = route<P>(async (req, { id }) => {
  enabled(); const ctx = await requireCtx(); const project = await projectOf(ctx, id);
  const f = new URL(req.url).searchParams.get("f");
  if (f === null) return { enabled: true }; // lets the Protect tab discover the flag without a prop
  if (!NAME.test(f)) fail(404, "Not found.");
  const file = absPath(storageKey(ctx.workspaceId, project.id, `blur-preview/${f}`));
  if (!existsSync(file)) fail(404, "That preview has expired or was never made.");
  return streamFile(req, file, f.endsWith(".jpg") ? "image/jpeg" : "video/mp4", { cache: "no-store" });
});
