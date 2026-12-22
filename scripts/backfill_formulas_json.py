"""
Idempotent generator/backfill script for structured `formulas_json` media assets.

Replaces fragile client-side Markdown regex extraction with a clean structured JSON
asset stored in `public.media_assets` with `asset_type = 'formulas_json'`.

Safety rules:
- NEVER deletes `lectures`, `study_guide_md`, `original_pdf`, or student progress.
- Replace-on-success only: inserts/updates `formulas_json` ONLY after validating JSON.
- Supports `--dry-run` so you can inspect the output before writing to Supabase.

Usage:
  python scripts/backfill_formulas_json.py --lecture-id 1 --dry-run
  python scripts/backfill_formulas_json.py --subject-id 11
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.request
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

VALID_CATEGORIES = ("قانون", "نظرية", "تعريف", "نتيجة", "خاصية", "صيغة رياضية")

PROMPT_TEMPLATE = """أنت مساعد أكاديمي متخصص في استخراج القوانين والنظريات والتعريفات من محاضرات الجامعة.
استخرج من نص المحاضرة التالي قائمة منظمة بصيغة JSON فقط (بدون أي نص خارج JSON).

القواعد:
- أعد كائن JSON بالشكل:
  {{"formulas": [{{"category": "...", "title": "...", "formula": "...", "explanation": "..."}}]}}
- قيمة `category` واحدة فقط من: قانون | نظرية | تعريف | نتيجة | خاصية | صيغة رياضية
- `title`: عنوان واضح ومختصر بدون تكرار اسم التصنيف في بدايته، وبدون Markdown `**`.
- `formula`: للمعادلات الرياضية اكتب LaTeX نقي بدون `$$`. وللتعريفات النظرية (التربوي) اكتب النص العربي الواضح مباشرة بدون LaTeX.
- `explanation`: جملة قصيرة واحدة مفيدة (اختياري، أو نص فارغ `""`) ولا تدمج أسئلة أو نظريات أخرى.
- تجنب التكرار تماماً.

نص المحاضرة:
{markdown}
"""


def _load_env() -> tuple[str, str, list[str]]:
    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
    sb_url = (os.getenv("SUPABASE_URL") or "").rstrip("/")
    sb_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY") or ""
    raw_keys = os.getenv("GEMINI_API_KEYS") or os.getenv("GEMINI_API_KEY") or ""
    gemini_keys = [k.strip() for k in raw_keys.split(",") if k.strip()]
    return sb_url, sb_key, gemini_keys


def _sb_request(url: str, key: str, method: str = "GET", body: Any = None) -> Any:
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        "Prefer": "return=representation",
    }
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=30) as resp:
        raw = resp.read().decode("utf-8")
        return json.loads(raw) if raw else None


def _call_gemini(prompt: str, api_key: str, model: str = "gemini-2.5-flash") -> dict[str, Any]:
    endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.1,
            "responseMimeType": "application/json",
        },
    }
    req = urllib.request.Request(
        endpoint,
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        result = json.loads(resp.read().decode("utf-8"))
    text = result["candidates"][0]["content"]["parts"][0]["text"]
    return json.loads(text)


def _validate_formulas(data: dict[str, Any]) -> list[dict[str, str]]:
    raw_list = data.get("formulas") if isinstance(data, dict) else []
    if not isinstance(raw_list, list):
        return []
    cleaned: list[dict[str, str]] = []
    seen: set[str] = set()
    for item in raw_list:
        if not isinstance(item, dict):
            continue
        title = str(item.get("title") or "").strip()
        formula = str(item.get("formula") or "").strip()
        if not title and not formula:
            continue
        dedupe_key = f"{title.lower()}::{formula.lower()}"
        if dedupe_key in seen:
            continue
        seen.add(dedupe_key)
        cat = str(item.get("category") or "صيغة رياضية").strip()
        if cat not in VALID_CATEGORIES:
            cat = "صيغة رياضية"
        explanation = str(item.get("explanation") or "").strip()
        cleaned.append(
            {
                "category": cat,
                "title": title,
                "formula": formula,
                "explanation": explanation,
            }
        )
    return cleaned


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate structured formulas_json assets")
    parser.add_argument("--lecture-id", type=int, help="Process a single lecture ID")
    parser.add_argument("--subject-id", type=int, help="Process all ready lectures in a subject ID")
    parser.add_argument("--model", default="gemini-2.5-flash", help="Gemini model name")
    parser.add_argument("--dry-run", action="store_true", help="Print JSON without writing to DB")
    args = parser.parse_args()

    sb_url, sb_key, gemini_keys = _load_env()
    if not sb_url or not sb_key:
        print("Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in .env", file=sys.stderr)
        return 1
    if not gemini_keys:
        print("Missing GEMINI_API_KEYS / GEMINI_API_KEY in .env", file=sys.stderr)
        return 1

    if args.lecture_id:
        query = f"lectures?select=id,subject_id,lecture_num,title&id=eq.{args.lecture_id}"
    elif args.subject_id:
        query = f"lectures?select=id,subject_id,lecture_num,title&subject_id=eq.{args.subject_id}&order=lecture_num.asc"
    else:
        parser.error("Provide either --lecture-id or --subject-id")

    lectures = _sb_request(f"{sb_url}/rest/v1/{query}", sb_key)
    if not lectures:
        print("No matching lectures found.")
        return 0

    for lec in lectures:
        lec_id = lec["id"]
        assets = _sb_request(
            f"{sb_url}/rest/v1/media_assets?select=id,asset_type,content_text&lecture_id=eq.{lec_id}&asset_type=in.(study_guide_md,formulas_json)",
            sb_key,
        )
        guide_asset = next((a for a in assets if a["asset_type"] == "study_guide_md" and a.get("content_text")), None)
        existing_json = next((a for a in assets if a["asset_type"] == "formulas_json"), None)
        if not guide_asset:
            print(f"[SKIP] lecture {lec_id}: no study_guide_md content_text")
            continue

        prompt = PROMPT_TEMPLATE.format(markdown=guide_asset["content_text"][:28000])
        raw = _call_gemini(prompt, gemini_keys[0], model=args.model)
        formulas = _validate_formulas(raw)
        if not formulas:
            print(f"[WARN] lecture {lec_id}: extracted 0 formulas; skipping write")
            continue

        payload_text = json.dumps({"version": 1, "formulas": formulas}, ensure_ascii=False)
        print(f"[OK] lecture {lec_id} (lec {lec['lecture_num']}): {len(formulas)} structured formulas")

        if args.dry_run:
            print(json.dumps(formulas[:3], ensure_ascii=False, indent=2))
            continue

        if existing_json:
            _sb_request(
                f"{sb_url}/rest/v1/media_assets?id=eq.{existing_json['id']}",
                sb_key,
                method="PATCH",
                body={"content_text": payload_text, "file_size_bytes": len(payload_text.encode("utf-8"))},
            )
            print(f"  -> updated formulas_json asset #{existing_json['id']}")
        else:
            _sb_request(
                f"{sb_url}/rest/v1/media_assets",
                sb_key,
                method="POST",
                body={
                    "lecture_id": lec_id,
                    "asset_type": "formulas_json",
                    "title": "قوانين ونظريات المحاضرة (JSON)",
                    "content_text": payload_text,
                    "file_size_bytes": len(payload_text.encode("utf-8")),
                },
            )
            print(f"  -> created formulas_json asset for lecture {lec_id}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
