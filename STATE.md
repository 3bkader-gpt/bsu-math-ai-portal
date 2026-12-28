# STATE.md — BSU Math AI Portal

## 1. Current Goal
**إدارة المعرفة (`subjectId: 1`, exam `12/29`)** full 2026 finals package is **LIVE & VERIFIED** (textbook + zatouna + rescue PDF + 5 clean videos + 6 interactive exams / `188q` + AI weakness diagnosis + broadcast `55`). Next cohort exam is **ديناميكا (٢) (`subjectId: 6`, exam `12/31`)**.

## 2. Completed
- **إدارة المعرفة (`subjectId: 1`) — 2026 Finals Package + Clean Video Swaps (Live & Verified):**
  - **PDFs:** `km_book.pdf` (127p, `?v=2026`), `zatouna_2026.pdf` (`asset 745` / `tg_msg: 998`, `lec 111`), `rescue_notebook_2026.pdf` (`asset 746` / `tg_msg: 999`, `lec 128`).
  - **5 Videos (4 clean re-renders replaced in place, `HTTP 206` verified with exact byte sizes):**
    - `111` (`num: 2`): `km-2026-part1.mp4` (`asset 737`, `tg_msg: 992 → 1000`, `92,164,964` B / `87.90 MB`, `1514s`).
    - `122` (`num: 3`): `km-2026-part2.mp4` (`asset 738`, `tg_msg: 994 → 1001`, `90,022,761` B / `85.85 MB`, `1410s`).
    - `123` (`num: 4`): `km-2026-fast-review.mp4` (`asset 739`, `tg_msg: 995 → 1002`, `67,944,005` B / `64.80 MB`, `1072s`).
    - `128` (`num: 5`): `km-2026-rescue.mp4` (`asset 744`, `tg_msg: 997 → 1003`, `21,926,746` B / `20.91 MB`, `318s`).
    - `112` (`num: 6`): `08_إدارة_المعرفة_حل_امتحان_2024-2025.mp4` (`asset 726`, `tg_msg: 990`, `54,553,711` B / `52.03 MB`, `1255s`, unchanged).
  - **6 Interactive Exams (`188` `quiz_md` questions, `HTTP 200` on `/api/lectures/<id>`):**
    - Existing (`118q`): `124` (`35q`), `126` (`38q`), `127` (`35q`), `125` (`10q`).
    - **New (`70q`):** `129` (`num: 11`, `asset 747`, `35q`, `امتحان سابق (2024–2025) — إدارة المعرفة (د. عزام عبد النبي)`), `130` (`num: 12`, `asset 748`, `35q`, `تدريب إضافي (من بين سطور الكتاب — 35 سؤال)`).
    - Extended `EXAM_NIGHT_PATTERNS` in [subjectMeta.ts](file:///d:/الكليه/BOT/frontend/src/lib/subjectMeta.ts) with `'امتحان سابق'` (`ad4d974`) and `'تدريب إضافي'` (`4d4960c`).
- **Grounded AI Exam Weakness Diagnosis (`adf4eee`):**
  - Backend: [exam_diagnosis.py](file:///d:/الكليه/BOT/app/routes/exam_diagnosis.py) registered in [main.py](file:///d:/الكليه/BOT/app/main.py) (`POST /api/exam/diagnose`, reuses 8 rotating `GEMINI_API_KEYS` from `exam_grader.py`, keyword-grounded chunk retrieval, LRU cache, `25/day` IP limit). Live E2E tested (`HTTP 200`, `7.58s`, `gemini-3-flash-preview`, `grounded: true`).
  - Refs uploaded on AWS: `/var/cache/bsu-refs/subject_1/{book_2026.txt (330K, 127p), notebook_full.md (67K)}`.
  - Frontend: compact `حلّل نقاط ضعفي` button + RTL weakness card inside summary card in [LectureQuizEngine.tsx](file:///d:/الكليه/BOT/frontend/src/components/lecture/LectureQuizEngine.tsx).
  - Broadcast `id: 55` sent (`19/19` Web Push delivered, URL `/finals/subject?id=1`).
- **UX & Analytics Fixes:**
  - `BurnoutReliefModal` (`4f2d87b`): converted blocking modal to slim non-blocking toast in [BurnoutReliefModal.tsx](file:///d:/الكليه/BOT/frontend/src/modules/gamification/ui/BurnoutReliefModal.tsx) and disabled during `isMinimalExam` in [page.tsx](file:///d:/الكليه/BOT/frontend/src/app/lecture/page.tsx) & [LectureQuizEngine.tsx](file:///d:/الكليه/BOT/frontend/src/components/lecture/LectureQuizEngine.tsx).
  - `NotificationBell` (`eff92f2`): expand full title/message in place on click + UTC timezone fix in `formatRelativeTime` in [NotificationBell.tsx](file:///d:/الكليه/BOT/frontend/src/components/NotificationBell.tsx).
  - `dev_cheers` attribution (`b109274`): added `public.dev_cheers_log` (`user_id`, `nickname`, `created_at`) in [stats.py](file:///d:/الكليه/BOT/app/routes/stats.py) and sent identity from [DeveloperCreditsModal.tsx](file:///d:/الكليه/BOT/frontend/src/components/DeveloperCreditsModal.tsx). Deployed; `bsu-math-api.service` `active`.
- **Previous Milestones (still live):** 3D Labs POC (`/labs`, `8a7d271`), Entrepreneurship 2027 refresh (`3b98e1f`, 214q), Security/RLS (`d1c75dd`).

## 3. In Progress / Blockers
- Zero active background tasks.
- **Quiz invariant:** `parseQuizMarkdown` requires `## Question N`, lowercase `[x]`.
- **Exam-night invariant:** Titles must match `EXAM_NIGHT_PATTERNS` in [subjectMeta.ts](file:///d:/الكليه/BOT/frontend/src/lib/subjectMeta.ts).
- **Semester 2 AI Tutor Readiness (assessed):** ~70–80% ready; before building full per-student AI tutor, address: (1) unify Auth (replace `signInAnonymously()` causing duplicate profiles), (2) enable `pgvector` + `tutor_threads`/`tutor_messages`/`student_mastery`, (3) JWT-bound DB rate limits/cache + SSE streaming + migrate `useLectureUploadPipeline.ts:363` off `lectures_public_insert`.
- **Local vs AWS `.env`:** `GEMINI_API_KEYS` (8 keys) is AWS-only; `CLARITY_API_TOKEN` is local-only.
- **Note:** `systemctl restart bsu-math-api.service` can briefly stall in `deactivating` during active video streams; if needed check logs before force-killing.

## 4. Exact Next Step
1. Start finals prep & verification for **ديناميكا (٢) (`subjectId: 6`, exam `12/31`)** — check existing textbook, videos, sheets, and interactive exams (and optionally upload its textbook + notebook refs to `/var/cache/bsu-refs/subject_6/` for AI weakness diagnosis).
