// YouTube connect and upload (behind IZWI_FLAG_YOUTUBE). Google OAuth with PKCE, a resumable upload that is always
// Unlisted, and real statistics read back from YouTube. The refresh token is stored sealed and never leaves the server.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createReadStream, statSync } from "node:fs";
import { Readable } from "node:stream";
import { one, run, newId, now } from "./db";
import { seal, unseal } from "./crypto";
import { fail } from "./http";

export const YT_SCOPES = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly";
export const YT_STATE_COOKIE = "izwi_yt_state";
export const YT_VERIFIER_COOKIE = "izwi_yt_pkce";
export const YT_RETURN_COOKIE = "izwi_yt_return";
export const SYNTHETIC_NOTE = "This video uses a synthetic voice (dubbed with AI). It is not the speaker's own voice.";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export function clientCreds() {
  const id = process.env.YOUTUBE_CLIENT_ID;
  const secret = process.env.YOUTUBE_CLIENT_SECRET;
  if (!id || !secret) fail(503, "YouTube is switched on but YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET are not set on the server.");
  return { id, secret };
}

export const randomUrlToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const challengeFor = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Only an in-app path may be returned to. Anything else (another site, protocol-relative, backslash tricks) is dropped. */
export function safeReturnPath(p: string | null | undefined): string | null {
  if (!p || !p.startsWith("/app/") || p.startsWith("//") || p.includes("\\") || /[\r\n]/.test(p)) return null;
  return p.slice(0, 300);
}

export function buildAuthUrl(state: string, codeChallenge: string, redirectUri: string, clientId = process.env.YOUTUBE_CLIENT_ID ?? "") {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.searchParams.set("client_id", clientId);
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", YT_SCOPES);
  u.searchParams.set("access_type", "offline");
  u.searchParams.set("prompt", "consent");
  u.searchParams.set("state", state);
  u.searchParams.set("code_challenge", codeChallenge);
  u.searchParams.set("code_challenge_method", "S256");
  return u.toString();
}

async function tokenCall(params: Record<string, string>, f: FetchLike) {
  const { id, secret } = clientCreds();
  const res = await f("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: id, client_secret: secret, ...params }).toString(),
  });
  const data = (await res.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; scope?: string; error?: string };
  if (!res.ok || !data.access_token) fail(502, `Google did not accept the sign-in (${data.error ?? res.status}).`);
  return data as { access_token: string; refresh_token?: string; scope?: string };
}

export const exchangeCode = (code: string, verifier: string, redirectUri: string, f: FetchLike = fetch) =>
  tokenCall({ grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: redirectUri }, f);

export async function refreshAccessToken(refreshToken: string, f: FetchLike = fetch) {
  return (await tokenCall({ grant_type: "refresh_token", refresh_token: refreshToken }, f)).access_token;
}

export async function getChannel(accessToken: string, f: FetchLike = fetch) {
  const res = await f("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { authorization: `Bearer ${accessToken}` } });
  const data = (await res.json().catch(() => ({}))) as { items?: { id: string; snippet?: { title?: string } }[] };
  if (!res.ok) fail(502, `YouTube would not list your channel (${res.status}).`);
  const c = data.items?.[0];
  if (!c) fail(409, "This Google account has no YouTube channel. Create one on YouTube, then connect again.");
  return { id: c.id, title: c.snippet?.title ?? "Your channel" };
}

/** The body of the videos.insert call. privacyStatus is fixed here; nothing from a client can change it. */
export function uploadMetadata(o: { title: string; description: string; synthetic: boolean }) {
  return {
    snippet: { title: o.title.slice(0, 100) || "Untitled", description: o.description.slice(0, 4900) },
    status: { privacyStatus: "unlisted" as const, selfDeclaredMadeForKids: false, containsSyntheticMedia: o.synthetic },
  };
}

export async function uploadVideo(
  accessToken: string,
  o: { filePath: string; title: string; description: string; synthetic: boolean; mime?: string },
  f: FetchLike = fetch,
) {
  const size = statSync(o.filePath).size;
  const mime = o.mime ?? "video/mp4";
  const start = await f("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: {
      authorization: `Bearer ${accessToken}`,
      "content-type": "application/json; charset=UTF-8",
      "x-upload-content-length": String(size),
      "x-upload-content-type": mime,
    },
    body: JSON.stringify(uploadMetadata(o)),
  });
  if (!start.ok) fail(502, `YouTube refused to start the upload (${start.status}).`);
  const location = start.headers.get("location");
  if (!location) fail(502, "YouTube did not return an upload address.");
  const put = await f(location, {
    method: "PUT",
    headers: { "content-type": mime, "content-length": String(size) },
    body: Readable.toWeb(createReadStream(o.filePath)) as unknown as BodyInit,
    // Node's fetch needs this to stream a request body.
    ...({ duplex: "half" } as object),
  });
  const data = (await put.json().catch(() => ({}))) as { id?: string; status?: { privacyStatus?: string } };
  if (!put.ok || !data.id) fail(502, `YouTube did not accept the video (${put.status}).`);
  return { videoId: data.id, privacyStatus: data.status?.privacyStatus ?? "unlisted" };
}

export function parseVideoId(url: string | null | undefined): string | null {
  const m = /^https:\/\/youtu\.be\/([\w-]{6,20})$/.exec(url ?? "");
  return m ? m[1] : null;
}

export async function getVideoStats(accessToken: string, videoId: string, f: FetchLike = fetch) {
  const res = await f(`https://www.googleapis.com/youtube/v3/videos?part=statistics,status&id=${encodeURIComponent(videoId)}`, { headers: { authorization: `Bearer ${accessToken}` } });
  const data = (await res.json().catch(() => ({}))) as { items?: { statistics?: Record<string, string>; status?: { privacyStatus?: string } }[] };
  if (!res.ok) fail(502, `YouTube would not return statistics (${res.status}).`);
  const v = data.items?.[0];
  if (!v) fail(404, "YouTube has no such video. It may have been deleted.");
  const n = (x: string | undefined) => (x === undefined ? null : Number(x));
  return { viewCount: n(v.statistics?.viewCount), likeCount: n(v.statistics?.likeCount), commentCount: n(v.statistics?.commentCount), privacyStatus: v.status?.privacyStatus ?? null, fetchedAt: now() };
}

// ---- connection storage ----

export type Connection = { id: string; channel_id: string | null; channel_title: string | null; token_sealed: string };

export const connectionFor = (workspaceId: string) =>
  one<Connection>(`SELECT id, channel_id, channel_title, token_sealed FROM platform_connection WHERE workspace_id = ? AND platform = 'youtube'`, workspaceId);

export async function saveConnection(workspaceId: string, userId: string, channel: { id: string; title: string }, refreshToken: string, scope: string) {
  await run(
    `INSERT INTO platform_connection (id, workspace_id, platform, channel_id, channel_title, scope, token_sealed, created_by, created_at, updated_at)
     VALUES (?, ?, 'youtube', ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (workspace_id, platform) DO UPDATE SET channel_id = excluded.channel_id, channel_title = excluded.channel_title, scope = excluded.scope,
       token_sealed = excluded.token_sealed, created_by = excluded.created_by, updated_at = excluded.updated_at`,
    newId("pcn"), workspaceId, channel.id, channel.title, scope, seal(refreshToken), userId, now(), now(),
  );
}

export async function accessTokenFor(workspaceId: string, f: FetchLike = fetch) {
  const c = await connectionFor(workspaceId);
  if (!c) fail(409, "Connect a YouTube channel first.");
  return { conn: c, token: await refreshAccessToken(unseal(c.token_sealed), f) };
}
