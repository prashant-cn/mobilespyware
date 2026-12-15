const express = require('express');
const router = express.Router();
const NotificationController = require('../controllers/notificationController');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');

// 1. App Ingestion Endpoint: POST /api/v1/notifications/received
// Accepts up to 300 characters string + device attributes (deviceId, brand, model, packageName)
router.post('/received', apiKeyOrAuthMiddleware, NotificationController.received);

// 2. Query received notifications for user: GET /api/v1/notifications
router.get('/', apiKeyOrAuthMiddleware, NotificationController.list);

// 3. Delete notification: DELETE /api/v1/notifications/:id
router.delete('/:id', apiKeyOrAuthMiddleware, NotificationController.delete);

module.exports = router;
