import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShieldWarning,
  ShieldCheck,
  Plus,
  X,
  FloppyDisk,
  MagnifyingGlass,
  ArrowClockwise,
  Trash,
  Clock,
  Globe
} from '@phosphor-icons/react';
import { api } from '../services/api';

export function DeviceWebsitesTab({
  deviceId,
  userId = '',
  deviceTitle,
  isAdmin = false,
  attempts = [],
  attemptsLoading = false,
  onRefreshAttempts,
  onDeleteAttempt,
  onDeleteAllAttempts
}) {
  const [blacklist, setBlacklist] = useState([]);
  const [whitelist, setWhitelist] = useState([]);
  const [whitelistOnly, setWhitelistOnly] = useState(false);
  const [rulesLoading, setRulesLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');
  const [blacklistInput, setBlacklistInput] = useState('');
  const [whitelistInput, setWhitelistInput] = useState('');
  const [search, setSearch] = useState('');

  const fetchRules = useCallback(async () => {
    if (!deviceId) return;
    setRulesLoading(true);
    try {
      const res = await api.getBlockedWebsiteRules({ deviceId, userId, isAdmin });
      if (res.success) {
        setBlacklist(Array.isArray(res.blacklist) ? res.blacklist : []);
        setWhitelist(Array.isArray(res.whitelist) ? res.whitelist : []);
        setWhitelistOnly(Boolean(res.whitelistOnly));
      }
    } catch (err) {
      console.error('Failed to load blocked websites rules:', err);
    } finally {
      setRulesLoading(false);
    }
  }, [deviceId, userId, isAdmin]);

  useEffect(() => {
    fetchRules();
  }, [fetchRules]);

  const addDomain = (type) => {
    const raw = type === 'blacklist' ? blacklistInput : whitelistInput;
    const cleaned = raw
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//i, '')
      .split('/')[0]
      .replace(/^www\./, '');
    if (!cleaned) return;
    if (type === 'blacklist') {
      if (!blacklist.includes(cleaned)) setBlacklist((prev) => [...prev, cleaned]);
      setBlacklistInput('');
    } else {
      if (!whitelist.includes(cleaned)) setWhitelist((prev) => [...prev, cleaned]);
      setWhitelistInput('');
    }
  };

  const handleSaveRules = async (nextOverride = null) => {
    setSaving(true);
    setSaveNotice('');
    try {
      const res = await api.updateBlockedWebsiteRules({
        deviceId,
        userId,
        blacklist: nextOverride?.blacklist ?? blacklist,
        whitelist: nextOverride?.whitelist ?? whitelist,
        whitelistOnly: nextOverride?.whitelistOnly ?? whitelistOnly,
        isAdmin
      });
      if (res.success) {
        setBlacklist(res.blacklist || []);
        setWhitelist(res.whitelist || []);
        setWhitelistOnly(Boolean(res.whitelistOnly));
        setSaveNotice('Rules saved cleanly');
        setTimeout(() => setSaveNotice(''), 2500);
      }
    } catch (err) {
      console.error('Failed to save rules:', err);
      setSaveNotice(err.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const filteredAttempts = useMemo(() => {
    if (!search.trim()) return attempts || [];
    const term = search.toLowerCase().trim();
    return (attempts || []).filter((a) =>
      (a.domain && a.domain.toLowerCase().includes(term)) ||
      (a.url && a.url.toLowerCase().includes(term)) ||
      (a.browserPackage && a.browserPackage.toLowerCase().includes(term)) ||
      (a.date && a.date.toLowerCase().includes(term))
    );
  }, [attempts, search]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Rules Configuration Card */}
      <div className="glass-card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ShieldWarning size={22} color="#ef4444" weight="fill" />
            <div>
              <h3 style={{ fontSize: '15.5px', fontWeight: 700, margin: 0 }}>
                Website Blocking Rules — {deviceTitle}
              </h3>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                Served to app via <code>GET /api/v1/websites/blocked?deviceId={deviceId}</code>
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12.5px', fontWeight: 600, padding: '6px 10px', borderRadius: 'var(--radius-sm)', background: whitelistOnly ? 'rgba(245, 158, 11, 0.14)' : 'var(--bg-subtle)', border: '1px solid var(--border-subtle)' }}>
              <input
                type="checkbox"
                checked={whitelistOnly}
                onChange={(e) => setWhitelistOnly(e.target.checked)}
              />
              <span>Whitelist-Only Mode ({whitelistOnly ? 'Strict Allow-Only' : 'Blacklist Mode'})</span>
            </label>

            {saveNotice && (
              <span style={{ fontSize: '12px', fontWeight: 600, color: '#10b981' }}>{saveNotice}</span>
            )}

            <button
              type="button"
              data-testid="save-website-rules-btn"
              onClick={() => handleSaveRules()}
              className="btn btn-primary btn-sm"
              disabled={saving || rulesLoading}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <FloppyDisk size={14} weight="bold" />
              <span>{saving ? 'Saving...' : 'Save Rules'}</span>
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '16px' }}>
          {/* Blacklist Box */}
          <div style={{ padding: '14px', borderRadius: 'var(--radius-md)', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '13px', color: '#ef4444', marginBottom: '10px' }}>
              <ShieldWarning size={15} weight="bold" />
              <span>Blacklist ({blacklist.length})</span>
            </div>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
              <input
                type="text"
                value={blacklistInput}
                onChange={(e) => setBlacklistInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addDomain('blacklist');
                  }
                }}
                placeholder="e.g. tinder.com"
                style={{ flex: 1, fontSize: '12.5px' }}
              />
              <button
                type="button"
                onClick={() => addDomain('blacklist')}
                className="btn btn-secondary btn-sm"
              >
                <Plus size={14} />
                <span>Add</span>
              </button>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {blacklist.length === 0 ? (
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No blocked domains configured.</span>
              ) : (
                blacklist.map((domain) => (
                  <span
                    key={domain}
                    className="badge badge-danger"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', padding: '3px 8px' }}
                  >
                    <span>{domain}</span>
                    <button
                      type="button"
                      onClick={() => setBlacklist((prev) => prev.filter((d) => d !== domain))}
                      style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit', display: 'flex' }}
                    >
                      <X size={12} weight="bold" />
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Whitelist Box */}
          <div style={{ padding: '14px', borderRadius: 'var(--radius-md)', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '13px', color: '#10b981', marginBottom: '10px' }}>
              <ShieldCheck size={15} weight="bold" />
              <span>Whitelist ({whitelist.length})</span>
            </div>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
              <input
                type="text"
                value={whitelistInput}
                onChange={(e) => setWhitelistInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addDomain('whitelist');
                  }
                }}
                placeholder="e.g. wikipedia.org"
                style={{ flex: 1, fontSize: '12.5px' }}
              />
              <button
                type="button"
                onClick={() => addDomain('whitelist')}
                className="btn btn-secondary btn-sm"
              >
                <Plus size={14} />
                <span>Add</span>
              </button>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {whitelist.length === 0 ? (
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No always-allowed domains configured.</span>
              ) : (
                whitelist.map((domain) => (
                  <span
                    key={domain}
                    className="badge badge-emerald"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', padding: '3px 8px' }}
                  >
                    <span>{domain}</span>
                    <button
                      type="button"
                      onClick={() => setWhitelist((prev) => prev.filter((d) => d !== domain))}
                      style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit', display: 'flex' }}
                    >
                      <X size={12} weight="bold" />
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Blocked Attempts Toolbar */}
      <div
        className="glass-card"
        style={{
          padding: '12px 18px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px'
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '380px' }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search blocked attempts by domain, URL, or browser..."
            style={{ width: '100%', paddingLeft: '36px' }}
          />
          <MagnifyingGlass
            size={16}
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)'
            }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={onRefreshAttempts}
            className="btn btn-secondary btn-sm"
            disabled={attemptsLoading}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <ArrowClockwise size={14} className={attemptsLoading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>

          <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
            <b>{filteredAttempts.length}</b> blocked attempts
          </span>

          {onDeleteAllAttempts && filteredAttempts.length > 0 && (
            <button
              type="button"
              onClick={onDeleteAllAttempts}
              className="btn btn-danger btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
            >
              <Trash size={14} weight="bold" />
              <span>Delete All</span>
            </button>
          )}
        </div>
      </div>

      {/* Blocked Attempts List */}
      {attemptsLoading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
          Loading blocked website attempts...
        </div>
      ) : filteredAttempts.length === 0 ? (
        <div className="empty-box" style={{ padding: '36px 24px' }}>
          <div className="empty-icon" style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444' }}>
            <Globe size={26} />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: '14.5px' }}>
              No blocked website attempts logged for this device
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '12.5px', marginTop: '4px' }}>
              Blocked navigation attempts reported via <code>POST /api/v1/websites/blocked-attempt</code> appear here.
            </p>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {filteredAttempts.map((item) => (
            <div
              key={item.id}
              className="glass-card"
              data-testid="blocked-attempt-card"
              style={{
                padding: '14px 18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
                borderLeft: '4px solid #ef4444'
              }}
            >
              <div style={{ flex: 1, minWidth: '250px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 700, fontSize: '14px', color: '#ef4444' }}>
                    {item.domain}
                  </span>
                  {item.browserPackage && (
                    <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', background: 'var(--bg-subtle)', padding: '2px 7px', borderRadius: '4px', color: 'var(--accent)' }}>
                      {item.browserPackage}
                    </span>
                  )}
                </div>
                <div style={{ marginTop: '4px', fontSize: '12.5px', color: 'var(--text-secondary)', wordBreak: 'break-all' }}>
                  {item.url}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: 'var(--text-muted)' }}>
                  <Clock size={13} />
                  <span>{item.date || new Date(item.timestamp).toLocaleString()}</span>
                </span>
                {onDeleteAttempt && (
                  <button
                    type="button"
                    onClick={() => onDeleteAttempt(item)}
                    className="btn btn-ghost btn-sm"
                    style={{ color: 'var(--danger)', padding: '5px 8px' }}
                    title="Delete attempt record"
                  >
                    <Trash size={15} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
