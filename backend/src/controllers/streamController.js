const fs = require('node:fs');
const StreamSession = require('../models/StreamSession');
const { getStreamFramePath } = require('../utils/fileHelper');

function formatSessionResponse(session, deviceId) {
  const isLive = session ? Boolean(session.is_live) : false;
  const resolvedDeviceId = session?.device_id || deviceId || '__unknown__';
  const framePath = session ? getStreamFramePath(session.user_id, resolvedDeviceId) : null;
  const hasFrame = Boolean(framePath && fs.existsSync(framePath));

  return {
    success: true,
    live: isLive,
    isLive,
    deviceId: resolvedDeviceId,
    brand: session?.brand || null,
    model: session?.model || null,
    width: session?.width || 0,
    height: session?.height || 0,
    frameTimestamp: session?.frame_timestamp || null,
    frameCount: session?.frame_count || 0,
    lastFrameAt: session?.last_frame_at || null,
    updatedAt: session?.updated_at || null,
    hasFrame,
    frameUrl: `/api/v1/stream/frame/latest?deviceId=${encodeURIComponent(resolvedDeviceId)}`
  };
}

class StreamController {
  // GET /api/v1/stream/status?deviceId=<deviceId> (X-API-Key or Bearer)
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
      const session = StreamSession.findByUserAndDevice(targetUserId, deviceId);

      return res.json(formatSessionResponse(session, deviceId));
    } catch (err) {
      console.error('[StreamController.getStatus] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve live stream status: ' + err.message
      });
    }
  }

  // POST/PUT /api/v1/stream/status (and /api/v1/admin/stream/status)
  static setStatus(req, res) {
    try {
      const deviceId = (req.body.deviceId || req.query.deviceId || '').trim();
      if (!deviceId) {
        return res.status(400).json({
          success: false,
          error: '"deviceId" is required.'
        });
      }

      const rawLive = req.body.live ?? req.body.isLive;
      if (rawLive === undefined || rawLive === null) {
        return res.status(400).json({
          success: false,
          error: 'Boolean "live" field is required.'
        });
      }

      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      const targetUserId = isAdmin && req.body.userId ? String(req.body.userId).trim() : req.user.id;

      const session = StreamSession.setLiveStatus({
        userId: targetUserId,
        deviceId,
        live: rawLive,
        brand: req.body.brand || null,
        model: req.body.model || null
      });

      return res.json(formatSessionResponse(session, deviceId));
    } catch (err) {
      console.error('[StreamController.setStatus] Error:', err);
      return res.status(400).json({
        success: false,
        error: err.message || 'Failed to update live stream status.'
      });
    }
  }

  // POST /api/v1/stream/frame (X-API-Key or Bearer, multipart/form-data)
  static uploadFrame(req, res) {
    try {
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({
          success: false,
          error: 'Image file field "file" is required.'
        });
      }

      const deviceId = (req.body.deviceId || req.body.device_id || req.query.deviceId || '').trim();
      if (!deviceId) {
        return res.status(400).json({
          success: false,
          error: '"deviceId" is required.'
        });
      }

      const targetPath = getStreamFramePath(req.user.id, deviceId);
      const tmpPath = `${targetPath}.tmp`;
      fs.writeFileSync(tmpPath, req.file.buffer);
      fs.renameSync(tmpPath, targetPath);

      const session = StreamSession.recordFrame({
        userId: req.user.id,
        deviceId,
        brand: req.body.brand || null,
        model: req.body.model || null,
        frameMime: req.file.mimetype || 'image/jpeg',
        width: req.body.width,
        height: req.body.height,
        timestamp: req.body.timestamp
      });

      return res.status(200).json({
        success: true,
        message: 'Live frame received.',
        ...formatSessionResponse(session, deviceId),
        sizeBytes: req.file.size || req.file.buffer.length
      });
    } catch (err) {
      console.error('[StreamController.uploadFrame] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to store live stream frame: ' + err.message
      });
    }
  }

  // GET /api/v1/stream/frame/latest?deviceId=<deviceId> (mediaAuthMiddleware: header OR ?token=)
  static getLatestFrame(req, res) {
    try {
      const deviceId = (req.query.deviceId || '').trim();
      if (!deviceId) {
        return res.status(400).json({
          success: false,
          error: 'Query parameter "deviceId" is required.'
        });
      }

      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      const targetUserId = isAdmin && req.query.userId ? String(req.query.userId).trim() : req.user.id;
      const session = StreamSession.findByUserAndDevice(targetUserId, deviceId);
      const framePath = getStreamFramePath(targetUserId, deviceId);

      if (!fs.existsSync(framePath)) {
        return res.status(404).json({
          success: false,
          error: 'No live stream frame available yet for this device.'
        });
      }

      res.setHeader('Content-Type', session?.frame_mime || 'image/jpeg');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      return res.sendFile(framePath);
    } catch (err) {
      console.error('[StreamController.getLatestFrame] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to serve live frame: ' + err.message
      });
    }
  }
}

module.exports = StreamController;
