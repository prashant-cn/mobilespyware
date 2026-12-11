const crypto = require('node:crypto');
const db = require('../config/database');
const { normalizeDeviceId, buildWhereClause, formatCommonMeta } = require('../utils/telemetryHelper');

const ALLOWED_DURATIONS = new Set([10, 15, 30, 60]);

function canonicalDeviceKey(deviceId) {
  return normalizeDeviceId(deviceId) || '__unknown__';
}

function generateRequestId() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const hex = crypto.randomBytes(3).toString('hex');
  return `srv_${y}${m}${d}_${hex}`;
}

function normalizeDurationSec(val) {
  if (val === undefined || val === null || String(val).trim() === '') return 15;
  const num = Number.parseInt(val, 10);
  if (!ALLOWED_DURATIONS.has(num)) {
    throw new Error(`Invalid durationSec "${val}". Allowed values: 10, 15, 30, 60.`);
  }
  return num;
}

class Surroundings {
  static getPendingRequest(userId, deviceId) {
    if (!userId) return null;
    const key = canonicalDeviceKey(deviceId);
    return db.prepare(`
      SELECT * FROM surroundings_requests
      WHERE user_id = ? AND device_id = ? AND status = 'pending'
      ORDER BY created_at DESC
      LIMIT 1
    `).get(userId, key) || null;
  }

  static findRequestByRequestId(requestId) {
    if (!requestId) return null;
    return db.prepare(`
      SELECT * FROM surroundings_requests
      WHERE request_id = ?
      LIMIT 1
    `).get(String(requestId).trim()) || null;
  }

  static triggerRecording({ userId, deviceId, durationSec = 15 }) {
    if (!userId) throw new Error('User ID is required');
    const key = canonicalDeviceKey(deviceId);
    const dur = normalizeDurationSec(durationSec);
    const now = new Date().toISOString();

    // Reuse existing pending request if already queued with different/same request, or replace old pending cleanly
    db.prepare(`
      UPDATE surroundings_requests
      SET status = 'cancelled'
      WHERE user_id = ? AND device_id = ? AND status = 'pending'
    `).run(userId, key);

    const id = crypto.randomUUID();
    const requestId = generateRequestId();

    db.prepare(`
      INSERT INTO surroundings_requests (
        id, request_id, user_id, device_id, duration_sec, status, created_at
      )
      VALUES (?, ?, ?, ?, ?, 'pending', ?)
    `).run(id, requestId, userId, key, dur, now);

    return this.getPendingRequest(userId, key);
  }

  static cancelRecording({ userId, deviceId }) {
    if (!userId) throw new Error('User ID is required');
    const key = canonicalDeviceKey(deviceId);
    const res = db.prepare(`
      UPDATE surroundings_requests
      SET status = 'cancelled'
      WHERE user_id = ? AND device_id = ? AND status = 'pending'
    `).run(userId, key);
    return res.changes || 0;
  }

  static markRequestUploaded(requestId) {
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE surroundings_requests
      SET status = 'uploaded', uploaded_at = ?
      WHERE request_id = ?
    `).run(now, String(requestId).trim());
  }

  static createClip({
    userId,
    apiKeyId = null,
    deviceId,
    requestId,
    clipId,
    brand = null,
    model = null,
    filename,
    originalName = null,
    mimeType = 'audio/mp4',
    sizeBytes = 0,
    durationMs = 0,
    sampleRate = 44100,
    timestamp = null
  }) {
    const key = canonicalDeviceKey(deviceId);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const cleanTs = Number.isFinite(Number(timestamp)) && Number(timestamp) > 0
      ? Math.trunc(Number(timestamp))
      : Date.now();
    const cleanDurationMs = Math.max(0, Number.parseInt(durationMs, 10) || 0);
    const cleanSampleRate = Math.max(8000, Number.parseInt(sampleRate, 10) || 44100);

    db.exec('BEGIN');
    try {
      db.prepare(`
        INSERT INTO surroundings_clips (
          id, clip_id, request_id, user_id, api_key_id, device_id, brand, model,
          filename, original_name, mime_type, size_bytes, duration_ms, sample_rate,
          event_timestamp, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        clipId,
        String(requestId).trim(),
        userId,
        apiKeyId,
        key,
        brand && String(brand).trim() ? String(brand).trim() : null,
        model && String(model).trim() ? String(model).trim() : null,
        filename,
        originalName || filename,
        mimeType || 'audio/mp4',
        Math.max(0, Number.parseInt(sizeBytes, 10) || 0),
        cleanDurationMs,
        cleanSampleRate,
        cleanTs,
        now
      );

      this.markRequestUploaded(requestId);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return this.findClipByIdentifier(id);
  }

  static findClipByIdentifier(idOrClipId) {
    if (!idOrClipId) return null;
    return db.prepare(`
      SELECT t.*, k.name as key_name, k.key_prefix, u.name as user_name, u.email as user_email
      FROM surroundings_clips t
      LEFT JOIN api_keys k ON k.id = t.api_key_id
      LEFT JOIN users u ON u.id = t.user_id
      WHERE t.id = ? OR t.clip_id = ?
      LIMIT 1
    `).get(idOrClipId, idOrClipId) || null;
  }

  static findClipByRequestId(requestId) {
    if (!requestId) return null;
    return db.prepare(`
      SELECT * FROM surroundings_clips WHERE request_id = ? LIMIT 1
    `).get(String(requestId).trim()) || null;
  }

  static queryClips({ userId = null, query = {}, limit = 100, page = 1, includeUser = false } = {}) {
    const { whereClause, params } = buildWhereClause({
      alias: 't',
      userId,
      deviceId: query.deviceId || null,
      search: query.search || null,
      searchColumns: ['t.clip_id', 't.request_id', 't.brand', 't.model', 't.device_id'],
      includeUserSearch: includeUser
    });

    const offset = (Math.max(1, page) - 1) * limit;
    const selectUser = includeUser ? ', u.name as user_name, u.email as user_email' : '';
    const joinUser = includeUser ? 'LEFT JOIN users u ON u.id = t.user_id' : '';

    const rows = db.prepare(`
      SELECT t.*, k.name as key_name, k.key_prefix ${selectUser}
      FROM surroundings_clips t
      LEFT JOIN api_keys k ON k.id = t.api_key_id
      ${joinUser}
      WHERE ${whereClause}
      ORDER BY t.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset);

    const countRow = db.prepare(`
      SELECT COUNT(*) as count
      FROM surroundings_clips t
      ${joinUser}
      WHERE ${whereClause}
    `).get(...params);

    return { rows, total: countRow ? countRow.count : 0 };
  }

  static findClipsForAdminDelete(query = {}) {
    const { whereClause, params } = buildWhereClause({
      alias: 't',
      userId: query.userId || null,
      deviceId: query.deviceId || null,
      search: query.search || null,
      searchColumns: ['t.clip_id', 't.request_id', 't.device_id'],
      includeUserSearch: true
    });
    return db.prepare(`
      SELECT t.*
      FROM surroundings_clips t
      LEFT JOIN users u ON u.id = t.user_id
      WHERE ${whereClause}
    `).all(...params);
  }

  static deleteClip(idOrClipId, userId = null) {
    if (userId) {
      const res = db.prepare('DELETE FROM surroundings_clips WHERE (id = ? OR clip_id = ?) AND user_id = ?').run(idOrClipId, idOrClipId, userId);
      return res.changes > 0;
    }
    const res = db.prepare('DELETE FROM surroundings_clips WHERE id = ? OR clip_id = ?').run(idOrClipId, idOrClipId);
    return res.changes > 0;
  }

  static deleteManyClipsAdmin(query = {}) {
    const { whereClause, params } = buildWhereClause({
      alias: 't',
      userId: query.userId || null,
      deviceId: query.deviceId || null,
      search: query.search || null,
      searchColumns: ['t.clip_id', 't.request_id', 't.device_id'],
      includeUserSearch: true
    });

    const res = db.prepare(`
      DELETE FROM surroundings_clips
      WHERE id IN (
        SELECT t.id
        FROM surroundings_clips t
        LEFT JOIN users u ON u.id = t.user_id
        WHERE ${whereClause}
      )
    `).run(...params);
    return res.changes || 0;
  }
}

module.exports = Surroundings;
