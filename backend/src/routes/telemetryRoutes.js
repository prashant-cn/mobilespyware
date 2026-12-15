const express = require('express');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');
const { createTelemetryController } = require('../controllers/telemetryController');

function createTelemetryRouter(resourceKey) {
  const router = express.Router();
  const controller = createTelemetryController(resourceKey);

  // Sync/ingest endpoints: POST /api/v1/<resource>/sync and /api/v1/<resource>
  router.post('/sync', apiKeyOrAuthMiddleware, controller.ingest);
  router.post('/', apiKeyOrAuthMiddleware, controller.ingest);

  // User / API key read & delete endpoints
  router.get('/', apiKeyOrAuthMiddleware, controller.list);
  router.delete('/:id', apiKeyOrAuthMiddleware, controller.delete);

  return router;
}

module.exports = { createTelemetryRouter };
