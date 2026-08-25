"""
Synthetic Incident Scenarios & Preset Log Generator.
"""
from typing import Dict, Any, List

SYNTHETIC_PRESETS: Dict[str, Dict[str, Any]] = {
    "vpn_cert_expired": {
        "key": "vpn_cert_expired",
        "title": "Remote Engineers Cannot Connect: VPN TLS Handshake Certificate Verification Failed",
        "category": "NETWORK",
        "description": "Multiple remote engineers in EU & US-East regions are unable to connect to the corporate VPN. GlobalProtect and WireGuard clients report TLS Handshake code 0x800B0109. Critical blocker for on-call teams.",
        "service_name": "vpn-gateway",
        "raw_logs": """[2026-08-23 12:44:01.102] [ERROR] [vpn-core] SSL_do_handshake() failed: certificate verify failed (code: 0x800B0109)
[2026-08-23 12:44:01.405] [ERROR] [vpn-core] Certificate chain validation error: intermediate CA 'Corp-Root-CA-2023' expired on 2026-08-21T00:00:00Z
[2026-08-23 12:44:02.110] [WARN]  [vpn-gateway] Dropping incoming tunnel negotiation from client 192.168.1.104
[2026-08-23 12:44:02.890] [ERROR] [vpn-core] SSL_CTX_use_certificate_chain_file: certificate expired
[2026-08-23 12:44:03.210] [ERROR] [vpn-health] Active tunnels plummeted from 480 to 8. Handshake failure rate: 99.4%"""
    },
    "db_pool_exhaustion": {
        "key": "db_pool_exhaustion",
        "title": "PostgreSQL Connection Pool Exhausted — Order & Billing Services Failing with HTTP 500",
        "category": "DATABASE",
        "description": "Order processing API is returning 500 Internal Server Error. Database metrics show active connections capped at max limit (200/200). Background tasks and customer checkout requests are piling up.",
        "service_name": "database-cluster",
        "raw_logs": """[2026-08-23 12:44:01.042] [FATAL] [pg-pool] 53300: sorry, too many clients already (active: 200, max_connections: 200)
[2026-08-23 12:44:01.450] [ERROR] [pg-pool] remaining connection slots are reserved for non-replicated superuser connections
[2026-08-23 12:44:02.120] [WARN]  [HikariPool-1] Connection timeout after 30000ms: Failed to acquire JDBC connection
[2026-08-23 12:44:03.010] [ERROR] [OrderProcessingService] org.postgresql.util.PSQLException: FATAL: 53300: sorry, too many clients already
[2026-08-23 12:44:04.220] [ERROR] [pg-pool] 14 transaction deadlocks detected in last 60 seconds; query latency > 3400ms"""
    },
    "k8s_oom_crashloop": {
        "key": "k8s_oom_crashloop",
        "title": "Production EKS Backend Pod in CrashLoopBackOff (OOMKilled Exit Code 137)",
        "category": "KUBERNETES",
        "description": "The main backend API deployment pod 'api-backend-deployment-78f4b-9z2pl' has restarted 18 times in the last 20 minutes. Container is being terminated by Linux kernel cgroups OOM killer.",
        "service_name": "k8s-cluster",
        "raw_logs": """[2026-08-23 12:44:00.100] [WARN]  [k8s-kubelet] Pod 'api-backend-deployment-78f4b-9z2pl' memory consumption reached 1024MiB (Limit: 1024MiB)
[2026-08-23 12:44:01.002] [FATAL] [k8s-cgroups] OOMKilled: Task in /kubepods/burstable/pod78f4b killed process 4192 (python) total-vm:1842000kB, anon-rss:1048576kB
[2026-08-23 12:44:02.120] [ERROR] [k8s-kubelet] Container 'api-backend' in pod 'api-backend-deployment-78f4b-9z2pl' terminated with exit code 137
[2026-08-23 12:44:04.400] [WARN]  [k8s-kubelet] Back-off 2m40s restarting failed container 'api-backend'
[2026-08-23 12:44:10.100] [ERROR] [k8s-controller] Pod status transitioned to CrashLoopBackOff. Total restarts: 18"""
    },
    "auth_jwks_clockdrift": {
        "key": "auth_jwks_clockdrift",
        "title": "Corporate SSO / Okta Authentication Failure: Token Is Not Yet Valid (NBF Clock Skew)",
        "category": "AUTHENTICATION",
        "description": "Employees attempting to log in via Okta Single Sign-On receive 'Authentication Verification Failed'. Auth gateway logs indicate 64-second clock skew between auth proxy nodes and Okta identity provider.",
        "service_name": "auth-service",
        "raw_logs": """[2026-08-23 12:44:01.020] [ERROR] [auth-proxy] JWT Validation Error (JWT_NBF_ERR): Token is not yet valid. Current timestamp: 1724417041, nbf claim: 1724417105 (+64s drift)
[2026-08-23 12:44:02.150] [ERROR] [auth-proxy] JWKS public key cache stale: unable to verify Okta RS256 token signature
[2026-08-23 12:44:03.410] [WARN]  [auth-proxy] 580 rejected authentication attempts in last 5 minutes. Token validation rate: 12.0%
[2026-08-23 12:44:05.100] [ERROR] [auth-gateway] HTTP 401 Unauthorized returned to 150 unique active employee sessions"""
    },
    "payment_504_timeout": {
        "key": "payment_504_timeout",
        "title": "Payment API Gateway 504 Gateway Timeout & Upstream Circuit Breaker Open",
        "category": "APPLICATION",
        "description": "Checkout API is rejecting credit card transactions. 504 Gateway Timeout rate has exceeded 40%, causing the payment circuit breaker to flip to OPEN state and fail-fast incoming customer orders.",
        "service_name": "payment-api",
        "raw_logs": """[2026-08-23 12:44:01.000] [ERROR] [payment-gateway] HTTP 504 Gateway Timeout: Upstream banking connector failed to respond within 5000ms
[2026-08-23 12:44:02.110] [ERROR] [payment-gateway] upstream connection timed out (110: Connection timed out) while reading response header from upstream
[2026-08-23 12:44:03.300] [WARN]  [payment-resilience] Circuit Breaker threshold reached (504 Error rate > 50%). Transitioning to OPEN state.
[2026-08-23 12:44:05.200] [ERROR] [payment-gateway] Fast-failing incoming checkout transactions with HTTP 503 Service Unavailable"""
    },
    "redis_memory_exhaustion": {
        "key": "redis_memory_exhaustion",
        "title": "Redis Cluster MaxMemory Exhaustion — OOM Command Not Allowed",
        "category": "INFRASTRUCTURE",
        "description": "Session caching and rate limiting layer is down. Redis memory consumption is at 100% (2048MB/2048MB). All cache write operations are failing with OOM errors.",
        "service_name": "redis-cache",
        "raw_logs": """[2026-08-23 12:44:01.000] [FATAL] [redis-server] OOM command not allowed when used memory > 'maxmemory' (2048MB)
[2026-08-23 12:44:02.100] [WARN]  [redis-server] Evicted 8940 volatile keys. Latency spiked from 2ms to 850ms.
[2026-08-23 12:44:03.450] [ERROR] [session-store] redis.exceptions.ResponseError: OOM command not allowed when used memory > 'maxmemory'
[2026-08-23 12:44:05.000] [ERROR] [rate-limiter] Redis write timeout: failing open to prevent total application deadlock"""
    }
}

def get_preset(key: str) -> Dict[str, Any]:
    return SYNTHETIC_PRESETS.get(key, SYNTHETIC_PRESETS["vpn_cert_expired"])

def get_all_presets() -> List[Dict[str, Any]]:
    return list(SYNTHETIC_PRESETS.values())
