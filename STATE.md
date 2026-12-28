# STATE.md — BSU Math AI Portal

## 1. Current Goal
**إدارة المعرفة (`subjectId: 1`, exam `12/29`)** full 2026 finals package is **LIVE & VERIFIED** (textbook + comprehensive zatouna + rescue PDF + 5 videos + 4 interactive exams / `118q` + 2 broadcasts). Next cohort exam is **ديناميكا (٢) (`subjectId: 6`, exam `12/31`)**.

## 2. Completed
- **إدارة المعرفة (`subjectId: 1`) — Full 2026 Finals Refresh (Live & Verified):**
  - **Textbook (`ba39f07`):** Replaced `lectures/finals/books/km_book.pdf` (`1,428,888` bytes / `1.4 ميجا`, 127p 2026 edition, SHA-256 verified) with `?v=2026` cache-buster in [full-books.ts](file:///d:/الكليه/BOT/frontend/src/data/full-books.ts).
  - **Old files removed (`7b7b273`, `9a975d3`):** Deleted old video `asset 724` (`tg_msg: 976`) and outdated 2025 zatouna (`asset 725` + `finals/sub_1/zatouna.pdf`).
  - **PDFs & Chapters (`c73683c`, `bf8c1c7`, `9d223be`):**
    - Uploaded `finals/sub_1/zatouna_2026.pdf` (6p, `0.97 MB`, `category: 'zatouna'`, attached to `lecture 111` as `asset 745` / `tg_msg: 998`).
    - Uploaded `finals/sub_1/rescue_notebook_2026.pdf` (3p, `0.49 MB`, `category: 'guide'`, attached to `lecture 128` as `asset 746` / `tg_msg: 999`).
    - Aligned `sub1-c1`/`sub1-c2` + added `sub1-c3` (Ch.5–6) in [finals-plan.ts](file:///d:/الكليه/BOT/frontend/src/data/finals-plan.ts) from 2026 TOC.
  - **5 Videos (`HTTP 206` verified, `ساعة و33د`, `265.71 MB` after compact swaps):**
    - `111` (`num: 2`): `km-2026-part1-compact.mp4` (`asset 737`, `tg_msg: 992`, `71.58 MB`, `25:14`, replaced from `121.52 MB`).
    - `122` (`num: 3`): `km-2026-part2-compact.mp4` (`asset 738`, `tg_msg: 994`, `69.52 MB`, `23:30`, replaced from `117.93 MB`).
    - `123` (`num: 4`): `km-2026-fast-review.mp4` (`asset 739`, `tg_msg: 995`, `55.13 MB`, `17:52`).
    - `128` (`num: 5`): `km-2026-rescue.mp4` (`asset 744`, `tg_msg: 997`, `17.45 MB`, `5:18` / `317.56s`).
    - `112` (`num: 6`): `08_إدارة_المعرفة_حل_امتحان_2024-2025.mp4` (`asset 726`, `tg_msg: 990`, `52.03 MB`, `20:55`).
  - **4 Interactive Exams (`118` `quiz_md` questions, `HTTP 200` on `/api/lectures/<id>`):**
    - `124` (`num: 7`, `asset 740`, `35q` النموذج الأول), `126` (`num: 8`, `asset 742`, `38q` النموذج الثاني), `127` (`num: 9`, `asset 743`, `35q` النموذج الثالث: 23 MCQ + 12 T/F), `125` (`num: 10`, `asset 741`, `10q` الميد).
    - **Classifier fix (`a052625`):** Prefixed `124/126/127/125` with `ليلة الامتحان (٦..٩): ...` in DB and extended `EXAM_NIGHT_PATTERNS` in [subjectMeta.ts](file:///d:/الكليه/BOT/frontend/src/lib/subjectMeta.ts) (`splitLecturesBySection`).
  - **Broadcasts:** `id: 53` (`19/19` Web Push — 2026 videos) & `id: 54` (`19/19` Web Push — rescue capsule + 118q, URL `/finals/subject?id=1`).
- **3D Math Labs POC (`/labs`, `8a7d271`):** Lazy-loaded Three.js route (`FrenetLab` for `11`, `TorqueLab` for `2`). Installed `3dviz-pro-max` skill locally; no further 3D expansion planned per user call.
- **Previous Milestones (still live):** Entrepreneurship 2027 refresh (`3b98e1f`, 214q, broadcast `52`), Security/RLS (`d1c75dd`), Microteaching cards (`7e8835f` → `021ae0f`), UI/UX polish (`4bbcc44` → `c3d798e`).

## 3. In Progress / Blockers
- Zero active background tasks/crons.
- **Quiz invariant:** [lecture-utils.ts](file:///d:/الكليه/BOT/frontend/src/lib/lecture-utils.ts) `parseQuizMarkdown` requires `## Question N`, lowercase `[x]`, shuffles options automatically, and supports KaTeX via `<MathRenderer />`.
- **Exam-night invariant:** Always include `ليلة الامتحان` (or a pattern in `EXAM_NIGHT_PATTERNS` in [subjectMeta.ts](file:///d:/الكليه/BOT/frontend/src/lib/subjectMeta.ts)) on standalone exam titles so they appear under the exam-night tab.
- **Telethon gotcha:** `telethon_streamer.upload_to_channel()` returns `'telegram_message_id'` (NOT `'message_id'`).
- **Security follow-up (non-urgent):** `useLectureUploadPipeline.ts:363` uploads PDFs directly to Supabase Storage (`lectures_public_insert`); migrate behind authenticated FastAPI `/api/upload` before dropping policy.
- Pre-existing unrelated local files untouched (`AGENTS.md`, `qa-report-bsumath.bond-2026-12-22.md`, `ui-ux-plan-bsumath-29a6a256.md`, etc.).

## 4. Exact Next Step
1. Start finals prep & verification for **ديناميكا (٢) (`subjectId: 6`, exam `12/31`)** — check existing textbook, videos, sheets, and interactive exams.
