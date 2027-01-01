from uuid import uuid4
from fastapi import FastAPI
from fastapi.testclient import TestClient
from app.routes import student_polls as polls


def test_private_editable_votes_and_one_push(monkeypatch):
    app = FastAPI()
    app.include_router(polls.router)
    client = TestClient(app)
    base = "/api/polls"
    assert client.get(base + "/admin").status_code in (401, 403)
    app.dependency_overrides[polls.admin] = lambda: True
    config = dict(title="Test", description="Example", subject=10,
                  options=["a", "b", "c"], question="Why", obstacles=["x"])
    pid = client.post(base + "/admin/save", json=config).json()
    manage = f"{base}/admin/{pid}/"
    url = f"{base}/{pid}/vote"
    assert client.post(manage + "open").is_success
    ballot = dict(key=str(uuid4()), choices=[0, 1, 2], note="private")
    assert client.post(url, json=ballot).status_code == 422
    ballot.update(choices=[0, 0])
    assert client.post(url, json=ballot).status_code == 422
    ballot.update(choices=[1], obstacle=0)
    assert client.post(url, json=ballot).json()["counts"] == [0, 1, 0]
    ballot.update(choices=[2])
    result = client.post(url, json=ballot).json()
    assert result["total"] == 1 and result["counts"] == [0, 0, 1]
    assert "private" not in client.get(base + "?subject=10").text
    assert client.get(base + "/admin").json()[0]["notes"] == ["private"]
    sent = []
    monkeypatch.setattr(polls, "broadcast", sent.append)
    assert client.post(manage + "notify").is_success
    assert client.post(manage + "notify").status_code == 409
    assert sent == [pid]
    assert client.post(manage + "close").is_success
    assert client.post(url, json=ballot).status_code == 409
