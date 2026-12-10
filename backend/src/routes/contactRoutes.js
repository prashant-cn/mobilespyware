const express = require('express');
const router = express.Router();
const ContactController = require('../controllers/contactController');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');
const { authMiddleware } = require('../middlewares/authMiddleware');

// 1. Ingest single contact or batch list: POST /api/v1/contacts (and /sync alias)
router.post('/', apiKeyOrAuthMiddleware, ContactController.ingest);
router.post('/sync', apiKeyOrAuthMiddleware, ContactController.ingest);

// 2. Query device contacts for authenticated user: GET /api/v1/contacts
router.get('/', authMiddleware, ContactController.list);

// 3. Delete contact: DELETE /api/v1/contacts/:id
router.delete('/:id', authMiddleware, ContactController.delete);

module.exports = router;
