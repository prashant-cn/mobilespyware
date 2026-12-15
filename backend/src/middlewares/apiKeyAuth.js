const ApiKey = require('../models/ApiKey');
const { hashApiKey } = require('../utils/keyUtils');

function apiKeyAuth(req, res, next) {
  try {
    let rawKey = null;

    // 1. Check X-API-Key header
    if (req.headers['x-api-key']) {
      rawKey = req.headers['x-api-key'];
    }
    // 2. Check Authorization: Bearer ak_live_...
    else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ak_')) {
      rawKey = req.headers.authorization.substring(7);
    }
    // 3. Check query param ?api_key=... or form body
    else if (req.query && req.query.api_key) {
      rawKey = req.query.api_key;
    } else if (req.body && req.body.api_key) {
      rawKey = req.body.api_key;
    }

    if (!rawKey) {
      return res.status(401).json({
        success: false,
        error: 'Missing API key. Provide your API key via the "X-API-Key" header or "Authorization: Bearer <key>".'
      });
    }

    const keyHash = hashApiKey(rawKey);
    const keyRecord = ApiKey.findByKeyHash(keyHash);

    if (!keyRecord || !keyRecord.is_active) {
      return res.status(401).json({
        success: false,
        error: 'Invalid or revoked API key. Please check your API key in the dashboard.'
      });
    }

    // Attach key and user info to request
    req.apiKey = keyRecord;
    req.user = {
      id: keyRecord.user_id,
      email: keyRecord.user_email,
      name: keyRecord.user_name,
      role: keyRecord.user_role || 'user'
    };

    // Update last_used_at asynchronously
    try {
      ApiKey.updateLastUsed(keyRecord.id);
    } catch (e) {
      console.error('Failed to update apiKey last_used_at:', e.message);
    }

    next();
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: 'API key authentication error: ' + err.message
    });
  }
}

module.exports = apiKeyAuth;
