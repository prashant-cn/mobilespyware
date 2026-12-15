const crypto = require('node:crypto');
const db = require('../config/database');
const { generatePairingCode, isValidPairingCode } = require('../utils/keyUtils');

class ApiKey {
  static generateUniquePairingCode(userId, excludeKeyId = null) {
    for (let i = 0; i < 30; i++) {
      const candidate = generatePairingCode();
      const existing = excludeKeyId
        ? db.prepare(`SELECT id FROM api_keys WHERE user_id = ? AND LOWER(pairing_code) = LOWER(?) AND id != ?`).get(userId, candidate, excludeKeyId)
        : db.prepare(`SELECT id FROM api_keys WHERE user_id = ? AND LOWER(pairing_code) = LOWER(?)`).get(userId, candidate);
      if (!existing) return candidate;
    }
    return generatePairingCode();
  }

  static create({ userId, name, keyHash, keyPrefix, rawKey = null, pairingCode = null }) {
    let resolvedPairingCode = pairingCode ? pairingCode.trim() : null;
    if (resolvedPairingCode !== null && resolvedPairingCode !== '') {
      if (!isValidPairingCode(resolvedPairingCode)) {
        const err = new Error('Pairing code must be exactly 8 alphanumeric characters (A-Z, a-z, 0-9).');
        err.code = 'INVALID_PAIRING_CODE';
        throw err;
      }
      const dup = db.prepare(`SELECT id FROM api_keys WHERE user_id = ? AND LOWER(pairing_code) = LOWER(?)`).get(userId, resolvedPairingCode);
      if (dup) {
        const err = new Error('Another API key on your account already uses this 8-character pairing code. Each API key must have a distinct code.');
        err.code = 'DUPLICATE_KEY_PAIRING_CODE';
        throw err;
      }
    } else {
      resolvedPairingCode = this.generateUniquePairingCode(userId);
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO api_keys (id, user_id, name, key_hash, key_prefix, raw_key, pairing_code, is_active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);
    stmt.run(id, userId, name, keyHash, keyPrefix, rawKey, resolvedPairingCode, now);
    return this.findById(id);
  }

  static findById(id) {
    if (!id) return null;
    const stmt = db.prepare(`
      SELECT id, user_id, name, key_prefix, raw_key, pairing_code, is_active, last_used_at, created_at
      FROM api_keys
      WHERE id = ?
    `);
    const row = stmt.get(id);
    return row || null;
  }

  static findByIdAndUserId(id, userId) {
    if (!id || !userId) return null;
    const stmt = db.prepare(`
      SELECT id, user_id, name, key_prefix, raw_key, pairing_code, is_active, last_used_at, created_at
      FROM api_keys
      WHERE id = ? AND user_id = ?
    `);
    const row = stmt.get(id, userId);
    return row || null;
  }

  static findAllWithPairingByUserId(userId) {
    if (!userId) return [];
    return db.prepare(`
      SELECT id, user_id, name, key_prefix, raw_key, pairing_code, is_active, last_used_at, created_at
      FROM api_keys
      WHERE user_id = ?
      ORDER BY created_at DESC
    `).all(userId);
  }

  static findActiveRawKeyByUserId(userId) {
    if (!userId) return null;
    const stmt = db.prepare(`
      SELECT id, user_id, name, key_prefix, raw_key, pairing_code, is_active, last_used_at, created_at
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
      SELECT id, user_id, name, key_prefix, raw_key, pairing_code, is_active, last_used_at, created_at
      FROM api_keys
      WHERE user_id = ? AND is_active = 1
      ORDER BY created_at DESC
      LIMIT 1
    `);
    const row = stmt.get(userId);
    return row || null;
  }

  static updatePairingCode(id, userId, newCode) {
    const key = this.findByIdAndUserId(id, userId);
    if (!key) return null;
    const normalized = (newCode || '').trim();
    if (!isValidPairingCode(normalized)) {
      const err = new Error('Pairing code must be exactly 8 alphanumeric characters (A-Z, a-z, 0-9).');
      err.code = 'INVALID_PAIRING_CODE';
      throw err;
    }
    const existing = db.prepare(`
      SELECT id FROM api_keys WHERE user_id = ? AND LOWER(pairing_code) = LOWER(?) AND id != ?
    `).get(userId, normalized, id);
    if (existing) {
      const err = new Error('Another API key on your account already uses this 8-character pairing code. Each API key must have a distinct code.');
      err.code = 'DUPLICATE_KEY_PAIRING_CODE';
      throw err;
    }
    db.prepare(`UPDATE api_keys SET pairing_code = ? WHERE id = ? AND user_id = ?`).run(normalized, id, userId);
    return this.findById(id);
  }

  static regeneratePairingCode(id, userId) {
    const key = this.findByIdAndUserId(id, userId);
    if (!key) return null;
    let newCode = this.generateUniquePairingCode(userId, id);
    if (key.pairing_code && newCode.toUpperCase() === key.pairing_code.toUpperCase()) {
      newCode = this.generateUniquePairingCode(userId, id);
    }
    db.prepare(`UPDATE api_keys SET pairing_code = ? WHERE id = ? AND user_id = ?`).run(newCode, id, userId);
    return this.findById(id);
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
      SELECT k.*, u.email as user_email, u.name as user_name, COALESCE(u.role, 'user') as user_role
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
      SELECT id, name, key_prefix, pairing_code, is_active, last_used_at, created_at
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
        k.pairing_code,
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
      SELECT id, user_id, name, key_prefix, pairing_code, is_active, last_used_at, created_at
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

  static adminRevokeAllByUserId(userId) {
    const stmt = db.prepare(`DELETE FROM api_keys WHERE user_id = ?`);
    const info = stmt.run(userId);
    return { revokedCount: info.changes || 0 };
  }
}

module.exports = ApiKey;
