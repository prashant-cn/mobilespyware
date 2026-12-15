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
  ArrowClockwise,
  PencilSimple,
  X
} from '@phosphor-icons/react';
import { api, copyToClipboard } from '../services/api';
import { useAuth } from '../services/AuthContext';
import { useDialog } from '../services/DialogContext';

const CODE_REGEX = /^[A-Za-z0-9]{8}$/;

export function ApiKeyManager({ apiKeys, onRefresh, onSelectKeyForDocs }) {
  const { user } = useAuth();
  const [isCreating, setIsCreating] = useState(false);
  const [keyName, setKeyName] = useState('');
  const [newKeyPairingCode, setNewKeyPairingCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [newlyCreatedKey, setNewlyCreatedKey] = useState(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedNewPairing, setCopiedNewPairing] = useState(false);
  const { confirm, alert: showAlert } = useDialog();

  // Account Secret Code states
  const [secretCode, setSecretCode] = useState('');
  const [showSecretCode, setShowSecretCode] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [isRegeneratingSecret, setIsRegeneratingSecret] = useState(false);
  const [secretLoading, setSecretLoading] = useState(true);
  const [isEditingSecret, setIsEditingSecret] = useState(false);
  const [secretDraft, setSecretDraft] = useState('');
  const [secretSaving, setSecretSaving] = useState(false);
  const [secretEditError, setSecretEditError] = useState(null);

  // Per-key pairing code states
  const [revealedKeyCodes, setRevealedKeyCodes] = useState({});
  const [copiedKeyCodeId, setCopiedKeyCodeId] = useState(null);
  const [editingKeyId, setEditingKeyId] = useState(null);
  const [keyCodeDraft, setKeyCodeDraft] = useState('');
  const [keyCodeSaving, setKeyCodeSaving] = useState(false);
  const [keyCodeError, setKeyCodeError] = useState(null);
  const [regeneratingKeyId, setRegeneratingKeyId] = useState(null);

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

  const startEditingSecret = () => {
    setSecretDraft(secretCode || '');
    setSecretEditError(null);
    setIsEditingSecret(true);
  };

  const handleSaveSecretCode = async (e) => {
    e.preventDefault();
    const cleaned = secretDraft.trim();
    if (!CODE_REGEX.test(cleaned)) {
      setSecretEditError('Code must be exactly 8 alphanumeric characters (A-Z, a-z, 0-9).');
      return;
    }

    setSecretSaving(true);
    setSecretEditError(null);
    try {
      const res = await api.updateSecretCode(cleaned);
      if (res.success && res.secretCode) {
        setSecretCode(res.secretCode);
        setIsEditingSecret(false);
        setShowSecretCode(true);
      } else {
        setSecretEditError(res.error || 'Failed to update secret code');
      }
    } catch (err) {
      setSecretEditError(err.message || 'Failed to update secret code');
    } finally {
      setSecretSaving(false);
    }
  };

  const handleRegenerateSecret = async () => {
    const ok = await confirm({
      title: 'Regenerate Account Secret Code',
      message: 'Are you sure you want to regenerate your 8-character Account Secret Code? Any companion apps or device frontends configured using your current code will fail future exchanges until updated.',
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
        setIsEditingSecret(false);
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
    const cleanedPairing = newKeyPairingCode.trim();
    if (cleanedPairing && !CODE_REGEX.test(cleanedPairing)) {
      setError('Custom pairing code must be exactly 8 alphanumeric characters (A-Z, a-z, 0-9).');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await api.createApiKey(keyName, cleanedPairing);
      if (res.success && res.data) {
        setNewlyCreatedKey(res.data);
        setIsCreating(false);
        setKeyName('');
        setNewKeyPairingCode('');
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
      message: `Are you sure you want to revoke API key "${name}"? Any client, test runner, or script using this key or its 8-character pairing code will immediately lose access.`,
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

  const handleCopyKeyPairingCode = async (keyId, code) => {
    if (!code) return;
    const ok = await copyToClipboard(code);
    if (ok) {
      setCopiedKeyCodeId(keyId);
      setTimeout(() => setCopiedKeyCodeId(null), 2000);
    }
  };

  const startEditingKeyCode = (k) => {
    setEditingKeyId(k.id);
    setKeyCodeDraft(k.pairingCode || '');
    setKeyCodeError(null);
  };

  const handleSaveKeyPairingCode = async (e, keyId) => {
    e.preventDefault();
    const cleaned = keyCodeDraft.trim();
    if (!CODE_REGEX.test(cleaned)) {
      setKeyCodeError('Pairing code must be exactly 8 alphanumeric characters (A-Z, a-z, 0-9).');
      return;
    }

    setKeyCodeSaving(true);
    setKeyCodeError(null);
    try {
      const res = await api.updateApiKeyPairingCode(keyId, cleaned);
      if (res.success) {
        setEditingKeyId(null);
        setRevealedKeyCodes((prev) => ({ ...prev, [keyId]: true }));
        onRefresh();
      } else {
        setKeyCodeError(res.error || 'Failed to update pairing code');
      }
    } catch (err) {
      setKeyCodeError(err.message || 'Failed to update pairing code');
    } finally {
      setKeyCodeSaving(false);
    }
  };

  const handleRegenerateKeyPairingCode = async (k) => {
    const ok = await confirm({
      title: 'Regenerate Key Pairing Code',
      message: `Generate a new distinct 8-character alphanumeric pairing code for "${k.name}"?`,
      confirmText: 'Regenerate',
      cancelText: 'Cancel',
      variant: 'warning'
    });
    if (!ok) return;

    setRegeneratingKeyId(k.id);
    try {
      const res = await api.regenerateApiKeyPairingCode(k.id);
      if (res.success) {
        setRevealedKeyCodes((prev) => ({ ...prev, [k.id]: true }));
        onRefresh();
      }
    } catch (err) {
      await showAlert({
        title: 'Error',
        message: 'Failed to regenerate key pairing code: ' + err.message,
        variant: 'error'
      });
    } finally {
      setRegeneratingKeyId(null);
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

  const handleCopyNewPairing = async () => {
    if (newlyCreatedKey?.pairingCode) {
      const ok = await copyToClipboard(newlyCreatedKey.pairingCode);
      if (ok) {
        setCopiedNewPairing(true);
        setTimeout(() => setCopiedNewPairing(false), 2000);
      }
    }
  };

  return (
    <div>
      <div className="section-header">
        <div>
          <h2 className="section-title">Device Pairing &amp; API Keys</h2>
          <p style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
            Connect companion apps on your children&apos;s devices safely. Each device key includes its own distinct 8-character alphanumeric pairing code.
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
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
          border: '1px solid rgba(56, 189, 248, 0.35)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: '0 8px 24px -4px rgba(15, 23, 42, 0.35)',
          color: '#f8fafc'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(59, 130, 246, 0.2)',
                border: '1px solid rgba(96, 165, 250, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#60a5fa'
              }}
            >
              <Key size={22} weight="bold" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: '#f8fafc' }}>Account Secret Code</h3>
                <span className="badge badge-cyan" style={{ fontSize: '10.5px', background: 'rgba(56, 189, 248, 0.16)', color: '#7dd3fc', borderColor: 'rgba(56, 189, 248, 0.35)' }}>8-Char Alphanumeric Pairing</span>
              </div>
              <p style={{ fontSize: '12px', color: '#cbd5e1', margin: '3px 0 0 0' }}>
                Unique 8-character family pairing code for your parent panel. Companion apps on your child&apos;s device send your email (<strong style={{ color: '#ffffff' }}>{user?.email}</strong>) and this code (or any key&apos;s distinct 8-character pairing code) to pair automatically.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {!isEditingSecret && (
              <button
                type="button"
                onClick={startEditingSecret}
                disabled={secretLoading}
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '12px', background: 'rgba(255, 255, 255, 0.1)', color: '#f8fafc', borderColor: 'rgba(255, 255, 255, 0.22)' }}
                title="Customize your 8-character alphanumeric code"
              >
                <PencilSimple size={14} />
                <span>Change Code</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleRegenerateSecret}
              disabled={isRegeneratingSecret || secretLoading}
              className="btn btn-secondary btn-sm"
              style={{ fontSize: '12px', background: 'rgba(255, 255, 255, 0.1)', color: '#f8fafc', borderColor: 'rgba(255, 255, 255, 0.22)' }}
              title="Generate a random 8-character alphanumeric code"
            >
              <ArrowClockwise size={14} className={isRegeneratingSecret ? 'spin' : ''} />
              <span>Regenerate</span>
            </button>
          </div>
        </div>

        {isEditingSecret ? (
          <form onSubmit={handleSaveSecretCode} style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="text"
                maxLength={8}
                value={secretDraft}
                onChange={(e) => setSecretDraft(e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 8))}
                placeholder="8-char code (e.g. A7B9K2M4)"
                aria-label="Custom 8-character account secret code"
                style={{
                  flex: 1,
                  minWidth: '220px',
                  maxWidth: '300px',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '14px',
                  letterSpacing: '2px',
                  padding: '9px 12px',
                  background: 'rgba(15, 23, 42, 0.85)',
                  border: '1px solid rgba(56, 189, 248, 0.5)',
                  borderRadius: 'var(--radius-md)',
                  color: '#38bdf8',
                  fontWeight: 700
                }}
                autoFocus
              />
              <button
                type="submit"
                disabled={secretSaving || !CODE_REGEX.test(secretDraft.trim())}
                className="btn btn-primary btn-sm"
              >
                <Check size={15} weight="bold" />
                <span>{secretSaving ? 'Saving...' : 'Save Code'}</span>
              </button>
              <button
                type="button"
                onClick={() => { setIsEditingSecret(false); setSecretEditError(null); }}
                className="btn btn-secondary btn-sm"
              >
                <X size={15} />
                <span>Cancel</span>
              </button>
            </div>
            <div style={{ fontSize: '11.5px', color: secretEditError ? 'var(--danger)' : 'var(--text-muted)' }}>
              {secretEditError || `${secretDraft.length}/8 alphanumeric characters (A-Z, a-z, 0-9).`}
            </div>
          </form>
        ) : (
          <div style={{ marginTop: '16px', display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <div
              style={{
                flex: 1,
                minWidth: '240px',
                position: 'relative',
                display: 'flex',
                alignItems: 'center'
              }}
            >
              <input
                type={showSecretCode ? 'text' : 'password'}
                readOnly
                value={secretLoading ? 'Loading...' : (secretCode || 'Unavailable')}
                style={{
                  width: '100%',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '14px',
                  letterSpacing: showSecretCode ? '2.5px' : '3px',
                  padding: '9px 40px 9px 12px',
                  background: 'rgba(15, 23, 42, 0.85)',
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  borderRadius: 'var(--radius-md)',
                  color: showSecretCode ? '#38bdf8' : '#cbd5e1',
                  fontWeight: 700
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
                  color: '#cbd5e1',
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
        )}

        <div style={{ marginTop: '12px', fontSize: '11.5px', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <ShieldCheck size={15} color="#38bdf8" />
          <span>Endpoint: <code style={{ color: '#93c5fd', background: 'rgba(0,0,0,0.35)', padding: '2px 6px', borderRadius: '4px' }}>POST /api/v1/auth/exchange-secret</code></span>
          <span>&bull;</span>
          <span>Payload: <code style={{ color: '#93c5fd', background: 'rgba(0,0,0,0.35)', padding: '2px 6px', borderRadius: '4px' }}>&#123; "email": "{user?.email || 'user@example.com'}", "secretCode": "{showSecretCode ? (secretCode || 'A7B9K2M4') : '••••••••'}" &#125;</code></span>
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
                <span>Save this key securely now. Companion clients can also claim it anytime via its paired 8-character code.</span>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                  {newlyCreatedKey.name} — API Key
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

              {newlyCreatedKey.pairingCode && (
                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                    Paired 8-Character Code (Distinct to this API Key)
                  </label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="text"
                      readOnly
                      value={newlyCreatedKey.pairingCode}
                      style={{ flex: 1, fontFamily: 'var(--font-mono)', fontSize: '13.5px', letterSpacing: '2px', background: 'var(--bg-subtle)', color: '#38bdf8', fontWeight: 700, border: '1px solid rgba(56, 189, 248, 0.35)' }}
                      onClick={(e) => e.target.select()}
                    />
                    <button onClick={handleCopyNewPairing} className="btn btn-secondary btn-sm">
                      {copiedNewPairing ? <Check size={16} weight="bold" /> : <Copy size={16} />}
                      <span>{copiedNewPairing ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              )}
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
                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                    Custom 8-Char Pairing Code (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={8}
                    value={newKeyPairingCode}
                    onChange={(e) => setNewKeyPairingCode(e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 8))}
                    placeholder="Leave blank to auto-generate (e.g. K9M2X4P8)"
                    style={{ width: '100%', fontFamily: 'var(--font-mono)', letterSpacing: newKeyPairingCode ? '1.5px' : 'normal' }}
                  />
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                    If entered, must be a distinct 8-character alphanumeric code for this key.
                  </div>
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
          {apiKeys.map((k) => {
            const isRevealed = Boolean(revealedKeyCodes[k.id]);
            const isEditingThisKey = editingKeyId === k.id;
            const pairingCodeValue = k.pairingCode || '';

            return (
              <div
                key={k.id}
                className="glass-card"
                style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px 20px' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <div className="stat-icon" style={{ width: '38px', height: '38px' }}>
                      <Key size={20} />
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 600, fontSize: '14px' }}>{k.name}</span>
                        <span className="badge badge-emerald">Active</span>
                      </div>
                      <div style={{ fontSize: '12px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginTop: '2px' }}>
                        Token Prefix: <span style={{ color: 'var(--text-secondary)' }}>{k.prefix}</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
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

                {/* Per-Key 8-Char Pairing Code Row */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-subtle)'
                  }}
                >
                  {isEditingThisKey ? (
                    <form
                      onSubmit={(e) => handleSaveKeyPairingCode(e, k.id)}
                      style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', width: '100%' }}
                    >
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600 }}>
                        Key Pairing Code:
                      </span>
                      <input
                        type="text"
                        maxLength={8}
                        value={keyCodeDraft}
                        onChange={(e) => setKeyCodeDraft(e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 8))}
                        placeholder="8-char code"
                        aria-label={`Edit pairing code for ${k.name}`}
                        style={{
                          width: '150px',
                          fontFamily: 'var(--font-mono)',
                          fontSize: '13px',
                          letterSpacing: '1.5px',
                          padding: '5px 10px',
                          color: '#38bdf8',
                          fontWeight: 700
                        }}
                        autoFocus
                      />
                      <button
                        type="submit"
                        disabled={keyCodeSaving || !CODE_REGEX.test(keyCodeDraft.trim())}
                        className="btn btn-primary btn-sm"
                      >
                        <Check size={14} weight="bold" />
                        <span>{keyCodeSaving ? 'Saving...' : 'Save'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setEditingKeyId(null); setKeyCodeError(null); }}
                        className="btn btn-secondary btn-sm"
                      >
                        <X size={14} />
                        <span>Cancel</span>
                      </button>
                      {keyCodeError && (
                        <span style={{ fontSize: '11.5px', color: 'var(--danger)' }}>{keyCodeError}</span>
                      )}
                    </form>
                  ) : (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 500 }}>
                          Key Pairing Code (8-char):
                        </span>
                        <code
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: '13px',
                            letterSpacing: isRevealed ? '2px' : '2.5px',
                            color: isRevealed ? '#0369a1' : 'var(--text-primary)',
                            fontWeight: 700,
                            background: 'var(--bg-card)',
                            border: '1px solid var(--border)',
                            padding: '3px 10px',
                            borderRadius: '4px'
                          }}
                        >
                          {pairingCodeValue ? (isRevealed ? pairingCodeValue : '••••••••') : 'Unassigned'}
                        </code>
                        {pairingCodeValue && (
                          <button
                            type="button"
                            onClick={() => setRevealedKeyCodes((prev) => ({ ...prev, [k.id]: !isRevealed }))}
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '4px 8px', height: '28px' }}
                            title={isRevealed ? 'Hide Pairing Code' : 'Show Pairing Code'}
                          >
                            {isRevealed ? <EyeSlash size={14} /> : <Eye size={14} />}
                          </button>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        {pairingCodeValue && (
                          <button
                            type="button"
                            onClick={() => handleCopyKeyPairingCode(k.id, pairingCodeValue)}
                            className="btn btn-secondary btn-sm"
                            style={{ height: '28px', fontSize: '11.5px' }}
                          >
                            {copiedKeyCodeId === k.id ? <Check size={13} weight="bold" /> : <Copy size={13} />}
                            <span>{copiedKeyCodeId === k.id ? 'Copied' : 'Copy Code'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEditingKeyCode(k)}
                          className="btn btn-secondary btn-sm"
                          style={{ height: '28px', fontSize: '11.5px' }}
                          title="Set custom 8-character pairing code for this key"
                        >
                          <PencilSimple size={13} />
                          <span>Change</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRegenerateKeyPairingCode(k)}
                          disabled={regeneratingKeyId === k.id}
                          className="btn btn-secondary btn-sm"
                          style={{ height: '28px', fontSize: '11.5px' }}
                          title="Generate new distinct 8-character pairing code"
                        >
                          <ArrowClockwise size={13} className={regeneratingKeyId === k.id ? 'spin' : ''} />
                          <span>Regenerate</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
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
