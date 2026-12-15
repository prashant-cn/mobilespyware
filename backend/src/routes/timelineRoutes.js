const express = require('express');
const router = express.Router();
const TimelineController = require('../controllers/timelineController');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');

// 1. Ingest single timeline event or batch events array: POST /api/v1/timeline (and /sync alias)
router.post('/', apiKeyOrAuthMiddleware, TimelineController.ingest);
router.post('/sync', apiKeyOrAuthMiddleware, TimelineController.ingest);

// 2. Query device timeline events for authenticated user: GET /api/v1/timeline
router.get('/', apiKeyOrAuthMiddleware, TimelineController.list);

// 3. Delete timeline event: DELETE /api/v1/timeline/:id
router.delete('/:id', apiKeyOrAuthMiddleware, TimelineController.delete);

module.exports = router;
