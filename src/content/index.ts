import { scoreTweet } from "../core/heuristics";
import { classify, thresholdsFor } from "../core/thresholds";
import {
  DEFAULT_SETTINGS,
  type ClassifyItem,
  type ClassifyResponse,
  type Msg,
  type Settings,
  type Verdict,
} from "../core/types";
import { blockAuthor } from "./blocker";
import { applyOverlay, removeAllOverlays, removeOverlay, setBlockState } from "./overlay";
import { Scanner, type ScanTarget } from "./scanner";

let settings: Settings = { ...DEFAULT_SETTINGS };

// tweetId → outcome, so recycled/remounted nodes don't re-score or re-ask the LLM.
const verdictCache = new Map<string, Verdict | "pending" | "ok">();
const MAX_CACHE = 3000;

function remember(tweetId: string, v: Verdict | "pending" | "ok"): void {
  if (verdictCache.size >= MAX_CACHE) {
    const first = verdictCache.keys().next().value;
    if (first !== undefined) verdictCache.delete(first);
  }
  verdictCache.set(tweetId, v);
}

function sendStat(field: "scanned" | "flagged" | "blocked", delta: number): void {
  const msg: Msg = { kind: "STAT", field, delta };
  chrome.runtime.sendMessage(msg).catch(() => {});
}

const overlayCallbacks = {
  onBlock(article: HTMLElement, handle: string, badge: HTMLElement) {
    setBlockState(badge, "working", handle);
    blockAuthor(article, handle).then((ok) => {
      setBlockState(badge, ok ? "done" : "failed", handle);
      if (ok) sendStat("blocked", 1);
    });
  },
  onAllow(handle: string) {
    const allowlist = [...new Set([...settings.allowlist, handle.toLowerCase()])];
    chrome.storage.local.set({ settings: { ...settings, allowlist } });
  },
};

function flag(article: HTMLElement, handle: string, verdict: Verdict): void {
  applyOverlay(article, handle, verdict, overlayCallbacks);
  sendStat("flagged", 1);
}

function processBatch(targets: ScanTarget[]): void {
  if (!settings.enabled) return;
  const thresholds = thresholdsFor(settings.sensitivity);
  const toClassify: { item: ClassifyItem; article: HTMLElement }[] = [];

  for (const { article, tweet } of targets) {
    removeOverlay(article); // recycled node may carry a stale badge
    if (settings.allowlist.includes(tweet.handle)) continue;

    const cached = verdictCache.get(tweet.tweetId);
    if (cached) {
      if (typeof cached === "object" && cached.verdict === "slop") {
        flag(article, tweet.handle, cached);
      }
      continue;
    }

    sendStat("scanned", 1);
    const result = scoreTweet(tweet);
    const disposition = classify(result.score, thresholds);

    if (disposition === "flag") {
      const verdict: Verdict = {
        source: "heuristic",
        score: result.score,
        verdict: "slop",
        reasons: result.reasons,
      };
      remember(tweet.tweetId, verdict);
      flag(article, tweet.handle, verdict);
    } else if (disposition === "borderline" && settings.apiKey && settings.llmEnabled) {
      remember(tweet.tweetId, "pending");
      toClassify.push({
        item: {
          tweetId: tweet.tweetId,
          handle: tweet.handle,
          text: tweet.text,
          heuristicScore: result.score,
        },
        article,
      });
    } else {
      remember(tweet.tweetId, "ok");
    }
  }

  if (toClassify.length > 0) {
    const msg: Msg = { kind: "CLASSIFY", items: toClassify.map((t) => t.item) };
    chrome.runtime
      .sendMessage<Msg, ClassifyResponse>(msg)
      .then((res) => {
        if (!res?.verdicts) return;
        for (const { item, article } of toClassify) {
          const verdict = res.verdicts[item.tweetId];
          if (!verdict) {
            remember(item.tweetId, "ok");
            continue;
          }
          remember(item.tweetId, verdict.verdict === "slop" ? verdict : "ok");
          // The article may have been recycled while the LLM ran; only paint
          // if it still shows the same tweet.
          if (verdict.verdict === "slop" && article.isConnected) {
            if (article.dataset.slopId === item.tweetId) {
              flag(article, item.handle, verdict);
            }
          }
        }
      })
      .catch(() => {
        for (const { item } of toClassify) remember(item.tweetId, "ok");
      });
  }
}

const scanner = new Scanner(processBatch);

function loadSettings(): Promise<Settings> {
  return chrome.storage.local
    .get("settings")
    .then((r) => ({ ...DEFAULT_SETTINGS, ...(r.settings ?? {}) }));
}

async function main(): Promise<void> {
  settings = await loadSettings();

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes.settings) return;
    const prev = settings;
    settings = { ...DEFAULT_SETTINGS, ...(changes.settings.newValue ?? {}) };
    if (!settings.enabled) {
      removeAllOverlays();
    } else if (
      !prev.enabled ||
      prev.sensitivity !== settings.sensitivity ||
      prev.allowlist.join() !== settings.allowlist.join()
    ) {
      // Re-evaluate what's on screen under the new rules.
      verdictCache.clear();
      removeAllOverlays();
      scanner.rescanAll();
    }
  });

  scanner.start();
}

main();
