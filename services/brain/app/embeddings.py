"""Embeddings for JIKO brain.

Real path: Sentence Transformers ``all-MiniLM-L6-v2`` (384-dim) when the
optional dependency is installed (see requirements-ml.txt).
Fallback: a deterministic signed hashing embedding (same 384 dimensions),
so the service runs on core dependencies alone. The active mode is always
reported truthfully via :func:`embedding_mode` / ``GET /health`` — the
fallback is never dressed up as the real model.
"""

from __future__ import annotations

import hashlib
import math
import os
import re

DIM = 384  # all-MiniLM-L6-v2 output dimension; hashing fallback matches it.
MODEL_NAME = "all-MiniLM-L6-v2"

_TOKEN_RE = re.compile(r"[a-z0-9']+|[\u0900-\u097F]+")

_model = None
_model_failed = False


def _load_model():
    """Lazily load Sentence Transformers; return None if unavailable.

    Set JIKO_EMBEDDINGS=hashing to force the fallback even when the ML
    dependency is installed (useful for fast local tests).
    """
    global _model, _model_failed
    if os.environ.get("JIKO_EMBEDDINGS", "").lower() == "hashing":
        return None
    if _model is not None or _model_failed:
        return _model
    try:
        from sentence_transformers import SentenceTransformer

        _model = SentenceTransformer(MODEL_NAME)
    except Exception:
        _model = None
        _model_failed = True
    return _model


def embedding_mode() -> str:
    if os.environ.get("JIKO_EMBEDDINGS", "").lower() == "hashing":
        return "hashing-fallback"
    if _model is not None:
        return f"sentence-transformers:{MODEL_NAME}"
    if _model_failed:
        return "hashing-fallback"
    # Not loaded yet: report availability honestly without forcing a load.
    try:
        import sentence_transformers  # noqa: F401

        return f"sentence-transformers:{MODEL_NAME} (loads on first use)"
    except Exception:
        return "hashing-fallback"


def _hashing_embed(text: str) -> list[float]:
    """Deterministic signed feature-hashing embedding (pure Python)."""
    vec = [0.0] * DIM
    tokens = _TOKEN_RE.findall(text.lower())
    features: list[str] = list(tokens)
    # Character trigrams give the fallback some sub-word signal.
    for tok in tokens:
        padded = f"#{tok}#"
        features.extend(padded[i : i + 3] for i in range(len(padded) - 2))
    for feat in features:
        digest = hashlib.sha256(feat.encode("utf-8")).digest()
        idx = int.from_bytes(digest[:4], "little") % DIM
        sign = 1.0 if digest[4] % 2 == 0 else -1.0
        vec[idx] += sign
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [v / norm for v in vec]


def embed(text: str) -> list[float]:
    model = _load_model()
    if model is not None:
        try:
            vector = model.encode(text, normalize_embeddings=True)
            return [float(v) for v in vector]
        except Exception:
            global _model_failed
            _model_failed = True
    return _hashing_embed(text)


def embed_many(texts: list[str]) -> list[list[float]]:
    return [embed(t) for t in texts]
