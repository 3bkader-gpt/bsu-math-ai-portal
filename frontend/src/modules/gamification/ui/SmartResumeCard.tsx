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
      className="group w-full flex items-center justify-between gap-3 px-4 min-h-[44px] py-2 rounded-xl border transition-colors hover:border-[var(--border-strong)]"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="min-w-0 flex items-center gap-2 text-xs sm:text-[13px] truncate">
        <span className="shrink-0 font-bold" style={{ color: 'var(--text-muted)' }}>
          كمّل من آخر مرة:
        </span>
        <span className="font-extrabold truncate" style={{ color: 'var(--text-primary)' }}>
          {displayName}
        </span>
        {positionLabel && (
          <>
            <span className="opacity-40 shrink-0">·</span>
            <span className="shrink-0 font-semibold tabular-nums" style={{ color: 'var(--accent)' }}>
              {positionLabel}
            </span>
          </>
        )}
      </div>
      <ArrowLeft
        className="w-4 h-4 shrink-0 transition-transform group-hover:-translate-x-0.5"
        style={{ color: 'var(--text-muted)' }}
      />
    </Link>
  );
}
