import logging
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.db.database import engine, Base, SessionLocal
from app.services.prompt_service import sync_subjects_from_filesystem
from app.services.auth_service import init_admin_user
from app.routes import lectures, upload, stream, auth, diagnostics, study_guides, notifications, stats, exam_grader, exam_diagnosis, issue_reports, student_polls

from contextlib import asynccontextmanager

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("app")

@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        Base.metadata.create_all(bind=engine)
        with SessionLocal() as db:
            sync_subjects_from_filesystem(db)
            init_admin_user(db)
        logger.info("Database and subjects initialization completed.")
    except Exception as e:
        logger.warning(f"Startup DB init warning (handled gracefully): {e}")
    yield

_enable_docs = os.environ.get("ENABLE_API_DOCS", "0").strip() == "1"

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Automated Academic Content Pipeline & Media Delivery Server",
    lifespan=lifespan,
    docs_url="/docs" if _enable_docs else None,
    redoc_url="/redoc" if _enable_docs else None,
    openapi_url="/openapi.json" if _enable_docs else None,
)


# CORS Configuration: restrict strictly to authorized client origins
allowed_origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
    "https://bsu-math-ai-portal.pages.dev",
    "https://bsumath.bond",
    "https://www.bsumath.bond",
]
custom_origins = getattr(settings, "ALLOWED_ORIGINS", "") or ""
if custom_origins and custom_origins.strip() != "*":
    allowed_origins.extend([o.strip() for o in custom_origins.split(",") if o.strip()])

# Deduplicate while preserving order and stripping trailing slashes
seen_origins = set()
trusted_origins = []
for origin in allowed_origins:
    norm = origin.strip().rstrip("/")
    if norm and norm not in seen_origins:
        seen_origins.add(norm)
        trusted_origins.append(norm)

app.add_middleware(
    CORSMiddleware,
    allow_origins=trusted_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "HEAD"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition", "Content-Length", "Content-Range", "Accept-Ranges"],
)

import time
from fastapi import Request

@app.middleware("http")
async def request_logging_middleware(request: Request, call_next):
    start_time = time.time()
    try:
        response = await call_next(request)
        duration_ms = round((time.time() - start_time) * 1000, 1)
        # Don't flood logs with frequent root health checks
        if request.url.path not in ["/"]:
            logger.info(f"[{response.status_code}] {request.method} {request.url.path} ({duration_ms}ms)")
        return response
    except Exception as exc:
        duration_ms = round((time.time() - start_time) * 1000, 1)
        logger.error(f"[ERR] {request.method} {request.url.path} ({duration_ms}ms): {exc}", exc_info=True)
        raise exc


# Include routers
app.include_router(auth.router)
app.include_router(lectures.router)
app.include_router(upload.router)
app.include_router(stream.router)
app.include_router(diagnostics.router)
app.include_router(study_guides.router)
app.include_router(notifications.router)
app.include_router(student_polls.router)
app.include_router(stats.router)
app.include_router(exam_grader.router)
app.include_router(exam_diagnosis.router)
app.include_router(issue_reports.router)

@app.api_route("/", methods=["GET", "HEAD"])
def health_check():
    return {
        "status": "online",
        "project": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "telegram_configured": settings.TELEGRAM_BOT_TOKEN != "",
        "docs_url": "/docs"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
