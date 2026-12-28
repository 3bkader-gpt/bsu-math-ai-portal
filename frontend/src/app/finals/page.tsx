'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Legacy route redirect: /finals -> /finals/schedule
 * Subjects now live in one unified catalog on Home (/) and one unified page per subject (/subject?id=X).
 */
export default function FinalsHubRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/finals/schedule');
  }, [router]);

  return (
    <div
      dir="rtl"
      className="min-h-screen flex items-center justify-center text-sm font-semibold"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-muted)' }}
    >
      جاري فتح خطة الامتحانات...
    </div>
  );
}
