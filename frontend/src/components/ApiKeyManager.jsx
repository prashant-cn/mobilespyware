import React, { useState, useEffect } from 'react';
import {
  Key,
  Plus,
  Copy,
  Check,
  Trash,
  Warning,
  ShieldCheck,
  ArrowRight,
  Eye,
  EyeSlash,
  ArrowClockwise
} from '@phosphor-icons/react';
import { api, copyToClipboard } from '../services/api';
import { useAuth } from '../services/AuthContext';
import { useDialog } from '../services/DialogContext';

export function ApiKeyManager({ apiKeys, onRefresh, onSelectKeyForDocs }) {
  const { user } = useAuth();
  const [isCreating, setIsCreating] = useState(false);
  const [keyName, setKeyName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [newlyCreatedKey, setNewlyCreatedKey] = useState(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const { confirm, alert: showAlert } = useDialog();

  // Account Secret Code states
  const [secretCode, setSecretCode] = useState('');
  const [showSecretCode, setShowSecretCode] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [isRegeneratingSecret, setIsRegeneratingSecret] = useState(false);
  const [secretLoading, setSecretLoading] = useState(true);

  const fetchSecretCode = async () => {
    try {
      setSecretLoading(true);
      const res = await api.getSecretCode();
      if (res.success && res.secretCode) {
        setSecretCode(res.secretCode);
      }
    } catch {
      // Graceful fallback
    } finally {
      setSecretLoading(false);
    }
  };

  useEffect(() => {
    fetchSecretCode();
  }, []);

  const handleCopySecret = async () => {
    if (secretCode) {
      const ok = await copyToClipboard(secretCode);
      if (ok) {
        setCopiedSecret(true);
        setTimeout(() => setCopiedSecret(false), 2000);
      }
    }
  };

  const handleRegenerateSecret = async () => {
    const ok = await confirm({
      title: 'Regenerate Account Secret Code',
      message: 'Are you sure you want to regenerate your Secret Code? Any companion apps or device frontends configured using your current secret code will fail future exchanges until updated.',
      confirmText: 'Regenerate Code',
      cancelText: 'Keep Current',
      variant: 'warning'
    });
    if (!ok) return;

    setIsRegeneratingSecret(true);
    try {
      const res = await api.regenerateSecretCode();
      if (res.success && res.secretCode) {
        setSecretCode(res.secretCode);
        setShowSecretCode(true);
      }
    } catch (err) {
      await showAlert({
        title: 'Error',
        message: 'Failed to regenerate secret code: ' + err.message,
        variant: 'error'
      });
    } finally {
      setIsRegeneratingSecret(false);
    }
  };

  const handleCreateKey = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await api.createApiKey(keyName);
      if (res.success && res.data) {
        setNewlyCreatedKey(res.data);
        setIsCreating(false);
        setKeyName('');
        onRefresh();
      } else {
        setError(res.error || 'Failed to generate key');
      }
    } catch (err) {
      setError(err.message || 'Error creating API key');
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async (id, name) => {
    const ok = await confirm({
      title: 'Revoke API Key',
      message: `Are you sure you want to revoke API key "${name}"? Any client, test runner, or script using this key will immediately lose access.`,
      confirmText: 'Revoke Key',
      cancelText: 'Keep Active',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      await api.revokeApiKey(id);
      onRefresh();
    } catch (err) {
      await showAlert({
        title: 'Revocation Failed',
        message: 'Failed to revoke key: ' + err.message,
        variant: 'error',
      });
    }
  };

  const handleCopyNewKey = async () => {
    if (newlyCreatedKey?.key) {
      const ok = await copyToClipboard(newlyCreatedKey.key);
      if (ok) {
        setCopiedKey(true);
        setTimeout(() => setCopiedKey(false), 2000);
      }
    }
  };

  return (
    <div>
      <div className="section-header">
        <div>
          <h2 className="section-title">API Keys</h2>
          <p style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
            Authenticate public screenshot ingestion requests from your tools, CLI, or automated pipelines.
          </p>
        </div>
        <button onClick={() => setIsCreating(true)} className="btn btn-primary btn-sm">
          <Plus size={16} weight="bold" />
          <span>Generate New Key</span>
        </button>
      </div>

      {/* Account Secret Code Card for Client Frontend Configuration */}
      <div
        className="glass-card"
        style={{
          padding: '20px',
          marginBottom: '24px',
          background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.8) 100%)',
          border: '1px solid rgba(59, 130, 246, 0.25)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: '0 4px 20px -2px rgba(0, 0, 0, 0.25)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(59, 130, 246, 0.15)',
                border: '1px solid rgba(59, 130, 246, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#60a5fa'
              }}
            >
              <Key size={22} weight="bold" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0 }}>Account Secret Code</h3>
                <span className="badge badge-cyan" style={{ fontSize: '10.5px' }}>Device Pairing</span>
              </div>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '3px 0 0 0' }}>
                Unique pairing credential displayed only on your panel. External frontends & companion apps send your email (<strong style={{ color: 'var(--text-secondary)' }}>{user?.email}</strong>) and this secret code to automatically retrieve your API key.
              </p>
            </div>
          </div>

          <button
            onClick={handleRegenerateSecret}
            disabled={isRegeneratingSecret || secretLoading}
            className="btn btn-secondary btn-sm"
            style={{ fontSize: '12px' }}
            title="Rotate / Regenerate this account's secret code"
          >
            <ArrowClockwise size={14} className={isRegeneratingSecret ? 'spin' : ''} />
            <span>Regenerate Code</span>
          </button>
        </div>

        <div style={{ marginTop: '16px', display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div
            style={{
              flex: 1,
              minWidth: '280px',
              position: 'relative',
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <input
              type={showSecretCode ? 'text' : 'password'}
              readOnly
              value={secretLoading ? 'Loading secret code...' : (secretCode || 'Unavailable')}
              style={{
                width: '100%',
                fontFamily: 'var(--font-mono)',
                fontSize: '13px',
                letterSpacing: showSecretCode ? '0.5px' : '2px',
                padding: '9px 40px 9px 12px',
                background: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                color: showSecretCode ? '#38bdf8' : 'var(--text-secondary)',
                fontWeight: 600
              }}
              onClick={(e) => {
                if (showSecretCode) e.target.select();
              }}
            />
            <button
              type="button"
              onClick={() => setShowSecretCode(!showSecretCode)}
              style={{
                position: 'absolute',
                right: '8px',
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                padding: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
              title={showSecretCode ? 'Hide Secret Code' : 'Reveal Secret Code'}
            >
              {showSecretCode ? <EyeSlash size={16} /> : <Eye size={16} />}
            </button>
          </div>

          <button
            onClick={handleCopySecret}
            disabled={!secretCode || secretLoading}
            className="btn btn-primary btn-sm"
            style={{ minWidth: '105px' }}
          >
            {copiedSecret ? <Check size={16} weight="bold" /> : <Copy size={16} />}
            <span>{copiedSecret ? 'Copied' : 'Copy Code'}</span>
          </button>
        </div>

        <div style={{ marginTop: '12px', fontSize: '11.5px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <ShieldCheck size={15} color="#38bdf8" />
          <span>API Endpoint: <code style={{ color: '#93c5fd', background: 'rgba(0,0,0,0.3)', padding: '2px 6px', borderRadius: '4px' }}>POST /api/v1/auth/exchange-secret</code></span>
          <span>&bull;</span>
          <span>Payload: <code style={{ color: '#93c5fd', background: 'rgba(0,0,0,0.3)', padding: '2px 6px', borderRadius: '4px' }}>&#123; "email": "{user?.email || 'user@example.com'}", "secretCode": "{showSecretCode ? (secretCode || 'sec_...') : 'sec_••••••••'}" &#125;</code></span>
        </div>
      </div>

      {/* Newly Created Key Alert Modal */}
      {newlyCreatedKey && (
        <div className="modal-backdrop">
          <div className="modal-container">
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldCheck size={20} color="var(--accent)" weight="fill" />
                <h3 className="modal-title">API Key Created</h3>
              </div>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'var(--warning-bg)', border: '1px solid rgba(245, 158, 11, 0.3)', color: 'var(--warning)', fontSize: '12.5px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Warning size={16} />
                <span>Save this key securely now. For security reasons, you will not be able to view it again.</span>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                  {newlyCreatedKey.name}
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    readOnly
                    value={newlyCreatedKey.key}
                    style={{ flex: 1, fontFamily: 'var(--font-mono)', fontSize: '12.5px', background: 'var(--bg-subtle)', color: 'var(--accent)', fontWeight: 600, border: '1px solid var(--accent-border)' }}
                    onClick={(e) => e.target.select()}
                  />
                  <button onClick={handleCopyNewKey} className="btn btn-primary btn-sm">
                    {copiedKey ? <Check size={16} weight="bold" /> : <Copy size={16} />}
                    <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button
                onClick={() => {
                  if (onSelectKeyForDocs) onSelectKeyForDocs(newlyCreatedKey.key);
                }}
                className="btn btn-secondary btn-sm"
              >
                <span>Test in API Docs</span>
                <ArrowRight size={14} />
              </button>
              <button
                onClick={() => setNewlyCreatedKey(null)}
                className="btn btn-primary btn-sm"
              >
                I Have Saved My Key
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Key Modal */}
      {isCreating && (
        <div className="modal-backdrop" onClick={() => setIsCreating(false)}>
          <div className="modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Create Ingestion API Key</h3>
            </div>
            <form onSubmit={handleCreateKey}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {error && (
                  <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'var(--danger-bg)', color: 'var(--danger)', fontSize: '12px' }}>
                    {error}
                  </div>
                )}
                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                    Key Name / Identifier
                  </label>
                  <input
                    type="text"
                    required
                    value={keyName}
                    onChange={(e) => setKeyName(e.target.value)}
                    placeholder="E.g. Desktop Screenshot Tool, CI/CD Pipeline"
                    style={{ width: '100%' }}
                    autoFocus
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setIsCreating(false)} className="btn btn-secondary btn-sm">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
                  {loading ? 'Generating...' : 'Create Key'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Keys List */}
      {apiKeys && apiKeys.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {apiKeys.map((k) => (
            <div
              key={k.id}
              className="glass-card"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', flexWrap: 'wrap', gap: '12px' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div className="stat-icon" style={{ width: '38px', height: '38px' }}>
                  <Key size={20} />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontWeight: 600, fontSize: '14px' }}>{k.name}</span>
                    <span className="badge badge-emerald">Active</span>
                  </div>
                  <div style={{ fontSize: '12px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginTop: '2px' }}>
                    Token Prefix: <span style={{ color: 'var(--text-secondary)' }}>{k.prefix}</span>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', textAlign: 'right' }}>
                  <div>Last Used: {k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleDateString() : 'Never'}</div>
                  <div>Created: {new Date(k.createdAt).toLocaleDateString()}</div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    onClick={() => onSelectKeyForDocs && onSelectKeyForDocs(k.prefix)}
                    className="btn btn-secondary btn-sm"
                    title="View sample code using this key"
                  >
                    <span>Use in Docs</span>
                  </button>
                  <button
                    onClick={() => handleRevoke(k.id, k.name)}
                    className="btn btn-danger btn-sm"
                    title="Revoke key"
                  >
                    <Trash size={15} />
                    <span>Revoke</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-box">
          <div className="empty-icon">
            <Key size={28} />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: '15px' }}>No API keys created</div>
            <p style={{ color: 'var(--text-muted)', fontSize: '12.5px', marginTop: '4px' }}>
              Create an API key to start pushing screenshots programmatically from your computer or third-party applications.
            </p>
          </div>
          <button onClick={() => setIsCreating(true)} className="btn btn-primary btn-sm">
            <Plus size={16} weight="bold" />
            <span>Create Your First API Key</span>
          </button>
        </div>
      )}
    </div>
  );
}
