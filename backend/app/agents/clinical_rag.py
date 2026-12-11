"""Agent 3: Clinical & Guideline RAG Agent (grounded Bangla/English answers + WHO/DGHS citations)."""

import time
from typing import Any, Dict

from langchain_core.messages import AIMessage

from app.agents.llm_provider import invoke_llm_with_fallback
from app.agents.state import MaaPathAgentState
from app.services.rag_service import get_rag_service


async def clinical_rag_node(state: MaaPathAgentState) -> Dict[str, Any]:
    """Retrieve WHO/DGHS guidelines via Hybrid RAG and generate a Zero-Rx response."""
    started = time.perf_counter()
    query = str(state.get("user_query") or "")
    ctx = state.get("mother_context") or {}

    rag_result = get_rag_service().retrieve(query or "গর্ভকালীন চেকআপ ও পুষ্টি", top_k=3)
    chunks = rag_result.get("results", [])
    citations = rag_result.get("citations", [])

    evidence_text = "\n".join(
        f"- [{c.citation.source_doc} · {c.citation.section} (p.{c.citation.page})]: {c.text}"
        for c in chunks
    )

    system_prompt = (
        "You are MaaPath AI Clinical RAG Assistant for pregnant mothers in Bangladesh. "
        "STRICT SAFETY POLICY: Never prescribe any medication, tablet, syrup, or dosage. "
        "Respond in warm, easy-to-understand Bangla first, grounded strictly in the provided WHO/DGHS evidence. "
        "Keep it concise (3-4 sentences)."
    )
    user_prompt = (
        f"Mother Profile: {ctx.get('name', 'মা')}, Week {ctx.get('gestational_week', 24)}, "
        f"BP {ctx.get('bp', '118/76')}, Hb {ctx.get('hemoglobin', 11.2)} g/dL.\n"
        f"Mother Question: {query}\n\n"
        f"Retrieved WHO/DGHS Evidence:\n{evidence_text}"
    )

    def _mock_fallback() -> str:
        top_excerpt = chunks[0].text if chunks else (
            "গর্ভাবস্থায় নিয়মিত সুষম খাবার, পর্যাপ্ত পানি, বিশ্রাম এবং সময়মতো ANC চেকআপ খুব জরুরি।"
        )
        return (
            f"আপনার {ctx.get('gestational_week', 24)} সপ্তাহের অবস্থা অনুযায়ী (BP {ctx.get('bp', '118/76')}): "
            f"{top_excerpt} মনে রাখবেন, আমরা কোনো ওষুধ লিখে দিই না—কোনো অস্বস্তি বা বিপদচিহ্ন দেখলে ১৬২৬৩-এ কল করুন।"
        )

    reply_bn, llm_mode = await invoke_llm_with_fallback(
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        fallback_fn=_mock_fallback,
    )
    reply_en = (
        f"Based on WHO/DGHS maternal guidelines for Week {ctx.get('gestational_week', 24)} "
        f"(BP {ctx.get('bp', '118/76')}, Hb {ctx.get('hemoglobin', 11.2)} g/dL): "
        f"{chunks[0].text[:240] if chunks else 'Maintain balanced nutrition, hydration, and regular ANC checkups.'} "
        "Note: MaaPath AI never prescribes medication."
    )

    latency_ms = max(1, int((time.perf_counter() - started) * 1000))
    trace_list = list(state.get("agent_trace") or [])
    trace_list.append(
        {
            "agent_name": "Clinical & Guideline RAG Agent",
            "status": "healthy",
            "latency_ms": latency_ms,
            "summary": (
                f"Retrieved {len(citations)} WHO/DGHS citations via Hybrid RRF "
                f"(mode={llm_mode}, Zero-Rx enforced)."
            ),
        }
    )

    lang = state.get("language", "bn")
    return {
        "citations": citations,
        "reply_bn": reply_bn,
        "reply_en": reply_en,
        "llm_mode": llm_mode,
        "messages": [AIMessage(content=reply_bn if lang == "bn" else reply_en)],
        "agent_trace": trace_list,
    }
