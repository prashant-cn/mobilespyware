const express = require('express');
const router = express.Router();
const ScreenshotController = require('../controllers/screenshotController');
const apiKeyAuth = require('../middlewares/apiKeyAuth');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');
const { mediaAuthMiddleware } = require('../middlewares/authMiddleware');
const upload = require('../middlewares/uploadMiddleware');

// 1. API Upload (Authenticated via API Key)
// POST /api/v1/screenshots/upload
router.post('/upload', apiKeyAuth, upload.single('file'), ScreenshotController.uploadViaApiKey);

// 2. Direct Streaming & Download (Authenticated via Session JWT or API Key)
// GET /api/v1/screenshots/:id/raw
router.get('/:id/raw', mediaAuthMiddleware, ScreenshotController.streamRaw);
// GET /api/v1/screenshots/:id/download
router.get('/:id/download', mediaAuthMiddleware, ScreenshotController.download);

// 3. Dashboard / Client Web Upload (Authenticated via JWT Session or API Key)
// POST /api/v1/screenshots/web-upload
router.post('/web-upload', apiKeyOrAuthMiddleware, upload.single('file'), ScreenshotController.uploadViaDashboard);

// 4. Authenticated User / API Key Management
// GET /api/v1/screenshots/devices
router.get('/devices', apiKeyOrAuthMiddleware, ScreenshotController.getDevices);
// GET /api/v1/screenshots/filter-options
router.get('/filter-options', apiKeyOrAuthMiddleware, ScreenshotController.getFilterOptions);
// GET /api/v1/screenshots
router.get('/', apiKeyOrAuthMiddleware, ScreenshotController.list);
// GET /api/v1/screenshots/:id
router.get('/:id', mediaAuthMiddleware, ScreenshotController.get);
// DELETE /api/v1/screenshots/:id
router.delete('/:id', apiKeyOrAuthMiddleware, ScreenshotController.delete);

module.exports = router;

