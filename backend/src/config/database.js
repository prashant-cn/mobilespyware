const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

// Ensure database directory exists
const dbDir = path.resolve(__dirname, '../../data');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const dbPath = path.join(dbDir, 'app.sqlite');
const db = new DatabaseSync(dbPath);

// Enable WAL mode and foreign key constraints
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

// Initialize database schema
function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT DEFAULT 'user',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS api_keys (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      key_hash TEXT UNIQUE NOT NULL,
      key_prefix TEXT NOT NULL,
      raw_key TEXT,
      pairing_code TEXT,
      is_active INTEGER DEFAULT 1,
      last_used_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS screenshots (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      width INTEGER DEFAULT 0,
      height INTEGER DEFAULT 0,
      title TEXT,
      tags TEXT,
      device_id TEXT,
      brand TEXT,
      model TEXT,
      package_name TEXT,
      screenshot_type TEXT DEFAULT 'manual',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      device_id TEXT,
      brand TEXT,
      model TEXT,
      package_name TEXT,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS contacts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      device_id TEXT,
      brand TEXT,
      model TEXT,
      name TEXT NOT NULL,
      phone_number TEXT,
      email TEXT,
      company TEXT,
      notes TEXT,
      external_id TEXT,
      normalized_phone TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS call_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      device_id TEXT,
      brand TEXT,
      model TEXT,
      phone_number TEXT NOT NULL,
      contact_name TEXT,
      call_type TEXT DEFAULT 'incoming',
      duration_seconds INTEGER DEFAULT 0,
      called_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      sim_slot TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS gallery_media (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      media_type TEXT NOT NULL DEFAULT 'photo',
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      width INTEGER DEFAULT 0,
      height INTEGER DEFAULT 0,
      duration_seconds REAL DEFAULT 0,
      title TEXT,
      album TEXT,
      device_id TEXT,
      brand TEXT,
      model TEXT,
      taken_at DATETIME,
      file_hash TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS timeline_events (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      device_id TEXT,
      brand TEXT,
      model TEXT,
      package_name TEXT NOT NULL,
      app_name TEXT,
      class_name TEXT,
      event_type TEXT NOT NULL,
      event_timestamp INTEGER NOT NULL,
      event_date TEXT,
      collected_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS sms_messages (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      device_id TEXT,
      brand TEXT,
      model TEXT,
      external_id TEXT,
      address TEXT NOT NULL,
      body TEXT,
      sms_type TEXT NOT NULL DEFAULT 'INBOX',
      is_read INTEGER DEFAULT 0,
      event_timestamp INTEGER NOT NULL,
      event_date TEXT,
      collected_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS device_locations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      device_id TEXT,
      brand TEXT,
      model TEXT,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      accuracy_meters REAL,
      altitude REAL,
      speed_mps REAL,
      provider TEXT,
      event_timestamp INTEGER NOT NULL,
      event_date TEXT,
      collected_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS device_emails (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      device_id TEXT,
      brand TEXT,
      model TEXT,
      source TEXT NOT NULL DEFAULT 'DEVICE_ACCOUNT',
      email TEXT NOT NULL,
      owner_name TEXT,
      account_type TEXT,
      recipient TEXT,
      subject TEXT,
      body TEXT,
      event_timestamp INTEGER NOT NULL,
      event_date TEXT,
      collected_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS keyword_matches (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      device_id TEXT,
      brand TEXT,
      model TEXT,
      keyword TEXT NOT NULL,
      detected_in TEXT NOT NULL,
      message TEXT,
      notify_to_email INTEGER DEFAULT 0,
      event_timestamp INTEGER NOT NULL,
      event_date TEXT,
      collected_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS wifi_networks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      device_id TEXT,
      brand TEXT,
      model TEXT,
      ssid TEXT NOT NULL,
      bssid TEXT,
      capabilities TEXT,
      rssi_dbm INTEGER,
      frequency_mhz INTEGER,
      is_connected INTEGER DEFAULT 0,
      event_timestamp INTEGER NOT NULL,
      event_date TEXT,
      day_key TEXT,
      collected_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS installed_apps (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      device_id TEXT,
      brand TEXT,
      model TEXT,
      package_name TEXT NOT NULL,
      app_name TEXT,
      version_name TEXT,
      version_code INTEGER,
      is_system_app INTEGER DEFAULT 0,
      is_ai_tool INTEGER DEFAULT 0,
      first_install_time INTEGER,
      last_update_time INTEGER,
      total_count INTEGER,
      non_system_count INTEGER,
      collected_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS browser_history (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      device_id TEXT,
      brand TEXT,
      model TEXT,
      title TEXT,
      url TEXT NOT NULL,
      browser_package TEXT,
      entry_type TEXT NOT NULL DEFAULT 'HISTORY',
      event_timestamp INTEGER NOT NULL,
      event_date TEXT,
      collected_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS stream_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      device_id TEXT NOT NULL,
      brand TEXT,
      model TEXT,
      is_live INTEGER DEFAULT 0,
      frame_mime TEXT DEFAULT 'image/jpeg',
      width INTEGER DEFAULT 0,
      height INTEGER DEFAULT 0,
      frame_timestamp INTEGER DEFAULT 0,
      frame_count INTEGER DEFAULT 0,
      last_frame_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS website_rules (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      device_id TEXT NOT NULL,
      blacklist_json TEXT NOT NULL DEFAULT '[]',
      whitelist_json TEXT NOT NULL DEFAULT '[]',
      whitelist_only INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS blocked_website_attempts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      device_id TEXT,
      brand TEXT,
      model TEXT,
      domain TEXT NOT NULL,
      url TEXT NOT NULL,
      browser_package TEXT,
      event_timestamp INTEGER NOT NULL,
      event_date TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS surroundings_requests (
      id TEXT PRIMARY KEY,
      request_id TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL,
      device_id TEXT NOT NULL,
      duration_sec INTEGER NOT NULL DEFAULT 15,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      uploaded_at DATETIME,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS surroundings_clips (
      id TEXT PRIMARY KEY,
      clip_id TEXT UNIQUE NOT NULL,
      request_id TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      device_id TEXT NOT NULL,
      brand TEXT,
      model TEXT,
      filename TEXT NOT NULL,
      original_name TEXT,
      mime_type TEXT NOT NULL DEFAULT 'audio/mp4',
      size_bytes INTEGER NOT NULL DEFAULT 0,
      duration_ms INTEGER DEFAULT 0,
      sample_rate INTEGER DEFAULT 44100,
      event_timestamp INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS blocked_app_rules (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      device_id TEXT NOT NULL,
      blocked_apps_json TEXT NOT NULL DEFAULT '[]',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS blocked_app_attempts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      device_id TEXT,
      brand TEXT,
      model TEXT,
      package_name TEXT NOT NULL,
      app_name TEXT,
      event_timestamp INTEGER NOT NULL,
      event_date TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS camera_requests (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL,
      device_id TEXT NOT NULL,
      lens TEXT NOT NULL DEFAULT 'back',
      condition TEXT NOT NULL DEFAULT 'any',
      quality INTEGER NOT NULL DEFAULT 85,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      uploaded_at DATETIME,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS camera_photos (
      id TEXT PRIMARY KEY,
      photo_id TEXT NOT NULL UNIQUE,
      request_id TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      device_id TEXT,
      brand TEXT,
      model TEXT,
      lens TEXT DEFAULT 'back',
      width INTEGER DEFAULT 0,
      height INTEGER DEFAULT 0,
      device_locked INTEGER DEFAULT 0,
      screen_on INTEGER DEFAULT 1,
      filename TEXT NOT NULL,
      original_name TEXT,
      mime_type TEXT,
      size_bytes INTEGER DEFAULT 0,
      event_timestamp INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS device_lock_states (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      device_id TEXT NOT NULL,
      locked INTEGER NOT NULL DEFAULT 0,
      screen_on INTEGER NOT NULL DEFAULT 1,
      event_timestamp INTEGER,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS keylogger_entries (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      device_id TEXT NOT NULL,
      brand TEXT,
      model TEXT,
      package_name TEXT NOT NULL,
      app_name TEXT,
      field_hint TEXT,
      text TEXT NOT NULL,
      is_password INTEGER NOT NULL DEFAULT 0,
      event_timestamp INTEGER NOT NULL,
      event_date TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS location_toggle_commands (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      device_id TEXT NOT NULL,
      desired_action TEXT,
      status TEXT NOT NULL DEFAULT 'idle',
      last_locked INTEGER,
      last_screen_on INTEGER,
      last_polled_at DATETIME,
      completed_action TEXT,
      completed_timestamp INTEGER,
      completed_at DATETIME,
      requested_at DATETIME,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS call_recordings (
      id TEXT PRIMARY KEY,
      recording_id TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL,
      api_key_id TEXT,
      device_id TEXT NOT NULL,
      brand TEXT,
      model TEXT,
      phone_number_or_user TEXT NOT NULL,
      call_type TEXT NOT NULL DEFAULT 'CELLULAR',
      app_package TEXT DEFAULT '',
      filename TEXT NOT NULL,
      original_name TEXT,
      mime_type TEXT NOT NULL DEFAULT 'audio/m4a',
      size_bytes INTEGER NOT NULL DEFAULT 0,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      event_timestamp INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON api_keys(key_hash);
    CREATE INDEX IF NOT EXISTS idx_api_keys_user ON api_keys(user_id);
    CREATE INDEX IF NOT EXISTS idx_screenshots_user ON screenshots(user_id);
    CREATE INDEX IF NOT EXISTS idx_screenshots_created ON screenshots(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_device ON notifications(device_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_notifications_pkg ON notifications(package_name);
    CREATE INDEX IF NOT EXISTS idx_contacts_user ON contacts(user_id);
    CREATE INDEX IF NOT EXISTS idx_contacts_device ON contacts(device_id);
    CREATE INDEX IF NOT EXISTS idx_contacts_name ON contacts(name);
    CREATE INDEX IF NOT EXISTS idx_contacts_phone ON contacts(phone_number);
    CREATE INDEX IF NOT EXISTS idx_contacts_created ON contacts(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_call_logs_user ON call_logs(user_id);
    CREATE INDEX IF NOT EXISTS idx_call_logs_device ON call_logs(device_id);
    CREATE INDEX IF NOT EXISTS idx_call_logs_type ON call_logs(call_type);
    CREATE INDEX IF NOT EXISTS idx_call_logs_called_at ON call_logs(called_at DESC);
    CREATE INDEX IF NOT EXISTS idx_gallery_user ON gallery_media(user_id);
    CREATE INDEX IF NOT EXISTS idx_gallery_device ON gallery_media(device_id);
    CREATE INDEX IF NOT EXISTS idx_gallery_type ON gallery_media(media_type);
    CREATE INDEX IF NOT EXISTS idx_gallery_album ON gallery_media(album);
    CREATE INDEX IF NOT EXISTS idx_gallery_created ON gallery_media(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_timeline_user ON timeline_events(user_id);
    CREATE INDEX IF NOT EXISTS idx_timeline_device ON timeline_events(device_id);
    CREATE INDEX IF NOT EXISTS idx_timeline_type ON timeline_events(event_type);
    CREATE INDEX IF NOT EXISTS idx_timeline_pkg ON timeline_events(package_name);
    CREATE INDEX IF NOT EXISTS idx_timeline_ts ON timeline_events(event_timestamp DESC);
    CREATE INDEX IF NOT EXISTS idx_timeline_dedup ON timeline_events(user_id, device_id, package_name, event_type, event_timestamp);
    CREATE INDEX IF NOT EXISTS idx_sms_user_device ON sms_messages(user_id, device_id, event_timestamp DESC);
    CREATE INDEX IF NOT EXISTS idx_location_user_device ON device_locations(user_id, device_id, event_timestamp DESC);
    CREATE INDEX IF NOT EXISTS idx_emails_user_device ON device_emails(user_id, device_id, event_timestamp DESC);
    CREATE INDEX IF NOT EXISTS idx_keywords_user_device ON keyword_matches(user_id, device_id, event_timestamp DESC);
    CREATE INDEX IF NOT EXISTS idx_wifi_user_device ON wifi_networks(user_id, device_id, event_timestamp DESC);
    CREATE INDEX IF NOT EXISTS idx_apps_user_device ON installed_apps(user_id, device_id, package_name);
    CREATE INDEX IF NOT EXISTS idx_browser_user_device ON browser_history(user_id, device_id, event_timestamp DESC);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_stream_user_device ON stream_sessions(user_id, device_id);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_website_rules_user_device ON website_rules(user_id, device_id);
    CREATE INDEX IF NOT EXISTS idx_blocked_attempts_user_device ON blocked_website_attempts(user_id, device_id, event_timestamp DESC);
    CREATE INDEX IF NOT EXISTS idx_surroundings_req_lookup ON surroundings_requests(user_id, device_id, status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_surroundings_clips_user_device ON surroundings_clips(user_id, device_id, created_at DESC);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_blocked_apps_user_device ON blocked_app_rules(user_id, device_id);
    CREATE INDEX IF NOT EXISTS idx_blocked_app_attempts_user_device ON blocked_app_attempts(user_id, device_id, event_timestamp DESC);
    CREATE INDEX IF NOT EXISTS idx_camera_req_lookup ON camera_requests(user_id, device_id, status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_camera_photos_user_device ON camera_photos(user_id, device_id, created_at DESC);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_lock_state_user_device ON device_lock_states(user_id, device_id);
    CREATE INDEX IF NOT EXISTS idx_keylogger_device_ts ON keylogger_entries(device_id, event_timestamp DESC);
    CREATE INDEX IF NOT EXISTS idx_keylogger_user_device_ts ON keylogger_entries(user_id, device_id, event_timestamp DESC);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_location_toggle_user_device ON location_toggle_commands(user_id, device_id);
    CREATE INDEX IF NOT EXISTS idx_call_rec_device_ts ON call_recordings(device_id, event_timestamp DESC);
    CREATE INDEX IF NOT EXISTS idx_call_rec_user_device_ts ON call_recordings(user_id, device_id, event_timestamp DESC);
  `);

  // Migration: Ensure device_id, brand, model, package_name, and screenshot_type columns exist
  try {
    const tableInfo = db.prepare(`PRAGMA table_info(screenshots)`).all();
    const existingCols = new Set(tableInfo.map(col => col.name));

    if (!existingCols.has('device_id')) {
      db.exec('ALTER TABLE screenshots ADD COLUMN device_id TEXT;');
    }
    if (!existingCols.has('brand')) {
      db.exec('ALTER TABLE screenshots ADD COLUMN brand TEXT;');
    }
    if (!existingCols.has('model')) {
      db.exec('ALTER TABLE screenshots ADD COLUMN model TEXT;');
    }
    if (!existingCols.has('package_name')) {
      db.exec('ALTER TABLE screenshots ADD COLUMN package_name TEXT;');
    }
    if (!existingCols.has('screenshot_type')) {
      db.exec("ALTER TABLE screenshots ADD COLUMN screenshot_type TEXT DEFAULT 'manual';");
    }

    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_screenshots_device_id ON screenshots(device_id);
      CREATE INDEX IF NOT EXISTS idx_screenshots_brand ON screenshots(brand);
      CREATE INDEX IF NOT EXISTS idx_screenshots_model ON screenshots(model);
      CREATE INDEX IF NOT EXISTS idx_screenshots_package_name ON screenshots(package_name);
      CREATE INDEX IF NOT EXISTS idx_screenshots_type ON screenshots(screenshot_type);
    `);

    // Users migration: Ensure role, secret_code, and last_secret_exchange_at columns exist
    const userTableInfo = db.prepare(`PRAGMA table_info(users)`).all();
    const existingUserCols = new Set(userTableInfo.map(col => col.name));
    if (!existingUserCols.has('role')) {
      db.exec("ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user';");
    }
    if (!existingUserCols.has('secret_code')) {
      db.exec("ALTER TABLE users ADD COLUMN secret_code TEXT;");
    }
    if (!existingUserCols.has('last_secret_exchange_at')) {
      db.exec("ALTER TABLE users ADD COLUMN last_secret_exchange_at DATETIME;");
    }

    // Populate or migrate any users missing a valid 8-char alphanumeric secret_code
    const { generatePairingCode, isValidPairingCode } = require('../utils/keyUtils');
    const allUsersSecrets = db.prepare("SELECT id, secret_code FROM users").all();
    const usedAccountCodes = new Set(
      allUsersSecrets
        .map(u => u.secret_code)
        .filter(c => isValidPairingCode(c))
        .map(c => c.trim().toUpperCase())
    );
    for (const u of allUsersSecrets) {
      if (!isValidPairingCode(u.secret_code)) {
        let generatedCode = '';
        do {
          generatedCode = generatePairingCode();
        } while (usedAccountCodes.has(generatedCode.toUpperCase()));
        usedAccountCodes.add(generatedCode.toUpperCase());
        db.prepare("UPDATE users SET secret_code = ? WHERE id = ?").run(generatedCode, u.id);
      }
    }
    db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_secret_code ON users(secret_code);");

    // ApiKeys migration: Ensure raw_key & distinct 8-char pairing_code columns exist
    const apiKeyTableInfo = db.prepare(`PRAGMA table_info(api_keys)`).all();
    const existingApiKeyCols = new Set(apiKeyTableInfo.map(col => col.name));
    if (!existingApiKeyCols.has('raw_key')) {
      db.exec("ALTER TABLE api_keys ADD COLUMN raw_key TEXT;");
    }
    if (!existingApiKeyCols.has('pairing_code')) {
      db.exec("ALTER TABLE api_keys ADD COLUMN pairing_code TEXT;");
    }

    // Backfill missing/invalid pairing_code values ensuring distinct 8-char codes per user
    const allApiKeys = db.prepare("SELECT id, user_id, pairing_code FROM api_keys").all();
    const userKeyCodeMap = new Map();
    for (const k of allApiKeys) {
      if (!userKeyCodeMap.has(k.user_id)) userKeyCodeMap.set(k.user_id, new Set());
      if (isValidPairingCode(k.pairing_code)) {
        const upper = k.pairing_code.trim().toUpperCase();
        if (!userKeyCodeMap.get(k.user_id).has(upper)) {
          userKeyCodeMap.get(k.user_id).add(upper);
        } else {
          // Resolve any collision for the same user
          let replacement = '';
          do {
            replacement = generatePairingCode();
          } while (userKeyCodeMap.get(k.user_id).has(replacement.toUpperCase()));
          userKeyCodeMap.get(k.user_id).add(replacement.toUpperCase());
          db.prepare("UPDATE api_keys SET pairing_code = ? WHERE id = ?").run(replacement, k.id);
        }
      }
    }
    for (const k of allApiKeys) {
      if (!isValidPairingCode(k.pairing_code)) {
        const setForUser = userKeyCodeMap.get(k.user_id);
        let generatedKeyCode = '';
        do {
          generatedKeyCode = generatePairingCode();
        } while (setForUser.has(generatedKeyCode.toUpperCase()));
        setForUser.add(generatedKeyCode.toUpperCase());
        db.prepare("UPDATE api_keys SET pairing_code = ? WHERE id = ?").run(generatedKeyCode, k.id);
      }
    }
    db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_api_keys_user_pairing_code ON api_keys(user_id, pairing_code COLLATE NOCASE);");

    // Contacts duplicacy migration: normalized_phone + deduplicate existing rows
    const contactCols = new Set(db.prepare(`PRAGMA table_info(contacts)`).all().map(c => c.name));
    if (!contactCols.has('normalized_phone')) {
      db.exec("ALTER TABLE contacts ADD COLUMN normalized_phone TEXT;");
    }
    db.exec("CREATE INDEX IF NOT EXISTS idx_contacts_normalized_phone ON contacts(user_id, device_id, normalized_phone);");

    const normalizePhone = (val) => {
      if (!val) return '';
      return String(val).trim().replace(/[\s\-().]/g, '').toLowerCase();
    };
    const contactsToNormalize = db.prepare("SELECT id, phone_number FROM contacts WHERE normalized_phone IS NULL").all();
    const updateNormStmt = db.prepare("UPDATE contacts SET normalized_phone = ? WHERE id = ?");
    for (const c of contactsToNormalize) {
      updateNormStmt.run(normalizePhone(c.phone_number), c.id);
    }

    // Deduplicate existing contacts per (user_id, device_id, normalized_phone) or name+email
    const allContacts = db.prepare(`
      SELECT id, user_id, COALESCE(device_id, '') as dev, COALESCE(normalized_phone, '') as nphone,
             LOWER(TRIM(name)) as lname, LOWER(TRIM(COALESCE(email, ''))) as lemail
      FROM contacts
      ORDER BY updated_at DESC, created_at DESC
    `).all();
    const seenContactKeys = new Set();
    const duplicateContactIds = [];
    for (const c of allContacts) {
      const key = c.nphone
        ? `p:${c.user_id}:${c.dev}:${c.nphone}`
        : `n:${c.user_id}:${c.dev}:${c.lname}:${c.lemail}`;
      if (seenContactKeys.has(key)) {
        duplicateContactIds.push(c.id);
      } else {
        seenContactKeys.add(key);
      }
    }
    if (duplicateContactIds.length > 0) {
      const delContactStmt = db.prepare("DELETE FROM contacts WHERE id = ?");
      for (const id of duplicateContactIds) delContactStmt.run(id);
      console.log(`[Database] Deduplicated ${duplicateContactIds.length} duplicate contact record(s).`);
    }

    // Call Logs migration: collected_at, event_timestamp, event_date, normalized_phone + deduplicate existing rows
    const callLogCols = new Set(db.prepare(`PRAGMA table_info(call_logs)`).all().map(c => c.name));
    if (!callLogCols.has('normalized_phone')) {
      db.exec("ALTER TABLE call_logs ADD COLUMN normalized_phone TEXT;");
    }
    if (!callLogCols.has('event_timestamp')) {
      db.exec("ALTER TABLE call_logs ADD COLUMN event_timestamp INTEGER;");
    }
    if (!callLogCols.has('event_date')) {
      db.exec("ALTER TABLE call_logs ADD COLUMN event_date TEXT;");
    }
    if (!callLogCols.has('collected_at')) {
      db.exec("ALTER TABLE call_logs ADD COLUMN collected_at DATETIME;");
    }

    const callLogsToBackfill = db.prepare(
      "SELECT id, phone_number, called_at FROM call_logs WHERE normalized_phone IS NULL OR event_timestamp IS NULL"
    ).all();
    const backfillCallStmt = db.prepare(
      "UPDATE call_logs SET normalized_phone = ?, event_timestamp = ? WHERE id = ?"
    );
    for (const row of callLogsToBackfill) {
      const norm = normalizePhone(row.phone_number);
      const parsedMs = row.called_at ? Date.parse(row.called_at) : NaN;
      const ts = Number.isFinite(parsedMs) ? parsedMs : 0;
      backfillCallStmt.run(norm, ts, row.id);
    }
    db.exec("CREATE INDEX IF NOT EXISTS idx_call_logs_dedup ON call_logs(user_id, device_id, normalized_phone, call_type, event_timestamp);");

    const allCallLogs = db.prepare(`
      SELECT id, user_id, COALESCE(NULLIF(TRIM(device_id), ''), '__unknown__') as dev,
             COALESCE(normalized_phone, phone_number) as nphone,
             COALESCE(call_type, 'incoming') as ctype,
             COALESCE(event_timestamp, 0) as ts,
             called_at
      FROM call_logs
      ORDER BY created_at DESC
    `).all();
    const seenCallKeys = new Set();
    const dupCallIds = [];
    for (const row of allCallLogs) {
      const tsKey = row.ts > 0 ? row.ts : (row.called_at || row.id);
      const key = `${row.user_id}:${row.dev}:${row.nphone}:${row.ctype}:${tsKey}`;
      if (seenCallKeys.has(key)) {
        dupCallIds.push(row.id);
      } else {
        seenCallKeys.add(key);
      }
    }
    if (dupCallIds.length > 0) {
      const delCallStmt = db.prepare("DELETE FROM call_logs WHERE id = ?");
      for (const id of dupCallIds) delCallStmt.run(id);
      console.log(`[Database] Deduplicated ${dupCallIds.length} duplicate call log record(s).`);
    }

    // Remote Camera migration: condition on camera_requests, device_locked/screen_on on camera_photos
    const camReqCols = new Set(db.prepare(`PRAGMA table_info(camera_requests)`).all().map(c => c.name));
    if (!camReqCols.has('condition')) {
      db.exec("ALTER TABLE camera_requests ADD COLUMN condition TEXT NOT NULL DEFAULT 'any';");
    }
    const camPhotoCols = new Set(db.prepare(`PRAGMA table_info(camera_photos)`).all().map(c => c.name));
    if (!camPhotoCols.has('device_locked')) {
      db.exec("ALTER TABLE camera_photos ADD COLUMN device_locked INTEGER DEFAULT 0;");
    }
    if (!camPhotoCols.has('screen_on')) {
      db.exec("ALTER TABLE camera_photos ADD COLUMN screen_on INTEGER DEFAULT 1;");
    }

    // Gallery Media duplicacy migration: file_hash + backfill + deduplicate existing rows
    const galleryCols = new Set(db.prepare(`PRAGMA table_info(gallery_media)`).all().map(c => c.name));
    if (!galleryCols.has('file_hash')) {
      db.exec("ALTER TABLE gallery_media ADD COLUMN file_hash TEXT;");
    }
    db.exec("CREATE INDEX IF NOT EXISTS idx_gallery_file_hash ON gallery_media(user_id, device_id, file_hash);");

    const { getGalleryFilePath, unlinkGalleryFile } = require('../utils/fileHelper');
    const galleryToHash = db.prepare("SELECT * FROM gallery_media WHERE file_hash IS NULL").all();
    const updateHashStmt = db.prepare("UPDATE gallery_media SET file_hash = ? WHERE id = ?");
    for (const m of galleryToHash) {
      const fp = getGalleryFilePath(m);
      if (fp && fs.existsSync(fp)) {
        try {
          const buf = fs.readFileSync(fp);
          const hash = crypto.createHash('sha256').update(buf).digest('hex');
          updateHashStmt.run(hash, m.id);
        } catch {}
      }
    }

    const allGallery = db.prepare(`
      SELECT * FROM gallery_media
      WHERE file_hash IS NOT NULL AND TRIM(file_hash) != ''
      ORDER BY created_at ASC
    `).all();
    const seenGalleryKeys = new Set();
    const dupGalleryRows = [];
    for (const m of allGallery) {
      const dev = (m.device_id && m.device_id !== '__unknown__') ? m.device_id : '';
      const key = `${m.user_id}:${dev}:${m.file_hash}`;
      if (seenGalleryKeys.has(key)) {
        dupGalleryRows.push(m);
      } else {
        seenGalleryKeys.add(key);
      }
    }
    if (dupGalleryRows.length > 0) {
      const delGalleryStmt = db.prepare("DELETE FROM gallery_media WHERE id = ?");
      for (const m of dupGalleryRows) {
        unlinkGalleryFile(m);
        delGalleryStmt.run(m.id);
      }
      console.log(`[Database] Deduplicated ${dupGalleryRows.length} duplicate gallery media item(s).`);
    }

    // WiFi daily per-BSSID deduplication migration: add day_key, backfill, and prune same-day BSSID duplicates
    const wifiCols = new Set(db.prepare(`PRAGMA table_info(wifi_networks)`).all().map(c => c.name));
    if (!wifiCols.has('day_key')) {
      db.exec("ALTER TABLE wifi_networks ADD COLUMN day_key TEXT;");
    }
    const { extractDayKey, isPlaceholderBssid } = require('../utils/telemetryHelper');
    const wifiToBackfill = db.prepare("SELECT id, event_date, event_timestamp FROM wifi_networks WHERE day_key IS NULL OR TRIM(day_key) = ''").all();
    const updateWifiDayStmt = db.prepare("UPDATE wifi_networks SET day_key = ? WHERE id = ?");
    for (const w of wifiToBackfill) {
      updateWifiDayStmt.run(extractDayKey(w.event_date, w.event_timestamp), w.id);
    }
    db.exec("CREATE INDEX IF NOT EXISTS idx_wifi_daily_bssid ON wifi_networks(user_id, device_id, day_key, bssid COLLATE NOCASE);");

    const allWifiRows = db.prepare(`
      SELECT id, user_id, COALESCE(NULLIF(TRIM(device_id), ''), '') as dev, ssid, bssid, day_key, is_connected, event_timestamp, created_at
      FROM wifi_networks
      ORDER BY is_connected DESC, event_timestamp DESC, created_at DESC
    `).all();
    const seenWifiDailyKeys = new Set();
    const dupWifiIds = [];
    for (const w of allWifiRows) {
      const devKey = w.dev === '__unknown__' ? '' : w.dev;
      const day = w.day_key || extractDayKey(null, w.event_timestamp);
      const dedupKey = !isPlaceholderBssid(w.bssid)
        ? `${w.user_id}:${devKey}:${day}:bssid:${String(w.bssid).trim().toLowerCase()}`
        : `${w.user_id}:${devKey}:${day}:ssid:${String(w.ssid || '').trim().toLowerCase()}:${String(w.bssid || '').trim().toLowerCase()}`;
      if (seenWifiDailyKeys.has(dedupKey)) {
        dupWifiIds.push(w.id);
      } else {
        seenWifiDailyKeys.add(dedupKey);
      }
    }
    if (dupWifiIds.length > 0) {
      const delWifiStmt = db.prepare("DELETE FROM wifi_networks WHERE id = ?");
      for (const id of dupWifiIds) delWifiStmt.run(id);
      console.log(`[Database] Deduplicated ${dupWifiIds.length} duplicate same-day WiFi record(s).`);
    }

    // Ensure Super Admin account exists: admin@shotvault.com / admin123
    const bcrypt = require('bcryptjs');
    const existingAdmin = db.prepare('SELECT id, role FROM users WHERE email = ?').get('admin@shotvault.com');
    if (!existingAdmin) {
      const adminId = crypto.randomUUID();
      const adminPassHash = bcrypt.hashSync('admin123', 10);
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO users (id, email, password_hash, name, role, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(adminId, 'admin@shotvault.com', adminPassHash, 'Super Admin', 'admin', now, now);
      console.log('[Database] Initialized Super Admin user: admin@shotvault.com');
    } else if (existingAdmin.role !== 'admin') {
      db.prepare('UPDATE users SET role = ? WHERE id = ?').run('admin', existingAdmin.id);
    }
  } catch (err) {
    console.error('Migration warning (schema columns):', err.message);
  }
}

initSchema();

module.exports = db;
