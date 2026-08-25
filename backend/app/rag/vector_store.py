import math
import numpy as np
from typing import List, Dict, Any, Optional
from app.config import settings
from app.models.schemas import (
    RagCitation, KBArticleCreate, KBArticleOut,
    VectorGraphNode, VectorGraphEdge, VectorCluster, VectorGraphResponse
)
from app.rag.documents import INITIAL_KB_DOCUMENTS

try:
    from openai import OpenAI
    openai_client = OpenAI(api_key=settings.OPENAI_API_KEY) if settings.OPENAI_API_KEY else None
except Exception:
    openai_client = None

try:
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity
except Exception:
    TfidfVectorizer = None
    cosine_similarity = None

class KnowledgeVectorStore:
    def __init__(self):
        self.documents: List[Dict[str, Any]] = []
        self.doc_embeddings: Dict[str, List[float]] = {}
        self.tfidf_vectorizer = None
        self.tfidf_matrix = None
        self._initialize_knowledge_base()

    def _initialize_knowledge_base(self):
        """Pre-seed vector store with rich synthetic enterprise IT SOPs and runbooks."""
        for doc in INITIAL_KB_DOCUMENTS:
            self.add_document(
                doc_id=doc["id"],
                title=doc["title"],
                category=doc["category"],
                source_file=doc["source_file"],
                content=doc["content"],
                tags=doc.get("tags", [])
            )
        self._fit_fallback_vectorizer()

    def _fit_fallback_vectorizer(self):
        if TfidfVectorizer and self.documents:
            corpus = [f"{d['title']} {d['category']} {' '.join(d.get('tags', []))} {d['content']}" for d in self.documents]
            self.tfidf_vectorizer = TfidfVectorizer(ngram_range=(1, 2), stop_words="english")
            self.tfidf_matrix = self.tfidf_vectorizer.fit_transform(corpus)

    def _get_embedding_openai(self, text: str) -> Optional[List[float]]:
        if not openai_client or not settings.OPENAI_API_KEY:
            return None
        try:
            cleaned_text = text.replace("\n", " ")[:8000]
            response = openai_client.embeddings.create(
                input=[cleaned_text],
                model="text-embedding-3-small"
            )
            return response.data[0].embedding
        except Exception as e:
            # Fallback to local vectorizer if API fails
            return None

    def add_document(self, doc_id: str, title: str, category: str, source_file: str, content: str, tags: List[str] = None):
        if tags is None:
            tags = []
        
        # Check if already exists
        existing = next((d for d in self.documents if d["id"] == doc_id), None)
        doc_entry = {
            "id": doc_id,
            "title": title,
            "category": category,
            "source_file": source_file,
            "content": content,
            "tags": tags,
            "created_at": "2026-08-23T12:00:00Z"
        }
        
        if existing:
            self.documents.remove(existing)
        self.documents.append(doc_entry)
        
        # Try computing OpenAI embedding
        emb = self._get_embedding_openai(f"{title} {category} {content}")
        if emb:
            self.doc_embeddings[doc_id] = emb
            
        self._fit_fallback_vectorizer()

    def _cosine_sim(self, a: List[float], b: List[float]) -> float:
        dot = sum(x * y for x, y in zip(a, b))
        norm_a = math.sqrt(sum(x * x for x in a))
        norm_b = math.sqrt(sum(y * y for y in b))
        if norm_a == 0 or norm_b == 0:
            return 0.0
        return dot / (norm_a * norm_b)

    def search(self, query: str, category: Optional[str] = None, top_k: int = 3) -> List[RagCitation]:
        if not self.documents:
            return []

        query_emb = self._get_embedding_openai(query)
        scored_docs: List[tuple[Dict[str, Any], float]] = []

        # 1. Try OpenAI Embedding Cosine Similarity
        if query_emb and len(self.doc_embeddings) == len(self.documents):
            for doc in self.documents:
                doc_id = doc["id"]
                if category and doc["category"].upper() != category.upper() and category != "ALL":
                    continue
                emb = self.doc_embeddings.get(doc_id)
                if emb:
                    score = self._cosine_sim(query_emb, emb)
                    scored_docs.append((doc, float(score)))

        # 2. Fallback to TF-IDF Cosine Similarity if OpenAI embeddings unavailable or incomplete
        if not scored_docs and self.tfidf_vectorizer and self.tfidf_matrix is not None:
            query_vec = self.tfidf_vectorizer.transform([query])
            sim_matrix = cosine_similarity(query_vec, self.tfidf_matrix)[0]
            
            for idx, doc in enumerate(self.documents):
                if category and doc["category"].upper() != category.upper() and category != "ALL":
                    continue
                score = float(sim_matrix[idx])
                # Boost if tag or title matches
                q_lower = query.lower()
                if doc["title"].lower() in q_lower or any(t.lower() in q_lower for t in doc.get("tags", [])):
                    score += 0.25
                scored_docs.append((doc, min(score, 1.0)))

        # 3. Simple Keyword Match Fallback
        if not scored_docs:
            q_words = set(query.lower().split())
            for doc in self.documents:
                if category and doc["category"].upper() != category.upper() and category != "ALL":
                    continue
                doc_text = f"{doc['title']} {doc['content']} {' '.join(doc.get('tags', []))}".lower()
                overlap = sum(1 for w in q_words if w in doc_text)
                score = min(float(overlap) / max(len(q_words), 1), 0.99)
                scored_docs.append((doc, score))

        # Sort by relevance score descending
        scored_docs.sort(key=lambda x: x[1], reverse=True)
        top_results = scored_docs[:top_k]

        citations: List[RagCitation] = []
        for doc, score in top_results:
            # Extract most relevant snippet around matches or start of doc
            content = doc["content"]
            lines = [l.strip() for l in content.split("\n") if l.strip() and not l.startswith("#")]
            snippet = "\n".join(lines[:4]) if lines else content[:300]
            
            # Extract recommended action snippet if available
            recommended = None
            if "## Recommended Safe Remediation" in content:
                recommended = content.split("## Recommended Safe Remediation")[1].split("##")[0].strip()
            elif "## Remediation" in content:
                recommended = content.split("## Remediation")[1].split("##")[0].strip()

            citations.append(RagCitation(
                id=doc["id"],
                title=doc["title"],
                category=doc["category"],
                source_file=doc["source_file"],
                snippet=snippet,
                relevance_score=round(float(score), 3),
                recommended_action=recommended
            ))

        return citations

    def get_all_documents(self) -> List[KBArticleOut]:
        return [
            KBArticleOut(
                id=d["id"],
                title=d["title"],
                category=d["category"],
                source_file=d["source_file"],
                content=d["content"],
                tags=d.get("tags", []),
                created_at=d.get("created_at", "2026-08-23T12:00:00Z")
            )
            for d in self.documents
        ]

    def get_vector_graph(self, query: Optional[str] = None, top_k: int = 3) -> VectorGraphResponse:
        CATEGORY_CONFIG = {
            "NETWORK": {"color": "#3B82F6", "anchor": (200.0, 180.0), "label": "Network & Gateway SOPs"},
            "DATABASE": {"color": "#8B5CF6", "anchor": (700.0, 180.0), "label": "Database & Storage Runbooks"},
            "KUBERNETES": {"color": "#10B981", "anchor": (220.0, 440.0), "label": "Kubernetes & Containers"},
            "AUTHENTICATION": {"color": "#F59E0B", "anchor": (450.0, 140.0), "label": "SSO & IAM Identity Policies"},
            "APPLICATION": {"color": "#F43F5E", "anchor": (450.0, 310.0), "label": "Application & Microservices"},
            "INFRASTRUCTURE": {"color": "#06B6D4", "anchor": (700.0, 440.0), "label": "Core Infrastructure & Hosts"},
            "SECURITY": {"color": "#EF4444", "anchor": (450.0, 490.0), "label": "Security Guardrails & Hardening"},
        }

        if not self.documents:
            return VectorGraphResponse(nodes=[], edges=[], clusters=[], query_node=None)

        # 2D projection using TruncatedSVD on TF-IDF
        coords_2d = None
        svd = None
        if self.tfidf_vectorizer and self.tfidf_matrix is not None and len(self.documents) >= 2:
            try:
                from sklearn.decomposition import TruncatedSVD
                n_comp = min(2, self.tfidf_matrix.shape[1])
                svd = TruncatedSVD(n_components=n_comp, random_state=42)
                coords_2d = svd.fit_transform(self.tfidf_matrix)
            except Exception:
                coords_2d = None

        # Compute pairwise cosine similarity matrix
        sim_matrix = None
        if self.tfidf_vectorizer and self.tfidf_matrix is not None and cosine_similarity:
            try:
                sim_matrix = cosine_similarity(self.tfidf_matrix, self.tfidf_matrix)
            except Exception:
                sim_matrix = None

        # Process query if provided
        query_sims: Dict[str, float] = {}
        top_matched_doc_ids = set()
        query_node = None

        if query and query.strip() and self.tfidf_vectorizer:
            try:
                q_vec = self.tfidf_vectorizer.transform([query])
                if self.tfidf_matrix is not None and cosine_similarity:
                    q_sim_row = cosine_similarity(q_vec, self.tfidf_matrix)[0]
                    for idx, doc in enumerate(self.documents):
                        q_score = float(q_sim_row[idx])
                        q_lower = query.lower()
                        if doc["title"].lower() in q_lower or any(t.lower() in q_lower for t in doc.get("tags", [])):
                            q_score += 0.25
                        query_sims[doc["id"]] = min(round(q_score, 3), 1.0)
                    
                    # Sort and get top K
                    sorted_matches = sorted(query_sims.items(), key=lambda x: x[1], reverse=True)
                    top_matched_doc_ids = {doc_id for doc_id, s in sorted_matches[:top_k] if s > 0.05}
                    if not top_matched_doc_ids and sorted_matches:
                        top_matched_doc_ids = {sorted_matches[0][0]}

                if svd is not None and coords_2d is not None:
                    q_proj = svd.transform(q_vec)[0]
                    best_match_id = max(query_sims, key=query_sims.get) if query_sims else None
                    best_doc = next((d for d in self.documents if d["id"] == best_match_id), None)
                    best_cat = best_doc["category"] if best_doc else "APPLICATION"
                    anchor = CATEGORY_CONFIG.get(best_cat, {"anchor": (450.0, 300.0)})["anchor"]
                    query_coords = (
                        round(anchor[0] + float(q_proj[0]) * 35.0 - 20.0, 1),
                        round(anchor[1] + (float(q_proj[1]) * 35.0 if len(q_proj) > 1 else 0.0) - 20.0, 1)
                    )
                else:
                    query_coords = (450.0, 300.0)

                query_node = VectorGraphNode(
                    id="query-vector-node",
                    title=f"Query: {query[:35]}{'...' if len(query) > 35 else ''}",
                    category="QUERY",
                    source_file="Active RAG Query Vector",
                    snippet=query,
                    tags=["search_vector", "active_query"],
                    x=query_coords[0],
                    y=query_coords[1],
                    is_query=True,
                    similarity_score=1.0
                )
            except Exception:
                query_node = None

        # Build nodes
        nodes: List[VectorGraphNode] = []
        for idx, doc in enumerate(self.documents):
            cat = doc["category"]
            cfg = CATEGORY_CONFIG.get(cat, {"color": "#64748B", "anchor": (450.0, 300.0), "label": cat})
            anchor = cfg["anchor"]

            # Calculate coordinate with local jitter / semantic offset
            if coords_2d is not None and idx < len(coords_2d):
                dx = float(coords_2d[idx][0]) * 65.0
                dy = (float(coords_2d[idx][1]) * 65.0) if coords_2d.shape[1] > 1 else (idx * 20.0 - 40.0)
                same_cat_docs = [d for d in self.documents if d["category"] == cat]
                cat_idx = same_cat_docs.index(doc) if doc in same_cat_docs else 0
                angle = (cat_idx / max(len(same_cat_docs), 1)) * 2 * math.pi
                spread = 38.0 if len(same_cat_docs) > 1 else 0.0
                node_x = round(anchor[0] + dx * 0.25 + math.cos(angle) * spread, 1)
                node_y = round(anchor[1] + dy * 0.25 + math.sin(angle) * spread, 1)
            else:
                angle = (idx / len(self.documents)) * 2 * math.pi
                node_x = round(anchor[0] + math.cos(angle) * 40.0, 1)
                node_y = round(anchor[1] + math.sin(angle) * 40.0, 1)

            # Ensure coordinates stay well within canvas bounds
            node_x = max(60.0, min(840.0, node_x))
            node_y = max(60.0, min(540.0, node_y))

            lines = [l.strip() for l in doc["content"].split("\n") if l.strip() and not l.startswith("#")]
            snippet = "\n".join(lines[:3]) if lines else doc["content"][:200]

            nodes.append(VectorGraphNode(
                id=doc["id"],
                title=doc["title"],
                category=doc["category"],
                source_file=doc["source_file"],
                snippet=snippet,
                tags=doc.get("tags", []),
                x=node_x,
                y=node_y,
                is_query=False,
                similarity_score=query_sims.get(doc["id"])
            ))

        # Build edges
        edges: List[VectorGraphEdge] = []
        if sim_matrix is not None:
            for i in range(len(self.documents)):
                for j in range(i + 1, len(self.documents)):
                    score = float(sim_matrix[i][j])
                    is_same_cat = self.documents[i]["category"] == self.documents[j]["category"]
                    threshold = 0.15 if is_same_cat else 0.25
                    if score >= threshold:
                        edges.append(VectorGraphEdge(
                            source=self.documents[i]["id"],
                            target=self.documents[j]["id"],
                            similarity_score=round(score, 3),
                            distance=round(max(0.0, 1.0 - score), 3)
                        ))

        # Add query-to-document edges if query active
        if query_node and top_matched_doc_ids:
            for doc_id in top_matched_doc_ids:
                sim = query_sims.get(doc_id, 0.5)
                edges.append(VectorGraphEdge(
                    source=query_node.id,
                    target=doc_id,
                    similarity_score=sim,
                    distance=round(max(0.0, 1.0 - sim), 3)
                ))

        # Compute clusters
        clusters: List[VectorCluster] = []
        for cat, cfg in CATEGORY_CONFIG.items():
            cat_nodes = [n for n in nodes if n.category == cat]
            if not cat_nodes:
                continue
            mean_x = sum(n.x for n in cat_nodes) / len(cat_nodes)
            mean_y = sum(n.y for n in cat_nodes) / len(cat_nodes)
            max_dist = max(math.sqrt((n.x - mean_x)**2 + (n.y - mean_y)**2) for n in cat_nodes) if cat_nodes else 40.0
            clusters.append(VectorCluster(
                category=cat,
                label=cfg["label"],
                centroid_x=round(mean_x, 1),
                centroid_y=round(mean_y, 1),
                radius=round(max(max_dist + 45.0, 60.0), 1),
                doc_count=len(cat_nodes),
                color=cfg["color"]
            ))

        return VectorGraphResponse(
            nodes=nodes,
            edges=edges,
            clusters=clusters,
            query_node=query_node
        )

# Global Singleton Instance
vector_store = KnowledgeVectorStore()
