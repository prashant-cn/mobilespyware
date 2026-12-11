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
  answered_externally: 'incoming',
  unknown: 'incoming',
  out: 'outgoing',
  dialed: 'outgoing',
  missed_type: 'missed'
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

function normalizePhone(val) {
  if (!val) return '';
  return String(val).trim().replace(/[\s\-().]/g, '').toLowerCase();
}

function parseEpochMsAndIso(rawVal, fallbackMs = Date.now()) {
  if (rawVal === undefined || rawVal === null || String(rawVal).trim() === '') {
    return {
      timestampMs: fallbackMs,
      iso: new Date(fallbackMs).toISOString()
    };
  }

  const trimmed = String(rawVal).trim();
  const numeric = Number(rawVal);
  if (Number.isFinite(numeric) && /^-?\d+(\.\d+)?$/.test(trimmed)) {
    const ms = Math.trunc(numeric < 1e12 && numeric > 0 ? numeric * 1000 : numeric);
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) {
      return { timestampMs: ms, iso: d.toISOString() };
    }
  }

  const isoCandidate = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(trimmed)
    ? trimmed.replace(' ', 'T')
    : trimmed;
  const parsedDate = new Date(isoCandidate);
  if (Number.isNaN(parsedDate.getTime())) {
    throw new Error(`Invalid timestamp/date value: "${rawVal}"`);
  }
  return {
    timestampMs: parsedDate.getTime(),
    iso: parsedDate.toISOString()
  };
}

function parseCollectedAtIso(rawCollectedAt) {
  if (rawCollectedAt === undefined || rawCollectedAt === null || String(rawCollectedAt).trim() === '') {
    return null;
  }
  return parseEpochMsAndIso(rawCollectedAt).iso;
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
      'l.device_id LIKE ?',
      'l.event_date LIKE ?'
    ];
    params.push(term, term, term, term, term);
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
  static findDuplicate({ userId, deviceId = null, normalizedPhone, callType, eventTimestamp }) {
    if (!userId || !normalizedPhone || !eventTimestamp) return null;
    const cleanDevice = deviceId && String(deviceId).trim() ? String(deviceId).trim() : null;

    if (cleanDevice && cleanDevice !== '__unknown__') {
      return db.prepare(`
        SELECT * FROM call_logs
        WHERE user_id = ?
          AND device_id = ?
          AND normalized_phone = ?
          AND call_type = ?
          AND event_timestamp = ?
        LIMIT 1
      `).get(userId, cleanDevice, normalizedPhone, callType, eventTimestamp) || null;
    }

    return db.prepare(`
      SELECT * FROM call_logs
      WHERE user_id = ?
        AND (device_id IS NULL OR TRIM(device_id) = '' OR device_id = '__unknown__')
        AND normalized_phone = ?
        AND call_type = ?
        AND event_timestamp = ?
      LIMIT 1
    `).get(userId, normalizedPhone, callType, eventTimestamp) || null;
  }

  static ingestOne({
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
    timestamp = null,
    date = null,
    collectedAt = null,
    simSlot = null
  }) {
    if (!userId) {
      throw new Error('User ID is required to record a call log');
    }
    const cleanPhone = phoneNumber !== undefined && phoneNumber !== null ? String(phoneNumber).trim() : '';
    if (!cleanPhone) {
      throw new Error('phoneNumber is required for a call log');
    }

    const normPhone = normalizePhone(cleanPhone);
    const normalizedType = normalizeCallType(callType);
    const parsedDuration = Math.max(0, Number.parseInt(durationSeconds, 10) || 0);
    const cleanDeviceId = deviceId && String(deviceId).trim() ? String(deviceId).trim() : null;
    const cleanBrand = brand && String(brand).trim() ? String(brand).trim() : null;
    const cleanModel = model && String(model).trim() ? String(model).trim() : null;
    const cleanContact = contactName !== undefined && contactName !== null && String(contactName).trim()
      ? String(contactName).trim()
      : null;
    const cleanEventDate = date !== undefined && date !== null && String(date).trim()
      ? String(date).trim()
      : null;
    const cleanSim = simSlot !== undefined && simSlot !== null && String(simSlot).trim()
      ? String(simSlot).trim()
      : null;
    const collectedAtIso = parseCollectedAtIso(collectedAt);

    const rawTimeInput = timestamp ?? calledAt ?? date;
    const now = new Date().toISOString();
    const { timestampMs, iso: finalCalledAt } = parseEpochMsAndIso(rawTimeInput, Date.now());

    // Only deduplicate against existing rows when an explicit caller timestamp/calledAt/date was supplied
    const hasExplicitTimestamp = rawTimeInput !== undefined && rawTimeInput !== null && String(rawTimeInput).trim() !== '';
    if (hasExplicitTimestamp) {
      const existing = this.findDuplicate({
        userId,
        deviceId: cleanDeviceId,
        normalizedPhone: normPhone,
        callType: normalizedType,
        eventTimestamp: timestampMs
      });

      if (existing) {
        const mergedDuration = Math.max(existing.duration_seconds || 0, parsedDuration);
        db.prepare(`
          UPDATE call_logs
          SET contact_name = COALESCE(?, contact_name),
              duration_seconds = ?,
              event_date = COALESCE(?, event_date),
              collected_at = COALESCE(?, collected_at),
              brand = COALESCE(?, brand),
              model = COALESCE(?, model),
              sim_slot = COALESCE(?, sim_slot)
          WHERE id = ?
        `).run(
          cleanContact,
          mergedDuration,
          cleanEventDate,
          collectedAtIso,
          cleanBrand,
          cleanModel,
          cleanSim,
          existing.id
        );
        return { log: this.findById(existing.id), duplicate: true };
      }
    }

    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO call_logs (
        id, user_id, api_key_id, device_id, brand, model,
        phone_number, normalized_phone, contact_name, call_type, duration_seconds,
        called_at, event_timestamp, event_date, collected_at, sim_slot, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      userId,
      apiKeyId,
      cleanDeviceId,
      cleanBrand,
      cleanModel,
      cleanPhone,
      normPhone,
      cleanContact,
      normalizedType,
      parsedDuration,
      finalCalledAt,
      timestampMs,
      cleanEventDate,
      collectedAtIso,
      cleanSim,
      now
    );

    return { log: this.findById(id), duplicate: false };
  }

  static create(params) {
    return this.ingestOne(params).log;
  }

  static ingestBatch({ userId, apiKeyId = null, deviceId = null, brand = null, model = null, collectedAt = null, items = [] }) {
    if (!userId) {
      throw new Error('User ID is required');
    }
    if (!Array.isArray(items)) {
      throw new Error('callLogs must be an array of call log objects');
    }

    const collectedAtIso = parseCollectedAtIso(collectedAt);
    if (items.length === 0) {
      return { logs: [], createdCount: 0, duplicateCount: 0, collectedAt: collectedAtIso };
    }

    const results = [];
    let createdCount = 0;
    let duplicateCount = 0;

    db.exec('BEGIN');
    try {
      for (const item of items) {
        const res = this.ingestOne({
          userId,
          apiKeyId,
          deviceId: item.deviceId || item.DeviceId || item.device_id || deviceId,
          brand: item.brand || item.Brand || brand,
          model: item.model || item.Model || model,
          phoneNumber: item.phoneNumber ?? item.phone_number ?? item.number ?? item.phone,
          contactName: item.contactName ?? item.contact_name ?? item.name ?? item.callerName,
          callType: item.callType ?? item.call_type ?? item.type ?? 'incoming',
          durationSeconds: item.durationSeconds ?? item.duration_seconds ?? item.duration ?? 0,
          timestamp: item.timestamp ?? item.eventTimestamp ?? item.event_timestamp ?? null,
          calledAt: item.calledAt ?? item.called_at ?? null,
          date: item.date ?? item.eventDate ?? item.event_date ?? null,
          collectedAt: item.collectedAt ?? item.collected_at ?? collectedAtIso,
          simSlot: item.simSlot ?? item.sim_slot
        });
        results.push(res.log);
        if (res.duplicate) duplicateCount += 1;
        else createdCount += 1;
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return { logs: results, createdCount, duplicateCount, collectedAt: collectedAtIso };
  }

  static createBatch(params) {
    return this.ingestBatch(params).logs;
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
