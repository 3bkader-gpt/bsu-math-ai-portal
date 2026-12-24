# STATE.md — BSU Math AI Portal

## 1. Current Goal
Upload incoming **bubble-sheet / MCQ exam** as `quiz_md` (Markdown format parsed by `parseQuizMarkdown` — NOT `quiz_json`), while cohort prepares for **التعليم وريادة الأعمال (`subjectId: 4`, exam `12/27`)** and **إدارة المعرفة (`subjectId: 1`, exam `12/29`)**.

## 2. Completed
- **UI/UX Polish Plan (`4bbcc44` → `c3d798e`) — verified via `npm run build` & visual QA:**
  - [globals.css](file:///d:/الكليه/BOT/frontend/src/app/globals.css): locked Tailwind `@theme` radii strictly to 3 explicit px values (`--radius-sm/md/lg: 8px`, `--radius-xl/2xl/3xl: 14px`, `--radius-full: 9999px`), added `--fs-*` px type scale, `.font-num` (`Outfit`), dark `--accent-soft` `0.16`.
  - [ThemeToggle.tsx](file:///d:/الكليه/BOT/frontend/src/components/ThemeToggle.tsx): single `Sun`/`Moon` icon opening 4-option popover (`شبابي/بناتي × نهاري/ليلي`), shown consistently at all widths on `/`, `/subject`, `/lecture`, `/finals`, `/finals/grader`.
  - [page.tsx](file:///d:/الكليه/BOT/frontend/src/app/page.tsx): replaced duplicated hero with `{count} مادة — محاضرات وملخصات وامتحانات` + `مستواك · نقطة · يوم متواصل`, passed `studentName` to [FinalsHomeBanner.tsx](file:///d:/الكليه/BOT/frontend/src/components/finals/FinalsHomeBanner.tsx).
  - [SubjectsCatalogSection.tsx](file:///d:/الكليه/BOT/frontend/src/components/portal/SubjectsCatalogSection.tsx), [finalsFormatters.ts](file:///d:/الكليه/BOT/frontend/src/lib/finalsFormatters.ts) (`toLatin()`), [MobileNavDrawer.tsx](file:///d:/الكليه/BOT/frontend/src/components/MobileNavDrawer.tsx) (`44px` buttons), [content.json](file:///d:/الكليه/BOT/frontend/src/data/content.json) (stripped emojis from lecture tabs).
  - [finals/page.tsx](file:///d:/الكليه/BOT/frontend/src/app/finals/page.tsx) (clean `divide-y` rows, single tools card, hide `0%` progress wall), [lecture/page.tsx](file:///d:/الكليه/BOT/frontend/src/app/lecture/page.tsx) (underline tabs, single badge/file, `44px` menu button, full `LectureLoadingSkeleton`, clean `π e 1729` watermark), [finals/grader/page.tsx](file:///d:/الكليه/BOT/frontend/src/app/finals/grader/page.tsx) (elevated selected row + dashed disabled upload button).
  - Updated [student_onboarding.test.ts](file:///d:/الكليه/BOT/frontend/tests/gamification/student_onboarding.test.ts) (`11/11` passed); replaced `text-[11px]` → `text-[12px]` across 27 files.
- **Microteaching Observation Cards + Golden Lesson Plan (`7e8835f` → `021ae0f`):**
  - Created [microteaching-cards.ts](file:///d:/الكليه/BOT/frontend/src/data/microteaching-cards.ts) & [cards/page.tsx](file:///d:/الكليه/BOT/frontend/src/app/finals/microteaching/cards/page.tsx) (`/finals/microteaching/cards`) matching the official book layout & verbatim text for all **5 required cards** (التهيئة p.39, الشرح p.45, إدارة الصف p.62, التواصل p.50 w/o dup #11, الأسئلة p.55) + Golden Lesson Plan («متباينة المثلث») + 6 traps + recite blur/reveal mode.
  - Updated scale to **3 performance levels ONLY (no zero): `٣ جيد · ٢ متوسط · ١ ضعيف`** across UI and [exam_grader.py](file:///d:/الكليه/BOT/app/routes/exam_grader.py) (deployed to AWS).
  - Linked from [ActiveSubjectLecturesSection.tsx](file:///d:/الكليه/BOT/frontend/src/components/portal/ActiveSubjectLecturesSection.tsx) (`/subject?id=3`), [finals/subject/page.tsx](file:///d:/الكليه/BOT/frontend/src/app/finals/subject/page.tsx), and [SubjectFinalsPackStrip.tsx](file:///d:/الكليه/BOT/frontend/src/components/finals/SubjectFinalsPackStrip.tsx).
- **Security Hardening & Pentest Report Closure (`d1c75dd`, deployed live on AWS):**
  - Verified zero leaked raw phone IPs or student phones; intrusion claim was false.
  - Enabled RLS on all **18/18** `public` tables in Supabase (`grader_usage_log` & `push_subscriptions` locked to `service_role`; `notifications` & `site_counters` public SELECT only).
  - Locked `storage.buckets` (`lectures`) to `allowed_mime_types = ['application/pdf']` and `file_size_limit = 52428800` (50 MB).
  - [exam_grader.py](file:///d:/الكليه/BOT/app/routes/exam_grader.py): `_get_client_ip()` uses `request.client.host` (no spoofable `CF-Connecting-IP` unless `TRUST_CLOUDFLARE_HEADERS=1`).
  - [diagnostics.py](file:///d:/الكليه/BOT/app/routes/diagnostics.py): `GET /api/diagnostics` now requires admin JWT (`401` unauthenticated).
  - [auth.py](file:///d:/الكليه/BOT/app/routes/auth.py): added rate limit on `POST /api/auth/login` (`10` fails / `15` min per IP → `429`).
  - [main.py](file:///d:/الكليه/BOT/app/main.py): disabled `/docs`, `/redoc`, `/openapi.json` (`404` in prod unless `ENABLE_API_DOCS=1`).

## 3. In Progress / Blockers
- **Quiz format invariant:** [lecture/page.tsx](file:///d:/الكليه/BOT/frontend/src/app/lecture/page.tsx#L437) reads ONLY `asset_type === 'quiz_md'` (`parseQuizMarkdown` in [lecture-utils.ts](file:///d:/الكليه/BOT/frontend/src/lib/lecture-utils.ts#L285)). Format: `## Question N`, `- [ ]` / `- [x]`, optional `**Hint:**` and `**Steps:**`.
- Pre-existing unrelated local files untouched (`SECURITY_TEST_SCOPE.md`, `ui-ux-plan-bsumath-29a6a256.md`, etc.).

## 4. Exact Next Step
1. Cohort finals coverage continues for **التعليم وريادة الأعمال (`subjectId: 4`, `12/27`)** (now includes 3 uploaded finals exams: `id: 116` 70q, `id: 117` 70q, `id: 118` 40q — 180 questions total) and **إدارة المعرفة (`subjectId: 1`, `12/29`)**.
2. Internal follow-up: move direct client PDF upload behind authenticated backend route.
