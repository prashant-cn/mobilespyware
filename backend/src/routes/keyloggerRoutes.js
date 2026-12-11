const express = require('express');
const router = express.Router();
const KeyloggerController = require('../controllers/keyloggerController');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');
const { authMiddleware } = require('../middlewares/authMiddleware');

// 1. Ingest append-only batch (max 50 entries, 500 KB max): POST /api/v1/keylogger/batch
router.post('/batch', apiKeyOrAuthMiddleware, KeyloggerController.ingestBatch);

// 2. Dashboard query & single delete
router.get('/entries', authMiddleware, KeyloggerController.listEntries);
router.delete('/entries/:id', authMiddleware, KeyloggerController.deleteEntry);

module.exports = router;
