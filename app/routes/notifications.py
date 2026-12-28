"""API Routes for In-App & Web Push Notifications.

GET /api/notifications serves identical global broadcast rows for all students
(no user/auth/persona variation). A bounded process-local in-memory TTL cache
(default 20s) prevents repeated polling from opening DB sessions on cache hits,
with per-key single-flight locking to prevent miss stampedes. Because the cache
is process-local, cross-process freshness (e.g., notifications inserted by
home_worker.py) is bounded by the TTL.
"""

from collections import OrderedDict
from datetime import datetime
import threading
import time
from typing import Callable, Optional, List, Tuple, Union
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.config import settings
from app.db.database import SessionLocal, get_db
from app.db.models import Notification, PushSubscription, User
from app.services.auth_service import get_current_user
from app.services.notification_service import dispatch_web_push_payload, send_scheduled_study_reminders

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])

NOTIFICATIONS_CACHE_TTL_SECONDS = 20.0
NOTIFICATIONS_CACHE_MAX_ENTRIES = 64


class PushSubscriptionKeys(BaseModel):
    p256dh: str
    auth: str


class PushSubscriptionRequest(BaseModel):
    endpoint: str
    keys: PushSubscriptionKeys
    userAgent: Optional[str] = None
    userId: Optional[str] = None
    studentName: Optional[str] = None


from uuid import UUID


class SubscriberInfo(BaseModel):
    model_config = {"from_attributes": True}

    id: int
    user_id: Optional[Union[UUID, str]] = None
    student_name: Optional[str] = None
    user_agent: Optional[str] = None
    created_at: datetime


class UnsubscribeRequest(BaseModel):
    endpoint: str


class NotificationResponse(BaseModel):
    model_config = {"frozen": True}

    id: int
    lecture_id: Optional[int] = None
    subject_name: str
    lecture_num: int
    doctor: Optional[str] = None
    title: str
    message: str
    icon: str
    url: str
    created_at: datetime


class _NotificationsTTLCache:
    """Bounded, thread-safe, process-local TTL cache with per-key single-flight locking.

    Stores only immutable NotificationResponse tuples (never ORM objects or DB sessions).
    Cross-process freshness is bounded by ``ttl_seconds``.
    """

    def __init__(
        self,
        ttl_seconds: float = NOTIFICATIONS_CACHE_TTL_SECONDS,
        max_entries: int = NOTIFICATIONS_CACHE_MAX_ENTRIES,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.ttl_seconds = ttl_seconds
        self.max_entries = max_entries
        self._clock = clock
        self._guard = threading.Lock()
        self._entries: "OrderedDict[Tuple[int, int], Tuple[float, Tuple[NotificationResponse, ...]]]" = OrderedDict()
        # Reference-counted per-key single-flight locks: pruned to 0 when no misses are in flight
        self._inflight_locks: dict[Tuple[int, int], list] = {}
        self._generation = 0

    def _get_locked(self, key: Tuple[int, int], now: float) -> Optional[Tuple[NotificationResponse, ...]]:
        entry = self._entries.get(key)
        if entry is None:
            return None
        expires_at, value = entry
        if now >= expires_at:
            self._entries.pop(key, None)
            return None
        self._entries.move_to_end(key)
        return value

    def get_or_load(
        self,
        key: Tuple[int, int],
        loader: Callable[[], Tuple[NotificationResponse, ...]],
    ) -> Tuple[NotificationResponse, ...]:
        now = self._clock()
        with self._guard:
            cached = self._get_locked(key, now)
            if cached is not None:
                return cached
            slot = self._inflight_locks.get(key)
            if slot is None:
                slot = [threading.Lock(), 1]
                self._inflight_locks[key] = slot
            else:
                slot[1] += 1
            key_lock: threading.Lock = slot[0]

        try:
            with key_lock:
                now = self._clock()
                with self._guard:
                    cached = self._get_locked(key, now)
                    if cached is not None:
                        return cached
                    load_generation = self._generation

                # Execute DB query outside global cache guard; single-flight lock prevents stampedes
                loaded = loader()

                now = self._clock()
                with self._guard:
                    # Only publish if no invalidation occurred while this load was in flight
                    if self._generation == load_generation:
                        self._evict_expired_locked(now)
                        while len(self._entries) >= self.max_entries:
                            self._entries.popitem(last=False)
                        self._entries[key] = (now + self.ttl_seconds, loaded)
                        self._entries.move_to_end(key)
                return loaded
        finally:
            with self._guard:
                slot = self._inflight_locks.get(key)
                if slot is not None:
                    slot[1] -= 1
                    if slot[1] <= 0:
                        self._inflight_locks.pop(key, None)

    def _evict_expired_locked(self, now: float) -> None:
        expired = [k for k, (exp, _) in self._entries.items() if now >= exp]
        for k in expired:
            self._entries.pop(k, None)

    def invalidate(self) -> None:
        with self._guard:
            self._generation += 1
            self._entries.clear()


_notifications_cache = _NotificationsTTLCache()


def invalidate_notifications_cache() -> None:
    """Clears all cached global notification pages in this process after a committed write."""
    _notifications_cache.invalidate()


def _fetch_notifications_from_db(
    limit: int,
    offset: int,
    request: Request,
) -> Tuple[NotificationResponse, ...]:
    db_override = request.app.dependency_overrides.get(get_db) if request.app else None
    gen = None
    if db_override is not None:
        gen = db_override()
        db = next(gen)
    else:
        db = SessionLocal()

    try:
        rows = (
            db.query(Notification)
            .order_by(Notification.created_at.desc(), Notification.id.desc())
            .offset(offset)
            .limit(limit)
            .all()
        )
        return tuple(
            NotificationResponse(
                id=row.id,
                lecture_id=row.lecture_id,
                subject_name=row.subject_name,
                lecture_num=row.lecture_num,
                doctor=row.doctor,
                title=row.title,
                message=row.message,
                icon=row.icon,
                url=row.url,
                created_at=row.created_at,
            )
            for row in rows
        )
    finally:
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


@router.get("", response_model=List[NotificationResponse])
def get_notifications(
    request: Request,
    limit: int = Query(25, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    """Returns recent global student notifications ordered by creation date descending.

    Served from a bounded 20s process-local TTL cache so cache hits do not open a DB session.
    """
    return list(
        _notifications_cache.get_or_load(
            (limit, offset),
            lambda: _fetch_notifications_from_db(limit, offset, request),
        )
    )


@router.get("/vapid-public-key")
def get_vapid_public_key():
    """Returns the application server public key needed for browser PushManager subscription."""
    return {"publicKey": settings.VAPID_PUBLIC_KEY}


@router.post("/subscribe")
def subscribe_push(req: PushSubscriptionRequest, db: Session = Depends(get_db)):
    """Registers or updates a student browser/mobile Web Push subscription, linking student identity if available."""
    endpoint = req.endpoint.strip()
    if not endpoint:
        raise HTTPException(status_code=400, detail="Invalid endpoint")

    existing = db.query(PushSubscription).filter(PushSubscription.endpoint == endpoint).first()
    if existing:
        existing.p256dh = req.keys.p256dh
        existing.auth = req.keys.auth
        if req.userAgent:
            existing.user_agent = req.userAgent
        if req.userId:
            existing.user_id = req.userId
        if req.studentName:
            existing.student_name = req.studentName
        db.commit()
        return {"success": True, "message": "تم تحديث اشتراك الإشعارات وربطه بالبروفايل"}

    new_sub = PushSubscription(
        endpoint=endpoint,
        p256dh=req.keys.p256dh,
        auth=req.keys.auth,
        user_agent=req.userAgent,
        user_id=req.userId,
        student_name=req.studentName,
    )
    db.add(new_sub)
    db.commit()
    return {"success": True, "message": "تم تفعيل الإشعارات بنجاح وربطها بالبروفايل"}


@router.get("/subscribers", response_model=List[SubscriberInfo])
def get_subscribers(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Returns all active push subscribers with their linked student identities. Restricted to admins."""
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="غير مصرح: عرض المشتركين مقتصر على المشرفين فقط"
        )
    subs = db.query(PushSubscription).order_by(PushSubscription.created_at.desc()).all()
    return subs


@router.post("/unsubscribe")
def unsubscribe_push(req: UnsubscribeRequest, db: Session = Depends(get_db)):
    """Removes a push subscription."""
    db.query(PushSubscription).filter(PushSubscription.endpoint == req.endpoint.strip()).delete()
    db.commit()
    return {"success": True, "message": "تم إلغاء الاشتراك"}


@router.post("/test-push")
def test_push_notification(
    endpoint: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Sends a friendly test push notification to verify connectivity. Restricted to admins."""
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="غير مصرح: إرسال الإشعارات التجريبية مقتصر على المشرفين فقط"
        )
    query = db.query(PushSubscription)
    if endpoint:
        query = query.filter(PushSubscription.endpoint == endpoint.strip())
    subs = query.all()

    if not subs:
        raise HTTPException(status_code=404, detail="No active push subscriptions found to test")

    test_payload = {
        "title": "🌸 تجربة إشعارات المنصة!",
        "body": "الإشعارات شغالة ومية مية على جهازك! أول ما تنزل أي محاضرة جديدة هتوصلك فوراً ☕✨",
        "icon": "/icons/icon-192.png",
        "badge": "/icons/icon-192.png",
        "data": {
            "url": "/",
            "test": True
        }
    }

    delivered = 0
    for s in subs:
        if dispatch_web_push_payload(s, test_payload):
            delivered += 1

    return {"success": True, "delivered": delivered, "total": len(subs)}


@router.post("/send-study-reminders")
def trigger_scheduled_study_reminders(
    dry_run: bool = Query(False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Triggers personalized daily study push reminders to subscribers. Restricted to admins."""
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="غير مصرح: إرسال تذكيرات المذاكرة مقتصر على المشرفين فقط"
        )
    return send_scheduled_study_reminders(db, dry_run=dry_run)
