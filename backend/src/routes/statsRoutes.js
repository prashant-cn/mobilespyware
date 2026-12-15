const express = require('express');
const router = express.Router();
const StatsController = require('../controllers/statsController');
const apiKeyOrAuthMiddleware = require('../middlewares/apiKeyOrAuth');

router.get('/overview', apiKeyOrAuthMiddleware, StatsController.getOverview);

module.exports = router;
