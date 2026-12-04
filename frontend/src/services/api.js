// Dynamically resolve API URL so public/network clients work seamlessly through Vite proxy
const API_BASE_URL = typeof window !== 'undefined' ? '/api/v1' : 'http://127.0.0.1:5000/api/v1';

async function request(endpoint, options = {}) {
  const token = localStorage.getItem('shotvault_token');
  const headers = {
    ...options.headers
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // If body is NOT FormData, set JSON Content-Type
  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg = data.error || data.message || `Request failed with status ${response.status}`;
    const error = new Error(errorMsg);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const api = {
  // Auth
  login: (credentials) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials)
    }),

  register: (userData) =>
    request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData)
    }),

  getProfile: () => request('/auth/me'),

  // Screenshots
  getScreenshots: ({ page = 1, limit = 24, search = '', deviceId = '', brand = '', model = '', packageName = '', screenShotType = '' } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (search) params.append('search', search);
    if (deviceId) params.append('deviceId', deviceId);
    if (brand) params.append('brand', brand);
    if (model) params.append('model', model);
    if (packageName) params.append('packageName', packageName);
    if (screenShotType) params.append('screenShotType', screenShotType);
    return request(`/screenshots?${params.toString()}`);
  },

  getDevices: () => request('/screenshots/devices'),

  getFilterOptions: () => request('/screenshots/filter-options'),

  getScreenshot: (id) => request(`/screenshots/${id}`),

  uploadScreenshot: (file, { title = '', tags = '', deviceId = '', brand = '', model = '', packageName = '', screenShotType = 'manual' } = {}) => {
    const formData = new FormData();
    formData.append('file', file);
    if (title) formData.append('title', title);
    if (tags) formData.append('tags', tags);
    if (deviceId) formData.append('deviceId', deviceId);
    if (brand) formData.append('brand', brand);
    if (model) formData.append('model', model);
    if (packageName) formData.append('packageName', packageName);
    formData.append('screenShotType', screenShotType || 'manual');

    return request('/screenshots/web-upload', {
      method: 'POST',
      body: formData
    });
  },

  deleteScreenshot: (id) =>
    request(`/screenshots/${id}`, {
      method: 'DELETE'
    }),

  // API Keys
  getApiKeys: () => request('/keys'),

  createApiKey: (name) =>
    request('/keys', {
      method: 'POST',
      body: JSON.stringify({ name })
    }),

  revokeApiKey: (id) =>
    request(`/keys/${id}`, {
      method: 'DELETE'
    }),

  // Stats
  getStatsOverview: () => request('/stats/overview'),

  uploadViaApiKey: (file, apiKey, { title = '', tags = '', deviceId = '', brand = '', model = '', packageName = '', screenShotType = 'manual' } = {}) => {
    const formData = new FormData();
    formData.append('file', file);
    if (title) formData.append('title', title);
    if (tags) formData.append('tags', tags);
    if (deviceId) formData.append('deviceId', deviceId);
    if (brand) formData.append('brand', brand);
    if (model) formData.append('model', model);
    if (packageName) formData.append('packageName', packageName);
    formData.append('screenShotType', screenShotType || 'manual');

    return fetch(`${API_BASE_URL}/screenshots/upload`, {
      method: 'POST',
      headers: {
        'X-API-Key': apiKey
      },
      body: formData
    }).then(async (res) => {
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      return data;
    });
  },

  // Super Admin Endpoints
  adminGetStats: () => request('/admin/stats'),

  adminGetUsers: () => request('/admin/users'),

  adminDeleteUser: (id) =>
    request(`/admin/users/${id}`, {
      method: 'DELETE'
    }),

  adminUpdateUserRole: (id, role) =>
    request(`/admin/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role })
    }),

  adminGetDevices: ({ userId = '' } = {}) => {
    const params = new URLSearchParams();
    if (userId) params.append('userId', userId);
    const qs = params.toString();
    return request(`/admin/devices${qs ? `?${qs}` : ''}`);
  },

  adminGetAllApiKeys: () => request('/admin/keys'),

  adminGetUserApiKeys: (userId) => request(`/admin/users/${userId}/keys`),

  adminRevokeApiKey: (id) =>
    request(`/admin/keys/${id}`, {
      method: 'DELETE'
    }),

  adminGetScreenshots: ({ page = 1, limit = 50, search = '', userId = '', deviceId = '', brand = '', model = '', packageName = '', screenShotType = '' } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (search) params.append('search', search);
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (brand) params.append('brand', brand);
    if (model) params.append('model', model);
    if (packageName) params.append('packageName', packageName);
    if (screenShotType) params.append('screenShotType', screenShotType);
    return request(`/admin/screenshots?${params.toString()}`);
  },

  adminDeleteScreenshot: (id) =>
    request(`/admin/screenshots/${id}`, {
      method: 'DELETE'
    }),

  // Notifications API
  sendNotification: ({ notification, message, content, text, deviceId, brand, model, packageName }) =>
    request('/notifications/received', {
      method: 'POST',
      body: JSON.stringify({
        notification: notification || message || content || text,
        deviceId,
        brand,
        model,
        packageName
      })
    }),

  getNotifications: ({ page = 1, limit = 50, deviceId = '', packageName = '', search = '' } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (deviceId) params.append('deviceId', deviceId);
    if (packageName) params.append('packageName', packageName);
    if (search) params.append('search', search);
    return request(`/notifications?${params.toString()}`);
  },

  deleteNotification: (id) =>
    request(`/notifications/${id}`, {
      method: 'DELETE'
    }),

  adminGetNotifications: ({ page = 1, limit = 50, userId = '', deviceId = '', search = '' } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (search) params.append('search', search);
    return request(`/admin/notifications?${params.toString()}`);
  },

  adminDeleteNotification: (id) =>
    request(`/admin/notifications/${id}`, {
      method: 'DELETE'
    }),

  // Secret Code & Pairing API
  getSecretCode: () => request('/keys/secret-code'),

  regenerateSecretCode: () =>
    request('/keys/regenerate-secret', {
      method: 'POST'
    }),

  exchangeSecretCode: ({ email, secretCode, clientName }) =>
    request('/auth/exchange-secret', {
      method: 'POST',
      body: JSON.stringify({ email, secretCode, clientName })
    })
};

/**
 * Resolves image URLs relatively and appends active session token so protected images render cleanly
 */
export function getMediaUrl(url) {
  if (!url) return '';
  // Convert any absolute URL with origin into root-relative path so Vite proxy handles it cleanly
  let resolved = url.replace(/^https?:\/\/[^/]+/, '');
  const token = typeof localStorage !== 'undefined'
    ? (localStorage.getItem('shotvault_token') || localStorage.getItem('token'))
    : null;

  if (token && (resolved.includes('/api/v1/screenshots/') || resolved.includes('/raw') || resolved.includes('/download'))) {
    if (!resolved.includes('token=')) {
      const separator = resolved.includes('?') ? '&' : '?';
      resolved = `${resolved}${separator}token=${encodeURIComponent(token)}`;
    }
  }
  return resolved;
}

/**
 * Converts image URL to full authenticated URL matching the client's current hostname/port
 */
export function getPublicShareUrl(url) {
  if (!url) return '';
  const mediaUrl = getMediaUrl(url);
  if (typeof window !== 'undefined') {
    return `${window.location.origin}${mediaUrl}`;
  }
  return mediaUrl;
}

