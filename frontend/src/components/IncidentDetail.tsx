import React, { useState } from 'react';
import { 
  ArrowLeft, Play, ShieldAlert, CheckCircle2, RefreshCw, FileText, 
  Zap, Layers, Sparkles, Check, Copy, Download, XCircle 
} from 'lucide-react';
import type { Incident, AgentTrace, User } from '../types';
import { api } from '../services/api';

interface IncidentDetailProps {
  incident: Incident;
  onBack: () => void;
  onRefresh: () => void;
  currentUser: User;
}

export const IncidentDetail: React.FC<IncidentDetailProps> = ({
  incident,
  onBack,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<'graph' | 'traces' | 'rca' | 'remediation' | 'verification' | 'report'>('graph');
  const [isRunning, setIsRunning] = useState(false);
  const [selectedAgentNode, setSelectedAgentNode] = useState<string>('supervisor');
  const [showEscalateModal, setShowEscalateModal] = useState(false);
  const [escalateReason, setEscalateReason] = useState('');
  const [escalateNotes, setEscalateNotes] = useState('');
  const [copiedReport, setCopiedReport] = useState(false);

  const handleStartInvestigation = async () => {
    setIsRunning(true);
    try {
      await api.startInvestigation(incident.id);
      onRefresh();
    } catch (err: any) {
      alert(`Investigation failed: ${err.message}`);
    } finally {
      setIsRunning(false);
    }
  };

  const handleApproveRemediation = async (approved: boolean) => {
    setIsRunning(true);
    try {
      await api.approveRemediation(incident.id, approved);
      onRefresh();
    } catch (err: any) {
      alert(`Approval action failed: ${err.message}`);
    } finally {
      setIsRunning(false);
    }
  };

  const handleEscalateSubmit = async () => {
    if (!escalateReason.trim()) return;
    try {
      await api.escalateIncident(incident.id, escalateReason, 'Sarah Chen (IT Support SRE)', escalateNotes);
      setShowEscalateModal(false);
      onRefresh();
    } catch (err: any) {
      alert(`Escalation failed: ${err.message}`);
    }
  };

  const copyReportMarkdown = () => {
    if (incident.post_mortem_report?.markdown_content) {
      navigator.clipboard.writeText(incident.post_mortem_report.markdown_content);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2000);
    }
  };

  const downloadReportFile = () => {
    if (incident.post_mortem_report?.markdown_content) {
      const element = document.createElement('a');
      const file = new Blob([incident.post_mortem_report.markdown_content], { type: 'text/markdown' });
      element.href = URL.createObjectURL(file);
      element.download = `Incident-Report-${incident.id}.md`;
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
    }
  };

  const getTraceForAgent = (agentType: string): AgentTrace | undefined => {
    return incident.traces.find(t => t.agent_type.toLowerCase() === agentType.toLowerCase() || t.agent_type.replace('_', '').toLowerCase() === agentType.toLowerCase());
  };

  const getSeverityBadge = (sev: string) => {
    switch (sev) {
      case 'P1_CRITICAL':
        return 'bg-red-500/15 text-red-400 border-red-500/30';
      case 'P2_HIGH':
        return 'bg-orange-500/15 text-orange-400 border-orange-500/30';
      case 'P3_MEDIUM':
        return 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30';
      default:
        return 'bg-blue-500/15 text-blue-400 border-blue-500/30';
    }
  };

  const graphNodes = [
    { id: 'supervisor', name: 'Supervisor Agent', agentType: 'SUPERVISOR', role: 'Workflow Coordinator' },
    { id: 'triage', name: 'Triage Agent', agentType: 'TRIAGE', role: 'Severity & SLA Classifier' },
    { id: 'rag', name: 'RAG Agent', agentType: 'RAG', role: 'Runbook & Policy Retrieval' },
    { id: 'log_analysis', name: 'Log Analysis Agent', agentType: 'LOG_ANALYSIS', role: 'Anomaly & Stacktrace Parser' },
    { id: 'troubleshooting', name: 'Troubleshooting Agent', agentType: 'TROUBLESHOOTING', role: 'Root Cause Synthesizer' },
    { id: 'remediation', name: 'Remediation Agent', agentType: 'REMEDIATION', role: 'Guardrails & Tool Execution' },
    { id: 'verification', name: 'Verification Agent', agentType: 'VERIFICATION', role: 'SLI Health & Metric Check' },
    { id: 'report', name: 'Report Agent', agentType: 'REPORT', role: 'Post-Mortem Generator' },
  ];

  return (
    <div className="space-y-6">
      
      {/* Top Breadcrumb & Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-blue-400">{incident.id}</span>
              <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${getSeverityBadge(incident.severity)}`}>
                {incident.severity}
              </span>
              <span className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                {incident.category}
              </span>
              <span className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                {incident.status}
              </span>
              {incident.is_escalated && (
                <span className="rounded-md border border-rose-500/30 bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                  ESCALATED
                </span>
              )}
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-white mt-1 leading-tight">{incident.title}</h1>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 self-stretch sm:self-auto">
          <button
            onClick={handleStartInvestigation}
            disabled={isRunning}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-500/25 hover:from-blue-500 hover:to-indigo-500 transition-all disabled:opacity-50 cursor-pointer"
          >
            <Play className={`h-3.5 w-3.5 fill-current ${isRunning ? 'animate-spin' : ''}`} />
            <span>{isRunning ? 'Swarm Executing...' : incident.status === 'NEW' ? 'Start AI Investigation Swarm' : 'Re-Run AI Swarm'}</span>
          </button>

          {!incident.is_escalated && (
            <button
              onClick={() => setShowEscalateModal(true)}
              className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-950/30 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-900/40 transition-colors"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Escalate</span>
            </button>
          )}

          <button
            onClick={onRefresh}
            className="rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
            title="Refresh"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Human-in-the-Loop Approval Banner if Awaiting Approval */}
      {incident.status === 'AWAITING_APPROVAL' && incident.remediation_plan && (
        <div className="rounded-2xl border border-purple-500/50 bg-gradient-to-r from-purple-950/40 to-slate-900 p-5 shadow-2xl animate-pulse">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="flex h-2 w-2 rounded-full bg-purple-400 animate-ping" />
                <h4 className="text-sm font-bold text-purple-200">
                  HUMAN SRE APPROVAL REQUIRED — Security Guardrail Triggered
                </h4>
              </div>
              <p className="text-xs text-slate-300">
                Remediation Agent proposes high-risk action: <strong className="text-purple-300 font-mono">{incident.remediation_plan.tool_name}</strong> on <strong className="text-purple-300 font-mono">{incident.remediation_plan.target_resource}</strong>.
              </p>
              <p className="text-[11px] text-slate-400">
                Risk Warning: {incident.remediation_plan.risk_explanation}
              </p>
            </div>

            <div className="flex items-center gap-2 self-end md:self-center">
              <button
                onClick={() => handleApproveRemediation(false)}
                disabled={isRunning}
                className="flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-2 text-xs font-semibold text-red-300 hover:bg-red-900/50 transition-all cursor-pointer"
              >
                <XCircle className="h-4 w-4" />
                <span>Reject & Escalate</span>
              </button>

              <button
                onClick={() => handleApproveRemediation(true)}
                disabled={isRunning}
                className="flex items-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-purple-500/25 hover:bg-purple-500 transition-all cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Authorize & Execute</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-800 pb-2">
        {[
          { id: 'graph', label: 'LangGraph Swarm Flow', icon: Layers },
          { id: 'traces', label: `Agent Traces (${incident.traces.length})`, icon: FileText },
          { id: 'rca', label: 'Root Cause & RAG', icon: Sparkles },
          { id: 'remediation', label: 'Remediation & Guardrails', icon: Zap },
          { id: 'verification', label: 'SLI Verification', icon: CheckCircle2 },
          { id: 'report', label: 'Post-Mortem Report', icon: FileText },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition-all ${
                isActive
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: LangGraph Swarm Flow Diagram & Interactive Node Inspection */}
      {activeTab === 'graph' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-6">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-4 flex items-center justify-between">
              <span>LangGraph Multi-Agent Orchestration Topology</span>
              <span className="text-[11px] text-blue-400 font-normal">Click any node to inspect agent context</span>
            </h3>

            {/* Visual Node Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {graphNodes.map((node, index) => {
                const trace = getTraceForAgent(node.agentType);
                const isExecuted = !!trace;
                const isSelected = selectedAgentNode === node.id;

                return (
                  <div
                    key={node.id}
                    onClick={() => setSelectedAgentNode(node.id)}
                    className={`relative flex flex-col p-4 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-blue-500 bg-blue-500/10 shadow-lg shadow-blue-500/15'
                        : isExecuted
                        ? 'border-slate-700/80 bg-slate-900/60 hover:border-slate-600'
                        : 'border-slate-800/50 bg-slate-950/40 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                        Step 0{index + 1}
                      </span>
                      {isExecuted ? (
                        <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-medium">
                          <CheckCircle2 className="h-3 w-3" />
                          {trace?.duration_ms}ms
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-500">Pending</span>
                      )}
                    </div>

                    <h4 className="text-xs font-bold text-white">{node.name}</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">{node.role}</p>

                    {isSelected && (
                      <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-8 h-1 bg-blue-500 rounded-full" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Node Detail Box */}
          {(() => {
            const activeNodeInfo = graphNodes.find(n => n.id === selectedAgentNode);
            const trace = activeNodeInfo ? getTraceForAgent(activeNodeInfo.agentType) : null;

            return (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-400 border border-blue-500/20 font-bold text-xs">
                      {activeNodeInfo?.name.charAt(0)}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">{activeNodeInfo?.name} Context</h4>
                      <p className="text-[11px] text-slate-400">{activeNodeInfo?.role}</p>
                    </div>
                  </div>
                  {trace && (
                    <span className="text-xs text-slate-400">
                      Duration: <strong className="text-white font-mono">{trace.duration_ms}ms</strong>
                    </span>
                  )}
                </div>

                {trace ? (
                  <div className="space-y-3">
                    <div className="rounded-xl bg-slate-950/60 p-3.5 border border-slate-800">
                      <p className="text-[11px] font-semibold uppercase text-slate-400 mb-1">Agent Thought & Planning</p>
                      <p className="text-xs text-slate-200 italic font-mono leading-relaxed">
                        "{trace.thought_process}"
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <p className="text-[11px] font-semibold uppercase text-slate-400 mb-1">Inputs Captured</p>
                        <pre className="rounded-xl bg-slate-950 p-3 text-[11px] font-mono text-slate-300 overflow-x-auto border border-slate-800/80 max-h-48">
                          {JSON.stringify(trace.input_data, null, 2)}
                        </pre>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase text-slate-400 mb-1">Structured Outputs Emitted</p>
                        <pre className="rounded-xl bg-slate-950 p-3 text-[11px] font-mono text-emerald-400 overflow-x-auto border border-slate-800/80 max-h-48">
                          {JSON.stringify(trace.output_data, null, 2)}
                        </pre>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic py-4 text-center">
                    This agent node has not yet executed. Click "Start AI Investigation Swarm" to run the pipeline.
                  </p>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* Tab 2: Agent Execution Traces */}
      {activeTab === 'traces' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Chronological Multi-Agent Execution Log
            </h3>
            <span className="text-xs text-slate-500">{incident.traces.length} steps recorded</span>
          </div>

          <div className="space-y-3">
            {incident.traces.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 rounded-2xl border border-slate-800 bg-slate-900/40">
                No execution traces available yet.
              </div>
            ) : (
              incident.traces.map((trace, idx) => (
                <div
                  key={trace.trace_id || idx}
                  className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-blue-500/20 text-blue-300 px-2 py-0.5 text-[10px] font-bold border border-blue-500/30">
                        {trace.agent_type}
                      </span>
                      <span className="text-xs font-semibold text-white">{trace.step_name}</span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-slate-400">
                      <span className="font-mono text-emerald-400">{trace.duration_ms}ms</span>
                      <span>•</span>
                      <span>{trace.created_at.split('T')[1]?.substring(0, 8)} UTC</span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-950/60 p-3 border border-slate-800/60 text-xs font-mono text-slate-300">
                    <strong className="text-blue-400 font-semibold">Reasoning:</strong> {trace.thought_process}
                  </div>

                  {trace.output_data && (
                    <details className="text-xs text-slate-400 cursor-pointer">
                      <summary className="hover:text-slate-200 font-medium select-none">View Structured Payload</summary>
                      <pre className="mt-2 rounded-xl bg-slate-950 p-3 font-mono text-[11px] text-slate-300 overflow-x-auto border border-slate-800">
                        {JSON.stringify(trace.output_data, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 3: RCA & Evidence */}
      {activeTab === 'rca' && (
        <div className="space-y-6">
          {incident.root_cause ? (
            <div className="space-y-4">
              {/* Confidence & Root Cause Summary */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-blue-400" />
                    Probable Root Cause Identification
                  </h3>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400">Confidence Score:</span>
                    <div className="flex items-center gap-1.5 bg-blue-950/60 border border-blue-500/30 px-2.5 py-1 rounded-lg">
                      <span className="text-xs font-bold text-blue-400 font-mono">
                        {(incident.root_cause.confidence_score * 100).toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs sm:text-sm font-medium text-blue-200">
                  {incident.root_cause.probable_root_cause}
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Technical Mechanism & Explanation
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
                    {incident.root_cause.technical_explanation}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-300 mb-2">Contributing Factors</h4>
                    <ul className="space-y-1.5 text-xs text-slate-400">
                      {incident.root_cause.contributing_factors.map((f, i) => (
                        <li key={i} className="flex items-start gap-2 bg-slate-950/40 p-2 rounded-lg border border-slate-800/80">
                          <span className="text-blue-400 font-bold">•</span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-slate-300 mb-2">Alternative Hypotheses Evaluated</h4>
                    <ul className="space-y-1.5 text-xs text-slate-400">
                      {incident.root_cause.alternative_hypotheses.map((h, i) => (
                        <li key={i} className="flex items-start gap-2 bg-slate-950/40 p-2 rounded-lg border border-slate-800/80">
                          <span className="text-slate-500 font-bold">✕</span>
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* RAG Knowledge Citations */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Layers className="h-4 w-4 text-indigo-400" />
                  RAG Evidence Citations & Runbooks Retrieved
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {incident.rag_citations.map((cite, idx) => (
                    <div key={idx} className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-blue-400">{cite.id}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-800">
                          Score: {(cite.relevance_score * 100).toFixed(0)}%
                        </span>
                      </div>
                      <h5 className="text-xs font-semibold text-white">{cite.title}</h5>
                      <p className="text-[11px] font-mono text-slate-500">{cite.source_file}</p>
                      <p className="text-xs text-slate-400 bg-slate-900/60 p-2.5 rounded-lg border border-slate-800/80 line-clamp-3">
                        {cite.snippet}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-500 rounded-2xl border border-slate-800 bg-slate-900/40">
              Root cause analysis will be generated during the AI investigation swarm.
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Remediation Plan & Guardrails */}
      {activeTab === 'remediation' && (
        <div className="space-y-6">
          {incident.remediation_plan ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-yellow-400" />
                  <h3 className="text-sm font-bold text-white">Remediation Action Plan</h3>
                </div>
                <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                  incident.remediation_plan.is_high_risk
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                }`}>
                  {incident.remediation_plan.is_high_risk ? 'HIGH RISK ACTION' : 'SAFE / PRE-APPROVED'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <p className="text-[10px] text-slate-400 uppercase font-medium">Tool Function</p>
                  <p className="text-xs font-bold text-blue-400 font-mono mt-1">{incident.remediation_plan.tool_name}</p>
                </div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <p className="text-[10px] text-slate-400 uppercase font-medium">Target Resource</p>
                  <p className="text-xs font-bold text-slate-200 font-mono mt-1">{incident.remediation_plan.target_resource}</p>
                </div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <p className="text-[10px] text-slate-400 uppercase font-medium">Execution Status</p>
                  <p className="text-xs font-bold text-emerald-400 font-mono mt-1">{incident.remediation_plan.execution_status}</p>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-300 mb-1">Action Description</p>
                <p className="text-xs text-slate-300 bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                  {incident.remediation_plan.action_type}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-300 mb-1">Guardrail & Blast Radius Analysis</p>
                <p className="text-xs text-slate-400 bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                  {incident.remediation_plan.risk_explanation}
                </p>
              </div>

              {incident.remediation_plan.execution_output && (
                <div>
                  <p className="text-xs font-semibold text-slate-300 mb-1">Remediation Execution Output</p>
                  <pre className="rounded-xl bg-slate-950 p-3.5 text-xs font-mono text-emerald-400 border border-slate-800">
                    {incident.remediation_plan.execution_output}
                  </pre>
                </div>
              )}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-500 rounded-2xl border border-slate-800 bg-slate-900/40">
              No remediation plan formulated yet.
            </div>
          )}
        </div>
      )}

      {/* Tab 5: SLI Verification Result */}
      {activeTab === 'verification' && (
        <div className="space-y-6">
          {incident.verification_result ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Post-Remediation SLI Verification Matrix
                </h3>
                <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                  incident.verification_result.is_resolved
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                    : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                }`}>
                  {incident.verification_result.is_resolved ? 'VERIFICATION PASSED' : 'HEALTH CHECKS FAILED'}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase text-[10px]">
                      <th className="py-2.5 px-3">SLI Metric</th>
                      <th className="py-2.5 px-3">Before Value</th>
                      <th className="py-2.5 px-3">After Value</th>
                      <th className="py-2.5 px-3">Expected SLO</th>
                      <th className="py-2.5 px-3 text-right">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono">
                    {incident.verification_result.verification_checks.map((c, i) => (
                      <tr key={i} className="hover:bg-slate-950/40 transition-colors">
                        <td className="py-3 px-3 font-sans font-medium text-white">{c.metric_name}</td>
                        <td className="py-3 px-3 text-rose-400">{c.before_value}</td>
                        <td className="py-3 px-3 text-emerald-400">{c.after_value}</td>
                        <td className="py-3 px-3 text-slate-400">{c.expected_threshold}</td>
                        <td className="py-3 px-3 text-right">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            c.passed ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                          }`}>
                            {c.passed ? 'PASS' : 'FAIL'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300">
                <strong>Verification Notes:</strong> {incident.verification_result.verification_notes}
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-500 rounded-2xl border border-slate-800 bg-slate-900/40">
              SLI verification checks will execute automatically post-remediation.
            </div>
          )}
        </div>
      )}

      {/* Tab 6: Executive Post-Mortem Report */}
      {activeTab === 'report' && (
        <div className="space-y-4">
          {incident.post_mortem_report ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <span className="text-[10px] font-mono font-bold text-blue-400 px-2 py-0.5 rounded bg-blue-950 border border-blue-800">
                    {incident.post_mortem_report.report_id}
                  </span>
                  <h3 className="text-base font-bold text-white mt-1">Enterprise Post-Mortem Incident Report</h3>
                  <p className="text-xs text-slate-400">Generated on {incident.post_mortem_report.generated_at}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={copyReportMarkdown}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
                  >
                    {copiedReport ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedReport ? 'Copied!' : 'Copy Markdown'}</span>
                  </button>

                  <button
                    onClick={downloadReportFile}
                    className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-md shadow-blue-500/20 hover:bg-blue-500 transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download .md</span>
                  </button>
                </div>
              </div>

              {/* Markdown Display */}
              <div className="rounded-xl bg-slate-950 p-6 border border-slate-800 font-sans text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                {incident.post_mortem_report.markdown_content}
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-500 rounded-2xl border border-slate-800 bg-slate-900/40">
              Report will be synthesized upon incident resolution or escalation.
            </div>
          )}
        </div>
      )}

      {/* Escalation Modal */}
      {showEscalateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-rose-400" />
              Escalate to Tier-3 Human On-Call SRE
            </h3>
            <p className="text-xs text-slate-400">
              This will assign on-call engineer Sarah Chen (IT Support SRE) and pause autonomous operations.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Escalation Reason *</label>
                <input
                  type="text"
                  value={escalateReason}
                  onChange={(e) => setEscalateReason(e.target.value)}
                  placeholder="e.g. Unforeseen dependency failure / Manual vendor escalation required"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Additional Notes</label>
                <textarea
                  rows={3}
                  value={escalateNotes}
                  onChange={(e) => setEscalateNotes(e.target.value)}
                  placeholder="Provide context for the on-call engineer..."
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowEscalateModal(false)}
                className="rounded-xl px-4 py-2 text-xs text-slate-400 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={handleEscalateSubmit}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 shadow-md shadow-rose-600/30 cursor-pointer"
              >
                Confirm Escalation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
