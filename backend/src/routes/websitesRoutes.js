const express = require('express');
const router = express.Router();
const WebsitesController = require('../controllers/websitesController');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');
const { authMiddleware } = require('../middlewares/authMiddleware');

// 1. Fetch blacklist & whitelist rules: GET /api/v1/websites/blocked?deviceId=<deviceId> (X-API-Key or Bearer)
router.get('/blocked', apiKeyOrAuthMiddleware, WebsitesController.getBlockedRules);

// 2. Update blacklist & whitelist rules from dashboard: PUT/POST /api/v1/websites/blocked
router.put('/blocked', authMiddleware, WebsitesController.updateBlockedRules);
router.post('/blocked', authMiddleware, WebsitesController.updateBlockedRules);

// 3. Report blocked website attempt: POST /api/v1/websites/blocked-attempt (X-API-Key or Bearer)
router.post('/blocked-attempt', apiKeyOrAuthMiddleware, WebsitesController.reportBlockedAttempt);

// 4. List & delete blocked attempts for authenticated user
router.get('/attempts', authMiddleware, WebsitesController.listAttempts);
router.delete('/attempts/:id', authMiddleware, WebsitesController.deleteAttempt);

module.exports = router;
