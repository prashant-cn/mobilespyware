import React, { useState, useMemo } from 'react';
import {
  Camera,
  VideoCamera,
  FilmStrip,
  PlayCircle,
  MagnifyingGlass,
  Folder,
  Eye,
  Trash,
  ArrowClockwise,
  DownloadSimple
} from '@phosphor-icons/react';
import { getMediaUrl } from '../services/api';

export function DeviceGalleryTab({
  deviceId,
  deviceTitle,
  media = [],
  counts = { photos: 0, videos: 0, total: 0 },
  loading = false,
  onRefresh,
  onSelectMedia,
  onDelete,
  onDeleteAll
}) {
  const [search, setSearch] = useState('');
  const [mediaTypeFilter, setMediaTypeFilter] = useState('');
  const [albumFilter, setAlbumFilter] = useState('');

  const albums = useMemo(() => {
    const set = new Set((media || []).map((m) => m.album).filter(Boolean));
    return Array.from(set).sort();
  }, [media]);

  const filteredMedia = useMemo(() => {
    return (media || []).filter((item) => {
      if (mediaTypeFilter && item.mediaType !== mediaTypeFilter) {
        return false;
      }
      if (albumFilter && item.album !== albumFilter) {
        return false;
      }
      if (search.trim()) {
        const term = search.toLowerCase().trim();
        const matchesTitle = item.title && item.title.toLowerCase().includes(term);
        const matchesName = item.originalName && item.originalName.toLowerCase().includes(term);
        const matchesAlbum = item.album && item.album.toLowerCase().includes(term);
        const matchesMime = item.mimeType && item.mimeType.toLowerCase().includes(term);
        if (!matchesTitle && !matchesName && !matchesAlbum && !matchesMime) {
          return false;
        }
      }
      return true;
    });
  }, [media, search, mediaTypeFilter, albumFilter]);

  const photosCount = counts?.photos ?? (media || []).filter((m) => m.mediaType === 'photo').length;
  const videosCount = counts?.videos ?? (media || []).filter((m) => m.mediaType === 'video').length;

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
        <div style={{ position: 'relative', flex: 1, maxWidth: '360px' }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search gallery photos & videos..."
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
          {albums.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Folder size={15} color="var(--accent)" weight="bold" />
              <select
                value={albumFilter}
                onChange={(e) => setAlbumFilter(e.target.value)}
                style={{ fontSize: '12px', padding: '5px 10px', minWidth: '130px' }}
              >
                <option value="">All Albums ({albums.length})</option>
                {albums.map((alb) => (
                  <option key={alb} value={alb}>
                    {alb}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Media Type Filter: All | Photos | Videos */}
          <div style={{ display: 'flex', gap: '3px', background: 'var(--bg-subtle)', padding: '3px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            {[
              { id: '', label: `All (${media.length})` },
              { id: 'photo', label: `Photos (${photosCount})` },
              { id: 'video', label: `Videos (${videosCount})` }
            ].map((opt) => {
              const isSelected = mediaTypeFilter === opt.id;
              return (
                <button
                  key={opt.id || 'all'}
                  type="button"
                  onClick={() => setMediaTypeFilter(opt.id)}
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

          {(search || mediaTypeFilter || albumFilter) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setMediaTypeFilter('');
                setAlbumFilter('');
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

          {onDeleteAll && filteredMedia.length > 0 && (
            <button
              type="button"
              onClick={() => onDeleteAll({ mediaType: mediaTypeFilter, album: albumFilter, count: filteredMedia.length })}
              className="btn btn-danger btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
              title="Delete all photos & videos in this tab"
            >
              <Trash size={14} weight="bold" />
              <span>Delete All</span>
            </button>
          )}
        </div>
      </div>

      {/* Grid or Empty State */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '50px', color: 'var(--text-muted)' }}>
          Loading gallery photos & videos for {deviceTitle}...
        </div>
      ) : filteredMedia.length === 0 ? (
        <div className="empty-box" style={{ padding: '40px 24px' }}>
          <div className="empty-icon" style={{ background: 'rgba(139, 92, 246, 0.1)', color: '#8b5cf6' }}>
            <FilmStrip size={28} />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: '15px' }}>
              {search || mediaTypeFilter || albumFilter ? 'No matching gallery media found' : 'No gallery photos or videos uploaded yet for this device'}
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '12.5px', maxWidth: '500px', marginTop: '6px', lineHeight: 1.5 }}>
              Your mobile app can upload photos &amp; videos (single <code>file</code> or multiple <code>files</code> up to 200MB each) to this device folder via <code>/api/v1/gallery/upload</code>.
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
{`curl -X POST http://localhost:5000/api/v1/gallery/upload \\
  -H "X-API-Key: YOUR_API_KEY" \\
  -F "file=@vacation_clip.mp4" \\
  -F "deviceId=${deviceId}" \\
  -F "album=Camera"`}
            </code>
          </div>
        </div>
      ) : (
        <div className="gallery-grid">
          {filteredMedia.map((item) => {
            const isVideo = item.mediaType === 'video';
            const mediaSrc = getMediaUrl(item.url);
            return (
              <div
                key={item.id}
                className="screenshot-card"
                data-testid="gallery-media-card"
                data-media-type={item.mediaType}
              >
                <div
                  className="screenshot-thumb-wrap"
                  onClick={() => onSelectMedia && onSelectMedia(item)}
                  style={{ cursor: 'pointer', position: 'relative', height: '190px', background: '#0f172a' }}
                >
                  {isVideo ? (
                    <>
                      <video
                        className="screenshot-thumb"
                        src={mediaSrc}
                        muted
                        playsInline
                        preload="metadata"
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                      <div
                        style={{
                          position: 'absolute',
                          inset: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: 'rgba(15, 23, 42, 0.25)'
                        }}
                      >
                        <PlayCircle size={44} color="#ffffff" weight="fill" />
                      </div>
                    </>
                  ) : (
                    <img
                      className="screenshot-thumb"
                      src={mediaSrc}
                      alt={item.title || item.originalName}
                      loading="lazy"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  )}

                  {/* Type Pill */}
                  <div style={{ position: 'absolute', top: '8px', left: '8px', zIndex: 2, display: 'flex', gap: '4px' }}>
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: '4px',
                        background: isVideo ? 'rgba(139, 92, 246, 0.92)' : 'rgba(16, 185, 129, 0.92)',
                        color: '#ffffff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        textTransform: 'uppercase'
                      }}
                    >
                      {isVideo ? <VideoCamera size={11} weight="fill" /> : <Camera size={11} weight="fill" />}
                      <span>{isVideo ? 'Video' : 'Photo'}</span>
                    </span>
                    {isVideo && item.durationFormatted && (
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: 'rgba(15, 23, 42, 0.8)',
                          color: '#ffffff'
                        }}
                      >
                        {item.durationFormatted}
                      </span>
                    )}
                  </div>
                </div>

                <div className="screenshot-info" style={{ flex: 1 }}>
                  <div
                    className="screenshot-title"
                    title={item.title || item.originalName}
                    onClick={() => onSelectMedia && onSelectMedia(item)}
                    style={{ cursor: 'pointer' }}
                  >
                    {item.title || item.originalName}
                  </div>

                  <div className="screenshot-meta-row" style={{ flexWrap: 'wrap', gap: '6px', justifyContent: 'flex-start' }}>
                    <span>{item.sizeFormatted}</span>
                    <span>•</span>
                    <span>{new Date(item.takenAt || item.createdAt).toLocaleDateString()}</span>
                    {item.album && (
                      <>
                        <span>•</span>
                        <span style={{ color: 'var(--accent)', fontWeight: 600 }}>{item.album}</span>
                      </>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)' }}>
                    <button
                      type="button"
                      onClick={() => onSelectMedia && onSelectMedia(item)}
                      className="btn btn-secondary btn-sm"
                      style={{ fontSize: '11.5px', padding: '4px 10px' }}
                    >
                      <Eye size={13} />
                      <span>{isVideo ? 'Play' : 'View'}</span>
                    </button>

                    <div style={{ display: 'flex', gap: '4px' }}>
                      <a
                        href={getMediaUrl(item.downloadUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '4px 6px' }}
                        title="Download"
                      >
                        <DownloadSimple size={14} />
                      </a>
                      {onDelete && (
                        <button
                          type="button"
                          onClick={() => onDelete(item)}
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--danger)', padding: '4px 6px' }}
                          title="Delete media"
                        >
                          <Trash size={14} />
                        </button>
                      )}
                    </div>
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
