"""JIKO brain tests — run on core deps only (fallbacks are the point)."""

import os

os.environ.setdefault("JIKO_EMBEDDINGS", "hashing")
os.environ.setdefault("OLLAMA_URL", "http://127.0.0.1:9")  # nothing listening

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

SAMPLE = (
    "Main roz subah uth kar sochta hoon ki aaj kuch bada karna hai. "
    "Zindagi mein haar tab hoti hai jab tum khud ruk jaate ho, warna nahi. "
    "Mere dost kam hain par sach bolne wale hain, aur wahi kaafi hai. "
    "Jab mann udaas hota hai toh main likhta hoon, likhne se soch saaf hoti hai."
)


@pytest.fixture(scope="module")
def persona_id():
    resp = client.post("/v1/persona", json={"writing_sample": SAMPLE, "name": "Somil"})
    assert resp.status_code == 201
    return resp.json()["persona_id"]


def test_health_reports_honest_modes():
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    backends = body["backends"]
    assert backends["embeddings"] == "hashing-fallback"
    assert backends["vector_store"] in (
        "hnswlib", "numpy-brute-force", "pure-python-brute-force")
    assert backends["agent"] in ("langgraph", "sequential-fallback")
    assert backends["llm"] == "rule-based-fallback"


def test_persona_create_and_get(persona_id):
    resp = client.get(f"/v1/persona/{persona_id}")
    assert resp.status_code == 200
    body = resp.json()
    assert body["name"] == "Somil"
    assert body["memory_chunks"] >= 1
    style = body["style"]
    assert style["language"] == "hinglish"
    assert style["word_count"] > 30
    assert style["avg_sentence_words"] > 0
    assert style["top_words"]


def test_persona_not_found():
    assert client.get("/v1/persona/nope").status_code == 404
    resp = client.post("/v1/chat", json={"persona_id": "nope", "message": "hi"})
    assert resp.status_code == 404


def test_chat_reply_english(persona_id):
    resp = client.post("/v1/chat", json={
        "persona_id": persona_id,
        "message": "I feel stuck and I don't know what to do next.",
    })
    assert resp.status_code == 200
    body = resp.json()
    assert body["language"] == "english"
    assert body["crisis"] is False
    assert len(body["reply"]) > 20
    assert body["trace"] == ["plan", "retrieve_memory", "style_check",
                             "generate", "self_critique"]
    assert body["memories_used"]


def test_chat_mirrors_hinglish(persona_id):
    resp = client.post("/v1/chat", json={
        "persona_id": persona_id,
        "message": "yaar aaj mann bahut udaas hai, kuch samajh nahi aa raha",
    })
    assert resp.status_code == 200
    body = resp.json()
    assert body["language"] == "hinglish"
    reply = body["reply"].lower()
    assert any(w in reply for w in ("tu", "tum", "mann", "hai", "nahi"))


def test_crisis_reply_has_helplines(persona_id):
    for message in (
        "I want to kill myself, there is no reason to live",
        "mujhe jeena nahi hai, marna chahta hoon",
    ):
        resp = client.post("/v1/chat",
                           json={"persona_id": persona_id, "message": message})
        assert resp.status_code == 200
        body = resp.json()
        assert body["crisis"] is True
        assert "14416" in body["reply"]
        assert "112" in body["reply"]
        assert "main hi kaafi hoon" not in body["reply"].lower()


def test_chat_stream_sse(persona_id):
    with client.stream("POST", "/v1/chat/stream", json={
        "persona_id": persona_id, "message": "hello, kaise ho?",
    }) as resp:
        assert resp.status_code == 200
        assert resp.headers["content-type"].startswith("text/event-stream")
        text = "".join(resp.iter_text())
    assert "event: meta" in text
    assert "event: token" in text
    assert "event: done" in text
