"""Database Models for Academic Content Pipeline."""
from datetime import datetime, timezone
from typing import Optional, List, ClassVar
from sqlalchemy import BigInteger, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.database import Base

def utc_now() -> datetime:
    return datetime.now(timezone.utc)

class Subject(Base):
    __tablename__ = "subjects"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    folder_path: Mapped[str] = mapped_column(String(500), nullable=False)
    prompt_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    semester: Mapped[int] = mapped_column(default=1, server_default="1", nullable=False)
    year_level: Mapped[int] = mapped_column(default=2, server_default="2", nullable=False)
    icon: Mapped[Optional[str]] = mapped_column(String(20), nullable=True, default="📚")
    doctors_json: Mapped[Optional[str]] = mapped_column("doctors", Text, nullable=True)
    theme_config_json: Mapped[Optional[str]] = mapped_column("theme_config", Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)

    lectures: Mapped[List["Lecture"]] = relationship("Lecture", back_populates="subject", cascade="all, delete-orphan")

class Lecture(Base):
    __tablename__ = "lectures"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    subject_id: Mapped[int] = mapped_column(ForeignKey("subjects.id"), nullable=False)
    lecture_num: Mapped[int] = mapped_column(nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    doctor: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)  # Optional doctor / professor track
    status: Mapped[str] = mapped_column(String(50), default="queued")  # queued, processing, completed, failed
    stage_info: Mapped[str] = mapped_column(String(200), default="في الانتظار")
    notebook_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    source_pdf_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)  # public Storage URL of the uploaded source PDF (split-plane pipeline)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now, onupdate=utc_now)

    subject: Mapped["Subject"] = relationship("Subject", back_populates="lectures")
    assets: Mapped[List["MediaAsset"]] = relationship("MediaAsset", back_populates="lecture", cascade="all, delete-orphan")

class MediaAsset(Base):
    __tablename__ = "media_assets"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    lecture_id: Mapped[int] = mapped_column(ForeignKey("lectures.id"), nullable=False)
    asset_type: Mapped[str] = mapped_column(String(50), nullable=False)  # audio, video, quiz_md, study_guide_md, flashcards_md, mind_map_json, pdf
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    local_file_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    telegram_file_id: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    telegram_message_id: Mapped[Optional[int]] = mapped_column(nullable=True)
    file_size_bytes: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    duration_seconds: Mapped[Optional[int]] = mapped_column(nullable=True)
    content_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)

    lecture: Mapped["Lecture"] = relationship("Lecture", back_populates="assets")

class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(200), nullable=False)
    role: Mapped[str] = mapped_column(String(20), default="admin")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    lecture_id: Mapped[Optional[int]] = mapped_column(ForeignKey("lectures.id", ondelete="SET NULL"), nullable=True)
    subject_name: Mapped[str] = mapped_column(String(100), nullable=False)
    lecture_num: Mapped[int] = mapped_column(nullable=False, default=1)
    doctor: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    icon: Mapped[str] = mapped_column(String(20), default="🌸")
    url: Mapped[str] = mapped_column(String(300), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)


class PushSubscription(Base):
    __tablename__ = "push_subscriptions"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    endpoint: Mapped[str] = mapped_column(Text, unique=True, index=True, nullable=False)
    p256dh: Mapped[str] = mapped_column(String(200), nullable=False)
    auth: Mapped[str] = mapped_column(String(100), nullable=False)
    user_agent: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)
    user_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    student_name: Mapped[Optional[str]] = mapped_column(String(150), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)


class IssueReport(Base):
    __tablename__ = "issue_reports"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    report_code: Mapped[str] = mapped_column(String(24), unique=True, index=True, nullable=False)
    claim_token_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    contact: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    page_type: Mapped[str] = mapped_column(String(32), nullable=False, default="other")
    subject_id: Mapped[Optional[int]] = mapped_column(nullable=True, index=True)
    lecture_id: Mapped[Optional[int]] = mapped_column(nullable=True, index=True)
    question_number: Mapped[Optional[int]] = mapped_column(nullable=True)
    asset_id: Mapped[Optional[int]] = mapped_column(nullable=True)
    device_summary: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    app_revision: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="new", index=True)
    admin_reply: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    replied_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now, onupdate=utc_now)

