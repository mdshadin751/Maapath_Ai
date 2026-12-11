"""Deterministic clinical safety gate for the 8 standardized maternal danger signs."""

import json
from pathlib import Path
from typing import Dict, List

_KB_PATH = Path(__file__).resolve().parents[2] / "knowledge_base" / "danger_signs.json"


def load_danger_signs() -> List[Dict[str, object]]:
    """Load standardized 8 maternal danger signs from the clinical knowledge base."""
    with _KB_PATH.open("r", encoding="utf-8") as fh:
        data = json.load(fh)
    return data.get("danger_signs", [])


def detect_danger_signs(message: str) -> List[str]:
    """Deterministically detect danger sign IDs from Bangla or English text."""
    normalized = message.lower().strip()
    if not normalized:
        return []

    matched: List[str] = []
    for sign in load_danger_signs():
        keywords = [str(kw).lower() for kw in sign.get("keywords", [])]
        if any(kw in normalized for kw in keywords):
            matched.append(str(sign["id"]))
    return matched
