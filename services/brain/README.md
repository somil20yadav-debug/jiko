# JIKO brain

The Python persona service for **JIKO 自己** — "Meet yourself."
It turns a person's own writing into a persona (stylometry + embedded
memory) and replies in their voice and language, grounded in what they
wrote. Product language is English; the persona mirrors the user
(Hinglish in, Hinglish out; English in, English out).

## Run

```bash
cd services/brain
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt          # core, light
uvicorn app.main:app --port 8000
```

Docker:

```bash
docker build -t jiko-brain .
docker run -p 8000:8000 jiko-brain
# real ML backends instead of fallbacks:
docker build --build-arg REQUIREMENTS=requirements-ml.txt -t jiko-brain-ml .
```

Tests (core deps only — the fallbacks are what get exercised):

```bash
pip install -r requirements-dev.txt
python -m pytest tests/ -v
```

## API

| Endpoint | What it does |
|---|---|
| `GET /health` | Status + which backend is **actually** active for embeddings, vector store, agent and LLM. |
| `POST /v1/persona` | `{writing_sample, name?}` → persona with stylometry profile + embedded memory chunks. `201`. |
| `GET /v1/persona/{id}` | Persona profile (style features, memory chunk count). |
| `POST /v1/chat` | `{persona_id, message}` → reply, detected language, crisis flag, generator, agent trace, memories used, self-critique. |
| `POST /v1/chat/stream` | Same reply as Server-Sent Events (`meta`, `token`, `done`). |

```bash
curl -s localhost:8000/health
curl -s -X POST localhost:8000/v1/persona -H 'content-type: application/json' \
  -d '{"name":"Somil","writing_sample":"Main roz sochta hoon ki aaj kuch bada karna hai..."}'
curl -s -X POST localhost:8000/v1/chat -H 'content-type: application/json' \
  -d '{"persona_id":"<id>","message":"yaar aaj mann udaas hai"}'
```

## Environment

| Variable | Default | Meaning |
|---|---|---|
| `OLLAMA_URL` | `http://localhost:11434` | Local Ollama server for real LLM replies. |
| `OLLAMA_MODEL` | `llama3.2` | Ollama model name. |
| `OLLAMA_TIMEOUT` | `20` | Seconds to wait for Ollama before falling back. |
| `JIKO_EMBEDDINGS` | *(unset)* | Set to `hashing` to force the hashing embedding even if Sentence Transformers is installed. |

## Backends and fallbacks — the honest version

Every layer has a real path and a fallback, and `/health` always says
which one is live. Nothing is faked.

| Layer | Real path (`requirements-ml.txt`) | Fallback (core only) |
|---|---|---|
| Embeddings | Sentence Transformers `all-MiniLM-L6-v2`, 384-dim, loaded lazily on first use | Deterministic signed hashing embedding, also 384-dim, pure Python. Weaker semantics — it matches words/sub-words, it does not understand meaning. |
| Vector memory | `hnswlib` HNSW index, cosine space | `numpy` brute-force cosine if numpy exists, else pure-Python brute-force cosine. Exact, fine at prototype scale. |
| Agent flow | Compiled LangGraph `StateGraph`: plan → retrieve memory → style check → generate → self-critique | The exact same node functions run sequentially. Same trace, no graph runtime. |
| LLM | Local Ollama (`/api/chat`) with persona style + retrieved memories in the system prompt | Rule-based persona replies that mirror the user's language, quote their own writing back, and push toward real people. No LLM quality — templates, honestly. |

Personas are stored **in memory** in this prototype; a restart clears
them. Postgres persistence is the next step (schema in `../../db/`).

## Safety (locked, not optional)

- Crisis language (English, Hinglish or Devanagari) stops the persona:
  it points to a real human, **Tele-MANAS 14416** (free, 24x7,
  Government of India) and **112** for emergencies.
- The persona never claims to save lives, never presents itself as a
  therapist or a replacement for people, and never says anything like
  "I alone am enough". The self-critique node strips such phrases even
  if an LLM produces them.
- No invented statistics anywhere in this service.
