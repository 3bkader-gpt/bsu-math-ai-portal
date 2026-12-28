"""Regression tests proving /api/stream/{asset_id} releases its DB session
before streaming begins and never holds a pooled connection during slow I/O,
across NVMe/local disk, Telethon MTProto, Bot API proxy fallback, and client disconnects.
"""
import asyncio
import httpx
import pytest
from pathlib import Path
from unittest.mock import AsyncMock, patch

from app.main import app
from app.config import settings
from app.db.database import SessionLocal, get_db
from app.db.models import Lecture, MediaAsset
from app.routes import stream as stream_mod


class _TrackingSession:
    """Wraps a real SQLAlchemy Session and tracks live checked-out count."""

    active = 0
    total_opened = 0
    total_closed = 0
    total_rollbacks = 0

    @classmethod
    def reset(cls):
        cls.active = 0
        cls.total_opened = 0
        cls.total_closed = 0
        cls.total_rollbacks = 0

    def __init__(self, inner):
        self._inner = inner
        self._closed = False
        _TrackingSession.active += 1
        _TrackingSession.total_opened += 1

    def __getattr__(self, name):
        return getattr(self._inner, name)

    def rollback(self):
        _TrackingSession.total_rollbacks += 1
        return self._inner.rollback()

    def close(self):
        if not self._closed:
            self._closed = True
            _TrackingSession.active -= 1
            _TrackingSession.total_closed += 1
            return self._inner.close()


def _create_asset(**kwargs) -> int:
    with SessionLocal() as db:
        lec = db.query(Lecture).first()
        asset = MediaAsset(lecture_id=lec.id, **kwargs)
        db.add(asset)
        db.commit()
        db.refresh(asset)
        return asset.id


@pytest.mark.asyncio
async def test_local_disk_range_stream_releases_db_before_first_byte(tmp_path):
    """NVMe/local disk 206 Range streaming must hold 0 DB sessions before & during chunk reads."""
    _TrackingSession.reset()
    media_file = settings.MEDIA_DIR / "lifecycle_test_video.mp4"
    media_file.parent.mkdir(parents=True, exist_ok=True)
    payload = b"A" * 16 + b"B" * 16
    media_file.write_bytes(payload)

    asset_id = _create_asset(
        asset_type="video",
        title="Lifecycle Local Video",
        local_file_path=str(media_file),
        file_size_bytes=len(payload),
    )

    observed_active_during_stream = []
    orig_range_stream = stream_mod.range_stream_file

    def slow_range_stream(file_path: Path, start: int, end: int):
        # Must already be 0 BEFORE first byte is read from disk
        observed_active_during_stream.append(_TrackingSession.active)
        for chunk in orig_range_stream(file_path, start, end):
            observed_active_during_stream.append(_TrackingSession.active)
            yield chunk

    def tracked_factory():
        return _TrackingSession(SessionLocal())

    with patch.object(stream_mod, "SessionLocal", side_effect=tracked_factory), \
         patch.object(stream_mod, "range_stream_file", side_effect=slow_range_stream):
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            resp = await client.get(f"/api/stream/{asset_id}", headers={"Range": "bytes=0-15"})
            assert resp.status_code == 206
            assert resp.headers["Content-Range"] == f"bytes 0-15/{len(payload)}"
            assert resp.headers["Accept-Ranges"] == "bytes"
            assert resp.content == b"A" * 16

    assert _TrackingSession.total_opened == 1
    assert _TrackingSession.total_closed == 1
    assert _TrackingSession.total_rollbacks >= 1
    assert _TrackingSession.active == 0
    assert observed_active_during_stream and all(v == 0 for v in observed_active_during_stream)


@pytest.mark.asyncio
async def test_telethon_stream_releases_db_before_rpc_and_chunks():
    """Telethon MTProto streaming must release DB before awaiting get_file_metadata and during slow chunks."""
    _TrackingSession.reset()
    asset_id = _create_asset(
        asset_type="video",
        title="Lifecycle Telethon Video",
        telegram_message_id=991001,
        file_size_bytes=12,
    )

    observed = []

    async def fake_meta(msg_id):
        observed.append(("meta", _TrackingSession.active))
        return {"file_size": 12}

    async def slow_chunks(msg_id, start, end):
        for part in (b"hello ", b"world!"):
            observed.append(("before_yield", _TrackingSession.active))
            await asyncio.sleep(0.02)
            yield part

    def tracked_factory():
        return _TrackingSession(SessionLocal())

    with patch.object(stream_mod, "SessionLocal", side_effect=tracked_factory), \
         patch.object(stream_mod.media_disk_cache, "get_cached_file", return_value=None), \
         patch.object(stream_mod.media_disk_cache, "tee_stream", side_effect=lambda k, sz, src: src), \
         patch.object(stream_mod.telethon_streamer, "get_file_metadata", side_effect=fake_meta), \
         patch.object(stream_mod.telethon_streamer, "stream_media_chunks", side_effect=slow_chunks):
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            resp = await client.get(f"/api/stream/{asset_id}", headers={"Range": "bytes=0-11"})
            assert resp.status_code == 206
            assert resp.headers["X-Media-Cache"] == "MISS"
            assert resp.content == b"hello world!"

    assert _TrackingSession.active == 0
    assert _TrackingSession.total_closed == 1
    assert len(observed) == 3
    assert all(cnt == 0 for _, cnt in observed)


@pytest.mark.asyncio
async def test_bot_api_proxy_stream_and_client_disconnect_keep_db_released():
    """Bot API proxy fallback releases DB before HTTP call and stays at 0 even if client disconnects mid-stream."""
    _TrackingSession.reset()
    asset_id = _create_asset(
        asset_type="audio",
        title="Lifecycle Bot API Audio",
        telegram_file_id="fake_tg_file_id_123",
        file_size_bytes=30,
    )

    observed = []
    closed_flags = {"resp": False, "client": False}

    class FakeProxyResp:
        status_code = 206
        headers = {"content-length": "30", "content-range": "bytes 0-29/30"}

        async def aiter_bytes(self, chunk_size=1024):
            for part in (b"0123456789", b"abcdefghij", b"klmnopqrst"):
                observed.append(_TrackingSession.active)
                await asyncio.sleep(0.02)
                yield part

        async def aclose(self):
            closed_flags["resp"] = True

    class FakeProxyClient:
        async def aclose(self):
            closed_flags["client"] = True

    async def fake_stream_bytes(file_id, range_header):
        observed.append(_TrackingSession.active)
        return FakeProxyResp(), FakeProxyClient()

    def tracked_factory():
        return _TrackingSession(SessionLocal())

    with patch.object(stream_mod, "SessionLocal", side_effect=tracked_factory), \
         patch.object(stream_mod.telegram_storage, "stream_file_bytes", side_effect=fake_stream_bytes):
        # Drive the ASGI app directly so we trigger a genuine Starlette http.disconnect after chunk 1
        sent_chunks = []
        disconnect_event = asyncio.Event()

        scope = {
            "type": "http",
            "asgi": {"version": "3.0"},
            "http_version": "1.1",
            "method": "GET",
            "scheme": "http",
            "path": f"/api/stream/{asset_id}",
            "raw_path": f"/api/stream/{asset_id}".encode(),
            "query_string": b"",
            "headers": [(b"range", b"bytes=0-29")],
            "client": ("127.0.0.1", 12345),
            "server": ("test", 80),
        }

        async def receive():
            await disconnect_event.wait()
            return {"type": "http.disconnect"}

        status_holder = {}

        async def send(message):
            if message["type"] == "http.response.start":
                status_holder["status"] = message["status"]
            elif message["type"] == "http.response.body":
                body = message.get("body", b"")
                if body:
                    sent_chunks.append(body)
                    disconnect_event.set()  # abrupt client disconnect after first chunk

        await app(scope, receive, send)

    assert status_holder.get("status") == 206
    assert sent_chunks and sent_chunks[0] == b"0123456789"
    assert _TrackingSession.active == 0
    assert _TrackingSession.total_closed == 1
    assert observed and all(v == 0 for v in observed)
    assert closed_flags["resp"] is True
    assert closed_flags["client"] is True
