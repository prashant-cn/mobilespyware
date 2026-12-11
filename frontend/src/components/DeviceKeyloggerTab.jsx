import React, { useState, useMemo } from 'react';
import {
  Keyboard,
  MagnifyingGlass,
  ArrowClockwise,
  Trash,
  Clock,
  LockKey,
  AppWindow,
  ListBullets,
  SquaresFour
} from '@phosphor-icons/react';

export function DeviceKeyloggerTab({
  deviceId,
  deviceTitle,
  entries = [],
  loading = false,
  onRefresh,
  onDelete,
  onDeleteAll
}) {
  const [search, setSearch] = useState('');
  const [packageFilter, setPackageFilter] = useState('');
  const [viewMode, setViewMode] = useState('grouped'); // 'grouped' | 'timeline'

  const appOptions = useMemo(() => {
    const map = new Map();
    for (const e of entries || []) {
      if (e.packageName && !map.has(e.packageName)) {
        map.set(e.packageName, e.appName || e.packageName);
      }
    }
    return Array.from(map.entries()).map(([pkg, name]) => ({ pkg, name }));
  }, [entries]);

  const filteredEntries = useMemo(() => {
    return (entries || []).filter((entry) => {
      if (packageFilter && entry.packageName !== packageFilter) return false;
      if (search.trim()) {
        const term = search.toLowerCase().trim();
        const hit =
          (entry.text && entry.text.toLowerCase().includes(term)) ||
          (entry.appName && entry.appName.toLowerCase().includes(term)) ||
          (entry.packageName && entry.packageName.toLowerCase().includes(term)) ||
          (entry.fieldHint && entry.fieldHint.toLowerCase().includes(term)) ||
          (entry.date && entry.date.toLowerCase().includes(term));
        if (!hit) return false;
      }
      return true;
    });
  }, [entries, search, packageFilter]);

  // Group timeline entries cleanly by app (preserving newest-first activity order)
  const groupedByApp = useMemo(() => {
    const groupsMap = new Map();
    for (const entry of filteredEntries) {
      const key = entry.packageName || '__unknown__';
      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          packageName: key,
          appName: entry.appName || key,
          latestTimestamp: entry.timestamp || 0,
          items: []
        });
      }
      groupsMap.get(key).items.push(entry);
    }
    return Array.from(groupsMap.values());
  }, [filteredEntries]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Filter & Toolbar */}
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: '1 1 320px', minWidth: 0 }}>
          <div style={{ position: 'relative', flex: '1 1 200px', minWidth: 0, maxWidth: '340px' }}>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search typed text, app, or hint..."
              style={{ width: '100%', paddingLeft: '34px', height: '36px', boxSizing: 'border-box' }}
            />
            <MagnifyingGlass
              size={15}
              style={{
                position: 'absolute',
                left: '11px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)'
              }}
            />
          </div>

          {appOptions.length > 0 && (
            <select
              value={packageFilter}
              onChange={(e) => setPackageFilter(e.target.value)}
              style={{ maxWidth: '220px', minWidth: '140px', height: '36px', fontSize: '12.5px', padding: '0 10px' }}
            >
              <option value="">All Apps ({appOptions.length})</option>
              {appOptions.map((opt) => (
                <option key={opt.pkg} value={opt.pkg}>
                  {opt.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {/* Grouped vs Chronological Toggle */}
          <div style={{ display: 'flex', gap: '3px', background: 'var(--bg-subtle)', padding: '3px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <button
              type="button"
              onClick={() => setViewMode('grouped')}
              className="btn btn-ghost btn-sm"
              style={{
                padding: '4px 10px',
                fontSize: '11.5px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                borderRadius: '4px',
                background: viewMode === 'grouped' ? 'var(--bg-card)' : 'transparent',
                color: viewMode === 'grouped' ? 'var(--accent)' : 'var(--text-muted)'
              }}
            >
              <SquaresFour size={13} weight="bold" />
              <span>Grouped by App</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className="btn btn-ghost btn-sm"
              style={{
                padding: '4px 10px',
                fontSize: '11.5px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                borderRadius: '4px',
                background: viewMode === 'timeline' ? 'var(--bg-card)' : 'transparent',
                color: viewMode === 'timeline' ? 'var(--accent)' : 'var(--text-muted)'
              }}
            >
              <ListBullets size={13} weight="bold" />
              <span>Timeline</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            className="btn btn-secondary btn-sm"
            disabled={loading}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <ArrowClockwise size={14} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>

          <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
            <b>{filteredEntries.length}</b> entries
          </span>

          {onDeleteAll && filteredEntries.length > 0 && (
            <button
              type="button"
              onClick={onDeleteAll}
              className="btn btn-danger btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
            >
              <Trash size={14} weight="bold" />
              <span>Delete All</span>
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '50px', color: 'var(--text-muted)' }}>
          Loading typing activity for {deviceTitle}...
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="empty-box" style={{ padding: '40px 24px' }}>
          <div className="empty-icon" style={{ background: 'rgba(99, 102, 241, 0.1)', color: '#6366f1' }}>
            <Keyboard size={28} />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: '15px' }}>
              No keylogger entries recorded yet
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '12.5px', maxWidth: '520px', marginTop: '6px', lineHeight: 1.5 }}>
              Typed text batches sent to <code>POST /api/v1/keylogger/batch</code> for <code>{deviceId}</code> appear here grouped by application.
            </p>
          </div>
        </div>
      ) : viewMode === 'grouped' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {groupedByApp.map((group) => (
            <div
              key={group.packageName}
              className="glass-card"
              data-testid="keylogger-app-group"
              style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '10px' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: 'var(--radius-sm)', background: 'rgba(99, 102, 241, 0.12)', color: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <AppWindow size={17} weight="bold" />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '14.5px', color: 'var(--text-primary)' }}>
                      {group.appName}
                    </div>
                    <div style={{ fontSize: '11.5px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                      {group.packageName}
                    </div>
                  </div>
                </div>
                <span className="badge badge-indigo" style={{ fontSize: '11px', fontWeight: 700 }}>
                  {group.items.length} {group.items.length === 1 ? 'entry' : 'entries'}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {group.items.map((item) => (
                  <div
                    key={item.id}
                    data-testid="keylogger-entry-row"
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-subtle)',
                      borderLeft: item.isPassword ? '3px solid #f59e0b' : '3px solid #6366f1',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: '12px'
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        {item.fieldHint && (
                          <span className="badge badge-dim" style={{ fontSize: '10.5px', padding: '1px 7px' }}>
                            {item.fieldHint}
                          </span>
                        )}
                        {item.isPassword && (
                          <span className="badge badge-amber" style={{ fontSize: '10.5px', padding: '1px 7px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <LockKey size={11} weight="bold" />
                            <span>Password</span>
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '13.5px', color: 'var(--text-primary)', fontFamily: item.isPassword ? 'var(--font-mono)' : 'inherit', wordBreak: 'break-word' }}>
                        {item.text}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                      <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}>
                        <Clock size={12} />
                        <span>{item.date || new Date(item.timestamp || item.createdAt).toLocaleString()}</span>
                      </span>
                      {onDelete && (
                        <button
                          type="button"
                          onClick={() => onDelete(item)}
                          className="btn-icon-danger"
                          style={{ padding: '4px' }}
                          title="Delete entry"
                        >
                          <Trash size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {filteredEntries.map((item) => (
            <div
              key={item.id}
              className="glass-card"
              data-testid="keylogger-entry-row"
              style={{
                padding: '12px 16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px',
                borderLeft: item.isPassword ? '4px solid #f59e0b' : '4px solid #6366f1'
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '220px', flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 700, fontSize: '13px', color: 'var(--text-primary)' }}>
                    {item.appName || item.packageName}
                  </span>
                  <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                    {item.packageName}
                  </span>
                  {item.fieldHint && (
                    <span className="badge badge-dim" style={{ fontSize: '10.5px', padding: '1px 7px' }}>
                      {item.fieldHint}
                    </span>
                  )}
                  {item.isPassword && (
                    <span className="badge badge-amber" style={{ fontSize: '10.5px', padding: '1px 7px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <LockKey size={11} weight="bold" />
                      <span>Password</span>
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '13.5px', color: 'var(--text-primary)', wordBreak: 'break-word' }}>
                  {item.text}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <Clock size={12} />
                  <span>{item.date || new Date(item.timestamp || item.createdAt).toLocaleString()}</span>
                </span>
                {onDelete && (
                  <button
                    type="button"
                    onClick={() => onDelete(item)}
                    className="btn-icon-danger"
                    style={{ padding: '4px' }}
                    title="Delete entry"
                  >
                    <Trash size={14} />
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
