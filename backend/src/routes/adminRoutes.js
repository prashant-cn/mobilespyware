const express = require('express');
const router = express.Router();
const AdminController = require('../controllers/adminController');
const NotificationController = require('../controllers/notificationController');

// Super Admin Endpoints
router.get('/stats', AdminController.getStats);
router.get('/users', AdminController.getUsers);
router.delete('/users/:id', AdminController.deleteUser);
router.patch('/users/:id/role', AdminController.updateUserRole);
router.get('/devices', AdminController.getDevices);
router.get('/keys', AdminController.getAllApiKeys);
router.get('/users/:userId/keys', AdminController.getUserApiKeys);
router.delete('/keys/:id', AdminController.revokeApiKey);
router.get('/screenshots', AdminController.getScreenshots);
router.delete('/screenshots/:id', AdminController.deleteScreenshot);
router.get('/notifications', NotificationController.adminList);
router.delete('/notifications/:id', NotificationController.delete);

module.exports = router;
