from datetime import datetime
from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

class IncidentSeverity(str, Enum):
    P1_CRITICAL = "P1_CRITICAL"
    P2_HIGH = "P2_HIGH"
    P3_MEDIUM = "P3_MEDIUM"
    P4_LOW = "P4_LOW"

class IncidentStatus(str, Enum):
    NEW = "NEW"
    TRIAGED = "TRIAGED"
    INVESTIGATING = "INVESTIGATING"
    AWAITING_APPROVAL = "AWAITING_APPROVAL"
    REMEDIATING = "REMEDIATING"
    VERIFYING = "VERIFYING"
    RESOLVED = "RESOLVED"
    ESCALATED = "ESCALATED"
    CLOSED = "CLOSED"

class IncidentCategory(str, Enum):
    NETWORK = "NETWORK"
    DATABASE = "DATABASE"
    AUTHENTICATION = "AUTHENTICATION"
    KUBERNETES = "KUBERNETES"
    APPLICATION = "APPLICATION"
    SECURITY = "SECURITY"
    INFRASTRUCTURE = "INFRASTRUCTURE"

class AgentType(str, Enum):
    SUPERVISOR = "SUPERVISOR"
    TRIAGE = "TRIAGE"
    RAG = "RAG"
    LOG_ANALYSIS = "LOG_ANALYSIS"
    TROUBLESHOOTING = "TROUBLESHOOTING"
    REMEDIATION = "REMEDIATION"
    VERIFICATION = "VERIFICATION"
    REPORT = "REPORT"

class UserRole(str, Enum):
    EMPLOYEE = "EMPLOYEE"
    ENGINEER = "ENGINEER"
    ADMIN = "ADMIN"

# Auth Schemas
class User(BaseModel):
    id: str
    username: str
    name: str
    email: str
    role: UserRole

class LoginRequest(BaseModel):
    username: str
    password: str

class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: User

# Agent Artifacts
class RagCitation(BaseModel):
    id: str
    title: str
    category: str
    source_file: str
    snippet: str
    relevance_score: float
    recommended_action: Optional[str] = None

class LogAnalysisResult(BaseModel):
    error_type: str
    affected_service: str
    error_frequency: str
    key_stacktrace_snippets: List[str] = []
    anomalies_detected: List[str] = []
    log_summary: str

class TriageResult(BaseModel):
    severity: IncidentSeverity
    priority_level: str
    incident_type: IncidentCategory
    affected_systems: List[str] = []
    business_impact: str
    suggested_sla_minutes: int

class RootCauseResult(BaseModel):
    probable_root_cause: str
    confidence_score: float = Field(..., ge=0.0, le=1.0)
    contributing_factors: List[str] = []
    alternative_hypotheses: List[str] = []
    technical_explanation: str
    evidence_citations: List[str] = []

class RemediationPlan(BaseModel):
    action_type: str
    tool_name: str
    target_resource: str
    parameters: Dict[str, Any] = {}
    is_high_risk: bool = False
    risk_explanation: str = ""
    requires_approval: bool = False
    approval_status: str = "PENDING" # PENDING, APPROVED, REJECTED, AUTO_APPROVED
    execution_status: str = "NOT_STARTED" # NOT_STARTED, IN_PROGRESS, COMPLETED, FAILED
    execution_output: Optional[str] = None
    executed_at: Optional[str] = None

class MetricCheck(BaseModel):
    metric_name: str
    before_value: str
    after_value: str
    expected_threshold: str
    passed: bool

class VerificationResult(BaseModel):
    is_resolved: bool
    verification_checks: List[MetricCheck] = []
    latency_ms: Optional[float] = None
    error_rate_percent: Optional[float] = None
    service_health_status: str = "UNKNOWN"
    verification_notes: str = ""

class PostMortemReport(BaseModel):
    report_id: str
    incident_title: str
    executive_summary: str
    timeline_of_events: List[Dict[str, str]] = []
    root_cause_summary: str
    resolution_steps_taken: List[str] = []
    verification_details: str
    preventative_actions: List[str] = []
    generated_at: str
    markdown_content: str

class AgentTrace(BaseModel):
    trace_id: str
    incident_id: str
    agent_type: AgentType
    step_name: str
    input_data: Optional[Dict[str, Any]] = None
    output_data: Optional[Dict[str, Any]] = None
    thought_process: str = ""
    duration_ms: int = 0
    created_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat())
    status: str = "SUCCESS" # SUCCESS, FAILED, RUNNING, INTERRUPTED

# Incident Schemas
class IncidentCreate(BaseModel):
    title: str
    description: str
    category: Optional[IncidentCategory] = IncidentCategory.APPLICATION
    severity: Optional[IncidentSeverity] = IncidentSeverity.P2_HIGH
    raw_logs: Optional[str] = None
    preset_key: Optional[str] = None # Quick synthetic scenario preset
    escalate_immediately: Optional[bool] = False
    escalation_reason: Optional[str] = None
    escalated_to: Optional[str] = None
    escalation_notes: Optional[str] = None

class RemediationApprovalRequest(BaseModel):
    approved: bool
    notes: Optional[str] = None
    approved_by: Optional[str] = None

class EscalationRequest(BaseModel):
    reason: str
    escalated_to: str
    notes: Optional[str] = None
    severity_override: Optional[IncidentSeverity] = None

class IncidentOut(BaseModel):
    id: str
    title: str
    description: str
    category: IncidentCategory
    severity: IncidentSeverity
    status: IncidentStatus
    raw_logs: Optional[str] = None
    created_by: str
    created_at: str
    updated_at: str
    
    # AI Workflow artifacts
    triage_result: Optional[TriageResult] = None
    rag_citations: List[RagCitation] = []
    log_analysis: Optional[LogAnalysisResult] = None
    root_cause: Optional[RootCauseResult] = None
    remediation_plan: Optional[RemediationPlan] = None
    verification_result: Optional[VerificationResult] = None
    post_mortem_report: Optional[PostMortemReport] = None
    
    # Orchestration state
    retry_count: int = 0
    max_retries: int = 2
    is_escalated: bool = False
    escalation_reason: Optional[str] = None
    escalation_notes: Optional[str] = None
    assigned_engineer: Optional[str] = None
    
    # Traces
    traces: List[AgentTrace] = []

# Knowledge Base Schemas
class KBArticleCreate(BaseModel):
    title: str
    category: str
    source_file: str
    content: str
    tags: List[str] = []

class KBArticleOut(BaseModel):
    id: str
    title: str
    category: str
    source_file: str
    content: str
    tags: List[str] = []
    created_at: str

class KBSearchRequest(BaseModel):
    query: str
    category: Optional[str] = None
    top_k: int = 4

class KBSearchResponse(BaseModel):
    results: List[RagCitation]
    total_found: int

# System Telemetry & Admin Stats
class AdminStats(BaseModel):
    total_incidents: int
    resolved_by_ai_count: int
    escalated_count: int
    pending_approval_count: int
    ai_resolution_rate_percent: float
    average_mttr_seconds: float
    severity_distribution: Dict[str, int]
    category_distribution: Dict[str, int]
    agent_activity_counts: Dict[str, int]

# Vector Graph 2D Embedding Models
class VectorGraphNode(BaseModel):
    id: str
    title: str
    category: str
    source_file: str
    snippet: str
    tags: List[str] = []
    x: float
    y: float
    is_query: bool = False
    similarity_score: Optional[float] = None

class VectorGraphEdge(BaseModel):
    source: str
    target: str
    similarity_score: float
    distance: float

class VectorCluster(BaseModel):
    category: str
    label: str
    centroid_x: float
    centroid_y: float
    radius: float
    doc_count: int
    color: str

class VectorGraphResponse(BaseModel):
    nodes: List[VectorGraphNode]
    edges: List[VectorGraphEdge]
    clusters: List[VectorCluster]
    query_node: Optional[VectorGraphNode] = None

