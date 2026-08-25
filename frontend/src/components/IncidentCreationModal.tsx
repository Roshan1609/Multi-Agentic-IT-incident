import React, { useState, useEffect } from 'react';
import { 
  X, Sparkles, Terminal, Layers, Play, CheckCircle2, 
  ShieldAlert, FileEdit, Send
} from 'lucide-react';
import type { IncidentCategory, IncidentSeverity, PresetScenario } from '../types';
import { api } from '../services/api';

interface IncidentCreationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onIncidentCreated: (incidentId: string, autoStart: boolean) => void;
}

export const IncidentCreationModal: React.FC<IncidentCreationModalProps> = ({
  isOpen,
  onClose,
  onIncidentCreated,
}) => {
  const [mode, setMode] = useState<'custom' | 'preset'>('custom');
  const [presets, setPresets] = useState<PresetScenario[]>([]);
  const [selectedPresetKey, setSelectedPresetKey] = useState<string>('');
  
  // Incident Fields
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<IncidentCategory>('APPLICATION');
  const [severity, setSeverity] = useState<IncidentSeverity>('P2_HIGH');
  const [description, setDescription] = useState('');
  const [rawLogs, setRawLogs] = useState('');
  
  // Escalation Options
  const [escalateImmediately, setEscalateImmediately] = useState(false);
  const [escalatedTo, setEscalatedTo] = useState('Sarah Chen (IT Support SRE)');
  const [customEscalatedTo, setCustomEscalatedTo] = useState('');
  const [escalationReason, setEscalationReason] = useState('Urgent production blocker requiring immediate manual intervention');
  const [customEscalationReason, setCustomEscalationReason] = useState('');
  const [escalationNotes, setEscalationNotes] = useState('');
  
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      api.getPresets().then((data) => {
        setPresets(data);
      }).catch(console.error);
    }
  }, [isOpen]);

  const applyPreset = (preset: PresetScenario) => {
    setSelectedPresetKey(preset.key);
    setTitle(preset.title);
    setCategory(preset.category as IncidentCategory);
    setDescription(preset.description);
    setRawLogs(preset.raw_logs);
  };

  const handleModeChange = (newMode: 'custom' | 'preset') => {
    setMode(newMode);
    if (newMode === 'custom') {
      setSelectedPresetKey('');
      if (!title || title.includes('VPN') || title.includes('PostgreSQL')) {
        setTitle('');
        setDescription('');
        setRawLogs('');
      }
    } else if (newMode === 'preset' && presets.length > 0) {
      applyPreset(presets[0]);
    }
  };

  const handleSubmit = async (actionType: 'run_swarm' | 'escalate_direct' | 'save_only') => {
    if (!title.trim() || !description.trim()) {
      alert('Please provide an Incident Title and Problem Description.');
      return;
    }
    setIsSubmitting(true);
    try {
      const finalEscalate = actionType === 'escalate_direct' || escalateImmediately;
      const targetEngineer = escalatedTo === 'CUSTOM' ? customEscalatedTo : escalatedTo;
      const finalReason = escalationReason === 'CUSTOM' ? customEscalationReason : escalationReason;

      const created = await api.createIncident({
        title,
        description,
        category,
        severity,
        raw_logs: rawLogs,
        preset_key: mode === 'preset' ? selectedPresetKey || undefined : undefined,
        escalate_immediately: finalEscalate,
        escalated_to: finalEscalate ? targetEngineer || 'Sarah Chen (IT Support SRE)' : undefined,
        escalation_reason: finalEscalate ? finalReason || 'Direct manual escalation by user' : undefined,
        escalation_notes: finalEscalate ? escalationNotes : undefined,
      });

      onIncidentCreated(created.id, actionType === 'run_swarm' && !finalEscalate);
      onClose();
    } catch (err: any) {
      alert(`Error creating incident: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-3xl rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden my-8">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4 bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">Create Enterprise IT Incident</h3>
              <p className="text-xs text-slate-400">File a live custom ticket or trigger a sandboxed synthetic outage</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Tabs: Custom Ticket vs Synthetic Presets */}
        <div className="flex border-b border-slate-800 bg-slate-950/40 px-6 pt-3 gap-2">
          <button
            type="button"
            onClick={() => handleModeChange('custom')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-xl border-t border-x transition-all cursor-pointer ${
              mode === 'custom'
                ? 'bg-slate-900 border-slate-800 text-blue-400 border-b-transparent'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
            }`}
          >
            <FileEdit className="h-3.5 w-3.5" />
            <span>Custom Ticket / Freeform Incident</span>
          </button>

          <button
            type="button"
            onClick={() => handleModeChange('preset')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-xl border-t border-x transition-all cursor-pointer ${
              mode === 'preset'
                ? 'bg-slate-900 border-slate-800 text-blue-400 border-b-transparent'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>1-Click Synthetic Outage Scenarios</span>
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[72vh] overflow-y-auto">
          
          {/* If Preset Mode: Show Scenarios Grid */}
          {mode === 'preset' && (
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5 flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-blue-400" />
                Select Sandboxed Failure Scenario
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {presets.map((preset) => {
                  const isSelected = selectedPresetKey === preset.key;
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className={`flex flex-col items-start p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'border-blue-500 bg-blue-500/10 shadow-sm shadow-blue-500/20'
                          : 'border-slate-800 bg-slate-950/40 hover:border-slate-700 hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full mb-1">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                          {preset.category}
                        </span>
                        {isSelected && <CheckCircle2 className="h-3.5 w-3.5 text-blue-400" />}
                      </div>
                      <p className="text-xs font-semibold text-white line-clamp-1">{preset.key.replace(/_/g, ' ')}</p>
                      <p className="text-[11px] text-slate-400 line-clamp-1">{preset.service_name}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Incident Fields */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7">
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Incident Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. AWS RDS Storage Full or VPN 0x800B0109 Certificate Expired"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-300 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as IncidentCategory)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2.5 text-xs text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="APPLICATION">APPLICATION</option>
                  <option value="NETWORK">NETWORK</option>
                  <option value="DATABASE">DATABASE</option>
                  <option value="KUBERNETES">KUBERNETES</option>
                  <option value="AUTHENTICATION">AUTHENTICATION</option>
                  <option value="INFRASTRUCTURE">INFRASTRUCTURE</option>
                  <option value="SECURITY">SECURITY</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1">Severity</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as IncidentSeverity)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-2 py-2.5 text-xs text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="P1_CRITICAL">P1 Critical</option>
                  <option value="P2_HIGH">P2 High</option>
                  <option value="P3_MEDIUM">P3 Medium</option>
                  <option value="P4_LOW">P4 Low</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Problem Description & Business Impact *
              </label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain observed outage symptoms, affected microservices, users blocked, and urgency..."
                className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-slate-300 mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Terminal className="h-3.5 w-3.5 text-slate-400" />
                  Application / Server Raw Logs (Optional)
                </span>
                <span className="text-[10px] text-slate-500">Log Analysis Agent & RAG will parse this</span>
              </label>
              <textarea
                rows={3}
                value={rawLogs}
                onChange={(e) => setRawLogs(e.target.value)}
                placeholder="Paste stack traces, syslog lines, or error dumps..."
                className="w-full rounded-xl border border-slate-800 bg-slate-950 font-mono text-[11px] text-emerald-400 placeholder-slate-600 px-3.5 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {/* Direct Escalation Option Box */}
            <div className="rounded-xl border border-rose-500/30 bg-rose-950/15 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-rose-400" />
                  <span className="text-xs font-bold text-rose-300">
                    Escalate Directly to Human SRE / On-Call Team
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={escalateImmediately}
                    onChange={(e) => setEscalateImmediately(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-rose-600"></div>
                </label>
              </div>

              {escalateImmediately && (
                <div className="space-y-3 pt-2 border-t border-rose-500/20 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-300 mb-1">
                        Escalate To (Team / On-Call Role)
                      </label>
                      <select
                        value={escalatedTo}
                        onChange={(e) => setEscalatedTo(e.target.value)}
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:border-rose-500 focus:outline-none"
                      >
                        <option value="Sarah Chen (IT Support SRE)">Sarah Chen (IT Support SRE)</option>
                        <option value="Alex Morgan (Security Operations)">Alex Morgan (Security Operations)</option>
                        <option value="David Kim (Infrastructure Admin)">David Kim (Infrastructure Admin)</option>
                        <option value="Tier-3 Kubernetes Platform On-Call">Tier-3 Kubernetes Platform On-Call</option>
                        <option value="Lead Database DBA Team">Lead Database DBA Team</option>
                        <option value="CUSTOM">-- Specify Custom Assignee --</option>
                      </select>
                      {escalatedTo === 'CUSTOM' && (
                        <input
                          type="text"
                          value={customEscalatedTo}
                          onChange={(e) => setCustomEscalatedTo(e.target.value)}
                          placeholder="e.g. Platform SRE Lead"
                          className="mt-1.5 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs text-white"
                        />
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-300 mb-1">
                        Escalation Reason
                      </label>
                      <select
                        value={escalationReason}
                        onChange={(e) => setEscalationReason(e.target.value)}
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:border-rose-500 focus:outline-none"
                      >
                        <option value="Urgent production blocker requiring immediate manual intervention">Urgent production blocker requiring manual intervention</option>
                        <option value="Customer-facing SLA breach threshold reached">Customer SLA breach threshold reached</option>
                        <option value="Requires manual hardware or cloud datacenter console access">Requires datacenter/cloud console access</option>
                        <option value="High blast-radius database lock or failover needed">High blast-radius DB lock or failover</option>
                        <option value="CUSTOM">-- Specify Custom Reason --</option>
                      </select>
                      {escalationReason === 'CUSTOM' && (
                        <input
                          type="text"
                          value={customEscalationReason}
                          onChange={(e) => setCustomEscalationReason(e.target.value)}
                          placeholder="Type custom escalation reason..."
                          className="mt-1.5 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs text-white"
                        />
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1">
                      Escalation & Handoff Notes (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={escalationNotes}
                      onChange={(e) => setEscalationNotes(e.target.value)}
                      placeholder="Add specific context, customer names, or instructions for the on-call engineer..."
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between border-t border-slate-800 px-6 py-4 bg-slate-950/60 gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          >
            Cancel
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleSubmit('save_only')}
              className="rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors disabled:opacity-50 cursor-pointer"
            >
              Save as New
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleSubmit('escalate_direct')}
              className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-900/50 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Directly Escalate</span>
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleSubmit('run_swarm')}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-500/25 hover:from-blue-500 hover:to-indigo-500 transition-all disabled:opacity-50 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>{isSubmitting ? 'Launching...' : 'Create & Run AI Swarm'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
