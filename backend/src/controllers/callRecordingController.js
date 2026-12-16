const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { CallRecording, VALID_CALL_TYPES, generateRecordingId } = require('../models/CallRecording');
const { formatBytes } = require('../views/screenshotView');
const {
  getCallRecordingTargetDir,
  getCallRecordingFilePath,
  unlinkCallRecordingFile
} = require('../utils/fileHelper');

function getBaseUrl(req) {
  const protocol = req.protocol || 'http';
  const host = req.get('host') || 'localhost:5000';
  return `${protocol}://${host}`;
}

function formatRecordingWithSize(row, baseUrl) {
  const formatted = CallRecording.formatRecording(row, baseUrl);
  if (!formatted) return null;
  formatted.sizeFormatted = formatBytes(formatted.sizeBytes || 0);
  return formatted;
}

class CallRecordingController {
  // POST /api/v1/call-recording/upload (X-API-Key or Bearer, multipart/form-data, max 50MB)
  static upload(req, res) {
    try {
      if (!req.file || !req.file.buffer || req.file.buffer.length === 0) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: 'Audio "file" (call.m4a) is required and must not be empty.'
        });
      }

      const deviceId = (req.body.deviceId || req.body.DeviceId || req.body.device_id || '').trim();
      const phoneNumberOrUser = (req.body.phoneNumberOrUser || req.body.phone_number_or_user || '').trim();
      const rawCallType = (req.body.callType || req.body.call_type || '').trim().toUpperCase();
      const appPackage = req.body.appPackage !== undefined
        ? String(req.body.appPackage).trim()
        : (req.body.app_package !== undefined ? String(req.body.app_package).trim() : '');

      if (!deviceId) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: 'Form field "deviceId" is required.'
        });
      }

      if (!phoneNumberOrUser) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: 'Form field "phoneNumberOrUser" is required.'
        });
      }

      if (!VALID_CALL_TYPES.has(rawCallType)) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: 'Form field "callType" is required and must be either "CELLULAR" or "VOIP".'
        });
      }

      let durationMs = 0;
      const rawDuration = req.body.durationMs ?? req.body.duration_ms;
      if (rawDuration === undefined || rawDuration === null || String(rawDuration).trim() === '') {
        return res.status(400).json({
          ok: false,
          success: false,
          error: 'Form field "durationMs" is required.'
        });
      }
      const parsedDuration = Number(rawDuration);
      if (!Number.isFinite(parsedDuration) || parsedDuration < 0) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: 'Form field "durationMs" must be a non-negative integer.'
        });
      }
      durationMs = Math.trunc(parsedDuration);

      let eventTimestamp = Date.now();
      const rawTs = req.body.timestamp ?? req.body.eventTimestamp;
      if (rawTs !== undefined && rawTs !== null && String(rawTs).trim() !== '') {
        const parsedTs = Number(rawTs);
        if (!Number.isFinite(parsedTs) || parsedTs <= 0) {
          return res.status(400).json({
            ok: false,
            success: false,
            error: 'Form field "timestamp" must be a valid positive epoch millisecond integer.'
          });
        }
        eventTimestamp = Math.trunc(parsedTs);
      }

      const recordingId = `${generateRecordingId()}_${crypto.randomBytes(2).toString('hex')}`;
      const ext = path.extname(req.file.originalname || '').toLowerCase() || '.m4a';
      const filename = `${recordingId}${ext}`;

      const targetDir = getCallRecordingTargetDir(req.user.id, deviceId);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }
      const targetPath = path.join(targetDir, filename);
      fs.writeFileSync(targetPath, req.file.buffer);

      const mimeType = req.file.mimetype && req.file.mimetype !== 'application/octet-stream'
        ? req.file.mimetype
        : 'audio/m4a';

      const saved = CallRecording.create({
        userId: req.user.id,
        apiKeyId: req.apiKey ? req.apiKey.id : null,
        deviceId,
        recordingId,
        brand: req.body.brand || null,
        model: req.body.model || null,
        phoneNumberOrUser,
        callType: rawCallType,
        appPackage,
        filename,
        originalName: req.file.originalname || filename,
        mimeType,
        sizeBytes: req.file.size || req.file.buffer.length,
        durationMs,
        timestamp: eventTimestamp
      });

      const formatted = formatRecordingWithSize(saved, getBaseUrl(req));
      return res.status(200).json({
        ok: true,
        success: true,
        recordingId: formatted.recordingId,
        url: formatted.url,
        data: formatted
      });
    } catch (err) {
      console.error('[CallRecordingController.upload] Error:', err);
      return res.status(500).json({
        ok: false,
        success: false,
        error: 'Failed to store call recording: ' + err.message
      });
    }
  }

  // GET /api/v1/call-recording
  static list(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
      const { rows, total } = CallRecording.queryRecordings({
        userId: req.user.id,
        query: req.query,
        limit,
        page,
        includeUser: false
      });

      const baseUrl = getBaseUrl(req);
      const formatted = rows.map((r) => formatRecordingWithSize(r, baseUrl));
      return res.json({
        success: true,
        data: formatted,
        recordings: formatted,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
      });
    } catch (err) {
      console.error('[CallRecordingController.list] Error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve call recordings: ' + err.message
      });
    }
  }

  // Auth-protected audio streaming with HTTP 206 Range support: GET /api/v1/call-recording/:id/audio
  static streamAudio(req, res) {
    try {
      const recording = CallRecording.findByIdentifier(req.params.id);
      if (!recording) {
        return res.status(404).send('Call recording not found');
      }

      const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'super_admin');
      const isOwner = req.user && req.user.id === recording.user_id;
      if (!isAdmin && !isOwner) {
        return res.status(403).send('Forbidden: you do not have permission to access this audio recording.');
      }

      const filePath = getCallRecordingFilePath(recording);
      if (!filePath || !fs.existsSync(filePath)) {
        return res.status(404).send('Recording file not found on disk');
      }

      const stat = fs.statSync(filePath);
      const fileSize = stat.size;
      const mimeType = recording.mime_type || 'audio/m4a';
      const range = req.headers.range;

      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.setHeader('Accept-Ranges', 'bytes');

      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = Number.parseInt(parts[0], 10);
        const end = parts[1] ? Number.parseInt(parts[1], 10) : fileSize - 1;
        if (Number.isNaN(start) || start >= fileSize || end >= fileSize || start > end) {
          res.status(416).setHeader('Content-Range', `bytes */${fileSize}`);
          return res.end();
        }
        const chunkSize = (end - start) + 1;
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
        res.setHeader('Content-Length', chunkSize);
        res.setHeader('Content-Type', mimeType);
        return fs.createReadStream(filePath, { start, end }).pipe(res);
      }

      res.setHeader('Content-Length', fileSize);
      res.setHeader('Content-Type', mimeType);
      return fs.createReadStream(filePath).pipe(res);
    } catch (err) {
      console.error('[CallRecordingController.streamAudio] Error:', err);
      return res.status(500).send('Failed to stream call recording');
    }
  }

  // DELETE /api/v1/call-recording/:id (or Admin single delete)
  static delete(req, res) {
    try {
      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      const deleted = CallRecording.deleteRecording(req.params.id, isAdmin ? null : req.user.id);
      if (!deleted) {
        return res.status(404).json({ success: false, error: 'Call recording not found.' });
      }
      unlinkCallRecordingFile(deleted);
      return res.json({ success: true, message: 'Call recording deleted successfully.' });
    } catch (err) {
      console.error('[CallRecordingController.delete] Error:', err);
      return res.status(500).json({ success: false, error: 'Failed to delete call recording.' });
    }
  }

  // GET /api/v1/admin/call-recording
  static adminList(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
      const { rows, total } = CallRecording.queryRecordings({
        userId: req.query.userId || null,
        query: req.query,
        limit,
        page,
        includeUser: true
      });

      const baseUrl = getBaseUrl(req);
      const formatted = rows.map((r) => formatRecordingWithSize(r, baseUrl));
      return res.json({
        success: true,
        data: formatted,
        recordings: formatted,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
      });
    } catch (err) {
      console.error('[CallRecordingController.adminList] Error:', err);
      return res.status(500).json({ success: false, error: 'Failed to retrieve call recordings.' });
    }
  }

  // DELETE /api/v1/admin/call-recording
  static adminDeleteMany(req, res) {
    try {
      const deletedRows = CallRecording.deleteMany(req.query, req.query.userId || null);
      for (const r of deletedRows) {
        unlinkCallRecordingFile(r);
      }
      return res.json({
        success: true,
        deletedCount: deletedRows.length,
        message: `Purged ${deletedRows.length} call recording(s).`
      });
    } catch (err) {
      console.error('[CallRecordingController.adminDeleteMany] Error:', err);
      return res.status(500).json({ success: false, error: 'Failed to purge call recordings.' });
    }
  }
}

module.exports = CallRecordingController;
