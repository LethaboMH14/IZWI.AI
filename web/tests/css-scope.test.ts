// Next.js keeps a page's stylesheet loaded after client navigation, so two page stylesheets that define the same
// class leak into each other (the Stories board picked up Settings' 62rem cap and Publish's card padding).
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = (f: string) => readFileSync(path.join(__dirname, "..", "src", "app", f), "utf8");
const classes = (src: string) => new Set([...src.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/\.([a-z][a-z0-9-]*)/gi)].map((m) => m[1]));

describe("page stylesheets", () => {
  it("the Stories board shares no class names with Settings or the stage tabs", () => {
    const stories = [...classes(css("stories.css"))].filter((c) => c.startsWith("sb-"));
    expect(stories.length).toBeGreaterThan(10);
    for (const other of ["settings.css", "stages.css"]) {
      const theirs = classes(css(other));
      expect(stories.filter((c) => theirs.has(c)), other).toEqual([]);
    }
  });
  it("Home extras are scoped under the Stories board, so they cannot restyle the Publish templates", () => {
    const rules = css("stories.css").split("\n").filter((l) => /^\.st-template/.test(l.trim()));
    expect(rules).toEqual([]);
  });
});
