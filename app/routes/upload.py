import uuid
from app.services.asset_publication import begin_replacement
import os
import re
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, BackgroundTasks
from sqlalchemy.orm import Session
from app.config import settings
from app.db.database import get_db, SessionLocal
from app.db.models import utc_now, Subject, Lecture, User
from app.services.notebooklm_service import NotebookLMPipeline
from app.services.prompt_service import get_subject_prompt
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/api", tags=["Lecture Uploader"])

MAX_PDF_SIZE_BYTES = 50 * 1024 * 1024  # 50 MB

@router.post("/upload")
async def upload_lecture(
    background_tasks: BackgroundTasks,
    subject_id: int = Form(...),
    lecture_num: int = Form(...),
    title: str = Form(None),
    doctor: str = Form(None),
    files: list[UploadFile] = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Receives lecture PDF(s), validates security constraints,
    registers the lecture in the database, and launches the AI processing pipeline.
    """
    if lecture_num < 1:
        raise HTTPException(status_code=400, detail="رقم المحاضرة يجب أن يكون 1 أو أكثر")

    subject = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="المادة غير موجودة")

    if not files:
        raise HTTPException(status_code=400, detail="يجب رفع ملف PDF واحد على الأقل")

    # Sanitize doctor track string to prevent path traversal
    clean_doctor = None
    if doctor and doctor.strip():
        sanitized = re.sub(r'[\\/*?:"<>|\.]+', ' ', doctor.strip()).strip()
        clean_doctor = sanitized if sanitized else None

    # Target folder in the subject directory (portable across Windows & Linux servers)
    raw_folder = (subject.folder_path or "").strip()
    is_win_path = bool(re.match(r"^[A-Za-z]:[/\\]", raw_folder))
    if raw_folder and (os.name == "nt" or not is_win_path):
        base_folder = Path(raw_folder)
    else:
        safe_sub = re.sub(r'[\\/*?:"<>|]+', "_", subject.name).strip() or f"subject_{subject.id}"
        base_folder = settings.MEDIA_DIR / "uploads" / safe_sub

    if clean_doctor:
        lec_folder = base_folder / clean_doctor / f"lec{lecture_num}"
    else:
        lec_folder = base_folder / f"lec{lecture_num}"
    lec_folder = lec_folder / uuid.uuid4().hex
    lec_folder.mkdir(parents=True, exist_ok=True)

    saved_pdf_paths: list[Path] = []
    for f in files:
        # Strictly extract only the base filename to prevent path traversal
        raw_name = Path(f.filename or "lecture.pdf").name
        safe_name = re.sub(r'[\\/*?:"<>|]', '', raw_name)

        if not safe_name.lower().endswith(".pdf"):
            raise HTTPException(
                status_code=400,
                detail=f"الملف '{safe_name}' غير صالح. يُسمح فقط برفع ملفات PDF"
            )

        content = await f.read()

        if len(content) > MAX_PDF_SIZE_BYTES:
            raise HTTPException(
                status_code=400,
                detail=f"حجم الملف '{safe_name}' كبير جداً. الحد الأقصى هو 50 ميجابايت"
            )

        if not content.startswith(b"%PDF"):
            raise HTTPException(
                status_code=400,
                detail=f"الملف '{safe_name}' ليس ملف PDF حقيقي صالح"
            )

        save_dest = lec_folder / str(len(saved_pdf_paths)) / safe_name
        save_dest.parent.mkdir()
        with open(save_dest, "wb") as out_f:
            out_f.write(content)
        saved_pdf_paths.append(save_dest)

    # Check if lecture already exists for this subject and doctor track
    query = db.query(Lecture).filter(
        Lecture.subject_id == subject.id,
        Lecture.lecture_num == lecture_num
    )
    if clean_doctor:
        query = query.filter(Lecture.doctor == clean_doctor)
    else:
        query = query.filter(Lecture.doctor == None)

    # Serialize even first registration when no lecture row exists yet.
    db.query(Subject).filter_by(id=subject.id).with_for_update().one()
    existing_lecture = query.with_for_update().first()

    if existing_lecture:
        lecture = existing_lecture
        begin_replacement(db, lecture, title.strip() if title and title.strip() else f"المحاضرة {lecture_num}")
        lecture.doctor = clean_doctor
        lecture.status = "processing"
        lecture.stage_info = "تم استلام المحاضرة المحدثة، جاري إعادة المعالجة"
        lecture.error_message = None
        lecture.notebook_id = None
        lecture.source_pdf_url = None
        lecture.updated_at = utc_now()
        db.flush()
    else:
        # Register new lecture in DB
        lecture = Lecture(
            subject_id=subject.id,
            lecture_num=lecture_num,
            title=title.strip() if title and title.strip() else f"المحاضرة {lecture_num}",
            doctor=clean_doctor,
            status="processing",
            stage_info="تم استلام المحاضرة، جاري الإدراج في طابور المعالجة"
        )
        db.add(lecture)
        db.flush()

    # Get subject master prompt (only trust stored prompt_path if it exists on this OS)
    claimed_at = lecture.updated_at
    db.commit()
    raw_prompt = (subject.prompt_path or "").strip()
    prompt_path = raw_prompt if raw_prompt and Path(raw_prompt).exists() else get_subject_prompt(subject.name)

    # Launch background job
    background_tasks.add_task(
        NotebookLMPipeline.process_lecture_pipeline,
        lecture_id=lecture.id,
        subject_name=subject.name,
        lecture_num=lecture_num,
        pdf_paths=saved_pdf_paths,
        prompt_path=prompt_path,
        db_factory=SessionLocal,
        doctor=clean_doctor,
        claimed_at=claimed_at,
    )

    return {
        "ok": True,
        "message": "تم استلام المحاضرة وجاري معالجتها بالكامل في الخلفية 🚀",
        "lecture_id": lecture.id,
        "status": "queued",
        "subject": subject.name,
        "doctor": clean_doctor,
        "lecture_num": lecture_num,
        "files_received": [p.name for p in saved_pdf_paths]
    }

