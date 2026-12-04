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

    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON api_keys(key_hash);
    CREATE INDEX IF NOT EXISTS idx_api_keys_user ON api_keys(user_id);
    CREATE INDEX IF NOT EXISTS idx_screenshots_user ON screenshots(user_id);
    CREATE INDEX IF NOT EXISTS idx_screenshots_created ON screenshots(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_device ON notifications(device_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_notifications_pkg ON notifications(package_name);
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

    // Populate any existing users missing secret_code
    const crypto = require('node:crypto');
    const usersWithoutSecret = db.prepare("SELECT id FROM users WHERE secret_code IS NULL OR TRIM(secret_code) = ''").all();
    for (const u of usersWithoutSecret) {
      const generatedCode = 'sec_' + crypto.randomBytes(14).toString('hex');
      db.prepare("UPDATE users SET secret_code = ? WHERE id = ?").run(generatedCode, u.id);
    }
    db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_secret_code ON users(secret_code);");

    // ApiKeys migration: Ensure raw_key column exists
    const apiKeyTableInfo = db.prepare(`PRAGMA table_info(api_keys)`).all();
    const existingApiKeyCols = new Set(apiKeyTableInfo.map(col => col.name));
    if (!existingApiKeyCols.has('raw_key')) {
      db.exec("ALTER TABLE api_keys ADD COLUMN raw_key TEXT;");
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
