import { fail, route } from "@/server/http";
import { requireCtx, requireRole } from "@/server/guard";
import { youtubeEnabled } from "@/server/flags";
import { audit } from "@/server/audit";
import { exchangeCode, getChannel, safeEqual, safeReturnPath, saveConnection, YT_RETURN_COOKIE, YT_STATE_COOKIE, YT_VERIFIER_COOKIE } from "@/server/youtube";

export const runtime = "nodejs";

function readCookie(req: Request, name: string) {
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) {
      try { return decodeURIComponent(part.slice(i + 1).trim()); } catch { return ""; }
    }
  }
  return "";
}

export const GET = route(async (req) => {
  if (!youtubeEnabled()) fail(404, "Not found.");
  const ctx = await requireCtx();
  requireRole(ctx, ["owner", "admin"]);
  const url = new URL(req.url);
  const secure = url.protocol === "https:";
  const clear = new Headers({ "cache-control": "no-store" });
  for (const n of [YT_STATE_COOKIE, YT_VERIFIER_COOKIE, YT_RETURN_COOKIE]) {
    clear.append("set-cookie", `${n}=; Path=/api/youtube; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`);
  }
  const stateCookie = readCookie(req, YT_STATE_COOKIE);
  const verifier = readCookie(req, YT_VERIFIER_COOKIE);
  const state = url.searchParams.get("state") ?? "";
  if (!stateCookie || !verifier || !state || !safeEqual(stateCookie, state)) fail(400, "The YouTube sign-in could not be verified. Start again from Publish.");
  const back = safeReturnPath(readCookie(req, YT_RETURN_COOKIE)) ?? "/app";
  const done = (suffix: string) => {
    clear.set("location", `${back}${back.includes("?") ? "&" : "?"}${suffix}`);
    return new Response(null, { status: 302, headers: clear });
  };
  const code = url.searchParams.get("code");
  if (url.searchParams.get("error") || !code) return done("youtube=denied");
  const tokens = await exchangeCode(code, verifier, `${url.origin}/api/youtube/callback`);
  if (!tokens.refresh_token) fail(502, "Google did not return offline access. Remove IZWI from your Google account permissions and connect again.");
  const channel = await getChannel(tokens.access_token);
  await saveConnection(ctx.workspaceId, ctx.userId, channel, tokens.refresh_token, tokens.scope ?? "");
  await audit({ workspaceId: ctx.workspaceId, userId: ctx.userId, actor: "user", action: "youtube.connected", target: channel.id });
  return done("youtube=connected");
});
