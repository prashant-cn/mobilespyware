import React from 'react';
import {
  Images,
  HardDrive,
  TrendUp,
  Key,
  ArrowRight,
  UploadSimple
} from '@phosphor-icons/react';
import { getMediaUrl } from '../services/api';

export function StatsOverview({ stats, onSelectTab, onOpenUpload, onSelectScreenshot }) {
  if (!stats) return null;

  // Soft quota of 500 MB for visual bar demonstration
  const softQuotaBytes = 500 * 1024 * 1024;
  const storagePercent = Math.min(100, Math.max(1, Math.round((stats.totalBytes / softQuotaBytes) * 100)));

  return (
    <div>
      {/* Bento Grid */}
      <div className="stats-grid">
        {/* 1. Total Count */}
        <div className="glass-card stat-card">
          <div className="stat-header">
            <span className="stat-title">Total Screenshots</span>
            <div className="stat-icon" style={{ color: '#2563eb', background: '#eff6ff' }}>
              <Images size={18} />
            </div>
          </div>
          <div className="stat-number">{stats.totalCount}</div>
          <div className="stat-subtext">
            <span>Captured across monitored family devices</span>
          </div>
        </div>

        {/* 2. Storage Utilization */}
        <div className="glass-card stat-card">
          <div className="stat-header">
            <span className="stat-title">Storage Used</span>
            <div className="stat-icon" style={{ color: '#0284c7', background: '#f0f9ff' }}>
              <HardDrive size={18} />
            </div>
          </div>
          <div className="stat-number">{stats.storageFormatted || '0 B'}</div>
          <div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${storagePercent}%` }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-muted)', marginTop: '6px' }}>
              <span>{storagePercent}% of 500 MB quota</span>
              <span>Family Cloud Storage</span>
            </div>
          </div>
        </div>

        {/* 3. Upload Velocity */}
        <div className="glass-card stat-card">
          <div className="stat-header">
            <span className="stat-title">Upload Velocity</span>
            <div className="stat-icon" style={{ color: '#7c3aed', background: '#f5f3ff' }}>
              <TrendUp size={18} />
            </div>
          </div>
          <div className="stat-number">{stats.todayCount}</div>
          <div className="stat-subtext">
            <span className="badge badge-emerald" style={{ padding: '2px 6px', fontSize: '10px' }}>
              +{stats.weekCount} this week
            </span>
            <span>recent device check-ins</span>
          </div>
        </div>

        {/* 4. Active API Keys */}
        <div className="glass-card stat-card">
          <div className="stat-header">
            <span className="stat-title">Active Pairing Keys</span>
            <div className="stat-icon" style={{ color: '#d97706', background: '#fffbeb' }}>
              <Key size={18} />
            </div>
          </div>
          <div className="stat-number">{stats.activeApiKeys}</div>
          <div className="stat-subtext">
            <button
              onClick={() => onSelectTab('keys')}
              className="btn-ghost"
              style={{ padding: '0', color: 'var(--accent)', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <span>Manage device keys</span>
              <ArrowRight size={12} />
            </button>
          </div>
        </div>
      </div>

      {/* Recent Uploads Section */}
      <div style={{ marginTop: '24px' }}>
        <div className="section-header">
          <div>
            <h2 className="section-title">Recent Child Activity</h2>
            <p style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>Latest check-ins and screenshots from monitored devices</p>
          </div>
          {stats.recentScreenshots && stats.recentScreenshots.length > 0 && (
            <button
              onClick={() => onSelectTab('gallery')}
              className="btn btn-secondary btn-sm"
            >
              <span>View All ({stats.totalCount})</span>
              <ArrowRight size={14} />
            </button>
          )}
        </div>

        {stats.recentScreenshots && stats.recentScreenshots.length > 0 ? (
          <div className="gallery-grid">
            {stats.recentScreenshots.map((item) => (
              <div
                key={item.id}
                className="screenshot-card"
                onClick={() => onSelectScreenshot(item)}
              >
                <div className="screenshot-thumb-wrap">
                  <img
                    src={getMediaUrl(item.url)}
                    alt={item.title}
                    className="screenshot-thumb"
                    loading="lazy"
                  />
                  <div className="screenshot-overlay">
                    <span className="btn btn-secondary btn-sm">Inspect Fullscreen</span>
                  </div>
                </div>
                <div className="screenshot-info">
                  <div className="screenshot-title">{item.title}</div>
                  <div className="screenshot-meta-row">
                    <span>{item.sizeFormatted}</span>
                    <span>
                      {item.dimensions?.width ? `${item.dimensions.width}×${item.dimensions.height}` : 'Image'}
                    </span>
                    <span className="badge badge-dim" style={{ fontSize: '10px' }}>
                      {item.apiKey ? item.apiKey.name : 'Web'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-box">
            <div className="empty-icon">
              <Images size={28} />
            </div>
            <div>
              <div style={{ fontWeight: 600, fontSize: '15px' }}>No screenshots uploaded yet</div>
              <p style={{ color: 'var(--text-muted)', fontSize: '12.5px', maxWidth: '380px', marginTop: '4px' }}>
                Capture your screen and press <kbd style={{ background: '#f1f5f9', border: '1px solid #e2e8f0', color: 'var(--text-secondary)', padding: '2px 6px', borderRadius: '4px', fontFamily: 'var(--font-mono)', fontSize: '11px', fontWeight: 600 }}>Ctrl+V</kbd> anywhere, or push an image using your personal API key.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
              <button onClick={onOpenUpload} className="btn btn-primary btn-sm">
                <UploadSimple size={15} weight="bold" />
                <span>Upload From Computer</span>
              </button>
              <button onClick={() => onSelectTab('docs')} className="btn btn-secondary btn-sm">
                <span>View API Code Snippets</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
