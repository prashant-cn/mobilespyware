const express = require('express');
const router = express.Router();
const CallRecordingController = require('../controllers/callRecordingController');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');
const { mediaAuthMiddleware } = require('../middlewares/authMiddleware');
const { callRecordingUpload } = require('../middlewares/callRecordingUploadMiddleware');

// 1. Upload recorded cellular or VoIP call audio: POST /api/v1/call-recording/upload (X-API-Key or Bearer, max 50MB)
router.post('/upload', apiKeyOrAuthMiddleware, (req, res, next) => {
  callRecordingUpload.single('file')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          ok: false,
          success: false,
          error: 'Call recording file exceeds maximum 50 MB size limit.'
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
}, CallRecordingController.upload);

// 2. Dashboard / API Key query, audio streaming & single delete routes
router.get('/', apiKeyOrAuthMiddleware, CallRecordingController.list);
router.get('/:id/audio', mediaAuthMiddleware, CallRecordingController.streamAudio);
router.delete('/:id', apiKeyOrAuthMiddleware, CallRecordingController.delete);

module.exports = router;
