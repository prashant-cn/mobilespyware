const Contact = require('../models/Contact');
const { formatContact } = require('../views/contactView');

const MAX_BATCH_CONTACTS = 2000;

class ContactController {
  // POST /api/v1/contacts (and /api/v1/contacts/sync)
  static ingest(req, res) {
    try {
      const isTopLevelArray = Array.isArray(req.body);
      const batchItems = isTopLevelArray
        ? req.body
        : (req.body.contacts ?? req.body.items ?? req.body.list);

      const deviceId = !isTopLevelArray
        ? (req.body.deviceId || req.body.DeviceId || req.body.device_id || null)
        : (req.query.deviceId || null);
      const brand = !isTopLevelArray ? (req.body.brand || req.body.Brand || null) : null;
      const model = !isTopLevelArray ? (req.body.model || req.body.Model || null) : null;
      const replace = !isTopLevelArray && (req.body.replace === true || req.body.replace === 'true');

      if (batchItems !== undefined) {
        if (!Array.isArray(batchItems) || batchItems.length === 0) {
          return res.status(400).json({
            success: false,
            error: 'contacts array must be a non-empty array of contact objects.'
          });
        }
        if (batchItems.length > MAX_BATCH_CONTACTS) {
          return res.status(400).json({
            success: false,
            error: `Batch limit exceeded: maximum ${MAX_BATCH_CONTACTS} contacts per request (received ${batchItems.length}).`
          });
        }

        for (let i = 0; i < batchItems.length; i += 1) {
          const item = batchItems[i];
          if (!item || typeof item !== 'object') {
            return res.status(400).json({
              success: false,
              error: `Invalid contact entry at index ${i}.`
            });
          }
          const name = item.name ?? item.displayName ?? item.display_name ?? item.fullName ?? item.full_name;
          const phone = item.phoneNumber ?? item.phone_number ?? item.phone ?? item.number ?? item.mobile;
          if ((!name || !String(name).trim()) && (!phone || !String(phone).trim())) {
            return res.status(400).json({
              success: false,
              error: `Contact at index ${i} must include either "name" or "phoneNumber".`
            });
          }
        }

        const { contacts: processed, createdCount, duplicateCount } = Contact.createBatch({
          userId: req.user.id,
          apiKeyId: req.apiKey ? req.apiKey.id : null,
          deviceId,
          brand,
          model,
          items: batchItems,
          replace
        });

        const formatted = processed.map(formatContact);
        const statusCode = createdCount > 0 ? 201 : 200;
        return res.status(statusCode).json({
          success: true,
          message: duplicateCount > 0
            ? `${createdCount} new contact${createdCount === 1 ? '' : 's'} recorded, ${duplicateCount} duplicate${duplicateCount === 1 ? '' : 's'} deduplicated.`
            : `${createdCount} contact${createdCount === 1 ? '' : 's'} recorded successfully.`,
          count: formatted.length,
          createdCount,
          duplicateCount,
          skippedCount: duplicateCount,
          data: formatted,
          contacts: formatted
        });
      }

      // Single contact ingestion
      const name = req.body.name ?? req.body.displayName ?? req.body.display_name ?? req.body.fullName ?? req.body.full_name;
      const phoneNumber = req.body.phoneNumber ?? req.body.phone_number ?? req.body.phone ?? req.body.number ?? req.body.mobile;

      if ((!name || !String(name).trim()) && (!phoneNumber || !String(phoneNumber).trim())) {
        return res.status(400).json({
          success: false,
          error: 'Contact "name" or "phoneNumber" is required. For bulk upload, send a "contacts" array.'
        });
      }

      const { contact, duplicate } = Contact.createOrDeduplicate({
        userId: req.user.id,
        apiKeyId: req.apiKey ? req.apiKey.id : null,
        deviceId,
        brand,
        model,
        name,
        phoneNumber,
        email: req.body.email || null,
        company: req.body.company || req.body.organization || null,
        notes: req.body.notes || null,
        externalId: req.body.externalId ?? req.body.external_id ?? req.body.contactId ?? req.body.contact_id ?? null
      });

      return res.status(duplicate ? 200 : 201).json({
        success: true,
        duplicate,
        skipped: duplicate,
        message: duplicate
          ? 'Duplicate contact detected; existing contact preserved/updated.'
          : 'Contact recorded successfully.',
        data: formatContact(contact)
      });
    } catch (err) {
      console.error('Error recording contact(s):', err);
      return res.status(400).json({
        success: false,
        error: err.message || 'Failed to record contact(s).'
      });
    }
  }

  // GET /api/v1/contacts
  static list(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
      const deviceId = req.query.deviceId || null;
      const search = req.query.search || null;

      const items = Contact.findByUserId(req.user.id, {
        deviceId,
        search,
        limit,
        page
      });

      const total = Contact.countByUserId(req.user.id, {
        deviceId,
        search
      });

      const formatted = items.map(formatContact);
      return res.json({
        success: true,
        data: formatted,
        contacts: formatted,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1
        }
      });
    } catch (err) {
      console.error('Error fetching contacts:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve contacts: ' + err.message
      });
    }
  }

  // DELETE /api/v1/contacts/:id (and /api/v1/admin/contacts/:id)
  static delete(req, res) {
    try {
      const { id } = req.params;
      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      const deleted = Contact.delete(id, isAdmin ? null : req.user.id);

      if (!deleted) {
        return res.status(404).json({
          success: false,
          error: 'Contact not found or access denied.'
        });
      }

      return res.json({
        success: true,
        message: 'Contact deleted successfully.'
      });
    } catch (err) {
      console.error('Error deleting contact:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to delete contact: ' + err.message
      });
    }
  }

  // GET /api/v1/admin/contacts (Super Admin only)
  static adminList(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
      const userId = req.query.userId || null;
      const deviceId = req.query.deviceId || null;
      const search = req.query.search || null;

      const items = Contact.findAllAdmin({
        userId,
        deviceId,
        search,
        limit,
        page
      });

      const total = Contact.countAllAdmin({
        userId,
        deviceId,
        search
      });

      const formatted = items.map(formatContact);
      return res.json({
        success: true,
        data: formatted,
        contacts: formatted,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1
        }
      });
    } catch (err) {
      console.error('Error in admin contacts list:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch admin contacts: ' + err.message
      });
    }
  }

  // DELETE /api/v1/admin/contacts (Super Admin bulk delete)
  static adminDeleteMany(req, res) {
    try {
      const userId = (req.query.userId || req.body?.userId || '').trim() || null;
      const deviceId = (req.query.deviceId || req.body?.deviceId || '').trim() || null;
      const search = (req.query.search || req.body?.search || '').trim() || null;

      const deletedCount = Contact.deleteManyAdmin({ userId, deviceId, search });
      return res.json({
        success: true,
        message: `Purged ${deletedCount} contact${deletedCount === 1 ? '' : 's'} permanently.`,
        deletedCount
      });
    } catch (err) {
      console.error('Error bulk deleting admin contacts:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to bulk delete contacts: ' + err.message
      });
    }
  }
}

module.exports = ContactController;
