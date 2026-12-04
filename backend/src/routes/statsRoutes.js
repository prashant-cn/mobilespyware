const express = require('express');
const router = express.Router();
const StatsController = require('../controllers/statsController');
const { authMiddleware } = require('../middlewares/authMiddleware');

router.get('/overview', authMiddleware, StatsController.getOverview);

module.exports = router;
