"""
Simulated Infrastructure Sandbox & Scenario Preset Endpoints.
"""
from fastapi import APIRouter, HTTPException
from typing import Dict, Any, List
from pydantic import BaseModel

from app.sandbox.infrastructure import infrastructure
from app.sandbox.log_generator import get_all_presets

router = APIRouter(prefix="/sandbox", tags=["Simulated Infrastructure"])

class FailureInjectionRequest(BaseModel):
    scenario_key: str

@router.get("/services")
def get_simulated_services():
    """Returns live telemetry of all simulated enterprise infrastructure services."""
    return infrastructure.get_all_services()

@router.get("/presets")
def get_synthetic_presets() -> List[Dict[str, Any]]:
    """Returns all pre-configured enterprise incident scenarios for instant testing."""
    return get_all_presets()

@router.post("/inject-failure")
def inject_outage(payload: FailureInjectionRequest):
    """Simulates a live failure on the specified infrastructure component."""
    infrastructure.inject_failure(payload.scenario_key)
    return {
        "status": "SUCCESS",
        "message": f"Injected failure scenario '{payload.scenario_key}' into sandbox infrastructure.",
        "services": infrastructure.get_all_services()
    }

@router.post("/reset")
def reset_infrastructure():
    """Restores all simulated services to healthy baseline telemetry."""
    infrastructure.reset_to_default_state()
    return {
        "status": "SUCCESS",
        "message": "Simulated infrastructure cluster restored to healthy nominal state.",
        "services": infrastructure.get_all_services()
    }
