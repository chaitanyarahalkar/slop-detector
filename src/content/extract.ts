import type { TweetData } from "../core/types";

// Every selector we depend on, in one place — when X changes its DOM, this is
// the file to fix.
export const SELECTORS = {
  tweet: 'article[data-testid="tweet"]',
  tweetText: '[data-testid="tweetText"]',
  userName: '[data-testid="User-Name"]',
  statusLink: 'a[href*="/status/"]',
  caret: '[data-testid="caret"]',
  dropdown: '[data-testid="Dropdown"]',
  blockItem: '[data-testid="block"]',
  confirmSheet: '[data-testid="confirmationSheetDialog"]',
  confirmButton: '[data-testid="confirmationSheetConfirm"]',
  cancelButton: '[data-testid="confirmationSheetCancel"]',
  socialContext: '[data-testid="socialContext"]',
  ourUi: "[data-slop-ui]",
} as const;

const STATUS_ID_RE = /\/status\/(\d+)/;

/**
 * Extract the tweet's canonical id from its permalink timestamp anchor.
 * Returns null for tweets without one (e.g. the focal tweet on a permalink
 * page sometimes omits it — fall back to the page URL there).
 */
export function extractTweetId(article: Element): string | null {
  const anchors = article.querySelectorAll<HTMLAnchorElement>(SELECTORS.statusLink);
  for (const a of anchors) {
    if (!a.querySelector("time")) continue;
    const m = a.getAttribute("href")?.match(STATUS_ID_RE);
    if (m) return m[1];
  }
  // Focal tweet on a /status/ page: no self-permalink anchor; use the URL.
  if (anchors.length === 0 || ![...anchors].some((a) => a.querySelector("time"))) {
    const m = location.pathname.match(STATUS_ID_RE);
    if (m && article.querySelector("time") === null) return m[1];
  }
  return null;
}

export function extractHandle(article: Element): string | null {
  const nameBlock = article.querySelector(SELECTORS.userName);
  if (!nameBlock) return null;
  for (const a of nameBlock.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    const href = a.getAttribute("href") ?? "";
    // Profile links are a bare "/handle" path.
    const m = href.match(/^\/([A-Za-z0-9_]{1,20})$/);
    if (m) return m[1].toLowerCase();
  }
  return null;
}

/**
 * Tweet text including emoji: X renders emoji as <img>, with the character in
 * the alt attribute, so a plain textContent read drops them.
 */
export function extractText(root: Element): string {
  let out = "";
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let node: Node | null = walker.currentNode;
  while (node) {
    if (node.nodeType === Node.TEXT_NODE) {
      out += node.nodeValue ?? "";
    } else if (node instanceof HTMLImageElement && node.alt) {
      out += node.alt;
    }
    node = walker.nextNode();
  }
  return out;
}

function isReply(article: Element): boolean {
  // Timeline replies carry a "Replying to @…" context row near the top; on
  // /status/ permalink pages, everything except the focal tweet is a reply.
  const head = (article.textContent ?? "").slice(0, 300);
  if (/(^|\W)Replying to(\W|$)/.test(head)) return true;
  const pageStatus = location.pathname.match(/\/status\/(\d+)/);
  if (pageStatus) {
    const id = extractTweetId(article);
    if (id && id !== pageStatus[1]) return true;
  }
  return false;
}

/**
 * article element → TweetData. Returns null when the article has no scorable
 * text or its identity can't be established.
 */
export function extractTweet(article: Element): TweetData | null {
  // Quote tweets nest a second article; only score the outermost.
  const parentArticle = article.parentElement?.closest(SELECTORS.tweet);
  if (parentArticle) return null;

  const tweetId = extractTweetId(article);
  const handle = extractHandle(article);
  if (!tweetId || !handle) return null;

  // A quote-tweet's inner article also contains tweetText; take the first
  // tweetText that is NOT inside a nested article.
  let textEl: Element | null = null;
  for (const el of article.querySelectorAll(SELECTORS.tweetText)) {
    const owner = el.closest(SELECTORS.tweet);
    if (owner === article) {
      textEl = el;
      break;
    }
  }
  if (!textEl) return null;

  const text = extractText(textEl).trim();
  if (!text) return null;

  return { tweetId, handle, text, isReply: isReply(article) };
}
