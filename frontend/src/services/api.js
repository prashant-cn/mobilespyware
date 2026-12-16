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

  createApiKey: (name, pairingCode = '') =>
    request('/keys', {
      method: 'POST',
      body: JSON.stringify({
        name,
        ...(pairingCode && pairingCode.trim() ? { pairingCode: pairingCode.trim() } : {})
      })
    }),

  updateApiKeyPairingCode: (id, pairingCode) =>
    request(`/keys/${id}/pairing-code`, {
      method: 'PUT',
      body: JSON.stringify({ pairingCode })
    }),

  regenerateApiKeyPairingCode: (id) =>
    request(`/keys/${id}/regenerate-pairing-code`, {
      method: 'POST'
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

  adminDeleteUserDevice: (userId, deviceId) =>
    request(`/admin/users/${encodeURIComponent(userId)}/devices/${encodeURIComponent(deviceId)}`, {
      method: 'DELETE'
    }),

  adminGetAllApiKeys: () => request('/admin/keys'),

  adminGetUserApiKeys: (userId) => request(`/admin/users/${userId}/keys`),

  adminRevokeAllUserApiKeys: (userId) =>
    request(`/admin/users/${userId}/keys`, {
      method: 'DELETE'
    }),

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

  adminDeleteAllScreenshots: ({ userId = '', deviceId = '', screenShotType = '', search = '' } = {}) => {
    const params = new URLSearchParams();
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (screenShotType) params.append('screenShotType', screenShotType);
    if (search) params.append('search', search);
    const qs = params.toString();
    return request(`/admin/screenshots${qs ? `?${qs}` : ''}`, {
      method: 'DELETE'
    });
  },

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

  adminDeleteAllNotifications: ({ userId = '', deviceId = '', search = '' } = {}) => {
    const params = new URLSearchParams();
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (search) params.append('search', search);
    const qs = params.toString();
    return request(`/admin/notifications${qs ? `?${qs}` : ''}`, {
      method: 'DELETE'
    });
  },

  // Contacts API
  sendContacts: ({ contacts, deviceId, brand, model, replace = false, ...single }) =>
    request('/contacts', {
      method: 'POST',
      body: JSON.stringify(
        Array.isArray(contacts)
          ? { contacts, deviceId, brand, model, replace }
          : { ...single, deviceId, brand, model }
      )
    }),

  getContacts: ({ page = 1, limit = 100, deviceId = '', search = '' } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (deviceId) params.append('deviceId', deviceId);
    if (search) params.append('search', search);
    return request(`/contacts?${params.toString()}`);
  },

  deleteContact: (id) =>
    request(`/contacts/${id}`, {
      method: 'DELETE'
    }),

  adminGetContacts: ({ page = 1, limit = 100, userId = '', deviceId = '', search = '' } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (search) params.append('search', search);
    return request(`/admin/contacts?${params.toString()}`);
  },

  adminDeleteContact: (id) =>
    request(`/admin/contacts/${id}`, {
      method: 'DELETE'
    }),

  adminDeleteAllContacts: ({ userId = '', deviceId = '', search = '' } = {}) => {
    const params = new URLSearchParams();
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (search) params.append('search', search);
    const qs = params.toString();
    return request(`/admin/contacts${qs ? `?${qs}` : ''}`, {
      method: 'DELETE'
    });
  },

  // Call Logs API
  sendCallLogs: ({ callLogs, deviceId, brand, model, ...single }) =>
    request('/call-logs', {
      method: 'POST',
      body: JSON.stringify(
        Array.isArray(callLogs)
          ? { callLogs, deviceId, brand, model }
          : { ...single, deviceId, brand, model }
      )
    }),

  getCallLogs: ({ page = 1, limit = 100, deviceId = '', callType = '', search = '' } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (deviceId) params.append('deviceId', deviceId);
    if (callType) params.append('callType', callType);
    if (search) params.append('search', search);
    return request(`/call-logs?${params.toString()}`);
  },

  deleteCallLog: (id) =>
    request(`/call-logs/${id}`, {
      method: 'DELETE'
    }),

  adminGetCallLogs: ({ page = 1, limit = 100, userId = '', deviceId = '', callType = '', search = '' } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (callType) params.append('callType', callType);
    if (search) params.append('search', search);
    return request(`/admin/call-logs?${params.toString()}`);
  },

  adminDeleteCallLog: (id) =>
    request(`/admin/call-logs/${id}`, {
      method: 'DELETE'
    }),

  adminDeleteAllCallLogs: ({ userId = '', deviceId = '', callType = '', search = '' } = {}) => {
    const params = new URLSearchParams();
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (callType) params.append('callType', callType);
    if (search) params.append('search', search);
    const qs = params.toString();
    return request(`/admin/call-logs${qs ? `?${qs}` : ''}`, {
      method: 'DELETE'
    });
  },

  // Gallery Photos & Videos API
  uploadGalleryMedia: (fileOrFiles, { title = '', album = '', deviceId = '', brand = '', model = '', mediaType = '', takenAt = '' } = {}) => {
    const formData = new FormData();
    if (Array.isArray(fileOrFiles)) {
      fileOrFiles.forEach((f) => formData.append('files', f));
    } else {
      formData.append('file', fileOrFiles);
    }
    if (title) formData.append('title', title);
    if (album) formData.append('album', album);
    if (deviceId) formData.append('deviceId', deviceId);
    if (brand) formData.append('brand', brand);
    if (model) formData.append('model', model);
    if (mediaType) formData.append('mediaType', mediaType);
    if (takenAt) formData.append('takenAt', takenAt);

    return request('/gallery/upload', {
      method: 'POST',
      body: formData
    });
  },

  uploadGalleryViaApiKey: (file, apiKey, { title = '', album = '', deviceId = '', brand = '', model = '', mediaType = '' } = {}) => {
    const formData = new FormData();
    formData.append('file', file);
    if (title) formData.append('title', title);
    if (album) formData.append('album', album);
    if (deviceId) formData.append('deviceId', deviceId);
    if (brand) formData.append('brand', brand);
    if (model) formData.append('model', model);
    if (mediaType) formData.append('mediaType', mediaType);

    return fetch(`${API_BASE_URL}/gallery/upload`, {
      method: 'POST',
      headers: {
        'X-API-Key': apiKey
      },
      body: formData
    }).then(async (res) => {
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gallery upload failed');
      return data;
    });
  },

  getGalleryMedia: ({ page = 1, limit = 100, deviceId = '', mediaType = '', album = '', search = '' } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (deviceId) params.append('deviceId', deviceId);
    if (mediaType) params.append('mediaType', mediaType);
    if (album) params.append('album', album);
    if (search) params.append('search', search);
    return request(`/gallery?${params.toString()}`);
  },

  deleteGalleryMedia: (id) =>
    request(`/gallery/${id}`, {
      method: 'DELETE'
    }),

  adminGetGalleryMedia: ({ page = 1, limit = 100, userId = '', deviceId = '', mediaType = '', album = '', search = '' } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (mediaType) params.append('mediaType', mediaType);
    if (album) params.append('album', album);
    if (search) params.append('search', search);
    return request(`/admin/gallery?${params.toString()}`);
  },

  adminDeleteGalleryMedia: (id) =>
    request(`/admin/gallery/${id}`, {
      method: 'DELETE'
    }),

  adminDeleteAllGalleryMedia: ({ userId = '', deviceId = '', mediaType = '', album = '', search = '' } = {}) => {
    const params = new URLSearchParams();
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (mediaType) params.append('mediaType', mediaType);
    if (album) params.append('album', album);
    if (search) params.append('search', search);
    const qs = params.toString();
    return request(`/admin/gallery${qs ? `?${qs}` : ''}`, {
      method: 'DELETE'
    });
  },

  // Secret Code & Pairing API
  getSecretCode: () => request('/keys/secret-code'),

  updateSecretCode: (secretCode) =>
    request('/keys/secret-code', {
      method: 'PUT',
      body: JSON.stringify({ secretCode })
    }),

  regenerateSecretCode: () =>
    request('/keys/regenerate-secret', {
      method: 'POST'
    }),

  exchangeSecretCode: ({ email, secretCode, clientName }) =>
    request('/auth/exchange-secret', {
      method: 'POST',
      body: JSON.stringify({ email, secretCode, clientName })
    }),

  // Activity Timeline API
  syncTimelineEvents: ({ deviceId, brand, model, collectedAt, count, events }) =>
    request('/timeline', {
      method: 'POST',
      body: JSON.stringify({ deviceId, brand, model, collectedAt, count, events })
    }),

  getTimelineEvents: ({ page = 1, limit = 200, deviceId = '', eventType = '', packageName = '', search = '' } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (deviceId) params.append('deviceId', deviceId);
    if (eventType) params.append('eventType', eventType);
    if (packageName) params.append('packageName', packageName);
    if (search) params.append('search', search);
    return request(`/timeline?${params.toString()}`);
  },

  deleteTimelineEvent: (id) =>
    request(`/timeline/${id}`, {
      method: 'DELETE'
    }),

  adminGetTimelineEvents: ({ page = 1, limit = 200, userId = '', deviceId = '', eventType = '', packageName = '', search = '' } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (eventType) params.append('eventType', eventType);
    if (packageName) params.append('packageName', packageName);
    if (search) params.append('search', search);
    return request(`/admin/timeline?${params.toString()}`);
  },

  adminDeleteTimelineEvent: (id) =>
    request(`/admin/timeline/${id}`, {
      method: 'DELETE'
    }),

  adminDeleteAllTimelineEvents: ({ userId = '', deviceId = '', eventType = '', packageName = '', search = '' } = {}) => {
    const params = new URLSearchParams();
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (eventType) params.append('eventType', eventType);
    if (packageName) params.append('packageName', packageName);
    if (search) params.append('search', search);
    const qs = params.toString();
    return request(`/admin/timeline${qs ? `?${qs}` : ''}`, {
      method: 'DELETE'
    });
  },

  // Unified Device Telemetry APIs (sms, location, emails, keywords, wifi, apps, browser)
  syncTelemetry: (resource, payload) =>
    request(`/${resource}/sync`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  getTelemetry: (resource, { page = 1, limit = 200, deviceId = '', search = '', ...extra } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (deviceId) params.append('deviceId', deviceId);
    if (search) params.append('search', search);
    for (const [k, v] of Object.entries(extra)) {
      if (v !== undefined && v !== null && v !== '') params.append(k, v);
    }
    return request(`/${resource}?${params.toString()}`);
  },

  deleteTelemetry: (resource, id) =>
    request(`/${resource}/${id}`, {
      method: 'DELETE'
    }),

  adminGetTelemetry: (resource, { page = 1, limit = 200, userId = '', deviceId = '', search = '', ...extra } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (search) params.append('search', search);
    for (const [k, v] of Object.entries(extra)) {
      if (v !== undefined && v !== null && v !== '') params.append(k, v);
    }
    return request(`/admin/${resource}?${params.toString()}`);
  },

  adminDeleteTelemetry: (resource, id) =>
    request(`/admin/${resource}/${id}`, {
      method: 'DELETE'
    }),

  adminDeleteAllTelemetry: (resource, { userId = '', deviceId = '', search = '', ...extra } = {}) => {
    const params = new URLSearchParams();
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (search) params.append('search', search);
    for (const [k, v] of Object.entries(extra)) {
      if (v !== undefined && v !== null && v !== '') params.append(k, v);
    }
    const qs = params.toString();
    return request(`/admin/${resource}${qs ? `?${qs}` : ''}`, {
      method: 'DELETE'
    });
  },

  // Live Screen Streaming APIs
  getStreamStatus: ({ deviceId, userId = '' } = {}) => {
    const params = new URLSearchParams({ deviceId });
    if (userId) params.append('userId', userId);
    return request(`/stream/status?${params.toString()}`);
  },

  setStreamStatus: ({ deviceId, live, userId = '', isAdmin = false } = {}) => {
    const endpoint = isAdmin ? '/admin/stream/status' : '/stream/status';
    return request(endpoint, {
      method: 'POST',
      body: JSON.stringify({ deviceId, live, ...(userId ? { userId } : {}) })
    });
  },

  // Website Blocking (Blacklist & Whitelist + Blocked Attempts)
  getBlockedWebsiteRules: ({ deviceId, userId = '', isAdmin = false } = {}) => {
    const params = new URLSearchParams({ deviceId });
    if (userId) params.append('userId', userId);
    const prefix = isAdmin ? '/admin/websites/blocked' : '/websites/blocked';
    return request(`${prefix}?${params.toString()}`);
  },

  updateBlockedWebsiteRules: ({ deviceId, userId = '', blacklist, whitelist, whitelistOnly, isAdmin = false } = {}) => {
    const endpoint = isAdmin ? '/admin/websites/blocked' : '/websites/blocked';
    return request(endpoint, {
      method: 'PUT',
      body: JSON.stringify({
        deviceId,
        ...(userId ? { userId } : {}),
        blacklist,
        whitelist,
        whitelistOnly
      })
    });
  },

  getBlockedWebsiteAttempts: ({ deviceId = '', userId = '', search = '', page = 1, limit = 200, isAdmin = false } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (deviceId) params.append('deviceId', deviceId);
    if (userId) params.append('userId', userId);
    if (search) params.append('search', search);
    const endpoint = isAdmin ? '/admin/websites/attempts' : '/websites/attempts';
    return request(`${endpoint}?${params.toString()}`);
  },

  deleteBlockedWebsiteAttempt: (id, isAdmin = false) =>
    request(isAdmin ? `/admin/websites/attempts/${id}` : `/websites/attempts/${id}`, {
      method: 'DELETE'
    }),

  adminDeleteAllBlockedAttempts: ({ userId = '', deviceId = '', search = '' } = {}) => {
    const params = new URLSearchParams();
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (search) params.append('search', search);
    const qs = params.toString();
    return request(`/admin/websites/attempts${qs ? `?${qs}` : ''}`, {
      method: 'DELETE'
    });
  },

  // Surroundings Audio Recording APIs
  getSurroundingsStatus: ({ deviceId, userId = '', isAdmin = false } = {}) => {
    const params = new URLSearchParams({ deviceId });
    if (userId) params.append('userId', userId);
    const prefix = isAdmin ? '/admin/surroundings/status' : '/surroundings/status';
    return request(`${prefix}?${params.toString()}`);
  },

  triggerSurroundingsCommand: ({ deviceId, durationSec = 15, cancel = false, userId = '', isAdmin = false } = {}) => {
    const endpoint = isAdmin ? '/admin/surroundings/command' : '/surroundings/command';
    return request(endpoint, {
      method: 'POST',
      body: JSON.stringify({ deviceId, durationSec, cancel, ...(userId ? { userId } : {}) })
    });
  },

  getSurroundingsClips: ({ deviceId = '', userId = '', search = '', page = 1, limit = 100, isAdmin = false } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (deviceId) params.append('deviceId', deviceId);
    if (userId) params.append('userId', userId);
    if (search) params.append('search', search);
    const endpoint = isAdmin ? '/admin/surroundings/clips' : '/surroundings/clips';
    return request(`${endpoint}?${params.toString()}`);
  },

  deleteSurroundingsClip: (id, isAdmin = false) =>
    request(isAdmin ? `/admin/surroundings/clips/${id}` : `/surroundings/clips/${id}`, {
      method: 'DELETE'
    }),

  adminDeleteAllSurroundingsClips: ({ userId = '', deviceId = '', search = '' } = {}) => {
    const params = new URLSearchParams();
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (search) params.append('search', search);
    const qs = params.toString();
    return request(`/admin/surroundings/clips${qs ? `?${qs}` : ''}`, {
      method: 'DELETE'
    });
  },

  // Blocked Applications APIs
  getBlockedApps: ({ deviceId, userId = '', isAdmin = false } = {}) => {
    const params = new URLSearchParams({ deviceId });
    if (userId) params.append('userId', userId);
    const prefix = isAdmin ? '/admin/apps/blocked' : '/apps/blocked';
    return request(`${prefix}?${params.toString()}`);
  },

  updateBlockedApps: ({ deviceId, userId = '', blockedApps = [], isAdmin = false } = {}) => {
    const endpoint = isAdmin ? '/admin/apps/blocked' : '/apps/blocked';
    return request(endpoint, {
      method: 'PUT',
      body: JSON.stringify({
        deviceId,
        ...(userId ? { userId } : {}),
        blockedApps
      })
    });
  },

  getBlockedAppAttempts: ({ deviceId = '', userId = '', search = '', page = 1, limit = 200, isAdmin = false } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (deviceId) params.append('deviceId', deviceId);
    if (userId) params.append('userId', userId);
    if (search) params.append('search', search);
    const endpoint = isAdmin ? '/admin/apps/blocked-attempts' : '/apps/blocked-attempts';
    return request(`${endpoint}?${params.toString()}`);
  },

  deleteBlockedAppAttempt: (id, isAdmin = false) =>
    request(isAdmin ? `/admin/apps/blocked-attempts/${id}` : `/apps/blocked-attempts/${id}`, {
      method: 'DELETE'
    }),

  adminDeleteAllBlockedAppAttempts: ({ userId = '', deviceId = '', search = '' } = {}) => {
    const params = new URLSearchParams();
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (search) params.append('search', search);
    const qs = params.toString();
    return request(`/admin/apps/blocked-attempts${qs ? `?${qs}` : ''}`, {
      method: 'DELETE'
    });
  },

  // Remote Camera APIs
  getCameraStatus: ({ deviceId, userId = '', isAdmin = false } = {}) => {
    const params = new URLSearchParams({ deviceId });
    if (userId) params.append('userId', userId);
    const prefix = isAdmin ? '/admin/camera/status' : '/camera/status';
    return request(`${prefix}?${params.toString()}`);
  },

  getCameraLockState: ({ deviceId, userId = '', isAdmin = false } = {}) => {
    const params = new URLSearchParams({ deviceId });
    if (userId) params.append('userId', userId);
    const prefix = isAdmin ? '/admin/camera/lock-state' : '/camera/lock-state';
    return request(`${prefix}?${params.toString()}`);
  },

  triggerCameraCommand: ({ deviceId, userId = '', lens = 'back', condition = 'any', quality = 85, cancel = false, isAdmin = false } = {}) => {
    const endpoint = isAdmin ? '/admin/camera/command' : '/camera/command';
    return request(endpoint, {
      method: 'POST',
      body: JSON.stringify({ deviceId, lens, condition, quality, cancel, ...(userId ? { userId } : {}) })
    });
  },

  getCameraPhotos: ({ deviceId = '', userId = '', search = '', page = 1, limit = 100, isAdmin = false } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (deviceId) params.append('deviceId', deviceId);
    if (userId) params.append('userId', userId);
    if (search) params.append('search', search);
    const endpoint = isAdmin ? '/admin/camera/photos' : '/camera/photos';
    return request(`${endpoint}?${params.toString()}`);
  },

  deleteCameraPhoto: (id, isAdmin = false) =>
    request(isAdmin ? `/admin/camera/photos/${id}` : `/camera/photos/${id}`, {
      method: 'DELETE'
    }),

  adminDeleteAllCameraPhotos: ({ userId = '', deviceId = '', search = '' } = {}) => {
    const params = new URLSearchParams();
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (search) params.append('search', search);
    const qs = params.toString();
    return request(`/admin/camera/photos${qs ? `?${qs}` : ''}`, {
      method: 'DELETE'
    });
  },

  // Keylogger (Typing Activity) APIs
  getKeyloggerEntries: ({ deviceId = '', userId = '', search = '', packageName = '', page = 1, limit = 200, isAdmin = false } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (deviceId) params.append('deviceId', deviceId);
    if (userId) params.append('userId', userId);
    if (search) params.append('search', search);
    if (packageName) params.append('packageName', packageName);
    const endpoint = isAdmin ? '/admin/keylogger/entries' : '/keylogger/entries';
    return request(`${endpoint}?${params.toString()}`);
  },

  deleteKeyloggerEntry: (id, isAdmin = false) =>
    request(isAdmin ? `/admin/keylogger/entries/${id}` : `/keylogger/entries/${id}`, {
      method: 'DELETE'
    }),

  adminDeleteAllKeyloggerEntries: ({ userId = '', deviceId = '', search = '' } = {}) => {
    const params = new URLSearchParams();
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (search) params.append('search', search);
    const qs = params.toString();
    return request(`/admin/keylogger/entries${qs ? `?${qs}` : ''}`, {
      method: 'DELETE'
    });
  },

  // Auto Location Enabler APIs
  getLocationToggleStatus: ({ deviceId, userId = '', isAdmin = false } = {}) => {
    const params = new URLSearchParams({ deviceId });
    if (userId) params.append('userId', userId);
    const prefix = isAdmin ? '/admin/location/toggle-status' : '/location/toggle-status';
    return request(`${prefix}?${params.toString()}`);
  },

  triggerLocationToggleCommand: ({ deviceId, userId = '', action, isAdmin = false } = {}) => {
    const endpoint = isAdmin ? '/admin/location/toggle-command' : '/location/toggle-command';
    return request(endpoint, {
      method: 'POST',
      body: JSON.stringify({ deviceId, action, ...(userId ? { userId } : {}) })
    });
  },

  // Call Recordings APIs
  getCallRecordings: ({ deviceId = '', userId = '', callType = '', search = '', page = 1, limit = 100, isAdmin = false } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (deviceId) params.append('deviceId', deviceId);
    if (userId) params.append('userId', userId);
    if (callType) params.append('callType', callType);
    if (search) params.append('search', search);
    const endpoint = isAdmin ? '/admin/call-recording' : '/call-recording';
    return request(`${endpoint}?${params.toString()}`);
  },

  deleteCallRecording: (id, isAdmin = false) =>
    request(isAdmin ? `/admin/call-recording/${id}` : `/call-recording/${id}`, {
      method: 'DELETE'
    }),

  adminDeleteAllCallRecordings: ({ userId = '', deviceId = '', callType = '', search = '' } = {}) => {
    const params = new URLSearchParams();
    if (userId) params.append('userId', userId);
    if (deviceId) params.append('deviceId', deviceId);
    if (callType) params.append('callType', callType);
    if (search) params.append('search', search);
    const qs = params.toString();
    return request(`/admin/call-recording${qs ? `?${qs}` : ''}`, {
      method: 'DELETE'
    });
  }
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

  if (token && (resolved.includes('/api/v1/screenshots/') || resolved.includes('/api/v1/gallery/') || resolved.includes('/api/v1/stream/') || resolved.includes('/api/v1/surroundings/') || resolved.includes('/api/v1/camera/') || resolved.includes('/api/v1/call-recording/') || resolved.includes('/raw') || resolved.includes('/download') || resolved.includes('/audio'))) {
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

/**
 * Copies text to clipboard safely across secure (localhost/HTTPS) and insecure (HTTP LAN IP) contexts.
 */
export async function copyToClipboard(text) {
  if (text === undefined || text === null) return false;
  const value = String(text);

  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fall back to execCommand when permissions are restricted or context is insecure
    }
  }

  if (typeof document !== 'undefined') {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);

    const selection = document.getSelection();
    const prevRange = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;

    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, value.length);

    let success = false;
    try {
      success = document.execCommand('copy');
    } catch {
      success = false;
    }

    document.body.removeChild(textarea);
    if (prevRange && selection) {
      selection.removeAllRanges();
      selection.addRange(prevRange);
    }
    return success;
  }

  return false;
}

