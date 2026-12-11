const express = require('express');
const router = express.Router();
const CameraController = require('../controllers/cameraController');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');
const { authMiddleware, mediaAuthMiddleware } = require('../middlewares/authMiddleware');
const { cameraUpload } = require('../middlewares/cameraUploadMiddleware');

// 1. Poll capture command status every 5s: GET /api/v1/camera/status?deviceId=<deviceId>&locked=<bool>&screenOn=<bool>
router.get('/status', apiKeyOrAuthMiddleware, CameraController.getStatus);

// 2. Upload captured JPEG photo: POST /api/v1/camera/capture (X-API-Key or Bearer, max 10MB)
router.post('/capture', apiKeyOrAuthMiddleware, (req, res, next) => {
  cameraUpload.single('file')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          ok: false,
          success: false,
          error: 'Camera photo exceeds maximum 10 MB file size limit.'
        });
      }
      return res.status(400).json({
        ok: false,
        success: false,
        error: err.message || 'Bad JPEG upload.'
      });
    }
    return next();
  });
}, CameraController.capturePhoto);

// 3. Report real-time lock/unlock & screen state: POST /api/v1/camera/lock-state (X-API-Key or Bearer)
router.post('/lock-state', apiKeyOrAuthMiddleware, CameraController.reportLockState);

// Dashboard lock-state query, trigger & photo management routes
router.get('/lock-state', authMiddleware, CameraController.getLockState);
router.post('/command', authMiddleware, CameraController.sendCommand);
router.get('/photos', authMiddleware, CameraController.listPhotos);
router.get('/photos/:id/image', mediaAuthMiddleware, CameraController.streamImage);
router.delete('/photos/:id', authMiddleware, CameraController.deletePhoto);

module.exports = router;
