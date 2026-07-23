import type { ClassifyItem, Verdict } from "../core/types";

// Cheap, fast classification model — a batch of 8 posts costs a fraction of a cent.
export const MODEL = "claude-haiku-4-5-20251001";
const API_URL = "https://api.anthropic.com/v1/messages";
const CONFIDENCE_THRESHOLD = 0.6;

export const SYSTEM_PROMPT = `You classify social media posts as "AI slop" or not. AI slop is low-value content with hallmarks of careless LLM generation or engagement farming: generic insight-flavored statements with no specific information; formulaic hooks and listicles; engagement-bait endings; AI-signature vocabulary (delve, tapestry, game-changer); "it's not X, it's Y" constructions; reply-guy filler praise. NOT slop: genuine opinions (even dumb ones), jokes, personal updates, technical content, news, strong emotion, niche detail, typos and informal writing. A post can be written with AI assistance and still not be slop if it carries real, specific information. When uncertain, prefer not_slop. For each post return id, is_slop, confidence (0-1), and 1-3 short reasons phrased for an end user.`;

const OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    verdicts: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          id: { type: "string" },
          is_slop: { type: "boolean" },
          confidence: { type: "number" },
          reasons: { type: "array", items: { type: "string" } },
        },
        required: ["id", "is_slop", "confidence", "reasons"],
      },
    },
  },
  required: ["verdicts"],
} as const;

export function buildRequestBody(items: ClassifyItem[]): object {
  return {
    model: MODEL,
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    output_config: { format: { type: "json_schema", schema: OUTPUT_SCHEMA } },
    messages: [
      {
        role: "user",
        // Handles deliberately omitted — not needed for the judgment, and
        // slightly better for privacy.
        content: JSON.stringify({
          posts: items.map((i) => ({ id: i.tweetId, text: i.text })),
        }),
      },
    ],
  };
}

interface RawVerdict {
  id: string;
  is_slop: boolean;
  confidence: number;
  reasons: string[];
}

/**
 * Parse an API response body into per-tweet verdicts. Tolerant of partial or
 * malformed output: anything unparseable simply yields no verdict (→ pass).
 */
export function parseVerdicts(responseText: string): Record<string, Verdict> {
  const out: Record<string, Verdict> = {};
  let raw: RawVerdict[];
  try {
    const body = JSON.parse(responseText);
    const text = body?.content?.find?.((b: { type: string }) => b.type === "text")?.text;
    if (typeof text !== "string") return out;
    raw = JSON.parse(text)?.verdicts;
    if (!Array.isArray(raw)) return out;
  } catch {
    return out;
  }
  for (const v of raw) {
    if (typeof v?.id !== "string" || typeof v.is_slop !== "boolean") continue;
    const confidence = typeof v.confidence === "number" ? v.confidence : 0;
    const slop = v.is_slop && confidence >= CONFIDENCE_THRESHOLD;
    out[v.id] = {
      source: "llm",
      score: Math.round(confidence * 100),
      verdict: slop ? "slop" : "ok",
      reasons: Array.isArray(v.reasons) ? v.reasons.filter((r) => typeof r === "string") : [],
    };
  }
  return out;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

function headers(apiKey: string): Record<string, string> {
  return {
    "content-type": "application/json",
    "x-api-key": apiKey,
    "anthropic-version": "2023-06-01",
    // Documented opt-in for calling the API from a browser context. The
    // extension's host_permissions already exempt the request from CORS, but
    // the header keeps behavior correct if that ever changes.
    "anthropic-dangerous-direct-browser-access": "true",
  };
}

export async function callClaude(
  apiKey: string,
  items: ClassifyItem[],
): Promise<Record<string, Verdict>> {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: headers(apiKey),
    body: JSON.stringify(buildRequestBody(items)),
  });
  const text = await res.text();
  if (!res.ok) throw new ApiError(res.status, text.slice(0, 500));
  return parseVerdicts(text);
}

/** 1-token ping to validate an API key from the options page. */
export async function testApiKey(apiKey: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: headers(apiKey),
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1,
        messages: [{ role: "user", content: "ping" }],
      }),
    });
    if (res.ok) return { ok: true };
    if (res.status === 401) return { ok: false, error: "Invalid API key." };
    return { ok: false, error: `API returned ${res.status}.` };
  } catch {
    return { ok: false, error: "Network error reaching api.anthropic.com." };
  }
}
