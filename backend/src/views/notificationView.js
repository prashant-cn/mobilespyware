function formatNotification(n) {
  if (!n) return null;
  return {
    id: n.id,
    notification: n.content,
    content: n.content,
    deviceId: n.device_id || null,
    brand: n.brand || null,
    model: n.model || null,
    packageName: n.package_name || null,
    charLength: n.content ? n.content.length : 0,
    apiKey: n.key_prefix ? {
      name: n.key_name,
      prefix: n.key_prefix
    } : null,
    owner: n.user_id ? {
      id: n.user_id,
      name: n.user_name || null,
      email: n.user_email || null
    } : null,
    createdAt: n.created_at
  };
}

module.exports = {
  formatNotification
};
