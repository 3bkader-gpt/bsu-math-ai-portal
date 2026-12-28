# Gemini API — Project Integration & Guardrails

> For current model availability, context windows, and per-project Free/Paid quotas, always check the official Google sources:
> - Models: https://ai.google.dev/gemini-api/docs/models
> - Live Project Rate Limits: https://aistudio.google.com/rate-limit

## Project Usage
- **Exam Grader** (`app/routes/exam_grader.py`):
  - Uses `ORIENTATION_MODEL` for upright-handwriting rotation checks and `GEMINI_MODELS` (comma-separated fallback chain, configurable via env) for vision grading with structured JSON output.
- **Exam Weakness Diagnosis** (`app/routes/exam_diagnosis.py`):
  - Uses grounded textbook/notebook references in `/var/cache/bsu-refs/subject_<id>/` on AWS.

## Operational & Security Rules
1. **AWS-Only Secrets:** Keep `GEMINI_API_KEYS` (comma-separated) strictly in `.env` on AWS Lightsail — never in frontend code, local commits, or CI logs.
2. **Key & Model Fallback:** Rotate across configured keys in `GEMINI_API_KEYS` and fall through `GEMINI_MODELS` on `429` / `503` responses. Remember Google enforces RPM/TPM/RPD quotas per Google Cloud project (keys from separate projects multiply quota; keys in the same project share quota).
3. **Client Image Compression:** Compress mobile exam photos before upload (`max 1280px`, `JPEG 75%`) to keep latency and vision token usage low.
4. **Abuse Protection:** Enforce per-device daily rate limits during exam peaks.
