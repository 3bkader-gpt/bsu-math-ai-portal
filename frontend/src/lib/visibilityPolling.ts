/**
 * Visibility-aware polling helper:
 * - Runs immediately on start (when document is visible, or always on initial mount).
 * - Skips scheduled interval polls while `document.visibilityState === 'hidden'`.
 * - Refreshes promptly when the tab transitions from hidden back to visible.
 */
export function startVisibilityAwarePolling(
  pollFn: () => void,
  intervalMs: number,
  doc: Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'> | undefined =
    typeof document !== 'undefined' ? document : undefined
): () => void {
  pollFn();

  let wasHidden = doc ? doc.visibilityState === 'hidden' : false;

  const intervalId = setInterval(() => {
    if (doc && doc.visibilityState === 'hidden') {
      wasHidden = true;
      return;
    }
    pollFn();
  }, intervalMs);

  const handleVisibilityChange = () => {
    if (!doc) return;
    if (doc.visibilityState === 'hidden') {
      wasHidden = true;
    } else if (wasHidden && doc.visibilityState === 'visible') {
      wasHidden = false;
      pollFn();
    }
  };

  doc?.addEventListener('visibilitychange', handleVisibilityChange);

  return () => {
    clearInterval(intervalId);
    doc?.removeEventListener('visibilitychange', handleVisibilityChange);
  };
}
