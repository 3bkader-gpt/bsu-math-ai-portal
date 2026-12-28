"""Serialize publication on the parent lecture. Callers own the transaction."""
import asyncio
import json
from pathlib import Path
import subprocess

from sqlalchemy import Column, DDL, ForeignKey, Integer, JSON, event

from app.db.database import Base
from app.db.models import Lecture, MediaAsset


class Replacement(Base):
    """One private draft per lecture, always accessed under the lecture lock."""
    __tablename__ = "lecture_replacements"
    lecture_id = Column(Integer, ForeignKey("lectures.id", ondelete="CASCADE"), primary_key=True)
    payload = Column(JSON, nullable=False)


# Base.metadata.create_all runs in the API lifespan. No client SELECT policy.
event.listen(Replacement.__table__, "after_create", DDL(
    "ALTER TABLE lecture_replacements ENABLE ROW LEVEL SECURITY"
).execute_if(dialect="postgresql"))


def begin_replacement(db, lecture, title, sources=None):
    draft = db.get(Replacement, lecture.id, populate_existing=True)
    if draft is None:
        draft = Replacement(lecture_id=lecture.id)
        db.add(draft)
    draft.payload = {"title": title, "sources": sources or [], "assets": {}}
    return draft


def pending(db, lecture_id):
    draft = db.get(Replacement, lecture_id, populate_existing=True)
    return draft if draft and draft.payload else None


class Superseded(RuntimeError):
    pass


def current_lecture(db, lecture_id, notebook_id, *, claimed_at=None):
    query = db.query(Lecture).filter_by(id=lecture_id, notebook_id=notebook_id)
    if claimed_at is not None:
        query = query.filter_by(updated_at=claimed_at, status="processing")
    # SQLite ignores FOR UPDATE. Acquire its writer lock before reading assets.
    if db.get_bind().dialect.name == "sqlite":
        query.update({Lecture.updated_at: Lecture.updated_at}, synchronize_session=False)
    row = query.populate_existing().with_for_update().first()
    if row is None:
        raise Superseded("Lecture generation has changed")
    return row


def validate_media(path, kind):
    # Require a decodable stream of the requested type, including the end.
    stream = "0:a:0" if kind == "audio" else "0:v:0"
    subprocess.run(
        ["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-abort_on", "empty_output",
         "-protocol_whitelist", "file,pipe", "-i", str(path), "-map", stream, "-f", "null", "-"],
        check=True, capture_output=True, timeout=900,
    )


async def publish(db, lecture_id, notebook_id, kind, title, path, upload, *, content=None,
                  missing_only=False):
    """Publish one verified artifact in place, never delete siblings or originals."""
    size = path.stat().st_size
    if not size or upload.get("file_size") != size:
        raise ValueError("Incomplete upload")
    if content is not None:
        if not content.strip() or "\ufffd" in content:
            raise ValueError("Invalid text artifact")
        if kind == "mind_map_json":
            tree = json.loads(content)
            if not isinstance(tree, (dict, list)) or not tree:
                raise ValueError("Invalid mind map")
    elif kind in ("audio", "video"):
        await asyncio.to_thread(validate_media, path, kind)
    elif kind != "original_pdf":
        raise ValueError("Missing text content")

    local = upload.get("local_file_path")
    message = upload.get("telegram_message_id")
    if not (type(message) is int and message > 0):
        if (message is not None or upload.get("storage_mode") not in ("local", "local_fallback") or not local
                or Path(local).resolve() == path.resolve() or Path(local).stat().st_size != size):
            raise ValueError("No durable storage reference")
    lecture = current_lecture(db, lecture_id, notebook_id)
    draft = db.get(Replacement, lecture_id, populate_existing=True)
    values = dict(asset_type=kind, title=title, content_text=content, local_file_path=local,
                  telegram_file_id=upload.get("telegram_file_id"), telegram_message_id=message,
                  file_size_bytes=size, duration_seconds=None)
    if draft is None:
        store_asset(db, lecture_id, values, missing_only)
        return
    if not draft.payload:
        if missing_only:
            store_asset(db, lecture_id, values, True)
            return
        raise Superseded("Replacement already published")
    payload = draft.payload
    if kind == "original_pdf":
        draft.payload = {**payload, "sources": [*payload["sources"], values]}
    else:
        items = {**payload["assets"], kind: values}
        draft.payload = {**payload, "assets": items}
        if {"audio", "video", "quiz_md", "flashcards_md", "study_guide_md"} <= items.keys():
            for item in [*payload["sources"], *items.values()]:
                store_asset(db, lecture_id, item)
            lecture.title = payload["title"]
            lecture.status = "completed"
            lecture.stage_info = "المحاضرة مكتملة ✅"
            lecture.error_message = None
            draft.payload = {}
    db.flush()


def store_asset(db, lecture_id, values, missing_only=False):
    kind = values["asset_type"]
    query = db.query(MediaAsset).filter_by(lecture_id=lecture_id, asset_type=kind)
    if kind == "original_pdf":
        if query.filter_by(local_file_path=values["local_file_path"]).first():
            return
        asset = None
    else:
        asset = query.order_by(MediaAsset.id).first()
    if asset is not None and missing_only:
        return
    if (asset is not None and kind in ("audio", "video") and asset.telegram_message_id
            and not values.get("telegram_message_id")):
        raise ValueError("Refusing to replace remote media with a local fallback")
    if asset is None:
        asset = MediaAsset(lecture_id=lecture_id)
        db.add(asset)
    for key, value in values.items():
        setattr(asset, key, value)
    db.flush()
