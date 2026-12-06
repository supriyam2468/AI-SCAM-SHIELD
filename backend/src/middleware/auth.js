import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import db from '../db/database.js';

const JWT_SECRET = process.env.JWT_SECRET || 'ai_scam_shield_2026_super_secure_jwt_secret_key';

export function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db.prepare('SELECT id, name, email, role, status, language, elderly_mode, privacy_first, retention_days, two_factor_enabled, safety_score, knowledge_score, badges, family_group_id FROM users WHERE id = ?').get(payload.id);
    if (!user || user.status === 'suspended') {
      return res.status(403).json({ error: 'Account unavailable or suspended' });
    }
    req.user = {
      ...user,
      badges: JSON.parse(user.badges || '[]'),
      elderly_mode: Boolean(user.elderly_mode),
      privacy_first: Boolean(user.privacy_first),
      two_factor_enabled: Boolean(user.two_factor_enabled)
    };
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

export function optionalAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db.prepare('SELECT id, name, email, role, status, language, elderly_mode, privacy_first, retention_days, two_factor_enabled, safety_score, knowledge_score, badges, family_group_id FROM users WHERE id = ?').get(payload.id);
    if (user && user.status !== 'suspended') {
      req.user = {
        ...user,
        badges: JSON.parse(user.badges || '[]'),
        elderly_mode: Boolean(user.elderly_mode),
        privacy_first: Boolean(user.privacy_first),
        two_factor_enabled: Boolean(user.two_factor_enabled)
      };
    } else {
      req.user = null;
    }
  } catch {
    req.user = null;
  }
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Insufficient permissions. Required role: ${roles.join(' or ')}` });
    }
    next();
  };
}

export function redactSensitiveData(text) {
  if (!text || typeof text !== 'string') return '';
  let redacted = text;
  // Aadhaar-like 12-digit patterns
  redacted = redacted.replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_AADHAAR]');
  // PAN-like patterns
  redacted = redacted.replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[REDACTED_PAN]');
  // Indian & international phone numbers (keep non-URL numeric sequences >=10 digits)
  redacted = redacted.replace(/(?<!\w)(\+?\d{1,3}[\s-]?)?\(?\d{3,5}\)?[\s-]?\d{3,5}[\s-]?\d{4}(?!\w)/g, '[REDACTED_PHONE]');
  // Emails
  redacted = redacted.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]');
  // 4-6 digit OTPs explicitly labeled
  redacted = redacted.replace(/\b(otp|pin|cvv)\s*[:=-]?\s*\d{3,6}\b/gi, '$1: [REDACTED_SECRET]');
  return redacted;
}

export function logAudit(actorId, actorEmail, action, targetType, targetId, details) {
  db.prepare(`
    INSERT INTO audit_logs (id, actor_id, actor_email, action, target_type, target_id, details)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(`aud-${crypto.randomUUID().slice(0, 8)}`, actorId || null, actorEmail || 'system', action, targetType, targetId || null, details || '');
}
