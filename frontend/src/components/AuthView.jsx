import React, { useState } from 'react';
import { ShieldCheck, Lock, Envelope, User, ArrowRight, WarningCircle } from '@phosphor-icons/react';
import { useAuth } from '../services/AuthContext';
import { useRouter } from '../services/RouterContext';

export function AuthView() {
  const { currentPath, navigate } = useRouter();
  const isRegister = currentPath === '/register';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const { login, register } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isRegister) {
        await register({ email, password, name });
      } else {
        await login({ email, password });
      }
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', background: 'linear-gradient(180deg, #f8fafc 0%, #edf2f7 100%)' }}>
      <div style={{ width: '100%', maxWidth: '420px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {/* Brand Header */}
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: 'var(--radius-md)', background: 'linear-gradient(135deg, #2563eb 0%, #0284c7 100%)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', marginBottom: '14px', boxShadow: '0 4px 16px var(--accent-glow)' }}>
            <ShieldCheck size={28} weight="fill" />
          </div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
            KiddoCare
          </h1>
          <p style={{ fontSize: '13.5px', color: 'var(--text-muted)', marginTop: '4px' }}>
            Family Digital Safety &amp; Parenting Companion
          </p>
        </div>

        {/* Double-Bezel Hardware Tray */}
        <div className="bezel-tray">
          <div className="bezel-core" style={{ padding: '28px' }}>
            {/* Segmented Control Tabs */}
            <div style={{ display: 'flex', background: '#f1f5f9', padding: '4px', borderRadius: 'var(--radius-md)', marginBottom: '22px' }}>
              <button
                type="button"
                onClick={() => { navigate('/login'); setError(null); }}
                className={`btn btn-sm ${!isRegister ? 'btn-secondary' : 'btn-ghost'}`}
                style={{ flex: 1, padding: '7px', fontWeight: !isRegister ? 700 : 500, borderRadius: 'var(--radius-sm)', border: !isRegister ? '1px solid rgba(15, 23, 42, 0.08)' : 'none' }}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { navigate('/register'); setError(null); }}
                className={`btn btn-sm ${isRegister ? 'btn-secondary' : 'btn-ghost'}`}
                style={{ flex: 1, padding: '7px', fontWeight: isRegister ? 700 : 500, borderRadius: 'var(--radius-sm)', border: isRegister ? '1px solid rgba(15, 23, 42, 0.08)' : 'none' }}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'var(--danger-bg)', border: '1px solid var(--danger-border)', color: 'var(--danger)', fontSize: '12.5px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                <WarningCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {isRegister && (
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    Full Name
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Sarah Parent"
                      style={{ width: '100%', paddingLeft: '36px' }}
                    />
                    <User size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                  </div>
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  Email Address
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="parent@family.com"
                    style={{ width: '100%', paddingLeft: '36px' }}
                  />
                  <Envelope size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  Password
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    style={{ width: '100%', paddingLeft: '36px' }}
                  />
                  <Lock size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%', marginTop: '6px' }} disabled={loading}>
                <span>{loading ? 'Authenticating...' : (isRegister ? 'Create Parent Account' : 'Sign In to KiddoCare')}</span>
                <span className="btn-icon-pill">
                  <ArrowRight size={12} weight="bold" />
                </span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
