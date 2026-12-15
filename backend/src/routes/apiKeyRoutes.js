const express = require('express');
const router = express.Router();
const ApiKeyController = require('../controllers/apiKeyController');
const AuthController = require('../controllers/authController');
const { authMiddleware } = require('../middlewares/authMiddleware');

// Public exchange alias: POST /api/v1/keys/exchange
router.post('/exchange', AuthController.exchangeSecret);

// Authenticated API key & secret code management
router.use(authMiddleware);

router.get('/secret-code', ApiKeyController.getSecretCode);
router.put('/secret-code', ApiKeyController.updateSecretCode);
router.patch('/secret-code', ApiKeyController.updateSecretCode);
router.post('/regenerate-secret', ApiKeyController.regenerateSecretCode);
router.get('/', ApiKeyController.list);
router.post('/', ApiKeyController.create);
router.put('/:id/pairing-code', ApiKeyController.updateKeyPairingCode);
router.patch('/:id/pairing-code', ApiKeyController.updateKeyPairingCode);
router.post('/:id/regenerate-pairing-code', ApiKeyController.regenerateKeyPairingCode);
router.delete('/:id', ApiKeyController.revoke);

module.exports = router;
