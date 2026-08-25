"""
Incidents API: Management, LangGraph Execution, Human Approvals, and Traces.
"""
from fastapi import APIRouter, HTTPException, Depends, Query, BackgroundTasks
from typing import List, Optional
from datetime import datetime
import uuid

from app.models.schemas import (
    IncidentCreate, IncidentOut, IncidentStatus, IncidentSeverity, IncidentCategory,
    RemediationApprovalRequest, EscalationRequest, AgentTrace, User
)
from app.db.database import db
from app.api.auth import get_current_user
from app.sandbox.log_generator import get_preset
from app.sandbox.infrastructure import infrastructure
from app.agents.graph import run_incident_graph
from app.sandbox.tools import tool_runner
from app.agents.state import IncidentGraphState

router = APIRouter(prefix="/incidents", tags=["Incidents"])

@router.get("", response_model=List[IncidentOut])
def list_incidents(
    status: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    search: Optional[str] = Query(None)
):
    return db.list_incidents(status=status, severity=severity, category=category, search=search)

@router.post("", response_model=IncidentOut)
def create_incident(
    payload: IncidentCreate,
    current_user: User = Depends(get_current_user)
):
    inc_id = f"INC-{uuid.uuid4().hex[:6].upper()}"
    now_str = datetime.utcnow().isoformat()

    title = payload.title
    description = payload.description
    category = payload.category or IncidentCategory.APPLICATION
    severity = payload.severity or IncidentSeverity.P2_HIGH
    raw_logs = payload.raw_logs

    # If synthetic preset was selected, load scenario data and inject failure into sandbox
    if payload.preset_key:
        preset = get_preset(payload.preset_key)
        title = title or preset.get("title", "Synthetic Incident")
        description = description or preset.get("description", "Automated incident report.")
        raw_logs = raw_logs or preset.get("raw_logs", "")
        cat_str = preset.get("category", "APPLICATION")
        try:
            category = IncidentCategory(cat_str)
        except Exception:
            category = IncidentCategory.APPLICATION
            
        # Inject failure into simulated infrastructure sandbox
        infrastructure.inject_failure(payload.preset_key)

    is_escalated = bool(payload.escalate_immediately)
    status = IncidentStatus.ESCALATED if is_escalated else IncidentStatus.NEW

    new_inc = IncidentOut(
        id=inc_id,
        title=title,
        description=description,
        category=category,
        severity=severity,
        status=status,
        raw_logs=raw_logs,
        created_by=current_user.name,
        created_at=now_str,
        updated_at=now_str,
        retry_count=0,
        max_retries=2,
        is_escalated=is_escalated,
        escalation_reason=payload.escalation_reason if is_escalated else None,
        escalation_notes=payload.escalation_notes if is_escalated else None,
        assigned_engineer=payload.escalated_to if is_escalated else None,
        traces=[]
    )

    db.save_incident(new_inc)
    return new_inc

@router.get("/{incident_id}", response_model=IncidentOut)
def get_incident_detail(incident_id: str):
    inc = db.get_incident(incident_id)
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")
    return inc

@router.post("/{incident_id}/investigate", response_model=IncidentOut)
def start_ai_investigation(
    incident_id: str,
    current_user: User = Depends(get_current_user)
):
    inc = db.get_incident(incident_id)
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    try:
        # Run LangGraph multi-agent swarm
        run_incident_graph(incident_id)
        updated_inc = db.get_incident(incident_id)
        return updated_inc
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Agent workflow error: {str(e)}")

@router.post("/{incident_id}/approve-remediation", response_model=IncidentOut)
def approve_or_reject_remediation(
    incident_id: str,
    payload: RemediationApprovalRequest,
    current_user: User = Depends(get_current_user)
):
    inc = db.get_incident(incident_id)
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    if not inc.remediation_plan:
        raise HTTPException(status_code=400, detail="No remediation plan pending for this incident.")

    if current_user.role not in [UserRole.ENGINEER, UserRole.ADMIN]:
        raise HTTPException(
            status_code=403,
            detail=f"Permission denied for user '{current_user.name}' (Role: {current_user.role.value}). Only IT Support SREs (Engineers) and Admins can authorize or reject high-risk remediation actions."
        )

    plan = inc.remediation_plan
    if not payload.approved:
        # Remediation rejected by engineer -> Escalate
        inc.is_escalated = True
        inc.status = IncidentStatus.ESCALATED
        inc.escalation_reason = f"Remediation plan rejected by engineer ({current_user.name}): {payload.notes or 'Manual intervention requested'}"
        plan.approval_status = "REJECTED"
        plan.execution_status = "FAILED"
        db.save_incident(inc)
        return inc

    # Remediation approved by engineer -> Resume LangGraph with approved action
    plan.approval_status = "APPROVED"
    plan.execution_status = "IN_PROGRESS"
    db.save_incident(inc)

    resume_state: IncidentGraphState = {
        "incident_id": inc.id,
        "title": inc.title,
        "description": inc.description,
        "raw_logs": inc.raw_logs,
        "category": inc.category.value,
        "severity": inc.severity.value,
        "status": IncidentStatus.REMEDIATING.value,
        "triage_result": inc.triage_result.model_dump() if inc.triage_result else None,
        "rag_citations": [c.model_dump() for c in inc.rag_citations],
        "log_analysis": inc.log_analysis.model_dump() if inc.log_analysis else None,
        "root_cause": inc.root_cause.model_dump() if inc.root_cause else None,
        "remediation_plan": plan.model_dump(),
        "verification_result": None,
        "post_mortem_report": None,
        "retry_count": inc.retry_count,
        "max_retries": inc.max_retries,
        "is_escalated": False,
        "escalation_reason": None,
        "human_approval_received": True,
        "human_approved_action": plan.tool_name,
        "traces": [t.model_dump() for t in inc.traces]
    }

    try:
        run_incident_graph(incident_id, resume_state=resume_state)
        return db.get_incident(incident_id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed resuming workflow: {str(e)}")

@router.post("/{incident_id}/escalate", response_model=IncidentOut)
def escalate_incident(
    incident_id: str,
    payload: EscalationRequest,
    current_user: User = Depends(get_current_user)
):
    inc = db.get_incident(incident_id)
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    inc.is_escalated = True
    inc.status = IncidentStatus.ESCALATED
    inc.escalation_reason = payload.reason
    inc.escalation_notes = payload.notes
    inc.assigned_engineer = payload.escalated_to or "Sarah Chen (IT Support SRE)"
    if payload.severity_override:
        inc.severity = payload.severity_override
    inc.updated_at = datetime.utcnow().isoformat()
    db.save_incident(inc)
    return inc

@router.post("/{incident_id}/retry", response_model=IncidentOut)
def retry_investigation(
    incident_id: str,
    current_user: User = Depends(get_current_user)
):
    inc = db.get_incident(incident_id)
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    inc.retry_count += 1
    inc.status = IncidentStatus.INVESTIGATING
    db.save_incident(inc)

    try:
        run_incident_graph(incident_id)
        return db.get_incident(incident_id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Retry workflow failed: {str(e)}")

@router.get("/{incident_id}/traces", response_model=List[AgentTrace])
def get_incident_traces(incident_id: str):
    inc = db.get_incident(incident_id)
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")
    return inc.traces

@router.get("/{incident_id}/report")
def get_incident_report(incident_id: str):
    inc = db.get_incident(incident_id)
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")
    if not inc.post_mortem_report:
        raise HTTPException(status_code=404, detail="Post-mortem report has not yet been generated for this incident.")
    return inc.post_mortem_report
