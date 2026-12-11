import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Prohibit,
  Plus,
  X,
  FloppyDisk,
  MagnifyingGlass,
  ArrowClockwise,
  Trash,
  Clock,
  AppWindow
} from '@phosphor-icons/react';
import { api } from '../services/api';

export function DeviceBlockedAppsTab({
  deviceId,
  userId = '',
  deviceTitle,
  isAdmin = false,
  installedApps = [],
  attempts = [],
  attemptsLoading = false,
  onRefreshAttempts,
  onDeleteAttempt,
  onDeleteAllAttempts
}) {
  const [blockedApps, setBlockedApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');
  const [packageInput, setPackageInput] = useState('');
  const [selectedInstalledPkg, setSelectedInstalledPkg] = useState('');
  const [search, setSearch] = useState('');

  const fetchBlockedApps = useCallback(async () => {
    if (!deviceId) return;
    setLoading(true);
    try {
      const res = await api.getBlockedApps({ deviceId, userId, isAdmin });
      if (res.success) {
        setBlockedApps(Array.isArray(res.blockedApps) ? res.blockedApps : []);
      }
    } catch (err) {
      console.error('Failed to load blocked apps:', err);
    } finally {
      setLoading(false);
    }
  }, [deviceId, userId, isAdmin]);

  useEffect(() => {
    fetchBlockedApps();
  }, [fetchBlockedApps]);

  const addPackage = (pkgRaw) => {
    const pkg = String(pkgRaw || '').trim();
    if (!pkg) return;
    if (!blockedApps.includes(pkg)) {
      setBlockedApps((prev) => [...prev, pkg]);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveNotice('');
    try {
      const res = await api.updateBlockedApps({
        deviceId,
        userId,
        blockedApps,
        isAdmin
      });
      if (res.success) {
        setBlockedApps(res.blockedApps || []);
        setSaveNotice('Blocked apps saved');
        setTimeout(() => setSaveNotice(''), 2500);
      }
    } catch (err) {
      console.error('Failed to save blocked apps:', err);
      setSaveNotice(err.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const installedNameByPkg = useMemo(() => {
    const map = new Map();
    for (const app of installedApps || []) {
      if (app.packageName) {
        map.set(app.packageName, app.appName || app.packageName);
      }
    }
    return map;
  }, [installedApps]);

  const unblockedInstalled = useMemo(() => {
    const blockedSet = new Set(blockedApps);
    return (installedApps || []).filter((a) => a.packageName && !blockedSet.has(a.packageName));
  }, [installedApps, blockedApps]);

  const filteredAttempts = useMemo(() => {
    if (!search.trim()) return attempts || [];
    const term = search.toLowerCase().trim();
    return (attempts || []).filter((a) =>
      (a.packageName && a.packageName.toLowerCase().includes(term)) ||
      (a.appName && a.appName.toLowerCase().includes(term)) ||
      (a.date && a.date.toLowerCase().includes(term))
    );
  }, [attempts, search]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Blocked Apps Configuration Card */}
      <div className="glass-card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Prohibit size={22} color="#ef4444" weight="fill" />
            <div>
              <h3 style={{ fontSize: '15.5px', fontWeight: 700, margin: 0 }}>
                Blocked Applications — {deviceTitle}
              </h3>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                App polls <code>GET /api/v1/apps/blocked?deviceId={deviceId}</code> every 60s.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {saveNotice && (
              <span style={{ fontSize: '12px', fontWeight: 600, color: '#10b981' }}>{saveNotice}</span>
            )}
            <button
              type="button"
              data-testid="save-blocked-apps-btn"
              onClick={handleSave}
              className="btn btn-primary btn-sm"
              disabled={saving || loading}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <FloppyDisk size={14} weight="bold" />
              <span>{saving ? 'Saving...' : 'Save Blocked Apps'}</span>
            </button>
          </div>
        </div>

        {/* Inputs: Manual Package + Pick from Synced Apps */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
            gap: '12px',
            alignItems: 'center',
            width: '100%',
            minWidth: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, width: '100%' }}>
            <input
              type="text"
              value={packageInput}
              onChange={(e) => setPackageInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addPackage(packageInput);
                  setPackageInput('');
                }
              }}
              placeholder="e.g. com.instagram.android"
              style={{
                flex: '1 1 0%',
                minWidth: 0,
                width: '100%',
                height: '38px',
                padding: '0 12px',
                fontSize: '12.5px',
                fontFamily: 'var(--font-mono)',
                boxSizing: 'border-box'
              }}
            />
            <button
              type="button"
              onClick={() => {
                addPackage(packageInput);
                setPackageInput('');
              }}
              className="btn btn-secondary btn-sm"
              style={{ height: '38px', flexShrink: 0, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <Plus size={14} />
              <span>Add</span>
            </button>
          </div>

          {unblockedInstalled.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, width: '100%' }}>
              <select
                value={selectedInstalledPkg}
                onChange={(e) => setSelectedInstalledPkg(e.target.value)}
                style={{
                  flex: '1 1 0%',
                  minWidth: 0,
                  width: '100%',
                  maxWidth: '100%',
                  height: '38px',
                  padding: '0 12px',
                  fontSize: '12.5px',
                  boxSizing: 'border-box',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                <option value="">Select from synced apps ({unblockedInstalled.length})...</option>
                {unblockedInstalled.map((app) => (
                  <option key={app.packageName} value={app.packageName}>
                    {app.appName ? `${app.appName} (${app.packageName})` : app.packageName}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!selectedInstalledPkg}
                onClick={() => {
                  addPackage(selectedInstalledPkg);
                  setSelectedInstalledPkg('');
                }}
                className="btn btn-secondary btn-sm"
                style={{ height: '38px', flexShrink: 0, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <Plus size={14} />
                <span>Block App</span>
              </button>
            </div>
          )}
        </div>

        {/* Active Blocked Packages Chips */}
        <div style={{ padding: '12px', borderRadius: 'var(--radius-md)', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {blockedApps.length === 0 ? (
            <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
              No applications are currently blocked for this device.
            </span>
          ) : (
            blockedApps.map((pkg) => {
              const appLabel = installedNameByPkg.get(pkg);
              return (
                <span
                  key={pkg}
                  data-testid="blocked-app-chip"
                  className="badge badge-danger"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', padding: '4px 10px', fontFamily: 'var(--font-mono)' }}
                >
                  <span>{appLabel && appLabel !== pkg ? `${appLabel} (${pkg})` : pkg}</span>
                  <button
                    type="button"
                    onClick={() => setBlockedApps((prev) => prev.filter((p) => p !== pkg))}
                    style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit', display: 'flex' }}
                    title={`Unblock ${pkg}`}
                  >
                    <X size={13} weight="bold" />
                  </button>
                </span>
              );
            })
          )}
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
            placeholder="Search by app name or package..."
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

      {/* Blocked App Attempts List */}
      {attemptsLoading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
          Loading blocked application attempts...
        </div>
      ) : filteredAttempts.length === 0 ? (
        <div className="empty-box" style={{ padding: '36px 24px' }}>
          <div className="empty-icon" style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444' }}>
            <AppWindow size={26} />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: '14.5px' }}>
              No blocked app launch attempts recorded
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '12.5px', marginTop: '4px' }}>
              Attempts to open blocked applications reported via <code>POST /api/v1/apps/blocked-attempt</code> appear here.
            </p>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {filteredAttempts.map((item) => (
            <div
              key={item.id}
              className="glass-card"
              data-testid="blocked-app-attempt-card"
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
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>
                  {item.appName || item.packageName}
                </span>
                <span style={{ fontSize: '11.5px', fontFamily: 'var(--font-mono)', background: 'var(--bg-subtle)', padding: '2px 7px', borderRadius: '4px', color: '#ef4444', fontWeight: 600 }}>
                  {item.packageName}
                </span>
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
                    title="Delete attempt"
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
