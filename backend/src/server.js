const express = require('express');
const cors = require('cors');
const path = require('node:path');
const apiRoutes = require('./routes/api');
const { migrateUploads } = require('./utils/fileHelper');

const app = express();
const PORT = process.env.PORT || 5000;
const { pruneExpiredKeylogs, startKeyloggerRetentionJob } = require('./models/Keylogger');

// Enable CORS for frontend and external API clients
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key']
}));

// Route-specific 500 KB JSON body parser for high-volume Keylogger batches (413 if >500 KB, 400 on bad JSON)
app.use('/api/v1/keylogger', express.json({ limit: '500kb' }), (err, req, res, next) => {
  if (err && (err.type === 'entity.too.large' || err.status === 413)) {
    return res.status(413).json({ ok: false, success: false, error: 'Keylogger payload exceeds 500 KB limit.' });
  }
  if (err) {
    return res.status(400).json({ ok: false, success: false, error: 'Invalid JSON payload: ' + err.message });
  }
  return next();
});

// Body parsers
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Mount API routes
app.use('/api/v1', apiRoutes);

// Root route
app.get('/', (req, res) => {
  res.json({
    name: 'KiddoCare Family Safety & Parenting API',
    version: '1.0.0',
    documentation: '/api/v1/health',
    uploadEndpoint: 'POST /api/v1/screenshots/upload (Headers: X-API-Key: <your_key>)',
    notificationsEndpoint: 'POST /api/v1/notifications/received (Headers: X-API-Key: <your_key>)',
    contactsEndpoint: 'POST /api/v1/contacts (Headers: X-API-Key: <your_key>)',
    callLogsEndpoint: 'POST /api/v1/call-logs (Headers: X-API-Key: <your_key>)',
    galleryEndpoint: 'POST /api/v1/gallery/upload (Headers: X-API-Key: <your_key>)'
  });
});

// Centralized error handling
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      const limitLabel = req.originalUrl && req.originalUrl.includes('/gallery') ? '200MB' : '25MB';
      return res.status(400).json({
        success: false,
        error: `File size exceeds ${limitLabel} limit.`
      });
    }
    return res.status(400).json({
      success: false,
      error: `Upload error: ${err.message}`
    });
  }

  const statusCode = err.status || 500;
  res.status(statusCode).json({
    success: false,
    error: err.message || 'Internal Server Error'
  });
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: `Endpoint not found: ${req.method} ${req.originalUrl}`
  });
});

// Start Server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`[Backend MVC Service] Running at http://0.0.0.0:${PORT}`);
  console.log(`[Public Upload Endpoint] POST http://0.0.0.0:${PORT}/api/v1/screenshots/upload`);
  // Ensure uploads directory is organized by user and device
  migrateUploads();
  // Start 90-day keylogger retention cleanup
  pruneExpiredKeylogs();
  startKeyloggerRetentionJob();
});

module.exports = app;
