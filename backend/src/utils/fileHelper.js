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
 * Returns the target directory path for a user & device gallery media item:
 * uploads/<userId>/<deviceId>/gallery/<photos|videos>/
 */
function getGalleryTargetDir(userId, deviceId, mediaType = 'photo') {
  const userFolder = sanitizeFolder(String(userId || ''), 'unknown_user');
  const deviceFolder = sanitizeFolder(deviceId, '__unknown__');
  const typeFolder = mediaType === 'video' ? 'videos' : 'photos';
  return path.join(uploadDir, userFolder, deviceFolder, 'gallery', typeFolder);
}

/**
 * Deterministically resolves the physical file path for a gallery_media record
 */
function getGalleryFilePath(media) {
  if (!media || !media.filename) return null;
  const baseName = path.basename(media.filename);
  const targetDir = getGalleryTargetDir(media.user_id, media.device_id, media.media_type);
  const primaryPath = path.join(targetDir, baseName);
  if (fs.existsSync(primaryPath)) {
    return primaryPath;
  }
  const fallbackFlatGallery = path.join(
    uploadDir,
    sanitizeFolder(String(media.user_id || ''), 'unknown_user'),
    sanitizeFolder(media.device_id, '__unknown__'),
    'gallery',
    baseName
  );
  if (fs.existsSync(fallbackFlatGallery)) {
    return fallbackFlatGallery;
  }
  return primaryPath;
}

/**
 * Safely unlinks a gallery photo/video file from disk
 */
function unlinkGalleryFile(media) {
  try {
    const filePath = getGalleryFilePath(media);
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      return true;
    }
  } catch (err) {
    console.warn('[fileHelper.unlinkGalleryFile] Unlink error:', err.message);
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

function getStreamFramePath(userId, deviceId) {
  const userFolder = sanitizeFolder(String(userId || ''), 'unknown_user');
  const deviceFolder = sanitizeFolder(deviceId, '__unknown__');
  const streamDir = path.join(uploadDir, userFolder, deviceFolder, 'stream');
  if (!fs.existsSync(streamDir)) {
    fs.mkdirSync(streamDir, { recursive: true });
  }
  return path.join(streamDir, 'latest.jpg');
}

function getSurroundingsTargetDir(userId, deviceId) {
  const userFolder = sanitizeFolder(String(userId || ''), 'unknown_user');
  const deviceFolder = sanitizeFolder(deviceId, '__unknown__');
  return path.join(uploadDir, userFolder, deviceFolder, 'surroundings');
}

function getSurroundingsFilePath(clip) {
  if (!clip || !clip.filename) return null;
  const baseName = path.basename(clip.filename);
  return path.join(getSurroundingsTargetDir(clip.user_id, clip.device_id), baseName);
}

function unlinkSurroundingsFile(clip) {
  try {
    const fp = getSurroundingsFilePath(clip);
    if (fp && fs.existsSync(fp)) {
      fs.unlinkSync(fp);
      return true;
    }
  } catch (err) {
    console.warn('[fileHelper.unlinkSurroundingsFile] Unlink error:', err.message);
  }
  return false;
}

function getCameraTargetDir(userId, deviceId) {
  const userFolder = sanitizeFolder(String(userId || ''), 'unknown_user');
  const deviceFolder = sanitizeFolder(deviceId, '__unknown__');
  return path.join(uploadDir, userFolder, deviceFolder, 'camera');
}

function getCameraFilePath(photo) {
  if (!photo || !photo.filename) return null;
  const baseName = path.basename(photo.filename);
  return path.join(getCameraTargetDir(photo.user_id, photo.device_id), baseName);
}

function unlinkCameraFile(photo) {
  try {
    const fp = getCameraFilePath(photo);
    if (fp && fs.existsSync(fp)) {
      fs.unlinkSync(fp);
      return true;
    }
  } catch (err) {
    console.warn('[fileHelper.unlinkCameraFile] Unlink error:', err.message);
  }
  return false;
}

function getCallRecordingTargetDir(userId, deviceId) {
  const userFolder = sanitizeFolder(String(userId || ''), 'unknown_user');
  const deviceFolder = sanitizeFolder(deviceId, '__unknown__');
  return path.join(uploadDir, userFolder, deviceFolder, 'call-recordings');
}

function getCallRecordingFilePath(recording) {
  if (!recording || !recording.filename) return null;
  const baseName = path.basename(recording.filename);
  return path.join(getCallRecordingTargetDir(recording.user_id, recording.device_id), baseName);
}

function unlinkCallRecordingFile(recording) {
  try {
    const fp = getCallRecordingFilePath(recording);
    if (fp && fs.existsSync(fp)) {
      fs.unlinkSync(fp);
      return true;
    }
  } catch (err) {
    console.warn('[fileHelper.unlinkCallRecordingFile] Unlink error:', err.message);
  }
  return false;
}

module.exports = {
  uploadDir,
  sanitizeFolder,
  getScreenshotTargetDir,
  getScreenshotFilePath,
  unlinkScreenshotFile,
  getGalleryTargetDir,
  getGalleryFilePath,
  unlinkGalleryFile,
  getStreamFramePath,
  getSurroundingsTargetDir,
  getSurroundingsFilePath,
  unlinkSurroundingsFile,
  getCameraTargetDir,
  getCameraFilePath,
  unlinkCameraFile,
  getCallRecordingTargetDir,
  getCallRecordingFilePath,
  unlinkCallRecordingFile,
  migrateUploads
};
