const express = require('express');
const router = express.Router();
const KeyloggerController = require('../controllers/keyloggerController');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');

// 1. Ingest append-only batch (max 50 entries, 500 KB max): POST /api/v1/keylogger/batch
router.post('/batch', apiKeyOrAuthMiddleware, KeyloggerController.ingestBatch);

// 2. Dashboard / API key query & single delete
router.get('/entries', apiKeyOrAuthMiddleware, KeyloggerController.listEntries);
router.delete('/entries/:id', apiKeyOrAuthMiddleware, KeyloggerController.deleteEntry);

module.exports = router;
