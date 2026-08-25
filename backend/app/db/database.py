"""
Database and in-memory persistence layer for Incidents, Users, Traces, and Audit Logs.
"""
import json
import os
from datetime import datetime
from typing import Dict, List, Optional
from pathlib import Path
from app.models.schemas import IncidentOut, User, UserRole, AgentTrace, AdminStats, IncidentSeverity, IncidentStatus, IncidentCategory

DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
INCIDENTS_FILE = DATA_DIR / "incidents.json"

class Database:
    def __init__(self):
        self.users: Dict[str, User] = {
            "emp1": User(id="usr-emp-01", username="employee", name="Alex Morgan (Employee)", email="alex.m@enterprise.corp", role=UserRole.EMPLOYEE),
            "eng1": User(id="usr-eng-02", username="engineer", name="Sarah Chen (IT Support SRE)", email="sarah.c@enterprise.corp", role=UserRole.ENGINEER),
            "admin1": User(id="usr-adm-03", username="admin", name="David Kim (IT Infrastructure Admin)", email="david.k@enterprise.corp", role=UserRole.ADMIN)
        }
        self.incidents: Dict[str, IncidentOut] = {}
        self.traces: List[AgentTrace] = []
        self._load_from_disk()

    def _load_from_disk(self):
        if INCIDENTS_FILE.exists():
            try:
                with open(INCIDENTS_FILE, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    for item in data:
                        inc = IncidentOut.model_validate(item)
                        self.incidents[inc.id] = inc
            except Exception as e:
                print(f"Error loading incidents from disk: {e}")

    def save_to_disk(self):
        try:
            data = [inc.model_dump() for inc in self.incidents.values()]
            with open(INCIDENTS_FILE, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2)
        except Exception as e:
            print(f"Error saving incidents to disk: {e}")

    def get_user_by_username(self, username: str) -> Optional[User]:
        for user in self.users.values():
            if user.username.lower() == username.lower():
                return user
        return None

    def get_user_by_id(self, user_id: str) -> Optional[User]:
        return self.users.get(user_id)

    def save_incident(self, incident: IncidentOut) -> IncidentOut:
        incident.updated_at = datetime.utcnow().isoformat()
        self.incidents[incident.id] = incident
        self.save_to_disk()
        return incident

    def get_incident(self, incident_id: str) -> Optional[IncidentOut]:
        return self.incidents.get(incident_id)

    def list_incidents(
        self,
        status: Optional[str] = None,
        severity: Optional[str] = None,
        category: Optional[str] = None,
        search: Optional[str] = None
    ) -> List[IncidentOut]:
        results = list(self.incidents.values())
        
        if status and status != "ALL":
            results = [i for i in results if i.status.value == status]
        if severity and severity != "ALL":
            results = [i for i in results if i.severity.value == severity]
        if category and category != "ALL":
            results = [i for i in results if i.category.value == category]
        if search:
            s_low = search.lower()
            results = [
                i for i in results 
                if s_low in i.title.lower() or s_low in i.description.lower() or s_low in i.id.lower()
            ]
            
        # Sort by creation date newest first
        results.sort(key=lambda x: x.created_at, reverse=True)
        return results

    def add_trace(self, trace: AgentTrace):
        self.traces.append(trace)
        # Also attach to incident if exists
        if trace.incident_id in self.incidents:
            inc = self.incidents[trace.incident_id]
            inc.traces.append(trace)
            self.save_incident(inc)

    def get_traces_for_incident(self, incident_id: str) -> List[AgentTrace]:
        if incident_id in self.incidents:
            return self.incidents[incident_id].traces
        return [t for t in self.traces if t.incident_id == incident_id]

    def get_admin_stats(self) -> AdminStats:
        total = len(self.incidents)
        resolved_ai = sum(1 for i in self.incidents.values() if i.status == IncidentStatus.RESOLVED and not i.is_escalated)
        escalated = sum(1 for i in self.incidents.values() if i.status == IncidentStatus.ESCALATED or i.is_escalated)
        pending_appr = sum(1 for i in self.incidents.values() if i.status == IncidentStatus.AWAITING_APPROVAL)
        
        res_rate = (resolved_ai / total * 100.0) if total > 0 else 100.0
        
        sev_dist = {
            "P1_CRITICAL": sum(1 for i in self.incidents.values() if i.severity == IncidentSeverity.P1_CRITICAL),
            "P2_HIGH": sum(1 for i in self.incidents.values() if i.severity == IncidentSeverity.P2_HIGH),
            "P3_MEDIUM": sum(1 for i in self.incidents.values() if i.severity == IncidentSeverity.P3_MEDIUM),
            "P4_LOW": sum(1 for i in self.incidents.values() if i.severity == IncidentSeverity.P4_LOW),
        }
        
        cat_dist = {}
        for c in IncidentCategory:
            cat_dist[c.value] = sum(1 for i in self.incidents.values() if i.category == c)
            
        agent_counts = {
            "SUPERVISOR": sum(1 for t in self.traces if t.agent_type.value == "SUPERVISOR"),
            "TRIAGE": sum(1 for t in self.traces if t.agent_type.value == "TRIAGE"),
            "RAG": sum(1 for t in self.traces if t.agent_type.value == "RAG"),
            "LOG_ANALYSIS": sum(1 for t in self.traces if t.agent_type.value == "LOG_ANALYSIS"),
            "TROUBLESHOOTING": sum(1 for t in self.traces if t.agent_type.value == "TROUBLESHOOTING"),
            "REMEDIATION": sum(1 for t in self.traces if t.agent_type.value == "REMEDIATION"),
            "VERIFICATION": sum(1 for t in self.traces if t.agent_type.value == "VERIFICATION"),
            "REPORT": sum(1 for t in self.traces if t.agent_type.value == "REPORT"),
        }

        return AdminStats(
            total_incidents=total,
            resolved_by_ai_count=resolved_ai,
            escalated_count=escalated,
            pending_approval_count=pending_appr,
            ai_resolution_rate_percent=round(res_rate, 1),
            average_mttr_seconds=184.5,
            severity_distribution=sev_dist,
            category_distribution=cat_dist,
            agent_activity_counts=agent_counts
        )

# Global Singleton Database
db = Database()
