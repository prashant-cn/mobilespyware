function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatScreenshot(screenshot, baseUrl = '') {
  if (!screenshot) return null;

  const rawUrl = `${baseUrl}/api/v1/screenshots/${screenshot.id}/raw`;
  const downloadUrl = `${baseUrl}/api/v1/screenshots/${screenshot.id}/download`;

  return {
    id: screenshot.id,
    userId: screenshot.user_id,
    title: screenshot.title || screenshot.original_name,
    originalName: screenshot.original_name,
    filename: screenshot.filename,
    mimeType: screenshot.mime_type,
    sizeBytes: screenshot.size_bytes,
    sizeFormatted: formatBytes(screenshot.size_bytes),
    dimensions: {
      width: screenshot.width || null,
      height: screenshot.height || null,
      aspectRatio: screenshot.width && screenshot.height ? (screenshot.width / screenshot.height).toFixed(2) : null
    },
    tags: screenshot.tags ? screenshot.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
    deviceId: screenshot.device_id || null,
    brand: screenshot.brand || null,
    model: screenshot.model || null,
    packageName: screenshot.package_name || null,
    screenShotType: screenshot.screenshot_type || 'manual',
    url: rawUrl,
    downloadUrl: downloadUrl,
    apiKey: screenshot.api_key_id ? {
      id: screenshot.api_key_id,
      name: screenshot.key_name || 'API Key',
      prefix: screenshot.key_prefix || ''
    } : null,
    createdAt: screenshot.created_at,
    user: screenshot.user_id ? {
      id: screenshot.user_id,
      name: screenshot.user_name || 'User',
      email: screenshot.user_email || ''
    } : null
  };
}

function formatScreenshotList(screenshots, baseUrl = '') {
  return screenshots.map(s => formatScreenshot(s, baseUrl));
}

module.exports = {
  formatScreenshot,
  formatScreenshotList,
  formatBytes
};
