import { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { IncidentList } from './components/IncidentList';
import { IncidentDetail } from './components/IncidentDetail';
import { IncidentCreationModal } from './components/IncidentCreationModal';
import { SandboxDashboard } from './components/SandboxDashboard';
import { KnowledgeBaseExplorer } from './components/KnowledgeBaseExplorer';
import { AdminDashboard } from './components/AdminDashboard';
import type { Incident, User } from './types';
import { api } from './services/api';

export function App() {
  const [currentTab, setCurrentTab] = useState<string>('incidents');
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  // Auth state
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User>({
    id: 'usr-eng-02',
    username: 'engineer',
    name: 'Sarah Chen (IT Support SRE)',
    email: 'sarah.c@enterprise.corp',
    role: 'ENGINEER'
  });

  const fetchIncidents = async () => {
    setIsLoading(true);
    try {
      const data = await api.listIncidents();
      setIncidents(data);
    } catch (err) {
      console.error('Failed to load incidents:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const users = await api.getUsers();
      setAllUsers(users);
    } catch (err) {
      console.error('Failed to load demo users:', err);
    }
  };

  useEffect(() => {
    fetchIncidents();
    fetchUsers();
    const interval = setInterval(fetchIncidents, 8000);
    return () => clearInterval(interval);
  }, []);

  const handleSwitchUser = async (username: string) => {
    try {
      const res = await api.login(username);
      setCurrentUser(res.user);
    } catch (err) {
      console.error('Failed to switch user:', err);
    }
  };

  const handleRunInvestigation = async (incidentId: string) => {
    try {
      await api.startInvestigation(incidentId);
      fetchIncidents();
      setSelectedIncidentId(incidentId);
    } catch (err: any) {
      alert(`Investigation initiation failed: ${err.message}`);
    }
  };

  const handleIncidentCreated = (incidentId: string, autoStart: boolean) => {
    fetchIncidents();
    setSelectedIncidentId(incidentId);
    if (autoStart) {
      handleRunInvestigation(incidentId);
    }
  };

  const selectedIncident = selectedIncidentId 
    ? incidents.find(i => i.id === selectedIncidentId) 
    : null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-blue-500 selection:text-white">
      {/* Top Navigation */}
      <Navbar
        currentTab={currentTab}
        setCurrentTab={(tab) => {
          setCurrentTab(tab);
          setSelectedIncidentId(null);
        }}
        currentUser={currentUser}
        onSwitchUser={handleSwitchUser}
        allUsers={allUsers}
        onOpenCreateModal={() => setIsCreateModalOpen(true)}
      />

      {/* Main Container */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {selectedIncident ? (
          <IncidentDetail
            incident={selectedIncident}
            onBack={() => {
              setSelectedIncidentId(null);
              fetchIncidents();
            }}
            onRefresh={fetchIncidents}
            currentUser={currentUser}
          />
        ) : (
          <>
            {currentTab === 'incidents' && (
              <IncidentList
                incidents={incidents}
                onSelectIncident={(id) => setSelectedIncidentId(id)}
                onRunInvestigation={handleRunInvestigation}
                onRefresh={fetchIncidents}
                isLoading={isLoading}
              />
            )}

            {currentTab === 'sandbox' && <SandboxDashboard />}

            {currentTab === 'knowledge' && <KnowledgeBaseExplorer />}

            {currentTab === 'admin' && <AdminDashboard />}
          </>
        )}
      </main>

      {/* Incident Creation Modal */}
      <IncidentCreationModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onIncidentCreated={handleIncidentCreated}
      />
    </div>
  );
}

export default App;
