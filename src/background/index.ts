import type {
  ClassifyItem,
  ClassifyResponse,
  Msg,
  Settings,
  Stats,
  TestKeyResponse,
  Verdict,
} from "../core/types";
import { DEFAULT_SETTINGS } from "../core/types";
import { VerdictCache } from "./cache";
import { ApiError, callClaude, testApiKey } from "./claude";

const cache = new VerdictCache();

// ---- Stats (centralized here to avoid racy read-modify-write across tabs) ----

let statsWrite = Promise.resolve();

function bumpStats(fields: Partial<Record<keyof Stats, number>>): void {
  statsWrite = statsWrite.then(async () => {
    const stored = await chrome.storage.local.get("stats");
    const stats: Stats = {
      scanned: 0,
      flagged: 0,
      blocked: 0,
      llmCalls: 0,
      llmFlagged: 0,
      since: Date.now(),
      ...(stored.stats ?? {}),
    };
    for (const [k, delta] of Object.entries(fields)) {
      if (k !== "since" && typeof delta === "number") {
        stats[k as Exclude<keyof Stats, "since">] += delta;
      }
    }
    await chrome.storage.local.set({ stats });
  });
}

// ---- Classification queue: batch 8 items / 700ms, one request in flight ----

const BATCH_SIZE = 8;
const BATCH_DELAY_MS = 700;
const BUDGET_WINDOW_MS = 5 * 60 * 1000;
const BUDGET_MAX_CALLS = 30;

interface Pending {
  item: ClassifyItem;
  resolve: (v: Verdict | undefined) => void;
}

const queue: Pending[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let inFlight = false;
let callTimestamps: number[] = [];
let backoffUntil = 0;

function underBudget(): boolean {
  const now = Date.now();
  callTimestamps = callTimestamps.filter((t) => now - t < BUDGET_WINDOW_MS);
  return callTimestamps.length < BUDGET_MAX_CALLS && now >= backoffUntil;
}

function scheduleFlush(): void {
  if (queue.length >= BATCH_SIZE) {
    void flush();
    return;
  }
  flushTimer ??= setTimeout(() => {
    flushTimer = null;
    void flush();
  }, BATCH_DELAY_MS);
}

async function flush(): Promise<void> {
  if (inFlight || queue.length === 0) return;
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }

  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    ...((await chrome.storage.local.get("settings")).settings ?? {}),
  };
  if (!settings.apiKey || !underBudget()) {
    // Out of budget, backing off, or key removed — resolve as "no verdict"
    // (posts pass). Never flag on LLM unavailability.
    for (const p of queue.splice(0)) p.resolve(undefined);
    return;
  }

  const batch = queue.splice(0, BATCH_SIZE);
  inFlight = true;
  callTimestamps.push(Date.now());
  bumpStats({ llmCalls: 1 });
  try {
    const verdicts = await callClaude(
      settings.apiKey,
      batch.map((p) => p.item),
    );
    let flagged = 0;
    for (const p of batch) {
      const v = verdicts[p.item.tweetId];
      if (v) {
        await cache.set(p.item.tweetId, v);
        if (v.verdict === "slop") flagged++;
      }
      p.resolve(v);
    }
    if (flagged > 0) bumpStats({ llmFlagged: flagged });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      chrome.storage.local.set({ apiKeyInvalid: true }).catch(() => {});
    } else {
      // 429/5xx/network: back off, drop this batch as "pass".
      backoffUntil = Date.now() + 60_000;
    }
    for (const p of batch) p.resolve(undefined);
  } finally {
    inFlight = false;
    if (queue.length > 0) scheduleFlush();
  }
}

async function classify(items: ClassifyItem[]): Promise<ClassifyResponse> {
  const results = await Promise.all(
    items.map(async (item) => {
      const cached = await cache.get(item.tweetId);
      if (cached) return [item.tweetId, cached] as const;
      const verdict = await new Promise<Verdict | undefined>((resolve) => {
        queue.push({ item, resolve });
        scheduleFlush();
      });
      return [item.tweetId, verdict] as const;
    }),
  );
  const verdicts: Record<string, Verdict> = {};
  for (const [id, v] of results) {
    if (v) verdicts[id] = v;
  }
  return { verdicts };
}

// ---- Message router ----

chrome.runtime.onMessage.addListener((msg: Msg, _sender, sendResponse) => {
  switch (msg.kind) {
    case "STAT":
      bumpStats({ [msg.field]: msg.delta });
      return false;
    case "CLASSIFY":
      classify(msg.items).then(sendResponse);
      return true; // async response
    case "TEST_API_KEY":
      testApiKey(msg.apiKey).then((res: TestKeyResponse) => {
        if (res.ok) chrome.storage.local.set({ apiKeyInvalid: false }).catch(() => {});
        sendResponse(res);
      });
      return true;
    default:
      return false;
  }
});
