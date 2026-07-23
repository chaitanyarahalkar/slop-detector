import type { Verdict } from "../core/types";

export interface OverlayCallbacks {
  onBlock: (article: HTMLElement, handle: string, badge: HTMLElement) => void;
  onAllow: (handle: string) => void;
}

const BADGE_CLASS = "slop-badge";
const FLAG_CLASS = "slop-flagged";

export function removeOverlay(article: HTMLElement): void {
  article.classList.remove(FLAG_CLASS, "slop-blocked");
  article.querySelectorAll(`[data-slop-ui]`).forEach((el) => el.remove());
}

export function removeAllOverlays(): void {
  document.querySelectorAll<HTMLElement>(`.${FLAG_CLASS}, .slop-blocked`).forEach((a) => {
    removeOverlay(a);
  });
}

/**
 * Mark a flagged tweet: tint + badge; badge opens a popover with the reasons,
 * a one-click "Block @handle" button, and a "Not slop" dismissal.
 */
export function applyOverlay(
  article: HTMLElement,
  handle: string,
  verdict: Verdict,
  cb: OverlayCallbacks,
): void {
  removeOverlay(article);
  article.classList.add(FLAG_CLASS);

  const badge = document.createElement("div");
  badge.dataset.slopUi = "1";
  badge.className = BADGE_CLASS;
  const icon = verdict.source === "llm" ? "✦" : "⚡";
  badge.innerHTML = `
    <button type="button" class="slop-badge-btn" title="Why was this flagged?">
      ⚠ Slop ${verdict.score} <span class="slop-src">${icon}</span>
    </button>
    <div class="slop-popover" hidden>
      <div class="slop-popover-title">Flagged as likely AI slop (${
        verdict.source === "llm" ? "AI-verified" : "heuristic"
      })</div>
      <ul class="slop-reasons">${verdict.reasons
        .map((r) => `<li>${escapeHtml(r)}</li>`)
        .join("")}</ul>
      <div class="slop-actions">
        <button type="button" class="slop-block-btn">Block @${escapeHtml(handle)}</button>
        <button type="button" class="slop-dismiss-btn">Not slop</button>
      </div>
      <a href="#" class="slop-allow-link">Always allow @${escapeHtml(handle)}</a>
    </div>
  `;

  const popover = badge.querySelector<HTMLElement>(".slop-popover")!;
  badge.querySelector<HTMLButtonElement>(".slop-badge-btn")!.addEventListener("click", (e) => {
    e.stopPropagation();
    popover.hidden = !popover.hidden;
  });
  badge.querySelector<HTMLButtonElement>(".slop-block-btn")!.addEventListener("click", (e) => {
    e.stopPropagation();
    cb.onBlock(article, handle, badge);
  });
  badge.querySelector<HTMLButtonElement>(".slop-dismiss-btn")!.addEventListener("click", (e) => {
    e.stopPropagation();
    removeOverlay(article);
  });
  badge.querySelector<HTMLAnchorElement>(".slop-allow-link")!.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    cb.onAllow(handle);
    removeOverlay(article);
  });

  // Position relative to the article.
  const style = getComputedStyle(article);
  if (style.position === "static") article.style.position = "relative";
  article.appendChild(badge);
}

export type BlockState = "working" | "done" | "failed";

export function setBlockState(badge: HTMLElement, state: BlockState, handle: string): void {
  const btn = badge.querySelector<HTMLButtonElement>(".slop-block-btn");
  if (!btn) return;
  switch (state) {
    case "working":
      btn.disabled = true;
      btn.textContent = "Blocking…";
      break;
    case "done": {
      btn.disabled = true;
      btn.textContent = "Blocked ✓";
      const article = badge.closest<HTMLElement>("article");
      article?.classList.add("slop-blocked");
      break;
    }
    case "failed":
      btn.disabled = false;
      btn.textContent = `Block @${handle}`;
      btn.title = "Couldn't complete automatically — use the ⋯ menu on the post";
      showToast(badge, "Couldn't complete — use the post's ⋯ menu");
      break;
  }
}

function showToast(near: HTMLElement, message: string): void {
  const toast = document.createElement("div");
  toast.dataset.slopUi = "1";
  toast.className = "slop-toast";
  toast.textContent = message;
  near.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}

function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
