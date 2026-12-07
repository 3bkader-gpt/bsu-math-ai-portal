'use client';

import { supabase } from '@/modules/gamification/supabase/client';
import { ingestEventsRpc } from '@/modules/gamification/supabase/gamification';

export type FinalsEventType =
  | 'finals_visit'
  | 'finals_pdf_open'
  | 'finals_video_play'
  | 'finals_chapter_done';

function generateUuid(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {}
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Fire-and-forget telemetry for Finals Mode pages so visits, PDF opens,
 * video plays, and chapter completions are recorded in `activity_events`
 * and `daily_activity` in Supabase.
 */
export function trackFinalsActivity(
  type: FinalsEventType,
  payload: Record<string, any> = {},
  dedupeKey?: string
): void {
  if (typeof window === 'undefined') return;

  if (dedupeKey) {
    try {
      const key = `bsu_finals_ev_${dedupeKey}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {}
  }

  void (async () => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData?.session) {
        await supabase.auth.signInAnonymously();
      }
      await ingestEventsRpc([
        {
          id: generateUuid(),
          type,
          lectureId: null,
          payload,
          clientTs: new Date().toISOString(),
        },
      ]);
    } catch {
      // Never block or disrupt student UI on telemetry errors
    }
  })();
}
