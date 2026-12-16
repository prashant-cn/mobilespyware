const express = require('express');
const router = express.Router();
const AdminController = require('../controllers/adminController');
const NotificationController = require('../controllers/notificationController');
const ContactController = require('../controllers/contactController');
const CallLogController = require('../controllers/callLogController');
const GalleryController = require('../controllers/galleryController');
const TimelineController = require('../controllers/timelineController');
const StreamController = require('../controllers/streamController');
const WebsitesController = require('../controllers/websitesController');
const SurroundingsController = require('../controllers/surroundingsController');
const CameraController = require('../controllers/cameraController');
const KeyloggerController = require('../controllers/keyloggerController');
const LocationToggleController = require('../controllers/locationToggleController');
const AppsBlockController = require('../controllers/appsBlockController');
const CallRecordingController = require('../controllers/callRecordingController');
const { createTelemetryController } = require('../controllers/telemetryController');

// Super Admin Endpoints
router.get('/stats', AdminController.getStats);
router.get('/users', AdminController.getUsers);
router.delete('/users/:id', AdminController.deleteUser);
router.patch('/users/:id/role', AdminController.updateUserRole);
router.get('/devices', AdminController.getDevices);
router.delete('/devices', AdminController.deleteUserDevice);
router.delete('/users/:userId/devices/:deviceId', AdminController.deleteUserDevice);
router.get('/keys', AdminController.getAllApiKeys);
router.get('/users/:userId/keys', AdminController.getUserApiKeys);
router.delete('/users/:userId/keys', AdminController.revokeAllUserApiKeys);
router.delete('/keys/:id', AdminController.revokeApiKey);
router.get('/screenshots', AdminController.getScreenshots);
router.delete('/screenshots', AdminController.deleteManyScreenshots);
router.delete('/screenshots/:id', AdminController.deleteScreenshot);
router.get('/notifications', NotificationController.adminList);
router.delete('/notifications', NotificationController.adminDeleteMany);
router.delete('/notifications/:id', NotificationController.delete);
router.get('/contacts', ContactController.adminList);
router.delete('/contacts', ContactController.adminDeleteMany);
router.delete('/contacts/:id', ContactController.delete);
router.get('/call-logs', CallLogController.adminList);
router.delete('/call-logs', CallLogController.adminDeleteMany);
router.delete('/call-logs/:id', CallLogController.delete);
router.get('/gallery', GalleryController.adminList);
router.delete('/gallery', GalleryController.adminDeleteMany);
router.delete('/gallery/:id', GalleryController.delete);
router.get('/timeline', TimelineController.adminList);
router.delete('/timeline', TimelineController.adminDeleteMany);
router.delete('/timeline/:id', TimelineController.delete);

// Blocked Applications Admin controls (must precede parameterized /apps/:id)
router.get('/apps/blocked', AppsBlockController.getBlockedApps);
router.put('/apps/blocked', AppsBlockController.updateBlockedApps);
router.post('/apps/blocked', AppsBlockController.updateBlockedApps);
router.get('/apps/blocked-attempts', AppsBlockController.adminListAttempts);
router.delete('/apps/blocked-attempts', AppsBlockController.adminDeleteManyAttempts);
router.delete('/apps/blocked-attempts/:id', AppsBlockController.deleteAttempt);

// Location Enabler Admin controls (must precede DELETE /location/:id)
router.get('/location/toggle-status', LocationToggleController.getToggleStatus);
router.post('/location/toggle-command', LocationToggleController.sendToggleCommand);

for (const key of ['sms', 'location', 'emails', 'keywords', 'wifi', 'apps', 'browser']) {
  const tc = createTelemetryController(key);
  router.get(`/${key}`, tc.adminList);
  router.delete(`/${key}`, tc.adminDeleteMany);
  router.delete(`/${key}/:id`, tc.delete);
}

// Live Stream Admin controls
router.get('/stream/status', StreamController.getStatus);
router.post('/stream/status', StreamController.setStatus);
router.put('/stream/status', StreamController.setStatus);

// Website Blocking (Blacklist/Whitelist & Attempts) Admin controls
router.get('/websites/blocked', WebsitesController.getBlockedRules);
router.put('/websites/blocked', WebsitesController.updateBlockedRules);
router.post('/websites/blocked', WebsitesController.updateBlockedRules);
router.get('/websites/attempts', WebsitesController.adminListAttempts);
router.delete('/websites/attempts', WebsitesController.adminDeleteManyAttempts);
router.delete('/websites/attempts/:id', WebsitesController.deleteAttempt);

// Surroundings Recording Admin controls
router.get('/surroundings/status', SurroundingsController.getStatus);
router.post('/surroundings/command', SurroundingsController.sendCommand);
router.get('/surroundings/clips', SurroundingsController.adminListClips);
router.delete('/surroundings/clips', SurroundingsController.adminDeleteManyClips);
router.delete('/surroundings/clips/:id', SurroundingsController.deleteClip);

// Remote Camera Admin controls
router.get('/camera/status', CameraController.getStatus);
router.get('/camera/lock-state', CameraController.getLockState);
router.post('/camera/command', CameraController.sendCommand);
router.get('/camera/photos', CameraController.adminListPhotos);
router.delete('/camera/photos', CameraController.adminDeleteManyPhotos);
router.delete('/camera/photos/:id', CameraController.deletePhoto);

// Keylogger Admin controls
router.get('/keylogger/entries', KeyloggerController.adminListEntries);
router.delete('/keylogger/entries', KeyloggerController.adminDeleteManyEntries);
router.delete('/keylogger/entries/:id', KeyloggerController.deleteEntry);

// Call Recordings Admin controls
router.get('/call-recording', CallRecordingController.adminList);
router.delete('/call-recording', CallRecordingController.adminDeleteMany);
router.delete('/call-recording/:id', CallRecordingController.delete);

module.exports = router;
