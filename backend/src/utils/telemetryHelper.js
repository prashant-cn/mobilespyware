function normalizeDeviceId(deviceId) {
  if (deviceId === undefined || deviceId === null) return null;
  const cleaned = String(deviceId).trim();
  if (!cleaned || cleaned === '__unknown__' || cleaned === 'unknown' || cleaned === '__unassigned__') {
    return null;
  }
  return cleaned;
}

function parseTimestamp(timestamp, dateStr, fallbackNow = false) {
  if (timestamp !== undefined && timestamp !== null && String(timestamp).trim() !== '') {
    const num = Number(timestamp);
    if (!Number.isFinite(num) || num <= 0) {
      throw new Error(`Invalid timestamp value: "${timestamp}"`);
    }
    return Math.trunc(num);
  }
  if (dateStr !== undefined && dateStr !== null && String(dateStr).trim() !== '') {
    const raw = String(dateStr).trim();
    const isoCandidate = raw.includes(' ') && !raw.includes('T') ? raw.replace(' ', 'T') : raw;
    const parsed = Date.parse(isoCandidate);
    if (Number.isNaN(parsed)) {
      const fallback = Date.parse(raw);
      if (Number.isNaN(fallback)) {
        throw new Error(`Invalid date value: "${dateStr}"`);
      }
      return fallback;
    }
    return parsed;
  }
  if (fallbackNow) {
    return Date.now();
  }
  throw new Error('Either "timestamp" or "date" is required');
}

function normalizeCollectedAt(collectedAt) {
  if (collectedAt === undefined || collectedAt === null || String(collectedAt).trim() === '') {
    return new Date().toISOString();
  }
  const num = Number(collectedAt);
  if (Number.isFinite(num) && String(collectedAt).trim() === String(num)) {
    const d = new Date(num);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  const d = new Date(collectedAt);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`Invalid collectedAt value: "${collectedAt}"`);
  }
  return d.toISOString();
}

function formatDateFallback(dateStr, timestampMs) {
  if (dateStr !== undefined && dateStr !== null && String(dateStr).trim() !== '') {
    return String(dateStr).trim();
  }
  return new Date(timestampMs).toISOString();
}

const PLACEHOLDER_BSSIDS = new Set(['00:00:00:00:00:00', '02:00:00:00:00:00', 'ff:ff:ff:ff:ff:ff']);

function extractDayKey(dateStr, timestampMs) {
  const raw = dateStr !== undefined && dateStr !== null ? String(dateStr).trim() : '';
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const ts = Number(timestampMs);
  const d = Number.isFinite(ts) && ts > 0 ? new Date(ts) : new Date();
  return Number.isNaN(d.getTime()) ? new Date().toISOString().slice(0, 10) : d.toISOString().slice(0, 10);
}

function isPlaceholderBssid(bssid) {
  if (!bssid || !String(bssid).trim()) return true;
  return PLACEHOLDER_BSSIDS.has(String(bssid).trim().toLowerCase());
}

function deviceSqlCondition(alias, cleanDeviceId) {
  const prefix = alias ? `${alias}.` : '';
  return cleanDeviceId
    ? `${prefix}device_id = ?`
    : `(${prefix}device_id IS NULL OR TRIM(${prefix}device_id) = '' OR ${prefix}device_id = '__unknown__')`;
}

function buildWhereClause({
  alias = 't',
  userId = null,
  deviceId = null,
  filters = [],
  search = null,
  searchColumns = [],
  includeUserSearch = false
} = {}) {
  const conditions = [];
  const params = [];
  const p = alias ? `${alias}.` : '';

  if (userId) {
    conditions.push(`${p}user_id = ?`);
    params.push(userId);
  }

  if (deviceId !== undefined && deviceId !== null && String(deviceId).trim() !== '') {
    const d = String(deviceId).trim();
    if (d === '__unknown__' || d === 'unknown' || d === '__unassigned__' || d === 'unassigned') {
      conditions.push(`(${p}device_id IS NULL OR TRIM(${p}device_id) = '' OR ${p}device_id = '__unknown__')`);
    } else {
      conditions.push(`${p}device_id = ?`);
      params.push(d);
    }
  }

  for (const f of filters) {
    if (f && f.sql) {
      conditions.push(f.sql);
      if (Array.isArray(f.params)) params.push(...f.params);
    }
  }

  if (search && String(search).trim() && searchColumns.length > 0) {
    const term = `%${String(search).trim()}%`;
    const fields = searchColumns.map((col) => `${col} LIKE ?`);
    for (let i = 0; i < searchColumns.length; i += 1) params.push(term);
    if (includeUserSearch) {
      fields.push('u.name LIKE ?', 'u.email LIKE ?');
      params.push(term, term);
    }
    conditions.push(`(${fields.join(' OR ')})`);
  }

  return {
    whereClause: conditions.length > 0 ? conditions.join(' AND ') : '1=1',
    params
  };
}

function formatCommonMeta(row) {
  return {
    deviceId: row.device_id || null,
    brand: row.brand || null,
    model: row.model || null,
    apiKey: row.key_prefix ? { name: row.key_name, prefix: row.key_prefix } : null,
    owner: row.user_id
      ? { id: row.user_id, name: row.user_name || null, email: row.user_email || null }
      : null,
    createdAt: row.created_at
  };
}

module.exports = {
  normalizeDeviceId,
  parseTimestamp,
  normalizeCollectedAt,
  formatDateFallback,
  extractDayKey,
  isPlaceholderBssid,
  deviceSqlCondition,
  buildWhereClause,
  formatCommonMeta
};
