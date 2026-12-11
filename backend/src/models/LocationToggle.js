const crypto = require('node:crypto');
const db = require('../config/database');
const { normalizeDeviceId } = require('../utils/telemetryHelper');

const VALID_ACTIONS = new Set(['enable', 'disable']);

function canonicalDeviceKey(deviceId) {
  return normalizeDeviceId(deviceId) || '__unknown__';
}

function parseBoolFlag(val) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  const clean = String(val ?? '').trim().toLowerCase();
  if (clean === 'true' || clean === '1' || clean === 'yes') return true;
  if (clean === 'false' || clean === '0' || clean === 'no') return false;
  throw new Error(`Invalid boolean value "${val}".`);
}

function formatState(row, fallbackDeviceId = null) {
  if (!row) {
    return {
      deviceId: fallbackDeviceId,
      status: 'idle',
      displayState: 'idle',
      statusText: 'Idle',
      desiredAction: null,
      completedAction: null,
      completedTimestamp: null,
      completedAt: null,
      requestedAt: null,
      lastLocked: null,
      lastScreenOn: null,
      lastPolledAt: null
    };
  }

  const lockedKnown = row.last_locked !== null && row.last_locked !== undefined;
  const screenKnown = row.last_screen_on !== null && row.last_screen_on !== undefined;
  const lastLocked = lockedKnown ? Boolean(row.last_locked) : null;
  const lastScreenOn = screenKnown ? Boolean(row.last_screen_on) : null;

  let displayState = row.status || 'idle';
  let statusText = 'Idle';

  if (row.status === 'pending') {
    if (lastLocked === true || lastScreenOn === false) {
      displayState = 'waiting_for_unlock';
      const actionLabel = row.desired_action === 'disable' ? 'OFF' : 'ON';
      statusText = `Waiting for unlock (turn ${actionLabel})`;
    } else {
      displayState = 'pending';
      const actionLabel = row.desired_action === 'disable' ? 'OFF' : 'ON';
      statusText = `Pending (turn ${actionLabel})`;
    }
  } else if (row.status === 'completed') {
    displayState = 'completed';
    const actionLabel = row.completed_action === 'disable' ? 'OFF' : 'ON';
    const ts = row.completed_timestamp || row.completed_at;
    const timeStr = ts
      ? new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '';
    statusText = timeStr
      ? `Location successfully turned ${actionLabel} at ${timeStr}`
      : `Location successfully turned ${actionLabel}`;
  }

  return {
    deviceId: row.device_id,
    status: row.status || 'idle',
    displayState,
    statusText,
    desiredAction: row.desired_action || null,
    completedAction: row.completed_action || null,
    completedTimestamp: row.completed_timestamp || null,
    completedAt: row.completed_at || null,
    requestedAt: row.requested_at || null,
    lastLocked,
    lastScreenOn,
    lastPolledAt: row.last_polled_at || null,
    updatedAt: row.updated_at || null
  };
}

class LocationToggle {
  static findRow(userId, deviceId) {
    if (!userId) return null;
    const key = canonicalDeviceKey(deviceId);
    return db.prepare(`
      SELECT * FROM location_toggle_commands
      WHERE user_id = ? AND device_id = ?
      LIMIT 1
    `).get(userId, key) || null;
  }

  static getState(userId, deviceId) {
    const key = canonicalDeviceKey(deviceId);
    return formatState(this.findRow(userId, key), key);
  }

  static setCommand({ userId, deviceId, action }) {
    if (!userId) throw new Error('User ID is required');
    const key = canonicalDeviceKey(deviceId);
    if (!key || key === '__unknown__') throw new Error('"deviceId" is required.');

    const cleanAction = String(action || '').trim().toLowerCase();
    const now = new Date().toISOString();

    if (cleanAction === 'cancel' || cleanAction === 'clear' || cleanAction === 'idle') {
      db.prepare(`
        UPDATE location_toggle_commands
        SET status = 'idle', desired_action = NULL, updated_at = ?
        WHERE user_id = ? AND device_id = ?
      `).run(now, userId, key);
      return this.getState(userId, key);
    }

    if (!VALID_ACTIONS.has(cleanAction)) {
      throw new Error(`Invalid action "${action}". Expected "enable", "disable", or "cancel".`);
    }

    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO location_toggle_commands (
        id, user_id, device_id, desired_action, status, requested_at, updated_at
      )
      VALUES (?, ?, ?, ?, 'pending', ?, ?)
      ON CONFLICT(user_id, device_id) DO UPDATE SET
        desired_action = excluded.desired_action,
        status = 'pending',
        requested_at = excluded.requested_at,
        updated_at = excluded.updated_at
    `).run(id, userId, key, cleanAction, now, now);

    return this.getState(userId, key);
  }

  static recordPollAndEvaluate({ userId, deviceId, locked, screenOn }) {
    if (!userId) throw new Error('User ID is required');
    const key = canonicalDeviceKey(deviceId);
    if (!key || key === '__unknown__') throw new Error('"deviceId" is required.');

    const isLocked = parseBoolFlag(locked);
    const isScreenOn = parseBoolFlag(screenOn);
    const now = new Date().toISOString();
    const id = crypto.randomUUID();

    // Record latest poll lock/screen state without overwriting pending/completed command state
    db.prepare(`
      INSERT INTO location_toggle_commands (
        id, user_id, device_id, status, last_locked, last_screen_on, last_polled_at, updated_at
      )
      VALUES (?, ?, ?, 'idle', ?, ?, ?, ?)
      ON CONFLICT(user_id, device_id) DO UPDATE SET
        last_locked = excluded.last_locked,
        last_screen_on = excluded.last_screen_on,
        last_polled_at = excluded.last_polled_at
    `).run(id, userId, key, isLocked ? 1 : 0, isScreenOn ? 1 : 0, now, now);

    const row = this.findRow(userId, key);
    if (!row || row.status !== 'pending' || !row.desired_action) {
      return { enable: false, disable: false };
    }

    // CRITICAL: If phone is locked or screen is off, OS blocks Settings launch -> MUST return Idle
    if (isLocked === true || isScreenOn === false) {
      return { enable: false, disable: false };
    }

    if (row.desired_action === 'enable') {
      return { enable: true, disable: false };
    }
    if (row.desired_action === 'disable') {
      return { enable: false, disable: true };
    }

    return { enable: false, disable: false };
  }

  static reportResult({ userId, deviceId, action, success, timestamp = null }) {
    if (!userId) throw new Error('User ID is required');
    const key = canonicalDeviceKey(deviceId);
    if (!key || key === '__unknown__') throw new Error('"deviceId" is required.');

    const cleanAction = String(action || '').trim().toLowerCase();
    if (!VALID_ACTIONS.has(cleanAction)) {
      throw new Error(`Invalid action "${action}". Expected "enable" or "disable".`);
    }

    const succeeded = parseBoolFlag(success);
    const now = new Date().toISOString();
    const cleanTs = Number.isFinite(Number(timestamp)) && Number(timestamp) > 0
      ? Math.trunc(Number(timestamp))
      : Date.now();
    const completedIso = new Date(cleanTs).toISOString();

    if (!succeeded) {
      // Failure leaves pending command active so admin still sees Pending
      db.prepare(`
        UPDATE location_toggle_commands
        SET updated_at = ?
        WHERE user_id = ? AND device_id = ?
      `).run(now, userId, key);
      return this.getState(userId, key);
    }

    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO location_toggle_commands (
        id, user_id, device_id, desired_action, status,
        completed_action, completed_timestamp, completed_at, updated_at
      )
      VALUES (?, ?, ?, NULL, 'completed', ?, ?, ?, ?)
      ON CONFLICT(user_id, device_id) DO UPDATE SET
        desired_action = NULL,
        status = 'completed',
        completed_action = excluded.completed_action,
        completed_timestamp = excluded.completed_timestamp,
        completed_at = excluded.completed_at,
        updated_at = excluded.updated_at
    `).run(id, userId, key, cleanAction, cleanTs, completedIso, now);

    return this.getState(userId, key);
  }
}

LocationToggle.parseBoolFlag = parseBoolFlag;
LocationToggle.VALID_ACTIONS = Array.from(VALID_ACTIONS);

module.exports = LocationToggle;
