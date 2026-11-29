import "./helpers/testdb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeTestDb, openTestDb, seedWorkspace, type Db } from "./helpers/testdb";
import { purgeOldAssistantMessages } from "../src/server/assistant-store";

const DAY = 24 * 60 * 60 * 1000;
let db: Db;

beforeAll(async () => {
  db = await openTestDb();
  await seedWorkspace(db, "org_as", "own_as", "prj_as");
  await db.run(`INSERT INTO assistant_thread (id, workspace_id, project_id, created_by, created_at) VALUES ('thr_as', 'org_as', 'prj_as', 'own_as', 0)`);
});
afterAll(async () => { await closeTestDb(db); });

const message = (id: string, age: number) => db.run(
  `INSERT INTO assistant_message (id, thread_id, workspace_id, project_id, role, text, created_at) VALUES (?, 'thr_as', 'org_as', 'prj_as', 'user', 'Trim the opening', ?)`,
  id, Date.now() - age,
);

describe("assistant message retention", () => {
  it("removes messages older than 30 days and keeps newer ones", async () => {
    await message("msg_old", 31 * DAY);
    await message("msg_edge", 29 * DAY);
    await message("msg_new", 60 * 1000);
    expect(await purgeOldAssistantMessages()).toBe(1);
    const left = (await db.all<{ id: string }>(`SELECT id FROM assistant_message ORDER BY id`)).map((r) => r.id);
    expect(left).toEqual(["msg_edge", "msg_new"]);
  });

  it("is safe to run again when nothing is due", async () => {
    expect(await purgeOldAssistantMessages()).toBe(0);
  });

  it("goes with its project: deleting the project removes its thread and messages", async () => {
    await db.run(`DELETE FROM project WHERE id = 'prj_as'`);
    expect((await db.all(`SELECT id FROM assistant_message`)).length).toBe(0);
    expect((await db.all(`SELECT id FROM assistant_thread`)).length).toBe(0);
  });
});
