import { describe, expect, it } from "vitest";
import { scoreTweet } from "../src/core/heuristics";
import { classify, thresholdsFor } from "../src/core/thresholds";
import type { TweetData } from "../src/core/types";
import { LEGIT, SLOP } from "./fixtures";

function tweet(text: string, isReply = false): TweetData {
  return { tweetId: "1", handle: "test", text, isReply };
}

const MEDIUM = thresholdsFor("medium");

describe("individual signals", () => {
  it("fires strong phrases", () => {
    const r = scoreTweet(tweet("You need to delve into this topic, it is a game-changer."));
    expect(r.firedSignals).toContain("strong-phrases");
  });

  it("fires weak phrases", () => {
    const r = scoreTweet(tweet("We help brands unlock growth and leverage their audience."));
    expect(r.firedSignals).toContain("weak-phrases");
  });

  it("fires it's-not-X-it's-Y", () => {
    const r = scoreTweet(tweet("It's not about the money, it's about the freedom you gain."));
    expect(r.firedSignals).toContain("not-x-but-y");
  });

  it("fires em-dash density at 2+ dashes in tweet-length text", () => {
    const r = scoreTweet(
      tweet("Success — real success — comes from showing up daily without excuses."),
    );
    expect(r.firedSignals).toContain("em-dash");
  });

  it("does not fire em-dash on a single dash", () => {
    const r = scoreTweet(tweet("One thing matters — consistency. Everything else is noise here."));
    expect(r.firedSignals).not.toContain("em-dash");
  });

  it("fires hook+listicle", () => {
    const r = scoreTweet(
      tweet("How to win at life:\n1. Wake up\n2. Grind\n3. Sleep\n4. Repeat forever"),
    );
    expect(r.firedSignals).toContain("hook-listicle");
  });

  it("fires thread markers", () => {
    const r = scoreTweet(tweet("Everything I learned about marketing in 5 years, a thread 🧵"));
    expect(r.firedSignals).toContain("hook-listicle");
  });

  it("fires emoji bullets", () => {
    const r = scoreTweet(tweet("Morning routine:\n✅ Cold shower\n✅ Meditation\n✅ Journaling"));
    expect(r.firedSignals).toContain("emoji-bullets");
  });

  it("fires engagement bait only near the end", () => {
    const bait = scoreTweet(
      tweet("Discipline is a skill you can train like any muscle in the gym.\n\nWhat do you think?"),
    );
    expect(bait.firedSignals).toContain("engagement-bait");

    const early = scoreTweet(
      tweet(
        "What do you think about the new stadium?\nI went yesterday and the sightlines are genuinely bad from the upper deck, worse than the old one.\nThe beer situation however has dramatically improved compared to before.",
      ),
    );
    expect(early.firedSignals).not.toContain("engagement-bait");
  });

  it("hashtag boundary: 3 no, 4 low, 7 high", () => {
    const base = "Launching our new product today, genuinely proud of the team. ";
    expect(scoreTweet(tweet(base + "#a #b #c")).firedSignals).not.toContain("hashtags");
    const four = scoreTweet(tweet(base + "#a #b #c #d"));
    expect(four.firedSignals).toContain("hashtags");
    const seven = scoreTweet(tweet(base + "#a #b #c #d #e #f #g"));
    expect(seven.score).toBeGreaterThan(four.score);
  });

  it("reply-guy fires only on short replies", () => {
    expect(scoreTweet(tweet("Great insight! Thanks for sharing.", true)).firedSignals).toContain(
      "reply-guy",
    );
    expect(
      scoreTweet(tweet("Great insight! Thanks for sharing.", false)).firedSignals,
    ).not.toContain("reply-guy");
    const long = scoreTweet(
      tweet(
        "Great insight! We hit exactly this at work last quarter and solved it by moving the cache out of process, happy to share details.",
        true,
      ),
    );
    expect(long.firedSignals).not.toContain("reply-guy");
  });

  it("fires rhetorical hook", () => {
    const r = scoreTweet(
      tweet("Why do most diets fail? Here's why: they optimize for weeks, not years."),
    );
    expect(r.firedSignals).toContain("rhetorical-hook");
  });

  it("uniformity bonus needs 3+ distinct signals", () => {
    const r = scoreTweet(
      tweet(
        "It's not about talent, it's about consistency.\n\n✅ Show up\n✅ Leverage systems\n✅ Unlock growth\n\nRepost if you agree 👇",
      ),
    );
    expect(r.firedSignals).toContain("uniformity");
  });

  it("short non-reply posts score 0", () => {
    expect(scoreTweet(tweet("lol")).score).toBe(0);
    expect(scoreTweet(tweet("delve tapestry unlock")).score).toBe(0);
  });

  it("long essays are damped, not auto-flagged", () => {
    const essay =
      "We migrated the billing system off the legacy stack last month. ".repeat(30) +
      "We had to leverage the old adapter to unlock the migration path, then elevate the API version. " +
      "The seamless cutover took a weekend.";
    const r = scoreTweet(tweet(essay));
    expect(classify(r.score, MEDIUM)).toBe("pass");
  });
});

describe("threshold mapping", () => {
  it.each([
    ["low", 75, 55],
    ["medium", 60, 40],
    ["high", 45, 30],
  ] as const)("%s → flag %i, band floor %i", (s, flag, low) => {
    const t = thresholdsFor(s);
    expect(t.flag).toBe(flag);
    expect(t.borderlineLow).toBe(low);
  });

  it("classifies band membership", () => {
    expect(classify(60, MEDIUM)).toBe("flag");
    expect(classify(59, MEDIUM)).toBe("borderline");
    expect(classify(40, MEDIUM)).toBe("borderline");
    expect(classify(39, MEDIUM)).toBe("pass");
  });
});

describe("fixture corpus", () => {
  it.each(SLOP.map((t) => [t.text.slice(0, 50), t] as const))(
    "slop: %s",
    (_label, t) => {
      const r = scoreTweet(t);
      expect(r.score, `score ${r.score}, reasons: ${r.reasons.join("; ")}`).toBeGreaterThanOrEqual(
        MEDIUM.flag,
      );
    },
  );

  it.each(LEGIT.map((t) => [t.text.slice(0, 50), t] as const))(
    "legit: %s",
    (_label, t) => {
      const r = scoreTweet(t);
      expect(r.score, `score ${r.score}, reasons: ${r.reasons.join("; ")}`).toBeLessThan(
        MEDIUM.borderlineLow,
      );
    },
  );
});
