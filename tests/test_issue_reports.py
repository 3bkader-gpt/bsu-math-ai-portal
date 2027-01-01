"""
Regression tests for POST /api/reports/issue:
- Strict payload validation (categories, length limits, forbidden extra fields, honeypot)
- Origin protection
- Per-client sliding-window rate limiting
- Bounded deduplication (retries after failure deliver; duplicates after success do not re-send)
- Telegram failure handling (HTTP errors, timeouts, unconfigured secrets)
- Secret & privacy isolation (never falls back to storage TELEGRAM_BOT_TOKEN,
  never leaks bot token in responses/logs, never includes raw IP in Telegram message,
  treats user text strictly as plain data without parse_mode)
"""

import logging
from unittest.mock import MagicMock, patch

import pytest
import requests
from fastapi.testclient import TestClient

from app.main import app
from app.routes import issue_reports


@pytest.fixture(autouse=True)
def clean_issue_report_state(monkeypatch):
    issue_reports._reset_state_for_tests()
    monkeypatch.setenv("REPORT_TELEGRAM_BOT_TOKEN", "999999:TEST_REPORT_SECRET_TOKEN")
    monkeypatch.setenv("REPORT_TELEGRAM_CHAT_ID", "123456789")
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "111111:STORAGE_BOT_MUST_NOT_BE_USED")
    monkeypatch.setenv("TELEGRAM_CHANNEL_ID", "-1009999999999")
    yield
    issue_reports._reset_state_for_tests()


def _mock_tg_ok():
    resp = MagicMock()
    resp.status_code = 200
    resp.json.return_value = {"ok": True, "result": {"message_id": 42}}
    return resp


def test_valid_report_delivers_to_isolated_telegram_bot_without_raw_ip():
    client = TestClient(app)
    with patch("app.routes.issue_reports.requests.post", return_value=_mock_tg_ok()) as mock_post:
        res = client.post(
            "/api/reports/issue",
            headers={
                "Origin": "https://bsumath.bond",
                "X-Forwarded-For": "203.0.113.77",
            },
            json={
                "category": "video_broken",
                "description": "الفيديو بيقف عند الدقيقة 3 <script>alert(1)</script>",
                "page_type": "lecture",
                "subject_id": 1,
                "lecture_id": 128,
                "asset_id": 744,
                "device_summary": "Android · Chrome",
                "app_revision": "c07e516",
                "client_report_id": "rep-abc-123",
            },
        )

    assert res.status_code == 200
    body = res.json()
    assert body["delivered"] is True
    assert body["duplicate"] is False

    assert mock_post.call_count == 1
    called_url = mock_post.call_args.args[0]
    called_json = mock_post.call_args.kwargs["json"]
    assert "999999:TEST_REPORT_SECRET_TOKEN" in called_url
    assert "STORAGE_BOT_MUST_NOT_BE_USED" not in called_url
    assert called_json["chat_id"] == "123456789"
    assert "parse_mode" not in called_json  # Plain text only — user text is data, not markup
    assert called_json["disable_web_page_preview"] is True
    assert "الفيديو مش شغال" in called_json["text"]
    assert "المحاضرة: #128" in called_json["text"]
    assert "المادة: #1" in called_json["text"]
    assert "الملف/الأصل: #744" in called_json["text"]
    assert "203.0.113.77" not in called_json["text"]
    assert "999999:TEST_REPORT_SECRET_TOKEN" not in res.text


def test_validation_rejects_invalid_category_overlong_description_extra_fields_and_honeypot():
    client = TestClient(app)
    headers = {"Origin": "https://bsumath.bond"}

    # Invalid category
    r1 = client.post("/api/reports/issue", headers=headers, json={"category": "hack"})
    assert r1.status_code == 422

    # Overlong description (> 500 chars)
    r2 = client.post(
        "/api/reports/issue",
        headers=headers,
        json={"category": "other", "description": "أ" * 501},
    )
    assert r2.status_code == 422

    # Extra/arbitrary field rejected (extra="forbid")
    r3 = client.post(
        "/api/reports/issue",
        headers=headers,
        json={"category": "pdf_issue", "student_email": "secret@example.com"},
    )
    assert r3.status_code == 422

    # Honeypot filled
    r4 = client.post(
        "/api/reports/issue",
        headers=headers,
        json={"category": "other", "website": "https://spam.example"},
    )
    assert r4.status_code == 400


def test_untrusted_origin_is_rejected():
    client = TestClient(app)
    with patch("app.routes.issue_reports.requests.post", return_value=_mock_tg_ok()) as mock_post:
        res = client.post(
            "/api/reports/issue",
            headers={"Origin": "https://evil.example.com"},
            json={"category": "other", "description": "test"},
        )
    assert res.status_code == 403
    assert mock_post.call_count == 0


def test_duplicate_prevention_and_retry_after_telegram_failure(caplog):
    client = TestClient(app)
    headers = {"Origin": "https://bsumath.bond", "X-Forwarded-For": "198.51.100.10"}
    payload = {
        "category": "quiz_error",
        "description": "السؤال رقم 4 فيه خطأ مطبعي",
        "page_type": "quiz",
        "lecture_id": 124,
        "question_number": 4,
        "client_report_id": "retry-key-001",
    }

    # 1. First attempt fails (Telegram timeout) -> 502, NOT cached as duplicate, token never logged
    with caplog.at_level(logging.WARNING, logger="issue_reports"):
        with patch(
            "app.routes.issue_reports.requests.post",
            side_effect=requests.Timeout("timeout https://api.telegram.org/bot999999:TEST_REPORT_SECRET_TOKEN/sendMessage"),
        ):
            r_fail = client.post("/api/reports/issue", headers=headers, json=payload)

    assert r_fail.status_code == 502
    assert "TEST_REPORT_SECRET_TOKEN" not in r_fail.text
    assert "TEST_REPORT_SECRET_TOKEN" not in caplog.text

    # 2. Retry with the SAME client_report_id succeeds and delivers once
    with patch("app.routes.issue_reports.requests.post", return_value=_mock_tg_ok()) as mock_post:
        r_ok = client.post("/api/reports/issue", headers=headers, json=payload)
        assert r_ok.status_code == 200
        assert r_ok.json()["delivered"] is True
        assert r_ok.json()["duplicate"] is False
        assert mock_post.call_count == 1

        # 3. Subsequent duplicate with same client_report_id returns delivered=True, duplicate=True without re-sending
        r_dup = client.post("/api/reports/issue", headers=headers, json=payload)
        assert r_dup.status_code == 200
        assert r_dup.json()["delivered"] is True
        assert r_dup.json()["duplicate"] is True
        assert mock_post.call_count == 1


def test_rate_limit_blocks_excessive_reports_per_client():
    client = TestClient(app)
    headers = {"Origin": "https://bsumath.bond", "X-Forwarded-For": "198.51.100.55"}

    with patch("app.routes.issue_reports.requests.post", return_value=_mock_tg_ok()) as mock_post:
        for i in range(issue_reports.RATE_MAX_PER_WINDOW):
            res = client.post(
                "/api/reports/issue",
                headers=headers,
                json={
                    "category": "other",
                    "description": f"بلاغ مختلف رقم {i}",
                    "client_report_id": f"rl-key-{i}",
                },
            )
            assert res.status_code == 200

        blocked = client.post(
            "/api/reports/issue",
            headers=headers,
            json={
                "category": "other",
                "description": "بلاغ زائد عن الحد",
                "client_report_id": "rl-key-over",
            },
        )
        assert blocked.status_code == 429
        assert "Retry-After" in blocked.headers
        assert mock_post.call_count == issue_reports.RATE_MAX_PER_WINDOW


def test_missing_report_secrets_never_fall_back_to_storage_bot(monkeypatch):
    monkeypatch.setenv("REPORT_TELEGRAM_BOT_TOKEN", "")
    monkeypatch.setenv("REPORT_TELEGRAM_CHAT_ID", "")
    monkeypatch.setattr(issue_reports.settings, "REPORT_TELEGRAM_BOT_TOKEN", "")
    monkeypatch.setattr(issue_reports.settings, "REPORT_TELEGRAM_CHAT_ID", "")

    client = TestClient(app)
    with patch("app.routes.issue_reports.requests.post", return_value=_mock_tg_ok()) as mock_post:
        res = client.post(
            "/api/reports/issue",
            headers={"Origin": "https://bsumath.bond"},
            json={"category": "pdf_issue"},
        )
    assert res.status_code == 503
    assert mock_post.call_count == 0


def test_v2_report_persists_anonymous_tracking_and_admin_reply():
    from app.db.models import User
    from app.services.auth_service import get_current_user

    client = TestClient(app)
    with patch("app.routes.issue_reports.requests.post", return_value=_mock_tg_ok()) as mock_post:
        res = client.post(
            "/api/reports/issue",
            headers={"Origin": "https://bsumath.bond"},
            json={
                "category": "pdf_issue",
                "description": "المحاضرة الرابعة ناقصها ملف بخط الإيد",
                "contact": "@student_test",
                "page_type": "lecture",
                "subject_id": 9,
                "lecture_id": 44,
                "client_report_id": "v2-track-test-1",
            },
        )

    assert res.status_code == 200
    created = res.json()
    assert created["delivered"] is True
    assert created["report_code"].startswith("RPT-")
    assert isinstance(created["claim_token"], str) and len(created["claim_token"]) >= 16

    tg_text = mock_post.call_args.kwargs["json"]["text"]
    assert created["report_code"] in tg_text
    assert "@student_test" in tg_text

    # Student tracks with wrong token -> empty list
    bad_track = client.post(
        "/api/reports/track",
        json={"items": [{"report_code": created["report_code"], "claim_token": "wrong-token-value-123456"}]},
    )
    assert bad_track.status_code == 200
    assert bad_track.json()["reports"] == []

    # Admin endpoints reject unauthenticated callers
    assert client.get("/api/reports/admin").status_code in (401, 403)

    # Admin endpoints reject non-admin callers
    app.dependency_overrides[get_current_user] = lambda: User(id=50, username="student", role="student")
    try:
        assert client.get("/api/reports/admin").status_code == 403
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    # Admin lists and replies
    app.dependency_overrides[get_current_user] = lambda: User(id=1, username="admin", role="admin")
    try:
        listed = client.get("/api/reports/admin")
        assert listed.status_code == 200
        reports = listed.json()["reports"]
        target = next(r for r in reports if r["report_code"] == created["report_code"])
        assert "claim_token_hash" not in target
        assert target["contact"] == "@student_test"

        patched = client.patch(
            f"/api/reports/admin/{target['id']}",
            json={"status": "resolved", "admin_reply": "الملف مش متوفر حالياً، لو وصلنا هنرفعه فوراً."},
        )
        assert patched.status_code == 200
        assert patched.json()["report"]["status"] == "resolved"
        assert "الملف مش متوفر حالياً" in patched.json()["report"]["admin_reply"]
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    # Student sees reply anonymously via claim_token
    good_track = client.post(
        "/api/reports/track",
        json={"items": [{"report_code": created["report_code"], "claim_token": created["claim_token"]}]},
    )
    assert good_track.status_code == 200
    tracked = good_track.json()["reports"]
    assert len(tracked) == 1
    assert tracked[0]["status"] == "resolved"
    assert tracked[0]["status_label"] == "تم الحل"
    assert "الملف مش متوفر حالياً" in tracked[0]["admin_reply"]
    assert "contact" not in tracked[0]
    assert "claim_token_hash" not in tracked[0]
