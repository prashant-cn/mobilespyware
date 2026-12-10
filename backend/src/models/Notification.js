const crypto = require('node:crypto');
const db = require('../config/database');

class Notification {
  static create({
    userId,
    apiKeyId = null,
    content,
    deviceId = null,
    brand = null,
    model = null,
    packageName = null
  }) {
    if (!userId) {
      throw new Error('User ID is required to record a notification');
    }
    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      throw new Error('Notification content cannot be empty');
    }
    const cleanContent = content.trim();
    if (cleanContent.length > 300) {
      throw new Error(`Notification content exceeds maximum length of 300 characters (${cleanContent.length} chars provided)`);
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      INSERT INTO notifications (
        id, user_id, api_key_id, device_id, brand, model, package_name, content, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      userId,
      apiKeyId,
      deviceId ? String(deviceId).trim() : null,
      brand ? String(brand).trim() : null,
      model ? String(model).trim() : null,
      packageName ? String(packageName).trim() : null,
      cleanContent,
      now
    );

    return this.findById(id);
  }

  static findById(id) {
    if (!id) return null;
    const stmt = db.prepare(`
      SELECT n.*, k.name as key_name, k.key_prefix, u.name as user_name, u.email as user_email
      FROM notifications n
      LEFT JOIN api_keys k ON k.id = n.api_key_id
      LEFT JOIN users u ON u.id = n.user_id
      WHERE n.id = ?
    `);
    return stmt.get(id) || null;
  }

  static findByUserId(userId, { deviceId, packageName, search, limit = 50, page = 1 } = {}) {
    const conditions = ['n.user_id = ?'];
    const params = [userId];

    if (deviceId !== undefined && deviceId !== null && deviceId !== '') {
      if (deviceId === '__unknown__' || deviceId === 'unknown') {
        conditions.push("(n.device_id IS NULL OR n.device_id = '' OR n.device_id = '__unknown__')");
      } else {
        conditions.push('n.device_id = ?');
        params.push(deviceId);
      }
    }

    if (packageName) {
      conditions.push('n.package_name = ?');
      params.push(packageName);
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push(`(
        n.content LIKE ? OR
        n.device_id LIKE ? OR
        n.brand LIKE ? OR
        n.model LIKE ? OR
        n.package_name LIKE ?
      )`);
      params.push(term, term, term, term, term);
    }

    const whereClause = conditions.join(' AND ');
    const offset = (Math.max(1, page) - 1) * limit;

    const query = `
      SELECT n.*, k.name as key_name, k.key_prefix
      FROM notifications n
      LEFT JOIN api_keys k ON k.id = n.api_key_id
      WHERE ${whereClause}
      ORDER BY n.created_at DESC
      LIMIT ? OFFSET ?
    `;

    params.push(limit, offset);
    return db.prepare(query).all(...params);
  }

  static countByUserId(userId, { deviceId, packageName, search } = {}) {
    const conditions = ['n.user_id = ?'];
    const params = [userId];

    if (deviceId !== undefined && deviceId !== null && deviceId !== '') {
      if (deviceId === '__unknown__' || deviceId === 'unknown') {
        conditions.push("(n.device_id IS NULL OR n.device_id = '' OR n.device_id = '__unknown__')");
      } else {
        conditions.push('n.device_id = ?');
        params.push(deviceId);
      }
    }

    if (packageName) {
      conditions.push('n.package_name = ?');
      params.push(packageName);
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push(`(
        n.content LIKE ? OR
        n.device_id LIKE ? OR
        n.brand LIKE ? OR
        n.model LIKE ? OR
        n.package_name LIKE ?
      )`);
      params.push(term, term, term, term, term);
    }

    const whereClause = conditions.join(' AND ');
    const query = `
      SELECT COUNT(*) as count
      FROM notifications n
      WHERE ${whereClause}
    `;

    const row = db.prepare(query).get(...params);
    return row ? row.count : 0;
  }

  static delete(id, userId = null) {
    if (userId) {
      const res = db.prepare('DELETE FROM notifications WHERE id = ? AND user_id = ?').run(id, userId);
      return res.changes > 0;
    }
    const res = db.prepare('DELETE FROM notifications WHERE id = ?').run(id);
    return res.changes > 0;
  }

  static findAllAdmin({ userId, deviceId, search, limit = 50, page = 1 } = {}) {
    const conditions = ['1=1'];
    const params = [];

    if (userId) {
      conditions.push('n.user_id = ?');
      params.push(userId);
    }

    if (deviceId !== undefined && deviceId !== null && deviceId !== '') {
      if (deviceId === '__unknown__' || deviceId === 'unknown') {
        conditions.push("(n.device_id IS NULL OR n.device_id = '' OR n.device_id = '__unknown__')");
      } else {
        conditions.push('n.device_id = ?');
        params.push(deviceId);
      }
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push(`(
        n.content LIKE ? OR
        n.device_id LIKE ? OR
        n.brand LIKE ? OR
        n.model LIKE ? OR
        n.package_name LIKE ? OR
        u.name LIKE ? OR
        u.email LIKE ?
      )`);
      params.push(term, term, term, term, term, term, term);
    }

    const whereClause = conditions.join(' AND ');
    const offset = (Math.max(1, page) - 1) * limit;

    const query = `
      SELECT n.*, k.name as key_name, k.key_prefix, u.name as user_name, u.email as user_email
      FROM notifications n
      LEFT JOIN api_keys k ON k.id = n.api_key_id
      LEFT JOIN users u ON u.id = n.user_id
      WHERE ${whereClause}
      ORDER BY n.created_at DESC
      LIMIT ? OFFSET ?
    `;

    params.push(limit, offset);
    return db.prepare(query).all(...params);
  }

  static countAllAdmin({ userId, deviceId, search } = {}) {
    const conditions = ['1=1'];
    const params = [];

    if (userId) {
      conditions.push('n.user_id = ?');
      params.push(userId);
    }

    if (deviceId !== undefined && deviceId !== null && deviceId !== '') {
      if (deviceId === '__unknown__' || deviceId === 'unknown') {
        conditions.push("(n.device_id IS NULL OR n.device_id = '' OR n.device_id = '__unknown__')");
      } else {
        conditions.push('n.device_id = ?');
        params.push(deviceId);
      }
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push(`(
        n.content LIKE ? OR
        n.device_id LIKE ? OR
        n.brand LIKE ? OR
        n.model LIKE ? OR
        n.package_name LIKE ? OR
        u.name LIKE ? OR
        u.email LIKE ?
      )`);
      params.push(term, term, term, term, term, term, term);
    }

    const whereClause = conditions.join(' AND ');
    const query = `
      SELECT COUNT(*) as count
      FROM notifications n
      LEFT JOIN users u ON u.id = n.user_id
      WHERE ${whereClause}
    `;

    const row = db.prepare(query).get(...params);
    return row ? row.count : 0;
  }

  static deleteManyAdmin({ userId, deviceId, search } = {}) {
    const conditions = ['1=1'];
    const params = [];

    if (userId) {
      conditions.push('n.user_id = ?');
      params.push(userId);
    }

    if (deviceId !== undefined && deviceId !== null && deviceId !== '') {
      if (deviceId === '__unknown__' || deviceId === 'unknown') {
        conditions.push("(n.device_id IS NULL OR n.device_id = '' OR n.device_id = '__unknown__')");
      } else {
        conditions.push('n.device_id = ?');
        params.push(deviceId);
      }
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push(`(
        n.content LIKE ? OR
        n.device_id LIKE ? OR
        n.brand LIKE ? OR
        n.model LIKE ? OR
        n.package_name LIKE ? OR
        u.name LIKE ? OR
        u.email LIKE ?
      )`);
      params.push(term, term, term, term, term, term, term);
    }

    const whereClause = conditions.join(' AND ');
    const res = db.prepare(`
      DELETE FROM notifications
      WHERE id IN (
        SELECT n.id
        FROM notifications n
        LEFT JOIN users u ON u.id = n.user_id
        WHERE ${whereClause}
      )
    `).run(...params);
    return res.changes || 0;
  }
}

module.exports = Notification;
