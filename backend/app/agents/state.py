from typing import TypedDict, List, Dict, Any, Optional

class IncidentGraphState(TypedDict, total=False):
    incident_id: str
    title: str
    description: str
    raw_logs: Optional[str]
    category: str
    severity: str
    status: str
    
    # Agent Outputs
    triage_result: Optional[Dict[str, Any]]
    rag_citations: List[Dict[str, Any]]
    log_analysis: Optional[Dict[str, Any]]
    root_cause: Optional[Dict[str, Any]]
    remediation_plan: Optional[Dict[str, Any]]
    verification_result: Optional[Dict[str, Any]]
    post_mortem_report: Optional[Dict[str, Any]]
    
    # Workflow Loop & Escalation Controls
    retry_count: int
    max_retries: int
    is_escalated: bool
    escalation_reason: Optional[str]
    human_approval_received: bool
    human_approved_action: Optional[str]
    next_step: Optional[str]
    
    # Audit Traces
    traces: List[Dict[str, Any]]
    current_thought: Optional[str]
