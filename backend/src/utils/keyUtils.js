const crypto = require('node:crypto');

/**
 * Generate a new random API key.
 * Format: ak_live_32hexcharacters
 * Example: ak_live_3f9b2c8a1e5d4...
 */
function generateApiKey() {
  const randomBytes = crypto.randomBytes(24).toString('hex');
  const apiKey = `ak_live_${randomBytes}`;
  const keyPrefix = apiKey.substring(0, 14) + '...';
  const keyHash = hashApiKey(apiKey);

  return {
    rawKey: apiKey,
    keyPrefix,
    keyHash
  };
}

/**
 * Hash an API key using SHA-256 for secure database lookup
 */
function hashApiKey(apiKey) {
  return crypto.createHash('sha256').update(apiKey.trim()).digest('hex');
}

module.exports = {
  generateApiKey,
  hashApiKey
};
