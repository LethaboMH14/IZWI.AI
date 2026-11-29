import { route } from "@/server/http";
import { requireCtx } from "@/server/guard";
import { dubEnabled } from "@/server/flags";
import { DUB_MODEL, DUB_NOTE, DUB_VOICE, hasGeminiKey } from "@/server/dub";

// Whether this studio can dub: the server flag and a tested Gemini connection. Never returns the key.
export const runtime = "nodejs";
export const GET = route(async () => {
  const ctx = await requireCtx();
  if (!dubEnabled()) return { enabled: false };
  return { enabled: true, ready: await hasGeminiKey(ctx.workspaceId), model: DUB_MODEL, voice: DUB_VOICE, note: DUB_NOTE };
});
