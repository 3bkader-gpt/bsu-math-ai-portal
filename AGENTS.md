# AGENTS.md — BSU Math AI Portal

## Session Continuity Protocol
- At the start of any new chat, read `STATE.md` and `ARCHITECTURE.md` before scanning the codebase. Consult `DESIGN.md`, `PRODUCT.md`, and `docs/DATABASE.md` only when relevant to the active task (see `docs/README.md` for the full doc index).
- **Socraticode First:** Before reading or grepping files, quickly check `socraticode` (`codebase_status` for `d:\الكليه\BOT`) and prefer `codebase_search` / `codebase_graph_query` / `codebase_impact` for navigation and symbol lookups instead of reading whole files.
- Never read full files unless required for the active task in `STATE.md`. Prefer targeted line ranges, `rg`, or symbol-level lookups.
- If `STATE.md` looks stale or the previous chat ended without a handoff, run `git log -n 5 --stat` and `git diff --stat` to recover context cheaply (< 500 tokens).
- For large unfamiliar modules (e.g. `frontend/src/app/lecture/page.tsx`), prefer `npx repomix --compress <dir>` or targeted `rg` instead of reading whole files.
- Store durable architectural gotchas and invariants in the `memory` MCP server so they persist across chats and tools.
- Whenever the user says `"handoff"` (or after completing a major task), overwrite `STATE.md` concisely (**strictly under 100 lines**) with:
  1. Current Goal
  2. Completed (with exact file paths, commit hashes & symbols)
  3. In Progress / Blockers
  4. Exact Next Step

## Non-Negotiable Project Rules
- **Egyptian Arabic Lock (`ar_eg`):** Every NotebookLM generation must enforce `NOTEBOOKLM_HL=ar_eg` and `--language ar_eg` where supported (`audio`, `video`, `report`, `mind-map`), with Arabic-only prompt locks on `quiz` and `flashcards`.
- **Replace-on-Success Only:** Never delete `lectures` rows, `lecture_progress`, `mistake_notebook`, or `original_pdf` assets during regeneration. Update `media_assets` in place only after verifying the new output.
- **No Unauthenticated Pool Profiles:** Only use profiles in `~/.notebooklm/profiles/` that have a valid `storage_state.json`.
- **Verify Before Reporting:** Run isolated backend `pytest` (see `ARCHITECTURE.md`) for backend changes, `npm run typecheck`, `npm test`, and `npm run build` in `frontend/` for frontend changes, and verify `systemctl is-active` on `aws` after deploying.
- **Auto Commit, Push & Deploy:** After any verified code change, commit, push to `main`, and deploy unless the user explicitly instructs otherwise.
