"""Integration tests for MaaPath AI FastAPI foundation, seeding, and /api/auth."""

from datetime import date, timedelta
import os
from pathlib import Path
import tempfile

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

# Point DATABASE_URL to an isolated temporary SQLite DB before importing app modules
_TEST_DB_FILE = Path(tempfile.gettempdir()) / "maapath_test_foundation.db"
if _TEST_DB_FILE.exists():
    _TEST_DB_FILE.unlink()
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{_TEST_DB_FILE}"

from app.core.security import decode_access_token  # noqa: E402
from app.db.database import AsyncSessionLocal, async_engine, init_db  # noqa: E402
from app.db.models import AncEpiSchedule, Mother, VitalsLog  # noqa: E402
from app.db.seed import DEMO_MOTHER_ID, seed_demo_data  # noqa: E402
from app.main import app  # noqa: E402


@pytest_asyncio.fixture(scope="module", autouse=True)
async def setup_test_db():
    await init_db()
    async with AsyncSessionLocal() as session:
        await seed_demo_data(session)
    yield
    await async_engine.dispose()
    if _TEST_DB_FILE.exists():
        _TEST_DB_FILE.unlink()


@pytest.mark.asyncio
async def test_health_and_cors_preflight():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.get("/health")
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "ok"
        assert body["database_backend"] == "sqlite"
        assert "http://localhost:5175" in body["cors_origins"]

        preflight = await client.options(
            "/api/auth/send-otp",
            headers={
                "Origin": "http://localhost:5175",
                "Access-Control-Request-Method": "POST",
            },
        )
        assert preflight.status_code == 200
        assert preflight.headers.get("access-control-allow-origin") == "http://localhost:5175"


@pytest.mark.asyncio
async def test_demo_mother_seeded_idempotently():
    async with AsyncSessionLocal() as session:
        await seed_demo_data(session)  # second run must stay idempotent
        mother = await session.scalar(select(Mother).where(Mother.id == DEMO_MOTHER_ID))
        assert mother is not None
        assert mother.name == "সামিয়া আক্তার"
        assert mother.husband_name == "রাফি"
        assert mother.gestational_week == 24

        vitals = await session.scalars(select(VitalsLog).where(VitalsLog.mother_id == DEMO_MOTHER_ID))
        assert len(vitals.all()) == 1

        schedules = await session.scalars(
            select(AncEpiSchedule).where(AncEpiSchedule.mother_id == DEMO_MOTHER_ID)
        )
        rows = schedules.all()
        assert any(r.type == "ANC" for r in rows)
        assert any(r.type == "EPI" for r in rows)


@pytest.mark.asyncio
async def test_send_and_verify_otp_with_demo_code():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        bad = await client.post("/api/auth/send-otp", json={"phone": "12345"})
        assert bad.status_code == 422

        sent = await client.post("/api/auth/send-otp", json={"phone": "01711-000412"})
        assert sent.status_code == 200
        assert sent.json()["phone"] == "01711000412"

        bad_otp = await client.post(
            "/api/auth/verify-otp",
            json={"phone": "01711000412", "otp_code": "0000", "role": "mother"},
        )
        assert bad_otp.status_code == 401

        ok = await client.post(
            "/api/auth/verify-otp",
            json={"phone": "01711000412", "otp_code": "1234", "role": "mother"},
        )
        assert ok.status_code == 200
        data = ok.json()
        assert data["is_registered"] is True
        assert data["mother_id"] == DEMO_MOTHER_ID
        assert data["role"] == "mother"
        assert data["mother"]["name"] == "সামিয়া আক্তার"

        claims = decode_access_token(data["access_token"])
        assert claims["mother_id"] == DEMO_MOTHER_ID
        assert claims["role"] == "mother"

        me = await client.get(
            "/api/auth/me",
            headers={"Authorization": f"Bearer {data['access_token']}"},
        )
        assert me.status_code == 200
        assert me.json()["id"] == DEMO_MOTHER_ID


@pytest.mark.asyncio
async def test_register_mother_auto_calculates_edd_and_seeds_schedules():
    lmp = date.today() - timedelta(weeks=20)
    expected_edd = lmp + timedelta(days=280)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.post(
            "/api/auth/register-mother",
            json={
                "name": "তাসলিমা খাতুন",
                "age": 25,
                "phone": "01718554433",
                "lmp_date": lmp.isoformat(),
                "blood_group": "O+",
                "area": "সাভার, ঢাকা",
                "husband_name": "মোস্তফা কামাল",
                "husband_phone": "01819223344",
                "sms_alerts_enabled": True,
            },
        )
        assert res.status_code == 201
        body = res.json()
        assert body["mother"]["gestational_week"] == 20
        assert body["mother"]["edd_date"] == expected_edd.isoformat()
        assert body["role"] == "mother"
        assert any(s["type"] == "ANC" for s in body["schedules"])
        assert any(s["type"] == "EPI" for s in body["schedules"])

        claims = decode_access_token(body["access_token"])
        assert claims["mother_id"] == body["mother_id"]

        dup = await client.post(
            "/api/auth/register-mother",
            json={
                "name": "তাসলিমা খাতুন",
                "age": 25,
                "phone": "01718554433",
                "approx_month": 5,
                "husband_name": "মোস্তফা কামাল",
                "husband_phone": "01819223344",
            },
        )
        assert dup.status_code == 409
