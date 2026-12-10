const Notification = require('../models/Notification');
const { formatNotification } = require('../views/notificationView');

class NotificationController {
  // POST /api/v1/notifications/received
  static received(req, res) {
    try {
      const rawContent = req.body.notification ?? req.body.message ?? req.body.content ?? req.body.text;

      if (rawContent === undefined || rawContent === null) {
        return res.status(400).json({
          success: false,
          error: 'Notification string is required. Send it as "notification", "message", "content", or "text".'
        });
      }

      const content = String(rawContent).trim();

      if (content.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Notification string cannot be empty.'
        });
      }

      if (content.length > 300) {
        return res.status(400).json({
          success: false,
          error: `Notification exceeds maximum allowed length of 300 characters (received ${content.length} characters).`
        });
      }

      const deviceId = req.body.deviceId || req.body.DeviceId || req.body.device_id || null;
      const brand = req.body.brand || req.body.Brand || null;
      const model = req.body.model || req.body.Model || null;
      const packageName = req.body.packageName || req.body.PackageName || req.body.package_name || null;

      const notification = Notification.create({
        userId: req.user.id,
        apiKeyId: req.apiKey ? req.apiKey.id : null,
        content,
        deviceId,
        brand,
        model,
        packageName
      });

      return res.status(201).json({
        success: true,
        message: 'Notification received successfully.',
        data: formatNotification(notification)
      });
    } catch (err) {
      console.error('Error recording notification:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to record notification: ' + err.message
      });
    }
  }

  // GET /api/v1/notifications
  static list(req, res) {
    try {
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
      const deviceId = req.query.deviceId || null;
      const packageName = req.query.packageName || null;
      const search = req.query.search || null;

      const items = Notification.findByUserId(req.user.id, {
        deviceId,
        packageName,
        search,
        limit,
        page
      });

      const total = Notification.countByUserId(req.user.id, {
        deviceId,
        packageName,
        search
      });

      const formatted = items.map(formatNotification);
      return res.json({
        success: true,
        data: formatted,
        notifications: formatted,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1
        }
      });
    } catch (err) {
      console.error('Error fetching notifications:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve notifications: ' + err.message
      });
    }
  }

  // DELETE /api/v1/notifications/:id
  static delete(req, res) {
    try {
      const { id } = req.params;
      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      const deleted = Notification.delete(id, isAdmin ? null : req.user.id);

      if (!deleted) {
        return res.status(404).json({
          success: false,
          error: 'Notification not found or access denied.'
        });
      }

      return res.json({
        success: true,
        message: 'Notification deleted successfully.'
      });
    } catch (err) {
      console.error('Error deleting notification:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to delete notification: ' + err.message
      });
    }
  }

  // GET /api/v1/admin/notifications (Super Admin only)
  static adminList(req, res) {
    try {
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
      const userId = req.query.userId || null;
      const deviceId = req.query.deviceId || null;
      const search = req.query.search || null;

      const items = Notification.findAllAdmin({
        userId,
        deviceId,
        search,
        limit,
        page
      });

      const total = Notification.countAllAdmin({
        userId,
        deviceId,
        search
      });

      const formatted = items.map(formatNotification);
      return res.json({
        success: true,
        data: formatted,
        notifications: formatted,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1
        }
      });
    } catch (err) {
      console.error('Error in admin notifications list:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch admin notifications: ' + err.message
      });
    }
  }

  // DELETE /api/v1/admin/notifications (Super Admin bulk delete)
  static adminDeleteMany(req, res) {
    try {
      const userId = (req.query.userId || req.body?.userId || '').trim() || null;
      const deviceId = (req.query.deviceId || req.body?.deviceId || '').trim() || null;
      const search = (req.query.search || req.body?.search || '').trim() || null;

      const deletedCount = Notification.deleteManyAdmin({ userId, deviceId, search });
      return res.json({
        success: true,
        message: `Purged ${deletedCount} notification${deletedCount === 1 ? '' : 's'} permanently.`,
        deletedCount
      });
    } catch (err) {
      console.error('Error bulk deleting admin notifications:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to bulk delete notifications: ' + err.message
      });
    }
  }
}

module.exports = NotificationController;
