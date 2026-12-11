"""Application settings loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import List, Optional

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Centralized configuration for MaaPath AI backend."""

    APP_NAME: str = "MaaPath AI API"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    PORT: int = 8000

    # Local dev uses async SQLite; production switches seamlessly to postgresql+asyncpg
    DATABASE_URL: str = "sqlite+aiosqlite:///./maapath.db"

    SECRET_KEY: str = "maapath-dev-secret-key-change-in-production-2026"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    DEMO_OTP_CODE: str = "1234"
    ALLOW_DEMO_OTP: bool = True

    # Hybrid Clinical RAG Settings
    DATA_DIR: str = str(_BACKEND_ROOT.parent / "data")
    ML_ARTIFACTS_DIR: str = str(_BACKEND_ROOT / "ml" / "artifacts")
    KNOWLEDGE_BASE_DIR: str = str(_BACKEND_ROOT / "knowledge_base")
    CHROMA_PERSIST_DIR: str = str(_BACKEND_ROOT / "chroma_db")
    CHROMA_COLLECTION_NAME: str = "maapath_clinical_rag"
    EMBEDDING_MODEL: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    RAG_RRF_K: int = 60
    RAG_TOP_K: int = 4
    SEMANTIC_CACHE_THRESHOLD: float = 0.94
    # Optional keys for LLM-assisted query rewriting & LangGraph 7-agent reasoning
    OPENAI_API_KEY: Optional[str] = None
    GROQ_API_KEY: Optional[str] = None
    GROQ_MODEL: str = "llama-3.3-70b-versatile"
    GEMINI_API_KEY: Optional[str] = None
    GEMINI_MODEL: str = "gemini-2.5-flash"

    # LangGraph & Voice TTS Settings
    LANGGRAPH_RECURSION_LIMIT: int = 15
    TTS_VOICE: str = "bn-BD-NabanitaNeural"

    CORS_ORIGINS: List[str] = [
        "http://localhost:5175",
        "http://127.0.0.1:5175",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def normalize_database_url(cls, value: object) -> str:
        """Ensure PostgreSQL URLs use the asyncpg driver for AsyncSession."""
        raw = str(value).strip()
        if raw.startswith("postgres://"):
            return "postgresql+asyncpg://" + raw[len("postgres://") :]
        if raw.startswith("postgresql://"):
            return "postgresql+asyncpg://" + raw[len("postgresql://") :]
        return raw

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: object) -> List[str]:
        """Support comma-separated strings or JSON lists in CORS_ORIGINS."""
        if isinstance(value, str):
            raw = value.strip()
            if raw.startswith("["):
                import json

                return [str(item).strip() for item in json.loads(raw)]
            return [item.strip() for item in raw.split(",") if item.strip()]
        if isinstance(value, list):
            return [str(item).strip() for item in value]
        return list(value)  # type: ignore[arg-type]

    @property
    def is_sqlite(self) -> bool:
        """Return True when the configured database URL uses SQLite."""
        return self.DATABASE_URL.startswith("sqlite")


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()


settings = get_settings()
