# STATE.md — BSU Math AI Portal

## 1. Current Goal
**إدارة المعرفة (`subjectId: 1`, exam `12/29`)** 2026 finals package is **LIVE & VERIFIED** (textbook + 4 videos). Next cohort exam after 12/29 is **ديناميكا (٢) (`subjectId: 6`, exam `12/31`)**.

## 2. Completed
- **إدارة المعرفة (`subjectId: 1`) — Full 2026 Finals Refresh (Live & Verified):**
  - Replaced textbook PDF in Supabase Storage (`lectures/finals/books/km_book.pdf`, `HTTP 200`, `1,428,888` bytes / `1.4 ميجا`, 127p 2026 edition, SHA-256 verified) and added `?v=2026` cache-buster in [full-books.ts](file:///d:/الكليه/BOT/frontend/src/data/full-books.ts) (`ba39f07`).
  - Removed old `asset 724` (`tg_msg: 976`) and outdated 2025 zatouna (`asset 725` + `finals/sub_1/zatouna.pdf`), uploaded 2026 rescue PDF (`finals/sub_1/rescue_notebook_2026.pdf`, 3p, `0.49 MB`, `bf8c1c7`), and aligned chapter titles + added Ch.5–6 (`c73683c`).
  - Uploaded & verified **4 interactive exams (`118` active `quiz_md` questions total, `HTTP 200` on `/api/lectures/<id>`):**
    - `lecture 124` (`num: 7`, `asset 740`, `35q` النموذج الأول), `lecture 126` (`num: 8`, `asset 742`, `38q` النموذج الثاني), `lecture 127` (`num: 9`, `asset 743`, `35q` النموذج الثالث: 23 MCQ + 12 T/F), `lecture 125` (`num: 10`, `asset 741`, `10q` الميد).
  - Uploaded & verified **5 videos** (`HTTP 206` verified on `/api/stream/<id>`, total **`ساعة و33د`**, **`265.71 MB`** after automatic compact replacements) via Telethon MTProto and updated [finals-plan.ts](file:///d:/الكليه/BOT/frontend/src/data/finals-plan.ts):
    - `lecture 111` (`num: 2`): `km-2026-part1-compact.mp4` (`asset 737`, `tg_msg: 992`, **`71.58 MB`**, `25:14`, auto-replaced from `121.52 MB`).
    - `lecture 122` (`num: 3`): `km-2026-part2-compact.mp4` (`asset 738`, `tg_msg: 994`, **`69.52 MB`**, `23:30`, auto-replaced from `117.93 MB`).
    - `lecture 123` (`num: 4`): `km-2026-fast-review.mp4` (`asset 739`, `tg_msg: 995`, **`55.13 MB`**, `17:52`).
    - `lecture 128` (`num: 5`): `km-2026-rescue.mp4` (`asset 744`, `tg_msg: 997`, **`17.45 MB`**, `5:18` / `317.56s`).
    - `lecture 112` (`num: 6`): `08_إدارة_المعرفة_حل_امتحان_2024-2025.mp4` (`asset 726`, `tg_msg: 990`, **`52.03 MB`**, `20:55`).
  - Broadcast notifications: `id: 53` (`19/19` Web Push — 2026 videos) + `id: 54` (`19/19` Web Push — rescue capsule + 118q + rescue PDF, URL `/finals/subject?id=1`).
- **3D Math Labs POC (`/labs`, commit `8a7d271`):**
  - Added lazy-loaded Three.js route (`next/dynamic`, `ssr: false`) for Frenet–Serret (`subjectId: 11`) and Torque (`subjectId: 2`). Kept as-is per user call (no further 3D expansion planned).
- **التعليم وريادة الأعمال (`subjectId: 4`) — Full 2027 Finals Refresh (still live):**
  - `ent_book.pdf` 2027 (`3b98e1f`), 2 videos (`119`/`734`, `121`/`736`), 4 interactive exams (`214q` active), broadcast `id: 52` (`19/19` Web Push).
- **Previous Milestones (still live):** Security/RLS (`d1c75dd`), Microteaching cards & Golden Lesson Plan (`7e8835f` → `021ae0f`), UI/UX polish (`4bbcc44` → `c3d798e`).

## 3. In Progress / Blockers
- Overnight KM watcher cron (`task-234`) completed and cancelled cleanly — zero pending background jobs.
- **Security follow-up (non-urgent):** `useLectureUploadPipeline.ts:363` still uploads PDFs directly to Supabase Storage (`lectures_public_insert`); migrate behind authenticated FastAPI `/api/upload` before dropping policy.
- **Quiz format invariant:** [lecture/page.tsx](file:///d:/الكليه/BOT/frontend/src/app/lecture/page.tsx) reads ONLY `asset_type === 'quiz_md'` (`parseQuizMarkdown`).
- **Telethon return key gotcha:** `telethon_streamer.upload_to_channel()` returns `'telegram_message_id'` (NOT `'message_id'`).
- Pre-existing unrelated local files untouched (`AGENTS.md`, `qa-report-bsumath.bond-2026-12-22.md`, `ui-ux-plan-bsumath-29a6a256.md`, etc.).

## 4. Exact Next Step
1. Next exam prep: **ديناميكا (٢) (`subjectId: 6`, exam `12/31`)** — verify videos/exams/textbook readiness.
