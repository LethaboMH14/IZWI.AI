import { z } from "zod";
import { body, fail, route } from "@/server/http";
import { requireCtx, requireRole } from "@/server/guard";
import { one, run, now } from "@/server/db";
import { youtubeEnabled } from "@/server/flags";
import { audit } from "@/server/audit";
import { gateFor, gateReason } from "@/server/rights";
import { localCopy, readText } from "@/server/storage";
import { accessTokenFor, SYNTHETIC_NOTE, uploadVideo } from "@/server/youtube";

export const runtime = "nodejs";
export const maxDuration = 300;
// No privacy field exists on purpose: .strict() refuses one, and the upload is always Unlisted.
const Input = z.object({ outputId: z.string().min(1), confirm: z.boolean() }).strict();

async function syntheticVoiceUsed(storageKey: string) {
  try {
    const raw = await readText(`${storageKey}.provenance.json`);
    const sv = (JSON.parse(raw ?? "{}") as { envelope?: { ai_use?: { synthetic_voice?: string } } }).envelope?.ai_use?.synthetic_voice;
    return typeof sv === "string" && sv.length > 0;
  } catch {
    return false;
  }
}

type Row = { id: string; project_id: string; status: string; posted_at: number | null; start_ms: number | null; end_ms: number | null; clip_title: string | null; project_title: string; storage_key: string | null; filename: string | null; mime: string | null };

export const POST = route(async (req) => {
  if (!youtubeEnabled()) fail(404, "Not found.");
  const ctx = await requireCtx();
  requireRole(ctx, ["owner", "admin"]);
  const input = await body(req, Input);
  if (input.confirm !== true) fail(400, "Confirm the upload first.");
  const o = await one<Row>(
    `SELECT o.id, o.project_id, o.status, o.posted_at, c.start_ms, c.end_ms, c.title AS clip_title, p.title AS project_title, a.storage_key, a.filename, a.mime
       FROM output o JOIN project p ON p.id = o.project_id LEFT JOIN clip c ON c.id = o.clip_id LEFT JOIN asset a ON a.id = o.asset_id
      WHERE o.id = ? AND o.workspace_id = ?`, input.outputId, ctx.workspaceId,
  ) ?? fail(404, "Render not found.");
  if (o.status !== "ready" || !o.storage_key) fail(409, "Only a finished render can be uploaded.");
  if (o.posted_at) fail(409, "This render is already marked as posted.");
  const gate = await gateFor(o.project_id, o.start_ms ?? 0, o.end_ms ?? Number.MAX_SAFE_INTEGER);
  if (!gate.ok) fail(409, `Held: ${gateReason(gate)} Nothing was uploaded.`);
  const { token } = await accessTokenFor(ctx.workspaceId);
  const synthetic = await syntheticVoiceUsed(o.storage_key);
  const title = (o.clip_title || o.project_title || o.filename || "Untitled").trim();
  const description = ["Made with IZWI AI", ...(synthetic ? [SYNTHETIC_NOTE] : [])].join("\n\n");
  const { videoId, privacyStatus } = await uploadVideo(token, { filePath: await localCopy(o.storage_key), title, description, synthetic, mime: o.mime ?? "video/mp4" });
  const url = `https://youtu.be/${videoId}`;
  await run(`UPDATE output SET posted_platform = 'youtube', posted_url = ?, posted_at = ?, updated_at = ? WHERE id = ?`, url, now(), now(), o.id);
  await audit({ workspaceId: ctx.workspaceId, userId: ctx.userId, actor: "user", action: "output.posted", target: o.id, meta: { platform: "youtube", url, privacy: "unlisted", synthetic } });
  return { videoId, url, privacyStatus };
});
