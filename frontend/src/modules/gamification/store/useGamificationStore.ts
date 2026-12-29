import { create } from 'zustand';
import {
  GamificationState,
  createInitialGamificationState,
  processGamificationEvent,
  isCompletedActivity,
} from '../core';
import { effectBus } from '@/shared/events/bus';
import type { AppEvent } from '@/shared/events/types';
import { enqueueOutboxEvent, getOutboxCount } from '../sync/idb';
import { IngestRpcResponse } from '../supabase/types';

const STATE_CACHE_KEY = 'bsu_portal_gamification_state_v1';

export interface GamificationStoreState extends GamificationState {
  isInitialized: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt: number | null;

  // Actions
  dispatchAppEvent: (event: AppEvent) => void;
  reconcileWithServer: (response: IngestRpcResponse) => void;
  setSyncing: (isSyncing: boolean) => void;
  initializeFromCacheOrSession: (userId?: string | null) => Promise<void>;
  updatePendingCount: () => Promise<void>;
}

function loadCachedState(userId: string | null = null): GamificationState {
  if (typeof window === 'undefined') {
    return createInitialGamificationState(userId);
  }
  try {
    const raw = localStorage.getItem(STATE_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...createInitialGamificationState(userId),
        ...parsed,
      };
    }
  } catch (err) {
    console.warn('[GamificationStore] Error parsing cached state:', err);
  }
  return createInitialGamificationState(userId);
}

function saveCachedState(state: GamificationState): void {
  if (typeof window === 'undefined') return;
  try {
    const toSave: Partial<GamificationState> = {
      userId: state.userId,
      totalXp: state.totalXp,
      level: state.level,
      currentStreak: state.currentStreak,
      longestStreak: state.longestStreak,
      lastActiveDate: state.lastActiveDate,
      freezesRemaining: state.freezesRemaining,
      unlockedBadges: state.unlockedBadges,
      dailyDate: state.dailyDate,
      dailyXpEarned: state.dailyXpEarned,
      audioCompletedCount: state.audioCompletedCount,
      videoCompletedCount: state.videoCompletedCount,
      decksCompletedCount: state.decksCompletedCount,
      lecturesCompletedCount: state.lecturesCompletedCount,
    };
    localStorage.setItem(STATE_CACHE_KEY, JSON.stringify(toSave));
  } catch (err) {
    console.warn('[GamificationStore] Error saving cached state:', err);
  }
}

export const DIAGNOSIS_TELEMETRY_SYNC_EVENTS = new Set<AppEvent['type']>([
  'exam.diagnosis_impression',
  'exam.diagnosis_clicked',
  'exam.diagnosis_started',
  'exam.diagnosis_completed',
  'exam.diagnosis_failed',
]);

/**
 * Determines whether an AppEvent should be enqueued into the persistent
 * IndexedDB outbox for server ingestion via `ingest_events`.
 *
 * Diagnosis funnel events are explicitly allowed for analytics without
 * being classified as completed activities or awarding gamification XP.
 */
export function shouldSyncEventToServer(event: AppEvent): boolean {
  return (
    isCompletedActivity(event) ||
    event.type === 'quiz.perfect_score' ||
    event.type === 'quiz.question_answered' ||
    event.type === 'quiz.mistake_reviewed' ||
    DIAGNOSIS_TELEMETRY_SYNC_EVENTS.has(event.type)
  );
}

export const useGamificationStore = create<GamificationStoreState>(
  (set, get) => ({
    ...createInitialGamificationState(null),
    isInitialized: false,
    isSyncing: false,
    pendingCount: 0,
    lastSyncedAt: null,

    dispatchAppEvent: (event: AppEvent) => {
      const currentState = get();

      // 1. Pure Reducer evaluation (0ms, 100% pure)
      const { state: nextState, effects } = processGamificationEvent(
        currentState,
        event
      );

      // 2. Persist to cache
      saveCachedState(nextState);

      // 3. Emit all effects imperatively onto effectBus for UI fanfares
      effects.forEach((eff) => {
        effectBus.emit(eff.type as any, eff as any);
      });

      // 4. Enqueue event into persistent IndexedDB outbox for verified milestones, quiz telemetry, and diagnosis funnel
      const shouldSyncToServer = shouldSyncEventToServer(event);

      if (shouldSyncToServer) {
        set({
          ...nextState,
          pendingCount: currentState.pendingCount + 1,
        });

        enqueueOutboxEvent({
          id: event.meta?.id || crypto.randomUUID(),
          type: event.type,
          lectureId: event.meta?.lectureId || null,
          payload: event.payload as Record<string, any>,
          clientTs: event.meta?.timestamp
            ? new Date(event.meta.timestamp).toISOString()
            : new Date().toISOString(),
          retryCount: 0,
          enqueuedAt: Date.now(),
        }).catch((err) => {
          console.error('[GamificationStore] Failed to enqueue to outbox:', err);
        });
      } else {
        set({
          ...nextState,
        });
      }
    },

    reconcileWithServer: (response: IngestRpcResponse) => {
      if (!response || !response.success || !response.profile) return;

      const p = response.profile;
      const current = get();

      // Merge authoritative server values
      const reconciled: Partial<GamificationStoreState> = {
        totalXp: Math.max(current.totalXp, p.totalXp),
        level: Math.max(current.level, p.level),
        currentStreak: p.currentStreak,
        longestStreak: Math.max(current.longestStreak, p.longestStreak),
        lastActiveDate: p.lastActiveDate,
        freezesRemaining: p.freezesLeft,
        lastSyncedAt: Date.now(),
      };

      // Merge newly unlocked badges
      if (response.newBadges && response.newBadges.length > 0) {
        const badgeSet = new Set([
          ...current.unlockedBadges,
          ...response.newBadges,
        ]);
        reconciled.unlockedBadges = Array.from(badgeSet);
      }

      set(reconciled as any);
      saveCachedState(get());

      // Update remaining outbox count
      getOutboxCount().then((count) => {
        set({ pendingCount: count });
      });
    },

    setSyncing: (isSyncing: boolean) => {
      set({ isSyncing });
    },

    initializeFromCacheOrSession: async (userId: string | null = null) => {
      const cached = loadCachedState(userId);
      const count = await getOutboxCount();

      set({
        ...cached,
        isInitialized: true,
        pendingCount: count,
      });
    },

    updatePendingCount: async () => {
      const count = await getOutboxCount();
      set({ pendingCount: count });
    },
  })
);

// Atomic fine-grained selectors
export const useTotalXp = () => useGamificationStore((s) => s.totalXp);
export const useLevel = () => useGamificationStore((s) => s.level);
export const useStreak = () => useGamificationStore((s) => s.currentStreak);
export const useLongestStreak = () =>
  useGamificationStore((s) => s.longestStreak);
export const useBadges = () => useGamificationStore((s) => s.unlockedBadges);
export const usePendingCount = () =>
  useGamificationStore((s) => s.pendingCount);
export const useIsSyncing = () => useGamificationStore((s) => s.isSyncing);
