import { supabase } from '@/modules/gamification/supabase/client';
import { ingestEventsRpc } from '@/modules/gamification/supabase/gamification';

export type FinalsEventType =
  | 'finals_page_view'
  | 'finals_subject_view'
  | 'finals_pdf_open'
  | 'finals_video_play'
  | 'finals_chapter_done';

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Fire-and-forget telemetry for Finals Mode pages.
 * Ensures an anonymous Supabase session exists and sends an event to `ingest_events`
 * so `activity_events` and `daily_activity` reflect real Finals usage.
 */
export async function trackFinalsEvent(
  type: FinalsEventType,
  payload: Record<string, unknown> = {}
): Promise<void> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      await supabase.auth.signInAnonymously();
    }

    await ingestEventsRpc([
      {
        id: makeUuid(),
        type,
        lectureId: null,
        payload,
        clientTs: new Date().toISOString(),
      },
    ]);
  } catch {
    // Never interrupt student UX if analytics/network fails
  }
}
