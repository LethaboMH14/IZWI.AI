import type { Connector } from "@/lib/platform";

export type System = { worker: { online: boolean; seenAgoMs: number | null; info: { tools?: { ffmpeg?: string | null; whisper?: string | null } } | null }; files: { whisper: boolean; whisperModel: boolean; captionFont: boolean }; queue: Record<string, number> };
export type Provider = { id: string; kind: "openai_compat" | "madlad_endpoint" | "asr_endpoint"; label: string; lastTestOk: boolean | null };
export type Verdict = { cls: string; text: string; why?: string };

const stateClass = { "in use": "s-done", next: "s-draft", planned: "s-planned", "check licence": "s-blocked" } as const;
const stateText = { "in use": "In use", next: "Build next", planned: "Planned", "check licence": "Read licence first" } as const;

export function judge(c: Connector, sys: System | undefined, providers: Provider[] | undefined): Verdict {
  const base: Verdict = c.hosted ? { cls: "s-planned", text: "Planned (hosted mode)", why: "Not needed on this computer." } : { cls: stateClass[c.state], text: stateText[c.state] };
  switch (c.wired) {
    case "tus": return { cls: "s-done", text: "Working now", why: "Resumable uploads are served at /api/upload." };
    case "storage": return { cls: "s-done", text: "Working now", why: "Data is in a local SQLite file; media is in a local folder." };
    case "auth": return { cls: "s-done", text: "Working now", why: "You are signed in through it." };
    case "ffmpeg": {
      if (!sys) return { cls: "s-off", text: "Checking…" };
      const version = sys.worker.info?.tools?.ffmpeg;
      return version ? { cls: "s-done", text: "Working now", why: `Worker reports version ${version}.` } : { cls: "s-off", text: "Not detected", why: sys.worker.online ? "The worker did not find FFmpeg." : "The worker is offline, so this cannot be checked." };
    }
    case "whisper": {
      if (!sys) return { cls: "s-off", text: "Checking…" };
      if (sys.files.whisper && sys.files.whisperModel) return { cls: "s-done", text: "Working now", why: "Program and model files are present." };
      const missing = [!sys.files.whisper && "program", !sys.files.whisperModel && "model"].filter(Boolean).join(" and ");
      return { cls: "s-off", text: "Not detected", why: `Missing: ${missing}.` };
    }
    case "openai_compat": case "madlad_endpoint": case "asr_endpoint": {
      if (!providers) return { cls: "s-off", text: "Checking…" };
      const matching = providers.filter((p) => p.kind === c.wired);
      const passed = matching.filter((p) => p.lastTestOk);
      if (passed.length) return { cls: "s-done", text: "Working now", why: `Test passed: ${passed.map((p) => p.label).join(", ")}.` };
      if (matching.length) return { cls: "s-blocked", text: "Test failed", why: `Added (${matching.map((p) => p.label).join(", ")}) but no test has passed.` };
      return { cls: stateClass[c.state], text: "Ready to connect", why: "Add it under Run on → Your own AI keys." };
    }
  }
  return base;
}
