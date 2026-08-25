# ApexResolve AI: Enterprise IT Support & Incident Resolution Platform

An autonomous, multi-agent AI system built with **LangGraph**, **FastAPI**, and **React + TypeScript** for enterprise IT issue triage, root cause analysis (RCA), RAG knowledge base retrieval, simulated safe remediation, post-remediation SLI verification, human-in-the-loop escalation guardrails, and executive post-mortem incident report generation.

---

## 🌟 Key Features

1. **Multi-Agent LangGraph Swarm**:
   - **Supervisor Agent**: Orchestrates pipeline execution, manages loop controls and retry budgets.
   - **Triage Agent**: Classifies incident severity (`P1_CRITICAL` to `P4_LOW`), SLA targets, and affected infrastructure components.
   - **RAG Agent**: Retrieves matching enterprise SOPs, historical post-mortems, and security policies from the Vector Knowledge Base.
   - **Log Analysis Agent**: Pinpoints error codes, stack traces, and anomaly patterns from raw application/syslog streams.
   - **Troubleshooting Agent**: Synthesizes inputs into a root cause hypothesis, assigns confidence scores, and explores contributing factors.
   - **Remediation Agent**: Evaluates security guardrails per *Policy Directive SEC-AUTO-2026* and either auto-executes pre-approved safe tools or pauses for human SRE authorization.
   - **Verification Agent**: Probes post-remediation telemetry against strict SLI/SLO criteria (latency, error rate, certificate validity, pool capacity).
   - **Report Agent**: Synthesizes the end-to-end incident lifecycle into an executive Post-Mortem Markdown Report.

2. **Simulated Infrastructure Sandbox**:
   - 6 sandboxed enterprise services: VPN Gateway, Aurora PostgreSQL Cluster, EKS Kubernetes Cluster, Okta SSO Gateway, Payment API, and Redis Cache.
   - 1-Click synthetic fault injection console & instant cluster reset.

3. **Human-In-The-Loop Escalation & Security Guardrails**:
   - Autonomous execution is paused when high-risk operations (e.g. `force_kill_db_connections`, `failover_database_cluster`, `scale_k8s_cluster`, `rollback_deployment`, `rotate_service_credentials`) are proposed.
   - SREs can inspect the risk blast radius and choose to **Authorize & Execute** or **Reject & Escalate**.

4. **Multi-LLM & Hybrid Embedding Support**:
   - Seamlessly supports **Google Gemini** (`google-genai` / `gemini-2.5-flash`), **OpenAI** (`gpt-4o-mini`), and resilient deterministic domain fallback reasoning.
   - Vector Store powered by Cosine Similarity & TF-IDF vector embeddings.

---

## 🏗 Architecture & Workflow

```
[Employee / Incident Ingestion]
                │
                ▼
      ┌──────────────────┐
      │ Supervisor Agent │
      └─────────┬────────┘
                ▼
      ┌──────────────────┐
      │   Triage Agent   │
      └─────────┬────────┘
                ▼
 ┌──────────────┴──────────────┐
 │                             │
 ▼                             ▼
┌──────────────┐      ┌────────────────────┐
│  RAG Agent   │      │ Log Analysis Agent │
└──────┬───────┘      └─────────┬──────────┘
 │                             │
 └──────────────┬──────────────┘
                ▼
      ┌──────────────────┐
      │ Troubleshooting  │ (Root Cause Analysis + Confidence)
      └─────────┬────────┘
                ▼
      ┌──────────────────┐
      │ Remediation Agent│ ◄── [High Risk? -> Awaiting Human Approval]
      └─────────┬────────┘
                ▼
      ┌──────────────────┐
      │Verification Agent│
      └─────────┬────────┘
                ├────────────────────────┐
          (SLI Passed)             (SLI Failed & Retries Exceeded)
                ▼                        ▼
      ┌──────────────────┐     ┌──────────────────┐
      │   Report Agent   │     │ Human Escalation │
      └──────────────────┘     └──────────────────┘
```

---

## 🚀 Quick Start Guide

### Prerequisites
- Python 3.10+
- Node.js 18+

### 1. Backend Setup & Run

```bash
cd backend
# Activate virtual environment
..\venv\Scripts\activate

# Install dependencies (if not already installed)
pip install -r requirements.txt

# Run FastAPI Server
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
API Documentation will be live at: `http://localhost:8000/docs`

### 2. Frontend Setup & Run

```bash
cd frontend
# Install dependencies
npm.cmd install

# Start Vite Development Server
npm.cmd run dev
```
Frontend will be accessible at: `http://localhost:5173`

---

## 🧪 Demo Scenarios (1-Click Presets)

1. **VPN TLS Handshake Certificate Expired** (`vpn_cert_expired`):
   - Outage: Remote engineers blocked with code `0x800B0109`.
   - Resolution: RAG runbook retrieved -> automated certificate renewal via `renew_tls_cert_simulated` -> SLI verification.
2. **PostgreSQL Connection Pool Exhaustion** (`db_pool_exhaustion`):
   - Outage: FATAL 53300 too many clients already on order service.
   - Resolution: RCA diagnosis -> dynamic pool ceiling expansion via `increase_db_pool_simulated`.
3. **EKS Kubernetes Pod OOMKilled** (`k8s_oom_crashloop`):
   - Outage: Backend API container terminated with Exit Code 137.
   - Resolution: Memory limit analysis -> pod replica recycling via `restart_pod`.
4. **Corporate SSO / Okta Clock Drift** (`auth_jwks_clockdrift`):
   - Outage: JWT_NBF_ERR token validation failure due to NTP drift.
   - Resolution: Stale JWKS cache flush and service restart via `restart_service`.
5. **Payment Gateway 504 Timeout** (`payment_504_timeout`):
   - Outage: Upstream latency spike tripping circuit breaker to OPEN state.
   - Resolution: Cache purge and circuit breaker reset.
