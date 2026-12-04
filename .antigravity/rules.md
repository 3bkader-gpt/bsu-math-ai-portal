# Workspace Rules — BSU Math AI Portal

## Session Continuity Protocol
- At the start of any new chat, read `STATE.md` and `ARCHITECTURE.md` before scanning the codebase.
- Never read full files unless required for the active task in `STATE.md`. Use targeted line ranges or `rg` first.
- If `STATE.md` is stale, run `git log -n 5 --stat` and `git diff --stat` instead of scanning the repo.
- Use the `memory` MCP server to store and recall durable architectural gotchas across chats.
- Whenever the user says `"handoff"` (or after completing a major task), overwrite `STATE.md` concisely (**under 100 lines**) with:
  1. Current Goal
  2. Completed (with exact file paths & symbols)
  3. In Progress / Blockers
  4. Exact Next Step
