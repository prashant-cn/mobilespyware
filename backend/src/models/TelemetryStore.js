const crypto = require('node:crypto');
const db = require('../config/database');
const {
  normalizeDeviceId,
  parseTimestamp,
  normalizeCollectedAt,
  formatDateFallback,
  extractDayKey,
  isPlaceholderBssid,
  deviceSqlCondition,
  buildWhereClause,
  formatCommonMeta
} = require('../utils/telemetryHelper');

const VALID_SMS_TYPES = new Set(['INBOX', 'SENT', 'DRAFT', 'OUTBOX', 'FAILED', 'QUEUED']);
const VALID_EMAIL_SOURCES = new Set(['DEVICE_ACCOUNT', 'CONTACT_EMAIL', 'INCOMING_EMAIL']);

function toBoolInt(val) {
  return val === true || val === 'true' || val === 1 || val === '1' ? 1 : 0;
}

function toNullableNumber(val, isInt = false) {
  if (val === undefined || val === null || String(val).trim() === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num)) return null;
  return isInt ? Math.trunc(num) : num;
}

const TELEMETRY_RESOURCES = {
  sms: {
    key: 'sms',
    label: 'SMS message',
    pluralLabel: 'SMS messages',
    tableName: 'sms_messages',
    batchKeys: ['messages', 'sms', 'items'],
    responseListKey: 'messages',
    orderBy: 't.event_timestamp DESC, t.created_at DESC',
    searchColumns: ['t.address', 't.body', 't.sms_type', 't.event_date', 't.device_id'],
    filterSpecs: [
      {
        queryKey: 'type',
        build: (val) => val ? { sql: 'UPPER(t.sms_type) = ?', params: [String(val).trim().toUpperCase()] } : null
      }
    ],
    normalizeItem(raw) {
      const address = raw.address ?? raw.sender ?? raw.phoneNumber ?? raw.phone_number;
      if (!address || !String(address).trim()) {
        throw new Error('SMS "address" is required');
      }
      const rawType = (raw.type ?? raw.smsType ?? 'INBOX').toString().trim().toUpperCase();
      if (!VALID_SMS_TYPES.has(rawType)) {
        throw new Error(`Invalid SMS type "${raw.type}". Allowed: INBOX, SENT, DRAFT, OUTBOX, FAILED, QUEUED`);
      }
      const ts = parseTimestamp(raw.timestamp ?? raw.eventTimestamp, raw.date, true);
      const extId = raw.id !== undefined && raw.id !== null && String(raw.id).trim() !== ''
        ? String(raw.id).trim()
        : null;
      return {
        external_id: extId,
        address: String(address).trim(),
        body: raw.body !== undefined && raw.body !== null ? String(raw.body) : '',
        sms_type: rawType,
        is_read: toBoolInt(raw.isRead ?? raw.is_read),
        event_timestamp: ts,
        event_date: formatDateFallback(raw.date, ts)
      };
    },
    insertColumns: [
      'id', 'user_id', 'api_key_id', 'device_id', 'brand', 'model',
      'external_id', 'address', 'body', 'sms_type', 'is_read',
      'event_timestamp', 'event_date', 'collected_at', 'created_at'
    ],
    findDuplicate(userId, cleanDeviceId, norm) {
      const devCond = deviceSqlCondition('', cleanDeviceId);
      const base = cleanDeviceId ? [userId, cleanDeviceId] : [userId];
      if (norm.external_id) {
        const byExt = db.prepare(
          `SELECT * FROM sms_messages WHERE user_id = ? AND ${devCond} AND external_id = ? LIMIT 1`
        ).get(...base, norm.external_id);
        if (byExt) return byExt;
      }
      return db.prepare(`
        SELECT * FROM sms_messages
        WHERE user_id = ? AND ${devCond}
          AND address = ? AND sms_type = ? AND event_timestamp = ? AND COALESCE(body, '') = ?
        LIMIT 1
      `).get(...base, norm.address, norm.sms_type, norm.event_timestamp, norm.body || '') || null;
    },
    formatRow(row) {
      return {
        id: row.id,
        smsId: row.external_id ? (Number.isFinite(Number(row.external_id)) ? Number(row.external_id) : row.external_id) : null,
        address: row.address,
        body: row.body || '',
        type: row.sms_type,
        isRead: Boolean(row.is_read),
        timestamp: row.event_timestamp,
        date: row.event_date || new Date(row.event_timestamp).toISOString(),
        collectedAt: row.collected_at || row.created_at,
        ...formatCommonMeta(row)
      };
    }
  },

  location: {
    key: 'location',
    label: 'location point',
    pluralLabel: 'location points',
    tableName: 'device_locations',
    batchKeys: ['locations', 'items'],
    responseListKey: 'locations',
    orderBy: 't.event_timestamp DESC, t.created_at DESC',
    searchColumns: ['t.provider', 't.event_date', 't.device_id'],
    filterSpecs: [
      {
        queryKey: 'provider',
        build: (val) => val ? { sql: 'LOWER(t.provider) = ?', params: [String(val).trim().toLowerCase()] } : null
      }
    ],
    normalizeItem(raw) {
      const lat = toNullableNumber(raw.latitude ?? raw.lat);
      const lng = toNullableNumber(raw.longitude ?? raw.lng ?? raw.lon);
      if (lat === null || lat < -90 || lat > 90) {
        throw new Error('Valid "latitude" (-90 to 90) is required');
      }
      if (lng === null || lng < -180 || lng > 180) {
        throw new Error('Valid "longitude" (-180 to 180) is required');
      }
      const ts = parseTimestamp(raw.timestamp ?? raw.eventTimestamp, raw.date, true);
      return {
        latitude: lat,
        longitude: lng,
        accuracy_meters: toNullableNumber(raw.accuracyMeters ?? raw.accuracy_meters ?? raw.accuracy),
        altitude: toNullableNumber(raw.altitude),
        speed_mps: toNullableNumber(raw.speedMps ?? raw.speed_mps ?? raw.speed),
        provider: raw.provider && String(raw.provider).trim() ? String(raw.provider).trim() : null,
        event_timestamp: ts,
        event_date: formatDateFallback(raw.date, ts)
      };
    },
    insertColumns: [
      'id', 'user_id', 'api_key_id', 'device_id', 'brand', 'model',
      'latitude', 'longitude', 'accuracy_meters', 'altitude', 'speed_mps', 'provider',
      'event_timestamp', 'event_date', 'collected_at', 'created_at'
    ],
    findDuplicate(userId, cleanDeviceId, norm) {
      const devCond = deviceSqlCondition('', cleanDeviceId);
      const base = cleanDeviceId ? [userId, cleanDeviceId] : [userId];
      return db.prepare(`
        SELECT * FROM device_locations
        WHERE user_id = ? AND ${devCond}
          AND latitude = ? AND longitude = ? AND event_timestamp = ?
        LIMIT 1
      `).get(...base, norm.latitude, norm.longitude, norm.event_timestamp) || null;
    },
    formatRow(row) {
      return {
        id: row.id,
        latitude: row.latitude,
        longitude: row.longitude,
        accuracyMeters: row.accuracy_meters,
        altitude: row.altitude,
        speedMps: row.speed_mps,
        provider: row.provider || null,
        timestamp: row.event_timestamp,
        date: row.event_date || new Date(row.event_timestamp).toISOString(),
        collectedAt: row.collected_at || row.created_at,
        ...formatCommonMeta(row)
      };
    }
  },

  emails: {
    key: 'emails',
    label: 'email record',
    pluralLabel: 'email records',
    tableName: 'device_emails',
    batchKeys: ['emails', 'items'],
    responseListKey: 'emails',
    orderBy: 't.event_timestamp DESC, t.created_at DESC',
    searchColumns: ['t.email', 't.owner_name', 't.recipient', 't.subject', 't.body', 't.account_type', 't.source'],
    filterSpecs: [
      {
        queryKey: 'source',
        build: (val) => val ? { sql: 'UPPER(t.source) = ?', params: [String(val).trim().toUpperCase()] } : null
      }
    ],
    normalizeItem(raw) {
      const email = raw.email ?? raw.address ?? raw.sender;
      if (!email || !String(email).trim()) {
        throw new Error('Email "email" address is required');
      }
      const source = (raw.source ?? 'DEVICE_ACCOUNT').toString().trim().toUpperCase();
      if (!VALID_EMAIL_SOURCES.has(source)) {
        throw new Error(`Invalid email source "${raw.source}". Allowed: DEVICE_ACCOUNT, CONTACT_EMAIL, INCOMING_EMAIL`);
      }
      const ts = parseTimestamp(raw.timestamp ?? raw.eventTimestamp, raw.date, true);
      return {
        source,
        email: String(email).trim(),
        owner_name: raw.ownerName ?? raw.owner_name ?? null,
        account_type: raw.accountType ?? raw.account_type ?? null,
        recipient: raw.recipient ?? null,
        subject: raw.subject ?? null,
        body: raw.body ?? null,
        event_timestamp: ts,
        event_date: formatDateFallback(raw.date, ts)
      };
    },
    insertColumns: [
      'id', 'user_id', 'api_key_id', 'device_id', 'brand', 'model',
      'source', 'email', 'owner_name', 'account_type', 'recipient', 'subject', 'body',
      'event_timestamp', 'event_date', 'collected_at', 'created_at'
    ],
    findDuplicate(userId, cleanDeviceId, norm) {
      const devCond = deviceSqlCondition('', cleanDeviceId);
      const base = cleanDeviceId ? [userId, cleanDeviceId] : [userId];
      return db.prepare(`
        SELECT * FROM device_emails
        WHERE user_id = ? AND ${devCond}
          AND source = ? AND LOWER(email) = LOWER(?) AND COALESCE(subject, '') = ? AND event_timestamp = ?
        LIMIT 1
      `).get(...base, norm.source, norm.email, norm.subject || '', norm.event_timestamp) || null;
    },
    formatRow(row) {
      return {
        id: row.id,
        source: row.source,
        email: row.email,
        ownerName: row.owner_name || null,
        accountType: row.account_type || null,
        recipient: row.recipient || null,
        subject: row.subject || null,
        body: row.body || null,
        timestamp: row.event_timestamp,
        date: row.event_date || new Date(row.event_timestamp).toISOString(),
        collectedAt: row.collected_at || row.created_at,
        ...formatCommonMeta(row)
      };
    }
  },

  keywords: {
    key: 'keywords',
    label: 'keyword match',
    pluralLabel: 'keyword matches',
    tableName: 'keyword_matches',
    batchKeys: ['matches', 'keywords', 'items'],
    responseListKey: 'matches',
    orderBy: 't.event_timestamp DESC, t.created_at DESC',
    searchColumns: ['t.keyword', 't.detected_in', 't.message', 't.event_date'],
    filterSpecs: [
      {
        queryKey: 'detectedIn',
        build: (val) => val ? { sql: 'LOWER(t.detected_in) = ?', params: [String(val).trim().toLowerCase()] } : null
      },
      {
        queryKey: 'keyword',
        build: (val) => val ? { sql: 'LOWER(t.keyword) = ?', params: [String(val).trim().toLowerCase()] } : null
      }
    ],
    normalizeItem(raw) {
      const keyword = raw.keyword ?? raw.term;
      if (!keyword || !String(keyword).trim()) {
        throw new Error('Keyword match "keyword" is required');
      }
      const detectedIn = raw.detectedIn ?? raw.detected_in ?? raw.source ?? 'unknown';
      const ts = parseTimestamp(raw.timestamp ?? raw.eventTimestamp, raw.date, true);
      return {
        keyword: String(keyword).trim(),
        detected_in: String(detectedIn).trim(),
        message: raw.message ?? raw.content ?? raw.text ?? null,
        notify_to_email: toBoolInt(raw.notifyToEmail ?? raw.notify_to_email),
        event_timestamp: ts,
        event_date: formatDateFallback(raw.date, ts)
      };
    },
    insertColumns: [
      'id', 'user_id', 'api_key_id', 'device_id', 'brand', 'model',
      'keyword', 'detected_in', 'message', 'notify_to_email',
      'event_timestamp', 'event_date', 'collected_at', 'created_at'
    ],
    findDuplicate(userId, cleanDeviceId, norm) {
      const devCond = deviceSqlCondition('', cleanDeviceId);
      const base = cleanDeviceId ? [userId, cleanDeviceId] : [userId];
      return db.prepare(`
        SELECT * FROM keyword_matches
        WHERE user_id = ? AND ${devCond}
          AND LOWER(keyword) = LOWER(?) AND detected_in = ? AND COALESCE(message, '') = ? AND event_timestamp = ?
        LIMIT 1
      `).get(...base, norm.keyword, norm.detected_in, norm.message || '', norm.event_timestamp) || null;
    },
    formatRow(row) {
      return {
        id: row.id,
        keyword: row.keyword,
        detectedIn: row.detected_in,
        message: row.message || null,
        notifyToEmail: Boolean(row.notify_to_email),
        timestamp: row.event_timestamp,
        date: row.event_date || new Date(row.event_timestamp).toISOString(),
        collectedAt: row.collected_at || row.created_at,
        ...formatCommonMeta(row)
      };
    }
  },

  wifi: {
    key: 'wifi',
    label: 'WiFi network',
    pluralLabel: 'WiFi networks',
    tableName: 'wifi_networks',
    batchKeys: ['networks', 'wifi', 'items'],
    responseListKey: 'networks',
    orderBy: 't.is_connected DESC, t.event_timestamp DESC, t.created_at DESC',
    searchColumns: ['t.ssid', 't.bssid', 't.capabilities', 't.device_id'],
    filterSpecs: [
      {
        queryKey: 'isConnected',
        build: (val) => {
          if (val === 'true' || val === '1') return { sql: 't.is_connected = 1', params: [] };
          if (val === 'false' || val === '0') return { sql: 't.is_connected = 0', params: [] };
          return null;
        }
      }
    ],
    normalizeItem(raw) {
      const ssid = raw.ssid ?? raw.SSID;
      const bssid = raw.bssid ?? raw.BSSID ?? null;
      if ((!ssid || !String(ssid).trim()) && (!bssid || !String(bssid).trim())) {
        throw new Error('WiFi network "ssid" or "bssid" is required');
      }
      const ts = parseTimestamp(raw.timestamp ?? raw.eventTimestamp, raw.date, true);
      const eventDate = formatDateFallback(raw.date, ts);
      const dayKey = extractDayKey(eventDate, ts);
      return {
        ssid: ssid && String(ssid).trim() ? String(ssid).trim() : String(bssid).trim(),
        bssid: bssid && String(bssid).trim() ? String(bssid).trim() : null,
        capabilities: raw.capabilities ?? null,
        rssi_dbm: toNullableNumber(raw.rssiDbm ?? raw.rssi_dbm ?? raw.rssi, true),
        frequency_mhz: toNullableNumber(raw.frequencyMhz ?? raw.frequency_mhz ?? raw.frequency, true),
        is_connected: toBoolInt(raw.isConnected ?? raw.is_connected),
        event_timestamp: ts,
        event_date: eventDate,
        day_key: dayKey
      };
    },
    insertColumns: [
      'id', 'user_id', 'api_key_id', 'device_id', 'brand', 'model',
      'ssid', 'bssid', 'capabilities', 'rssi_dbm', 'frequency_mhz', 'is_connected',
      'event_timestamp', 'event_date', 'day_key', 'collected_at', 'created_at'
    ],
    findDuplicate(userId, cleanDeviceId, norm) {
      const devCond = deviceSqlCondition('', cleanDeviceId);
      const base = cleanDeviceId ? [userId, cleanDeviceId] : [userId];
      const dayKey = norm.day_key || extractDayKey(norm.event_date, norm.event_timestamp);

      // Restrict to only ONE entry per day based on BSSID when a real BSSID MAC is present
      if (!isPlaceholderBssid(norm.bssid)) {
        return db.prepare(`
          SELECT * FROM wifi_networks
          WHERE user_id = ? AND ${devCond}
            AND day_key = ? AND LOWER(bssid) = LOWER(?)
          LIMIT 1
        `).get(...base, dayKey, norm.bssid) || null;
      }

      // Fallback when BSSID is missing/placeholder (e.g. 00:00:00:00:00:00): allow once per day per SSID+BSSID
      return db.prepare(`
        SELECT * FROM wifi_networks
        WHERE user_id = ? AND ${devCond}
          AND day_key = ? AND LOWER(ssid) = LOWER(?) AND COALESCE(LOWER(bssid), '') = LOWER(?)
        LIMIT 1
      `).get(...base, dayKey, norm.ssid, norm.bssid || '') || null;
    },
    formatRow(row) {
      return {
        id: row.id,
        ssid: row.ssid,
        bssid: row.bssid || null,
        capabilities: row.capabilities || null,
        rssiDbm: row.rssi_dbm,
        frequencyMhz: row.frequency_mhz,
        isConnected: Boolean(row.is_connected),
        timestamp: row.event_timestamp,
        date: row.event_date || new Date(row.event_timestamp).toISOString(),
        collectedAt: row.collected_at || row.created_at,
        ...formatCommonMeta(row)
      };
    }
  },

  apps: {
    key: 'apps',
    label: 'installed app',
    pluralLabel: 'installed apps',
    tableName: 'installed_apps',
    batchKeys: ['apps', 'items'],
    responseListKey: 'apps',
    orderBy: 't.is_ai_tool DESC, t.is_system_app ASC, COALESCE(t.app_name, t.package_name) ASC',
    searchColumns: ['t.package_name', 't.app_name', 't.version_name'],
    filterSpecs: [
      {
        queryKey: 'isAiTool',
        build: (val) => {
          if (val === 'true' || val === '1') return { sql: 't.is_ai_tool = 1', params: [] };
          if (val === 'false' || val === '0') return { sql: 't.is_ai_tool = 0', params: [] };
          return null;
        }
      },
      {
        queryKey: 'isSystemApp',
        build: (val) => {
          if (val === 'true' || val === '1') return { sql: 't.is_system_app = 1', params: [] };
          if (val === 'false' || val === '0') return { sql: 't.is_system_app = 0', params: [] };
          return null;
        }
      }
    ],
    normalizeItem(raw, body = {}) {
      const pkg = raw.packageName ?? raw.package_name ?? raw.pkg;
      if (!pkg || !String(pkg).trim()) {
        throw new Error('Installed app "packageName" is required');
      }
      return {
        package_name: String(pkg).trim(),
        app_name: raw.appName ?? raw.app_name ?? raw.name ?? null,
        version_name: raw.versionName ?? raw.version_name ?? null,
        version_code: toNullableNumber(raw.versionCode ?? raw.version_code, true),
        is_system_app: toBoolInt(raw.isSystemApp ?? raw.is_system_app),
        is_ai_tool: toBoolInt(raw.isAiTool ?? raw.is_ai_tool),
        first_install_time: toNullableNumber(raw.firstInstallTime ?? raw.first_install_time, true),
        last_update_time: toNullableNumber(raw.lastUpdateTime ?? raw.last_update_time, true),
        total_count: toNullableNumber(raw.totalCount ?? body.totalCount, true),
        non_system_count: toNullableNumber(raw.nonSystemCount ?? body.nonSystemCount, true),
        updated_at: new Date().toISOString()
      };
    },
    insertColumns: [
      'id', 'user_id', 'api_key_id', 'device_id', 'brand', 'model',
      'package_name', 'app_name', 'version_name', 'version_code',
      'is_system_app', 'is_ai_tool', 'first_install_time', 'last_update_time',
      'total_count', 'non_system_count', 'collected_at', 'created_at', 'updated_at'
    ],
    findDuplicate(userId, cleanDeviceId, norm) {
      const devCond = deviceSqlCondition('', cleanDeviceId);
      const base = cleanDeviceId ? [userId, cleanDeviceId] : [userId];
      return db.prepare(`
        SELECT * FROM installed_apps
        WHERE user_id = ? AND ${devCond} AND package_name = ?
        LIMIT 1
      `).get(...base, norm.package_name) || null;
    },
    upsertOnDuplicate(existing, norm, collectedAt) {
      db.prepare(`
        UPDATE installed_apps
        SET app_name = COALESCE(?, app_name),
            version_name = COALESCE(?, version_name),
            version_code = COALESCE(?, version_code),
            is_system_app = ?,
            is_ai_tool = ?,
            first_install_time = COALESCE(?, first_install_time),
            last_update_time = COALESCE(?, last_update_time),
            total_count = COALESCE(?, total_count),
            non_system_count = COALESCE(?, non_system_count),
            collected_at = ?,
            updated_at = ?
        WHERE id = ?
      `).run(
        norm.app_name,
        norm.version_name,
        norm.version_code,
        norm.is_system_app,
        norm.is_ai_tool,
        norm.first_install_time,
        norm.last_update_time,
        norm.total_count,
        norm.non_system_count,
        collectedAt,
        norm.updated_at,
        existing.id
      );
    },
    formatRow(row) {
      return {
        id: row.id,
        packageName: row.package_name,
        appName: row.app_name || null,
        versionName: row.version_name || null,
        versionCode: row.version_code,
        isSystemApp: Boolean(row.is_system_app),
        isAiTool: Boolean(row.is_ai_tool),
        firstInstallTime: row.first_install_time,
        lastUpdateTime: row.last_update_time,
        collectedAt: row.collected_at || row.updated_at || row.created_at,
        ...formatCommonMeta(row)
      };
    }
  },

  browser: {
    key: 'browser',
    label: 'browser history entry',
    pluralLabel: 'browser history entries',
    tableName: 'browser_history',
    batchKeys: ['entries', 'history', 'items'],
    responseListKey: 'entries',
    orderBy: 't.event_timestamp DESC, t.created_at DESC',
    searchColumns: ['t.title', 't.url', 't.browser_package', 't.entry_type', 't.event_date'],
    filterSpecs: [
      {
        queryKey: 'entryType',
        build: (val) => val ? { sql: 'UPPER(t.entry_type) = ?', params: [String(val).trim().toUpperCase()] } : null
      },
      {
        queryKey: 'browserPackage',
        build: (val) => val ? { sql: 't.browser_package = ?', params: [String(val).trim()] } : null
      }
    ],
    normalizeItem(raw) {
      let url = raw.url ?? raw.URL;
      if (!url || !String(url).trim()) {
        throw new Error('Browser history "url" is required');
      }
      url = String(url).trim().replace(/^["']|["']$/g, '');
      const ts = parseTimestamp(raw.timestamp ?? raw.eventTimestamp, raw.date, true);
      const entryType = (raw.entryType ?? raw.entry_type ?? 'HISTORY').toString().trim().toUpperCase();
      return {
        title: raw.title ?? null,
        url,
        browser_package: raw.browserPackage ?? raw.browser_package ?? raw.packageName ?? null,
        entry_type: entryType,
        event_timestamp: ts,
        event_date: formatDateFallback(raw.date, ts)
      };
    },
    insertColumns: [
      'id', 'user_id', 'api_key_id', 'device_id', 'brand', 'model',
      'title', 'url', 'browser_package', 'entry_type',
      'event_timestamp', 'event_date', 'collected_at', 'created_at'
    ],
    findDuplicate(userId, cleanDeviceId, norm) {
      const devCond = deviceSqlCondition('', cleanDeviceId);
      const base = cleanDeviceId ? [userId, cleanDeviceId] : [userId];
      return db.prepare(`
        SELECT * FROM browser_history
        WHERE user_id = ? AND ${devCond}
          AND url = ? AND entry_type = ? AND event_timestamp = ?
        LIMIT 1
      `).get(...base, norm.url, norm.entry_type, norm.event_timestamp) || null;
    },
    formatRow(row) {
      return {
        id: row.id,
        title: row.title || null,
        url: row.url,
        browserPackage: row.browser_package || null,
        entryType: row.entry_type,
        timestamp: row.event_timestamp,
        date: row.event_date || new Date(row.event_timestamp).toISOString(),
        collectedAt: row.collected_at || row.created_at,
        ...formatCommonMeta(row)
      };
    }
  }
};

class TelemetryStore {
  static getResource(resourceKey) {
    const res = TELEMETRY_RESOURCES[resourceKey];
    if (!res) throw new Error(`Unknown telemetry resource: ${resourceKey}`);
    return res;
  }

  static findById(resourceKey, id) {
    if (!id) return null;
    const def = this.getResource(resourceKey);
    return db.prepare(`
      SELECT t.*, k.name as key_name, k.key_prefix, u.name as user_name, u.email as user_email
      FROM ${def.tableName} t
      LEFT JOIN api_keys k ON k.id = t.api_key_id
      LEFT JOIN users u ON u.id = t.user_id
      WHERE t.id = ?
    `).get(id) || null;
  }

  static insertOrDeduplicate(resourceKey, {
    userId,
    apiKeyId = null,
    deviceId = null,
    brand = null,
    model = null,
    collectedAt = null,
    rawItem,
    body = {}
  }) {
    if (!userId) throw new Error('User ID is required');
    const def = this.getResource(resourceKey);
    const cleanDeviceId = normalizeDeviceId(deviceId);
    const cleanBrand = brand && String(brand).trim() ? String(brand).trim() : null;
    const cleanModel = model && String(model).trim() ? String(model).trim() : null;
    const finalCollectedAt = normalizeCollectedAt(collectedAt);
    const norm = def.normalizeItem(rawItem, body);

    const existing = def.findDuplicate(userId, cleanDeviceId, norm);
    if (existing) {
      if (typeof def.upsertOnDuplicate === 'function') {
        def.upsertOnDuplicate(existing, norm, finalCollectedAt);
      }
      return { record: this.findById(resourceKey, existing.id), duplicate: true };
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const rowData = {
      id,
      user_id: userId,
      api_key_id: apiKeyId,
      device_id: cleanDeviceId,
      brand: cleanBrand,
      model: cleanModel,
      collected_at: finalCollectedAt,
      created_at: now,
      ...norm
    };

    const cols = def.insertColumns;
    const placeholders = cols.map(() => '?').join(', ');
    const values = cols.map((col) => (rowData[col] === undefined ? null : rowData[col]));

    db.prepare(`INSERT INTO ${def.tableName} (${cols.join(', ')}) VALUES (${placeholders})`).run(...values);
    return { record: this.findById(resourceKey, id), duplicate: false };
  }

  static ingestBatch(resourceKey, {
    userId,
    apiKeyId = null,
    deviceId = null,
    brand = null,
    model = null,
    collectedAt = null,
    items = [],
    body = {}
  }) {
    if (!userId) throw new Error('User ID is required');
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('At least one record is required');
    }
    const finalCollectedAt = normalizeCollectedAt(collectedAt);
    const processed = [];
    let createdCount = 0;
    let duplicateCount = 0;

    db.exec('BEGIN');
    try {
      for (const item of items) {
        const res = this.insertOrDeduplicate(resourceKey, {
          userId,
          apiKeyId,
          deviceId: item.deviceId || item.DeviceId || item.device_id || deviceId,
          brand: item.brand || item.Brand || brand,
          model: item.model || item.Model || model,
          collectedAt: item.collectedAt ?? item.collected_at ?? finalCollectedAt,
          rawItem: item,
          body
        });
        processed.push(res.record);
        if (res.duplicate) duplicateCount += 1;
        else createdCount += 1;
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return { records: processed, createdCount, duplicateCount, collectedAt: finalCollectedAt };
  }

  static query(resourceKey, { userId = null, query = {}, limit = 100, page = 1, includeUser = false } = {}) {
    const def = this.getResource(resourceKey);
    const filters = (def.filterSpecs || [])
      .map((spec) => spec.build(query[spec.queryKey]))
      .filter(Boolean);

    const { whereClause, params } = buildWhereClause({
      alias: 't',
      userId,
      deviceId: query.deviceId || null,
      filters,
      search: query.search || null,
      searchColumns: def.searchColumns,
      includeUserSearch: includeUser
    });

    const offset = (Math.max(1, page) - 1) * limit;
    const selectUser = includeUser ? ', u.name as user_name, u.email as user_email' : '';
    const joinUser = includeUser ? 'LEFT JOIN users u ON u.id = t.user_id' : '';

    const rows = db.prepare(`
      SELECT t.*, k.name as key_name, k.key_prefix ${selectUser}
      FROM ${def.tableName} t
      LEFT JOIN api_keys k ON k.id = t.api_key_id
      ${joinUser}
      WHERE ${whereClause}
      ORDER BY ${def.orderBy}
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset);

    const countRow = db.prepare(`
      SELECT COUNT(*) as count
      FROM ${def.tableName} t
      ${joinUser}
      WHERE ${whereClause}
    `).get(...params);

    return {
      rows,
      total: countRow ? countRow.count : 0
    };
  }

  static delete(resourceKey, id, userId = null) {
    const def = this.getResource(resourceKey);
    if (userId) {
      const res = db.prepare(`DELETE FROM ${def.tableName} WHERE id = ? AND user_id = ?`).run(id, userId);
      return res.changes > 0;
    }
    const res = db.prepare(`DELETE FROM ${def.tableName} WHERE id = ?`).run(id);
    return res.changes > 0;
  }

  static deleteManyAdmin(resourceKey, query = {}) {
    const def = this.getResource(resourceKey);
    const filters = (def.filterSpecs || [])
      .map((spec) => spec.build(query[spec.queryKey]))
      .filter(Boolean);

    const { whereClause, params } = buildWhereClause({
      alias: 't',
      userId: query.userId || null,
      deviceId: query.deviceId || null,
      filters,
      search: query.search || null,
      searchColumns: def.searchColumns,
      includeUserSearch: true
    });

    const res = db.prepare(`
      DELETE FROM ${def.tableName}
      WHERE id IN (
        SELECT t.id
        FROM ${def.tableName} t
        LEFT JOIN users u ON u.id = t.user_id
        WHERE ${whereClause}
      )
    `).run(...params);

    return res.changes || 0;
  }
}

module.exports = {
  TelemetryStore,
  TELEMETRY_RESOURCES
};
