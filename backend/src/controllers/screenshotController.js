const path = require('node:path');
const fs = require('node:fs');
const sizeOf = require('image-size');
const Screenshot = require('../models/Screenshot');
const { formatScreenshot, formatScreenshotList, formatBytes } = require('../views/screenshotView');
const {
  uploadDir,
  getScreenshotTargetDir,
  getScreenshotFilePath,
  unlinkScreenshotFile
} = require('../utils/fileHelper');

function getBaseUrl(req) {
  const protocol = req.protocol || 'http';
  const host = req.get('host') || 'localhost:5000';
  return `${protocol}://${host}`;
}

function getImageDimensions(filePath) {
  try {
    const dimensions = sizeOf(filePath);
    return {
      width: dimensions.width || 0,
      height: dimensions.height || 0
    };
  } catch (err) {
    return { width: 0, height: 0 };
  }
}

class ScreenshotController {
  /**
   * Public API screenshot upload (Authenticated via API Key)
   * POST /api/v1/screenshots/upload
   */
  static async uploadViaApiKey(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'No screenshot file provided. Please send a file in the "file" form-data field.'
        });
      }

      const title = (req.body.title || req.file.originalname || 'Screenshot').trim();
      const tags = (req.body.tags || '').trim();
      const deviceId = (req.body.deviceId || req.body.DeviceId || req.body.device_id || '').trim() || null;
      const brand = (req.body.brand || req.body.Brand || '').trim() || null;
      const model = (req.body.model || req.body.Model || '').trim() || null;
      const packageName = (req.body.packageName || req.body.PackageName || req.body.package_name || '').trim() || null;
      const rawType = (req.body.screenShotType || req.body.screenshotType || req.body.screenshot_type || 'manual').trim().toLowerCase();
      const screenShotType = rawType === 'auto' ? 'auto' : 'manual';

      // Move uploaded file into structured user & device folder: uploads/<userId>/<deviceId>/
      const targetDir = getScreenshotTargetDir(req.user.id, deviceId);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      const originalTempPath = req.file.path || path.join(uploadDir, req.file.filename);
      const finalFilePath = path.join(targetDir, req.file.filename);
      if (fs.existsSync(originalTempPath) && originalTempPath !== finalFilePath) {
        fs.renameSync(originalTempPath, finalFilePath);
      }

      const dimensions = getImageDimensions(finalFilePath);

      const screenshot = Screenshot.create({
        userId: req.user.id,
        apiKeyId: req.apiKey.id,
        filename: req.file.filename,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        width: dimensions.width,
        height: dimensions.height,
        title,
        tags,
        deviceId,
        brand,
        model,
        packageName,
        screenShotType
      });

      const baseUrl = getBaseUrl(req);
      const formatted = formatScreenshot(screenshot, baseUrl);

      return res.status(201).json({
        success: true,
        message: 'Screenshot uploaded successfully.',
        data: formatted
      });
    } catch (err) {
      console.error('API upload error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to upload screenshot: ' + err.message
      });
    }
  }

  /**
   * Dashboard direct screenshot upload (Authenticated via JWT)
   * POST /api/v1/screenshots/web-upload
   */
  static async uploadViaDashboard(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'No screenshot file uploaded.'
        });
      }

      const title = (req.body.title || req.file.originalname || 'Screenshot').trim();
      const tags = (req.body.tags || '').trim();
      const deviceId = (req.body.deviceId || req.body.DeviceId || req.body.device_id || '').trim() || null;
      const brand = (req.body.brand || req.body.Brand || '').trim() || null;
      const model = (req.body.model || req.body.Model || '').trim() || null;
      const packageName = (req.body.packageName || req.body.PackageName || req.body.package_name || '').trim() || null;
      const rawType = (req.body.screenShotType || req.body.screenshotType || req.body.screenshot_type || 'manual').trim().toLowerCase();
      const screenShotType = rawType === 'auto' ? 'auto' : 'manual';

      // Move uploaded file into structured user & device folder: uploads/<userId>/<deviceId>/
      const targetDir = getScreenshotTargetDir(req.user.id, deviceId);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      const originalTempPath = req.file.path || path.join(uploadDir, req.file.filename);
      const finalFilePath = path.join(targetDir, req.file.filename);
      if (fs.existsSync(originalTempPath) && originalTempPath !== finalFilePath) {
        fs.renameSync(originalTempPath, finalFilePath);
      }

      const dimensions = getImageDimensions(finalFilePath);

      const screenshot = Screenshot.create({
        userId: req.user.id,
        apiKeyId: null,
        filename: req.file.filename,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        width: dimensions.width,
        height: dimensions.height,
        title,
        tags,
        deviceId,
        brand,
        model,
        packageName,
        screenShotType
      });

      const baseUrl = getBaseUrl(req);
      const formatted = formatScreenshot(screenshot, baseUrl);

      return res.status(201).json({
        success: true,
        message: 'Screenshot uploaded successfully.',
        data: formatted
      });
    } catch (err) {
      console.error('Web upload error:', err);
      return res.status(500).json({
        success: false,
        error: 'Upload failed: ' + err.message
      });
    }
  }

  /**
   * List screenshots for logged-in user with pagination, search, and segregation filters
   * GET /api/v1/screenshots
   */
  static async list(req, res) {
    try {
      const page = Math.max(1, parseInt(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 24));
      const offset = (page - 1) * limit;
      const search = (req.query.search || '').trim();
      const deviceId = (req.query.deviceId || req.query.device_id || req.query.DeviceId || '').trim();
      const brand = (req.query.brand || req.query.Brand || '').trim();
      const model = (req.query.model || req.query.Model || '').trim();
      const packageName = (req.query.packageName || req.query.package_name || req.query.PackageName || '').trim();
      const screenShotType = (req.query.screenShotType || req.query.screenshotType || '').trim();

      const queryFilter = { search, deviceId, brand, model, packageName, screenShotType };
      const screenshots = Screenshot.findByUserId(req.user.id, { ...queryFilter, limit, offset });
      const totalCount = Screenshot.countByUserId(req.user.id, queryFilter);

      const baseUrl = getBaseUrl(req);
      const formatted = formatScreenshotList(screenshots, baseUrl);

      return res.status(200).json({
        success: true,
        data: formatted,
        pagination: {
          total: totalCount,
          page,
          limit,
          totalPages: Math.ceil(totalCount / limit) || 1
        }
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve screenshots: ' + err.message
      });
    }
  }

  /**
   * Get distinct filter options for segregating screenshots
   * GET /api/v1/screenshots/filter-options
   */
  static async getFilterOptions(req, res) {
    try {
      const options = Screenshot.getFilterOptions(req.user.id);
      return res.status(200).json({
        success: true,
        data: options
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve filter options: ' + err.message
      });
    }
  }

  /**
   * Get summary list of devices (folders) with Brand, Model, and screenshot count
   * GET /api/v1/screenshots/devices
   */
  static async getDevices(req, res) {
    try {
      const devices = Screenshot.getDevicesSummary(req.user.id);
      const baseUrl = getBaseUrl(req);

      const formatted = devices.map((d) => ({
        deviceId: d.deviceId,
        displayName: d.displayName,
        brand: d.brand,
        model: d.model,
        count: d.count,
        notificationsCount: d.notificationsCount || 0,
        contactsCount: d.contactsCount || 0,
        callLogsCount: d.callLogsCount || 0,
        galleryCount: d.galleryCount || 0,
        timelineCount: d.timelineCount || 0,
        smsCount: d.smsCount || 0,
        locationsCount: d.locationsCount || 0,
        emailsCount: d.emailsCount || 0,
        keywordsCount: d.keywordsCount || 0,
        wifiCount: d.wifiCount || 0,
        appsCount: d.appsCount || 0,
        browserCount: d.browserCount || 0,
        blockedAttemptsCount: d.blockedAttemptsCount || 0,
        surroundingsCount: d.surroundingsCount || 0,
        blockedAppAttemptsCount: d.blockedAppAttemptsCount || 0,
        cameraCount: d.cameraCount || 0,
        keyloggerCount: d.keyloggerCount || 0,
        callRecordingsCount: d.callRecordingsCount || 0,
        totalBytes: d.totalBytes,
        totalFormatted: formatBytes(d.totalBytes),
        lastActivity: d.lastActivity,
        isUnknown: !!d.isUnknown,
        thumbnails: (d.thumbnails || []).map((t) => ({
          id: t.id,
          url: `${baseUrl}/api/v1/screenshots/${t.id}/raw`,
          title: t.title,
          mimeType: t.mime_type
        }))
      }));

      return res.status(200).json({
        success: true,
        data: formatted
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve devices list: ' + err.message
      });
    }
  }

  /**
   * Get single screenshot details (Protected by auth)
   * GET /api/v1/screenshots/:id
   */
  static async get(req, res) {
    try {
      const screenshot = Screenshot.findById(req.params.id);
      if (!screenshot) {
        return res.status(404).json({
          success: false,
          error: 'Screenshot not found.'
        });
      }

      // Check permission: Super Admin or owner
      const isSuperAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'super_admin');
      const isOwner = req.user && req.user.id === screenshot.user_id;

      if (!isSuperAdmin && !isOwner) {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this screenshot.'
        });
      }

      const baseUrl = getBaseUrl(req);
      return res.status(200).json({
        success: true,
        data: formatScreenshot(screenshot, baseUrl)
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve screenshot: ' + err.message
      });
    }
  }

  /**
   * Stream raw image directly (Protected by auth: Admin or Owner)
   * GET /api/v1/screenshots/:id/raw
   */
  static async streamRaw(req, res) {
    try {
      const screenshot = Screenshot.findById(req.params.id);
      if (!screenshot) {
        return res.status(404).send('Screenshot not found');
      }

      // Check permission: Super Admin or owner
      const isSuperAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'super_admin');
      const isOwner = req.user && req.user.id === screenshot.user_id;

      if (!isSuperAdmin && !isOwner) {
        return res.status(403).send('Forbidden: Access denied to this screenshot');
      }

      const filePath = getScreenshotFilePath(screenshot);
      if (!filePath || !fs.existsSync(filePath)) {
        return res.status(404).send('File not found on storage');
      }

      res.setHeader('Content-Type', screenshot.mime_type || 'image/png');
      res.setHeader('Cache-Control', 'private, max-age=86400');
      return res.sendFile(filePath);
    } catch (err) {
      return res.status(500).send('Error streaming image: ' + err.message);
    }
  }

  /**
   * Download screenshot as attachment (Protected by auth: Admin or Owner)
   * GET /api/v1/screenshots/:id/download
   */
  static async download(req, res) {
    try {
      const screenshot = Screenshot.findById(req.params.id);
      if (!screenshot) {
        return res.status(404).send('Screenshot not found');
      }

      // Check permission: Super Admin or owner
      const isSuperAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'super_admin');
      const isOwner = req.user && req.user.id === screenshot.user_id;

      if (!isSuperAdmin && !isOwner) {
        return res.status(403).send('Forbidden: Access denied to this screenshot');
      }

      const filePath = getScreenshotFilePath(screenshot);
      if (!filePath || !fs.existsSync(filePath)) {
        return res.status(404).send('File not found on storage');
      }

      return res.download(filePath, screenshot.original_name);
    } catch (err) {
      return res.status(500).send('Error downloading image: ' + err.message);
    }
  }

  /**
   * Delete screenshot (file + db record)
   * DELETE /api/v1/screenshots/:id
   */
  static async delete(req, res) {
    try {
      const screenshot = Screenshot.findById(req.params.id);
      if (!screenshot) {
        return res.status(404).json({
          success: false,
          error: 'Screenshot not found.'
        });
      }

      // Check ownership
      if (screenshot.user_id !== req.user.id) {
        return res.status(403).json({
          success: false,
          error: 'You do not have permission to delete this screenshot.'
        });
      }

      // Remove file from disk using fileHelper
      unlinkScreenshotFile(screenshot);

      // Remove from DB
      Screenshot.delete(req.params.id, req.user.id);

      return res.status(200).json({
        success: true,
        message: 'Screenshot deleted successfully.'
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: 'Failed to delete screenshot: ' + err.message
      });
    }
  }
}

module.exports = ScreenshotController;
