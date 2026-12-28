# ARCHITECTURE.md — BSU Math AI Portal

> Stable architectural reference. Update only when the stack, topology, or invariants change. For table/RPC/RLS details, see [docs/DATABASE.md](docs/DATABASE.md).

## 1. Stack & Repo Layout
- **Backend:** Python 3.12, FastAPI (`app/`), SQLAlchemy (`>=2.0.28,<2.1`) + `psycopg2-binary` + PostgreSQL (Supabase), Uvicorn (`run.py`).
- **Frontend:** Next.js 16 App Router + React 19 + TypeScript + TailwindCSS v4 (`frontend/src/`), static export deployed on Cloudflare Pages (`bsumath.bond`).
- **Ingestion & Workers:** `home_worker.py` (24/7 cloud worker on AWS Lightsail, `LOCAL_DATA_PLANE=1`) + `media_transfer_worker.py` (media transfer/transcoding) + `scripts/regenerate_arabic_lectures.py` (batch Arabic repair).
- **Atomic Publication:** `app/services/asset_publication.py` serializes replacement runs via `SELECT ... FOR UPDATE` on `lectures`, stages drafts in `public.lecture_replacements` (`supabase/migrations/20261228_lecture_replacements.sql`), validates audio/video streams with `ffmpeg`, and swaps all 5 assets in place only when complete.
- **Storage & Streaming:** Telegram Channel via Bot API (< 45 MB) & Telethon MTProto (audio/video up to 2 GB) in `app/services/telegram_storage.py`; original PDFs in Supabase Storage / Telegram.
- **PDF Export ("الزتونة"):** Typst compiler in `app/routes/study_guides.py` (`study_guide_md` → PDF).
- **Prompts:** 11 BSU-tailored Egyptian Arabic subject prompts in `prompts/*.txt`, resolved by `app/services/prompt_service.py`.

## 2. Production Topology (`ssh aws` — Lightsail `13.63.217.38`)
- Repo path on server: `/home/ubuntu/bsu-math-ai-portal` (venv: `.venv/bin/python`).
- **Systemd services:**
  - `bsu-math-api.service`: FastAPI on `127.0.0.1:8000` (`MEDIA_CACHE_DIR=/var/cache/bsu-media`, `PDF_CACHE_DIR=/var/cache/bsu-pdf`), fronted by Caddy HTTPS (`api.bsumath.bond`).
  - `lecture-worker.service`: runs `home_worker.py` with `LOCAL_DATA_PLANE=1`, `NOTEBOOKLM_HEADLESS_REAUTH=1`, `NOTEBOOKLM_HL=ar_eg`.
  - `notebooklm-refresh.timer`: periodic headless Chrome cookie refresh for the 4 active accounts.
- **External Worker Requirements:**
  - `ffmpeg` binary on `PATH` (required by `asset_publication.validate_media` and `media_transfer_worker.py`; included in `Dockerfile`).
  - `requirements-worker.txt` inherits `-r requirements.txt` (including `sqlalchemy>=2.0.28,<2.1` for plain `postgresql://` URLs with `psycopg2-binary`) plus `notebooklm-py` and `playwright`/Chromium.
- **Active NotebookLM Account Pool (4 authenticated profiles with `storage_state.json`):**
  `default`, `acc_p1`, `acc_ali`, `acc_passplay` (`acc_mo` and `acc_p2` are retired/unauthenticated and auto-filtered by `_active_pool_accounts()`).
- **Language Config:** `~/.notebooklm/config.json` (`{"language": "ar_eg"}`) + `NOTEBOOKLM_HL=ar_eg` in `.env` and `notebooklm_client.py`.

## 3. Critical Invariants & Gotchas
- **SQLAlchemy Driver Bound:** Keep `sqlalchemy>=2.0.28,<2.1` in `requirements.txt` while using `psycopg2-binary` and plain `postgresql://` URLs (SQLAlchemy 2.1 defaults `postgresql://` to `psycopg` v3). Guarded by `tests/test_db_driver_compat.py`.
- **NotebookLM Language Priority:** `--language > NOTEBOOKLM_HL > ~/.notebooklm/config.json > "en"`. Always pass `--language ar_eg` on `audio`, `video`, `report`, `mind-map`, and use `--kind interactive` (not `note-backed`) for `mind-map`.
- **Blank-PDF / Vision OCR Guard:** Scanned/whiteboard PDFs often index only `lh3.googleusercontent.com` image URLs in `source fulltext`. `ensure_readable_sources()` in `app/services/notebooklm_service.py` detects `< 250` real chars and injects an Arabic LaTeX transcription `.md` via `notebooklm ask` before Studio generation.
- **Flashcards & Quiz Formats:** Frontend (`frontend/src/lib/lecture-utils.ts`) parses Markdown (`## Card N` / `## بطاقة N`, `**Q:**`, `**A:**`, including NotebookLM `flashcardContentBlock` Python-repr unwrapping with LaTeX-safe unescaping) and `## Question N` with lowercase `[x]`. Always download both with `--format markdown`.
- **Owner Sharing:** Always pass `creator_profile=owner_prof` to `ensure_notebook_shared_with_profile()` / `launch_media()` when rotating accounts.
- **Disk Caches Are Content/Message Keyed:** `/var/cache/bsu-pdf` uses `sg_<asset_id>_<sha256>.pdf`; `/var/cache/bsu-media` uses `msg_<telegram_message_id>.bin`. Updating DB `content_text` or `telegram_message_id` invalidates stale caches automatically.
- **Data Safety & Rollout Order:** Never delete `lectures`, `lecture_progress`, `mistake_notebook`, or `original_pdf` rows; always upsert `media_assets` in place (Replace-on-Success). Before deploying backend regeneration changes, drain/pause workers and apply `supabase/migrations/20261228_lecture_replacements.sql` as table owner; retain `public.lecture_replacements` on rollback.

## 4. Verification & Deployment Commands
- **Backend tests (isolated private SQLite sandbox via `tests/conftest.py`):**
  `python -m pytest tests/test_cloud_fixes.py tests/test_db_driver_compat.py tests/test_phase1_security.py tests/test_phase2_streaming.py tests/test_phase3_diagnostics.py tests/test_cohort_analytics_endpoint.py tests/test_hardening_cache.py tests/test_pdf_download.py tests/test_scheduled_study_reminders.py tests/test_stats_routes.py tests/test_typst_export.py tests/test_regeneration.py -q`
- **Frontend checks (`frontend/`):**
  `npm run typecheck; npm test; npm run build`
- **Deploy to AWS:** Push to `main` (triggers `.github/workflows/ci.yml` + Cloudflare Pages frontend build), then on AWS: `cd /home/ubuntu/bsu-math-ai-portal && git pull --ff-only && sudo systemctl restart bsu-math-api.service lecture-worker.service && systemctl is-active bsu-math-api.service lecture-worker.service`
