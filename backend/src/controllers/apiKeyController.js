const ApiKey = require('../models/ApiKey');
const User = require('../models/User');
const { generateApiKey } = require('../utils/keyUtils');
const { formatApiKey, formatApiKeyList } = require('../views/apiKeyView');

class ApiKeyController {
  static async list(req, res) {
    try {
      const keys = ApiKey.findByUserId(req.user.id);
      return res.status(200).json({
        success: true,
        data: formatApiKeyList(keys)
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve API keys: ' + err.message
      });
    }
  }

  static async create(req, res) {
    try {
      const name = (req.body.name || '').trim() || `API Key (${new Date().toLocaleDateString()})`;
      const customPairingCode = (
        req.body.pairingCode ||
        req.body.pairing_code ||
        req.body.secretCode ||
        req.body.secret_code ||
        ''
      ).trim();

      const { rawKey, keyPrefix, keyHash } = generateApiKey();

      const newKey = ApiKey.create({
        userId: req.user.id,
        name,
        keyHash,
        keyPrefix,
        rawKey,
        pairingCode: customPairingCode || null
      });

      return res.status(201).json({
        success: true,
        message: 'API Key created successfully. Please copy it now as it will not be displayed again.',
        data: formatApiKey(newKey, rawKey)
      });
    } catch (err) {
      if (err.code === 'INVALID_PAIRING_CODE') {
        return res.status(400).json({ success: false, error: err.message });
      }
      if (err.code === 'DUPLICATE_KEY_PAIRING_CODE') {
        return res.status(409).json({ success: false, error: err.message });
      }
      return res.status(500).json({
        success: false,
        error: 'Failed to create API key: ' + err.message
      });
    }
  }

  static async revoke(req, res) {
    try {
      const { id } = req.params;
      if (!id) {
        return res.status(400).json({
          success: false,
          error: 'API key ID is required.'
        });
      }

      ApiKey.delete(id, req.user.id);

      return res.status(200).json({
        success: true,
        message: 'API key revoked and deleted successfully.'
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: 'Failed to revoke API key: ' + err.message
      });
    }
  }

  static async updateKeyPairingCode(req, res) {
    try {
      const { id } = req.params;
      const code = (
        req.body.pairingCode ||
        req.body.pairing_code ||
        req.body.secretCode ||
        req.body.secret_code ||
        req.body.secureCode ||
        req.body.code ||
        ''
      ).trim();

      if (!code) {
        return res.status(400).json({
          success: false,
          error: 'An 8-character alphanumeric pairingCode is required.'
        });
      }

      const updated = ApiKey.updatePairingCode(id, req.user.id, code);
      if (!updated) {
        return res.status(404).json({
          success: false,
          error: 'API key not found.'
        });
      }

      return res.status(200).json({
        success: true,
        message: 'API key pairing code updated successfully.',
        data: formatApiKey(updated)
      });
    } catch (err) {
      if (err.code === 'INVALID_PAIRING_CODE') {
        return res.status(400).json({ success: false, error: err.message });
      }
      if (err.code === 'DUPLICATE_KEY_PAIRING_CODE' || String(err.message).includes('UNIQUE constraint')) {
        return res.status(409).json({
          success: false,
          error: 'Another API key on your account already uses this 8-character pairing code. Each API key must have a distinct code.'
        });
      }
      return res.status(500).json({
        success: false,
        error: 'Failed to update API key pairing code: ' + err.message
      });
    }
  }

  static async regenerateKeyPairingCode(req, res) {
    try {
      const { id } = req.params;
      const updated = ApiKey.regeneratePairingCode(id, req.user.id);
      if (!updated) {
        return res.status(404).json({
          success: false,
          error: 'API key not found.'
        });
      }

      return res.status(200).json({
        success: true,
        message: 'API key pairing code regenerated successfully.',
        data: formatApiKey(updated)
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: 'Failed to regenerate API key pairing code: ' + err.message
      });
    }
  }

  static async getSecretCode(req, res) {
    try {
      const user = User.findById(req.user.id);
      if (!user) {
        return res.status(404).json({ success: false, error: 'User not found.' });
      }
      return res.status(200).json({
        success: true,
        secretCode: user.secret_code,
        lastSecretExchangeAt: user.last_secret_exchange_at
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve secret code: ' + err.message
      });
    }
  }

  static async updateSecretCode(req, res) {
    try {
      const code = (
        req.body.secretCode ||
        req.body.secret_code ||
        req.body.secureCode ||
        req.body.secure_code ||
        req.body.code ||
        ''
      ).trim();

      if (!code) {
        return res.status(400).json({
          success: false,
          error: 'An 8-character alphanumeric secretCode is required.'
        });
      }

      const updatedCode = User.updateSecretCode(req.user.id, code);
      return res.status(200).json({
        success: true,
        message: 'Account Secret Code updated successfully.',
        secretCode: updatedCode
      });
    } catch (err) {
      if (err.code === 'INVALID_SECRET_CODE') {
        return res.status(400).json({ success: false, error: err.message });
      }
      if (err.code === 'DUPLICATE_SECRET_CODE' || String(err.message).includes('UNIQUE constraint')) {
        return res.status(409).json({
          success: false,
          error: 'This 8-character secret code is already in use. Please choose another one.'
        });
      }
      return res.status(500).json({
        success: false,
        error: 'Failed to update secret code: ' + err.message
      });
    }
  }

  static async regenerateSecretCode(req, res) {
    try {
      const newCode = User.regenerateSecretCode(req.user.id);
      return res.status(200).json({
        success: true,
        message: 'Secret code regenerated successfully. Any companion apps or frontends using the old code must be reconfigured.',
        secretCode: newCode
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: 'Failed to regenerate secret code: ' + err.message
      });
    }
  }
}

module.exports = ApiKeyController;
