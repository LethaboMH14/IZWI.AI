import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import { LICENSING_METRICS_SQL } from "./summary";

const db = new Database(":memory:");
db.exec(`CREATE TABLE listing (id TEXT PRIMARY KEY, workspace_id TEXT, enabled INTEGER);
         CREATE TABLE enquiry (id TEXT PRIMARY KEY, workspace_id TEXT, listing_id TEXT, status TEXT);
         INSERT INTO listing VALUES ('a-live','a',1), ('a-off','a',0), ('b-live','b',1);
         INSERT INTO enquiry VALUES ('a-new','a','a-live','new'), ('a-done','a','a-off','replied'), ('b-new','b','b-live','new');`);
afterEach(() => db.exec("DELETE FROM enquiry; DELETE FROM listing;"));

describe("workspace licensing metrics query", () => {
  it("counts only listings and enquiries belonging to the active workspace", () => {
    const forA = db.prepare(LICENSING_METRICS_SQL).get("a", "a", "a", "a", "a");
    const forB = db.prepare(LICENSING_METRICS_SQL).get("b", "b", "b", "b", "b");
    expect(forA).toEqual({ listings: 2, openListings: 1, enquiries: 2, newEnquiries: 1 });
    expect(forB).toEqual({ listings: 1, openListings: 1, enquiries: 1, newEnquiries: 1 });
  });
});
