const crypto = require('node:crypto');
const db = require('../config/database');

function normalizeDeviceId(deviceId) {
  if (deviceId === undefined || deviceId === null) return null;
  const cleaned = String(deviceId).trim();
  if (!cleaned || cleaned === '__unknown__' || cleaned === 'unknown' || cleaned === '__unassigned__') {
    return null;
  }
  return cleaned;
}

function normalizeEventType(rawType) {
  if (rawType === undefined || rawType === null || String(rawType).trim() === '') {
    throw new Error('eventType is required for a timeline event');
  }
  return String(rawType).trim().toUpperCase();
}

function parseTimestamp(timestamp, dateStr) {
  if (timestamp !== undefined && timestamp !== null && String(timestamp).trim() !== '') {
    const num = Number(timestamp);
    if (!Number.isFinite(num) || num <= 0) {
      throw new Error(`Invalid timestamp value: "${timestamp}"`);
    }
    return Math.trunc(num);
  }
  if (dateStr !== undefined && dateStr !== null && String(dateStr).trim() !== '') {
    const isoCandidate = String(dateStr).trim().replace(' ', 'T');
    const parsed = Date.parse(isoCandidate);
    if (Number.isNaN(parsed)) {
      const fallback = Date.parse(String(dateStr).trim());
      if (Number.isNaN(fallback)) {
        throw new Error(`Invalid date value: "${dateStr}"`);
      }
      return fallback;
    }
    return parsed;
  }
  throw new Error('Either "timestamp" or "date" is required for a timeline event');
}

function normalizeCollectedAt(collectedAt) {
  if (collectedAt === undefined || collectedAt === null || String(collectedAt).trim() === '') {
    return new Date().toISOString();
  }
  const num = Number(collectedAt);
  if (Number.isFinite(num) && String(collectedAt).trim() === String(num)) {
    const d = new Date(num);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  const d = new Date(collectedAt);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`Invalid collectedAt value: "${collectedAt}"`);
  }
  return d.toISOString();
}

function buildTimelineWhere({
  userId = null,
  deviceId = null,
  eventType = null,
  packageName = null,
  search = null,
  startTime = null,
  endTime = null,
  includeUserSearch = false
} = {}) {
  const conditions = [];
  const params = [];

  if (userId) {
    conditions.push('t.user_id = ?');
    params.push(userId);
  }

  if (deviceId !== undefined && deviceId !== null && String(deviceId).trim() !== '') {
    const d = String(deviceId).trim();
    if (d === '__unknown__' || d === 'unknown' || d === '__unassigned__' || d === 'unassigned') {
      conditions.push("(t.device_id IS NULL OR TRIM(t.device_id) = '' OR t.device_id = '__unknown__')");
    } else {
      conditions.push('t.device_id = ?');
      params.push(d);
    }
  }

  if (eventType && String(eventType).trim()) {
    conditions.push('UPPER(t.event_type) = ?');
    params.push(String(eventType).trim().toUpperCase());
  }

  if (packageName && String(packageName).trim()) {
    conditions.push('t.package_name = ?');
    params.push(String(packageName).trim());
  }

  if (startTime !== undefined && startTime !== null && String(startTime).trim() !== '') {
    const num = Number(startTime);
    const ms = Number.isFinite(num) ? num : Date.parse(String(startTime));
    if (Number.isFinite(ms)) {
      conditions.push('t.event_timestamp >= ?');
      params.push(Math.trunc(ms));
    }
  }

  if (endTime !== undefined && endTime !== null && String(endTime).trim() !== '') {
    const num = Number(endTime);
    const ms = Number.isFinite(num) ? num : Date.parse(String(endTime));
    if (Number.isFinite(ms)) {
      conditions.push('t.event_timestamp <= ?');
      params.push(Math.trunc(ms));
    }
  }

  if (search && String(search).trim()) {
    const term = `%${String(search).trim()}%`;
    const fields = [
      't.app_name LIKE ?',
      't.package_name LIKE ?',
      't.class_name LIKE ?',
      't.event_type LIKE ?',
      't.event_date LIKE ?',
      't.device_id LIKE ?'
    ];
    params.push(term, term, term, term, term, term);
    if (includeUserSearch) {
      fields.push('u.name LIKE ?', 'u.email LIKE ?');
      params.push(term, term);
    }
    conditions.push(`(${fields.join(' OR ')})`);
  }

  return {
    whereClause: conditions.length > 0 ? conditions.join(' AND ') : '1=1',
    params
  };
}

class TimelineEvent {
  static findDuplicate({
    userId,
    deviceId = null,
    packageName,
    className = null,
    eventType,
    eventTimestamp
  }) {
    const cleanDeviceId = normalizeDeviceId(deviceId);
    const deviceCondition = cleanDeviceId
      ? 'device_id = ?'
      : "(device_id IS NULL OR TRIM(device_id) = '' OR device_id = '__unknown__')";
    const baseParams = cleanDeviceId ? [userId, cleanDeviceId] : [userId];
    const cleanClass = className && String(className).trim() ? String(className).trim() : '';

    return db.prepare(`
      SELECT * FROM timeline_events
      WHERE user_id = ?
        AND ${deviceCondition}
        AND package_name = ?
        AND COALESCE(class_name, '') = ?
        AND event_type = ?
        AND event_timestamp = ?
      LIMIT 1
    `).get(...baseParams, packageName, cleanClass, eventType, eventTimestamp) || null;
  }

  static createOrDeduplicate({
    userId,
    apiKeyId = null,
    deviceId = null,
    brand = null,
    model = null,
    packageName,
    appName = null,
    className = null,
    eventType,
    timestamp = null,
    date = null,
    collectedAt = null
  }) {
    if (!userId) {
      throw new Error('User ID is required to record a timeline event');
    }

    const cleanPkg = packageName !== undefined && packageName !== null ? String(packageName).trim() : '';
    const cleanApp = appName !== undefined && appName !== null ? String(appName).trim() : '';
    if (!cleanPkg && !cleanApp) {
      throw new Error('Either "packageName" or "appName" is required for a timeline event');
    }

    const finalPkg = cleanPkg || cleanApp;
    const finalApp = cleanApp || null;
    const finalClass = className !== undefined && className !== null && String(className).trim()
      ? String(className).trim()
      : null;
    const finalEventType = normalizeEventType(eventType);
    const finalTs = parseTimestamp(timestamp, date);
    const finalDate = date !== undefined && date !== null && String(date).trim()
      ? String(date).trim()
      : new Date(finalTs).toISOString();
    const finalCollectedAt = normalizeCollectedAt(collectedAt);
    const cleanDeviceId = normalizeDeviceId(deviceId);
    const cleanBrand = brand && String(brand).trim() ? String(brand).trim() : null;
    const cleanModel = model && String(model).trim() ? String(model).trim() : null;

    const existing = this.findDuplicate({
      userId,
      deviceId: cleanDeviceId,
      packageName: finalPkg,
      className: finalClass,
      eventType: finalEventType,
      eventTimestamp: finalTs
    });

    if (existing) {
      return { event: this.findById(existing.id), duplicate: true };
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO timeline_events (
        id, user_id, api_key_id, device_id, brand, model,
        package_name, app_name, class_name, event_type,
        event_timestamp, event_date, collected_at, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      userId,
      apiKeyId,
      cleanDeviceId,
      cleanBrand,
      cleanModel,
      finalPkg,
      finalApp,
      finalClass,
      finalEventType,
      finalTs,
      finalDate,
      finalCollectedAt,
      now
    );

    return { event: this.findById(id), duplicate: false };
  }

  static createBatch({
    userId,
    apiKeyId = null,
    deviceId = null,
    brand = null,
    model = null,
    collectedAt = null,
    items = []
  }) {
    if (!userId) {
      throw new Error('User ID is required');
    }
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('At least one timeline event is required');
    }

    const finalCollectedAt = normalizeCollectedAt(collectedAt);
    const processed = [];
    let createdCount = 0;
    let duplicateCount = 0;

    db.exec('BEGIN');
    try {
      for (const item of items) {
        const res = this.createOrDeduplicate({
          userId,
          apiKeyId,
          deviceId: item.deviceId || item.DeviceId || item.device_id || deviceId,
          brand: item.brand || item.Brand || brand,
          model: item.model || item.Model || model,
          packageName: item.packageName ?? item.package_name ?? item.pkg,
          appName: item.appName ?? item.app_name ?? item.name,
          className: item.className ?? item.class_name ?? item.activity ?? null,
          eventType: item.eventType ?? item.event_type ?? item.type,
          timestamp: item.timestamp ?? item.eventTimestamp ?? item.event_timestamp,
          date: item.date ?? item.eventDate ?? item.event_date,
          collectedAt: item.collectedAt ?? item.collected_at ?? finalCollectedAt
        });
        processed.push(res.event);
        if (res.duplicate) {
          duplicateCount += 1;
        } else {
          createdCount += 1;
        }
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return {
      events: processed,
      createdCount,
      duplicateCount,
      collectedAt: finalCollectedAt
    };
  }

  static findById(id) {
    if (!id) return null;
    return db.prepare(`
      SELECT t.*, k.name as key_name, k.key_prefix, u.name as user_name, u.email as user_email
      FROM timeline_events t
      LEFT JOIN api_keys k ON k.id = t.api_key_id
      LEFT JOIN users u ON u.id = t.user_id
      WHERE t.id = ?
    `).get(id) || null;
  }

  static findByUserId(userId, { deviceId, eventType, packageName, search, startTime, endTime, limit = 100, page = 1 } = {}) {
    const { whereClause, params } = buildTimelineWhere({
      userId,
      deviceId,
      eventType,
      packageName,
      search,
      startTime,
      endTime
    });
    const offset = (Math.max(1, page) - 1) * limit;

    const query = `
      SELECT t.*, k.name as key_name, k.key_prefix
      FROM timeline_events t
      LEFT JOIN api_keys k ON k.id = t.api_key_id
      WHERE ${whereClause}
      ORDER BY t.event_timestamp DESC, t.created_at DESC
      LIMIT ? OFFSET ?
    `;

    params.push(limit, offset);
    return db.prepare(query).all(...params);
  }

  static countByUserId(userId, { deviceId, eventType, packageName, search, startTime, endTime } = {}) {
    const { whereClause, params } = buildTimelineWhere({
      userId,
      deviceId,
      eventType,
      packageName,
      search,
      startTime,
      endTime
    });
    const row = db.prepare(`
      SELECT COUNT(*) as count
      FROM timeline_events t
      WHERE ${whereClause}
    `).get(...params);
    return row ? row.count : 0;
  }

  static findAllAdmin({ userId, deviceId, eventType, packageName, search, startTime, endTime, limit = 100, page = 1 } = {}) {
    const { whereClause, params } = buildTimelineWhere({
      userId,
      deviceId,
      eventType,
      packageName,
      search,
      startTime,
      endTime,
      includeUserSearch: true
    });
    const offset = (Math.max(1, page) - 1) * limit;

    const query = `
      SELECT t.*, k.name as key_name, k.key_prefix, u.name as user_name, u.email as user_email
      FROM timeline_events t
      LEFT JOIN api_keys k ON k.id = t.api_key_id
      LEFT JOIN users u ON u.id = t.user_id
      WHERE ${whereClause}
      ORDER BY t.event_timestamp DESC, t.created_at DESC
      LIMIT ? OFFSET ?
    `;

    params.push(limit, offset);
    return db.prepare(query).all(...params);
  }

  static countAllAdmin({ userId, deviceId, eventType, packageName, search, startTime, endTime } = {}) {
    const { whereClause, params } = buildTimelineWhere({
      userId,
      deviceId,
      eventType,
      packageName,
      search,
      startTime,
      endTime,
      includeUserSearch: true
    });
    const row = db.prepare(`
      SELECT COUNT(*) as count
      FROM timeline_events t
      LEFT JOIN users u ON u.id = t.user_id
      WHERE ${whereClause}
    `).get(...params);
    return row ? row.count : 0;
  }

  static delete(id, userId = null) {
    if (userId) {
      const res = db.prepare('DELETE FROM timeline_events WHERE id = ? AND user_id = ?').run(id, userId);
      return res.changes > 0;
    }
    const res = db.prepare('DELETE FROM timeline_events WHERE id = ?').run(id);
    return res.changes > 0;
  }

  static deleteManyAdmin({ userId = null, deviceId = null, eventType = null, packageName = null, search = null } = {}) {
    const { whereClause, params } = buildTimelineWhere({
      userId,
      deviceId,
      eventType,
      packageName,
      search,
      includeUserSearch: true
    });
    const res = db.prepare(`
      DELETE FROM timeline_events
      WHERE id IN (
        SELECT t.id
        FROM timeline_events t
        LEFT JOIN users u ON u.id = t.user_id
        WHERE ${whereClause}
      )
    `).run(...params);
    return res.changes || 0;
  }
}

module.exports = TimelineEvent;
