import { describe, expect, it } from "vitest";
import { buildRequestBody, parseVerdicts, SYSTEM_PROMPT } from "../src/background/claude";
import type { ClassifyItem } from "../src/core/types";

const items: ClassifyItem[] = [
  { tweetId: "111", handle: "alice", text: "Unlock your potential today", heuristicScore: 45 },
  { tweetId: "222", handle: "bob", text: "just fixed a gnarly race condition", heuristicScore: 41 },
];

function apiResponse(payload: unknown): string {
  return JSON.stringify({
    content: [{ type: "text", text: JSON.stringify(payload) }],
  });
}

describe("buildRequestBody", () => {
  it("includes posts by id without handles", () => {
    const body = buildRequestBody(items) as {
      messages: { content: string }[];
      system: string;
      output_config: unknown;
    };
    const content = JSON.parse(body.messages[0].content);
    expect(content.posts).toEqual([
      { id: "111", text: "Unlock your potential today" },
      { id: "222", text: "just fixed a gnarly race condition" },
    ]);
    expect(body.messages[0].content).not.toContain("alice");
    expect(body.system).toBe(SYSTEM_PROMPT);
    expect(body.output_config).toBeDefined();
  });
});

describe("parseVerdicts", () => {
  it("maps confident slop verdicts", () => {
    const verdicts = parseVerdicts(
      apiResponse({
        verdicts: [
          { id: "111", is_slop: true, confidence: 0.9, reasons: ["generic marketing filler"] },
          { id: "222", is_slop: false, confidence: 0.95, reasons: ["specific technical content"] },
        ],
      }),
    );
    expect(verdicts["111"].verdict).toBe("slop");
    expect(verdicts["111"].score).toBe(90);
    expect(verdicts["111"].source).toBe("llm");
    expect(verdicts["222"].verdict).toBe("ok");
  });

  it("confidence boundary: 0.59 passes, 0.61 flags", () => {
    const verdicts = parseVerdicts(
      apiResponse({
        verdicts: [
          { id: "1", is_slop: true, confidence: 0.59, reasons: [] },
          { id: "2", is_slop: true, confidence: 0.61, reasons: [] },
        ],
      }),
    );
    expect(verdicts["1"].verdict).toBe("ok");
    expect(verdicts["2"].verdict).toBe("slop");
  });

  it("tolerates malformed responses", () => {
    expect(parseVerdicts("not json")).toEqual({});
    expect(parseVerdicts(JSON.stringify({ content: [] }))).toEqual({});
    expect(parseVerdicts(apiResponse({ nope: true }))).toEqual({});
    expect(parseVerdicts(apiResponse({ verdicts: "wrong type" }))).toEqual({});
  });

  it("skips invalid entries but keeps valid ones", () => {
    const verdicts = parseVerdicts(
      apiResponse({
        verdicts: [
          { id: 42, is_slop: true, confidence: 0.9, reasons: [] },
          { id: "ok1", is_slop: true, confidence: 0.9, reasons: ["x", 3] },
        ],
      }),
    );
    expect(Object.keys(verdicts)).toEqual(["ok1"]);
    expect(verdicts["ok1"].reasons).toEqual(["x"]);
  });
});
