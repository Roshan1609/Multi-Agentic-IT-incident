"""
Remediation Agent: Synthesizes troubleshooting recommendations, enforces enterprise security guardrails,
identifies high-risk vs safe remediation actions, and executes sandboxed infrastructure remediation tools.
"""
import time
from typing import Dict, Any
from app.agents.state import IncidentGraphState
from app.config import settings
from app.sandbox.tools import tool_runner
from app.models.schemas import AgentType, AgentTrace, IncidentStatus
from app.db.database import db

def remediation_agent_node(state: IncidentGraphState) -> IncidentGraphState:
    start_time = time.time()
    root_cause = state.get("root_cause") or {}
    category = state.get("category", "")
    rca_text = root_cause.get("probable_root_cause", "").lower()
    title_text = state.get("title", "").lower()
    full_desc = state.get("description", "").lower()
    combined_context = f"{title_text} {full_desc} {rca_text}"
    human_approval_received = state.get("human_approval_received", False)
    human_approved_action = state.get("human_approved_action")

    # Determine recommended remediation action
    if "rotate" in combined_context or "credential" in combined_context or human_approved_action == "rotate_service_credentials":
        action_type = "Rotate Service API Credentials & OAuth Secret"
        tool_name = "rotate_service_credentials"
        target_resource = "auth-service"
        params = {"service": "auth-service"}
        is_high_risk = True
        risk_explanation = "HIGH RISK: Rotating root credentials will invalidate all existing sessions globally, requiring all users to re-authenticate."
    elif "rollback" in combined_context or human_approved_action == "rollback_deployment":
        action_type = "Production Microservice Version Rollback"
        tool_name = "rollback_deployment"
        target_resource = "payment-api"
        params = {"service": "payment-api", "version": "v2.4.1"}
        is_high_risk = True
        risk_explanation = "HIGH RISK: Production code rollback alters API schemas and can cause client backwards incompatibility."
    elif "failover" in combined_context or human_approved_action == "failover_database_cluster":
        action_type = "Database Primary-Replica Failover"
        tool_name = "failover_database_cluster"
        target_resource = "database-cluster"
        params = {"cluster_id": "db-prod-01"}
        is_high_risk = True
        risk_explanation = "HIGH RISK: Forcing cluster failover induces 10-30 seconds of read-only downtime and terminates active in-flight transactions."
    elif "force kill" in combined_context or human_approved_action == "force_kill_db_connections":
        action_type = "Force Kill Active DB Connections"
        tool_name = "force_kill_db_connections"
        target_resource = "database-cluster"
        params = {"cluster_id": "db-prod-01"}
        is_high_risk = True
        risk_explanation = "HIGH RISK: Force killing connection pool will abruptly abort customer orders currently being written."
    elif "scale" in combined_context or "autoscal" in combined_context or human_approved_action == "scale_k8s_cluster":
        action_type = "Production Kubernetes Cluster Node & Deployment Autoscaling"
        tool_name = "scale_k8s_cluster"
        target_resource = "k8s-cluster"
        params = {"deployment": "api-backend", "replicas": 6}
        is_high_risk = True
        risk_explanation = "HIGH RISK: Modifying deployment replica count and autoscaling parameters incurs cloud infrastructure costs and node pool provisioning latency."
    elif "tls" in combined_context or "cert" in combined_context or "vpn" in combined_context or category == "NETWORK":
        action_type = "Automated TLS Certificate Renewal & Gateway Restart"
        tool_name = "renew_tls_cert_simulated"
        target_resource = "vpn-gateway"
        params = {"service_name": "vpn-gateway"}
        is_high_risk = False
        risk_explanation = "Low Risk: Automated cert renewal installs a valid signed leaf cert without dropping existing connected sessions."
    elif "pool" in combined_context or "database" in combined_context or "53300" in combined_context or category == "DATABASE":
        action_type = "Dynamic Database Connection Pool Expansion"
        tool_name = "increase_db_pool_simulated"
        target_resource = "database-cluster"
        params = {"service_name": "database-cluster", "new_max": 250}
        is_high_risk = False
        risk_explanation = "Safe Action: Bumping PgBouncer max pool ceiling dynamically without terminating active transactions."
    elif "oom" in combined_context or "crashloop" in combined_context or "137" in combined_context or category == "KUBERNETES":
        action_type = "Recycle Crashing Pod Replica & Clear Ephemeral Buffers"
        tool_name = "restart_pod"
        target_resource = "k8s-cluster"
        params = {"pod_id": "api-backend-deployment"}
        is_high_risk = False
        risk_explanation = "Safe Action: Evicts only the crashing pod replica and schedules a clean pod instance with reset RSS memory."
    elif "jwks" in combined_context or "clock" in combined_context or "okta" in combined_context or category == "AUTHENTICATION":
        action_type = "Flush Stale JWKS Key Cache & Sync Auth Worker Clock"
        tool_name = "restart_service"
        target_resource = "auth-service"
        params = {"service_name": "auth-service"}
        is_high_risk = False
        risk_explanation = "Safe Action: Forces worker processes to re-fetch Okta public signing keys and resync NTP time drift."
    elif "504" in combined_context or "payment" in combined_context or category == "APPLICATION":
        action_type = "Reset Payment Gateway Circuit Breaker & Worker Pool"
        tool_name = "restart_service"
        target_resource = "payment-api"
        params = {"service_name": "payment-api"}
        is_high_risk = False
        risk_explanation = "Safe Action: Recycles payment proxy workers and resets tripped circuit breaker state."
    else:
        action_type = "Flush Expired Cache Keys & Reset Memory Buffers"
        tool_name = "clear_cache"
        target_resource = "redis-cache"
        params = {"cluster": "redis-cache"}
        is_high_risk = False
        risk_explanation = "Safe Action: Flushes volatile and expired keys to reclaim memory immediately."

    # Guardrail check: Is the tool in high-risk list?
    if tool_name in settings.HIGH_RISK_TOOLS:
        is_high_risk = True

    plan = {
        "action_type": action_type,
        "tool_name": tool_name,
        "target_resource": target_resource,
        "parameters": params,
        "is_high_risk": is_high_risk,
        "risk_explanation": risk_explanation,
        "requires_approval": is_high_risk and not human_approval_received,
        "approval_status": "APPROVED" if (not is_high_risk or human_approval_received) else "PENDING",
        "execution_status": "NOT_STARTED",
        "execution_output": None,
        "executed_at": None
    }

    # If High Risk and not yet approved by human -> PAUSE and ESCALATE for approval
    if is_high_risk and not human_approval_received:
        plan["execution_status"] = "AWAITING_APPROVAL"
        duration = int((time.time() - start_time) * 1000)

        trace = AgentTrace(
            trace_id=f"trace-remediate-{int(time.time()*1000)}",
            incident_id=state["incident_id"],
            agent_type=AgentType.REMEDIATION,
            step_name="Guardrail Check: Awaiting Human Engineer Approval",
            input_data={"tool": tool_name, "is_high_risk": True},
            output_data=plan,
            thought_process=f"Proposed remediation '{action_type}' ({tool_name}) is classified as HIGH RISK. Pausing autonomous execution to await SRE approval per Policy Directive SEC-AUTO-2026.",
            duration_ms=duration,
            status="RUNNING"
        )
        db.add_trace(trace)

        current_traces = list(state.get("traces", []))
        current_traces.append(trace.model_dump())

        return {
            **state,
            "remediation_plan": plan,
            "status": IncidentStatus.AWAITING_APPROVAL.value,
            "next_step": "AWAITING_APPROVAL",
            "traces": current_traces
        }

    # Otherwise execute safe / pre-approved remediation tool
    plan["execution_status"] = "IN_PROGRESS"
    tool_func = getattr(tool_runner, tool_name, None)
    
    if tool_func:
        exec_result = tool_func(**params)
        plan["execution_output"] = exec_result.get("message", f"Tool {tool_name} executed successfully.")
        plan["execution_status"] = "COMPLETED"
        plan["executed_at"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    else:
        plan["execution_output"] = f"Tool '{tool_name}' simulated execution completed."
        plan["execution_status"] = "COMPLETED"
        plan["executed_at"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

    duration = int((time.time() - start_time) * 1000)
    trace = AgentTrace(
        trace_id=f"trace-remediate-{int(time.time()*1000)}",
        incident_id=state["incident_id"],
        agent_type=AgentType.REMEDIATION,
        step_name="Remediation Execution",
        input_data={"tool": tool_name, "parameters": params},
        output_data=plan,
        thought_process=f"Executed approved remediation '{action_type}'. Result: {plan['execution_output']}",
        duration_ms=duration,
        status="SUCCESS"
    )
    db.add_trace(trace)

    current_traces = list(state.get("traces", []))
    current_traces.append(trace.model_dump())

    return {
        **state,
        "remediation_plan": plan,
        "status": IncidentStatus.REMEDIATING.value,
        "next_step": "VERIFICATION",
        "traces": current_traces
    }
