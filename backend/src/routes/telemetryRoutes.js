const express = require('express');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');
const { authMiddleware } = require('../middlewares/authMiddleware');
const { createTelemetryController } = require('../controllers/telemetryController');

function createTelemetryRouter(resourceKey) {
  const router = express.Router();
  const controller = createTelemetryController(resourceKey);

  // Sync/ingest endpoints: POST /api/v1/<resource>/sync and /api/v1/<resource>
  router.post('/sync', apiKeyOrAuthMiddleware, controller.ingest);
  router.post('/', apiKeyOrAuthMiddleware, controller.ingest);

  // User read & delete endpoints
  router.get('/', authMiddleware, controller.list);
  router.delete('/:id', authMiddleware, controller.delete);

  return router;
}

module.exports = { createTelemetryRouter };
