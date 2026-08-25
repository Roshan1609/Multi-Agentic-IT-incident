"""
RAG Agent: Retrieves relevant IT documentation, SOPs, past incidents, and policy guardrails from Vector Store.
"""
import time
from typing import Dict, Any, List
from app.agents.state import IncidentGraphState
from app.rag.vector_store import vector_store
from app.models.schemas import AgentType, AgentTrace, RagCitation
from app.db.database import db

def rag_agent_node(state: IncidentGraphState) -> IncidentGraphState:
    start_time = time.time()
    title = state.get("title", "")
    description = state.get("description", "")
    category = state.get("category", "")
    raw_logs = state.get("raw_logs", "") or ""

    query = f"{title} {description} {category} {raw_logs[:300]}"
    citations = vector_store.search(query=query, category=category, top_k=3)
    
    # If category filter gave 0 results, search across all docs
    if not citations:
        citations = vector_store.search(query=query, category="ALL", top_k=3)

    duration = int((time.time() - start_time) * 1000)
    citations_data = [c.model_dump() for c in citations]

    trace = AgentTrace(
        trace_id=f"trace-rag-{int(time.time()*1000)}",
        incident_id=state["incident_id"],
        agent_type=AgentType.RAG,
        step_name="Knowledge Base Retrieval & Citation",
        input_data={"query": query[:200], "category": category},
        output_data={"citations_count": len(citations), "citations": citations_data},
        thought_process=f"Retrieved {len(citations)} relevant IT runbooks and post-mortems. Top match: '{citations[0].title if citations else 'None'}' with relevance score {citations[0].relevance_score if citations else 0.0}.",
        duration_ms=duration,
        status="SUCCESS"
    )
    db.add_trace(trace)

    current_traces = list(state.get("traces", []))
    current_traces.append(trace.model_dump())

    return {
        **state,
        "rag_citations": citations_data,
        "next_step": "LOG_ANALYSIS",
        "traces": current_traces
    }
