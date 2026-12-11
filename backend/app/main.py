"""FastAPI application entrypoint for MaaPath AI."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.agents.graph import compile_maapath_graph
from app.core.config import settings
from app.db.database import AsyncSessionLocal, async_engine, init_db
from app.db.seed import seed_demo_data
from app.routers.admin import router as admin_router
from app.routers.auth import router as auth_router
from app.routers.chat import router as chat_router
from app.routers.chw import router as chw_router
from app.routers.mother import router as mother_router
from app.routers.records import router as records_router
from app.routers.sos import router as sos_router
from app.services.data_parsers import get_hospitals_service, get_nutrition_service
from app.services.rag_service import get_rag_service
from ml.predictors import get_risk_service


@asynccontextmanager
async def lifespan(app_instance: FastAPI):
    """Initialize DB, seed demo mother, load ML models & datasets, warm up RAG, and compile LangGraph once."""
    await init_db()
    async with AsyncSessionLocal() as session:
        await seed_demo_data(session)

    app_instance.state.risk_service = get_risk_service()
    app_instance.state.hospitals_service = get_hospitals_service()
    app_instance.state.nutrition_service = get_nutrition_service()
    get_rag_service().ensure_ready()
    app_instance.state.maapath_graph = compile_maapath_graph()
    yield
    await async_engine.dispose()


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Maternal & Newborn Safety Navigator Backend (FastAPI + Async SQLAlchemy)",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(chat_router)
app.include_router(mother_router)
app.include_router(records_router)
app.include_router(sos_router)
app.include_router(chw_router)
app.include_router(admin_router)


@app.get("/", tags=["System"])
async def root() -> dict[str, object]:
    """Service root metadata."""
    return {
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "environment": settings.ENVIRONMENT,
        "docs_url": "/docs",
    }


@app.get("/health", tags=["System"])
async def health_check() -> dict[str, object]:
    """Health check endpoint for monitoring and local verification."""
    return {
        "status": "ok",
        "database_backend": "sqlite" if settings.is_sqlite else "postgresql",
        "cors_origins": settings.CORS_ORIGINS,
    }
