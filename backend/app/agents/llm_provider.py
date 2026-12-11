"""LangChain LLM provider supporting Groq (llama-3.3-70b-versatile), Gemini, and Mock fallback."""

from __future__ import annotations

from typing import Any, Callable, Optional, Tuple

from langchain_core.messages import HumanMessage, SystemMessage

from app.core.config import settings


def resolve_llm_provider() -> Tuple[Optional[Any], str]:
    """Return (LangChain ChatModel | None, mode_name) based on configured API keys."""
    if settings.GROQ_API_KEY:
        try:
            from langchain_groq import ChatGroq

            llm = ChatGroq(
                model=settings.GROQ_MODEL,
                api_key=settings.GROQ_API_KEY,
                temperature=0.2,
                max_tokens=700,
            )
            return llm, "groq"
        except Exception:
            pass

    if settings.GEMINI_API_KEY:
        try:
            from langchain_google_genai import ChatGoogleGenerativeAI

            llm = ChatGoogleGenerativeAI(
                model=settings.GEMINI_MODEL,
                google_api_key=settings.GEMINI_API_KEY,
                temperature=0.2,
            )
            return llm, "gemini"
        except Exception:
            pass

    return None, "mock"


async def invoke_llm_with_fallback(
    *,
    system_prompt: str,
    user_prompt: str,
    fallback_fn: Callable[[], str],
) -> Tuple[str, str]:
    """Invoke Groq/Gemini via LangChain, cleanly falling back to Mock Mode on missing key or error."""
    llm, mode = resolve_llm_provider()
    if llm is None:
        return fallback_fn(), "mock"

    try:
        response = await llm.ainvoke(
            [
                SystemMessage(content=system_prompt),
                HumanMessage(content=user_prompt),
            ]
        )
        content = getattr(response, "content", "")
        if isinstance(content, list):
            content = " ".join(str(part) for part in content)
        cleaned = str(content).strip()
        if cleaned:
            return cleaned, mode
    except Exception:
        # If configured Groq model is unavailable on project, try available fallback
        if mode == "groq":
            for fallback_model in ("qwen/qwen3.8-27b", "openai/gpt-oss-120b", "openai/gpt-oss-20b"):
                if fallback_model == settings.GROQ_MODEL:
                    continue
                try:
                    from langchain_groq import ChatGroq

                    alt = ChatGroq(
                        model=fallback_model,
                        api_key=settings.GROQ_API_KEY,
                        temperature=0.2,
                        max_tokens=700,
                    )
                    res = await alt.ainvoke(
                        [
                            SystemMessage(content=system_prompt),
                            HumanMessage(content=user_prompt),
                        ]
                    )
                    txt = str(getattr(res, "content", "")).strip()
                    if txt:
                        return txt, f"groq:{fallback_model}"
                except Exception:
                    continue

    return fallback_fn(), "mock"
