const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiKey = require('../models/ApiKey');
const { generateApiKey } = require('../utils/keyUtils');
const { JWT_SECRET } = require('../middlewares/authMiddleware');

// In-memory rate limiter for secret code exchanges (brute force protection)
const failedExchangeAttempts = new Map();
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

function isRateLimited(key) {
  const record = failedExchangeAttempts.get(key);
  if (!record) return false;
  const now = Date.now();
  if (now - record.firstAttemptAt > LOCKOUT_WINDOW_MS) {
    failedExchangeAttempts.delete(key);
    return false;
  }
  return record.attempts >= MAX_FAILED_ATTEMPTS;
}

function recordFailedAttempt(key) {
  const now = Date.now();
  const record = failedExchangeAttempts.get(key);
  if (!record || (now - record.firstAttemptAt > LOCKOUT_WINDOW_MS)) {
    failedExchangeAttempts.set(key, { attempts: 1, firstAttemptAt: now });
  } else {
    record.attempts += 1;
  }
}

function clearFailedAttempts(key) {
  failedExchangeAttempts.delete(key);
}

function timingSafeStringCompare(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a.toUpperCase());
  const bufB = Buffer.from(b.toUpperCase());
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function dummySafeCompare(target) {
  const dummy = Buffer.alloc(8, 'A');
  const buf = Buffer.from(String(target || '').toUpperCase());
  if (buf.length === dummy.length) {
    crypto.timingSafeEqual(buf, dummy);
  }
}

class AuthController {
  static async register(req, res) {
    try {
      const { email, password, name } = req.body;

      if (!email || !password || !name) {
        return res.status(400).json({
          success: false,
          error: 'Please provide email, password, and name.'
        });
      }

      if (password.length < 6) {
        return res.status(400).json({
          success: false,
          error: 'Password must be at least 6 characters long.'
        });
      }

      const existingUser = User.findByEmail(email);
      if (existingUser) {
        return res.status(409).json({
          success: false,
          error: 'An account with this email already exists.'
        });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const user = User.create({ email, passwordHash, name });

      // Generate a default API key for the new user immediately
      const { rawKey, keyPrefix, keyHash } = generateApiKey();
      const defaultApiKey = ApiKey.create({
        userId: user.id,
        name: 'Default Upload Key',
        keyHash,
        keyPrefix,
        rawKey
      });

      const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, {
        expiresIn: '7d'
      });

      return res.status(201).json({
        success: true,
        message: 'Registration successful.',
        data: {
          token,
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role || 'user',
            secretCode: user.secret_code,
            createdAt: user.created_at
          },
          initialApiKey: {
            id: defaultApiKey.id,
            name: defaultApiKey.name,
            prefix: defaultApiKey.key_prefix,
            pairingCode: defaultApiKey.pairing_code,
            key: rawKey
          }
        }
      });
    } catch (err) {
      console.error('Register error:', err);
      return res.status(500).json({
        success: false,
        error: 'Registration failed: ' + err.message
      });
    }
  }

  static async login(req, res) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({
          success: false,
          error: 'Email and password are required.'
        });
      }

      const user = User.findByEmail(email);
      if (!user) {
        return res.status(401).json({
          success: false,
          error: 'Invalid email or password.'
        });
      }

      const isMatch = await bcrypt.compare(password, user.password_hash);
      if (!isMatch) {
        return res.status(401).json({
          success: false,
          error: 'Invalid email or password.'
        });
      }

      const token = jwt.sign({ userId: user.id, email: user.email, role: user.role || 'user' }, JWT_SECRET, {
        expiresIn: '7d'
      });

      return res.status(200).json({
        success: true,
        message: 'Login successful.',
        data: {
          token,
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role || 'user',
            secretCode: user.secret_code,
            lastSecretExchangeAt: user.last_secret_exchange_at,
            createdAt: user.created_at
          }
        }
      });
    } catch (err) {
      console.error('Login error:', err);
      return res.status(500).json({
        success: false,
        error: 'Login failed: ' + err.message
      });
    }
  }

  static async me(req, res) {
    try {
      const user = User.findById(req.user.id);
      return res.status(200).json({
        success: true,
        data: {
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role || 'user',
            secretCode: user.secret_code,
            lastSecretExchangeAt: user.last_secret_exchange_at,
            createdAt: user.created_at
          }
        }
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve profile: ' + err.message
      });
    }
  }

  /**
   * Exchange Account Email & Secret Code for an active API Key
   * POST /api/v1/auth/exchange-secret
   * Public endpoint (no Bearer token required)
   */
  static async exchangeSecret(req, res) {
    try {
      const email = (req.body.email || '').trim().toLowerCase();
      const secretCode = (
        req.body.secretCode ||
        req.body.secret_code ||
        req.body.secureCode ||
        req.body.secure_code ||
        req.body.pairingCode ||
        req.body.pairing_code ||
        req.body.code ||
        ''
      ).trim();
      const clientName = (req.body.clientName || req.body.client_name || req.body.deviceName || '').trim();

      if (!email || !secretCode) {
        return res.status(400).json({
          success: false,
          error: 'Both "email" and "secretCode" (or "secureCode") are required.'
        });
      }

      // 1. Rate Limiting Check (Brute-force lockout protection)
      const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown_ip';
      const rateLimitKey = `${clientIp}_${email}`;
      if (isRateLimited(rateLimitKey)) {
        return res.status(429).json({
          success: false,
          error: 'Too many failed exchange attempts. Please try again after 15 minutes.'
        });
      }

      // 2. Lookup user by email
      const user = User.findByEmail(email);
      if (!user) {
        recordFailedAttempt(rateLimitKey);
        dummySafeCompare(secretCode);
        return res.status(401).json({
          success: false,
          error: 'Invalid email or secret code.'
        });
      }

      // 3. First check if submitted 8-char code matches any specific API key pairing_code for this user
      const userKeys = ApiKey.findAllWithPairingByUserId(user.id);
      let matchedApiKey = null;
      for (const k of userKeys) {
        if (k.pairing_code && timingSafeStringCompare(k.pairing_code, secretCode)) {
          matchedApiKey = k;
          break;
        }
      }

      if (matchedApiKey) {
        if (!matchedApiKey.is_active) {
          recordFailedAttempt(rateLimitKey);
          return res.status(401).json({
            success: false,
            error: 'Invalid email or secret code.'
          });
        }
        if (!matchedApiKey.raw_key) {
          return res.status(409).json({
            success: false,
            error: 'Matched legacy API key does not have a retrievable key value stored. Please create a new API key.'
          });
        }

        clearFailedAttempts(rateLimitKey);
        User.recordSecretExchange(user.id);

        return res.status(200).json({
          success: true,
          message: 'Pairing code verified successfully. Store this API key securely to authenticate client requests.',
          data: {
            apiKey: matchedApiKey.raw_key,
            keyId: matchedApiKey.id,
            keyPrefix: matchedApiKey.key_prefix,
            keyName: matchedApiKey.name,
            pairingCode: matchedApiKey.pairing_code,
            pairedVia: 'api_key',
            user: {
              id: user.id,
              email: user.email,
              name: user.name
            }
          }
        });
      }

      // 4. Otherwise check timing-safe comparison against Account Secret Code
      if (!user.secret_code || !timingSafeStringCompare(user.secret_code, secretCode)) {
        recordFailedAttempt(rateLimitKey);
        return res.status(401).json({
          success: false,
          error: 'Invalid email or secret code.'
        });
      }

      // Success: Clear failed attempts for this key
      clearFailedAttempts(rateLimitKey);

      // Record exchange timestamp
      User.recordSecretExchange(user.id);

      // 5. Retrieve or generate active API key
      let apiKeyRecord = ApiKey.findActiveRawKeyByUserId(user.id);
      let rawKey = null;

      if (apiKeyRecord && apiKeyRecord.raw_key) {
        rawKey = apiKeyRecord.raw_key;
      } else {
        // Auto-provision a new active key if user has no key with raw_key stored
        const keyName = clientName ? `Client Key (${clientName})` : 'Client API Key';
        const generated = generateApiKey();
        apiKeyRecord = ApiKey.create({
          userId: user.id,
          name: keyName,
          keyHash: generated.keyHash,
          keyPrefix: generated.keyPrefix,
          rawKey: generated.rawKey
        });
        rawKey = generated.rawKey;
      }

      return res.status(200).json({
        success: true,
        message: 'Secret code verified successfully. Store this API key securely to authenticate client requests.',
        data: {
          apiKey: rawKey,
          keyId: apiKeyRecord.id,
          keyPrefix: apiKeyRecord.key_prefix,
          keyName: apiKeyRecord.name,
          pairingCode: apiKeyRecord.pairing_code || null,
          secretCode: user.secret_code,
          pairedVia: 'account_secret',
          user: {
            id: user.id,
            email: user.email,
            name: user.name
          }
        }
      });
    } catch (err) {
      console.error('Secret exchange error:', err);
      return res.status(500).json({
        success: false,
        error: 'Failed to exchange secret code: ' + err.message
      });
    }
  }
}

module.exports = AuthController;
