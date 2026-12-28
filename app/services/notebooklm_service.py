import asyncio
import json
import logging
import os
import re
import subprocess
import sys
import shutil
import uuid
from pathlib import Path
from sqlalchemy.orm import Session
from app.config import settings
from app.services.asset_publication import Superseded, current_lecture, pending, publish
from app.db.models import Lecture, MediaAsset
from app.services.telegram_storage import telegram_storage

from app.services.notebooklm_client import run_notebooklm_cmd, run_notebooklm_cmd_async

logger = logging.getLogger("notebooklm_pipeline")

# Maintain backward compatibility for existing pipeline references
run_cmd = run_notebooklm_cmd
run_cmd_async = run_notebooklm_cmd_async

# Shared academic generation prompt instructions used across both local and Split-Plane pipelines
DEFAULT_NOTEBOOKLM_LANGUAGE = "ar_eg"

QUIZ_PROMPT_INSTRUCTIONS = (
    "اختبار شامل باللغة العربية المصرية الواضحة فقط (يُمنع تماماً كتابة الأسئلة أو الخيارات أو التلميحات أو الخطوات باللغة الإنجليزية؛ "
    "يمكن استخدام رموز ومعادلات الـ LaTeX فقط للمقادير الرياضية). "
    "لكل سؤال التزم بالتنسيق التالي: ابدأ بعنوان ## Question N، ثم اكتب نص السؤال بالعربية، "
    "ثم الخيارات بصيغة - [ ] و - [x] للإجابة الصحيحة فقط، "
    "ثم سطر **Hint:** متبوعاً بتلميح موجز بالعامية المصرية، "
    "ثم سطر **Steps:** وتحته 3 إلى 5 خطوات مرقمة (1. 2. 3.) تشرح خطوات الحل النموذجي بالعامية المصرية الواضحة."
)

FLASHCARDS_PROMPT_INSTRUCTIONS = (
    "أنشئ بطاقات استذكار شاملة لجميع المفاهيم والقوانين والتعريفات والمسائل الأساسية في المحاضرة "
    "باللغة العربية والعامية المصرية العلمية الواضحة فقط (السؤال والإجابة باللغة العربية الكاملة مع معادلات LaTeX عند الحاجة، "
    "ويُمنع تماماً كتابة البطاقات بالإنجليزية)."
)

MIND_MAP_INSTRUCTIONS = (
    "أنشئ خريطة ذهنية منظمة وشاملة لمحتوى المحاضرة بالكامل باللغة العربية فقط (العقد الرئيسية والفرعية بالعربية الواضحة، "
    "ويُمنع كتابة الفروع بالإنجليزية إلا للمصطلح العلمي المختصر داخل قوسين بجانب العربي)."
)


def build_study_guide_append(subject_name: str = "", doctor: str | None = None) -> str:
    """Builds strict Egyptian Arabic & BSU-syllabus steering instructions for study guides."""
    subj = f" لمادة ({subject_name})" if subject_name else ""
    doc = f" - {doctor}" if doctor else ""
    return (
        f"اكتب الدليل الدراسي والملخص الشامل{subj}{doc} بالكامل باللغة العربية والعامية المصرية العلمية المبسطة "
        "لطلبة الفرقة الثانية كلية التربية (شعبة الرياضيات). يُمنع تماماً كتابة فقرات شرح أو عناوين باللغة الإنجليزية. "
        "اشرح التأسيس من الصفر، واكتب القوانين بالـ LaTeX، واحل جميع أمثلة ومسائل المحاضرة بالتفصيل خطوة بخطوة بدون قفز، "
        "واختم بأهم فخاخ وأسئلة الامتحان."
    )


def _strip_fulltext_boilerplate(raw_fulltext: str) -> str:
    """Removes NotebookLM fulltext headers and lh3 image URLs to inspect real extracted text."""
    if not raw_fulltext:
        return ""
    body = raw_fulltext
    marker = "\nContent:\n"
    if marker in body:
        body = body.split(marker, 1)[1]
    body = re.sub(r"https?://lh\d*\.googleusercontent\.com/\S+", " ", body)
    body = re.sub(r"\s+", " ", body).strip()
    return body


def _source_status_is_ready(src: dict) -> bool:
    st = src.get("status")
    return st == 2 or str(st).strip().lower() == "ready"


async def wait_for_sources_ready(nb_id: str, profile: str | None = None, timeout_s: int = 90) -> list[dict]:
    """Polls `notebooklm source list --json` until all sources report ready or timeout expires."""
    p_flag = ["-p", profile] if profile else []
    deadline = asyncio.get_running_loop().time() + timeout_s
    last_sources: list[dict] = []
    while asyncio.get_running_loop().time() < deadline:
        rc, out = await run_cmd_async(["notebooklm", *p_flag, "source", "list", "--json", "-n", nb_id])
        if rc == 0 and out:
            try:
                srcs = json.loads(out).get("sources", [])
                if srcs:
                    last_sources = srcs
                    if all(_source_status_is_ready(s) for s in srcs):
                        return srcs
            except Exception:
                pass
        await asyncio.sleep(5)
    return last_sources


async def ensure_readable_sources(
    nb_id: str,
    profile: str | None = None,
    work_dir: Path | None = None,
    subject_name: str = "",
) -> bool:
    """
    Blank-PDF guard: checks each uploaded source's indexed `fulltext`.
    If a source is scanned/handwritten (only image URLs with < 200 chars of real text),
    uses `notebooklm ask` (multimodal vision) to transcribe all pages into a rich UTF-8 Arabic
    Markdown companion source and uploads it before audio/video/quiz generation runs.
    Returns True if a companion transcript source was added and became ready.
    """
    p_flag = ["-p", profile] if profile else []
    srcs = await wait_for_sources_ready(nb_id, profile=profile, timeout_s=90)
    if not srcs:
        return False

    transcript_prefix = "تفريغ_المصادر_النصي"
    if any(str(s.get("title") or "").startswith(transcript_prefix) and _source_status_is_ready(s) for s in srcs):
        return False

    image_only_sources: list[tuple[str, str]] = []
    for src in srcs:
        sid = src.get("id")
        title = str(src.get("title") or "source")
        if not sid or title.endswith((".md", ".txt")) or title.startswith(transcript_prefix):
            continue
        rc, ft = await run_cmd_async(["notebooklm", *p_flag, "source", "fulltext", sid, "-n", nb_id])
        if rc != 0:
            continue
        meaningful = _strip_fulltext_boilerplate(ft)
        if len(meaningful) < 250:
            image_only_sources.append((sid, title))
            logger.info(
                "Source %s (%s) has only %d chars of indexed text (image URLs=%d); scheduling vision transcription",
                sid[:8], title, len(meaningful), ft.count("lh3.googleusercontent.com"),
            )

    if not image_only_sources:
        return False

    subj_hint = f" في مادة ({subject_name})" if subject_name else ""
    sections: list[str] = [
        f"# التفريغ النصي والرياضي الكامل لمصادر المحاضرة{subj_hint}\n\n"
        "> تم استخراج هذا التفريغ تلقائياً لضمان قراءة جميع صفحات الصور والسبورة بدقة كاملة باللغة العربية.\n"
    ]
    extracted_count = 0
    for sid, title in image_only_sources:
        prompt = (
            f"اقرأ جميع صفحات هذا المصدر المرفق ({title}){subj_hint} قراءة بصرية دقيقة جداً، "
            "واستخرج وانسخ باللغة العربية كل النصوص، العناوين، التعريفات، النظريات، الإثباتات، "
            "وجميع المعادلات والرموز الرياضية بصيغة LaTeX، وكل مسألة أو مثال محلول بالكامل خطوة بخطوة كما ورد في الصور والسبورة والكتاب بدون أي اختصار."
        )
        rc, ans = await run_cmd_async(
            ["notebooklm", *p_flag, "ask", "-s", sid, "-n", nb_id, prompt],
            timeout=180,
        )
        if rc == 0 and ans:
            cleaned = ans.strip()
            if cleaned.startswith("Continuing conversation"):
                cleaned = cleaned.split("\n", 1)[1].strip() if "\n" in cleaned else cleaned
            if cleaned.startswith("Answer:"):
                cleaned = cleaned[len("Answer:"):].strip()
            lower_c = cleaned.lower()
            is_refusal = (
                len(cleaned) < 120
                or "cannot find" in lower_c
                or "does not contain" in lower_c
                or "فارغ تماماً" in cleaned
                or "لا يحتوي على أي نص" in cleaned
            )
            if not is_refusal:
                sections.append(f"\n---\n\n## المصدر: {title}\n\n{cleaned}\n")
                extracted_count += 1

    if extracted_count == 0:
        return False

    own_tmp = False
    if work_dir is None:
        import tempfile
        work_dir = Path(tempfile.mkdtemp(prefix="nb_ocr_"))
        own_tmp = True

    try:
        md_path = work_dir / f"{transcript_prefix}.md"
        md_path.write_text("\n".join(sections), encoding="utf-8")
        add_rc, add_out = await run_cmd_async(["notebooklm", *p_flag, "source", "add", str(md_path), "-n", nb_id], timeout=120)
        if add_rc != 0:
            logger.warning("Failed to add vision transcript source to %s: %s", nb_id, (add_out or "")[:200])
            return False
        await wait_for_sources_ready(nb_id, profile=profile, timeout_s=60)
        logger.info("Added companion Arabic transcription source (%d sections) to notebook %s", extracted_count, nb_id)
        return True
    finally:
        if own_tmp:
            shutil.rmtree(work_dir, ignore_errors=True)

def make_telegram_caption(subject_name: str, lecture_num: int, title: str, doctor: str | None, asset_label: str, filename: str = "") -> str:
    """Formats structured, readable captions for Telegram storage channel."""
    doc_str = f" | 👨‍🏫 {doctor}" if doctor else ""
    tag_sub = subject_name.replace(" ", "_")
    file_info = f" ({filename})" if filename else ""
    return (
        f"📚 #{tag_sub}{doc_str}\n"
        f"📌 المحاضرة {lecture_num}: {title}\n"
        f"✨ {asset_label}{file_info}\n"
        f"🎓 كلية التربية - قسم الرياضيات | جامعة بني سويف"
    )

class NotebookLMPipeline:

    @staticmethod
    async def create_notebook(title: str) -> str:
        """Creates a new notebook and returns its UUID."""
        cmd = ["notebooklm", "create", title, "-u", "--json"]
        code, out = await run_cmd_async(cmd)
        if code == 0:
            try:
                data = json.loads(out)
                nb_id = (
                    data.get("id")
                    or data.get("notebook_id")
                    or data.get("active_notebook_id")
                    or (data.get("notebook", {}).get("id") if isinstance(data.get("notebook"), dict) else None)
                )
                if nb_id:
                    return nb_id
            except Exception:
                pass
        # Fallback regex extraction if json flag wasn't parsed
        uuid_match = re.search(r"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})", out, re.I)
        if uuid_match:
            return uuid_match.group(1)
        raise RuntimeError(f"Failed to create notebook. Output: {out}")

    @staticmethod
    async def add_source(notebook_id: str, file_path: Path):
        """Adds a PDF file to the notebook."""
        cmd = ["notebooklm", "source", "add", str(file_path), "-n", notebook_id]
        code, out = await run_cmd_async(cmd)
        if code != 0:
            raise RuntimeError(f"Failed to add source {file_path.name}: {out}")

    @classmethod
    async def process_lecture_pipeline(
        cls,
        lecture_id: int,
        subject_name: str,
        lecture_num: int,
        pdf_paths: list[Path],
        prompt_path: str | None,
        db_factory,
        doctor: str | None = None,
        claimed_at=None,
    ):
        """
        End-to-End Orchestrator for Lecture Pipeline:
        1. Creates Notebook
        2. Uploads PDFs
        3. Generates Quiz, Study Guide, Flashcards, Mind Map, Audio
        4. Downloads artifacts
        5. Uploads to Telegram Storage Backend
        6. Updates DB Status
        """
        temp_dir = settings.MEDIA_DIR / "temp" / f"lec_{lecture_id}_{uuid.uuid4().hex[:8]}"
        temp_dir.mkdir(parents=True, exist_ok=True)

        db: Session = db_factory()
        owner = None
        try:
            doc_suffix = f" ({doctor})" if doctor else ""
            notebook_title = f"{subject_name}{doc_suffix} - المحاضرة {lecture_num}"
            nb_id = await cls.create_notebook(notebook_title)
            if not nb_id:
                raise ValueError("Missing notebook ID")
            lecture = current_lecture(db, lecture_id, None, claimed_at=claimed_at)
            lecture.notebook_id = nb_id
            lecture.status = "processing"
            lecture.stage_info = "جاري إنشاء الدفتر ورفع المصادر..."
            lecture_title = lecture.title
            db.commit()
            owner = nb_id


            # 2. Add sources
            for pdf in pdf_paths:
                await cls.add_source(nb_id, pdf)
                # Store original PDF asset with clean structured caption
                cap = make_telegram_caption(subject_name, lecture_num, lecture_title, doctor, "📄 ملف المحاضرة المعتمد", pdf.name)
                upload_res = await telegram_storage.upload_asset(pdf, "pdf", cap)
                await publish(db, lecture_id, nb_id, "original_pdf", pdf.name, pdf, upload_res)
                db.commit()

            await ensure_readable_sources(nb_id, work_dir=temp_dir, subject_name=subject_name)

            # 3. Trigger Audio Overview early (can take ~3-5 mins in Google's cloud)
            lecture = current_lecture(db, lecture_id, nb_id)
            lecture.stage_info = "جاري إطلاق توليد الشرح الصوتي والمخرجات الأكاديمية..."
            db.commit()

            audio_cmd = [
                "notebooklm", "generate", "audio",
                "--length", "long",
                "--language", DEFAULT_NOTEBOOKLM_LANGUAGE,
                "-n", nb_id,
            ]
            if prompt_path and Path(prompt_path).exists():
                audio_cmd.extend(["--prompt-file", prompt_path])
            else:
                audio_cmd.extend(["اشرح المحاضرة بالتفصيل وباللهجة المصرية وركز على القوانين وخطوات الحل"])
            # Launch audio asynchronously with retry
            await run_cmd_async(audio_cmd)
            await asyncio.sleep(15)  # Spacing cooldown before requesting video

            # Launch explainer video generation with rate-limit retry and backoff
            video_cmd = [
                "notebooklm", "generate", "video",
                "--format", "explainer",
                "--language", DEFAULT_NOTEBOOKLM_LANGUAGE,
                "--retry", "3",
                "-n", nb_id,
            ]
            if prompt_path and Path(prompt_path).exists():
                video_cmd.extend(["--prompt-file", prompt_path])
            else:
                video_cmd.extend(["فيديو تعليمي تفاعلي يشرح القوانين والمسائل خطوة بخطوة بالعامية المصرية"])
            await run_cmd_async(video_cmd)

            # 4. Trigger Text Generations with --wait for completion
            lecture = current_lecture(db, lecture_id, nb_id)
            lecture.stage_info = "جاري توليد الكويز والملخص والبطاقات الذكية..."
            db.commit()
            db.close()

            quiz_cmd = [
                "notebooklm", "generate", "quiz", QUIZ_PROMPT_INSTRUCTIONS,
                "--quantity", "more", "--wait", "--retry", "3", "-n", nb_id,
            ]
            report_cmd = [
                "notebooklm", "generate", "report", "--format", "study-guide",
                "--language", DEFAULT_NOTEBOOKLM_LANGUAGE,
                "--append", build_study_guide_append(subject_name, doctor),
                "--wait", "--retry", "3", "-n", nb_id,
            ]
            cards_cmd = [
                "notebooklm", "generate", "flashcards", FLASHCARDS_PROMPT_INSTRUCTIONS,
                "--quantity", "more", "--wait", "--retry", "3", "-n", nb_id,
            ]
            map_cmd = [
                "notebooklm", "generate", "mind-map",
                "--kind", "interactive",
                "--language", DEFAULT_NOTEBOOKLM_LANGUAGE,
                "--instructions", MIND_MAP_INSTRUCTIONS,
                "-n", nb_id,
            ]

            await asyncio.gather(
                run_cmd_async(quiz_cmd),
                run_cmd_async(report_cmd),
                run_cmd_async(cards_cmd),
                run_cmd_async(map_cmd)
            )

            # 5. Wait for and Download Artifacts
            db = db_factory()
            lecture = current_lecture(db, lecture_id, nb_id)
            lecture.stage_info = "جاري تحميل وتخزين المخرجات..."
            db.commit()
            staged = []
            for kind, filename, asset_type, title, label in (
                ("quiz", "quiz.md", "quiz_md", "كويز المحاضرة", "📝 كويز تفاعلي وبنك الأسئلة الكامل"),
                ("report", "study_guide.md", "study_guide_md", "دليل دراسي وملخص", "📄 ملخص ودليل دراسي شامل وتأسيسي"),
                ("flashcards", "flashcards.md", "flashcards_md", "بطاقات تعليمية", "🃏 بطاقات استذكار ذكية (Flashcards)"),
                ("mind-map", "mind_map.json", "mind_map_json", "خريطة ذهنية", "🧠 خريطة ذهنية ومفاهيمية (Mind Map)"),
            ):
                path = temp_dir / filename
                fmt = ["--format", "markdown"] if kind in ("quiz", "flashcards") else []
                rc, _ = await run_cmd_async(["notebooklm", "download", kind, *fmt, str(path), "--force", "-n", nb_id])
                if rc or not path.is_file():
                    if kind == "mind-map":
                        continue
                    raise RuntimeError(f"Missing {kind} download")
                content = path.read_text(encoding="utf-8")
                cap = make_telegram_caption(subject_name, lecture_num, lecture_title, doctor, label)
                upload = await telegram_storage.upload_asset(path, asset_type, cap)
                staged.append((asset_type, title, path, upload, content))

            for asset_type, title, path, upload, content in staged:
                await publish(db, lecture_id, nb_id, asset_type, title, path, upload, content=content)
            lecture = current_lecture(db, lecture_id, nb_id)
            lecture.status = "completed"
            lecture.stage_info = "المحاضرة جاهزة ومتاحة للمذاكرة والكويزات ✅ (جاري تجهيز البودكاست الصوتي في الخلفية 🎧)"
            if pending(db, lecture_id):
                lecture.status = "media_pending"
                lecture.stage_info = "جاري تجهيز الميديا"
            db.commit()

            # 6. Decoupled Media Fetcher: Let audio/video finish at its own pace in the background
            asyncio.create_task(
                cls.fetch_media_in_background(
                    lecture_id=lecture.id,
                    nb_id=nb_id or "",
                    subject_name=subject_name,
                    temp_dir=temp_dir,
                    db_factory=db_factory
                )
            )

        except Superseded:
            db.rollback()
            shutil.rmtree(temp_dir, ignore_errors=True)
        except Exception as e:
            logger.exception("Pipeline failed")
            shutil.rmtree(temp_dir, ignore_errors=True)
            try:
                db.rollback()
            except Exception:
                pass
            try:
                with db_factory() as err_db:
                    lec = current_lecture(err_db, lecture_id, owner,
                                          claimed_at=None if owner else claimed_at)
                    if lec:
                        lec.status = "failed"
                        lec.stage_info = "فشلت المعالجة"
                        lec.error_message = str(e)
                        err_db.commit()
            except Exception as dbe:
                logger.error(f"Failed to record failure in DB: {dbe}")
        finally:
            try:
                db.close()
            except Exception:
                pass

    @classmethod
    async def fetch_media_in_background(
        cls,
        lecture_id: int,
        nb_id: str,
        subject_name: str,
        temp_dir: Path,
        db_factory
    ):
        """
        Background worker running independently without blocking the lecture or user:
        Polls NotebookLM until audio and video finish generating in Google's cloud,
        then automatically downloads, uploads to Telegram, and attaches to the lecture.
        """
        logger.info(f"Started decoupled background media fetcher for lecture {lecture_id} (Notebook {nb_id})")
        audio_file = temp_dir / "audio_overview.m4a"
        video_file = temp_dir / "video_overview.mp4"

        try:
            # Check initial media presence to avoid redundant downloads if already attached
            pending = {
                "audio": (audio_file, "بودكاست الشرح الصوتي", "🎧 بودكاست المحاضرة"),
                "video": (video_file, "فيديو الشرح التفاعلي", "🎬 فيديو المحاضرة"),
            }
            for attempt in range(60):
                await asyncio.sleep(15)
                for kind, (path, title, label) in list(pending.items()):
                    try:
                        rc, _ = await run_cmd_async(["notebooklm", "download", kind, str(path), "--force", "-n", nb_id])
                        if rc or not path.exists() or path.stat().st_size <= 1000:
                            continue
                        upload = await telegram_storage.upload_asset(path, kind, f"{label} - {subject_name}")
                        with db_factory() as db:
                            await publish(db, lecture_id, nb_id, kind, title, path, upload)
                            db.commit()
                        del pending[kind]
                    except Superseded:
                        return
                    except Exception as exc:
                        logger.warning("Media fetch %s attempt %s failed: %s", kind, attempt + 1, exc)
                if not pending:
                    break
        finally:
            logger.info(f"Background media fetcher finished for lecture {lecture_id}")
            try:
                shutil.rmtree(temp_dir, ignore_errors=True)
                logger.info(f"Auto-purged temp directory for lecture {lecture_id} (0 bytes left on local disk).")
            except Exception:
                pass


    @classmethod
    async def sync_lecture_media(cls, lecture_id: int, db: Session) -> dict:
        """
        On-demand fetch: Checks if NotebookLM cloud finished generating audio or video,
        and immediately attaches them to the lecture if ready.
        """
        lecture = db.query(Lecture).filter(Lecture.id == lecture_id).first()
        if not lecture or not lecture.notebook_id:
            return {"status": "no_notebook"}

        temp_dir = settings.MEDIA_DIR / "temp" / f"sync_lec_{lecture_id}_{uuid.uuid4().hex[:8]}"
        temp_dir.mkdir(parents=True, exist_ok=True)
        nb_id = lecture.notebook_id or ""
        subject_name = lecture.subject.name if lecture.subject else ""

        try:
            # Check audio
            has_audio = db.query(MediaAsset).filter(MediaAsset.lecture_id == lecture_id, MediaAsset.asset_type == "audio").first()
            if not has_audio:
                audio_file = temp_dir / "audio_overview.m4a"
                c, _ = await run_cmd_async(["notebooklm", "download", "audio", str(audio_file), "--force", "-n", nb_id])
                if c == 0 and audio_file.exists() and audio_file.stat().st_size > 1000:
                    cap_audio = make_telegram_caption(subject_name, lecture.lecture_num, lecture.title, lecture.doctor, "🎧 بودكاست الشرح الصوتي بالمصرية")
                    res = await telegram_storage.upload_asset(audio_file, "audio", cap_audio)
                    await publish(db, lecture_id, nb_id, "audio", "بودكاست الشرح الصوتي", audio_file, res, missing_only=True)
                    db.commit()

            # Check video
            has_video = db.query(MediaAsset).filter(MediaAsset.lecture_id == lecture_id, MediaAsset.asset_type == "video").first()
            if not has_video:
                video_file = temp_dir / "video_overview.mp4"
                vc, _ = await run_cmd_async(["notebooklm", "download", "video", str(video_file), "--force", "-n", nb_id])
                if vc == 0 and video_file.exists() and video_file.stat().st_size > 1000:
                    cap_video = make_telegram_caption(subject_name, lecture.lecture_num, lecture.title, lecture.doctor, "🎬 فيديو الشرح المرئي التفاعلي")
                    res_v = await telegram_storage.upload_asset(video_file, "video", cap_video)
                    await publish(db, lecture_id, nb_id, "video", "فيديو الشرح التفاعلي", video_file, res_v, missing_only=True)
                    db.commit()

            return {"ok": True}
        finally:
            shutil.rmtree(temp_dir, ignore_errors=True)



