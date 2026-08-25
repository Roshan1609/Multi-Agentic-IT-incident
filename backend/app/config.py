import os
from pathlib import Path
from pydantic import BaseModel
from dotenv import load_dotenv

# Load .env from backend directory
env_path = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=env_path)

class Settings(BaseModel):
    PROJECT_NAME: str = "AI-Powered Enterprise IT Support & Incident Resolution Platform"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    
    # LLM Settings
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    DEFAULT_LLM_PROVIDER: str = os.getenv("DEFAULT_LLM_PROVIDER", "openai")
    
    # LangSmith / LangChain Tracing Settings
    LANGCHAIN_TRACING_V2: bool = os.getenv("LANGCHAIN_TRACING_V2", "false").lower() in ("true", "1")
    LANGCHAIN_API_KEY: str = os.getenv("LANGCHAIN_API_KEY", "")
    LANGCHAIN_PROJECT: str = os.getenv("LANGCHAIN_PROJECT", "ApexResolve-AI")
    LANGCHAIN_ENDPOINT: str = os.getenv("LANGCHAIN_ENDPOINT", "https://api.smith.langchain.com")

    
    # Server Settings
    PORT: int = int(os.getenv("PORT", 8000))
    HOST: str = os.getenv("HOST", "0.0.0.0")
    CORS_ORIGINS: list[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
        "*"
    ]
    
    # Security
    JWT_SECRET: str = os.getenv("JWT_SECRET", "super-secret-enterprise-it-support-key-2026")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 # 24 hours
    
    # Workflow
    MAX_INVESTIGATION_RETRIES: int = int(os.getenv("MAX_INVESTIGATION_RETRIES", 2))
    
    # High-Risk Actions that MUST trigger human escalation / approval
    HIGH_RISK_TOOLS: list[str] = [
        "scale_k8s_cluster",
        "rollback_deployment",
        "force_kill_db_connections",
        "rotate_service_credentials",
        "purge_all_sessions",
        "failover_database_cluster",
        "modify_firewall_rule"
    ]
    
    SAFE_TOOLS: list[str] = [
        "restart_service",
        "clear_cache",
        "flush_dns",
        "increase_db_pool_simulated",
        "restart_pod",
        "renew_tls_cert_simulated",
        "check_server_status",
        "check_service_logs",
        "ping_endpoint",
        "validate_certificate"
    ]

settings = Settings()
