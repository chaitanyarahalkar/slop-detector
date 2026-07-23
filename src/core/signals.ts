// Phrase lists, regexes, and weights for the heuristic scorer.
// Data only — the scoring logic lives in heuristics.ts.

export const STRONG_PHRASES: string[] = [
  "delve",
  "tapestry",
  "let that sink in",
  "read that again",
  "a masterclass in",
  "in today's fast-paced",
  "game-changer",
  "game changer",
  "here's the thing:",
  "the best part?",
  "let me explain",
  "few understand this",
  "few people understand",
  "this changes everything",
  "the possibilities are endless",
  "mind-blowing",
  "i was today years old",
  "most people don't realize",
  "nobody talks about this",
  "stop scrolling",
];

// Statistic-hook openers ("99% of people don't...") — regex-based strong signals.
export const STRONG_PATTERNS: RegExp[] = [/\b(?:90|95|99)% of\b/i];

export const WEAK_PHRASES: string[] = [
  "it's important to note",
  "it is important to note",
  "navigate the landscape",
  "navigating the landscape",
  "unlock",
  "leverage",
  "elevate",
  "seamless",
  "dive into",
  "diving into",
  "at the end of the day",
  "harness the power",
  "in the world of",
  "the future of",
  "revolutionize",
  "supercharge",
  "effortlessly",
  "actionable insights",
];

export const NOT_X_BUT_Y_PATTERNS: RegExp[] = [
  /\b(?:it'?s|this is|that'?s) not (?:just )?(?:about )?.{2,40}?[,.—–-]\s*(?:it'?s|this is|that'?s)\b/i,
  /\bnot because .{2,40}?, but because\b/i,
  /\bdon'?t .{2,30}?[,.]\s*(?:instead|do this)\b/i,
];

export const THREAD_MARKERS: RegExp[] = [
  /\u{1F9F5}/u, // 🧵
  /\ba thread\b/i,
  /\b1\/\d+\b/,
];

export const BULLET_EMOJI: RegExp =
  /^\s*(?:[✅✨⚡⭐❗➡→\u{1F525}\u{1F449}\u{1F4A1}\u{1F680}\u{1F4CC}\u{1F4CD}\u{1F511}\u{1F4AF}\u{1F3AF}\u{1F4C8}\u{1F31F}\u{1F4A5}\u{1F447}]|✔️?)/u;

export const ENGAGEMENT_BAIT: RegExp[] = [
  /\bwhat do you think\b/i,
  /\bwhat('?s| is) your take\b/i,
  /\brepost if\b/i,
  /\bretweet if\b/i,
  /\blike (?:and|&) (?:repost|retweet|share)\b/i,
  /\bfollow (?:me|us|for) /i,
  /\bdrop a\b/i,
  /\blet me know in the comments\b/i,
  /\bcomment below\b/i,
  /\bthoughts\?/i,
  /\bagree\?/i,
  /\bwho('?s| is) with me\b/i,
  /\btag someone\b/i,
  /\bsave this\b/i,
  /\bbookmark this\b/i,
  /\u{1F447}/u, // 👇
];

export const REPLY_GUY_PHRASES: string[] = [
  "great insight",
  "great post",
  "great thread",
  "great point",
  "great share",
  "so true",
  "very true",
  "well said",
  "spot on",
  "this 💯",
  "100%",
  "absolutely this",
  "thanks for sharing",
  "underrated take",
  "couldn't agree more",
  "couldn't have said it better",
  "this is the way",
  "facts",
  "real talk",
  "love this",
  "needed to hear this",
];

export const RHETORICAL_ANSWERS: RegExp =
  /^(?:wrong\.|think again\.?|here'?s why|the answer (?:might|will) surprise you|spoiler:|hint:|nope\.)/i;

export interface SignalWeights {
  strongPhrase: number;
  strongPhraseCap: number;
  weakPhrase: number;
  weakPhraseCap: number;
  notXButY: number;
  emDashLow: number;
  emDashHigh: number;
  hookListicle: number;
  emojiBullets: number;
  engagementBait: number;
  hashtagsLow: number;
  hashtagsHigh: number;
  replyGuy: number;
  replyGuyPure: number;
  rhetoricalHook: number;
  broetry: number;
  threadListicleCombo: number;
  uniformityBonus: number;
}

/** Words that carry no content in a reply — used to detect pure-filler praise. */
export const FILLER_WORDS = new Set([
  "this",
  "is",
  "so",
  "such",
  "just",
  "honestly",
  "tbh",
  "fr",
  "man",
  "bro",
  "dude",
  "omg",
  "wow",
  "literally",
  "absolutely",
  "totally",
  "really",
  "very",
  "the",
  "a",
  "an",
  "and",
  "way",
]);

export const WEIGHTS: SignalWeights = {
  strongPhrase: 12,
  strongPhraseCap: 36,
  weakPhrase: 5,
  weakPhraseCap: 15,
  notXButY: 12,
  emDashLow: 6,
  emDashHigh: 10,
  hookListicle: 10,
  emojiBullets: 10,
  engagementBait: 12,
  hashtagsLow: 8,
  hashtagsHigh: 12,
  replyGuy: 15,
  /** A reply that is nothing but praise/filler once phrases are stripped. */
  replyGuyPure: 40,
  rhetoricalHook: 6,
  broetry: 10,
  threadListicleCombo: 8,
  uniformityBonus: 8,
};

/** Raw points at which the 0-100 score saturates. */
export const SCORE_SATURATION = 60;
