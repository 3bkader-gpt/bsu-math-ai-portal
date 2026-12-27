'use client';

import dynamic from 'next/dynamic';

const MathLabsClient = dynamic(() => import('@/components/labs/MathLabsClient'), {
  ssr: false,
  loading: () => (
    <div
      className="min-h-screen flex items-center justify-center p-6 text-sm font-bold"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-muted)' }}
    >
      جاري تحميل المختبر ثلاثي الأبعاد...
    </div>
  ),
});

export default function MathLabsPage() {
  return <MathLabsClient />;
}
