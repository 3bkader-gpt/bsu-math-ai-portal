"""
AI Exam Weakness Diagnosis Endpoint (/api/exam/diagnose).

Reuses the existing rotating GEMINI_API_KEYS pool from exam_grader.py,
grounds feedback in per-subject reference files (textbook + lecture notebook)
loaded from REFS_DIR (/var/cache/bsu-refs/subject_<id>/), and returns a
compact, direct JSON diagnosis (max 4 weak points) for the quiz summary UI.
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
import re
import threading
import time
from collections import OrderedDict
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import requests
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from app.routes.exam_grader import (
    DEFAULT_MODEL_CHAIN,
    _get_client_ip,
    _hash_ip,
    _load_api_keys,
    _next_key_order,
)

logger = logging.getLogger("exam_diagnosis")
router = APIRouter(prefix="/api/exam", tags=["exam-diagnosis"])

REFS_DIR = Path(os.environ.get("EXAM_REFS_DIR", "/var/cache/bsu-refs"))
DAILY_LIMIT_PER_IP = int(os.environ.get("DIAGNOSE_DAILY_LIMIT_PER_IP", "25"))
MAX_WRONG_ITEMS = 40
MAX_CONTEXT_CHARS = 18000
MAX_CACHE_ENTRIES = 256

# In-memory reference chunks cache: subject_id -> list[(label, normalized_tokens, raw_text)]
_refs_lock = threading.Lock()
_refs_cache: Dict[int, List[Tuple[str, set, str]]] = {}

# LRU diagnosis cache: cache_key -> (timestamp, response_dict)
_diag_lock = threading.Lock()
_diag_cache: "OrderedDict[str, dict]" = OrderedDict()

# Per-IP daily rate-limit counter: (day_str, ip_hash) -> count
_rl_lock = threading.Lock()
_rl_counts: Dict[Tuple[str, str], int] = {}

_AR_STOPWORDS = {
    "في", "من", "على", "إلى", "عن", "مع", "هو", "هي", "هذا", "هذه", "ذلك",
    "تلك", "التي", "الذي", "الذين", "ما", "لا", "نعم", "كل", "أو", "ثم", "أن",
    "إن", "كان", "كانت", "تكون", "يكون", "يتم", "تتم", "بعد", "قبل", "بين",
    "عند", "حتى", "إذا", "لكن", "أحد", "إحدى", "مما", "يلي", "عدا", "أي",
    "غير", "خلال", "بشكل", "التى", "الذى", "إلا", "فإن", "قد", "لقد", "تم",
}

SYSTEM_PROMPT = """أنت مرشد أكاديمي مصري متخصص لطلاب الفرقة الثانية رياضيات (كلية التربية، جامعة بني سويف).
مهمتك: بعد انتهاء الطالب من الامتحان التفاعلي، حلّل أسئلته الخاطئة فقط بالاعتماد على مقتطفات الكتاب الرسمي وكشكول المحاضرات المرفقة، وطلّع نقاط ضعفه بشكل مختصر جداً ومباشر وعملي من غير أي حشو أو إطالة.

القواعد الصارمة:
1. أرجع JSON مطابق تماماً للـ Schema فقط.
2. لا تزيد عدد عناصر weakPoints عن 4 أبداً — اجمع الأخطاء المتشابهة في نقطة ضعف واحدة واضحة.
3. اكتب بأسلوب مصري جامعي مبسّط، محترم، مشجّع، ومختصر (كل حقل سطر واحد قصير فقط).
4. في chapterRef: اذكر رقم الفصل/الصفحة أو اسم الجزء من الكشكول لو ظاهر في المقتطفات المرفقة فقط (ممنوع تأليف أرقام صفحات غير موجودة في النص).
5. في questionNumbers: ضع أرقام الأسئلة الخاطئة المرتبطة بكل نقطة ضعف بدقة.
6. في fix: أعطِ الطالب القاعدة/الفرق الحاسم الذي يمنعه من تكرار نفس الغلط في اللجنة.
7. في quickAction: خطوة عملية واحدة قصيرة يراجعها في 5 دقائق.
"""

RESPONSE_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "summary": {"type": "STRING"},
        "weakPoints": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "topic": {"type": "STRING"},
                    "chapterRef": {"type": "STRING"},
                    "issue": {"type": "STRING"},
                    "fix": {"type": "STRING"},
                    "questionNumbers": {
                        "type": "ARRAY",
                        "items": {"type": "INTEGER"},
                    },
                },
                "required": ["topic", "chapterRef", "issue", "fix", "questionNumbers"],
            },
        },
        "quickAction": {"type": "STRING"},
    },
    "required": ["summary", "weakPoints", "quickAction"],
}


class WrongQuestionItem(BaseModel):
    questionNumber: int = Field(..., ge=1, le=500)
    question: str = Field(..., min_length=1, max_length=1000)
    selectedAnswer: str = Field("", max_length=400)
    correctAnswer: str = Field(..., min_length=1, max_length=400)
    hint: Optional[str] = Field(None, max_length=400)


class DiagnoseRequest(BaseModel):
    subjectId: Optional[int] = Field(None, ge=1)
    lectureId: Optional[int] = Field(None, ge=1)
    lectureTitle: Optional[str] = Field("", max_length=250)
    totalQuestions: int = Field(..., ge=1, le=500)
    correctCount: int = Field(..., ge=0, le=500)
    wrongQuestions: List[WrongQuestionItem] = Field(..., min_length=1, max_length=MAX_WRONG_ITEMS)


def _normalize_ar(text: str) -> str:
    if not text:
        return ""
    s = re.sub(r"[\u064b-\u065f\u0670]", "", text.lower())
    s = re.sub(r"[إأآٱءؤئ]", "ا", s)
    s = s.replace("ى", "ي").replace("ة", "ه")
    s = re.sub(r"[^\w\s\u0600-\u06ff]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def _tokenize_ar(text: str) -> set:
    tokens = set()
    for tok in _normalize_ar(text).split():
        if len(tok) < 3 or tok in _AR_STOPWORDS:
            continue
        if tok.startswith("وال") and len(tok) > 5:
            tok = tok[3:]
        elif tok.startswith("ال") and len(tok) > 4:
            tok = tok[2:]
        if tok and tok not in _AR_STOPWORDS:
            tokens.add(tok)
    return tokens


def _split_into_chunks(source_label: str, raw_text: str) -> List[Tuple[str, set, str]]:
    """Splits textbook pages (=== الكتاب ص X ===) or markdown sections into searchable chunks."""
    chunks: List[Tuple[str, set, str]] = []
    if "=== الكتاب ص " in raw_text:
        parts = re.split(r"(?==== الكتاب ص \d+ ===)", raw_text)
        for part in parts:
            part = part.strip()
            if len(part) < 40:
                continue
            first_line = part.splitlines()[0].strip()
            chunks.append((first_line, _tokenize_ar(part), part[:2200]))
        return chunks

    # Markdown (notebook transcription): split on ## / ### headers or ~1500-char blocks
    parts = re.split(r"(?m)(?=^#{1,3}\s+)", raw_text)
    if len(parts) <= 2:
        step = 1500
        parts = [raw_text[i : i + step] for i in range(0, len(raw_text), step)]
    for idx, part in enumerate(parts, 1):
        part = part.strip()
        if len(part) < 40:
            continue
        header = part.splitlines()[0].strip()[:80]
        label = f"{source_label} — {header}" if header.startswith("#") else f"{source_label} #{idx}"
        chunks.append((label, _tokenize_ar(part), part[:2000]))
    return chunks


def _load_subject_refs(subject_id: Optional[int]) -> List[Tuple[str, set, str]]:
    if not subject_id:
        return []
    with _refs_lock:
        if subject_id in _refs_cache:
            return _refs_cache[subject_id]

    subj_dir = REFS_DIR / f"subject_{subject_id}"
    loaded: List[Tuple[str, set, str]] = []
    if subj_dir.is_dir():
        for file_path in sorted(subj_dir.iterdir()):
            if not file_path.is_file() or file_path.suffix.lower() not in (".txt", ".md"):
                continue
            try:
                raw = file_path.read_text(encoding="utf-8", errors="replace")
                label = "كشكول المحاضرات" if "notebook" in file_path.stem.lower() else "الكتاب الرسمي"
                loaded.extend(_split_into_chunks(label, raw))
            except Exception as exc:
                logger.warning(f"Failed loading ref {file_path}: {exc}")

    with _refs_lock:
        _refs_cache[subject_id] = loaded
    return loaded


def _retrieve_relevant_context(
    subject_id: Optional[int],
    wrong_questions: List[WrongQuestionItem],
    max_chars: int = MAX_CONTEXT_CHARS,
) -> Tuple[str, bool]:
    chunks = _load_subject_refs(subject_id)
    if not chunks:
        return "", False

    query_text = " ".join(
        f"{w.question} {w.correctAnswer} {w.selectedAnswer} {w.hint or ''}"
        for w in wrong_questions
    )
    q_tokens = _tokenize_ar(query_text)
    if not q_tokens:
        return "", False

    scored = []
    for idx, (label, c_tokens, raw_text) in enumerate(chunks):
        overlap = len(q_tokens & c_tokens)
        if overlap > 0:
            # Slightly prioritize notebook notes when tied, and concise pages
            bonus = 0.25 if "كشكول" in label else 0.0
            scored.append((overlap + bonus, idx, label, raw_text))

    scored.sort(key=lambda x: x[0], reverse=True)
    selected: List[str] = []
    total = 0
    for _, _, label, raw_text in scored:
        block = raw_text.strip()
        if not block.startswith("==="):
            block = f"=== {label} ===\n{block}"
        if total + len(block) > max_chars:
            continue
        selected.append(block)
        total += len(block) + 2
        if len(selected) >= 10:
            break

    return "\n\n".join(selected), bool(selected)


def _check_rate_limit(request: Request) -> None:
    ip_hash = _hash_ip(_get_client_ip(request))
    day_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    key = (day_str, ip_hash)
    with _rl_lock:
        # Prune old days opportunistically
        if len(_rl_counts) > 2000:
            for k in list(_rl_counts.keys()):
                if k[0] != day_str:
                    _rl_counts.pop(k, None)
        used = _rl_counts.get(key, 0)
        if used >= DAILY_LIMIT_PER_IP:
            raise HTTPException(
                status_code=429,
                detail="وصلت للحد اليومي لتحليل نقاط الضعف. جرّب بكرة تاني أو راجع الأخطاء يدوياً.",
            )
        _rl_counts[key] = used + 1


def _call_gemini_diagnosis(keys: List[str], user_prompt: str) -> Tuple[dict, str]:
    ordered_keys = _next_key_order(keys)
    last_error = "No working model/key available."

    for model in DEFAULT_MODEL_CHAIN:
        for key_idx, api_key in enumerate(ordered_keys):
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
            body = {
                "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
                "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                "generationConfig": {
                    "temperature": 0.2,
                    "maxOutputTokens": 2048,
                    "responseMimeType": "application/json",
                    "responseSchema": RESPONSE_SCHEMA,
                },
            }
            try:
                resp = requests.post(url, json=body, timeout=30)
            except requests.RequestException as exc:
                last_error = f"{model} key#{key_idx+1} network error: {type(exc).__name__}"
                logger.warning(last_error)
                continue

            if resp.status_code == 200:
                try:
                    data = resp.json()
                    cands = data.get("candidates") or []
                    if not cands:
                        last_error = f"{model} returned no candidates"
                        continue
                    out_parts = cands[0].get("content", {}).get("parts") or []
                    raw_text = "".join(p.get("text", "") for p in out_parts).strip()
                    if not raw_text:
                        last_error = f"{model} empty output"
                        continue
                    parsed = json.loads(raw_text)
                    parsed["weakPoints"] = (parsed.get("weakPoints") or [])[:4]
                    return parsed, model
                except Exception as exc:
                    last_error = f"{model} invalid JSON: {type(exc).__name__}"
                    logger.warning(last_error)
                    continue

            if resp.status_code in (429, 503, 500):
                last_error = f"{model} HTTP {resp.status_code}"
                logger.warning(f"{last_error} (rotating key/model)")
                if resp.status_code == 503 and key_idx >= 1:
                    break
                continue

            if resp.status_code == 404:
                last_error = f"{model} HTTP 404"
                break

            last_error = f"{model} HTTP {resp.status_code}"
            logger.warning(last_error)

    raise HTTPException(
        status_code=503,
        detail=f"خدمة تحليل نقاط الضعف مشغولة حالياً. جرّب بعد لحظة ({last_error}).",
    )


@router.post("/diagnose")
def diagnose_exam_weaknesses(payload: DiagnoseRequest, request: Request):
    keys = _load_api_keys()
    if not keys:
        raise HTTPException(status_code=503, detail="مفاتيح الذكاء الاصطناعي غير متوفرة حالياً.")

    # Cache key ignores IP so identical wrong-answer sets are served instantaneously
    wrong_sig = ",".join(
        f"{w.questionNumber}:{hashlib.sha1(w.selectedAnswer.encode('utf-8')).hexdigest()[:6]}"
        for w in sorted(payload.wrongQuestions, key=lambda x: x.questionNumber)
    )
    cache_key = hashlib.sha256(
        f"{payload.subjectId}|{payload.lectureId}|{wrong_sig}".encode("utf-8")
    ).hexdigest()

    with _diag_lock:
        cached = _diag_cache.get(cache_key)
        if cached:
            _diag_cache.move_to_end(cache_key)
            return {**cached, "cached": True}

    _check_rate_limit(request)

    t0 = time.time()
    refs_text, grounded = _retrieve_relevant_context(payload.subjectId, payload.wrongQuestions)

    wrong_lines = []
    for w in payload.wrongQuestions[:25]:
        wrong_lines.append(
            f"- س {w.questionNumber}: {w.question}\n"
            f"  إجابة الطالب الخاطئة: {w.selectedAnswer or 'غير محدد'}\n"
            f"  الإجابة الصحيحة: {w.correctAnswer}"
            + (f"\n  ملاحظة/تلميح: {w.hint}" if w.hint else "")
        )

    user_prompt = (
        f"عنوان الامتحان: {payload.lectureTitle or 'امتحان تفاعلي'}\n"
        f"النتيجة: {payload.correctCount} / {payload.totalQuestions}\n\n"
        f"الأسئلة الخاطئة ({len(payload.wrongQuestions)}):\n"
        + "\n".join(wrong_lines)
    )
    if refs_text:
        user_prompt += (
            "\n\n=== مقتطفات مرجعية من الكتاب الرسمي وكشكول المحاضرات ===\n"
            + refs_text
        )

    result, model_used = _call_gemini_diagnosis(keys, user_prompt)
    elapsed_ms = int((time.time() - t0) * 1000)
    response_body = {
        **result,
        "grounded": grounded,
        "model": model_used,
        "elapsedMs": elapsed_ms,
        "cached": False,
    }

    with _diag_lock:
        _diag_cache[cache_key] = response_body
        if len(_diag_cache) > MAX_CACHE_ENTRIES:
            _diag_cache.popitem(last_item=False)

    return response_body
