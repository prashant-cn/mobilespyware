const path = require('node:path');
const fs = require('node:fs');
const Screenshot = require('../models/Screenshot');
const User = require('../models/User');
const ApiKey = require('../models/ApiKey');
const { formatScreenshotList, formatBytes } = require('../views/screenshotView');
const {
  uploadDir,
  sanitizeFolder,
  unlinkScreenshotFile,
  unlinkGalleryFile,
  unlinkSurroundingsFile,
  unlinkCameraFile,
  unlinkCallRecordingFile
} = require('../utils/fileHelper');

function getBaseUrl(req) {
  const protocol = req.protocol || 'http';
  const host = req.get('host') || 'localhost:5000';
  return `${protocol}://${host}`;
}

class AdminController {
  /**
   * GET /api/v1/admin/stats
   * Returns global system statistics
   */
  static async getStats(req, res) {
    try {
      const stats = Screenshot.getGlobalStats();
      return res.json({
        success: true,
        stats: {
          ...stats,
          totalBytesFormatted: formatBytes(stats.totalBytes)
        }
      });
    } catch (err) {
      console.error('[AdminController.getStats] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve admin system statistics.'
      });
    }
  }

  /**
   * GET /api/v1/admin/users
   * Returns all registered users with metrics
   */
  static async getUsers(req, res) {
    try {
      const users = User.listAll().map(u => ({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        createdAt: u.created_at,
        screenshotCount: u.screenshot_count || 0,
        deviceCount: u.device_count || 0,
        totalBytes: u.total_bytes || 0,
        totalBytesFormatted: formatBytes(u.total_bytes || 0),
        storageBreakdown: u.storageBreakdown || null,
        apiKeyCount: u.api_key_count || 0,
        lastUploadAt: u.last_upload_at || null,
        lastSecretExchangeAt: u.last_secret_exchange_at || null
      }));

      return res.json({
        success: true,
        users
      });
    } catch (err) {
      console.error('[AdminController.getUsers] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve users directory.'
      });
    }
  }

  /**
   * GET /api/v1/admin/devices
   * Returns user devices summary with brand, model, counts & preview thumbnails
   */
  static async getDevices(req, res) {
    try {
      const userId = (req.query.userId || '').trim();
      const rawDevices = Screenshot.getAdminDevicesSummary({ userId });
      const baseUrl = getBaseUrl(req);

      const devices = rawDevices.map(d => ({
        ...d,
        totalBytesFormatted: formatBytes(d.totalBytes),
        thumbnails: d.thumbnails.map(t => ({
          ...t,
          url: `${baseUrl}/api/v1/screenshots/${t.id}/raw`
        }))
      }));

      return res.json({
        success: true,
        devices
      });
    } catch (err) {
      console.error('[AdminController.getDevices] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve admin devices summary.'
      });
    }
  }

  /**
   * DELETE /api/v1/admin/users/:userId/devices/:deviceId (or DELETE /api/v1/admin/devices)
   * Super Admin permanent deletion of a user's device and all captures, telemetry, rules & files on disk
   */
  static async deleteUserDevice(req, res) {
    try {
      const userId = (req.params.userId || req.query.userId || req.body?.userId || '').trim();
      const deviceId = (req.params.deviceId || req.query.deviceId || req.body?.deviceId || '').trim();

      if (!userId || !deviceId) {
        return res.status(400).json({
          success: false,
          error: 'Both userId and deviceId are required.'
        });
      }

      const targetUser = User.findById(userId);
      if (!targetUser) {
        return res.status(404).json({ success: false, error: 'User not found.' });
      }

      const result = Screenshot.adminDeleteDevice({ userId, deviceId });

      for (const f of result.screenshotFiles) unlinkScreenshotFile(f);
      for (const f of result.galleryFiles) unlinkGalleryFile(f);
      for (const f of result.surroundingsFiles) unlinkSurroundingsFile(f);
      for (const f of result.cameraFiles) unlinkCameraFile(f);
      for (const f of (result.callRecordingFiles || [])) unlinkCallRecordingFile(f);

      const deviceDir = path.join(
        uploadDir,
        sanitizeFolder(String(userId), 'unknown_user'),
        sanitizeFolder(deviceId, '__unknown__')
      );
      if (fs.existsSync(deviceDir)) {
        try {
          fs.rmSync(deviceDir, { recursive: true, force: true });
        } catch (e) {
          console.warn('[AdminController.deleteUserDevice] Device directory cleanup error:', e.message);
        }
      }

      return res.json({
        success: true,
        deletedRows: result.deletedRows,
        message: `Device "${deviceId}" and all ${result.deletedRows} associated record(s) for ${targetUser.name} were deleted.`
      });
    } catch (err) {
      console.error('[AdminController.deleteUserDevice] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to delete user device: ' + err.message
      });
    }
  }

  /**
   * GET /api/v1/admin/users/:userId/keys
   * Returns API keys for a specific user
   */
  static async getUserApiKeys(req, res) {
    try {
      const { userId } = req.params;
      const keys = ApiKey.findByUserIdAdmin(userId).map(k => ({
        ...k,
        pairingCode: k.pairing_code || null
      }));
      return res.json({
        success: true,
        keys
      });
    } catch (err) {
      console.error('[AdminController.getUserApiKeys] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve user API keys.'
      });
    }
  }

  /**
   * GET /api/v1/admin/keys
   * Returns all API keys across the platform
   */
  static async getAllApiKeys(req, res) {
    try {
      const keys = ApiKey.listAllAdmin();
      return res.json({
        success: true,
        keys
      });
    } catch (err) {
      console.error('[AdminController.getAllApiKeys] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve system API keys.'
      });
    }
  }

  /**
   * DELETE /api/v1/admin/keys/:id
   * Super Admin permanent revocation of any user's API key
   */
  static async revokeApiKey(req, res) {
    try {
      const { id } = req.params;
      ApiKey.adminRevoke(id);
      return res.json({
        success: true,
        message: 'API Key revoked successfully by Super Admin.'
      });
    } catch (err) {
      console.error('[AdminController.revokeApiKey] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to revoke API key.'
      });
    }
  }

  /**
   * DELETE /api/v1/admin/users/:userId/keys
   * Super Admin permanent revocation of all API keys for a specific user
   */
  static async revokeAllUserApiKeys(req, res) {
    try {
      const { userId } = req.params;
      if (!userId) {
        return res.status(400).json({
          success: false,
          error: 'User ID is required.'
        });
      }
      const { revokedCount } = ApiKey.adminRevokeAllByUserId(userId);
      return res.json({
        success: true,
        revokedCount,
        message: `Revoked ${revokedCount} API key(s) for user.`
      });
    } catch (err) {
      console.error('[AdminController.revokeAllUserApiKeys] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to revoke all user API keys.'
      });
    }
  }

  /**
   * DELETE /api/v1/admin/users/:id
   * Super Admin permanent deletion of a user and all their data
   */
  static async deleteUser(req, res) {
    try {
      const { id } = req.params;
      const targetUser = User.findById(id);
      if (!targetUser) {
        return res.status(404).json({ success: false, error: 'User not found.' });
      }
      if (targetUser.role === 'admin' || targetUser.role === 'super_admin') {
        return res.status(400).json({ success: false, error: 'Cannot delete an administrator account.' });
      }

      const files = User.adminDelete(id);
      for (const f of files) {
        unlinkScreenshotFile(f);
      }

      // Recursively remove the user's upload directory if it exists
      const userDir = path.join(uploadDir, sanitizeFolder(String(id)));
      if (fs.existsSync(userDir)) {
        try {
          fs.rmSync(userDir, { recursive: true, force: true });
        } catch (e) {
          console.warn('[AdminController.deleteUser] User directory cleanup error:', e.message);
        }
      }

      return res.json({
        success: true,
        message: `User ${targetUser.name} (${targetUser.email}) and all their assets were purged.`
      });
    } catch (err) {
      console.error('[AdminController.deleteUser] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to delete user.'
      });
    }
  }

  /**
   * GET /api/v1/admin/screenshots
   * Returns cross-user screenshots with pagination & filters
   */
  static async getScreenshots(req, res) {
    try {
      const search = (req.query.search || '').trim();
      const userId = (req.query.userId || '').trim();
      const deviceId = (req.query.deviceId || '').trim();
      const brand = (req.query.brand || '').trim();
      const model = (req.query.model || '').trim();
      const packageName = (req.query.packageName || '').trim();
      const screenShotType = (req.query.screenShotType || '').trim();

      const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 50, 1), 200);
      const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
      const offset = (page - 1) * limit;

      const filterArgs = { search, userId, deviceId, brand, model, packageName, screenShotType };

      const total = Screenshot.countAll(filterArgs);
      const rows = Screenshot.findAll({ ...filterArgs, limit, offset });
      const screenshots = formatScreenshotList(rows, getBaseUrl(req));

      return res.json({
        success: true,
        screenshots,
        pagination: {
          total,
          page,
          limit,
          offset,
          totalPages: Math.ceil(total / limit) || 1
        }
      });
    } catch (err) {
      console.error('[AdminController.getScreenshots] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to query global screenshots.'
      });
    }
  }

  /**
   * DELETE /api/v1/admin/screenshots/:id
   * Admin force deletion of any user's screenshot
   */
  static async deleteScreenshot(req, res) {
    try {
      const { id } = req.params;
      const screenshot = Screenshot.findById(id);

      if (!screenshot) {
        return res.status(404).json({
          success: false,
          error: 'Screenshot not found.'
        });
      }

      // Unlink file from storage using fileHelper
      unlinkScreenshotFile(screenshot);

      Screenshot.adminDelete(id);

      return res.json({
        success: true,
        message: 'Screenshot deleted successfully by admin.',
        deletedId: id
      });
    } catch (err) {
      console.error('[AdminController.deleteScreenshot] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to delete screenshot.'
      });
    }
  }

  /**
   * DELETE /api/v1/admin/screenshots
   * Bulk delete matching screenshots by userId / deviceId / screenShotType / search
   */
  static async deleteManyScreenshots(req, res) {
    try {
      const search = (req.query.search || req.body?.search || '').trim();
      const userId = (req.query.userId || req.body?.userId || '').trim();
      const deviceId = (req.query.deviceId || req.body?.deviceId || '').trim();
      const brand = (req.query.brand || req.body?.brand || '').trim();
      const model = (req.query.model || req.body?.model || '').trim();
      const packageName = (req.query.packageName || req.body?.packageName || '').trim();
      const screenShotType = (req.query.screenShotType || req.body?.screenShotType || '').trim();

      const deletedRows = Screenshot.adminDeleteMany({
        search,
        userId,
        deviceId,
        brand,
        model,
        packageName,
        screenShotType
      });

      for (const s of deletedRows) {
        unlinkScreenshotFile(s);
      }

      return res.json({
        success: true,
        message: `Purged ${deletedRows.length} screenshot${deletedRows.length === 1 ? '' : 's'} permanently.`,
        deletedCount: deletedRows.length
      });
    } catch (err) {
      console.error('[AdminController.deleteManyScreenshots] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to bulk delete screenshots.'
      });
    }
  }

  /**
   * PATCH /api/v1/admin/users/:id/role
   * Update a user's role (admin / user)
   */
  static async updateUserRole(req, res) {
    try {
      const { id } = req.params;
      const { role } = req.body;

      if (!['user', 'admin'].includes(role)) {
        return res.status(400).json({
          success: false,
          error: "Invalid role. Role must be 'user' or 'admin'."
        });
      }

      const updated = User.updateRole(id, role);
      if (!updated) {
        return res.status(404).json({
          success: false,
          error: 'User not found.'
        });
      }

      return res.json({
        success: true,
        message: `User role updated to ${role}.`,
        user: updated
      });
    } catch (err) {
      console.error('[AdminController.updateUserRole] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to update user role.'
      });
    }
  }
}

module.exports = AdminController;
