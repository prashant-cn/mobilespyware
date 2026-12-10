const { TelemetryStore, TELEMETRY_RESOURCES } = require('../models/TelemetryStore');

const MAX_BATCH_SIZE = 5000;

function extractBatchItems(body, batchKeys) {
  if (Array.isArray(body)) return body;
  for (const key of batchKeys) {
    if (body && body[key] !== undefined) {
      return body[key];
    }
  }
  return undefined;
}

function createTelemetryController(resourceKey) {
  const def = TELEMETRY_RESOURCES[resourceKey];
  if (!def) throw new Error(`Unknown telemetry resource "${resourceKey}"`);

  return {
    ingest(req, res) {
      try {
        const isTopLevelArray = Array.isArray(req.body);
        const batchItems = extractBatchItems(req.body, def.batchKeys);

        const deviceId = !isTopLevelArray
          ? (req.body.deviceId || req.body.DeviceId || req.body.device_id || null)
          : (req.query.deviceId || null);
        const brand = !isTopLevelArray ? (req.body.brand || req.body.Brand || null) : null;
        const model = !isTopLevelArray ? (req.body.model || req.body.Model || null) : null;
        const collectedAt = !isTopLevelArray
          ? (req.body.collectedAt ?? req.body.collected_at ?? req.body.timestamp ?? null)
          : null;

        if (batchItems !== undefined) {
          if (!Array.isArray(batchItems) || batchItems.length === 0) {
            return res.status(400).json({
              success: false,
              error: `${def.responseListKey} must be a non-empty array of ${def.label} objects.`
            });
          }
          if (batchItems.length > MAX_BATCH_SIZE) {
            return res.status(400).json({
              success: false,
              error: `Batch limit exceeded: maximum ${MAX_BATCH_SIZE} ${def.pluralLabel} per request (received ${batchItems.length}).`
            });
          }

          for (let i = 0; i < batchItems.length; i += 1) {
            if (!batchItems[i] || typeof batchItems[i] !== 'object') {
              return res.status(400).json({
                success: false,
                error: `Invalid ${def.label} entry at index ${i}.`
              });
            }
          }

          const { records, createdCount, duplicateCount, collectedAt: finalCollectedAt } = TelemetryStore.ingestBatch(
            resourceKey,
            {
              userId: req.user.id,
              apiKeyId: req.apiKey ? req.apiKey.id : null,
              deviceId,
              brand,
              model,
              collectedAt,
              items: batchItems,
              body: req.body
            }
          );

          const formatted = records.map((r) => def.formatRow(r));
          const statusCode = createdCount > 0 ? 201 : 200;
          return res.status(statusCode).json({
            success: true,
            message: duplicateCount > 0
              ? `${createdCount} new ${createdCount === 1 ? def.label : def.pluralLabel} recorded, ${duplicateCount} duplicate${duplicateCount === 1 ? '' : 's'} deduplicated.`
              : `${createdCount} ${createdCount === 1 ? def.label : def.pluralLabel} recorded successfully.`,
            count: formatted.length,
            createdCount,
            duplicateCount,
            skippedCount: duplicateCount,
            collectedAt: finalCollectedAt,
            data: formatted,
            [def.responseListKey]: formatted
          });
        }

        // Single object ingestion (e.g. Location POST body, or single item fallback)
        if (!req.body || typeof req.body !== 'object' || Object.keys(req.body).length === 0) {
          return res.status(400).json({
            success: false,
            error: `Request body must contain ${def.label} fields or a "${def.responseListKey}" array.`
          });
        }

        const { record, duplicate } = TelemetryStore.insertOrDeduplicate(resourceKey, {
          userId: req.user.id,
          apiKeyId: req.apiKey ? req.apiKey.id : null,
          deviceId,
          brand,
          model,
          collectedAt,
          rawItem: req.body,
          body: req.body
        });

        const formatted = def.formatRow(record);
        return res.status(duplicate ? 200 : 201).json({
          success: true,
          duplicate,
          skipped: duplicate,
          message: duplicate
            ? `Duplicate ${def.label} detected; existing record preserved.`
            : `${def.label.charAt(0).toUpperCase() + def.label.slice(1)} recorded successfully.`,
          data: formatted
        });
      } catch (err) {
        console.error(`Error ingesting ${resourceKey}:`, err);
        return res.status(400).json({
          success: false,
          error: err.message || `Failed to ingest ${def.pluralLabel}.`
        });
      }
    },

    list(req, res) {
      try {
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(500, Math.max(1, Number.parseInt(req.query.limit, 10) || 100));
        const { rows, total } = TelemetryStore.query(resourceKey, {
          userId: req.user.id,
          query: req.query,
          limit,
          page,
          includeUser: false
        });

        const formatted = rows.map((r) => def.formatRow(r));
        return res.json({
          success: true,
          data: formatted,
          [def.responseListKey]: formatted,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit) || 1
          }
        });
      } catch (err) {
        console.error(`Error fetching ${resourceKey}:`, err);
        return res.status(500).json({
          success: false,
          error: `Failed to retrieve ${def.pluralLabel}: ` + err.message
        });
      }
    },

    delete(req, res) {
      try {
        const { id } = req.params;
        const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
        const deleted = TelemetryStore.delete(resourceKey, id, isAdmin ? null : req.user.id);
        if (!deleted) {
          return res.status(404).json({
            success: false,
            error: `${def.label} not found or access denied.`
          });
        }
        return res.json({
          success: true,
          message: `${def.label} deleted successfully.`
        });
      } catch (err) {
        console.error(`Error deleting ${resourceKey}:`, err);
        return res.status(500).json({
          success: false,
          error: `Failed to delete ${def.label}: ` + err.message
        });
      }
    },

    adminList(req, res) {
      try {
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(500, Math.max(1, Number.parseInt(req.query.limit, 10) || 100));
        const { rows, total } = TelemetryStore.query(resourceKey, {
          userId: req.query.userId || null,
          query: req.query,
          limit,
          page,
          includeUser: true
        });

        const formatted = rows.map((r) => def.formatRow(r));
        return res.json({
          success: true,
          data: formatted,
          [def.responseListKey]: formatted,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit) || 1
          }
        });
      } catch (err) {
        console.error(`Error in admin ${resourceKey} list:`, err);
        return res.status(500).json({
          success: false,
          error: `Failed to fetch admin ${def.pluralLabel}: ` + err.message
        });
      }
    },

    adminDeleteMany(req, res) {
      try {
        const query = { ...req.body, ...req.query };
        const deletedCount = TelemetryStore.deleteManyAdmin(resourceKey, query);
        return res.json({
          success: true,
          message: `Purged ${deletedCount} ${deletedCount === 1 ? def.label : def.pluralLabel} permanently.`,
          deletedCount
        });
      } catch (err) {
        console.error(`Error bulk deleting admin ${resourceKey}:`, err);
        return res.status(500).json({
          success: false,
          error: `Failed to bulk delete ${def.pluralLabel}: ` + err.message
        });
      }
    }
  };
}

module.exports = { createTelemetryController };
