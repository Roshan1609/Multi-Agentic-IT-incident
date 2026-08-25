import type { 
  Incident, User, KBArticle, AdminStats, PresetScenario, ServiceTelemetry, 
  AgentTrace, PostMortemReport, RagCitation, VectorGraphResponse 
} from '../types';

const API_BASE = 'http://localhost:8000/api/v1';

let authToken: string | null = localStorage.getItem('auth_token');

export const setAuthToken = (token: string | null) => {
  authToken = token;
  if (token) {
    localStorage.setItem('auth_token', token);
  } else {
    localStorage.removeItem('auth_token');
  }
};

const fetchApi = async <T>(endpoint: string, options: RequestInit = {}): Promise<T> => {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorDetail = 'API request failed';
    try {
      const errJson = await response.json();
      errorDetail = errJson.detail || errorDetail;
    } catch {
      errorDetail = response.statusText;
    }
    throw new Error(errorDetail);
  }

  return response.json();
};

export const api = {
  login: async (username: string): Promise<{ access_token: string; user: User }> => {
    const data = await fetchApi<{ access_token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password: 'password' }),
    });
    setAuthToken(data.access_token);
    return data;
  },

  getMe: async (): Promise<User> => {
    return fetchApi<User>('/auth/me');
  },

  getUsers: async (): Promise<User[]> => {
    return fetchApi<User[]>('/auth/users');
  },

  listIncidents: async (filters?: { status?: string; severity?: string; category?: string; search?: string }): Promise<Incident[]> => {
    const params = new URLSearchParams();
    if (filters?.status && filters.status !== 'ALL') params.append('status', filters.status);
    if (filters?.severity && filters.severity !== 'ALL') params.append('severity', filters.severity);
    if (filters?.category && filters.category !== 'ALL') params.append('category', filters.category);
    if (filters?.search) params.append('search', filters.search);

    const query = params.toString() ? `?${params.toString()}` : '';
    return fetchApi<Incident[]>(`/incidents${query}`);
  },

  getIncident: async (id: string): Promise<Incident> => {
    return fetchApi<Incident>(`/incidents/${id}`);
  },

  createIncident: async (payload: {
    title: string;
    description: string;
    category?: string;
    severity?: string;
    raw_logs?: string;
    preset_key?: string;
    escalate_immediately?: boolean;
    escalation_reason?: string;
    escalated_to?: string;
    escalation_notes?: string;
  }): Promise<Incident> => {
    return fetchApi<Incident>('/incidents', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  startInvestigation: async (id: string): Promise<Incident> => {
    return fetchApi<Incident>(`/incidents/${id}/investigate`, {
      method: 'POST',
    });
  },

  approveRemediation: async (id: string, approved: boolean, notes?: string): Promise<Incident> => {
    return fetchApi<Incident>(`/incidents/${id}/approve-remediation`, {
      method: 'POST',
      body: JSON.stringify({ approved, notes }),
    });
  },

  escalateIncident: async (
    id: string, 
    reason: string, 
    escalated_to?: string, 
    notes?: string,
    severity_override?: string
  ): Promise<Incident> => {
    return fetchApi<Incident>(`/incidents/${id}/escalate`, {
      method: 'POST',
      body: JSON.stringify({ 
        reason, 
        escalated_to: escalated_to || 'Sarah Chen (IT Support SRE)', 
        notes,
        severity_override
      }),
    });
  },

  retryInvestigation: async (id: string): Promise<Incident> => {
    return fetchApi<Incident>(`/incidents/${id}/retry`, {
      method: 'POST',
    });
  },

  getIncidentTraces: async (id: string): Promise<AgentTrace[]> => {
    return fetchApi<AgentTrace[]>(`/incidents/${id}/traces`);
  },

  getIncidentReport: async (id: string): Promise<PostMortemReport> => {
    return fetchApi<PostMortemReport>(`/incidents/${id}/report`);
  },

  getKnowledgeArticles: async (): Promise<KBArticle[]> => {
    return fetchApi<KBArticle[]>('/knowledge');
  },

  getVectorGraph: async (query?: string, top_k: number = 3): Promise<VectorGraphResponse> => {
    const params = new URLSearchParams();
    if (query && query.trim()) params.append('query', query.trim());
    if (top_k) params.append('top_k', top_k.toString());
    const queryString = params.toString() ? `?${params.toString()}` : '';
    return fetchApi<VectorGraphResponse>(`/knowledge/graph${queryString}`);
  },

  createKnowledgeArticle: async (payload: {
    title: string;
    category: string;
    source_file?: string;
    content: string;
    tags?: string[];
  }): Promise<KBArticle> => {
    return fetchApi<KBArticle>('/knowledge', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  searchKnowledge: async (query: string, category?: string): Promise<{ results: RagCitation[]; total_found: number }> => {
    return fetchApi<{ results: RagCitation[]; total_found: number }>('/knowledge/search', {
      method: 'POST',
      body: JSON.stringify({ query, category: category === 'ALL' ? undefined : category, top_k: 4 }),
    });
  },

  getSandboxServices: async (): Promise<Record<string, ServiceTelemetry>> => {
    return fetchApi<Record<string, ServiceTelemetry>>('/sandbox/services');
  },

  injectFailure: async (scenario_key: string): Promise<{ status: string; message: string; services: Record<string, ServiceTelemetry> }> => {
    return fetchApi<{ status: string; message: string; services: Record<string, ServiceTelemetry> }>('/sandbox/inject-failure', {
      method: 'POST',
      body: JSON.stringify({ scenario_key }),
    });
  },

  resetSandbox: async (): Promise<{ status: string; message: string; services: Record<string, ServiceTelemetry> }> => {
    return fetchApi<{ status: string; message: string; services: Record<string, ServiceTelemetry> }>('/sandbox/reset', {
      method: 'POST',
    });
  },

  getPresets: async (): Promise<PresetScenario[]> => {
    return fetchApi<PresetScenario[]>('/sandbox/presets');
  },

  getAdminStats: async (): Promise<AdminStats> => {
    return fetchApi<AdminStats>('/admin/stats');
  },
};
