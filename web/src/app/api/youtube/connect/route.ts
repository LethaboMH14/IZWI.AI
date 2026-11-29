import { fail, route } from "@/server/http";
import { requireCtx, requireRole } from "@/server/guard";
import { youtubeEnabled } from "@/server/flags";
import { buildAuthUrl, challengeFor, clientCreds, randomUrlToken, safeReturnPath, YT_RETURN_COOKIE, YT_STATE_COOKIE, YT_VERIFIER_COOKIE } from "@/server/youtube";

export const runtime = "nodejs";

const cookie = (name: string, value: string, secure: boolean, maxAge: number) =>
  `${name}=${encodeURIComponent(value)}; Path=/api/youtube; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;

export const GET = route(async (req) => {
  if (!youtubeEnabled()) fail(404, "Not found.");
  const ctx = await requireCtx();
  requireRole(ctx, ["owner", "admin"]);
  const { id } = clientCreds();
  const url = new URL(req.url);
  const secure = url.protocol === "https:";
  const state = randomUrlToken(24);
  const verifier = randomUrlToken(48);
  const redirect = buildAuthUrl(state, challengeFor(verifier), `${url.origin}/api/youtube/callback`, id);
  const headers = new Headers({ location: redirect, "cache-control": "no-store" });
  headers.append("set-cookie", cookie(YT_STATE_COOKIE, state, secure, 600));
  headers.append("set-cookie", cookie(YT_VERIFIER_COOKIE, verifier, secure, 600));
  const ret = safeReturnPath(url.searchParams.get("return"));
  if (ret) headers.append("set-cookie", cookie(YT_RETURN_COOKIE, ret, secure, 600));
  return new Response(null, { status: 302, headers });
});
