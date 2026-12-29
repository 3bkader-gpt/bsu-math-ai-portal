# STATE.md — BSU Math AI Portal

## 1. Current Goal
All Dec 28–29 exam-night reliability, UX, PDF classification, quiz hint/steps separation, student issue-reporting, and diagnosis telemetry releases are **LIVE & VERIFIED ON PRODUCTION**. Next priority: monitor post-deployment metrics vs. the pre-deployment baseline and prepare for **ديناميكا (٢) (`subjectId: 6`, exam `12/31`)**.

## 2. Completed & Deployed (Dec 28–29, 2026 — Egypt Time UTC+2)
- **`eea7144` (2026-12-29 01:22 UTC+2 | AWS + CF Pages + Supabase):**
  - Applied `20261228_lecture_replacements.sql` on Supabase (`23:20:59Z`); bounded `sqlalchemy>=2.0.28,<2.1`; consolidated canonical docs (35 → 16 `.md` files).
  - Fixed streaming DB-session leak in [app/routes/stream.py](app/routes/stream.py) (short-lived `_MediaAssetSnapshot` closed before streaming) and added 20s bounded single-flight TTL cache in [app/routes/notifications.py](app/routes/notifications.py) + visibility-aware polling in [NotificationBell.tsx](frontend/src/components/NotificationBell.tsx).
  - Shipped study-experience polish (mobile exam titles, LaTeX-safe flashcard unwrapping, quiz resume/retry, removed 4 unused components) and published global notification `#56`.
- **`d37ed4e` (2026-12-29 01:41 UTC+2 | CF Pages `8101c61b`):**
  - Systemic PDF labeling fix in [lecture-utils.ts](frontend/src/lib/lecture-utils.ts) (`getOriginalPdfDetails`) + [pdf-labeling.test.ts](frontend/src/lib/__tests__/pdf-labeling.test.ts): fixed all 16 misclassified assets (incl. Lecture 128 rescue capsule), upgraded 59 book extract titles, preserved 39 legacy `lecN.pdf` handwritten notebooks.
- **`c07e516` (2026-12-29 01:54 UTC+2 | CF Pages `53a32294`):**
  - Separated exam-night optional pre-answer `تلميح` (`q.hint`) from post-answer **`شرح الإجابة`** (`q.steps`) and **`مرجع المراجعة`** (`q.hint`) via `resolveQuizDisplaySlots()` in [lecture-utils.ts](frontend/src/lib/lecture-utils.ts), [LectureQuizEngine.tsx](frontend/src/components/lecture/LectureQuizEngine.tsx), and [km-quiz-steps-hint.test.ts](frontend/src/lib/__tests__/km-quiz-steps-hint.test.ts). Verified across all 6 KM exam routes (`124, 125, 126, 127, 129, 130`).
- **`a92037b` (2026-12-29 02:10 UTC+2 | AWS + CF Pages `b0274b4d`):**
  - Added Arabic-first **«بلّغ عن مشكلة»** widget ([IssueReportWidget.tsx](frontend/src/components/IssueReportWidget.tsx), [issue-report.ts](frontend/src/lib/issue-report.ts), [issue-report.test.ts](frontend/src/lib/__tests__/issue-report.test.ts)) and isolated `POST /api/reports/issue` ([issue_reports.py](app/routes/issue_reports.py), [test_issue_reports.py](tests/test_issue_reports.py)) delivering to dedicated private Telegram bot (`REPORT_TELEGRAM_BOT_TOKEN` / `REPORT_TELEGRAM_CHAT_ID`, `.env` mode `0600`). Verified end-to-end on production.
- **`50ba519` (2026-12-29 02:39 UTC+2 | CF Pages `af481ea6`, frontend-only):**
  - Added privacy-safe, non-blocking funnel telemetry (`exam.diagnosis_impression`, `_clicked`, `_started`, `_completed`, `_failed`) via existing `activity_events` / `ingest_events` pipeline ([diagnosis-telemetry.ts](frontend/src/lib/diagnosis-telemetry.ts), [collector.ts](frontend/src/modules/telemetry/collector.ts), [GamificationHost.tsx](frontend/src/modules/gamification/ui/GamificationHost.tsx), [LectureQuizEngine.tsx](frontend/src/components/lecture/LectureQuizEngine.tsx), [diagnosis-telemetry.test.ts](frontend/src/lib/__tests__/diagnosis-telemetry.test.ts)) and elevated the mobile «تحليل نقاط ضعفي» CTA.
- **Verified Baselines & Test Suites:**
  - Frontend: `typecheck` PASS, Vitest **25/25 files (182/182)** PASS, `next build` **18/18** routes PASS.
  - Backend: isolated `pytest` **111/111** PASS.
  - Pre-deploy usage baseline saved in session artifacts; baseline «تحليل نقاط ضعفي» usage prior to telemetry launch: **5 distinct external students, 5/5 HTTP 200 OK** (last used `2026-12-29 00:36:57` UTC+2).

## 3. Rollback Points & Known Limitations
- **Rollback Points:** Frontend previous stable `b0274b4d` (`a92037b`); Backend previous stable `eea7144` (never drop `lecture_replacements` on rollback).
- **Known Limitations:**
  - `id=545` (lec 88, `محاضرة_4_فيزياء.pdf`) shares underlying storage file with `id=469` (left untouched by design).
  - Issue-report rate limits & dedup cache are process-local in-memory (single uvicorn worker on AWS).
  - Exact Supabase Supavisor Session Pooler cap not yet verified in Dashboard; do not tune SQLAlchemy pool sizes blindly.
  - Exclude `payload->>'is_test' = 'true'` when querying `activity_events` for `exam.diagnosis_*`.

## 4. Exact Next Step
1. After 24h of student traffic, compare post-deployment 5xx/DB-pool/streaming metrics against the Dec 28 pre-deployment baseline and review `exam.diagnosis_*` funnel counts in `activity_events` (excluding `is_test = true`).
2. Prepare exam-night content/quizzes for **ديناميكا (٢) (`subjectId: 6`, exam `12/31`)**.
