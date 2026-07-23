import { extractTweet, SELECTORS } from "./extract";
import type { TweetData } from "../core/types";

export interface ScanTarget {
  article: HTMLElement;
  tweet: TweetData;
}

type ProcessFn = (targets: ScanTarget[]) => void;

const PROCESSED_ATTR = "slopId";

/**
 * Watches the virtualized timeline and hands newly-rendered (or recycled)
 * tweet articles to the processor. Handles X's node reuse: an article stamped
 * with one tweet id can be re-rendered with a different tweet's content.
 */
export class Scanner {
  private observer: MutationObserver | null = null;
  private pending = new Set<HTMLElement>();
  private scheduled = false;

  constructor(private process: ProcessFn) {}

  start(): void {
    this.collect(document.body);
    this.flushSoon();
    this.observer = new MutationObserver((mutations) => {
      let sawNew = false;
      for (const m of mutations) {
        // Ignore mutations inside our own injected UI.
        if (m.target instanceof Element && m.target.closest(SELECTORS.ourUi)) continue;
        for (const node of m.addedNodes) {
          if (!(node instanceof HTMLElement)) continue;
          if (node.closest?.(SELECTORS.ourUi)) continue;
          this.collect(node);
          sawNew = true;
        }
        // Text swaps inside an existing article (node recycling) arrive as
        // characterData/childList mutations under the article.
        if (m.target instanceof Element) {
          const article = m.target.closest?.(SELECTORS.tweet);
          if (article instanceof HTMLElement) {
            this.pending.add(article);
            sawNew = true;
          }
        }
      }
      if (sawNew) this.flushSoon();
    });
    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }

  stop(): void {
    this.observer?.disconnect();
    this.observer = null;
    this.pending.clear();
  }

  /** Re-examine every visible tweet (used when settings change). */
  rescanAll(): void {
    for (const article of document.querySelectorAll<HTMLElement>(SELECTORS.tweet)) {
      delete article.dataset[PROCESSED_ATTR];
      this.pending.add(article);
    }
    this.flushSoon();
  }

  private collect(root: HTMLElement): void {
    if (root.matches?.(SELECTORS.tweet)) this.pending.add(root);
    for (const el of root.querySelectorAll?.<HTMLElement>(SELECTORS.tweet) ?? []) {
      this.pending.add(el);
    }
  }

  private flushSoon(): void {
    if (this.scheduled) return;
    this.scheduled = true;
    const run = () => {
      this.scheduled = false;
      this.flush();
    };
    if ("requestIdleCallback" in window) {
      requestIdleCallback(run, { timeout: 500 });
    } else {
      setTimeout(run, 200);
    }
  }

  private flush(): void {
    const batch = [...this.pending];
    this.pending.clear();
    const targets: ScanTarget[] = [];
    for (const article of batch) {
      if (!article.isConnected) continue;
      const tweet = extractTweet(article);
      if (!tweet) continue;
      // Same node, same tweet, already handled → skip. A stale stamp means the
      // node was recycled for a different tweet → reprocess.
      if (article.dataset[PROCESSED_ATTR] === tweet.tweetId) continue;
      article.dataset[PROCESSED_ATTR] = tweet.tweetId;
      targets.push({ article, tweet });
    }
    if (targets.length > 0) this.process(targets);
  }
}
