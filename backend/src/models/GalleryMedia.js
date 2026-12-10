const crypto = require('node:crypto');
const db = require('../config/database');

function buildGalleryWhere({ userId = null, deviceId = null, mediaType = null, album = null, search = null, includeUserSearch = false } = {}) {
  const conditions = [];
  const params = [];

  if (userId) {
    conditions.push('g.user_id = ?');
    params.push(userId);
  }

  if (deviceId !== undefined && deviceId !== null && String(deviceId).trim() !== '') {
    const d = String(deviceId).trim();
    if (d === '__unknown__' || d === 'unknown' || d === '__unassigned__' || d === 'unassigned') {
      conditions.push("(g.device_id IS NULL OR TRIM(g.device_id) = '' OR g.device_id = '__unknown__')");
    } else {
      conditions.push('g.device_id = ?');
      params.push(d);
    }
  }

  if (mediaType && ['photo', 'video'].includes(String(mediaType).trim().toLowerCase())) {
    conditions.push('g.media_type = ?');
    params.push(String(mediaType).trim().toLowerCase());
  }

  if (album && String(album).trim()) {
    conditions.push('g.album = ?');
    params.push(String(album).trim());
  }

  if (search && String(search).trim()) {
    const term = `%${String(search).trim()}%`;
    const fields = [
      'g.original_name LIKE ?',
      'g.title LIKE ?',
      'g.album LIKE ?',
      'g.device_id LIKE ?',
      'g.brand LIKE ?',
      'g.model LIKE ?'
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

function normalizeDeviceId(deviceId) {
  if (deviceId === undefined || deviceId === null) return null;
  const cleaned = String(deviceId).trim();
  if (!cleaned || cleaned === '__unknown__' || cleaned === 'unknown' || cleaned === '__unassigned__') {
    return null;
  }
  return cleaned;
}

class GalleryMedia {
  static findDuplicate({ userId, deviceId = null, fileHash }) {
    if (!userId || !fileHash) return null;
    const cleanDeviceId = normalizeDeviceId(deviceId);
    const deviceCondition = cleanDeviceId
      ? 'g.device_id = ?'
      : "(g.device_id IS NULL OR TRIM(g.device_id) = '' OR g.device_id = '__unknown__')";
    const params = cleanDeviceId ? [userId, cleanDeviceId, fileHash] : [userId, fileHash];

    const row = db.prepare(`
      SELECT g.*, k.name as key_name, k.key_prefix, u.name as user_name, u.email as user_email
      FROM gallery_media g
      LEFT JOIN api_keys k ON k.id = g.api_key_id
      LEFT JOIN users u ON u.id = g.user_id
      WHERE g.user_id = ? AND ${deviceCondition} AND g.file_hash = ?
      LIMIT 1
    `).get(...params);

    return row || null;
  }

  static fillMissingMetadata(id, { album = null, brand = null, model = null, durationSeconds = 0 } = {}) {
    if (!id) return null;
    db.prepare(`
      UPDATE gallery_media
      SET album = COALESCE(NULLIF(album, ''), ?),
          brand = COALESCE(NULLIF(brand, ''), ?),
          model = COALESCE(NULLIF(model, ''), ?),
          duration_seconds = CASE
            WHEN (duration_seconds IS NULL OR duration_seconds = 0) AND ? > 0 THEN ?
            ELSE duration_seconds
          END
      WHERE id = ?
    `).run(
      album && String(album).trim() ? String(album).trim() : null,
      brand && String(brand).trim() ? String(brand).trim() : null,
      model && String(model).trim() ? String(model).trim() : null,
      Number.parseFloat(durationSeconds) || 0,
      Number.parseFloat(durationSeconds) || 0,
      id
    );
    return this.findById(id);
  }

  static create({
    userId,
    apiKeyId = null,
    mediaType = 'photo',
    filename,
    originalName,
    mimeType,
    sizeBytes,
    width = 0,
    height = 0,
    durationSeconds = 0,
    title = null,
    album = null,
    deviceId = null,
    brand = null,
    model = null,
    takenAt = null,
    fileHash = null
  }) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const normalizedType = mediaType === 'video' ? 'video' : 'photo';

    let finalTakenAt = null;
    if (takenAt !== undefined && takenAt !== null && String(takenAt).trim() !== '') {
      const numericTs = Number(takenAt);
      const parsed = Number.isFinite(numericTs) && String(takenAt).trim() === String(numericTs)
        ? new Date(numericTs)
        : new Date(takenAt);
      if (!Number.isNaN(parsed.getTime())) {
        finalTakenAt = parsed.toISOString();
      }
    }

    db.prepare(`
      INSERT INTO gallery_media (
        id, user_id, api_key_id, media_type, filename, original_name, mime_type,
        size_bytes, width, height, duration_seconds, title, album,
        device_id, brand, model, taken_at, file_hash, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      userId,
      apiKeyId,
      normalizedType,
      filename,
      originalName,
      mimeType,
      sizeBytes,
      width || 0,
      height || 0,
      Math.max(0, Number.parseFloat(durationSeconds) || 0),
      title,
      album && String(album).trim() ? String(album).trim() : null,
      normalizeDeviceId(deviceId),
      brand && String(brand).trim() ? String(brand).trim() : null,
      model && String(model).trim() ? String(model).trim() : null,
      finalTakenAt,
      fileHash || null,
      now
    );

    return this.findById(id);
  }

  static findById(id) {
    if (!id) return null;
    return db.prepare(`
      SELECT g.*, k.name as key_name, k.key_prefix, u.name as user_name, u.email as user_email
      FROM gallery_media g
      LEFT JOIN api_keys k ON k.id = g.api_key_id
      LEFT JOIN users u ON u.id = g.user_id
      WHERE g.id = ?
    `).get(id) || null;
  }

  static findByUserId(userId, { deviceId, mediaType, album, search, limit = 50, page = 1 } = {}) {
    const { whereClause, params } = buildGalleryWhere({ userId, deviceId, mediaType, album, search });
    const offset = (Math.max(1, page) - 1) * limit;

    const query = `
      SELECT g.*, k.name as key_name, k.key_prefix
      FROM gallery_media g
      LEFT JOIN api_keys k ON k.id = g.api_key_id
      WHERE ${whereClause}
      ORDER BY COALESCE(g.taken_at, g.created_at) DESC, g.created_at DESC
      LIMIT ? OFFSET ?
    `;
    params.push(limit, offset);
    return db.prepare(query).all(...params);
  }

  static countByUserId(userId, { deviceId, mediaType, album, search } = {}) {
    const { whereClause, params } = buildGalleryWhere({ userId, deviceId, mediaType, album, search });
    const row = db.prepare(`
      SELECT COUNT(*) as count
      FROM gallery_media g
      WHERE ${whereClause}
    `).get(...params);
    return row ? row.count : 0;
  }

  static getMediaCountsByUserId(userId, { deviceId } = {}) {
    const { whereClause, params } = buildGalleryWhere({ userId, deviceId });
    const rows = db.prepare(`
      SELECT g.media_type, COUNT(*) as count
      FROM gallery_media g
      WHERE ${whereClause}
      GROUP BY g.media_type
    `).all(...params);

    let photos = 0;
    let videos = 0;
    for (const r of rows) {
      if (r.media_type === 'photo') photos = r.count;
      if (r.media_type === 'video') videos = r.count;
    }
    return { photos, videos, total: photos + videos };
  }

  static findAllAdmin({ userId, deviceId, mediaType, album, search, limit = 50, page = 1 } = {}) {
    const { whereClause, params } = buildGalleryWhere({
      userId,
      deviceId,
      mediaType,
      album,
      search,
      includeUserSearch: true
    });
    const offset = (Math.max(1, page) - 1) * limit;

    const query = `
      SELECT g.*, k.name as key_name, k.key_prefix, u.name as user_name, u.email as user_email
      FROM gallery_media g
      LEFT JOIN api_keys k ON k.id = g.api_key_id
      LEFT JOIN users u ON u.id = g.user_id
      WHERE ${whereClause}
      ORDER BY COALESCE(g.taken_at, g.created_at) DESC, g.created_at DESC
      LIMIT ? OFFSET ?
    `;
    params.push(limit, offset);
    return db.prepare(query).all(...params);
  }

  static countAllAdmin({ userId, deviceId, mediaType, album, search } = {}) {
    const { whereClause, params } = buildGalleryWhere({
      userId,
      deviceId,
      mediaType,
      album,
      search,
      includeUserSearch: true
    });
    const row = db.prepare(`
      SELECT COUNT(*) as count
      FROM gallery_media g
      LEFT JOIN users u ON u.id = g.user_id
      WHERE ${whereClause}
    `).get(...params);
    return row ? row.count : 0;
  }

  static getMediaCountsAdmin({ userId, deviceId } = {}) {
    const { whereClause, params } = buildGalleryWhere({ userId, deviceId });
    const rows = db.prepare(`
      SELECT g.media_type, COUNT(*) as count
      FROM gallery_media g
      WHERE ${whereClause}
      GROUP BY g.media_type
    `).all(...params);

    let photos = 0;
    let videos = 0;
    for (const r of rows) {
      if (r.media_type === 'photo') photos = r.count;
      if (r.media_type === 'video') videos = r.count;
    }
    return { photos, videos, total: photos + videos };
  }

  static delete(id, userId = null) {
    if (userId) {
      const res = db.prepare('DELETE FROM gallery_media WHERE id = ? AND user_id = ?').run(id, userId);
      return res.changes > 0;
    }
    const res = db.prepare('DELETE FROM gallery_media WHERE id = ?').run(id);
    return res.changes > 0;
  }

  static deleteManyAdmin({ userId, deviceId, mediaType, album, search } = {}) {
    const { whereClause, params } = buildGalleryWhere({
      userId,
      deviceId,
      mediaType,
      album,
      search,
      includeUserSearch: true
    });
    const rows = db.prepare(`
      SELECT g.*
      FROM gallery_media g
      LEFT JOIN users u ON u.id = g.user_id
      WHERE ${whereClause}
    `).all(...params);

    if (rows.length === 0) return [];

    db.prepare(`
      DELETE FROM gallery_media
      WHERE id IN (
        SELECT g.id
        FROM gallery_media g
        LEFT JOIN users u ON u.id = g.user_id
        WHERE ${whereClause}
      )
    `).run(...params);

    return rows;
  }
}

module.exports = GalleryMedia;
