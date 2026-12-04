const express = require('express');
const router = express.Router();

const authRoutes = require('./authRoutes');
const apiKeyRoutes = require('./apiKeyRoutes');
const screenshotRoutes = require('./screenshotRoutes');
const statsRoutes = require('./statsRoutes');
const adminRoutes = require('./adminRoutes');
const notificationRoutes = require('./notificationRoutes');
const { adminAuthMiddleware } = require('../middlewares/authMiddleware');

// API V1 Routes
router.use('/auth', authRoutes);
router.use('/keys', apiKeyRoutes);
router.use('/screenshots', screenshotRoutes);
router.use('/notifications', notificationRoutes);
router.use('/stats', statsRoutes);
router.use('/admin', adminAuthMiddleware, adminRoutes);

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'screenshots-uploader-api',
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
