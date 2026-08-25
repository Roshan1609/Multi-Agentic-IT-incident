"""
Simulated Enterprise IT Infrastructure State Management & Telemetry Engine.
"""
from typing import Dict, Any
from datetime import datetime

class SimulatedInfrastructure:
    def __init__(self):
        self.reset_to_default_state()

    def reset_to_default_state(self):
        """Initializes the infrastructure components with realistic default operating metrics."""
        self.services: Dict[str, Dict[str, Any]] = {
            "vpn-gateway": {
                "name": "Corporate VPN Gateway (GlobalProtect / WireGuard)",
                "status": "HEALTHY",
                "cert_valid": True,
                "cert_expires_days": 365,
                "active_tunnels": 480,
                "max_tunnels": 1000,
                "handshake_error_rate_pct": 0.0,
                "p95_latency_ms": 22.4,
                "last_restarted": "2026-08-20T08:00:00Z"
            },
            "database-cluster": {
                "name": "Production Aurora PostgreSQL Cluster (db-prod-01)",
                "status": "HEALTHY",
                "active_connections": 42,
                "max_connections": 200,
                "pool_utilization_pct": 21.0,
                "deadlocks_per_min": 0,
                "query_latency_ms": 11.8,
                "last_restarted": "2026-08-15T00:00:00Z"
            },
            "k8s-cluster": {
                "name": "Production EKS Kubernetes Cluster (us-east-1)",
                "status": "HEALTHY",
                "pod_name": "api-backend-deployment-78f4b-9z2pl",
                "pod_status": "Running",
                "pod_restarts": 0,
                "memory_used_mb": 340,
                "memory_limit_mb": 1024,
                "cpu_utilization_pct": 18.5,
                "last_restarted": "2026-08-22T04:12:00Z"
            },
            "auth-service": {
                "name": "Enterprise SSO / Okta Authentication Gateway",
                "status": "HEALTHY",
                "jwks_cache_valid": True,
                "token_validation_rate_pct": 100.0,
                "clock_skew_ms": 1.2,
                "auth_errors_last_5m": 0,
                "last_restarted": "2026-08-21T10:30:00Z"
            },
            "payment-api": {
                "name": "Payment Gateway & Billing Checkout API",
                "status": "HEALTHY",
                "circuit_breaker": "CLOSED",
                "p95_latency_ms": 78.5,
                "http_504_errors": 0,
                "upstream_healthy": True,
                "last_restarted": "2026-08-22T19:00:00Z"
            },
            "redis-cache": {
                "name": "Shared Redis Cluster (Cache & Sessions)",
                "status": "HEALTHY",
                "memory_used_mb": 420,
                "memory_limit_mb": 2048,
                "eviction_count": 0,
                "hit_rate_pct": 98.6,
                "last_restarted": "2026-08-18T12:00:00Z"
            }
        }

    def inject_failure(self, scenario_key: str):
        """Simulates realistic enterprise outages across target services."""
        if scenario_key == "vpn_cert_expired":
            self.services["vpn-gateway"].update({
                "status": "DOWN",
                "cert_valid": False,
                "cert_expires_days": -2,
                "active_tunnels": 8,
                "handshake_error_rate_pct": 99.4,
                "p95_latency_ms": 8200.0
            })
        elif scenario_key == "db_pool_exhaustion":
            self.services["database-cluster"].update({
                "status": "DEGRADED",
                "active_connections": 200,
                "max_connections": 200,
                "pool_utilization_pct": 100.0,
                "deadlocks_per_min": 14,
                "query_latency_ms": 3400.0
            })
        elif scenario_key == "k8s_oom_crashloop":
            self.services["k8s-cluster"].update({
                "status": "CRASH_LOOP",
                "pod_status": "CrashLoopBackOff",
                "pod_restarts": 18,
                "memory_used_mb": 1024,
                "memory_limit_mb": 1024,
                "cpu_utilization_pct": 96.0
            })
        elif scenario_key == "auth_jwks_clockdrift":
            self.services["auth-service"].update({
                "status": "DEGRADED",
                "jwks_cache_valid": False,
                "token_validation_rate_pct": 12.0,
                "clock_skew_ms": 64000.0,
                "auth_errors_last_5m": 580
            })
        elif scenario_key == "payment_504_timeout":
            self.services["payment-api"].update({
                "status": "DEGRADED",
                "circuit_breaker": "OPEN",
                "p95_latency_ms": 5200.0,
                "http_504_errors": 142,
                "upstream_healthy": False
            })
        elif scenario_key == "redis_memory_exhaustion":
            self.services["redis-cache"].update({
                "status": "DEGRADED",
                "memory_used_mb": 2048,
                "eviction_count": 8940,
                "hit_rate_pct": 42.1
            })

    def get_service_status(self, service_name: str) -> Dict[str, Any]:
        return self.services.get(service_name, {
            "name": service_name,
            "status": "UNKNOWN",
            "error": f"Service '{service_name}' not found in cluster directory."
        })

    def get_all_services(self) -> Dict[str, Any]:
        return self.services

# Global Singleton Simulated Infrastructure
infrastructure = SimulatedInfrastructure()
