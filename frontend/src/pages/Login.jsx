import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Mail, Lock, ArrowRight, ShieldAlert, Cpu } from 'lucide-react';

const Login = ({ onNavigate }) => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please fill in all fields.');
      return;
    }

    try {
      setError('');
      setIsSubmitting(true);
      await login(email, password);
      // Navigation is handled automatically by parent state change, but let's make sure
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    try {
      setError('');
      setIsSubmitting(true);
      await login('demo@example.com', 'demouser123');
    } catch (err) {
      setError(err.message || 'Failed to authenticate with demo account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="glass-card auth-card">
        <div className="auth-header">
          <div className="logo"><Cpu color="#8b5cf6" size={48} /></div>
          <h2>Access the <span className="gradient-text">Orchestration Engine</span></h2>
          <p>Sign in to orchestrate background AI tasks</p>
        </div>

        {error && (
          <div className="auth-error">
            <ShieldAlert size={18} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label className="input-label" htmlFor="login-email">Email Address</label>
            <div style={{ position: 'relative' }}>
              <Mail 
                size={18} 
                style={{
                  position: 'absolute',
                  left: '14px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'rgba(255,255,255,0.3)'
                }} 
              />
              <input
                id="login-email"
                type="email"
                className="text-input"
                style={{ paddingLeft: '44px' }}
                placeholder="developer@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div className="input-group" style={{ marginBottom: '28px' }}>
            <label className="input-label" htmlFor="login-password">Password</label>
            <div style={{ position: 'relative' }}>
              <Lock 
                size={18} 
                style={{
                  position: 'absolute',
                  left: '14px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'rgba(255,255,255,0.3)'
                }} 
              />
              <input
                id="login-password"
                type="password"
                className="text-input"
                style={{ paddingLeft: '44px' }}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={isSubmitting}
              />
            </div>
          </div>

          <button 
            type="submit" 
            className="btn btn-primary" 
            style={{ width: '100%', padding: '14px' }}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Authenticating...' : 'Sign In'}
            {!isSubmitting && <ArrowRight size={18} />}
          </button>

          <button 
            type="button" 
            onClick={handleDemoLogin}
            className="btn btn-secondary" 
            style={{ width: '100%', padding: '14px', marginTop: '12px', borderColor: 'rgba(99, 102, 241, 0.3)', color: '#8b5cf6', display: 'flex', gap: '8px' }}
            disabled={isSubmitting}
          >
            <Cpu size={16} />
            <span>Instant Demo Access</span>
          </button>
        </form>

        <div className="auth-footer">
          Don't have an account? 
          <a href="#register" onClick={(e) => { e.preventDefault(); onNavigate('register'); }}>
            Create Account
          </a>
        </div>
      </div>
    </div>
  );
};

export default Login;
