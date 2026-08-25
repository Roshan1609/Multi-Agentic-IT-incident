import React, { useState } from 'react';
import { 
  ShieldAlert, Search, Play, ArrowUpRight, RefreshCw, ShieldCheck 
} from 'lucide-react';
import type { Incident, IncidentSeverity, IncidentStatus } from '../types';

interface IncidentListProps {
  incidents: Incident[];
  onSelectIncident: (incidentId: string) => void;
  onRunInvestigation: (incidentId: string) => void;
  onRefresh: () => void;
  isLoading: boolean;
}

export const IncidentList: React.FC<IncidentListProps> = ({
  incidents,
  onSelectIncident,
  onRunInvestigation,
  onRefresh,
  isLoading,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const filteredIncidents = incidents.filter((inc) => {
    const matchesSearch = 
      inc.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inc.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inc.description.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'ALL' || inc.status === statusFilter;
    const matchesSeverity = severityFilter === 'ALL' || inc.severity === severityFilter;
    const matchesCategory = categoryFilter === 'ALL' || inc.category === categoryFilter;

    return matchesSearch && matchesStatus && matchesSeverity && matchesCategory;
  });

  const getSeverityBadge = (sev: IncidentSeverity) => {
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

  const getStatusBadge = (status: IncidentStatus) => {
    switch (status) {
      case 'RESOLVED':
        return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
      case 'INVESTIGATING':
        return 'bg-blue-500/20 text-blue-400 border-blue-500/40 glow-active';
      case 'AWAITING_APPROVAL':
        return 'bg-purple-500/20 text-purple-400 border-purple-500/40 animate-pulse';
      case 'REMEDIATING':
        return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40';
      case 'ESCALATED':
        return 'bg-rose-500/20 text-rose-400 border-rose-500/40';
      default:
        return 'bg-slate-500/15 text-slate-400 border-slate-500/30';
    }
  };

  // Compute summary stats
  const total = incidents.length;
  const inProgress = incidents.filter(i => ['INVESTIGATING', 'REMEDIATING', 'VERIFYING'].includes(i.status)).length;
  const awaitingApproval = incidents.filter(i => i.status === 'AWAITING_APPROVAL').length;
  const escalated = incidents.filter(i => i.status === 'ESCALATED' || i.is_escalated).length;
  const resolved = incidents.filter(i => i.status === 'RESOLVED').length;

  return (
    <div className="space-y-6">
      
      {/* Top Telemetry KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 backdrop-blur-sm">
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Incidents</p>
          <p className="text-2xl font-bold text-white mt-1">{total}</p>
          <div className="text-[11px] text-slate-500 mt-1">Managed by Multi-Agent Swarm</div>
        </div>

        <div className="rounded-2xl border border-blue-500/30 bg-blue-950/20 p-4 backdrop-blur-sm">
          <p className="text-[11px] font-semibold text-blue-300 uppercase tracking-wider">Investigating</p>
          <p className="text-2xl font-bold text-blue-400 mt-1">{inProgress}</p>
          <div className="text-[11px] text-blue-500/80 mt-1">Autonomous Agent Nodes</div>
        </div>

        <div className="rounded-2xl border border-purple-500/30 bg-purple-950/20 p-4 backdrop-blur-sm">
          <p className="text-[11px] font-semibold text-purple-300 uppercase tracking-wider">Awaiting SRE Approval</p>
          <p className="text-2xl font-bold text-purple-400 mt-1">{awaitingApproval}</p>
          <div className="text-[11px] text-purple-500/80 mt-1">High-Risk Guardrail Paused</div>
        </div>

        <div className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-4 backdrop-blur-sm">
          <p className="text-[11px] font-semibold text-rose-300 uppercase tracking-wider">Escalated to SRE</p>
          <p className="text-2xl font-bold text-rose-400 mt-1">{escalated}</p>
          <div className="text-[11px] text-rose-500/80 mt-1">Human On-Call Tier-3</div>
        </div>

        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4 backdrop-blur-sm col-span-2 sm:col-span-1">
          <p className="text-[11px] font-semibold text-emerald-300 uppercase tracking-wider">Resolved</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">{resolved}</p>
          <div className="text-[11px] text-emerald-500/80 mt-1">Autonomous MTTR ~3.1 min</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-slate-900/60 p-3 rounded-2xl border border-slate-800">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search incidents by ID, keyword, symptoms, or error codes..."
            className="w-full rounded-xl border border-slate-800 bg-slate-950/80 pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-300 focus:border-blue-500 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="NEW">New</option>
            <option value="INVESTIGATING">Investigating</option>
            <option value="AWAITING_APPROVAL">Awaiting Approval</option>
            <option value="REMEDIATING">Remediating</option>
            <option value="RESOLVED">Resolved</option>
            <option value="ESCALATED">Escalated</option>
          </select>

          {/* Severity filter */}
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-300 focus:border-blue-500 focus:outline-none"
          >
            <option value="ALL">All Severities</option>
            <option value="P1_CRITICAL">P1 Critical</option>
            <option value="P2_HIGH">P2 High</option>
            <option value="P3_MEDIUM">P3 Medium</option>
            <option value="P4_LOW">P4 Low</option>
          </select>

          {/* Category filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-300 focus:border-blue-500 focus:outline-none"
          >
            <option value="ALL">All Categories</option>
            <option value="NETWORK">Network</option>
            <option value="DATABASE">Database</option>
            <option value="KUBERNETES">Kubernetes</option>
            <option value="AUTHENTICATION">Authentication</option>
            <option value="APPLICATION">Application</option>
            <option value="INFRASTRUCTURE">Infrastructure</option>
          </select>

          <button
            onClick={onRefresh}
            disabled={isLoading}
            className="rounded-xl border border-slate-800 bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 transition-colors disabled:opacity-50 cursor-pointer"
            title="Refresh Incident Feed"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin text-blue-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Incidents Table / Card Feed */}
      <div className="space-y-3">
        {filteredIncidents.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/40 p-12 text-center">
            <ShieldAlert className="h-10 w-10 text-slate-600 mb-3" />
            <h4 className="text-sm font-semibold text-slate-300">No Incidents Found</h4>
            <p className="text-xs text-slate-500 mt-1 max-w-sm">
              No incidents match your active filters. Try searching for a different term or submit a new synthetic incident ticket.
            </p>
          </div>
        ) : (
          filteredIncidents.map((incident) => {
            const isAwaitingApproval = incident.status === 'AWAITING_APPROVAL';

            return (
              <div
                key={incident.id}
                onClick={() => onSelectIncident(incident.id)}
                className="group relative flex flex-col md:flex-row items-start md:items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 transition-all hover:border-slate-700 hover:bg-slate-900 cursor-pointer"
              >
                {/* Left: Incident info */}
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-blue-400">{incident.id}</span>
                    <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${getSeverityBadge(incident.severity)}`}>
                      {incident.severity.replace('_', ' ')}
                    </span>
                    <span className="rounded-md border border-slate-700/80 bg-slate-800/80 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                      {incident.category}
                    </span>
                    <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${getStatusBadge(incident.status)}`}>
                      {incident.status.replace('_', ' ')}
                    </span>
                    {incident.is_escalated && (
                      <span className="rounded-md border border-rose-500/40 bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                        ESCALATED TO SRE
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-semibold text-white group-hover:text-blue-300 transition-colors">
                    {incident.title}
                  </h3>

                  <p className="text-xs text-slate-400 line-clamp-1">
                    {incident.description}
                  </p>

                  <div className="flex items-center gap-4 text-[11px] text-slate-500 pt-0.5">
                    <span>Created by: <strong className="text-slate-400 font-medium">{incident.created_by}</strong></span>
                    <span>•</span>
                    <span>Traces: <strong className="text-slate-400 font-medium">{incident.traces.length} steps</strong></span>
                    {incident.retry_count > 0 && (
                      <>
                        <span>•</span>
                        <span className="text-yellow-400 font-medium">Retries: {incident.retry_count}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Right: Action Buttons */}
                <div className="flex items-center gap-2 self-end md:self-center" onClick={(e) => e.stopPropagation()}>
                  {incident.status === 'NEW' && (
                    <button
                      onClick={() => onRunInvestigation(incident.id)}
                      className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-blue-500/20 hover:bg-blue-500 transition-all cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Start Swarm</span>
                    </button>
                  )}

                  {isAwaitingApproval && (
                    <button
                      onClick={() => onSelectIncident(incident.id)}
                      className="flex items-center gap-1.5 rounded-xl bg-purple-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-purple-500/20 hover:bg-purple-500 transition-all cursor-pointer animate-pulse"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Review & Approve</span>
                    </button>
                  )}

                  <button
                    onClick={() => onSelectIncident(incident.id)}
                    className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
                  >
                    <span>Inspect</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
