const fs = require('node:fs');
const path = require('node:path');
const db = require('../config/database');
const { uploadDir, sanitizeFolder } = require('./fileHelper');

const MEDIA_SIZE_TABLES = [
  { key: 'screenshotsBytes', table: 'screenshots' },
  { key: 'galleryBytes', table: 'gallery_media' },
  { key: 'surroundingsBytes', table: 'surroundings_clips' },
  { key: 'cameraBytes', table: 'camera_photos' },
  { key: 'callRecordingsBytes', table: 'call_recordings' }
];

// Text / telemetry / rule tables: count UTF-8 byte lengths of payload columns + 32B row metadata overhead
const TELEMETRY_BYTE_TABLES = [
  { table: 'notifications', cols: ['content', 'package_name', 'brand', 'model'] },
  { table: 'contacts', cols: ['name', 'phone_number', 'email', 'company', 'notes'] },
  { table: 'call_logs', cols: ['phone_number', 'contact_name', 'call_type', 'sim_slot'] },
  { table: 'timeline_events', cols: ['package_name', 'app_name', 'class_name', 'event_type', 'event_date'] },
  { table: 'sms_messages', cols: ['address', 'body', 'sms_type', 'event_date'] },
  { table: 'device_locations', cols: ['provider', 'event_date'] },
  { table: 'device_emails', cols: ['source', 'email', 'owner_name', 'account_type', 'recipient', 'subject', 'body', 'event_date'] },
  { table: 'keyword_matches', cols: ['keyword', 'detected_in', 'message', 'event_date'] },
  { table: 'wifi_networks', cols: ['ssid', 'bssid', 'capabilities', 'event_date'] },
  { table: 'installed_apps', cols: ['package_name', 'app_name', 'version_name'] },
  { table: 'browser_history', cols: ['title', 'url', 'browser_package', 'entry_type', 'event_date'] },
  { table: 'blocked_website_attempts', cols: ['domain', 'url', 'browser_package', 'event_date'] },
  { table: 'website_rules', cols: ['blacklist_json', 'whitelist_json'] },
  { table: 'blocked_app_attempts', cols: ['package_name', 'app_name', 'event_date'] },
  { table: 'blocked_app_rules', cols: ['blocked_apps_json'] },
  { table: 'surroundings_requests', cols: ['request_id', 'status'] },
  { table: 'camera_requests', cols: ['request_id', 'lens', 'condition', 'status'] },
  { table: 'device_lock_states', cols: ['device_id'] },
  { table: 'keylogger_entries', cols: ['package_name', 'app_name', 'field_hint', 'text', 'event_date'] },
  { table: 'location_toggle_commands', cols: ['desired_action', 'status', 'completed_action'] }
];

function emptyBucket() {
  return {
    totalBytes: 0,
    screenshotsBytes: 0,
    galleryBytes: 0,
    surroundingsBytes: 0,
    cameraBytes: 0,
    callRecordingsBytes: 0,
    streamBytes: 0,
    telemetryBytes: 0
  };
}

function addToBucket(map, mapKey, field, bytes) {
  const numeric = Number(bytes) || 0;
  if (numeric <= 0) return;
  if (!map.has(mapKey)) {
    map.set(mapKey, emptyBucket());
  }
  const bucket = map.get(mapKey);
  bucket[field] += numeric;
  bucket.totalBytes += numeric;
}

function buildTelemetryBytesExpr(cols) {
  const parts = cols.map((c) => `LENGTH(CAST(COALESCE(${c}, '') AS BLOB))`);
  return `COALESCE(SUM(32 + ${parts.join(' + ')}), 0)`;
}

function normalizeDeviceKey(deviceId) {
  const trimmed = typeof deviceId === 'string' ? deviceId.trim() : '';
  return trimmed || '__unknown__';
}

function getStreamFrameByteSize(userId, deviceId) {
  const userFolder = sanitizeFolder(String(userId || ''), 'unknown_user');
  const deviceFolder = sanitizeFolder(deviceId, '__unknown__');
  const framePath = path.join(uploadDir, userFolder, deviceFolder, 'stream', 'latest.jpg');
  try {
    if (fs.existsSync(framePath)) {
      return fs.statSync(framePath).size || 0;
    }
  } catch {
    // Ignore transient unlink race
  }
  return 0;
}

function getStorageBreakdownByUser(targetUserId = '') {
  const map = new Map();
  const hasUserFilter = Boolean(targetUserId && String(targetUserId).trim());
  const uid = hasUserFilter ? String(targetUserId).trim() : null;

  for (const { key, table } of MEDIA_SIZE_TABLES) {
    const sql = hasUserFilter
      ? `SELECT user_id, COALESCE(SUM(size_bytes), 0) as total FROM ${table} WHERE user_id = ? GROUP BY user_id`
      : `SELECT user_id, COALESCE(SUM(size_bytes), 0) as total FROM ${table} GROUP BY user_id`;
    const rows = hasUserFilter ? db.prepare(sql).all(uid) : db.prepare(sql).all();
    for (const r of rows) {
      addToBucket(map, r.user_id, key, r.total);
    }
  }

  for (const spec of TELEMETRY_BYTE_TABLES) {
    const expr = buildTelemetryBytesExpr(spec.cols);
    const sql = hasUserFilter
      ? `SELECT user_id, ${expr} as total FROM ${spec.table} WHERE user_id = ? GROUP BY user_id`
      : `SELECT user_id, ${expr} as total FROM ${spec.table} GROUP BY user_id`;
    const rows = hasUserFilter ? db.prepare(sql).all(uid) : db.prepare(sql).all();
    for (const r of rows) {
      addToBucket(map, r.user_id, 'telemetryBytes', r.total);
    }
  }

  const streamSql = hasUserFilter
    ? `SELECT user_id, device_id FROM stream_sessions WHERE user_id = ?`
    : `SELECT user_id, device_id FROM stream_sessions`;
  const streamRows = hasUserFilter ? db.prepare(streamSql).all(uid) : db.prepare(streamSql).all();
  for (const s of streamRows) {
    addToBucket(map, s.user_id, 'streamBytes', getStreamFrameByteSize(s.user_id, s.device_id));
  }

  return map;
}

function getStorageBreakdownByDevice(targetUserId = '') {
  const map = new Map();
  const hasUserFilter = Boolean(targetUserId && String(targetUserId).trim());
  const uid = hasUserFilter ? String(targetUserId).trim() : null;

  for (const { key, table } of MEDIA_SIZE_TABLES) {
    const sql = hasUserFilter
      ? `SELECT user_id, COALESCE(NULLIF(TRIM(device_id), ''), '__unknown__') as dev_id, COALESCE(SUM(size_bytes), 0) as total FROM ${table} WHERE user_id = ? GROUP BY user_id, dev_id`
      : `SELECT user_id, COALESCE(NULLIF(TRIM(device_id), ''), '__unknown__') as dev_id, COALESCE(SUM(size_bytes), 0) as total FROM ${table} GROUP BY user_id, dev_id`;
    const rows = hasUserFilter ? db.prepare(sql).all(uid) : db.prepare(sql).all();
    for (const r of rows) {
      addToBucket(map, `${r.user_id}::${normalizeDeviceKey(r.dev_id)}`, key, r.total);
    }
  }

  for (const spec of TELEMETRY_BYTE_TABLES) {
    const expr = buildTelemetryBytesExpr(spec.cols);
    const sql = hasUserFilter
      ? `SELECT user_id, COALESCE(NULLIF(TRIM(device_id), ''), '__unknown__') as dev_id, ${expr} as total FROM ${spec.table} WHERE user_id = ? GROUP BY user_id, dev_id`
      : `SELECT user_id, COALESCE(NULLIF(TRIM(device_id), ''), '__unknown__') as dev_id, ${expr} as total FROM ${spec.table} GROUP BY user_id, dev_id`;
    const rows = hasUserFilter ? db.prepare(sql).all(uid) : db.prepare(sql).all();
    for (const r of rows) {
      addToBucket(map, `${r.user_id}::${normalizeDeviceKey(r.dev_id)}`, 'telemetryBytes', r.total);
    }
  }

  const streamSql = hasUserFilter
    ? `SELECT user_id, device_id FROM stream_sessions WHERE user_id = ?`
    : `SELECT user_id, device_id FROM stream_sessions`;
  const streamRows = hasUserFilter ? db.prepare(streamSql).all(uid) : db.prepare(streamSql).all();
  for (const s of streamRows) {
    const devKey = normalizeDeviceKey(s.device_id);
    addToBucket(map, `${s.user_id}::${devKey}`, 'streamBytes', getStreamFrameByteSize(s.user_id, devKey));
  }

  return map;
}

function getUserStorageSummary(userId) {
  if (!userId) return emptyBucket();
  const map = getStorageBreakdownByUser(userId);
  return map.get(String(userId)) || emptyBucket();
}

function getGlobalStorageSummary() {
  const perUser = getStorageBreakdownByUser();
  const summary = emptyBucket();
  for (const bucket of perUser.values()) {
    summary.screenshotsBytes += bucket.screenshotsBytes;
    summary.galleryBytes += bucket.galleryBytes;
    summary.surroundingsBytes += bucket.surroundingsBytes;
    summary.cameraBytes += bucket.cameraBytes;
    summary.callRecordingsBytes += bucket.callRecordingsBytes;
    summary.streamBytes += bucket.streamBytes;
    summary.telemetryBytes += bucket.telemetryBytes;
    summary.totalBytes += bucket.totalBytes;
  }
  return summary;
}

module.exports = {
  MEDIA_SIZE_TABLES,
  TELEMETRY_BYTE_TABLES,
  emptyBucket,
  getStorageBreakdownByUser,
  getStorageBreakdownByDevice,
  getUserStorageSummary,
  getGlobalStorageSummary
};
