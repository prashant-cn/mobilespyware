const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiKey = require('../models/ApiKey');
const { hashApiKey } = require('../utils/keyUtils');

const JWT_SECRET = process.env.JWT_SECRET || 'screenshots-uploader-secret-key-2026';

function authMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required. Please provide a valid Bearer token.'
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    
    const user = User.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'User not found or session expired.'
      });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      error: 'Invalid or expired session token.'
    });
  }
}

function adminAuthMiddleware(req, res, next) {
  authMiddleware(req, res, () => {
    if (req.user && (req.user.role === 'admin' || req.user.role === 'super_admin')) {
      return next();
    }
    return res.status(403).json({
      success: false,
      error: 'Access denied. Super Admin privileges required.'
    });
  });
}

/**
 * Media authentication middleware: supports Bearer token header, ?token= query param,
 * or API keys (X-API-Key / ?api_key=).
 */
function mediaAuthMiddleware(req, res, next) {
  try {
    let token = null;

    // 1. Check Authorization header
    const authHeader = req.headers.authorization;
    if (authHeader) {
      if (authHeader.startsWith('Bearer ak_')) {
        const rawKey = authHeader.substring(7);
        const keyRecord = ApiKey.findByKeyHash(hashApiKey(rawKey));
        if (keyRecord && keyRecord.is_active) {
          const user = User.findById(keyRecord.user_id);
          if (user) {
            req.user = user;
            req.apiKey = keyRecord;
            return next();
          }
        }
      } else if (authHeader.startsWith('Bearer ')) {
        token = authHeader.split(' ')[1];
      }
    }

    // 2. Check X-API-Key header
    if (!token && req.headers['x-api-key']) {
      const rawKey = req.headers['x-api-key'];
      const keyRecord = ApiKey.findByKeyHash(hashApiKey(rawKey));
      if (keyRecord && keyRecord.is_active) {
        const user = User.findById(keyRecord.user_id);
        if (user) {
          req.user = user;
          req.apiKey = keyRecord;
          return next();
        }
      }
    }

    // 3. Check query param: ?token=...
    if (!token && req.query.token) {
      token = req.query.token;
    }

    // 4. Check query param: ?api_key=...
    if (!token && req.query.api_key) {
      const rawKey = req.query.api_key;
      const keyRecord = ApiKey.findByKeyHash(hashApiKey(rawKey));
      if (keyRecord && keyRecord.is_active) {
        const user = User.findById(keyRecord.user_id);
        if (user) {
          req.user = user;
          req.apiKey = keyRecord;
          return next();
        }
      }
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required. Please provide a valid session token or API key.'
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const user = User.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'User not found or session expired.'
      });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      error: 'Invalid or expired session token.'
    });
  }
}

module.exports = {
  authMiddleware,
  adminAuthMiddleware,
  mediaAuthMiddleware,
  JWT_SECRET
};

