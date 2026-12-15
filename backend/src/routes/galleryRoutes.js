const express = require('express');
const router = express.Router();
const GalleryController = require('../controllers/galleryController');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');
const { mediaAuthMiddleware } = require('../middlewares/authMiddleware');
const { galleryUpload } = require('../middlewares/galleryUploadMiddleware');

const uploadFields = galleryUpload.fields([
  { name: 'file', maxCount: 1 },
  { name: 'files', maxCount: 20 }
]);

// 1. Ingestion Endpoints (API Key or JWT): Upload Photos & Videos from device gallery
// POST /api/v1/gallery/upload (auto-detects photo vs video, supports single "file" or multiple "files")
router.post('/upload', apiKeyOrAuthMiddleware, uploadFields, GalleryController.upload(null));
// Convenience aliases scoped explicitly to photos or videos
router.post('/photos/upload', apiKeyOrAuthMiddleware, uploadFields, GalleryController.upload('photo'));
router.post('/videos/upload', apiKeyOrAuthMiddleware, uploadFields, GalleryController.upload('video'));

// 2. Auth-Protected Media Streaming & Download
// GET /api/v1/gallery/:id/raw
router.get('/:id/raw', mediaAuthMiddleware, GalleryController.streamRaw);
// GET /api/v1/gallery/:id/download
router.get('/:id/download', mediaAuthMiddleware, GalleryController.download);

// 3. Query & Delete Endpoints (Authenticated via API Key or JWT)
// GET /api/v1/gallery
router.get('/', apiKeyOrAuthMiddleware, GalleryController.list);
// GET /api/v1/gallery/:id
router.get('/:id', mediaAuthMiddleware, GalleryController.get);
// DELETE /api/v1/gallery/:id
router.delete('/:id', apiKeyOrAuthMiddleware, GalleryController.delete);

module.exports = router;
