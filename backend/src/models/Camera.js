const crypto = require('node:crypto');
const db = require('../config/database');
const { normalizeDeviceId, buildWhereClause } = require('../utils/telemetryHelper');

const ALLOWED_LENSES = new Set(['front', 'back']);

function canonicalDeviceKey(deviceId) {
  return normalizeDeviceId(deviceId) || '__unknown__';
}

function generateRequestId() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const hex = crypto.randomBytes(3).toString('hex');
  return `cam_${y}${m}${d}_${hex}`;
}

function normalizeLens(val, fallback = 'back') {
  if (val === undefined || val === null || String(val).trim() === '') return fallback;
  const clean = String(val).trim().toLowerCase();
  if (!ALLOWED_LENSES.has(clean)) {
    throw new Error(`Invalid lens "${val}". Allowed values: front, back.`);
  }
  return clean;
}

function normalizeQuality(val) {
  if (val === undefined || val === null || String(val).trim() === '') return 85;
  const num = Number.parseInt(val, 10);
  if (!Number.isFinite(num) || num < 1 || num > 100) {
    throw new Error(`Invalid quality "${val}". Expected integer 1..100.`);
  }
  return num;
}

class Camera {
  static getPendingRequest(userId, deviceId) {
    if (!userId) return null;
    const key = canonicalDeviceKey(deviceId);
    return db.prepare(`
      SELECT * FROM camera_requests
      WHERE user_id = ? AND device_id = ? AND status = 'pending'
      ORDER BY created_at DESC
      LIMIT 1
    `).get(userId, key) || null;
  }

  static findRequestByRequestId(requestId) {
    if (!requestId) return null;
    return db.prepare(`
      SELECT * FROM camera_requests
      WHERE request_id = ?
      LIMIT 1
    `).get(String(requestId).trim()) || null;
  }

  static triggerCapture({ userId, deviceId, lens = 'back', quality = 85 }) {
    if (!userId) throw new Error('User ID is required');
    const key = canonicalDeviceKey(deviceId);
    const cleanLens = normalizeLens(lens);
    const cleanQuality = normalizeQuality(quality);
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE camera_requests
      SET status = 'cancelled'
      WHERE user_id = ? AND device_id = ? AND status = 'pending'
    `).run(userId, key);

    const id = crypto.randomUUID();
    const requestId = generateRequestId();

    db.prepare(`
      INSERT INTO camera_requests (
        id, request_id, user_id, device_id, lens, quality, status, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
    `).run(id, requestId, userId, key, cleanLens, cleanQuality, now);

    return this.getPendingRequest(userId, key);
  }

  static cancelCapture({ userId, deviceId }) {
    if (!userId) throw new Error('User ID is required');
    const key = canonicalDeviceKey(deviceId);
    const res = db.prepare(`
      UPDATE camera_requests
      SET status = 'cancelled'
      WHERE user_id = ? AND device_id = ? AND status = 'pending'
    `).run(userId, key);
    return res.changes || 0;
  }

  static markRequestUploaded(requestId) {
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE camera_requests
      SET status = 'uploaded', uploaded_at = ?
      WHERE request_id = ?
    `).run(now, String(requestId).trim());
  }

  static createPhoto({
    userId,
    apiKeyId = null,
    deviceId,
    requestId,
    photoId,
    brand = null,
    model = null,
    lens = 'back',
    filename,
    originalName = null,
    mimeType = 'image/jpeg',
    sizeBytes = 0,
    width = 0,
    height = 0,
    timestamp = null
  }) {
    const key = canonicalDeviceKey(deviceId);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const cleanTs = Number.isFinite(Number(timestamp)) && Number(timestamp) > 0
      ? Math.trunc(Number(timestamp))
      : Date.now();
    const cleanWidth = Math.max(0, Number.parseInt(width, 10) || 0);
    const cleanHeight = Math.max(0, Number.parseInt(height, 10) || 0);
    const cleanLens = ALLOWED_LENSES.has(String(lens || '').trim().toLowerCase())
      ? String(lens).trim().toLowerCase()
      : 'back';

    db.exec('BEGIN');
    try {
      db.prepare(`
        INSERT INTO camera_photos (
          id, photo_id, request_id, user_id, api_key_id, device_id, brand, model,
          lens, filename, original_name, mime_type, size_bytes, width, height,
          event_timestamp, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        photoId,
        String(requestId).trim(),
        userId,
        apiKeyId,
        key,
        brand && String(brand).trim() ? String(brand).trim() : null,
        model && String(model).trim() ? String(model).trim() : null,
        cleanLens,
        filename,
        originalName || filename,
        mimeType || 'image/jpeg',
        Math.max(0, Number.parseInt(sizeBytes, 10) || 0),
        cleanWidth,
        cleanHeight,
        cleanTs,
        now
      );

      this.markRequestUploaded(requestId);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return this.findPhotoByIdentifier(id);
  }

  static findPhotoByIdentifier(idOrPhotoId) {
    if (!idOrPhotoId) return null;
    return db.prepare(`
      SELECT t.*, k.name as key_name, k.key_prefix, u.name as user_name, u.email as user_email
      FROM camera_photos t
      LEFT JOIN api_keys k ON k.id = t.api_key_id
      LEFT JOIN users u ON u.id = t.user_id
      WHERE t.id = ? OR t.photo_id = ?
      LIMIT 1
    `).get(idOrPhotoId, idOrPhotoId) || null;
  }

  static findPhotoByRequestId(requestId) {
    if (!requestId) return null;
    return db.prepare(`
      SELECT * FROM camera_photos WHERE request_id = ? LIMIT 1
    `).get(String(requestId).trim()) || null;
  }

  static queryPhotos({ userId = null, query = {}, limit = 100, page = 1, includeUser = false } = {}) {
    const { whereClause, params } = buildWhereClause({
      alias: 't',
      userId,
      deviceId: query.deviceId || null,
      search: query.search || null,
      searchColumns: ['t.photo_id', 't.request_id', 't.lens', 't.brand', 't.model', 't.device_id'],
      includeUserSearch: includeUser
    });

    const offset = (Math.max(1, page) - 1) * limit;
    const selectUser = includeUser ? ', u.name as user_name, u.email as user_email' : '';
    const joinUser = includeUser ? 'LEFT JOIN users u ON u.id = t.user_id' : '';

    const rows = db.prepare(`
      SELECT t.*, k.name as key_name, k.key_prefix ${selectUser}
      FROM camera_photos t
      LEFT JOIN api_keys k ON k.id = t.api_key_id
      ${joinUser}
      WHERE ${whereClause}
      ORDER BY t.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset);

    const countRow = db.prepare(`
      SELECT COUNT(*) as count
      FROM camera_photos t
      ${joinUser}
      WHERE ${whereClause}
    `).get(...params);

    return { rows, total: countRow ? countRow.count : 0 };
  }

  static findPhotosForAdminDelete(query = {}) {
    const { whereClause, params } = buildWhereClause({
      alias: 't',
      userId: query.userId || null,
      deviceId: query.deviceId || null,
      search: query.search || null,
      searchColumns: ['t.photo_id', 't.request_id', 't.device_id'],
      includeUserSearch: true
    });
    return db.prepare(`
      SELECT t.*
      FROM camera_photos t
      LEFT JOIN users u ON u.id = t.user_id
      WHERE ${whereClause}
    `).all(...params);
  }

  static deletePhoto(idOrPhotoId, userId = null) {
    if (userId) {
      const res = db.prepare('DELETE FROM camera_photos WHERE (id = ? OR photo_id = ?) AND user_id = ?').run(idOrPhotoId, idOrPhotoId, userId);
      return res.changes > 0;
    }
    const res = db.prepare('DELETE FROM camera_photos WHERE id = ? OR photo_id = ?').run(idOrPhotoId, idOrPhotoId);
    return res.changes > 0;
  }

  static deleteManyPhotosAdmin(query = {}) {
    const { whereClause, params } = buildWhereClause({
      alias: 't',
      userId: query.userId || null,
      deviceId: query.deviceId || null,
      search: query.search || null,
      searchColumns: ['t.photo_id', 't.request_id', 't.device_id'],
      includeUserSearch: true
    });

    const res = db.prepare(`
      DELETE FROM camera_photos
      WHERE id IN (
        SELECT t.id
        FROM camera_photos t
        LEFT JOIN users u ON u.id = t.user_id
        WHERE ${whereClause}
      )
    `).run(...params);
    return res.changes || 0;
  }
}

module.exports = Camera;
