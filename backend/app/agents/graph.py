"""
LangGraph Multi-Agent Incident Resolution Workflow.
Implements StateGraph with conditional routing, retry loops, human-in-the-loop approvals, and verification.
"""
import time
from typing import Dict, Any, Literal
from langgraph.graph import StateGraph, START, END
from app.agents.state import IncidentGraphState
from app.agents.supervisor import supervisor_agent_node, escalation_node
from app.agents.triage import triage_agent_node
from app.agents.rag_agent import rag_agent_node
from app.agents.log_agent import log_analysis_agent_node
from app.agents.troubleshoot_agent import troubleshooting_agent_node
from app.agents.remediation_agent import remediation_agent_node
from app.agents.verification_agent import verification_agent_node
from app.agents.report_agent import report_agent_node
from app.models.schemas import (
    IncidentOut, IncidentSeverity, IncidentStatus, IncidentCategory, 
    TriageResult, LogAnalysisResult, RootCauseResult, RemediationPlan, 
    VerificationResult, PostMortemReport, RagCitation, AgentTrace, AgentType
)
from app.db.database import db

def retry_increment_node(state: IncidentGraphState) -> IncidentGraphState:
    """Helper node to increment retry count during re-investigation loop."""
    current_retry = state.get("retry_count", 0)
    new_retry = current_retry + 1
    incident_id = state.get("incident_id", "INC-000")
    
    trace = AgentTrace(
        trace_id=f"trace-retry-{int(time.time()*1000)}",
        incident_id=incident_id,
        agent_type=AgentType.SUPERVISOR,
        step_name=f"Re-Investigation Loop (Attempt {new_retry}/{state.get('max_retries', 2)})",
        input_data={"current_retry": current_retry, "max_retries": state.get("max_retries", 2)},
        output_data={"next_step": "TROUBLESHOOTING", "retry_attempt": new_retry},
        thought_process=f"Post-remediation SLI verification failed. Incrementing retry counter to {new_retry} and routing back to Troubleshooting Agent for root cause re-evaluation.",
        duration_ms=5,
        status="RUNNING"
    )
    db.add_trace(trace)
    current_traces = list(state.get("traces", []))
    current_traces.append(trace.model_dump())

    return {
        **state,
        "retry_count": new_retry,
        "next_step": "TROUBLESHOOTING",
        "traces": current_traces
    }

def route_after_remediation(state: IncidentGraphState) -> Literal["verification", "__end__"]:
    """Conditional router: Pauses graph if human approval is required for high-risk action."""
    status = state.get("status")
    if status == IncidentStatus.AWAITING_APPROVAL.value:
        return "__end__"
    return "verification"

def route_after_verification(state: IncidentGraphState) -> Literal["report", "retry_node", "escalate"]:
    """Conditional router: Evaluates SLI verification results."""
    verification = state.get("verification_result") or {}
    is_resolved = verification.get("is_resolved", False)
    retry_count = state.get("retry_count", 0)
    max_retries = state.get("max_retries", 2)

    if is_resolved:
        return "report"
    
    if retry_count < max_retries:
        return "retry_node"
    
    return "escalate"

def create_incident_workflow() -> StateGraph:
    workflow = StateGraph(IncidentGraphState)

    # Register Nodes
    workflow.add_node("supervisor", supervisor_agent_node)
    workflow.add_node("triage", triage_agent_node)
    workflow.add_node("rag", rag_agent_node)
    workflow.add_node("log_analysis", log_analysis_agent_node)
    workflow.add_node("troubleshooting", troubleshooting_agent_node)
    workflow.add_node("remediation", remediation_agent_node)
    workflow.add_node("verification", verification_agent_node)
    workflow.add_node("retry_node", retry_increment_node)
    workflow.add_node("escalate", escalation_node)
    workflow.add_node("report", report_agent_node)

    # Define Linear Orchestration Edges
    workflow.add_edge(START, "supervisor")
    workflow.add_edge("supervisor", "triage")
    workflow.add_edge("triage", "rag")
    workflow.add_edge("rag", "log_analysis")
    workflow.add_edge("log_analysis", "troubleshooting")
    workflow.add_edge("troubleshooting", "remediation")

    # Conditional Branching after Remediation (Security Guardrails)
    workflow.add_conditional_edges(
        "remediation",
        route_after_remediation,
        {
            "verification": "verification",
            "__end__": END
        }
    )

    # Conditional Branching after Verification (SLI SLO Criteria)
    workflow.add_conditional_edges(
        "verification",
        route_after_verification,
        {
            "report": "report",
            "retry_node": "retry_node",
            "escalate": "escalate"
        }
    )

    workflow.add_edge("retry_node", "troubleshooting")
    workflow.add_edge("escalate", "report")
    workflow.add_edge("report", END)

    return workflow.compile()

# Compiled LangGraph Workflow Instance
incident_app = create_incident_workflow()

def run_incident_graph(incident_id: str, resume_state: IncidentGraphState = None) -> IncidentGraphState:
    """Executes or resumes the LangGraph workflow and syncs all artifacts with DB."""
    incident = db.get_incident(incident_id)
    if not incident:
        raise ValueError(f"Incident with ID {incident_id} not found.")

    if resume_state is not None:
        initial_state = resume_state
    else:
        # Reset incident trace collection for clean investigation run
        incident.traces = []
        initial_state: IncidentGraphState = {
            "incident_id": incident.id,
            "title": incident.title,
            "description": incident.description,
            "raw_logs": incident.raw_logs,
            "category": incident.category.value if hasattr(incident.category, "value") else str(incident.category),
            "severity": incident.severity.value if hasattr(incident.severity, "value") else str(incident.severity),
            "status": incident.status.value if hasattr(incident.status, "value") else str(incident.status),
            "retry_count": incident.retry_count,
            "max_retries": incident.max_retries,
            "is_escalated": incident.is_escalated,
            "escalation_reason": incident.escalation_reason,
            "human_approval_received": False,
            "human_approved_action": None,
            "traces": [],
            "rag_citations": []
        }

    # Execute LangGraph Multi-Agent Swarm
    final_state = incident_app.invoke(initial_state)

    # Sync back to Incident in Database
    if final_state.get("category"):
        try:
            incident.category = IncidentCategory(final_state["category"])
        except Exception:
            pass
    if final_state.get("severity"):
        try:
            incident.severity = IncidentSeverity(final_state["severity"])
        except Exception:
            pass
    if final_state.get("status"):
        try:
            incident.status = IncidentStatus(final_state["status"])
        except Exception:
            pass

    if final_state.get("triage_result"):
        incident.triage_result = TriageResult.model_validate(final_state["triage_result"])
    
    if final_state.get("rag_citations"):
        incident.rag_citations = [RagCitation.model_validate(c) for c in final_state["rag_citations"]]

    if final_state.get("log_analysis"):
        incident.log_analysis = LogAnalysisResult.model_validate(final_state["log_analysis"])

    if final_state.get("root_cause"):
        incident.root_cause = RootCauseResult.model_validate(final_state["root_cause"])

    if final_state.get("remediation_plan"):
        incident.remediation_plan = RemediationPlan.model_validate(final_state["remediation_plan"])

    if final_state.get("verification_result"):
        incident.verification_result = VerificationResult.model_validate(final_state["verification_result"])

    if final_state.get("post_mortem_report"):
        incident.post_mortem_report = PostMortemReport.model_validate(final_state["post_mortem_report"])

    if final_state.get("traces"):
        incident.traces = [AgentTrace.model_validate(t) for t in final_state["traces"]]

    incident.retry_count = final_state.get("retry_count", incident.retry_count)
    incident.is_escalated = final_state.get("is_escalated", incident.is_escalated)
    incident.escalation_reason = final_state.get("escalation_reason", incident.escalation_reason)

    db.save_incident(incident)
    return final_state
