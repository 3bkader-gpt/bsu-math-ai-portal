import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createAppEvent } from '@/shared/events/bus';
import { isCompletedActivity, createInitialGamificationState } from '../core/types';
import { processGamificationEvent } from '../core/reducer';

const {
  enqueueOutboxEventMock,
  getOutboxEventsMock,
  removeOutboxEventsMock,
  incrementRetryCountMock,
  getOutboxCountMock,
  ingestEventsRpcMock,
} = vi.hoisted(() => ({
  enqueueOutboxEventMock: vi.fn().mockResolvedValue(undefined),
  getOutboxEventsMock: vi.fn().mockResolvedValue([]),
  removeOutboxEventsMock: vi.fn().mockResolvedValue(undefined),
  incrementRetryCountMock: vi.fn().mockResolvedValue(undefined),
  getOutboxCountMock: vi.fn().mockResolvedValue(0),
  ingestEventsRpcMock: vi.fn(),
}));

vi.mock('../sync/idb', () => ({
  enqueueOutboxEvent: enqueueOutboxEventMock,
  getOutboxEvents: getOutboxEventsMock,
  removeOutboxEvents: removeOutboxEventsMock,
  incrementRetryCount: incrementRetryCountMock,
  getOutboxCount: getOutboxCountMock,
}));

vi.mock('../supabase/gamification', () => ({
  ingestEventsRpc: ingestEventsRpcMock,
}));

import {
  DIAGNOSIS_TELEMETRY_SYNC_EVENTS,
  shouldSyncEventToServer,
  useGamificationStore,
} from '../store/useGamificationStore';
import { flushOutboxBatch } from '../sync/outbox';

describe('exam.diagnosis_* outbox sync & server ingestion regression', () => {
  const attemptId = 'att-test-1234';

  const diagnosisEvents = [
    createAppEvent(
      'exam.diagnosis_impression',
      {
        lectureId: 124,
        subjectId: 1,
        attemptId,
        totalQuestions: 35,
        wrongCount: 6,
        isMinimalExam: true,
        is_test: true,
      } as any,
      124
    ),
    createAppEvent(
      'exam.diagnosis_clicked',
      {
        lectureId: 124,
        subjectId: 1,
        attemptId,
        totalQuestions: 35,
        wrongCount: 6,
        isRetry: false,
        is_test: true,
      } as any,
      124
    ),
    createAppEvent(
      'exam.diagnosis_started',
      {
        lectureId: 124,
        subjectId: 1,
        attemptId,
        wrongCount: 6,
        is_test: true,
      } as any,
      124
    ),
    createAppEvent(
      'exam.diagnosis_completed',
      {
        lectureId: 124,
        subjectId: 1,
        attemptId,
        durationMs: 4200,
        weakPointCount: 3,
        grounded: true,
        cached: false,
        is_test: true,
      } as any,
      124
    ),
    createAppEvent(
      'exam.diagnosis_failed',
      {
        lectureId: 124,
        subjectId: 1,
        attemptId,
        durationMs: 950,
        errorCategory: 'rate_limited',
        is_test: true,
      } as any,
      124
    ),
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('window', {});
    vi.stubGlobal('navigator', { onLine: true });
    useGamificationStore.setState({
      ...createInitialGamificationState(null),
      isInitialized: true,
      isSyncing: false,
      pendingCount: 0,
      lastSyncedAt: null,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('explicitly allows all 5 exam.diagnosis_* events for server sync without marking them completed activities or awarding XP', () => {
    expect(DIAGNOSIS_TELEMETRY_SYNC_EVENTS.size).toBe(5);
    const initialState = createInitialGamificationState(null);

    for (const ev of diagnosisEvents) {
      expect(shouldSyncEventToServer(ev)).toBe(true);
      expect(isCompletedActivity(ev)).toBe(false);

      const { state: nextState, effects } = processGamificationEvent(initialState, ev);
      expect(nextState.totalXp).toBe(initialState.totalXp);
      expect(nextState.dailyXpEarned).toBe(initialState.dailyXpEarned);
      expect(nextState.currentStreak).toBe(initialState.currentStreak);
      expect(nextState.level).toBe(initialState.level);
      expect(effects).toHaveLength(0);
    }

    // Raw heartbeat events remain excluded from server outbox sync
    const rawProgress = createAppEvent(
      'media.progress',
      { kind: 'video', lectureId: 124, currentSec: 10, totalSec: 600 },
      124
    );
    expect(shouldSyncEventToServer(rawProgress)).toBe(false);
  });

  it('enqueues all 5 exam.diagnosis_* events into the IndexedDB outbox with attemptId, lectureId, and privacy-safe payload intact', () => {
    const dispatch = useGamificationStore.getState().dispatchAppEvent;

    for (const ev of diagnosisEvents) {
      dispatch(ev);
    }

    expect(enqueueOutboxEventMock).toHaveBeenCalledTimes(5);
    expect(useGamificationStore.getState().pendingCount).toBe(5);
    expect(useGamificationStore.getState().totalXp).toBe(0);

    const queuedTypes = enqueueOutboxEventMock.mock.calls.map(([arg]) => arg.type);
    expect(queuedTypes).toEqual([
      'exam.diagnosis_impression',
      'exam.diagnosis_clicked',
      'exam.diagnosis_started',
      'exam.diagnosis_completed',
      'exam.diagnosis_failed',
    ]);

    for (const [queued] of enqueueOutboxEventMock.mock.calls) {
      expect(queued.lectureId).toBe(124);
      expect(queued.payload.attemptId).toBe(attemptId);
      expect(queued.payload.is_test).toBe(true);
      expect(queued.retryCount).toBe(0);
      expect(queued.payload).not.toHaveProperty('questionText');
      expect(queued.payload).not.toHaveProperty('weakPoints');
    }
  });

  it('flushes queued exam.diagnosis_* events to ingestEventsRpc and removes them on server success', async () => {
    const dispatch = useGamificationStore.getState().dispatchAppEvent;
    for (const ev of diagnosisEvents) {
      dispatch(ev);
    }

    const queuedItems = enqueueOutboxEventMock.mock.calls.map(([arg]) => arg);
    getOutboxEventsMock.mockResolvedValueOnce(queuedItems);
    ingestEventsRpcMock.mockResolvedValueOnce({
      success: true,
      awardedXp: 0,
      profile: {
        id: 'test-user',
        nickname: 'test',
        persona: 'boys',
        totalXp: 0,
        level: 1,
        currentStreak: 0,
        longestStreak: 0,
        lastActiveDate: null,
        freezesLeft: 1,
      },
      newBadges: [],
    });

    const flushed = await flushOutboxBatch(25);
    expect(flushed).toBe(true);
    expect(ingestEventsRpcMock).toHaveBeenCalledTimes(1);

    const sentBatch = ingestEventsRpcMock.mock.calls[0][0];
    expect(sentBatch).toHaveLength(5);
    expect(sentBatch.map((e: any) => e.type)).toEqual([
      'exam.diagnosis_impression',
      'exam.diagnosis_clicked',
      'exam.diagnosis_started',
      'exam.diagnosis_completed',
      'exam.diagnosis_failed',
    ]);
    expect(sentBatch[0].payload.attemptId).toBe(attemptId);
    expect(removeOutboxEventsMock).toHaveBeenCalledWith(queuedItems.map((q) => q.id));
    expect(incrementRetryCountMock).not.toHaveBeenCalled();
  });

  it('preserves retry behavior when ingestEventsRpc reports failure for diagnosis events', async () => {
    const ev = diagnosisEvents[1];
    useGamificationStore.getState().dispatchAppEvent(ev);
    const queuedItem = enqueueOutboxEventMock.mock.calls[0][0];

    getOutboxEventsMock.mockResolvedValueOnce([queuedItem]);
    ingestEventsRpcMock.mockResolvedValueOnce({ success: false });

    await flushOutboxBatch(25);
    expect(incrementRetryCountMock).toHaveBeenCalledWith([queuedItem.id]);
    expect(removeOutboxEventsMock).not.toHaveBeenCalled();
  });
});
