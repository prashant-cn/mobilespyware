import React, { useState } from 'react';
import {
  ArrowsOutSimple,
  Copy,
  Check,
  DownloadSimple,
  Trash,
  Tag,
  DeviceMobile,
  Package
} from '@phosphor-icons/react';
import { getMediaUrl, getPublicShareUrl, copyToClipboard } from '../services/api';
import { useDialog } from '../services/DialogContext';

export function ScreenshotCard({ screenshot, onSelect, onDelete }) {
  const [copied, setCopied] = useState(false);
  const { confirm } = useDialog();

  const handleCopyLink = async (e) => {
    e.stopPropagation();
    const ok = await copyToClipboard(getPublicShareUrl(screenshot.url));
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = (e) => {
    e.stopPropagation();
    window.open(getMediaUrl(screenshot.downloadUrl), '_blank');
  };

  const handleDelete = async (e) => {
    e.stopPropagation();
    const ok = await confirm({
      title: 'Delete Screenshot',
      message: `Are you sure you want to delete "${screenshot.title}"? This action cannot be undone.`,
      confirmText: 'Delete Screenshot',
      cancelText: 'Keep',
      variant: 'danger',
    });
    if (ok) {
      onDelete(screenshot.id);
    }
  };

  const formattedDate = new Date(screenshot.createdAt).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const deviceLabel = screenshot.model || screenshot.brand || screenshot.deviceId;

  return (
    <div className="screenshot-card" onClick={() => onSelect(screenshot)}>
      <div className="screenshot-thumb-wrap">
        <img
          src={getMediaUrl(screenshot.url)}
          alt={screenshot.title}
          className="screenshot-thumb"
          loading="lazy"
        />

        <div className="screenshot-overlay">
          <button
            onClick={handleCopyLink}
            className="btn btn-secondary btn-sm"
            title="Copy Public Link"
            style={{ padding: '6px' }}
          >
            {copied ? <Check size={16} color="var(--accent)" /> : <Copy size={16} />}
          </button>
          <button
            onClick={handleDownload}
            className="btn btn-secondary btn-sm"
            title="Download image"
            style={{ padding: '6px' }}
          >
            <DownloadSimple size={16} />
          </button>
          <button
            onClick={() => onSelect(screenshot)}
            className="btn btn-primary btn-sm"
            title="Fullscreen Inspection"
            style={{ padding: '6px 12px' }}
          >
            <ArrowsOutSimple size={15} weight="bold" />
            <span>View</span>
          </button>
          <button
            onClick={handleDelete}
            className="btn btn-danger btn-sm"
            title="Delete screenshot"
            style={{ padding: '6px' }}
          >
            <Trash size={16} />
          </button>
        </div>
      </div>

      <div className="screenshot-info">
        <div className="screenshot-title" title={screenshot.title}>
          {screenshot.title}
        </div>

        <div className="screenshot-meta-row">
          <span>{screenshot.sizeFormatted}</span>
          <span>
            {screenshot.dimensions?.width ? `${screenshot.dimensions.width}×${screenshot.dimensions.height}` : 'Image'}
          </span>
          <span>{formattedDate}</span>
        </div>

        {/* Segregation Badges: Type, Device & Package */}
        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '2px', alignItems: 'center' }}>
          {screenshot.screenShotType === 'auto' ? (
            <span
              className="badge badge-cyan"
              style={{ fontSize: '10px', padding: '1px 6px', fontWeight: 600 }}
              title="Automated capture (screenShotType: auto)"
            >
              ⚡ Auto
            </span>
          ) : (
            <span
              className="badge badge-dim"
              style={{ fontSize: '10px', padding: '1px 6px', opacity: 0.8 }}
              title="Manual capture (screenShotType: manual)"
            >
              Manual
            </span>
          )}
          {deviceLabel && (
            <span
              className="badge badge-dim"
              style={{ fontSize: '10.5px', padding: '2px 7px', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              title={`Device ID: ${screenshot.deviceId || 'N/A'} | Brand: ${screenshot.brand || 'N/A'} | Model: ${screenshot.model || 'N/A'}`}
            >
              <DeviceMobile size={11} color="var(--accent)" weight="bold" />
              <span>{deviceLabel}</span>
            </span>
          )}
          {screenshot.packageName && (
            <span
              className="badge badge-dim"
              style={{ fontSize: '10.5px', padding: '2px 7px', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              title={`Package: ${screenshot.packageName}`}
            >
              <Package size={11} color="var(--cyan)" weight="bold" />
              <span>{screenshot.packageName}</span>
            </span>
          )}
        </div>

        {screenshot.tags && screenshot.tags.length > 0 && (
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '2px' }}>
            {screenshot.tags.slice(0, 3).map((tag, idx) => (
              <span key={idx} className="badge badge-dim" style={{ fontSize: '10px', padding: '1px 6px' }}>
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
