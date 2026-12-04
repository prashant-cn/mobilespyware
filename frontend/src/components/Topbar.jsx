import React from 'react';
import { UploadSimple, ClipboardText, ShieldCheck } from '@phosphor-icons/react';
import { useAuth } from '../services/AuthContext';

export function Topbar({ activeTab, onOpenUpload }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';

  const titles = {
    overview: 'Overview & Storage',
    gallery: 'Screenshots Library',
    keys: 'API Key Access',
    docs: 'Public Upload API & Docs',
    'admin-users': 'Users & API Keys Management',
    'admin-devices': 'User Devices & Captured Screenshots',
    'admin-screenshots': 'Global Screenshots Live Feed',
    'admin-overview': 'Platform Infrastructure & Metrics',
    'admin-docs': 'API Reference & Code Snippets'
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <h1 className="topbar-title">{titles[activeTab] || 'Dashboard'}</h1>
      </div>

      <div className="topbar-right">
        {isAdmin ? (
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '6px 14px',
            borderRadius: 'var(--radius-sm)',
            background: 'rgba(234, 88, 12, 0.1)',
            border: '1px solid rgba(234, 88, 12, 0.25)',
            color: '#ea580c',
            fontSize: '12px',
            fontWeight: 700,
            letterSpacing: '0.04em'
          }}>
            <ShieldCheck size={16} weight="bold" />
            <span>SUPER ADMIN CONSOLE</span>
          </div>
        ) : (
          <>
            <div className="paste-hint" title="You can press Ctrl+V anywhere in the app to immediately upload a screenshot from your clipboard">
              <ClipboardText size={14} color="var(--accent)" />
              <span>Paste screenshot</span>
              <kbd>Ctrl+V</kbd>
            </div>

            <button onClick={onOpenUpload} className="btn btn-primary btn-sm">
              <UploadSimple size={16} weight="bold" />
              <span>Upload Image</span>
            </button>
          </>
        )}
      </div>
    </header>
  );
}
