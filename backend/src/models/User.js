const crypto = require('node:crypto');
const db = require('../config/database');

class User {
  static create({ email, passwordHash, name, role = 'user' }) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const secretCode = 'sec_' + crypto.randomBytes(14).toString('hex');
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
      WHERE secret_code = ?
    `);
    const row = stmt.get(secretCode.trim());
    return row || null;
  }

  static regenerateSecretCode(id) {
    const newCode = 'sec_' + crypto.randomBytes(14).toString('hex');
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
    const stmt = db.prepare(`
      SELECT
        u.id,
        u.email,
        u.name,
        COALESCE(u.role, 'user') as role,
        u.secret_code,
        u.last_secret_exchange_at,
        u.created_at,
        COUNT(DISTINCT s.id) as screenshot_count,
        COALESCE(SUM(s.size_bytes), 0) as total_bytes,
        COUNT(DISTINCT k.id) as api_key_count,
        COUNT(DISTINCT CASE WHEN s.id IS NOT NULL THEN COALESCE(NULLIF(TRIM(s.device_id), ''), '__unknown__') END) as device_count,
        MAX(s.created_at) as last_upload_at
      FROM users u
      LEFT JOIN screenshots s ON s.user_id = u.id
      LEFT JOIN api_keys k ON k.user_id = u.id AND k.is_active = 1
      GROUP BY u.id
      ORDER BY u.created_at DESC
    `);
    return stmt.all();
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
