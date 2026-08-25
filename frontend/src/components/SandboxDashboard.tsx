import React, { useState, useEffect } from 'react';
import { 
  Cpu, AlertTriangle, CheckCircle2, RefreshCw, Zap 
} from 'lucide-react';
import type { ServiceTelemetry, PresetScenario } from '../types';
import { api } from '../services/api';

export const SandboxDashboard: React.FC = () => {
  const [services, setServices] = useState<Record<string, ServiceTelemetry>>({});
  const [presets, setPresets] = useState<PresetScenario[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const fetchTelemetry = async () => {
    try {
      const [svcData, presetData] = await Promise.all([
        api.getSandboxServices(),
        api.getPresets(),
      ]);
      setServices(svcData);
      setPresets(presetData);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchTelemetry();
    const interval = setInterval(fetchTelemetry, 6000);
    return () => clearInterval(interval);
  }, []);

  const handleInjectFailure = async (presetKey: string) => {
    setLoading(true);
    try {
      const res = await api.injectFailure(presetKey);
      setServices(res.services);
      setActionMessage(`Injected outage scenario: '${presetKey}'. Observe telemetry state change.`);
      setTimeout(() => setActionMessage(null), 5000);
    } catch (err: any) {
      alert(`Failure injection failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleResetSandbox = async () => {
    setLoading(true);
    try {
      const res = await api.resetSandbox();
      setServices(res.services);
      setActionMessage('All cluster services restored to healthy baseline nominal state.');
      setTimeout(() => setActionMessage(null), 5000);
    } catch (err: any) {
      alert(`Reset failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const getServiceStatusBadge = (status: string) => {
    switch (status) {
      case 'HEALTHY':
        return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
      case 'DEGRADED':
        return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
      case 'CRASH_LOOP':
        return 'bg-rose-500/20 text-rose-400 border-rose-500/30 animate-pulse';
      case 'DOWN':
        return 'bg-red-500/20 text-red-400 border-red-500/30 animate-pulse';
      default:
        return 'bg-slate-500/20 text-slate-400 border-slate-500/30';
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Cpu className="h-5 w-5 text-blue-400" />
            Enterprise Infrastructure Sandbox & Telemetry Simulator
          </h2>
          <p className="text-xs text-slate-400">
            Live sandboxed cluster components connected to AI Remediation and Verification tools.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleResetSandbox}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Reset All Services to Healthy</span>
          </button>
        </div>
      </div>

      {actionMessage && (
        <div className="p-3.5 rounded-xl bg-blue-950/60 border border-blue-500/40 text-xs font-medium text-blue-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-blue-400" />
          <span>{actionMessage}</span>
        </div>
      )}

      {/* Live Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Object.entries(services).map(([key, svc]) => {
          const isHealthy = svc.status === 'HEALTHY';
          return (
            <div
              key={key}
              className={`rounded-2xl border p-5 space-y-3 transition-all ${
                isHealthy
                  ? 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                  : 'border-rose-500/40 bg-rose-950/20'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">{key}</span>
                  <h4 className="text-xs font-bold text-white line-clamp-1 mt-0.5">{svc.name}</h4>
                </div>
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${getServiceStatusBadge(svc.status)}`}>
                  {svc.status}
                </span>
              </div>

              {/* Service-specific telemetry pills */}
              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                {key === 'vpn-gateway' && (
                  <>
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                      <span className="text-[10px] text-slate-500 block">Certificate</span>
                      <span className={svc.cert_valid ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                        {svc.cert_valid ? 'VALID (+365d)' : 'EXPIRED (-2d)'}
                      </span>
                    </div>
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                      <span className="text-[10px] text-slate-500 block">Active Tunnels</span>
                      <span className="text-slate-200 font-bold">{svc.active_tunnels} / {svc.max_tunnels}</span>
                    </div>
                  </>
                )}

                {key === 'database-cluster' && (
                  <>
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                      <span className="text-[10px] text-slate-500 block">Pool Usage</span>
                      <span className={svc.pool_utilization_pct > 80 ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
                        {svc.pool_utilization_pct?.toFixed(1)}% ({svc.active_connections}/{svc.max_connections})
                      </span>
                    </div>
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                      <span className="text-[10px] text-slate-500 block">Deadlocks / min</span>
                      <span className={svc.deadlocks_per_min > 0 ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
                        {svc.deadlocks_per_min}
                      </span>
                    </div>
                  </>
                )}

                {key === 'k8s-cluster' && (
                  <>
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                      <span className="text-[10px] text-slate-500 block">Pod Status</span>
                      <span className={svc.pod_status === 'Running' ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                        {svc.pod_status}
                      </span>
                    </div>
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                      <span className="text-[10px] text-slate-500 block">RSS Memory</span>
                      <span className="text-slate-200 font-bold">{svc.memory_used_mb}MB / {svc.memory_limit_mb}MB</span>
                    </div>
                  </>
                )}

                {key === 'auth-service' && (
                  <>
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                      <span className="text-[10px] text-slate-500 block">JWKS Cache</span>
                      <span className={svc.jwks_cache_valid ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                        {svc.jwks_cache_valid ? 'VALID' : 'STALE (+64s)'}
                      </span>
                    </div>
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                      <span className="text-[10px] text-slate-500 block">Validation Rate</span>
                      <span className="text-slate-200 font-bold">{svc.token_validation_rate_pct}%</span>
                    </div>
                  </>
                )}

                {key === 'payment-api' && (
                  <>
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                      <span className="text-[10px] text-slate-500 block">Circuit Breaker</span>
                      <span className={svc.circuit_breaker === 'CLOSED' ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                        {svc.circuit_breaker}
                      </span>
                    </div>
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                      <span className="text-[10px] text-slate-500 block">p95 Latency</span>
                      <span className="text-slate-200 font-bold">{svc.p95_latency_ms}ms</span>
                    </div>
                  </>
                )}

                {key === 'redis-cache' && (
                  <>
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                      <span className="text-[10px] text-slate-500 block">Memory</span>
                      <span className="text-slate-200 font-bold">{svc.memory_used_mb}MB / {svc.memory_limit_mb}MB</span>
                    </div>
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                      <span className="text-[10px] text-slate-500 block">Hit Rate</span>
                      <span className="text-slate-200 font-bold">{svc.hit_rate_pct}%</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Outage Injection Control Panel */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Zap className="h-4 w-4 text-yellow-400" />
          Simulate Enterprise Outage Scenarios
        </h3>
        <p className="text-xs text-slate-400">
          Trigger live synthetic service faults into the sandbox to test autonomous agent detection, diagnosis, remediation, and verification.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          {presets.map((preset) => (
            <div
              key={preset.key}
              className="flex flex-col justify-between p-4 rounded-xl border border-slate-800 bg-slate-950 space-y-3"
            >
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-blue-400">
                    {preset.category}
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono">{preset.service_name}</span>
                </div>
                <h4 className="text-xs font-semibold text-white line-clamp-1">{preset.key.replace(/_/g, ' ')}</h4>
                <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{preset.description}</p>
              </div>

              <button
                onClick={() => handleInjectFailure(preset.key)}
                disabled={loading}
                className="flex items-center justify-center gap-1.5 w-full rounded-lg bg-rose-600/20 border border-rose-500/30 px-3 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-600/30 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Inject Fault</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
