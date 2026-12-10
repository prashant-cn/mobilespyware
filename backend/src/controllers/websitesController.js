const WebsiteControl = require('../models/WebsiteControl');

class WebsitesController {
  // GET /api/v1/websites/blocked?deviceId=<deviceId> (X-API-Key or Bearer)
  static getBlockedRules(req, res) {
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
      const rules = WebsiteControl.getRules(targetUserId, deviceId);

      return res.json({
        success: true,
        ...rules
      });
    } catch (err) {
      console.error('[WebsitesController.getBlockedRules] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve blocked websites rules: ' + err.message
      });
    }
  }

  // PUT / POST /api/v1/websites/blocked (and /api/v1/admin/websites/blocked)
  static updateBlockedRules(req, res) {
    try {
      const deviceId = (req.body.deviceId || req.query.deviceId || '').trim();
      if (!deviceId) {
        return res.status(400).json({
          success: false,
          error: '"deviceId" is required.'
        });
      }

      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      const targetUserId = isAdmin && req.body.userId ? String(req.body.userId).trim() : req.user.id;

      const updated = WebsiteControl.saveRules({
        userId: targetUserId,
        deviceId,
        blacklist: req.body.blacklist,
        whitelist: req.body.whitelist,
        whitelistOnly: req.body.whitelistOnly
      });

      return res.json({
        success: true,
        message: 'Website access rules updated successfully.',
        ...updated
      });
    } catch (err) {
      console.error('[WebsitesController.updateBlockedRules] Error:', err);
      return res.status(400).json({
        success: false,
        error: err.message || 'Failed to update blocked websites rules.'
      });
    }
  }

  // POST /api/v1/websites/blocked-attempt (X-API-Key or Bearer)
  static reportBlockedAttempt(req, res) {
    try {
      const { deviceId, brand, model, domain, url, browserPackage, timestamp, date } = req.body || {};
      if ((!domain || !String(domain).trim()) && (!url || !String(url).trim())) {
        return res.status(400).json({
          success: false,
          error: 'Either "domain" or "url" is required.'
        });
      }

      const { attempt, duplicate } = WebsiteControl.recordAttempt({
        userId: req.user.id,
        apiKeyId: req.apiKey ? req.apiKey.id : null,
        deviceId,
        brand,
        model,
        domain,
        url,
        browserPackage,
        timestamp,
        date
      });

      const formatted = WebsiteControl.formatAttempt(attempt);
      return res.status(duplicate ? 200 : 201).json({
        success: true,
        duplicate,
        skipped: duplicate,
        message: duplicate
          ? 'Duplicate blocked attempt detected; existing record preserved.'
          : 'Blocked website attempt recorded successfully.',
        data: formatted
      });
    } catch (err) {
      console.error('[WebsitesController.reportBlockedAttempt] Error:', err);
      return res.status(400).json({
        success: false,
        error: err.message || 'Failed to record blocked website attempt.'
      });
    }
  }

  // GET /api/v1/websites/attempts (authMiddleware)
  static listAttempts(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(500, Math.max(1, Number.parseInt(req.query.limit, 10) || 100));
      const { rows, total } = WebsiteControl.queryAttempts({
        userId: req.user.id,
        query: req.query,
        limit,
        page,
        includeUser: false
      });

      const formatted = rows.map(WebsiteControl.formatAttempt);
      return res.json({
        success: true,
        data: formatted,
        attempts: formatted,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
      });
    } catch (err) {
      console.error('[WebsitesController.listAttempts] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve blocked attempts: ' + err.message
      });
    }
  }

  // DELETE /api/v1/websites/attempts/:id (and /api/v1/admin/websites/attempts/:id)
  static deleteAttempt(req, res) {
    try {
      const { id } = req.params;
      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      const deleted = WebsiteControl.deleteAttempt(id, isAdmin ? null : req.user.id);
      if (!deleted) {
        return res.status(404).json({
          success: false,
          error: 'Blocked attempt not found or access denied.'
        });
      }
      return res.json({
        success: true,
        message: 'Blocked attempt deleted successfully.'
      });
    } catch (err) {
      console.error('[WebsitesController.deleteAttempt] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to delete blocked attempt: ' + err.message
      });
    }
  }

  // GET /api/v1/admin/websites/attempts (Super Admin)
  static adminListAttempts(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(500, Math.max(1, Number.parseInt(req.query.limit, 10) || 100));
      const { rows, total } = WebsiteControl.queryAttempts({
        userId: req.query.userId || null,
        query: req.query,
        limit,
        page,
        includeUser: true
      });

      const formatted = rows.map(WebsiteControl.formatAttempt);
      return res.json({
        success: true,
        data: formatted,
        attempts: formatted,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
      });
    } catch (err) {
      console.error('[WebsitesController.adminListAttempts] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch admin blocked attempts: ' + err.message
      });
    }
  }

  // DELETE /api/v1/admin/websites/attempts (Super Admin bulk delete)
  static adminDeleteManyAttempts(req, res) {
    try {
      const query = { ...req.body, ...req.query };
      const deletedCount = WebsiteControl.deleteManyAttemptsAdmin(query);
      return res.json({
        success: true,
        message: `Purged ${deletedCount} blocked website attempt(s) permanently.`,
        deletedCount
      });
    } catch (err) {
      console.error('[WebsitesController.adminDeleteManyAttempts] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to purge blocked attempts: ' + err.message
      });
    }
  }
}

module.exports = WebsitesController;
