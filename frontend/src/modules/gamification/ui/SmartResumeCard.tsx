'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getLocalResumeState, fetchRemoteResumeState, ResumeState } from '../resume';
import { trackSessionFirstAction } from '@/modules/telemetry';

function formatMinutesSeconds(totalSec?: number): string {
  if (!totalSec || totalSec <= 0) return '00:00';
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function SmartResumeCard() {
  const [resume, setResume] = useState<ResumeState | null>(null);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);

    const local = getLocalResumeState();
    if (local) setResume(local);

    fetchRemoteResumeState().then((remote) => {
      if (remote) setResume(remote);
    });

    const handleUpdate = (e: any) => {
      if (e.detail) setResume(e.detail);
    };

    window.addEventListener('bsu_resume_updated', handleUpdate);
    return () => window.removeEventListener('bsu_resume_updated', handleUpdate);
  }, []);

  if (!isMounted || !resume) {
    return null;
  }

  const {
    lectureId,
    subjectName,
    lectureTitle,
    lastTab,
    audioSec,
    videoSec,
    cardIndex,
    quizQuestionIndex,
    quizTotal,
  } = resume;

  let targetUrl = `/lecture?id=${lectureId}&tab=${lastTab}`;
  let positionLabel = '';

  if (lastTab === 'audio' && audioSec) {
    targetUrl += `&t=${audioSec}`;
    positionLabel = `دقيقة ${formatMinutesSeconds(audioSec)}`;
  } else if (lastTab === 'video' && videoSec) {
    targetUrl += `&t=${videoSec}`;
    positionLabel = `دقيقة ${formatMinutesSeconds(videoSec)}`;
  } else if (lastTab === 'quiz') {
    if (typeof quizQuestionIndex === 'number' && typeof quizTotal === 'number' && quizTotal > 0) {
      const qNum = Math.min(quizTotal, quizQuestionIndex + 1);
      targetUrl += `&q=${qNum}`;
      positionLabel = `سؤال ${qNum}/${quizTotal}`;
    } else {
      positionLabel = 'الكويز';
    }
  } else if (lastTab === 'flashcards') {
    positionLabel = `بطاقة ${(cardIndex || 0) + 1}`;
  } else if (lastTab === 'mindmap') {
    positionLabel = 'الخريطة الذهنية';
  } else {
    positionLabel = 'الزتونة';
  }

  const displayName = lectureTitle || (subjectName ? `${subjectName}` : `المحاضرة ${resume.lectureNum || lectureId}`);

  const handleResumeClick = () => {
    const sessionStart = sessionStorage.getItem('bsu_session_start_ts');
    const sessionId = sessionStorage.getItem('bsu_session_id') || 'sess-anonymous';
    const timeToFirstActionMs = sessionStart ? Math.max(0, Date.now() - parseInt(sessionStart, 10)) : 1500;
    trackSessionFirstAction(sessionId, `smart_resume_${lastTab}`, timeToFirstActionMs);
  };

  return (
    <Link
      href={targetUrl}
      onClick={handleResumeClick}
      className="group w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[8px] border transition-colors hover:border-[var(--border-strong)]"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold">
          <span style={{ color: 'var(--text-muted)' }}>كمّل من آخر مرة</span>
          {positionLabel && (
            <>
              <span className="opacity-40">·</span>
              <span className="tabular-nums" style={{ color: 'var(--accent)' }}>
                {positionLabel}
              </span>
            </>
          )}
        </div>
        <div
          className="text-[13px] sm:text-sm font-bold leading-snug line-clamp-2 group-hover:underline"
          style={{ color: 'var(--text-primary)' }}
        >
          {displayName}
        </div>
      </div>

      <span
        className="inline-flex items-center gap-1 text-xs font-bold shrink-0"
        style={{ color: 'var(--accent)' }}
      >
        <span className="hidden xs:inline">متابعة</span>
        <ArrowLeft className="w-3.5 h-3.5 shrink-0 transition-transform group-hover:-translate-x-0.5" />
      </span>
    </Link>
  );
}
