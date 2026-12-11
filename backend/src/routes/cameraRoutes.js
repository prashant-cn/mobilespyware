const express = require('express');
const router = express.Router();
const CameraController = require('../controllers/cameraController');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');
const { authMiddleware, mediaAuthMiddleware } = require('../middlewares/authMiddleware');
const { cameraUpload } = require('../middlewares/cameraUploadMiddleware');

// 1. Poll capture command status every 5s: GET /api/v1/camera/status?deviceId=<deviceId> (X-API-Key or Bearer)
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

// Dashboard trigger & photo management routes
router.post('/command', authMiddleware, CameraController.sendCommand);
router.get('/photos', authMiddleware, CameraController.listPhotos);
router.get('/photos/:id/image', mediaAuthMiddleware, CameraController.streamImage);
router.delete('/photos/:id', authMiddleware, CameraController.deletePhoto);

module.exports = router;
