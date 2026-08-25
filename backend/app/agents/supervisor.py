"""
Supervisor Agent: Orchestrates the multi-agent execution pipeline, enforces loop controls,
manages investigation retries, and evaluates conditions for human escalation.
"""
import time
from typing import Dict, Any
from app.agents.state import IncidentGraphState
from app.models.schemas import AgentType, AgentTrace, IncidentStatus
from app.db.database import db

def supervisor_agent_node(state: IncidentGraphState) -> IncidentGraphState:
    start_time = time.time()
    incident_id = state.get("incident_id", "INC-000")
    retry_count = state.get("retry_count", 0)
    max_retries = state.get("max_retries", 2)
    
    thought = f"Supervisor initiating autonomous multi-agent incident resolution workflow for {incident_id}."
    duration = int((time.time() - start_time) * 1000)

    trace = AgentTrace(
        trace_id=f"trace-sup-{int(time.time()*1000)}",
        incident_id=incident_id,
        agent_type=AgentType.SUPERVISOR,
        step_name="Workflow Initialization & Dispatch",
        input_data={"incident_id": incident_id, "retry_count": retry_count, "max_retries": max_retries},
        output_data={"next_step": "TRIAGE"},
        thought_process=thought,
        duration_ms=duration,
        status="SUCCESS"
    )
    db.add_trace(trace)

    current_traces = list(state.get("traces", []))
    current_traces.append(trace.model_dump())

    return {
        **state,
        "status": IncidentStatus.INVESTIGATING.value,
        "next_step": "TRIAGE",
        "traces": current_traces
    }

def escalation_node(state: IncidentGraphState) -> IncidentGraphState:
    """Escalation Node: Marks incident as escalated to human Tier-3 on-call SRE."""
    start_time = time.time()
    incident_id = state.get("incident_id", "INC-000")
    retry_count = state.get("retry_count", 0)
    reason = state.get("escalation_reason") or f"Automated remediation verification failed after {retry_count} re-investigation attempts."

    duration = int((time.time() - start_time) * 1000)
    trace = AgentTrace(
        trace_id=f"trace-esc-{int(time.time()*1000)}",
        incident_id=incident_id,
        agent_type=AgentType.SUPERVISOR,
        step_name="Human SRE Escalation Trigger",
        input_data={"retry_count": retry_count, "reason": reason},
        output_data={"escalated": True, "assigned_tier": "Tier-3 On-Call SRE Team"},
        thought_process=f"Escalating incident {incident_id} to human engineer: {reason}",
        duration_ms=duration,
        status="SUCCESS"
    )
    db.add_trace(trace)

    current_traces = list(state.get("traces", []))
    current_traces.append(trace.model_dump())

    return {
        **state,
        "is_escalated": True,
        "escalation_reason": reason,
        "status": IncidentStatus.ESCALATED.value,
        "next_step": "REPORT",
        "traces": current_traces
    }
