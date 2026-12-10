import React, { useState, useMemo } from 'react';
import {
  ClockCounterClockwise,
  MagnifyingGlass,
  Trash,
  ArrowClockwise,
  Clock,
  Package,
  PlayCircle,
  StopCircle,
  Pulse,
  AppWindow
} from '@phosphor-icons/react';

function getEventMeta(eventType = '') {
  const type = String(eventType).trim().toUpperCase();
  if (type === 'APP_OPENED' || type === 'MOVE_TO_FOREGROUND' || type === 'ACTIVITY_RESUMED') {
    return {
      label: type,
      color: '#10b981',
      bg: 'rgba(16, 185, 129, 0.12)',
      Icon: PlayCircle
    };
  }
  if (type === 'APP_CLOSED' || type === 'MOVE_TO_BACKGROUND' || type === 'ACTIVITY_PAUSED') {
    return {
      label: type,
      color: '#f59e0b',
      bg: 'rgba(245, 158, 11, 0.12)',
      Icon: StopCircle
    };
  }
  return {
    label: type || 'EVENT',
    color: '#2563eb',
    bg: 'rgba(37, 99, 235, 0.12)',
    Icon: Pulse
  };
}

export function DeviceTimelineTab({
  deviceId,
  deviceTitle,
  events = [],
  loading = false,
  onRefresh,
  onDelete,
  onDeleteAll
}) {
  const [search, setSearch] = useState('');
  const [eventTypeFilter, setEventTypeFilter] = useState('');
  const [packageFilter, setPackageFilter] = useState('');

  const uniquePackages = useMemo(() => {
    const map = new Map();
    for (const ev of events || []) {
      if (ev.packageName) {
        const label = ev.appName ? `${ev.appName} (${ev.packageName})` : ev.packageName;
        if (!map.has(ev.packageName)) map.set(ev.packageName, label);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [events]);

  const uniqueEventTypes = useMemo(() => {
    const set = new Set((events || []).map((e) => e.eventType).filter(Boolean));
    return Array.from(set);
  }, [events]);

  const filteredEvents = useMemo(() => {
    return (events || []).filter((ev) => {
      if (eventTypeFilter && ev.eventType !== eventTypeFilter) {
        return false;
      }
      if (packageFilter && ev.packageName !== packageFilter) {
        return false;
      }
      if (search.trim()) {
        const term = search.toLowerCase().trim();
        const matchesApp = ev.appName && ev.appName.toLowerCase().includes(term);
        const matchesPkg = ev.packageName && ev.packageName.toLowerCase().includes(term);
        const matchesClass = ev.className && ev.className.toLowerCase().includes(term);
        const matchesType = ev.eventType && ev.eventType.toLowerCase().includes(term);
        const matchesDate = ev.date && ev.date.toLowerCase().includes(term);
        if (!matchesApp && !matchesPkg && !matchesClass && !matchesType && !matchesDate) {
          return false;
        }
      }
      return true;
    });
  }, [events, search, eventTypeFilter, packageFilter]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Filter & Search Bar */}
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
        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '360px' }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search timeline by app, package, activity class, or date..."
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
          {uniquePackages.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Package size={15} color="var(--accent)" weight="bold" />
              <select
                value={packageFilter}
                onChange={(e) => setPackageFilter(e.target.value)}
                style={{ fontSize: '12px', padding: '5px 10px', minWidth: '150px', maxWidth: '230px' }}
              >
                <option value="">All Apps ({uniquePackages.length})</option>
                {uniquePackages.map(([pkg, label]) => (
                  <option key={pkg} value={pkg}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Event Type Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Event:</span>
            <div style={{ display: 'flex', gap: '3px', background: 'var(--bg-subtle)', padding: '3px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setEventTypeFilter('')}
                className="btn btn-ghost btn-sm"
                style={{
                  padding: '4px 10px',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  borderRadius: '4px',
                  background: eventTypeFilter === '' ? 'var(--bg-card)' : 'transparent',
                  color: eventTypeFilter === '' ? 'var(--accent)' : 'var(--text-muted)',
                  boxShadow: eventTypeFilter === '' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none'
                }}
              >
                All
              </button>
              {(uniqueEventTypes.length > 0 ? uniqueEventTypes : ['APP_OPENED', 'APP_CLOSED']).map((evType) => {
                const isSelected = eventTypeFilter === evType;
                return (
                  <button
                    key={evType}
                    type="button"
                    onClick={() => setEventTypeFilter(evType)}
                    className="btn btn-ghost btn-sm"
                    style={{
                      padding: '4px 10px',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      borderRadius: '4px',
                      background: isSelected ? 'var(--bg-card)' : 'transparent',
                      color: isSelected ? 'var(--accent)' : 'var(--text-muted)',
                      boxShadow: isSelected ? '0 1px 3px rgba(0,0,0,0.08)' : 'none'
                    }}
                  >
                    {evType}
                  </button>
                );
              })}
            </div>
          </div>

          {(search || eventTypeFilter || packageFilter) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setEventTypeFilter('');
                setPackageFilter('');
              }}
              className="btn-ghost"
              style={{ fontSize: '11px', color: 'var(--danger)', cursor: 'pointer' }}
            >
              Clear Filter
            </button>
          )}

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
            <b>{filteredEvents.length}</b> events
          </span>

          {onDeleteAll && filteredEvents.length > 0 && (
            <button
              type="button"
              onClick={() => onDeleteAll({ eventType: eventTypeFilter, packageName: packageFilter, count: filteredEvents.length })}
              className="btn btn-danger btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
              title="Delete all timeline events in this tab"
            >
              <Trash size={14} weight="bold" />
              <span>Delete All</span>
            </button>
          )}
        </div>
      </div>

      {/* Timeline Event List or Empty State */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '50px', color: 'var(--text-muted)' }}>
          Loading activity timeline for {deviceTitle}...
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="empty-box" style={{ padding: '40px 24px' }}>
          <div className="empty-icon" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981' }}>
            <ClockCounterClockwise size={28} />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: '15px' }}>
              {search || eventTypeFilter || packageFilter ? 'No matching activity timeline events found' : 'No activity timeline events recorded yet for this device'}
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '12.5px', maxWidth: '520px', marginTop: '6px', lineHeight: 1.5 }}>
              Your mobile client can stream app launch &amp; background timeline events via the <code>POST /api/v1/timeline</code> API.
            </p>
          </div>

          <div
            style={{
              marginTop: '12px',
              padding: '12px 16px',
              background: 'var(--bg-subtle)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)',
              fontFamily: 'var(--font-mono)',
              fontSize: '11.5px',
              maxWidth: '620px',
              width: '100%',
              textAlign: 'left',
              overflowX: 'auto',
              color: 'var(--text-secondary)'
            }}
          >
            <code>
{`curl -X POST http://localhost:5000/api/v1/timeline \\
  -H "X-API-Key: YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "deviceId": "${deviceId}",
    "collectedAt": ${Date.now()},
    "count": 1,
    "events": [
      {
        "packageName": "com.whatsapp",
        "appName": "WhatsApp",
        "className": "com.whatsapp.HomeActivity",
        "eventType": "APP_OPENED",
        "timestamp": ${Date.now()},
        "date": "2026-12-10 15:23:20"
      }
    ]
  }'`}
            </code>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {filteredEvents.map((ev) => {
            const meta = getEventMeta(ev.eventType);
            const EvIcon = meta.Icon;
            return (
              <div
                key={ev.id}
                className="glass-card"
                data-testid="timeline-event-card"
                data-event-type={ev.eventType}
                style={{
                  padding: '14px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px',
                  borderLeft: `4px solid ${meta.color}`
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: '260px', flex: 1 }}>
                  <div
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: 'var(--radius-sm)',
                      background: meta.bg,
                      color: meta.color,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    <EvIcon size={20} weight="fill" />
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>
                        {ev.appName || ev.packageName}
                      </span>

                      <span
                        style={{
                          fontSize: '10.5px',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '10px',
                          background: meta.bg,
                          color: meta.color,
                          letterSpacing: '0.03em'
                        }}
                      >
                        {ev.eventType}
                      </span>

                      <span
                        style={{
                          fontSize: '11px',
                          fontFamily: 'var(--font-mono)',
                          padding: '2px 7px',
                          borderRadius: '4px',
                          background: 'var(--bg-subtle)',
                          color: 'var(--accent)',
                          fontWeight: 600
                        }}
                      >
                        {ev.packageName}
                      </span>
                    </div>

                    {ev.className && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px',
                          marginTop: '4px',
                          fontSize: '11.5px',
                          fontFamily: 'var(--font-mono)',
                          color: 'var(--text-muted)',
                          wordBreak: 'break-all'
                        }}
                      >
                        <AppWindow size={13} />
                        <span>{ev.className}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '12px',
                        fontWeight: 600,
                        color: 'var(--text-secondary)'
                      }}
                    >
                      <Clock size={13} />
                      <span>{ev.date || new Date(ev.timestamp).toLocaleString()}</span>
                    </span>
                    <span style={{ fontSize: '10.5px', fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>
                      ts: {ev.timestamp}
                    </span>
                  </div>

                  {onDelete && (
                    <button
                      type="button"
                      onClick={() => onDelete(ev)}
                      className="btn btn-ghost btn-sm"
                      style={{ color: 'var(--danger)', padding: '5px 8px' }}
                      title="Delete timeline event"
                    >
                      <Trash size={15} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
