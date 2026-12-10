import React, { useState, useEffect, useCallback } from 'react';
import {
  Broadcast,
  Play,
  Stop,
  ArrowClockwise,
  Monitor,
  Clock
} from '@phosphor-icons/react';
import { api, getMediaUrl } from '../services/api';

export function DeviceLiveStreamTab({
  deviceId,
  userId = '',
  deviceTitle,
  isAdmin = false
}) {
  const [status, setStatus] = useState({
    live: false,
    width: 0,
    height: 0,
    frameCount: 0,
    lastFrameAt: null,
    hasFrame: false,
    frameUrl: ''
  });
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [tick, setTick] = useState(Date.now());
  const [imgError, setImgError] = useState(false);

  const fetchStatus = useCallback(async () => {
    if (!deviceId) return;
    try {
      const res = await api.getStreamStatus({ deviceId, userId });
      if (res.success) {
        setStatus(res);
      }
    } catch (err) {
      console.error('Failed to fetch live stream status:', err);
    } finally {
      setLoading(false);
    }
  }, [deviceId, userId]);

  useEffect(() => {
    setLoading(true);
    setImgError(false);
    fetchStatus();
  }, [fetchStatus]);

  // Poll frame tick every 750ms while Live is enabled (and refresh status periodically)
  useEffect(() => {
    if (!status.live) return undefined;
    const interval = setInterval(() => {
      setTick(Date.now());
      setImgError(false);
      fetchStatus();
    }, 750);
    return () => clearInterval(interval);
  }, [status.live, fetchStatus]);

  const handleToggleLive = async () => {
    setToggling(true);
    try {
      const nextLive = !status.live;
      const res = await api.setStreamStatus({
        deviceId,
        userId,
        live: nextLive,
        isAdmin
      });
      if (res.success) {
        setStatus(res);
        setTick(Date.now());
      }
    } catch (err) {
      console.error('Failed to toggle live stream:', err);
    } finally {
      setToggling(false);
    }
  };

  const baseFrameUrl = status.frameUrl
    ? `${status.frameUrl}${userId ? `&userId=${encodeURIComponent(userId)}` : ''}&ts=${tick}`
    : `/api/v1/stream/frame/latest?deviceId=${encodeURIComponent(deviceId)}${userId ? `&userId=${encodeURIComponent(userId)}` : ''}&ts=${tick}`;
  const authedFrameUrl = getMediaUrl(baseFrameUrl);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Control Toolbar */}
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
              background: status.live ? 'rgba(239, 68, 68, 0.12)' : 'var(--bg-subtle)',
              color: status.live ? '#ef4444' : 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Broadcast size={22} weight="fill" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontWeight: 700, fontSize: '15px', color: 'var(--text-primary)' }}>
                Live Screen Stream — {deviceTitle}
              </span>
              <span
                className={`badge ${status.live ? 'badge-danger' : 'badge-dim'}`}
                style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px' }}
              >
                {status.live ? 'LIVE (750ms)' : 'OFFLINE'}
              </span>
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
              App polls <code>GET /api/v1/stream/status?deviceId={deviceId}</code> and pushes JPEG frames while live is enabled.
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {status.frameCount > 0 && (
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              {status.frameCount} frames{status.width > 0 ? ` • ${status.width}×${status.height}` : ''}
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              setTick(Date.now());
              setImgError(false);
              fetchStatus();
            }}
            className="btn btn-secondary btn-sm"
            disabled={loading}
          >
            <ArrowClockwise size={14} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            data-testid="toggle-live-stream-btn"
            onClick={handleToggleLive}
            className={`btn btn-sm ${status.live ? 'btn-danger' : 'btn-primary'}`}
            disabled={toggling || loading}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            {status.live ? <Stop size={14} weight="fill" /> : <Play size={14} weight="fill" />}
            <span>{toggling ? 'Updating...' : status.live ? 'Stop Live Stream' : 'Start Live Stream'}</span>
          </button>
        </div>
      </div>

      {/* Live Viewport */}
      <div
        className="glass-card"
        style={{
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '380px',
          background: '#0f172a',
          color: '#e2e8f0',
          borderRadius: 'var(--radius-lg)'
        }}
      >
        {status.hasFrame && !imgError ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', width: '100%' }}>
            <img
              data-testid="live-stream-frame-img"
              src={authedFrameUrl}
              alt={`Live screen stream for ${deviceTitle}`}
              onError={() => setImgError(true)}
              style={{
                maxHeight: '620px',
                maxWidth: '100%',
                borderRadius: '12px',
                border: status.live ? '2px solid #ef4444' : '1px solid rgba(148, 163, 184, 0.3)',
                boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
                objectFit: 'contain'
              }}
            />
            {status.lastFrameAt && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#94a3b8' }}>
                <Clock size={14} />
                <span>Last frame received: {new Date(status.lastFrameAt).toLocaleString()}</span>
              </div>
            )}
          </div>
        ) : (
          <div style={{ textAlign: 'center', maxWidth: '420px' }}>
            <Monitor size={48} style={{ color: '#64748b', marginBottom: '10px' }} />
            <div style={{ fontWeight: 600, fontSize: '15px', color: '#f8fafc' }}>
              {status.live ? 'Stream Enabled — Waiting for First Frame...' : 'Live Stream is Paused'}
            </div>
            <p style={{ fontSize: '12.5px', color: '#94a3b8', marginTop: '6px', lineHeight: 1.5 }}>
              {status.live
                ? 'The app will upload JPEG frames to POST /api/v1/stream/frame every 750ms while streaming.'
                : 'Click "Start Live Stream" above to signal the device to begin uploading live screen frames.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
