function formatContact(c) {
  if (!c) return null;
  return {
    id: c.id,
    name: c.name,
    phoneNumber: c.phone_number || null,
    email: c.email || null,
    company: c.company || null,
    notes: c.notes || null,
    externalId: c.external_id || null,
    deviceId: c.device_id || null,
    brand: c.brand || null,
    model: c.model || null,
    apiKey: c.key_prefix ? {
      name: c.key_name,
      prefix: c.key_prefix
    } : null,
    owner: c.user_id ? {
      id: c.user_id,
      name: c.user_name || null,
      email: c.user_email || null
    } : null,
    createdAt: c.created_at,
    updatedAt: c.updated_at
  };
}

module.exports = {
  formatContact
};
