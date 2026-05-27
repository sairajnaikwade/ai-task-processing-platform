import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import { Loader2 } from 'lucide-react';

const AppContent = () => {
  const { token, loading } = useAuth();
  const [currentPage, setCurrentPage] = useState('login'); // 'login' | 'register'

  // If AuthContext is checking for saved tokens, render a premium loading screen
  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#090b11'
      }}>
        <Loader2 className="spinning-icon" color="#6366f1" size={40} />
        <p style={{ marginTop: '16px', color: 'rgba(255,255,255,0.5)', letterSpacing: '0.05em', fontSize: '0.9rem' }}>
          BOOTING TELEMETRY SYSTEMS...
        </p>
      </div>
    );
  }

  // If token is present, user is authenticated: show Dashboard
  if (token) {
    return <Dashboard />;
  }

  // Otherwise, route to requested login/register pages
  if (currentPage === 'register') {
    return <Register onNavigate={setCurrentPage} />;
  }

  return <Login onNavigate={setCurrentPage} />;
};

const App = () => {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
};

export default App;
