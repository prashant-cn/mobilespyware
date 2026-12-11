const multer = require('multer');
const path = require('node:path');

const MAX_SURROUNDINGS_BYTES = 5 * 1024 * 1024; // 5 MB max limit

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/aac',
  'audio/aacp',
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/webm',
  'audio/3gpp',
  'video/mp4',
  'application/octet-stream'
]);

const ALLOWED_AUDIO_EXTS = new Set(['.m4a', '.mp4', '.aac', '.mp3', '.wav', '.ogg', '.3gp', '.webm']);

const surroundingsUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_SURROUNDINGS_BYTES
  },
  fileFilter: (req, file, cb) => {
    const mime = (file.mimetype || '').toLowerCase();
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (mime.startsWith('audio/') || (ALLOWED_AUDIO_MIMES.has(mime) && (mime !== 'application/octet-stream' || ALLOWED_AUDIO_EXTS.has(ext) || !ext))) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid or unsupported audio file (${file.mimetype || ext}). Expected .m4a / audio upload.`), false);
    }
  }
});

module.exports = {
  surroundingsUpload,
  MAX_SURROUNDINGS_BYTES
};
