import { BudgetError, type BudgetReceipt } from "./budget";
import { sdkFetch } from "./sdk-fetch";

// Text-only tool results, as the lines the creator should see. Everything else (proposals) renders as cards.
export function draftText(toolName: string, output: unknown): string[] {
  const o = (output ?? {}) as { titles?: unknown; caption?: unknown; post?: unknown };
  if (toolName === "draftTitles" && Array.isArray(o.titles)) {
    const titles = o.titles.filter((t): t is string => typeof t === "string" && t.trim().length > 0);
    return titles.length ? ["Draft titles:", ...titles.map((t) => `- ${t.trim()}`)] : [];
  }
  if (toolName === "draftCaptionPost") {
    const lines: string[] = [];
    if (typeof o.caption === "string" && o.caption.trim()) lines.push(`Draft caption: ${o.caption.trim()}`);
    if (typeof o.post === "string" && o.post.trim()) lines.push(`Draft post: ${o.post.trim()}`);
    return lines;
  }
  return [];
}

export function canaryFilter(canary: string, secrets: string[] = []) {
  let tail = "";
  const markers = [canary, ...secrets.filter(Boolean)];
  return {
    push(chunk: string): string {
      const input = tail + chunk;
      if (markers.some((s) => input.includes(s))) throw new Error("CANARY");
      const keep = Math.max(0, ...markers.map((s) => s.length - 1));
      const safe = input.slice(0, Math.max(0, input.length - keep));
      tail = input.slice(safe.length);
      return safe;
    },
    flush() {
      if (markers.some((s) => tail.includes(s))) throw new Error("CANARY");
      const out = tail; tail = ""; return out;
    },
  };
}

export function meteredFetch(current: () => BudgetReceipt | null, fetcher: typeof fetch = sdkFetch, onViolation: () => void = () => {}): typeof fetch {
  return async (input, init) => {
    const request = input instanceof Request ? input : null;
    const body = init?.body !== undefined ? init.body : request?.body ? await request.clone().arrayBuffer() : null;
    let bytes = 0;
    if (typeof body === "string") bytes = Buffer.byteLength(body, "utf8");
    else if (body instanceof ArrayBuffer) bytes = body.byteLength;
    else if (body instanceof Uint8Array) bytes = body.byteLength;
    else if (typeof Blob !== "undefined" && body instanceof Blob) bytes = body.size;
    else if (body !== null && body !== undefined) { onViolation(); throw new BudgetError("The outbound request body cannot be metered safely."); }
    const receipt = current();
    if (!receipt || bytes > receipt.requestBytes) { onViolation(); throw new BudgetError("The serialized model request exceeded its reserved byte allowance."); }
    return fetcher(input, init);
  };
}
