"""Offline ingestion CLI for MaaPath AI Hybrid Clinical RAG (Protocols + MedQuAD + Maternal QA 20K)."""

from __future__ import annotations

import argparse
from pathlib import Path
import sys
import time

# Allow running directly as `python scripts/ingest_all.py` from repo root or backend/
BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import settings
from app.services.data_parsers import get_hospitals_service, get_nutrition_service
from app.services.rag_service import get_rag_service


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingest all clinical guidelines, MedQuAD, and Maternal QA 20K into ChromaDB + BM25.")
    parser.add_argument("--reset", action="store_true", help="Drop existing ChromaDB collection before re-ingesting.")
    parser.add_argument("--query", type=str, default=None, help="Optional test query to run after ingestion.")
    args = parser.parse_args()

    t0 = time.perf_counter()
    rag = get_rag_service()
    existing_count = rag._ensure_chroma_collection().count() if not args.reset else 0
    if not args.reset and existing_count >= 20000 and rag._chunks_cache_path.exists():
        rag.ensure_ready()
        count = existing_count
    else:
        count = rag.ingest(reset=args.reset, include_datasets=True, data_dir=settings.DATA_DIR, batch_size=500)
    elapsed = round(time.perf_counter() - t0, 2)

    hospitals = get_hospitals_service().get_savar_analytics_summary()
    nutrition = get_nutrition_service()
    print(f"Ingested {count} total clinical RAG chunks into ChromaDB + BM25 in {elapsed}s")
    print(f"Hospitals parsed: {hospitals['total_hospitals_bangladesh']} total BD, {hospitals['savar_upazila_hospitals']} in Savar")
    print(f"Nutrition ready: {len(nutrition.get_bangladeshi_foods())} BD local foods, {len(nutrition.recipes)} cached recipes")

    if args.query:
        res = rag.retrieve(args.query, top_k=3)
        print("Test query:", args.query)
        print("Matched concepts:", res["matched_concepts"])
        for c in res["citations"]:
            print(f" - {c['guideline']} | {c['section']}")


if __name__ == "__main__":
    main()
