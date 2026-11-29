// YouTube connect and upload: PKCE URL, Unlisted-only upload, sealed token storage, state check, consent gate, flag off.
// Google is never called; fetch is injected or the route refuses before it is reached.
import "./helpers/testdb";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { closeTestDb, openTestDb, seedWorkspace, TEST_DIR, type Db } from "./helpers/testdb";
import { call, sessionFor } from "./helpers/api";

const hoisted = vi.hoisted(() => ({ session: null as unknown }));
vi.mock("../src/server/auth", () => ({ auth: { api: { getSession: async () => hoisted.session } } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

let db: Db;
const yt = () => import("../src/server/youtube");

beforeAll(async () => {
  db = await openTestDb();
  await seedWorkspace(db, "org_yt", "usr_yt", "prj_yt");
  hoisted.session = sessionFor("usr_yt", "org_yt");
  process.env.YOUTUBE_CLIENT_ID = "client-id.example";
  process.env.YOUTUBE_CLIENT_SECRET = "client-secret";
  const now = Date.now();
  await db.run(`INSERT INTO clip (id, workspace_id, project_id, title, start_ms, end_ms, reason, origin, status, created_at, updated_at) VALUES ('clp_yt', 'org_yt', 'prj_yt', 'Clip one', 0, 5000, 'test', 'manual', 'kept', ?, ?)`, now, now);
});
afterAll(async () => { await closeTestDb(db); });
afterEach(() => { delete process.env.IZWI_FLAG_YOUTUBE; });

describe("auth URL", () => {
  it("asks for upload and read scopes, offline access, S256 PKCE and the state", async () => {
    const { buildAuthUrl, challengeFor } = await yt();
    const u = new URL(buildAuthUrl("st4te", challengeFor("verifier"), "http://localhost/api/youtube/callback", "cid"));
    expect(u.searchParams.get("scope")).toBe("https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly");
    expect(u.searchParams.get("code_challenge_method")).toBe("S256");
    expect(u.searchParams.get("code_challenge")).toBe(challengeFor("verifier"));
    expect(u.searchParams.get("state")).toBe("st4te");
    expect(u.searchParams.get("access_type")).toBe("offline");
    expect(u.searchParams.get("prompt")).toBe("consent");
  });
  it("only returns to in-app paths", async () => {
    const { safeReturnPath } = await yt();
    expect(safeReturnPath("/app/p/x/publish")).toBe("/app/p/x/publish");
    for (const bad of ["https://evil.test", "//evil.test", "/other", "/app/\\evil", null]) expect(safeReturnPath(bad as string)).toBeNull();
  });
});

describe("upload request", () => {
  it("is always Unlisted and flags synthetic media only when told", async () => {
    const { uploadVideo, uploadMetadata } = await yt();
    expect(uploadMetadata({ title: "t", description: "d", synthetic: true }).status).toEqual({ privacyStatus: "unlisted", selfDeclaredMadeForKids: false, containsSyntheticMedia: true });
    const file = path.join(TEST_DIR, "v.mp4");
    writeFileSync(file, Buffer.from("fake mp4"));
    const calls: { url: string; init?: RequestInit }[] = [];
    const f = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      if (init?.method === "POST") return new Response("{}", { status: 200, headers: { location: "https://upload.example/session" } });
      if (init?.body && typeof (init.body as { getReader?: unknown }).getReader === "function") { const r = (init.body as ReadableStream).getReader(); while (!(await r.read()).done) { /* drain */ } }
      return Response.json({ id: "abc123XYZ_-", status: { privacyStatus: "unlisted" } });
    });
    const out = await uploadVideo("tok", { filePath: file, title: "t", description: "d", synthetic: false }, f);
    expect(out).toEqual({ videoId: "abc123XYZ_-", privacyStatus: "unlisted" });
    const meta = JSON.parse(calls[0].init?.body as string) as { status: { privacyStatus: string; containsSyntheticMedia: boolean } };
    expect(meta.status.privacyStatus).toBe("unlisted");
    expect(meta.status.containsSyntheticMedia).toBe(false);
    expect(calls[0].url).toContain("uploadType=resumable&part=snippet,status");
    expect(calls[1].url).toBe("https://upload.example/session");
  });
  it("stores the refresh token sealed", async () => {
    const { saveConnection, connectionFor } = await yt();
    const { unseal } = await import("../src/server/crypto");
    await saveConnection("org_yt", "usr_yt", { id: "UC1", title: "Naledi Studio" }, "1//refresh-token-plain", "scopes");
    const row = await db.one<{ token_sealed: string }>(`SELECT token_sealed FROM platform_connection WHERE workspace_id = 'org_yt'`);
    expect(row!.token_sealed).not.toContain("refresh-token-plain");
    expect(unseal(row!.token_sealed)).toBe("1//refresh-token-plain");
    expect((await connectionFor("org_yt"))?.channel_title).toBe("Naledi Studio");
  });
});

describe("routes", () => {
  it("answer 404 when the flag is off", async () => {
    const connect = await import("../src/app/api/youtube/connect/route");
    const callback = await import("../src/app/api/youtube/callback/route");
    const upload = await import("../src/app/api/youtube/upload/route");
    const stats = await import("../src/app/api/youtube/stats/route");
    const root = await import("../src/app/api/youtube/route");
    expect((await call(connect.GET, "GET", "/api/youtube/connect")).status).toBe(404);
    expect((await call(callback.GET, "GET", "/api/youtube/callback?state=a&code=b")).status).toBe(404);
    expect((await call(upload.POST, "POST", "/api/youtube/upload", { json: { outputId: "x", confirm: true } })).status).toBe(404);
    expect((await call(stats.GET, "GET", "/api/youtube/stats?outputId=x")).status).toBe(404);
    expect((await call(root.DELETE, "DELETE", "/api/youtube")).status).toBe(404);
    const status = await call(root.GET, "GET", "/api/youtube");
    expect(status.status).toBe(200);
    expect(status.data).toMatchObject({ enabled: false, connected: false });
  });
  it("connect sets httpOnly cookies and redirects to Google", async () => {
    process.env.IZWI_FLAG_YOUTUBE = "1";
    const connect = await import("../src/app/api/youtube/connect/route");
    const res = await (connect.GET as unknown as (r: Request, c: unknown) => Promise<Response>)(new Request("http://localhost/api/youtube/connect?return=/app/p/x/publish"), { params: Promise.resolve({}) });
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("accounts.google.com");
    const cookies = res.headers.getSetCookie();
    expect(cookies).toHaveLength(3);
    for (const c of cookies) expect(c).toMatch(/HttpOnly; SameSite=Lax; Max-Age=600/);
  });
  it("callback rejects a state that does not match the cookie", async () => {
    process.env.IZWI_FLAG_YOUTUBE = "1";
    const callback = await import("../src/app/api/youtube/callback/route");
    const bad = await call(callback.GET, "GET", "/api/youtube/callback?state=wrong&code=c", { headers: { cookie: "izwi_yt_state=right; izwi_yt_pkce=v" } });
    expect(bad.status).toBe(400);
    const none = await call(callback.GET, "GET", "/api/youtube/callback?state=right&code=c");
    expect(none.status).toBe(400);
  });
  it("upload refuses without confirm, a client privacy field, a held render and a missing connection", async () => {
    process.env.IZWI_FLAG_YOUTUBE = "1";
    const upload = await import("../src/app/api/youtube/upload/route");
    const now = Date.now();
    const key = "org_yt/prj_yt/r.mp4";
    mkdirSync(path.dirname(path.join(TEST_DIR, key)), { recursive: true });
    writeFileSync(path.join(TEST_DIR, key), "x");
    await db.run(`INSERT INTO asset (id, workspace_id, project_id, kind, storage_key, filename, mime, bytes, created_at) VALUES ('ast_yt', 'org_yt', 'prj_yt', 'render', ?, 'r.mp4', 'video/mp4', 1, ?)`, key, now);
    await db.run(`INSERT INTO output (id, workspace_id, project_id, clip_id, preset, status, asset_id, created_by, created_at, updated_at) VALUES ('out_yt', 'org_yt', 'prj_yt', 'clp_yt', 'wide', 'ready', 'ast_yt', 'usr_yt', ?, ?)`, now, now);
    expect((await call(upload.POST, "POST", "/api/youtube/upload", { json: { outputId: "out_yt", confirm: false } })).status).toBe(400);
    expect((await call(upload.POST, "POST", "/api/youtube/upload", { json: { outputId: "out_yt", confirm: true, privacyStatus: "public" } })).status).toBe(400);
    // Held: a person in the recording has not answered, and no declaration exists.
    await db.run(`INSERT INTO person (id, workspace_id, project_id, name, role, whole_recording, created_at) VALUES ('per_yt', 'org_yt', 'prj_yt', 'Guest', 'guest', 1, ?)`, now);
    const held = await call(upload.POST, "POST", "/api/youtube/upload", { json: { outputId: "out_yt", confirm: true } });
    expect(held.status).toBe(409);
    expect(held.text).toMatch(/Held/);
    expect(held.text).toMatch(/Nothing was uploaded/);
    // Clear the gate; with no connection the upload is still refused.
    await db.run(`DELETE FROM person WHERE project_id = 'prj_yt'`);
    await db.run(`DELETE FROM platform_connection`);
    await db.run(`INSERT INTO declaration (id, workspace_id, project_id, user_id, statement, created_at) VALUES ('dec_yt', 'org_yt', 'prj_yt', 'usr_yt', 'x', ?)`, now);
    const noConn = await call(upload.POST, "POST", "/api/youtube/upload", { json: { outputId: "out_yt", confirm: true } });
    expect(noConn.status).toBe(409);
    expect(noConn.text).toMatch(/Connect a YouTube channel/);
  });
});
