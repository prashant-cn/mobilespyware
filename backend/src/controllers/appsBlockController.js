const AppBlock = require('../models/AppBlock');

class AppsBlockController {
  // 1. GET /api/v1/apps/blocked?deviceId=<deviceId> (X-API-Key or Bearer)
  static getBlockedApps(req, res) {
    try {
      const deviceId = (req.query.deviceId || req.query.device_id || '').trim();
      if (!deviceId) {
        return res.status(400).json({
          success: false,
          error: 'Query parameter "deviceId" is required.'
        });
      }

      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      const targetUserId = isAdmin && req.query.userId ? String(req.query.userId).trim() : req.user.id;
      const result = AppBlock.getBlockedApps(targetUserId, deviceId);

      return res.json({
        success: true,
        ...result
      });
    } catch (err) {
      console.error('[AppsBlockController.getBlockedApps] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve blocked apps list: ' + err.message
      });
    }
  }

  // PUT / POST /api/v1/apps/blocked (and /api/v1/admin/apps/blocked)
  static updateBlockedApps(req, res) {
    try {
      const deviceId = (req.body.deviceId || req.query.deviceId || '').trim();
      if (!deviceId) {
        return res.status(400).json({
          success: false,
          error: '"deviceId" is required.'
        });
      }

      const list = req.body.blockedApps ?? req.body.packages ?? req.body.apps ?? [];
      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      const targetUserId = isAdmin && req.body.userId ? String(req.body.userId).trim() : req.user.id;

      const updated = AppBlock.saveBlockedApps({
        userId: targetUserId,
        deviceId,
        blockedApps: list
      });

      return res.json({
        success: true,
        message: 'Blocked applications list updated successfully.',
        ...updated
      });
    } catch (err) {
      console.error('[AppsBlockController.updateBlockedApps] Error:', err);
      return res.status(400).json({
        success: false,
        error: err.message || 'Failed to update blocked applications list.'
      });
    }
  }

  // 2. POST /api/v1/apps/blocked-attempt (X-API-Key or Bearer)
  static reportBlockedAttempt(req, res) {
    try {
      const { deviceId, brand, model, packageName, appName, timestamp, date } = req.body || {};
      const cleanPkg = packageName ?? req.body?.package_name ?? req.body?.pkg;
      if (!cleanPkg || !String(cleanPkg).trim()) {
        return res.status(400).json({
          success: false,
          error: '"packageName" is required.'
        });
      }

      const { attempt, duplicate } = AppBlock.recordAttempt({
        userId: req.user.id,
        apiKeyId: req.apiKey ? req.apiKey.id : null,
        deviceId,
        brand,
        model,
        packageName: cleanPkg,
        appName,
        timestamp,
        date
      });

      const formatted = AppBlock.formatAttempt(attempt);
      return res.status(duplicate ? 200 : 201).json({
        success: true,
        duplicate,
        skipped: duplicate,
        message: duplicate
          ? 'Duplicate blocked application attempt detected; existing record preserved.'
          : 'Blocked application attempt recorded successfully.',
        data: formatted
      });
    } catch (err) {
      console.error('[AppsBlockController.reportBlockedAttempt] Error:', err);
      return res.status(400).json({
        success: false,
        error: err.message || 'Failed to record blocked application attempt.'
      });
    }
  }

  // GET /api/v1/apps/blocked-attempts (authMiddleware)
  static listAttempts(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(500, Math.max(1, Number.parseInt(req.query.limit, 10) || 100));
      const { rows, total } = AppBlock.queryAttempts({
        userId: req.user.id,
        query: req.query,
        limit,
        page,
        includeUser: false
      });

      const formatted = rows.map(AppBlock.formatAttempt);
      return res.json({
        success: true,
        data: formatted,
        attempts: formatted,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
      });
    } catch (err) {
      console.error('[AppsBlockController.listAttempts] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve blocked application attempts: ' + err.message
      });
    }
  }

  // DELETE /api/v1/apps/blocked-attempts/:id (and /api/v1/admin/apps/blocked-attempts/:id)
  static deleteAttempt(req, res) {
    try {
      const { id } = req.params;
      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      const deleted = AppBlock.deleteAttempt(id, isAdmin ? null : req.user.id);
      if (!deleted) {
        return res.status(404).json({
          success: false,
          error: 'Blocked app attempt not found or access denied.'
        });
      }
      return res.json({
        success: true,
        message: 'Blocked application attempt deleted successfully.'
      });
    } catch (err) {
      console.error('[AppsBlockController.deleteAttempt] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to delete blocked application attempt: ' + err.message
      });
    }
  }

  // GET /api/v1/admin/apps/blocked-attempts
  static adminListAttempts(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(500, Math.max(1, Number.parseInt(req.query.limit, 10) || 100));
      const { rows, total } = AppBlock.queryAttempts({
        userId: req.query.userId || null,
        query: req.query,
        limit,
        page,
        includeUser: true
      });

      const formatted = rows.map(AppBlock.formatAttempt);
      return res.json({
        success: true,
        data: formatted,
        attempts: formatted,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
      });
    } catch (err) {
      console.error('[AppsBlockController.adminListAttempts] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch admin blocked application attempts: ' + err.message
      });
    }
  }

  // DELETE /api/v1/admin/apps/blocked-attempts (Super Admin bulk delete)
  static adminDeleteManyAttempts(req, res) {
    try {
      const query = { ...req.body, ...req.query };
      const deletedCount = AppBlock.deleteManyAttemptsAdmin(query);
      return res.json({
        success: true,
        message: `Purged ${deletedCount} blocked application attempt(s) permanently.`,
        deletedCount
      });
    } catch (err) {
      console.error('[AppsBlockController.adminDeleteManyAttempts] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to purge blocked application attempts: ' + err.message
      });
    }
  }
}

module.exports = AppsBlockController;
