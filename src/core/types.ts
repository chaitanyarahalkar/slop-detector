export interface TweetData {
  tweetId: string;
  handle: string;
  text: string;
  isReply: boolean;
}

export type SignalId =
  | "strong-phrases"
  | "weak-phrases"
  | "not-x-but-y"
  | "em-dash"
  | "hook-listicle"
  | "emoji-bullets"
  | "engagement-bait"
  | "hashtags"
  | "reply-guy"
  | "rhetorical-hook"
  | "broetry"
  | "uniformity";

export interface ScoreResult {
  score: number;
  reasons: string[];
  firedSignals: SignalId[];
}

export type Sensitivity = "low" | "medium" | "high";

export interface Thresholds {
  /** Score at or above which a post is flagged outright. */
  flag: number;
  /** Bottom of the borderline band; [borderlineLow, flag) escalates to the LLM. */
  borderlineLow: number;
}

export interface Settings {
  enabled: boolean;
  sensitivity: Sensitivity;
  apiKey: string | null;
  llmEnabled: boolean;
  /** Lowercase handles without '@' that are never flagged. */
  allowlist: string[];
}

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  sensitivity: "medium",
  apiKey: null,
  llmEnabled: true,
  allowlist: [],
};

export interface Stats {
  scanned: number;
  flagged: number;
  blocked: number;
  llmCalls: number;
  llmFlagged: number;
  /** Epoch ms when stats collection started (or was last reset). */
  since: number;
}

export interface Verdict {
  source: "heuristic" | "llm";
  score: number;
  verdict: "slop" | "ok";
  reasons: string[];
}

export interface ClassifyItem {
  tweetId: string;
  handle: string;
  text: string;
  heuristicScore: number;
}

export type Msg =
  | { kind: "CLASSIFY"; items: ClassifyItem[] }
  | { kind: "STAT"; field: "scanned" | "flagged" | "blocked"; delta: number }
  | { kind: "TEST_API_KEY"; apiKey: string };

export interface ClassifyResponse {
  verdicts: Record<string, Verdict>;
}

export interface TestKeyResponse {
  ok: boolean;
  error?: string;
}
