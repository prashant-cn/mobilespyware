const CallLog = require('../models/CallLog');
const { formatCallLog } = require('../views/callLogView');

const MAX_BATCH_CALL_LOGS = 2000;

class CallLogController {
  // POST /api/v1/call-logs (and /api/v1/call-logs/sync)
  static ingest(req, res) {
    try {
      const isTopLevelArray = Array.isArray(req.body);
      const batchItems = isTopLevelArray
        ? req.body
        : (req.body.callLogs ?? req.body.call_logs ?? req.body.logs ?? req.body.items);

      const deviceId = !isTopLevelArray
        ? (req.body.deviceId || req.body.DeviceId || req.body.device_id || null)
        : (req.query.deviceId || null);
      const brand = !isTopLevelArray ? (req.body.brand || req.body.Brand || null) : null;
      const model = !isTopLevelArray ? (req.body.model || req.body.Model || null) : null;
      const collectedAt = !isTopLevelArray ? (req.body.collectedAt ?? req.body.collected_at ?? null) : null;

      if (batchItems !== undefined) {
        if (!Array.isArray(batchItems)) {
          return res.status(400).json({
            success: false,
            error: 'callLogs must be an array of call log objects.'
          });
        }
        if (batchItems.length > MAX_BATCH_CALL_LOGS) {
          return res.status(400).json({
            success: false,
            error: `Batch limit exceeded: maximum ${MAX_BATCH_CALL_LOGS} call logs per request (received ${batchItems.length}).`
          });
        }

        for (let i = 0; i < batchItems.length; i += 1) {
          const item = batchItems[i];
          if (!item || typeof item !== 'object') {
            return res.status(400).json({
              success: false,
              error: `Invalid call log entry at index ${i}.`
            });
          }
          const phone = item.phoneNumber ?? item.phone_number ?? item.number ?? item.phone;
          if (!phone || !String(phone).trim()) {
            return res.status(400).json({
              success: false,
              error: `Call log at index ${i} must include "phoneNumber".`
            });
          }
        }

        const { logs, createdCount, duplicateCount, collectedAt: finalCollectedAt } = CallLog.ingestBatch({
          userId: req.user.id,
          apiKeyId: req.apiKey ? req.apiKey.id : null,
          deviceId,
          brand,
          model,
          collectedAt,
          items: batchItems
        });

        const formatted = logs.map(formatCallLog);
        const statusCode = createdCount > 0 ? 201 : 200;
        return res.status(statusCode).json({
          success: true,
          message: createdCount === 0 && duplicateCount > 0
            ? `All ${duplicateCount} call log(s) already synced (duplicates skipped).`
            : `${createdCount} call log${createdCount === 1 ? '' : 's'} recorded${duplicateCount > 0 ? `, ${duplicateCount} duplicate(s) skipped` : ''}.`,
          count: formatted.length,
          createdCount,
          duplicateCount,
          collectedAt: finalCollectedAt,
          data: formatted,
          callLogs: formatted
        });
      }

      // Single call log ingestion
      const phoneNumber = req.body.phoneNumber ?? req.body.phone_number ?? req.body.number ?? req.body.phone;
      if (!phoneNumber || !String(phoneNumber).trim()) {
        return res.status(400).json({
          success: false,
          error: '"phoneNumber" is required. For bulk upload, send a "callLogs" array.'
        });
      }

      const { log, duplicate } = CallLog.ingestOne({
        userId: req.user.id,
        apiKeyId: req.apiKey ? req.apiKey.id : null,
        deviceId,
        brand,
        model,
        phoneNumber,
        contactName: req.body.contactName ?? req.body.contact_name ?? req.body.name ?? req.body.callerName ?? null,
        callType: req.body.callType ?? req.body.call_type ?? req.body.type ?? 'incoming',
        durationSeconds: req.body.durationSeconds ?? req.body.duration_seconds ?? req.body.duration ?? 0,
        timestamp: req.body.timestamp ?? req.body.eventTimestamp ?? req.body.event_timestamp ?? null,
        calledAt: req.body.calledAt ?? req.body.called_at ?? null,
        date: req.body.date ?? req.body.eventDate ?? req.body.event_date ?? null,
        collectedAt,
        simSlot: req.body.simSlot ?? req.body.sim_slot ?? null
      });

      return res.status(duplicate ? 200 : 201).json({
        success: true,
        duplicate,
        message: duplicate ? 'Call log already exists (duplicate skipped).' : 'Call log recorded successfully.',
        data: formatCallLog(log)
      });
    } catch (err) {
      console.error('Error recording call log(s):', err);
      return res.status(400).json({
        success: false,
        error: err.message || 'Failed to record call log(s).'
      });
    }
  }

  // GET /api/v1/call-logs
  static list(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
      const deviceId = req.query.deviceId || null;
      const callType = req.query.callType || null;
      const search = req.query.search || null;

      const items = CallLog.findByUserId(req.user.id, {
        deviceId,
        callType,
        search,
        limit,
        page
      });

      const total = CallLog.countByUserId(req.user.id, {
        deviceId,
        callType,
        search
      });

      const formatted = items.map(formatCallLog);
      return res.json({
        success: true,
        data: formatted,
        callLogs: formatted,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1
        }
      });
    } catch (err) {
      console.error('Error fetching call logs:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve call logs: ' + err.message
      });
    }
  }

  // DELETE /api/v1/call-logs/:id (and /api/v1/admin/call-logs/:id)
  static delete(req, res) {
    try {
      const { id } = req.params;
      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      const deleted = CallLog.delete(id, isAdmin ? null : req.user.id);

      if (!deleted) {
        return res.status(404).json({
          success: false,
          error: 'Call log not found or access denied.'
        });
      }

      return res.json({
        success: true,
        message: 'Call log deleted successfully.'
      });
    } catch (err) {
      console.error('Error deleting call log:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to delete call log: ' + err.message
      });
    }
  }

  // GET /api/v1/admin/call-logs (Super Admin only)
  static adminList(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
      const userId = req.query.userId || null;
      const deviceId = req.query.deviceId || null;
      const callType = req.query.callType || null;
      const search = req.query.search || null;

      const items = CallLog.findAllAdmin({
        userId,
        deviceId,
        callType,
        search,
        limit,
        page
      });

      const total = CallLog.countAllAdmin({
        userId,
        deviceId,
        callType,
        search
      });

      const formatted = items.map(formatCallLog);
      return res.json({
        success: true,
        data: formatted,
        callLogs: formatted,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1
        }
      });
    } catch (err) {
      console.error('Error in admin call logs list:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch admin call logs: ' + err.message
      });
    }
  }

  // DELETE /api/v1/admin/call-logs (Super Admin bulk delete)
  static adminDeleteMany(req, res) {
    try {
      const userId = (req.query.userId || req.body?.userId || '').trim() || null;
      const deviceId = (req.query.deviceId || req.body?.deviceId || '').trim() || null;
      const callType = (req.query.callType || req.body?.callType || '').trim() || null;
      const search = (req.query.search || req.body?.search || '').trim() || null;

      const deletedCount = CallLog.deleteManyAdmin({ userId, deviceId, callType, search });
      return res.json({
        success: true,
        message: `Purged ${deletedCount} call log${deletedCount === 1 ? '' : 's'} permanently.`,
        deletedCount
      });
    } catch (err) {
      console.error('Error bulk deleting admin call logs:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to bulk delete call logs: ' + err.message
      });
    }
  }
}

module.exports = CallLogController;
