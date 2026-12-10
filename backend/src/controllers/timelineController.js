const TimelineEvent = require('../models/TimelineEvent');
const { formatTimelineEvent } = require('../views/timelineView');

const MAX_BATCH_EVENTS = 5000;

class TimelineController {
  // POST /api/v1/timeline (and /api/v1/timeline/sync)
  static ingest(req, res) {
    try {
      const isTopLevelArray = Array.isArray(req.body);
      const batchItems = isTopLevelArray
        ? req.body
        : (req.body.events ?? req.body.timeline ?? req.body.items);

      const deviceId = !isTopLevelArray
        ? (req.body.deviceId || req.body.DeviceId || req.body.device_id || null)
        : (req.query.deviceId || null);
      const brand = !isTopLevelArray ? (req.body.brand || req.body.Brand || null) : null;
      const model = !isTopLevelArray ? (req.body.model || req.body.Model || null) : null;
      const collectedAt = !isTopLevelArray
        ? (req.body.collectedAt ?? req.body.collected_at ?? null)
        : null;

      if (batchItems !== undefined) {
        if (!Array.isArray(batchItems) || batchItems.length === 0) {
          return res.status(400).json({
            success: false,
            error: 'events array must be a non-empty array of activity timeline event objects.'
          });
        }
        if (batchItems.length > MAX_BATCH_EVENTS) {
          return res.status(400).json({
            success: false,
            error: `Batch limit exceeded: maximum ${MAX_BATCH_EVENTS} events per request (received ${batchItems.length}).`
          });
        }

        for (let i = 0; i < batchItems.length; i += 1) {
          const item = batchItems[i];
          if (!item || typeof item !== 'object') {
            return res.status(400).json({
              success: false,
              error: `Invalid timeline event entry at index ${i}.`
            });
          }
          const pkg = item.packageName ?? item.package_name ?? item.pkg ?? item.appName ?? item.app_name;
          if (!pkg || !String(pkg).trim()) {
            return res.status(400).json({
              success: false,
              error: `Timeline event at index ${i} must include "packageName" or "appName".`
            });
          }
          const eventType = item.eventType ?? item.event_type ?? item.type;
          if (!eventType || !String(eventType).trim()) {
            return res.status(400).json({
              success: false,
              error: `Timeline event at index ${i} must include "eventType".`
            });
          }
          const ts = item.timestamp ?? item.eventTimestamp ?? item.event_timestamp ?? item.date ?? item.eventDate;
          if (ts === undefined || ts === null || String(ts).trim() === '') {
            return res.status(400).json({
              success: false,
              error: `Timeline event at index ${i} must include "timestamp" or "date".`
            });
          }
        }

        const {
          events: processed,
          createdCount,
          duplicateCount,
          collectedAt: finalCollectedAt
        } = TimelineEvent.createBatch({
          userId: req.user.id,
          apiKeyId: req.apiKey ? req.apiKey.id : null,
          deviceId,
          brand,
          model,
          collectedAt,
          items: batchItems
        });

        const formatted = processed.map(formatTimelineEvent);
        const statusCode = createdCount > 0 ? 201 : 200;
        return res.status(statusCode).json({
          success: true,
          message: duplicateCount > 0
            ? `${createdCount} new timeline event${createdCount === 1 ? '' : 's'} recorded, ${duplicateCount} duplicate${duplicateCount === 1 ? '' : 's'} skipped.`
            : `${createdCount} timeline event${createdCount === 1 ? '' : 's'} recorded successfully.`,
          count: formatted.length,
          createdCount,
          duplicateCount,
          skippedCount: duplicateCount,
          collectedAt: finalCollectedAt,
          data: formatted,
          events: formatted
        });
      }

      // Single timeline event ingestion
      const packageName = req.body.packageName ?? req.body.package_name ?? req.body.pkg;
      const appName = req.body.appName ?? req.body.app_name ?? req.body.name;
      const eventType = req.body.eventType ?? req.body.event_type ?? req.body.type;
      const timestamp = req.body.timestamp ?? req.body.eventTimestamp ?? req.body.event_timestamp;
      const date = req.body.date ?? req.body.eventDate ?? req.body.event_date;

      if ((!packageName || !String(packageName).trim()) && (!appName || !String(appName).trim())) {
        return res.status(400).json({
          success: false,
          error: '"packageName" (or "appName") is required. For batch upload, send an "events" array.'
        });
      }
      if (!eventType || !String(eventType).trim()) {
        return res.status(400).json({
          success: false,
          error: '"eventType" is required for a timeline event.'
        });
      }

      const { event, duplicate } = TimelineEvent.createOrDeduplicate({
        userId: req.user.id,
        apiKeyId: req.apiKey ? req.apiKey.id : null,
        deviceId,
        brand,
        model,
        packageName,
        appName,
        className: req.body.className ?? req.body.class_name ?? req.body.activity ?? null,
        eventType,
        timestamp,
        date,
        collectedAt
      });

      return res.status(duplicate ? 200 : 201).json({
        success: true,
        duplicate,
        skipped: duplicate,
        message: duplicate
          ? 'Duplicate timeline event detected; existing record preserved.'
          : 'Timeline event recorded successfully.',
        data: formatTimelineEvent(event)
      });
    } catch (err) {
      console.error('Error recording timeline event(s):', err);
      return res.status(400).json({
        success: false,
        error: err.message || 'Failed to record timeline event(s).'
      });
    }
  }

  // GET /api/v1/timeline
  static list(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(500, Math.max(1, Number.parseInt(req.query.limit, 10) || 100));
      const deviceId = req.query.deviceId || null;
      const eventType = req.query.eventType || null;
      const packageName = req.query.packageName || null;
      const search = req.query.search || null;
      const startTime = req.query.startTime ?? req.query.from ?? null;
      const endTime = req.query.endTime ?? req.query.to ?? null;

      const items = TimelineEvent.findByUserId(req.user.id, {
        deviceId,
        eventType,
        packageName,
        search,
        startTime,
        endTime,
        limit,
        page
      });

      const total = TimelineEvent.countByUserId(req.user.id, {
        deviceId,
        eventType,
        packageName,
        search,
        startTime,
        endTime
      });

      const formatted = items.map(formatTimelineEvent);
      return res.json({
        success: true,
        data: formatted,
        events: formatted,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1
        }
      });
    } catch (err) {
      console.error('Error fetching timeline events:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve timeline events: ' + err.message
      });
    }
  }

  // DELETE /api/v1/timeline/:id (and /api/v1/admin/timeline/:id)
  static delete(req, res) {
    try {
      const { id } = req.params;
      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      const deleted = TimelineEvent.delete(id, isAdmin ? null : req.user.id);

      if (!deleted) {
        return res.status(404).json({
          success: false,
          error: 'Timeline event not found or access denied.'
        });
      }

      return res.json({
        success: true,
        message: 'Timeline event deleted successfully.'
      });
    } catch (err) {
      console.error('Error deleting timeline event:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to delete timeline event: ' + err.message
      });
    }
  }

  // GET /api/v1/admin/timeline (Super Admin only)
  static adminList(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(500, Math.max(1, Number.parseInt(req.query.limit, 10) || 100));
      const userId = req.query.userId || null;
      const deviceId = req.query.deviceId || null;
      const eventType = req.query.eventType || null;
      const packageName = req.query.packageName || null;
      const search = req.query.search || null;
      const startTime = req.query.startTime ?? req.query.from ?? null;
      const endTime = req.query.endTime ?? req.query.to ?? null;

      const items = TimelineEvent.findAllAdmin({
        userId,
        deviceId,
        eventType,
        packageName,
        search,
        startTime,
        endTime,
        limit,
        page
      });

      const total = TimelineEvent.countAllAdmin({
        userId,
        deviceId,
        eventType,
        packageName,
        search,
        startTime,
        endTime
      });

      const formatted = items.map(formatTimelineEvent);
      return res.json({
        success: true,
        data: formatted,
        events: formatted,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1
        }
      });
    } catch (err) {
      console.error('Error in admin timeline list:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch admin timeline events: ' + err.message
      });
    }
  }

  // DELETE /api/v1/admin/timeline (Super Admin bulk delete)
  static adminDeleteMany(req, res) {
    try {
      const userId = (req.query.userId || req.body?.userId || '').trim() || null;
      const deviceId = (req.query.deviceId || req.body?.deviceId || '').trim() || null;
      const eventType = (req.query.eventType || req.body?.eventType || '').trim() || null;
      const packageName = (req.query.packageName || req.body?.packageName || '').trim() || null;
      const search = (req.query.search || req.body?.search || '').trim() || null;

      const deletedCount = TimelineEvent.deleteManyAdmin({ userId, deviceId, eventType, packageName, search });
      return res.json({
        success: true,
        message: `Purged ${deletedCount} timeline event${deletedCount === 1 ? '' : 's'} permanently.`,
        deletedCount
      });
    } catch (err) {
      console.error('Error bulk deleting admin timeline events:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to bulk delete timeline events: ' + err.message
      });
    }
  }
}

module.exports = TimelineController;
