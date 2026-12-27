"""Automated multi-turn conversational intelligence & grounding evaluation for LISA (Qwen2.5-1.5B + RAG)."""

from __future__ import annotations

import json
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from server.lisa_voice_agent.lisa_knowledge_rag import ConversationMemoryState  # noqa: E402
from server.lisa_voice_agent.lisa_pipecat_server import (  # noqa: E402
    DEFAULT_GGUF_PATH,
    DEFAULT_LLAMA_SERVER,
    LlamaServerManager,
)

RESULTS_PATH = Path(__file__).resolve().parent / "benchmarks" / "eval_conversation_results.json"


def _chat_completion(base_url: str, messages: list[dict[str, str]], max_tokens: int = 150) -> tuple[str, float]:
    t0 = time.perf_counter()
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    payload = json.dumps(
        {
            "model": "qwen2.5-1.5b-instruct-q4_k_m",
            "messages": messages,
            "temperature": 0.25,
            "max_tokens": max_tokens,
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        f"{base_url.rstrip('/')}/chat/completions",
        data=payload,
        headers={"Content-Type": "application/json", "Authorization": "Bearer local-qwen-key"},
        method="POST",
    )
    with opener.open(req, timeout=45) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 1)
    text = data["choices"][0]["message"]["content"].strip()
    return text, elapsed_ms


def run_unit_checks() -> dict:
    mem = ConversationMemoryState(audience_mode="student", language="en")
    c1 = mem.retrieve_for_query("Someone asked me to scan a QR code on OLX to receive money")
    assert c1["primary"]["id"] == "chapter-upi"

    for phrase, expected_type in [
        ("Explain that again.", "explain_again"),
        ("What did you mean by the second point?", "clarify_point"),
        ("Give me an example.", "example"),
        ("Continue.", "continue"),
        ("How is this different?", "compare"),
        ("What should I do now?", "action_now"),
    ]:
        mem.last_assistant_text = "1. Never scan a QR code to receive money. 2. Decline unexpected collect requests right away."
        res = mem.retrieve_for_query(phrase)
        assert res["primary"]["id"] == "chapter-upi", f"Lost active topic on '{phrase}': got {res['primary']['id']}"
        assert res["followup_type"] == expected_type, f"Wrong intent for '{phrase}': {res['followup_type']}"

    # Long session compression check (8 turns -> max_recent_messages=6 + summary)
    history = []
    for i in range(5):
        history.append({"role": "user", "content": f"Question {i}: tell me about UPI safety rule {i}"})
        history.append({"role": "assistant", "content": f"Answer {i}: Never share your UPI PIN to receive cash."})
    compacted = mem.compact_openai_messages(history, "Continue.", max_recent_messages=6)
    assert len(compacted) == 7  # 1 system + 6 recent messages
    assert "Earlier Summary:" in compacted[0]["content"]
    return {"status": "passed", "checks": ["active_topic_sticky", "all_6_followups", "long_session_summary"]}


def run_live_llm_eval() -> dict:
    llama = LlamaServerManager(gguf_path=DEFAULT_GGUF_PATH, exe_path=DEFAULT_LLAMA_SERVER, port=8082)
    llama.start(timeout_s=45.0)
    try:
        scenarios = []

        # Connected 8-turn Student English session (UPI + all 6 required follow-ups + early recall)
        mem = ConversationMemoryState(audience_mode="student", language="en")
        history: list[dict[str, str]] = []
        turns_en = [
            "An OLX buyer sent me a QR code to scan so I can receive 4000 rupees. Is it safe?",
            "Explain that again.",
            "Give me an example.",
            "What did you mean by the second point?",
            "Continue.",
            "How is this different?",
            "What should I do now?",
            "Remember the buyer amount I mentioned at the start—what should I do instead with OLX payments?",
        ]
        en_log = []
        for idx, user_msg in enumerate(turns_en, start=1):
            history.append({"role": "user", "content": user_msg})
            msgs = mem.compact_openai_messages(history, user_msg, max_recent_messages=6)
            reply, ms = _chat_completion(llama.base_url, msgs)
            history.append({"role": "assistant", "content": reply})
            mem.record_turn(user_msg, reply, interrupted=(idx == 4))
            en_log.append(
                {
                    "turn": idx,
                    "user": user_msg,
                    "active_chapter": mem.active_chapter_id,
                    "has_summary": bool(mem.rolling_summary),
                    "prompt_msg_count": len(msgs),
                    "ms": ms,
                    "reply": reply,
                }
            )
        scenarios.append({"name": "connected_8turn_en_upi", "turns": en_log})

        # Connected Senior Hindi 3-turn session
        mem_hi = ConversationMemoryState(audience_mode="senior", language="hi")
        hist_hi: list[dict[str, str]] = []
        hi_log = []
        for idx, msg in enumerate(
            [
                "कोई व्यक्ति वीडियो कॉल पर खुद को पुलिस बताकर डिजिटल अरेस्ट की धमकी दे रहा है।",
                "उदाहरण देकर सरल भाषा में समझाएं।",
                "अब मुझे तुरंत क्या करना चाहिए?",
            ],
            start=1,
        ):
            hist_hi.append({"role": "user", "content": msg})
            msgs = mem_hi.compact_openai_messages(hist_hi, msg, max_recent_messages=6)
            reply, ms = _chat_completion(llama.base_url, msgs)
            hist_hi.append({"role": "assistant", "content": reply})
            mem_hi.record_turn(msg, reply)
            hi_log.append({"turn": idx, "user": msg, "ms": ms, "reply": reply})
        scenarios.append({"name": "connected_3turn_hi_digital_arrest", "turns": hi_log})

        # Connected Kids Kannada 2-turn session
        mem_kn = ConversationMemoryState(audience_mode="junior", language="kn")
        hist_kn: list[dict[str, str]] = []
        kn_log = []
        for idx, msg in enumerate(
            [
                "ನನ್ನ ಫೋನ್‌ಗೆ ಉಚಿತ ಗೇಮ್ ಕಾಯಿನ್ ಲಿಂಕ್ ಬಂದಿದೆ, ಕ್ಲಿಕ್ ಮಾಡಬಹುದೇ?",
                "ಈಗ ನಾನು ಏನು ಮಾಡಬೇಕು?",
            ],
            start=1,
        ):
            hist_kn.append({"role": "user", "content": msg})
            msgs = mem_kn.compact_openai_messages(hist_kn, msg, max_recent_messages=6)
            reply, ms = _chat_completion(llama.base_url, msgs)
            hist_kn.append({"role": "assistant", "content": reply})
            mem_kn.record_turn(msg, reply)
            kn_log.append({"turn": idx, "user": msg, "ms": ms, "reply": reply})
        scenarios.append({"name": "connected_2turn_kn_phishing", "turns": kn_log})

        return {"status": "completed", "scenarios": scenarios}
    finally:
        llama.stop()


def main():
    unit = run_unit_checks()
    print("[Unit RAG/Memory]", json.dumps(unit))
    live = run_live_llm_eval()
    report = {"unit": unit, "live": live}
    RESULTS_PATH.parent.mkdir(parents=True, exist_ok=True)
    RESULTS_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    for sc in live["scenarios"]:
        print(f"\n=== {sc['name']} ===")
        for t in sc["turns"]:
            print(f"T{t['turn']} ({t['ms']} ms) U: {t['user']}")
            print(f"  -> A: {t['reply']}")


if __name__ == "__main__":
    main()
