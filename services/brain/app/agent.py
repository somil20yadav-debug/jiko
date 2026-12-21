"""JIKO agent flow: plan -> retrieve memory -> style check -> generate
-> self-critique.

Real path: a compiled LangGraph ``StateGraph`` when langgraph is installed
(requirements-ml.txt). Fallback: the exact same node functions run
sequentially. Either way the chat endpoint runs this graph/pipeline, and
the active mode is reported in ``GET /health`` and in every chat response.
"""

from __future__ import annotations

import re
from typing import TypedDict

from . import llm
from .memory import VectorMemory
from .stylometry import detect_language


class AgentState(TypedDict, total=False):
    message: str
    persona_name: str
    style: dict
    memory: VectorMemory
    language: str
    crisis: bool
    plan: str
    memories: list
    style_notes: list
    reply: str
    generator: str
    critique: list
    trace: list
    turn: int
    history: list


# --- nodes (shared by LangGraph and the sequential fallback) ---------------

def plan_node(state: AgentState) -> AgentState:
    language = detect_language(state["message"])
    crisis = llm.is_crisis(state["message"])
    state["language"] = language
    state["crisis"] = crisis
    state["plan"] = (
        "crisis: stop persona, point to real human + Tele-MANAS 14416/112"
        if crisis
        else f"mirror {language}, ground reply in retrieved memory, "
        "encourage real human connection"
    )
    state.setdefault("trace", []).append("plan")
    return state


def retrieve_node(state: AgentState) -> AgentState:
    state["memories"] = state["memory"].search(state["message"], k=3)
    state.setdefault("trace", []).append("retrieve_memory")
    return state


def style_check_node(state: AgentState) -> AgentState:
    style = state.get("style") or {}
    notes = [f"reply language: {state['language']}"]
    avg = style.get("avg_sentence_words")
    if avg:
        notes.append(
            "short sentences" if avg < 10 else "longer, flowing sentences"
        )
    if style.get("top_words"):
        notes.append(f"voice words: {', '.join(style['top_words'][:5])}")
    state["style_notes"] = notes
    state.setdefault("trace", []).append("style_check")
    return state


def generate_node(state: AgentState) -> AgentState:
    if state.get("crisis"):
        state["reply"] = llm.crisis_reply(state["language"])
        state["generator"] = "crisis-safety"
    else:
        reply, generator = llm.generate(
            message=state["message"],
            language=state["language"],
            memories=state.get("memories", []),
            style=state.get("style") or {},
            persona_name=state.get("persona_name") or "you",
            turn=state.get("turn", 0),
            history=state.get("history"),
        )
        state["reply"] = reply
        state["generator"] = generator
    state.setdefault("trace", []).append("generate")
    return state


def self_critique_node(state: AgentState) -> AgentState:
    reply = state.get("reply", "")
    critique: list[str] = []
    lowered = reply.lower()
    for phrase in llm.BANNED_PHRASES:
        if phrase in lowered:
            critique.append(f"banned phrase removed: {phrase!r}")
            reply = (
                llm.crisis_reply(state["language"])
                if state.get("crisis")
                else llm.rule_based_reply(
                    state["message"], state["language"],
                    state.get("memories", []), state.get("style") or {},
                    state.get("turn", 0), state.get("history"),
                )
            )
            break
    if state.get("crisis"):
        for required in ("14416", "112"):
            if required not in reply:
                critique.append(f"crisis number missing, restored: {required}")
                reply = llm.crisis_reply(state["language"])
    # Devanagari wale ko Roman jawab gaya to woh mirror nahi hai:
    # LLM ne script badli ho to rule-based Devanagari jawab hi jayega.
    if state.get("language") == "hindi" and \
            len(re.findall(r"[\u0900-\u097F]", reply)) < 10:
        critique.append("hindi reply not in Devanagari, replaced")
        reply = (
            llm.crisis_reply(state["language"])
            if state.get("crisis")
            else llm.rule_based_reply(
                state["message"], state["language"],
                state.get("memories", []), state.get("style") or {},
                state.get("turn", 0), state.get("history"),
            )
        )
    if not critique:
        critique.append("ok: no banned claims, language mirrored")
    state["reply"] = reply
    state["critique"] = critique
    state.setdefault("trace", []).append("self_critique")
    return state


NODES = [
    ("plan", plan_node),
    ("retrieve_memory", retrieve_node),
    ("style_check", style_check_node),
    ("generate", generate_node),
    ("self_critique", self_critique_node),
]

_compiled_graph = None
_graph_failed = False


def agent_mode() -> str:
    if _compiled_graph is not None:
        return "langgraph"
    if _graph_failed:
        return "sequential-fallback"
    try:
        import langgraph  # noqa: F401

        return "langgraph"
    except Exception:
        return "sequential-fallback"


def _build_graph():
    """Compile the real LangGraph StateGraph; None if langgraph absent."""
    global _compiled_graph, _graph_failed
    if _compiled_graph is not None or _graph_failed:
        return _compiled_graph
    try:
        from langgraph.graph import END, START, StateGraph

        graph = StateGraph(AgentState)
        for name, fn in NODES:
            graph.add_node(name, fn)
        graph.add_edge(START, NODES[0][0])
        for (name, _), (next_name, _) in zip(NODES, NODES[1:]):
            graph.add_edge(name, next_name)
        graph.add_edge(NODES[-1][0], END)
        _compiled_graph = graph.compile()
    except Exception:
        _compiled_graph = None
        _graph_failed = True
    return _compiled_graph


def run_agent(message: str, persona_name: str, style: dict,
              memory: VectorMemory, turn: int = 0,
              history: list | None = None) -> AgentState:
    state: AgentState = {
        "message": message,
        "persona_name": persona_name,
        "style": style,
        "memory": memory,
        "trace": [],
        "turn": turn,
        "history": history or [],
    }
    graph = _build_graph()
    if graph is not None:
        try:
            return graph.invoke(state)
        except Exception:
            pass  # wahi nodes neeche sequential chalenge
    for _name, fn in NODES:  # same nodes, sequential fallback
        state = fn(state)
    return state
