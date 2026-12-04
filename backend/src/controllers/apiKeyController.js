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
      const { rawKey, keyPrefix, keyHash } = generateApiKey();

      const newKey = ApiKey.create({
        userId: req.user.id,
        name,
        keyHash,
        keyPrefix,
        rawKey
      });

      return res.status(201).json({
        success: true,
        message: 'API Key created successfully. Please copy it now as it will not be displayed again.',
        data: formatApiKey(newKey, rawKey)
      });
    } catch (err) {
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
