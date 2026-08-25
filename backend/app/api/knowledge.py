"""
Knowledge Base & RAG Vector Search API Endpoints.
"""
from fastapi import APIRouter, HTTPException, Depends
from typing import List
import uuid

from app.models.schemas import (
    KBArticleCreate, KBArticleOut, KBSearchRequest, KBSearchResponse, 
    RagCitation, User, VectorGraphResponse
)
from app.rag.vector_store import vector_store
from app.api.auth import get_current_user
from typing import Optional

router = APIRouter(prefix="/knowledge", tags=["Knowledge Base"])

@router.get("", response_model=List[KBArticleOut])
def get_all_kb_articles():
    return vector_store.get_all_documents()

@router.get("/graph", response_model=VectorGraphResponse)
def get_knowledge_vector_graph(query: Optional[str] = None, top_k: int = 3):
    return vector_store.get_vector_graph(query=query, top_k=top_k)

@router.post("/graph", response_model=VectorGraphResponse)
def post_knowledge_vector_graph(payload: Optional[KBSearchRequest] = None):
    query_str = payload.query if payload else None
    top_k = payload.top_k if payload else 3
    return vector_store.get_vector_graph(query=query_str, top_k=top_k)

@router.post("", response_model=KBArticleOut)
def create_kb_article(
    payload: KBArticleCreate,
    current_user: User = Depends(get_current_user)
):
    doc_id = f"KB-CUSTOM-{uuid.uuid4().hex[:4].upper()}"
    vector_store.add_document(
        doc_id=doc_id,
        title=payload.title,
        category=payload.category,
        source_file=payload.source_file or f"docs/custom/{doc_id.lower()}.md",
        content=payload.content,
        tags=payload.tags
    )
    return KBArticleOut(
        id=doc_id,
        title=payload.title,
        category=payload.category,
        source_file=payload.source_file or f"docs/custom/{doc_id.lower()}.md",
        content=payload.content,
        tags=payload.tags,
        created_at="2026-08-23T12:00:00Z"
    )

@router.post("/search", response_model=KBSearchResponse)
def search_knowledge_base(payload: KBSearchRequest):
    citations = vector_store.search(
        query=payload.query,
        category=payload.category,
        top_k=payload.top_k
    )
    return KBSearchResponse(
        results=citations,
        total_found=len(citations)
    )
