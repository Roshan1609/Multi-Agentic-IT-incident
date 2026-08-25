import React, { useState, useEffect } from 'react';
import { 
  BarChart3, RefreshCw, Bot 
} from 'lucide-react';
import type { AdminStats } from '../types';
import { api } from '../services/api';

export const AdminDashboard: React.FC = () => {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const data = await api.getAdminStats();
      setStats(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (!stats) {
    return (
      <div className="p-12 text-center text-xs text-slate-500 rounded-2xl border border-slate-800 bg-slate-900/40">
        Loading platform telemetry...
      </div>
    );
  }

  const agentList = [
    { key: 'SUPERVISOR', name: 'Supervisor Agent', desc: 'Workflow Graph Dispatcher' },
    { key: 'TRIAGE', name: 'Triage Agent', desc: 'Severity & SLA Classifier' },
    { key: 'RAG', name: 'RAG Agent', desc: 'Knowledge Base Vector Search' },
    { key: 'LOG_ANALYSIS', name: 'Log Analysis Agent', desc: 'Anomaly & Stacktrace Parser' },
    { key: 'TROUBLESHOOTING', name: 'Troubleshooting Agent', desc: 'RCA Hypothesis Synthesizer' },
    { key: 'REMEDIATION', name: 'Remediation Agent', desc: 'Guardrails & Tool Execution' },
    { key: 'VERIFICATION', name: 'Verification Agent', desc: 'SLI Metric Health Prober' },
    { key: 'REPORT', name: 'Report Agent', desc: 'Post-Mortem Document Compiler' },
  ];

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-blue-400" />
            Platform Telemetry & SRE Admin Dashboard
          </h2>
          <p className="text-xs text-slate-400">
            Real-time observability of autonomous multi-agent performance, MTTR, and security guardrail compliance.
          </p>
        </div>

        <button
          onClick={fetchStats}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-blue-400' : ''}`} />
          <span>Refresh Metrics</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-1">
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">AI Autonomous Resolution</p>
          <p className="text-3xl font-black text-emerald-400 font-mono">{stats.ai_resolution_rate_percent}%</p>
          <p className="text-[11px] text-slate-500">{stats.resolved_by_ai_count} of {stats.total_incidents} incidents resolved autonomously</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-1">
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Mean Time To Resolve (MTTR)</p>
          <p className="text-3xl font-black text-blue-400 font-mono">{(stats.average_mttr_seconds / 60).toFixed(1)} <span className="text-sm font-normal text-slate-400">min</span></p>
          <p className="text-[11px] text-slate-500">Autonomous swarm cycle ~184s</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-1">
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Human Escalations</p>
          <p className="text-3xl font-black text-rose-400 font-mono">{stats.escalated_count}</p>
          <p className="text-[11px] text-slate-500">Escalated to Tier-3 on-call SRE</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-1">
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Pending Guardrail Approvals</p>
          <p className="text-3xl font-black text-purple-400 font-mono">{stats.pending_approval_count}</p>
          <p className="text-[11px] text-slate-500">High-risk action approval requested</p>
        </div>
      </div>

      {/* Grid: Severity & Category Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        {/* Severity Distribution */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Incident Severity Distribution
          </h3>
          <div className="space-y-3">
            {Object.entries(stats.severity_distribution).map(([sev, count]) => {
              const pct = stats.total_incidents > 0 ? (count / stats.total_incidents) * 100 : 0;
              return (
                <div key={sev} className="space-y-1">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-slate-300 font-sans font-medium">{sev.replace('_', ' ')}</span>
                    <span className="text-slate-400">{count} ({pct.toFixed(0)}%)</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-950 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        sev === 'P1_CRITICAL' ? 'bg-red-500' :
                        sev === 'P2_HIGH' ? 'bg-orange-500' :
                        sev === 'P3_MEDIUM' ? 'bg-yellow-500' : 'bg-blue-500'
                      }`}
                      style={{ width: `${Math.max(pct, count > 0 ? 5 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Category Distribution */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Incident Category Breakdown
          </h3>
          <div className="space-y-3">
            {Object.entries(stats.category_distribution).map(([cat, count]) => {
              const pct = stats.total_incidents > 0 ? (count / stats.total_incidents) * 100 : 0;
              return (
                <div key={cat} className="space-y-1">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-slate-300 font-sans font-medium">{cat}</span>
                    <span className="text-slate-400">{count} ({pct.toFixed(0)}%)</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-950 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                      style={{ width: `${Math.max(pct, count > 0 ? 5 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Multi-Agent Swarm Activity Counters */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-2">
          <Bot className="h-4 w-4 text-blue-400" />
          Autonomous Multi-Agent Activity Counters
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {agentList.map((agent) => {
            const count = stats.agent_activity_counts[agent.key] || 0;
            return (
              <div key={agent.key} className="p-4 rounded-xl border border-slate-800 bg-slate-950/80 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold text-blue-400">{agent.key}</span>
                  <span className="text-xs font-bold text-white font-mono">{count} runs</span>
                </div>
                <h4 className="text-xs font-semibold text-slate-200">{agent.name}</h4>
                <p className="text-[11px] text-slate-500 line-clamp-1">{agent.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
