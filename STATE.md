# STATE.md — BSU Math AI Portal

## 1. Current Goal
Pre-release safety verification, study-experience polish, streaming DB-session fix, notifications polling optimization, and documentation cleanup are **COMPLETE & VERIFIED LOCALLY (GO)**. Ready for owner review, logical commits, migration rollout (`20261228_lecture_replacements.sql`), and deployment.

## 2. Completed (Uncommitted Working Tree — Verified Locally)
- **Study-Experience Polish & Cleanup:**
  - Long Arabic exam titles on mobile (`320px`/`390px`) scaled without hiding text ([lecture/page.tsx](frontend/src/app/lecture/page.tsx), [LectureQuizEngine.tsx](frontend/src/components/lecture/LectureQuizEngine.tsx)); gated `q.steps` with `!isMinimalExam`; fixed quiz reload progress restoration, `حاول تاني` retry scoring, and modal keyboard guards.
  - Fixed NotebookLM Python-repr `flashcardContentBlock` unwrapping & LaTeX-safe unescaping (`\theta`, `\neq`, `\nabla`, `\rho`, `\times`, `\vec{r}`, `\hat{e}_r`, `\n`) in [lecture-utils.ts](frontend/src/lib/lecture-utils.ts) + fixed `FlashcardsViewer` stale closure, React setState-in-render warning, ARIA/keyboard nav, and `initialCardIndex` restoration ([FlashcardsViewer.tsx](frontend/src/components/FlashcardsViewer.tsx)).
  - Fixed cross-lecture resume leakage ([resumeManager.ts](frontend/src/modules/gamification/resume/resumeManager.ts)), `MistakeNotebookModal` post-review guard/Escape/LaTeX explanation ([MistakeNotebookModal.tsx](frontend/src/modules/gamification/ui/MistakeNotebookModal.tsx)), audio tab-switch pause/speed sync, and PDF HTTP error reporting.
  - Removed 4 unused frontend components (`DailyMicroHookCard.tsx`, `YoutubePlayerModal.tsx`, `SubjectFinalsPackStrip.tsx`, `StaplePin3D.tsx` + dead import); added [study-experience-regression.test.ts](frontend/src/lib/__tests__/study-experience-regression.test.ts).
- **Streaming DB-Session Lifecycle & Notifications Optimization (Local, Not Yet Deployed):**
  - [app/routes/stream.py](app/routes/stream.py): Replaced `Depends(get_db)` on `/api/stream/{asset_id}` with short-lived `_load_media_asset_snapshot(...)` returning a frozen `_MediaAssetSnapshot` and ending/closing the DB session before any disk/Telethon/Bot API streaming begins; verified with [test_stream_db_lifecycle.py](tests/test_stream_db_lifecycle.py) and disposable PostgreSQL 16 (`pool_size=1, max_overflow=0`, 4 concurrent slow streams + concurrent DB query, `checkedout=0`).
  - [app/routes/notifications.py](app/routes/notifications.py) & [notification_service.py](app/services/notification_service.py): Added bounded 20s process-local TTL cache (`max_entries=64`, reference-counted single-flight locks, post-commit invalidation in `record_notification`); cache hits open 0 DB sessions (local test: 10 polls → 1 query, 8 concurrent cold misses → 1 query). Added visibility-aware polling in [visibilityPolling.ts](frontend/src/lib/visibilityPolling.ts) & [NotificationBell.tsx](frontend/src/components/NotificationBell.tsx) ([test_notifications_cache.py](tests/test_notifications_cache.py), [visibility-polling.test.ts](frontend/src/lib/__tests__/visibility-polling.test.ts)).
- **Backend Atomic Replacement, PostgreSQL 16 & Docker Verification:**
  - Bounded `sqlalchemy>=2.0.28,<2.1` in [requirements.txt](requirements.txt) (inherited by [requirements-worker.txt](requirements-worker.txt)) + [test_db_driver_compat.py](tests/test_db_driver_compat.py).
  - Verified on disposable PostgreSQL 16.16 + fresh Docker build (`sqlalchemy==2.0.59`, `psycopg2==2.9.13`, `ffmpeg 7.1.6`): plain `postgresql://` boot, `20261228_lecture_replacements.sql` idempotency, RLS (`relrowsecurity=true`, 0 policies, `anon`/`authenticated` denied, `service_role` `SELECT/INSERT/UPDATE`), real `FOR UPDATE` concurrency, stale-worker `Superseded`, and real `ffmpeg` atomic publication.
- **Verification Status:**
  - Frontend: `npm run typecheck` (0 errors), `npm test` (**21/21 files, 163/163 passed**), `npm run build` (**18/18 static routes**).
  - Backend: isolated `pytest` (**14 files, 105/105 passed**).
  - Pre-deployment production usage baseline saved (read-only) for post-deployment comparison; production impact of local fixes remains to be measured after deployment.

## 3. In Progress / Production Rollout Prerequisites
- All changes remain uncommitted locally by owner instruction.
- Before backend deploy: (1) verify `which ffmpeg` on AWS Lightsail + local worker host; (2) drain/pause workers and apply [20261228_lecture_replacements.sql](supabase/migrations/20261228_lecture_replacements.sql) as table owner; (3) upgrade API + workers together (retain `lecture_replacements` on rollback); (4) confirm exact Supavisor Session Pooler `pool_size` in Supabase Dashboard before any future pool tuning.
- **Next cohort exam:** **ديناميكا (٢) (`subjectId: 6`, exam `12/31`)**.

## 4. Exact Next Step
1. Commit the verified working tree in logical commits, apply `20261228_lecture_replacements.sql`, deploy API + workers + frontend, and compare post-deployment metrics against the saved pre-deployment baseline.
