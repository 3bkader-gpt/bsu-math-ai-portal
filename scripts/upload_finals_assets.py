#!/usr/bin/env python3
"""Upload approved Finals review assets to Supabase Storage (lectures bucket, finals/ prefix)."""

from __future__ import annotations

import json
import mimetypes
import os
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent


def _load_env(path: Path) -> None:
    if not path.exists():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


_load_env(ROOT / ".env")

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SERVICE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
BUCKET = "lectures"
BASE_DIR = Path(r"d:\my\الكلية\تجميعة_المراجعة")

# (key, subject_id_or_None, category, arabic_title, local_path)
ASSETS: list[tuple[str, int | None, str, str, Path]] = [
    (
        "finals/schedule/exam_schedule_jan_2027.pdf",
        None,
        "schedule",
        "جدول امتحانات رياضيات — يناير 2027",
        Path(r"C:\Users\medoo\Downloads\جدول_امتحانات_رياضيات_يناير_2027.pdf"),
    ),
    # 1. إدارة المعرفة (sub_1)
    (
        "finals/sub_1/zatouna.pdf",
        1,
        "zatouna",
        "زتونة د. عزام — إدارة المعرفة",
        BASE_DIR / "08_إدارة_المعرفة" / "زتونة_د_عزام_إدارة_المعرفة.pdf",
    ),
    (
        "finals/sub_1/assignments.pdf",
        1,
        "sheet",
        "تكليفات إدارة المعرفة الأربعة (د. عزام)",
        BASE_DIR / "08_إدارة_المعرفة" / "تكليفات_إدارة_المعرفة_الأربعة_د_عزام.pdf",
    ),
    # 2. استاتيكا 2 (sub_2)
    (
        "finals/sub_2/zatouna.pdf",
        2,
        "zatouna",
        "زتونة د. آية والامتحان — استاتيكا 2",
        BASE_DIR / "04_استاتيكا_2" / "زتونة_د_آية_والامتحان.pdf",
    ),
    (
        "finals/sub_2/platform_exam.pdf",
        2,
        "exam",
        "امتحان المنصة — استاتيكا 2 (10/10 بالخطوات)",
        BASE_DIR / "04_استاتيكا_2" / "امتحان_المنصة_استاتيكا_2.pdf",
    ),
    (
        "finals/sub_2/sheet_solved.pdf",
        2,
        "sheet",
        "شيت استاتيكا 2 بالحل هاند ميد (167 سؤال)",
        BASE_DIR / "04_استاتيكا_2" / "شيت_استاتيكا_2_بالحل_هاند_ميد.pdf",
    ),
    # 3. تدريس مصغر 1 (sub_3)
    (
        "finals/sub_3/zatouna.pdf",
        3,
        "zatouna",
        "الاسطمبة الذهبية وزتونة د. عبدالرحمن",
        BASE_DIR / "09_تدريس_مصغر_1" / "الاسطمبة_الذهبية_وزتونة_د_عبدالرحمن.pdf",
    ),
    (
        "finals/sub_3/platform_exam.pdf",
        3,
        "exam",
        "امتحان المنصة — تدريس مصغر 1 (10/10)",
        BASE_DIR / "09_تدريس_مصغر_1" / "امتحان_المنصة_تدريس_مصغر_1.pdf",
    ),
    # 4. التعليم وريادة الأعمال (sub_4)
    (
        "finals/sub_4/zatouna.pdf",
        4,
        "zatouna",
        "زتونة التعليم وريادة الأعمال والامتحان",
        BASE_DIR / "07_التعليم_وريادة_الأعمال" / "زتونة_التعليم_وريادة_الأعمال_والامتحان.pdf",
    ),
    (
        "finals/sub_4/platform_exam.pdf",
        4,
        "exam",
        "امتحان المنصة — التعليم وريادة الأعمال (د. وليد 15/15)",
        BASE_DIR / "07_التعليم_وريادة_الأعمال" / "امتحان_المنصة_التعليم_وريادة_الأعمال_د_وليد.pdf",
    ),
    (
        "finals/sub_4/task_waleed_instapag.pdf",
        4,
        "sheet",
        "تكليف د. وليد (انستاباج)",
        BASE_DIR / "07_التعليم_وريادة_الأعمال" / "تكليف_د_وليد_انستاباج.pdf",
    ),
    (
        "finals/sub_4/activity_marwa_1.jpg",
        4,
        "sheet",
        "نشاط د. مروة — التربية والتعليم",
        BASE_DIR / "07_التعليم_وريادة_الأعمال" / "تكليف_نشاط_التربية_والتعليم.jpg",
    ),
    (
        "finals/sub_4/activity_marwa_2.jpg",
        4,
        "sheet",
        "نشاط د. مروة — أسباب اختلاف مفهوم التربية",
        BASE_DIR / "07_التعليم_وريادة_الأعمال" / "تكليف_نشاط_أسباب_اختلاف_مفهوم_التربية.jpg",
    ),
    # 5. تكنولوجيا التعليم (sub_5)
    (
        "finals/sub_5/zatouna.pdf",
        5,
        "zatouna",
        "زتونة تكنولوجيا التعليم والامتحان",
        BASE_DIR / "11_تكنولوجيا_التعليم" / "زتونة_تكنولوجيا_التعليم_والامتحان.pdf",
    ),
    (
        "finals/sub_5/midterm_exam.pdf",
        5,
        "exam",
        "امتحان ميد تكنولوجيا التعليم والتحول الرقمي (10/10)",
        BASE_DIR / "11_تكنولوجيا_التعليم" / "امتحان_ميد_تكنولوجيا_التعليم_والتحول_الرقمي.pdf",
    ),
    # 6. ديناميكا 2 (sub_6)
    (
        "finals/sub_6/zatouna.pdf",
        6,
        "zatouna",
        "زتونة د. مروة والامتحان — ديناميكا 2",
        BASE_DIR / "05_ديناميكا_2" / "زتونة_د_مروة_والامتحان.pdf",
    ),
    (
        "finals/sub_6/sheet_ch1_ch2.pdf",
        6,
        "sheet",
        "شيت مسائل الديناميكا — الفصلان 1 و 2 (14 مسألة محلولة)",
        BASE_DIR / "05_ديناميكا_2" / "شيت_مسائل_الديناميكا_الفصلان_الأول_والثاني.pdf",
    ),
    # 7. فلسفة وتاريخ الرياضيات (sub_7)
    (
        "finals/sub_7/zatouna.pdf",
        7,
        "zatouna",
        "زتونة د. طه والامتحان — فلسفة وتاريخ الرياضيات",
        BASE_DIR / "10_فلسفة_وتاريخ_الرياضيات" / "زتونة_د_طه_والامتحان.pdf",
    ),
    (
        "finals/sub_7/platform_exam.pdf",
        7,
        "exam",
        "امتحان المنصة — فلسفة وتاريخ الرياضيات (10/10)",
        BASE_DIR / "10_فلسفة_وتاريخ_الرياضيات" / "امتحان_المنصة_فلسفة_10_من_10.pdf",
    ),
    # 8. كهربية ومغناطيسية (sub_8) — EXCLUDES درجات_ميدترم_الكهربية_20_من_20.pdf!
    (
        "finals/sub_8/zatouna.pdf",
        8,
        "zatouna",
        "زتونة د. حسن والامتحان — كهربية ومغناطيسية",
        BASE_DIR / "06_كهربية_ومغناطيسية" / "زتونة_د_حسن_والامتحان.pdf",
    ),
    (
        "finals/sub_8/platform_exam.pdf",
        8,
        "exam",
        "امتحان المنصة — كهربية ومغناطيسية (10/10)",
        BASE_DIR / "06_كهربية_ومغناطيسية" / "امتحان_المنصة_كهربية_ومغناطيسية.pdf",
    ),
    (
        "finals/sub_8/sheet_solved.pdf",
        8,
        "sheet",
        "حل شيت الكهربية والمغناطيسية (R2033)",
        BASE_DIR / "06_كهربية_ومغناطيسية" / "حل_شيت_الكهربية_والمغناطيسية_R2033.pdf",
    ),
    (
        "finals/sub_8/sheet_direct.pdf",
        8,
        "sheet",
        "شيت الكهربية للنقل المباشر (R2033)",
        BASE_DIR / "06_كهربية_ومغناطيسية" / "شيت_الكهربية_للنقل_المباشر_R2033.pdf",
    ),
    # 9. المعادلات التفاضلية (sub_9)
    (
        "finals/sub_9/zatouna.pdf",
        9,
        "zatouna",
        "زتونة د. حسين والامتحان — المعادلات التفاضلية",
        BASE_DIR / "03_المعادلات_التفاضلية" / "زتونة_د_حسين_والامتحان.pdf",
    ),
    (
        "finals/sub_9/sheet_solved.pdf",
        9,
        "sheet",
        "حل شيت المعادلات التفاضلية (مرتب)",
        BASE_DIR / "03_المعادلات_التفاضلية" / "حل_شيت_معادلات_تفاضلية_مرتب.pdf",
    ),
    (
        "finals/sub_9/board_exercises.pdf",
        9,
        "sheet",
        "تمارين محلولة د. حسين من السبورة",
        BASE_DIR / "03_المعادلات_التفاضلية" / "تمارين_محلولة_د_حسين_من_السبورة.pdf",
    ),
    # 11. الهندسة التفاضلية (sub_11)
    (
        "finals/sub_11/zatouna.pdf",
        11,
        "zatouna",
        "زتونة د. سيد والامتحان — الهندسة التفاضلية",
        BASE_DIR / "02_الهندسة_التفاضلية" / "زتونة_د_سيد_والامتحان.pdf",
    ),
    (
        "finals/sub_11/platform_exam.pdf",
        11,
        "exam",
        "امتحان المنصة — هندسة تفاضلية (10/10)",
        BASE_DIR / "02_الهندسة_التفاضلية" / "امتحان_المنصة_هندسة_تفاضلية_10_من_10.pdf",
    ),
    (
        "finals/sub_11/sheet_solved.pdf",
        11,
        "sheet",
        "حل شيت الهندسة التفاضلية",
        BASE_DIR / "02_الهندسة_التفاضلية" / "حل_شيت_الهندسة_التفاضلية.pdf",
    ),
    (
        "finals/sub_11/oct24_quiz.pdf",
        11,
        "exam",
        "اختبار 24 أكتوبر — هندسة تفاضلية",
        BASE_DIR / "02_الهندسة_التفاضلية" / "اختبار_24_اكتوبر.pdf",
    ),
    (
        "finals/sub_11/master_guide.pdf",
        11,
        "guide",
        "دليل تقفيل الهندسة التفاضلية (د. سيد)",
        BASE_DIR / "02_الهندسة_التفاضلية" / "دليل_تقفيل_الهندسة_التفاضلية_د_سيد.pdf",
    ),
]


def main() -> None:
    manifest: list[dict[str, Any]] = []
    for key, subject_id, category, title, local_path in ASSETS:
        if not local_path.exists():
            raise FileNotFoundError(f"Missing local file: {local_path}")
        data = local_path.read_bytes()
        mime, _ = mimetypes.guess_type(local_path.name)
        content_type = mime or "application/octet-stream"

        upload_url = f"{SUPABASE_URL}/storage/v1/object/{BUCKET}/{key}"
        req = urllib.request.Request(
            upload_url,
            data=data,
            method="POST",
            headers={
                "Authorization": f"Bearer {SERVICE_KEY}",
                "apikey": SERVICE_KEY,
                "Content-Type": content_type,
                "x-upsert": "true",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                if resp.status not in (200, 201):
                    raise RuntimeError(f"Upload failed for {key}: {resp.status}")
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")
            raise RuntimeError(f"Upload failed for {key}: {exc.code} {body}") from exc

        public_url = f"{SUPABASE_URL}/storage/v1/object/public/{BUCKET}/{key}"
        head_req = urllib.request.Request(public_url, method="HEAD")
        with urllib.request.urlopen(head_req, timeout=30) as head_resp:
            if head_resp.status != 200:
                raise RuntimeError(f"Public verify failed for {public_url}: {head_resp.status}")

        manifest.append(
            {
                "key": key,
                "subjectId": subject_id,
                "category": category,
                "title": title,
                "url": public_url,
                "sizeBytes": len(data),
                "contentType": content_type,
            }
        )
        print(f"OK [{len(data):>8} B] {key}")

    out_path = ROOT / "docs" / "finals_assets_manifest.json"
    out_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nUploaded & verified {len(manifest)} files -> {out_path}")


if __name__ == "__main__":
    main()
