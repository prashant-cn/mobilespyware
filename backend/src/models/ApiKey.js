const crypto = require('node:crypto');
const db = require('../config/database');

class ApiKey {
  static create({ userId, name, keyHash, keyPrefix, rawKey = null }) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO api_keys (id, user_id, name, key_hash, key_prefix, raw_key, is_active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?)
    `);
    stmt.run(id, userId, name, keyHash, keyPrefix, rawKey, now);
    return this.findById(id);
  }

  static findById(id) {
    if (!id) return null;
    const stmt = db.prepare(`
      SELECT id, user_id, name, key_prefix, raw_key, is_active, last_used_at, created_at
      FROM api_keys
      WHERE id = ?
    `);
    const row = stmt.get(id);
    return row || null;
  }

  static findActiveRawKeyByUserId(userId) {
    if (!userId) return null;
    const stmt = db.prepare(`
      SELECT id, user_id, name, key_prefix, raw_key, is_active, last_used_at, created_at
      FROM api_keys
      WHERE user_id = ? AND is_active = 1 AND raw_key IS NOT NULL AND TRIM(raw_key) != ''
      ORDER BY created_at DESC
      LIMIT 1
    `);
    const row = stmt.get(userId);
    return row || null;
  }

  static findActiveKeyByUserId(userId) {
    if (!userId) return null;
    const stmt = db.prepare(`
      SELECT id, user_id, name, key_prefix, raw_key, is_active, last_used_at, created_at
      FROM api_keys
      WHERE user_id = ? AND is_active = 1
      ORDER BY created_at DESC
      LIMIT 1
    `);
    const row = stmt.get(userId);
    return row || null;
  }

  static saveRawKey(id, rawKey) {
    if (!id || !rawKey) return;
    const stmt = db.prepare(`
      UPDATE api_keys SET raw_key = ? WHERE id = ?
    `);
    stmt.run(rawKey, id);
  }

  static findByKeyHash(keyHash) {
    if (!keyHash) return null;
    const stmt = db.prepare(`
      SELECT k.*, u.email as user_email, u.name as user_name
      FROM api_keys k
      JOIN users u ON u.id = k.user_id
      WHERE k.key_hash = ? AND k.is_active = 1
    `);
    const row = stmt.get(keyHash);
    return row || null;
  }

  static findByUserId(userId) {
    if (!userId) return [];
    const stmt = db.prepare(`
      SELECT id, name, key_prefix, is_active, last_used_at, created_at
      FROM api_keys
      WHERE user_id = ?
      ORDER BY created_at DESC
    `);
    return stmt.all(userId);
  }

  static updateLastUsed(id) {
    if (!id) return;
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      UPDATE api_keys SET last_used_at = ? WHERE id = ?
    `);
    stmt.run(now, id);
  }

  static delete(id, userId) {
    const stmt = db.prepare(`
      DELETE FROM api_keys WHERE id = ? AND user_id = ?
    `);
    return stmt.run(id, userId);
  }

  static countByUserId(userId) {
    const stmt = db.prepare(`
      SELECT COUNT(*) as count FROM api_keys WHERE user_id = ?
    `);
    const row = stmt.get(userId);
    return row ? row.count : 0;
  }

  static listAllAdmin() {
    const stmt = db.prepare(`
      SELECT
        k.id,
        k.user_id,
        k.name,
        k.key_prefix,
        k.is_active,
        k.last_used_at,
        k.created_at,
        u.name as user_name,
        u.email as user_email
      FROM api_keys k
      LEFT JOIN users u ON u.id = k.user_id
      ORDER BY k.created_at DESC
    `);
    return stmt.all();
  }

  static findByUserIdAdmin(userId) {
    const stmt = db.prepare(`
      SELECT id, user_id, name, key_prefix, is_active, last_used_at, created_at
      FROM api_keys
      WHERE user_id = ?
      ORDER BY created_at DESC
    `);
    return stmt.all(userId);
  }

  static adminRevoke(id) {
    const stmt = db.prepare(`DELETE FROM api_keys WHERE id = ?`);
    return stmt.run(id);
  }
}

module.exports = ApiKey;
