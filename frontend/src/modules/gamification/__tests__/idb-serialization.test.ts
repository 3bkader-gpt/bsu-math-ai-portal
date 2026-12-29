import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const backingStore = new Map<string, any>();

vi.mock('idb-keyval', () => ({
  createStore: vi.fn(() => 'mock-store'),
  get: vi.fn(async (key: string) => {
    // Simulate async IDB read latency so unserialized same-tick writes would race
    await new Promise((r) => setTimeout(r, 5));
    const val = backingStore.get(key);
    return val ? structuredClone(val) : undefined;
  }),
  set: vi.fn(async (key: string, val: any) => {
    await new Promise((r) => setTimeout(r, 5));
    backingStore.set(key, structuredClone(val));
  }),
}));

import { enqueueOutboxEvent, getOutboxEvents, removeOutboxEvents } from '../sync/idb';

describe('IDB outbox mutation serialization', () => {
  beforeEach(() => {
    backingStore.clear();
    vi.stubGlobal('window', {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('preserves both exam.diagnosis_clicked and exam.diagnosis_started when enqueued in the same tick', async () => {
    const now = new Date().toISOString();
    await Promise.all([
      enqueueOutboxEvent({
        id: 'evt-clicked',
        type: 'exam.diagnosis_clicked',
        lectureId: 125,
        payload: { attemptId: 'att-1', isRetry: false, is_test: true },
        clientTs: now,
        retryCount: 0,
        enqueuedAt: Date.now(),
      }),
      enqueueOutboxEvent({
        id: 'evt-started',
        type: 'exam.diagnosis_started',
        lectureId: 125,
        payload: { attemptId: 'att-1', is_test: true },
        clientTs: now,
        retryCount: 0,
        enqueuedAt: Date.now(),
      }),
    ]);

    const pending = await getOutboxEvents(25);
    expect(pending.map((p) => p.type)).toEqual([
      'exam.diagnosis_clicked',
      'exam.diagnosis_started',
    ]);
  });

  it('does not drop a newly enqueued event when removeOutboxEvents runs concurrently', async () => {
    const now = new Date().toISOString();
    await enqueueOutboxEvent({
      id: 'evt-1',
      type: 'exam.diagnosis_impression',
      lectureId: 125,
      payload: { attemptId: 'att-2', is_test: true },
      clientTs: now,
      retryCount: 0,
      enqueuedAt: Date.now(),
    });

    await Promise.all([
      removeOutboxEvents(['evt-1']),
      enqueueOutboxEvent({
        id: 'evt-2',
        type: 'exam.diagnosis_clicked',
        lectureId: 125,
        payload: { attemptId: 'att-2', is_test: true },
        clientTs: now,
        retryCount: 0,
        enqueuedAt: Date.now(),
      }),
    ]);

    const pending = await getOutboxEvents(25);
    expect(pending.map((p) => p.id)).toEqual(['evt-2']);
  });
});
