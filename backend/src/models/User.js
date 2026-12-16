const crypto = require('node:crypto');
const db = require('../config/database');
const { generatePairingCode, isValidPairingCode } = require('../utils/keyUtils');
const { getStorageBreakdownByUser, emptyBucket } = require('../utils/storageStats');

class User {
  static generateUniqueSecretCode() {
    for (let i = 0; i < 20; i++) {
      const candidate = generatePairingCode();
      const existing = db.prepare(`SELECT id FROM users WHERE LOWER(secret_code) = LOWER(?)`).get(candidate);
      if (!existing) return candidate;
    }
    return generatePairingCode();
  }

  static create({ email, passwordHash, name, role = 'user' }) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const secretCode = this.generateUniqueSecretCode();
    const stmt = db.prepare(`
      INSERT INTO users (id, email, password_hash, name, role, secret_code, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, email.toLowerCase().trim(), passwordHash, name.trim(), role, secretCode, now, now);
    return this.findById(id);
  }

  static findByEmail(email) {
    if (!email) return null;
    const stmt = db.prepare(`
      SELECT id, email, password_hash, name, COALESCE(role, 'user') as role, secret_code, last_secret_exchange_at, created_at, updated_at
      FROM users
      WHERE email = ?
    `);
    const row = stmt.get(email.toLowerCase().trim());
    return row || null;
  }

  static findById(id) {
    if (!id) return null;
    const stmt = db.prepare(`
      SELECT id, email, name, COALESCE(role, 'user') as role, secret_code, last_secret_exchange_at, created_at, updated_at
      FROM users
      WHERE id = ?
    `);
    const row = stmt.get(id);
    return row || null;
  }

  static findBySecretCode(secretCode) {
    if (!secretCode) return null;
    const stmt = db.prepare(`
      SELECT id, email, name, COALESCE(role, 'user') as role, secret_code, last_secret_exchange_at, created_at, updated_at
      FROM users
      WHERE LOWER(secret_code) = LOWER(?)
    `);
    const row = stmt.get(secretCode.trim());
    return row || null;
  }

  static updateSecretCode(id, newCode) {
    const normalized = (newCode || '').trim();
    if (!isValidPairingCode(normalized)) {
      const err = new Error('Secret code must be exactly 8 alphanumeric characters (A-Z, a-z, 0-9).');
      err.code = 'INVALID_SECRET_CODE';
      throw err;
    }
    const existing = db.prepare(`SELECT id FROM users WHERE LOWER(secret_code) = LOWER(?) AND id != ?`).get(normalized, id);
    if (existing) {
      const err = new Error('This 8-character secret code is already in use. Please choose another one.');
      err.code = 'DUPLICATE_SECRET_CODE';
      throw err;
    }
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      UPDATE users SET secret_code = ?, updated_at = ? WHERE id = ?
    `);
    stmt.run(normalized, now, id);
    return normalized;
  }

  static regenerateSecretCode(id) {
    const current = this.findById(id);
    let newCode = this.generateUniqueSecretCode();
    if (current && current.secret_code && newCode.toUpperCase() === current.secret_code.toUpperCase()) {
      newCode = this.generateUniqueSecretCode();
    }
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      UPDATE users SET secret_code = ?, updated_at = ? WHERE id = ?
    `);
    stmt.run(newCode, now, id);
    return newCode;
  }

  static recordSecretExchange(id) {
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      UPDATE users SET last_secret_exchange_at = ?, updated_at = ? WHERE id = ?
    `);
    stmt.run(now, now, id);
  }

  static listAll() {
    const users = db.prepare(`
      SELECT
        id,
        email,
        name,
        COALESCE(role, 'user') as role,
        secret_code,
        last_secret_exchange_at,
        created_at
      FROM users
      ORDER BY created_at DESC
    `).all();

    const screenshotAgg = new Map(
      db.prepare(`
        SELECT
          user_id,
          COUNT(*) as screenshot_count,
          COUNT(DISTINCT COALESCE(NULLIF(TRIM(device_id), ''), '__unknown__')) as device_count,
          MAX(created_at) as last_upload_at
        FROM screenshots
        GROUP BY user_id
      `).all().map((r) => [r.user_id, r])
    );

    const apiKeyAgg = new Map(
      db.prepare(`
        SELECT user_id, COUNT(*) as api_key_count
        FROM api_keys
        WHERE is_active = 1
        GROUP BY user_id
      `).all().map((r) => [r.user_id, r.api_key_count])
    );

    // Track latest activity across other upload tables too (gallery, surroundings audio, camera photos)
    const lastUploadByUser = new Map();
    for (const [uid, agg] of screenshotAgg.entries()) {
      if (agg.last_upload_at) lastUploadByUser.set(uid, agg.last_upload_at);
    }
    for (const tbl of ['gallery_media', 'surroundings_clips', 'camera_photos', 'call_recordings']) {
      const rows = db.prepare(`SELECT user_id, MAX(created_at) as last_at FROM ${tbl} GROUP BY user_id`).all();
      for (const r of rows) {
        if (!r.last_at) continue;
        const prev = lastUploadByUser.get(r.user_id);
        if (!prev || r.last_at > prev) {
          lastUploadByUser.set(r.user_id, r.last_at);
        }
      }
    }

    const storageByUser = getStorageBreakdownByUser();

    return users.map((u) => {
      const shot = screenshotAgg.get(u.id);
      const storage = storageByUser.get(u.id) || emptyBucket();
      return {
        ...u,
        screenshot_count: shot ? shot.screenshot_count : 0,
        device_count: shot ? shot.device_count : 0,
        api_key_count: apiKeyAgg.get(u.id) || 0,
        last_upload_at: lastUploadByUser.get(u.id) || null,
        total_bytes: storage.totalBytes,
        storageBreakdown: storage
      };
    });
  }

  static updateRole(id, role) {
    const stmt = db.prepare(`UPDATE users SET role = ?, updated_at = ? WHERE id = ?`);
    stmt.run(role, new Date().toISOString(), id);
    return this.findById(id);
  }

  static adminDelete(id) {
    db.prepare(`DELETE FROM api_keys WHERE user_id = ?`).run(id);
    const files = db.prepare(`SELECT id, filename, user_id, device_id FROM screenshots WHERE user_id = ?`).all(id);
    db.prepare(`DELETE FROM screenshots WHERE user_id = ?`).run(id);
    db.prepare(`DELETE FROM users WHERE id = ?`).run(id);
    return files;
  }
}

module.exports = User;
