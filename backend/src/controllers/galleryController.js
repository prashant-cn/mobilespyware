const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const sizeOf = require('image-size');
const GalleryMedia = require('../models/GalleryMedia');
const { formatGalleryMedia, formatGalleryMediaList } = require('../views/galleryMediaView');
const { detectMediaType, inferMimeFromExtension } = require('../middlewares/galleryUploadMiddleware');
const {
  uploadDir,
  getGalleryTargetDir,
  getGalleryFilePath,
  unlinkGalleryFile
} = require('../utils/fileHelper');

function getBaseUrl(req) {
  const protocol = req.protocol || 'http';
  const host = req.get('host') || 'localhost:5000';
  return `${protocol}://${host}`;
}

function getPhotoDimensions(filePath) {
  try {
    const dimensions = sizeOf(filePath);
    return {
      width: dimensions.width || 0,
      height: dimensions.height || 0
    };
  } catch {
    return { width: 0, height: 0 };
  }
}

function extractUploadedFiles(req) {
  if (req.file) return [req.file];
  if (Array.isArray(req.files)) return req.files;
  if (req.files && typeof req.files === 'object') {
    return [...(req.files.file || []), ...(req.files.files || [])];
  }
  return [];
}

function computeFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

function safeUnlink(filePath) {
  if (filePath && fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {}
  }
}

class GalleryController {
  /**
   * POST /api/v1/gallery/upload (and /photos/upload, /videos/upload)
   * Supports single "file" or multiple "files" via multipart/form-data
   */
  static upload(forcedType = null) {
    return async (req, res) => {
      const files = extractUploadedFiles(req);
      try {
        if (files.length === 0) {
          return res.status(400).json({
            success: false,
            error: 'No media file provided. Send one file as "file" or multiple files as "files" in multipart/form-data.'
          });
        }

        const deviceId = (req.body.deviceId || req.body.DeviceId || req.body.device_id || '').trim() || null;
        const brand = (req.body.brand || req.body.Brand || '').trim() || null;
        const model = (req.body.model || req.body.Model || '').trim() || null;
        const album = (req.body.album || req.body.folder || req.body.bucket || '').trim() || null;
        const explicitType = forcedType || (req.body.mediaType || req.body.media_type || '').trim().toLowerCase();
        const takenAt = req.body.takenAt || req.body.taken_at || null;
        const baseUrl = getBaseUrl(req);

        const resultItems = [];
        const seenBatchHashes = new Map();
        let createdCount = 0;
        let duplicateCount = 0;

        for (const f of files) {
          const tempPath = f.path || path.join(uploadDir, f.filename);
          const detectedType = detectMediaType(f.mimetype, f.originalname, explicitType);
          const mediaType = forcedType || (['photo', 'video'].includes(explicitType) ? explicitType : detectedType);

          if (forcedType && detectedType !== forcedType) {
            for (const temp of files) {
              safeUnlink(temp.path);
            }
            return res.status(400).json({
              success: false,
              error: `Expected ${forcedType} file for this endpoint, but received ${f.mimetype || f.originalname}.`
            });
          }

          const fileHash = await computeFileSha256(tempPath);
          const existing = seenBatchHashes.get(fileHash) || GalleryMedia.findDuplicate({
            userId: req.user.id,
            deviceId,
            fileHash
          });

          if (existing) {
            // Do not keep duplicate physical file on disk
            safeUnlink(tempPath);
            const updatedExisting = seenBatchHashes.has(fileHash)
              ? existing
              : (GalleryMedia.fillMissingMetadata(existing.id, {
                  album,
                  brand,
                  model,
                  durationSeconds: req.body.durationSeconds || req.body.duration_seconds || req.body.duration || 0
                }) || existing);
            seenBatchHashes.set(fileHash, updatedExisting);
            duplicateCount += 1;
            resultItems.push({
              ...formatGalleryMedia(updatedExisting, baseUrl),
              duplicate: true
            });
            continue;
          }

          const targetDir = getGalleryTargetDir(req.user.id, deviceId, mediaType);
          if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
          }

          const finalPath = path.join(targetDir, f.filename);
          if (fs.existsSync(tempPath) && tempPath !== finalPath) {
            fs.renameSync(tempPath, finalPath);
          }

          const ext = path.extname(f.originalname || '').toLowerCase();
          const finalMime = f.mimetype && f.mimetype !== 'application/octet-stream'
            ? f.mimetype
            : inferMimeFromExtension(ext);

          const dimensions = mediaType === 'photo' ? getPhotoDimensions(finalPath) : { width: 0, height: 0 };
          const title = files.length === 1 && req.body.title
            ? req.body.title.trim()
            : (f.originalname || (mediaType === 'video' ? 'Gallery Video' : 'Gallery Photo'));

          const record = GalleryMedia.create({
            userId: req.user.id,
            apiKeyId: req.apiKey ? req.apiKey.id : null,
            mediaType,
            filename: f.filename,
            originalName: f.originalname,
            mimeType: finalMime,
            sizeBytes: f.size,
            width: dimensions.width,
            height: dimensions.height,
            durationSeconds: req.body.durationSeconds || req.body.duration_seconds || req.body.duration || 0,
            title,
            album,
            deviceId,
            brand,
            model,
            takenAt,
            fileHash
          });

          seenBatchHashes.set(fileHash, record);
          createdCount += 1;
          resultItems.push({
            ...formatGalleryMedia(record, baseUrl),
            duplicate: false
          });
        }

        if (files.length === 1) {
          const item = resultItems[0];
          const isDup = duplicateCount > 0;
          return res.status(isDup ? 200 : 201).json({
            success: true,
            duplicate: isDup,
            skipped: isDup,
            message: isDup
              ? `Duplicate ${item.mediaType} detected; returning existing record without storing a duplicate file.`
              : `${item.mediaType === 'video' ? 'Video' : 'Photo'} uploaded successfully.`,
            data: item
          });
        }

        const statusCode = createdCount > 0 ? 201 : 200;
        return res.status(statusCode).json({
          success: true,
          message: duplicateCount > 0
            ? `${createdCount} new gallery item${createdCount === 1 ? '' : 's'} uploaded, ${duplicateCount} duplicate${duplicateCount === 1 ? '' : 's'} skipped.`
            : `${createdCount} gallery media files uploaded successfully.`,
          count: resultItems.length,
          createdCount,
          duplicateCount,
          skippedCount: duplicateCount,
          data: resultItems,
          media: resultItems
        });
      } catch (err) {
        for (const temp of files) {
          if (temp.path && fs.existsSync(temp.path)) {
            try { fs.unlinkSync(temp.path); } catch {}
          }
        }
        console.error('Error uploading gallery media:', err);
        return res.status(500).json({
          success: false,
          error: 'Failed to upload gallery media: ' + err.message
        });
      }
    };
  }

  /**
   * GET /api/v1/gallery
   */
  static list(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
      const deviceId = req.query.deviceId || null;
      const mediaType = req.query.mediaType || null;
      const album = req.query.album || null;
      const search = req.query.search || null;

      const items = GalleryMedia.findByUserId(req.user.id, {
        deviceId,
        mediaType,
        album,
        search,
        limit,
        page
      });
      const total = GalleryMedia.countByUserId(req.user.id, {
        deviceId,
        mediaType,
        album,
        search
      });
      const counts = GalleryMedia.getMediaCountsByUserId(req.user.id, { deviceId });

      const formatted = formatGalleryMediaList(items, getBaseUrl(req));
      return res.json({
        success: true,
        data: formatted,
        media: formatted,
        counts,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1
        }
      });
    } catch (err) {
      console.error('Error listing gallery media:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve gallery media: ' + err.message
      });
    }
  }

  /**
   * GET /api/v1/gallery/:id
   */
  static get(req, res) {
    try {
      const media = GalleryMedia.findById(req.params.id);
      if (!media) {
        return res.status(404).json({
          success: false,
          error: 'Gallery media not found.'
        });
      }

      const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'super_admin');
      const isOwner = req.user && req.user.id === media.user_id;
      if (!isAdmin && !isOwner) {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this gallery media.'
        });
      }

      return res.json({
        success: true,
        data: formatGalleryMedia(media, getBaseUrl(req))
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch gallery media: ' + err.message
      });
    }
  }

  /**
   * GET /api/v1/gallery/:id/raw
   * Auth-protected streaming (supports byte-range seeking for video playback)
   */
  static streamRaw(req, res) {
    try {
      const media = GalleryMedia.findById(req.params.id);
      if (!media) {
        return res.status(404).send('Media not found');
      }

      const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'super_admin');
      const isOwner = req.user && req.user.id === media.user_id;
      if (!isAdmin && !isOwner) {
        return res.status(403).send('Forbidden: Access denied to this gallery media');
      }

      const filePath = getGalleryFilePath(media);
      if (!filePath || !fs.existsSync(filePath)) {
        return res.status(404).send('File not found on storage');
      }

      res.setHeader('Content-Type', media.mime_type || 'application/octet-stream');
      res.setHeader('Cache-Control', 'private, max-age=86400');
      res.setHeader('Accept-Ranges', 'bytes');
      return res.sendFile(filePath);
    } catch (err) {
      return res.status(500).send('Error streaming media: ' + err.message);
    }
  }

  /**
   * GET /api/v1/gallery/:id/download
   */
  static download(req, res) {
    try {
      const media = GalleryMedia.findById(req.params.id);
      if (!media) {
        return res.status(404).send('Media not found');
      }

      const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'super_admin');
      const isOwner = req.user && req.user.id === media.user_id;
      if (!isAdmin && !isOwner) {
        return res.status(403).send('Forbidden: Access denied to this gallery media');
      }

      const filePath = getGalleryFilePath(media);
      if (!filePath || !fs.existsSync(filePath)) {
        return res.status(404).send('File not found on storage');
      }

      return res.download(filePath, media.original_name);
    } catch (err) {
      return res.status(500).send('Error downloading media: ' + err.message);
    }
  }

  /**
   * DELETE /api/v1/gallery/:id (and /api/v1/admin/gallery/:id)
   */
  static delete(req, res) {
    try {
      const media = GalleryMedia.findById(req.params.id);
      if (!media) {
        return res.status(404).json({
          success: false,
          error: 'Gallery media not found.'
        });
      }

      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      if (!isAdmin && media.user_id !== req.user.id) {
        return res.status(403).json({
          success: false,
          error: 'Access denied to delete this gallery media.'
        });
      }

      unlinkGalleryFile(media);
      GalleryMedia.delete(media.id, isAdmin ? null : req.user.id);

      return res.json({
        success: true,
        message: 'Gallery media deleted successfully.'
      });
    } catch (err) {
      console.error('Error deleting gallery media:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to delete gallery media: ' + err.message
      });
    }
  }

  /**
   * DELETE /api/v1/admin/gallery (Super Admin bulk delete + disk cleanup)
   */
  static adminDeleteMany(req, res) {
    try {
      const userId = (req.query.userId || req.body?.userId || '').trim() || null;
      const deviceId = (req.query.deviceId || req.body?.deviceId || '').trim() || null;
      const mediaType = (req.query.mediaType || req.body?.mediaType || '').trim() || null;
      const album = (req.query.album || req.body?.album || '').trim() || null;
      const search = (req.query.search || req.body?.search || '').trim() || null;

      const deletedRows = GalleryMedia.deleteManyAdmin({ userId, deviceId, mediaType, album, search });
      for (const m of deletedRows) {
        unlinkGalleryFile(m);
      }

      return res.json({
        success: true,
        message: `Purged ${deletedRows.length} gallery media item${deletedRows.length === 1 ? '' : 's'} permanently.`,
        deletedCount: deletedRows.length
      });
    } catch (err) {
      console.error('Error bulk deleting admin gallery media:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to bulk delete gallery media: ' + err.message
      });
    }
  }

  /**
   * GET /api/v1/admin/gallery (Super Admin only)
   */
  static adminList(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
      const userId = req.query.userId || null;
      const deviceId = req.query.deviceId || null;
      const mediaType = req.query.mediaType || null;
      const album = req.query.album || null;
      const search = req.query.search || null;

      const items = GalleryMedia.findAllAdmin({
        userId,
        deviceId,
        mediaType,
        album,
        search,
        limit,
        page
      });
      const total = GalleryMedia.countAllAdmin({
        userId,
        deviceId,
        mediaType,
        album,
        search
      });
      const counts = GalleryMedia.getMediaCountsAdmin({ userId, deviceId });

      const formatted = formatGalleryMediaList(items, getBaseUrl(req));
      return res.json({
        success: true,
        data: formatted,
        media: formatted,
        counts,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1
        }
      });
    } catch (err) {
      console.error('Error in admin gallery list:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve admin gallery media: ' + err.message
      });
    }
  }
}

module.exports = GalleryController;
