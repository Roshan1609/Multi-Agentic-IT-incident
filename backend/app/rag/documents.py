"""
Synthetic IT Knowledge Base: Enterprise SOPs, Runbooks, Policies, and Historical Incidents.
"""

INITIAL_KB_DOCUMENTS = [
    {
        "id": "KB-VPN-001",
        "title": "VPN Gateway Certificate Expiration & Handshake Failures",
        "category": "NETWORK",
        "source_file": "docs/network/vpn_gateway_runbook.md",
        "tags": ["vpn", "certificate", "tls", "handshake", "auth", "network"],
        "content": """# VPN Gateway Certificate Expiration & Handshake Failures

## Overview
When enterprise employees report `TLS Handshake Failed (Code 0x800B0109)` or `Certificate Expired / Revoked` during GlobalProtect or WireGuard VPN connection, it indicates that the client or intermediate CA certificate installed on the gateway has lapsed.

## Diagnostic Steps
1. Run `validate_certificate(domain="vpn.corp.internal")` to inspect the leaf and root certificates.
2. Check `check_service_logs(service_name="vpn-gateway")` for `SSL_do_handshake() failed: certificate verify failed`.
3. Check active VPN session pool via `check_server_status(service_name="vpn-gateway")`.

## Recommended Safe Remediation
1. Trigger automatic automated renewal via `renew_tls_cert_simulated(service_name="vpn-gateway")`.
2. Reload VPN gateway daemon via `restart_service(service_name="vpn-gateway")`.
3. Flush client DNS resolution cache via `flush_dns(hostname="vpn.corp.internal")`.

## Verification Criteria
- Handshake status returns `SUCCESS (200 OK)`.
- TLS expiration date extends by +365 days.
- Active tunnel connection rate recovers to >= 99%.
"""
    },
    {
        "id": "KB-DB-002",
        "title": "PostgreSQL & Aurora Database Connection Pool Exhaustion",
        "category": "DATABASE",
        "source_file": "docs/database/pg_pool_exhaustion.md",
        "tags": ["database", "postgres", "pool", "exhaustion", "timeout", "deadlock"],
        "content": """# PostgreSQL & Aurora Connection Pool Exhaustion

## Overview
When backend services throw `remaining connection slots are reserved for non-replicated superuser connections` or `FATAL: 53300: sorry, too many clients already`, the PgBouncer or HikariCP connection pool has saturated due to leaked idle connections or traffic spike.

## Diagnostic Steps
1. Execute `test_db_connection(target_db="main_cluster")` to check active connections vs `max_connections`.
2. Inspect slow queries and locked transactions in `check_service_logs(service_name="database-cluster")`.
3. Verify if connection leak is caused by background celery workers or unclosed session contexts.

## Recommended Safe Remediation
1. Adjust pool ceiling or reset pool buffers using `increase_db_pool_simulated(service_name="database-cluster", new_max=250)`.
2. If pool remains deadlocked, graceful service restart: `restart_service(service_name="database-cluster")`.

## High-Risk Remediation (Requires Approval)
- Terminating all active queries via `force_kill_db_connections(cluster_id="db-prod-01")` risks dropping user transactions in flight.
- Initiating database cluster failover via `failover_database_cluster(cluster_id="db-prod-01")` causes 10-30 seconds of read-only downtime.

## Verification Criteria
- Connection count drops below 65% of max capacity.
- Query latency drops below 20ms.
- 0 connection acquisition timeout errors in logs for 5 consecutive minutes.
"""
    },
    {
        "id": "KB-K8S-003",
        "title": "Kubernetes Pod OOMKilled and CrashLoopBackOff Runbook",
        "category": "KUBERNETES",
        "source_file": "docs/infrastructure/k8s_oom_crashloop.md",
        "tags": ["kubernetes", "k8s", "oomkilled", "crashloop", "memory", "pods"],
        "content": """# Kubernetes Pod OOMKilled and CrashLoopBackOff Runbook

## Overview
Pods terminating with Exit Code 137 indicate an `OOMKilled` (Out of Memory) event triggered by Linux cgroups when container memory exceeds the Kubernetes `resources.limits.memory` boundary.

## Diagnostic Steps
1. Run `check_server_status(service_name="k8s-cluster")` to retrieve pod restart count, last termination reason, and current memory usage.
2. Inspect container standard error output using `check_service_logs(service_name="k8s-cluster")`.
3. Check if heap dump or memory leak is occurring in Java (JVM heap), Python garbage collection, or Go runtime.

## Remediation Workflow
1. Safe Action: Clear ephemeral caches and restart crashing pod replica via `restart_pod(pod_id="api-backend-deployment")`.
2. Safe Action: Flush local distributed cache via `clear_cache(cluster="redis-cache")`.
3. High-Risk Action (Requires Human Approval): Scale node pool or bump limits across production namespace via `scale_k8s_cluster(deployment="api-backend", replicas=8)`.

## Verification Criteria
- Pod status transitions to `Running` with `Ready: 1/1`.
- Restart count remains static (0 new restarts in 5 minutes).
- Memory consumption stabilizes at < 70% of limit.
"""
    },
    {
        "id": "KB-AUTH-004",
        "title": "Corporate SSO / Okta OAuth 2.0 Token Expiration & Clock Drift",
        "category": "AUTHENTICATION",
        "source_file": "docs/identity/sso_oauth_clockdrift.md",
        "tags": ["auth", "oauth", "sso", "okta", "jwt", "token", "clock_skew"],
        "content": """# Corporate SSO / Okta OAuth 2.0 Token & Clock Drift

## Overview
Authentication failures exhibiting `Invalid JWT: Token is not yet valid` (nbf claim failure) or `Token signature verification failed: public key not cached` happen due to NTP clock drift across auth workers or JWKS key rotation cache invalidation failures.

## Diagnostic Steps
1. Call `check_service_logs(service_name="auth-service")` to inspect JWT validation error codes (`JWT_EXP_001`, `JWT_NBF_ERR`).
2. Run `ping_endpoint(url="https://auth.corp.internal/healthz")` to verify identity provider connectivity.
3. Inspect system clock skew between auth proxy and Okta endpoint.

## Remediation
1. Safe Action: Invalidate cached public JWKS keys and restart authentication gateway daemon: `restart_service(service_name="auth-service")`.
2. Safe Action: Flush DNS & edge session state: `clear_cache(cluster="auth-cache")`.
3. High-Risk Action (Requires Human Approval): Rotate OAuth Client Secret and Revoke Global Tokens via `rotate_service_credentials(service="auth-service")`.

## Verification Criteria
- Login test endpoint returns HTTP 200 with valid JWT access token.
- Auth service error rate drops to 0.0%.
"""
    },
    {
        "id": "KB-API-005",
        "title": "Payment API Gateway 504 Gateway Timeout & Upstream Circuit Breaker",
        "category": "APPLICATION",
        "source_file": "docs/application/payment_api_timeout.md",
        "tags": ["payment", "api", "504", "timeout", "circuit_breaker", "gateway"],
        "content": """# Payment API Gateway 504 Gateway Timeout & Circuit Breaker

## Overview
When clients receive `HTTP 504 Gateway Timeout` or `HTTP 503 Circuit Breaker Open` on checkout or billing endpoints, the payment gateway reverse proxy has timed out waiting for upstream bank processor responses or local connection queues are saturated.

## Diagnostic Steps
1. Test upstream gateway latency with `ping_endpoint(url="https://payment-api.internal/healthz")`.
2. Review gateway error spikes in `check_service_logs(service_name="payment-api")`.
3. Check Redis rate limit / idempotency store saturation.

## Remediation Workflow
1. Safe Action: Clear stale circuit breaker states and idle connection pools: `clear_cache(cluster="payment-cache")`.
2. Safe Action: Graceful reload of payment worker processes: `restart_service(service_name="payment-api")`.
3. High-Risk Action (Requires Human Approval): Rollback upstream microservice deployment to last known stable commit via `rollback_deployment(service="payment-api", version="v2.4.1")`.

## Verification Criteria
- Gateway p95 latency drops below 150ms.
- 504 error count drops to 0.
- Circuit breaker state resets to `CLOSED`.
"""
    },
    {
        "id": "KB-REDIS-006",
        "title": "Redis Cluster MaxMemory Exhaustion & OOM Policy Evictions",
        "category": "INFRASTRUCTURE",
        "source_file": "docs/infrastructure/redis_memory_eviction.md",
        "tags": ["redis", "cache", "memory", "eviction", "oom", "latency"],
        "content": """# Redis Cluster MaxMemory Exhaustion & Evictions

## Overview
When Redis reaches its `maxmemory` threshold and `maxmemory-policy` is set to `noeviction`, all write commands (`SET`, `HSET`, `LPUSH`) fail with `OOM command not allowed when used memory > 'maxmemory'`.

## Diagnostic Steps
1. Execute `check_server_status(service_name="redis-cache")` to check total keys, used memory percentage, and eviction count.
2. Search logs via `check_service_logs(service_name="redis-cache")`.

## Remediation
1. Safe Action: Flush expired keys and non-essential session caches using `clear_cache(cluster="redis-cache")`.
2. Safe Action: Restart Redis worker node: `restart_service(service_name="redis-cache")`.

## Verification Criteria
- Redis memory usage drops below 75% capacity.
- Write commands return `+OK`.
"""
    },
    {
        "id": "KB-SEC-007",
        "title": "Enterprise IT Security & Automated Remediation Guardrails Policy",
        "category": "SECURITY",
        "source_file": "docs/policies/sec_automated_remediation_policy.md",
        "tags": ["policy", "security", "guardrails", "human_in_the_loop", "escalation"],
        "content": """# Enterprise IT Security & Automated Remediation Guardrails Policy

## Policy Directive SEC-AUTO-2026
Autonomous AI agents are authorized to perform read-only diagnostics and pre-approved safe remediation actions automatically. 

### Pre-Approved Safe Actions (No Human Interruption Required):
- `restart_service`: Service restart on stateless containers and gateway proxies.
- `clear_cache`: Invalidation of ephemeral caches (Redis, CDN, local memcached).
- `flush_dns`: Local DNS cache flushing.
- `renew_tls_cert_simulated`: Staging/Internal SSL certificate renewals.
- `increase_db_pool_simulated`: Connection pool ceiling adjustments within safe limits.
- `restart_pod`: Single pod replica recycling.

### High-Risk Actions (STRICTLY REQUIRE HUMAN ENGINEER APPROVAL):
- `scale_k8s_cluster`: Cluster-wide autoscaling or node additions.
- `rollback_deployment`: Production code rollback.
- `force_kill_db_connections`: Hard termination of all client database connections.
- `rotate_service_credentials`: Revoking API keys, passwords, or OAuth credentials.
- `purge_all_sessions`: Global user session revocation.
- `failover_database_cluster`: Forcing primary-replica failover.

### Escalation Trigger Criteria:
1. Investigation retries exceed maximum threshold (>= 2 attempts).
2. Remediation plan contains high-risk actions rejected by engineer.
3. Verification health checks fail after automated remediation attempt.
4. Root cause confidence score is below 0.60.
"""
    },
    {
        "id": "KB-INC-008",
        "title": "Historical Incident Post-Mortem: INC-8921 VPN Gateway Outage",
        "category": "NETWORK",
        "source_file": "docs/incidents/postmortem_inc_8921_vpn.md",
        "tags": ["incident", "postmortem", "vpn", "historical", "resolution"],
        "content": """# Historical Incident Post-Mortem: INC-8921 VPN Gateway Outage

- **Date**: 2026-03-14
- **Severity**: P1_CRITICAL
- **Duration**: 24 minutes
- **Impact**: 450 remote engineers unable to authenticate to internal development clusters.
- **Root Cause**: Intermediate TLS certificate expired on primary VPN load balancer without triggering automated alerts.
- **Resolution**:
  1. Renewed TLS certificate using automated cert-manager.
  2. Cycled `vpn-gateway` service.
  3. Verified handshake across external test probes.
- **Post-Incident Action**: Added automated synthetic certificate expiration monitoring 30 days in advance.
"""
    },
    {
        "id": "KB-DB-009",
        "title": "Aurora PostgreSQL Primary Replica Failover & Deadlock Mitigation",
        "category": "DATABASE",
        "source_file": "docs/database/aurora_failover_runbook.md",
        "tags": ["database", "postgres", "aurora", "failover", "replica", "deadlock"],
        "content": """# Aurora PostgreSQL Primary Replica Failover & Deadlock Mitigation

## Overview
When PostgreSQL primary nodes experience sustained query starvation, severe replication lag, or unresolvable lock contention, database administrators can initiate a controlled cluster failover to promote a synchronized read replica.

## Diagnostic Steps
1. Execute `test_db_connection(target_db="main_cluster")` to check replication lag and active connection counts.
2. Inspect `check_service_logs(service_name="database-cluster")` for `deadlock detected` and `canceling statement due to lock timeout`.

## Remediation Workflow
1. Safe Action: Bumping connection pool ceiling dynamically: `increase_db_pool_simulated(service_name="database-cluster", new_max=250)`.
2. High-Risk Action (Requires SRE Approval): Execute cluster failover: `failover_database_cluster(cluster_id="db-prod-01")`.
3. High-Risk Action (Requires SRE Approval): Hard kill blocking backend connections: `force_kill_db_connections(cluster_id="db-prod-01")`.

## Verification Criteria
- Active connection count stabilizes at < 40% capacity.
- Query latency drops below 15ms.
- Replication lag remains 0ms.
"""
    },
    {
        "id": "KB-K8S-010",
        "title": "EKS Kubernetes Cluster Node Autoscaling & Capacity Runbook",
        "category": "KUBERNETES",
        "source_file": "docs/infrastructure/k8s_cluster_scaling.md",
        "tags": ["kubernetes", "k8s", "autoscaling", "nodes", "capacity", "hpa"],
        "content": """# EKS Kubernetes Cluster Node Autoscaling & Capacity Runbook

## Overview
When microservice pods experience heavy compute demand or container crashes due to burst traffic, cluster administrators can invoke horizontal pod autoscaling or node pool resizing.

## Diagnostic Steps
1. Call `check_server_status(service_name="k8s-cluster")` to retrieve pod replica counts and node memory/CPU metrics.
2. Check `check_service_logs(service_name="k8s-cluster")` for pod scheduling failures and throttling events.

## Remediation Workflow
1. Safe Action: Recycle crashing pod replica: `restart_pod(pod_id="api-backend-deployment")`.
2. High-Risk Action (Requires SRE Approval): Scale deployment replicas and node pool: `scale_k8s_cluster(deployment="api-backend", replicas=6)`.

## Verification Criteria
- Pods transition to `Running` status with `Ready: 1/1`.
- CPU utilization drops below 30%.
- Latency stabilizes within nominal SLA (< 50ms).
"""
    },
    {
        "id": "KB-AUTH-011",
        "title": "IAM Service Account Secret Rotation & Session Invalidation",
        "category": "AUTHENTICATION",
        "source_file": "docs/identity/iam_secret_rotation.md",
        "tags": ["auth", "iam", "secrets", "rotation", "credentials", "oauth"],
        "content": """# IAM Service Account Secret Rotation & Session Invalidation

## Overview
In the event of suspected token exposure or rotated root certificates, service account credentials must be rotated across the enterprise identity layer.

## Diagnostic Steps
1. Check `check_service_logs(service_name="auth-service")` for token validation rejections or unauthorized API callers.
2. Verify token issuance endpoints with `ping_endpoint(url="https://auth.corp.internal/healthz")`.

## Remediation Workflow
1. Safe Action: Invalidate stale JWKS cache and restart gateway: `restart_service(service_name="auth-service")`.
2. High-Risk Action (Requires SRE Approval): Rotate root service credentials and invalidate active tokens: `rotate_service_credentials(service="auth-service")`.

## Verification Criteria
- Token validation success rate recovers to 100%.
- Auth gateway returns HTTP 200 with new cryptographic signatures.
"""
    },
    {
        "id": "KB-NET-012",
        "title": "Core DNS Cache Flushing & Gateway Endpoint Routing",
        "category": "NETWORK",
        "source_file": "docs/network/dns_routing_runbook.md",
        "tags": ["network", "dns", "flush", "routing", "gateway"],
        "content": """# Core DNS Cache Flushing & Gateway Endpoint Routing

## Overview
When internal microservices fail to resolve internal service endpoints or point to stale IP addresses following a load balancer migration, DNS caches across edge proxies must be invalidated.

## Diagnostic Steps
1. Execute `ping_endpoint(url="https://vpn.corp.internal/healthz")`.
2. Inspect local DNS resolution latency.

## Remediation Workflow
1. Safe Action: Flush DNS resolution cache: `flush_dns(hostname="vpn.corp.internal")`.
2. Safe Action: Reload gateway proxy: `restart_service(service_name="vpn-gateway")`.

## Verification Criteria
- DNS lookups resolve to authoritative IP address in < 5ms.
- Handshake error rates drop to 0.0%.
"""
    }
]
