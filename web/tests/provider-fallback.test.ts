import "./helpers/testdb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeTestDb, openTestDb, seedWorkspace, type Db } from "./helpers/testdb";
import { ProviderError, providerChain, withFallback, type ProviderRow } from "../src/server/providers";

let db: Db;
const add = (id: string, kind: string, url: string, roles: string[], ok = 1, at = 1) => db.run(
  `INSERT INTO provider (id, workspace_id, kind, label, base_url, model, roles, last_test_ok, created_by, created_at) VALUES (?, 'org_fb', ?, ?, ?, 'm', ?, ?, 'own_fb', ?)`,
  id, kind, id, url, JSON.stringify(roles), ok, at,
);

beforeAll(async () => {
  db = await openTestDb();
  await seedWorkspace(db, "org_fb", "own_fb", "prj_fb");
  await add("gemini", "gemini", "https://generativelanguage.googleapis.com/v1beta/openai", ["plan", "translate"], 1, 1);
  await add("other", "openai_compat", "https://llm.example.test/v1", ["plan"], 1, 2);
  await add("meta", "meta", "https://api.meta.ai/v1", ["plan", "translate"], 1, 3);
  await add("broken", "meta", "https://api.meta.ai/v1", ["plan"], 0, 4);
  await add("local", "ollama", "http://127.0.0.1:11434/v1", ["translate"], 1, 5);
});
afterAll(async () => { await closeTestDb(db); });

describe("model routing with Meta fallback", () => {
  it("puts the first ready provider first and Meta first among fallbacks, skipping untested ones", async () => {
    expect((await providerChain("org_fb", "plan")).map((p) => p.id)).toEqual(["gemini", "meta", "other"]);
  });

  it("honours a saved route and never falls back to a less private provider", async () => {
    await db.run(`INSERT INTO model_route (workspace_id, role, provider_id, model, updated_by, updated_at) VALUES ('org_fb', 'translate', 'local', 'llama3.1:8b', 'own_fb', 1)`);
    expect((await providerChain("org_fb", "translate")).map((p) => p.id)).toEqual(["local"]);
    await db.run(`UPDATE model_route SET provider_id = 'meta' WHERE workspace_id = 'org_fb' AND role = 'translate'`);
    // Meta (standard) may fall back to the private local model, not to Gemini (may log).
    expect((await providerChain("org_fb", "translate")).map((p) => p.id)).toEqual(["meta", "local"]);
  });

  it("uses the next provider when one fails and reports which failed", async () => {
    const chain = await providerChain("org_fb", "plan");
    const out = await withFallback(chain, async (p: ProviderRow) => { if (p.id === "gemini") throw new ProviderError("Gemini timed out.", true); return p.id; });
    expect(out).toMatchObject({ value: "meta", failed: ["gemini"] });
    await expect(withFallback(chain, async () => { throw new ProviderError("down"); })).rejects.toThrow("down");
    await expect(withFallback([], async () => 1)).rejects.toThrow(/No working provider/);
  });
});
