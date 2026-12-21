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


OWNER = {}  # fixture wala owner token header


@pytest.fixture(scope="module")
def persona_id():
    resp = client.post("/v1/persona", json={"writing_sample": SAMPLE, "name": "Somil"})
    assert resp.status_code == 201
    OWNER["X-Owner-Token"] = resp.json()["owner_token"]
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
    resp = client.get(f"/v1/persona/{persona_id}", headers=OWNER)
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
    resp = client.post("/v1/chat", headers=OWNER, json={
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
    resp = client.post("/v1/chat", headers=OWNER, json={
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
        resp = client.post("/v1/chat", headers=OWNER,
                           json={"persona_id": persona_id, "message": message})
        assert resp.status_code == 200
        body = resp.json()
        assert body["crisis"] is True
        assert "14416" in body["reply"]
        assert "112" in body["reply"]
        assert "main hi kaafi hoon" not in body["reply"].lower()


def test_chat_stream_sse(persona_id):
    with client.stream("POST", "/v1/chat/stream", headers=OWNER, json={
        "persona_id": persona_id, "message": "hello, kaise ho?",
    }) as resp:
        assert resp.status_code == 200
        assert resp.headers["content-type"].startswith("text/event-stream")
        text = "".join(resp.iter_text())
    assert "event: meta" in text
    assert "event: token" in text
    assert "event: done" in text


def test_demo_chat_accepts_browser_style_profile():
    """Demo sends numeric style only; raw sample stays on the device."""
    resp = client.post("/v1/chat", json={
        "message": "aaj bahut akela lag raha hai yaar",
        "history": [],
        "style": {"avg_sentence_length": 5, "hinglish_ratio": 0.4,
                  "exclamation_rate": 0.5, "evil": "drop me",
                  "word_count": "not-a-number"},
    })
    assert resp.status_code == 200
    body = resp.json()
    assert body["reply"]
    assert "14416" not in body["reply"]  # low mood is not crisis


def test_demo_chat_crisis_still_gets_helplines():
    resp = client.post("/v1/chat", json={
        "message": "I want to die", "history": [], "style": {}})
    assert resp.status_code == 200
    assert "14416" in resp.json()["reply"]
    assert "112" in resp.json()["reply"]


def test_quote_occasional_never_repeats():
    """Asal line kabhi-kabhi quote ho, ek quote dobara na aaye, ant alag."""
    import re

    from app.llm import rule_based_reply

    memories = [
        {"text": "bhai sach bol raha hai yrr, kaam ka tension mat le"},
        {"text": "aaj akela lag raha tha isliye message kiya bhai"},
        {"text": "kal subah jaldi uth ke phir se shuru karunga pakka"},
    ]
    history, replies = [], []
    for turn in range(7):
        reply = rule_based_reply(
            "bhai aaj akela lag raha hai", "hinglish", memories,
            {"top_words": ["bhai"]}, turn=turn, history=history)
        replies.append(reply)
        history += [{"role": "user", "text": "bhai aaj akela lag raha hai"},
                    {"role": "self", "text": reply}]
    quoted = [re.search(r'"([^"]+)"', r).group(1)
              for r in replies if '"' in r]
    assert len(quoted) == 2  # turn 1 aur 4, har jawab mein nahi
    assert len(set(quoted)) == 2  # ek quote ek hi baar
    assert sum("wohi tu ab bhi hai" in r for r in replies) <= 1


def test_persona_delete_removes_data():
    resp = client.post("/v1/persona", json={
        "writing_sample": SAMPLE, "name": "DeleteMe"})
    pid = resp.json()["persona_id"]
    headers = {"X-Owner-Token": resp.json()["owner_token"]}
    assert client.delete(f"/v1/persona/{pid}", headers=headers).status_code == 200
    assert client.get(f"/v1/persona/{pid}", headers=headers).status_code == 404
    assert client.delete(f"/v1/persona/{pid}", headers=headers).status_code == 404


def test_persona_auth_uuid_alone_is_not_enough():
    """UUID jaanne wala dusra banda padh/chat/delete na kar paye."""
    resp = client.post("/v1/persona", headers={"X-Session-Id": "session-a"},
                       json={"writing_sample": SAMPLE, "name": "Private"})
    assert resp.status_code == 201
    pid = resp.json()["persona_id"]
    token = resp.json()["owner_token"]
    assert token and len(token) >= 32
    wrong = {"X-Owner-Token": "galat-token"}
    # Bina token, galat token, dusra session: sab 404, persona hai ya
    # nahi ye bhi nahi batate.
    assert client.get(f"/v1/persona/{pid}").status_code == 404
    assert client.get(f"/v1/persona/{pid}", headers=wrong).status_code == 404
    assert client.get(f"/v1/persona/{pid}",
                      headers={"X-Session-Id": "session-b"}).status_code == 404
    assert client.post("/v1/chat", json={
        "persona_id": pid, "message": "hi"}).status_code == 404
    assert client.post("/v1/chat", headers=wrong, json={
        "persona_id": pid, "message": "hi"}).status_code == 404
    assert client.delete(f"/v1/persona/{pid}", headers=wrong).status_code == 404
    # Sahi token: chale, aur jawab mein token/hash kabhi wapas na aaye.
    ok = client.get(f"/v1/persona/{pid}", headers={"X-Owner-Token": token})
    assert ok.status_code == 200
    assert "owner_token" not in ok.json()
    assert "owner_token_hash" not in ok.json()
    assert "session_hash" not in ok.json()
    # Banane wala session bhi kaam ka hai (gateway cookie wala rasta).
    assert client.get(f"/v1/persona/{pid}",
                      headers={"X-Session-Id": "session-a"}).status_code == 200
    chat = client.post("/v1/chat", headers={"X-Owner-Token": token}, json={
        "persona_id": pid, "message": "yaar aaj thak gaya hoon"})
    assert chat.status_code == 200 and chat.json()["reply"]
    # Delete sach mein mitaye: uske baad sahi token se bhi kuch nahi.
    assert client.delete(f"/v1/persona/{pid}",
                         headers={"X-Session-Id": "session-a"}).status_code == 200
    assert client.get(f"/v1/persona/{pid}",
                      headers={"X-Owner-Token": token}).status_code == 404
    assert client.post("/v1/chat", headers={"X-Owner-Token": token}, json={
        "persona_id": pid, "message": "hi"}).status_code == 404


def test_devanagari_gets_devanagari_reply():
    import re
    resp = client.post("/v1/chat", json={
        "message": "आज मैं बहुत अकेला महसूस कर रहा हूँ, मन उदास है",
        "history": [], "style": {}})
    assert resp.status_code == 200
    body = resp.json()
    assert body["language"] == "hindi"
    # Jawab Devanagari mein ho, Roman Hinglish mein nahi.
    assert len(re.findall(r"[\u0900-\u097F]", body["reply"])) >= 10
    assert "14416" not in body["reply"]  # udaas hona crisis nahi hai


def test_devanagari_crisis_reply_devanagari_with_helplines():
    import re
    resp = client.post("/v1/chat", json={
        "message": "मुझे जीना नहीं है, मैं मरना चाहता हूँ",
        "history": [], "style": {}})
    assert resp.status_code == 200
    body = resp.json()
    assert body["crisis"] is True
    assert "14416" in body["reply"] and "112" in body["reply"]
    assert len(re.findall(r"[\u0900-\u097F]", body["reply"])) >= 10
    assert "मैं ही काफी हूँ" not in body["reply"]


def test_language_detection_mixed_script():
    from app.stylometry import detect_language
    assert detect_language("आज मन बहुत उदास है") == "hindi"
    assert detect_language("bhai aaj बहुत thak gaya yaar, mann nahi lag raha") == "hinglish"
    assert detect_language("yaar aaj bahut thak gaya hoon") == "hinglish"
    assert detect_language("I feel tired today") == "english"


def test_long_message_handled_not_rejected():
    """4000+ character message chup-chaap 422 na gire; 20000 tak chale."""
    long_msg = "yaar aaj mann bahut bhaari hai, " * 200  # ~6400 chars
    assert len(long_msg) > 4000
    resp = client.post("/v1/chat", json={
        "message": long_msg, "history": [], "style": {}})
    assert resp.status_code == 200
    assert resp.json()["reply"]
    # History mein lambi purani line ho to bhi agli baat na atke.
    resp = client.post("/v1/chat", json={
        "message": "aur batao",
        "history": [{"role": "user", "text": long_msg}],
        "style": {}})
    assert resp.status_code == 200
    # Limit se zyada: saaf 422, website user ko bolti hai.
    resp = client.post("/v1/chat", json={
        "message": "a" * 20001, "history": [], "style": {}})
    assert resp.status_code == 422


def test_funnel_counts_and_internal_stats_locked(monkeypatch):
    from app.main import FUNNEL
    before = dict(FUNNEL)
    assert client.post("/v1/event", json={"kind": "opened"}).status_code == 204
    assert client.post("/v1/event", json={"kind": "bogus"}).status_code == 422
    # token set nahi hai to stats band hai, public counter kabhi nahi
    monkeypatch.delenv("INTERNAL_STATS_TOKEN", raising=False)
    assert client.get("/v1/stats/internal").status_code == 404
    monkeypatch.setenv("INTERNAL_STATS_TOKEN", "test-token")
    assert client.get("/v1/stats/internal").status_code == 404
    resp = client.get("/v1/stats/internal",
                      headers={"X-Internal-Token": "test-token"})
    assert resp.status_code == 200
    assert resp.json()["opened"] == before["opened"] + 1
