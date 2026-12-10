import React, { useState, useEffect } from 'react';
import {
  X,
  Copy,
  Check,
  DownloadSimple,
  Trash,
  MagnifyingGlassPlus,
  MagnifyingGlassMinus,
  Key,
  Calendar,
  FileCode,
  Ruler,
  DeviceMobile,
  Package,
  Buildings,
  Cpu
} from '@phosphor-icons/react';
import { getMediaUrl, getPublicShareUrl, copyToClipboard } from '../services/api';
import { useDialog } from '../services/DialogContext';

export function LightboxModal({ screenshot, onClose, onDelete }) {
  const [copied, setCopied] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const { confirm } = useDialog();

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!screenshot) return null;

  const isVideo = screenshot.mediaType === 'video' || (screenshot.mimeType && screenshot.mimeType.startsWith('video/'));

  const handleCopy = async () => {
    const ok = await copyToClipboard(getPublicShareUrl(screenshot.url));
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDelete = async () => {
    const label = screenshot.mediaType === 'video'
      ? 'Video'
      : screenshot.mediaType === 'photo'
      ? 'Photo'
      : 'Screenshot';
    const ok = await confirm({
      title: `Delete ${label}`,
      message: `Are you sure you want to permanently delete "${screenshot.title}"? This action cannot be undone.`,
      confirmText: 'Delete Permanently',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (ok) {
      onDelete(screenshot.id);
      onClose();
    }
  };

  return (
    <div className="lightbox-backdrop" onClick={onClose}>
      {/* Top Header */}
      <div className="lightbox-topbar" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontWeight: 600, fontSize: '15px' }}>{screenshot.title}</span>
          <span className="badge" style={{ background: 'rgba(255, 255, 255, 0.15)', color: '#ffffff', border: '1px solid rgba(255, 255, 255, 0.2)' }}>
            {screenshot.sizeFormatted}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {!isVideo && (
            <button
              onClick={() => setZoomed(!zoomed)}
              className="btn btn-secondary btn-sm"
              title={zoomed ? 'Fit to screen' : 'Zoom 100%'}
            >
              {zoomed ? <MagnifyingGlassMinus size={16} /> : <MagnifyingGlassPlus size={16} />}
              <span>{zoomed ? 'Fit' : '100%'}</span>
            </button>
          )}

          <button onClick={handleCopy} className="btn btn-secondary btn-sm">
            {copied ? <Check size={16} color="var(--accent)" /> : <Copy size={16} />}
            <span>{copied ? 'Copied' : 'Copy URL'}</span>
          </button>

          <a
            href={getMediaUrl(screenshot.downloadUrl)}
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary btn-sm"
          >
            <DownloadSimple size={16} />
            <span>Download</span>
          </a>

          <button onClick={onClose} className="btn-ghost" style={{ padding: '6px' }} title="Close lightbox">
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
        {/* Canvas */}
        <div className="lightbox-canvas" onClick={() => { if (!isVideo) setZoomed(!zoomed); }}>
          {isVideo ? (
            <video
              src={getMediaUrl(screenshot.url)}
              controls
              autoPlay
              playsInline
              style={{
                maxHeight: '85vh',
                maxWidth: '100%',
                borderRadius: 'var(--radius-md)',
                background: '#000000'
              }}
            />
          ) : (
            <img
              src={getMediaUrl(screenshot.url)}
              alt={screenshot.title}
              className="lightbox-img"
              style={{
                maxHeight: zoomed ? 'none' : '85vh',
                maxWidth: zoomed ? 'none' : '100%',
                cursor: zoomed ? 'zoom-out' : 'zoom-in'
              }}
            />
          )}
        </div>

        {/* Metadata Sidebar Inspector */}
        <div className="lightbox-sidebar">
          <div>
            <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              File Details
            </h3>
            <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Original File Name</span>
                <div style={{ fontSize: '13px', wordBreak: 'break-all', fontFamily: 'var(--font-mono)' }}>
                  {screenshot.originalName}
                </div>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Dimensions</span>
                <div style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Ruler size={14} color="var(--accent)" />
                  <span>
                    {screenshot.dimensions?.width ? `${screenshot.dimensions.width} × ${screenshot.dimensions.height} px` : 'Unknown'}
                  </span>
                </div>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>File Size</span>
                <div style={{ fontSize: '13px' }}>
                  {screenshot.sizeFormatted} ({screenshot.sizeBytes.toLocaleString()} bytes)
                </div>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>MIME Format</span>
                <div style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <FileCode size={14} />
                  <span>{screenshot.mimeType}</span>
                </div>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Uploaded Date</span>
                <div style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Calendar size={14} />
                  <span>{new Date(screenshot.createdAt).toLocaleString()}</span>
                </div>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Ingestion Source</span>
                <div style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Key size={14} color="var(--warning)" />
                  <span>{screenshot.apiKey ? `${screenshot.apiKey.name} (${screenshot.apiKey.prefix})` : 'Web Dashboard Upload'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Device & Segregation Metadata */}
          <div>
            <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Device & Application Info
            </h3>
            <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Device ID</span>
                <div style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px', fontFamily: screenshot.deviceId ? 'var(--font-mono)' : 'inherit' }}>
                  <Cpu size={14} color="var(--accent)" />
                  <span>{screenshot.deviceId || '—'}</span>
                </div>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Brand</span>
                <div style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Buildings size={14} color="var(--accent)" />
                  <span>{screenshot.brand || '—'}</span>
                </div>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Model</span>
                <div style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <DeviceMobile size={14} color="var(--accent)" />
                  <span>{screenshot.model || '—'}</span>
                </div>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  {screenshot.album ? 'Album' : 'Package Name'}
                </span>
                <div style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px', fontFamily: screenshot.packageName ? 'var(--font-mono)' : 'inherit' }}>
                  <Package size={14} color="var(--cyan)" />
                  <span style={{ wordBreak: 'break-all' }}>{screenshot.album || screenshot.packageName || '—'}</span>
                </div>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  {screenshot.mediaType ? 'Media Type' : 'Capture Type'}
                </span>
                <div style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                  {screenshot.mediaType ? (
                    <span className="badge badge-cyan" style={{ textTransform: 'uppercase' }}>
                      {screenshot.mediaType}
                    </span>
                  ) : (
                    <span className={`badge ${screenshot.screenShotType === 'auto' ? 'badge-cyan' : 'badge-dim'}`}>
                      {screenshot.screenShotType === 'auto' ? '⚡ Auto' : 'Manual'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {screenshot.tags && screenshot.tags.length > 0 && (
            <div>
              <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Tags
              </h3>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px' }}>
                {screenshot.tags.map((tag, idx) => (
                  <span key={idx} className="badge badge-cyan">
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Public Direct URL
            </h3>
            <div style={{ marginTop: '8px' }}>
              <input
                type="text"
                readOnly
                value={getPublicShareUrl(screenshot.url)}
                style={{ width: '100%', fontSize: '12px', fontFamily: 'var(--font-mono)' }}
                onClick={(e) => e.target.select()}
              />
            </div>
          </div>

          <div style={{ marginTop: 'auto', paddingTop: '16px', borderTop: '1px solid var(--border-subtle)' }}>
            <button
              onClick={handleDelete}
              className="btn btn-danger btn-sm"
              style={{ width: '100%' }}
            >
              <Trash size={16} />
              <span>Delete Permanently</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
