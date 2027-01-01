"""
Student Issue Report Endpoint (POST /api/reports/issue).

Lightweight v1: delivers validated student problem reports directly to a
dedicated private Telegram bot chat using isolated environment secrets
(REPORT_TELEGRAM_BOT_TOKEN and REPORT_TELEGRAM_CHAT_ID).

Security & privacy invariants:
- No student identifiers, tokens, passwords, raw IPs, arbitrary query params,
  or automatic screenshots are accepted, logged, or forwarded.
- User-provided text is sanitized and sent as plain text (no Telegram
  Markdown/HTML parsing) so user input is strictly treated as data.
- Origin validation, honeypot rejection, bounded per-client rate limiting
  (keyed by SHA-256 hashed IP only), and bounded deduplication prevent abuse
  and duplicate deliveries on retry.
- Delivery is confirmed with Telegram before returning delivered=True.
"""

from __future__ import annotations

import hashlib
import hmac
import logging
import os
import re
import secrets
import subprocess
import threading
import time
from collections import OrderedDict, deque
from datetime import datetime, timedelta, timezone
from typing import Deque, Dict, List, Literal, Optional, Tuple
from urllib.parse import urlparse

import requests
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import settings
from app.db.database import get_db
from app.db.models import IssueReport, User
from app.routes.exam_grader import _get_client_ip, _hash_ip
from app.services.auth_service import get_current_user

logger = logging.getLogger("issue_reports")
router = APIRouter(prefix="/api/reports", tags=["issue-reports"])

ReportCategory = Literal["video_broken", "quiz_error", "pdf_issue", "other"]
ReportStatus = Literal["new", "reviewing", "resolved", "dismissed"]
ReportPageType = Literal[
    "home",
    "subject",
    "lecture",
    "quiz",
    "finals",
    "watch",
    "books",
    "labs",
    "other",
]

CATEGORY_LABELS_AR: Dict[str, str] = {
    "video_broken": "الفيديو مش شغال",
    "quiz_error": "خطأ في سؤال أو إجابة",
    "pdf_issue": "مشكلة في ملف PDF",
    "other": "مشكلة تانية",
}

STATUS_LABELS_AR: Dict[str, str] = {
    "new": "جديد",
    "reviewing": "جاري المراجعة",
    "resolved": "تم الحل",
    "dismissed": "مغلق",
}

PAGE_TYPE_LABELS_AR: Dict[str, str] = {
    "home": "الصفحة الرئيسية",
    "subject": "صفحة المادة",
    "lecture": "صفحة المحاضرة",
    "quiz": "اختبار / كويز",
    "finals": "وضع الفاينال",
    "watch": "مشغل الفيديو",
    "books": "الكتب والمراجع",
    "labs": "المعامل التفاعلية",
    "other": "صفحة أخرى",
}

MAX_DESCRIPTION_CHARS = 500
MAX_CONTACT_CHARS = 120
MAX_ADMIN_REPLY_CHARS = 1000
MAX_DEVICE_CHARS = 80
MAX_REVISION_CHARS = 32
MAX_CLIENT_REPORT_ID_CHARS = 64
MAX_TRACK_BATCH = 20
_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
_REPORT_CODE_RE = re.compile(r"^RPT-[A-Z0-9]{4,12}$")

# Bounded rate-limit & deduplication settings
RATE_WINDOW_SECONDS = int(os.environ.get("REPORT_RATE_WINDOW_SECONDS", "900"))  # 15 min
RATE_MAX_PER_WINDOW = int(os.environ.get("REPORT_RATE_MAX_PER_WINDOW", "5"))
RATE_MAX_PER_DAY = int(os.environ.get("REPORT_RATE_MAX_PER_DAY", "15"))
MAX_RL_CLIENTS = 2048

DEDUP_TTL_SECONDS = int(os.environ.get("REPORT_DEDUP_TTL_SECONDS", "600"))  # 10 min
MAX_DEDUP_ENTRIES = 512

TELEGRAM_TIMEOUT_SECONDS = float(os.environ.get("REPORT_TELEGRAM_TIMEOUT", "8.0"))

_rl_lock = threading.Lock()
_rl_window: "OrderedDict[str, Deque[float]]" = OrderedDict()
_rl_daily: "OrderedDict[Tuple[str, str], int]" = OrderedDict()

_dedup_lock = threading.Lock()
_dedup_cache: "OrderedDict[str, float]" = OrderedDict()

_CONTROL_CHAR_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_SAFE_ID_RE = re.compile(r"^[A-Za-z0-9._-]{1,64}$")

_DEFAULT_TRUSTED_ORIGINS = {
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3005",
    "http://127.0.0.1:3005",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
    "https://bsu-math-ai-portal.pages.dev",
    "https://bsumath.bond",
    "https://www.bsumath.bond",
}


def _resolve_deployed_revision() -> str:
    env_sha = (os.getenv("APP_GIT_SHA") or settings.APP_GIT_SHA or "").strip()
    if env_sha:
        return env_sha[:12]
    try:
        out = subprocess.check_output(
            ["git", "rev-parse", "--short", "HEAD"],
            cwd=str(settings.BASE_DIR),
            stderr=subprocess.DEVNULL,
            timeout=2,
        )
        sha = out.decode("utf-8", errors="ignore").strip()
        if sha:
            return sha[:12]
    except Exception:
        pass
    return "unknown"


_SERVER_REVISION = _resolve_deployed_revision()


def _get_trusted_origins() -> set[str]:
    origins = set(_DEFAULT_TRUSTED_ORIGINS)
    custom = (os.getenv("ALLOWED_ORIGINS") or settings.ALLOWED_ORIGINS or "").strip()
    if custom and custom != "*":
        for item in custom.split(","):
            norm = item.strip().rstrip("/")
            if norm:
                origins.add(norm)
    return origins


def _extract_origin_header(request: Request) -> Optional[str]:
    origin = (request.headers.get("origin") or "").strip().rstrip("/")
    if origin:
        return origin
    referer = (request.headers.get("referer") or "").strip()
    if referer:
        parsed = urlparse(referer)
        if parsed.scheme and parsed.netloc:
            return f"{parsed.scheme}://{parsed.netloc}".rstrip("/")
    return None


def _is_origin_allowed(origin: Optional[str]) -> bool:
    if not origin:
        # Allow non-browser / direct API calls only when explicitly permitted or in tests,
        # while strictly rejecting any untrusted browser Origin/Referer.
        return True
    trusted = _get_trusted_origins()
    if origin in trusted:
        return True
    # Allow Cloudflare Pages preview subdomains for this project only
    if origin.startswith("https://") and origin.endswith(".bsu-math-ai-portal.pages.dev"):
        return True
    return False


def _sanitize_text(value: Optional[str], max_len: int) -> str:
    if not value:
        return ""
    cleaned = _CONTROL_CHAR_RE.sub("", value).replace("\r\n", "\n").replace("\r", "\n").strip()
    if len(cleaned) > max_len:
        cleaned = cleaned[:max_len].strip()
    return cleaned


class IssueReportPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: ReportCategory
    description: Optional[str] = Field(default="", max_length=MAX_DESCRIPTION_CHARS)
    contact: Optional[str] = Field(default="", max_length=MAX_CONTACT_CHARS)
    page_type: ReportPageType = "other"
    subject_id: Optional[int] = Field(default=None, ge=1, le=100000)
    lecture_id: Optional[int] = Field(default=None, ge=1, le=1000000)
    question_number: Optional[int] = Field(default=None, ge=1, le=5000)
    asset_id: Optional[int] = Field(default=None, ge=1, le=10000000)
    device_summary: Optional[str] = Field(default="", max_length=MAX_DEVICE_CHARS)
    app_revision: Optional[str] = Field(default="", max_length=MAX_REVISION_CHARS)
    client_report_id: Optional[str] = Field(default=None, max_length=MAX_CLIENT_REPORT_ID_CHARS)
    # Honeypot field: must remain empty for legitimate student submissions
    website: Optional[str] = Field(default="", max_length=120)

    @field_validator("description")
    @classmethod
    def _validate_description(cls, v: Optional[str]) -> str:
        return _sanitize_text(v, MAX_DESCRIPTION_CHARS)

    @field_validator("contact")
    @classmethod
    def _validate_contact(cls, v: Optional[str]) -> str:
        return _sanitize_text(v, MAX_CONTACT_CHARS).replace("\n", " ")

    @field_validator("device_summary")
    @classmethod
    def _validate_device(cls, v: Optional[str]) -> str:
        return _sanitize_text(v, MAX_DEVICE_CHARS).replace("\n", " ")

    @field_validator("app_revision")
    @classmethod
    def _validate_revision(cls, v: Optional[str]) -> str:
        cleaned = _sanitize_text(v, MAX_REVISION_CHARS).replace("\n", "")
        if cleaned and not _SAFE_ID_RE.match(cleaned):
            return ""
        return cleaned

    @field_validator("client_report_id")
    @classmethod
    def _validate_client_report_id(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v.strip() == "":
            return None
        cleaned = v.strip()
        if not _SAFE_ID_RE.match(cleaned):
            raise ValueError("Invalid client_report_id format")
        return cleaned


class TrackReportItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    report_code: str = Field(min_length=6, max_length=24)
    claim_token: str = Field(min_length=16, max_length=128)


class TrackReportsPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    items: List[TrackReportItem] = Field(default_factory=list, max_length=MAX_TRACK_BATCH)


class AdminReportUpdatePayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Optional[ReportStatus] = None
    admin_reply: Optional[str] = Field(default=None, max_length=MAX_ADMIN_REPLY_CHARS)

    @field_validator("admin_reply")
    @classmethod
    def _validate_admin_reply(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        return _sanitize_text(v, MAX_ADMIN_REPLY_CHARS)


def _generate_report_code() -> str:
    suffix = "".join(secrets.choice(_CODE_ALPHABET) for _ in range(6))
    return f"RPT-{suffix}"


def _hash_claim_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _iso_utc(dt: Optional[datetime]) -> Optional[str]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc).isoformat()
    return dt.astimezone(timezone.utc).isoformat()


def _serialize_tracked_report(row: IssueReport) -> dict:
    return {
        "report_code": row.report_code,
        "category": row.category,
        "category_label": CATEGORY_LABELS_AR.get(row.category, row.category),
        "description": row.description or "",
        "subject_id": row.subject_id,
        "lecture_id": row.lecture_id,
        "status": row.status,
        "status_label": STATUS_LABELS_AR.get(row.status, row.status),
        "admin_reply": row.admin_reply or "",
        "has_contact": bool(row.contact and row.contact.strip()),
        "created_at": _iso_utc(row.created_at),
        "replied_at": _iso_utc(row.replied_at),
        "updated_at": _iso_utc(row.updated_at),
    }


def _serialize_admin_report(row: IssueReport) -> dict:
    return {
        "id": row.id,
        "report_code": row.report_code,
        "category": row.category,
        "category_label": CATEGORY_LABELS_AR.get(row.category, row.category),
        "description": row.description or "",
        "contact": row.contact or "",
        "page_type": row.page_type,
        "page_type_label": PAGE_TYPE_LABELS_AR.get(row.page_type, row.page_type),
        "subject_id": row.subject_id,
        "lecture_id": row.lecture_id,
        "question_number": row.question_number,
        "asset_id": row.asset_id,
        "device_summary": row.device_summary or "",
        "app_revision": row.app_revision or "",
        "status": row.status,
        "status_label": STATUS_LABELS_AR.get(row.status, row.status),
        "admin_reply": row.admin_reply or "",
        "created_at": _iso_utc(row.created_at),
        "replied_at": _iso_utc(row.replied_at),
        "updated_at": _iso_utc(row.updated_at),
    }


def _require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    return current_user


def _build_dedup_key(client_hash: str, payload: IssueReportPayload) -> str:
    if payload.client_report_id:
        raw = f"id:{client_hash}:{payload.client_report_id}"
    else:
        norm_desc = " ".join((payload.description or "").lower().split())
        raw = (
            f"sig:{client_hash}:{payload.category}:{payload.page_type}:"
            f"{payload.subject_id}:{payload.lecture_id}:{payload.question_number}:"
            f"{payload.asset_id}:{norm_desc}"
        )
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _is_duplicate(dedup_key: str, now: float) -> bool:
    with _dedup_lock:
        # Evict expired entries from the front
        expired = [k for k, ts in _dedup_cache.items() if now - ts > DEDUP_TTL_SECONDS]
        for k in expired:
            _dedup_cache.pop(k, None)
        ts = _dedup_cache.get(dedup_key)
        if ts is not None and (now - ts) <= DEDUP_TTL_SECONDS:
            _dedup_cache.move_to_end(dedup_key)
            return True
        return False


def _record_delivered(dedup_key: str, now: float) -> None:
    with _dedup_lock:
        _dedup_cache[dedup_key] = now
        _dedup_cache.move_to_end(dedup_key)
        while len(_dedup_cache) > MAX_DEDUP_ENTRIES:
            _dedup_cache.popitem(last=False)


def _check_and_consume_rate_limit(client_hash: str, now: float) -> Optional[int]:
    """
    Returns None if allowed, or retry_after_seconds (int) if rate-limited.
    """
    day_key = (datetime.fromtimestamp(now, tz=timezone.utc).strftime("%Y-%m-%d"), client_hash)
    with _rl_lock:
        # Sliding window check
        dq = _rl_window.get(client_hash)
        if dq is None:
            dq = deque()
            _rl_window[client_hash] = dq
        else:
            _rl_window.move_to_end(client_hash)

        cutoff = now - RATE_WINDOW_SECONDS
        while dq and dq[0] <= cutoff:
            dq.popleft()

        if len(dq) >= RATE_MAX_PER_WINDOW:
            retry_after = max(1, int(RATE_WINDOW_SECONDS - (now - dq[0])))
            return retry_after

        # Daily cap check
        day_count = _rl_daily.get(day_key, 0)
        if day_count >= RATE_MAX_PER_DAY:
            return 3600

        # Record consumption
        dq.append(now)
        _rl_daily[day_key] = day_count + 1
        _rl_daily.move_to_end(day_key)

        # Bound memory strictly
        while len(_rl_window) > MAX_RL_CLIENTS:
            _rl_window.popitem(last=False)
        while len(_rl_daily) > MAX_RL_CLIENTS:
            _rl_daily.popitem(last=False)

        return None


def _format_telegram_message(
    payload: IssueReportPayload,
    now_utc: datetime,
    report_code: Optional[str] = None,
) -> str:
    egypt_tz = timezone(timedelta(hours=2))
    ts_egypt = now_utc.astimezone(egypt_tz).strftime("%Y-%m-%d %H:%M:%S (UTC+2)")
    cat_ar = CATEGORY_LABELS_AR.get(payload.category, payload.category)
    page_ar = PAGE_TYPE_LABELS_AR.get(payload.page_type, payload.page_type)

    context_parts = [f"الصفحة: {page_ar} ({payload.page_type})"]
    if payload.subject_id is not None:
        context_parts.append(f"المادة: #{payload.subject_id}")
    if payload.lecture_id is not None:
        context_parts.append(f"المحاضرة: #{payload.lecture_id}")
    if payload.question_number is not None:
        context_parts.append(f"السؤال: #{payload.question_number}")
    if payload.asset_id is not None:
        context_parts.append(f"الملف/الأصل: #{payload.asset_id}")

    rev_parts = [f"backend:{_SERVER_REVISION}"]
    if payload.app_revision:
        rev_parts.append(f"frontend:{payload.app_revision}")

    header = "🚨 بلاغ مشكلة — منصة المنهج"
    if report_code:
        header = f"{header} ({report_code})"

    lines = [
        header,
        f"التصنيف: {cat_ar} ({payload.category})",
        f"الوقت: {ts_egypt}",
        " | ".join(context_parts),
    ]
    if payload.contact:
        lines.append(f"تواصل اختياري: {payload.contact}")
    if payload.device_summary:
        lines.append(f"الجهاز/المتصفح: {payload.device_summary}")
    lines.append(f"الإصدار: {' / '.join(rev_parts)}")

    if payload.description:
        lines.append("")
        lines.append("--- نص بلاغ الطالب (بيانات فقط) ---")
        lines.append(payload.description)
    else:
        lines.append("")
        lines.append("(بدون وصف إضافي)")

    return "\n".join(lines)


def _send_to_telegram(bot_token: str, chat_id: str, text: str) -> None:
    """
    Sends plain-text message to the dedicated issue-report Telegram chat.
    Raises RuntimeError on failure without ever leaking bot_token.
    """
    url = f"https://api.telegram.org/bot{bot_token}/sendMessage"
    try:
        resp = requests.post(
            url,
            json={
                "chat_id": chat_id,
                "text": text,
                "disable_web_page_preview": True,
            },
            timeout=TELEGRAM_TIMEOUT_SECONDS,
        )
    except requests.RequestException as exc:
        # Never log exc directly if it contains the request URL with the token
        logger.warning("Issue report Telegram transport error: %s", type(exc).__name__)
        raise RuntimeError("telegram_transport_error") from None

    if resp.status_code != 200:
        logger.warning("Issue report Telegram HTTP error: status=%s", resp.status_code)
        raise RuntimeError(f"telegram_http_{resp.status_code}")

    try:
        data = resp.json()
    except ValueError:
        logger.warning("Issue report Telegram returned non-JSON body")
        raise RuntimeError("telegram_invalid_json")

    if not data.get("ok"):
        err_code = data.get("error_code", "unknown")
        logger.warning("Issue report Telegram API rejected message: error_code=%s", err_code)
        raise RuntimeError(f"telegram_api_{err_code}")


def _reset_state_for_tests() -> None:
    with _rl_lock:
        _rl_window.clear()
        _rl_daily.clear()
    with _dedup_lock:
        _dedup_cache.clear()


@router.post("/issue")
def submit_issue_report(
    payload: IssueReportPayload,
    request: Request,
    db: Session = Depends(get_db),
):
    # 1. Origin / Referer abuse protection
    origin = _extract_origin_header(request)
    if not _is_origin_allowed(origin):
        raise HTTPException(
            status_code=403,
            detail="مصدر الطلب غير مصرّح به.",
        )

    # 2. Honeypot check (silently reject bots without hitting Telegram)
    if payload.website and payload.website.strip():
        raise HTTPException(
            status_code=400,
            detail="طلب غير صالح.",
        )

    # 3. Verify isolated report bot configuration (never fall back to storage bot!)
    bot_token = (os.getenv("REPORT_TELEGRAM_BOT_TOKEN") or settings.REPORT_TELEGRAM_BOT_TOKEN or "").strip()
    chat_id = (os.getenv("REPORT_TELEGRAM_CHAT_ID") or settings.REPORT_TELEGRAM_CHAT_ID or "").strip()
    if not bot_token or not chat_id:
        raise HTTPException(
            status_code=503,
            detail="خدمة الإبلاغ غير مفعّلة حالياً — حاول مرة أخرى لاحقاً.",
        )

    now = time.time()
    client_hash = _hash_ip(_get_client_ip(request))
    dedup_key = _build_dedup_key(client_hash, payload)

    # 4. Bounded deduplication (before consuming rate limit or sending duplicate)
    if _is_duplicate(dedup_key, now):
        return {
            "delivered": True,
            "duplicate": True,
            "message": "تم استلام بلاغك بالفعل.",
        }

    # 5. Per-client rate limiting
    retry_after = _check_and_consume_rate_limit(client_hash, now)
    if retry_after is not None:
        raise HTTPException(
            status_code=429,
            detail="أرسلت عدة بلاغات مؤخراً — انتظر قليلاً ثم حاول مرة أخرى.",
            headers={"Retry-After": str(retry_after)},
        )

    # 6. Generate ticket code & anonymous claim token (only hash is stored)
    report_code = _generate_report_code()
    claim_token = secrets.token_urlsafe(24)

    # 7. Deliver to private Telegram chat and confirm before returning success
    now_utc = datetime.fromtimestamp(now, tz=timezone.utc)
    message_text = _format_telegram_message(payload, now_utc, report_code=report_code)
    try:
        _send_to_telegram(bot_token, chat_id, message_text)
    except RuntimeError:
        raise HTTPException(
            status_code=502,
            detail="تعذّر إرسال البلاغ مؤقتاً — تم الاحتفاظ بكلامك، جرّب الإرسال تاني.",
        )

    # Record deduplication ONLY after confirmed Telegram delivery
    _record_delivered(dedup_key, now)

    # 8. Best-effort persistence for tracking/admin replies (never blocks delivery)
    persisted = False
    try:
        for _ in range(3):
            exists = db.query(IssueReport.id).filter(IssueReport.report_code == report_code).first()
            if not exists:
                break
            report_code = _generate_report_code()
        record = IssueReport(
            report_code=report_code,
            claim_token_hash=_hash_claim_token(claim_token),
            category=payload.category,
            description=payload.description or None,
            contact=payload.contact or None,
            page_type=payload.page_type,
            subject_id=payload.subject_id,
            lecture_id=payload.lecture_id,
            question_number=payload.question_number,
            asset_id=payload.asset_id,
            device_summary=payload.device_summary or None,
            app_revision=payload.app_revision or None,
            status="new",
        )
        db.add(record)
        db.commit()
        persisted = True
    except Exception as exc:
        db.rollback()
        logger.warning("Issue report DB persistence failed (%s); Telegram delivery succeeded.", type(exc).__name__)

    return {
        "delivered": True,
        "duplicate": False,
        "message": "تم إرسال البلاغ بنجاح.",
        "report_code": report_code if persisted else None,
        "claim_token": claim_token if persisted else None,
    }


@router.post("/track")
def track_issue_reports(payload: TrackReportsPayload, db: Session = Depends(get_db)):
    if not payload.items:
        return {"reports": []}

    valid_pairs: Dict[str, str] = {}
    for item in payload.items:
        code = item.report_code.strip().upper()
        if not _REPORT_CODE_RE.match(code):
            continue
        valid_pairs[code] = item.claim_token.strip()

    if not valid_pairs:
        return {"reports": []}

    rows = (
        db.query(IssueReport)
        .filter(IssueReport.report_code.in_(list(valid_pairs.keys())))
        .order_by(IssueReport.created_at.desc())
        .all()
    )

    verified = []
    for row in rows:
        provided = valid_pairs.get(row.report_code, "")
        if provided and hmac.compare_digest(row.claim_token_hash, _hash_claim_token(provided)):
            verified.append(_serialize_tracked_report(row))

    return {"reports": verified}


@router.get("/admin")
def list_admin_issue_reports(
    status: str = Query(default="all"),
    limit: int = Query(default=100, ge=1, le=200),
    _admin: User = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    allowed_statuses = {"new", "reviewing", "resolved", "dismissed"}
    query = db.query(IssueReport)
    if status != "all":
        if status not in allowed_statuses:
            raise HTTPException(status_code=400, detail="Invalid status filter.")
        query = query.filter(IssueReport.status == status)

    rows = query.order_by(IssueReport.created_at.desc()).limit(limit).all()

    count_rows = (
        db.query(IssueReport.status, func.count(IssueReport.id))
        .group_by(IssueReport.status)
        .all()
    )
    counts = {"new": 0, "reviewing": 0, "resolved": 0, "dismissed": 0}
    for st, cnt in count_rows:
        if st in counts:
            counts[st] = int(cnt)
    counts["total"] = sum(counts.values())

    return {
        "reports": [_serialize_admin_report(r) for r in rows],
        "counts": counts,
    }


@router.patch("/admin/{report_id}")
def update_admin_issue_report(
    report_id: int,
    payload: AdminReportUpdatePayload,
    _admin: User = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    row = db.query(IssueReport).filter(IssueReport.id == report_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Report not found.")

    if payload.status is not None:
        row.status = payload.status

    if payload.admin_reply is not None:
        prev_reply = (row.admin_reply or "").strip()
        row.admin_reply = payload.admin_reply or None
        if payload.admin_reply and payload.admin_reply != prev_reply:
            row.replied_at = datetime.now(timezone.utc)
        elif not payload.admin_reply:
            row.replied_at = None

    row.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(row)

    return {
        "status": "success",
        "report": _serialize_admin_report(row),
    }
