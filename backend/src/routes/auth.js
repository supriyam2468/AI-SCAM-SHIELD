import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import db from '../db/database.js';
import { requireAuth, signToken, logAudit } from '../middleware/auth.js';
import {
  createOtpAuthQr,
  generateBackupCodes,
  generateOneTimeOtp,
  generateTotpCode,
  generateTotpSecret,
  verifyTotpCode
} from '../services/twoFactorService.js';

const router = express.Router();

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    status: row.status,
    language: row.language,
    elderly_mode: Boolean(row.elderly_mode),
    privacy_first: Boolean(row.privacy_first),
    retention_days: row.retention_days,
    two_factor_enabled: Boolean(row.two_factor_enabled),
    safety_score: row.safety_score,
    knowledge_score: row.knowledge_score,
    badges: JSON.parse(row.badges || '[]'),
    family_group_id: row.family_group_id,
    created_at: row.created_at,
    last_login_at: row.last_login_at
  };
}

function maskEmail(email) {
  const [local, domain] = String(email).split('@');
  if (!domain) return email;
  return `${local.slice(0, 2)}***@${domain}`;
}

// POST /api/auth/register — Creates account + Mandatory 2FA Setup Challenge
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, language = 'en' } = req.body || {};
    if (!name || !email || !password || password.length < 6) {
      return res.status(400).json({ error: 'Name, valid email, and password (min 6 chars) are required.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const userId = `usr-${crypto.randomUUID().slice(0, 8)}`;
    const passwordHash = bcrypt.hashSync(password, 10);
    const secret = generateTotpSecret();
    const backupCodes = generateBackupCodes();

    db.prepare(`
      INSERT INTO users (id, name, email, password_hash, role, language, two_factor_enabled, two_factor_secret, backup_codes)
      VALUES (?, ?, ?, ?, 'user', ?, 1, ?, ?)
    `).run(userId, String(name).trim(), cleanEmail, passwordHash, ['en', 'kn', 'hi'].includes(language) ? language : 'en', secret, JSON.stringify(backupCodes));

    const otpCode = generateOneTimeOtp();
    const challengeId = `chl-${crypto.randomUUID().slice(0, 8)}`;
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    db.prepare(`INSERT INTO auth_challenges (id, user_id, otp_code, method, expires_at) VALUES (?, ?, ?, 'totp_or_otp', ?)`).run(
      challengeId,
      userId,
      otpCode,
      expiresAt
    );

    const { qrDataUrl, otpauthUrl } = await createOtpAuthQr(cleanEmail, secret);
    logAudit(userId, cleanEmail, 'USER_REGISTERED', 'user', userId, 'Account created with 2FA enabled.');

    res.status(201).json({
      requires2FA: true,
      isSetup: true,
      challengeId,
      maskedEmail: maskEmail(cleanEmail),
      qrDataUrl,
      otpauthUrl,
      manualSecret: secret,
      backupCodes,
      message: 'Account created! Scan the QR code with Google Authenticator / Authy (or save a backup code) and enter the 6-digit TOTP code to verify 2FA.'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/login — Step 1: Verify password, trigger 2FA challenge if enabled
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (user.status === 'suspended') {
      return res.status(403).json({ error: 'Account is suspended. Contact administrator.' });
    }

    if (!user.two_factor_enabled) {
      db.prepare(`UPDATE users SET last_login_at = datetime('now') WHERE id = ?`).run(user.id);
      const token = signToken(user);
      return res.json({ requires2FA: false, token, user: sanitizeUser(user) });
    }

    const otpCode = generateOneTimeOtp();
    const challengeId = `chl-${crypto.randomUUID().slice(0, 8)}`;
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    db.prepare(`INSERT INTO auth_challenges (id, user_id, otp_code, method, expires_at) VALUES (?, ?, ?, 'totp_or_otp', ?)`).run(
      challengeId,
      user.id,
      otpCode,
      expiresAt
    );

    res.json({
      requires2FA: true,
      challengeId,
      maskedEmail: maskEmail(user.email),
      message: 'Password verified. Enter the 6-digit code from your Authenticator App or a single-use Backup Recovery Code.'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/verify-2fa — Step 2: Verify TOTP, OTP, or Backup Code
router.post('/verify-2fa', (req, res) => {
  try {
    const { challengeId, code } = req.body || {};
    if (!challengeId || !code) {
      return res.status(400).json({ error: 'Challenge ID and verification code are required.' });
    }
    const cleanCode = String(code).trim().toUpperCase();
    const challenge = db.prepare('SELECT * FROM auth_challenges WHERE id = ?').get(challengeId);
    if (!challenge || challenge.used) {
      return res.status(400).json({ error: 'Verification challenge not found or already used.' });
    }
    if (new Date(challenge.expires_at).getTime() < Date.now()) {
      return res.status(400).json({ error: 'Verification code expired. Please sign in again.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(challenge.user_id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const matchesEmailOtp = cleanCode === challenge.otp_code;
    const matchesTotp = verifyTotpCode(user.two_factor_secret, cleanCode);
    const backupList = JSON.parse(user.backup_codes || '[]');
    const backupIdx = backupList.indexOf(cleanCode);
    const matchesBackup = backupIdx !== -1;

    if (!matchesEmailOtp && !matchesTotp && !matchesBackup) {
      logAudit(user.id, user.email, '2FA_FAILED', 'user', user.id, 'Invalid 2FA verification attempt.');
      return res.status(401).json({ error: 'Invalid 2FA code. Check your Authenticator app, OTP, or backup code.' });
    }

    if (matchesBackup) {
      backupList.splice(backupIdx, 1);
      db.prepare('UPDATE users SET backup_codes = ? WHERE id = ?').run(JSON.stringify(backupList), user.id);
    }

    db.prepare('UPDATE auth_challenges SET used = 1 WHERE id = ?').run(challengeId);
    db.prepare(`UPDATE users SET last_login_at = datetime('now') WHERE id = ?`).run(user.id);

    const methodUsed = matchesTotp ? 'Authenticator TOTP' : matchesBackup ? 'Backup Recovery Code' : '6-Digit Verification OTP';
    logAudit(user.id, user.email, 'LOGIN_2FA_SUCCESS', 'user', user.id, `Authenticated via ${methodUsed}`);
    db.prepare(`INSERT INTO notifications (id, user_id, type, title, message) VALUES (?, ?, 'security_alert', ?, ?)`).run(
      `not-${crypto.randomUUID().slice(0, 8)}`,
      user.id,
      'Verified 2FA Sign-In',
      `New verified sign-in completed using ${methodUsed}.`
    );

    const freshUser = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
    const token = signToken(freshUser);
    res.json({ token, user: sanitizeUser(freshUser), methodUsed });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  const unreadCount = db.prepare('SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND read = 0').get(req.user.id).c;
  res.json({ user: req.user, unreadNotifications: unreadCount });
});

// POST /api/auth/2fa/setup — View or regenerate 2FA QR + backup codes
router.post('/2fa/setup', requireAuth, async (req, res) => {
  const { regenerate = false } = req.body || {};
  const row = db.prepare('SELECT id, email, two_factor_secret, backup_codes, two_factor_enabled FROM users WHERE id = ?').get(req.user.id);
  let secret = row.two_factor_secret;
  let backupCodes = JSON.parse(row.backup_codes || '[]');
  if (regenerate || !secret) {
    secret = generateTotpSecret();
    backupCodes = generateBackupCodes();
    db.prepare('UPDATE users SET two_factor_secret = ?, backup_codes = ? WHERE id = ?').run(secret, JSON.stringify(backupCodes), req.user.id);
    logAudit(req.user.id, req.user.email, '2FA_SECRET_REGENERATED', 'user', req.user.id, 'Regenerated TOTP secret and backup codes.');
  }
  const { qrDataUrl, otpauthUrl } = await createOtpAuthQr(row.email, secret);
  res.json({
    two_factor_enabled: Boolean(row.two_factor_enabled),
    qrDataUrl,
    otpauthUrl,
    manualSecret: secret,
    backupCodes,
    currentTotpPreview: generateTotpCode(secret)
  });
});

// POST /api/auth/2fa/toggle
router.post('/2fa/toggle', requireAuth, (req, res) => {
  const { enabled, verificationCode } = req.body || {};
  const row = db.prepare('SELECT two_factor_secret, two_factor_enabled FROM users WHERE id = ?').get(req.user.id);
  if (row.two_factor_enabled && !enabled) {
    // Require valid TOTP when disabling 2FA
    if (!verifyTotpCode(row.two_factor_secret, verificationCode)) {
      return res.status(400).json({ error: 'Enter your current 6-digit Authenticator TOTP code to disable 2FA.' });
    }
  }
  const nextVal = enabled ? 1 : 0;
  db.prepare('UPDATE users SET two_factor_enabled = ? WHERE id = ?').run(nextVal, req.user.id);
  logAudit(req.user.id, req.user.email, nextVal ? '2FA_ENABLED' : '2FA_DISABLED', 'user', req.user.id, `2FA toggled to ${Boolean(nextVal)}`);
  res.json({ two_factor_enabled: Boolean(nextVal) });
});

// PATCH /api/auth/preferences
router.patch('/preferences', requireAuth, (req, res) => {
  const { language, elderly_mode, privacy_first, retention_days, name } = req.body || {};
  const updates = [];
  const params = [];
  if (['en', 'kn', 'hi'].includes(language)) {
    updates.push('language = ?');
    params.push(language);
  }
  if (typeof elderly_mode === 'boolean') {
    updates.push('elderly_mode = ?');
    params.push(elderly_mode ? 1 : 0);
  }
  if (typeof privacy_first === 'boolean') {
    updates.push('privacy_first = ?');
    params.push(privacy_first ? 1 : 0);
  }
  if (typeof retention_days === 'number' && retention_days >= 7 && retention_days <= 365) {
    updates.push('retention_days = ?');
    params.push(retention_days);
  }
  if (name && String(name).trim().length >= 2) {
    updates.push('name = ?');
    params.push(String(name).trim());
  }
  if (updates.length === 0) return res.status(400).json({ error: 'No valid preferences supplied.' });
  params.push(req.user.id);
  db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: sanitizeUser(updated) });
});

export default router;
