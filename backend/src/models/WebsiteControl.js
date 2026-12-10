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

function normalizeDomain(entry) {
  if (!entry || typeof entry !== 'string') return null;
  let cleaned = entry.trim().toLowerCase();
  if (!cleaned) return null;
  cleaned = cleaned.replace(/^https?:\/\//i, '');
  cleaned = cleaned.split('/')[0].split('?')[0].split('#')[0].split(':')[0].trim();
  cleaned = cleaned.replace(/^www\./, '');
  return cleaned || null;
}

function normalizeDomainList(list) {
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
    const dom = normalizeDomain(String(item || ''));
    if (dom && !seen.has(dom)) {
      seen.add(dom);
      out.push(dom);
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

function extractDomainFromUrl(urlStr) {
  try {
    const raw = String(urlStr || '').trim().replace(/^["']|["']$/g, '');
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const u = new URL(withProto);
    return normalizeDomain(u.hostname);
  } catch {
    return normalizeDomain(urlStr);
  }
}

class WebsiteControl {
  static getRules(userId, deviceId) {
    if (!userId) return { blacklist: [], whitelist: [], whitelistOnly: false, deviceId: canonicalDeviceKey(deviceId) };
    const key = canonicalDeviceKey(deviceId);
    const row = db.prepare(`
      SELECT * FROM website_rules
      WHERE user_id = ? AND device_id = ?
      LIMIT 1
    `).get(userId, key);

    if (!row) {
      return {
        deviceId: key,
        blacklist: [],
        whitelist: [],
        whitelistOnly: false,
        updatedAt: null
      };
    }

    return {
      id: row.id,
      deviceId: row.device_id,
      blacklist: safeParseJsonArray(row.blacklist_json),
      whitelist: safeParseJsonArray(row.whitelist_json),
      whitelistOnly: Boolean(row.whitelist_only),
      updatedAt: row.updated_at || row.created_at
    };
  }

  static saveRules({ userId, deviceId, blacklist, whitelist, whitelistOnly }) {
    if (!userId) throw new Error('User ID is required');
    const key = canonicalDeviceKey(deviceId);
    const now = new Date().toISOString();
    const existing = db.prepare(`
      SELECT * FROM website_rules
      WHERE user_id = ? AND device_id = ?
      LIMIT 1
    `).get(userId, key);

    const nextBlacklist = blacklist !== undefined
      ? normalizeDomainList(blacklist)
      : (existing ? safeParseJsonArray(existing.blacklist_json) : []);
    const nextWhitelist = whitelist !== undefined
      ? normalizeDomainList(whitelist)
      : (existing ? safeParseJsonArray(existing.whitelist_json) : []);
    const nextWhitelistOnly = whitelistOnly !== undefined
      ? (whitelistOnly === true || whitelistOnly === 'true' || whitelistOnly === 1 ? 1 : 0)
      : (existing ? existing.whitelist_only : 0);

    if (existing) {
      db.prepare(`
        UPDATE website_rules
        SET blacklist_json = ?,
            whitelist_json = ?,
            whitelist_only = ?,
            updated_at = ?
        WHERE id = ?
      `).run(
        JSON.stringify(nextBlacklist),
        JSON.stringify(nextWhitelist),
        nextWhitelistOnly,
        now,
        existing.id
      );
      return this.getRules(userId, key);
    }

    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO website_rules (
        id, user_id, device_id, blacklist_json, whitelist_json, whitelist_only, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      userId,
      key,
      JSON.stringify(nextBlacklist),
      JSON.stringify(nextWhitelist),
      nextWhitelistOnly,
      now,
      now
    );

    return this.getRules(userId, key);
  }

  static findDuplicateAttempt({ userId, deviceId = null, domain, url, eventTimestamp }) {
    const cleanDeviceId = normalizeDeviceId(deviceId);
    const devCond = deviceSqlCondition('', cleanDeviceId);
    const base = cleanDeviceId ? [userId, cleanDeviceId] : [userId];
    return db.prepare(`
      SELECT * FROM blocked_website_attempts
      WHERE user_id = ? AND ${devCond}
        AND LOWER(domain) = LOWER(?) AND url = ? AND event_timestamp = ?
      LIMIT 1
    `).get(...base, domain, url, eventTimestamp) || null;
  }

  static recordAttempt({
    userId,
    apiKeyId = null,
    deviceId = null,
    brand = null,
    model = null,
    domain = null,
    url = null,
    browserPackage = null,
    timestamp = null,
    date = null
  }) {
    if (!userId) throw new Error('User ID is required');
    const cleanUrl = url !== undefined && url !== null
      ? String(url).trim().replace(/^["']|["']$/g, '')
      : '';
    const cleanDomain = domain && String(domain).trim()
      ? normalizeDomain(String(domain).trim()) || String(domain).trim().toLowerCase()
      : extractDomainFromUrl(cleanUrl);

    if (!cleanDomain && !cleanUrl) {
      throw new Error('Either "domain" or "url" is required for a blocked attempt');
    }

    const finalDomain = cleanDomain || cleanUrl;
    const finalUrl = cleanUrl || `https://${finalDomain}/`;
    const finalTs = parseTimestamp(timestamp, date, true);
    const finalDate = formatDateFallback(date, finalTs);
    const cleanDeviceId = normalizeDeviceId(deviceId);

    const existing = this.findDuplicateAttempt({
      userId,
      deviceId: cleanDeviceId,
      domain: finalDomain,
      url: finalUrl,
      eventTimestamp: finalTs
    });

    if (existing) {
      return { attempt: this.findAttemptById(existing.id), duplicate: true };
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO blocked_website_attempts (
        id, user_id, api_key_id, device_id, brand, model,
        domain, url, browser_package, event_timestamp, event_date, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      userId,
      apiKeyId,
      cleanDeviceId,
      brand && String(brand).trim() ? String(brand).trim() : null,
      model && String(model).trim() ? String(model).trim() : null,
      finalDomain,
      finalUrl,
      browserPackage && String(browserPackage).trim() ? String(browserPackage).trim() : null,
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
      FROM blocked_website_attempts t
      LEFT JOIN api_keys k ON k.id = t.api_key_id
      LEFT JOIN users u ON u.id = t.user_id
      WHERE t.id = ?
    `).get(id) || null;
  }

  static queryAttempts({ userId = null, query = {}, limit = 100, page = 1, includeUser = false } = {}) {
    const filters = [];
    if (query.domain && String(query.domain).trim()) {
      filters.push({ sql: 'LOWER(t.domain) = ?', params: [String(query.domain).trim().toLowerCase()] });
    }
    if (query.browserPackage && String(query.browserPackage).trim()) {
      filters.push({ sql: 't.browser_package = ?', params: [String(query.browserPackage).trim()] });
    }

    const { whereClause, params } = buildWhereClause({
      alias: 't',
      userId,
      deviceId: query.deviceId || null,
      filters,
      search: query.search || null,
      searchColumns: ['t.domain', 't.url', 't.browser_package', 't.event_date'],
      includeUserSearch: includeUser
    });

    const offset = (Math.max(1, page) - 1) * limit;
    const selectUser = includeUser ? ', u.name as user_name, u.email as user_email' : '';
    const joinUser = includeUser ? 'LEFT JOIN users u ON u.id = t.user_id' : '';

    const rows = db.prepare(`
      SELECT t.*, k.name as key_name, k.key_prefix ${selectUser}
      FROM blocked_website_attempts t
      LEFT JOIN api_keys k ON k.id = t.api_key_id
      ${joinUser}
      WHERE ${whereClause}
      ORDER BY t.event_timestamp DESC, t.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset);

    const countRow = db.prepare(`
      SELECT COUNT(*) as count
      FROM blocked_website_attempts t
      ${joinUser}
      WHERE ${whereClause}
    `).get(...params);

    return { rows, total: countRow ? countRow.count : 0 };
  }

  static formatAttempt(row) {
    if (!row) return null;
    return {
      id: row.id,
      domain: row.domain,
      url: row.url,
      browserPackage: row.browser_package || null,
      timestamp: row.event_timestamp,
      date: row.event_date || new Date(row.event_timestamp).toISOString(),
      ...formatCommonMeta(row)
    };
  }

  static deleteAttempt(id, userId = null) {
    if (userId) {
      const res = db.prepare('DELETE FROM blocked_website_attempts WHERE id = ? AND user_id = ?').run(id, userId);
      return res.changes > 0;
    }
    const res = db.prepare('DELETE FROM blocked_website_attempts WHERE id = ?').run(id);
    return res.changes > 0;
  }

  static deleteManyAttemptsAdmin(query = {}) {
    const { whereClause, params } = buildWhereClause({
      alias: 't',
      userId: query.userId || null,
      deviceId: query.deviceId || null,
      search: query.search || null,
      searchColumns: ['t.domain', 't.url', 't.browser_package'],
      includeUserSearch: true
    });

    const res = db.prepare(`
      DELETE FROM blocked_website_attempts
      WHERE id IN (
        SELECT t.id
        FROM blocked_website_attempts t
        LEFT JOIN users u ON u.id = t.user_id
        WHERE ${whereClause}
      )
    `).run(...params);
    return res.changes || 0;
  }
}

module.exports = WebsiteControl;
