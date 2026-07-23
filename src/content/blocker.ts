import { SELECTORS } from "./extract";

// Localized "block" words for the menu-item fallback when data-testids drift.
// The @handle co-occurrence check is the real safety; this list just narrows it.
const BLOCK_WORDS = [
  "block",
  "bloquear",
  "bloquer",
  "blockieren",
  "blocca",
  "blokkeer",
  "заблокировать",
  "ブロック",
  "차단",
  "屏蔽",
  "封鎖",
];

let inFlight = false;

function dispatchClick(el: Element): void {
  const opts = { bubbles: true, cancelable: true, view: window };
  el.dispatchEvent(new PointerEvent("pointerdown", opts));
  el.dispatchEvent(new MouseEvent("mousedown", opts));
  el.dispatchEvent(new PointerEvent("pointerup", opts));
  el.dispatchEvent(new MouseEvent("mouseup", opts));
  el.dispatchEvent(new MouseEvent("click", opts));
}

function waitFor<T extends Element>(
  find: () => T | null,
  timeoutMs: number,
): Promise<T | null> {
  return new Promise((resolve) => {
    const existing = find();
    if (existing) {
      resolve(existing);
      return;
    }
    const timer = setTimeout(() => {
      observer.disconnect();
      resolve(null);
    }, timeoutMs);
    const observer = new MutationObserver(() => {
      const el = find();
      if (el) {
        clearTimeout(timer);
        observer.disconnect();
        resolve(el);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
}

function waitForGone(el: Element, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (!el.isConnected) {
      resolve(true);
      return;
    }
    const timer = setTimeout(() => {
      observer.disconnect();
      resolve(!el.isConnected);
    }, timeoutMs);
    const observer = new MutationObserver(() => {
      if (!el.isConnected) {
        clearTimeout(timer);
        observer.disconnect();
        resolve(true);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
}

function pressEscape(): void {
  const opts = { key: "Escape", code: "Escape", keyCode: 27, bubbles: true };
  document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", opts));
  document.body.dispatchEvent(new KeyboardEvent("keydown", opts));
}

function findBlockMenuItem(handle: string): HTMLElement | null {
  // Primary: X's own testid inside the open dropdown.
  const primary = document.querySelector<HTMLElement>(
    `${SELECTORS.dropdown} ${SELECTORS.blockItem}`,
  );
  if (primary) return primary;

  // Fallback: a menuitem that mentions BOTH a block-word and the exact handle.
  // Never click a menu item that doesn't name the account we're blocking —
  // a mis-click here could mute or report instead.
  const needle = `@${handle.toLowerCase()}`;
  for (const item of document.querySelectorAll<HTMLElement>('[role="menuitem"]')) {
    const text = (item.textContent ?? "").toLowerCase();
    if (text.includes(needle) && BLOCK_WORDS.some((w) => text.includes(w))) {
      return item;
    }
  }
  return null;
}

function findConfirmButton(handle: string): HTMLElement | null {
  const primary = document.querySelector<HTMLElement>(SELECTORS.confirmButton);
  if (primary) return primary;

  // Fallback: inside the confirmation dialog, the non-cancel button — but only
  // when the dialog text names the handle we're blocking.
  const dialog =
    document.querySelector<HTMLElement>(SELECTORS.confirmSheet) ??
    document.querySelector<HTMLElement>('[role="alertdialog"]');
  if (!dialog) return null;
  const text = (dialog.textContent ?? "").toLowerCase();
  if (!text.includes(`@${handle.toLowerCase()}`)) return null;
  const cancel = dialog.querySelector(SELECTORS.cancelButton);
  for (const btn of dialog.querySelectorAll<HTMLElement>('[role="button"], button')) {
    if (btn !== cancel && !cancel?.contains(btn)) return btn;
  }
  return null;
}

/**
 * Drive X's own block flow for the author of the given tweet article:
 * ⋯ menu → Block @handle → confirm. Resolves true only when the confirmation
 * dialog was accepted and closed. One operation at a time.
 */
export async function blockAuthor(article: HTMLElement, handle: string): Promise<boolean> {
  if (inFlight) return false;
  inFlight = true;
  try {
    const caret = article.querySelector<HTMLElement>(SELECTORS.caret);
    if (!caret) return false;

    dispatchClick(caret);
    const menuItem = await waitFor(() => findBlockMenuItem(handle), 2000);
    if (!menuItem) {
      pressEscape();
      return false;
    }

    dispatchClick(menuItem);
    const confirm = await waitFor(() => findConfirmButton(handle), 2000);
    if (!confirm) {
      pressEscape();
      return false;
    }

    dispatchClick(confirm);
    const closed = await waitForGone(confirm, 2000);
    if (!closed) {
      pressEscape();
      return false;
    }
    return true;
  } catch {
    pressEscape();
    return false;
  } finally {
    inFlight = false;
  }
}
