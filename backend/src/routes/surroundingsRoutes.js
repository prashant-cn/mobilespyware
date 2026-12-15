const express = require('express');
const router = express.Router();
const SurroundingsController = require('../controllers/surroundingsController');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');
const { mediaAuthMiddleware } = require('../middlewares/authMiddleware');
const { surroundingsUpload } = require('../middlewares/surroundingsUploadMiddleware');

// 1. Poll recording command status every 5s: GET /api/v1/surroundings/status?deviceId=<deviceId> (X-API-Key or Bearer)
router.get('/status', apiKeyOrAuthMiddleware, SurroundingsController.getStatus);

// 2. Upload recorded .m4a audio clip: POST /api/v1/surroundings/upload (X-API-Key or Bearer, max 5MB)
router.post('/upload', apiKeyOrAuthMiddleware, (req, res, next) => {
  surroundingsUpload.single('file')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          ok: false,
          success: false,
          error: 'Audio clip exceeds maximum 5 MB file size limit.'
        });
      }
      return res.status(400).json({
        ok: false,
        success: false,
        error: err.message || 'Bad audio upload.'
      });
    }
    return next();
  });
}, SurroundingsController.uploadClip);

// Dashboard / API key trigger & clip management routes
router.post('/command', apiKeyOrAuthMiddleware, SurroundingsController.sendCommand);
router.get('/clips', apiKeyOrAuthMiddleware, SurroundingsController.listClips);
router.get('/clips/:id/audio', mediaAuthMiddleware, SurroundingsController.streamAudio);
router.delete('/clips/:id', apiKeyOrAuthMiddleware, SurroundingsController.deleteClip);

module.exports = router;
