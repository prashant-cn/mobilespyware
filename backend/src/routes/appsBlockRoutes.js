const express = require('express');
const router = express.Router();
const AppsBlockController = require('../controllers/appsBlockController');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');

// 1. Fetch blocked applications list: GET /api/v1/apps/blocked?deviceId=<deviceId> (X-API-Key or Bearer)
router.get('/blocked', apiKeyOrAuthMiddleware, AppsBlockController.getBlockedApps);

// 2. Update blocked applications list: PUT/POST /api/v1/apps/blocked
router.put('/blocked', apiKeyOrAuthMiddleware, AppsBlockController.updateBlockedApps);
router.post('/blocked', apiKeyOrAuthMiddleware, AppsBlockController.updateBlockedApps);

// 3. Report blocked application attempt: POST /api/v1/apps/blocked-attempt (X-API-Key or Bearer)
router.post('/blocked-attempt', apiKeyOrAuthMiddleware, AppsBlockController.reportBlockedAttempt);

// 4. List & delete blocked application attempts for authenticated user / API key
router.get('/blocked-attempts', apiKeyOrAuthMiddleware, AppsBlockController.listAttempts);
router.delete('/blocked-attempts/:id', apiKeyOrAuthMiddleware, AppsBlockController.deleteAttempt);

module.exports = router;
