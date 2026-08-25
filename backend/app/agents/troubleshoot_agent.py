"""
Troubleshooting Agent: Synthesizes Triage classification, RAG runbooks, and Log Analysis anomalies
to determine probable root cause, calculate confidence scores, and formulate technical explanations.
"""
import time
from typing import Dict, Any, List
from app.agents.state import IncidentGraphState
from app.agents.llm_factory import llm_service
from app.models.schemas import AgentType, AgentTrace
from app.db.database import db

def troubleshooting_agent_node(state: IncidentGraphState) -> IncidentGraphState:
    start_time = time.time()
    title = state.get("title", "")
    description = state.get("description", "")
    category = state.get("category", "")
    log_analysis = state.get("log_analysis") or {}
    rag_citations = state.get("rag_citations") or []
    retry_count = state.get("retry_count", 0)

    # Compile citations summary
    citations_text = ""
    for idx, c in enumerate(rag_citations, 1):
        citations_text += f"[{idx}] {c.get('title')} ({c.get('source_file')}): {c.get('snippet')[:200]}\n"

    system_prompt = """You are the Enterprise IT Troubleshooting & Root Cause Analysis (RCA) Agent.
Synthesize the incident description, log anomalies, and knowledge base runbooks to identify the primary root cause.
Return a JSON object with:
- probable_root_cause: concise summary of the primary technical failure
- confidence_score: float between 0.0 and 1.0 (e.g. 0.95)
- contributing_factors: list of secondary or background contributing factors
- alternative_hypotheses: list of ruled-out or alternative possibilities
- technical_explanation: in-depth technical explanation of the failure mechanism and impact
- evidence_citations: list of document citations or log lines supporting this root cause"""

    user_prompt = f"""Incident Title: {title}
Category: {category}
Description: {description}
Log Analysis Error Type: {log_analysis.get('error_type', 'N/A')}
Affected Service: {log_analysis.get('affected_service', 'N/A')}
Log Summary: {log_analysis.get('log_summary', 'N/A')}
Anomalies: {', '.join(log_analysis.get('anomalies_detected', []))}
Knowledge Base Citations:
{citations_text}
Investigation Attempt: {retry_count + 1}"""

    # Domain Fallback
    error_type = log_analysis.get("error_type", "").lower()
    desc_lower = (title + " " + description + " " + error_type).lower()

    if "failover" in desc_lower or "corruption" in desc_lower:
        fallback = {
            "probable_root_cause": "Primary database node storage corruption and replication stall. Controlled primary-replica failover required to restore write transactions.",
            "confidence_score": 0.94,
            "contributing_factors": [
                "Unrecoverable I/O queue stall on primary database volume",
                "Transaction write buffer lock contention across cluster"
            ],
            "alternative_hypotheses": [
                "Transient client network disconnect (ruled out by database cluster internal storage alert)"
            ],
            "technical_explanation": "Aurora primary instance experienced unrecoverable lock contention and storage volume degradation. Connection pool expansion is insufficient; initiating primary-replica failover is required.",
            "evidence_citations": [
                "KB-DB-009 (docs/database/aurora_failover_runbook.md)",
                "Cluster state: primary node degradation requiring replica promotion"
            ]
        }
    elif "tls" in desc_lower or "cert" in desc_lower or "0x800b0109" in desc_lower or "vpn" in desc_lower:
        fallback = {
            "probable_root_cause": "The intermediate CA certificate 'Corp-Root-CA-2023' expired on the VPN gateway, terminating all incoming client TLS handshakes.",
            "confidence_score": 0.98,
            "contributing_factors": [
                "Automated certificate rotation cron was disabled during last maintenance window",
                "Telemetry alerting threshold for SSL expiry was misconfigured to trigger 0 days prior instead of 30 days prior"
            ],
            "alternative_hypotheses": [
                "Client-side firewall blocking UDP/ESP packets (ruled out by SSL_do_handshake explicit error code)",
                "RADIUS authentication backend outage (ruled out by early TLS layer termination)"
            ],
            "technical_explanation": "During the TLS 1.3 negotiation phase, GlobalProtect/WireGuard clients validate the complete certificate trust chain presented by the VPN gateway. Because intermediate CA 'Corp-Root-CA-2023' expired on 2026-08-21, cryptographic validation failed immediately with Windows CryptoAPI code 0x800B0109 (CERT_E_UNTRUSTEDROOT).",
            "evidence_citations": [
                "KB-VPN-001 (docs/network/vpn_gateway_runbook.md)",
                "Log trace: SSL_do_handshake() failed: certificate verify failed (code: 0x800B0109)",
                "Historical Post-Mortem INC-8921"
            ]
        }
    elif "pool" in desc_lower or "database" in desc_lower or "53300" in desc_lower or "postgres" in desc_lower:
        fallback = {
            "probable_root_cause": "PostgreSQL database connection pool reached hard limit (200/200 active connections) due to unclosed JDBC transactions during sudden checkout traffic spike.",
            "confidence_score": 0.94,
            "contributing_factors": [
                "Connection pool max ceiling set too low (200) for peak morning traffic",
                "Slow database queries (> 3400ms) holding connections open and creating transaction deadlocks"
            ],
            "alternative_hypotheses": [
                "Physical database server out of memory or CPU starvation (ruled out: CPU is at 28%)",
                "Database network partition (ruled out: TCP connectivity intact, error is PgBouncer FATAL 53300)"
            ],
            "technical_explanation": "OrderProcessingService leaked active client handles under sudden load. Once PgBouncer reached max_connections=200, all subsequent query acquisitions threw FATAL 53300, leading to cascaded HTTP 500 errors across client-facing endpoints.",
            "evidence_citations": [
                "KB-DB-002 (docs/database/pg_pool_exhaustion.md)",
                "FATAL: 53300: sorry, too many clients already (active: 200, max_connections: 200)",
                "HikariPool connection timeout after 30000ms"
            ]
        }
    elif "oom" in desc_lower or "crashloop" in desc_lower or "137" in desc_lower or "k8s" in desc_lower:
        fallback = {
            "probable_root_cause": "Memory leak in Python API worker processes breached the Kubernetes container memory limit (1024MiB), triggering Linux kernel OOM killer (Exit Code 137).",
            "confidence_score": 0.96,
            "contributing_factors": [
                "Container memory limit (1024MiB) insufficiently sized for heavy payload processing",
                "Unbounded in-memory caching in worker threads without LRU eviction"
            ],
            "alternative_hypotheses": [
                "Application unhandled exception (ruled out by clean exit code 137 from cgroups)",
                "Liveness probe health check failure (ruled out: pod was terminated prior to probe timeout)"
            ],
            "technical_explanation": "Linux cgroups kernel subsystem enforced the hard memory boundary on container 'api-backend'. As RSS memory surpassed 1024MiB, SIGKILL was dispatched to process PID 4192, causing Kubelet to register Exit Code 137 and place the pod in CrashLoopBackOff.",
            "evidence_citations": [
                "KB-K8S-003 (docs/infrastructure/k8s_oom_crashloop.md)",
                "OOMKilled: Container killed by Linux Out-Of-Memory Killer (Exit Code 137)",
                "Kubelet CrashLoopBackOff status (18 restarts)"
            ]
        }
    elif "jwks" in desc_lower or "clock" in desc_lower or "okta" in desc_lower or "auth" in desc_lower:
        fallback = {
            "probable_root_cause": "64-second NTP clock drift on authentication proxy nodes caused incoming Okta JWT 'not before' (nbf) claims to fail verification.",
            "confidence_score": 0.92,
            "contributing_factors": [
                "NTP daemon out of sync on auth worker instance group",
                "Stale local JWKS public key cache failing to recognize rotated signing certificates"
            ],
            "alternative_hypotheses": [
                "Okta Identity Provider total outage (ruled out: IdP returned 200 on status checks)",
                "Compromised user credentials (ruled out: 580 failures across all valid user accounts)"
            ],
            "technical_explanation": "Okta issues tokens with strict 'nbf' (Not Before) timestamps. Because the authentication gateway system clock was lagging behind UTC by 64 seconds, the gateway evaluated freshly minted tokens as 'not yet valid in the future', rejecting legitimate SSO logins with HTTP 401.",
            "evidence_citations": [
                "KB-AUTH-004 (docs/identity/sso_oauth_clockdrift.md)",
                "JWT Validation Error (JWT_NBF_ERR): Token is not yet valid (+64s drift)",
                "580 rejected authentication attempts in 5 minutes"
            ]
        }
    elif "504" in desc_lower or "payment" in desc_lower or "circuit breaker" in desc_lower:
        fallback = {
            "probable_root_cause": "Upstream banking partner latency spike (> 5000ms) caused payment gateway 504 timeouts, tripping the resilience circuit breaker into OPEN state.",
            "confidence_score": 0.91,
            "contributing_factors": [
                "Upstream banking partner network congestion",
                "Short timeout window (5000ms) before circuit breaker trip threshold (50% failure rate)"
            ],
            "alternative_hypotheses": [
                "Payment gateway internal memory leak (ruled out: CPU & RAM nominal)",
                "Database deadlock on transaction ledger (ruled out: ledger DB healthy)"
            ],
            "technical_explanation": "When upstream banking connector queries consistently exceeded the 5-second SLA, the circuit breaker tripped open to protect downstream services from thread starvation, fast-failing subsequent user transactions with HTTP 503.",
            "evidence_citations": [
                "KB-API-005 (docs/application/payment_api_timeout.md)",
                "HTTP 504 Gateway Timeout: Upstream banking connector failed to respond within 5000ms",
                "Circuit Breaker threshold reached: Transitioning to OPEN state"
            ]
        }
    else:
        fallback = {
            "probable_root_cause": "Redis memory consumption hit 100% (2048MB), rejecting write commands under 'noeviction' policy and degrading application latency.",
            "confidence_score": 0.89,
            "contributing_factors": [
                "Session keys stored without TTL expiration",
                "Volatile key eviction rate peaked at 8940 keys/min"
            ],
            "alternative_hypotheses": [
                "Network packet loss on cache interface (ruled out: ping latency is stable)",
                "Corrupted Redis AOF persistence file (ruled out: Redis server is responsive)"
            ],
            "technical_explanation": "With maxmemory reached and 'noeviction' enforced, Redis rejected new cache entries with 'OOM command not allowed', causing downstream applications to fail open or stall waiting for cache write operations.",
            "evidence_citations": [
                "KB-REDIS-006 (docs/infrastructure/redis_memory_eviction.md)",
                "OOM command not allowed when used memory > 'maxmemory' (2048MB)",
                "Eviction count: 8940 volatile keys"
            ]
        }

    rca_data = llm_service.generate_json_response(system_prompt, user_prompt, fallback)
    duration = int((time.time() - start_time) * 1000)

    trace = AgentTrace(
        trace_id=f"trace-troubleshoot-{int(time.time()*1000)}",
        incident_id=state["incident_id"],
        agent_type=AgentType.TROUBLESHOOTING,
        step_name="Root Cause Analysis & Hypothesis Testing",
        input_data={"service": log_analysis.get("affected_service"), "attempt": retry_count + 1},
        output_data=rca_data,
        thought_process=f"Determined probable root cause: '{rca_data.get('probable_root_cause')}' with confidence {rca_data.get('confidence_score')}. Contributing factors: {len(rca_data.get('contributing_factors', []))}.",
        duration_ms=duration,
        status="SUCCESS"
    )
    db.add_trace(trace)

    current_traces = list(state.get("traces", []))
    current_traces.append(trace.model_dump())

    return {
        **state,
        "root_cause": rca_data,
        "next_step": "REMEDIATION",
        "traces": current_traces
    }
