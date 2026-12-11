import React, { useState, useEffect, useCallback } from 'react';
import {
  Camera,
  Stop,
  ArrowClockwise,
  Trash,
  DownloadSimple,
  Clock,
  Aperture,
  X
} from '@phosphor-icons/react';
import { api, getMediaUrl } from '../services/api';

const LENS_OPTIONS = [
  { value: 'back', label: 'Back Camera' },
  { value: 'front', label: 'Front Camera' }
];
const QUALITY_OPTIONS = [75, 85, 95];

export function DeviceCameraTab({
  deviceId,
  userId = '',
  deviceTitle,
  isAdmin = false,
  photos = [],
  photosLoading = false,
  onRefreshPhotos,
  onDeletePhoto,
  onDeleteAllPhotos
}) {
  const [status, setStatus] = useState({ capture: false, lens: 'back', quality: 85, requestId: null });
  const [lens, setLens] = useState('back');
  const [quality, setQuality] = useState(85);
  const [statusLoading, setStatusLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState(null);

  const fetchStatus = useCallback(async () => {
    if (!deviceId) return;
    try {
      const res = await api.getCameraStatus({ deviceId, userId, isAdmin });
      setStatus(res);
    } catch (err) {
      console.error('Failed to fetch camera status:', err);
    } finally {
      setStatusLoading(false);
    }
  }, [deviceId, userId, isAdmin]);

  useEffect(() => {
    setStatusLoading(true);
    fetchStatus();
  }, [fetchStatus]);

  // Poll every 3s while capture is pending so photo appears automatically once device uploads
  useEffect(() => {
    if (!status.capture) return undefined;
    const timer = setInterval(async () => {
      try {
        const res = await api.getCameraStatus({ deviceId, userId, isAdmin });
        setStatus(res);
        if (!res.capture && onRefreshPhotos) {
          onRefreshPhotos();
        }
      } catch {
        // ignore transient poll failures
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [status.capture, deviceId, userId, isAdmin, onRefreshPhotos]);

  const handleTrigger = async (cancel = false) => {
    setTriggering(true);
    try {
      const res = await api.triggerCameraCommand({
        deviceId,
        userId,
        lens,
        quality,
        cancel,
        isAdmin
      });
      setStatus(res);
    } catch (err) {
      console.error('Failed to trigger remote camera command:', err);
    } finally {
      setTriggering(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Capture Trigger Bar */}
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
              background: status.capture ? 'rgba(239, 68, 68, 0.12)' : 'rgba(37, 99, 235, 0.12)',
              color: status.capture ? '#ef4444' : 'var(--accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Camera size={20} weight="fill" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700, fontSize: '15px', color: 'var(--text-primary)' }}>
                Remote Camera — {deviceTitle}
              </span>
              <span
                className={`badge ${status.capture ? 'badge-danger' : 'badge-dim'}`}
                style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px' }}
              >
                {status.capture
                  ? `CAPTURE REQUESTED (${(status.lens || 'back').toUpperCase()} • q${status.quality || 85})`
                  : 'IDLE'}
              </span>
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
              {status.capture
                ? <>Pending <code>requestId</code>: <code>{status.requestId}</code> — awaiting upload from device.</>
                : <>Device polls <code>GET /api/v1/camera/status?deviceId={deviceId}</code> every 5s.</>}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {/* Lens Selector */}
          <div style={{ display: 'flex', gap: '3px', background: 'var(--bg-subtle)', padding: '3px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            {LENS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={status.capture}
                onClick={() => setLens(opt.value)}
                className="btn btn-ghost btn-sm"
                style={{
                  padding: '4px 10px',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  borderRadius: '4px',
                  background: lens === opt.value ? 'var(--bg-card)' : 'transparent',
                  color: lens === opt.value ? 'var(--accent)' : 'var(--text-muted)'
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Quality Selector */}
          <div style={{ display: 'flex', gap: '3px', background: 'var(--bg-subtle)', padding: '3px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            {QUALITY_OPTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={status.capture}
                onClick={() => setQuality(q)}
                className="btn btn-ghost btn-sm"
                style={{
                  padding: '4px 8px',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  borderRadius: '4px',
                  background: quality === q ? 'var(--bg-card)' : 'transparent',
                  color: quality === q ? 'var(--accent)' : 'var(--text-muted)'
                }}
              >
                Q{q}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              fetchStatus();
              if (onRefreshPhotos) onRefreshPhotos();
            }}
            className="btn btn-secondary btn-sm"
            disabled={photosLoading || statusLoading}
          >
            <ArrowClockwise size={14} className={photosLoading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>

          {status.capture ? (
            <button
              type="button"
              data-testid="cancel-camera-btn"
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
              data-testid="trigger-camera-btn"
              onClick={() => handleTrigger(false)}
              className="btn btn-primary btn-sm"
              disabled={triggering || statusLoading}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Camera size={14} weight="fill" />
              <span>{triggering ? 'Sending...' : `Take Photo (${lens === 'front' ? 'Front' : 'Back'})`}</span>
            </button>
          )}

          {onDeleteAllPhotos && photos.length > 0 && (
            <button
              type="button"
              onClick={onDeleteAllPhotos}
              className="btn btn-danger btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
            >
              <Trash size={14} weight="bold" />
              <span>Delete All</span>
            </button>
          )}
        </div>
      </div>

      {/* Captured Photos Grid */}
      {photosLoading ? (
        <div style={{ textAlign: 'center', padding: '50px', color: 'var(--text-muted)' }}>
          Loading remote camera captures for {deviceTitle}...
        </div>
      ) : photos.length === 0 ? (
        <div className="empty-box" style={{ padding: '40px 24px' }}>
          <div className="empty-icon" style={{ background: 'rgba(37, 99, 235, 0.1)', color: 'var(--accent)' }}>
            <Aperture size={28} />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: '15px' }}>
              No remote camera photos captured yet
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '12.5px', maxWidth: '520px', marginTop: '6px', lineHeight: 1.5 }}>
              Select <b>Front Camera</b> or <b>Back Camera</b> and click <b>Take Photo</b> above to trigger a capture. The device will upload the captured JPEG to <code>POST /api/v1/camera/capture</code>.
            </p>
          </div>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: '14px'
          }}
        >
          {photos.map((photo) => {
            const mediaUrl = getMediaUrl(photo.url);
            return (
              <div
                key={photo.id}
                className="glass-card"
                data-testid="camera-photo-card"
                style={{
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  padding: 0
                }}
              >
                <div
                  onClick={() => setPreviewPhoto(photo)}
                  style={{
                    position: 'relative',
                    height: '200px',
                    background: '#0f172a',
                    cursor: 'pointer',
                    overflow: 'hidden'
                  }}
                >
                  <img
                    src={mediaUrl}
                    alt={`${photo.lens || 'back'} capture ${photo.photoId}`}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: 'block'
                    }}
                  />
                  <span
                    className={`badge ${photo.lens === 'front' ? 'badge-cyan' : 'badge-indigo'}`}
                    style={{
                      position: 'absolute',
                      top: '10px',
                      left: '10px',
                      fontSize: '10.5px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      padding: '2px 8px'
                    }}
                  >
                    {photo.lens || 'back'}
                  </span>
                </div>

                <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontWeight: 700, fontSize: '13px', fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
                      {photo.photoId}
                    </span>
                    <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                      {photo.width > 0 ? `${photo.width}×${photo.height} • ` : ''}{photo.sizeFormatted}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Clock size={12} />
                      <span>{new Date(photo.timestamp || photo.createdAt).toLocaleString()}</span>
                    </span>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <a
                        href={mediaUrl}
                        download={photo.filename || `${photo.photoId}.jpg`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '3px 8px', fontSize: '11px' }}
                        title="Download JPEG"
                      >
                        <DownloadSimple size={13} />
                      </a>
                      <button
                        type="button"
                        onClick={() => onDeletePhoto && onDeletePhoto(photo)}
                        className="btn-icon-danger"
                        style={{ padding: '4px' }}
                        title="Delete photo"
                      >
                        <Trash size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox Modal */}
      {previewPhoto && (
        <div
          className="modal-backdrop"
          onClick={() => setPreviewPhoto(null)}
          style={{ zIndex: 1000, background: 'rgba(15, 23, 42, 0.8)', backdropFilter: 'blur(4px)' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '900px',
              width: '92%',
              background: '#0f172a',
              borderRadius: 'var(--radius-md)',
              overflow: 'hidden',
              border: '1px solid rgba(255,255,255,0.12)',
              boxShadow: '0 24px 60px rgba(0,0,0,0.45)'
            }}
          >
            <div style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#f8fafc', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13.5px', fontWeight: 600 }}>
                <Camera size={16} />
                <span>{previewPhoto.photoId} ({previewPhoto.lens || 'back'})</span>
                {previewPhoto.width > 0 && (
                  <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                    {previewPhoto.width}×{previewPhoto.height}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer', display: 'flex' }}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', background: '#020617', maxHeight: '75vh' }}>
              <img
                src={getMediaUrl(previewPhoto.url)}
                alt={previewPhoto.photoId}
                style={{ maxWidth: '100%', maxHeight: '75vh', objectFit: 'contain' }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
