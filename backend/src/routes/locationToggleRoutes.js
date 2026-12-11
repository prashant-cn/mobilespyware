const express = require('express');
const router = express.Router();
const LocationToggleController = require('../controllers/locationToggleController');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');
const { authMiddleware } = require('../middlewares/authMiddleware');

// 1. Poll GPS/Location toggle command every 10s: GET /api/v1/location/toggle-status?deviceId=<id>&locked=<bool>&screenOn=<bool>
router.get('/toggle-status', apiKeyOrAuthMiddleware, LocationToggleController.getToggleStatus);

// 2. Device reports completion: POST /api/v1/location/toggle-report
router.post('/toggle-report', apiKeyOrAuthMiddleware, LocationToggleController.reportToggleResult);

// 3. Dashboard triggers Turn Location ON / OFF / Cancel command: POST /api/v1/location/toggle-command
router.post('/toggle-command', authMiddleware, LocationToggleController.sendToggleCommand);

module.exports = router;
