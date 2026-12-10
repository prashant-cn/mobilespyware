const crypto = require('node:crypto');
const db = require('../config/database');

const VALID_CALL_TYPES = new Set(['incoming', 'outgoing', 'missed', 'rejected', 'blocked', 'voicemail']);
const CALL_TYPE_ALIASES = {
  '1': 'incoming',
  '2': 'outgoing',
  '3': 'missed',
  '4': 'voicemail',
  '5': 'rejected',
  '6': 'blocked',
  in: 'incoming',
  received: 'incoming',
  out: 'outgoing',
  dialed: 'outgoing'
};

function normalizeCallType(rawType) {
  if (rawType === undefined || rawType === null || String(rawType).trim() === '') {
    return 'incoming';
  }
  const key = String(rawType).trim().toLowerCase();
  if (VALID_CALL_TYPES.has(key)) return key;
  if (CALL_TYPE_ALIASES[key]) return CALL_TYPE_ALIASES[key];
  throw new Error(`Invalid callType "${rawType}". Allowed values: incoming, outgoing, missed, rejected, blocked, voicemail.`);
}

function buildCallLogWhere({ userId = null, deviceId = null, callType = null, search = null, includeUserSearch = false } = {}) {
  const conditions = [];
  const params = [];

  if (userId) {
    conditions.push('l.user_id = ?');
    params.push(userId);
  }

  if (deviceId !== undefined && deviceId !== null && String(deviceId).trim() !== '') {
    const d = String(deviceId).trim();
    if (d === '__unknown__' || d === 'unknown' || d === '__unassigned__' || d === 'unassigned') {
      conditions.push("(l.device_id IS NULL OR TRIM(l.device_id) = '' OR l.device_id = '__unknown__')");
    } else {
      conditions.push('l.device_id = ?');
      params.push(d);
    }
  }

  if (callType && String(callType).trim()) {
    const normalized = String(callType).trim().toLowerCase();
    if (VALID_CALL_TYPES.has(normalized)) {
      conditions.push('l.call_type = ?');
      params.push(normalized);
    }
  }

  if (search && String(search).trim()) {
    const term = `%${String(search).trim()}%`;
    const fields = [
      'l.phone_number LIKE ?',
      'l.contact_name LIKE ?',
      'l.call_type LIKE ?',
      'l.device_id LIKE ?'
    ];
    params.push(term, term, term, term);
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

class CallLog {
  static create({
    userId,
    apiKeyId = null,
    deviceId = null,
    brand = null,
    model = null,
    phoneNumber,
    contactName = null,
    callType = 'incoming',
    durationSeconds = 0,
    calledAt = null,
    simSlot = null
  }) {
    if (!userId) {
      throw new Error('User ID is required to record a call log');
    }
    const cleanPhone = phoneNumber !== undefined && phoneNumber !== null ? String(phoneNumber).trim() : '';
    if (!cleanPhone) {
      throw new Error('phoneNumber is required for a call log');
    }

    const normalizedType = normalizeCallType(callType);
    const parsedDuration = Math.max(0, Number.parseInt(durationSeconds, 10) || 0);
    const now = new Date().toISOString();

    let finalCalledAt = now;
    if (calledAt !== undefined && calledAt !== null && String(calledAt).trim() !== '') {
      const numericTs = Number(calledAt);
      const parsedDate = Number.isFinite(numericTs) && String(calledAt).trim() === String(numericTs)
        ? new Date(numericTs)
        : new Date(calledAt);
      if (Number.isNaN(parsedDate.getTime())) {
        throw new Error(`Invalid calledAt timestamp: "${calledAt}"`);
      }
      finalCalledAt = parsedDate.toISOString();
    }

    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO call_logs (
        id, user_id, api_key_id, device_id, brand, model,
        phone_number, contact_name, call_type, duration_seconds, called_at, sim_slot, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      userId,
      apiKeyId,
      deviceId && String(deviceId).trim() ? String(deviceId).trim() : null,
      brand && String(brand).trim() ? String(brand).trim() : null,
      model && String(model).trim() ? String(model).trim() : null,
      cleanPhone,
      contactName && String(contactName).trim() ? String(contactName).trim() : null,
      normalizedType,
      parsedDuration,
      finalCalledAt,
      simSlot !== undefined && simSlot !== null && String(simSlot).trim() ? String(simSlot).trim() : null,
      now
    );

    return this.findById(id);
  }

  static createBatch({ userId, apiKeyId = null, deviceId = null, brand = null, model = null, items = [] }) {
    if (!userId) {
      throw new Error('User ID is required');
    }
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('At least one call log entry is required');
    }

    const createdIds = [];
    db.exec('BEGIN');
    try {
      for (const item of items) {
        const log = this.create({
          userId,
          apiKeyId,
          deviceId: item.deviceId || item.DeviceId || item.device_id || deviceId,
          brand: item.brand || item.Brand || brand,
          model: item.model || item.Model || model,
          phoneNumber: item.phoneNumber ?? item.phone_number ?? item.number ?? item.phone,
          contactName: item.contactName ?? item.contact_name ?? item.name ?? item.callerName,
          callType: item.callType ?? item.call_type ?? item.type ?? 'incoming',
          durationSeconds: item.durationSeconds ?? item.duration_seconds ?? item.duration ?? 0,
          calledAt: item.calledAt ?? item.called_at ?? item.timestamp ?? item.date,
          simSlot: item.simSlot ?? item.sim_slot
        });
        createdIds.push(log.id);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return createdIds.map((id) => this.findById(id));
  }

  static findById(id) {
    if (!id) return null;
    return db.prepare(`
      SELECT l.*, k.name as key_name, k.key_prefix, u.name as user_name, u.email as user_email
      FROM call_logs l
      LEFT JOIN api_keys k ON k.id = l.api_key_id
      LEFT JOIN users u ON u.id = l.user_id
      WHERE l.id = ?
    `).get(id) || null;
  }

  static findByUserId(userId, { deviceId, callType, search, limit = 50, page = 1 } = {}) {
    const { whereClause, params } = buildCallLogWhere({ userId, deviceId, callType, search });
    const offset = (Math.max(1, page) - 1) * limit;

    const query = `
      SELECT l.*, k.name as key_name, k.key_prefix
      FROM call_logs l
      LEFT JOIN api_keys k ON k.id = l.api_key_id
      WHERE ${whereClause}
      ORDER BY l.called_at DESC, l.created_at DESC
      LIMIT ? OFFSET ?
    `;

    params.push(limit, offset);
    return db.prepare(query).all(...params);
  }

  static countByUserId(userId, { deviceId, callType, search } = {}) {
    const { whereClause, params } = buildCallLogWhere({ userId, deviceId, callType, search });
    const row = db.prepare(`
      SELECT COUNT(*) as count
      FROM call_logs l
      WHERE ${whereClause}
    `).get(...params);
    return row ? row.count : 0;
  }

  static findAllAdmin({ userId, deviceId, callType, search, limit = 50, page = 1 } = {}) {
    const { whereClause, params } = buildCallLogWhere({
      userId,
      deviceId,
      callType,
      search,
      includeUserSearch: true
    });
    const offset = (Math.max(1, page) - 1) * limit;

    const query = `
      SELECT l.*, k.name as key_name, k.key_prefix, u.name as user_name, u.email as user_email
      FROM call_logs l
      LEFT JOIN api_keys k ON k.id = l.api_key_id
      LEFT JOIN users u ON u.id = l.user_id
      WHERE ${whereClause}
      ORDER BY l.called_at DESC, l.created_at DESC
      LIMIT ? OFFSET ?
    `;

    params.push(limit, offset);
    return db.prepare(query).all(...params);
  }

  static countAllAdmin({ userId, deviceId, callType, search } = {}) {
    const { whereClause, params } = buildCallLogWhere({
      userId,
      deviceId,
      callType,
      search,
      includeUserSearch: true
    });
    const row = db.prepare(`
      SELECT COUNT(*) as count
      FROM call_logs l
      LEFT JOIN users u ON u.id = l.user_id
      WHERE ${whereClause}
    `).get(...params);
    return row ? row.count : 0;
  }

  static delete(id, userId = null) {
    if (userId) {
      const res = db.prepare('DELETE FROM call_logs WHERE id = ? AND user_id = ?').run(id, userId);
      return res.changes > 0;
    }
    const res = db.prepare('DELETE FROM call_logs WHERE id = ?').run(id);
    return res.changes > 0;
  }

  static deleteManyAdmin({ userId, deviceId, callType, search } = {}) {
    const { whereClause, params } = buildCallLogWhere({
      userId,
      deviceId,
      callType,
      search,
      includeUserSearch: true
    });
    const res = db.prepare(`
      DELETE FROM call_logs
      WHERE id IN (
        SELECT l.id
        FROM call_logs l
        LEFT JOIN users u ON u.id = l.user_id
        WHERE ${whereClause}
      )
    `).run(...params);
    return res.changes || 0;
  }
}

CallLog.VALID_CALL_TYPES = Array.from(VALID_CALL_TYPES);

module.exports = CallLog;
