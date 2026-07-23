import type { Verdict } from "../core/types";

const STORAGE_KEY = "verdicts";
const MAX_ENTRIES = 2000;

/**
 * LRU verdict cache: in-memory Map (insertion order = recency) hydrated from
 * chrome.storage.session so verdicts survive service-worker restarts within a
 * browser session but reset when the browser closes.
 */
export class VerdictCache {
  private map = new Map<string, Verdict>();
  private hydrated: Promise<void> | null = null;

  private hydrate(): Promise<void> {
    this.hydrated ??= chrome.storage.session
      .get(STORAGE_KEY)
      .then((r) => {
        const stored: Record<string, Verdict> = r[STORAGE_KEY] ?? {};
        for (const [k, v] of Object.entries(stored)) {
          if (!this.map.has(k)) this.map.set(k, v);
        }
      })
      .catch(() => {});
    return this.hydrated;
  }

  async get(tweetId: string): Promise<Verdict | undefined> {
    await this.hydrate();
    const v = this.map.get(tweetId);
    if (v) {
      // refresh recency
      this.map.delete(tweetId);
      this.map.set(tweetId, v);
    }
    return v;
  }

  async set(tweetId: string, verdict: Verdict): Promise<void> {
    await this.hydrate();
    this.map.delete(tweetId);
    this.map.set(tweetId, verdict);
    while (this.map.size > MAX_ENTRIES) {
      const oldest = this.map.keys().next().value;
      if (oldest === undefined) break;
      this.map.delete(oldest);
    }
    chrome.storage.session
      .set({ [STORAGE_KEY]: Object.fromEntries(this.map) })
      .catch(() => {});
  }
}
