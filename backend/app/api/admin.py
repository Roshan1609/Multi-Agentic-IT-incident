"""
Admin Dashboard & Platform Telemetry API Endpoints.
"""
from fastapi import APIRouter
from app.models.schemas import AdminStats
from app.db.database import db

router = APIRouter(prefix="/admin", tags=["Admin & Telemetry"])

@router.get("/stats", response_model=AdminStats)
def get_system_admin_statistics():
    return db.get_admin_stats()
