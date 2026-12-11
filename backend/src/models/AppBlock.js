const crypto = require('node:crypto');
const db = require('../config/database');
const {
  normalizeDeviceId,
  parseTimestamp,
  formatDateFallback,
  deviceSqlCondition,
  buildWhereClause,
  formatCommonMeta
} = require('../utils/telemetryHelper');

function canonicalDeviceKey(deviceId) {
  return normalizeDeviceId(deviceId) || '__unknown__';
}

function normalizePackageList(list) {
  if (!Array.isArray(list)) {
    if (typeof list === 'string') {
      list = list.split(/[\n,]+/);
    } else {
      return [];
    }
  }
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const pkg = String(item || '').trim();
    if (pkg && !seen.has(pkg)) {
      seen.add(pkg);
      out.push(pkg);
    }
  }
  return out;
}

function safeParseJsonArray(str) {
  try {
    const parsed = JSON.parse(str || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

class AppBlock {
  static getBlockedApps(userId, deviceId) {
    const key = canonicalDeviceKey(deviceId);
    if (!userId) return { deviceId: key, blockedApps: [], updatedAt: null };

    const row = db.prepare(`
      SELECT * FROM blocked_app_rules
      WHERE user_id = ? AND device_id = ?
      LIMIT 1
    `).get(userId, key);

    if (!row) {
      return { deviceId: key, blockedApps: [], updatedAt: null };
    }

    return {
      id: row.id,
      deviceId: row.device_id,
      blockedApps: safeParseJsonArray(row.blocked_apps_json),
      updatedAt: row.updated_at || row.created_at
    };
  }

  static saveBlockedApps({ userId, deviceId, blockedApps }) {
    if (!userId) throw new Error('User ID is required');
    const key = canonicalDeviceKey(deviceId);
    const now = new Date().toISOString();
    const cleanList = normalizePackageList(blockedApps);

    const existing = db.prepare(`
      SELECT * FROM blocked_app_rules
      WHERE user_id = ? AND device_id = ?
      LIMIT 1
    `).get(userId, key);

    if (existing) {
      db.prepare(`
        UPDATE blocked_app_rules
        SET blocked_apps_json = ?,
            updated_at = ?
        WHERE id = ?
      `).run(JSON.stringify(cleanList), now, existing.id);
      return this.getBlockedApps(userId, key);
    }

    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO blocked_app_rules (
        id, user_id, device_id, blocked_apps_json, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, userId, key, JSON.stringify(cleanList), now, now);

    return this.getBlockedApps(userId, key);
  }

  static findDuplicateAttempt({ userId, deviceId = null, packageName, eventTimestamp }) {
    const cleanDeviceId = normalizeDeviceId(deviceId);
    const devCond = deviceSqlCondition('', cleanDeviceId);
    const base = cleanDeviceId ? [userId, cleanDeviceId] : [userId];
    return db.prepare(`
      SELECT * FROM blocked_app_attempts
      WHERE user_id = ? AND ${devCond}
        AND package_name = ? AND event_timestamp = ?
      LIMIT 1
    `).get(...base, packageName, eventTimestamp) || null;
  }

  static recordAttempt({
    userId,
    apiKeyId = null,
    deviceId = null,
    brand = null,
    model = null,
    packageName,
    appName = null,
    timestamp = null,
    date = null
  }) {
    if (!userId) throw new Error('User ID is required');
    const cleanPkg = packageName !== undefined && packageName !== null ? String(packageName).trim() : '';
    if (!cleanPkg) {
      throw new Error('"packageName" is required for a blocked application attempt');
    }

    const finalTs = parseTimestamp(timestamp, date, true);
    const finalDate = formatDateFallback(date, finalTs);
    const cleanDeviceId = normalizeDeviceId(deviceId);

    const existing = this.findDuplicateAttempt({
      userId,
      deviceId: cleanDeviceId,
      packageName: cleanPkg,
      eventTimestamp: finalTs
    });

    if (existing) {
      return { attempt: this.findAttemptById(existing.id), duplicate: true };
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO blocked_app_attempts (
        id, user_id, api_key_id, device_id, brand, model,
        package_name, app_name, event_timestamp, event_date, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      userId,
      apiKeyId,
      cleanDeviceId,
      brand && String(brand).trim() ? String(brand).trim() : null,
      model && String(model).trim() ? String(model).trim() : null,
      cleanPkg,
      appName && String(appName).trim() ? String(appName).trim() : null,
      finalTs,
      finalDate,
      now
    );

    return { attempt: this.findAttemptById(id), duplicate: false };
  }

  static findAttemptById(id) {
    if (!id) return null;
    return db.prepare(`
      SELECT t.*, k.name as key_name, k.key_prefix, u.name as user_name, u.email as user_email
      FROM blocked_app_attempts t
      LEFT JOIN api_keys k ON k.id = t.api_key_id
      LEFT JOIN users u ON u.id = t.user_id
      WHERE t.id = ?
    `).get(id) || null;
  }

  static queryAttempts({ userId = null, query = {}, limit = 100, page = 1, includeUser = false } = {}) {
    const filters = [];
    if (query.packageName && String(query.packageName).trim()) {
      filters.push({ sql: 't.package_name = ?', params: [String(query.packageName).trim()] });
    }

    const { whereClause, params } = buildWhereClause({
      alias: 't',
      userId,
      deviceId: query.deviceId || null,
      filters,
      search: query.search || null,
      searchColumns: ['t.package_name', 't.app_name', 't.event_date', 't.device_id'],
      includeUserSearch: includeUser
    });

    const offset = (Math.max(1, page) - 1) * limit;
    const selectUser = includeUser ? ', u.name as user_name, u.email as user_email' : '';
    const joinUser = includeUser ? 'LEFT JOIN users u ON u.id = t.user_id' : '';

    const rows = db.prepare(`
      SELECT t.*, k.name as key_name, k.key_prefix ${selectUser}
      FROM blocked_app_attempts t
      LEFT JOIN api_keys k ON k.id = t.api_key_id
      ${joinUser}
      WHERE ${whereClause}
      ORDER BY t.event_timestamp DESC, t.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset);

    const countRow = db.prepare(`
      SELECT COUNT(*) as count
      FROM blocked_app_attempts t
      ${joinUser}
      WHERE ${whereClause}
    `).get(...params);

    return { rows, total: countRow ? countRow.count : 0 };
  }

  static formatAttempt(row) {
    if (!row) return null;
    return {
      id: row.id,
      packageName: row.package_name,
      appName: row.app_name || null,
      timestamp: row.event_timestamp,
      date: row.event_date || new Date(row.event_timestamp).toISOString(),
      ...formatCommonMeta(row)
    };
  }

  static deleteAttempt(id, userId = null) {
    if (userId) {
      const res = db.prepare('DELETE FROM blocked_app_attempts WHERE id = ? AND user_id = ?').run(id, userId);
      return res.changes > 0;
    }
    const res = db.prepare('DELETE FROM blocked_app_attempts WHERE id = ?').run(id);
    return res.changes > 0;
  }

  static deleteManyAttemptsAdmin(query = {}) {
    const { whereClause, params } = buildWhereClause({
      alias: 't',
      userId: query.userId || null,
      deviceId: query.deviceId || null,
      search: query.search || null,
      searchColumns: ['t.package_name', 't.app_name'],
      includeUserSearch: true
    });

    const res = db.prepare(`
      DELETE FROM blocked_app_attempts
      WHERE id IN (
        SELECT t.id
        FROM blocked_app_attempts t
        LEFT JOIN users u ON u.id = t.user_id
        WHERE ${whereClause}
      )
    `).run(...params);
    return res.changes || 0;
  }
}

module.exports = AppBlock;
