const crypto = require('node:crypto');
const db = require('../config/database');
const { normalizeDeviceId, buildWhereClause, formatCommonMeta } = require('../utils/telemetryHelper');

const VALID_CALL_TYPES = new Set(['CELLULAR', 'VOIP']);

function canonicalDeviceKey(deviceId) {
  return normalizeDeviceId(deviceId) || '__unknown__';
}

function generateRecordingId() {
  const hex = crypto.randomBytes(3).toString('hex');
  return `rec_${hex}`;
}

class CallRecording {
  static create({
    userId,
    apiKeyId = null,
    deviceId,
    recordingId = null,
    brand = null,
    model = null,
    phoneNumberOrUser,
    callType = 'CELLULAR',
    appPackage = '',
    filename,
    originalName = null,
    mimeType = 'audio/m4a',
    sizeBytes = 0,
    durationMs = 0,
    timestamp = null
  }) {
    const key = canonicalDeviceKey(deviceId);
    const id = crypto.randomUUID();
    const recId = recordingId || generateRecordingId();
    const now = new Date().toISOString();
    const normalizedCallType = String(callType || '').trim().toUpperCase();
    if (!VALID_CALL_TYPES.has(normalizedCallType)) {
      throw new Error(`Invalid callType "${callType}". Allowed values: CELLULAR, VOIP.`);
    }

    const cleanTs = Number.isFinite(Number(timestamp)) && Number(timestamp) > 0
      ? Math.trunc(Number(timestamp))
      : Date.now();
    const cleanDurationMs = Math.max(0, Number.parseInt(durationMs, 10) || 0);

    db.prepare(`
      INSERT INTO call_recordings (
        id, recording_id, user_id, api_key_id, device_id, brand, model,
        phone_number_or_user, call_type, app_package,
        filename, original_name, mime_type, size_bytes, duration_ms,
        event_timestamp, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      recId,
      userId,
      apiKeyId,
      key,
      brand && String(brand).trim() ? String(brand).trim() : null,
      model && String(model).trim() ? String(model).trim() : null,
      String(phoneNumberOrUser).trim(),
      normalizedCallType,
      appPackage !== undefined && appPackage !== null ? String(appPackage).trim() : '',
      filename,
      originalName || filename,
      mimeType || 'audio/m4a',
      Math.max(0, Number.parseInt(sizeBytes, 10) || 0),
      cleanDurationMs,
      cleanTs,
      now
    );

    return this.findByIdentifier(id);
  }

  static findByIdentifier(idOrRecId) {
    if (!idOrRecId) return null;
    return db.prepare(`
      SELECT t.*, k.name as key_name, k.key_prefix, u.name as user_name, u.email as user_email
      FROM call_recordings t
      LEFT JOIN api_keys k ON k.id = t.api_key_id
      LEFT JOIN users u ON u.id = t.user_id
      WHERE t.id = ? OR t.recording_id = ?
      LIMIT 1
    `).get(String(idOrRecId).trim(), String(idOrRecId).trim()) || null;
  }

  static queryRecordings({ userId = null, query = {}, limit = 50, page = 1, includeUser = false } = {}) {
    const filters = [];
    if (query.callType && String(query.callType).trim()) {
      const normalized = String(query.callType).trim().toUpperCase();
      if (VALID_CALL_TYPES.has(normalized)) {
        filters.push({ sql: 'UPPER(t.call_type) = ?', params: [normalized] });
      }
    }

    const { whereClause, params } = buildWhereClause({
      alias: 't',
      userId,
      deviceId: query.deviceId || null,
      filters,
      search: query.search || null,
      searchColumns: ['t.recording_id', 't.phone_number_or_user', 't.app_package', 't.call_type', 't.device_id', 't.brand', 't.model'],
      includeUserSearch: includeUser
    });

    const offset = (Math.max(1, page) - 1) * limit;
    const rows = db.prepare(`
      SELECT t.*, k.name as key_name, k.key_prefix, u.name as user_name, u.email as user_email
      FROM call_recordings t
      LEFT JOIN api_keys k ON k.id = t.api_key_id
      LEFT JOIN users u ON u.id = t.user_id
      WHERE ${whereClause}
      ORDER BY t.event_timestamp DESC, t.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset);

    const countRow = db.prepare(`
      SELECT COUNT(*) as count
      FROM call_recordings t
      LEFT JOIN users u ON u.id = t.user_id
      WHERE ${whereClause}
    `).get(...params);

    return {
      rows,
      total: countRow ? countRow.count : 0
    };
  }

  static deleteRecording(idOrRecId, userId = null) {
    const rec = this.findByIdentifier(idOrRecId);
    if (!rec) return null;
    if (userId && rec.user_id !== userId) return null;

    if (userId) {
      db.prepare(`DELETE FROM call_recordings WHERE id = ? AND user_id = ?`).run(rec.id, userId);
    } else {
      db.prepare(`DELETE FROM call_recordings WHERE id = ?`).run(rec.id);
    }
    return rec;
  }

  static deleteMany(query = {}, userId = null) {
    const filters = [];
    if (query.callType && String(query.callType).trim()) {
      const normalized = String(query.callType).trim().toUpperCase();
      if (VALID_CALL_TYPES.has(normalized)) {
        filters.push({ sql: 'UPPER(t.call_type) = ?', params: [normalized] });
      }
    }

    const { whereClause, params } = buildWhereClause({
      alias: 't',
      userId,
      deviceId: query.deviceId || null,
      filters,
      search: query.search || null,
      searchColumns: ['t.recording_id', 't.phone_number_or_user', 't.app_package', 't.call_type', 't.device_id', 't.brand', 't.model'],
      includeUserSearch: true
    });

    const rows = db.prepare(`
      SELECT t.*
      FROM call_recordings t
      LEFT JOIN users u ON u.id = t.user_id
      WHERE ${whereClause}
    `).all(...params);

    if (rows.length > 0) {
      const delStmt = db.prepare(`DELETE FROM call_recordings WHERE id = ?`);
      db.exec('BEGIN');
      try {
        for (const r of rows) delStmt.run(r.id);
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    }
    return rows;
  }

  static formatRecording(row, baseUrl) {
    if (!row) return null;
    const ts = row.event_timestamp || Date.now();
    return {
      id: row.id,
      recordingId: row.recording_id,
      phoneNumberOrUser: row.phone_number_or_user,
      callType: row.call_type,
      appPackage: row.app_package || '',
      filename: row.filename,
      originalName: row.original_name || row.filename,
      mimeType: row.mime_type || 'audio/m4a',
      sizeBytes: row.size_bytes || 0,
      durationMs: row.duration_ms || 0,
      timestamp: ts,
      date: new Date(ts).toISOString(),
      url: `${baseUrl}/api/v1/call-recording/${encodeURIComponent(row.recording_id)}/audio`,
      ...formatCommonMeta(row)
    };
  }
}

module.exports = {
  CallRecording,
  VALID_CALL_TYPES,
  generateRecordingId
};
