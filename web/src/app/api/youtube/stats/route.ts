import { fail, route } from "@/server/http";
import { requireCtx } from "@/server/guard";
import { one } from "@/server/db";
import { youtubeEnabled } from "@/server/flags";
import { accessTokenFor, getVideoStats, parseVideoId } from "@/server/youtube";

export const runtime = "nodejs";

export const GET = route(async (req) => {
  if (!youtubeEnabled()) fail(404, "Not found.");
  const ctx = await requireCtx();
  const outputId = new URL(req.url).searchParams.get("outputId") ?? "";
  const o = await one<{ posted_platform: string | null; posted_url: string | null }>(
    `SELECT posted_platform, posted_url FROM output WHERE id = ? AND workspace_id = ?`, outputId, ctx.workspaceId,
  ) ?? fail(404, "Render not found.");
  const videoId = o.posted_platform === "youtube" ? parseVideoId(o.posted_url) : null;
  if (!videoId) fail(404, "This render was not posted to YouTube through IZWI.");
  const { token } = await accessTokenFor(ctx.workspaceId);
  return getVideoStats(token, videoId);
});
