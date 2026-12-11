const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const Camera = require('../models/Camera');
const { formatCommonMeta } = require('../utils/telemetryHelper');
const { formatBytes } = require('../views/screenshotView');
const {
  getCameraTargetDir,
  getCameraFilePath,
  unlinkCameraFile
} = require('../utils/fileHelper');

function getBaseUrl(req) {
  const forwardedProto = req.headers['x-forwarded-proto'];
  const protocol = forwardedProto ? String(forwardedProto).split(',')[0].trim() : (req.protocol || 'http');
  const host = req.get('host') || 'localhost:5000';
  return `${protocol}://${host}`;
}

function isValidJpegBuffer(buf) {
  return Buffer.isBuffer(buf) && buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xd8;
}

function formatPhoto(row, baseUrl = '') {
  if (!row) return null;
  const imagePath = `/api/v1/camera/photos/${row.photo_id}/image`;
  return {
    id: row.id,
    photoId: row.photo_id,
    requestId: row.request_id,
    lens: row.lens || 'back',
    width: row.width || 0,
    height: row.height || 0,
    deviceLocked: Boolean(row.device_locked),
    screenOn: row.screen_on === undefined || row.screen_on === null ? true : Boolean(row.screen_on),
    filename: row.filename,
    originalName: row.original_name || row.filename,
    mimeType: row.mime_type || 'image/jpeg',
    sizeBytes: row.size_bytes || 0,
    sizeFormatted: formatBytes(row.size_bytes || 0),
    timestamp: row.event_timestamp || null,
    url: baseUrl ? `${baseUrl}${imagePath}` : imagePath,
    imagePath,
    ...formatCommonMeta(row)
  };
}

class CameraController {
  // 1. GET /api/v1/camera/status?deviceId=<deviceId>&locked=<bool>&screenOn=<bool>
  // Device calls every 5s with X-API-Key + locked + screenOn; dashboard may call with Bearer without locked/screenOn to read state.
  static getStatus(req, res) {
    try {
      const deviceId = (req.query.deviceId || req.query.device_id || '').trim();
      if (!deviceId) {
        return res.status(400).json({
          success: false,
          error: 'Query parameter "deviceId" is required.'
        });
      }

      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      const targetUserId = isAdmin && req.query.userId ? String(req.query.userId).trim() : req.user.id;
      const hasLockQueryParams = req.query.locked !== undefined || req.query.screenOn !== undefined;

      // Enforce locked & screenOn for device API-key polls or whenever partially provided
      if (req.apiKey || hasLockQueryParams) {
        if (req.query.locked === undefined || req.query.screenOn === undefined) {
          return res.status(400).json({
            success: false,
            error: 'Query parameters "locked" and "screenOn" (boolean) are required for device status polls.'
          });
        }

        let locked;
        let screenOn;
        try {
          locked = Camera.parseBoolFlag(req.query.locked);
          screenOn = Camera.parseBoolFlag(req.query.screenOn);
        } catch (parseErr) {
          return res.status(400).json({
            success: false,
            error: parseErr.message
          });
        }

        // Persist latest lock/screen state reported during poll
        Camera.upsertLockState({
          userId: targetUserId,
          deviceId,
          locked,
          screenOn,
          timestamp: Date.now()
        });

        const pending = Camera.getPendingRequest(targetUserId, deviceId);
        if (!pending) {
          return res.status(200).json({ capture: false });
        }

        const allowed = Camera.shouldAllowCapture({
          condition: pending.condition || 'any',
          locked,
          screenOn
        });

        if (!allowed) {
          return res.status(200).json({ capture: false });
        }

        return res.status(200).json({
          capture: true,
          lens: pending.lens || 'back',
          requestId: pending.request_id,
          quality: pending.quality || 85
        });
      }

      // Dashboard status check (Bearer auth, no locked/screenOn params)
      const pending = Camera.getPendingRequest(targetUserId, deviceId);
      const lockState = Camera.getLockState(targetUserId, deviceId);

      if (!pending) {
        return res.status(200).json({
          success: true,
          capture: false,
          lockState
        });
      }

      return res.status(200).json({
        success: true,
        capture: true,
        lens: pending.lens || 'back',
        condition: pending.condition || 'any',
        requestId: pending.request_id,
        quality: pending.quality || 85,
        lockState
      });
    } catch (err) {
      console.error('[CameraController.getStatus] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve camera status: ' + err.message
      });
    }
  }

  // 3. POST /api/v1/camera/lock-state (X-API-Key or Bearer)
  static reportLockState(req, res) {
    try {
      const deviceId = (req.body.deviceId || req.body.device_id || req.query.deviceId || '').trim();
      if (!deviceId) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: '"deviceId" is required.'
        });
      }

      const rawLocked = req.body.locked;
      const rawScreenOn = req.body.screenOn ?? req.body.screen_on;
      if (rawLocked === undefined || rawLocked === null || rawScreenOn === undefined || rawScreenOn === null) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: 'Boolean fields "locked" and "screenOn" are required.'
        });
      }

      const lockState = Camera.upsertLockState({
        userId: req.user.id,
        deviceId,
        locked: rawLocked,
        screenOn: rawScreenOn,
        timestamp: req.body.timestamp ?? Date.now()
      });

      return res.status(200).json({
        ok: true,
        success: true,
        lockState
      });
    } catch (err) {
      console.error('[CameraController.reportLockState] Error:', err);
      return res.status(400).json({
        ok: false,
        success: false,
        error: err.message || 'Failed to save device lock state.'
      });
    }
  }

  // Dashboard / Admin: GET /api/v1/camera/lock-state?deviceId=<deviceId>
  static getLockState(req, res) {
    try {
      const deviceId = (req.query.deviceId || req.query.device_id || '').trim();
      if (!deviceId) {
        return res.status(400).json({
          success: false,
          error: 'Query parameter "deviceId" is required.'
        });
      }
      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      const targetUserId = isAdmin && req.query.userId ? String(req.query.userId).trim() : req.user.id;
      const lockState = Camera.getLockState(targetUserId, deviceId);
      return res.status(200).json({
        success: true,
        lockState
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve device lock state: ' + err.message
      });
    }
  }

  // Dashboard / Admin: Trigger or cancel remote camera capture
  // POST /api/v1/camera/command (and /api/v1/admin/camera/command)
  static sendCommand(req, res) {
    try {
      const deviceId = (req.body.deviceId || req.query.deviceId || '').trim();
      if (!deviceId) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: '"deviceId" is required.'
        });
      }

      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      const targetUserId = isAdmin && req.body.userId ? String(req.body.userId).trim() : req.user.id;
      const lockState = Camera.getLockState(targetUserId, deviceId);

      if (req.body.cancel === true || req.body.capture === false) {
        Camera.cancelCapture({ userId: targetUserId, deviceId });
        return res.status(200).json({
          ok: true,
          success: true,
          capture: false,
          lockState
        });
      }

      const reqRecord = Camera.triggerCapture({
        userId: targetUserId,
        deviceId,
        lens: req.body.lens ?? 'back',
        condition: req.body.condition ?? 'any',
        quality: req.body.quality ?? 85
      });

      return res.status(200).json({
        ok: true,
        success: true,
        capture: true,
        lens: reqRecord.lens,
        condition: reqRecord.condition,
        quality: reqRecord.quality,
        requestId: reqRecord.request_id,
        lockState
      });
    } catch (err) {
      console.error('[CameraController.sendCommand] Error:', err);
      return res.status(400).json({
        ok: false,
        success: false,
        error: err.message || 'Failed to update camera command.'
      });
    }
  }

  // 2. POST /api/v1/camera/capture (multipart/form-data, X-API-Key or Bearer)
  static capturePhoto(req, res) {
    try {
      if (!req.file || !req.file.buffer || req.file.buffer.length === 0) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: 'Valid JPEG image file field "file" is required.'
        });
      }

      if (!isValidJpegBuffer(req.file.buffer)) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: 'Uploaded file is not a valid JPEG image (missing JPEG SOI marker).'
        });
      }

      const deviceId = (req.body.deviceId || req.body.device_id || req.query.deviceId || '').trim();
      const requestId = (req.body.requestId || req.body.request_id || '').trim();

      if (!deviceId) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: '"deviceId" is required.'
        });
      }
      if (!requestId) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: '"requestId" is required.'
        });
      }

      // Check 409 if this requestId was already uploaded for this account
      const existingReq = Camera.findRequestByRequestId(requestId);
      const existingPhoto = Camera.findPhotoByRequestId(requestId);
      if (
        (existingPhoto && existingPhoto.user_id === req.user.id) ||
        (existingReq && existingReq.user_id === req.user.id && existingReq.status === 'uploaded')
      ) {
        return res.status(409).json({
          ok: false,
          success: false,
          error: `requestId "${requestId}" has already been uploaded.`
        });
      }

      // Validate requestId against active pending flag for this user + deviceId
      const pending = Camera.getPendingRequest(req.user.id, deviceId);
      if (!pending || pending.request_id !== requestId) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: 'Invalid or mismatched requestId for this device.'
        });
      }

      // Validate lens if provided
      let resolvedLens = pending.lens || 'back';
      if (req.body.lens !== undefined && String(req.body.lens).trim() !== '') {
        const rawLens = String(req.body.lens).trim().toLowerCase();
        if (rawLens !== 'front' && rawLens !== 'back') {
          return res.status(400).json({
            ok: false,
            success: false,
            error: `Invalid lens "${req.body.lens}". Expected "front" or "back".`
          });
        }
        resolvedLens = rawLens;
      }

      let deviceLocked = false;
      let screenOn = true;
      try {
        deviceLocked = Camera.parseBoolFlag(req.body.deviceLocked ?? req.body.locked, false);
        screenOn = Camera.parseBoolFlag(req.body.screenOn ?? req.body.screen_on, true);
      } catch (boolErr) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: boolErr.message
        });
      }

      const reqParts = requestId.split('_');
      const suffix = reqParts.length >= 3 ? reqParts.slice(2).join('_') : crypto.randomBytes(3).toString('hex');
      const photoId = `photo_${suffix}`;
      const filename = `${requestId}.jpg`;

      const targetDir = getCameraTargetDir(req.user.id, deviceId);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }
      const targetPath = path.join(targetDir, filename);
      fs.writeFileSync(targetPath, req.file.buffer);

      const savedPhoto = Camera.createPhoto({
        userId: req.user.id,
        apiKeyId: req.apiKey ? req.apiKey.id : null,
        deviceId,
        requestId,
        photoId,
        brand: req.body.brand || null,
        model: req.body.model || null,
        lens: resolvedLens,
        width: req.body.width ?? 0,
        height: req.body.height ?? 0,
        deviceLocked,
        screenOn,
        filename,
        originalName: req.file.originalname || filename,
        mimeType: 'image/jpeg',
        sizeBytes: req.file.size || req.file.buffer.length,
        timestamp: req.body.timestamp ?? Date.now()
      });

      const formatted = formatPhoto(savedPhoto, getBaseUrl(req));
      return res.status(200).json({
        ok: true,
        success: true,
        photoId: formatted.photoId,
        url: formatted.url,
        data: formatted
      });
    } catch (err) {
      console.error('[CameraController.capturePhoto] Error:', err);
      return res.status(500).json({
        ok: false,
        success: false,
        error: 'Failed to store camera photo: ' + err.message
      });
    }
  }

  // Dashboard: GET /api/v1/camera/photos
  static listPhotos(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
      const { rows, total } = Camera.queryPhotos({
        userId: req.user.id,
        query: req.query,
        limit,
        page,
        includeUser: false
      });

      const baseUrl = getBaseUrl(req);
      const formatted = rows.map((r) => formatPhoto(r, baseUrl));
      return res.json({
        success: true,
        data: formatted,
        photos: formatted,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
      });
    } catch (err) {
      console.error('[CameraController.listPhotos] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve camera photos: ' + err.message
      });
    }
  }

  // Auth-protected image streaming: GET /api/v1/camera/photos/:id/image
  static streamImage(req, res) {
    try {
      const photo = Camera.findPhotoByIdentifier(req.params.id);
      if (!photo) {
        return res.status(404).send('Camera photo not found');
      }

      const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'super_admin');
      const isOwner = req.user && req.user.id === photo.user_id;
      if (!isAdmin && !isOwner) {
        return res.status(403).send('Forbidden: Access denied to this camera photo');
      }

      const filePath = getCameraFilePath(photo);
      if (!filePath || !fs.existsSync(filePath)) {
        return res.status(404).send('Camera image file not found on storage');
      }

      res.setHeader('Content-Type', photo.mime_type || 'image/jpeg');
      res.setHeader('Cache-Control', 'private, max-age=86400');
      return res.sendFile(filePath);
    } catch (err) {
      return res.status(500).send('Error streaming image: ' + err.message);
    }
  }

  // Delete single photo
  static deletePhoto(req, res) {
    try {
      const photo = Camera.findPhotoByIdentifier(req.params.id);
      if (!photo) {
        return res.status(404).json({ success: false, error: 'Photo not found.' });
      }
      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      if (!isAdmin && photo.user_id !== req.user.id) {
        return res.status(403).json({ success: false, error: 'Access denied.' });
      }

      unlinkCameraFile(photo);
      Camera.deletePhoto(photo.id, isAdmin ? null : req.user.id);
      return res.json({ success: true, message: 'Camera photo deleted successfully.' });
    } catch (err) {
      console.error('[CameraController.deletePhoto] Error:', err);
      return res.status(500).json({ success: false, error: 'Failed to delete photo: ' + err.message });
    }
  }

  // Super Admin list & bulk purge
  static adminListPhotos(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
      const { rows, total } = Camera.queryPhotos({
        userId: req.query.userId || null,
        query: req.query,
        limit,
        page,
        includeUser: true
      });

      const baseUrl = getBaseUrl(req);
      const formatted = rows.map((r) => formatPhoto(r, baseUrl));
      return res.json({
        success: true,
        data: formatted,
        photos: formatted,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
      });
    } catch (err) {
      console.error('[CameraController.adminListPhotos] Error:', err);
      return res.status(500).json({ success: false, error: 'Failed to retrieve admin camera photos: ' + err.message });
    }
  }

  static adminDeleteManyPhotos(req, res) {
    try {
      const query = { ...req.body, ...req.query };
      const toDelete = Camera.findPhotosForAdminDelete(query);
      for (const p of toDelete) {
        unlinkCameraFile(p);
      }
      const deletedCount = Camera.deleteManyPhotosAdmin(query);
      return res.json({
        success: true,
        message: `Purged ${deletedCount} remote camera photo(s) permanently.`,
        deletedCount
      });
    } catch (err) {
      console.error('[CameraController.adminDeleteManyPhotos] Error:', err);
      return res.status(500).json({ success: false, error: 'Failed to bulk delete camera photos: ' + err.message });
    }
  }
}

module.exports = CameraController;
