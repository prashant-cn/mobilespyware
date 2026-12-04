const path = require('node:path');
const fs = require('node:fs');

const uploadDir = path.resolve(__dirname, '../../uploads');

// Ensure base upload directory exists
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

/**
 * Sanitize user and device IDs to be safe directory names across Windows & Linux
 */
function sanitizeFolder(name, fallback = '__unknown__') {
  if (!name || typeof name !== 'string') return fallback;
  // Replace illegal filename characters: / \ : * ? " < > | \r \n \t
  const cleaned = name.trim().replace(/[\\/:*?"<>|\r\n\t]/g, '_').trim();
  return cleaned || fallback;
}

/**
 * Returns the target directory path for a user and device
 * uploads/<userId>/<deviceId>/
 */
function getScreenshotTargetDir(userId, deviceId) {
  const userFolder = sanitizeFolder(String(userId || ''), 'unknown_user');
  const deviceFolder = sanitizeFolder(deviceId, '__unknown__');
  return path.join(uploadDir, userFolder, deviceFolder);
}

/**
 * Deterministically resolves the physical file path for a screenshot record,
 * checking the structured user/device folder first, with fallbacks for legacy locations.
 */
function getScreenshotFilePath(screenshot) {
  if (!screenshot || !screenshot.filename) return null;
  const baseName = path.basename(screenshot.filename);
  const userFolder = sanitizeFolder(String(screenshot.user_id || ''), 'unknown_user');
  const deviceFolder = sanitizeFolder(screenshot.device_id, '__unknown__');

  // 1. Primary structured path: uploads/<userId>/<deviceId>/<filename>
  const primaryPath = path.join(uploadDir, userFolder, deviceFolder, baseName);
  if (fs.existsSync(primaryPath)) {
    return primaryPath;
  }

  // 2. Relative path if filename already contained subfolders
  const rawPath = path.join(uploadDir, screenshot.filename);
  if (fs.existsSync(rawPath)) {
    return rawPath;
  }

  // 3. User-only folder fallback: uploads/<userId>/<filename>
  const userOnlyPath = path.join(uploadDir, userFolder, baseName);
  if (fs.existsSync(userOnlyPath)) {
    return userOnlyPath;
  }

  // 4. Legacy root upload folder fallback: uploads/<filename>
  const rootLegacyPath = path.join(uploadDir, baseName);
  if (fs.existsSync(rootLegacyPath)) {
    return rootLegacyPath;
  }

  // If file doesn't exist yet, return primaryPath as target destination
  return primaryPath;
}

/**
 * Safely unlinks a screenshot file from disk
 */
function unlinkScreenshotFile(screenshot) {
  try {
    const filePath = getScreenshotFilePath(screenshot);
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      return true;
    }
  } catch (err) {
    console.warn('[fileHelper.unlinkScreenshotFile] Unlink error:', err.message);
  }
  return false;
}

/**
 * Migrates existing screenshots sitting flat in uploads/ into uploads/<userId>/<deviceId>/
 */
function migrateUploads(db) {
  if (!db) {
    db = require('../config/database');
  }

  try {
    const screenshots = db.prepare('SELECT id, user_id, device_id, filename FROM screenshots').all();
    let migratedCount = 0;
    let alreadyStructuredCount = 0;
    let missingCount = 0;

    for (const s of screenshots) {
      if (!s.filename) continue;
      const baseName = path.basename(s.filename);
      const targetDir = getScreenshotTargetDir(s.user_id, s.device_id);
      const targetPath = path.join(targetDir, baseName);

      if (fs.existsSync(targetPath)) {
        alreadyStructuredCount++;
        continue;
      }

      // Check legacy location
      const legacyPath = path.join(uploadDir, baseName);
      if (fs.existsSync(legacyPath)) {
        if (!fs.existsSync(targetDir)) {
          fs.mkdirSync(targetDir, { recursive: true });
        }
        fs.renameSync(legacyPath, targetPath);
        migratedCount++;
      } else {
        missingCount++;
      }
    }

    console.log(`[Storage Migration] Complete: ${migratedCount} migrated, ${alreadyStructuredCount} already structured, ${missingCount} missing on disk.`);
    return { migratedCount, alreadyStructuredCount, missingCount };
  } catch (err) {
    console.error('[Storage Migration] Error running upload migration:', err);
    return { error: err.message };
  }
}

module.exports = {
  uploadDir,
  sanitizeFolder,
  getScreenshotTargetDir,
  getScreenshotFilePath,
  unlinkScreenshotFile,
  migrateUploads
};
