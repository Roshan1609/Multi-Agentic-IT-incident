"""
Triage Agent: Evaluates incident description and logs to classify severity, priority, SLA, and affected systems.
"""
import time
from typing import Dict, Any
from app.agents.state import IncidentGraphState
from app.agents.llm_factory import llm_service
from app.models.schemas import IncidentSeverity, IncidentCategory, AgentType, AgentTrace
from app.db.database import db

def triage_agent_node(state: IncidentGraphState) -> IncidentGraphState:
    start_time = time.time()
    title = state.get("title", "")
    description = state.get("description", "")
    raw_logs = state.get("raw_logs", "") or ""
    
    # Prompt for LLM
    system_prompt = """You are the Enterprise IT Triage Agent.
Analyze the incident title, description, and logs to classify the incident.
Return a JSON object with:
- severity: (one of "P1_CRITICAL", "P2_HIGH", "P3_MEDIUM", "P4_LOW")
- priority_level: (e.g. "CRITICAL - Immediate On-Call Engagement", "HIGH", "MEDIUM", "LOW")
- incident_type: (one of "NETWORK", "DATABASE", "AUTHENTICATION", "KUBERNETES", "APPLICATION", "SECURITY", "INFRASTRUCTURE")
- affected_systems: list of strings (e.g. ["vpn-gateway", "Corp-Root-CA"])
- business_impact: string summary of blast radius
- suggested_sla_minutes: integer (15 for P1, 60 for P2, 240 for P3, 1440 for P4)"""

    user_prompt = f"Incident Title: {title}\nDescription: {description}\nLogs:\n{raw_logs[:1000]}"

    # Fallback heuristic
    desc_lower = (title + " " + description + " " + raw_logs).lower()
    if "cert" in desc_lower or "vpn" in desc_lower or "handshake" in desc_lower:
        cat = IncidentCategory.NETWORK.value
        sev = IncidentSeverity.P1_CRITICAL.value
        systems = ["vpn-gateway", "Corp-Root-CA-2023"]
        impact = "Remote employees and on-call engineers unable to access corporate internal infrastructure."
        sla = 15
    elif "pool" in desc_lower or "database" in desc_lower or "postgres" in desc_lower or "53300" in desc_lower:
        cat = IncidentCategory.DATABASE.value
        sev = IncidentSeverity.P1_CRITICAL.value
        systems = ["database-cluster", "OrderProcessingService"]
        impact = "Database connection pool saturated; checkout and billing transactions failing."
        sla = 15
    elif "oom" in desc_lower or "crashloop" in desc_lower or "k8s" in desc_lower or "137" in desc_lower:
        cat = IncidentCategory.KUBERNETES.value
        sev = IncidentSeverity.P2_HIGH.value
        systems = ["k8s-cluster", "api-backend-deployment"]
        impact = "Backend API pod crashing repeatedly due to memory exhaustion."
        sla = 60
    elif "okta" in desc_lower or "jwt" in desc_lower or "sso" in desc_lower or "clock" in desc_lower:
        cat = IncidentCategory.AUTHENTICATION.value
        sev = IncidentSeverity.P2_HIGH.value
        systems = ["auth-service", "Okta Identity Provider"]
        impact = "Active employee login attempts failing due to clock skew and stale JWKS key cache."
        sla = 60
    elif "504" in desc_lower or "payment" in desc_lower or "circuit breaker" in desc_lower:
        cat = IncidentCategory.APPLICATION.value
        sev = IncidentSeverity.P1_CRITICAL.value
        systems = ["payment-api", "BankingConnector"]
        impact = "Payment gateway timing out and tripping circuit breaker, blocking transactions."
        sla = 15
    else:
        cat = IncidentCategory.INFRASTRUCTURE.value
        sev = IncidentSeverity.P3_MEDIUM.value
        systems = ["redis-cache", "application-server"]
        impact = "Degraded performance observed in cache subsystem."
        sla = 240

    fallback = {
        "severity": sev,
        "priority_level": f"{sev.split('_')[1]} Priority",
        "incident_type": cat,
        "affected_systems": systems,
        "business_impact": impact,
        "suggested_sla_minutes": sla
    }

    triage_data = llm_service.generate_json_response(system_prompt, user_prompt, fallback)
    duration = int((time.time() - start_time) * 1000)

    trace = AgentTrace(
        trace_id=f"trace-triage-{int(time.time()*1000)}",
        incident_id=state["incident_id"],
        agent_type=AgentType.TRIAGE,
        step_name="Triage Classification",
        input_data={"title": title, "description": description},
        output_data=triage_data,
        thought_process=f"Classified incident as {triage_data.get('severity')} with category {triage_data.get('incident_type')}. Affected systems: {', '.join(triage_data.get('affected_systems', []))}.",
        duration_ms=duration,
        status="SUCCESS"
    )
    db.add_trace(trace)

    current_traces = list(state.get("traces", []))
    current_traces.append(trace.model_dump())

    return {
        **state,
        "category": triage_data.get("incident_type", cat),
        "severity": triage_data.get("severity", sev),
        "triage_result": triage_data,
        "status": "TRIAGED",
        "next_step": "RAG_AND_LOGS",
        "traces": current_traces
    }
