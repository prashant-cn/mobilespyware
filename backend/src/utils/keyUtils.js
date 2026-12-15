const crypto = require('node:crypto');

const PAIRING_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PAIRING_CODE_REGEX = /^[A-Za-z0-9]{8}$/;

/**
 * Generate a new random API key.
 * Format: ak_live_48hexcharacters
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
 * Generate an 8-character alphanumeric pairing / secret code.
 */
function generatePairingCode() {
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += PAIRING_CODE_ALPHABET[crypto.randomInt(0, PAIRING_CODE_ALPHABET.length)];
  }
  return code;
}

/**
 * Validate an 8-character alphanumeric pairing / secret code.
 */
function isValidPairingCode(code) {
  return typeof code === 'string' && PAIRING_CODE_REGEX.test(code.trim());
}

/**
 * Hash an API key using SHA-256 for secure database lookup
 */
function hashApiKey(apiKey) {
  return crypto.createHash('sha256').update(apiKey.trim()).digest('hex');
}

module.exports = {
  PAIRING_CODE_REGEX,
  generateApiKey,
  generatePairingCode,
  isValidPairingCode,
  hashApiKey
};
