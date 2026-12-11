const express = require('express');
const router = express.Router();
const AppsBlockController = require('../controllers/appsBlockController');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');
const { authMiddleware } = require('../middlewares/authMiddleware');

// 1. Fetch blocked applications list: GET /api/v1/apps/blocked?deviceId=<deviceId> (X-API-Key or Bearer)
router.get('/blocked', apiKeyOrAuthMiddleware, AppsBlockController.getBlockedApps);

// 2. Update blocked applications list from dashboard: PUT/POST /api/v1/apps/blocked
router.put('/blocked', authMiddleware, AppsBlockController.updateBlockedApps);
router.post('/blocked', authMiddleware, AppsBlockController.updateBlockedApps);

// 3. Report blocked application attempt: POST /api/v1/apps/blocked-attempt (X-API-Key or Bearer)
router.post('/blocked-attempt', apiKeyOrAuthMiddleware, AppsBlockController.reportBlockedAttempt);

// 4. List & delete blocked application attempts for authenticated user
router.get('/blocked-attempts', authMiddleware, AppsBlockController.listAttempts);
router.delete('/blocked-attempts/:id', authMiddleware, AppsBlockController.deleteAttempt);

module.exports = router;
