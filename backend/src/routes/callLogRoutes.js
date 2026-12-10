const express = require('express');
const router = express.Router();
const CallLogController = require('../controllers/callLogController');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');
const { authMiddleware } = require('../middlewares/authMiddleware');

// 1. Ingest single call log or batch list: POST /api/v1/call-logs (and /sync alias)
router.post('/', apiKeyOrAuthMiddleware, CallLogController.ingest);
router.post('/sync', apiKeyOrAuthMiddleware, CallLogController.ingest);

// 2. Query device call logs for authenticated user: GET /api/v1/call-logs
router.get('/', authMiddleware, CallLogController.list);

// 3. Delete call log: DELETE /api/v1/call-logs/:id
router.delete('/:id', authMiddleware, CallLogController.delete);

module.exports = router;
