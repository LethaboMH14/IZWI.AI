import { fail, route } from "@/server/http";
import { requireCtx, requireRole } from "@/server/guard";
import { run } from "@/server/db";
import { youtubeEnabled } from "@/server/flags";
import { audit } from "@/server/audit";
import { connectionFor } from "@/server/youtube";

export const runtime = "nodejs";

export const GET = route(async () => {
  if (!youtubeEnabled()) return { enabled: false, connected: false, channelTitle: null };
  const ctx = await requireCtx();
  const c = await connectionFor(ctx.workspaceId);
  return { enabled: true, connected: !!c, channelTitle: c?.channel_title ?? null, canManage: ctx.role === "owner" || ctx.role === "admin" };
});

export const DELETE = route(async () => {
  if (!youtubeEnabled()) fail(404, "Not found.");
  const ctx = await requireCtx();
  requireRole(ctx, ["owner", "admin"]);
  await run(`DELETE FROM platform_connection WHERE workspace_id = ? AND platform = 'youtube'`, ctx.workspaceId);
  await audit({ workspaceId: ctx.workspaceId, userId: ctx.userId, actor: "user", action: "youtube.disconnected" });
  return { ok: true };
});
