const LocationToggle = require('../models/LocationToggle');

class LocationToggleController {
  // 1. GET /api/v1/location/toggle-status?deviceId=<id>&locked=<bool>&screenOn=<bool>
  // Device polls every 10s with X-API-Key + locked + screenOn; dashboard polls with Bearer without locked/screenOn
  static getToggleStatus(req, res) {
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
      const hasLockParams = req.query.locked !== undefined || req.query.screenOn !== undefined;

      if (req.apiKey || hasLockParams) {
        if (req.query.locked === undefined || req.query.screenOn === undefined) {
          return res.status(400).json({
            success: false,
            error: 'Query parameters "locked" and "screenOn" (boolean) are required.'
          });
        }

        let result;
        try {
          result = LocationToggle.recordPollAndEvaluate({
            userId: targetUserId,
            deviceId,
            locked: req.query.locked,
            screenOn: req.query.screenOn
          });
        } catch (parseErr) {
          return res.status(400).json({
            success: false,
            error: parseErr.message
          });
        }

        return res.status(200).json({
          enable: result.enable,
          disable: result.disable
        });
      }

      // Authenticated dashboard state check
      const state = LocationToggle.getState(targetUserId, deviceId);
      return res.status(200).json({
        success: true,
        ...state
      });
    } catch (err) {
      console.error('[LocationToggleController.getToggleStatus] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve location toggle status: ' + err.message
      });
    }
  }

  // 2. POST /api/v1/location/toggle-report (X-API-Key or Bearer)
  static reportToggleResult(req, res) {
    try {
      const deviceId = (req.body.deviceId || req.body.device_id || req.query.deviceId || '').trim();
      if (!deviceId) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: '"deviceId" is required.'
        });
      }

      if (!req.body.action) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: '"action" ("enable" or "disable") is required.'
        });
      }

      if (req.body.success === undefined || req.body.success === null) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: 'Boolean "success" field is required.'
        });
      }

      const state = LocationToggle.reportResult({
        userId: req.user.id,
        deviceId,
        action: req.body.action,
        success: req.body.success,
        timestamp: req.body.timestamp ?? Date.now()
      });

      return res.status(200).json({
        ok: true,
        success: true,
        state
      });
    } catch (err) {
      console.error('[LocationToggleController.reportToggleResult] Error:', err);
      return res.status(400).json({
        ok: false,
        success: false,
        error: err.message || 'Failed to record location toggle report.'
      });
    }
  }

  // Dashboard / Admin: Queue or cancel location ON / OFF command
  // POST /api/v1/location/toggle-command (and /api/v1/admin/location/toggle-command)
  static sendToggleCommand(req, res) {
    try {
      const deviceId = (req.body.deviceId || req.query.deviceId || '').trim();
      if (!deviceId) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: '"deviceId" is required.'
        });
      }

      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      const targetUserId = isAdmin && req.body.userId ? String(req.body.userId).trim() : req.user.id;
      const action = req.body.cancel === true ? 'cancel' : req.body.action;

      if (!action) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: '"action" ("enable", "disable", or "cancel") is required.'
        });
      }

      const state = LocationToggle.setCommand({
        userId: targetUserId,
        deviceId,
        action
      });

      return res.status(200).json({
        ok: true,
        success: true,
        ...state
      });
    } catch (err) {
      console.error('[LocationToggleController.sendToggleCommand] Error:', err);
      return res.status(400).json({
        ok: false,
        success: false,
        error: err.message || 'Failed to update location toggle command.'
      });
    }
  }
}

module.exports = LocationToggleController;
