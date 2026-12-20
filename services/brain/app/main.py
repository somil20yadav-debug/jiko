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
"""

from __future__ import annotations

import json
import uuid
from dataclasses import dataclass, field

from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from . import __version__, agent, embeddings, llm
from .memory import VectorMemory
from .stylometry import analyze, chunk_sample

app = FastAPI(title="JIKO brain", version=__version__)


@dataclass
class Persona:
    id: str
    name: str
    style: dict
    memory: VectorMemory = field(default_factory=VectorMemory)


PERSONAS: dict[str, Persona] = {}


class PersonaCreate(BaseModel):
    writing_sample: str = Field(..., min_length=20,
                                description="The user's own writing.")
    name: str = Field(default="you", max_length=80)


class HistoryItem(BaseModel):
    role: str = "user"
    text: str = ""


class ChatRequest(BaseModel):
    # Optional: website demo chats before a persona exists; brain then
    # builds an ephemeral demo persona from the user's own history lines.
    persona_id: str | None = None
    message: str = Field(..., min_length=1, max_length=4000)
    history: list[HistoryItem] = []


def _persona_or_404(persona_id: str) -> Persona:
    persona = PERSONAS.get(persona_id)
    if persona is None:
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


@app.post("/v1/persona", status_code=201)
def create_persona(body: PersonaCreate) -> dict:
    persona = Persona(
        id=str(uuid.uuid4()),
        name=body.name.strip() or "you",
        style=analyze(body.writing_sample),
    )
    persona.memory.add(chunk_sample(body.writing_sample))
    PERSONAS[persona.id] = persona
    return _persona_view(persona)


@app.get("/v1/persona/{persona_id}")
def get_persona(persona_id: str) -> dict:
    return _persona_view(_persona_or_404(persona_id))


def _chat(persona: Persona, message: str) -> dict:
    state = agent.run_agent(
        message=message,
        persona_name=persona.name,
        style=persona.style,
        memory=persona.memory,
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


def _resolve_persona(body: ChatRequest) -> Persona:
    if body.persona_id:
        return _persona_or_404(body.persona_id)
    own = " ".join(h.text for h in body.history if h.role == "user")
    sample = (own + " " + body.message).strip()
    persona = Persona(id="demo-" + str(uuid.uuid4()), name="you",
                      style=analyze(sample))
    persona.memory.add(chunk_sample(sample) or [sample])
    return persona


@app.post("/v1/chat")
def chat(body: ChatRequest) -> dict:
    return _chat(_resolve_persona(body), body.message)


@app.post("/v1/chat/stream")
def chat_stream(body: ChatRequest) -> StreamingResponse:
    result = _chat(_resolve_persona(body), body.message)

    def events():
        meta = {k: result[k] for k in
                ("persona_id", "language", "crisis", "generator", "agent")}
        yield f"event: meta\ndata: {json.dumps(meta)}\n\n"
        for word in result["reply"].split(" "):
            yield f"event: token\ndata: {json.dumps({'token': word + ' '})}\n\n"
        yield f"event: done\ndata: {json.dumps({'trace': result['trace']})}\n\n"

    return StreamingResponse(events(), media_type="text/event-stream")
