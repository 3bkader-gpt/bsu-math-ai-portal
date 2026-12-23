import hashlib
import threading
import time
from collections import defaultdict
import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.config import settings
from app.db.database import get_db
from app.db.models import User
from app.services.auth_service import verify_password, create_access_token, get_current_user

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

# Sliding-window per-IP rate limiter for anonymous guest session provisioning
_ANON_RATE_LIMIT_MAX_REQUESTS = 10
_ANON_RATE_LIMIT_WINDOW_SECONDS = 60.0
_anon_session_tracker: dict[str, list[float]] = defaultdict(list)
_anon_rate_limit_lock = threading.Lock()

def check_anon_session_rate_limit(client_ip: str) -> bool:
    now = time.time()
    cutoff = now - _ANON_RATE_LIMIT_WINDOW_SECONDS
    with _anon_rate_limit_lock:
        timestamps = _anon_session_tracker[client_ip]
        valid_timestamps = [t for t in timestamps if t > cutoff]
        if len(valid_timestamps) >= _ANON_RATE_LIMIT_MAX_REQUESTS:
            _anon_session_tracker[client_ip] = valid_timestamps
            return False
        valid_timestamps.append(now)
        _anon_session_tracker[client_ip] = valid_timestamps
        if len(_anon_session_tracker) > 1000:
            for ip in list(_anon_session_tracker.keys()):
                if not _anon_session_tracker[ip] or _anon_session_tracker[ip][-1] < cutoff:
                    _anon_session_tracker.pop(ip, None)
        return True

class LoginRequest(BaseModel):
    username: str
    password: str

class LoginResponse(BaseModel):
    ok: bool
    access_token: str
    token_type: str = "bearer"
    username: str
    role: str
    # Cloud-ops credentials provisioned ONLY on successful login. The dashboard
    # persists them in localStorage for the autonomous (backend-asleep) pipeline.
    ops_key: str = ""
    gh_dispatch_token: str = ""

class AnonymousSessionRequest(BaseModel):
    deviceId: str | None = None
    nickname: str | None = "عاشق الرياضيات"
    persona: str | None = "boys"

class AnonymousSessionResponse(BaseModel):
    ok: bool
    email: str
    password: str
    user_id: str

# Sliding-window per-IP rate limiter for admin login (failed attempts)
_LOGIN_RATE_LIMIT_MAX_FAILS = 10
_LOGIN_RATE_LIMIT_WINDOW_SECONDS = 900.0  # 15 minutes
_login_fail_tracker: dict[str, list[float]] = defaultdict(list)
_login_rate_limit_lock = threading.Lock()

def _is_login_blocked(client_ip: str) -> bool:
    now = time.time()
    cutoff = now - _LOGIN_RATE_LIMIT_WINDOW_SECONDS
    with _login_rate_limit_lock:
        valid = [t for t in _login_fail_tracker[client_ip] if t > cutoff]
        _login_fail_tracker[client_ip] = valid
        return len(valid) >= _LOGIN_RATE_LIMIT_MAX_FAILS

def _record_login_failure(client_ip: str) -> None:
    now = time.time()
    cutoff = now - _LOGIN_RATE_LIMIT_WINDOW_SECONDS
    with _login_rate_limit_lock:
        valid = [t for t in _login_fail_tracker[client_ip] if t > cutoff]
        valid.append(now)
        _login_fail_tracker[client_ip] = valid

def _clear_login_failures(client_ip: str) -> None:
    with _login_rate_limit_lock:
        _login_fail_tracker.pop(client_ip, None)

@router.post("/login", response_model=LoginResponse)
def login(req: LoginRequest, request: Request, db: Session = Depends(get_db)):
    """Logs in admin/uploader and issues a JWT Bearer Token."""
    client_ip = request.client.host if request.client else "unknown"
    if _is_login_blocked(client_ip):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="تم تجاوز عدد محاولات الدخول المسموح بها. حاول مرة أخرى بعد 15 دقيقة."
        )

    user = db.query(User).filter(User.username == req.username).first()
    if not user or not verify_password(req.password, user.password_hash):
        _record_login_failure(client_ip)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="اسم المستخدم أو كلمة المرور غير صحيحة"
        )

    _clear_login_failures(client_ip)
    token = create_access_token({"sub": user.username, "role": user.role})
    return LoginResponse(
        ok=True,
        access_token=token,
        username=user.username,
        role=user.role,
        ops_key=settings.ADMIN_MASTER_KEY,
        gh_dispatch_token=settings.GITHUB_DISPATCH_TOKEN
    )

@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    """Validates the current session token."""
    return {
        "ok": True,
        "username": current_user.username,
        "role": current_user.role,
        "created_at": current_user.created_at
    }

@router.post("/anonymous-session", response_model=AnonymousSessionResponse)
def get_or_create_anonymous_session(req: AnonymousSessionRequest, request: Request):
    """
    Provisions a confirmed student guest account in Supabase without sending emails,
    granting an immediate, authenticated session with strict RLS tenant isolation.
    Protected by per-IP sliding window rate limiting against automated Sybil floods.
    """
    client_ip = request.client.host if request.client else "unknown"
    if not check_anon_session_rate_limit(client_ip):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="تم تجاوز الحد المسموح لإنشاء الجلسات، يرجى المحاولة بعد دقيقة"
        )

    raw_id = (req.deviceId or "default-device").strip()
    id_hash = hashlib.sha256(raw_id.encode("utf-8")).hexdigest()[:12]
    
    email = f"guest.{id_hash}@bsu-math.internal"
    password = f"GuestPass_{id_hash}"

    # Check if Supabase Admin credentials are available
    if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Supabase credentials not configured on backend."
        )

    admin_headers = {
        "apikey": settings.SUPABASE_SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
        "Content-Type": "application/json"
    }

    try:
        with httpx.Client(timeout=10) as client:
            # 1. Try to create the user directly via Admin API
            r = client.post(
                f"{settings.SUPABASE_URL}/auth/v1/admin/users",
                headers=admin_headers,
                json={
                    "email": email,
                    "password": password,
                    "email_confirm": True,
                    "user_metadata": {
                        "nickname": req.nickname or "عاشق الرياضيات",
                        "persona": req.persona or "boys",
                        "is_guest": True
                    }
                }
            )

            if r.status_code in (200, 201):
                user_id = r.json().get("id")
                return AnonymousSessionResponse(
                    ok=True,
                    email=email,
                    password=password,
                    user_id=user_id
                )
            elif r.status_code == 422:
                # User might already exist, verify by checking admin get or signing in
                r_login = client.post(
                    f"{settings.SUPABASE_URL}/auth/v1/token?grant_type=password",
                    headers={"apikey": settings.SUPABASE_ANON_KEY, "Content-Type": "application/json"},
                    json={"email": email, "password": password}
                )
                if r_login.status_code == 200:
                    data = r_login.json()
                    user_id = data.get("user", {}).get("id", "")
                    return AnonymousSessionResponse(
                        ok=True,
                        email=email,
                        password=password,
                        user_id=user_id
                    )

            # If other error
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to provision anonymous account: {r.text}"
            )
    except Exception as e:
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error connecting to Supabase: {str(e)}"
        )
