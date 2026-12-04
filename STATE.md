# STATE.md — Living Project State

> Last updated: 2026-12-04 | Branch: `main` | Head: `7e1d3bc`

## 1. Current Goal
- Project continuity system (`AGENTS.md`, `.antigravity/rules.md`, `ARCHITECTURE.md`, `STATE.md`) is now installed. Ready for the next user task after the 11-day break.

## 2. Completed
- **Arabic Overhaul (100% Complete across all 79 lectures):**
  - Enforced `NOTEBOOKLM_HL=ar_eg` + `--language ar_eg` + `--kind interactive` mind-maps + Arabic-locked quiz/flashcards/study-guide prompts in `app/services/notebooklm_client.py`, `app/services/notebooklm_service.py`, `home_worker.py` (commits `c15c1df`..`7e1d3bc`).
  - Added Vision OCR Blank-PDF guard (`ensure_readable_sources`) in `app/services/notebooklm_service.py`.
  - Fixed `flashcards` `--format markdown` download bug, unauthenticated pool filtering (`_active_pool_accounts`), and owner-based sharing (`creator_profile`) in `home_worker.py`.
  - Upgraded and synced all 11 BSU syllabus prompts in `prompts/*.txt` and `d:\الكليه\subjects\*\prompt.txt` (fixed `استاتيكا2.txt` -> Vector Calculus & `ديناميكا 2.txt` -> Polar/Central Orbits/Inertia).
  - Regenerated all broken/English/Blank-PDF lectures via `scripts/regenerate_arabic_lectures.py`: **79/79** lectures verified complete (`audio`, `video`, `quiz_md`, `study_guide_md`, `flashcards_md`, `mind_map_json` = 79 each; `original_pdf` = 130 untouched, including `Lec 70` `asset_id=599`).
  - Disabled temporary `notebooklm-av-resume.timer` on `aws`.
- **Tests:** `85 passed` (pytest) + `16/16 passed` (`tests/test_step1_merge.mjs`).
- **Continuity System:** Created `AGENTS.md`, `.antigravity/rules.md`, `ARCHITECTURE.md`, and `STATE.md`.

## 3. In Progress / Blockers
- None. Note: `physiotalk_reverse/` is an untracked folder in repo root — do not stage or commit it.
- Haven't re-checked `aws` service health since 2026-11-23 (11 days ago) — quick `ssh aws` health check recommended if deploying or uploading new lectures.

## 4. Exact Next Step
- Awaiting user's next task (in this chat or a fresh chat started with `كمل من @STATE.md`).
