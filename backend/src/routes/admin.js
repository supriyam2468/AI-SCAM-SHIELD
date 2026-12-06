import express from 'express';
import crypto from 'node:crypto';
import db from '../db/database.js';
import { requireAuth, requireRole, logAudit } from '../middleware/auth.js';

const router = express.Router();

router.use(requireAuth, requireRole('admin', 'moderator'));

// GET /api/admin/overview
router.get('/overview', (_req, res) => {
  const totalUsers = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  const totalScans = db.prepare('SELECT COUNT(*) as c FROM scans').get().c;
  const pendingReports = db.prepare(`SELECT COUNT(*) as c FROM community_reports WHERE status = 'pending'`).get().c;
  const activeIndicators = db.prepare('SELECT COUNT(*) as c FROM threat_indicators WHERE active = 1').get().c;
  const openFeedback = db.prepare('SELECT COUNT(*) as c FROM feedback WHERE reviewed = 0').get().c;
  const emergencyCases = db.prepare('SELECT COUNT(*) as c FROM emergency_cases').get().c;

  const riskStats = db.prepare('SELECT risk_level as name, COUNT(*) as value FROM scan_results GROUP BY risk_level').all();
  res.json({ totalUsers, totalScans, pendingReports, activeIndicators, openFeedback, emergencyCases, riskStats });
});

// GET /api/admin/users
router.get('/users', requireRole('admin'), (_req, res) => {
  const rows = db
    .prepare('SELECT id, name, email, role, status, language, two_factor_enabled, safety_score, knowledge_score, created_at, last_login_at FROM users ORDER BY created_at DESC')
    .all();
  res.json(rows.map((u) => ({ ...u, two_factor_enabled: Boolean(u.two_factor_enabled) })));
});

// PATCH /api/admin/users/:id
router.patch('/users/:id', requireRole('admin'), (req, res) => {
  const { role, status } = req.body || {};
  const target = db.prepare('SELECT id, email FROM users WHERE id = ?').get(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found.' });

  if (role && ['user', 'family_member', 'moderator', 'admin'].includes(role)) {
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, req.params.id);
  }
  if (status && ['active', 'suspended'].includes(status)) {
    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, req.params.id);
  }
  logAudit(req.user.id, req.user.email, 'UPDATE_USER', 'user', req.params.id, `Updated role=${role || '-'}, status=${status || '-'}`);
  res.json({ updated: true });
});

// GET /api/admin/reports
router.get('/reports', (_req, res) => {
  const rows = db.prepare('SELECT * FROM community_reports ORDER BY created_at DESC').all();
  res.json(rows);
});

// PATCH /api/admin/reports/:id/review
router.patch('/reports/:id/review', (req, res) => {
  const { action, publishAlert = true, severity = 'high', summary, preventionTip } = req.body || {};
  if (!['verified', 'rejected'].includes(action)) {
    return res.status(400).json({ error: 'Action must be verified or rejected.' });
  }
  const rep = db.prepare('SELECT * FROM community_reports WHERE id = ?').get(req.params.id);
  if (!rep) return res.status(404).json({ error: 'Report not found.' });

  db.prepare(`UPDATE community_reports SET status = ?, reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ?`).run(
    action,
    req.user.id,
    req.params.id
  );

  if (action === 'verified') {
    const indTypeMap = { url: 'domain', phone: 'phone', email: 'email', upi: 'upi' };
    const indType = indTypeMap[rep.indicator_type] || 'keyword_pattern';
    db.prepare(`INSERT INTO threat_indicators (id, indicator_type, value, category, severity, source, description) VALUES (?, ?, ?, ?, ?, 'Moderator Verified', ?)`).run(
      `ind-${crypto.randomUUID().slice(0, 8)}`,
      indType,
      rep.indicator_value,
      rep.category,
      severity,
      rep.description
    );

    if (publishAlert) {
      db.prepare(`INSERT INTO verified_alerts (id, title, category, severity, indicator_value, summary, prevention_tip, report_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
        `alt-${crypto.randomUUID().slice(0, 8)}`,
        `Verified ${rep.category} Alert`,
        rep.category,
        severity,
        rep.indicator_value,
        summary || rep.description,
        preventionTip || 'Verify independently through official channels and avoid sharing OTPs or upfront fees.',
        rep.id
      );
    }
  }

  logAudit(req.user.id, req.user.email, `REPORT_${action.toUpperCase()}`, 'community_report', rep.id, `Reviewed ${rep.indicator_value}`);
  res.json({ reviewed: true, status: action });
});

// GET/POST/DELETE Threat Indicators
router.get('/threats', (_req, res) => {
  const rows = db.prepare('SELECT * FROM threat_indicators ORDER BY created_at DESC').all();
  res.json(rows.map((r) => ({ ...r, active: Boolean(r.active) })));
});

router.post('/threats', (req, res) => {
  const { indicatorType, value, category, severity = 'high', source = 'Admin Intel', description } = req.body || {};
  if (!indicatorType || !value || !category || !description) {
    return res.status(400).json({ error: 'All threat indicator fields are required.' });
  }
  const id = `ind-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(`INSERT INTO threat_indicators (id, indicator_type, value, category, severity, source, description) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
    id,
    indicatorType,
    String(value).trim(),
    category,
    severity,
    source,
    description
  );
  logAudit(req.user.id, req.user.email, 'ADD_THREAT_INDICATOR', 'threat_indicator', id, `Added ${value}`);
  res.status(201).json({ id });
});

router.delete('/threats/:id', (req, res) => {
  db.prepare('DELETE FROM threat_indicators WHERE id = ?').run(req.params.id);
  logAudit(req.user.id, req.user.email, 'DELETE_THREAT_INDICATOR', 'threat_indicator', req.params.id, 'Removed threat indicator');
  res.json({ deleted: true });
});

// Feedback & False Positive / False Negative Review
router.get('/feedback', (_req, res) => {
  const rows = db
    .prepare(`
      SELECT f.*, s.redacted_content, sr.risk_level, sr.scam_category
      FROM feedback f
      JOIN scans s ON s.id = f.scan_id
      JOIN scan_results sr ON sr.scan_id = s.id
      ORDER BY f.created_at DESC
    `)
    .all();
  res.json(rows.map((r) => ({ ...r, reviewed: Boolean(r.reviewed) })));
});

router.patch('/feedback/:id', (req, res) => {
  const { adminNotes = '' } = req.body || {};
  db.prepare('UPDATE feedback SET reviewed = 1, admin_notes = ? WHERE id = ?').run(adminNotes, req.params.id);
  logAudit(req.user.id, req.user.email, 'REVIEW_FEEDBACK', 'feedback', req.params.id, adminNotes || 'Marked reviewed');
  res.json({ reviewed: true });
});

// AI Model Metrics (computed live from real scans & user feedback — zero fabricated numbers)
router.get('/metrics', (_req, res) => {
  const totalScans = db.prepare('SELECT COUNT(*) as c FROM scans').get().c;
  const feedbackSummary = db.prepare('SELECT feedback_type as type, COUNT(*) as count FROM feedback GROUP BY feedback_type').all();
  const accurate = feedbackSummary.find((f) => f.type === 'accurate')?.count || 0;
  const fp = feedbackSummary.find((f) => f.type === 'false_positive')?.count || 0;
  const fn = feedbackSummary.find((f) => f.type === 'false_negative')?.count || 0;
  const totalFeedback = accurate + fp + fn;

  const liveMetrics = totalFeedback > 0
    ? [
        {
          model_version: 'Live Production Telemetry',
          precision_score: Number((accurate / Math.max(1, accurate + fp)).toFixed(3)),
          recall_score: Number((accurate / Math.max(1, accurate + fn)).toFixed(3)),
          f1_score: Number(((2 * accurate) / Math.max(1, 2 * accurate + fp + fn)).toFixed(3)),
          false_positive_rate: Number((fp / totalFeedback).toFixed(3)),
          total_evaluated: totalFeedback
        }
      ]
    : [];

  res.json({ history: liveMetrics, feedbackSummary, totalScans, totalFeedback });
});

// Audit Logs
router.get('/audit-logs', (_req, res) => {
  const logs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 60').all();
  res.json(logs);
});

export default router;
