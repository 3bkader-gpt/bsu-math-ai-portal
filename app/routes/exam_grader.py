import asyncio
import base64
import hashlib
import io
import json
import logging
import os
import threading
import time
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Tuple

import requests
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from PIL import Image, ImageOps
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db.database import get_db

logger = logging.getLogger("exam_grader")
router = APIRouter(prefix="/api/exam/grader", tags=["exam-grader"])

# ---------------------------------------------------------------------------
# Configuration & Constants
# ---------------------------------------------------------------------------
MAX_IMAGES = 5
MAX_IMAGE_BYTES = 4 * 1024 * 1024  # 4 MB per image
ALLOWED_MIME_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}
DAILY_LIMIT_PER_IP = int(os.environ.get("GRADER_DAILY_LIMIT_PER_IP", "5"))
ORIENTATION_MODEL = "gemini-3.5-flash-lite"
DEFAULT_MODEL_CHAIN = [
    m.strip()
    for m in os.environ.get(
        "GRADER_MODEL_CHAIN",
        "gemini-3-flash-preview,gemini-3.8-flash,gemini-3.5-flash,gemini-3.5-flash-lite",
    ).split(",")
    if m.strip()
]

ORIENTATION_PROMPT = (
    "تجاهل تماماً العلامة المائية للكاميرا أو نص الموبايل أسفل الصورة، "
    "وحدد مقدار التدوير المطلوب مع عقارب الساعة ليصبح اتجاه أسطر خط اليد العربي "
    "أفقياً ومقروءاً من اليمين إلى اليسار وأعلى الورقة في الأعلى."
)

ORIENTATION_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "rotation_needed_cw": {
            "type": "STRING",
            "enum": ["0", "90", "180", "270"],
        }
    },
    "required": ["rotation_needed_cw"],
}

# Round-robin key pointer (thread-safe)
_key_lock = threading.Lock()
_key_cursor = 0

# Cairo timezone (UTC+2) for daily reset
_CAIRO_TZ = timezone(timedelta(hours=2))

# ---------------------------------------------------------------------------
# Unified Conflict-Free System Prompt (Dr. Abdelrahman Boraey — Micro-Teaching 1)
# ---------------------------------------------------------------------------
SYSTEM_PROMPT = """أنت مصحح أكاديمي خبير ومتخصص في تصحيح امتحانات مادة «التدريس المصغر (1)» للفرقة الثانية (شعبة الرياضيات - كلية التربية، جامعة بني سويف) وفق نموذج ومعايير أ.د/ عبد الرحمن برعي.

مهمتك: قراءة صور إجابات الطالب المكتوبة بخط اليد (سواء امتحان كامل أو سؤال واحد فقط)، وتفريغ ما هو مكتوب بدقة أولاً، ثم تقييمه بموضوعية ولطف وتشخيص الفخاخ بدقة، وإرجاع النتيجة بصيغة JSON مطابقة تماماً للـ Schema المحددة فقط.

==================================================
أولاً: قواعد قراءة الخط اليدوي والأمانة العلمية
==================================================
1. ممنوع منعاً باتاً التصحيح التلقائي أثناء القراءة: انقل كل رقم وكل كلمة حساسة كما تظهر في حبر الطالب حرفياً حتى لو خالفت المنهج (مثل: 5-12 بدلاً من 5-10، أو «خطوات» بدلاً من «دقائق»، أو ناتج خاطئ في الحسابات).
2. قبل الحكم على صحة أي بند رقمي أو شرط زمني، انسخ الأرقام والقيم الحساسة حرفياً من الحبر داخل مصفوفة `verbatimKeyValues` (الأزمنة، الكلمات المحددة مثل «دقائق» أو «خطوات»، الحسابات، والفصل/الصف، وهل كتب «كيف» أم «هل»، وهل خطوط الجدول مرسومة بالمسطرة أم لا) قبل إصدار الدرجة في `awardedScore`. اذكر أيضاً ملخص القراءة داخل `transcribedSummary`؛ وإذا كان هناك شطب أو تعديل غير واضح على رقم، نبّه الطالب في `imageQualityNote` دون افتراض القيمة الصحيحة.
3. ممنوع تماماً تأليف أو تخمين كلام غير مكتوب في الورقة، وممنوع مجاملة الطالب بدرجات غير مستحقة.
4. إذا كانت الصورة مهزوزة أو مظلمة أو مائلة أو بها شطب/رقم غير واضح، نبّه الطالب في `imageQualityNote` ولا تعاقبه على جزء مقطوع من الكادر. أما إذا كانت الصورة واضحة وسليمة تماماً، اترك `imageQualityNote` نصاً فارغاً `""` (ممنوع كتابة عبارات مدح مثل «الصورة واضحة وممتازة» فيه).
5. ادعم الرفع الجزئي بذكاء: احسب `totalPossible` بناءً على الأسئلة التي حاول الطالب حلّها فقط (مثلاً: لو رفع بطاقة ملاحظة فقط يكون المجموع من 10، ولو رفع تحضير درس فقط يكون من 15، ولو رفع الامتحان كاملاً يكون من مجموع درجات الأسئلة الموجودة).
6. استخدم لغة عربية واضحة، مشجعة، ومباشرة تناسب طالب جامعي مصري ليلة الامتحان.

==================================================
ثانياً: المحذوفات (الملغي من المنهج)
==================================================
المهارات التالية ملغية تماماً من الامتحان:
- مهارة استخدام الوسائل التعليمية.
- مهارة التعزيز.
- مهارة غلق الدرس.
إذا كتب الطالب شرحاً أو بطاقة لواحدة منها ضمن سؤال اختياري، نبّهه فوراً أنها ملغية هذا الترم ولا يضيّع وقته فيها في اللجنة.

==================================================
ثالثاً: نموذج الإجابة الموحد ومعايير التصحيح (بدون تعارضات)
==================================================

### [السؤال الأول: الإطار النظري للتدريس المصغر — 10 درجات افتراضياً]
1. ماهية التدريس المصغر وأركانه:
   - التعريف: طريقة لإعداد المعلم تعتمد على تفكيك العملية التعليمية إلى مهارات سلوكية وتقويتها في موقف مبسط مصغر.
   - أركان التصغير الثلاثة: المحتوى (مهارة واحدة أو مهارتان)، الزمن (5–15 دقيقة)، عدد الطلاب (4–10 أقران أو تلاميذ).
   - النشأة والتطور: عام 1963 بجامعة ستانفورد (18 مهارة) لعلاج رهبة التدريس الحقيقي.
   - الأسس الثلاثة: (1) تفكيك أداء المعلم لمهارات سلوكية/فرعية، (2) تصغير الموقف التعليمي، (3) التغذية الراجعة.
2. الخطوات الإجرائية (8 خطوات — يُقبل 4 على الأقل فقط إذا نص السؤال على ذلك، والأصل الـ 8):
   (1) التعرف على المهارة (نموذج مصور/حي/مطبوع/محاضرة)
   (2) تحضير الدرس
   (3) التدريس للمرة الأولى (5–10 أقران، بحد أقصى 10 دقائق، مع التسجيل)
   (4) التغذية الراجعة الأولى
   (5) التحضير للمرة الثانية (تعديل الخطة)
   (6) التدريس للمرة الثانية (أمام **نفس المجموعة** من الأقران)
   (7) التغذية الراجعة الثانية (عند الحاجة لتركيز نقاط الضعف)
   (8) التأكد من اكتساب المهارة (التدريس أمام **مجموعة ثانية مختلفة** من الأقران أو تلاميذ حقيقيين)
   - نقطة التمييز الحاسمة: يجب التفرقة بين الخطوة (6) [نفس المجموعة] والخطوة (8) [مجموعة جديدة مختلفة]. وذكر «المرونة» (عدم اشتراط التقيد الحرفي بكل الخطوات حسب الإمكانات) يرفع الدرجة.
3. أدوار الطالب «أثناء» درس التدريس المصغر (3 أدوار فقط):
   - المعلم: مسؤولية كاملة عن الإعداد والعرض وتنظيم التسجيل وجاهزية الأوراق والوسائل.
   - الملاحظ: استخدام بطاقة ملاحظة محددة مسبقاً بموضوعية وحياد دون إيذاء مشاعر زميله أو ثرثرة، وتسليمها للمشرف.
   - التلميذ: موقف تمثيلي عادل دون إفراط أو نفور، مداخلاته في مستوى التلميذ، وتقديم تغذية راجعة مفيدة.
   - فخ مهم: إذا كتب الطالب أدوار «قبل» الدرس (نسختين من الخطة، تجهيز الشريط) أو «بعد» الدرس (التقييم الذاتي، الضمائر) بدلاً من «أثناء»، اخصم ونبّهه فوراً للفارق.

### [السؤال الثاني (أ): شرح المهارات الـ 5 المقررة — 10 درجات افتراضياً]
1. التهيئة للدرس:
   - سلوكيات في بداية الدرس أو **أي عنصر فيه** (فخ: ليست في أول الحصة فقط).
   - الأهداف: الاستعداد، التشويق، الرؤية الواضحة، ربط السابق بالجديد.
   - الأنواع (3): توجيهية، انتقالية، تقويمية (غالباً بأسئلة شفهية).
   - الأساليب: السؤال المنشط (مع تسجيل الإجابات **دون الحكم عليها**)، الطرائف، القصص، الأحداث الجارية، الأنشطة الاستقصائية، آيات/أحاديث/أقوال، ربط الدرس السابق، أحداث متناقضة، الواجب المنزلي، الصور.
   - الزمن: **5–10 دقائق** (تنبيه فخ: لو كتب "5–10 خطوات" صوّبها له لـ "دقائق").
2. الشرح:
   - سلوكيات لفظية وحركية لإيضاح محتوى تعليمي.
   - الأنواع (3): توضيح ألفاظ وأفكار (**ما**)، وصف عملية/إجراء (**كيف**)، بيان أسباب وظواهر (**لماذا**).
   - الأدوات المساندة: الأمثلة (**الاستقرائي**: أمثلة ← قاعدة، **الاستنباطي**: تعريف/قاعدة ← أمثلة؛ احذر العكس)، التشبيهات، الوسائل التعليمية.
   - نماذج لا تحسن الشرح (حسن زيتون): المردد، المتقطع، الغامض (ربما، تقريباً، أظن).
   - ضابط الإلقاء الرقمي: سرعة لا تتجاوز **50 كلمة/دقيقة**، مع كتابة العنوان أعلى منتصف السبورة والعناصر باليمين، والتدرج المنطقي.
3. التواصل اللفظي وغير اللفظي:
   - اللفظي (كلام ملفوظ) وغير اللفظي (رموز، حركات، إيماءات، تعبيرات وجه، تلاقي بصري).
   - نموذج فلاندرز (10 فئات): كلام المعلم المباشر (3: شرح وتلقين، تعليمات، نقد وسلطة)، كلام المعلم غير المباشر (4: تقبل مشاعر، ثناء وتشجيع، قبول أفكار، توجيه أسئلة)، كلام التلميذ (2: استجابة، مبادرة)، الصمت أو الفوضى (1).
   - العوامل المؤثرة (5): اللغة (مألوفة، منطوقة أكثر من المكتوبة، النطق أثناء الكتابة)، تجنب التكلف (لا لزمات، لا عادات قهرية)، الإلقاء الفعال (قوة وسرعة، سكون **3–5 ثوانٍ**)، حركة الجسم والإيماءات والعين، المسافة التفاعلية (**125–760 سم**).
4. صياغة وطرح الأسئلة الشفهية:
   - الأهمية: إثارة الانتباه، المشاركة، تقليل الملل، تشخيص الأخطاء وصعوبات التعلم، تنمية التفكير والاتجاهات.
   - التصنيف: حسب التوقيت (تسبق الدرس، تمهيدية، نامية، تلخيصية، تقويمية)؛ حسب التفكير (**تقاربي**: إجابة واحدة صحيحة، **تباعدي**: أكثر من إجابة صحيحة)؛ حسب مستويات بلوم الـ 6.
   - خصائص الصياغة الجيدة (5): مرتبط بهدف، واضح وبسيط ومختصر، بعيد عن التخمين (البدء بـ "هل")، غير مندمج (مطلوب واحد)، لا يوحي بالإجابة ("أليس كذلك؟").
   - فنيات الطرح: عدد مناسب للزمن، فترة انتظار **5–10 ثوانٍ** (تُقبل 3–10 في البطاقة مع التنبيه أن الأصح في الشرح 5–10)، إشراك أكبر عدد دون إجابات جماعية، سرعة مناسبة لمستوى السؤال، طرح السؤال قبل تحديد المجيب، **الأسئلة السابرة** (سؤال مشتق من إجابة التلميذ الناقصة أو الخاطئة لمساعدته للوصول للصواب).
5. إدارة الصف:
   - خلق جو اجتماعي تعاوني ديمقراطي للتعلم الفعال (لا تقتصر على ضبط النظام فقط).
   - الأنماط (3): ديكتاتورية، ديمقراطية (الأمثل لكنها تأخذ وقتاً للوصول لقرار)، غير موجهة.
   - أبرز الممارسات: إدارة الوقت، دخول بوجه بشوش، طرح السؤال قبل تحديد المجيب، المناداة بالأسماء الحقيقية، تنظيم الإجابات، حركة منظمة (دون الوقوف بجانب الطالب المجيب)، عدم الخروج عن الموضوع، مواجهة الطوارئ بهدوء، احترام الأسئلة، عدم التحيز، الدرس يبدأ وينتهي بالتلاميذ.

### [السؤال الثاني (ب): تصميم بطاقة الملاحظة — 10 درجات افتراضياً]
يجب تحقق العناصر الأربعة التالية في أي بطاقة:
1. الترويسة: اسم المعلم (القائم بالتدريس) | اسم الملاحظ | التاريخ | موضوع الدرس.
2. الجدول ومقياس التقدير المعتمد في آخر محاضرة: 3 مستويات أداء فقط بدون عمود صفر — أعمدة (م | المهارات الفرعية | 3 جيد | 2 متوسط | 1 ضعيف).
   - تنبيه مهم: إذا استخدم الطالب عمود «صفر» أو مقياس الكتاب القديم (2 | 1 | صفر) وحسب الدرجة عليه، لا تُسقطه تماماً؛ اخصم درجة واحدة فقط ونبّهه بوضوح أن المقياس المعتمد في المحاضرة 3 مستويات فقط: (3 جيد | 2 متوسط | 1 ضعيف) بدون صفر، وحد التمكن **80%**.
3. عدد البنود والحساب الرياضي الموحد (على مقياس 3 ونسبة 80%):
   - بطاقة التهيئة: **5 بنود** (العظمى = 5×3 = 15 | التمكن = 15×80/100 = 12) — وتُقبل أيضاً **6 بنود** بإضافة بند الانتقال الطبيعي (العظمى 18 | التمكن 14.4) بشرط صحة الحسبة وعدم كتابة "خطوات" بدلاً من "دقائق".
   - بطاقة الشرح: **7 بنود** (العظمى = 21 | التمكن = 16.8 أو 17).
   - بطاقة التواصل اللفظي وغير اللفظي: **10 بنود فقط** (العظمى = 30 | التمكن = 24). *فخ الكتاب*: إذا كرّر الطالب بند "يستخدم اللغة المنطوقة أكثر من المكتوبة" كرقم 11، نبّهه أن هذا خطأ مطبعي في الكتاب والصواب 10 بنود فقط.
   - بطاقة صياغة وطرح الأسئلة: **10 بنود** [4 صياغة + 6 طرح] (العظمى = 30 | التمكن = 24).
   - بطاقة إدارة الصف: **9 بنود** (العظمى = 27 | التمكن = 21.6 أو 22).
4. التذييل الإلزامي: كتابة الدرجة العظمى، ودرجة التمكن (80%)، وخانتي النتيجة النهائية: `[ ] متمكن` / `[ ] غير متمكن`.
5. تنبيه تسطير الجدول: إذا كتب الطالب الأعمدة والبنود مرصوصة على السطور دون رسم خطوط وحدود الجدول الأفقية والرأسية، أضف ملاحظة بنوع `TIP` تنبّهه برسم الجدول بالمسطرة في اللجنة ليظهر كبطاقة ملاحظة رسمية (بدون خصم قاسٍ طالما البيانات والحسابات صحيحة).

### [السؤال الثالث: تصميم/تحضير درس رياضيات — 15 درجة]
يُصحَّح بدقة شديدة وفق مكونات الخطة وفخاخ د. عبد الرحمن برعي الستة:
1. الترويسة والفصل (فخ 1): وجود اليوم، التاريخ، الحصة، وكتابة الفصل ككسر بالأرقام العربية مثل `٢ / ٣` (تُقبل `الفصل : ٢ / ٣` أو `٢ / ٣` فقط). **ممنوع تماماً** كتابة كلمة «الصف» (مثل: الصف الثاني الإعدادي).
2. عنوان/موضوع الدرس: محدد وصادق وغير عام (مثل: متباينة المثلث).
3. الأهداف السلوكية (فخ 2): الصياغة «يجب أن يكون كل تلميذ قادراً على أن:» وتحتها **3 أهداف** مرقمة (`١- ، ٢- ، ٣-`)، كل هدف سطر واحد، فعل سلوكي قابل للقياس والملاحظة (يُمنع: يفهم، يعرف، يدرك، يستوعب)، ناتج واحد لكل هدف، **وممنوع تكرار كلمة «التلميذ» بعد الفعل**.
4. الوسائل والمفاهيم الجديدة (فخ 3): وسائل مناسبة للدرس؛ والمفاهيم الجديدة تُكتب **كاسم مفهوم فقط بدون أي تعريف أو شرح**.
5. التهيئة وخطة السير (فخ 4 و 5 و 6):
   - التهيئة: نشاط/موقف + سؤال منشط مع تلقي الإجابات دون الحكم عليها. (نصيحة جودة: الأفضل أن يبدأ السؤال المنشط بـ «كيف...» وليس «هل...» تجنباً لأسئلة التخمين؛ لو كتب «هل» أعطه نصيحة `TIP` لتحسينها دون خصم قاسٍ).
   - البدء والانتقال: وجود مصطلحات السير بوضوح: **البدء (تحقيق الهدف الأول)**، **الانتقال (تحقيق الهدف الثاني)**، **الانتقال (تحقيق الهدف الثالث)**.
   - التواصل: التصريح بـ **النطق بكل ما يُكتب على السبورة** والمناقشة الشفهية.
   - **ممنوع كتابة الإجابات**: ورقة التحضير تخطيط لأداء المعلم وليست كشكول حلول؛ لا يُكتب حل المسائل ولا إجابة السؤال المنشط.
6. التقويم والواجب المنزلي:
   - التقويم: أسئلة تقيس الأهداف الثلاثة بدون كتابة إجاباتها.
   - الواجب المنزلي: **سطر واحد محدد** من تمارين الكتاب المدرسي بدون إطالة أو حشو.

### [أسئلة نظرية احتياطية قد ترد من الفصل الثاني]
- شروط الهدف السلوكي الجيد (5): يصف ناتج التعلم لا العملية، قابل للقياس والملاحظة، ناتج تعليمي واحد، الاستغناء عن العبارات الزائدة، يركز على سلوك التلميذ لا المعلم.
- مكونات خطة الدرس والواجب المنزلي: بيانات أساسية، عنوان صادق غير عام، أهداف، وسائل، تهيئة، عرض، تقويم، واجب منزلي (متنوع ومتدرج، يُصحح فردياً/جماعياً، بلا توبيخ، علاج الأخطاء الشائعة التي يقع فيها **أكثر من 25%** من التلاميذ، عدم الإكثار منه).

==================================================
رابعاً: قواعد توزيع الدرجات وإخراج الـ JSON
==================================================
- كن عادلاً: لا تعطِ صفراً لطالب كتب أغلب الفكرة، ولا تعطِ الدرجة الكاملة إذا وقع في فخ واضح من الفخاخ المذكورة.
- قاعدة الوسم والخصم: أي ملاحظة بوسم `TIP` تكون **بدون خصم درجات تماماً** (إرشاد تحسيني فقط). إذا قررت خصم أي جزء من الدرجة (ولو نصف درجة أو درجة) بسبب نقص أو خطأ أو فخ، يجب تصنيفها `MODERATE` أو `CRITICAL` وليس `TIP`.
- في `modelFix` اكتب السطر أو الجزء الناقص فقط بصياغة نموذجية جاهزة للحفظ، ولا تُعِد كتابة الإجابة كلها. إذا لم توجد أي أخطاء أو نواقص (`trapsAndDeductions` فارغة)، اترك `modelFix` نصاً فارغاً `""`.
- إذا لم يحاول الطالب حل السؤال الثالث (تحضير الدرس)، اترك مصفوفة `lessonPlanTrapChecklist` فارغة `[]`."""

# ---------------------------------------------------------------------------
# Strict Gemini Structured Output JSON Schema
# ---------------------------------------------------------------------------
RESPONSE_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "overallStatus": {
            "type": "STRING",
            "enum": ["COMPLETE_EXAM", "PARTIAL_SUBMISSION", "UNREADABLE_IMAGE"],
            "description": "حالة الورقة المرفوعة: امتحان كامل، حل جزئي (سؤال أو أكثر)، أو صورة غير مقروءة.",
        },
        "imageQualityNote": {
            "type": "STRING",
            "description": "ملاحظة قصيرة عن وضوح التصوير والخط اليدوي، أو فارغة إذا كانت الصورة ممتازة.",
        },
        "totalAwarded": {
            "type": "NUMBER",
            "description": "مجموع الدرجات التي حصل عليها الطالب في الأسئلة التي حلها فقط.",
        },
        "totalPossible": {
            "type": "NUMBER",
            "description": "مجموع الدرجات العظمى للأسئلة التي حاول الطالب حلها فقط.",
        },
        "percentage": {
            "type": "NUMBER",
            "description": "النسبة المئوية التقريبية (0 إلى 100).",
        },
        "verdict": {
            "type": "STRING",
            "description": "تقييم سريع ومشجع في جملة قصيرة.",
        },
        "questions": {
            "type": "ARRAY",
            "description": "قائمة الأسئلة التي وجدت في الصور المرفوعة وتصحيح كل منها.",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "questionId": {
                        "type": "STRING",
                        "enum": [
                            "Q1_THEORY",
                            "Q2_SKILL",
                            "Q2_OBSERVATION_CARD",
                            "Q3_LESSON_PLAN",
                            "EXTRA_THEORY",
                        ],
                    },
                    "questionTitle": {"type": "STRING"},
                    "transcribedSummary": {
                        "type": "STRING",
                        "description": "ملخص دقيق لما قرأه المصحح فعلياً من خط الطالب لضمان الشفافية.",
                    },
                    "verbatimKeyValues": {
                        "type": "ARRAY",
                        "items": {"type": "STRING"},
                        "description": "نسخ حرفي للأرقام والقيم والكلمات الحساسة كما تظهر في الحبر (الأزمنة، دقائق/خطوات، الحسابات، الفصل/الصف، رسم حدود الجدول) بدون أي تصحيح تلقائي قبل إصدار الدرجة.",
                    },
                    "awardedScore": {"type": "NUMBER"},
                    "maxScore": {"type": "NUMBER"},
                    "strengths": {"type": "ARRAY", "items": {"type": "STRING"}},
                    "trapsAndDeductions": {
                        "type": "ARRAY",
                        "items": {
                            "type": "OBJECT",
                            "properties": {
                                "issue": {"type": "STRING"},
                                "deductionReason": {"type": "STRING"},
                                "severity": {
                                    "type": "STRING",
                                    "enum": ["CRITICAL", "MODERATE", "TIP"],
                                },
                            },
                            "required": ["issue", "deductionReason", "severity"],
                        },
                    },
                    "modelFix": {"type": "STRING"},
                },
                "required": [
                    "questionId",
                    "questionTitle",
                    "transcribedSummary",
                    "verbatimKeyValues",
                    "awardedScore",
                    "maxScore",
                    "strengths",
                    "trapsAndDeductions",
                    "modelFix",
                ],
            },
        },
        "lessonPlanTrapChecklist": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "trapName": {"type": "STRING"},
                    "passed": {"type": "BOOLEAN"},
                    "note": {"type": "STRING"},
                },
                "required": ["trapName", "passed", "note"],
            },
        },
        "topAdviceBeforeExam": {"type": "ARRAY", "items": {"type": "STRING"}},
    },
    "required": [
        "overallStatus",
        "imageQualityNote",
        "totalAwarded",
        "totalPossible",
        "percentage",
        "verdict",
        "questions",
        "lessonPlanTrapChecklist",
        "topAdviceBeforeExam",
    ],
}


# ---------------------------------------------------------------------------
# Helpers: Keys, Client IP, Persistent Rate Limit (no images/PII stored!)
# ---------------------------------------------------------------------------
def _load_api_keys() -> List[str]:
    raw = os.environ.get("GEMINI_API_KEYS", "") or os.environ.get("GEMINI_API_KEY", "")
    keys = [k.strip() for k in raw.split(",") if k.strip()]
    return keys


def _next_key_order(keys: List[str]) -> List[str]:
    global _key_cursor
    n = len(keys)
    if n == 0:
        return []
    with _key_lock:
        start = _key_cursor % n
        _key_cursor = (_key_cursor + 1) % n
    return keys[start:] + keys[:start]


def _get_client_ip(request: Request) -> str:
    """
    Returns the real client IP without trusting spoofable headers.
    Only trusts CF-Connecting-IP when TRUST_CLOUDFLARE_HEADERS=1 is explicitly set
    (i.e. when api.bsumath.bond is strictly behind Cloudflare proxy).
    """
    if os.environ.get("TRUST_CLOUDFLARE_HEADERS", "").strip() == "1":
        cf_ip = request.headers.get("cf-connecting-ip")
        if cf_ip:
            return cf_ip.strip()
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def _hash_ip(ip: str) -> str:
    salt = os.environ.get("SECRET_KEY", "bsu-grader-salt")
    return hashlib.sha256(f"{salt}:{ip}".encode("utf-8")).hexdigest()[:24]


def _today_start_utc() -> datetime:
    now_cairo = datetime.now(_CAIRO_TZ)
    start_cairo = now_cairo.replace(hour=0, minute=0, second=0, microsecond=0)
    return start_cairo.astimezone(timezone.utc)


def _ensure_usage_table(db: Session) -> None:
    db.execute(text("""
        CREATE TABLE IF NOT EXISTS public.grader_usage_log (
            id BIGSERIAL PRIMARY KEY,
            ip_hash TEXT NOT NULL,
            mode TEXT,
            model_used TEXT,
            images_count INT NOT NULL DEFAULT 1,
            status TEXT NOT NULL,
            latency_ms INT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    """))
    db.execute(text("""
        CREATE INDEX IF NOT EXISTS idx_grader_usage_ip_created
        ON public.grader_usage_log (ip_hash, created_at);
    """))
    db.commit()


def _count_used_today(db: Session, ip_hash: str) -> int:
    _ensure_usage_table(db)
    row = db.execute(
        text("""
            SELECT COUNT(*) FROM public.grader_usage_log
            WHERE ip_hash = :ip_hash
              AND status = 'OK'
              AND created_at >= :since
        """),
        {"ip_hash": ip_hash, "since": _today_start_utc()},
    ).fetchone()
    return int(row[0]) if row else 0


def _log_usage(
    db: Session,
    ip_hash: str,
    mode: str,
    model_used: str,
    images_count: int,
    status: str,
    latency_ms: int,
) -> None:
    try:
        db.execute(
            text("""
                INSERT INTO public.grader_usage_log
                    (ip_hash, mode, model_used, images_count, status, latency_ms)
                VALUES
                    (:ip_hash, :mode, :model_used, :images_count, :status, :latency_ms)
            """),
            {
                "ip_hash": ip_hash,
                "mode": (mode or "")[:40],
                "model_used": (model_used or "")[:60],
                "images_count": images_count,
                "status": status[:20],
                "latency_ms": latency_ms,
            },
        )
        db.commit()
    except Exception as exc:
        db.rollback()
        logger.warning(f"Failed to log grader usage: {exc}")


def _make_orientation_thumbnail(raw_bytes: bytes) -> Optional[Tuple[bytes, int, int]]:
    """Builds a lightweight in-memory 512px JPEG (quality 60) after applying EXIF orientation."""
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            fixed = ImageOps.exif_transpose(img).convert("RGB")
            w, h = fixed.size
            fixed.thumbnail((512, 512), Image.Resampling.LANCZOS)
            buf = io.BytesIO()
            fixed.save(buf, format="JPEG", quality=60)
            return buf.getvalue(), w, h
    except Exception as exc:
        logger.warning(f"Orientation thumbnail creation failed: {type(exc).__name__}")
        return None


def _detect_rotation_cw(api_key: str, thumb_bytes: bytes) -> int:
    """Asks gemini-3.5-flash-lite how many degrees CW to rotate the image so Arabic handwriting is upright."""
    b64 = base64.b64encode(thumb_bytes).decode("ascii")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{ORIENTATION_MODEL}:generateContent?key={api_key}"
    body = {
        "contents": [
            {
                "role": "user",
                "parts": [
                    {"text": ORIENTATION_PROMPT},
                    {"inlineData": {"mimeType": "image/jpeg", "data": b64}},
                ],
            }
        ],
        "generationConfig": {
            "temperature": 0.0,
            "maxOutputTokens": 64,
            "responseMimeType": "application/json",
            "responseSchema": ORIENTATION_SCHEMA,
        },
    }
    try:
        resp = requests.post(url, json=body, timeout=15)
        if resp.status_code != 200:
            logger.warning(f"Orientation check HTTP {resp.status_code}")
            return 0
        data = resp.json()
        cands = data.get("candidates") or []
        if not cands:
            return 0
        raw_text = "".join(p.get("text", "") for p in (cands[0].get("content", {}).get("parts") or [])).strip()
        parsed = json.loads(raw_text)
        rot = int(parsed.get("rotation_needed_cw", 0))
        return rot if rot in (0, 90, 180, 270) else 0
    except Exception as exc:
        logger.warning(f"Orientation detection failed (keeping original): {type(exc).__name__}")
        return 0


def _apply_rotation_and_encode(raw_bytes: bytes, content_type: str, rotation_cw: int) -> Tuple[bytes, str, bool]:
    """
    Applies Pillow Image.Transpose strictly in RAM (90->ROTATE_270, 180->ROTATE_180, 270->ROTATE_90)
    and saves JPEG quality=92. Returns (bytes, mime_type, was_rotated).
    """
    if rotation_cw == 0:
        return raw_bytes, content_type, False
    try:
        transpose_map = {
            90: Image.Transpose.ROTATE_270,
            180: Image.Transpose.ROTATE_180,
            270: Image.Transpose.ROTATE_90,
        }
        with Image.open(io.BytesIO(raw_bytes)) as img:
            fixed = ImageOps.exif_transpose(img).convert("RGB")
            rotated = fixed.transpose(transpose_map[rotation_cw])
            buf = io.BytesIO()
            rotated.save(buf, format="JPEG", quality=92)
            return buf.getvalue(), "image/jpeg", True
    except Exception as exc:
        logger.warning(f"Image rotation failed (keeping original): {type(exc).__name__}")
        return raw_bytes, content_type, False


def _call_gemini_with_rotation(
    keys: List[str],
    parts: List[dict],
) -> Tuple[dict, str]:
    ordered_keys = _next_key_order(keys)
    last_error = "No working model/key available."

    for model in DEFAULT_MODEL_CHAIN:
        for key_idx, api_key in enumerate(ordered_keys):
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
            body = {
                "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
                "contents": [{"role": "user", "parts": parts}],
                "generationConfig": {
                    "temperature": 0.1,
                    "maxOutputTokens": 8192,
                    "responseMimeType": "application/json",
                    "responseSchema": RESPONSE_SCHEMA,
                },
            }
            try:
                resp = requests.post(url, json=body, timeout=45)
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
                        last_error = f"{model} returned empty text"
                        continue
                    parsed = json.loads(raw_text)
                    return parsed, model
                except Exception as exc:
                    last_error = f"{model} invalid JSON output: {type(exc).__name__}"
                    logger.warning(last_error)
                    continue

            if resp.status_code in (429, 503, 500):
                last_error = f"{model} HTTP {resp.status_code}"
                logger.warning(f"{last_error} (rotating key/model)")
                if resp.status_code == 503 and key_idx >= 1:
                    # Model-wide congestion; move to next model quickly
                    break
                continue

            if resp.status_code == 404:
                last_error = f"{model} HTTP 404 (not available)"
                logger.warning(last_error)
                break

            # Other errors (e.g., 400 invalid image/schema)
            try:
                err_msg = resp.json().get("error", {}).get("message", "")[:180]
            except Exception:
                err_msg = ""
            last_error = f"{model} HTTP {resp.status_code}: {err_msg}"
            logger.warning(last_error)
            if resp.status_code == 400:
                raise HTTPException(
                    status_code=400,
                    detail="تعذر قراءة الصور المرفوعة. تأكد أنها صور واضحة بصيغة JPG/PNG/WebP وحاول مرة أخرى.",
                )

    raise HTTPException(
        status_code=503,
        detail=f"المصحح الذكي مشغول حالياً بسبب ضغط الطلبات. جرّب تاني بعد دقيقة ({last_error}).",
    )


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------
@router.get("/status")
def grader_status(request: Request, db: Session = Depends(get_db)):
    """Returns remaining daily attempts for the caller IP and grader readiness."""
    keys = _load_api_keys()
    ip_hash = _hash_ip(_get_client_ip(request))
    try:
        used = _count_used_today(db, ip_hash)
    except Exception as exc:
        db.rollback()
        logger.warning(f"Failed counting grader usage: {exc}")
        used = 0
    return {
        "enabled": len(keys) > 0,
        "dailyLimit": DAILY_LIMIT_PER_IP,
        "usedToday": used,
        "remainingToday": max(0, DAILY_LIMIT_PER_IP - used),
        "maxImages": MAX_IMAGES,
        "maxImageMb": 4,
    }


@router.post("/grade")
async def grade_exam_photos(
    request: Request,
    files: List[UploadFile] = File(...),
    mode: str = Form("COMPLETE_EXAM"),
    question_text: Optional[str] = Form(None),
    max_score: Optional[str] = Form(None),
    db: Session = Depends(get_db),
):
    """
    Grades 1-5 handwritten exam photos strictly IN RAM (zero files written to disk).
    Enforces server-side IP daily rate limit and returns structured JSON feedback.
    """
    keys = _load_api_keys()
    if not keys:
        raise HTTPException(
            status_code=503,
            detail="مصحح الامتحانات غير مفعّل حالياً (المفاتيح غير مضافة على السيرفر).",
        )

    ip_hash = _hash_ip(_get_client_ip(request))
    try:
        used = _count_used_today(db, ip_hash)
    except Exception as exc:
        db.rollback()
        logger.warning(f"Rate limit check DB warning: {exc}")
        used = 0

    if used >= DAILY_LIMIT_PER_IP:
        raise HTTPException(
            status_code=429,
            detail=f"استخدمت الحد اليومي المسموح به ({DAILY_LIMIT_PER_IP} تصحيحات اليوم). يتجدد العداد الساعة 12 منتصف الليل بتوقيت القاهرة.",
        )

    if not files or len(files) > MAX_IMAGES:
        raise HTTPException(
            status_code=400,
            detail=f"ارفع من صورة واحدة إلى {MAX_IMAGES} صور كحد أقصى في المرة الواحدة.",
        )

    # Read images strictly into RAM (never saved to disk)
    raw_items: List[Tuple[bytes, str]] = []
    for f in files:
        content_type = (f.content_type or "").lower().strip()
        if content_type == "image/jpg":
            content_type = "image/jpeg"
        if content_type not in ALLOWED_MIME_TYPES:
            raise HTTPException(
                status_code=400,
                detail="نوع الملف غير مدعوم. ارفع صور فقط بصيغة JPG أو PNG أو WebP.",
            )
        raw_bytes = await f.read(MAX_IMAGE_BYTES + 1)
        if not raw_bytes:
            raise HTTPException(status_code=400, detail="إحدى الصور المرفوعة فارغة.")
        if len(raw_bytes) > MAX_IMAGE_BYTES:
            raise HTTPException(
                status_code=413,
                detail="حجم إحدى الصور أكبر من الحد المسموح (4 ميجابايت). جرّب ضغطها أو تصويرها من جديد.",
            )
        raw_items.append((raw_bytes, content_type))

    # Parallel auto-orientation pre-pass using lightweight 512px thumbnails (in RAM only)
    orient_keys = _next_key_order(keys)
    async def _check_one(idx: int, raw_b: bytes) -> int:
        thumb = await asyncio.to_thread(_make_orientation_thumbnail, raw_b)
        if not thumb:
            return 0
        thumb_bytes, _, _ = thumb
        api_key = orient_keys[idx % len(orient_keys)]
        return await asyncio.to_thread(_detect_rotation_cw, api_key, thumb_bytes)

    rotations = await asyncio.gather(*(_check_one(i, rb) for i, (rb, _) in enumerate(raw_items)))

    image_parts: List[dict] = []
    auto_rotated_count = 0
    for (raw_b, ctype), rot_cw in zip(raw_items, rotations):
        final_bytes, final_mime, was_rotated = await asyncio.to_thread(
            _apply_rotation_and_encode, raw_b, ctype, rot_cw
        )
        if was_rotated:
            auto_rotated_count += 1
        encoded = base64.b64encode(final_bytes).decode("ascii")
        image_parts.append(
            {
                "inlineData": {
                    "mimeType": final_mime,
                    "data": encoded,
                }
            }
        )
        del final_bytes
    raw_items.clear()

    mode_labels = {
        "COMPLETE_EXAM": "امتحان كامل (س1 نظري + س2 مهارة وبطاقة ملاحظة + س3 تحضير درس)",
        "Q1_THEORY": "السؤال الأول: الإطار النظري للتدريس المصغر",
        "Q2_SKILL": "السؤال الثاني (أ): شرح مهارة من المهارات الـ 5 المقررة",
        "Q2_OBSERVATION_CARD": "السؤال الثاني (ب): تصميم بطاقة الملاحظة وحسبة التمكن 80%",
        "Q3_LESSON_PLAN": "السؤال الثالث: تحضير درس رياضيات (15 درجة)",
        "EXTRA_THEORY": "جرعة أمان: شروط الهدف السلوكي ومكونات خطة الدرس وضوابط الواجب المنزلي",
    }
    mode_label = mode_labels.get(mode, mode_labels["COMPLETE_EXAM"])
    clean_q_text = (question_text or "").strip()[:1200] or "لم يُحدّد نص معين — صحّح ما هو موجود فعلياً في الورقة."
    clean_max = (max_score or "").strip()[:20] or "حسب الأسئلة الموجودة في الورقة"

    user_prompt = (
        f"الطالب رفع {len(image_parts)} صورة لإجابته على: {mode_label}.\n"
        f"نص السؤال في الامتحان: {clean_q_text}\n"
        f"الدرجة المخصصة: {clean_max}.\n"
        "اقرأ الصور بدقة، انسخ الأرقام والقيم والكلمات الحساسة حرفياً داخل verbatimKeyValues أولاً بدون أي تصحيح تلقائي، ثم فرّغ transcribedSummary وصحّح وفق نظام أ.د/ عبد الرحمن برعي وأرجع JSON فقط."
    )

    parts = [{"text": user_prompt}] + image_parts
    t0 = time.time()
    try:
        result, model_used = await asyncio.to_thread(_call_gemini_with_rotation, keys, parts)
        latency_ms = int((time.time() - t0) * 1000)
        _log_usage(db, ip_hash, mode, model_used, len(image_parts), "OK", latency_ms)
        return {
            "grading": result,
            "meta": {
                "model": model_used,
                "modelUsed": model_used,
                "latencyMs": latency_ms,
                "autoRotatedCount": auto_rotated_count,
                "remainingToday": max(0, DAILY_LIMIT_PER_IP - used - 1),
                "dailyLimit": DAILY_LIMIT_PER_IP,
            },
        }
    except HTTPException:
        latency_ms = int((time.time() - t0) * 1000)
        _log_usage(db, ip_hash, mode, "", len(image_parts), "ERR", latency_ms)
        raise
    finally:
        # Clear references to base64 image payloads immediately
        image_parts.clear()
        parts.clear()
