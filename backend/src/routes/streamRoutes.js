const express = require('express');
const router = express.Router();
const StreamController = require('../controllers/streamController');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');
const { mediaAuthMiddleware } = require('../middlewares/authMiddleware');
const streamUpload = require('../middlewares/streamUploadMiddleware');

// 1. Poll live stream status: GET /api/v1/stream/status?deviceId=<deviceId> (X-API-Key or Bearer)
router.get('/status', apiKeyOrAuthMiddleware, StreamController.getStatus);

// 2. Toggle live stream status from dashboard / client: POST/PUT /api/v1/stream/status
router.post('/status', apiKeyOrAuthMiddleware, StreamController.setStatus);
router.put('/status', apiKeyOrAuthMiddleware, StreamController.setStatus);

// 3. Upload live JPEG frame every 750ms: POST /api/v1/stream/frame (X-API-Key or Bearer)
router.post('/frame', apiKeyOrAuthMiddleware, (req, res, next) => {
  streamUpload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ success: false, error: err.message });
    }
    return next();
  });
}, StreamController.uploadFrame);

// 4. Fetch latest live frame for viewer (supports Bearer, API Key, or ?token=): GET /api/v1/stream/frame/latest
router.get('/frame/latest', mediaAuthMiddleware, StreamController.getLatestFrame);

module.exports = router;
