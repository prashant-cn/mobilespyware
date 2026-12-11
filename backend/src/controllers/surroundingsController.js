const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const Surroundings = require('../models/Surroundings');
const { formatCommonMeta } = require('../utils/telemetryHelper');
const { formatBytes } = require('../views/screenshotView');
const {
  getSurroundingsTargetDir,
  getSurroundingsFilePath,
  unlinkSurroundingsFile
} = require('../utils/fileHelper');

function getBaseUrl(req) {
  const forwardedProto = req.headers['x-forwarded-proto'];
  const protocol = forwardedProto ? String(forwardedProto).split(',')[0].trim() : (req.protocol || 'http');
  const host = req.get('host') || 'localhost:5000';
  return `${protocol}://${host}`;
}

function formatClip(row, baseUrl = '') {
  if (!row) return null;
  const audioPath = `/api/v1/surroundings/clips/${row.clip_id}/audio`;
  return {
    id: row.id,
    clipId: row.clip_id,
    requestId: row.request_id,
    filename: row.filename,
    originalName: row.original_name || row.filename,
    mimeType: row.mime_type || 'audio/mp4',
    sizeBytes: row.size_bytes || 0,
    sizeFormatted: formatBytes(row.size_bytes || 0),
    durationMs: row.duration_ms || 0,
    sampleRate: row.sample_rate || 44100,
    timestamp: row.event_timestamp || null,
    url: baseUrl ? `${baseUrl}${audioPath}` : audioPath,
    audioPath,
    ...formatCommonMeta(row)
  };
}

class SurroundingsController {
  // 1. GET /api/v1/surroundings/status?deviceId=<deviceId> (X-API-Key or Bearer)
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
      const pending = Surroundings.getPendingRequest(targetUserId, deviceId);

      if (!pending) {
        return res.status(200).json({ recording: false });
      }

      return res.status(200).json({
        recording: true,
        durationSec: pending.duration_sec || 15,
        requestId: pending.request_id
      });
    } catch (err) {
      console.error('[SurroundingsController.getStatus] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve surroundings status: ' + err.message
      });
    }
  }

  // Dashboard / Admin: Trigger or cancel recording command
  // POST /api/v1/surroundings/command (and /api/v1/admin/surroundings/command)
  static sendCommand(req, res) {
    try {
      const deviceId = (req.body.deviceId || req.query.deviceId || '').trim();
      if (!deviceId) {
        return res.status(400).json({
          success: false,
          error: '"deviceId" is required.'
        });
      }

      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      const targetUserId = isAdmin && req.body.userId ? String(req.body.userId).trim() : req.user.id;

      if (req.body.cancel === true || req.body.recording === false) {
        Surroundings.cancelRecording({ userId: targetUserId, deviceId });
        return res.status(200).json({
          success: true,
          recording: false
        });
      }

      const reqRecord = Surroundings.triggerRecording({
        userId: targetUserId,
        deviceId,
        durationSec: req.body.durationSec ?? 15
      });

      return res.status(200).json({
        success: true,
        recording: true,
        durationSec: reqRecord.duration_sec,
        requestId: reqRecord.request_id
      });
    } catch (err) {
      console.error('[SurroundingsController.sendCommand] Error:', err);
      return res.status(400).json({
        success: false,
        error: err.message || 'Failed to update surroundings command.'
      });
    }
  }

  // 2. POST /api/v1/surroundings/upload (multipart/form-data)
  static uploadClip(req, res) {
    try {
      if (!req.file || !req.file.buffer || req.file.buffer.length === 0) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: 'Valid audio file field "file" is required.'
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

      // Check 409 if this requestId was already uploaded
      const existingReq = Surroundings.findRequestByRequestId(requestId);
      const existingClip = Surroundings.findClipByRequestId(requestId);
      if (existingClip || (existingReq && existingReq.status === 'uploaded')) {
        return res.status(409).json({
          ok: false,
          success: false,
          error: `requestId "${requestId}" has already been uploaded.`
        });
      }

      // Validate requestId against active pending flag for this user + deviceId
      const pending = Surroundings.getPendingRequest(req.user.id, deviceId);
      if (!pending || pending.request_id !== requestId) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: 'Invalid or mismatched requestId for this device.'
        });
      }

      // Derive deterministic clipId paired nicely with requestId or random hex
      const reqParts = requestId.split('_');
      const suffix = reqParts.length >= 3 ? reqParts.slice(2).join('_') : crypto.randomBytes(3).toString('hex');
      const clipId = `clip_${suffix}`;
      const ext = path.extname(req.file.originalname || '').toLowerCase() || '.m4a';
      const filename = `${clipId}${ext}`;

      const targetDir = getSurroundingsTargetDir(req.user.id, deviceId);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }
      const targetPath = path.join(targetDir, filename);
      fs.writeFileSync(targetPath, req.file.buffer);

      const savedClip = Surroundings.createClip({
        userId: req.user.id,
        apiKeyId: req.apiKey ? req.apiKey.id : null,
        deviceId,
        requestId,
        clipId,
        brand: req.body.brand || null,
        model: req.body.model || null,
        filename,
        originalName: req.file.originalname || filename,
        mimeType: req.file.mimetype && req.file.mimetype !== 'application/octet-stream'
          ? req.file.mimetype
          : 'audio/mp4',
        sizeBytes: req.file.size || req.file.buffer.length,
        durationMs: req.body.durationMs ?? (pending.duration_sec * 1000),
        sampleRate: req.body.sampleRate ?? 44100,
        timestamp: req.body.timestamp ?? Date.now()
      });

      const formatted = formatClip(savedClip, getBaseUrl(req));
      return res.status(200).json({
        ok: true,
        success: true,
        clipId: formatted.clipId,
        url: formatted.url,
        data: formatted
      });
    } catch (err) {
      console.error('[SurroundingsController.uploadClip] Error:', err);
      return res.status(500).json({
        ok: false,
        success: false,
        error: 'Failed to store surroundings audio clip: ' + err.message
      });
    }
  }

  // Dashboard: GET /api/v1/surroundings/clips
  static listClips(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
      const { rows, total } = Surroundings.queryClips({
        userId: req.user.id,
        query: req.query,
        limit,
        page,
        includeUser: false
      });

      const baseUrl = getBaseUrl(req);
      const formatted = rows.map((r) => formatClip(r, baseUrl));
      return res.json({
        success: true,
        data: formatted,
        clips: formatted,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
      });
    } catch (err) {
      console.error('[SurroundingsController.listClips] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve surroundings clips: ' + err.message
      });
    }
  }

  // Auth-protected audio streaming: GET /api/v1/surroundings/clips/:id/audio
  static streamAudio(req, res) {
    try {
      const clip = Surroundings.findClipByIdentifier(req.params.id);
      if (!clip) {
        return res.status(404).send('Audio clip not found');
      }

      const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'super_admin');
      const isOwner = req.user && req.user.id === clip.user_id;
      if (!isAdmin && !isOwner) {
        return res.status(403).send('Forbidden: Access denied to this audio clip');
      }

      const filePath = getSurroundingsFilePath(clip);
      if (!filePath || !fs.existsSync(filePath)) {
        return res.status(404).send('Audio file not found on storage');
      }

      res.setHeader('Content-Type', clip.mime_type || 'audio/mp4');
      res.setHeader('Cache-Control', 'private, max-age=86400');
      res.setHeader('Accept-Ranges', 'bytes');
      return res.sendFile(filePath);
    } catch (err) {
      return res.status(500).send('Error streaming audio: ' + err.message);
    }
  }

  // Delete single clip
  static deleteClip(req, res) {
    try {
      const clip = Surroundings.findClipByIdentifier(req.params.id);
      if (!clip) {
        return res.status(404).json({ success: false, error: 'Clip not found.' });
      }
      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      if (!isAdmin && clip.user_id !== req.user.id) {
        return res.status(403).json({ success: false, error: 'Access denied.' });
      }

      unlinkSurroundingsFile(clip);
      Surroundings.deleteClip(clip.id, isAdmin ? null : req.user.id);
      return res.json({ success: true, message: 'Audio clip deleted successfully.' });
    } catch (err) {
      console.error('[SurroundingsController.deleteClip] Error:', err);
      return res.status(500).json({ success: false, error: 'Failed to delete clip: ' + err.message });
    }
  }

  // Super Admin list & bulk purge
  static adminListClips(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
      const { rows, total } = Surroundings.queryClips({
        userId: req.query.userId || null,
        query: req.query,
        limit,
        page,
        includeUser: true
      });

      const baseUrl = getBaseUrl(req);
      const formatted = rows.map((r) => formatClip(r, baseUrl));
      return res.json({
        success: true,
        data: formatted,
        clips: formatted,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
      });
    } catch (err) {
      console.error('[SurroundingsController.adminListClips] Error:', err);
      return res.status(500).json({ success: false, error: 'Failed to retrieve admin clips: ' + err.message });
    }
  }

  static adminDeleteManyClips(req, res) {
    try {
      const query = { ...req.body, ...req.query };
      const toDelete = Surroundings.findClipsForAdminDelete(query);
      for (const c of toDelete) {
        unlinkSurroundingsFile(c);
      }
      const deletedCount = Surroundings.deleteManyClipsAdmin(query);
      return res.json({
        success: true,
        message: `Purged ${deletedCount} surroundings audio clip(s) permanently.`,
        deletedCount
      });
    } catch (err) {
      console.error('[SurroundingsController.adminDeleteManyClips] Error:', err);
      return res.status(500).json({ success: false, error: 'Failed to bulk delete clips: ' + err.message });
    }
  }
}

module.exports = SurroundingsController;
