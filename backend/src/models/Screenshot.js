const crypto = require('node:crypto');
const db = require('../config/database');
const {
  getStorageBreakdownByDevice,
  getUserStorageSummary,
  getGlobalStorageSummary,
  emptyBucket
} = require('../utils/storageStats');

const DEVICE_FEATURE_TABLES = [
  { table: 'notifications', prop: 'notificationsCount' },
  { table: 'contacts', prop: 'contactsCount' },
  { table: 'call_logs', prop: 'callLogsCount' },
  { table: 'gallery_media', prop: 'galleryCount' },
  { table: 'timeline_events', prop: 'timelineCount' },
  { table: 'sms_messages', prop: 'smsCount' },
  { table: 'device_locations', prop: 'locationsCount' },
  { table: 'device_emails', prop: 'emailsCount' },
  { table: 'keyword_matches', prop: 'keywordsCount' },
  { table: 'wifi_networks', prop: 'wifiCount' },
  { table: 'installed_apps', prop: 'appsCount' },
  { table: 'browser_history', prop: 'browserCount' },
  { table: 'blocked_website_attempts', prop: 'blockedAttemptsCount' },
  { table: 'surroundings_clips', prop: 'surroundingsCount' },
  { table: 'blocked_app_attempts', prop: 'blockedAppAttemptsCount' },
  { table: 'camera_photos', prop: 'cameraCount' },
  { table: 'keylogger_entries', prop: 'keyloggerCount' },
  { table: 'call_recordings', prop: 'callRecordingsCount' }
];

function buildDeviceFeatureCounts(stmts, userId, deviceId) {
  const counts = {};
  for (const { prop, stmt } of stmts) {
    const row = deviceId !== undefined ? stmt.get(userId, deviceId) : stmt.get(userId);
    counts[prop] = row ? row.count : 0;
  }
  return counts;
}

class Screenshot {
  static create({
    userId,
    apiKeyId = null,
    filename,
    originalName,
    mimeType,
    sizeBytes,
    width = 0,
    height = 0,
    title = null,
    tags = null,
    deviceId = null,
    brand = null,
    model = null,
    packageName = null,
    screenShotType = 'manual'
  }) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const type = (screenShotType || 'manual').trim().toLowerCase() === 'auto' ? 'auto' : 'manual';
    const stmt = db.prepare(`
      INSERT INTO screenshots (
        id, user_id, api_key_id, filename, original_name, mime_type,
        size_bytes, width, height, title, tags, device_id, brand, model, package_name, screenshot_type, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      id,
      userId,
      apiKeyId,
      filename,
      originalName,
      mimeType,
      sizeBytes,
      width,
      height,
      title,
      tags,
      deviceId,
      brand,
      model,
      packageName,
      type,
      now
    );
    return this.findById(id);
  }

  static findById(id) {
    if (!id) return null;
    const stmt = db.prepare(`
      SELECT s.*, k.name as key_name, k.key_prefix
      FROM screenshots s
      LEFT JOIN api_keys k ON k.id = s.api_key_id
      WHERE s.id = ?
    `);
    const row = stmt.get(id);
    return row || null;
  }

  static findByUserId(userId, { search = '', deviceId = '', brand = '', model = '', packageName = '', screenShotType = '', limit = 50, offset = 0 } = {}) {
    if (!userId) return [];
    
    let sql = `
      SELECT s.*, k.name as key_name, k.key_prefix
      FROM screenshots s
      LEFT JOIN api_keys k ON k.id = s.api_key_id
      WHERE s.user_id = ?
    `;
    const params = [userId];

    if (search && search.trim()) {
      sql += ` AND (s.original_name LIKE ? OR s.title LIKE ? OR s.tags LIKE ? OR s.device_id LIKE ? OR s.brand LIKE ? OR s.model LIKE ? OR s.package_name LIKE ?)`;
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term, term, term, term);
    }

    if (deviceId && deviceId.trim()) {
      const d = deviceId.trim();
      if (d === '__unknown__' || d === 'unknown' || d === '__unassigned__' || d === 'unassigned') {
        sql += ` AND (s.device_id IS NULL OR TRIM(s.device_id) = '')`;
      } else {
        sql += ` AND s.device_id = ?`;
        params.push(d);
      }
    }

    if (brand && brand.trim()) {
      sql += ` AND s.brand = ?`;
      params.push(brand.trim());
    }

    if (model && model.trim()) {
      sql += ` AND s.model = ?`;
      params.push(model.trim());
    }

    if (packageName && packageName.trim()) {
      sql += ` AND s.package_name = ?`;
      params.push(packageName.trim());
    }

    if (screenShotType && screenShotType.trim()) {
      const t = screenShotType.trim().toLowerCase();
      if (['auto', 'manual'].includes(t)) {
        sql += ` AND s.screenshot_type = ?`;
        params.push(t);
      }
    }

    sql += ` ORDER BY s.created_at DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const stmt = db.prepare(sql);
    return stmt.all(...params);
  }

  static countByUserId(userId, { search = '', deviceId = '', brand = '', model = '', packageName = '', screenShotType = '' } = {}) {
    if (!userId) return 0;
    let sql = `SELECT COUNT(*) as count FROM screenshots WHERE user_id = ?`;
    const params = [userId];

    if (search && search.trim()) {
      sql += ` AND (original_name LIKE ? OR title LIKE ? OR tags LIKE ? OR device_id LIKE ? OR brand LIKE ? OR model LIKE ? OR package_name LIKE ?)`;
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term, term, term, term);
    }

    if (deviceId && deviceId.trim()) {
      const d = deviceId.trim();
      if (d === '__unknown__' || d === 'unknown' || d === '__unassigned__' || d === 'unassigned') {
        sql += ` AND (device_id IS NULL OR TRIM(device_id) = '')`;
      } else {
        sql += ` AND device_id = ?`;
        params.push(d);
      }
    }

    if (brand && brand.trim()) {
      sql += ` AND brand = ?`;
      params.push(brand.trim());
    }

    if (model && model.trim()) {
      sql += ` AND model = ?`;
      params.push(model.trim());
    }

    if (packageName && packageName.trim()) {
      sql += ` AND package_name = ?`;
      params.push(packageName.trim());
    }

    if (screenShotType && screenShotType.trim()) {
      const t = screenShotType.trim().toLowerCase();
      if (['auto', 'manual'].includes(t)) {
        sql += ` AND screenshot_type = ?`;
        params.push(t);
      }
    }

    const stmt = db.prepare(sql);
    const row = stmt.get(...params);
    return row ? row.count : 0;
  }

  static getDevicesSummary(userId) {
    if (!userId) return [];

    try {
      // 1. Devices that have an explicit deviceId
      const stmt = db.prepare(`
        SELECT
          device_id,
          COALESCE(MAX(CASE WHEN brand IS NOT NULL AND TRIM(brand) != '' THEN brand ELSE NULL END), 'Generic') as brand,
          COALESCE(MAX(CASE WHEN model IS NOT NULL AND TRIM(model) != '' THEN model ELSE NULL END), 'Unknown Model') as model,
          COUNT(*) as count,
          COALESCE(SUM(size_bytes), 0) as total_bytes,
          MAX(created_at) as last_activity
        FROM screenshots
        WHERE user_id = ? AND device_id IS NOT NULL AND TRIM(device_id) != ''
        GROUP BY device_id
        ORDER BY last_activity DESC
      `);

      const rows = stmt.all(userId);

      const thumbStmt = db.prepare(
        `SELECT id, filename, mime_type, width, height, title, created_at FROM screenshots WHERE user_id = ? AND device_id = ? ORDER BY created_at DESC LIMIT 4`
      );
      const countStmts = DEVICE_FEATURE_TABLES.map((spec) => ({
        ...spec,
        stmt: db.prepare(`SELECT COUNT(*) as count FROM ${spec.table} WHERE user_id = ? AND device_id = ?`)
      }));

      const storageByDevice = getStorageBreakdownByDevice(userId);
      const seenDeviceIds = new Set();
      const devices = rows.map((row) => {
        seenDeviceIds.add(row.device_id);
        const thumbs = thumbStmt.all(userId, row.device_id);
        const counts = buildDeviceFeatureCounts(countStmts, userId, row.device_id);
        const devStorage = storageByDevice.get(`${userId}::${row.device_id}`) || emptyBucket();

        return {
          deviceId: row.device_id,
          displayName: (row.brand !== 'Generic' && row.model !== 'Unknown Model')
            ? `${row.brand} ${row.model}`
            : (row.model !== 'Unknown Model' ? row.model : row.device_id),
          brand: row.brand,
          model: row.model,
          count: row.count,
          ...counts,
          totalBytes: devStorage.totalBytes,
          storageBreakdown: devStorage,
          lastActivity: row.last_activity,
          thumbnails: thumbs,
          isUnknown: false
        };
      });

      // Include extra devices present in any telemetry feature table even if 0 screenshots
      const extraUnions = DEVICE_FEATURE_TABLES.map(
        ({ table }) => `SELECT device_id, brand, model, created_at FROM ${table} WHERE user_id = ? AND device_id IS NOT NULL AND TRIM(device_id) != '' AND device_id != '__unknown__'`
      ).join('\n          UNION ALL\n          ');
      const extraDevicesStmt = db.prepare(`
        SELECT device_id,
          COALESCE(MAX(CASE WHEN brand IS NOT NULL AND TRIM(brand) != '' THEN brand ELSE NULL END), 'Generic') as brand,
          COALESCE(MAX(CASE WHEN model IS NOT NULL AND TRIM(model) != '' THEN model ELSE NULL END), 'Unknown Model') as model,
          MAX(created_at) as last_activity
        FROM (
          ${extraUnions}
        )
        GROUP BY device_id
      `);
      const extraParams = DEVICE_FEATURE_TABLES.map(() => userId);
      for (const extra of extraDevicesStmt.all(...extraParams)) {
        if (seenDeviceIds.has(extra.device_id)) continue;
        seenDeviceIds.add(extra.device_id);
        const counts = buildDeviceFeatureCounts(countStmts, userId, extra.device_id);
        const devStorage = storageByDevice.get(`${userId}::${extra.device_id}`) || emptyBucket();
        devices.push({
          deviceId: extra.device_id,
          displayName: (extra.brand !== 'Generic' && extra.model !== 'Unknown Model')
            ? `${extra.brand} ${extra.model}`
            : (extra.model !== 'Unknown Model' ? extra.model : extra.device_id),
          brand: extra.brand,
          model: extra.model,
          count: 0,
          ...counts,
          totalBytes: devStorage.totalBytes,
          storageBreakdown: devStorage,
          lastActivity: extra.last_activity,
          thumbnails: [],
          isUnknown: false
        });
      }

      // 2. Separate "Unknown Device" folder for all captures without device related info
      const unknownStmt = db.prepare(`
        SELECT
          COUNT(*) as count,
          COALESCE(SUM(size_bytes), 0) as total_bytes,
          MAX(created_at) as last_activity
        FROM screenshots
        WHERE user_id = ? AND (device_id IS NULL OR TRIM(device_id) = '')
      `);
      const unknownRow = unknownStmt.get(userId);
      const unknownCountStmts = DEVICE_FEATURE_TABLES.map((spec) => ({
        ...spec,
        stmt: db.prepare(`SELECT COUNT(*) as count FROM ${spec.table} WHERE user_id = ? AND (device_id IS NULL OR TRIM(device_id) = '' OR device_id = '__unknown__')`)
      }));
      const unknownCounts = buildDeviceFeatureCounts(unknownCountStmts, userId);
      const hasUnknownData = (unknownRow && unknownRow.count > 0) ||
        Object.values(unknownCounts).some((c) => c > 0);

      if (hasUnknownData) {
        const unknownThumbsStmt = db.prepare(`
          SELECT id, filename, mime_type, width, height, title, created_at
          FROM screenshots
          WHERE user_id = ? AND (device_id IS NULL OR TRIM(device_id) = '')
          ORDER BY created_at DESC
          LIMIT 4
        `);
        const unknownThumbs = unknownThumbsStmt.all(userId);

        const unknownStorage = storageByDevice.get(`${userId}::__unknown__`) || emptyBucket();

        devices.push({
          deviceId: '__unknown__',
          displayName: 'Unknown Device',
          brand: 'General',
          model: 'Unknown Device',
          count: unknownRow ? unknownRow.count : 0,
          ...unknownCounts,
          totalBytes: unknownStorage.totalBytes,
          storageBreakdown: unknownStorage,
          lastActivity: unknownRow ? unknownRow.last_activity : null,
          thumbnails: unknownThumbs,
          isUnknown: true
        });
      }

      return devices;
    } catch (err) {
      console.error('Error in getDevicesSummary:', err);
      return [];
    }
  }

  static getAdminDevicesSummary({ userId = '' } = {}) {
    try {
      let sql = `
        SELECT
          s.device_id,
          s.user_id,
          u.name as user_name,
          u.email as user_email,
          COALESCE(s.brand, 'Generic') as brand,
          COALESCE(s.model, 'Unknown Model') as model,
          COUNT(s.id) as count,
          COALESCE(SUM(s.size_bytes), 0) as total_bytes,
          MAX(s.created_at) as last_activity
        FROM screenshots s
        LEFT JOIN users u ON u.id = s.user_id
        WHERE s.device_id IS NOT NULL AND TRIM(s.device_id) != ''
      `;
      const params = [];
      if (userId && userId.trim()) {
        sql += ` AND s.user_id = ?`;
        params.push(userId.trim());
      }
      sql += ` GROUP BY s.user_id, s.device_id ORDER BY last_activity DESC`;

      const rows = db.prepare(sql).all(...params);

      const thumbStmt = db.prepare(
        `SELECT id, filename, mime_type, width, height, title, created_at FROM screenshots WHERE user_id = ? AND device_id = ? ORDER BY created_at DESC LIMIT 4`
      );
      const adminCountStmts = DEVICE_FEATURE_TABLES.map((spec) => ({
        ...spec,
        stmt: db.prepare(`SELECT COUNT(*) as count FROM ${spec.table} WHERE user_id = ? AND device_id = ?`)
      }));

      const storageByDevice = getStorageBreakdownByDevice(userId);
      const seenAdminKeys = new Set();
      const devices = rows.map((row) => {
        seenAdminKeys.add(`${row.user_id}::${row.device_id}`);
        const thumbs = thumbStmt.all(row.user_id, row.device_id);
        const counts = buildDeviceFeatureCounts(adminCountStmts, row.user_id, row.device_id);
        const devStorage = storageByDevice.get(`${row.user_id}::${row.device_id}`) || emptyBucket();
        return {
          deviceId: row.device_id,
          userId: row.user_id,
          userName: row.user_name || 'User',
          userEmail: row.user_email || '',
          displayName: (row.brand !== 'Generic' && row.model !== 'Unknown Model')
            ? `${row.brand} ${row.model}`
            : (row.model !== 'Unknown Model' ? row.model : row.device_id),
          brand: row.brand,
          model: row.model,
          count: row.count,
          ...counts,
          totalBytes: devStorage.totalBytes,
          storageBreakdown: devStorage,
          lastActivity: row.last_activity,
          thumbnails: thumbs,
          isUnknown: false
        };
      });

      // Include extra devices present in any telemetry feature table even if 0 screenshots
      const extraAdminUnions = DEVICE_FEATURE_TABLES.map(
        ({ table }) => `SELECT user_id, device_id, brand, model, created_at FROM ${table} WHERE device_id IS NOT NULL AND TRIM(device_id) != '' AND device_id != '__unknown__'`
      ).join('\n          UNION ALL\n          ');
      let extraAdminSql = `
        SELECT
          d.device_id,
          d.user_id,
          u.name as user_name,
          u.email as user_email,
          COALESCE(MAX(CASE WHEN d.brand IS NOT NULL AND TRIM(d.brand) != '' THEN d.brand ELSE NULL END), 'Generic') as brand,
          COALESCE(MAX(CASE WHEN d.model IS NOT NULL AND TRIM(d.model) != '' THEN d.model ELSE NULL END), 'Unknown Model') as model,
          MAX(d.created_at) as last_activity
        FROM (
          ${extraAdminUnions}
        ) d
        LEFT JOIN users u ON u.id = d.user_id
        WHERE 1=1
      `;
      const extraAdminParams = [];
      if (userId && userId.trim()) {
        extraAdminSql += ` AND d.user_id = ?`;
        extraAdminParams.push(userId.trim());
      }
      extraAdminSql += ` GROUP BY d.user_id, d.device_id`;

      for (const extra of db.prepare(extraAdminSql).all(...extraAdminParams)) {
        const key = `${extra.user_id}::${extra.device_id}`;
        if (seenAdminKeys.has(key)) continue;
        seenAdminKeys.add(key);
        const counts = buildDeviceFeatureCounts(adminCountStmts, extra.user_id, extra.device_id);
        const devStorage = storageByDevice.get(key) || emptyBucket();
        devices.push({
          deviceId: extra.device_id,
          userId: extra.user_id,
          userName: extra.user_name || 'User',
          userEmail: extra.user_email || '',
          displayName: (extra.brand !== 'Generic' && extra.model !== 'Unknown Model')
            ? `${extra.brand} ${extra.model}`
            : (extra.model !== 'Unknown Model' ? extra.model : extra.device_id),
          brand: extra.brand,
          model: extra.model,
          count: 0,
          ...counts,
          totalBytes: devStorage.totalBytes,
          storageBreakdown: devStorage,
          lastActivity: extra.last_activity,
          thumbnails: [],
          isUnknown: false
        });
      }

      // Unknown device group for captures without device_id
      let unknownSql = `
        SELECT
          s.user_id,
          u.name as user_name,
          u.email as user_email,
          COUNT(s.id) as count,
          COALESCE(SUM(s.size_bytes), 0) as total_bytes,
          MAX(s.created_at) as last_activity
        FROM screenshots s
        LEFT JOIN users u ON u.id = s.user_id
        WHERE (s.device_id IS NULL OR TRIM(s.device_id) = '')
      `;
      const unknownParams = [];
      if (userId && userId.trim()) {
        unknownSql += ` AND s.user_id = ?`;
        unknownParams.push(userId.trim());
      }
      unknownSql += ` GROUP BY s.user_id HAVING count > 0`;

      const unknownRows = db.prepare(unknownSql).all(...unknownParams);
      const unknownThumbStmt = db.prepare(
        `SELECT id, filename, mime_type, width, height, title, created_at FROM screenshots WHERE user_id = ? AND (device_id IS NULL OR TRIM(device_id) = '') ORDER BY created_at DESC LIMIT 4`
      );
      const adminUnknownCountStmts = DEVICE_FEATURE_TABLES.map((spec) => ({
        ...spec,
        stmt: db.prepare(`SELECT COUNT(*) as count FROM ${spec.table} WHERE user_id = ? AND (device_id IS NULL OR TRIM(device_id) = '' OR device_id = '__unknown__')`)
      }));

      for (const uRow of unknownRows) {
        const thumbs = unknownThumbStmt.all(uRow.user_id);
        const counts = buildDeviceFeatureCounts(adminUnknownCountStmts, uRow.user_id);
        const unknownStorage = storageByDevice.get(`${uRow.user_id}::__unknown__`) || emptyBucket();
        devices.push({
          deviceId: '__unknown__',
          userId: uRow.user_id,
          userName: uRow.user_name || 'User',
          userEmail: uRow.user_email || '',
          displayName: userId ? 'Unknown Device' : `Unknown Device (${uRow.user_name || uRow.user_email})`,
          brand: 'General',
          model: 'Unknown Device',
          count: uRow.count,
          ...counts,
          totalBytes: unknownStorage.totalBytes,
          storageBreakdown: unknownStorage,
          lastActivity: uRow.last_activity,
          thumbnails: thumbs,
          isUnknown: true
        });
      }

      return devices;
    } catch (err) {
      console.error('Error in getAdminDevicesSummary:', err);
      return [];
    }
  }

  static getFilterOptions(userId) {
    if (!userId) {
      return { deviceIds: [], brands: [], models: [], packageNames: [] };
    }

    const getDistinct = (col) => {
      try {
        const stmt = db.prepare(`
          SELECT DISTINCT ${col} as val
          FROM screenshots
          WHERE user_id = ? AND ${col} IS NOT NULL AND TRIM(${col}) != ''
          ORDER BY ${col} ASC
        `);
        return stmt.all(userId).map((r) => r.val);
      } catch {
        return [];
      }
    };

    return {
      deviceIds: getDistinct('device_id'),
      brands: getDistinct('brand'),
      models: getDistinct('model'),
      packageNames: getDistinct('package_name'),
      screenshotTypes: ['manual', 'auto']
    };
  }

  static delete(id, userId) {
    const stmt = db.prepare(`
      DELETE FROM screenshots WHERE id = ? AND user_id = ?
    `);
    return stmt.run(id, userId);
  }

  static getStats(userId) {
    if (!userId) {
      return { totalCount: 0, totalBytes: 0, storageBreakdown: emptyBucket(), todayCount: 0, weekCount: 0 };
    }

    const totalsStmt = db.prepare(`
      SELECT COUNT(*) as total_count
      FROM screenshots
      WHERE user_id = ?
    `);
    const totals = totalsStmt.get(userId);
    const storage = getUserStorageSummary(userId);

    const todayStmt = db.prepare(`
      SELECT COUNT(*) as today_count
      FROM screenshots
      WHERE user_id = ? AND date(created_at) = date('now')
    `);
    const today = todayStmt.get(userId);

    const weekStmt = db.prepare(`
      SELECT COUNT(*) as week_count
      FROM screenshots
      WHERE user_id = ? AND datetime(created_at) >= datetime('now', '-7 days')
    `);
    const week = weekStmt.get(userId);

    return {
      totalCount: totals ? totals.total_count : 0,
      totalBytes: storage.totalBytes,
      storageBreakdown: storage,
      todayCount: today ? today.today_count : 0,
      weekCount: week ? week.week_count : 0
    };
  }

  static findAll({ search = '', userId = '', deviceId = '', brand = '', model = '', packageName = '', screenShotType = '', limit = 50, offset = 0 } = {}) {
    let sql = `
      SELECT
        s.*,
        k.name as key_name,
        k.key_prefix,
        u.name as user_name,
        u.email as user_email
      FROM screenshots s
      LEFT JOIN api_keys k ON k.id = s.api_key_id
      LEFT JOIN users u ON u.id = s.user_id
      WHERE 1=1
    `;
    const params = [];

    if (userId && userId.trim()) {
      sql += ` AND s.user_id = ?`;
      params.push(userId.trim());
    }

    if (search && search.trim()) {
      sql += ` AND (s.original_name LIKE ? OR s.title LIKE ? OR s.tags LIKE ? OR s.device_id LIKE ? OR s.brand LIKE ? OR s.model LIKE ? OR s.package_name LIKE ? OR u.name LIKE ? OR u.email LIKE ?)`;
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term, term, term, term, term, term);
    }

    if (deviceId && deviceId.trim()) {
      const d = deviceId.trim();
      if (d === '__unknown__' || d === 'unknown' || d === '__unassigned__' || d === 'unassigned') {
        sql += ` AND (s.device_id IS NULL OR TRIM(s.device_id) = '')`;
      } else {
        sql += ` AND s.device_id = ?`;
        params.push(d);
      }
    }

    if (brand && brand.trim()) {
      sql += ` AND s.brand = ?`;
      params.push(brand.trim());
    }

    if (model && model.trim()) {
      sql += ` AND s.model = ?`;
      params.push(model.trim());
    }

    if (packageName && packageName.trim()) {
      sql += ` AND s.package_name = ?`;
      params.push(packageName.trim());
    }

    if (screenShotType && screenShotType.trim()) {
      const t = screenShotType.trim().toLowerCase();
      if (['auto', 'manual'].includes(t)) {
        sql += ` AND s.screenshot_type = ?`;
        params.push(t);
      }
    }

    sql += ` ORDER BY s.created_at DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const stmt = db.prepare(sql);
    return stmt.all(...params);
  }

  static countAll({ search = '', userId = '', deviceId = '', brand = '', model = '', packageName = '', screenShotType = '' } = {}) {
    let sql = `
      SELECT COUNT(*) as count
      FROM screenshots s
      LEFT JOIN users u ON u.id = s.user_id
      WHERE 1=1
    `;
    const params = [];

    if (userId && userId.trim()) {
      sql += ` AND s.user_id = ?`;
      params.push(userId.trim());
    }

    if (search && search.trim()) {
      sql += ` AND (s.original_name LIKE ? OR s.title LIKE ? OR s.tags LIKE ? OR s.device_id LIKE ? OR s.brand LIKE ? OR s.model LIKE ? OR s.package_name LIKE ? OR u.name LIKE ? OR u.email LIKE ?)`;
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term, term, term, term, term, term);
    }

    if (deviceId && deviceId.trim()) {
      const d = deviceId.trim();
      if (d === '__unknown__' || d === 'unknown' || d === '__unassigned__' || d === 'unassigned') {
        sql += ` AND (s.device_id IS NULL OR TRIM(s.device_id) = '')`;
      } else {
        sql += ` AND s.device_id = ?`;
        params.push(d);
      }
    }

    if (brand && brand.trim()) {
      sql += ` AND s.brand = ?`;
      params.push(brand.trim());
    }

    if (model && model.trim()) {
      sql += ` AND s.model = ?`;
      params.push(model.trim());
    }

    if (packageName && packageName.trim()) {
      sql += ` AND s.package_name = ?`;
      params.push(packageName.trim());
    }

    if (screenShotType && screenShotType.trim()) {
      const t = screenShotType.trim().toLowerCase();
      if (['auto', 'manual'].includes(t)) {
        sql += ` AND s.screenshot_type = ?`;
        params.push(t);
      }
    }

    const stmt = db.prepare(sql);
    const row = stmt.get(...params);
    return row ? row.count : 0;
  }

  static getGlobalStats() {
    const totalUsers = db.prepare(`SELECT COUNT(*) as count FROM users`).get().count;
    const totals = db.prepare(`SELECT COUNT(*) as count FROM screenshots`).get();
    const storage = getGlobalStorageSummary();
    const typeCounts = db.prepare(`SELECT screenshot_type, COUNT(*) as count FROM screenshots GROUP BY screenshot_type`).all();
    const activeKeys = db.prepare(`SELECT COUNT(*) as count FROM api_keys WHERE is_active = 1`).get().count;
    const todayCount = db.prepare(`SELECT COUNT(*) as count FROM screenshots WHERE date(created_at) = date('now')`).get().count;
    const weekCount = db.prepare(`SELECT COUNT(*) as count FROM screenshots WHERE datetime(created_at) >= datetime('now', '-7 days')`).get().count;

    let autoCount = 0;
    let manualCount = 0;
    for (const row of typeCounts) {
      if (row.screenshot_type === 'auto') autoCount = row.count;
      if (row.screenshot_type === 'manual') manualCount = row.count;
    }

    const topDevices = db.prepare(`
      SELECT
        COALESCE(device_id, '__unknown__') as device_id,
        COALESCE(MAX(brand), 'Generic') as brand,
        COALESCE(MAX(model), 'Unknown Model') as model,
        COUNT(*) as count
      FROM screenshots
      GROUP BY device_id
      ORDER BY count DESC
      LIMIT 5
    `).all();

    return {
      totalUsers,
      totalScreenshots: totals.count,
      totalBytes: storage.totalBytes,
      storageBreakdown: storage,
      activeKeys,
      autoCount,
      manualCount,
      todayCount,
      weekCount,
      topDevices
    };
  }

  static adminDelete(id) {
    const stmt = db.prepare(`DELETE FROM screenshots WHERE id = ?`);
    return stmt.run(id);
  }

  static adminDeleteMany({ search = '', userId = '', deviceId = '', brand = '', model = '', packageName = '', screenShotType = '' } = {}) {
    const rows = this.findAll({
      search,
      userId,
      deviceId,
      brand,
      model,
      packageName,
      screenShotType,
      limit: 100000,
      offset: 0
    });
    if (rows.length === 0) return [];

    const deleteStmt = db.prepare(`DELETE FROM screenshots WHERE id = ?`);
    db.exec('BEGIN');
    try {
      for (const row of rows) {
        deleteStmt.run(row.id);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return rows;
  }

  /**
   * Purge an entire device and all its captures/telemetry/rules for a user across all device-scoped tables.
   */
  static adminDeleteDevice({ userId, deviceId }) {
    if (!userId || !deviceId) {
      throw new Error('Both userId and deviceId are required.');
    }

    const isUnknown = deviceId === '__unknown__';
    const condition = isUnknown
      ? `user_id = ? AND (device_id IS NULL OR TRIM(device_id) = '' OR device_id = '__unknown__')`
      : `user_id = ? AND device_id = ?`;
    const params = isUnknown ? [userId] : [userId, deviceId];

    // Collect media records first so physical files can be unlinked cleanly
    const screenshotFiles = db.prepare(`SELECT id, filename, user_id, device_id FROM screenshots WHERE ${condition}`).all(...params);
    const galleryFiles = db.prepare(`SELECT id, filename, media_type, user_id, device_id FROM gallery_media WHERE ${condition}`).all(...params);
    const surroundingsFiles = db.prepare(`SELECT id, filename, user_id, device_id FROM surroundings_clips WHERE ${condition}`).all(...params);
    const cameraFiles = db.prepare(`SELECT id, filename, user_id, device_id FROM camera_photos WHERE ${condition}`).all(...params);
    const callRecordingFiles = db.prepare(`SELECT id, filename, user_id, device_id FROM call_recordings WHERE ${condition}`).all(...params);

    const deviceTables = [
      'screenshots',
      ...DEVICE_FEATURE_TABLES.map((spec) => spec.table),
      'stream_sessions',
      'website_rules',
      'surroundings_requests',
      'blocked_app_rules',
      'camera_requests',
      'device_lock_states',
      'location_toggle_commands'
    ];

    let deletedRows = 0;
    db.exec('BEGIN');
    try {
      for (const table of deviceTables) {
        const info = db.prepare(`DELETE FROM ${table} WHERE ${condition}`).run(...params);
        deletedRows += info.changes || 0;
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return {
      deletedRows,
      screenshotFiles,
      galleryFiles,
      surroundingsFiles,
      cameraFiles,
      callRecordingFiles
    };
  }
}

module.exports = Screenshot;
