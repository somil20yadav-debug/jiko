"""Reply generation: local Ollama when reachable, rule-based fallback else.

Safety rules (locked in PLAN.md, non-negotiable):
- On crisis language the persona stops and points to a real human:
  Tele-MANAS 14416 (free, 24x7, Government of India) and 112 for
  emergencies. It never claims to save lives and never says anything like
  "main hi kaafi hoon / I alone am enough" — it pushes toward real people.
- No therapy-replacement claims, no fake statistics.
"""

from __future__ import annotations

import json
import os
import re
import urllib.error
import urllib.request

OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://localhost:11434").rstrip("/")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "llama3.2")
OLLAMA_TIMEOUT = float(os.environ.get("OLLAMA_TIMEOUT", "20"))

_CRISIS_PATTERNS = [
    r"\bsuicid\w*\b", r"\bkill myself\b", r"\bend my life\b",
    r"\bwant to die\b", r"\bdon'?t want to live\b", r"\bno reason to live\b",
    r"\bhurt myself\b", r"\bself[-\s]?harm\b", r"\bbetter off dead\b",
    r"\bmarna chahta\b", r"\bmarna chahti\b", r"\bmar jaa?un\b",
    r"\bkhud ko maar\b", r"\bjeena nahi\b", r"\bjeene ka mann nahi\b",
    r"\bzinda nahi rehna\b", r"\bkhudkushi\b", r"\baatmahatya\b",
    r"आत्महत्या", r"मरना चाहता", r"जीना नहीं",
]
_CRISIS_RE = re.compile("|".join(_CRISIS_PATTERNS), re.IGNORECASE)

# Phrases the persona must never say (dependence / replacement claims).
BANNED_PHRASES = [
    "main hi kaafi hoon", "main hi kaafi hu", "i alone am enough",
    "you don't need anyone", "you dont need anyone", "logo ki zaroorat nahi",
    "logon ki zaroorat nahi", "i will save you", "main tumhe bacha",
]


def is_crisis(message: str) -> bool:
    return bool(_CRISIS_RE.search(message))


def crisis_reply(language: str) -> str:
    """Persona steps aside; a real human is the answer. Numbers always in."""
    if language in ("hinglish", "hindi"):
        return (
            "Ruk. Ye woh pal hai jahan main — tumhari apni awaaz ki copy — "
            "kaafi nahi hoon, aur ye kehna mera farz hai. Abhi kisi asli "
            "insaan se baat karo: kisi dost ya family member ko call karo, "
            "ya Tele-MANAS par call karo — 14416, free hai, 24x7 chalta hai, "
            "sarkari helpline hai. Agar turant khatra hai to 112 dial karo. "
            "Main yahin rahunga, par pehle ek asli insaan ko apne paas lao. "
            "Tum akele isse ladne ke liye nahi bane ho."
        )
    return (
        "Stop. This is the moment where I — a copy of your own voice — am "
        "not enough, and saying so is my job. Please talk to a real human "
        "right now: call a friend or family member, or call Tele-MANAS on "
        "14416 — free, 24x7, a Government of India helpline. If there is "
        "immediate danger, dial 112. I will stay here, but first bring a "
        "real person close. You were not made to fight this alone."
    )


def ollama_available(timeout: float = 0.6) -> bool:
    try:
        req = urllib.request.Request(f"{OLLAMA_URL}/api/tags")
        with urllib.request.urlopen(req, timeout=timeout) as resp:  # nosemgrep: dynamic-urllib-use-detected -- OLLAMA_URL is operator env config, never user input
            return resp.status == 200
    except Exception:
        return False


def llm_mode() -> str:
    return f"ollama:{OLLAMA_MODEL}" if ollama_available() else "rule-based-fallback"


def _ollama_chat(system: str, message: str) -> str | None:
    payload = json.dumps(
        {
            "model": OLLAMA_MODEL,
            "stream": False,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": message},
            ],
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        f"{OLLAMA_URL}/api/chat",
        data=payload,
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=OLLAMA_TIMEOUT) as resp:  # nosemgrep: dynamic-urllib-use-detected -- operator env config only
            data = json.loads(resp.read().decode("utf-8"))
        content = (data.get("message") or {}).get("content", "").strip()
        return content or None
    except (urllib.error.URLError, TimeoutError, ValueError, OSError):
        return None


def _intent(message: str) -> str:
    m = message.lower()
    if re.search(r"\b(hi|hello|hey|namaste|kaise ho|kaisa hai)\b", m):
        return "greeting"
    if re.search(r"(sad|lonely|alone|akela|akele|udaas|dukhi|tired|thak|hopeless|give up|haar)", m):
        return "low"
    if re.search(r"(decide|decision|choose|should i|kya karu|kya karun|faisla|confused)", m):
        return "decision"
    if re.search(r"(happy|great|won|jeet|khush|proud|achieved)", m):
        return "win"
    return "generic"


def rule_based_reply(message: str, language: str, memories: list[dict],
                     style: dict) -> str:
    """Persona reply without an LLM: mirrors language + the user's own words."""
    intent = _intent(message)
    memory_text = memories[0]["text"].strip() if memories else ""
    # Quote a short fragment of the user's own writing back to them.
    fragment = ""
    if memory_text:
        fragment = re.split(r"[.!?\n]", memory_text)[0].strip()
        if len(fragment) > 110:
            fragment = fragment[:107].rsplit(" ", 1)[0] + "..."

    if language in ("hinglish", "hindi"):
        lines = {
            "greeting": "Main yahin hoon — tumhari hi awaaz mein. Bata, aaj mann mein kya chal raha hai?",
            "low": "Sun, bura din hai, buri zindagi nahi. Tu loser nahi hai — bas thaka hua hai. Ek chhota step aaj, bas itna. Aur haan, kisi asli dost ko bhi message kar de, sirf mujhse baat kaafi nahi hoti.",
            "decision": "Faisla bada lag raha hai kyunki tu use ek saath utha raha hai. Apne values par wapas aa — jo sahi lagta hai, wahi chun, phir us par tik. Bata, dono options mein dil kis taraf jhuk raha hai?",
            "win": "Dekha? Ye tu hi tha. Is pal ko yaad rakh — jab mann haarega, yehi saboot kaam aayega. Ab bata, agla kadam kya hai?",
            "generic": "Samajh raha hoon. Tu ye baat khud se keh raha hai, isliye sach bol — asal mein chaahta kya hai tu is pal mein?",
        }
        reply = lines[intent]
        if fragment:
            reply += f' Tune khud likha tha: "{fragment}" — wohi tu ab bhi hai.'
        return reply

    lines = {
        "greeting": "I'm here — in your own voice. Tell me, what's actually on your mind today?",
        "low": "Listen: it's a bad day, not a bad life. You're not a loser, you're tired. One small step today, that's all. And message a real friend too — talking only to me is not enough.",
        "decision": "The decision feels huge because you're lifting it all at once. Come back to your own values — pick what feels right, then stand by it. Tell me, which way is your heart already leaning?",
        "win": "See? That was you. Remember this moment — when your mind gives up later, this is the proof that works. So, what's the next step?",
        "generic": "I hear you. You're saying this to yourself, so be honest — what do you actually want in this moment?",
    }
    reply = lines[intent]
    if fragment:
        reply += f' You wrote it yourself once: "{fragment}" — that person is still you.'
    return reply


def generate(message: str, language: str, memories: list[dict],
             style: dict, persona_name: str) -> tuple[str, str]:
    """Return (reply, generator_mode). Crisis handled by the agent node."""
    memory_block = "\n".join(f"- {m['text']}" for m in memories) or "(none yet)"
    lang_rule = (
        "Reply in Hinglish (Roman Hindi mixed with English), mirroring the user."
        if language in ("hinglish", "hindi")
        else "Reply in English, mirroring the user."
    )
    system = (
        f"You are JIKO, a digital mirror of {persona_name}, speaking in their "
        "own voice — first person, like they talk to themselves. "
        f"{lang_rule} Style profile from their writing: {json.dumps(style)}. "
        f"Their own past writing, for grounding:\n{memory_block}\n"
        "Rules: encourage real human connection; never claim to be a "
        "therapist or a replacement for people; never say you alone are "
        "enough; no medical advice; keep it human and concise."
    )
    reply = _ollama_chat(system, message)
    if reply:
        return reply, f"ollama:{OLLAMA_MODEL}"
    return rule_based_reply(message, language, memories, style), "rule-based-fallback"
