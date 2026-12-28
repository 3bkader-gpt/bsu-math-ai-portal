"""Exercise both entry points without contacting storage or NotebookLM."""
import asyncio
import json
import os
import sys
from io import BytesIO
from pathlib import Path
import shutil
import subprocess
import wave
from unittest.mock import AsyncMock, Mock

from fastapi import BackgroundTasks, UploadFile
import pytest

from app.config import settings
from app.db.database import SessionLocal
from app.db.models import Lecture, MediaAsset, Subject
from app.routes.lectures import register_cloud_lecture
from app.routes.upload import upload_lecture
from app.services import asset_publication as assets
from app.services import notebooklm_service as pipeline


@pytest.fixture
def existing(tmp_path):
    with SessionLocal() as db:
        subject = Subject(name=tmp_path.name, folder_path=str(tmp_path))
        lecture = Lecture(subject=subject, lecture_num=1, title="old", notebook_id="old")
        db.add(lecture)
        for kind in ("original_pdf", "audio", "video", "quiz_md", "study_guide_md", "flashcards_md"):
            lecture.assets.append(MediaAsset(asset_type=kind, title=kind, telegram_message_id=123,
                                             content_text="old" if kind.endswith("_md") else None))
        db.commit()
        yield db, lecture
        db.rollback()
        db.query(assets.Replacement).filter_by(lecture_id=lecture.id).delete()
        db.delete(subject)
        db.commit()


def by_kind(db, lecture, kind):
    return db.query(MediaAsset).filter_by(lecture_id=lecture.id, asset_type=kind).one()


@pytest.mark.asyncio
async def test_local_retry_and_failure_keep_originals(existing, monkeypatch):
    db, lecture = existing
    original = Path(lecture.subject.folder_path) / "lec1" / "same.pdf"
    original.parent.mkdir()
    original.write_bytes(b"%PDF-published")
    by_kind(db, lecture, "original_pdf").local_file_path = str(original)
    db.commit()
    tasks = BackgroundTasks()
    for body in (b"%PDF-old", b"%PDF-new"):
        response = await upload_lecture(tasks, lecture.subject_id, 1, "new", None,
                                        [UploadFile(BytesIO(body), filename="same.pdf")], None, db)
        assert response["lecture_id"] == lecture.id
    assert [t.kwargs["pdf_paths"][0].read_bytes() for t in tasks.tasks] == [b"%PDF-old", b"%PDF-new"]
    monkeypatch.setattr(pipeline.NotebookLMPipeline, "create_notebook",
                        AsyncMock(side_effect=["stale", "current"]))
    add = AsyncMock(side_effect=RuntimeError("source rejected"))
    monkeypatch.setattr(pipeline.NotebookLMPipeline, "add_source", add)
    await tasks()
    db.expire_all()
    assert original.read_bytes() == b"%PDF-published"
    assert lecture.title == "old"
    assert add.await_count == 1
    assert lecture.status == "failed"
    assert lecture.notebook_id == "current"
    assert {a.telegram_message_id for a in lecture.assets} == {123}


@pytest.mark.asyncio
@pytest.mark.parametrize("invalid", [True, False])
async def test_cloud_text_batch_with_existing_assets(existing, monkeypatch, invalid):
    import home_worker as worker

    db, lecture = existing
    old_id = by_kind(db, lecture, "quiz_md").id
    monkeypatch.setattr(settings, "SUPABASE_URL", "https://test.invalid")
    prefix = settings.SUPABASE_URL + "/storage/v1/object/public/lectures/"
    for batch in (["prior"], ["one", "two"], ["one", "two"]):
        register_cloud_lecture({"subject_id": lecture.subject_id, "lecture_num": 1,
                                "files": [{"url": prefix + x} for x in batch]}, db=db)
    assert sum(a.asset_type == "original_pdf" for a in lecture.assets) == 1
    assert lecture.notebook_id is None
    lecture.status = "processing"
    db.commit()
    claim = {k: getattr(lecture, k) for k in ("id", "subject_id", "lecture_num", "title",
                                              "doctor", "source_pdf_url", "notebook_id")}
    claim["claimed_at"] = lecture.updated_at
    downloads = []

    def download(url, path):
        downloads.append(url)
        path.write_bytes(b"%PDF-test")

    async def command(args):
        if "download" in args:
            path = Path(args[args.index("--force") - 1])
            path.write_text("{}" if invalid and "mind-map" in args else '{"result":"new"}')
        return 0, ""

    for name in ("ensure_session", "wait_for_sources_ready", "ensure_readable_sources",
                 "launch_media", "ensure_notebook_shared_with_profile", "select_text_profile"):
        monkeypatch.setattr(worker, name, AsyncMock(return_value="default"))
    monkeypatch.setattr(worker.asyncio, "sleep", AsyncMock())
    monkeypatch.setattr(worker.NotebookLMPipeline, "create_notebook", AsyncMock(return_value="fresh"))
    monkeypatch.setattr(worker.NotebookLMPipeline, "add_source", AsyncMock())
    monkeypatch.setattr(worker, "download_pdf", download)
    monkeypatch.setattr(worker, "run_cmd_async", command)
    monkeypatch.setattr(worker, "spawn_media_watcher", Mock())
    monkeypatch.setattr(worker.telegram_storage, "is_configured", False)
    if invalid:
        with pytest.raises(ValueError, match="mind map"):
            await worker.process_lecture(claim)
    else:
        await worker.process_lecture(claim)
    db.expire_all()
    assert downloads == [prefix + "one", prefix + "two"]
    quiz = by_kind(db, lecture, "quiz_md")
    assert quiz.id == old_id
    assert quiz.content_text == "old"
    assert by_kind(db, lecture, "audio").telegram_message_id == 123
    assert lecture.notebook_id == (None if invalid else "fresh")


@pytest.mark.asyncio
async def test_media_retry_partial_and_stale_completion(existing, tmp_path, monkeypatch):
    db, lecture = existing
    path = tmp_path / "audio"
    path.write_bytes(b"audio")
    upload = {"telegram_message_id": 456, "file_size": 5}
    old_id = by_kind(db, lecture, "audio").id
    monkeypatch.setattr(assets, "validate_media", Mock(side_effect=ValueError("corrupt")))
    with pytest.raises(ValueError, match="corrupt"):
        await assets.publish(db, lecture.id, "old", "audio", "new", path, upload)
    assert by_kind(db, lecture, "audio").telegram_message_id == 123
    monkeypatch.setattr(assets, "validate_media", Mock())
    for _ in range(2):
        await assets.publish(db, lecture.id, "old", "audio", "new", path, upload)
        db.commit()
    lecture.notebook_id = "newer"
    db.commit()
    with pytest.raises(assets.Superseded):
        await assets.publish(db, lecture.id, "old", "audio", "stale", path, dict(upload, telegram_message_id=789))
    db.rollback()
    audio = by_kind(db, lecture, "audio")
    assert (audio.id, audio.telegram_message_id) == (old_id, 456)
    assert by_kind(db, lecture, "video").telegram_message_id == 123
    assert by_kind(db, lecture, "original_pdf").telegram_message_id == 123


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="requires FFmpeg")
def test_decoder_rejects_corruption_and_wrong_stream(tmp_path):
    path = tmp_path / "sample.wav"
    with wave.open(str(path), "wb") as audio:
        audio.setparams((1, 2, 8000, 0, "NONE", ""))
        audio.writeframes(bytes(16000))
    assets.validate_media(path, "audio")
    with pytest.raises(subprocess.CalledProcessError):
        assets.validate_media(path, "video")
    path.write_bytes(b"corrupt" * 2000)
    with pytest.raises(subprocess.CalledProcessError):
        assets.validate_media(path, "audio")


@pytest.mark.asyncio
async def test_transfer_partial_then_retry(existing, monkeypatch):
    import media_transfer_worker as transfer

    db, lecture = existing
    handoff = dict(lecture_id=lecture.id, notebook_id=lecture.notebook_id,
                   lecture_num=1, lecture_title="test", subject_name="test", doctor=None,
                   cookie_jar={"cookies": []})
    draft = assets.begin_replacement(db, lecture, "new")
    draft.payload = {**draft.payload, "assets": {
        k: dict(asset_type=k, title=k, content_text="new")
        for k in ("quiz_md", "flashcards_md", "study_guide_md")}}
    db.commit()
    old_video = by_kind(db, lecture, "video").id

    def download(kind, path, *_):
        path.write_bytes(b"sample")
        return path

    async def upload(path, kind, _caption):
        return {"storage_mode": "telegram", "telegram_message_id": 234 if kind == "audio" else 345,
                "file_size": path.stat().st_size}

    monkeypatch.setattr(transfer, "_cli_download", download)
    monkeypatch.setattr(transfer.telegram_storage, "upload_asset", upload)
    monkeypatch.setattr(assets, "validate_media", Mock(side_effect=[None, ValueError("bad video")]))
    monkeypatch.setattr("app.services.notification_service.broadcast_new_lecture", AsyncMock())
    with pytest.raises(ValueError, match="bad video"):
        await transfer.transfer(handoff)
    db.expire_all()
    assert by_kind(db, lecture, "audio").telegram_message_id == 123
    assert by_kind(db, lecture, "video").telegram_message_id == 123
    check_readers(lecture.id, "old", 123, 123)
    monkeypatch.setattr(assets, "validate_media", Mock())
    await transfer.transfer(handoff)
    db.expire_all()
    video = by_kind(db, lecture, "video")
    assert (video.id, video.telegram_message_id) == (old_video, 345)
    assert lecture.status == "completed"

    check_readers(lecture.id, "new", 234, 345)


def check_readers(lecture_id, title, audio, video):
    from fastapi.testclient import TestClient
    from app.main import app
    response = TestClient(app).get(f"/api/lectures/{lecture_id}")
    assert response.status_code == 200
    api = response.json()
    assert api["title"] == title
    # Feed the actual TS adapter an embedded PostgREST-shaped snapshot, offline.
    with SessionLocal() as db:
        row = db.get(Lecture, lecture_id)
        snapshot = {k: getattr(row, k) for k in ("id", "title", "status", "stage_info")}
        snapshot["media_assets"] = [
            {c.name: getattr(a, c.name) for c in MediaAsset.__table__.columns}
            for a in row.assets]
    if not shutil.which("node") or not Path("frontend/node_modules/typescript").exists():
        return  # Backend-only CI lacks Node dependencies.
    script = """
const ts = require('typescript'), fs = require('fs');
const source = fs.readFileSync('src/lib/supabase.ts','utf8');
const js = ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const adapter = {};
const row = JSON.parse(fs.readFileSync(0,'utf8'));
const fetch = async url => {
  if (!url.includes('media_assets(*)')) throw Error('unexpected request');
  return {ok:true,json:async()=>[row]};
};
new Function('exports','require','fetch',js)(adapter,()=>({}),fetch);
adapter.getDirectSupabaseBundle(row.id,'').then(x=>console.log(JSON.stringify(x)));
"""
    result = subprocess.run(["node", "-e", script], cwd="frontend", input=json.dumps(snapshot, default=str),
                            capture_output=True, encoding="utf8", check=True, timeout=15)
    direct = json.loads(result.stdout)
    assert direct["title"] == title
    assert direct["status"] == api["status"]
    assert direct["stage_info"] == api["stage_info"]
    for bundle in (direct, api):
        assert len(bundle["assets"]) == 6
        rows = {a["asset_type"]: a for a in bundle["assets"]}
        assert rows["quiz_md"]["content_text"] == title
        assert rows["audio"]["is_available"] and rows["video"]["is_available"]
    rows = {a["asset_type"]: a for a in direct["assets"]}
    assert [rows[k]["telegram_message_id"] for k in ("audio", "video")] == [audio, video]


@pytest.mark.asyncio
async def test_older_upload_finishing_last(existing, monkeypatch, tmp_path):
    db, lecture = existing
    lid = lecture.id
    ready, release = asyncio.Event(), asyncio.Event()
    path = tmp_path / "clip"
    path.write_bytes(b"verified")
    monkeypatch.setattr(assets, "validate_media", Mock())

    async def slow_worker():
        with SessionLocal() as stale:
            assert stale.get(Lecture, lid).notebook_id == "old"
            ready.set()
            await release.wait()
            await assets.publish(stale, lid, "old", "video", "late", path,
                                 {"telegram_message_id": 999, "file_size": 8})
            stale.commit()

    task = asyncio.create_task(slow_worker())
    await ready.wait()
    lecture.notebook_id = "new"
    draft = assets.begin_replacement(db, lecture, "new")
    draft.payload = {**draft.payload, "assets": {
        k: dict(asset_type=k, title=k, content_text="new")
        for k in ("quiz_md", "flashcards_md", "study_guide_md")}}
    db.commit()
    for kind, message in (("audio", 201), ("video", 202)):
        await assets.publish(db, lid, "new", kind, kind, path,
                             {"telegram_message_id": message, "file_size": 8})
        db.commit()
    release.set()
    with pytest.raises(assets.Superseded):
        await task
    check_readers(lid, "new", 201, 202)


def test_database_selection_precedes_application_imports():
    script = """
import os, runpy, sys
from unittest.mock import patch
import psycopg2
class ImportGuard:
    def find_spec(self, name, *args):
        if name == 'app' or name.startswith('app.'):
            assert os.environ['DATABASE_URL'].startswith('sqlite:///')
sys.meta_path.insert(0, ImportGuard())
with patch.object(psycopg2, 'connect', side_effect=AssertionError('external connect')) as connect:
    setup = runpy.run_path('tests/conftest.py')
    setup['verify_test_engine']()
    setup['Base'].metadata.create_all(setup['engine'])
    connect.assert_not_called()
    setup['pytest_sessionfinish'](None, 0)
"""
    env = dict(os.environ, DATABASE_URL="postgresql://production.invalid/forbidden")
    subprocess.run([sys.executable, "-B", "-c", script], env=env, check=True, timeout=30)


def test_postgres_publication_locks_generation(monkeypatch):
    from sqlalchemy.dialects import postgresql
    from sqlalchemy.orm import Query
    from types import SimpleNamespace

    statements = []
    def capture(query):
        statements.append(str(query.statement.compile(dialect=postgresql.dialect())))
        return object()

    with SessionLocal() as db:
        monkeypatch.setattr(db, "get_bind", lambda: SimpleNamespace(dialect=postgresql.dialect()))
        monkeypatch.setattr(Query, "first", capture)
        assets.current_lecture(db, 7, "fresh")
    sql, = statements
    assert "lectures.id =" in sql and "lectures.notebook_id =" in sql
    assert sql.rstrip().endswith("FOR UPDATE")
