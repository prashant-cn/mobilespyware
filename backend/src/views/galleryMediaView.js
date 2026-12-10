const { formatBytes } = require('./screenshotView');
const { formatDuration } = require('./callLogView');

function formatGalleryMedia(item, baseUrl = '') {
  if (!item) return null;

  const rawUrl = `${baseUrl}/api/v1/gallery/${item.id}/raw`;
  const downloadUrl = `${baseUrl}/api/v1/gallery/${item.id}/download`;

  return {
    id: item.id,
    userId: item.user_id,
    mediaType: item.media_type || 'photo',
    title: item.title || item.original_name,
    originalName: item.original_name,
    filename: item.filename,
    mimeType: item.mime_type,
    sizeBytes: item.size_bytes,
    sizeFormatted: formatBytes(item.size_bytes),
    dimensions: {
      width: item.width || null,
      height: item.height || null
    },
    durationSeconds: item.duration_seconds || 0,
    durationFormatted: item.media_type === 'video' && item.duration_seconds > 0
      ? formatDuration(Math.round(item.duration_seconds))
      : null,
    album: item.album || null,
    deviceId: item.device_id || null,
    brand: item.brand || null,
    model: item.model || null,
    takenAt: item.taken_at || null,
    fileHash: item.file_hash || null,
    url: rawUrl,
    downloadUrl,
    apiKey: item.key_prefix ? {
      name: item.key_name,
      prefix: item.key_prefix
    } : null,
    owner: item.user_id ? {
      id: item.user_id,
      name: item.user_name || null,
      email: item.user_email || null
    } : null,
    createdAt: item.created_at
  };
}

function formatGalleryMediaList(items, baseUrl = '') {
  return (items || []).map((item) => formatGalleryMedia(item, baseUrl));
}

module.exports = {
  formatGalleryMedia,
  formatGalleryMediaList
};
