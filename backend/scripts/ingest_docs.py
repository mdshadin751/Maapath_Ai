"""CLI script to ingest clinical knowledge_base/ documents into ChromaDB + BM25."""

import argparse
from pathlib import Path
import sys

# Ensure backend/ is on sys.path when invoked directly
_BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from app.core.config import settings  # noqa: E402
from app.services.rag_service import HybridClinicalRAGService  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Ingest MaaPath AI clinical protocols into persistent ChromaDB."
    )
    parser.add_argument(
        "--kb-dir",
        default=settings.KNOWLEDGE_BASE_DIR,
        help="Path to the clinical knowledge_base directory.",
    )
    parser.add_argument(
        "--persist-dir",
        default=settings.CHROMA_PERSIST_DIR,
        help="Path to persistent ChromaDB directory.",
    )
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Drop and rebuild the ChromaDB collection before ingesting.",
    )
    args = parser.parse_args()

    service = HybridClinicalRAGService(
        kb_dir=args.kb_dir,
        persist_dir=args.persist_dir,
    )
    count = service.ingest(reset=args.reset)
    print(
        f"Ingested {count} clinical chunks into ChromaDB collection "
        f"'{service.collection_name}' at '{service.persist_dir}' "
        f"using '{service.embedding_model}'."
    )


if __name__ == "__main__":
    main()
