"""Stylometry: measure how a person writes, from their own sample.

Pure Python, no dependencies. These features describe the persona's voice
(sentence length, punctuation habits, Hinglish markers, favourite words)
and steer the reply generator so it mirrors the user instead of sounding
like a generic assistant.
"""

from __future__ import annotations

import re
from collections import Counter

HINGLISH_MARKERS = {
    "hai", "hain", "nahi", "nhi", "kya", "mera", "meri", "mujhe", "yaar",
    "bhai", "kar", "karo", "raha", "rahi", "tha", "thi", "aur", "bhi",
    "toh", "matlab", "acha", "accha", "theek", "bahut", "bohot", "kuch",
    "kyun", "kyu", "kaise", "kab", "abhi", "phir", "lekin", "par", "mein",
    "se", "ko", "ka", "ki", "ke", "ho", "hoga", "chahiye", "lagta",
    "soch", "dil", "zindagi", "dost", "akele", "akela", "mann", "sach",
}

_WORD_RE = re.compile(r"[A-Za-z']+|[\u0900-\u097F]+")
_SENTENCE_RE = re.compile(r"[^.!?\n]+[.!?]*")
_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")

_STOPWORDS = {
    "the", "a", "an", "and", "or", "but", "if", "of", "to", "in", "is",
    "it", "i", "you", "he", "she", "we", "they", "my", "me", "for", "on",
    "with", "that", "this", "was", "are", "be", "have", "has", "not",
    "hai", "hain", "aur", "bhi", "toh", "mein", "se", "ko", "ka", "ki",
    "ke", "ho", "par", "kya", "nahi",
}


def detect_language(text: str) -> str:
    """Return 'hinglish', 'hindi' (Devanagari) or 'english'.

    Ek Devanagari shabd Hinglish line mein ghus jaye to bhasha Hinglish
    hi rehti hai; Devanagari tabhi jab wohi zyadatar likha ho.
    """
    devanagari = len(_DEVANAGARI_RE.findall(text))
    latin = sum(1 for ch in text if ch.isascii() and ch.isalpha())
    if devanagari and devanagari >= latin:
        return "hindi"
    words = [w.lower() for w in _WORD_RE.findall(text)]
    if not words:
        return "english"
    hits = sum(1 for w in words if w in HINGLISH_MARKERS)
    return "hinglish" if hits / len(words) >= 0.12 or hits >= 2 else "english"


def analyze(text: str) -> dict:
    words = _WORD_RE.findall(text)
    lowered = [w.lower() for w in words]
    sentences = [s.strip() for s in _SENTENCE_RE.findall(text) if s.strip()]
    n_words = max(len(words), 1)
    n_sent = max(len(sentences), 1)
    counts = Counter(w for w in lowered if w not in _STOPWORDS and len(w) > 2)

    return {
        "language": detect_language(text),
        "word_count": len(words),
        "sentence_count": len(sentences),
        "avg_sentence_words": round(len(words) / n_sent, 2),
        "avg_word_length": round(sum(len(w) for w in words) / n_words, 2),
        "type_token_ratio": round(len(set(lowered)) / n_words, 3),
        "exclamation_rate": round(text.count("!") / n_sent, 3),
        "question_rate": round(text.count("?") / n_sent, 3),
        "ellipsis_rate": round(text.count("...") / n_sent, 3),
        "lowercase_ratio": round(
            sum(1 for w in words if w.islower()) / n_words, 3
        ),
        "first_person_rate": round(
            sum(1 for w in lowered if w in {"i", "me", "my", "main", "mera", "mujhe"})
            / n_words,
            3,
        ),
        "hinglish_marker_rate": round(
            sum(1 for w in lowered if w in HINGLISH_MARKERS) / n_words, 3
        ),
        "top_words": [w for w, _ in counts.most_common(12)],
    }


def chunk_sample(text: str, max_chars: int = 400) -> list[str]:
    """Split a writing sample into memory chunks (paragraphs/sentences)."""
    chunks: list[str] = []
    for para in re.split(r"\n\s*\n", text.strip()):
        para = para.strip()
        if not para:
            continue
        if len(para) <= max_chars:
            chunks.append(para)
            continue
        current = ""
        for sentence in _SENTENCE_RE.findall(para):
            sentence = sentence.strip()
            if not sentence:
                continue
            while len(sentence) > max_chars:  # ek hi dev-line: hard split
                if current:
                    chunks.append(current)
                    current = ""
                chunks.append(sentence[:max_chars])
                sentence = sentence[max_chars:].strip()
            if not sentence:
                continue
            if len(current) + len(sentence) + 1 > max_chars and current:
                chunks.append(current)
                current = sentence
            else:
                current = f"{current} {sentence}".strip()
        if current:
            chunks.append(current)
    return chunks or [text.strip()]
