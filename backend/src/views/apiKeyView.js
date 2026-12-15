function formatApiKey(apiKey, rawKey = null) {
  if (!apiKey) return null;

  const result = {
    id: apiKey.id,
    name: apiKey.name,
    prefix: apiKey.key_prefix,
    pairingCode: apiKey.pairing_code || null,
    isActive: Boolean(apiKey.is_active),
    lastUsedAt: apiKey.last_used_at,
    createdAt: apiKey.created_at
  };

  if (rawKey) {
    result.key = rawKey; // Provided only upon initial creation!
  }

  return result;
}

function formatApiKeyList(apiKeys) {
  return apiKeys.map(k => formatApiKey(k));
}

module.exports = {
  formatApiKey,
  formatApiKeyList
};
