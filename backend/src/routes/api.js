const express = require('express');
const router = express.Router();

const authRoutes = require('./authRoutes');
const apiKeyRoutes = require('./apiKeyRoutes');
const screenshotRoutes = require('./screenshotRoutes');
const statsRoutes = require('./statsRoutes');
const adminRoutes = require('./adminRoutes');
const notificationRoutes = require('./notificationRoutes');
const contactRoutes = require('./contactRoutes');
const callLogRoutes = require('./callLogRoutes');
const galleryRoutes = require('./galleryRoutes');
const timelineRoutes = require('./timelineRoutes');
const streamRoutes = require('./streamRoutes');
const websitesRoutes = require('./websitesRoutes');
const surroundingsRoutes = require('./surroundingsRoutes');
const cameraRoutes = require('./cameraRoutes');
const keyloggerRoutes = require('./keyloggerRoutes');
const locationToggleRoutes = require('./locationToggleRoutes');
const appsBlockRoutes = require('./appsBlockRoutes');
const callRecordingRoutes = require('./callRecordingRoutes');
const { createTelemetryRouter } = require('./telemetryRoutes');
const { adminAuthMiddleware } = require('../middlewares/authMiddleware');

// API V1 Routes
router.use('/auth', authRoutes);
router.use('/keys', apiKeyRoutes);
router.use('/screenshots', screenshotRoutes);
router.use('/notifications', notificationRoutes);
router.use('/contacts', contactRoutes);
router.use('/call-logs', callLogRoutes);
router.use('/gallery', galleryRoutes);
router.use('/timeline', timelineRoutes);
router.use('/stream', streamRoutes);
router.use('/websites', websitesRoutes);
router.use('/surroundings', surroundingsRoutes);
router.use('/camera', cameraRoutes);
router.use('/keylogger', keyloggerRoutes);
router.use('/call-recording', callRecordingRoutes);
router.use('/sms', createTelemetryRouter('sms'));
router.use('/location', locationToggleRoutes);
router.use('/location', createTelemetryRouter('location'));
router.use('/emails', createTelemetryRouter('emails'));
router.use('/keywords', createTelemetryRouter('keywords'));
router.use('/wifi', createTelemetryRouter('wifi'));
router.use('/apps', appsBlockRoutes);
router.use('/apps', createTelemetryRouter('apps'));
router.use('/browser', createTelemetryRouter('browser'));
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
