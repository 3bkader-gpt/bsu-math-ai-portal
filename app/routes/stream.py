from dataclasses import dataclass
import os
import logging
import re
import urllib.parse
from pathlib import Path

logger = logging.getLogger("stream_router")

from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import StreamingResponse, FileResponse, RedirectResponse
from app.config import settings
from app.db.database import SessionLocal, get_db
from app.db.models import MediaAsset
from app.services.media_cache import media_disk_cache
from app.services.telegram_storage import telegram_storage
from app.services.telethon_service import telethon_streamer

router = APIRouter(prefix="/api", tags=["Media Streaming"])

CHUNK_SIZE = 1024 * 1024  # 1MB chunk

def build_pdf_content_disposition(title: str | None, lecture_id: int | None = None) -> str:
    """
    Constructs an RFC 6266 / RFC 5987 compliant Content-Disposition header value
    for PDF downloads, protecting against header injection, path traversal, and duplicate extensions.
    """
    raw_title = (title or "").strip()
    # Strip CR, LF, nulls, control characters, double quotes, slashes, and backslashes
    cleaned = re.sub(r'[\r\n\x00"\\/]', '', raw_title).strip()
    # Remove existing trailing .pdf extension if present (case-insensitive)
    cleaned = re.sub(r'\.pdf$', '', cleaned, flags=re.IGNORECASE).strip()
    # Eliminate any directory traversal dots (e.g. ..)
    cleaned = re.sub(r'\.{2,}', '', cleaned).strip()

    if not cleaned:
        cleaned = f"lecture_{lecture_id or 'file'}_material"

    # Always ensure a single .pdf extension
    final_unicode_name = f"{cleaned}.pdf"

    # ASCII-safe fallback for older clients
    ascii_clean = re.sub(r'[^a-zA-Z0-9_\-\.]', '_', cleaned).strip('._-')
    ascii_clean = re.sub(r'_+', '_', ascii_clean).strip('._-')
    ascii_alnum = re.sub(r'[^a-zA-Z0-9]', '', ascii_clean)
    if not ascii_clean or len(ascii_alnum) < 2:
        ascii_clean = f"lecture_{lecture_id or 'file'}_material"
    ascii_filename = f"{ascii_clean}.pdf"

    # RFC 5987 percent-encoding for UTF-8
    encoded_filename = urllib.parse.quote(final_unicode_name, encoding='utf-8')

    return f'attachment; filename="{ascii_filename}"; filename*=UTF-8\'\'{encoded_filename}'

def is_safe_path(p: Path) -> bool:
    """Verifies that the requested file path resides strictly within approved storage boundaries."""
    try:
        resolved = p.resolve()
        media_resolved = settings.MEDIA_DIR.resolve()
        college_resolved = settings.COLLEGE_DIR.resolve()
        return (media_resolved == resolved or media_resolved in resolved.parents or
                college_resolved == resolved or college_resolved in resolved.parents)
    except Exception:
        return False

def range_stream_file(file_path: Path, start: int, end: int):
    with open(file_path, "rb") as f:
        f.seek(start)
        bytes_to_read = end - start + 1
        while bytes_to_read > 0:
            chunk = f.read(min(CHUNK_SIZE, bytes_to_read))
            if not chunk:
                break
            bytes_to_read -= len(chunk)
            yield chunk


def _parse_byte_range(range_header: str, file_size: int) -> tuple[int, int]:
    """Parses a single HTTP Range: bytes=start-end header against file_size."""
    range_val = range_header.strip().replace("bytes=", "")
    parts = range_val.split("-")
    start = int(parts[0]) if parts[0] else 0
    end = int(parts[1]) if len(parts) > 1 and parts[1] else file_size - 1
    if start >= file_size or start < 0 or end < start:
        raise HTTPException(status_code=416, detail="Requested Range Not Satisfiable")
    end = min(end, file_size - 1)
    return start, end


def _serve_disk_file(
    file_path: Path,
    file_size: int,
    range_header: str | None,
    is_head: bool,
    content_type: str,
    disposition_val: str | None,
    extra_headers: dict[str, str] | None = None,
) -> Response:
    """Serves full or byte-range responses from an approved local or cached NVMe file."""
    if range_header:
        start, end = _parse_byte_range(range_header, file_size)
        headers = {
            "Content-Range": f"bytes {start}-{end}/{file_size}",
            "Accept-Ranges": "bytes",
            "Content-Length": str(end - start + 1),
            "Content-Type": content_type,
        }
        if disposition_val:
            headers["Content-Disposition"] = disposition_val
        if extra_headers:
            headers.update(extra_headers)
        if is_head:
            return Response(status_code=206, headers=headers, media_type=content_type)
        return StreamingResponse(
            range_stream_file(file_path, start, end),
            status_code=206,
            headers=headers,
        )

    headers = {
        "Content-Length": str(file_size),
        "Accept-Ranges": "bytes",
        "Content-Type": content_type,
    }
    if disposition_val:
        headers["Content-Disposition"] = disposition_val
    if extra_headers:
        headers.update(extra_headers)
    if is_head:
        return Response(status_code=200, headers=headers, media_type=content_type)

    file_resp_headers = {"Accept-Ranges": "bytes"}
    if disposition_val:
        file_resp_headers["Content-Disposition"] = disposition_val
    if extra_headers:
        file_resp_headers.update(extra_headers)
    return FileResponse(
        path=str(file_path),
        media_type=content_type,
        headers=file_resp_headers,
    )

@dataclass(frozen=True)
class _MediaAssetSnapshot:
    """Detached scalar copy of MediaAsset metadata so no ORM instance or DB session
    can ever outlive the lookup or leak into streaming generators/callbacks."""
    id: int
    lecture_id: int | None
    asset_type: str
    title: str | None
    content_text: str | None
    local_file_path: str | None
    telegram_message_id: int | None
    telegram_file_id: str | None
    file_size_bytes: int | None


def _load_media_asset_snapshot(
    asset_id: int,
    by_message_id: bool,
    request: Request,
) -> _MediaAssetSnapshot | None:
    """Fetches MediaAsset metadata in a short-lived DB session, ends the read
    transaction, and releases the pooled connection before returning."""
    db_override = request.app.dependency_overrides.get(get_db) if request.app else None
    gen = None
    if db_override is not None:
        gen = db_override()
        db = next(gen)
    else:
        db = SessionLocal()

    try:
        if by_message_id:
            row = db.query(MediaAsset).filter(MediaAsset.telegram_message_id == asset_id).first()
        else:
            row = db.query(MediaAsset).filter(MediaAsset.id == asset_id).first()
            if not row:
                row = db.query(MediaAsset).filter(MediaAsset.telegram_message_id == asset_id).first()

        if not row:
            return None

        return _MediaAssetSnapshot(
            id=row.id,
            lecture_id=row.lecture_id,
            asset_type=row.asset_type,
            title=row.title,
            content_text=row.content_text,
            local_file_path=row.local_file_path,
            telegram_message_id=row.telegram_message_id,
            telegram_file_id=row.telegram_file_id,
            file_size_bytes=row.file_size_bytes,
        )
    finally:
        # Explicitly end any implicit read transaction before returning connection to pool
        try:
            db.rollback()
        except Exception:
            pass
        if gen is not None:
            try:
                next(gen)
            except StopIteration:
                pass
            finally:
                gen.close()
        else:
            db.close()


@router.api_route("/stream/{asset_id}", methods=["GET", "HEAD"])
async def stream_media_asset(
    asset_id: int,
    request: Request,
    by_message_id: bool = False,
    download: bool = False,
):
    """
    Streams media assets (Audio, Video, PDF, Markdown) with HTTP Range support (206)
    and HTTP HEAD probe support for HTML5 audio and video players.

    Lookup Resolution Strategy (P0-STR-01):
    1. If `by_message_id=True`, resolves strictly by `telegram_message_id`.
    2. Otherwise, resolves primarily by primary key `MediaAsset.id`.
    3. If no asset matches primary key `MediaAsset.id`, falls back to `telegram_message_id`
       to maintain backward compatibility with legacy scripts.
    Eliminates collision risks where an asset's primary key matches another asset's message ID.
    """
    asset = _load_media_asset_snapshot(asset_id, by_message_id, request)

    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")


    is_head = request.method == "HEAD"

    # 1. If content_text is cached in database, return text directly
    if asset.content_text:
        headers = {"Content-Length": str(len(asset.content_text.encode('utf-8')))}
        return Response(content=b"" if is_head else asset.content_text.encode('utf-8'), media_type="text/plain; charset=utf-8", headers=headers)

    # 1.1 Direct Remote Storage Redirect (e.g. Supabase Storage CDN)
    if asset.local_file_path and (asset.local_file_path.startswith("http://") or asset.local_file_path.startswith("https://")):
        return RedirectResponse(url=asset.local_file_path, status_code=307)

    local_path = Path(asset.local_file_path) if asset.local_file_path else None

    # If it's markdown or json on disk, serve as text
    if asset.asset_type in {"quiz_md", "study_guide_md", "flashcards_md", "mind_map_json"}:
        if local_path and local_path.exists() and is_safe_path(local_path):
            with open(local_path, "r", encoding="utf-8", errors="replace") as f:
                content = f.read()
            headers = {"Content-Length": str(len(content.encode('utf-8')))}
            return Response(content=b"" if is_head else content.encode('utf-8'), media_type="text/plain; charset=utf-8", headers=headers)

    media_types = {
        "audio": "audio/mp4",
        "video": "video/mp4",
        "pdf": "application/pdf",
        "original_pdf": "application/pdf"
    }
    content_type = media_types.get(asset.asset_type, "application/octet-stream")
    is_pdf = asset.asset_type in {"pdf", "original_pdf"}
    should_download = download and is_pdf
    disposition_val = build_pdf_content_disposition(asset.title, asset.lecture_id) if should_download else None

    # 2. Primary Cloud Streaming: NVMe LRU cache first, else stream via Telethon MTProto & cache cleanly
    if asset.telegram_message_id:
        cache_key = f"msg_{asset.telegram_message_id}.bin"
        range_header = request.headers.get("Range")

        # Fast-path NVMe check before RPC when asset size is recorded in DB or on Telethon failure
        expected_db_size = asset.file_size_bytes if (asset.file_size_bytes and asset.file_size_bytes > 0) else None
        if expected_db_size:
            cached_fast = media_disk_cache.get_cached_file(cache_key, expected_size=expected_db_size)
            if cached_fast is not None:
                return _serve_disk_file(
                    cached_fast,
                    expected_db_size,
                    range_header,
                    is_head,
                    content_type,
                    disposition_val,
                    extra_headers={"X-Media-Cache": "HIT"},
                )

        try:
            meta = await telethon_streamer.get_file_metadata(asset.telegram_message_id)
            if meta and meta.get("file_size"):
                file_size = int(meta["file_size"])
                cached_path = media_disk_cache.get_cached_file(cache_key, expected_size=file_size)
                if cached_path is not None:
                    return _serve_disk_file(
                        cached_path,
                        file_size,
                        range_header,
                        is_head,
                        content_type,
                        disposition_val,
                        extra_headers={"X-Media-Cache": "HIT"},
                    )

                if range_header:
                    start, end = _parse_byte_range(range_header, file_size)
                    headers = {
                        "Content-Range": f"bytes {start}-{end}/{file_size}",
                        "Accept-Ranges": "bytes",
                        "Content-Length": str(end - start + 1),
                        "Content-Type": content_type,
                        "X-Media-Cache": "MISS",
                    }
                    if disposition_val:
                        headers["Content-Disposition"] = disposition_val
                    if is_head:
                        return Response(status_code=206, headers=headers, media_type=content_type)

                    if start == 0 and end == file_size - 1:
                        source = telethon_streamer.stream_media_chunks(asset.telegram_message_id, 0, file_size - 1)
                        stream_iter = media_disk_cache.tee_stream(cache_key, file_size, source)
                    else:
                        media_disk_cache.schedule_background_fill(
                            cache_key,
                            file_size,
                            lambda msg_id=asset.telegram_message_id, fsz=file_size: telethon_streamer.stream_media_chunks(
                                msg_id, 0, fsz - 1
                            ),
                        )
                        stream_iter = telethon_streamer.stream_media_chunks(asset.telegram_message_id, start, end)

                    return StreamingResponse(
                        stream_iter,
                        status_code=206,
                        headers=headers,
                    )
                else:
                    headers = {
                        "Content-Length": str(file_size),
                        "Accept-Ranges": "bytes",
                        "Content-Type": content_type,
                        "X-Media-Cache": "MISS",
                    }
                    if disposition_val:
                        headers["Content-Disposition"] = disposition_val
                    if is_head:
                        return Response(status_code=200, headers=headers, media_type=content_type)

                    source = telethon_streamer.stream_media_chunks(asset.telegram_message_id, 0, file_size - 1)
                    return StreamingResponse(
                        media_disk_cache.tee_stream(cache_key, file_size, source),
                        headers=headers,
                    )
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Telethon streaming exception for msg {asset.telegram_message_id} (Asset #{asset.id}): {e}", exc_info=True)
            # Last-chance NVMe cache fallback even if Telegram RPC fails temporarily
            fallback_cached = media_disk_cache.get_cached_file(cache_key, expected_size=expected_db_size)
            if fallback_cached is not None:
                return _serve_disk_file(
                    fallback_cached,
                    fallback_cached.stat().st_size,
                    range_header,
                    is_head,
                    content_type,
                    disposition_val,
                    extra_headers={"X-Media-Cache": "HIT"},
                )

    # 3. Fallback to local file streaming (reject unapproved paths on any OS)
    if local_path and not is_safe_path(local_path) and (local_path.exists() or not asset.telegram_file_id):
        raise HTTPException(status_code=403, detail="Access to specified file path is forbidden")

    if local_path and local_path.exists():
        file_size = local_path.stat().st_size
        return _serve_disk_file(
            local_path,
            file_size,
            request.headers.get("Range"),
            is_head,
            content_type,
            disposition_val,
        )


    # 4. Fallback: Telegram Bot API direct proxy streaming (Never expose bot token in client redirects!)
    if asset.telegram_file_id:
        proxy_resp, proxy_client = await telegram_storage.stream_file_bytes(
            asset.telegram_file_id,
            request.headers.get("Range")
        )
        if proxy_resp and proxy_client:
            if proxy_resp.status_code in (200, 206):
                resp_headers = {
                    "Accept-Ranges": "bytes",
                    "Content-Type": content_type
                }
                if disposition_val:
                    resp_headers["Content-Disposition"] = disposition_val
                if "content-length" in proxy_resp.headers:
                    resp_headers["Content-Length"] = proxy_resp.headers["content-length"]
                if "content-range" in proxy_resp.headers:
                    resp_headers["Content-Range"] = proxy_resp.headers["content-range"]

                if is_head:
                    await proxy_resp.aclose()
                    await proxy_client.aclose()
                    return Response(status_code=proxy_resp.status_code, headers=resp_headers, media_type=content_type)

                async def proxy_generator():
                    try:
                        async for chunk in proxy_resp.aiter_bytes(chunk_size=CHUNK_SIZE):
                            yield chunk
                    finally:
                        await proxy_resp.aclose()
                        await proxy_client.aclose()

                return StreamingResponse(
                    proxy_generator(),
                    status_code=proxy_resp.status_code,
                    headers=resp_headers,
                    media_type=content_type
                )
            else:
                await proxy_resp.aclose()
                await proxy_client.aclose()

    raise HTTPException(status_code=404, detail="Media file content is unavailable")
