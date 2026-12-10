const crypto = require('node:crypto');
const db = require('../config/database');

function buildContactWhere({ userId = null, deviceId = null, search = null, includeUserSearch = false } = {}) {
  const conditions = [];
  const params = [];

  if (userId) {
    conditions.push('c.user_id = ?');
    params.push(userId);
  }

  if (deviceId !== undefined && deviceId !== null && String(deviceId).trim() !== '') {
    const d = String(deviceId).trim();
    if (d === '__unknown__' || d === 'unknown' || d === '__unassigned__' || d === 'unassigned') {
      conditions.push("(c.device_id IS NULL OR TRIM(c.device_id) = '' OR c.device_id = '__unknown__')");
    } else {
      conditions.push('c.device_id = ?');
      params.push(d);
    }
  }

  if (search && String(search).trim()) {
    const term = `%${String(search).trim()}%`;
    const fields = [
      'c.name LIKE ?',
      'c.phone_number LIKE ?',
      'c.email LIKE ?',
      'c.company LIKE ?',
      'c.notes LIKE ?',
      'c.device_id LIKE ?'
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

function normalizePhone(val) {
  if (val === undefined || val === null) return '';
  return String(val).trim().replace(/[\s\-().]/g, '').toLowerCase();
}

function normalizeDeviceId(deviceId) {
  if (deviceId === undefined || deviceId === null) return null;
  const cleaned = String(deviceId).trim();
  if (!cleaned || cleaned === '__unknown__' || cleaned === 'unknown' || cleaned === '__unassigned__') {
    return null;
  }
  return cleaned;
}

class Contact {
  static findDuplicate({ userId, deviceId = null, externalId = null, phoneNumber = null, name = '', email = '' }) {
    const cleanDeviceId = normalizeDeviceId(deviceId);
    const deviceCondition = cleanDeviceId
      ? 'device_id = ?'
      : "(device_id IS NULL OR TRIM(device_id) = '' OR device_id = '__unknown__')";
    const baseParams = cleanDeviceId ? [userId, cleanDeviceId] : [userId];

    const cleanExternalId = externalId !== undefined && externalId !== null && String(externalId).trim()
      ? String(externalId).trim()
      : null;
    if (cleanExternalId) {
      const byExt = db.prepare(
        `SELECT * FROM contacts WHERE user_id = ? AND ${deviceCondition} AND external_id = ? LIMIT 1`
      ).get(...baseParams, cleanExternalId);
      if (byExt) return byExt;
    }

    const normPhone = normalizePhone(phoneNumber);
    if (normPhone) {
      const byPhone = db.prepare(
        `SELECT * FROM contacts WHERE user_id = ? AND ${deviceCondition} AND normalized_phone = ? LIMIT 1`
      ).get(...baseParams, normPhone);
      if (byPhone) return byPhone;
    }

    const cleanName = typeof name === 'string' ? name.trim().toLowerCase() : '';
    const cleanEmail = email !== undefined && email !== null ? String(email).trim().toLowerCase() : '';
    if (!normPhone && cleanName) {
      const byNameEmail = db.prepare(
        `SELECT * FROM contacts
         WHERE user_id = ? AND ${deviceCondition}
           AND (normalized_phone IS NULL OR normalized_phone = '')
           AND LOWER(TRIM(name)) = ?
           AND LOWER(TRIM(COALESCE(email, ''))) = ?
         LIMIT 1`
      ).get(...baseParams, cleanName, cleanEmail);
      if (byNameEmail) return byNameEmail;
    }

    return null;
  }

  static createOrDeduplicate({
    userId,
    apiKeyId = null,
    deviceId = null,
    brand = null,
    model = null,
    name,
    phoneNumber = null,
    email = null,
    company = null,
    notes = null,
    externalId = null
  }) {
    if (!userId) {
      throw new Error('User ID is required to record a contact');
    }
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanPhone = phoneNumber !== undefined && phoneNumber !== null ? String(phoneNumber).trim() : '';
    const cleanEmail = email !== undefined && email !== null ? String(email).trim() : '';

    if (!cleanName && !cleanPhone) {
      throw new Error('Contact name or phoneNumber is required');
    }

    const finalName = cleanName || cleanPhone;
    const cleanDeviceId = normalizeDeviceId(deviceId);
    const cleanBrand = brand && String(brand).trim() ? String(brand).trim() : null;
    const cleanModel = model && String(model).trim() ? String(model).trim() : null;
    const cleanCompany = company && String(company).trim() ? String(company).trim() : null;
    const cleanNotes = notes && String(notes).trim() ? String(notes).trim() : null;
    const cleanExternalId = externalId !== undefined && externalId !== null && String(externalId).trim()
      ? String(externalId).trim()
      : null;
    const normPhone = normalizePhone(cleanPhone);

    const now = new Date().toISOString();

    const existing = this.findDuplicate({
      userId,
      deviceId: cleanDeviceId,
      externalId: cleanExternalId,
      phoneNumber: cleanPhone,
      name: finalName,
      email: cleanEmail
    });

    if (existing) {
      db.prepare(`
        UPDATE contacts
        SET api_key_id = COALESCE(?, api_key_id),
            brand = COALESCE(?, brand),
            model = COALESCE(?, model),
            name = COALESCE(NULLIF(?, ''), name),
            phone_number = COALESCE(NULLIF(?, ''), phone_number),
            normalized_phone = COALESCE(NULLIF(?, ''), normalized_phone),
            email = COALESCE(NULLIF(?, ''), email),
            company = COALESCE(NULLIF(?, ''), company),
            notes = COALESCE(NULLIF(?, ''), notes),
            external_id = COALESCE(NULLIF(?, ''), external_id),
            updated_at = ?
        WHERE id = ?
      `).run(
        apiKeyId,
        cleanBrand,
        cleanModel,
        finalName,
        cleanPhone,
        normPhone,
        cleanEmail,
        cleanCompany,
        cleanNotes,
        cleanExternalId,
        now,
        existing.id
      );
      return { contact: this.findById(existing.id), duplicate: true };
    }

    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO contacts (
        id, user_id, api_key_id, device_id, brand, model,
        name, phone_number, normalized_phone, email, company, notes, external_id, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      userId,
      apiKeyId,
      cleanDeviceId,
      cleanBrand,
      cleanModel,
      finalName,
      cleanPhone || null,
      normPhone,
      cleanEmail || null,
      cleanCompany,
      cleanNotes,
      cleanExternalId,
      now,
      now
    );

    return { contact: this.findById(id), duplicate: false };
  }

  static create(args) {
    return this.createOrDeduplicate(args).contact;
  }

  static createBatch({ userId, apiKeyId = null, deviceId = null, brand = null, model = null, items = [], replace = false }) {
    if (!userId) {
      throw new Error('User ID is required');
    }
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('At least one contact entry is required');
    }

    const seenContactIds = new Set();
    const resultIds = [];
    let createdCount = 0;
    let duplicateCount = 0;

    db.exec('BEGIN');
    try {
      const cleanDeviceId = normalizeDeviceId(deviceId);
      if (replace && cleanDeviceId) {
        db.prepare('DELETE FROM contacts WHERE user_id = ? AND device_id = ?').run(userId, cleanDeviceId);
      }

      for (const item of items) {
        const { contact, duplicate } = this.createOrDeduplicate({
          userId,
          apiKeyId,
          deviceId: item.deviceId || item.DeviceId || item.device_id || deviceId,
          brand: item.brand || item.Brand || brand,
          model: item.model || item.Model || model,
          name: item.name ?? item.displayName ?? item.display_name ?? item.fullName ?? item.full_name,
          phoneNumber: item.phoneNumber ?? item.phone_number ?? item.phone ?? item.number ?? item.mobile,
          email: item.email,
          company: item.company ?? item.organization,
          notes: item.notes,
          externalId: item.externalId ?? item.external_id ?? item.contactId ?? item.contact_id
        });

        if (duplicate || seenContactIds.has(contact.id)) {
          duplicateCount += 1;
        } else {
          createdCount += 1;
        }

        if (!seenContactIds.has(contact.id)) {
          seenContactIds.add(contact.id);
          resultIds.push(contact.id);
        }
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return {
      contacts: resultIds.map((id) => this.findById(id)),
      createdCount,
      duplicateCount
    };
  }

  static findById(id) {
    if (!id) return null;
    return db.prepare(`
      SELECT c.*, k.name as key_name, k.key_prefix, u.name as user_name, u.email as user_email
      FROM contacts c
      LEFT JOIN api_keys k ON k.id = c.api_key_id
      LEFT JOIN users u ON u.id = c.user_id
      WHERE c.id = ?
    `).get(id) || null;
  }

  static findByUserId(userId, { deviceId, search, limit = 50, page = 1 } = {}) {
    const { whereClause, params } = buildContactWhere({ userId, deviceId, search });
    const offset = (Math.max(1, page) - 1) * limit;

    const query = `
      SELECT c.*, k.name as key_name, k.key_prefix
      FROM contacts c
      LEFT JOIN api_keys k ON k.id = c.api_key_id
      WHERE ${whereClause}
      ORDER BY LOWER(c.name) ASC, c.created_at DESC
      LIMIT ? OFFSET ?
    `;

    params.push(limit, offset);
    return db.prepare(query).all(...params);
  }

  static countByUserId(userId, { deviceId, search } = {}) {
    const { whereClause, params } = buildContactWhere({ userId, deviceId, search });
    const row = db.prepare(`
      SELECT COUNT(*) as count
      FROM contacts c
      WHERE ${whereClause}
    `).get(...params);
    return row ? row.count : 0;
  }

  static findAllAdmin({ userId, deviceId, search, limit = 50, page = 1 } = {}) {
    const { whereClause, params } = buildContactWhere({
      userId,
      deviceId,
      search,
      includeUserSearch: true
    });
    const offset = (Math.max(1, page) - 1) * limit;

    const query = `
      SELECT c.*, k.name as key_name, k.key_prefix, u.name as user_name, u.email as user_email
      FROM contacts c
      LEFT JOIN api_keys k ON k.id = c.api_key_id
      LEFT JOIN users u ON u.id = c.user_id
      WHERE ${whereClause}
      ORDER BY LOWER(c.name) ASC, c.created_at DESC
      LIMIT ? OFFSET ?
    `;

    params.push(limit, offset);
    return db.prepare(query).all(...params);
  }

  static countAllAdmin({ userId, deviceId, search } = {}) {
    const { whereClause, params } = buildContactWhere({
      userId,
      deviceId,
      search,
      includeUserSearch: true
    });
    const row = db.prepare(`
      SELECT COUNT(*) as count
      FROM contacts c
      LEFT JOIN users u ON u.id = c.user_id
      WHERE ${whereClause}
    `).get(...params);
    return row ? row.count : 0;
  }

  static delete(id, userId = null) {
    if (userId) {
      const res = db.prepare('DELETE FROM contacts WHERE id = ? AND user_id = ?').run(id, userId);
      return res.changes > 0;
    }
    const res = db.prepare('DELETE FROM contacts WHERE id = ?').run(id);
    return res.changes > 0;
  }

  static deleteManyAdmin({ userId, deviceId, search } = {}) {
    const { whereClause, params } = buildContactWhere({
      userId,
      deviceId,
      search,
      includeUserSearch: true
    });
    const res = db.prepare(`
      DELETE FROM contacts
      WHERE id IN (
        SELECT c.id
        FROM contacts c
        LEFT JOIN users u ON u.id = c.user_id
        WHERE ${whereClause}
      )
    `).run(...params);
    return res.changes || 0;
  }
}

module.exports = Contact;
