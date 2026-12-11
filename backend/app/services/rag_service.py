"""Advanced Hybrid Clinical RAG Engine (ChromaDB + BM25Okapi + RRF + Bangla Query Rewriter)."""

from __future__ import annotations

from dataclasses import dataclass, field
import csv
import json
from pathlib import Path
import re
from typing import Any, Dict, List, Optional, Sequence, Tuple
import unicodedata

import chromadb
from chromadb.api.types import Documents, EmbeddingFunction, Embeddings
import joblib
import lightgbm  # noqa: F401  # Load OpenMP-backed tree engines prior to torch on macOS
import numpy as np
from rank_bm25 import BM25Okapi
import shap  # noqa: F401
import xgboost  # noqa: F401
from sentence_transformers import SentenceTransformer

from app.core.config import settings

# Colloquial Bangla & Banglish symptom -> clinical bilingual expansion rules
_QUERY_REWRITE_RULES: List[Tuple[Tuple[str, ...], str, str]] = [
    (
        (
            "মাথা ঘুর",
            "মাথা ঘোর",
            "মাথাব্যথা",
            "মাথা ব্যথা",
            "চোখে ঝাপসা",
            "চোখ ঝাপসা",
            "ঝাপসা",
            "headache",
            "dizzy",
            "blurred vision",
        ),
        "headache_vision_preeclampsia",
        "তীব্র মাথাব্যথা চোখে ঝাপসা দেখা মাথা ঘোরা severe headache blurred vision pre-eclampsia eclampsia BP 140/90 DGHS urgent referral",
    ),
    (
        ("খিঁচুনি", "খিচুনি", "অজ্ঞান", "কাঁপুনি", "convulsion", "seizure", "fits"),
        "convulsions_eclampsia",
        "খিঁচুনি convulsions seizures eclampsia RED obstetric emergency DGHS referral 16263",
    ),
    (
        ("রক্তপাত", "রক্ত যাচ্ছে", "রক্ত বের", "ব্লিডিং", "bleeding", "hemorrhage", "blood"),
        "vaginal_bleeding",
        "অতিরিক্ত রক্তপাত heavy vaginal bleeding antepartum postpartum hemorrhage blood donor hospital referral",
    ),
    (
        ("পেটব্যথা", "পেট ব্যথা", "তলপেটে", "মোচড়", "abdominal pain", "stomach pain"),
        "severe_abdominal_pain",
        "তীব্র পেটব্যথা severe abdominal pain placental abruption preterm labor urgent referral",
    ),
    (
        ("মুখ ফোলা", "হাত ফোলা", "পা ফোলা", "ফুলে", "swelling", "edema", "swollen"),
        "edema_swelling",
        "মুখ বা হাত-পা হঠাৎ ফুলে যাওয়া sudden swelling of face hands feet edema pre-eclampsia",
    ),
    (
        ("পানি ভাঙ", "পানি ভেঙে", "পানি বের", "শ্বাসকষ্ট", "শ্বাস নিতে কষ্ট", "দম বন্ধ", "water broke", "breathing"),
        "water_break_breathing",
        "সময়ের আগে পানি ভাঙা তীব্র শ্বাসকষ্ট premature water breaking rupture membranes shortness of breath",
    ),
    (
        ("বাচ্চা নড়", "নড়াচড়া", "নড়ছে না", "নড়ে না", "কম নড়", "কিক", "fetal movement", "kick"),
        "reduced_fetal_movement",
        "বাচ্চার নড়াচড়া কমে যাওয়া reduced fetal movement kick count third trimester monitoring",
    ),
    (
        ("জ্বর", "গা গরম", "fever"),
        "high_fever",
        "অতিরিক্ত জ্বর high fever maternal infection urgent evaluation",
    ),
    (
        ("হিমোগ্লোবিন", "রক্তশূন্যতা", "রক্ত কম", "ফ্যাকাশে", "দুর্বল", "hemoglobin", "anemia", "anaemia", "hb"),
        "low_hb_anemia",
        "কম হিমোগ্লোবিন রক্তশূন্যতা low hemoglobin anaemia iron rich foods কচুশাক লালশাক ছোট মাছ ডিম কলিজা পেয়ারা লেবু WHO",
    ),
    (
        ("রক্তচাপ", "প্রেশার", "ব্লাড প্রেশার", "blood pressure", "hypertension", "bp"),
        "blood_pressure_hypertension",
        "উচ্চ রক্তচাপ blood pressure hypertension low salt diet কাঁচা লবণ বাদ লাউ পেঁপে কলা ডাব pre-eclampsia screening",
    ),
    (
        ("টিকা", "ভ্যাকসিন", "বিসিজি", "পোলিও", "হাম", "রুবেলা", "টিটি", "টিডি", "epi", "vaccine", "bcg", "opv"),
        "epi_vaccination",
        "EPI vaccination schedule BCG OPV Pentavalent PCV IPV MR Td টিকা নবজাতক DGHS",
    ),
    (
        ("খাবার", "পুষ্টি", "খাব", "ডায়েট", "খেতে", "nutrition", "diet", "food", "meal"),
        "maternal_nutrition",
        "Bangladeshi maternal nutrition balanced plate গর্ভকালীন পুষ্টি দেশি খাবার মাছ ডাল শাকসবজি দুধ পানি",
    ),
    (
        ("ভয়", "দুশ্চিন্তা", "মন খারাপ", "কান্না", "অস্থির", "টেনশন", "ঘুম হচ্ছে না", "anxious", "stress", "sad"),
        "mental_health_support",
        "antenatal emotional support anxiety calming 4-4-6 breathing family support WHO mental health",
    ),
    (
        ("চেকআপ", "anc", "কবে যাব", "সপ্তাহ", "checkup", "schedule"),
        "anc_schedule",
        "WHO 8-contact ANC antenatal checkup schedule ১২ ২০ ২৮ ৩৬ সপ্তাহ",
    ),
]

_TOKEN_SPLIT_RE = re.compile(r"[^\w\u0980-\u09FF-]+", re.UNICODE)


def tokenize_clinical_text(text: str) -> List[str]:
    """Tokenize Bangla + English clinical text while preserving exact medical terms."""
    normalized = unicodedata.normalize("NFC", str(text)).lower()
    raw_tokens = [tok.strip("-") for tok in _TOKEN_SPLIT_RE.split(normalized) if tok.strip("-")]
    expanded: List[str] = []
    for tok in raw_tokens:
        expanded.append(tok)
        if "-" in tok or "_" in tok:
            joined = re.sub(r"[-_]+", "", tok)
            if joined and joined != tok:
                expanded.append(joined)
            for part in re.split(r"[-_]+", tok):
                if part and part != tok:
                    expanded.append(part)
    return expanded


@dataclass(frozen=True)
class CitationMetadata:
    """Exact citation metadata surfaced in Doctor 360° View and AI replies."""

    source_doc: str
    section: str
    page: int
    category: str = "general"
    language: str = "bilingual"

    def to_dict(self) -> Dict[str, Any]:
        return {
            "source_doc": self.source_doc,
            "section": self.section,
            "page": self.page,
            "category": self.category,
            "language": self.language,
        }


@dataclass(frozen=True)
class KnowledgeChunk:
    """Structured clinical knowledge chunk loaded from knowledge_base/."""

    chunk_id: str
    text: str
    metadata: CitationMetadata
    keywords: Tuple[str, ...] = ()

    @property
    def searchable_text(self) -> str:
        kw_block = " ".join(self.keywords)
        return (
            f"{self.metadata.source_doc} | {self.metadata.section} | "
            f"{self.text} | {kw_block}"
        ).strip()


@dataclass(frozen=True)
class QueryRewriteResult:
    """Output of the colloquial-Bangla-to-clinical query rewriter."""

    original_query: str
    rewritten_query: str
    matched_concepts: List[str] = field(default_factory=list)


@dataclass(frozen=True)
class RetrievedChunk:
    """Single hybrid-retrieved clinical chunk with RRF and rank breakdown."""

    chunk_id: str
    text: str
    citation: CitationMetadata
    rrf_score: float
    dense_rank: Optional[int] = None
    sparse_rank: Optional[int] = None
    dense_score: Optional[float] = None
    sparse_score: Optional[float] = None

    def to_dict(self) -> Dict[str, Any]:
        return {
            "chunk_id": self.chunk_id,
            "text": self.text,
            "citation": self.citation.to_dict(),
            "rrf_score": round(self.rrf_score, 6),
            "dense_rank": self.dense_rank,
            "sparse_rank": self.sparse_rank,
            "dense_score": round(self.dense_score, 4) if self.dense_score is not None else None,
            "sparse_score": round(self.sparse_score, 4) if self.sparse_score is not None else None,
        }


def rewrite_clinical_query(query: str) -> QueryRewriteResult:
    """Convert colloquial Bangla/English symptoms into enriched clinical search terms."""
    cleaned = unicodedata.normalize("NFC", str(query)).strip()
    lowered = cleaned.lower()

    matched_concepts: List[str] = []
    expansions: List[str] = []

    for triggers, concept, expansion in _QUERY_REWRITE_RULES:
        if any(trigger in lowered for trigger in triggers):
            matched_concepts.append(concept)
            expansions.append(expansion)

    if not expansions:
        return QueryRewriteResult(
            original_query=cleaned,
            rewritten_query=cleaned,
            matched_concepts=[],
        )

    rewritten = f"{cleaned} " + " ".join(expansions)
    return QueryRewriteResult(
        original_query=cleaned,
        rewritten_query=rewritten.strip(),
        matched_concepts=matched_concepts,
    )


_MEDQUAD_MATERNAL_RE = re.compile(
    r"pregnan|maternal|preeclampsia|eclampsia|gestational|hypertension|anemia|diabetes|fetal|postpartum|obstetric|prenatal|antenatal|placenta",
    re.IGNORECASE,
)


def load_dataset_chunks(data_dir: Optional[Path | str] = None) -> List[KnowledgeChunk]:
    """Load maternal Q&A pairs from `data/medquad.csv` and `data/archive (4)/maternal_health_dataset_english/batches/`."""
    root = Path(data_dir or settings.DATA_DIR)
    chunks: List[KnowledgeChunk] = []

    # 1. Filtered MedQuAD rows (pregnancy, hypertension, anemia, diabetes, maternal)
    medquad_path = root / "medquad.csv"
    if medquad_path.exists():
        with medquad_path.open("r", encoding="utf-8", errors="replace") as fh:
            reader = csv.DictReader(fh)
            for idx, row in enumerate(reader, start=1):
                question = (row.get("question") or "").strip()
                answer = (row.get("answer") or "").strip()
                focus = (row.get("focus_area") or "Maternal Care").strip()
                source = (row.get("source") or "NIH").strip()
                combined = f"{focus} {question} {answer}"
                if not question or not answer or not _MEDQUAD_MATERNAL_RE.search(combined):
                    continue
                chunks.append(
                    KnowledgeChunk(
                        chunk_id=f"medquad_{idx}",
                        text=f"Question: {question}\nAnswer: {answer}",
                        metadata=CitationMetadata(
                            source_doc=f"MedQuAD ({source})",
                            section=focus or "Clinical Q&A",
                            page=1,
                            category="medquad_qa",
                            language="en",
                        ),
                        keywords=(focus,) if focus else (),
                    )
                )

    # 2. Maternal Health QA 20K batch JSON files (safely walking nested batches directory)
    batches_dir = root / "archive (4)" / "maternal_health_dataset_english" / "batches"
    if batches_dir.exists():
        for batch_idx, batch_file in enumerate(sorted(batches_dir.glob("*.json")), start=1):
            with batch_file.open("r", encoding="utf-8", errors="replace") as fh:
                payload = json.load(fh)
            qa_pairs = payload.get("qa_pairs", []) if isinstance(payload, dict) else []
            for item_idx, item in enumerate(qa_pairs, start=1):
                if not isinstance(item, dict):
                    continue
                question = str(item.get("question") or "").strip()
                answer = str(item.get("answer") or "").strip()
                if not question or not answer:
                    continue
                meta = item.get("metadata") if isinstance(item.get("metadata"), dict) else {}
                cat = str(meta.get("category") or meta.get("topic") or "Maternal Health Q&A")
                raw_id = str(item.get("id") or f"b{batch_idx}_{item_idx}")
                chunks.append(
                    KnowledgeChunk(
                        chunk_id=f"mqa_{batch_idx}_{item_idx}_{raw_id}",
                        text=f"Question: {question}\nAnswer: {answer}",
                        metadata=CitationMetadata(
                            source_doc="WHO/DGHS Maternal QA 20K",
                            section=cat,
                            page=batch_idx,
                            category="maternal_qa",
                            language="en",
                        ),
                        keywords=(cat,) if cat else (),
                    )
                )

    return chunks


def load_knowledge_base_chunks(
    kb_dir: Optional[Path | str] = None,
    *,
    include_datasets: bool = False,
    data_dir: Optional[Path | str] = None,
) -> List[KnowledgeChunk]:
    """Load all structured protocol chunks from knowledge_base/protocols/*.json and optional CSV/JSON datasets."""
    root = Path(kb_dir or settings.KNOWLEDGE_BASE_DIR)
    protocols_dir = root / "protocols"
    search_dir = protocols_dir if protocols_dir.exists() else root

    chunks: List[KnowledgeChunk] = []
    for json_file in sorted(search_dir.glob("*.json")):
        with json_file.open("r", encoding="utf-8") as fh:
            payload = json.load(fh)

        if isinstance(payload, dict) and "chunks" in payload:
            source_doc = str(payload.get("source_doc") or json_file.stem)
            for idx, item in enumerate(payload.get("chunks", []), start=1):
                chunk_id = str(item.get("chunk_id") or f"{json_file.stem}_{idx}")
                citation = CitationMetadata(
                    source_doc=str(item.get("source_doc") or source_doc),
                    section=str(item.get("section") or f"Section {idx}"),
                    page=int(item.get("page") or 1),
                    category=str(item.get("category") or "general"),
                    language=str(item.get("language") or "bilingual"),
                )
                keywords = tuple(str(k) for k in item.get("keywords", []))
                chunks.append(
                    KnowledgeChunk(
                        chunk_id=chunk_id,
                        text=str(item.get("content") or item.get("text") or "").strip(),
                        metadata=citation,
                        keywords=keywords,
                    )
                )

    if include_datasets:
        chunks.extend(load_dataset_chunks(data_dir=data_dir))

    return chunks


class MultilingualEmbeddingFunction(EmbeddingFunction[Documents]):
    """ChromaDB embedding adapter backed by a multilingual SentenceTransformer."""

    _model_cache: Dict[str, SentenceTransformer] = {}

    def __init__(self, model_name: Optional[str] = None) -> None:
        self.model_name = model_name or settings.EMBEDDING_MODEL

    @staticmethod
    def name() -> str:
        return "maapath-multilingual-sentence-transformer"

    def get_config(self) -> Dict[str, Any]:
        return {"model_name": self.model_name}

    @staticmethod
    def build_from_config(config: Dict[str, Any]) -> "MultilingualEmbeddingFunction":
        return MultilingualEmbeddingFunction(model_name=config.get("model_name"))

    def _get_model(self) -> SentenceTransformer:
        if self.model_name not in self._model_cache:
            self._model_cache[self.model_name] = SentenceTransformer(self.model_name)
        return self._model_cache[self.model_name]

    def __call__(self, input: Documents) -> Embeddings:  # noqa: A002
        model = self._get_model()
        vectors = model.encode(
            list(input),
            normalize_embeddings=True,
            show_progress_bar=False,
        )
        return vectors.tolist()


def reciprocal_rank_fusion(
    *,
    dense_ids: Sequence[str],
    sparse_ids: Sequence[str],
    rrf_k: int = 60,
    dense_weight: float = 1.0,
    sparse_weight: float = 1.0,
) -> List[Tuple[str, float, Optional[int], Optional[int]]]:
    """Merge dense and sparse ranked ID lists using Reciprocal Rank Fusion (RRF)."""
    scores: Dict[str, float] = {}
    dense_ranks: Dict[str, int] = {}
    sparse_ranks: Dict[str, int] = {}

    for rank, doc_id in enumerate(dense_ids, start=1):
        dense_ranks[doc_id] = rank
        scores[doc_id] = scores.get(doc_id, 0.0) + (dense_weight / (rrf_k + rank))

    for rank, doc_id in enumerate(sparse_ids, start=1):
        sparse_ranks[doc_id] = rank
        scores[doc_id] = scores.get(doc_id, 0.0) + (sparse_weight / (rrf_k + rank))

    ranked = sorted(scores.items(), key=lambda item: item[1], reverse=True)
    return [
        (doc_id, score, dense_ranks.get(doc_id), sparse_ranks.get(doc_id))
        for doc_id, score in ranked
    ]


class HybridClinicalRAGService:
    """Hybrid Clinical RAG combining ChromaDB dense search, BM25Okapi sparse search, and RRF."""

    def __init__(
        self,
        *,
        kb_dir: Optional[Path | str] = None,
        persist_dir: Optional[Path | str] = None,
        collection_name: Optional[str] = None,
        embedding_model: Optional[str] = None,
        rrf_k: Optional[int] = None,
    ) -> None:
        self.kb_dir = Path(kb_dir or settings.KNOWLEDGE_BASE_DIR)
        self.persist_dir = Path(persist_dir or settings.CHROMA_PERSIST_DIR)
        self.collection_name = collection_name or settings.CHROMA_COLLECTION_NAME
        self.embedding_model = embedding_model or settings.EMBEDDING_MODEL
        self.rrf_k = rrf_k if rrf_k is not None else settings.RAG_RRF_K

        self._chunks: List[KnowledgeChunk] = []
        self._chunk_map: Dict[str, KnowledgeChunk] = {}
        self._bm25: Optional[BM25Okapi] = None
        self._bm25_ids: List[str] = []

        self._client: Optional[chromadb.ClientAPI] = None
        self._collection: Optional[chromadb.Collection] = None
        self._embedding_fn = MultilingualEmbeddingFunction(self.embedding_model)
        self._semantic_cache: List[Tuple[np.ndarray, Optional[str], int, Dict[str, Any]]] = []
        self._chunks_cache_path = self.persist_dir / "rag_chunks.joblib"

    def _ensure_chroma_collection(self) -> chromadb.Collection:
        if self._collection is None:
            self.persist_dir.mkdir(parents=True, exist_ok=True)
            self._client = chromadb.PersistentClient(path=str(self.persist_dir))
            self._collection = self._client.get_or_create_collection(
                name=self.collection_name,
                embedding_function=self._embedding_fn,
                metadata={"hnsw:space": "cosine"},
            )
        return self._collection

    def _build_bm25_index(self, chunks: Sequence[KnowledgeChunk]) -> None:
        self._chunks = list(chunks)
        self._chunk_map = {chunk.chunk_id: chunk for chunk in self._chunks}
        self._bm25_ids = [chunk.chunk_id for chunk in self._chunks]
        corpus_tokens = [tokenize_clinical_text(chunk.searchable_text) for chunk in self._chunks]
        self._bm25 = BM25Okapi(corpus_tokens) if corpus_tokens else None

    def _ensure_bm25_ready(self) -> None:
        if self._bm25 is None:
            if self._chunks_cache_path.exists():
                try:
                    cached_chunks = joblib.load(self._chunks_cache_path)
                    if isinstance(cached_chunks, list) and cached_chunks:
                        self._build_bm25_index(cached_chunks)
                        return
                except Exception:
                    pass
            chunks = load_knowledge_base_chunks(self.kb_dir, include_datasets=False)
            self._build_bm25_index(chunks)

    def ingest(
        self,
        *,
        reset: bool = False,
        include_datasets: bool = False,
        data_dir: Optional[Path | str] = None,
        batch_size: int = 500,
    ) -> int:
        """Load chunks from knowledge_base/ (+ optional CSV/JSON datasets), build BM25, and batch-upsert into ChromaDB."""
        chunks = load_knowledge_base_chunks(
            self.kb_dir, include_datasets=include_datasets, data_dir=data_dir
        )
        self._build_bm25_index(chunks)
        self._semantic_cache.clear()

        if not chunks:
            return 0

        self.persist_dir.mkdir(parents=True, exist_ok=True)
        joblib.dump(chunks, self._chunks_cache_path, compress=3)

        self._client = chromadb.PersistentClient(path=str(self.persist_dir))
        if reset:
            try:
                self._client.delete_collection(name=self.collection_name)
            except Exception:
                pass
            self._collection = None

        collection = self._ensure_chroma_collection()
        for start in range(0, len(chunks), batch_size):
            batch = chunks[start : start + batch_size]
            collection.upsert(
                ids=[chunk.chunk_id for chunk in batch],
                documents=[chunk.searchable_text for chunk in batch],
                metadatas=[chunk.metadata.to_dict() for chunk in batch],
            )
        return len(chunks)

    def ensure_ready(self) -> None:
        """Ensure both BM25 and ChromaDB collection are populated before retrieval."""
        self._ensure_bm25_ready()
        collection = self._ensure_chroma_collection()
        if collection.count() == 0 and self._chunks:
            self.ingest(reset=False)

    def _dense_search(
        self,
        query: str,
        *,
        limit: int,
        category: Optional[str] = None,
    ) -> Tuple[List[str], Dict[str, float]]:
        collection = self._ensure_chroma_collection()
        count = collection.count()
        if count == 0:
            return [], {}

        where_filter = {"category": category} if category else None
        result = collection.query(
            query_texts=[query],
            n_results=min(limit, count),
            where=where_filter,
            include=["distances"],
        )
        ids = result.get("ids", [[]])[0]
        distances = result.get("distances", [[]])[0]
        scores = {
            doc_id: max(0.0, 1.0 - float(dist))
            for doc_id, dist in zip(ids, distances)
        }
        return list(ids), scores

    def _sparse_search(
        self,
        query: str,
        *,
        limit: int,
        category: Optional[str] = None,
    ) -> Tuple[List[str], Dict[str, float]]:
        self._ensure_bm25_ready()
        if self._bm25 is None or not self._chunks:
            return [], {}

        query_tokens = tokenize_clinical_text(query)
        if not query_tokens:
            return [], {}

        raw_scores = self._bm25.get_scores(query_tokens)
        scored: List[Tuple[str, float]] = []
        for doc_id, score in zip(self._bm25_ids, raw_scores):
            chunk = self._chunk_map[doc_id]
            if category and chunk.metadata.category != category:
                continue
            if float(score) > 0.0:
                scored.append((doc_id, float(score)))

        scored.sort(key=lambda item: item[1], reverse=True)
        top_scored = scored[:limit]
        return [doc_id for doc_id, _ in top_scored], dict(top_scored)

    def _lookup_semantic_cache(
        self, query_vec: np.ndarray, *, category: Optional[str], k: int
    ) -> Optional[Tuple[float, Dict[str, Any]]]:
        best_sim = -1.0
        best_payload: Optional[Dict[str, Any]] = None
        for cached_vec, cached_cat, cached_k, payload in self._semantic_cache:
            if cached_cat != category or cached_k != k:
                continue
            sim = float(np.dot(query_vec, cached_vec))
            if sim > best_sim:
                best_sim = sim
                best_payload = payload
        if best_payload is not None and best_sim >= settings.SEMANTIC_CACHE_THRESHOLD:
            return best_sim, best_payload
        return None

    def retrieve(
        self,
        query: str,
        *,
        top_k: Optional[int] = None,
        category: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Run Semantic Cache (>0.94) -> Query Rewriter -> Dense ChromaDB + Sparse BM25 -> RRF -> Citations."""
        self.ensure_ready()
        k = top_k or settings.RAG_TOP_K
        candidate_pool = max(k * 3, 10)

        rewrite = rewrite_clinical_query(query)
        raw_emb = self._embedding_fn([rewrite.original_query])[0]
        query_vec = np.asarray(raw_emb, dtype=np.float32)

        cached = self._lookup_semantic_cache(query_vec, category=category, k=k)
        if cached is not None:
            best_sim, cached_payload = cached
            response = dict(cached_payload)
            response["cache_hit"] = True
            response["cache_similarity"] = round(best_sim, 4)
            return response

        dense_ids, dense_scores = self._dense_search(
            rewrite.rewritten_query, limit=candidate_pool, category=category
        )
        sparse_ids, sparse_scores = self._sparse_search(
            rewrite.rewritten_query, limit=candidate_pool, category=category
        )

        fused = reciprocal_rank_fusion(
            dense_ids=dense_ids,
            sparse_ids=sparse_ids,
            rrf_k=self.rrf_k,
        )

        results: List[RetrievedChunk] = []
        for doc_id, rrf_score, d_rank, s_rank in fused[:k]:
            chunk = self._chunk_map.get(doc_id)
            if chunk is None:
                continue
            results.append(
                RetrievedChunk(
                    chunk_id=chunk.chunk_id,
                    text=chunk.text,
                    citation=chunk.metadata,
                    rrf_score=rrf_score,
                    dense_rank=d_rank,
                    sparse_rank=s_rank,
                    dense_score=dense_scores.get(doc_id),
                    sparse_score=sparse_scores.get(doc_id),
                )
            )

        payload = {
            "original_query": rewrite.original_query,
            "rewritten_query": rewrite.rewritten_query,
            "matched_concepts": rewrite.matched_concepts,
            "results": results,
            "citations": self.format_doctor_citations(results),
            "cache_hit": False,
            "cache_similarity": None,
        }
        if len(self._semantic_cache) >= 500:
            self._semantic_cache.pop(0)
        self._semantic_cache.append((query_vec, category, k, payload))
        return payload

    @staticmethod
    def format_doctor_citations(chunks: Sequence[RetrievedChunk]) -> List[Dict[str, Any]]:
        """Format retrieved chunks for Doctor 360° View and AI response citations."""
        citations: List[Dict[str, Any]] = []
        seen: set[Tuple[str, str, int]] = set()
        for item in chunks:
            key = (item.citation.source_doc, item.citation.section, item.citation.page)
            if key in seen:
                continue
            seen.add(key)
            excerpt = item.text[:260].rstrip()
            if len(item.text) > 260:
                excerpt += "..."
            citations.append(
                {
                    "source_doc": item.citation.source_doc,
                    "section": item.citation.section,
                    "page": item.citation.page,
                    "guideline": f"{item.citation.source_doc} (p. {item.citation.page})",
                    "excerpt": excerpt,
                }
            )
        return citations


_rag_service: Optional[HybridClinicalRAGService] = None


def get_rag_service() -> HybridClinicalRAGService:
    """Return singleton HybridClinicalRAGService instance."""
    global _rag_service
    if _rag_service is None:
        _rag_service = HybridClinicalRAGService()
    return _rag_service
