# AGENTS.md — BSU Math AI Portal

## Session Continuity Protocol
- At the start of any new chat, read `STATE.md` and `ARCHITECTURE.md` before scanning the codebase.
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
- **Verify Before Reporting:** Run `pytest` locally before pushing, and verify `systemctl is-active` on `aws` after deploying.
