"""Regression tests for the bounded process-local TTL cache on GET /api/notifications."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import threading
import time
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app
from app.db.database import SessionLocal
from app.db.models import Lecture, Notification, Subject
from app.routes import notifications as notif_mod
from app.services.notification_service import record_notification


def _seed_notifications(count: int) -> list[int]:
    ids = []
    with SessionLocal() as db:
        db.query(Notification).delete()
        db.commit()
        for i in range(count):
            n = Notification(
                lecture_id=None,
                subject_name=f"مادة {i + 1}",
                lecture_num=i + 1,
                doctor="د. اختبار",
                title=f"إشعار {i + 1}",
                message=f"محتوى إشعار رقم {i + 1}",
                icon="🔔",
                url=f"/lecture?id={i + 1}",
                created_at=datetime(2026, 12, 28, 12, i, 0, tzinfo=timezone.utc),
            )
            db.add(n)
            db.flush()
            ids.append(n.id)
        db.commit()
    notif_mod.invalidate_notifications_cache()
    return ids


def test_cache_hits_open_zero_db_sessions_and_reduce_queries():
    """10 identical polls must open exactly 1 DB session (90% local query reduction)."""
    _seed_notifications(3)
    sessions_opened = 0

    def counting_session():
        nonlocal sessions_opened
        sessions_opened += 1
        return SessionLocal()

    client = TestClient(app)
    with patch.object(notif_mod, "SessionLocal", side_effect=counting_session):
        responses = [client.get("/api/notifications?limit=25") for _ in range(10)]

    assert all(r.status_code == 200 for r in responses)
    assert len(responses[0].json()) == 3
    assert all(r.json() == responses[0].json() for r in responses[1:])
    assert sessions_opened == 1


def test_cache_respects_ttl_expiry_and_pagination_keys():
    """Distinct (limit, offset) keys stay isolated; entries refresh after TTL expiry."""
    _seed_notifications(4)
    fake_now = [1000.0]
    cache = notif_mod._NotificationsTTLCache(ttl_seconds=20.0, max_entries=64, clock=lambda: fake_now[0])
    sessions_opened = 0

    def counting_session():
        nonlocal sessions_opened
        sessions_opened += 1
        return SessionLocal()

    client = TestClient(app)
    with patch.object(notif_mod, "_notifications_cache", cache), \
         patch.object(notif_mod, "SessionLocal", side_effect=counting_session):
        p1 = client.get("/api/notifications?limit=2&offset=0")
        p1_hit = client.get("/api/notifications?limit=2&offset=0")
        p2 = client.get("/api/notifications?limit=2&offset=2")
        bad = client.get("/api/notifications?limit=101")

        assert p1.status_code == 200 and len(p1.json()) == 2
        assert p1_hit.json() == p1.json()
        assert p2.status_code == 200 and len(p2.json()) == 2
        assert {x["id"] for x in p1.json()}.isdisjoint({x["id"] for x in p2.json()})
        assert bad.status_code == 422
        assert sessions_opened == 2  # 1 for (2,0) + 1 for (2,2)

        # Advance clock past 20s TTL -> must re-query DB
        fake_now[0] += 21.0
        p1_after = client.get("/api/notifications?limit=2&offset=0")
        assert p1_after.status_code == 200
        assert sessions_opened == 3


def test_cache_evicts_oldest_when_bounded_capacity_reached():
    """Bounded max_entries prevents unbounded memory growth across pagination sweeps."""
    cache = notif_mod._NotificationsTTLCache(ttl_seconds=20.0, max_entries=2)
    loads = []

    def make_loader(tag: int):
        def _load():
            loads.append(tag)
            return ()
        return _load

    cache.get_or_load((1, 0), make_loader(1))
    cache.get_or_load((2, 0), make_loader(2))
    cache.get_or_load((3, 0), make_loader(3))  # evicts (1, 0)

    assert len(cache._entries) == 2
    assert (1, 0) not in cache._entries
    assert (2, 0) in cache._entries and (3, 0) in cache._entries

    # Reloading evicted (1, 0) invokes loader again
    cache.get_or_load((1, 0), make_loader(1))
    assert loads == [1, 2, 3, 1]


def test_inflight_locks_pruned_under_arbitrary_pagination_sweeps_and_errors():
    """Per-key single-flight locks must be pruned after completion/error and never grow unbounded."""
    cache = notif_mod._NotificationsTTLCache(ttl_seconds=20.0, max_entries=8)

    for offset in range(120):
        cache.get_or_load((25, offset), lambda: ())

    assert len(cache._entries) == 8
    assert len(cache._inflight_locks) == 0

    # Also verify lock cleanup when loader raises an exception
    def failing_loader():
        raise RuntimeError("boom")

    try:
        cache.get_or_load((25, 9999), failing_loader)
    except RuntimeError:
        pass
    assert len(cache._inflight_locks) == 0


def test_concurrent_cache_misses_prevent_stampede():
    """8 concurrent cold misses on the same key must execute exactly 1 DB query."""
    _seed_notifications(2)
    cache = notif_mod._NotificationsTTLCache(ttl_seconds=20.0, max_entries=64)
    db_calls = 0
    call_lock = threading.Lock()
    orig_fetch = notif_mod._fetch_notifications_from_db

    def slow_fetch(limit, offset, request):
        nonlocal db_calls
        with call_lock:
            db_calls += 1
        time.sleep(0.08)
        return orig_fetch(limit, offset, request)

    client = TestClient(app)
    with patch.object(notif_mod, "_notifications_cache", cache), \
         patch.object(notif_mod, "_fetch_notifications_from_db", side_effect=slow_fetch):
        with ThreadPoolExecutor(max_workers=8) as pool:
            futs = [pool.submit(client.get, "/api/notifications?limit=25") for _ in range(8)]
            results = [f.result() for f in futs]

    assert all(r.status_code == 200 and len(r.json()) == 2 for r in results)
    assert db_calls == 1


def test_invalidation_after_commit_and_failed_write_safety():
    """Committed record_notification invalidates cache; failed write never publishes stale/uncommitted data."""
    _seed_notifications(1)
    client = TestClient(app)

    # Warm cache with 1 notification
    r1 = client.get("/api/notifications?limit=25")
    assert r1.status_code == 200 and len(r1.json()) == 1

    # Create a new lecture so record_notification can commit a 2nd notification
    with SessionLocal() as db:
        sub = db.query(Subject).first()
        lec = Lecture(subject_id=sub.id, lecture_num=99, title="محاضرة إشعار جديد", status="completed")
        db.add(lec)
        db.commit()
        db.refresh(lec)
        lec_id = lec.id

    # 1. Failed write (commit raises): must NOT invalidate or leak uncommitted notification
    with SessionLocal() as db:
        lec_obj = db.get(Lecture, lec_id)
        with patch.object(db, "commit", side_effect=RuntimeError("simulated DB failure")):
            try:
                record_notification(db, lec_obj)
            except RuntimeError:
                db.rollback()

    r_after_fail = client.get("/api/notifications?limit=25")
    assert r_after_fail.status_code == 200 and len(r_after_fail.json()) == 1

    # 2. Successful committed write: invalidates cache immediately
    with SessionLocal() as db:
        lec_obj = db.get(Lecture, lec_id)
        created = record_notification(db, lec_obj)
        assert created is not None

    r_after_commit = client.get("/api/notifications?limit=25")
    assert r_after_commit.status_code == 200 and len(r_after_commit.json()) == 2
