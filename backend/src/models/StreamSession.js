const crypto = require('node:crypto');
const db = require('../config/database');
const { normalizeDeviceId } = require('../utils/telemetryHelper');

function canonicalDeviceKey(deviceId) {
  return normalizeDeviceId(deviceId) || '__unknown__';
}

class StreamSession {
  static findByUserAndDevice(userId, deviceId) {
    if (!userId) return null;
    const key = canonicalDeviceKey(deviceId);
    return db.prepare(`
      SELECT * FROM stream_sessions
      WHERE user_id = ? AND device_id = ?
      LIMIT 1
    `).get(userId, key) || null;
  }

  static setLiveStatus({ userId, deviceId, live, brand = null, model = null }) {
    if (!userId) throw new Error('User ID is required');
    const key = canonicalDeviceKey(deviceId);
    const isLiveInt = live === true || live === 'true' || live === 1 || live === '1' ? 1 : 0;
    const now = new Date().toISOString();
    const existing = this.findByUserAndDevice(userId, key);

    if (existing) {
      db.prepare(`
        UPDATE stream_sessions
        SET is_live = ?,
            brand = COALESCE(?, brand),
            model = COALESCE(?, model),
            updated_at = ?
        WHERE id = ?
      `).run(
        isLiveInt,
        brand && String(brand).trim() ? String(brand).trim() : null,
        model && String(model).trim() ? String(model).trim() : null,
        now,
        existing.id
      );
      return this.findByUserAndDevice(userId, key);
    }

    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO stream_sessions (
        id, user_id, device_id, brand, model, is_live, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      userId,
      key,
      brand && String(brand).trim() ? String(brand).trim() : null,
      model && String(model).trim() ? String(model).trim() : null,
      isLiveInt,
      now,
      now
    );

    return this.findByUserAndDevice(userId, key);
  }

  static recordFrame({
    userId,
    deviceId,
    brand = null,
    model = null,
    frameMime = 'image/jpeg',
    width = 0,
    height = 0,
    timestamp = null
  }) {
    if (!userId) throw new Error('User ID is required');
    const key = canonicalDeviceKey(deviceId);
    const now = new Date().toISOString();
    const parsedTs = Number.isFinite(Number(timestamp)) && Number(timestamp) > 0
      ? Math.trunc(Number(timestamp))
      : Date.now();
    const parsedW = Math.max(0, Number.parseInt(width, 10) || 0);
    const parsedH = Math.max(0, Number.parseInt(height, 10) || 0);
    const cleanBrand = brand && String(brand).trim() ? String(brand).trim() : null;
    const cleanModel = model && String(model).trim() ? String(model).trim() : null;

    const existing = this.findByUserAndDevice(userId, key);
    if (existing) {
      db.prepare(`
        UPDATE stream_sessions
        SET brand = COALESCE(?, brand),
            model = COALESCE(?, model),
            frame_mime = ?,
            width = CASE WHEN ? > 0 THEN ? ELSE width END,
            height = CASE WHEN ? > 0 THEN ? ELSE height END,
            frame_timestamp = ?,
            frame_count = COALESCE(frame_count, 0) + 1,
            last_frame_at = ?,
            updated_at = ?
        WHERE id = ?
      `).run(
        cleanBrand,
        cleanModel,
        frameMime || 'image/jpeg',
        parsedW, parsedW,
        parsedH, parsedH,
        parsedTs,
        now,
        now,
        existing.id
      );
      return this.findByUserAndDevice(userId, key);
    }

    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO stream_sessions (
        id, user_id, device_id, brand, model, is_live, frame_mime,
        width, height, frame_timestamp, frame_count, last_frame_at, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, 1, ?, ?, ?)
    `).run(
      id,
      userId,
      key,
      cleanBrand,
      cleanModel,
      frameMime || 'image/jpeg',
      parsedW,
      parsedH,
      parsedTs,
      now,
      now,
      now
    );

    return this.findByUserAndDevice(userId, key);
  }
}

module.exports = StreamSession;
