const multer = require('multer');
const path = require('node:path');

const MAX_CALL_RECORDING_BYTES = 50 * 1024 * 1024; // 50 MB max limit

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/m4a',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
  'audio/aacp',
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/amr',
  'audio/webm',
  'audio/3gpp',
  'video/mp4',
  'application/octet-stream'
]);

const ALLOWED_AUDIO_EXTS = new Set(['.m4a', '.mp4', '.aac', '.mp3', '.wav', '.ogg', '.amr', '.3gp', '.webm']);

const callRecordingUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_CALL_RECORDING_BYTES
  },
  fileFilter: (req, file, cb) => {
    const mime = (file.mimetype || '').toLowerCase();
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (
      mime.startsWith('audio/') ||
      (ALLOWED_AUDIO_MIMES.has(mime) && (mime !== 'application/octet-stream' || ALLOWED_AUDIO_EXTS.has(ext) || !ext))
    ) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid or unsupported audio file (${file.mimetype || ext}). Expected call.m4a / audio upload.`), false);
    }
  }
});

module.exports = {
  callRecordingUpload,
  MAX_CALL_RECORDING_BYTES
};
