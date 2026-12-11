const multer = require('multer');
const path = require('node:path');

const MAX_CAMERA_BYTES = 10 * 1024 * 1024; // 10 MB max limit

const ALLOWED_JPEG_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/pjpeg',
  'application/octet-stream'
]);

const ALLOWED_JPEG_EXTS = new Set(['.jpg', '.jpeg']);

const cameraUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_CAMERA_BYTES
  },
  fileFilter: (req, file, cb) => {
    const mime = (file.mimetype || '').toLowerCase();
    const ext = path.extname(file.originalname || '').toLowerCase();
    const isJpegMime = mime === 'image/jpeg' || mime === 'image/jpg' || mime === 'image/pjpeg';
    const isOctetWithJpegExt = ALLOWED_JPEG_MIMES.has(mime) && (ALLOWED_JPEG_EXTS.has(ext) || !ext);
    if (isJpegMime || isOctetWithJpegExt) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid or unsupported image file (${file.mimetype || ext}). Expected JPEG (.jpg) upload.`), false);
    }
  }
});

module.exports = {
  cameraUpload,
  MAX_CAMERA_BYTES
};
