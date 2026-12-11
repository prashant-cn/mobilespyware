function formatDuration(seconds = 0) {
  const total = Math.max(0, Number.parseInt(seconds, 10) || 0);
  if (total < 60) return `${total}s`;
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${remMins}m ${secs}s`;
}

function formatCallLog(l) {
  if (!l) return null;
  const fallbackTs = l.called_at ? Date.parse(l.called_at) : null;
  const resolvedTs = l.event_timestamp && Number(l.event_timestamp) > 0
    ? Number(l.event_timestamp)
    : (Number.isFinite(fallbackTs) ? fallbackTs : null);

  return {
    id: l.id,
    phoneNumber: l.phone_number,
    contactName: l.contact_name || null,
    callType: l.call_type || 'incoming',
    durationSeconds: l.duration_seconds || 0,
    durationFormatted: formatDuration(l.duration_seconds || 0),
    calledAt: l.called_at || l.created_at,
    timestamp: resolvedTs,
    date: l.event_date || null,
    collectedAt: l.collected_at || null,
    simSlot: l.sim_slot || null,
    deviceId: l.device_id || null,
    brand: l.brand || null,
    model: l.model || null,
    apiKey: l.key_prefix ? {
      name: l.key_name,
      prefix: l.key_prefix
    } : null,
    owner: l.user_id ? {
      id: l.user_id,
      name: l.user_name || null,
      email: l.user_email || null
    } : null,
    createdAt: l.created_at
  };
}

module.exports = {
  formatCallLog,
  formatDuration
};
