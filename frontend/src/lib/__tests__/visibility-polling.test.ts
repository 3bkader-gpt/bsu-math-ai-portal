import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { startVisibilityAwarePolling } from '@/lib/visibilityPolling';

describe('startVisibilityAwarePolling', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function createFakeDocument(initialState: DocumentVisibilityState = 'visible') {
    let state = initialState;
    const listeners = new Set<EventListener>();
    return {
      get visibilityState() {
        return state;
      },
      addEventListener(type: string, cb: EventListener) {
        if (type === 'visibilitychange') listeners.add(cb);
      },
      removeEventListener(type: string, cb: EventListener) {
        if (type === 'visibilitychange') listeners.delete(cb);
      },
      setVisibility(next: DocumentVisibilityState) {
        state = next;
        listeners.forEach((cb) => cb({} as Event));
      },
      listenerCount() {
        return listeners.size;
      },
    };
  }

  it('polls on start and interval while visible, pauses when hidden, and refreshes promptly on return', () => {
    const doc = createFakeDocument('visible');
    const pollFn = vi.fn();

    const stop = startVisibilityAwarePolling(pollFn, 60_000, doc as unknown as Document);
    expect(pollFn).toHaveBeenCalledTimes(1);

    // 1 minute while visible -> polls
    vi.advanceTimersByTime(60_000);
    expect(pollFn).toHaveBeenCalledTimes(2);

    // Tab becomes hidden -> 3 minutes pass with 0 polls
    doc.setVisibility('hidden');
    vi.advanceTimersByTime(180_000);
    expect(pollFn).toHaveBeenCalledTimes(2);

    // Tab returns to visible -> refreshes promptly
    doc.setVisibility('visible');
    expect(pollFn).toHaveBeenCalledTimes(3);

    // Subsequent interval while visible resumes normally
    vi.advanceTimersByTime(60_000);
    expect(pollFn).toHaveBeenCalledTimes(4);

    // Cleanup stops timers and removes listener
    stop();
    expect(doc.listenerCount()).toBe(0);
    vi.advanceTimersByTime(120_000);
    expect(pollFn).toHaveBeenCalledTimes(4);
  });
});
