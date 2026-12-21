"""JIKO brain — FastAPI service.

Endpoints:
  GET  /health               service + honest backend modes (fallbacks named)
  POST /v1/persona           writing sample -> persona (stylometry + memory)
  GET  /v1/persona/{id}      persona profile
  POST /v1/chat              persona_id + message -> reply in the user's voice
  POST /v1/chat/stream       same reply as Server-Sent Events

Personas live in memory in this prototype (Postgres is the locked plan for
persistence — see PLAN.md); a restart clears them. Product language is
English; the persona mirrors whatever language the user writes in.

Auth (demo-hisaab, asli account nahi): persona banate waqt ek owner token
milta hai (sirf usi response mein, server par sirf uska hash rehta hai) aur
gateway ka X-Session-Id bhi bandh jata hai. Persona padhna/chat/delete
usi token ya usi session se hoga — sirf UUID jaanne se kuch nahi milega,
galat/missing token par 404 (persona hai ya nahi, ye bhi nahi batate).
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import secrets
import time
import uuid
from dataclasses import dataclass, field

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from . import __version__, agent, embeddings, llm
from .memory import VectorMemory
from .stylometry import analyze, chunk_sample

app = FastAPI(title="JIKO brain", version=__version__)

# The gateway is the public front door and owns CORS in production.
# This stays narrow (local website origins, env-overridable) so a direct
# local demo -> brain test works without opening the brain to the web.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.environ.get(
        "CORS_ORIGINS",
        "http://localhost:8124,http://127.0.0.1:8124").split(",") if o.strip()],
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type", "X-Owner-Token"],
)


# Demo personas are memory-only and short-lived: deleted on request,
# expired after the TTL, gone on restart. Nothing is persisted.
try:
    PERSONA_TTL_SECONDS = max(60, int(os.environ.get("PERSONA_TTL_SECONDS", "7200")))
except ValueError:  # galat env se service crash na ho
    PERSONA_TTL_SECONDS = 7200


@dataclass
class Persona:
    id: str
    name: str
    style: dict
    # Sirf hash rehte hain, asal token/session kabhi store nahi hota.
    owner_token_hash: str = ""
    session_hash: str = ""
    memory: VectorMemory = field(default_factory=VectorMemory)
    created_at: float = field(default_factory=time.time)


PERSONAS: dict[str, Persona] = {}

# Andar ke sirf 3 number (khula, shuru, pura). Public counter nahi hai:
# koi user data nahi, sirf ginati, aur padhna token ke bina band hai.
FUNNEL = {"opened": 0, "started": 0, "completed": 0}


class PersonaCreate(BaseModel):
    writing_sample: str = Field(..., min_length=20, max_length=120_000,
                                description="The user's own writing.")
    name: str = Field(default="you", max_length=80)


# Lamba message bhi chale: 4000 par chup-chaap 422 girta tha aur website
# local jawab par chali jati thi. Ab 20000 tak brain khud sambhalta hai;
# usse lamba ho to website saaf bolti hai, chup nahi rehti.
MAX_MESSAGE_CHARS = 20_000


class HistoryItem(BaseModel):
    role: str = Field(default="user", pattern="^(user|self)$")
    text: str = Field(default="", max_length=MAX_MESSAGE_CHARS)


class ChatRequest(BaseModel):
    # Optional: website demo chats before a persona exists; brain then
    # builds an ephemeral demo persona from the user's own history lines.
    persona_id: str | None = None
    message: str = Field(..., min_length=1, max_length=MAX_MESSAGE_CHARS)
    history: list[HistoryItem] = Field(default_factory=list, max_length=100)
    # Numeric style profile measured in the browser (Rust WASM). The raw
    # writing sample never leaves the device; only these numbers arrive.
    style: dict | None = None


def _purge_expired() -> None:
    now = time.time()
    for pid in [k for k, v in PERSONAS.items()
                if now - v.created_at > PERSONA_TTL_SECONDS]:
        del PERSONAS[pid]


def _hash_secret(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest() if value else ""


def _authorized(persona: Persona, owner_token: str, session_id: str) -> bool:
    """Owner token ya banane wala session — dono mein se ek sahi ho."""
    for bound, given in ((persona.owner_token_hash, owner_token),
                         (persona.session_hash, session_id)):
        if bound and given and hmac.compare_digest(bound, _hash_secret(given)):
            return True
    return False


def _persona_or_404(persona_id: str, owner_token: str = "",
                    session_id: str = "") -> Persona:
    _purge_expired()
    persona = PERSONAS.get(persona_id)
    # Galat token par bhi 404 hi: dusre ko ye bhi pata na chale ki
    # is UUID ka persona hai bhi ya nahi.
    if persona is None or not _authorized(persona, owner_token, session_id):
        raise HTTPException(status_code=404, detail="persona not found")
    return persona


def _persona_view(persona: Persona) -> dict:
    return {
        "persona_id": persona.id,
        "name": persona.name,
        "style": persona.style,
        "memory_chunks": len(persona.memory),
        "embeddings": embeddings.embedding_mode(),
        "vector_store": VectorMemory.mode(),
    }


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "service": "jiko-brain",
        "version": __version__,
        "personas": len(PERSONAS),
        "backends": {
            "embeddings": embeddings.embedding_mode(),
            "vector_store": VectorMemory.mode(),
            "agent": agent.agent_mode(),
            "llm": llm.llm_mode(),
        },
    }


class EventIn(BaseModel):
    kind: str = Field(..., pattern="^(opened|started|completed)$")


@app.post("/v1/event", status_code=204)
def funnel_event(body: EventIn) -> None:
    FUNNEL[body.kind] += 1


@app.get("/v1/stats/internal")
def funnel_stats(x_internal_token: str = Header(default="")) -> dict:
    token = os.environ.get("INTERNAL_STATS_TOKEN", "")
    if not token or not hmac.compare_digest(x_internal_token or "", token):
        raise HTTPException(status_code=404, detail="not found")
    return dict(FUNNEL)


@app.post("/v1/persona", status_code=201)
def create_persona(body: PersonaCreate,
                   x_session_id: str = Header(default="")) -> dict:
    _purge_expired()
    owner_token = secrets.token_urlsafe(32)
    persona = Persona(
        id=str(uuid.uuid4()),
        name=body.name.strip() or "you",
        style=analyze(body.writing_sample),
        owner_token_hash=_hash_secret(owner_token),
        session_hash=_hash_secret(x_session_id),
    )
    persona.memory.add(chunk_sample(body.writing_sample))
    PERSONAS[persona.id] = persona
    # Token sirf yahin, ek baar. Baad ke kisi response mein nahi aata.
    return {**_persona_view(persona), "owner_token": owner_token}


@app.get("/v1/persona/{persona_id}")
def get_persona(persona_id: str,
                x_owner_token: str = Header(default=""),
                x_session_id: str = Header(default="")) -> dict:
    return _persona_view(
        _persona_or_404(persona_id, x_owner_token, x_session_id))


@app.delete("/v1/persona/{persona_id}")
def delete_persona(persona_id: str,
                   x_owner_token: str = Header(default=""),
                   x_session_id: str = Header(default="")) -> dict:
    """Delete my data: the persona and its memory, immediately."""
    persona = _persona_or_404(persona_id, x_owner_token, x_session_id)
    # Sach mein mitaye: yaadein aur style pehle saaf, phir persona gaya.
    persona.memory.texts.clear()
    persona.memory.vectors.clear()
    persona.style = {}
    PERSONAS.pop(persona_id, None)  # dusri request pehle delete kar de to 500 nahi
    return {"deleted": True, "persona_id": persona_id}


def _chat(persona: Persona, message: str, turn: int = 0,
          history: list | None = None) -> dict:
    state = agent.run_agent(
        message=message,
        persona_name=persona.name,
        style=persona.style,
        memory=persona.memory,
        turn=turn,
        history=history,
    )
    return {
        "persona_id": persona.id,
        "reply": state["reply"],
        "language": state["language"],
        "crisis": bool(state.get("crisis")),
        "generator": state.get("generator"),
        "agent": agent.agent_mode(),
        "trace": state.get("trace", []),
        "plan": state.get("plan"),
        "memories_used": state.get("memories", []),
        "critique": state.get("critique", []),
    }


# Client (WASM/JS) style keys -> brain style keys. Whitelist: numbers only,
# anything else a client sends is dropped, never stored or echoed.
_STYLE_KEYS = {
    "avg_sentence_length": "avg_sentence_words",
    "avg_sentence_words": "avg_sentence_words",
    "hinglish_ratio": "hinglish_marker_rate",
    "hinglish_marker_rate": "hinglish_marker_rate",
    "exclamation_rate": "exclamation_rate",
    "question_rate": "question_rate",
    "lowercase_ratio": "lowercase_ratio",
    "emoji_count": "emoji_count",
    "word_count": "word_count",
}


def _client_style(raw: dict | None) -> dict:
    out = {}
    for key, value in (raw or {}).items():
        brain_key = _STYLE_KEYS.get(key)
        if brain_key and isinstance(value, (int, float)) \
                and not isinstance(value, bool):
            out[brain_key] = max(0.0, min(float(value), 10000.0))
    return out


def _resolve_persona(body: ChatRequest, owner_token: str = "",
                     session_id: str = "") -> Persona:
    if body.persona_id:
        return _persona_or_404(body.persona_id, owner_token, session_id)
    own = " ".join(h.text for h in body.history if h.role == "user")
    sample = (own + " " + body.message).strip()
    style = analyze(sample)
    style.update(_client_style(body.style))
    persona = Persona(id="demo-" + str(uuid.uuid4()), name="you",
                      style=style)
    # Memory is the user's earlier lines only — quoting the message they
    # just sent back at them as "you wrote this once" reads broken.
    if own.strip():
        persona.memory.add(chunk_sample(own))
    return persona


@app.post("/v1/chat")
def chat(body: ChatRequest,
         x_owner_token: str = Header(default=""),
         x_session_id: str = Header(default="")) -> dict:
    return _chat(_resolve_persona(body, x_owner_token, x_session_id),
                 body.message,
                 turn=len(body.history) // 2,
                 history=[h.model_dump() for h in body.history])


@app.post("/v1/chat/stream")
def chat_stream(body: ChatRequest,
                x_owner_token: str = Header(default=""),
                x_session_id: str = Header(default="")) -> StreamingResponse:
    result = _chat(_resolve_persona(body, x_owner_token, x_session_id),
                   body.message,
                   turn=len(body.history) // 2,
                   history=[h.model_dump() for h in body.history])

    def events():
        meta = {k: result[k] for k in
                ("persona_id", "language", "crisis", "generator", "agent")}
        yield f"event: meta\ndata: {json.dumps(meta)}\n\n"
        for word in result["reply"].split(" "):
            yield f"event: token\ndata: {json.dumps({'token': word + ' '})}\n\n"
        yield f"event: done\ndata: {json.dumps({'trace': result['trace']})}\n\n"

    return StreamingResponse(events(), media_type="text/event-stream")
