"""Tests for the Hybrid Clinical RAG Engine (ChromaDB + BM25Okapi + RRF + Query Rewriter)."""

import tempfile
from pathlib import Path

from app.services.rag_service import (
    HybridClinicalRAGService,
    load_knowledge_base_chunks,
    reciprocal_rank_fusion,
    rewrite_clinical_query,
    tokenize_clinical_text,
)


def test_knowledge_base_has_all_required_protocols():
    chunks = load_knowledge_base_chunks()
    assert len(chunks) >= 15
    sources = {c.metadata.source_doc for c in chunks}
    categories = {c.metadata.category for c in chunks}

    assert any("WHO" in s for s in sources)
    assert any("DGHS" in s for s in sources)
    assert any("EPI" in s for s in sources)
    assert any("Nutrition" in s for s in sources)
    assert "danger_signs" in categories
    assert "epi_schedule" in categories
    assert "nutrition_hypertension" in categories
    assert "nutrition_anemia" in categories
    assert "nutrition_normal" in categories


def test_bangla_colloquial_query_rewriter():
    res = rewrite_clinical_query("মাথা ঘুরায় আর চোখে ঝাপসা দেখি")
    assert "headache_vision_preeclampsia" in res.matched_concepts
    assert "pre-eclampsia" in res.rewritten_query
    assert "severe headache" in res.rewritten_query
    assert "blurred vision" in res.rewritten_query


def test_tokenizer_preserves_bangla_and_medical_terms():
    tokens = tokenize_clinical_text("রক্তপাত ও খিঁচুনি হলে pre-eclampsia পরীক্ষা করুন।")
    assert "রক্তপাত" in tokens
    assert "খিঁচুনি" in tokens
    assert "pre-eclampsia" in tokens
    assert "eclampsia" in tokens


def test_reciprocal_rank_fusion_merges_and_boosts_overlap():
    fused = reciprocal_rank_fusion(
        dense_ids=["doc_a", "doc_b", "doc_c"],
        sparse_ids=["doc_b", "doc_d", "doc_a"],
        rrf_k=60,
    )
    top_ids = [item[0] for item in fused]
    # doc_a (dense #1, sparse #3) and doc_b (dense #2, sparse #1) overlap in both
    assert set(top_ids[:2]) == {"doc_a", "doc_b"}
    assert fused[0][1] > fused[2][1]


def test_hybrid_retrieval_end_to_end_with_citations():
    with tempfile.TemporaryDirectory() as tmpdir:
        rag = HybridClinicalRAGService(persist_dir=Path(tmpdir) / "chroma")
        count = rag.ingest(reset=True)
        assert count >= 15

        # 1) Colloquial Bangla symptom -> Pre-eclampsia / Headache & Blurred Vision
        res_vision = rag.retrieve("মাথা ঘুরায় আর চোখে ঝাপসা দেখি", top_k=3)
        assert res_vision["matched_concepts"]
        assert len(res_vision["results"]) == 3
        top_ids = [r.chunk_id for r in res_vision["results"]]
        assert any(
            cid in top_ids
            for cid in ("ds_headache_convulsions", "dghs_preeclampsia_escalation", "who_anc_bp_preeclampsia")
        )
        citation = res_vision["citations"][0]
        assert citation["source_doc"]
        assert citation["section"]
        assert isinstance(citation["page"], int)

        # 2) Exact Bangla medical term -> খিঁচুনি / রক্তপাত
        res_bleed = rag.retrieve("রক্তপাত হচ্ছে", top_k=3)
        bleed_ids = [r.chunk_id for r in res_bleed["results"]]
        assert any(cid in bleed_ids for cid in ("ds_bleeding_pain", "dghs_hemorrhage_sop"))

        # 3) EPI vaccination schedule
        res_epi = rag.retrieve("নবজাতকের BCG ও পোলিও টিকা কবে দিতে হয়?", top_k=2)
        assert any(r.citation.category == "epi_schedule" for r in res_epi["results"])

        # 4) Bangladeshi nutrition for anemia (low Hb)
        res_hb = rag.retrieve("হিমোগ্লোবিন কম হলে কী খাবার খাব?", top_k=2)
        assert any(r.citation.category == "nutrition_anemia" for r in res_hb["results"])
