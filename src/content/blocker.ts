/**
 * Block-flow automation — implemented in a later step.
 * For now every attempt reports failure so the UI degrades gracefully.
 */
export async function blockAuthor(_article: HTMLElement, _handle: string): Promise<boolean> {
  return false;
}
