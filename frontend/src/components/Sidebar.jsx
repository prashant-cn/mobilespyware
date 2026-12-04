import React from 'react';
import {
  SquaresFour,
  Images,
  Key,
  TerminalWindow,
  SignOut,
  Camera,
  ShieldCheck,
  UsersThree,
  DeviceMobile,
  ChartLineUp
} from '@phosphor-icons/react';
import { useAuth } from '../services/AuthContext';

export function Sidebar({ activeTab, onSelectTab }) {
  const { user, logout } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';

  const navItems = isAdmin
    ? [
        { id: 'admin-users', label: 'Users & Keys', icon: UsersThree },
        { id: 'admin-devices', label: 'User Devices', icon: DeviceMobile },
        { id: 'admin-screenshots', label: 'Global Uploads', icon: Images },
        { id: 'admin-overview', label: 'Platform Metrics', icon: ChartLineUp },
        { id: 'admin-docs', label: 'API & Snippets', icon: TerminalWindow }
      ]
    : [
        { id: 'overview', label: 'Overview', icon: SquaresFour },
        { id: 'gallery', label: 'Screenshots', icon: Images },
        { id: 'keys', label: 'API Keys', icon: Key },
        { id: 'docs', label: 'API & Snippets', icon: TerminalWindow }
      ];

  const userInitial = user?.name ? user.name.charAt(0).toUpperCase() : 'U';

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-icon-box" style={{ background: isAdmin ? 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)' : undefined }}>
          {isAdmin ? <ShieldCheck size={20} weight="bold" /> : <Camera size={18} weight="bold" />}
        </div>
        <div>
          <div className="brand-title">{isAdmin ? 'ShotVault Admin' : 'ShotVault'}</div>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            {isAdmin ? 'Monitoring & Management' : 'Screenshot Cloud'}
          </span>
        </div>
      </div>

      <nav className="sidebar-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`nav-item ${isActive ? 'active' : ''}`}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Icon size={18} weight={isActive ? 'fill' : 'regular'} />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span style={{ fontSize: '9.5px', fontWeight: 800, padding: '2px 6px', borderRadius: '4px', background: 'rgba(234, 88, 12, 0.15)', color: '#ea580c', letterSpacing: '0.04em' }}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div className="user-badge" title={user?.email}>
          <div
            className="user-avatar"
            style={isAdmin ? {
              background: 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)',
              color: '#ffffff',
              borderColor: 'rgba(234, 88, 12, 0.4)',
              boxShadow: '0 2px 8px rgba(234, 88, 12, 0.3)',
              fontWeight: 800
            } : undefined}
          >
            {userInitial}
          </div>
          <div>
            <div className="user-name" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>{user?.name || 'Developer'}</span>
              {isAdmin && (
                <span style={{ fontSize: '9px', fontWeight: 800, padding: '1px 5px', borderRadius: '4px', background: 'rgba(234, 88, 12, 0.15)', color: '#ea580c', letterSpacing: '0.04em' }}>
                  ADMIN
                </span>
              )}
            </div>
            <div className="user-email">{user?.email}</div>
          </div>
        </div>

        <button
          onClick={logout}
          className="btn-ghost"
          style={{ padding: '6px', borderRadius: 'var(--radius-sm)' }}
          title="Sign out"
        >
          <SignOut size={18} />
        </button>
      </div>
    </aside>
  );
}
