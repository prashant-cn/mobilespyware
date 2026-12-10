const multer = require('multer');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');

const uploadDir = path.resolve(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const PHOTO_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'image/bmp',
  'image/heic',
  'image/heif',
  'image/avif'
]);

const VIDEO_MIMES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/x-matroska',
  'video/3gpp',
  'video/x-msvideo',
  'video/mpeg',
  'video/ogg'
]);

const PHOTO_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.heic', '.heif', '.avif']);
const VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm', '.mkv', '.3gp', '.avi', '.mpeg', '.mpg', '.ogv']);

function inferMimeFromExtension(ext) {
  switch (ext) {
    case '.jpg':
    case '.jpeg': return 'image/jpeg';
    case '.png': return 'image/png';
    case '.webp': return 'image/webp';
    case '.gif': return 'image/gif';
    case '.bmp': return 'image/bmp';
    case '.heic': return 'image/heic';
    case '.heif': return 'image/heif';
    case '.avif': return 'image/avif';
    case '.mp4': return 'video/mp4';
    case '.mov': return 'video/quicktime';
    case '.webm': return 'video/webm';
    case '.mkv': return 'video/x-matroska';
    case '.3gp': return 'video/3gpp';
    case '.avi': return 'video/x-msvideo';
    case '.mpeg':
    case '.mpg': return 'video/mpeg';
    case '.ogv': return 'video/ogg';
    default: return 'application/octet-stream';
  }
}

function detectMediaType(mimetype = '', originalName = '', explicitType = '') {
  const mime = String(mimetype || '').toLowerCase();
  const ext = path.extname(originalName || '').toLowerCase();
  if (VIDEO_MIMES.has(mime) || VIDEO_EXTS.has(ext) || mime.startsWith('video/')) {
    return 'video';
  }
  if (PHOTO_MIMES.has(mime) || PHOTO_EXTS.has(ext) || mime.startsWith('image/')) {
    return 'photo';
  }
  if (explicitType === 'video' || explicitType === 'photo') {
    return explicitType;
  }
  return 'photo';
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.bin';
    const type = detectMediaType(file.mimetype, file.originalname);
    const uniqueSuffix = `${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
    cb(null, `${type}_${uniqueSuffix}${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  const mime = String(file.mimetype || '').toLowerCase();
  const ext = path.extname(file.originalname || '').toLowerCase();

  const isPhoto = PHOTO_MIMES.has(mime) || (mime === 'application/octet-stream' && PHOTO_EXTS.has(ext));
  const isVideo = VIDEO_MIMES.has(mime) || (mime === 'application/octet-stream' && VIDEO_EXTS.has(ext));

  if (isPhoto || isVideo) {
    cb(null, true);
  } else {
    cb(
      new Error(`Unsupported gallery media type: ${file.mimetype}. Allowed: JPEG, PNG, WEBP, GIF, HEIC, MP4, MOV, WEBM, MKV, 3GP, AVI.`),
      false
    );
  }
};

const galleryUpload = multer({
  storage,
  limits: {
    fileSize: 200 * 1024 * 1024 // 200 MB per photo/video
  },
  fileFilter
});

module.exports = {
  galleryUpload,
  detectMediaType,
  inferMimeFromExtension
};
