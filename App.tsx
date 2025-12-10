
import React, { useState } from 'react';
import Layout from './components/Layout';
import { ManagerView } from './components/ManagerView';
import { UserView } from './components/UserView';
import { WelcomePage } from './components/WelcomePage';
import { UserRole } from './types';
import { ParkingProvider } from './context/ParkingContext';

const AppContent: React.FC = () => {
  // Navigation State
  const [currentPage, setCurrentPage] = useState<'welcome' | 'app'>('welcome');
  const [role, setRole] = useState<UserRole | null>(null);

  const handleLogin = (selectedRole: UserRole) => {
    setRole(selectedRole);
    setCurrentPage('app');
  };

  const handleLogout = () => {
    setRole(null);
    setCurrentPage('welcome');
  };

  if (currentPage === 'welcome') {
    return <WelcomePage onLoginSuccess={handleLogin} />;
  }

  return (
    <Layout currentRole={role} onLogout={handleLogout}>
      {role === UserRole.MANAGER ? <ManagerView /> : <UserView />}
    </Layout>
  );
};

const App: React.FC = () => {
  return (
    <ParkingProvider>
      <AppContent />
    </ParkingProvider>
  );
};

export default App;
