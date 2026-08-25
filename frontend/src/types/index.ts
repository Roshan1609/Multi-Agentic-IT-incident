export type IncidentSeverity = 'P1_CRITICAL' | 'P2_HIGH' | 'P3_MEDIUM' | 'P4_LOW';

export type IncidentStatus = 
  | 'NEW' 
  | 'TRIAGED' 
  | 'INVESTIGATING' 
  | 'AWAITING_APPROVAL' 
  | 'REMEDIATING' 
  | 'VERIFYING' 
  | 'RESOLVED' 
  | 'ESCALATED' 
  | 'CLOSED';

export type IncidentCategory = 
  | 'NETWORK' 
  | 'DATABASE' 
  | 'AUTHENTICATION' 
  | 'KUBERNETES' 
  | 'APPLICATION' 
  | 'SECURITY' 
  | 'INFRASTRUCTURE';

export type AgentType = 
  | 'SUPERVISOR' 
  | 'TRIAGE' 
  | 'RAG' 
  | 'LOG_ANALYSIS' 
  | 'TROUBLESHOOTING' 
  | 'REMEDIATION' 
  | 'VERIFICATION' 
  | 'REPORT';

export type UserRole = 'EMPLOYEE' | 'ENGINEER' | 'ADMIN';

export interface User {
  id: string;
  username: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface RagCitation {
  id: string;
  title: string;
  category: string;
  source_file: string;
  snippet: string;
  relevance_score: number;
  recommended_action?: string;
}

export interface LogAnalysisResult {
  error_type: string;
  affected_service: string;
  error_frequency: string;
  key_stacktrace_snippets: string[];
  anomalies_detected: string[];
  log_summary: string;
}

export interface TriageResult {
  severity: IncidentSeverity;
  priority_level: string;
  incident_type: IncidentCategory;
  affected_systems: string[];
  business_impact: string;
  suggested_sla_minutes: number;
}

export interface RootCauseResult {
  probable_root_cause: string;
  confidence_score: number;
  contributing_factors: string[];
  alternative_hypotheses: string[];
  technical_explanation: string;
  evidence_citations: string[];
}

export interface RemediationPlan {
  action_type: string;
  tool_name: string;
  target_resource: string;
  parameters: Record<string, any>;
  is_high_risk: boolean;
  risk_explanation: string;
  requires_approval: boolean;
  approval_status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'AUTO_APPROVED';
  execution_status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'AWAITING_APPROVAL';
  execution_output?: string;
  executed_at?: string;
}

export interface MetricCheck {
  metric_name: string;
  before_value: string;
  after_value: string;
  expected_threshold: string;
  passed: boolean;
}

export interface VerificationResult {
  is_resolved: boolean;
  verification_checks: MetricCheck[];
  latency_ms?: number;
  error_rate_percent?: number;
  service_health_status: string;
  verification_notes: string;
}

export interface PostMortemReport {
  report_id: string;
  incident_title: string;
  executive_summary: string;
  timeline_of_events: Array<{ timestamp: string; event: string }>;
  root_cause_summary: string;
  resolution_steps_taken: string[];
  verification_details: string;
  preventative_actions: string[];
  generated_at: string;
  markdown_content: string;
}

export interface AgentTrace {
  trace_id: string;
  incident_id: string;
  agent_type: AgentType;
  step_name: string;
  input_data?: Record<string, any>;
  output_data?: Record<string, any>;
  thought_process: string;
  duration_ms: number;
  created_at: string;
  status: 'SUCCESS' | 'FAILED' | 'RUNNING' | 'INTERRUPTED';
}

export interface Incident {
  id: string;
  title: string;
  description: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  status: IncidentStatus;
  raw_logs?: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  
  triage_result?: TriageResult;
  rag_citations: RagCitation[];
  log_analysis?: LogAnalysisResult;
  root_cause?: RootCauseResult;
  remediation_plan?: RemediationPlan;
  verification_result?: VerificationResult;
  post_mortem_report?: PostMortemReport;
  
  retry_count: number;
  max_retries: number;
  is_escalated: boolean;
  escalation_reason?: string;
  escalation_notes?: string;
  assigned_engineer?: string;
  
  traces: AgentTrace[];
}

export interface KBArticle {
  id: string;
  title: string;
  category: string;
  source_file: string;
  content: string;
  tags: string[];
  created_at: string;
}

export interface AdminStats {
  total_incidents: number;
  resolved_by_ai_count: number;
  escalated_count: number;
  pending_approval_count: number;
  ai_resolution_rate_percent: number;
  average_mttr_seconds: number;
  severity_distribution: Record<string, number>;
  category_distribution: Record<string, number>;
  agent_activity_counts: Record<string, number>;
}

export interface PresetScenario {
  key: string;
  title: string;
  category: string;
  description: string;
  service_name: string;
  raw_logs: string;
}

export interface ServiceTelemetry {
  name: string;
  status: string;
  [key: string]: any;
}

export interface VectorGraphNode {
  id: string;
  title: string;
  category: string;
  source_file: string;
  snippet: string;
  tags: string[];
  x: number;
  y: number;
  is_query: boolean;
  similarity_score?: number | null;
}

export interface VectorGraphEdge {
  source: string;
  target: string;
  similarity_score: number;
  distance: number;
}

export interface VectorCluster {
  category: string;
  label: string;
  centroid_x: number;
  centroid_y: number;
  radius: number;
  doc_count: number;
  color: string;
}

export interface VectorGraphResponse {
  nodes: VectorGraphNode[];
  edges: VectorGraphEdge[];
  clusters: VectorCluster[];
  query_node?: VectorGraphNode | null;
}
