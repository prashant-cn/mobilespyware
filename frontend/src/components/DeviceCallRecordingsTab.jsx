import React, { useState, useMemo } from 'react';
import {
  PhoneCall,
  Waveform,
  Clock,
  DownloadSimple,
  Trash,
  ArrowClockwise,
  MagnifyingGlass,
  DeviceMobile
} from '@phosphor-icons/react';
import { getMediaUrl } from '../services/api';

function formatDuration(ms) {
  const totalSec = Math.max(0, Math.round((Number(ms) || 0) / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return mins > 0 ? `${mins}m ${String(secs).padStart(2, '0')}s` : `${secs}s`;
}

export function DeviceCallRecordingsTab({
  deviceTitle,
  isAdmin = false,
  recordings = [],
  loading = false,
  onRefresh,
  onDelete,
  onDeleteAll
}) {
  const [callTypeFilter, setCallTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const filteredRecordings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (recordings || []).filter((r) => {
      if (callTypeFilter !== 'ALL' && (r.callType || '').toUpperCase() !== callTypeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (r.phoneNumberOrUser || '').toLowerCase().includes(q) ||
        (r.appPackage || '').toLowerCase().includes(q) ||
        (r.recordingId || '').toLowerCase().includes(q) ||
        (r.callType || '').toLowerCase().includes(q)
      );
    });
  }, [recordings, callTypeFilter, search]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Filter & Controls Toolbar */}
      <div
        className="glass-card"
        style={{
          padding: '12px 16px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1 }}>
          <div style={{ position: 'relative', minWidth: '220px', flex: '1 1 240px', maxWidth: '380px' }}>
            <MagnifyingGlass
              size={15}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search phone number, VoIP user, or app..."
              style={{ width: '100%', paddingLeft: '32px', fontSize: '12.5px' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '4px', background: 'var(--bg-subtle)', padding: '3px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            {['ALL', 'CELLULAR', 'VOIP'].map((ct) => (
              <button
                key={ct}
                type="button"
                onClick={() => setCallTypeFilter(ct)}
                className="btn btn-ghost btn-sm"
                style={{
                  padding: '4px 10px',
                  fontSize: '11.5px',
                  height: '26px',
                  fontWeight: callTypeFilter === ct ? 700 : 500,
                  background: callTypeFilter === ct ? 'var(--bg-card)' : 'transparent',
                  color: callTypeFilter === ct ? 'var(--accent)' : 'var(--text-muted)'
                }}
              >
                {ct === 'ALL' ? 'All' : ct === 'CELLULAR' ? 'Cellular' : 'VoIP'}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="btn btn-secondary btn-sm"
            style={{ fontSize: '12px' }}
          >
            <ArrowClockwise size={14} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>

          {isAdmin && typeof onDeleteAll === 'function' && recordings.length > 0 && (
            <button
              type="button"
              data-testid="admin-delete-all-tab-btn"
              onClick={onDeleteAll}
              className="btn btn-danger btn-sm"
              style={{ fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <Trash size={14} weight="bold" />
              <span>Delete All ({recordings.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Recordings List */}
      {loading && recordings.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '50px', color: 'var(--text-muted)' }}>
          Loading call recordings for {deviceTitle}...
        </div>
      ) : filteredRecordings.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '60px 24px',
            background: 'var(--bg-subtle)',
            borderRadius: 'var(--radius-md)',
            border: '1px dashed var(--border-subtle)'
          }}
        >
          <PhoneCall size={36} color="var(--text-dim)" style={{ marginBottom: '10px' }} />
          <div style={{ fontWeight: 600, fontSize: '15px', color: 'var(--text-secondary)' }}>
            No call recordings found
          </div>
          <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginTop: '4px' }}>
            Companion app uploads Cellular &amp; VoIP call recordings automatically to <code>POST /api/v1/call-recording/upload</code> when a call ends.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {filteredRecordings.map((rec) => {
            const mediaSrc = getMediaUrl(rec.url);
            const isVoip = (rec.callType || '').toUpperCase() === 'VOIP';
            return (
              <div
                key={rec.id}
                data-testid="call-recording-card"
                className="glass-card"
                style={{
                  padding: '14px 18px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <div
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: 'var(--radius-sm)',
                        background: isVoip ? 'rgba(139, 92, 246, 0.12)' : 'rgba(16, 185, 129, 0.12)',
                        color: isVoip ? '#7c3aed' : '#059669',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      {isVoip ? <Waveform size={18} weight="bold" /> : <PhoneCall size={18} weight="bold" />}
                    </div>

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>
                          {rec.phoneNumberOrUser}
                        </span>
                        <span
                          className={`badge ${isVoip ? 'badge-dim' : 'badge-emerald'}`}
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 700,
                            ...(isVoip ? { background: 'rgba(139, 92, 246, 0.12)', color: '#7c3aed', borderColor: 'rgba(139, 92, 246, 0.3)' } : {})
                          }}
                        >
                          {rec.callType}
                        </span>
                        {rec.appPackage && (
                          <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', background: 'var(--bg-subtle)', padding: '2px 7px', borderRadius: '4px' }}>
                            {rec.appPackage}
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '3px' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={12} />
                          {formatDuration(rec.durationMs)}
                        </span>
                        <span>&bull;</span>
                        <span>{rec.sizeFormatted || `${rec.sizeBytes} B`}</span>
                        <span>&bull;</span>
                        <span>{new Date(rec.timestamp || rec.date).toLocaleString()}</span>
                        <span>&bull;</span>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px' }}>{rec.recordingId}</span>
                        {(rec.brand || rec.model) && (
                          <>
                            <span>&bull;</span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                              <DeviceMobile size={12} />
                              {[rec.brand, rec.model].filter(Boolean).join(' ')}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <a
                      href={mediaSrc}
                      download={rec.originalName || rec.filename || `${rec.recordingId}.m4a`}
                      className="btn btn-secondary btn-sm"
                      style={{ fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      title="Download call recording"
                    >
                      <DownloadSimple size={14} />
                      <span>Download</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => onDelete && onDelete(rec)}
                      className="btn btn-danger btn-sm"
                      style={{ fontSize: '11.5px' }}
                      title="Delete recording"
                    >
                      <Trash size={14} />
                    </button>
                  </div>
                </div>

                <audio
                  controls
                  preload="metadata"
                  src={mediaSrc}
                  style={{ width: '100%', height: '38px' }}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
