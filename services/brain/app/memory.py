"""Vector memory for a persona.

Real path: hnswlib (HNSW approximate nearest neighbours, cosine space)
when installed via requirements-ml.txt. Fallbacks, in order: numpy
brute-force cosine, then pure-Python brute-force cosine. The active mode
is reported truthfully in ``GET /health``.
"""

from __future__ import annotations

import math

from .embeddings import DIM, embed


def _cosine(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a)) or 1.0
    nb = math.sqrt(sum(y * y for y in b)) or 1.0
    return dot / (na * nb)


class VectorMemory:
    """One persona's memory: text chunks + their embeddings."""

    def __init__(self) -> None:
        self.texts: list[str] = []
        self.vectors: list[list[float]] = []
        self._index = None  # hnswlib index, built lazily on first search
        self._dirty = False

    def add(self, texts: list[str]) -> None:
        for text in texts:
            self.texts.append(text)
            self.vectors.append(embed(text))
        self._dirty = True

    def __len__(self) -> int:
        return len(self.texts)

    # -- backend selection -------------------------------------------------
    @staticmethod
    def mode() -> str:
        try:
            import hnswlib  # noqa: F401

            return "hnswlib"
        except Exception:
            pass
        try:
            import numpy  # noqa: F401

            return "numpy-brute-force"
        except Exception:
            return "pure-python-brute-force"

    def _build_hnsw(self):
        import hnswlib

        index = hnswlib.Index(space="cosine", dim=DIM)
        index.init_index(max_elements=max(len(self.texts), 1), ef_construction=100, M=16)
        index.add_items(self.vectors, list(range(len(self.texts))))
        index.set_ef(max(50, len(self.texts)))
        self._index = index
        self._dirty = False

    # -- retrieval ----------------------------------------------------------
    def search(self, query: str, k: int = 3) -> list[dict]:
        if not self.texts:
            return []
        k = min(k, len(self.texts))
        qvec = embed(query)

        try:
            import hnswlib  # noqa: F401

            if self._dirty or self._index is None:
                self._build_hnsw()
            labels, distances = self._index.knn_query(qvec, k=k)
            return [
                {"text": self.texts[int(i)], "score": round(1.0 - float(d), 4)}
                for i, d in zip(labels[0], distances[0])
            ]
        except Exception:
            pass

        try:
            import numpy as np

            matrix = np.asarray(self.vectors, dtype=np.float64)
            q = np.asarray(qvec, dtype=np.float64)
            denom = (np.linalg.norm(matrix, axis=1) * np.linalg.norm(q)) + 1e-12
            scores = (matrix @ q) / denom
            order = np.argsort(-scores)[:k]
            return [
                {"text": self.texts[int(i)], "score": round(float(scores[i]), 4)}
                for i in order
            ]
        except Exception:
            pass

        scored = sorted(
            ((_cosine(qvec, vec), i) for i, vec in enumerate(self.vectors)),
            reverse=True,
        )
        return [
            {"text": self.texts[i], "score": round(score, 4)}
            for score, i in scored[:k]
        ]
