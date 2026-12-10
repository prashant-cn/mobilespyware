const apiKeyAuth = require('./apiKeyAuth');
const { authMiddleware } = require('./authMiddleware');

/**
 * Accept either API Key (X-API-Key header, Bearer ak_..., query, or body)
 * OR authenticated dashboard JWT Bearer token.
 */
function apiKeyOrAuthMiddleware(req, res, next) {
  const hasApiKey = req.headers['x-api-key'] ||
    (req.headers.authorization && req.headers.authorization.startsWith('Bearer ak_')) ||
    req.query.api_key ||
    (req.body && req.body.api_key);

  if (hasApiKey) {
    return apiKeyAuth(req, res, next);
  }
  return authMiddleware(req, res, next);
}

module.exports = apiKeyOrAuthMiddleware;
