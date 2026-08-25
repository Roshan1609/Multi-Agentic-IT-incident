"""
Authentication & User Profile API Endpoints.
"""
from fastapi import APIRouter, HTTPException, Depends, Header
from typing import Optional, List
from datetime import datetime, timedelta
import base64
import json

from app.models.schemas import User, LoginRequest, LoginResponse, UserRole
from app.db.database import db
from app.config import settings

router = APIRouter(prefix="/auth", tags=["Authentication"])

def create_simple_jwt(user: User) -> str:
    """Generates a base64 JWT payload token for the mock/enterprise auth session."""
    payload = {
        "sub": user.id,
        "username": user.username,
        "name": user.name,
        "email": user.email,
        "role": user.role.value,
        "exp": (datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)).isoformat()
    }
    raw = json.dumps(payload).encode("utf-8")
    return base64.urlsafe_b64encode(raw).decode("utf-8")

def get_current_user(authorization: Optional[str] = Header(None)) -> User:
    """Dependency to extract user from Authorization Bearer header."""
    if not authorization or not authorization.startswith("Bearer "):
        # Default fallback to engineer for development ease
        return db.users["eng1"]
    
    token = authorization.split("Bearer ")[1].strip()
    try:
        raw = base64.urlsafe_b64decode(token.encode("utf-8")).decode("utf-8")
        payload = json.loads(raw)
        user = db.get_user_by_id(payload.get("sub", ""))
        if user:
            return user
    except Exception:
        pass
    
    return db.users["eng1"]

@router.post("/login", response_model=LoginResponse)
def login(req: LoginRequest):
    user = db.get_user_by_username(req.username)
    if not user:
        # If unknown username, create dynamic employee user
        user = User(
            id=f"usr-{req.username.lower()}",
            username=req.username,
            name=f"{req.username.capitalize()} (User)",
            email=f"{req.username.lower()}@enterprise.corp",
            role=UserRole.EMPLOYEE
        )
        db.users[user.id] = user

    token = create_simple_jwt(user)
    return LoginResponse(access_token=token, user=user)

@router.get("/me", response_model=User)
def get_current_profile(current_user: User = Depends(get_current_user)):
    return current_user

@router.get("/users", response_model=List[User])
def list_demo_users():
    return list(db.users.values())
