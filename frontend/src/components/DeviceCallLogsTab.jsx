import React, { useState, useMemo } from 'react';
import {
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneX,
  PhoneDisconnect,
  Voicemail,
  MagnifyingGlass,
  Copy,
  Check,
  Trash,
  ArrowClockwise,
  Clock,
  Timer
} from '@phosphor-icons/react';
import { copyToClipboard } from '../services/api';

const CALL_TYPE_META = {
  incoming: { label: 'Incoming', color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)', Icon: PhoneIncoming },
  outgoing: { label: 'Outgoing', color: '#2563eb', bg: 'rgba(37, 99, 235, 0.12)', Icon: PhoneOutgoing },
  missed: { label: 'Missed', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.12)', Icon: PhoneX },
  rejected: { label: 'Rejected', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.12)', Icon: PhoneDisconnect },
  blocked: { label: 'Blocked', color: '#64748b', bg: 'rgba(100, 116, 139, 0.15)', Icon: PhoneDisconnect },
  voicemail: { label: 'Voicemail', color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.12)', Icon: Voicemail }
};

export function DeviceCallLogsTab({
  deviceId,
  deviceTitle,
  callLogs = [],
  loading = false,
  onRefresh,
  onDelete,
  onDeleteAll
}) {
  const [search, setSearch] = useState('');
  const [callTypeFilter, setCallTypeFilter] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const filteredLogs = useMemo(() => {
    return (callLogs || []).filter((log) => {
      if (callTypeFilter && log.callType !== callTypeFilter) {
        return false;
      }
      if (search.trim()) {
        const term = search.toLowerCase().trim();
        const matchesPhone = log.phoneNumber && log.phoneNumber.toLowerCase().includes(term);
        const matchesName = log.contactName && log.contactName.toLowerCase().includes(term);
        const matchesType = log.callType && log.callType.toLowerCase().includes(term);
        if (!matchesPhone && !matchesName && !matchesType) {
          return false;
        }
      }
      return true;
    });
  }, [callLogs, search, callTypeFilter]);

  const handleCopy = async (text, id) => {
    if (!text) return;
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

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
        <div style={{ position: 'relative', flex: 1, maxWidth: '380px' }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search call logs by phone number or caller name..."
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
          {/* Call Type Segmented Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Call Type:</span>
            <div style={{ display: 'flex', gap: '3px', background: 'var(--bg-subtle)', padding: '3px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
              {[
                { id: '', label: 'All' },
                { id: 'incoming', label: 'Incoming' },
                { id: 'outgoing', label: 'Outgoing' },
                { id: 'missed', label: 'Missed' },
                { id: 'rejected', label: 'Rejected' }
              ].map((opt) => {
                const isSelected = callTypeFilter === opt.id;
                return (
                  <button
                    key={opt.id || 'all'}
                    type="button"
                    onClick={() => setCallTypeFilter(opt.id)}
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
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {(search || callTypeFilter) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCallTypeFilter('');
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
            <b>{filteredLogs.length}</b> calls
          </span>

          {onDeleteAll && filteredLogs.length > 0 && (
            <button
              type="button"
              onClick={() => onDeleteAll({ callType: callTypeFilter, count: filteredLogs.length })}
              className="btn btn-danger btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
              title="Delete all call logs in this tab"
            >
              <Trash size={14} weight="bold" />
              <span>Delete All</span>
            </button>
          )}
        </div>
      </div>

      {/* Call Logs List or Empty State */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '50px', color: 'var(--text-muted)' }}>
          Loading call logs for {deviceTitle}...
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="empty-box" style={{ padding: '40px 24px' }}>
          <div className="empty-icon" style={{ background: 'rgba(37, 99, 235, 0.1)', color: 'var(--accent)' }}>
            <PhoneCall size={28} />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: '15px' }}>
              {search || callTypeFilter ? 'No matching call logs found' : 'No call logs synced yet for this device'}
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '12.5px', maxWidth: '500px', marginTop: '6px', lineHeight: 1.5 }}>
              Your client app can send single or bulk call log records for this device via the <code>/api/v1/call-logs</code> API.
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
              maxWidth: '580px',
              width: '100%',
              textAlign: 'left',
              overflowX: 'auto',
              color: 'var(--text-secondary)'
            }}
          >
            <code>
{`curl -X POST http://localhost:5000/api/v1/call-logs \\
  -H "X-API-Key: YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "deviceId": "${deviceId}",
    "collectedAt": ${Date.now()},
    "callLogs": [
      { "phoneNumber": "+919876543210", "contactName": "Alex Support", "callType": "incoming", "durationSeconds": 142, "timestamp": ${Date.now()} }
    ]
  }'`}
            </code>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {filteredLogs.map((log) => {
            const meta = CALL_TYPE_META[log.callType] || CALL_TYPE_META.incoming;
            const CallIcon = meta.Icon;
            return (
              <div
                key={log.id}
                className="glass-card"
                data-testid="call-log-card"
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
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: '220px' }}>
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: 'var(--radius-sm)',
                      background: meta.bg,
                      color: meta.color,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    <CallIcon size={18} weight="bold" />
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>
                        {log.contactName || 'Unknown Caller'}
                      </span>
                      <span
                        style={{
                          fontSize: '10.5px',
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: '4px',
                          background: meta.bg,
                          color: meta.color,
                          textTransform: 'uppercase'
                        }}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                      {log.phoneNumber}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '4px', background: 'var(--bg-subtle)', padding: '3px 8px', borderRadius: '6px' }}>
                    <Timer size={13} />
                    <span>{log.durationFormatted || `${log.durationSeconds || 0}s`}</span>
                  </span>

                  <span style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Clock size={13} />
                    <span>{log.date || new Date(log.timestamp || log.calledAt || log.createdAt).toLocaleString()}</span>
                  </span>

                  {log.simSlot && (
                    <span style={{ fontSize: '11px', color: 'var(--text-dim)', background: 'var(--bg-subtle)', padding: '2px 6px', borderRadius: '4px' }}>
                      SIM {log.simSlot}
                    </span>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <button
                      type="button"
                      onClick={() => handleCopy(log.phoneNumber, log.id)}
                      className="btn btn-ghost btn-sm"
                      style={{ padding: '4px 8px', fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      title="Copy phone number"
                    >
                      {copiedId === log.id ? <Check size={13} color="#10b981" /> : <Copy size={13} />}
                      <span>{copiedId === log.id ? 'Copied' : 'Copy'}</span>
                    </button>

                    {onDelete && (
                      <button
                        type="button"
                        onClick={() => onDelete(log)}
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '4px 8px', color: 'var(--danger)' }}
                        title="Delete call log"
                      >
                        <Trash size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
