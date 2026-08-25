"""
FastAPI Main Application Entrypoint for AI-Powered Enterprise IT Support Platform.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import logging

from app.config import settings
from app.db.database import db
from app.models.schemas import IncidentOut, IncidentSeverity, IncidentStatus, IncidentCategory
from app.api.auth import router as auth_router
from app.api.incidents import router as incidents_router
from app.api.knowledge import router as knowledge_router
from app.api.sandbox import router as sandbox_router
from app.api.admin import router as admin_router
from app.agents.graph import run_incident_graph
from app.sandbox.infrastructure import infrastructure

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("enterprise_it_platform")

def seed_initial_demo_incidents():
    """Seeds rich demonstration incidents if database is empty."""
    if len(db.incidents) > 0:
        return

    logger.info("Seeding initial enterprise IT support demo incidents...")
    
    # 1. Active incident ready to be investigated
    inc_active = IncidentOut(
        id="INC-9450",
        title="Remote Engineers Cannot Connect: VPN TLS Handshake Certificate Verification Failed",
        description="Multiple remote engineers in EU & US-East regions are unable to connect to the corporate VPN. GlobalProtect and WireGuard clients report TLS Handshake code 0x800B0109. Critical blocker for on-call teams.",
        category=IncidentCategory.NETWORK,
        severity=IncidentSeverity.P1_CRITICAL,
        status=IncidentStatus.NEW,
        raw_logs="""[2026-08-23 12:44:01.102] [ERROR] [vpn-core] SSL_do_handshake() failed: certificate verify failed (code: 0x800B0109)
[2026-08-23 12:44:01.405] [ERROR] [vpn-core] Certificate chain validation error: intermediate CA 'Corp-Root-CA-2023' expired on 2026-08-21T00:00:00Z
[2026-08-23 12:44:02.110] [WARN]  [vpn-gateway] Dropping incoming tunnel negotiation from client 192.168.1.104
[2026-08-23 12:44:02.890] [ERROR] [vpn-core] SSL_CTX_use_certificate_chain_file: certificate expired
[2026-08-23 12:44:03.210] [ERROR] [vpn-health] Active tunnels plummeted from 480 to 8. Handshake failure rate: 99.4%""",
        created_by="Alex Morgan (Employee)",
        created_at="2026-08-23T12:44:00Z",
        updated_at="2026-08-23T12:44:00Z",
        retry_count=0,
        max_retries=2,
        is_escalated=False,
        traces=[]
    )
    db.save_incident(inc_active)

    # 2. Database pool incident
    inc_db = IncidentOut(
        id="INC-9104",
        title="PostgreSQL Connection Pool Exhausted — Order & Billing Services Failing with HTTP 500",
        description="Order processing API is returning 500 Internal Server Error. Database metrics show active connections capped at max limit (200/200). Background tasks and customer checkout requests are piling up.",
        category=IncidentCategory.DATABASE,
        severity=IncidentSeverity.P1_CRITICAL,
        status=IncidentStatus.NEW,
        raw_logs="""[2026-08-23 12:44:01.042] [FATAL] [pg-pool] 53300: sorry, too many clients already (active: 200, max_connections: 200)
[2026-08-23 12:44:01.450] [ERROR] [pg-pool] remaining connection slots are reserved for non-replicated superuser connections
[2026-08-23 12:44:02.120] [WARN]  [HikariPool-1] Connection timeout after 30000ms: Failed to acquire JDBC connection
[2026-08-23 12:44:03.010] [ERROR] [OrderProcessingService] org.postgresql.util.PSQLException: FATAL: 53300: sorry, too many clients already
[2026-08-23 12:44:04.220] [ERROR] [pg-pool] 14 transaction deadlocks detected in last 60 seconds; query latency > 3400ms""",
        created_by="Sarah Chen (IT Support SRE)",
        created_at="2026-08-23T11:30:00Z",
        updated_at="2026-08-23T11:30:00Z",
        retry_count=0,
        max_retries=2,
        is_escalated=False,
        traces=[]
    )
    db.save_incident(inc_db)

    # 3. K8s Pod OOM crashloop incident - pre-run workflow for instant showcase
    inc_k8s = IncidentOut(
        id="INC-8920",
        title="Production EKS Backend Pod in CrashLoopBackOff (OOMKilled Exit Code 137)",
        description="The main backend API deployment pod 'api-backend-deployment-78f4b-9z2pl' has restarted 18 times in the last 20 minutes. Container is being terminated by Linux kernel cgroups OOM killer.",
        category=IncidentCategory.KUBERNETES,
        severity=IncidentSeverity.P2_HIGH,
        status=IncidentStatus.NEW,
        raw_logs="""[2026-08-23 10:15:00.100] [WARN]  [k8s-kubelet] Pod 'api-backend-deployment-78f4b-9z2pl' memory consumption reached 1024MiB (Limit: 1024MiB)
[2026-08-23 10:15:01.002] [FATAL] [k8s-cgroups] OOMKilled: Task in /kubepods/burstable/pod78f4b killed process 4192 (python)
[2026-08-23 10:15:02.120] [ERROR] [k8s-kubelet] Container 'api-backend' in pod 'api-backend-deployment-78f4b-9z2pl' terminated with exit code 137
[2026-08-23 10:15:04.400] [WARN]  [k8s-kubelet] Back-off 2m40s restarting failed container 'api-backend'
[2026-08-23 10:15:10.100] [ERROR] [k8s-controller] Pod status transitioned to CrashLoopBackOff. Total restarts: 18""",
        created_by="David Kim (IT Infrastructure Admin)",
        created_at="2026-08-23T10:15:00Z",
        updated_at="2026-08-23T10:15:00Z",
        retry_count=0,
        max_retries=2,
        is_escalated=False,
        traces=[]
    )
    db.save_incident(inc_k8s)
    
    # Run graph on inc_k8s so it has complete traces, RCA, and post-mortem report ready to inspect
    try:
        run_incident_graph(inc_k8s.id)
    except Exception as e:
        logger.warning(f"Demo incident workflow pre-run notice: {e}")

@asynccontextmanager
async def lifespan(app: FastAPI):
    seed_initial_demo_incidents()
    yield

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    lifespan=lifespan
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API Routers
app.include_router(auth_router, prefix=settings.API_V1_STR)
app.include_router(incidents_router, prefix=settings.API_V1_STR)
app.include_router(knowledge_router, prefix=settings.API_V1_STR)
app.include_router(sandbox_router, prefix=settings.API_V1_STR)
app.include_router(admin_router, prefix=settings.API_V1_STR)

@app.get("/")
def root():
    return {
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "OPERATIONAL",
        "api_docs": "/docs",
        "endpoints": {
            "auth": f"{settings.API_V1_STR}/auth",
            "incidents": f"{settings.API_V1_STR}/incidents",
            "knowledge": f"{settings.API_V1_STR}/knowledge",
            "sandbox": f"{settings.API_V1_STR}/sandbox",
            "admin": f"{settings.API_V1_STR}/admin"
        }
    }

@app.get("/health")
def health_check():
    return {
        "status": "HEALTHY",
        "agents": ["SUPERVISOR", "TRIAGE", "RAG", "LOG_ANALYSIS", "TROUBLESHOOTING", "REMEDIATION", "VERIFICATION", "REPORT"],
        "sandbox_services": len(infrastructure.services),
        "active_incidents": len(db.incidents)
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host=settings.HOST, port=settings.PORT, reload=True)
