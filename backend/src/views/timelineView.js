function formatTimelineEvent(e) {
  if (!e) return null;
  return {
    id: e.id,
    packageName: e.package_name,
    appName: e.app_name || null,
    className: e.class_name || null,
    eventType: e.event_type,
    timestamp: e.event_timestamp,
    date: e.event_date || new Date(e.event_timestamp).toISOString(),
    collectedAt: e.collected_at || e.created_at,
    deviceId: e.device_id || null,
    brand: e.brand || null,
    model: e.model || null,
    apiKey: e.key_prefix ? {
      name: e.key_name,
      prefix: e.key_prefix
    } : null,
    owner: e.user_id ? {
      id: e.user_id,
      name: e.user_name || null,
      email: e.user_email || null
    } : null,
    createdAt: e.created_at
  };
}

module.exports = {
  formatTimelineEvent
};
