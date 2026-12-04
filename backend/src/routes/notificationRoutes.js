const express = require('express');
const router = express.Router();
const NotificationController = require('../controllers/notificationController');
const apiKeyAuth = require('../middlewares/apiKeyAuth');
const { authMiddleware } = require('../middlewares/authMiddleware');

// Accept API Key (header/query/body) OR Session JWT
function apiKeyOrAuthMiddleware(req, res, next) {
  const hasApiKey = req.headers['x-api-key'] ||
    (req.headers.authorization && req.headers.authorization.startsWith('Bearer ak_')) ||
    req.query.api_key ||
    (req.body && req.body.api_key);

  if (hasApiKey) {
    return apiKeyAuth(req, res, next);
  }
  return authMiddleware(req, res, next);
}

// 1. App Ingestion Endpoint: POST /api/v1/notifications/received
// Accepts up to 300 characters string + device attributes (deviceId, brand, model, packageName)
router.post('/received', apiKeyOrAuthMiddleware, NotificationController.received);

// 2. Query received notifications for user: GET /api/v1/notifications
router.get('/', authMiddleware, NotificationController.list);

// 3. Delete notification: DELETE /api/v1/notifications/:id
router.delete('/:id', authMiddleware, NotificationController.delete);

module.exports = router;
