import { describe, expect, it } from "vitest";
import { canSendAgentMessage } from "./send-eligibility";

const ready = [{ id: "local", label: "Local", model: "qwen", privacy: "private", kind: "ollama", ready: true }];
const base = { enabled: true, loading: false, running: false, providerId: "local", providers: ready, text: "Find a highlight" };

describe("agent send eligibility", () => {
  it("allows a non-empty request for the selected ready provider", () => {
    expect(canSendAgentMessage(base)).toBe(true);
  });

  it.each([
    ["disabled feature", { enabled: false }],
    ["loading panel", { loading: true }],
    ["active response", { running: true }],
    ["empty request", { text: "  " }],
    ["unknown provider", { providerId: "missing" }],
    ["unready provider", { providers: [{ ...ready[0], ready: false }] }],
  ])("blocks sends for %s", (_name, override) => {
    expect(canSendAgentMessage({ ...base, ...override })).toBe(false);
  });
});
