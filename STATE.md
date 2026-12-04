# STATE.md — Living Project State

> Last updated: 2026-12-04 | Branch: `main` | Head: `a3a3c2a`

## 1. Current Goal
- Add the user's **Finals Study Plan ("خطة مذاكرة الفاينال")** to the portal as a **lightweight, fast-to-build UI** linked directly to existing lecture pages (no over-engineering), once the user shares the plan in the next chat.

## 2. Completed
- **Arabic Overhaul (100% Complete across all 79 lectures):**
  - Enforced `NOTEBOOKLM_HL=ar_eg`, `--language ar_eg`, `--kind interactive` mind-maps, Vision OCR Blank-PDF guard (`ensure_readable_sources`), Markdown flashcards download, authenticated pool filtering (`_active_pool_accounts`), and owner-based sharing (`creator_profile`) across `app/services/notebooklm_client.py`, `app/services/notebooklm_service.py`, `home_worker.py`, and `scripts/regenerate_arabic_lectures.py` (commits `c15c1df`..`7e1d3bc`).
  - Upgraded & synced all 11 BSU syllabus prompts in `prompts/*.txt` and `d:\الكليه\subjects\*\prompt.txt`.
  - Verified **79/79** lectures complete in DB (`audio`, `video`, `quiz_md`, `study_guide_md`, `flashcards_md`, `mind_map_json` = 79 each; `original_pdf` = 130 untouched) and disabled temporary `notebooklm-av-resume.timer` on `aws`.
- **Session Continuity Setup (`a3a3c2a`):** Added `AGENTS.md`, `.antigravity/rules.md`, `ARCHITECTURE.md`, `STATE.md`, and seeded `memory` MCP (`bsu-math-ai-portal`).
- **Live Usage Check (2026-12-04):** 405 real registered students (+55 in last 11d, +34 in last 7d), 14 students with `lecture_progress` in last 11d (4 in last 24h), 341 API media/lecture requests in last 7d (44 in last 24h), 34 MAU, 7 push subscriptions.

## 3. In Progress / Blockers
- None. Note: `physiotalk_reverse/` is an untracked folder in repo root — never stage or commit it.

## 4. Exact Next Step
- Receive the user's Finals Study Plan in the new chat, inspect the existing study planner / portal entry points (`frontend/src/lib/studyPlanner.ts`, `frontend/src/app/page.tsx`) via targeted `rg`/line ranges, and build a clean, lightweight Finals Study Plan view linked to existing lectures.
