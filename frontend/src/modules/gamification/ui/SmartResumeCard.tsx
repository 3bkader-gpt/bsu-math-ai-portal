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
      className="group h-full w-full flex flex-col justify-between gap-3 p-4 sm:p-5 rounded-xl border transition-colors hover:border-[var(--border-strong)]"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      <div className="space-y-1.5 min-w-0">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-bold" style={{ color: 'var(--text-muted)' }}>
            كمّل من آخر مرة
          </span>
          {positionLabel && (
            <span className="font-semibold tabular-nums shrink-0" style={{ color: 'var(--accent)' }}>
              {positionLabel}
            </span>
          )}
        </div>
        <h3
          className="text-sm sm:text-[15px] font-extrabold leading-snug line-clamp-2 group-hover:underline"
          style={{ color: 'var(--text-primary)' }}
        >
          {displayName}
        </h3>
        {subjectName && lectureTitle && subjectName !== lectureTitle && (
          <p className="text-xs font-medium truncate" style={{ color: 'var(--text-muted)' }}>
            {subjectName}
          </p>
        )}
      </div>

      <div className="flex items-center justify-end gap-1.5 text-xs font-bold pt-1" style={{ color: 'var(--accent)' }}>
        <span>متابعة للمذاكرة</span>
        <ArrowLeft className="w-3.5 h-3.5 shrink-0 transition-transform group-hover:-translate-x-0.5" />
      </div>
    </Link>
  );
}
