const multer = require('multer');

const allowedMimes = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/octet-stream'
]);

const streamUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10 MB max per live stream frame
  },
  fileFilter: (req, file, cb) => {
    const mime = (file.mimetype || '').toLowerCase();
    if (allowedMimes.has(mime) || mime.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported live frame type: ${file.mimetype}`), false);
    }
  }
});

module.exports = streamUpload;
