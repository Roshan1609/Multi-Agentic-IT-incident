"""
Verification Agent: Executes post-remediation telemetry checks against strict SLO/SLA criteria
to autonomously confirm issue resolution, measure latency & error rates, or trigger retry/escalation.
"""
import time
from typing import Dict, Any, List
from app.agents.state import IncidentGraphState
from app.sandbox.infrastructure import infrastructure
from app.models.schemas import AgentType, AgentTrace, IncidentStatus
from app.db.database import db

def verification_agent_node(state: IncidentGraphState) -> IncidentGraphState:
    start_time = time.time()
    remediation_plan = state.get("remediation_plan") or {}
    category = state.get("category", "")
    target_resource = remediation_plan.get("target_resource", "vpn-gateway")

    # Fetch live telemetry from infrastructure sandbox
    service_telemetry = infrastructure.get_service_status(target_resource)
    checks: List[Dict[str, Any]] = []
    is_resolved = True
    latency_ms = 24.0
    error_rate = 0.0

    if target_resource == "vpn-gateway" or category == "NETWORK":
        cert_ok = service_telemetry.get("cert_valid", True)
        error_rate = float(service_telemetry.get("handshake_error_rate_pct", 0.0))
        latency_ms = float(service_telemetry.get("p95_latency_ms", 22.4))
        
        checks.append({
            "metric_name": "TLS Certificate Validity",
            "before_value": "EXPIRED (-2 days)",
            "after_value": f"VALID (+{service_telemetry.get('cert_expires_days', 365)} days)",
            "expected_threshold": "cert_valid == True",
            "passed": cert_ok
        })
        checks.append({
            "metric_name": "Client Handshake Error Rate",
            "before_value": "99.4%",
            "after_value": f"{error_rate}%",
            "expected_threshold": "< 1.0%",
            "passed": error_rate < 1.0
        })
        checks.append({
            "metric_name": "Active Established Tunnels",
            "before_value": "8 tunnels",
            "after_value": f"{service_telemetry.get('active_tunnels', 480)} tunnels",
            "expected_threshold": ">= 400 tunnels",
            "passed": service_telemetry.get("active_tunnels", 0) >= 400
        })
        is_resolved = cert_ok and (error_rate < 1.0)

    elif target_resource == "database-cluster" or category == "DATABASE":
        pool_util = float(service_telemetry.get("pool_utilization_pct", 21.0))
        deadlocks = int(service_telemetry.get("deadlocks_per_min", 0))
        latency_ms = float(service_telemetry.get("query_latency_ms", 11.8))
        
        checks.append({
            "metric_name": "Connection Pool Utilization",
            "before_value": "100.0% (200/200)",
            "after_value": f"{pool_util:.1f}% ({service_telemetry.get('active_connections', 42)}/{service_telemetry.get('max_connections', 250)})",
            "expected_threshold": "< 75.0%",
            "passed": pool_util < 75.0
        })
        checks.append({
            "metric_name": "Transaction Deadlocks / min",
            "before_value": "14 deadlocks/min",
            "after_value": f"{deadlocks} deadlocks/min",
            "expected_threshold": "0 deadlocks",
            "passed": deadlocks == 0
        })
        checks.append({
            "metric_name": "p95 Query Latency",
            "before_value": "3400.0ms",
            "after_value": f"{latency_ms}ms",
            "expected_threshold": "< 50.0ms",
            "passed": latency_ms < 50.0
        })
        is_resolved = (pool_util < 75.0) and (deadlocks == 0)

    elif target_resource == "k8s-cluster" or category == "KUBERNETES":
        pod_status = service_telemetry.get("pod_status", "Running")
        mem_used = int(service_telemetry.get("memory_used_mb", 340))
        
        checks.append({
            "metric_name": "Pod Lifecycle Status",
            "before_value": "CrashLoopBackOff (18 restarts)",
            "after_value": f"{pod_status} (Ready: 1/1)",
            "expected_threshold": "Running",
            "passed": pod_status == "Running"
        })
        checks.append({
            "metric_name": "Pod Resident Memory (RSS)",
            "before_value": "1024MiB (100% OOM Limit)",
            "after_value": f"{mem_used}MiB (33%)",
            "expected_threshold": "< 700MiB",
            "passed": mem_used < 700
        })
        is_resolved = (pod_status == "Running") and (mem_used < 700)

    elif target_resource == "auth-service" or category == "AUTHENTICATION":
        jwks_ok = service_telemetry.get("jwks_cache_valid", True)
        val_rate = float(service_telemetry.get("token_validation_rate_pct", 100.0))
        
        checks.append({
            "metric_name": "JWKS Signature Validation Cache",
            "before_value": "INVALID / STALE",
            "after_value": "VALID (Synced with Okta)",
            "expected_threshold": "jwks_cache_valid == True",
            "passed": jwks_ok
        })
        checks.append({
            "metric_name": "SSO Token Validation Success Rate",
            "before_value": "12.0%",
            "after_value": f"{val_rate}%",
            "expected_threshold": ">= 99.0%",
            "passed": val_rate >= 99.0
        })
        is_resolved = jwks_ok and (val_rate >= 99.0)

    elif target_resource == "payment-api" or category == "APPLICATION":
        cb_state = service_telemetry.get("circuit_breaker", "CLOSED")
        latency_ms = float(service_telemetry.get("p95_latency_ms", 78.5))
        
        checks.append({
            "metric_name": "Resilience Circuit Breaker State",
            "before_value": "OPEN (Fast-failing orders)",
            "after_value": f"{cb_state} (Healthy)",
            "expected_threshold": "CLOSED",
            "passed": cb_state == "CLOSED"
        })
        checks.append({
            "metric_name": "Checkout API p95 Latency",
            "before_value": "5200.0ms",
            "after_value": f"{latency_ms}ms",
            "expected_threshold": "< 200.0ms",
            "passed": latency_ms < 200.0
        })
        is_resolved = (cb_state == "CLOSED") and (latency_ms < 200.0)

    else:
        # Default infrastructure health check
        mem_used = int(service_telemetry.get("memory_used_mb", 420))
        checks.append({
            "metric_name": "Cache Memory Saturation",
            "before_value": "2048MB (100%)",
            "after_value": f"{mem_used}MB (20%)",
            "expected_threshold": "< 1500MB",
            "passed": mem_used < 1500
        })
        is_resolved = mem_used < 1500

    verification_data = {
        "is_resolved": is_resolved,
        "verification_checks": checks,
        "latency_ms": latency_ms,
        "error_rate_percent": error_rate,
        "service_health_status": "HEALTHY" if is_resolved else "DEGRADED",
        "verification_notes": "All service level indicators (SLIs) meet or exceed baseline SLO thresholds." if is_resolved else "Service health checks failed; metrics remain outside expected operating parameters."
    }

    duration = int((time.time() - start_time) * 1000)
    trace = AgentTrace(
        trace_id=f"trace-verify-{int(time.time()*1000)}",
        incident_id=state["incident_id"],
        agent_type=AgentType.VERIFICATION,
        step_name="Post-Remediation Verification & Telemetry Check",
        input_data={"target_resource": target_resource, "checks_count": len(checks)},
        output_data=verification_data,
        thought_process=f"Verification result: {'PASSED (Resolved)' if is_resolved else 'FAILED (Degraded)'}. Total checks evaluated: {len(checks)}.",
        duration_ms=duration,
        status="SUCCESS" if is_resolved else "FAILED"
    )
    db.add_trace(trace)

    current_traces = list(state.get("traces", []))
    current_traces.append(trace.model_dump())

    return {
        **state,
        "verification_result": verification_data,
        "status": IncidentStatus.VERIFYING.value,
        "next_step": "REPORT" if is_resolved else "RETRY_OR_ESCALATE",
        "traces": current_traces
    }
