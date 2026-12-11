"""Integration and unit tests for Model A & B ML engines, dataset parsers, Semantic Cache, and wired endpoints."""

from __future__ import annotations

from pathlib import Path
from typing import Iterator

from fastapi.testclient import TestClient
import pytest

from app.core.config import settings
from app.services.data_parsers import BANGLADESHI_MATERNAL_FOODS, get_hospitals_service, get_nutrition_service
from app.services.rag_service import HybridClinicalRAGService, load_dataset_chunks
from ml.predictors import ClinicalRiskService


@pytest.fixture
def isolated_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    db_file = tmp_path / "ml_datasets_test.db"
    monkeypatch.setattr(settings, "DATABASE_URL", f"sqlite+aiosqlite:///{db_file}")

    from app.db import database as db_mod
    from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

    test_engine = create_async_engine(settings.DATABASE_URL, future=True)
    test_session_factory = async_sessionmaker(
        bind=test_engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )
    monkeypatch.setattr(db_mod, "async_engine", test_engine)
    monkeypatch.setattr(db_mod, "AsyncSessionLocal", test_session_factory)

    import app.main as main_mod

    monkeypatch.setattr(main_mod, "async_engine", test_engine)
    monkeypatch.setattr(main_mod, "AsyncSessionLocal", test_session_factory)

    with TestClient(main_mod.app) as client:
        yield client


def test_maternal_and_fetal_ml_models_with_shap() -> None:
    svc = ClinicalRiskService()
    assert svc.is_ready()

    low_res = svc.predict_maternal_risk(
        {"age": 24, "systolic_bp": 116, "diastolic_bp": 74, "blood_sugar": 5.8},
        hemoglobin=11.8,
    )
    assert low_res["risk_level"] in {"GREEN", "YELLOW"}
    assert len(low_res["shap_factors"]) == 3
    assert all("feature_bn" in f and "feature_en" in f for f in low_res["shap_factors"])

    high_res = svc.predict_maternal_risk(
        {"age": 34, "systolic_bp": 158, "diastolic_bp": 102, "blood_sugar": 13.5, "body_temp": 101.0},
        hemoglobin=8.5,
    )
    assert high_res["risk_level"] == "RED"
    assert high_res["probability"] >= 0.80
    assert high_res["model_source"] == "calibrated_xgb_lgbm_ensemble"

    fetal_normal = svc.predict_fetal_health(
        {"baseline value": 128.0, "accelerations": 0.005, "abnormal_short_term_variability": 24.0}
    )
    assert fetal_normal["fetal_status"] in {"Normal", "Suspect", "Pathological"}
    assert set(fetal_normal["probabilities"].keys()) == {"Normal", "Suspect", "Pathological"}
    assert len(fetal_normal["shap_factors"]) == 3


def test_hospitals_and_nutrition_parsers() -> None:
    hosp = get_hospitals_service()
    savar_summary = hosp.get_savar_analytics_summary()
    assert savar_summary["total_hospitals_bangladesh"] >= 500
    assert savar_summary["savar_upazila_hospitals"] >= 2
    savar_names = {f["name"] for f in savar_summary["savar_facilities"]}
    assert "Savar Upazila Health Complex, Dhaka" in savar_names

    assert len(BANGLADESHI_MATERNAL_FOODS) == 25
    nut = get_nutrition_service()
    foods = nut.get_bangladeshi_foods(anemia=True, limit=25)
    assert any(f["name_bn"] == "কচু শাক" for f in foods)
    low_sodium_recipes = nut.get_recommended_recipes(high_bp=True, limit=5)
    assert len(low_sodium_recipes) > 0
    assert all(r["low_sodium"] for r in low_sodium_recipes)


def test_dataset_chunk_loader_and_semantic_cache(tmp_path: Path) -> None:
    ds_chunks = load_dataset_chunks(settings.DATA_DIR)
    # 487 MedQuAD maternal rows + 20,000 Maternal Health QA rows
    assert len(ds_chunks) >= 20400

    rag = HybridClinicalRAGService(
        kb_dir=settings.KNOWLEDGE_BASE_DIR,
        persist_dir=tmp_path / "chroma_cache_test",
        collection_name="test_semantic_cache",
    )
    rag.ingest(reset=True, include_datasets=False)

    first = rag.retrieve("খিঁচুনি হলে করণীয় কী?", top_k=3)
    assert first["cache_hit"] is False
    second = rag.retrieve("খিঁচুনি হলে করণীয় কী?", top_k=3)
    assert second["cache_hit"] is True
    assert second["cache_similarity"] is not None
    assert second["cache_similarity"] >= settings.SEMANTIC_CACHE_THRESHOLD


def test_wired_endpoints_with_ml_and_csvs(isolated_client: TestClient) -> None:
    doc_res = isolated_client.get("/api/admin/doctor-view/MP-BD-2026-0412")
    assert doc_res.status_code == 200
    doc_data = doc_res.json()
    assert doc_data["profile"]["model_source"] == "calibrated_xgb_lgbm_ensemble"
    assert len(doc_data["shap_factors"]) > 0

    fetal_res = isolated_client.post(
        "/api/admin/fetal-risk",
        json={"baseline value": 132.0, "accelerations": 0.004, "prolongued_decelerations": 0.0},
    )
    assert fetal_res.status_code == 200
    assert fetal_res.json()["fetal_status"] in {"Normal", "Suspect", "Pathological"}

    savar_res = isolated_client.get("/api/admin/analytics/savar")
    assert savar_res.status_code == 200
    infra = savar_res.json()["hospital_infrastructure"]
    assert infra["savar_upazila_hospitals"] >= 2

    sos_res = isolated_client.post(
        "/api/sos/trigger",
        json={"mother_id": "MP-BD-2026-0412", "trigger_sign": "severe_headache"},
    )
    assert sos_res.status_code == 201
    hosp_names = [h["name_en"] for h in sos_res.json()["nearest_hospitals"]]
    assert any("Savar Upazila Health Complex" in name for name in hosp_names)

    diet_res = isolated_client.post(
        "/api/mother/diet-plan",
        json={"mother_id": "MP-BD-2026-0412", "language": "bn"},
    )
    assert diet_res.status_code == 200
    plan = diet_res.json()["meal_plan"]
    assert len(plan["bangladeshi_local_foods"]) > 0
    assert len(plan["recommended_recipes"]) > 0

    # Verify Admin login-overview counts after OTP login
    otp_res = isolated_client.post(
        "/api/auth/verify-otp",
        json={"phone": "01711000412", "otp_code": "1234", "role": "mother"},
    )
    assert otp_res.status_code == 200
    login_ov = isolated_client.get("/api/admin/login-overview")
    assert login_ov.status_code == 200
    ov_data = login_ov.json()
    assert ov_data["summary"]["logged_in_count"] >= 1
    assert ov_data["summary"]["logged_in_mothers_count"] >= 1
    assert ov_data["summary"]["total_registered_mothers"] >= 1
    assert any(a["is_logged_in"] for a in ov_data["registered_accounts"])
