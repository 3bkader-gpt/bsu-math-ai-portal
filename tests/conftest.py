"""Bind the application to a new private SQLite database before importing it."""
import os
from pathlib import Path
from tempfile import TemporaryDirectory

import pytest

_sandbox = TemporaryDirectory(prefix="bsu-pytest-")
_root = Path(_sandbox.name).resolve()
_database = _root / "test.sqlite"
os.environ["DATABASE_URL"] = "sqlite:///" + _database.as_posix()
os.environ["MEDIA_DIR"] = str(_root / "media")
for key in ("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_ANON_KEY",
            "TELEGRAM_BOT_TOKEN", "TELETHON_SESSION_STRING", "GITHUB_DISPATCH_TOKEN",
            "TELEGRAM_API_HASH", "TELEGRAM_CHANNEL_ID", "ADMIN_MASTER_KEY"):
    os.environ[key] = ""

import app.db.models  # noqa: F401 - register all ORM models on Base.metadata
from app.db.database import Base, engine, SessionLocal
from app.db.models import Subject, Lecture, MediaAsset


def _build_ci_seed_study_guide() -> str:
    section = (
        "# المحاضرة 1: مفهوم المنحنى وطول القوس في الفراغ الثلاثي\n\n"
        "## أولاً: التمثيل البارامتري للمنحنيات المنتظمة\n"
        "نعرّف المنحنى المنتظم $r(t) = (x(t), y(t), z(t))$ بحيث لا ينعدم متجه المماس $r'(t) \\neq 0$.\n\n"
        "## ثانياً: طول القوس ومعادلات سيريه-فرينيه\n"
        "- متجه المماس الوحيد: $T(s) = r'(s)$\n"
        "- متجه العمود الأساسي: $N(s) = T'(s) / \\kappa(s)$\n"
        "- متجه العمود الثانوي: $B(s) = T(s) \\times N(s)$\n\n"
        "$$\\frac{dT}{ds} = \\kappa N, \\quad \\frac{dN}{ds} = -\\kappa T + \\tau B$$\n\n"
        "| الكمية | الرمز | الصيغة |\n"
        "| :--- | :---: | :--- |\n"
        "| الانحناء | $\\kappa$ | $|T'(s)|$ |\n"
        "| الالتواء | $\\tau$ | $-B'(s) \\cdot N(s)$ |\n"
    )
    return "\n\n".join([section] * 4)


def verify_test_engine():
    if (engine.url.get_backend_name() != "sqlite" or not engine.url.database
            or Path(engine.url.database).resolve() != _database or engine.url.query
            or SessionLocal.kw.get("bind") is not engine):
        raise RuntimeError("Refusing to run tests outside private SQLite sandbox")


verify_test_engine()


def pytest_sessionfinish(session, exitstatus):
    engine.dispose()
    _sandbox.cleanup()


@pytest.fixture(scope="session", autouse=True)
def ensure_test_database_ready():
    """Creates tables and seeds minimal data only when running against an empty DB (e.g., CI SQLite)."""
    verify_test_engine()
    Base.metadata.create_all(bind=engine)

    with SessionLocal() as db:
        lecture = db.query(Lecture).first()
        if lecture is None:
            subject = db.query(Subject).first()
            if subject is None:
                subject = Subject(
                    name="هندسة تفاضلية (CI)",
                    folder_path=str(_root / "ci_subject"),
                )
                db.add(subject)
                db.flush()

            lecture = Lecture(
                subject_id=subject.id,
                lecture_num=1,
                title="مفهوم المنحنى وطول القوس",
                status="completed",
            )
            db.add(lecture)
            db.flush()

        existing_guide = (
            db.query(MediaAsset)
            .filter(
                MediaAsset.asset_type == "study_guide_md",
                MediaAsset.content_text.isnot(None),
            )
            .first()
        )
        if existing_guide is None:
            db.add(
                MediaAsset(
                    lecture_id=lecture.id,
                    asset_type="study_guide_md",
                    title="الدليل الدراسي - المحاضرة 1",
                    content_text=_build_ci_seed_study_guide(),
                )
            )

        db.commit()


@pytest.fixture
def diagnostics_headers():
    from app.db.models import User
    from app.services.auth_service import create_access_token
    with SessionLocal() as db:
        admin = User(username="diagnostics_fixture", role="admin", password_hash="disabled")
        db.add(admin)
        db.commit()
        try:
            token = create_access_token({"sub": admin.username, "role": "admin"})
            yield {"Authorization": f"Bearer {token}"}
        finally:
            db.delete(admin)
            db.commit()
