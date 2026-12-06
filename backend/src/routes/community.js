import express from 'express';
import crypto from 'node:crypto';
import db from '../db/database.js';
import { optionalAuth, requireAuth, redactSensitiveData } from '../middleware/auth.js';

const router = express.Router();

// ---------- 1. Community Scam Intelligence & Connection Graph ----------
router.get('/community/feed', optionalAuth, (_req, res) => {
  const verifiedAlerts = db.prepare('SELECT * FROM verified_alerts ORDER BY created_at DESC LIMIT 20').all();
  // Note: Unverified reports are summarized by category/status and NEVER publicly label private persons
  const recentReports = db
    .prepare(`SELECT id, indicator_type, indicator_value, category, description, status, report_count, created_at FROM community_reports ORDER BY created_at DESC LIMIT 25`)
    .all()
    .map((r) => ({
      ...r,
      indicator_value: r.status === 'verified' ? r.indicator_value : redactSensitiveData(r.indicator_value),
      publicWarningLabel: r.status === 'verified' ? 'Verified Threat' : 'Unverified (Under Moderator Review)'
    }));

  // Trend analytics
  const categoryStats = db
    .prepare(`SELECT category, COUNT(*) as count, SUM(report_count) as totalReports FROM community_reports GROUP BY category ORDER BY totalReports DESC`)
    .all();

  // Build Scam Connection Graph nodes & edges linking categories <-> indicators <-> sources
  const nodes = [];
  const edges = [];
  const seenNodes = new Set();
  const addNode = (id, label, type, severity = 'medium') => {
    if (!seenNodes.has(id)) {
      seenNodes.add(id);
      nodes.push({ id, label, type, severity });
    }
  };

  for (const al of verifiedAlerts.slice(0, 6)) {
    const catId = `cat:${al.category}`;
    const indId = `ind:${al.indicator_value}`;
    const regId = `reg:${al.region}`;
    addNode(catId, al.category, 'category', al.severity);
    addNode(indId, al.indicator_value, 'indicator', al.severity);
    addNode(regId, al.region, 'region', 'low');
    edges.push({ from: catId, to: indId, label: 'uses' });
    edges.push({ from: indId, to: regId, label: 'reported_in' });
  }

  for (const rep of recentReports.slice(0, 6)) {
    const catId = `cat:${rep.category}`;
    const repNodeId = `rep:${rep.id}`;
    addNode(catId, rep.category, 'category', 'high');
    addNode(repNodeId, `${rep.indicator_type.toUpperCase()}: ${rep.indicator_value.slice(0, 26)}`, rep.status === 'verified' ? 'indicator' : 'unverified', rep.status === 'verified' ? 'high' : 'low');
    edges.push({ from: catId, to: repNodeId, label: rep.status });
  }

  res.json({ verifiedAlerts, recentReports, categoryStats, connectionGraph: { nodes, edges } });
});

router.post('/community/report', optionalAuth, (req, res) => {
  const { indicatorType, indicatorValue, category, description, evidenceSnippet = '' } = req.body || {};
  if (!indicatorType || !indicatorValue || !category || !description) {
    return res.status(400).json({ error: 'Indicator type, value, category, and description are required.' });
  }

  const cleanValue = String(indicatorValue).trim();
  const existing = db
    .prepare(`SELECT id, report_count, status FROM community_reports WHERE lower(indicator_value) = lower(?) AND status != 'rejected'`)
    .get(cleanValue);

  if (existing) {
    db.prepare(`UPDATE community_reports SET report_count = report_count + 1 WHERE id = ?`).run(existing.id);
    return res.json({
      duplicateDetected: true,
      id: existing.id,
      reportCount: existing.report_count + 1,
      status: existing.status,
      message: `Duplicate pattern matched! Existing report #${existing.id} updated (total reports: ${existing.report_count + 1}). Community reports remain marked unverified until moderator review.`
    });
  }

  const id = `rep-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(`
    INSERT INTO community_reports (id, user_id, indicator_type, indicator_value, category, description, evidence_snippet, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
  `).run(
    id,
    req.user?.id || null,
    indicatorType,
    cleanValue,
    category,
    redactSensitiveData(String(description)),
    redactSensitiveData(String(evidenceSnippet))
  );

  res.status(201).json({
    duplicateDetected: false,
    id,
    status: 'pending',
    message: 'Report submitted safely for moderator review. Unverified reports are never publicly labeled as confirmed fraud without verification.'
  });
});

// ---------- 2. Emergency Mode & Fraud Recovery ----------
const EMERGENCY_TEMPLATES = {
  clicked_link: [
    { id: 'c1', label: 'Close the webpage immediately and disconnect Wi-Fi / mobile data if anything started downloading.' },
    { id: 'c2', label: 'Do NOT enter passwords, PINs, or OTPs on the page.' },
    { id: 'c3', label: 'If you entered any password, change it immediately from a clean device and enable 2FA.' },
    { id: 'c4', label: 'Clear browser cache/cookies and run a full device security scan.' }
  ],
  shared_otp: [
    { id: 'o1', label: 'Call your bank’s official toll-free number immediately to block cards, UPI, and netbanking.' },
    { id: 'o2', label: 'Call 1930 (India National Cybercrime Helpline) immediately if unauthorized debits occurred.' },
    { id: 'o3', label: 'Reset your banking, UPI, and email passwords from a safe device.' },
    { id: 'o4', label: 'Preserve SMS alerts, call logs, and bank transaction timestamps.' }
  ],
  money_transferred: [
    { id: 'm1', label: 'Call 1930 immediately (Golden Hour response helps freeze fraudulent recipient accounts).' },
    { id: 'm2', label: 'File an official complaint on https://cybercrime.gov.in with UTR / Transaction Reference ID.' },
    { id: 'm3', label: 'Notify your bank fraud desk in writing with the transaction ID, recipient UPI/account, and time.' },
    { id: 'm4', label: 'Take screenshots of chats, payment receipts, QR codes, and caller numbers for evidence.' }
  ],
  shared_details: [
    { id: 'd1', label: 'Lock Aadhaar biometrics via the official mAadhaar app or uidai.gov.in portal.' },
    { id: 'd2', label: 'Monitor bank statements and credit report for unauthorized loans or SIM swaps.' },
    { id: 'd3', label: 'Alert your telecom operator if you suspect SIM swap or identity misuse.' },
    { id: 'd4', label: 'Report identity theft at https://cybercrime.gov.in (Note: AI Scam Shield does not auto-file complaints).' }
  ],
  installed_app: [
    { id: 'a1', label: 'Turn OFF Wi-Fi and mobile data immediately to stop remote screen access (AnyDesk / TeamViewer / unknown APK).' },
    { id: 'a2', label: 'Uninstall the suspicious app and revoke Accessibility / Device Admin permissions in phone Settings.' },
    { id: 'a3', label: 'Use a separate clean device to freeze bank accounts and change passwords.' },
    { id: 'a4', label: 'Call 1930 and report at https://cybercrime.gov.in if any money was moved.' }
  ]
};

router.get('/emergency/cases', optionalAuth, (req, res) => {
  const rows = req.user
    ? db.prepare('SELECT * FROM emergency_cases WHERE user_id = ? ORDER BY updated_at DESC').all(req.user.id)
    : [];
  res.json({
    templates: EMERGENCY_TEMPLATES,
    cases: rows.map((r) => ({ ...r, checklist: JSON.parse(r.checklist_json) }))
  });
});

router.post('/emergency/cases', optionalAuth, (req, res) => {
  const { incidentType = 'money_transferred', notes = '' } = req.body || {};
  const template = EMERGENCY_TEMPLATES[incidentType] || EMERGENCY_TEMPLATES.money_transferred;
  const checklist = template.map((item) => ({ ...item, completed: false }));
  const id = `emg-${crypto.randomUUID().slice(0, 8)}`;

  db.prepare(`
    INSERT INTO emergency_cases (id, user_id, incident_type, checklist_json, notes, status)
    VALUES (?, ?, ?, ?, ?, 'active')
  `).run(id, req.user?.id || null, incidentType, JSON.stringify(checklist), redactSensitiveData(String(notes)));

  res.status(201).json({ id, incident_type: incidentType, checklist, notes, status: 'active' });
});

router.patch('/emergency/cases/:id', optionalAuth, (req, res) => {
  const { checklist, status, notes } = req.body || {};
  const row = db.prepare('SELECT * FROM emergency_cases WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Emergency case not found.' });

  const nextChecklist = checklist ? JSON.stringify(checklist) : row.checklist_json;
  const nextStatus = ['active', 'stabilized', 'reported'].includes(status) ? status : row.status;
  const nextNotes = typeof notes === 'string' ? redactSensitiveData(notes) : row.notes;

  db.prepare(`UPDATE emergency_cases SET checklist_json = ?, status = ?, notes = ?, updated_at = datetime('now') WHERE id = ?`).run(
    nextChecklist,
    nextStatus,
    nextNotes,
    req.params.id
  );
  res.json({ id: req.params.id, checklist: JSON.parse(nextChecklist), status: nextStatus, notes: nextNotes });
});

// ---------- 3. Family Guardian & Trusted Contacts ----------
router.get('/family', requireAuth, (req, res) => {
  let group = null;
  let members = [];
  if (req.user.family_group_id) {
    group = db.prepare('SELECT * FROM family_groups WHERE id = ?').get(req.user.family_group_id);
    members = db
      .prepare('SELECT id, name, email, role, elderly_mode, safety_score, knowledge_score FROM users WHERE family_group_id = ?')
      .all(req.user.family_group_id);
  }
  const contacts = db.prepare('SELECT * FROM trusted_contacts WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
  const familyAlerts = db
    .prepare(`SELECT * FROM notifications WHERE user_id = ? AND type = 'family_alert' ORDER BY created_at DESC LIMIT 10`)
    .all(req.user.id);

  res.json({ group, members, contacts, familyAlerts });
});

router.post('/family/group', requireAuth, (req, res) => {
  const { name } = req.body || {};
  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ error: 'Family group name is required.' });
  }
  const groupId = `fam-${crypto.randomUUID().slice(0, 8)}`;
  const inviteCode = `SHIELD-${crypto.randomInt(1000, 9999)}`;
  db.prepare(`INSERT INTO family_groups (id, name, owner_id, invite_code) VALUES (?, ?, ?, ?)`).run(groupId, String(name).trim(), req.user.id, inviteCode);
  db.prepare(`UPDATE users SET family_group_id = ? WHERE id = ?`).run(groupId, req.user.id);
  res.status(201).json({ id: groupId, name: String(name).trim(), invite_code: inviteCode });
});

router.post('/family/join', requireAuth, (req, res) => {
  const { inviteCode } = req.body || {};
  const group = db.prepare('SELECT * FROM family_groups WHERE upper(invite_code) = upper(?)').get(String(inviteCode || '').trim());
  if (!group) return res.status(404).json({ error: 'Invalid family invite code.' });
  db.prepare('UPDATE users SET family_group_id = ? WHERE id = ?').run(group.id, req.user.id);
  res.json({ joined: true, group });
});

router.patch('/family/consent', requireAuth, (req, res) => {
  if (!req.user.family_group_id) return res.status(400).json({ error: 'Join or create a family group first.' });
  const { share_high_risk_alerts, share_weekly_digest } = req.body || {};
  db.prepare(`UPDATE family_groups SET share_high_risk_alerts = ?, share_weekly_digest = ? WHERE id = ?`).run(
    share_high_risk_alerts ? 1 : 0,
    share_weekly_digest ? 1 : 0,
    req.user.family_group_id
  );
  res.json({ updated: true });
});

router.post('/family/contacts', requireAuth, (req, res) => {
  const { name, relation, phone, email = '' } = req.body || {};
  if (!name || !relation || !phone) {
    return res.status(400).json({ error: 'Contact name, relation, and phone are required.' });
  }
  const id = `tc-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(`INSERT INTO trusted_contacts (id, user_id, name, relation, phone, email, notify_on_emergency, consent_granted) VALUES (?, ?, ?, ?, ?, ?, 1, 1)`).run(
    id,
    req.user.id,
    String(name).trim(),
    String(relation).trim(),
    String(phone).trim(),
    String(email).trim()
  );
  res.status(201).json({ id, name, relation, phone, email });
});

router.delete('/family/contacts/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM trusted_contacts WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ deleted: true });
});

router.post('/family/emergency-broadcast', requireAuth, (req, res) => {
  const { note = 'Requested immediate family safety check-in.' } = req.body || {};
  if (!req.user.family_group_id) return res.status(400).json({ error: 'No family group connected.' });
  const members = db.prepare('SELECT id FROM users WHERE family_group_id = ? AND id != ?').all(req.user.family_group_id, req.user.id);
  const ins = db.prepare(`INSERT INTO notifications (id, user_id, type, title, message) VALUES (?, ?, 'family_alert', ?, ?)`);
  for (const m of members) {
    ins.run(`not-${crypto.randomUUID().slice(0, 8)}`, m.id, `Urgent Family Check-In from ${req.user.name}`, note);
  }
  res.json({ notifiedMembers: members.length, message: `Sent consent-based alert to ${members.length} family member(s).` });
});

// ---------- 4. Learning Zone (Quizzes, Simulator, Badges, Score) ----------
router.get('/learning/quizzes', optionalAuth, (req, res) => {
  const quizzes = db.prepare('SELECT * FROM quizzes').all().map((q) => ({
    ...q,
    options: JSON.parse(q.options_json)
  }));

  let progress = { knowledgeScore: 0, safetyScore: 70, badges: [], answeredIds: [] };
  if (req.user) {
    const results = db.prepare('SELECT quiz_id, is_correct FROM quiz_results WHERE user_id = ?').all(req.user.id);
    progress = {
      knowledgeScore: req.user.knowledge_score,
      safetyScore: req.user.safety_score,
      badges: req.user.badges,
      answeredIds: results.map((r) => r.quiz_id),
      correctCount: results.filter((r) => r.is_correct).length
    };
  }
  res.json({ quizzes, progress });
});

router.post('/learning/answer', optionalAuth, (req, res) => {
  const { quizId, selectedIndex } = req.body || {};
  const quiz = db.prepare('SELECT * FROM quizzes WHERE id = ?').get(quizId);
  if (!quiz) return res.status(404).json({ error: 'Quiz question not found.' });

  const isCorrect = Number(selectedIndex) === quiz.correct_index;
  const points = isCorrect ? 25 : 5;

  let updatedUser = null;
  if (req.user) {
    db.prepare(`INSERT INTO quiz_results (id, user_id, quiz_id, selected_index, is_correct, points_earned) VALUES (?, ?, ?, ?, ?, ?)`).run(
      `qr-${crypto.randomUUID().slice(0, 8)}`,
      req.user.id,
      quizId,
      Number(selectedIndex),
      isCorrect ? 1 : 0,
      points
    );
    const newKnowledge = req.user.knowledge_score + points;
    const newSafety = Math.min(100, req.user.safety_score + (isCorrect ? 3 : 1));
    const badges = new Set(req.user.badges || []);
    if (isCorrect) badges.add('Scam Spotter');
    if (newKnowledge >= 100) badges.add('Cyber Defender');
    if (newKnowledge >= 175) badges.add('Guardian Elite');

    db.prepare('UPDATE users SET knowledge_score = ?, safety_score = ?, badges = ? WHERE id = ?').run(
      newKnowledge,
      newSafety,
      JSON.stringify([...badges]),
      req.user.id
    );
    updatedUser = { knowledgeScore: newKnowledge, safetyScore: newSafety, badges: [...badges] };
  }

  res.json({
    isCorrect,
    correctIndex: quiz.correct_index,
    pointsEarned: points,
    explanation: {
      en: quiz.explanation_en,
      kn: quiz.explanation_kn,
      hi: quiz.explanation_hi
    },
    updatedUser
  });
});

// ---------- 5. Dashboard Summary & Notifications ----------
router.get('/dashboard/summary', optionalAuth, (req, res) => {
  const whereUser = req.user ? 'WHERE s.user_id = ? OR s.user_id IS NULL' : 'WHERE s.user_id IS NULL';
  const params = req.user ? [req.user.id] : [];

  const riskDist = db
    .prepare(`SELECT sr.risk_level as name, COUNT(*) as value FROM scans s JOIN scan_results sr ON sr.scan_id = s.id ${whereUser} GROUP BY sr.risk_level`)
    .all(...params);
  const categoryDist = db
    .prepare(`SELECT sr.scam_category as name, COUNT(*) as value FROM scans s JOIN scan_results sr ON sr.scan_id = s.id ${whereUser} GROUP BY sr.scam_category ORDER BY value DESC LIMIT 6`)
    .all(...params);
  const recentScans = db
    .prepare(`SELECT s.id as scanId, s.input_type as inputType, s.redacted_content as preview, s.created_at as createdAt, sr.risk_level as riskLevel, sr.risk_score as riskScore, sr.scam_category as scamCategory FROM scans s JOIN scan_results sr ON sr.scan_id = s.id ${whereUser} ORDER BY s.created_at DESC LIMIT 6`)
    .all(...params);
  const activeAlerts = db.prepare('SELECT * FROM verified_alerts ORDER BY created_at DESC LIMIT 4').all();

  res.json({ riskDist, categoryDist, recentScans, activeAlerts });
});

router.get('/notifications', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 25').all(req.user.id);
  res.json(rows.map((r) => ({ ...r, read: Boolean(r.read) })));
});

router.patch('/notifications/:id/read', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ read: true });
});

export default router;
