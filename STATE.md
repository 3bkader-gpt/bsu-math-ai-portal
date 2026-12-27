# STATE.md — BSU Math AI Portal

## 1. Current Goal
Cohort finishes **التعليم وريادة الأعمال (`subjectId: 4`, exam `12/27`)** and prepares for **إدارة المعرفة (`subjectId: 1`, exam `12/29`)** — next step is uploading finals review videos/exams (`quiz_md`) for `subjectId: 1`.

## 2. Completed
- **التعليم وريادة الأعمال (`subjectId: 4`) — Full 2027 Finals Refresh (Live & Verified):**
  - Replaced textbook PDF in Supabase Storage (`lectures/finals/books/ent_book.pdf`, `HTTP 200`, `2,777,264` bytes / `2.65 MB`) and updated [full-books.ts](file:///d:/الكليه/BOT/frontend/src/data/full-books.ts) (`3b98e1f`, `'كتاب التربية على ريادة الأعمال (نسخة 2027)'`, `'2.7 ميجا'`).
  - Uploaded 2 new 2027 videos via Telethon MTProto:
    - `lecture_id: 119` (`num: 5`): المراجعة الكاملة لمنهج 2027 (`asset_id: 734`, `tg_msg: 987`, `67.14 MB`, `33:53`).
    - `lecture_id: 121` (`num: 6`): ملحق إضافات 2027 (`asset_id: 736`, `tg_msg: 988`, `18.52 MB`, `08:42`).
  - Updated 3 interactive exams **in place** (Replace-on-Success, Ch.4 cancelled questions purged, bubble-sheet wording, `bad_stems=[]`) + added 4th situational exam (**214 active questions total**):
    - `116` (`asset_id: 731`, `70q`), `117` (`asset_id: 732`, `70q`), `118` (`asset_id: 733`, `40q`, Q15 Ch.4 swapped), `120` (`asset_id: 735`, `34q` مواقف حياتية).
  - Reordered all 9 finals lectures (`lecture_num: 5..13`): `119 → 121 → 108 → 109 → 116 → 117 → 118 → 120 → 110` (marked `110` as `[ملغي في 2027] الفصل الرابع والأفخاخ المتوقعة` without deleting).
  - Broadcast notification (`id: 52`) + Web Push (**`19/19` delivered**, URL `/finals/subject?id=4`).
- **GitHub Public Repo Check:**
  - Verified zero leaked `service_role`, DB URLs, bot tokens, or private keys across 391 tracked files (2 JWTs in `scripts/` are `anon` keys only; `grader_usage_log` stores `ip_hash` only behind RLS).
  - Reverted docs redaction (`c960a4f` → `a332721`) per user request so agent context files stay intact.
- **Previous Milestones (still live):**
  - Security hardening & RLS on 18/18 tables (`d1c75dd`), Microteaching observation cards + Golden Lesson Plan (`7e8835f` → `021ae0f`), UI/UX polish (`4bbcc44` → `c3d798e`).

## 3. In Progress / Blockers
- **Security follow-up (non-urgent):** `useLectureUploadPipeline.ts:363` still uploads PDFs directly to Supabase Storage (`lectures_public_insert`); migrate upload behind authenticated FastAPI `/api/upload` before dropping `lectures_public_insert`.
- **Quiz format invariant:** [lecture/page.tsx](file:///d:/الكليه/BOT/frontend/src/app/lecture/page.tsx#L437) reads ONLY `asset_type === 'quiz_md'` (`parseQuizMarkdown` in [lecture-utils.ts](file:///d:/الكليه/BOT/frontend/src/lib/lecture-utils.ts#L285)). Format: `## Question N`, `- [ ]`/`- [x]`, optional `**Hint:**` and `**Steps:**`.
- **Telethon return key gotcha:** `telethon_streamer.upload_to_channel()` returns `'telegram_message_id'` (NOT `'message_id'`).
- Pre-existing unrelated local files untouched (`AGENTS.md`, `qa-report-bsumath.bond-2026-12-22.md`, `ui-ux-plan-bsumath-29a6a256.md`, etc.).

## 4. Exact Next Step
1. Start finals coverage & uploads for **إدارة المعرفة (`subjectId: 1`, exam `12/29`)** — existing finals lectures: `111` and `112`.
2. Reuse Telethon MTProto (`telegram_message_id`) for any video > 45 MB and Replace-on-Success for `quiz_md` / textbook PDF updates.
