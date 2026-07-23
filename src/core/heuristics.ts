import type { ScoreResult, SignalId, TweetData } from "./types";
import {
  BULLET_EMOJI,
  ENGAGEMENT_BAIT,
  FILLER_WORDS,
  NOT_X_BUT_Y_PATTERNS,
  REPLY_GUY_PHRASES,
  RHETORICAL_ANSWERS,
  SCORE_SATURATION,
  STRONG_PATTERNS,
  STRONG_PHRASES,
  THREAD_MARKERS,
  WEAK_PHRASES,
  WEIGHTS,
} from "./signals";

interface Hit {
  id: SignalId;
  points: number;
  reason: string;
}

const MIN_SCORABLE_LENGTH = 40;
const LONG_TEXT_THRESHOLD = 600;

function countOccurrences(haystack: string, needle: string): number {
  let count = 0;
  let idx = haystack.indexOf(needle);
  while (idx !== -1) {
    count++;
    idx = haystack.indexOf(needle, idx + needle.length);
  }
  return count;
}

function phraseHits(lower: string, phrases: string[]): string[] {
  const found: string[] = [];
  for (const p of phrases) {
    if (lower.includes(p)) found.push(p);
  }
  return found;
}

function scoreReplyGuy(t: TweetData, lower: string): Hit | null {
  if (!t.isReply) return null;
  const wordCount = t.text.trim().split(/\s+/).filter(Boolean).length;
  if (wordCount > 12) return null;
  const hits = phraseHits(lower, REPLY_GUY_PHRASES);
  if (hits.length === 0) return null;

  // If nothing of substance remains after stripping the praise phrases,
  // emoji, punctuation, and filler words, the reply is pure filler — the
  // canonical engagement-farming reply — and flags on its own.
  let residue = lower;
  for (const h of hits) residue = residue.split(h).join(" ");
  residue = residue
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Component}]/gu, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ");
  const remaining = residue.split(/\s+/).filter((w) => w.length > 0 && !FILLER_WORDS.has(w));
  const pure = remaining.length <= 1;

  return {
    id: "reply-guy",
    points: pure ? WEIGHTS.replyGuyPure : WEIGHTS.replyGuy,
    reason: `Generic reply-guy praise ("${hits[0]}")`,
  };
}

/**
 * Pure heuristic scorer: TweetData in, 0-100 score + human-readable reasons out.
 * No DOM, no chrome.* — unit-testable in isolation.
 */
export function scoreTweet(t: TweetData): ScoreResult {
  const text = t.text;
  const lower = text.toLowerCase();
  const lines = text.split("\n").map((l) => l.trim());
  const hits: Hit[] = [];

  // Very short posts carry too little signal to judge — except reply-guy filler,
  // which is short by definition.
  if (text.trim().length < MIN_SCORABLE_LENGTH) {
    const rg = scoreReplyGuy(t, lower);
    if (rg) hits.push(rg);
    return finalize(hits);
  }

  // Long-form posts get phrase/punctuation counts damped so an essay isn't
  // flagged just for using "leverage" three times across 2000 words.
  const density = Math.min(1, LONG_TEXT_THRESHOLD / Math.max(text.length, 1));

  // S1: strong AI-signature phrases + statistic-hook patterns
  const strong = phraseHits(lower, STRONG_PHRASES);
  for (const re of STRONG_PATTERNS) {
    const m = text.match(re);
    if (m) strong.push(m[0]);
  }
  if (strong.length > 0) {
    const points = Math.min(
      Math.round(strong.length * WEIGHTS.strongPhrase * density),
      WEIGHTS.strongPhraseCap,
    );
    if (points > 0) {
      hits.push({
        id: "strong-phrases",
        points,
        reason: `AI-signature phrasing: ${strong.slice(0, 3).map((p) => `"${p}"`).join(", ")}`,
      });
    }
  }

  // S2: weak AI-signature phrases
  const weak = phraseHits(lower, WEAK_PHRASES);
  if (weak.length > 0) {
    const points = Math.min(
      Math.round(weak.length * WEIGHTS.weakPhrase * density),
      WEIGHTS.weakPhraseCap,
    );
    if (points > 0) {
      hits.push({
        id: "weak-phrases",
        points,
        reason: `Marketing-speak: ${weak.slice(0, 3).map((p) => `"${p}"`).join(", ")}`,
      });
    }
  }

  // S3: "it's not X, it's Y"
  if (NOT_X_BUT_Y_PATTERNS.some((re) => re.test(text))) {
    hits.push({
      id: "not-x-but-y",
      points: WEIGHTS.notXButY,
      reason: `"It's not X, it's Y" construction`,
    });
  }

  // S4: em-dash density (— and " - " used as an em-dash). Requires both an
  // absolute count and a per-280-chars rate so one dash in a short post and a
  // handful spread over an essay both stay quiet.
  const emDashes =
    countOccurrences(text, "—") + (text.match(/\s-\s/g)?.length ?? 0);
  const dashesPer280 = (emDashes * 280) / Math.max(text.length, 1);
  if (emDashes >= 4 && dashesPer280 >= 2) {
    hits.push({ id: "em-dash", points: WEIGHTS.emDashHigh, reason: "Heavy em-dash use" });
  } else if (emDashes >= 2 && dashesPer280 >= 2) {
    hits.push({ id: "em-dash", points: WEIGHTS.emDashLow, reason: "Frequent em-dashes" });
  }

  // S5: hook + listicle / thread format
  const numberedLines = lines.filter((l) => /^\d+[.)]/.test(l)).length;
  const firstLine = lines[0] ?? "";
  const hookedListicle =
    firstLine.length <= 60 && /[:?]$/.test(firstLine) && numberedLines >= 3;
  const threadMarker = THREAD_MARKERS.some((re) => re.test(text));
  if (hookedListicle || threadMarker || numberedLines >= 3) {
    // Thread-bait marker on top of a listicle is a stronger tell than either alone.
    const combo = threadMarker && (hookedListicle || numberedLines >= 3);
    hits.push({
      id: "hook-listicle",
      points: WEIGHTS.hookListicle + (combo ? WEIGHTS.threadListicleCombo : 0),
      reason: combo
        ? "Thread-bait + numbered listicle format"
        : hookedListicle || numberedLines >= 3
          ? "Hook + numbered listicle format"
          : "Thread-bait marker",
    });
  }

  // S6: emoji-bullet list
  const emojiBulletLines = lines.filter((l) => l.length > 0 && BULLET_EMOJI.test(l)).length;
  if (emojiBulletLines >= 2) {
    hits.push({
      id: "emoji-bullets",
      points: WEIGHTS.emojiBullets,
      reason: "Emoji-bullet list formatting",
    });
  }

  // S7: engagement-bait ending (last two non-empty lines)
  const tail = lines.filter((l) => l.length > 0).slice(-2).join("\n");
  if (ENGAGEMENT_BAIT.some((re) => re.test(tail))) {
    hits.push({
      id: "engagement-bait",
      points: WEIGHTS.engagementBait,
      reason: "Engagement-bait ending",
    });
  }

  // S8: excessive hashtags
  const hashtags = text.match(/#[\p{L}\p{N}_]+/gu)?.length ?? 0;
  if (hashtags >= 7) {
    hits.push({ id: "hashtags", points: WEIGHTS.hashtagsHigh, reason: `${hashtags} hashtags` });
  } else if (hashtags >= 4) {
    hits.push({ id: "hashtags", points: WEIGHTS.hashtagsLow, reason: `${hashtags} hashtags` });
  }

  // S9: reply-guy praise (also applies to longer replies under the word cap)
  const rg = scoreReplyGuy(t, lower);
  if (rg) hits.push(rg);

  // S10: rhetorical hook opener — short question answered by itself
  const sentences = text.split(/(?<=[.?!])\s+/);
  const first = sentences[0] ?? "";
  const second = (sentences[1] ?? "").trim();
  if (
    first.endsWith("?") &&
    first.split(/\s+/).length <= 12 &&
    (RHETORICAL_ANSWERS.test(second) || /^here'?s why/i.test(second))
  ) {
    hits.push({
      id: "rhetorical-hook",
      points: WEIGHTS.rhetoricalHook,
      reason: "Rhetorical question-and-answer hook",
    });
  }

  // S12: "broetry" — the staccato format of many one-line paragraphs, each a
  // short declarative beat. Endemic to engagement-farmed posts.
  const nonEmpty = lines.filter((l) => l.length > 0);
  const shortLines = nonEmpty.filter((l) => l.length <= 60).length;
  if (nonEmpty.length >= 4 && shortLines >= Math.ceil(nonEmpty.length * 0.75)) {
    hits.push({
      id: "broetry",
      points: WEIGHTS.broetry,
      reason: "Staccato one-line-paragraph format",
    });
  }

  // S11: uniformity bonus — several independent signals firing together is
  // itself a signal.
  const distinct = new Set(hits.map((h) => h.id));
  if (distinct.size >= 3) {
    hits.push({
      id: "uniformity",
      points: WEIGHTS.uniformityBonus,
      reason: "Multiple slop patterns combined",
    });
  }

  return finalize(hits);
}

function finalize(hits: Hit[]): ScoreResult {
  const raw = hits.reduce((sum, h) => sum + h.points, 0);
  const score = Math.min(100, Math.round((100 * raw) / SCORE_SATURATION));
  return {
    score,
    reasons: hits.map((h) => h.reason),
    firedSignals: [...new Set(hits.map((h) => h.id))],
  };
}
