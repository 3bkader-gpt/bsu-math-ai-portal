'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { FINALS_SUBJECTS, getFinalsSubjectById } from '@/data/finals-plan';

/**
 * Legacy route redirect: /finals/subject?id=X&mode=... -> unified /subject?id=X
 * Preserves all existing push notification, WhatsApp, and search links.
 */
export default function FinalsSubjectRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const idParam = Number(params.get('id'));
      const resolvedId =
        Number.isFinite(idParam) && getFinalsSubjectById(idParam)
          ? idParam
          : FINALS_SUBJECTS[0].subjectId;
      const modeParam = params.get('mode');
      const tabSuffix =
        modeParam === 'full'
          ? '&tab=chapters'
          : modeParam === 'rescue'
          ? '&tab=exam-night'
          : '';
      router.replace(`/subject?id=${resolvedId}${tabSuffix}`);
    } catch {
      router.replace('/');
    }
  }, [router]);

  return (
    <div
      dir="rtl"
      className="min-h-screen flex items-center justify-center text-sm font-semibold"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-muted)' }}
    >
      جاري فتح صفحة المادة...
    </div>
  );
}
