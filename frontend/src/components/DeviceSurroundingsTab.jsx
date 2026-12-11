import React, { useState, useEffect, useCallback } from 'react';
import {
  Microphone,
  Stop,
  ArrowClockwise,
  Trash,
  DownloadSimple,
  Clock,
  Waveform
} from '@phosphor-icons/react';
import { api, getMediaUrl } from '../services/api';

const DURATION_OPTIONS = [10, 15, 30, 60];

export function DeviceSurroundingsTab({
  deviceId,
  userId = '',
  deviceTitle,
  isAdmin = false,
  clips = [],
  clipsLoading = false,
  onRefreshClips,
  onDeleteClip,
  onDeleteAllClips
}) {
  const [status, setStatus] = useState({ recording: false, durationSec: 15, requestId: null });
  const [durationSec, setDurationSec] = useState(15);
  const [statusLoading, setStatusLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);

  const fetchStatus = useCallback(async () => {
    if (!deviceId) return;
    try {
      const res = await api.getSurroundingsStatus({ deviceId, userId, isAdmin });
      setStatus(res);
    } catch (err) {
      console.error('Failed to fetch surroundings status:', err);
    } finally {
      setStatusLoading(false);
    }
  }, [deviceId, userId, isAdmin]);

  useEffect(() => {
    setStatusLoading(true);
    fetchStatus();
  }, [fetchStatus]);

  // Poll every 3s while pending so clip appears automatically once device finishes upload
  useEffect(() => {
    if (!status.recording) return undefined;
    const timer = setInterval(async () => {
      try {
        const res = await api.getSurroundingsStatus({ deviceId, userId, isAdmin });
        setStatus(res);
        if (!res.recording && onRefreshClips) {
          onRefreshClips();
        }
      } catch {}
    }, 3000);
    return () => clearInterval(timer);
  }, [status.recording, deviceId, userId, isAdmin, onRefreshClips]);

  const handleTrigger = async (cancel = false) => {
    setTriggering(true);
    try {
      const res = await api.triggerSurroundingsCommand({
        deviceId,
        userId,
        durationSec,
        cancel,
        isAdmin
      });
      setStatus(res);
    } catch (err) {
      console.error('Failed to trigger surroundings command:', err);
    } finally {
      setTriggering(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Recording Trigger Bar */}
      <div
        className="glass-card"
        style={{
          padding: '14px 18px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: 'var(--radius-sm)',
              background: status.recording ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.12)',
              color: status.recording ? '#ef4444' : '#10b981',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Microphone size={20} weight="fill" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700, fontSize: '15px', color: 'var(--text-primary)' }}>
                Surroundings Audio — {deviceTitle}
              </span>
              <span
                className={`badge ${status.recording ? 'badge-danger' : 'badge-dim'}`}
                style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px' }}
              >
                {status.recording ? `RECORD REQUESTED (${status.durationSec}s)` : 'IDLE'}
              </span>
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
              {status.recording
                ? <>Pending <code>requestId</code>: <code>{status.requestId}</code> — awaiting upload from device.</>
                : <>Device polls <code>GET /api/v1/surroundings/status?deviceId={deviceId}</code> every 5s.</>}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '3px', background: 'var(--bg-subtle)', padding: '3px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            {DURATION_OPTIONS.map((sec) => (
              <button
                key={sec}
                type="button"
                disabled={status.recording}
                onClick={() => setDurationSec(sec)}
                className="btn btn-ghost btn-sm"
                style={{
                  padding: '4px 10px',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  borderRadius: '4px',
                  background: durationSec === sec ? 'var(--bg-card)' : 'transparent',
                  color: durationSec === sec ? 'var(--accent)' : 'var(--text-muted)'
                }}
              >
                {sec}s
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              fetchStatus();
              if (onRefreshClips) onRefreshClips();
            }}
            className="btn btn-secondary btn-sm"
            disabled={clipsLoading || statusLoading}
          >
            <ArrowClockwise size={14} className={clipsLoading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>

          {status.recording ? (
            <button
              type="button"
              data-testid="cancel-surroundings-btn"
              onClick={() => handleTrigger(true)}
              className="btn btn-danger btn-sm"
              disabled={triggering}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Stop size={14} weight="fill" />
              <span>{triggering ? 'Cancelling...' : 'Cancel Request'}</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="record-surroundings-btn"
              onClick={() => handleTrigger(false)}
              className="btn btn-primary btn-sm"
              disabled={triggering || statusLoading}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Microphone size={14} weight="fill" />
              <span>{triggering ? 'Sending...' : `Record (${durationSec}s)`}</span>
            </button>
          )}

          {onDeleteAllClips && clips.length > 0 && (
            <button
              type="button"
              onClick={onDeleteAllClips}
              className="btn btn-danger btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
            >
              <Trash size={14} weight="bold" />
              <span>Delete All</span>
            </button>
          )}
        </div>
      </div>

      {/* Recorded Audio Clips List */}
      {clipsLoading ? (
        <div style={{ textAlign: 'center', padding: '50px', color: 'var(--text-muted)' }}>
          Loading recorded audio clips for {deviceTitle}...
        </div>
      ) : clips.length === 0 ? (
        <div className="empty-box" style={{ padding: '40px 24px' }}>
          <div className="empty-icon" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981' }}>
            <Waveform size={28} />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: '15px' }}>
              No surroundings audio clips recorded yet
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '12.5px', maxWidth: '520px', marginTop: '6px', lineHeight: 1.5 }}>
              Click <b>Record ({durationSec}s)</b> above to queue a recording command. The device will upload the captured <code>.m4a</code> audio clip automatically to <code>POST /api/v1/surroundings/upload</code>.
            </p>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {clips.map((clip) => (
            <div
              key={clip.id}
              className="glass-card"
              data-testid="surroundings-clip-card"
              style={{
                padding: '14px 18px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                borderLeft: '4px solid #10b981'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 700, fontSize: '14px', fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
                    {clip.clipId}
                  </span>
                  <span className="badge badge-emerald" style={{ fontSize: '10.5px', padding: '2px 7px' }}>
                    {Math.round((clip.durationMs || 0) / 1000)}s audio
                  </span>
                  <span className="badge badge-dim" style={{ fontSize: '10.5px', padding: '2px 7px' }}>
                    {(clip.sampleRate || 44100)} Hz
                  </span>
                  <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                    {clip.sizeFormatted}
                  </span>
                  <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>
                    req: {clip.requestId}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: 'var(--text-muted)' }}>
                    <Clock size={13} />
                    <span>{new Date(clip.timestamp || clip.createdAt).toLocaleString()}</span>
                  </span>

                  <a
                    href={getMediaUrl(clip.url)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-ghost btn-sm"
                    style={{ padding: '4px 8px' }}
                    title="Download clip"
                  >
                    <DownloadSimple size={15} />
                  </a>

                  {onDeleteClip && (
                    <button
                      type="button"
                      onClick={() => onDeleteClip(clip)}
                      className="btn btn-ghost btn-sm"
                      style={{ color: 'var(--danger)', padding: '4px 8px' }}
                      title="Delete audio clip"
                    >
                      <Trash size={15} />
                    </button>
                  )}
                </div>
              </div>

              <audio
                controls
                preload="metadata"
                src={getMediaUrl(clip.url)}
                style={{ width: '100%', height: '38px' }}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
